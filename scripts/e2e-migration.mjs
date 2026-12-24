/**
 * V1.2.9 — Migration et conservation des données, de la véritable build de production 1.1.7 à la version à publier.
 *   node scripts/build.mjs && node scripts/e2e-migration.mjs <dossier contenant les builds : 1.1.7, 1.2.1-rc.1, …>
 * PW_ENGINE=webkit pour WebKit ; MIG_PORT pour le port. Données fictives seulement.
 * Couvre : mise à niveau v5 → v11, préférences, sauvegardes 1.0 et 1.6, interruption, deux pages ouvertes, hors ligne,
 * page d'erreur du serveur, retour arrière à la 1.1.7, version de secours, versions Nutrition intermédiaires.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { browser as engine, engineName } from './_engine.mjs';

const BUILDS = process.argv[2]; const NEW = join(process.cwd(), 'dist'); const PROD = join(BUILDS || '', '1.1.7');
if (!BUILDS || !existsSync(join(PROD, 'index.html'))) { console.log('❌ M0. Build 1.1.7 introuvable'); process.exit(1); }
const BASE = '/hybrid2027/'; const PORT = Number(process.env.MIG_PORT) || 5344; const URL0 = `http://localhost:${PORT}${BASE}`;
// Nom court exprès : sous Windows, WebKit n'active aucun service worker si le chemin du profil est trop long (constaté le 2026-12-23).
const tmp = join(tmpdir(), `h27m-${process.pid}`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
let root = PROD, down = 0;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0]; if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  if (down) { r.writeHead(down, { 'Content-Type': 'text/html' }); r.end('<h1>Service indisponible</h1>'); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(readFileSync(f));
}).listen(PORT);
const res = []; const ok = (n, l, out) => { const bad = Object.entries(out).filter(([, v]) => v !== true).map(([k, v]) => (v === false ? k : `${k} : ${v}`)); res.push(!bad.length); console.log(`${bad.length ? '❌' : '✅'} ${n}. ${l} ${bad.length ? `(en échec : ${bad.join(' ; ')})` : ''}`); };
const errs = [], external = [];
const NOW = new Date('2026-12-23T15:00:00-05:00'); const T = '2026-12-01T12:00:00.000Z';

/** Interrompt la mise à niveau (équivalent d'une fermeture de l'app en plein milieu) tant que window.name contient « coupe ». */
const HOOK = () => {
  window.__FORCE_SW__ = true;
  const open = indexedDB.open.bind(indexedDB);
  indexedDB.open = (...a) => { const r = open(...a); if (window.name === 'coupe') r.addEventListener('upgradeneeded', () => r.transaction.abort()); return r; };
};
let ctx, pg;
const wire = (p) => { p.setDefaultTimeout(15000); p.on('pageerror', (e) => errs.push(e.message)); p.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !/^(data|blob):/.test(u)) external.push(u); }); };
const launch = async (profile) => {
  ctx = await engine.launchPersistentContext(join(tmp, profile), { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
  await ctx.addInitScript(HOOK); await ctx.clock.setFixedTime(NOW); pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);
};
const wait = (ms) => pg.waitForTimeout(ms);
const load = async () => { await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await wait(500); };
const reload = async () => { await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(600); };
const meta = (p = pg) => p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const o = { v: r.result.version, s: [...r.result.objectStoreNames] }; r.result.close(); ok(o); }; }));
/** Contenu intégral de la base, lu directement dans IndexedDB (sans passer par l'application). */
const dump = (p = pg) => p.evaluate(() => new Promise((ok, ko) => { const r = indexedDB.open('hybrid2027'); r.onerror = () => ko(r.error); r.onsuccess = () => { const d = r.result; const names = [...d.objectStoreNames]; const out = {}; const tx = d.transaction(names); names.forEach((n) => { const q = tx.objectStore(n).getAll(); q.onsuccess = () => { out[n] = q.result; }; }); tx.oncomplete = () => { d.close(); ok(out); }; }; }));
const inject = (rows) => pg.evaluate((rows) => new Promise((ok, ko) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const d = r.result; const tx = d.transaction(Object.keys(rows), 'readwrite'); for (const [s, l] of Object.entries(rows)) l.forEach((x) => tx.objectStore(s).put(x)); tx.oncomplete = () => { d.close(); ok(); }; tx.onerror = () => ko(tx.error); }; }), rows);
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const eq = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const total = (d) => Object.values(d).reduce((a, l) => a + l.length, 0);
const keyed = (l) => Object.fromEntries((l || []).map((x) => [x.id ?? x.date ?? x.key, x]));
/** Bilan sans aucune réponse ni export : ses questions suivent les données (comportement identique en 1.1.7). Le reste, réponses comprises, doit être identique. */
const fix = (s, x) => { if (s !== 'reviews' || !x || Object.keys(x.answers || {}).length || x.exportedAt) return x; const { questions, generatedAt, ...r } = x; return r; };
/** Chaque enregistrement d'avant existe encore, identique. Renvoie true ou la liste des écarts. */
const kept = (a, b, only) => { const bad = []; for (const s of only || Object.keys(a)) { const m = keyed(b[s]); for (const [k, x] of Object.entries(keyed(a[s]))) if (!eq(fix(s, x), fix(s, m[k]))) bad.push(`${s}/${k}`); } return bad.length ? `${bad.length} écart(s) : ${bad.slice(0, 4).join(', ')}` : true; };
const settings = async () => { while (!(await pg.locator('.tabbar').count())) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar button').first().click(); await pg.getByRole('button', { name: 'Réglages et données' }).click(); };
const settled = async (s) => { let last = -1, n = 0; for (let i = 0; i < 80 && n < 3; i++) { const c = ((await dump())[s] || []).length; n = c && c === last ? n + 1 : 0; last = c; await wait(200); } };
const demo = async () => { await settings(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); await settled('restrictions'); await settled('recovery'); await reload(); };
const backup = async () => { await settings(); const w = pg.waitForEvent('download'); await pg.getByRole('button', { name: /Sauvegarde complète/ }).first().click(); const f = await w; const p = join(tmp, `${Date.now()}.json`); await f.saveAs(p); return JSON.parse(readFileSync(p, 'utf8')); };
const restore = async (o) => { const p = join(tmp, `r${Date.now()}.json`); writeFileSync(p, JSON.stringify(o)); await settings(); await pg.locator('input[type=file]').first().setInputFiles(p); await pg.getByRole('button', { name: /^Restaurer \(remplace/ }).click(); await pg.locator('.sheet').last().getByRole('button', { name: 'Restaurer', exact: true }).click(); await pg.getByText(/Données restaurées/).first().waitFor(); await wait(400); };
const memoryBanner = async () => (await pg.getByText(/Stockage persistant indisponible/).count()) > 0;

/* Données fictives représentatives : la démo de la 1.1.7, puis des enregistrements « personnels » (sans isDemo) de chaque nature. */
const enrich = async () => {
  const d = await dump(); const own = (x, o) => { const c = JSON.parse(JSON.stringify(x)); delete c.isDemo; return { ...c, ...o }; };
  const L = d.logs.find((l) => l.status === 'completed' && l.exercises.length) || d.logs[0]; const P = d.programs[0]; const V = d.versions[0];
  const v2 = own(V, { id: `${V.id}-v2`, version: V.version + 1, note: 'Ajustement fictif du coach' });
  const ep = own(d.symptomEpisodes[0], { id: 'm-ep' }); const C = d.careVisits[0]; const rx = d.rehabPrescriptions[0]; const rv = d.rehabVersions[0];
  const plan = (o) => own(L, o);
  await inject({
    programs: [{ ...P, currentVersion: v2.version }], versions: [v2],
    logs: [
      plan({ id: 'm-fait', sessionId: 'm-s1', date: '2026-11-02', updatedAt: T }),
      plan({ id: 'm-modifie', sessionId: 'm-s2', date: '2026-11-04', updatedAt: '2026-11-09T08:00:00.000Z', exercises: L.exercises.map((e, i) => (i ? e : { ...e, notes: 'Charge corrigée après coup (fictif) — 62,5 kg', painLevel: 0 })) }),
      plan({ id: 'm-saute', sessionId: 'm-s3', date: '2026-11-06', status: 'skipped', skipReason: 'Fatigue (fictif)', exercises: [], blocks: [], post: undefined }),
      plan({ id: 'm-encours', sessionId: 'm-s4', date: '2026-12-22', status: 'in_progress', finishedAt: undefined, post: undefined }),
      plan({ id: 'm-extra', sessionId: 'extra-m1', programId: '', programVersion: 0, weekNumber: 0, plannedDate: undefined, date: '2026-11-08', kind: 'extra', activityType: 'swim', entryMode: 'quick' }),
      plan({ id: 'm-chrono', sessionId: 'm-s5', date: '2026-10-01', stopwatch: { running: false, elapsedMs: 1234567 }, champInconnuFutur: { a: [1, null, 'é'] } }),
    ],
    recovery: [{ date: '2026-11-03', hrv: 0, restingHR: 51.5, sleepHours: 7.25, sleepQuality: 4, notes: 'Accents, « guillemets » et 😀 (fictif)', updatedAt: T }, { date: '2026-11-05', sleepHours: 6, updatedAt: T }],
    bodycomp: [{ id: 'm-bc1', date: '2026-10-04', weightKg: 63.41, muscleMassKg: 45.3, leanMassKg: 47.9, bodyFatPct: 24.2, bodyWaterPct: 54.1, skeletalMusclePct: 41.2, source: 'csv' }, { id: 'm-bc2', date: '2026-11-01', weightKg: 63.05, source: 'manual' }],
    references: [{ id: 'm-ref1', type: 'vo2max', date: '2026-09-01', title: 'VO2 max (fictif)', value: '49,5', sensitive: false }, { id: 'm-ref2', type: 'health', date: '2026-09-02', title: 'Référence sensible (fictif)', note: 'note', sensitive: true }],
    reviews: d.reviews.slice(0, 1).map((r) => own(r, { id: 'm-prog:w1', programId: 'm-prog', answers: { ...r.answers, fatigue: 'Réponse fictive' }, exportedAt: T })),
    recoveryDefs: [{ id: 'custom-m', name: 'Bain glacé (fictif)', category: 'other', icon: 'drop', params: ['duration'], createdAt: T, updatedAt: T }, { id: 'custom-m2', name: 'Activité archivée (fictif)', category: 'other', icon: 'drop', params: [], archived: true, createdAt: T, updatedAt: T }],
    recoveryLogs: [{ id: 'm-rl', activityId: 'custom-m', date: '2026-11-03', durationMin: 12.5, temperatureC: 8, bodyRegions: ['jambes'], note: 'fictif', createdAt: T, updatedAt: T }],
    symptomEpisodes: [ep, own(ep, { id: 'm-ep2', status: 'resolved', resolvedDate: '2026-11-20' }), own(ep, { id: 'm-ep3', status: 'archived' })],
    symptomObservations: d.symptomObservations.slice(0, 2).map((o, i) => own(o, { id: `m-ob${i}`, episodeId: 'm-ep' })),
    careVisits: [own(C, { id: 'm-cv', episodeIds: ['m-ep'], reason: 'Consultation fictive' })],
    rehabPrescriptions: [own(rx, { id: 'm-rx', visitId: 'm-cv', status: 'paused' })], rehabVersions: [own(rv, { id: 'm-rx@v1', prescriptionId: 'm-rx' }), own(rv, { id: 'm-rx@v2', prescriptionId: 'm-rx', version: 2, effectiveFrom: '2026-12-10' })],
    rehabCompletions: d.rehabCompletions.slice(0, 2).map((c, i) => own(c, { id: `m-rc${i}`, prescriptionId: 'm-rx', versionId: 'm-rx@v1' })),
    restrictions: d.restrictions.slice(0, 1).flatMap((r) => [own(r, { id: 'm-re' }), own(r, { id: 'm-re2', status: 'lifted', liftedDate: '2026-12-01' })]),
    kv: d.kv.map((k) => (k.key !== 'settings' ? k : { ...k, value: { ...k.value, onboarded: true, lastBackupAt: T, rules: { ...k.value.rules }, recoveryPrefs: { favorites: ['custom-m', 'sauna'], archivedBuiltins: ['foam_roller'] }, ui: { symptomsCollapsed: true } } })),
  });
};
const TW = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'references', 'reviews', 'recoveryDefs', 'recoveryLogs', 'symptomEpisodes', 'symptomObservations', 'careVisits', 'rehabPrescriptions', 'rehabVersions', 'rehabCompletions', 'restrictions', 'readiness'];
const NUT = ['nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodPhotos', 'foodLibrary', 'hydrationLogs', 'supplements', 'supplementLogs', 'mealPreps'];
const prefs = (d) => { const v = d.kv.find((k) => k.key === 'settings')?.value || {}; return { rules: v.rules, recoveryPrefs: v.recoveryPrefs, ui: v.ui, onboarded: v.onboarded, activeProgramId: v.activeProgramId }; };
const visit = async () => { for (const n of ['Programme', 'Nutrition', 'Wellness', 'Coaching', 'Aujourd’hui']) { await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await wait(250); if (await pg.getByText('Une erreur est survenue').count()) return `écran en erreur : ${n}`; } return true; };

/* Deux parties indépendantes, à lancer en parallèle : MIG_PART=base (M1 à M9) ou versions (M10, M11) ; toutes les deux par défaut. */
const PART = process.env.MIG_PART || '';
if (PART !== 'versions') {
/* M1. Base 1.1.7 réelle */
await launch('a'); await load(); await demo(); await enrich(); await reload(); await wait(800);
const m0 = await meta(); const base = await dump(); const b117 = await backup();
ok('M1', `Départ : build 1.1.7 publiée, ${total(base)} enregistrements fictifs dans les 17 familles de données`, { 'base v5': m0.v === 5, 'toutes les familles présentes': TW.filter((s) => !(base[s] || []).length).join() || true, 'service worker actif': await pg.evaluate(() => Promise.race([navigator.serviceWorker?.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 8000))])), 'sauvegarde 1.0': b117.schemaVersion === '1.0' });
cpSync(PROD, join(tmp, 'secours'), { recursive: true });
const before = await dump();

/* M2. Mise à niveau interrompue */
root = NEW; await pg.evaluate(() => { window.name = 'coupe'; }); await reload();
const cut = await (async () => { const o = { 'message affiché': await memoryBanner() }; await pg.evaluate(() => { window.name = ''; }); const m = await meta(); o['base toujours v5'] = m.v === 5; o['aucune famille ajoutée à moitié'] = !m.s.some((s) => NUT.includes(s)); o['données intactes'] = kept(before, await dump()); return o; })();
ok('M2', 'Mise à niveau interrompue : rien n’est modifié, message affiché', cut);
errs.length = 0; // l'erreur de création de store est celle de la coupure provoquée ici ; toute erreur ultérieure compte (M12)

/* M3. Mise à niveau v5 → v11 */
await reload(); await wait(600); const m1 = await meta(); const up = await dump();
ok('M3', 'Mise à niveau reprise à l’ouverture suivante : base v11, chaque enregistrement identique', { 'base v11': m1.v === 11, 'données identiques': kept(before, up, TW), 'aucun enregistrement en trop': TW.every((s) => up[s].length === before[s].length) || TW.filter((s) => up[s].length !== before[s].length).map((s) => `${s} ${before[s].length}→${up[s].length}`).join(), 'préférences identiques': eq(prefs(before), prefs(up)), 'Nutrition vide, sans valeur inventée': NUT.every((s) => m1.s.includes(s) && up[s].length === 0), 'pas de mode mémoire': !(await memoryBanner()) });

/* M4. Utilisation : écrans, historique affiché, puis fermeture et réouverture */
{ const o = { écrans: await visit() }; o['après navigation'] = kept(before, await dump(), TW); await ctx.close(); await launch('a'); await load(); o['après fermeture complète'] = kept(before, await dump(), TW); o['préférences'] = eq(prefs(before), prefs(await dump())); ok('M4', 'Tous les onglets s’ouvrent ; données inchangées après navigation, fermeture et réouverture', o); }

/* M5. Cache et hors ligne */
{ await wait(1500); const sw = await pg.evaluate(() => !!navigator.serviceWorker.controller); const caches1 = await pg.evaluate(() => caches.keys()); const o = { 'service worker aux commandes': sw, 'ancien cache supprimé': caches1.length === 1 && !/1\.1\.7/.test(caches1[0]) || caches1.join() };
  await ctx.setOffline(true); await pg.reload().catch(() => {}); o['ouverture hors ligne'] = await pg.waitForSelector('.tabbar', { timeout: 10000 }).then(() => true, () => false); o['données hors ligne'] = kept(before, await dump(), TW); await ctx.setOffline(false); await reload();
  down = 503; await pg.reload().catch(() => {}); o['serveur en erreur (503) : l’app s’ouvre'] = await pg.waitForSelector('.tabbar', { timeout: 10000 }).then(() => true, () => false);
  await pg.reload().catch(() => {}); down = 0; await ctx.setOffline(true); await pg.reload().catch(() => {}); o['la page d’erreur n’a pas remplacé l’app en cache'] = await pg.waitForSelector('.tabbar', { timeout: 10000 }).then(() => true, () => false); await ctx.setOffline(false); down = 0; await load();
  ok('M5', 'Mise à jour du cache, ouverture hors ligne, page d’erreur du serveur jamais mise en cache', o); }

/* M6. Retour arrière à la 1.1.7 sur une base v11, puis version de secours, puis retour à la nouvelle version */
await inject({ hydrationLogs: [{ id: 'm-eau', date: '2026-12-22', ml: 500, at: '10:00', seq: 1, createdAt: T, updatedAt: T }], supplements: [{ id: 'm-sup', name: 'Supplément fictif', order: 1, createdAt: T, updatedAt: T }] }); await reload();
const v11 = await dump(); const b16 = await backup();
{ root = PROD; await load(); await reload(); const o = { 'avertissement affiché': await memoryBanner(), 'base v11 non touchée': kept(v11, await dump()) && (await meta()).v === 11 }; o['données intactes'] = kept(v11, await dump()); ok('M6', 'Retour arrière simple à la 1.1.7 : base illisible par l’ancienne version (avertissement), mais rien n’est effacé', o); }
{ const f = join(tmp, 'secours', 'index.html'); const h = readFileSync(f, 'utf8'); const n = h.split('PC=5,').length - 1; writeFileSync(f, h.replace('PC=5,', 'PC=11,')); root = join(tmp, 'secours'); await load(); await reload();
  const o = { 'numéro de base modifié une seule fois': n === 1, 'pas de mode mémoire': !(await memoryBanner()), 'données intactes': kept(v11, await dump()), écrans: true };
  for (const t of ['Programme', 'Wellness', 'Coaching', 'Aujourd’hui']) { await pg.locator('.tabbar').getByRole('button', { name: t }).click(); await wait(200); if (await pg.getByText('Une erreur est survenue').count()) o.écrans = t; }
  await settings(); const b = await backup(); o['sauvegarde possible, Training & Wellness complet'] = TW.every((s) => eq(keyed(b.data[s]), keyed(v11[s])));
  o['Nutrition conservée, seulement masquée'] = kept(v11, await dump(), NUT); ok('M7', 'Version de secours (code 1.1.7, base v11) : s’ouvre normalement, aucune perte', o); }
{ root = NEW; await load(); await reload(); ok('M8', 'Retour à la nouvelle version après le secours : tout est là', { 'données identiques': kept(v11, await dump(), [...TW, ...NUT]), 'pas de mode mémoire': !(await memoryBanner()), écrans: await visit() }); }
await ctx.close();

/* M9. Sauvegardes entre versions */
{ const o = {}; root = NEW; await launch('b'); await load(); await restore(b117); const d = await dump(); o['sauvegarde 1.1.7 → nouvelle version'] = kept(before, d, TW); o['sans ajout'] = TW.every((s) => d[s].length === before[s].length); o['préférences'] = eq(prefs(before).recoveryPrefs, prefs(d).recoveryPrefs) && eq(prefs(before).rules, prefs(d).rules);
  await restore(b16); const e = await dump(); o['sauvegarde 1.6 → aller-retour'] = kept(v11, e, [...TW, ...NUT]);
  const bad = JSON.parse(JSON.stringify(b16)); bad.data.logs[3] = { ...bad.data.logs[3], id: { abime: true } }; const p = join(tmp, 'bad.json'); writeFileSync(p, JSON.stringify(bad)); await settings(); await pg.locator('input[type=file]').first().setInputFiles(p); await wait(500); const go = pg.getByRole('button', { name: /^Restaurer \(remplace/ }); if (await go.count()) { await go.click(); await pg.getByRole('button', { name: 'Restaurer', exact: true }).last().click(); await wait(800); }
  o['sauvegarde abîmée : refusée en entier'] = kept(e, await dump()); await ctx.close();
  root = PROD; await launch('c'); await load(); await restore(b16); const g = await dump(); o['sauvegarde 1.6 → 1.1.7 : Training & Wellness repris'] = kept(v11, g, TW); await ctx.close(); ok('M9', 'Sauvegardes : 1.1.7 → nouvelle, aller-retour 1.6, fichier abîmé, 1.6 relue par la 1.1.7', o); }

}
if (PART !== 'base') {
/* M10. Une page 1.1.7 encore ouverte pendant la mise à niveau */
{ const o = {}; root = PROD; await launch('d'); await load(); await demo(); const a = await dump(); const old = pg; root = NEW; pg = await ctx.newPage(); wire(pg); await load(); o['mise à niveau non bloquée'] = (await meta()).v === 11 && !(await memoryBanner()); o['données identiques'] = kept(a, await dump(), TW);
  await old.bringToFront(); await old.locator('.tabbar').getByRole('button', { name: 'Wellness' }).click().catch(() => {}); await old.waitForTimeout(400); o['ancienne page : aucune perte'] = kept(a, await dump(), TW); await old.reload(); await old.waitForSelector('.tabbar'); o['ancienne page rechargée'] = (await old.getByText(/Stockage persistant indisponible/).count()) === 0; await ctx.close(); ok('M10', 'Deux pages ouvertes : la mise à niveau passe et l’ancienne page ne perd rien', o); }

/* M11. Versions Nutrition intermédiaires (aperçus) */
{ const o = {}; const info = [];
  for (const v of ['1.2.1-rc.1', '1.2.2-rc.1', '1.2.3-rc.4', '1.2.5-rc.2', '1.2.6-rc.2', '1.2.7-rc.1']) {
    if (!existsSync(join(BUILDS, v))) { o[v] = 'build absente'; continue; }
    root = join(BUILDS, v); await launch(`i${v}`); await load(); await demo(); const a = await dump(); const va = (await meta()).v; root = NEW; await reload(); await wait(300); const b = await dump(); const stores = Object.keys(a).filter((s) => s !== 'kv');
    const k = kept(a, b, stores); const vb = (await meta()).v; o[v] = k === true && vb === 11 && eq(prefs(a).rules, prefs(b).rules) ? true : `v${va}→v${vb} ${k}`; const seen = await visit(); if (seen !== true) o[`${v} écrans`] = seen; info.push(`${v} v${va}`); await ctx.close(); }
  ok('M11', `Depuis les versions Nutrition intermédiaires (${info.join(', ')}) : données identiques`, o); }

}
ok('M12', 'Aucune erreur JavaScript, aucune requête externe', { erreurs: errs.length ? [...new Set(errs)].slice(0, 3).join(' | ') : true, externes: external.length ? external[0] : true });
srv.close(); try { rmSync(tmp, { recursive: true, force: true }); } catch { /* verrouillé par le navigateur (Windows) */ }
console.log(`\n${res.filter(Boolean).length}/${res.length} (${engineName})`); process.exit(res.every(Boolean) ? 0 : 1);
