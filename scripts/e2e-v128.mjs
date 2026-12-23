/**
 * Tests de la V1.2.8 — Bilan consolidé et parcours Coaching (exporter, transmettre, importer), passage depuis la 1.2.7-rc.1.
 *   node scripts/build.mjs && node scripts/e2e-v128.mjs <build 1.2.7-rc.1>
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/. Horloge simulée. Données FICTIVES seulement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = join(process.cwd(), 'dist'); let root = NEW;
const [OLD10] = process.argv.slice(2);
const BASE = '/hybrid2027/'; const PORT = Number(process.env.V128_PORT) || 5341;
const SFX = engineName === 'webkit' ? '-webkit' : '';
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const tmp = join(tmpdir(), `h27-v128-${Date.now()}`); mkdirSync(tmp, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = [], external = [];
const clock = (d, h, m = 0, tz = '-05:00') => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${tz}`);
const SUN = '2027-01-10', MON = '2027-01-11', WED = '2027-01-13', NEXT = '2027-01-17'; // 2027-01-10 est un dimanche
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
ajv.addSchema(sc('program.schema.json'), 'program.schema.json'); ajv.addSchema(sc('weekly-report.schema.json'), 'wr'); ajv.addSchema({ ...sc('historique/weekly-report-1.11.schema.json'), $id: 'wr1.11' }, 'wr1.11');
const invalid = (d) => ['wr', 'wr1.11'].map((s) => (ajv.validate(s, d) ? '' : ajv.errorsText(ajv.errors))).join('').slice(0, 300);

const HOOK = () => {
  window.__FORCE_SW__ = true;
  const open = indexedDB.open.bind(indexedDB); window.__conns = [];
  indexedDB.open = (...a) => { const r = open(...a); r.addEventListener('success', () => window.__conns.push(r.result)); return r; };
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (...a) { if (window.__failIDB) throw new DOMException('Panne simulée', 'QuotaExceededError'); return tx.apply(this, a); };
};
let ctx, pg;
async function start(profile, now = clock(SUN, 8)) {
  ctx = await engine.launchPersistentContext(join(tmp, profile), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
  await ctx.addInitScript(HOOK); await ctx.clock.setFixedTime(now);
  pg = ctx.pages()[0] || await ctx.newPage(); pg.setDefaultTimeout(12000);
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(200);
}
const wait = (ms = 200) => pg.waitForTimeout(ms);
const tab = async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await wait(); };
const today = () => tab('Aujourd’hui');
const idb = (store) => pg.evaluate((s) => new Promise((ok) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains(s)) { d.close(); ok([]); return; } const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { ok(q.result); d.close(); }; }; }), store);
const dl = async (loc) => { const d = pg.waitForEvent('download', { timeout: 10000 }); await loc.click(); const x = await d; const p = join(tmp, `${Date.now()}-${x.suggestedFilename()}`); await x.saveAs(p); return { p, text: readFileSync(p, 'utf8') }; };
const EXJ = (f) => JSON.parse(readFileSync('examples/' + f, 'utf8'));
const settings = async () => { await today(); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.waitForSelector('[data-settings-section=supplements]'); };
const file = (n, o) => { const p = join(tmp, n); writeFileSync(p, JSON.stringify(o)); return p; };
const back = async () => { await pg.getByRole('button', { name: 'Retour' }).first().click(); await wait(); };
const exportScreen = async () => { await tab('Coaching'); await pg.getByRole('button', { name: /EXPORTER MON BILAN/ }).click(); await pg.getByRole('button', { name: 'JSON', exact: true }).waitFor(); };
const files = async () => ({ j: JSON.parse((await dl(pg.getByRole('button', { name: 'JSON', exact: true }))).text), md: (await dl(pg.getByRole('button', { name: 'Markdown', exact: true }))).text });
const opt = (t) => pg.locator('label.list-item', { hasText: t }).locator('input');
const row = (r, d) => r.j.crossAnalysis.daily.find((x) => x.date === d);
const openMenuImport = async () => { await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]'); };
const importMenu = async (o, n = 'menu.json') => { await openMenuImport(); await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file(n, o)); await pg.waitForSelector('[data-import-preview]'); };
const openAdjust = async () => { await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MA PROGRAMMATION AJUSTÉE/ }).click(); await pg.locator('input[type=file]').waitFor({ state: 'attached' }); };
const MENU = EXJ('exemple-menu-7-jours.json'); const D = (n) => `2027-01-${String(n).padStart(2, '0')}`;

/* C1. Sans programme ni menu, aucune donnée */
await start('p', clock(D(4), 9)); await tab('Coaching');
const labels = async () => (await pg.locator('.screen .btn.block').allInnerTexts()).map((x) => x.trim()).filter((x) => /^(EXPORTER|IMPORTER)/.test(x));
const l1 = await labels(); await exportScreen(); const r1 = await files();
ok('C1', 'Sans programme, sans menu, sans donnée : bilan 1.12 valide, 28 jours non renseignés, aucun zéro inventé', !invalid(r1.j) && r1.j.schemaVersion === '1.12' && r1.j.program === null && r1.j.crossAnalysis.daily.length === 28 && r1.j.crossAnalysis.daily.every((d) => d.nutritionStatus === 'notLogged' && d.consumedKcal === null && d.waterMl === null && d.dayType === 'undetermined') && new Set(l1).size === l1.length, `${invalid(r1.j)} (${l1.join(' · ')})`);
/* C2. Programme et menu importés depuis Coaching ; journées complète, partielle, absente */
await back(); await today(); await pg.getByRole('button', { name: 'Importer mon programme' }).first().click(); await pg.getByRole('button', { name: 'Exemple 12 semaines' }).click(); await pg.waitForSelector('text=Aperçu'); await pg.getByRole('button', { name: 'Confirmer l’importation' }).click(); await pg.locator('.sheet .btn').filter({ hasText: 'Importer' }).last().click(); await wait(600); await wait(400);
await importMenu(MENU); const beforeOk = (await idb('nutritionPlans')).length; await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
await tab('Coaching'); const l2 = await labels();
ok('C2', 'Coaching regroupe le parcours : un export, un import sportif, un import de menu, sans doublon ; rien d’enregistré avant confirmation', l2.length === 3 && /^EXPORTER/.test(l2[0]) && /PROGRAMMATION/.test(l2[1]) && /MENU/.test(l2[2]) && beforeOk === 0 && (await idb('nutritionPlans')).length === 1 && (await pg.locator('.tabbar button').count()) === 5, `(${l2.join(' · ')})`);
const at = async (d, h = 9, p = 'p') => { await ctx.close(); await start(p, clock(d, h)); };
await today(); await pg.locator('[data-water-add]').first().click(); await wait(); await tab('Nutrition'); await pg.locator('[data-confirm-day]').click(); await wait(500);
await at(D(5)); await tab('Nutrition'); await pg.locator('.journal-main').first().click(); await pg.locator('[data-eat-planned]').click(); await wait(500);
await at(D(7)); await exportScreen(); const r3 = await files(); const d4 = row(r3, D(4)), d5 = row(r3, D(5)), d6 = row(r3, D(6)), d7 = row(r3, D(7));
ok('C3', 'Journée complète, partielle, non renseignée et en cours distinguées ; eau reliée à la date', !invalid(r3.j) && d4.nutritionStatus === 'complete' && d4.consumedComplete && d4.consumedKcal === 1905 && d4.waterMl > 0 && d5.nutritionStatus === 'partial' && !d5.consumedComplete && d5.mealsDocumented === 1 && d6.nutritionStatus === 'notLogged' && d6.consumedKcal === null && d6.waterMl === null && d7.inProgress === true, invalid(r3.j));
ok('C4', 'Rapport à copier : tableau par jour, minimum signalé, consigne d’analyse conjointe ; deux formats de réponse', /\| 2027-01-04 \|.*complet 5\/5 \| 1905/.test(r3.md) && /\| 2027-01-05 \|.*partiel 1\/5 \| ≥ /.test(r3.md) && !/\| 2027-01-06 \|.*(jeûne|\| 0 kcal)/.test(r3.md) && /jamais une preuve de cause/.test(r3.md) && r3.j.expectedResponse.nutrition.format === 'hybrid2027.nutritionPlan' && /hybrid2027\.adjustment/.test(r3.md));
await pg.screenshot({ path: join(shots, `v128-export${SFX}.png`), fullPage: true });
if (engineName !== 'webkit') { await ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await pg.getByRole('button', { name: 'Copier le rapport' }).click(); await wait(400); const clip = await pg.evaluate(() => navigator.clipboard.readText()); ok('C5', '« Copier le rapport » contient le tableau croisé, sans fichier JSON à joindre', clip.includes('## Données croisées par jour') && clip.includes('| 2027-01-04 |')); }
const poidsOff = !(await opt('Poids hebdomadaire').isChecked()); await opt('Nutrition (objectifs').uncheck(); await opt('Hydratation').uncheck(); await wait(); const r6 = await files(); await opt('Nutrition (objectifs').check(); await opt('Hydratation').check(); await wait();
ok('C6', 'Nutrition et Hydratation décochées : absentes partout ; poids décoché par défaut', poidsOff && !invalid(r6.j) && !/consumed|waterMl|nutritionStatus/.test(JSON.stringify([r6.j.crossAnalysis, r6.j.summaries, r6.j.comparison])) && !r6.j.nutrition && !r6.j.hydration && !r6.j.weeklyWeight);
/* C7 et C8. Réponses du coach : mauvais fichier orienté, aucune application sans confirmation, raisons retrouvées au bilan suivant */
const adj = EXJ('adjustment-semaine-2.json'); const nVer = async () => (await idb('versions')).length; const v0 = await nVer(); const p0 = (await idb('nutritionPlans')).length;
await openAdjust(); await pg.locator('input[type=file]').setInputFiles(file('menu2.json', MENU)); await wait(400); const m1 = await pg.locator('.screen').innerText(); const acc = await pg.getByRole('button', { name: /^Accepter et créer/ }).count();
await back(); await openMenuImport(); await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('ajust.json', adj)); await wait(400); const m2 = await pg.locator('.screen').innerText();
ok('C7', 'Menu dans l’import sportif, ajustement dans l’import de menu : refus clair avec le bon endroit, rien d’enregistré', /Importer mon menu de la semaine/.test(m1) && acc === 0 && /Importer ma programmation ajustée/.test(m2) && await nVer() === v0 && (await idb('nutritionPlans')).length === p0);
await back(); await openAdjust(); await pg.locator('input[type=file]').setInputFiles(file('ajust2.json', adj)); await pg.getByRole('button', { name: /^Accepter et créer/ }).waitFor(); const vPreview = await nVer(); await pg.getByRole('button', { name: /^Accepter et créer/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Annuler', exact: true }).click(); await wait(300); const vCancel = await nVer();
await pg.getByRole('button', { name: /^Accepter et créer/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Appliquer', exact: true }).click(); await wait(700); const vApplied = await nVer(); await exportScreen(); const r8 = await files();
ok('C8', 'Ajustement : aperçu, annulation sans effet, application confirmée ; ses raisons figurent dans le bilan', vPreview === v0 && vCancel === v0 && vApplied === v0 + 1 && !invalid(r8.j) && r8.j.programChanges.length === 1 && r8.j.programChanges[0].changes.length === adj.changes.length && r8.md.includes(adj.changes[0].change) && (await idb('nutritionLogs')).length === 6, `(${r8.j.programChanges[0]?.changes.length} raison(s))`);
/* C9. Menu ajusté : nouvelle version, journal conservé */
const m9 = JSON.parse(JSON.stringify(MENU)); m9.plan.version = 2; m9.plan.days[6].meals[0].name = 'Déjeuner ajusté (fictif)'; await importMenu(m9, 'menu-v2.json'); const p9 = (await idb('nutritionPlans')).length; await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]'); await exportScreen(); const r9 = await files();
ok('C9', 'Menu ajusté : importé après confirmation, version remplacée indiquée, repas déjà notés inchangés', p9 === 1 && !invalid(r9.j) && r9.j.nutrition.menus.some((m) => m.version === 2 && m.replacesVersion === 1) && row(r9, D(4)).consumedKcal === 1905 && (await idb('nutritionLogs')).length === 6);
/* C10. Sauvegarde */
await settings(); const bk = await dl(pg.getByRole('button', { name: 'Sauvegarde complète (JSON)' })); const stores = ['versions', 'nutritionPlans', 'nutritionLogs', 'hydrationLogs']; const snap = async () => JSON.stringify(await Promise.all(stores.map(async (s) => (await idb(s)).sort((a, b) => a.id.localeCompare(b.id))))); const s0 = await snap(); const c0 = JSON.stringify(r9.j.crossAnalysis);
await settings(); await pg.locator('input[type=file]').setInputFiles(bk.p); await pg.getByRole('button', { name: /^Restaurer \(remplace/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Restaurer', exact: true }).click(); await pg.waitForSelector('.tabbar'); await wait(500); await exportScreen(); const r10 = await files();
ok('C10', 'Sauvegarde 1.5 inchangée : après restauration, mêmes données et mêmes données croisées', JSON.parse(bk.text).schemaVersion === '1.5' && await snap() === s0 && JSON.stringify(r10.j.crossAnalysis) === c0);
/* C11. Rendu */
const over = () => pg.evaluate(() => { let n = document.documentElement.scrollWidth - innerWidth > 1 ? 1 : 0; for (const e of document.querySelectorAll('.screen .btn')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 1)) n++; } return n; });
const bad11 = []; for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932]]) for (const font of w === 320 ? [0, 1] : [0]) {
  await pg.setViewportSize({ width: w, height: h }); await tab('Coaching'); const tag = font ? await pg.addStyleTag({ content: 'body, button { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' }) : null;
  const a = await over(); await pg.screenshot({ path: join(shots, `v128-coaching-${w}${font ? '-large' : ''}${SFX}.png`), fullPage: true }); await pg.getByRole('button', { name: /EXPORTER MON BILAN/ }).click(); await pg.getByRole('button', { name: 'Afficher l’aperçu Markdown' }).click(); await wait(); const b = await over(); await pg.screenshot({ path: join(shots, `v128-apercu-${w}${font ? '-large' : ''}${SFX}.png`) }); if (a || b) bad11.push([w, font, a, b]); if (tag) await tag.evaluate((e) => e.remove()); await back();
}
ok('C11', 'Coaching et export à 320, 375, 390 et 430 px, et avec une police large : aucun débordement', !bad11.length, bad11.length ? JSON.stringify(bad11) : '');
/* C12. Hors ligne */
await pg.setViewportSize({ width: 390, height: 844 }); await pg.evaluate(() => Promise.race([navigator.serviceWorker?.ready, new Promise((r) => setTimeout(r, 8000))]).then(() => true)); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(500);
await ctx.setOffline(true); await pg.reload().catch(() => {}); const offl = await pg.waitForSelector('.tabbar', { timeout: 10000 }).then(() => true).catch(() => false); let r12 = null; if (offl) { await exportScreen(); r12 = await files(); }
await ctx.setOffline(false); ok('C12', 'Hors ligne : bilan consolidé généré', offl && r12 && !invalid(r12.j) && row(r12, D(4)).consumedKcal === 1905); await ctx.close();
/* C13. Passage depuis la 1.2.7-rc.1 */
const settled = async (s) => { let last = -1, same = 0; for (let i = 0; i < 60 && same < 3; i++) { const n = (await idb(s)).length; same = n > 0 && n === last ? same + 1 : 0; last = n; await wait(250); } return same >= 3; };
const ST = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'recoveryLogs', 'nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodLibrary', 'hydrationLogs', 'supplements', 'supplementLogs'];
if (!OLD10 || !existsSync(join(OLD10, 'index.html'))) ok('C13', 'Passage depuis la 1.2.7-rc.1', false, '(build absent)');
else {
  root = OLD10; await start('m', clock(D(10), 14)); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); const loaded = await settled('recovery'); await settled('nutritionMeals').catch(() => 0);
  const bef = {}; for (const s of ST) bef[s] = JSON.stringify(await idb(s)); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(500); await exportScreen(); const o = await files();
  root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await settled('readiness'); const diff = []; for (const s of ST) if (JSON.stringify(await idb(s)) !== bef[s]) diff.push(s); await exportScreen(); const n = await files();
  // Tout ce que contenait le bilan 1.11 est conservé à l'identique (ajouts seulement)
  const lost = []; const cmp = (a, b, p) => { if (/^(generatedAt|schemaVersion|coachInstruction)$/.test(p) || /(\.|^)(note|dataNature.*)$/.test(p)) return; if (a && typeof a === 'object') { if (!b || typeof b !== 'object') { lost.push(p); return; } for (const k of Object.keys(a)) cmp(a[k], b[k], p ? `${p}.${k}` : k); } else if (a !== b) lost.push(p); }; cmp(o.j, n.j, '');
  ok('C13', 'Passage depuis la 1.2.7-rc.1 : données identiques, contenu du bilan 1.11 conservé, ajouts seulement', loaded && !diff.length && o.j.schemaVersion === '1.11' && n.j.schemaVersion === '1.12' && !invalid(n.j) && !lost.length, `${diff.join()} ${lost.slice(0, 5).join(', ')}`); await ctx.close();
}
/* C15. IN-06 : entraînement, repos prévu, indéterminé (démo : séances lundi, mardi et jeudi), sans rien demander */
{
  root = NEW; await start('t', clock(D(10), 14)); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); await settled('recovery'); await settled('nutritionMeals').catch(() => 0); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(500);
  await exportScreen(); const r = await files(); const c = r.j.crossAnalysis; const n = (t) => c.daily.filter((d) => d.dayType === t).length;
  const realized = new Set((await idb('logs')).filter((l) => l.status !== 'skipped').map((l) => l.date)); const start0 = (await idb('versions'))[0].content.startDate;
  const rest = c.daily.filter((d) => d.dayType === 'plannedRest');
  ok('C15', 'Démo : entraînement, repos prévu et indéterminé distingués ; avant le programme et aujourd’hui, jamais « repos »', !invalid(r.j) && rest.length >= 6 && rest.every((d) => d.date >= start0 && d.date < D(10) && !realized.has(d.date) && [3, 5, 6, 0].includes(new Date(d.date + 'T12:00:00').getDay())) && c.daily.filter((d) => d.date < start0 && !realized.has(d.date)).every((d) => d.dayType === 'undetermined') && row(r, D(10)).dayType === 'undetermined' && c.dayTypes.training.days === n('training') && c.dayTypes.rest.days === rest.length && c.dayTypes.undetermined.days === n('undetermined') && /\| repos prévu \| 0 \| 0 \|/.test(r.md) && /journée\(s\) indéterminée\(s\)/.test(r.md), `(${n('training')} entraînement, ${rest.length} repos prévu, ${n('undetermined')} indéterminé) ${invalid(r.j)}`);
  await ctx.close();
}
ok('C14', 'Aucune requête externe, aucune erreur JavaScript', !external.length && !errs.length, `(${[...external, ...errs].slice(0, 3).join(' | ')})`);
srv.close(); writeFileSync(join(shots, `v128${SFX}.json`), JSON.stringify(res, null, 2));
const bad = res.filter((x) => !x.pass).length; console.log(`\n${res.length - bad}/${res.length} vérifications réussies (${engineName}).`); process.exit(bad ? 1 : 0);
