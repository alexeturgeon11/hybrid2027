/**
 * Correctif 1.1.7 : importations de fichiers et restauration (BUG-IMPORT-001, production). Données fictives seulement.
 *   node scripts/build.mjs && node scripts/e2e-v117.mjs     (PW_ENGINE=webkit pour WebKit ; HYBRID_DIST=<build> pour une autre build)
 * Les pannes sont simulées à la demande : lecture d'un fichier refusée (window.__fail) ou lente (window.__slow),
 * transaction annulée par le navigateur après n écritures (window.__abortAfter).
 * Fonctionne aussi sur la branche Nutrition (la liste des stores et l'emplacement de la composition sont détectés).
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { browser as engine, engineName } from './_engine.mjs';

const root = process.env.HYBRID_DIST || join(process.cwd(), 'dist');
const BASE = '/hybrid2027/'; const PORT = Number(process.env.V117_PORT || 5337);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
createServer((q, r) => {
  let p = (q.url || '/').split('?')[0]; if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const uniq = `${Date.now()}-${process.pid}`;
const dir = join(tmpdir(), `h27-v117-${uniq}`); mkdirSync(dir, { recursive: true }); mkdirSync('test-results', { recursive: true });
const file = (name, obj) => { const p = join(dir, name); writeFileSync(p, typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj)); return p; };
const json = (...p) => JSON.parse(readFileSync(join(process.cwd(), ...p), 'utf8'));
const res = []; const errs = [];
const ok = (n, l, out) => { const ko = Object.entries(out).filter(([, v]) => !v).map(([k]) => k); res.push(!ko.length); console.log(`${ko.length ? '❌' : '✅'} ${n}. ${l} ${ko.length ? `(en échec : ${ko.join(' ; ')})` : `(${Object.keys(out).length} contrôles)`}`); };
const attempt = async (out, fn) => { try { await fn(); } catch (e) { out[`arrêt : ${String(e.message).split('\n')[0]}`] = false; } };

const profile = join(tmpdir(), `h27-v117-prof-${uniq}`);
const start = async () => {
  const ctx = await engine.launchPersistentContext(profile, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-CA', timezoneId: 'America/Toronto', acceptDownloads: true });
  await ctx.addInitScript(() => {
    window.__fail = []; window.__slow = {}; window.__abortAfter = 0;
    const read = FileReader.prototype.readAsText;
    FileReader.prototype.readAsText = function (f, ...a) {
      if (window.__fail.includes(f.name)) { Object.defineProperty(this, 'error', { value: new DOMException('The object can not be found here.', 'NotFoundError') }); setTimeout(() => this.onerror?.(new Event('error')), 30); return; }
      const d = window.__slow[f.name]; if (d) { setTimeout(() => read.call(this, f, ...a), d); return; }
      read.call(this, f, ...a);
    };
    const put = IDBObjectStore.prototype.put; const seen = new WeakMap();
    IDBObjectStore.prototype.put = function (...a) {
      const r = put.apply(this, a);
      if (window.__abortAfter) { const n = (seen.get(this.transaction) || 0) + 1; seen.set(this.transaction, n); if (n === window.__abortAfter) { const t = this.transaction; r.addEventListener('success', () => { try { t.abort(); } catch { /* déjà terminée */ } }); } }
      return r;
    };
  });
  const pg = ctx.pages()[0] || await ctx.newPage(); pg.setDefaultTimeout(8000);
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('request', (r) => { if (!/^(http:\/\/localhost:|data:|blob:)/.test(r.url())) errs.push(`requête externe ${r.url()}`); });
  await pg.goto(`http://localhost:${PORT}${BASE}`); await pg.waitForSelector('.tabbar'); return { ctx, pg };
};
let { ctx, pg } = await start();
const see = (sel, on = true, t = 5000) => pg.locator(sel).first().waitFor({ state: on ? 'visible' : 'hidden', timeout: t }).then(() => true, () => false);
const says = (re, t = 8000) => pg.getByText(re).first().waitFor({ timeout: t }).then(() => true, () => false);
const gone = (re, t = 8000) => pg.getByText(re).first().waitFor({ state: 'hidden', timeout: t }).then(() => true, () => false);
const tab = async (n) => { for (let i = 0; i < 5 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(200); };
/** Contenu complet de la base, tous stores, sans la date de dernière sauvegarde (modifiée par l'export lui-même). */
const dump = () => pg.evaluate(() => new Promise((done, ko) => { const r = indexedDB.open('hybrid2027'); r.onerror = () => ko(r.error); r.onsuccess = () => { const d = r.result; const S = [...d.objectStoreNames]; const t = d.transaction(S); const o = {}; for (const s of S) t.objectStore(s).getAll().onsuccess = (e) => { o[s] = e.target.result; }; t.oncomplete = () => { d.close(); for (const k of o.kv) if (k.value) delete k.value.lastBackupAt; done(o); }; }; }));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const settings = async () => { await tab('Aujourd’hui'); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.locator('input[type=file]').first().waitFor({ state: 'attached' }); };
/** 1.1.7 : Progression › Composition. Depuis la V1.2.7 : Wellness › Corps & Soins › Poids › Données historiques. */
const composition = async () => { const prog = await pg.locator('.tabbar').getByRole('button', { name: 'Progression' }).count(); if (prog) { await tab('Progression'); await pg.getByRole('tab', { name: 'Composition', exact: true }).first().click(); return; }
  await tab('Wellness'); await pg.getByRole('tab', { name: 'Corps & Soins', exact: true }).click(); await pg.getByRole('tab', { name: 'Poids', exact: true }).click(); await pg.locator('[data-body-history-open]').click(); };
const RESTORE = 'text=Restaurer (remplace';
const confirmRestore = async () => { await pg.getByRole('button', { name: /Restaurer \(remplace/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Restaurer', exact: true }).click(); };
const exportBackup = async () => { const [d] = await Promise.all([pg.waitForEvent('download'), pg.getByRole('button', { name: /Sauvegarde complète/ }).click()]); return JSON.parse(readFileSync(await d.path(), 'utf8')); };

/* K1 à K4. Choix de fichiers, sur les quatre écrans d'importation. */
const empty = { format: 'hybrid2027.backup', schemaVersion: '1.0', exportedAt: '2027-01-06T12:00:00.000Z', data: { programs: [], versions: [], logs: [] } };
const ERR = '.banner.err:not([data-file-error] *)';
const ROUTES = {
  K1: { name: 'Programme', ext: 'json', good: json('examples', 'exemple-programme-1-semaine.json'), open: async () => { await tab('Programme'); await pg.getByRole('button', { name: /^Importer/ }).first().click(); }, preview: 'button:has-text("Confirmer l’importation")',
    confirm: async () => { await pg.getByRole('button', { name: 'Confirmer l’importation' }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Importer' }).click(); }, check: (d) => d.programs.length === 1 && d.versions.length === 1 },
  K2: { name: 'Ajustement du coach', ext: 'json', good: json('examples', 'exemple-ajustement-semaine-2.json'), open: async () => { await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MA PROGRAMMATION AJUSTÉE/ }).click(); }, preview: 'button:has-text("Accepter et créer la version")',
    confirm: async () => { await pg.getByRole('button', { name: /Accepter et créer/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Appliquer' }).click(); }, check: (d) => d.versions.length === 2 && d.programs[0].activeVersion === 2 },
  K3: { name: 'Mesures corporelles (CSV)', ext: 'csv', good: 'Date,Weight(kg),Body Fat(%)\n2027-01-03,61.2,22.5\n2027-01-04,61.0,22.4\n', open: composition, preview: 'text=/2 mesure\\(s\\) reconnue/', close: async () => { const c = pg.locator('.sheet').getByRole('button', { name: 'Fermer' }).first(); if (await c.count()) { await c.click(); await pg.waitForTimeout(200); } },
    confirm: () => pg.locator('.sheet').getByRole('button', { name: 'Importer', exact: true }).click(), check: (d) => d.bodycomp.length === 2 },
  K4: { name: 'Restauration', ext: 'json', good: empty, open: settings, preview: RESTORE },
};
for (const [id, R] of Object.entries(ROUTES)) {
  const out = {}; const A = `${id}-valide.${R.ext}`; const B = `${id}-tronque.${R.ext}`;
  const text = typeof R.good === 'string' ? R.good : JSON.stringify(R.good);
  const good = file(A, text); const bad = file(B, text.slice(0, 20));
  await attempt(out, async () => {
    await R.open(); const input = pg.locator('input[type=file]').first(); await input.waitFor({ state: 'attached' });
    const before = await dump(); const pick = (p) => input.setInputFiles(p);
    await pick(good); out['fichier valide'] = await see(R.preview);
    await pick([]); await pg.waitForTimeout(150); out['annulation sans effet'] = await see(R.preview);
    await pick(bad); out['fichier tronqué refusé'] = await see(ERR) && await see(R.preview, false);
    await pick(good); out['réimportation'] = await see(R.preview) && await see(ERR, false);
    await pg.evaluate((n) => { window.__slow = { [n]: 500 }; }, A);
    await pick(good); await pick(bad); await pg.waitForTimeout(900); out['choix rapprochés : le dernier compte'] = await see(ERR) && !(await pg.locator(R.preview).count());
    await pg.evaluate(() => { window.__slow = {}; }); await pick(good); await see(R.preview);
    await pg.evaluate((n) => { window.__fail = [n]; }, A);
    await pick(good); out['fichier illisible signalé, aperçu retiré'] = await see('[data-file-error]') && await see(R.preview, false);
    out['sélecteur réinitialisé'] = await input.evaluate((e) => e.value === '');
    await pg.evaluate(() => { window.__fail = []; });
    await pick(good); out['reprise avec le même fichier'] = await see(R.preview) && await see('[data-file-error]', false);
    let n = 0; for (let i = 0; i < 5; i++) { await pick(bad); const x = await see(ERR); await pick(good); if (x && await see(R.preview) && await see(ERR, false)) n++; } out['5 sélections successives'] = n === 5;
    out['rien d’écrit avant la confirmation'] = same(before, await dump());
    if (R.confirm) { await R.confirm(); await pg.waitForTimeout(1200); out['importation confirmée enregistrée'] = R.check(await dump()); }
  });
  ok(id, `${R.name} : valide, annulé, tronqué, illisible, réimporté, choix rapprochés`, out);
  if (Object.values(out).includes(false)) { await pg.reload(); await pg.waitForSelector('.tabbar'); }
}

/* Jeu de données complet : programme importé + démo (fictive), dans tous les stores de Training, Wellness et Coaching. */
await settings(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); await says(/Démo chargée/, 20000); await pg.waitForTimeout(500);
let full; const ref = {};

/* K5. Aller-retour : la sauvegarde produite par l'app est restaurée à l'identique. */
{ const out = {}; await attempt(out, async () => {
  await settings(); const before = await dump(); full = await exportBackup(); await pg.waitForTimeout(400);
  ref.stores = Object.keys(full.data).filter((k) => Array.isArray(full.data[k]));
  out['données dans la plupart des sections'] = ref.stores.filter((k) => full.data[k].length).length >= 12;
  await pg.locator('input[type=file]').first().setInputFiles(file('sauvegarde-complete.json', full)); out['aperçu'] = await see(RESTORE);
  await confirmRestore(); out['« Données restaurées »'] = await says(/Données restaurées/, 20000);
  out['base identique'] = same(before, await dump());
}); ok('K5', 'Restauration d’une sauvegarde valide : aller-retour à l’identique', out); }

/* K6. Identifiant invalide dans chacune des sections : tout est refusé, rien ne change. */
{ const out = {}; await attempt(out, async () => {
  await settings(); const before = await dump(); let refused = 0;
  for (const s of ref.stores) {
    const bad = structuredClone(full); const key = s === 'recovery' || s === 'readiness' || !bad.data[s][0]?.id && bad.data[s][0]?.date ? 'date' : 'id';
    // Contenu volontairement différent partout ailleurs : une restauration partielle serait visible.
    for (const k of ref.stores) if (k !== s) bad.data[k] = bad.data[k].slice(0, 1);
    bad.data[s] = [...bad.data[s].slice(0, 1), { [key]: { abime: true }, name: 'Fictif abîmé' }];
    await pg.locator('input[type=file]').first().setInputFiles(file(`abimee-${s}.json`, bad));
    if (!(await see(RESTORE))) { out[`${s} : aperçu`] = false; continue; }
    await gone(/Restauration impossible/); await confirmRestore();
    if (await says(/Restauration impossible/, 5000)) refused++; else out[`${s} : message`] = false;
    if (!same(before, await dump())) { out[`${s} : données modifiées`] = false; break; }
  }
  out[`${ref.stores.length} sections : refus annoncé`] = refused === ref.stores.length;
  await pg.screenshot({ path: `test-results/v117-restauration-refusee${engineName === 'webkit' ? '-webkit' : ''}.png` });
  const after = await exportBackup(); out['données affichées par l’app inchangées'] = ref.stores.every((k) => same(after.data[k], full.data[k]));
  await pg.reload(); await pg.waitForSelector('.tabbar'); out['inchangées après rechargement'] = same(before, await dump());
}); ok('K6', 'Restauration d’une sauvegarde contenant un identifiant invalide : refusée en entier, aucune donnée modifiée', out); }

/* K7. Transaction annulée par le navigateur au milieu des écritures : rien ne change, puis reprise. */
{ const out = {}; await attempt(out, async () => {
  await settings(); const before = await dump(); const other = structuredClone(full); other.data.bodycomp = [{ id: 'bc-fictif', date: '2027-01-02', weightKg: 60 }];
  await pg.locator('input[type=file]').first().setInputFiles(file('autre-sauvegarde.json', other)); await see(RESTORE);
  await pg.evaluate(() => { window.__abortAfter = 8; }); await confirmRestore();
  out['message'] = await says(/Restauration impossible/, 20000); out['aucune donnée modifiée'] = same(before, await dump());
  await pg.evaluate(() => { window.__abortAfter = 0; }); await confirmRestore();
  out['nouvelle tentative réussie, sans rechoisir le fichier'] = await says(/Données restaurées/, 20000) && (await dump()).bodycomp.length === 1;
}); ok('K7', 'Transaction interrompue en cours de restauration : annulation complète, puis reprise', out); }

/* K8. Fichiers qui ne sont pas des sauvegardes. */
{ const out = {}; await attempt(out, async () => {
  await settings(); const before = await dump(); const input = pg.locator('input[type=file]').first();
  const cases = { 'vide.json': '', 'binaire.json': Buffer.from([0, 255, 254, 1, 2]), 'programme.json': ROUTES.K1.good, 'sans-donnees.json': { format: 'hybrid2027.backup', schemaVersion: '1.0' }, 'section-invalide.json': { ...empty, data: { programs: {} } }, 'version-2.json': { ...empty, schemaVersion: '2.0' }, 'coupee-a-90-pourcent.json': JSON.stringify(full).slice(0, Math.floor(JSON.stringify(full).length * 0.9)) };
  for (const [n, c] of Object.entries(cases)) { await input.setInputFiles(file(n, c)); out[n] = await see(ERR) && !(await pg.locator(RESTORE).count()); await input.setInputFiles(file('bonne.json', empty)); await see(RESTORE); }
  out['aucune donnée modifiée'] = same(before, await dump());
}); ok('K8', 'Fichiers vides, binaires, coupés ou d’un autre format : refusés avec un message', out); }

/* K9. Ancienne sauvegarde 1.0, enregistrements sans identifiant ; fermeture complète et réouverture. */
{ const out = {}; await attempt(out, async () => {
  const old = json('tests', 'fixtures', 'sauvegarde-v1.0-demo.json'); const n = old.data.logs.length; old.data.logs.push({ note: 'sans identifiant' });
  await settings(); await pg.locator('input[type=file]').first().setInputFiles(file('ancienne.json', old));
  out['enregistrement sans identifiant écarté et signalé'] = await says(/1 enregistrement\(s\) sans identifiant écarté/);
  await gone(/Données restaurées/); await confirmRestore(); out['ancienne sauvegarde restaurée'] = await says(/Données restaurées/, 20000) && (await dump()).logs.length === n;
  await tab('Wellness'); await tab('Coaching'); await tab('Programme'); await pg.waitForTimeout(500);
  const before = await dump(); await ctx.close(); ({ ctx, pg } = await start());
  out['identique après fermeture complète et réouverture'] = same(before, await dump()) && before.logs.length === n;
}); ok('K9', 'Ancienne sauvegarde 1.0 compatible ; données conservées après fermeture complète', out); }

/* K10. Messages à 320 px. */
{ const out = {}; await attempt(out, async () => {
  await pg.setViewportSize({ width: 320, height: 640 }); await settings(); const input = pg.locator('input[type=file]').first(); const over = () => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const long = 'sauvegarde-avec-un-nom-de-fichier-vraiment-tres-long-sans-aucun-espace-du-tout.json';
  await pg.evaluate((n) => { window.__fail = [n]; }, long); await input.setInputFiles(file(long, empty)); out['lecture impossible'] = await see('[data-file-error]') && await over() <= 0;
  const bad = structuredClone(empty); bad.data.programs = [{ id: true }]; await input.setInputFiles(file('abimee.json', bad)); await see(RESTORE); await confirmRestore(); out['restauration refusée'] = await says(/Restauration impossible/) && await over() <= 0;
  await pg.waitForTimeout(300); await pg.getByText(/Restauration impossible/).first().scrollIntoViewIfNeeded(); await pg.screenshot({ path: `test-results/v117-320${engineName === 'webkit' ? '-webkit' : ''}.png` });
}); out['aucune erreur silencieuse ni requête externe'] = !errs.length; if (errs.length) console.log([...new Set(errs)].join('\n')); ok('K10', 'Messages lisibles à 320 px, aucune erreur silencieuse', out); }

await ctx.close();
console.log(`\n${res.filter(Boolean).length}/${res.length} vérifications réussies (${engineName}).`);
process.exit(res.every(Boolean) ? 0 : 1);
