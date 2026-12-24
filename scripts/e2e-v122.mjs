/**
 * Tests de la V1.2.2 — analyse alimentaire assistée par IA (photos, demandes, résultats), bilan 1.8, sauvegarde 1.3.
 *   node scripts/build.mjs && node scripts/e2e-v122.mjs [<build-1.2.1-rc.1>]
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge fixée au mercredi 6 janvier 2027, 12 h 30 (Toronto) : le menu exemple (4 → 10 janvier) est en cours.
 * K16 : migration depuis la 1.2.1-rc.1 (tests/fixtures/build-1.2.1-rc.1.zip, base v7) vers la base v8, journal intact.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';
import sharp from 'sharp';

const NEW = join(process.cwd(), 'dist'); const V121 = process.argv[2];
const BASE = '/hybrid2027/';
let root = NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const SFX = engineName === 'webkit' ? '-webkit' : '';
const tmpFiles = join(tmpdir(), `h27-v122-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5322;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const NOW = '2027-01-06T17:30:00Z'; const TODAY = '2027-01-06';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const opts = (w = 390, h = 844) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); }); };
async function persistent(profile, w, h, now = NOW) {
  const ctx = await engine.launchPersistentContext(profile, opts(w, h));
  await ctx.clock.setFixedTime(new Date(now));
  const pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);
  return { ctx, pg };
}
const H = (pg) => ({
  btn: (n, exact = false) => pg.getByRole('button', { name: n, exact }).first(),
  tab: async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(250); },
  sub: async (n) => { await pg.getByRole('tab', { name: n, exact: true }).first().click(); await pg.waitForTimeout(200); },
  idb: (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res(null); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store),
  meta: () => pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, stores: [...r.result.objectStoreNames] }); r.result.close(); }; })),
  back: async () => { await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(250); },
  closeSheet: async () => { for (let i = 0; i < 3 && await pg.locator('.sheet').count(); i++) { await pg.locator('.sheet').last().getByRole('button', { name: 'Fermer' }).first().click(); await pg.waitForTimeout(200); } },
});
const example = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const EX = 'exemple-menu-2027-s01#1';
const M = (s) => `${EX}:${s}`;
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return p; };
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
for (const f of ['program.schema.json', 'adjustment.schema.json', 'weekly-report.schema.json', 'food-analysis-request.schema.json', 'food-analysis-result.schema.json']) ajv.addSchema(sc(f), f);
// Photos fictives générées (aucune photo réelle) : grande photo de repas 3000 × 2000, étiquette 900 × 1400
const bigPhoto = join(tmpFiles, 'repas.jpg'); await sharp({ create: { width: 3000, height: 2000, channels: 3, background: { r: 200, g: 150, b: 90 } } }).jpeg({ quality: 95 }).toFile(bigPhoto);
const labelPhoto = join(tmpFiles, 'etiquette.png'); await sharp({ create: { width: 900, height: 1400, channels: 3, background: { r: 245, g: 245, b: 240 } } }).png().toFile(labelPhoto);

const prof = join(tmpdir(), `h27-v122-${Date.now()}`);
let { ctx, pg } = await persistent(prof); let h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
const logs = async () => (await h.idb('nutritionLogs')) || [];
const photos = async () => (await h.idb('foodPhotos')) || [];
const journal = async (date = TODAY) => {
  await h.tab('Nutrition'); await h.sub('Journal');
  for (let i = 0; i < 40; i++) { const cur = await pg.locator('[data-journal]').getAttribute('data-journal'); if (cur === date) break; await pg.getByRole('button', { name: cur < date ? 'Jour suivant' : 'Jour précédent' }).click(); await pg.waitForTimeout(80); }
};
const consumedK = async () => pg.locator('[data-macro-summary] [data-macro-row=kcal]').getAttribute('data-consumed');
const openRow = async (id) => { await pg.locator(`[data-journal-row="${id}"] .journal-main`).click(); await pg.waitForSelector('[data-meal-sheet], [data-log-sheet]'); };
const addPhotos = async (scope, kind, path, n) => { await pg.locator(`${scope} [data-photo-input=${kind}]`).setInputFiles(path); await pg.waitForFunction(([s, k]) => document.querySelector(s)?.querySelectorAll('[data-photo]').length >= k, [scope, n], { timeout: 15000 }); };
const download = async (click) => { const dl = pg.waitForEvent('download', { timeout: 10000 }); await click(); const d = await dl; const p = join(tmpFiles, `${Date.now()}-${d.suggestedFilename()}`); await d.saveAs(p); return { path: p, name: d.suggestedFilename() }; };
const openAnalyses = async () => { await journal(); await pg.locator('[data-analyses-link]').click(); await pg.waitForSelector('[data-analyses-screen]'); };
const importResult = async (obj, name = 'resultat.json') => { await pg.locator('[data-result-import] input[type=file]').setInputFiles(file(name, obj)); await pg.waitForSelector('[data-result-preview], [data-result-error]'); };

// Démo (entraînement) + menu exemple
await h.btn('Réglages et données').click(); await h.btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(400);
await h.tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]');
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', example)); await pg.waitForSelector('[data-import-preview]');
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
await journal(); await pg.locator(`[data-check="${M('d3-dej')}"]`).click(); await pg.waitForTimeout(300);
const kBefore = await consumedK();

/* ============ K1. Repas sans macros : description, quantités, photos du repas et de l'étiquette ============ */
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-description]').fill('Bol de riz, poulet teriyaki et brocoli');
await pg.locator('[data-spont-quantities]').fill('1 grand bol');
await addPhotos('[data-spontaneous]', 'meal', bigPhoto, 1);
await addPhotos('[data-spontaneous]', 'label', labelPhoto, 2);
await pg.screenshot({ path: join(shots, `v122-saisie-photos${SFX}.png`) });
await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(400);
const L1 = await logs(); const bol = L1.find((l) => l.origin === 'spontaneous'); const P1 = await photos();
const big = P1.find((p) => p.kind === 'meal'); const lab = P1.find((p) => p.kind === 'label');
const row1 = pg.locator(`[data-journal-row="${bol?.id}"]`);
const chip1 = await row1.locator('[data-analysis-chip]').getAttribute('data-analysis-chip').catch(() => null);
ok('K1', 'Saisie d’un repas sans macros, avec description, quantités et photos (repas + étiquette)',
  bol && bol.name === 'Bol de riz, poulet teriyaki et brocoli' && bol.quantities === '1 grand bol' && bol.pendingAnalysis === true && !bol.ownValues && bol.photoIds.length === 2 && P1.length === 2
  && big.width === 1280 && big.height === 853 && /^data:image\/jpeg/.test(big.dataUrl) && big.bytes < 400000 && lab.ref === `hyb-${lab.id}.jpg` && P1.every((p) => p.logId === bol.id)
  && chip1 === 'to_analyze' && (await consumedK()) === kBefore && Number(await pg.locator('[data-macro-summary] [data-macro-row=kcal]').getAttribute('data-consumed-unknown')) >= 1,
  `(enregistré tout de suite, sans valeurs ni nom obligatoire ; photo 3000×2000 réduite à ${big?.width}×${big?.height} (${Math.round((big?.bytes || 0) / 1024)} Ko) ; « À analyser » ; consommé inchangé (${kBefore} kcal + ?))`);

/* ============ K2. Repas du menu remplacé : description et photo, sans valeurs ============ */
await openRow(M('d3-din')); await pg.locator('[data-eat-replace]').click(); await pg.waitForSelector('[data-log-sheet]');
await pg.locator('[data-log-name]').fill('Sandwich au poulet du café'); await pg.locator('[data-log-quantities]').fill('1 sandwich');
await addPhotos('[data-log-sheet]', 'meal', bigPhoto, 1);
await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(400); await h.closeSheet();
const sand = (await logs()).find((l) => l.id === `eat:${M('d3-din')}`);
ok('K2', 'Repas du menu remplacé, décrit et photographié, sans connaître les macros', sand?.status === 'replaced' && sand.pendingAnalysis === true && sand.photoIds?.length === 1 && (await photos()).length === 3 && (await pg.locator(`[data-journal-row="${M('d3-din')}"] [data-analysis-chip]`).getAttribute('data-analysis-chip')) === 'to_analyze',
  '(statut « Remplacé », « À analyser », 1 photo)');

/* ============ K3. Suppression d'une photo ============ */
await openRow(bol.id); await pg.waitForSelector('[data-log-sheet] [data-photo-picker]');
await pg.locator(`[data-log-sheet] [data-photo-remove="${lab.id}"]`).click(); await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(400);
const bol3 = (await logs()).find((l) => l.id === bol.id); const P3 = await photos();
ok('K3', 'Suppression d’une photo associée à un repas', bol3.photoIds.length === 1 && bol3.photoIds[0] === big.id && !P3.some((p) => p.id === lab.id) && P3.length === 2 && bol3.revision === 2, '(photo de l’étiquette retirée du repas et de l’appareil ; révision du repas 1 → 2)');

/* ============ K4. Demande individuelle (un repas) : JSON valide, photos citées, jamais intégrées ============ */
await openRow(M('d3-din')); await pg.locator('[data-request-one]').click(); await pg.waitForSelector('[data-request-panel]');
const one = await download(() => pg.locator('[data-download-request]').click());
const req1 = JSON.parse(readFileSync(one.path, 'utf8')); const req1ok = ajv.validate('food-analysis-request.schema.json', req1); const req1err = ajv.errorsText();
const sand4 = (await logs()).find((l) => l.id === `eat:${M('d3-din')}`);
ok('K4', 'Exportation d’une demande d’analyse individuelle', req1ok && req1.meals.length === 1 && req1.meals[0].mealRef === sand.id && req1.meals[0].revision === sand.revision && req1.meals[0].date === TODAY && req1.meals[0].context === 'replaced' && req1.meals[0].plannedMeal && req1.meals[0].photos.length === 1 && !readFileSync(one.path, 'utf8').includes('base64') && sand4.analysis?.status === 'awaiting' && sand4.revision === sand.revision,
  `(schéma ${req1ok ? 'valide' : 'INVALIDE : ' + req1err} ; repas remplacé, date réelle, révision ${req1.meals[0].revision}, 1 référence de photo, aucune image dans le JSON ; repas « En attente de résultat »)`);

/* ============ K5. Demande groupée + photos transmises séparément ============ */
await h.back(); await h.closeSheet();
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-name]').fill('Pâtes chez des amis'); await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(300);
const pates = (await logs()).find((l) => l.name === 'Pâtes chez des amis');
await openAnalyses();
const queue = await pg.locator('[data-queue-row]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-queue-row')}|${e.getAttribute('data-queue-status')}`));
await pg.locator(`[data-queue-check="${sand.id}"]`).check();
await pg.locator('[data-build-request]').click(); await pg.waitForSelector('[data-request-panel]');
const grp = await download(() => pg.locator('[data-download-request]').click());
const req2 = JSON.parse(readFileSync(grp.path, 'utf8')); const req2ok = ajv.validate('food-analysis-request.schema.json', req2);
const phDl = []; const phListener = (d) => phDl.push(d.suggestedFilename()); pg.on('download', phListener);
await pg.locator('[data-download-photos]').click(); await pg.waitForTimeout(1200); pg.off('download', phListener);
const refs = req2.meals.flatMap((m) => m.photos.map((p) => p.ref)).sort();
await pg.screenshot({ path: join(shots, `v122-demande${SFX}.png`), fullPage: true });
const L5 = await logs();
ok('K5', 'Exportation groupée de plusieurs repas en attente ; photos transmises séparément du JSON',
  req2ok && req2.meals.length === 3 && queue.length === 3 && queue.includes(`${sand.id}|awaiting`) && refs.length === 2 && JSON.stringify(phDl.slice().sort()) === JSON.stringify(refs) && [bol.id, sand.id, pates.id].every((id) => L5.find((l) => l.id === id).analysis?.status === 'awaiting'),
  `(3 repas, dont un déjà en attente renvoyé ; ${phDl.length} photo(s) téléchargée(s), nommées comme dans la demande : ${phDl.join(', ')})`);

/* ============ K6. Import des résultats : aperçu, validation, application ============ */
const reqOf = (id) => req2.meals.find((m) => m.mealRef === id);
const result = { format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', resultId: 'res-k6', requestId: req2.requestId, createdAt: '2027-01-06T18:00:00Z', analyst: { name: 'ChatGPT' }, results: [
  { mealRef: bol.id, revision: reqOf(bol.id).revision, status: 'analyzed', name: 'Bol teriyaki', values: { kcal: 680, proteinG: 41, carbsG: 92, fatG: 14, fiberG: 6 }, items: [{ name: 'Riz', quantity: 200, unit: 'g', values: { kcal: 260 } }], assumptions: ['Bol de 500 ml'], uncertainty: 'medium', basis: ['description', 'quantities', 'photo'] },
  { mealRef: sand.id, revision: reqOf(sand.id).revision, status: 'analyzed', values: { kcal: 610, proteinG: 38, carbsG: 62, fatG: 22 }, assumptions: ['Sandwich de café standard'], uncertainty: 'medium', basis: ['description', 'photo'] },
  { mealRef: pates.id, revision: reqOf(pates.id).revision, status: 'needs_info', values: { kcal: null }, questions: ['Quelle quantité de pâtes ?', 'Quelle sauce ?'], uncertainty: 'high' },
] };
const resOk = ajv.validate('food-analysis-result.schema.json', result);
await importResult(result);
const states6 = await pg.locator('[data-result-line]').evaluateAll((els) => els.map((e) => e.getAttribute('data-line-state')));
const checked6 = await pg.locator('[data-line-check]:checked').count();
const untouched6 = JSON.stringify(await logs()) === JSON.stringify(L5);
await pg.screenshot({ path: join(shots, `v122-resultat-apercu${SFX}.png`), fullPage: true });
await pg.locator('[data-apply-result]').click(); await pg.waitForSelector('[data-result-applied]');
const L6 = await logs(); const bol6 = L6.find((l) => l.id === bol.id); const sand6 = L6.find((l) => l.id === sand.id); const pates6 = L6.find((l) => l.id === pates.id);
await journal(); const k6 = await consumedK();
ok('K6', 'Importation des résultats : aperçu et validation avant application, puis application en une fois',
  resOk && untouched6 && states6.every((s) => s === 'ok') && checked6 === 3 && bol6.analysis.status === 'analyzed' && bol6.ownValues.kcal === 680 && bol6.ownValues.source === 'ai_estimate' && bol6.analysis.result.assumptions[0] === 'Bol de 500 ml' && bol6.analysis.result.uncertainty === 'medium' && bol6.analysis.result.analyst.name === 'ChatGPT'
  && sand6.analysis.status === 'analyzed' && pates6.analysis.status === 'needs_info' && pates6.pendingAnalysis === true && !pates6.ownValues && Number(k6) === Number(kBefore) + 680 + 610,
  `(rien n’est modifié pendant l’aperçu ; 2 repas analysés (valeurs « Estimation du coach IA », hypothèses, incertitude, provenance) ; 1 repas « À préciser » ; consommé ${kBefore} → ${k6} kcal)`);

/* ============ K7. Doublon : le même résultat réimporté ne s'applique pas deux fois ============ */
await openAnalyses(); await importResult(result);
const states7 = await pg.locator('[data-result-line]').evaluateAll((els) => els.map((e) => e.getAttribute('data-line-state')));
const applyDisabled7 = await pg.locator('[data-apply-result]').isDisabled();
ok('K7', 'Protection contre les doublons (même resultId réimporté)', states7.filter((s) => s === 'duplicate').length === 3 && applyDisabled7 && JSON.stringify(await logs()) === JSON.stringify(L6), '(3 lignes « Déjà appliqué », bouton Appliquer désactivé, aucune modification)');

/* ============ K8. « À préciser » : questions, précisions, nouvelle demande ============ */
await journal(); await openRow(pates.id); await pg.waitForSelector('[data-analysis-questions]');
const qs = await pg.locator('[data-analysis-questions]').innerText();
await pg.locator('[data-clarification]').fill('Environ 2 tasses, sauce rosée avec saucisse'); await pg.locator('[data-save-clarification]').click(); await pg.waitForTimeout(300);
await pg.locator('[data-log-sheet] [data-request-one]').click(); await pg.waitForSelector('[data-request-panel]');
const req8 = JSON.parse(await pg.locator('[data-request-json]').inputValue());
ok('K8', '« À préciser » : questions du coach, précisions de l’utilisatrice jointes à la nouvelle demande', /Quelle quantité de pâtes/.test(qs) && req8.meals.length === 1 && req8.meals[0].clarification === 'Environ 2 tasses, sauce rosée avec saucisse' && req8.meals[0].previousQuestions.length === 2,
  '(questions affichées ; précisions enregistrées sans changer la révision ; nouvelle demande avec previousQuestions et clarification)');
await pg.locator('[data-download-request]').click().catch(() => {}); await pg.waitForTimeout(300);

/* ============ K9. Résultat obsolète : repas modifié depuis la demande ============ */
const pates8 = (await logs()).find((l) => l.id === pates.id);
await h.back(); await journal(); await openRow(pates.id);
await pg.locator('[data-log-description]').fill('Pâtes sauce rosée, saucisse italienne'); await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(300);
const pates9 = (await logs()).find((l) => l.id === pates.id);
const stale = { format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', resultId: 'res-k9', requestId: req8.requestId, results: [{ mealRef: pates.id, revision: req8.meals[0].revision, status: 'analyzed', values: { kcal: 820, proteinG: 32, carbsG: 98, fatG: 30 }, uncertainty: 'medium' }] };
await openAnalyses(); await importResult(stale);
const st9 = await pg.locator(`[data-result-line="${pates.id}"]`).getAttribute('data-line-state');
const chk9 = await pg.locator(`[data-line-check="${pates.id}"]`).isChecked(); const dis9 = await pg.locator('[data-apply-result]').isDisabled();
const unchanged9 = (await logs()).find((l) => l.id === pates.id).ownValues === undefined;
await pg.locator(`[data-line-check="${pates.id}"]`).check(); await pg.locator('[data-apply-result]').click(); await pg.waitForSelector('[data-result-applied]');
const pates9b = (await logs()).find((l) => l.id === pates.id);
ok('K9', 'Protection contre les résultats obsolètes (repas modifié après la demande)', pates9.revision === pates8.revision + 1 && st9 === 'stale' && !chk9 && dis9 && unchanged9 && pates9b.ownValues.kcal === 820 && pates9b.analysis.status === 'analyzed',
  `(révision ${pates8.revision} demandée, ${pates9.revision} actuelle : ligne « Obsolète », décochée, rien n’est appliqué sans choix explicite ; appliquée seulement une fois cochée)`);

/* ============ K10. Résultat invalide : refusé, rien n'est modifié ============ */
const L10 = JSON.stringify(await logs());
await importResult({ format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', results: [{ mealRef: bol.id, revision: 1, values: { kcal: -10 } }] }, 'invalide.json');
const err10 = await pg.locator('[data-result-error]').innerText();
await pg.locator('[data-result-import] input[type=file]').setInputFiles(file('demande.json', req2)); await pg.waitForFunction(() => /demande d’analyse/.test(document.querySelector('[data-result-error]')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
const err10b = await pg.locator('[data-result-error]').innerText();
ok('K10', 'Résultat invalide refusé sans aucune modification (et demande importée par erreur reconnue)', /resultId/.test(err10) && /positif/.test(err10) && /demande d’analyse/.test(err10b) && JSON.stringify(await logs()) === L10, '(identifiant manquant, valeur négative ; une demande n’est pas un résultat)');

/* ============ K11. Journal : statuts explicites, noms sur deux lignes, fiche du repas analysé ============ */
await journal();
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
const longName = 'Salade de quinoa, pois chiches et feta au citron';
await pg.locator('[data-spont-name]').fill(longName); await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(300);
const lng = (await logs()).find((l) => l.name === longName);
const chips = await pg.locator('[data-journal-row] [data-analysis-chip]').evaluateAll((els) => els.map((e) => e.getAttribute('data-analysis-chip')));
const nameBox = await pg.locator(`[data-journal-row="${lng.id}"] .clamp2`).evaluate((e) => ({ lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), clipped: e.scrollHeight > e.clientHeight + 1, ws: getComputedStyle(e).whiteSpace }));
const queued = await pg.locator('[data-analyses-link]').getAttribute('data-analyses-link');
await openRow(bol.id); const panel = await pg.locator('[data-analysis-panel]').first().innerText(); const strip = await pg.locator('[data-log-sheet] [data-photo]').count();
await pg.screenshot({ path: join(shots, `v122-repas-analyse${SFX}.png`), fullPage: true }); await h.closeSheet();
await pg.screenshot({ path: join(shots, `v122-journal${SFX}.png`), fullPage: true });
ok('K11', 'Statuts explicites dans le journal ; noms longs sur deux lignes ; fiche du repas analysé', chips.includes('analyzed') && chips.includes('to_analyze') && nameBox.lines === 2 && !nameBox.clipped && nameBox.ws !== 'nowrap' && /Estimation : 680 kcal/.test(panel) && /Hypothèses/.test(panel) && /ChatGPT/.test(panel) && strip === 1 && queued === '1/0',
  `(statuts : ${[...new Set(chips)].join(', ')} ; nom long affiché sur ${nameBox.lines} lignes sans troncature ; estimation, hypothèses et provenance visibles)`);

/* ============ K12. Bilan hebdomadaire 1.8 : renseignés, analysés, en attente, estimés, couverture ============ */
await h.tab('Coaching'); await pg.waitForTimeout(300);
for (let i = 0; i < 3 && !(await pg.locator('.screen .center .small').first().innerText()).match(/\b4 janv\S* →/); i++) { const nx = pg.getByRole('button', { name: 'Semaine suivante' }); if (await nx.isDisabled()) break; await nx.click(); await pg.waitForTimeout(200); }
await h.btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const rp = await download(() => h.btn('JSON', true).click());
const rep = JSON.parse(readFileSync(rp.path, 'utf8')); const repOk = ajv.validate('weekly-report.schema.json', rep); const repErr = ajv.errorsText();
const an = rep.nutrition?.summary.analysis; const mb = rep.nutrition?.meals.find((m) => m.name === 'Bol de riz, poulet teriyaki et brocoli');
const mdp = await download(() => h.btn('Markdown', true).click()); const md = readFileSync(mdp.path, 'utf8');
writeFileSync(join(shots, `v122-bilan${SFX}.json`), JSON.stringify(rep, null, 2)); writeFileSync(join(shots, `v122-bilan${SFX}.md`), md);
await h.back();
ok('K12', 'Bilan hebdomadaire 1.8 : consommations renseignées, analysées, en attente, estimées, couverture', Number(rep.schemaVersion.split('.')[1]) >= 8 && repOk && an && an.analyzed === 3 && an.pending === 1 && an.toAnalyze === 1 && an.estimated >= 3 && an.withPhotos === 2 && an.coveragePct !== null && mb?.analysis.status === 'analyzed' && mb.analysis.uncertainty === 'medium' && mb.consumed.kcal.value === 680 && !!rep.training !== undefined && /Données nutritionnelles/.test(md),
  `(schéma ${repOk ? 'valide' : 'INVALIDE : ' + repErr} ; ${an?.withValues}/${an?.eatenEntries} repas aux calories connues (${an?.coveragePct} %) ; analysés ${an?.analyzed}, en attente ${an?.pending}, estimés ${an?.estimated})`);

/* ============ K13. Sauvegarde 1.3 avec photos, sauvegarde sans photos, restauration ============ */
const snap13 = async () => JSON.stringify({ l: await logs(), p: await photos(), m: await h.idb('nutritionMeals') });
const before13 = await snap13();
await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
const full = await download(() => h.btn('Sauvegarde complète').click()); const bk = JSON.parse(readFileSync(full.path, 'utf8'));
const light = await download(() => pg.locator('[data-backup-nophotos]').click()); const bkl = JSON.parse(readFileSync(light.path, 'utf8'));
const restore = async (path) => {
  await pg.locator('input[type=file]').first().setInputFiles(path); await pg.waitForSelector('text=Restaurer (remplace');
  const warn = await pg.locator('[data-restore-warnings]').innerText().catch(() => '');
  await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(400);
  await h.btn('Réglages et données').click().catch(() => {}); await pg.waitForTimeout(200);
  return warn;
};
const warnLight = await restore(light.path); const lLight = (await logs()).length; const pLight = (await photos()).length;
await journal(); await openRow(bol.id); const missingTxt = await pg.locator('[data-photos-missing]').innerText().catch(() => ''); await h.closeSheet();
await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
await restore(full.path); const after13 = await snap13();
ok('K13', 'Sauvegarde 1.3 (photos comprises) et restauration à l’identique ; sauvegarde allégée sans photos', /^1\.[3-9]$/.test(bk.schemaVersion) && bk.data.foodPhotos.length === 2 && bkl.data.foodPhotos.length === 0 && bkl.photosExcluded === 2 && /absente/.test(warnLight) && lLight === JSON.parse(before13).l.length && pLight === 0 && /absente/.test(missingTxt) && after13 === before13,
  `(sauvegarde complète : ${bk.data.foodPhotos.length} photos ; sans photos : repas conservés, photos manquantes signalées ; restauration complète identique)`);

/* ============ K14. Libérer l'espace : photos des repas analysés ============ */
await openAnalyses(); const st14 = await pg.locator('[data-photo-storage]').innerText();
await pg.locator('[data-free-photos]').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Supprimer les photos' }).last().click(); await pg.waitForTimeout(400);
const L14 = await logs();
ok('K14', 'Gestion de l’espace : suppression groupée des photos des repas analysés, valeurs conservées', /2 photos/.test(st14) && (await photos()).length === 0 && L14.find((l) => l.id === bol.id).ownValues.kcal === 680 && L14.every((l) => !(l.photoIds || []).length), `(« ${st14.split('\n')[1] || st14} » → 0 photo ; estimations intactes)`);

/* ============ K15. Persistance après fermeture et réouverture ============ */
const s15 = JSON.stringify(await logs());
await ctx.close(); ({ ctx, pg } = await persistent(prof)); h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
ok('K15', 'Persistance après fermeture et réouverture', JSON.stringify(await logs()) === s15 && (await h.meta()).v >= 8);

/* ============ K16. Ergonomie iPhone (3 tailles) ============ */
await ctx.close();
const mob = [];
for (const [w, hh, name] of [[375, 667, 'SE'], [390, 844, '15'], [430, 932, 'ProMax']]) {
  const c = await persistent(prof, w, hh); const P = c.pg; const HH = H(P);
  await P.goto(URL0); await P.waitForSelector('.tabbar');
  const over = []; const ovf = async (where) => { if (await P.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) over.push(where); };
  await HH.tab('Nutrition'); await ovf('Journal');
  await P.locator('[data-analyses-link]').click(); await P.waitForSelector('[data-analyses-screen]'); await ovf('Analyses');
  await P.locator('[data-build-request]').click(); await P.waitForSelector('[data-request-panel]'); await ovf('Demande');
  await HH.back(); await P.locator('[data-add-meal]').first().click(); await P.locator('[data-add-choice="describe"]').click(); await P.waitForSelector('[data-spontaneous]'); await ovf('Saisie');
  const btnH = await P.locator('[data-spontaneous] label.btn').first().evaluate((e) => e.getBoundingClientRect().height);
  if (name === 'SE') await P.screenshot({ path: join(shots, `v122-iphone-SE-saisie${SFX}.png`) });
  mob.push({ name, ok: !over.length && btnH >= 36, over, btnH: Math.round(btnH) });
  await c.ctx.close();
}
ok('K16', `Ergonomie iPhone (${engineName}, 3 tailles)`, mob.every((x) => x.ok), `(${mob.map((x) => `${x.name} : ${x.over.length ? 'débordement ' + x.over.join(', ') : 'aucun débordement'}, boutons photo ${x.btnH} px`).join(' ; ')})`);

/* ============ K17. Migration depuis la 1.2.1-rc.1 (base v7 → v8), journal intact ============ */
if (V121 && existsSync(join(V121, 'index.html'))) {
  root = V121;
  const p2 = join(tmpdir(), `h27-v122m-${Date.now()}`);
  const c = await persistent(p2); const HH = H(c.pg); const P = c.pg;
  await P.goto(URL0); await P.waitForSelector('.tabbar');
  await HH.tab('Coaching'); await P.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await P.waitForSelector('[data-import-nutrition]');
  await P.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu-m.json', example)); await P.waitForSelector('[data-import-preview]');
  await P.locator('[data-confirm-import]').click(); await P.waitForSelector('[data-menu-plan]');
  await HH.tab('Nutrition'); await P.locator(`[data-check="${M('d3-dej')}"]`).click(); await P.waitForTimeout(300);
  await P.locator('[data-add-spontaneous]').first().click(); await P.waitForSelector('[data-spontaneous]'); await P.locator('[data-spont-name]').fill('Muffin'); await P.locator('[data-save-spontaneous]').click(); await P.waitForTimeout(300); // ancienne version : pas de choix d’ajout
  const m0 = await HH.meta(); const ST = ['nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'programs', 'logs', 'recovery'];
  const bef = {}; for (const s of ST) bef[s] = JSON.stringify(await HH.idb(s));
  root = NEW; await P.reload(); await P.waitForSelector('.tabbar'); await P.waitForTimeout(800);
  const m1 = await HH.meta(); const diff = []; for (const s of ST) if (JSON.stringify(await HH.idb(s)) !== bef[s]) diff.push(s);
  await HH.tab('Nutrition'); const muffinChip = await P.locator('[data-journal-row] [data-analysis-chip]').first().getAttribute('data-analysis-chip').catch(() => null);
  const link = await P.locator('[data-analyses-link]').getAttribute('data-analyses-link').catch(() => null);
  await c.ctx.close(); rmSync(p2, { recursive: true, force: true });
  ok('K17', 'Migration depuis la 1.2.1-rc.1 (IndexedDB v7 → v8 et plus), sans perte', m0.v === 7 && m1.v >= 8 && m1.stores.includes('foodPhotos') && !diff.length && muffinChip === 'to_analyze' && link === '1/0',
    `(v${m0.v} → v${m1.v} : magasin foodPhotos ajouté ; menus, journal, entraînement et Wellness identiques${diff.length ? ' SAUF ' + diff.join(', ') : ''} ; l’ancien « À analyser » rejoint la file d’analyse)`);
} else ok('K17', 'Migration depuis la 1.2.1-rc.1', false, '(build 1.2.1-rc.1 absent)');

/* ============ K18. Aucune donnée transmise à l'extérieur ============ */
ok('K18', 'Aucune donnée ni photo transmise à l’extérieur', external.length === 0, `(${external.length} requête(s) hors de l’application)`);

if (errs.length) console.log('Erreurs console :', errs.slice(0, 5));
srv.close();
rmSync(prof, { recursive: true, force: true }); rmSync(tmpFiles, { recursive: true, force: true });
writeFileSync(join(shots, `e2e-v122${SFX}.json`), JSON.stringify({ engine: engineName, results: res, errors: errs, external }, null, 2));
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Analyse alimentaire » réussis (${engineName})${errs.length ? ` · ${errs.length} erreur(s) console` : ''}`);
process.exit(failed || errs.length ? 1 : 0);
