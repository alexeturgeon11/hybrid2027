/**
 * BUG-IMPORT-001 : importation de fichiers, tous les parcours (programme, ajustement, menu, bibliothèque, analyses,
 * restauration, CSV, photo). Données fictives seulement (`examples/`).
 *   node scripts/e2e-import.mjs            (PW_ENGINE=webkit pour WebKit ; HYBRID_DIST=<build> pour tester une autre build)
 * Les pannes de lecture et les lectures lentes sont simulées par nom de fichier (window.__fail, window.__slow).
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { browser as engine, engineName } from './_engine.mjs';

const root = process.env.HYBRID_DIST || join(process.cwd(), 'dist');
const BASE = '/hybrid2027/'; const PORT = Number(process.env.IMPORT_PORT || 5333);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
createServer((q, r) => {
  let p = (q.url || '/').split('?')[0]; if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const uniq = `${Date.now()}-${process.pid}`;
const dir = join(tmpdir(), `h27-import-${uniq}`); mkdirSync(dir, { recursive: true });
const file = (name, obj) => { const p = join(dir, name); writeFileSync(p, typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj)); return p; };
const example = (n) => JSON.parse(readFileSync(join(process.cwd(), 'examples', n), 'utf8'));
const res = []; const ok = (n, l, c, x = '') => { res.push(!!c); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = [];

const profile = join(tmpdir(), `h27-import-prof-${uniq}`);
const start = async () => {
  const ctx = await engine.launchPersistentContext(profile, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-CA', timezoneId: 'America/Toronto', acceptDownloads: true });
  await ctx.addInitScript(() => {
    window.__fail = []; window.__slow = {}; window.__conns = [];
    for (const m of ['readAsText', 'readAsDataURL']) {
      const orig = FileReader.prototype[m];
      FileReader.prototype[m] = function (f, ...a) {
        if (window.__fail.includes(f.name)) { Object.defineProperty(this, 'error', { value: new DOMException('The object can not be found here.', 'NotFoundError') }); setTimeout(() => this.onerror?.(new Event('error')), 30); return; }
        const d = window.__slow[f.name]; if (d) { setTimeout(() => orig.call(this, f, ...a), d); return; }
        orig.call(this, f, ...a);
      };
    }
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...a) { const r = open.apply(this, a); r.addEventListener('success', () => window.__conns.push(r.result)); return r; };
  });
  const pg = ctx.pages()[0] || await ctx.newPage(); pg.setDefaultTimeout(8000);
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(`http://localhost:${PORT}${BASE}`); await pg.waitForSelector('.tabbar'); return { ctx, pg };
};
let { ctx, pg } = await start();
const tab = async (n) => { for (let i = 0; i < 5 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(200); };
const STORES = ['programs', 'versions', 'logs', 'nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodLibrary', 'bodycomp', 'foodPhotos'];
const dump = () => pg.evaluate((S) => new Promise((done, ko) => { const r = indexedDB.open('hybrid2027'); r.onerror = () => ko(r.error); r.onsuccess = () => { const d = r.result; const t = d.transaction(S); const o = {}; for (const s of S) t.objectStore(s).getAll().onsuccess = (e) => { o[s] = e.target.result; }; t.oncomplete = () => { d.close(); done(o); }; }; }), STORES);
const closeConns = () => pg.evaluate(() => { window.__conns.forEach((c) => { try { c.close(); } catch { /* déjà fermée */ } }); window.__conns = []; });

const menu = example('exemple-menu-7-jours.json');
const lib = example('exemple-bibliotheque.json');
const backup = (extra = {}) => ({ format: 'hybrid2027.backup', schemaVersion: '1.4', exportedAt: '2027-01-06T12:00:00.000Z', data: { programs: [], versions: [], logs: [], bodycomp: [{ id: 'bc-fictif', date: '2027-01-02', weightKg: 60 }], ...extra } });
const CSV = 'Date,Weight(kg),Body Fat(%)\n2027-01-03,61.2,22.5\n2027-01-04,61.0,22.4\n';
const ROUTES = {
  I1: { name: 'Programme', good: example('exemple-programme-1-semaine.json'), open: async () => { await tab('Programme'); await pg.getByRole('button', { name: /^Importer/ }).first().click(); }, input: 'input[type=file]', preview: 'button:has-text("Confirmer l’importation"), button:has-text("Créer une nouvelle version")', error: '.banner.err:not([data-file-error] *)',
    confirm: async () => { await pg.getByRole('button', { name: 'Confirmer l’importation' }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Importer' }).click(); }, check: (d) => d.programs.length === 1 && d.versions.length === 1 },
  I2: { name: 'Ajustement', good: example('exemple-ajustement-semaine-2.json'), open: async () => { await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MA PROGRAMMATION AJUSTÉE/ }).click(); }, input: 'input[type=file]', preview: 'button:has-text("Accepter et créer la version")', error: '.banner.err:not([data-file-error] *)',
    confirm: async () => { await pg.getByRole('button', { name: /Accepter et créer/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Appliquer' }).click(); }, check: (d) => d.versions.length === 2 && d.programs[0].activeVersion === 2 },
  I3: { name: 'Menu', good: menu, open: async () => { await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); }, input: '[data-import-nutrition] input[type=file]', preview: '[data-import-preview]', error: '[data-import-error]',
    confirm: () => pg.locator('[data-confirm-import]').click(), check: (d) => d.nutritionPlans.length === 1 && d.nutritionMeals.length === 34 },
  I4: { name: 'Bibliothèque', good: lib, open: async () => { await tab('Nutrition'); await pg.locator('[data-open-library]').click(); await pg.locator('[data-lib-import]').click(); }, input: '[data-lib-import-screen] input[type=file]', preview: '[data-lib-preview]', error: '[data-lib-import-error]',
    confirm: () => pg.locator('[data-lib-apply]').click(), check: (d) => d.foodLibrary.length === lib.entries.length },
  I5: { name: 'Résultats d’analyse', good: example('exemple-resultat-analyse.json'), open: async () => { await tab('Nutrition'); await pg.locator('[data-analyses-link]').click(); }, input: '[data-result-import] input[type=file]', preview: '[data-result-preview]', error: '[data-result-error]' },
  I6: { name: 'Restauration', good: backup(), open: async () => { await tab('Aujourd’hui'); await pg.getByRole('button', { name: 'Réglages et données' }).click(); }, input: 'input[type=file]', preview: 'text=Restaurer (remplace', error: '.banner.err:not([data-file-error] *)' },
};

const REPEAT = 6;
for (const [id, R] of Object.entries(ROUTES)) {
  const out = {}; const A = `${id}-valide.json`; const B = `${id}-tronque.json`;
  const good = file(A, R.good); const bad = file(B, JSON.stringify(R.good).slice(0, 40));
  const see = (sel, on = true, t = 4000) => pg.locator(sel).first().waitFor({ state: on ? 'visible' : 'hidden', timeout: t }).then(() => true, () => false);
  try {
    await R.open(); const input = pg.locator(R.input).first(); await input.waitFor({ state: 'attached' });
    const before = JSON.stringify(await dump());
    await input.setInputFiles(good); out.valide = await see(R.preview);
    await input.setInputFiles([]); await pg.waitForTimeout(150); out.annulation = await see(R.preview);
    await input.setInputFiles(bad); out.invalide = await see(R.error) && await see(R.preview, false);
    await input.setInputFiles(good); out['réimport'] = await see(R.preview) && await see(R.error, false);
    // Deux choix rapprochés : la lecture lente du premier ne doit pas remplacer le second.
    await pg.evaluate((n) => { window.__slow = { [n]: 500 }; }, A);
    await input.setInputFiles(good); await input.setInputFiles(bad); await pg.waitForTimeout(900); out['dernier choix gagne'] = await see(R.error) && !(await pg.locator(R.preview).count());
    await pg.evaluate(() => { window.__slow = {}; });
    await input.setInputFiles(good); await see(R.preview);
    // Lecture impossible alors qu'un aperçu est affiché : message, aperçu précédent retiré, puis même fichier accepté.
    await pg.evaluate((n) => { window.__fail = [n]; }, A);
    await input.setInputFiles(good); out['lecture impossible signalée'] = await see('[data-file-error]') && await see(R.preview, false);
    out['même fichier de nouveau possible'] = await input.evaluate((e) => e.value === '');
    await pg.evaluate(() => { window.__fail = []; });
    await input.setInputFiles(good); out['reprise'] = await see(R.preview) && await see('[data-file-error]', false);
    let n = 0; for (let i = 0; i < REPEAT; i++) { await input.setInputFiles(bad); const x = await see(R.error); await input.setInputFiles(good); if (x && await see(R.preview) && await see(R.error, false)) n++; } out[`${REPEAT} imports successifs`] = n === REPEAT;
    out['rien d’écrit avant confirmation'] = before === JSON.stringify(await dump());
    if (R.confirm) { await closeConns(); await R.confirm(); await pg.waitForTimeout(900); out['confirmé (connexion fermée entre-temps)'] = R.check(await dump()); }
  } catch (e) { out[`arrêt : ${String(e.message).split('\n')[0]}`] = false; }
  const ko = Object.entries(out).filter(([, v]) => !v).map(([k]) => k);
  ok(id, `${R.name} : valide, annulation, invalide, réimport, lecture impossible, choix rapprochés, répétition`, !ko.length, ko.length ? `(en échec : ${ko.join(' ; ')})` : `(${Object.keys(out).length} contrôles)`);
  if (ko.length) { await pg.reload(); await pg.waitForSelector('.tabbar'); }
}

/* Réouverture complète : les imports confirmés sont là. */
const b7 = await dump(); await ctx.close(); ({ ctx, pg } = await start()); const a7 = await dump();
ok('I7', 'Fermeture complète puis réouverture : imports conservés à l’identique', a7.versions.length === 2 && a7.nutritionMeals.length === 34 && a7.foodLibrary.length === lib.entries.length && JSON.stringify(a7) === JSON.stringify(b7), `(${a7.versions.length} versions, ${a7.nutritionMeals.length} repas, ${a7.foodLibrary.length} entrées)`);

/* Restauration refusée par la base (identifiant invalide) : rien n'est effacé. */
await ROUTES.I6.open(); const restore = async (p) => { await pg.locator('input[type=file]').first().setInputFiles(p); await pg.getByRole('button', { name: /Restaurer \(remplace/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Restaurer', exact: true }).click(); await pg.waitForTimeout(900); };
const b8 = JSON.stringify(await dump()); await restore(file('sauvegarde-abimee.json', backup({ programs: [{ id: true, name: 'Fictif abîmé' }] })));
const a8 = JSON.stringify(await dump()); const msg8 = await pg.getByText(/Restauration impossible/).count(); await pg.reload(); await pg.waitForSelector('.tabbar'); const r8 = JSON.stringify(await dump());
ok('I8', 'Restauration refusée par la base : données actuelles intactes, message affiché', a8 === b8 && r8 === b8 && msg8 > 0, a8 === b8 ? '' : '(données modifiées)');

/* CSV et photo : même traitement des lectures impossibles. */
const out9 = {};
try {
  await tab('Wellness'); await pg.getByRole('tab', { name: 'Corps & Soins', exact: true }).click(); await pg.getByRole('tab', { name: 'Poids', exact: true }).click(); await pg.locator('[data-body-history-open]').click(); await pg.waitForSelector('[data-body-history]'); const inp = pg.locator('input[type=file]').first(); const csv = file('mesures.csv', CSV);
  await pg.evaluate(() => { window.__fail = ['mesures.csv', 'photo.png']; }); await inp.setInputFiles(csv); out9['CSV signalé'] = await pg.locator('[data-file-error]').waitFor({ timeout: 4000 }).then(() => true, () => false);
  await pg.evaluate(() => { window.__fail = ['photo.png']; }); await inp.setInputFiles(csv); out9['CSV repris'] = await pg.getByText(/2 mesure\(s\) reconnue/).waitFor({ timeout: 4000 }).then(() => true, () => false);
  await pg.locator('.sheet').getByRole('button', { name: 'Fermer' }).first().click(); await pg.waitForTimeout(250);
  await pg.getByRole('button', { name: 'Retour' }).first().click(); await tab('Nutrition'); await pg.getByRole('tab', { name: 'Journal' }).click(); await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="photo"]').click(); await pg.waitForSelector('[data-spontaneous]');
  const png = file('photo.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')); const ph = pg.locator('[data-spontaneous] [data-photo-input=meal]');
  await ph.setInputFiles(png); out9['photo signalée'] = await pg.getByText(/Impossible de lire cette photo/).waitFor({ timeout: 4000 }).then(() => true, () => false);
  await pg.evaluate(() => { window.__fail = []; }); await ph.setInputFiles(png); out9['photo reprise'] = await pg.locator('[data-spontaneous] [data-photo]').first().waitFor({ timeout: 4000 }).then(() => true, () => false);
} catch (e) { out9[`arrêt : ${String(e.message).split('\n')[0]}`] = false; }
const ko9 = Object.entries(out9).filter(([, v]) => !v).map(([k]) => k);
ok('I9', 'CSV de composition et photo de repas : lecture impossible signalée, reprise possible', !ko9.length, ko9.length ? `(en échec : ${ko9.join(' ; ')})` : '');

/* Largeur 320 px : le message ne déborde pas. */
await pg.setViewportSize({ width: 320, height: 640 }); await pg.reload(); await pg.waitForSelector('.tabbar'); await ROUTES.I3.open(); const long = 'menu-de-la-semaine-avec-un-nom-de-fichier-vraiment-tres-long-sans-espace.json';
await pg.evaluate((n) => { window.__fail = [n]; }, long); await pg.locator(ROUTES.I3.input).setInputFiles(file(long, menu)); await pg.waitForTimeout(400);
const over = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); mkdirSync('test-results', { recursive: true }); await pg.screenshot({ path: `test-results/import-erreur-320${engineName === 'webkit' ? '-webkit' : ''}.png` });
ok('I10', 'Message d’erreur lisible à 320 px, aucune erreur silencieuse', over <= 0 && await pg.locator('[data-file-error]').count() === 1 && !errs.length, errs.length ? `(erreurs : ${[...new Set(errs)].join(' ; ')})` : '');
await ctx.close();
console.log(`\n${res.filter(Boolean).length}/${res.length} vérifications réussies (${engineName}).`);
process.exit(res.every(Boolean) ? 0 : 1);
