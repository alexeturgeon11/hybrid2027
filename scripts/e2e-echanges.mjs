/**
 * Échanges nutritionnels avec le coach IA, SANS programme d'entraînement (audit du 2026-12-20).
 *   node scripts/build.mjs && node scripts/e2e-echanges.mjs
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge fixée au mercredi 6 janvier 2027 (le menu exemple, 4 → 10 janvier, est en cours).
 *
 * Vérifie que chaque échange déjà livré est accessible et fonctionne depuis une application neuve, sans programme :
 * import du menu, import de la bibliothèque (aliments et recettes), export des repas à analyser, import des résultats
 * (valeurs appliquées sans aucun calcul manuel), contrats JSON respectés. Aucune donnée personnelle : fichiers fictifs.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = process.argv[2] || join(process.cwd(), 'dist');
const BASE = '/hybrid2027/';
const tmpFiles = join(tmpdir(), `h27-ech-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5325;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(NEW, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const NOW = '2027-01-06T17:30:00Z'; const TODAY = '2027-01-06';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); }); };
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
for (const f of ['nutrition-plan.schema.json', 'food-library.schema.json', 'food-analysis-request.schema.json', 'food-analysis-result.schema.json']) ajv.addSchema(sc(f), f);
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return p; };
const menu = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const library = JSON.parse(readFileSync('examples/exemple-bibliotheque.json', 'utf8'));

const prof = join(tmpdir(), `h27-ech-${Date.now()}`);
const ctx = await engine.launchPersistentContext(prof, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
await ctx.clock.setFixedTime(new Date(NOW));
const pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const tab = async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await pg.waitForTimeout(250); };
const sub = async (n) => { await pg.getByRole('tab', { name: n, exact: true }).first().click(); await pg.waitForTimeout(200); };
const back = async () => { await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(250); };
const visible = (sel) => pg.locator(sel).first().isVisible().catch(() => false);
const download = async (click) => { const dl = pg.waitForEvent('download', { timeout: 10000 }); await click(); const d = await dl; const p = join(tmpFiles, `${Date.now()}-${d.suggestedFilename()}`); await d.saveAs(p); return p; };

await pg.goto(URL0); await pg.waitForSelector('.tabbar');

/* E1. Application neuve, sans programme ni menu : les trois accès Nutrition sont visibles */
await tab('Nutrition');
const e1 = { menu: await pg.getByRole('button', { name: /Importer mon menu/ }).first().isVisible().catch(() => false), analyses: await visible('[data-analyses-link]'), library: await visible('[data-open-library]') };
ok('E1', 'Sans programme d’entraînement : import du menu, analyses et bibliothèque visibles dans Nutrition', (await idb('programs')).length === 0 && e1.menu && e1.analyses && e1.library, `(${JSON.stringify(e1)})`);

/* E2. Coaching sans programme : la carte d'import du menu reste proposée */
await tab('Coaching');
const e2 = await visible('[data-coaching-nutrition]') && await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).isVisible();
ok('E2', 'Sans programme : Coaching propose l’import du menu de la semaine', e2);

/* E3. Import du menu (menus et recettes) depuis Nutrition, sans programme */
await tab('Nutrition'); await pg.getByRole('button', { name: /Importer mon menu/ }).first().click(); await pg.waitForSelector('[data-import-nutrition]');
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', menu)); await pg.waitForSelector('[data-import-preview]');
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const plans = await idb('nutritionPlans');
ok('E3', 'Import d’un menu hybrid2027.nutritionPlan 1.0 (journées, repas, recettes), sans programme', ajv.validate('nutrition-plan.schema.json', menu) && plans.length === 1 && (plans[0].content?.recipes?.length ?? plans[0].recipes?.length ?? 0) > 0, `(${plans.length} menu enregistré)`);

/* E4. Import de la bibliothèque (aliments, recettes, repas habituels), sans programme */
await tab('Nutrition'); await pg.locator('[data-open-library]').click(); await pg.waitForSelector('[data-library-screen="browse"]');
await pg.locator('[data-lib-import]').click(); await pg.waitForSelector('[data-lib-import-screen]');
await pg.locator('[data-lib-import-screen] input[type=file]').setInputFiles(file('bibliotheque.json', library));
await pg.waitForFunction((n) => document.querySelectorAll('[data-lib-line]').length === n, library.entries.length, { timeout: 8000 }).catch(() => {});
await pg.locator('[data-lib-apply]').click(); await pg.waitForSelector('[data-lib-imported]');
const lib = await idb('foodLibrary');
const kinds = [...new Set(lib.map((e) => e.type))].sort().join(',');
ok('E4', 'Import de la bibliothèque hybrid2027.foodLibrary 1.0 (aliments et recettes), sans programme', ajv.validate('food-library.schema.json', library) && lib.length === library.entries.length && /recipe/.test(kinds), `(${lib.length} entrées : ${kinds})`);

/* E5. Repas décrit sans macros, puis export de la demande d'analyse (contrat respecté) */
await tab('Nutrition'); await sub('Journal');
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-description]').fill('Bol de riz, poulet teriyaki et brocoli (exemple fictif)');
await pg.locator('[data-spont-quantities]').fill('1 grand bol');
await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(400);
const meal = (await idb('nutritionLogs')).find((l) => l.origin === 'spontaneous');
await pg.locator('[data-analyses-link]').click(); await pg.waitForSelector('[data-analyses-screen]');
await pg.locator(`[data-queue-check="${meal?.id}"]`).check().catch(() => {});
await pg.locator('[data-build-request]').click(); await pg.waitForSelector('[data-request-panel]');
const req = JSON.parse(readFileSync(await download(() => pg.locator('[data-download-request]').click()), 'utf8'));
const reqOk = ajv.validate('food-analysis-request.schema.json', req);
ok('E5', 'Repas décrit sans macros, puis export hybrid2027.foodAnalysisRequest 1.0, sans programme', meal && !meal.ownValues && reqOk && req.meals.length === 1 && req.meals[0].mealRef === meal.id, reqOk ? '' : JSON.stringify(ajv.errors).slice(0, 200));

/* E6. Import du résultat : les valeurs sont appliquées et comptées, sans calcul manuel */
const result = { format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', resultId: 'res-echanges', requestId: req.requestId, createdAt: '2027-01-06T18:00:00Z', analyst: { name: 'Coach IA (fictif)' }, results: [
  { mealRef: meal.id, revision: req.meals[0].revision, status: 'analyzed', name: 'Bol teriyaki', values: { kcal: 680, proteinG: 41, carbsG: 92, fatG: 14, fiberG: 6 }, assumptions: ['Bol de 500 ml'], uncertainty: 'medium', basis: ['description', 'quantities'] },
] };
await pg.locator('[data-result-import] input[type=file]').setInputFiles(file('resultat.json', result)); await pg.waitForSelector('[data-result-preview], [data-result-error]');
await pg.locator('[data-apply-result]').click(); await pg.waitForSelector('[data-result-applied]');
const after = (await idb('nutritionLogs')).find((l) => l.id === meal.id);
await back(); await tab('Nutrition'); await sub('Journal');
const consumed = Number(await pg.locator('[data-macro-summary] [data-macro-row=kcal]').getAttribute('data-consumed').catch(() => 'NaN'));
ok('E6', 'Import hybrid2027.foodAnalysisResult 1.0 : valeurs du coach appliquées et totalisées automatiquement', ajv.validate('food-analysis-result.schema.json', result) && after?.ownValues?.kcal === 680 && after.ownValues.source === 'ai_estimate' && consumed >= 680, `(repas ${after?.ownValues?.kcal} kcal ; consommé du jour ${consumed} kcal)`);

/* E7. Tout est conservé après fermeture et réouverture */
await pg.reload(); await pg.waitForSelector('.tabbar');
ok('E7', 'Menu, bibliothèque et repas analysé conservés après réouverture', (await idb('nutritionPlans')).length === 1 && (await idb('foodLibrary')).length === library.entries.length && (await idb('nutritionLogs')).find((l) => l.id === meal.id)?.ownValues?.kcal === 680);

ok('E8', 'Aucune donnée transmise à l’extérieur, aucune erreur JavaScript', external.length === 0 && errs.length === 0, `(${external.length} requête(s) externe(s) ; ${errs.slice(0, 2).join(' | ')})`);

await ctx.close(); srv.close();
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Échanges nutritionnels » réussis (${engineName})`);
process.exit(failed ? 1 : 0);
