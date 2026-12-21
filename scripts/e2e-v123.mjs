/**
 * Tests de la V1.2.3 — bibliothèque alimentaire personnelle (aliments, produits, recettes, repas habituels), import groupé hybrid2027.foodLibrary, sauvegarde 1.4.
 *   node scripts/build.mjs && node scripts/e2e-v123.mjs [<build-1.2.2-rc.1>]
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge fixée au mercredi 6 janvier 2027, 12 h 30 (Toronto) : le menu exemple (4 → 10 janvier) est en cours.
 * L18 : migration depuis la 1.2.2-rc.1 (tests/fixtures/build-1.2.2-rc.1.zip, base v8) vers la base v9.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';
import sharp from 'sharp';

const NEW = join(process.cwd(), 'dist'); const V122 = process.argv[2];
const BASE = '/hybrid2027/';
let root = NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const SFX = engineName === 'webkit' ? '-webkit' : '';
const tmpFiles = join(tmpdir(), `h27-v123-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5323;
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
for (const f of ['program.schema.json', 'adjustment.schema.json', 'weekly-report.schema.json', 'food-analysis-request.schema.json', 'food-analysis-result.schema.json', 'food-library.schema.json']) ajv.addSchema(sc(f), f);

const prof = join(tmpdir(), `h27-v123-${Date.now()}`);
let { ctx, pg } = await persistent(prof); let h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
const logs = async () => (await h.idb('nutritionLogs')) || [];
const lib = async () => (await h.idb('foodLibrary')) || [];
const journal = async (date = TODAY) => {
  await h.tab('Nutrition'); await h.sub('Journal');
  for (let i = 0; i < 40; i++) { const cur = await pg.locator('[data-journal]').getAttribute('data-journal'); if (cur === date) break; await pg.getByRole('button', { name: cur < date ? 'Jour suivant' : 'Jour précédent' }).click(); await pg.waitForTimeout(80); }
};
const consumedK = async () => pg.locator('[data-macro-summary] [data-macro-row=kcal]').getAttribute('data-consumed');
const download = async (click) => { const dl = pg.waitForEvent('download', { timeout: 10000 }); await click(); const d = await dl; const p = join(tmpFiles, `${Date.now()}-${d.suggestedFilename()}`); await d.saveAs(p); return { path: p, name: d.suggestedFilename() }; };
const openLibrary = async () => { await h.tab('Nutrition'); await pg.locator('[data-open-library]').click(); await pg.waitForSelector('[data-library-screen="browse"]'); };
const libImport = async (obj, name = 'bibliotheque.json') => { await pg.locator('[data-lib-import-screen] input[type=file]').setInputFiles(file(name, obj)); await pg.waitForSelector('[data-lib-preview], [data-lib-import-error]');
  // WebKit : attendre l'aperçu de CE fichier (l'aperçu précédent reste affiché un instant).
  await pg.waitForFunction((n) => document.querySelector('[data-lib-import-error]') || document.querySelectorAll('[data-lib-line]').length === n, obj.entries?.length ?? -1, { timeout: 5000 }).catch(() => {}); };
const lineStates = () => pg.locator('[data-lib-line]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-lib-line')}|${e.getAttribute('data-lib-state')}|${e.querySelector('input').checked ? 'on' : 'off'}`));
const chooseAdd = async (k) => { await journal(); await pg.locator('[data-add-meal]').first().click(); await pg.waitForSelector('[data-add-choice-sheet]'); await pg.locator(`[data-add-choice="${k}"]`).click(); };
const libFile = JSON.parse(readFileSync('examples/exemple-bibliotheque.json', 'utf8'));
const r1 = (n) => Math.round(n * 10) / 10;

// Démo (entraînement) + menu exemple
await h.btn('Réglages et données').click(); await h.btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(400);
await h.tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]');
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', example)); await pg.waitForSelector('[data-import-preview]');
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const trainingBefore = JSON.stringify({ p: await h.idb('programs'), l: await h.idb('logs'), r: await h.idb('recovery') });

/* ============ L1. Accès simple : le Journal reste l'écran par défaut, la bibliothèque est à un toucher ============ */
await h.tab('Aujourd’hui'); await h.tab('Nutrition');
const space1 = await pg.locator('[data-nutrition-screen]').getAttribute('data-nutrition-space');
await pg.locator('[data-open-library]').click(); await pg.waitForSelector('[data-library-screen="browse"]');
const empty1 = await pg.locator('[data-lib-empty]').count();
ok('L1', 'Journal par défaut ; bibliothèque accessible en un toucher (icône de l’en-tête Nutrition)', space1 === 'journal' && empty1 === 1, '(bibliothèque vide : message d’accueil)');

/* ============ L2. Création manuelle d'un aliment ============ */
await pg.locator('[data-lib-new]').click(); await pg.waitForSelector('[data-lib-edit-screen="new"]');
await pg.locator('[data-lib-name]').fill('Flocons d’avoine');
await pg.locator('[data-lib-ref-qty]').fill('100'); await pg.locator('[data-lib-ref-unit]').selectOption('g');
for (const [k, v] of [['kcal', '380'], ['proteinG', '13'], ['carbsG', '60'], ['fatG', '7'], ['fiberG', '10']]) await pg.locator(`[data-lib-value=${k}]`).fill(v);
await pg.locator('[data-lib-source]').selectOption('product_label'); await pg.locator('[data-lib-precision]').selectOption('exact');
await pg.locator('[data-lib-add-portion]').click(); await pg.locator('[data-lib-portion-label="0"]').fill('1 tasse'); await pg.locator('[data-lib-portion-qty="0"]').fill('80');
await pg.locator('[data-lib-add-portion]').click(); await pg.locator('[data-lib-portion-label="1"]').fill('½ tasse'); await pg.locator('[data-lib-portion-qty="1"]').fill('40');
await pg.screenshot({ path: join(shots, `v123-creation${SFX}.png`), fullPage: true });
await pg.locator('[data-lib-save]').click(); await pg.waitForSelector('[data-lib-entry]');
const oats = (await lib()).find((e) => e.name === 'Flocons d’avoine');
const ent2 = await pg.locator('[data-lib-values]').innerText();
ok('L2', 'Création manuelle d’un aliment (référence, portions, valeurs, fibres, provenance, précision, date)', oats && oats.type === 'food' && oats.reference.quantity === 100 && oats.reference.unit === 'g' && oats.values.kcal === 380 && oats.values.fiberG === 10 && oats.values.source === 'product_label' && oats.precision === 'exact' && oats.portions.length === 2 && oats.version === 1 && /Étiquette/.test(ent2) && /mise à jour le/.test(ent2));

/* ============ L3. Réutilisation de l'aliment dans le journal (choix rapide → bibliothèque → portion) ============ */
await journal(); await pg.locator(`[data-check="${M('d3-dej')}"]`).click(); await pg.waitForTimeout(300); const kBefore = Number(await consumedK());
await chooseAdd('library'); await pg.waitForSelector('[data-library-screen="pick"]');
await pg.locator(`[data-lib-row="${oats.id}"] .lib-main`).click(); await pg.waitForSelector('[data-use-entry]');
await pg.locator('[data-use-portion="80"]').click(); await pg.locator('[data-use-category]').selectOption('breakfast');
const prev3 = await pg.locator('[data-use-preview]').getAttribute('data-use-preview');
await pg.screenshot({ path: join(shots, `v123-portion${SFX}.png`) });
await pg.locator('[data-use-save]').click(); await pg.waitForSelector('[data-journal]');
const L3 = await logs(); const oatLog = L3.find((l) => l.library?.entryId === oats.id);
await journal(); const k3 = Number(await consumedK());
ok('L3', 'Réutilisation d’un aliment : portion usuelle, valeurs mises à l’échelle, instantané dans le journal', oatLog && oatLog.ownValues.kcal === r1(380 * 0.8) && oatLog.ownValues.proteinG === r1(13 * 0.8) && oatLog.library.quantity === 80 && oatLog.library.version === 1 && oatLog.quantities === '1 tasse (80 g)' && !oatLog.pendingAnalysis && prev3 === '304' && k3 === kBefore + 304 && (await lib()).find((e) => e.id === oats.id).useCount === 1,
  `(1 tasse = 80 g → ${oatLog?.ownValues.kcal} kcal, recalculé indépendamment : ${r1(380 * 0.8)} ; consommé ${kBefore} → ${k3} kcal)`);

/* ============ L4. Création et réutilisation d'une recette ============ */
await openLibrary(); await pg.locator('[data-lib-new]').click(); await pg.waitForSelector('[data-lib-edit-screen="new"]');
await pg.locator('.seg button', { hasText: 'Recette' }).click();
await pg.locator('[data-lib-name]').fill('Pâtes au thon et légumes');
for (const [k, v] of [['kcal', '520'], ['proteinG', '34'], ['carbsG', '60'], ['fatG', '14']]) await pg.locator(`[data-lib-value=${k}]`).fill(v);
await pg.locator('[data-lib-source]').selectOption('recipe_calculated');
await pg.locator('[data-lib-servings]').fill('4');
await pg.locator('[data-lib-ingredients]').fill('400 g pâtes courtes\n2 boîtes thon\n1 poivron');
await pg.locator('[data-lib-recipe] label', { hasText: 'Se congèle' }).locator('input').check();
await pg.locator('[data-lib-add-portion]').click(); await pg.locator('[data-lib-portion-label="0"]').fill('1 ½ portion'); await pg.locator('[data-lib-portion-qty="0"]').fill('1,5');
await pg.locator('[data-lib-save]').click(); await pg.waitForSelector('[data-lib-entry]');
const pasta = (await lib()).find((e) => e.name === 'Pâtes au thon et légumes');
await chooseAdd('library'); await pg.waitForSelector('[data-library-screen="pick"]');
await pg.locator('[data-lib-search]').fill('thon'); await pg.locator(`[data-lib-row="${pasta.id}"] .lib-main`).click(); await pg.waitForSelector('[data-use-entry]');
await pg.locator('[data-use-portion="1.5"]').click(); await pg.locator('[data-use-category]').selectOption('dinner'); await pg.locator('[data-use-save]').click(); await pg.waitForSelector('[data-journal]');
const pastaLog = (await logs()).find((l) => l.library?.entryId === pasta.id);
ok('L4', 'Création d’une recette (portions, ingrédients, unités, congélation, total) et réutilisation (1 ½ portion)', pasta && pasta.type === 'recipe' && pasta.reference.unit === 'portion' && pasta.recipe.servings === 4 && pasta.recipe.ingredients.length === 3 && pasta.recipe.ingredients[0].quantity === 400 && pasta.recipe.ingredients[0].unit === 'g' && pasta.recipe.ingredients[1].unit === 'boîte' && pasta.recipe.freezer === true && pasta.recipe.total.kcal === 2080 && pastaLog && pastaLog.ownValues.kcal === 780 && pastaLog.ownValues.proteinG === 51,
  `(1 portion : 520 kcal ; recette entière : ${pasta?.recipe.total.kcal} kcal ; 1 ½ portion notée : ${pastaLog?.ownValues.kcal} kcal)`);

/* ============ L5. Importation groupée : aperçu, doublon probable, dépendances, application en une fois ============ */
await openLibrary(); await pg.locator('[data-lib-import]').click(); await pg.waitForSelector('[data-lib-import-screen]');
const schemaOk = ajv.validate('food-library.schema.json', libFile);
const before5 = JSON.stringify(await lib());
await libImport(libFile);
const st5 = await lineStates(); const untouched5 = JSON.stringify(await lib()) === before5;
await pg.screenshot({ path: join(shots, `v123-import-apercu${SFX}.png`), fullPage: true });
await pg.locator('[data-lib-apply]').click(); await pg.waitForSelector('[data-lib-imported]');
const L5 = await lib(); const done5 = await pg.locator('[data-lib-imported]').getAttribute('data-lib-imported');
const meal5 = L5.find((e) => e.id === 'repas-dejeuner-avoine'); const chili5 = L5.find((e) => e.id === 'recette-chili-dinde');
ok('L5', 'Importation groupée de la bibliothèque (aperçu, doublon probable signalé, dépendances cochées, une seule opération)', schemaOk && untouched5 && st5.length === 6 && st5.includes('food-flocons-avoine|similar|on') && st5.filter((s) => /\|new\|on$/.test(s)).length === 5 && done5 === '6/0' && L5.length === 8 && meal5.values.kcal === 294.6 && meal5.values.fiberG === null && chili5.recipe.ingredients.length === 7 && chili5.recipe.total.kcal === 2520 && L5.find((e) => e.id === 'prod-barre-proteinee').values.fiberG === null,
  `(schéma valide ; « Flocons d’avoine » du fichier signalé comme doublon probable de l’entrée manuelle, coché car utilisé par le repas habituel ; repas habituel calculé : ${meal5?.values.kcal} kcal, fibres inconnues conservées)`);

/* ============ L6. Doublons et versions : réimport identique, mise à jour contrôlée, fichier invalide ============ */
await libImport(libFile, 'bibliotheque-2.json');
const st6 = await lineStates(); const apply6 = await pg.locator('[data-lib-apply]').isDisabled();
const upd = JSON.parse(JSON.stringify(libFile)); upd.entries = [upd.entries[2]]; upd.entries[0].version = 3; upd.entries[0].values.kcal = 59;
await libImport(upd, 'maj.json'); const st6b = await lineStates();
await pg.locator('[data-lib-apply]').click(); await pg.waitForSelector('[data-lib-imported]');
const yog = (await lib()).find((e) => e.id === 'prod-yogourt-grec-0');
const bad = JSON.parse(JSON.stringify(libFile)); bad.entries[0].reference.unit = 'boisseau'; bad.entries[5].components[0].ref = 'inexistant';
const before6 = JSON.stringify(await lib());
await libImport(bad, 'invalide.json'); const err6 = await pg.locator('[data-lib-import-error]').innerText();
const after6 = JSON.stringify(await lib());
ok('L6', 'Gestion des doublons et des versions ; fichier invalide refusé sans modification', st6.every((s) => /\|unchanged\|off$/.test(s)) && apply6 && st6b[0] === 'prod-yogourt-grec-0|update|on' && yog.values.kcal === 59 && yog.version === 2 && yog.importedVersion === 3 && /boisseau/.test(err6) && /inexistant/.test(err6) && after6 === before6,
  '(réimport identique : 6 « Identique », rien à importer ; version 3 du coach appliquée au même identifiant ; unité et référence inconnues : refus complet)');

/* ============ L7. Recherche, filtres et favoris ============ */
await openLibrary();
await pg.locator('[data-lib-search]').fill('chili DINDE'); const s7a = await pg.locator('[data-lib-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-lib-row')));
await pg.locator('[data-lib-search]').fill('marque fictive'); const s7b = await pg.locator('[data-lib-row]').count();
await pg.locator('[data-lib-search]').fill('');
await pg.locator(`[data-lib-fav="${oats.id}"]`).click(); await pg.waitForTimeout(200);
await pg.locator('[data-lib-filter=fav]').click(); const fav7 = await pg.locator('[data-lib-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-lib-row')));
await pg.locator('[data-lib-filter=recipe]').click(); const rec7 = await pg.locator('[data-lib-row]').count();
await pg.locator('[data-lib-filter=all]').click(); const first7 = await pg.locator('[data-lib-row]').first().getAttribute('data-lib-row');
await pg.screenshot({ path: join(shots, `v123-bibliotheque${SFX}.png`), fullPage: true });
ok('L7', 'Recherche (sans accents ni casse, marque), filtres par type et favoris en tête', s7a.join() === 'recette-chili-dinde' && s7b === 2 && fav7.sort().join() === [oats.id, 'repas-dejeuner-avoine'].sort().join() && rec7 === 2 && [oats.id, 'repas-dejeuner-avoine'].includes(first7));

/* ============ L8. Calcul des portions : repas habituel et produit ============ */
await chooseAdd('library'); await pg.waitForSelector('[data-library-screen="pick"]');
await pg.locator('[data-lib-row="repas-dejeuner-avoine"] .lib-main').click(); await pg.waitForSelector('[data-use-entry]');
await pg.locator('[data-use-category]').selectOption('breakfast'); await pg.locator('[data-use-save]').click(); await pg.waitForSelector('[data-journal]');
await chooseAdd('library'); await pg.waitForSelector('[data-library-screen="pick"]');
await pg.locator('[data-lib-row="prod-barre-proteinee"] .lib-main').click(); await pg.waitForSelector('[data-use-entry]');
await pg.locator('[data-use-qty]').fill('0,5'); await pg.locator('[data-use-save]').click(); await pg.waitForSelector('[data-journal]');
const L8 = await logs(); const mealLog = L8.find((l) => l.library?.entryId === 'repas-dejeuner-avoine'); const barLog = L8.find((l) => l.library?.entryId === 'prod-barre-proteinee');
const expMeal = r1(r1(380 * 0.4) + r1(57 * 0.75) + r1(57 * 1.75));
await journal(); const row8 = await pg.locator(`[data-journal-row="${barLog?.id}"]`).innerText().catch(() => '');
ok('L8', 'Calcul des portions (repas habituel composé, demi-barre saisie à la main) ; valeur inconnue jamais comptée comme 0', mealLog && mealLog.ownValues.kcal === expMeal && barLog && barLog.ownValues.kcal === 105 && barLog.ownValues.proteinG === 10 && barLog.ownValues.fiberG === null && /105/.test(row8),
  `(repas habituel : ${mealLog?.ownValues.kcal} kcal, recalculé : ${expMeal} ; ½ barre : ${barLog?.ownValues.kcal} kcal, fibres inconnues)`);

/* ============ L9. Conservation des données historiques : modification puis archivage de l'entrée ============ */
await openLibrary(); await pg.locator(`[data-lib-row="${oats.id}"] .lib-main`).click(); await pg.waitForSelector('[data-lib-entry]');
await pg.locator('[data-lib-edit]').click(); await pg.waitForSelector('[data-lib-edit-screen]');
await pg.locator('[data-lib-value=kcal]').fill('370'); await pg.locator('[data-lib-save]').click(); await pg.waitForSelector('[data-lib-entry]');
await pg.locator('[data-lib-archive=archive]').click(); await pg.waitForTimeout(300);
const oats9 = (await lib()).find((e) => e.id === oats.id); const oatLog9 = (await logs()).find((l) => l.id === oatLog.id);
await h.back(); await pg.locator('[data-lib-search]').fill('avoine'); const found9 = await pg.locator(`[data-lib-row="${oats.id}"]`).count();
await pg.locator('[data-lib-search]').fill(''); await pg.locator('[data-lib-filter=archived]').click(); const arch9 = await pg.locator(`[data-lib-row="${oats.id}"]`).count();
ok('L9', 'Données historiques conservées : modifier ou archiver une entrée ne change aucun repas passé', oats9.values.kcal === 370 && oats9.version === 2 && oats9.localEdit === true && oats9.archived === true && oats9.history.length >= 3 && oatLog9.ownValues.kcal === 304 && oatLog9.library.version === 1 && found9 === 0 && arch9 === 1,
  '(version 2 à 370 kcal/100 g, archivée ; le déjeuner noté garde 304 kcal et l’instantané de la version 1)');
await pg.locator(`[data-lib-row="${oats.id}"] .lib-main`).click(); await pg.waitForSelector('[data-lib-entry]'); await pg.locator('[data-lib-archive=restore]').click(); await pg.waitForTimeout(200);

/* ============ L10. Repas récent réutilisé ============ */
await chooseAdd('recent'); await pg.waitForSelector('[data-recent-sheet]');
await pg.locator(`[data-recent-row="${pastaLog.id}"]`).click(); await pg.locator('[data-recent-save]').click(); await pg.waitForTimeout(400);
const again = (await logs()).filter((l) => l.reusedFrom === pastaLog.id);
ok('L10', 'Repas récent repris en un toucher (mêmes valeurs, nouvelle consommation)', again.length === 1 && again[0].ownValues.kcal === 780 && again[0].id !== pastaLog.id && again[0].library.entryId === pasta.id);

/* ============ L11. Repas analysé : enregistrement proposé dans la bibliothèque, jamais automatique ============ */
await chooseAdd('describe'); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-description]').fill('Poké bol saumon, riz, edamame'); await pg.locator('[data-spont-quantities]').fill('1 bol moyen');
await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(300);
const poke = (await logs()).find((l) => /Poké/.test(l.name));
await journal(); await pg.locator('[data-analyses-link]').click(); await pg.waitForSelector('[data-analyses-screen]');
await pg.locator('[data-build-request]').click(); await pg.waitForSelector('[data-request-panel]');
const req = JSON.parse(readFileSync((await download(() => pg.locator('[data-download-request]').click())).path, 'utf8'));
const res11 = { format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', resultId: 'res-l11', requestId: req.requestId, analyst: { name: 'ChatGPT' }, results: [
  { mealRef: poke.id, revision: req.meals.find((m) => m.mealRef === poke.id).revision, status: 'analyzed', name: 'Poké bol au saumon', values: { kcal: 640, proteinG: 32, carbsG: 78, fatG: 20 }, assumptions: ['Bol de 750 ml'], uncertainty: 'medium', basis: ['description'] },
] };
await pg.locator('[data-result-import] input[type=file]').setInputFiles(file('res.json', res11)); await pg.waitForSelector('[data-result-preview]');
await pg.locator('[data-apply-result]').click(); await pg.waitForSelector('[data-result-applied]');
const n11 = (await lib()).length; const suggest = await pg.locator(`[data-library-suggest] [data-save-to-library="${poke.id}"]`).count();
await pg.locator(`[data-save-to-library="${poke.id}"]`).click(); await pg.waitForSelector(`[data-lib-edit-screen="log:${poke.id}"]`);
const name11 = await pg.locator('[data-lib-name]').inputValue(); const kcal11 = await pg.locator('[data-lib-value=kcal]').inputValue();
await pg.locator('[data-lib-save]').click(); await pg.waitForSelector('[data-lib-entry]');
const pokeEntry = (await lib()).find((e) => e.sourceRef === `log:${poke.id}`);
await journal(); await pg.locator(`[data-journal-row="${poke.id}"] .journal-main`).click(); await pg.waitForSelector('[data-log-sheet], [data-meal-sheet]');
const again11 = await pg.locator(`[data-save-to-library="${poke.id}"]`).count(); await h.closeSheet();
ok('L11', 'Repas analysé : enregistrement proposé (jamais automatique), puis ajouté avec provenance et hypothèses', suggest === 1 && n11 === 8 && name11 === 'Poké bol au saumon' && kcal11 === '640' && pokeEntry && pokeEntry.origin === 'analysis' && pokeEntry.values.source === 'ai_estimate' && /Bol de 750 ml/.test(pokeEntry.notes || '') && again11 === 0,
  '(rien n’est ajouté avant le choix de l’utilisatrice ; formulaire prérempli et modifiable ; plus de proposition une fois enregistré)');

/* ============ L12. Recette d'un menu importé → bibliothèque, sans doublon ============ */
await h.tab('Nutrition'); await h.sub('Menus'); await h.sub('Recettes'); await pg.locator('[data-recipe="r-poulet-citron"]').click(); await pg.waitForSelector('[data-recipe-screen]');
await pg.locator('[data-recipe-to-library]').click(); await pg.waitForSelector('[data-recipe-in-library]');
const n12 = (await lib()).length; const rEntry = (await lib()).find((e) => e.sourceRef?.endsWith(':r-poulet-citron'));
const rMenu = example.plan.recipes.find((r) => r.id === 'r-poulet-citron');
const toLib12 = await pg.locator('[data-recipe-to-library]').count();
await pg.locator('[data-recipe-in-library]').click(); await pg.waitForSelector('[data-lib-entry]');
ok('L12', 'Recette d’un menu importé ajoutée à la bibliothèque (même modèle, aucun doublon)', rEntry && rEntry.type === 'recipe' && rEntry.origin === 'menu' && rEntry.recipe.ingredients.length === rMenu.ingredients.length && rEntry.recipe.servings === rMenu.servings && rEntry.values.kcal === rMenu.perServing.kcal && n12 === 10 && toLib12 === 0);
await h.back(); await h.back();

/* ============ L13. Noms sur deux lignes (Journal et Menus) ============ */
const clampOf = (loc) => loc.first().evaluate((e) => { const s = getComputedStyle(e); return String(s.webkitLineClamp || s.getPropertyValue('-webkit-line-clamp')); }).catch(() => null);
await journal(); const clamp = await clampOf(pg.locator('[data-journal-row] .clamp2'));
await h.sub('Menus'); const clampM = await clampOf(pg.locator('[data-menu-plan] .clamp2'));
ok('L13', 'Noms de repas sur deux lignes dans le Journal et les Menus', clamp === '2' && clampM === '2');

/* ============ L14. Sauvegarde 1.4 et restauration (bibliothèque comprise) ============ */
const snap14 = async () => JSON.stringify({ b: await lib(), l: await logs() });
const before14 = await snap14();
await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
const full = await download(() => h.btn('Sauvegarde complète').click()); const bk = JSON.parse(readFileSync(full.path, 'utf8'));
await pg.locator('input[type=file]').first().setInputFiles(full.path); await pg.waitForSelector('text=Restaurer (remplace');
await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(400);
const after14 = await snap14();
ok('L14', 'Sauvegarde 1.4 (bibliothèque comprise) et restauration à l’identique', bk.schemaVersion === '1.4' && bk.data.foodLibrary.length === 10 && after14 === before14, `(${bk.data.foodLibrary.length} entrées sauvegardées et restaurées)`);

/* ============ L15. Persistance après fermeture et réouverture ============ */
const s15 = await snap14();
await ctx.close(); ({ ctx, pg } = await persistent(prof)); h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
ok('L15', 'Persistance après fermeture et réouverture', (await snap14()) === s15 && (await h.meta()).v === 9);

/* ============ L16. Non-régression Training & Wellness ============ */
const trainingAfter = JSON.stringify({ p: await h.idb('programs'), l: await h.idb('logs'), r: await h.idb('recovery') });
await h.tab('Wellness'); const well = await pg.locator('.screen').first().innerText();
await h.tab('Programme'); const prog = await pg.locator('.screen').first().innerText();
ok('L16', 'Training et Wellness intacts et opérationnels', trainingAfter === trainingBefore && /Wellness|Récupération/.test(well) && /Semaine|Programme/.test(prog));

/* ============ L17. Ergonomie iPhone (3 tailles) ============ */
await ctx.close();
const mob = [];
for (const [w, hh, name] of [[375, 667, 'SE'], [390, 844, '15'], [430, 932, 'ProMax']]) {
  const c = await persistent(prof, w, hh); const P = c.pg; const HH = H(P);
  await P.goto(URL0); await P.waitForSelector('.tabbar');
  const over = []; const ovf = async (where) => { if (await P.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) over.push(where); };
  await HH.tab('Nutrition'); await P.locator('[data-add-meal]').first().click(); await P.waitForSelector('[data-add-choice-sheet]'); await ovf('Ajout rapide');
  if (name === 'SE') { await P.waitForTimeout(400); await P.screenshot({ path: join(shots, `v123-iphone-SE-ajout${SFX}.png`) }); }
  await P.locator('[data-add-choice="library"]').click(); await P.waitForSelector('[data-library-screen="pick"]'); await ovf('Bibliothèque (choix)');
  await P.locator('[data-lib-row="recette-chili-dinde"] .lib-main').click(); await P.waitForSelector('[data-use-entry]'); await ovf('Portion');
  await HH.closeSheet(); await HH.back(); await P.locator('[data-open-library]').click(); await P.waitForSelector('[data-library-screen="browse"]'); await ovf('Bibliothèque');
  if (name === 'SE') await P.screenshot({ path: join(shots, `v123-iphone-SE-bibliotheque${SFX}.png`) });
  await P.locator('[data-lib-row="recette-chili-dinde"] .lib-main').click(); await P.waitForSelector('[data-lib-entry]'); await ovf('Fiche recette');
  if (name === 'SE') await P.screenshot({ path: join(shots, `v123-iphone-SE-recette${SFX}.png`), fullPage: true });
  await P.locator('[data-lib-edit]').click(); await P.waitForSelector('[data-lib-edit-screen]'); await ovf('Modification');
  await HH.back(); await HH.back(); await P.locator('[data-lib-import]').click(); await P.waitForSelector('[data-lib-import-screen]'); await ovf('Import');
  mob.push({ name, ok: !over.length, over });
  await c.ctx.close();
}
ok('L17', `Ergonomie iPhone (${engineName}, 3 tailles)`, mob.every((x) => x.ok), `(${mob.map((x) => `${x.name} : ${x.over.length ? 'débordement ' + x.over.join(', ') : 'aucun débordement'}`).join(' ; ')})`);

/* ============ L18. Migration depuis la 1.2.2-rc.1 (base v8 → v9) ============ */
if (V122 && existsSync(join(V122, 'index.html'))) {
  root = V122;
  const p2 = join(tmpdir(), `h27-v123m-${Date.now()}`);
  const c = await persistent(p2); const HH = H(c.pg); const P = c.pg;
  await P.goto(URL0); await P.waitForSelector('.tabbar');
  await HH.tab('Coaching'); await P.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await P.waitForSelector('[data-import-nutrition]');
  await P.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu-m.json', example)); await P.waitForSelector('[data-import-preview]');
  await P.locator('[data-confirm-import]').click(); await P.waitForSelector('[data-menu-plan]');
  await HH.tab('Nutrition'); await P.locator(`[data-check="${M('d3-dej')}"]`).click(); await P.waitForTimeout(300);
  // ancienne version : pas de choix d'ajout
  await P.locator('[data-add-spontaneous]').first().click(); await P.waitForSelector('[data-spontaneous]'); await P.locator('[data-spont-name]').fill('Muffin'); await P.locator('[data-save-spontaneous]').click(); await P.waitForTimeout(300);
  const m0 = await HH.meta(); const ST = ['nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodPhotos', 'programs', 'logs', 'recovery'];
  const bef = {}; for (const s of ST) bef[s] = JSON.stringify(await HH.idb(s));
  const nLogs0 = (await HH.idb('nutritionLogs') || []).length;
  root = NEW; await P.reload(); await P.waitForSelector('.tabbar'); await P.waitForTimeout(800);
  const m1 = await HH.meta(); const diff = []; for (const s of ST) if (JSON.stringify(await HH.idb(s)) !== bef[s]) diff.push(s);
  await HH.tab('Nutrition'); await P.locator('[data-open-library]').click(); const ok18 = await P.waitForSelector('[data-library-screen="browse"]').then(() => true).catch(() => false);
  await c.ctx.close(); rmSync(p2, { recursive: true, force: true });
  ok('L18', 'Migration depuis la 1.2.2-rc.1 (IndexedDB v8 → v9), sans perte', m0.v === 8 && m1.v === 9 && m1.stores.includes('foodLibrary') && !diff.length && nLogs0 === 2 && ok18,
    `(v${m0.v} → v${m1.v} : magasin foodLibrary ajouté ; menus, journal, photos, entraînement et Wellness identiques${diff.length ? ' SAUF ' + diff.join(', ') : ''})`);
} else ok('L18', 'Migration depuis la 1.2.2-rc.1', false, '(build 1.2.2-rc.1 absent)');

/* ============ L19. Aucune donnée transmise à l'extérieur ============ */
ok('L19', 'Aucune donnée transmise à l’extérieur', external.length === 0, `(${external.length} requête(s) hors de l’application)`);

if (errs.length) console.log('Erreurs console :', errs.slice(0, 5));
srv.close();
rmSync(prof, { recursive: true, force: true }); rmSync(tmpFiles, { recursive: true, force: true });
writeFileSync(join(shots, `e2e-v123${SFX}.json`), JSON.stringify({ engine: engineName, results: res, errors: errs, external }, null, 2));
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Bibliothèque » réussis (${engineName})${errs.length ? ` · ${errs.length} erreur(s) console` : ''}`);
process.exit(failed || errs.length ? 1 : 0);
