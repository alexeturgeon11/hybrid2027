/**
 * Tests V1.2.0 — Nutrition Foundation & Meal Planning (Chromium, émulation iPhone, chemin GitHub Pages /hybrid2027/).
 *   node scripts/build.mjs && node scripts/e2e-v120.mjs [<build-1.1.5-rc.4>]
 * Couvre les 24 tests d'acceptation de la section 29 du cahier des charges (N1 → N24).
 * V1.2.1 : Nutrition est un onglet (Journal · Menus · Composition) ; la journée prévue est lue dans le journal, la planification dans « Modifier la planification ».
 * N24 inclut la migration directe de la base v5 (RC4 en production) vers v6 lorsque le build RC4 est fourni.
 * Horloge fixée au mercredi 6 janvier 2027, 10 h (Toronto) : le menu exemple (4 → 10 janvier) est « en cours ».
 */
import { browser as engine } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = join(process.cwd(), 'dist'); const RC4 = process.argv[2];
const BASE = '/hybrid2027/';
let root = NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const tmpFiles = join(tmpdir(), `h27-v120-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(5320);
const URL0 = `http://localhost:5320${BASE}`;
const NOW = '2027-01-06T15:00:00Z'; const TODAY = '2027-01-06';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const opts = (w = 390, h = 844) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://localhost:5320') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); }); };
async function persistent(profile, w, h) {
  const ctx = await engine.launchPersistentContext(profile, opts(w, h));
  await ctx.clock.setFixedTime(new Date(NOW));
  const pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);
  return { ctx, pg };
}
const H = (pg) => ({
  btn: (n, exact = false) => pg.getByRole('button', { name: n, exact }).first(),
  tab: async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(250); },
  idb: (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res(null); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store),
  meta: () => pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, stores: [...r.result.objectStoreNames] }); r.result.close(); }; })),
  back: async () => { await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(250); },
  closeSheet: async () => { if (await pg.locator('.sheet').count()) { await pg.locator('.sheet').getByRole('button', { name: 'Fermer' }).first().click(); await pg.waitForTimeout(200); } },
});
const example = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const EX = 'exemple-menu-2027-s01#1';
const shift = (d, n) => { const t = new Date(`${d}T12:00:00`); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
const variant = (id, name, days) => { const j = JSON.parse(JSON.stringify(example)); j.plan.id = id; j.plan.name = name; j.plan.startDate = shift(j.plan.startDate, days); j.plan.endDate = shift(j.plan.endDate, days); j.plan.days.forEach((d) => { d.date = shift(d.date, days); }); return j; };
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return p; };
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
for (const f of ['program.schema.json', 'adjustment.schema.json', 'weekly-report.schema.json', 'nutrition-plan.schema.json']) ajv.addSchema(sc(f), f);

const browser = await engine.launch();
const prof = join(tmpdir(), `h27-v120-${Date.now()}`);
let { ctx, pg } = await persistent(prof); let h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');

async function openImport() { await h.tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]'); }
async function pick(path) { await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(path); await pg.waitForSelector('[data-import-preview], [data-import-error]'); }
const nut = async () => ({ plans: await h.idb('nutritionPlans'), meals: await h.idb('nutritionMeals'), logs: (await h.idb('nutritionLogs')) || [] });
const snap = async () => JSON.stringify(await nut());
async function openNutrition(view = 'Journée') { await h.tab('Nutrition'); await pg.waitForSelector('[data-nutrition-screen]'); await pg.getByRole('tab', { name: view === 'Journée' ? 'Journal' : 'Menus', exact: true }).click(); await pg.waitForTimeout(200); }
const planBtn = async (txt) => { await pg.locator('[data-planning]').evaluate((el) => { el.open = true; }); await pg.locator('[data-planning] button', { hasText: txt }).first().click(); };
async function gotoDay(date) { for (let i = 0; i < 40; i++) { const cur = await pg.locator('[data-nutrition-day]').getAttribute('data-nutrition-day'); if (cur === date) return; await pg.getByRole('button', { name: cur < date ? 'Jour suivant' : 'Jour précédent' }).click(); await pg.waitForTimeout(80); } }
const macro = async (k) => { const row = pg.locator(`[data-macro-summary] [data-macro-row=${k}]`).first(); return { v: await row.getAttribute('data-planned'), u: Number(await row.getAttribute('data-planned-unknown')), t: (await pg.locator('[data-macro-summary] thead').innerText()) + ' ' + (await row.locator('[data-col=planned]').innerText()) }; };
const openMealSheet = async (id) => { await pg.locator(`[data-meal="${id}"]`).first().click(); await pg.waitForSelector('[data-meal-sheet]'); };

/* ============ N2 + N1. Validation avant import, puis import du menu de 7 jours ============ */
await openImport();
const exPath = file('exemple-menu-7-jours.json', example);
await pick(exPath);
const before = await nut();
const pv = { days: await pg.locator('[data-preview-days]').innerText(), meals: await pg.locator('[data-preview-meals]').innerText(), recipes: await pg.locator('[data-preview-recipes]').innerText(), missing: await pg.locator('[data-preview-missing]').innerText() };
await pg.screenshot({ path: join(shots, 'v120-import-apercu.png'), fullPage: true });
const schemaOk = ajv.validate('nutrition-plan.schema.json', example);
ok('N2', 'Fichier validé avant import (schéma + aperçu, rien d’écrit avant confirmation)', schemaOk && before.plans.length === 0 && before.meals.length === 0 && pv.days === '7' && pv.meals === '34' && pv.recipes === '9' && pv.missing === '1' && (await pg.locator('[data-confirm-import]').count()) === 1,
  `(aperçu : ${pv.days} journées, ${pv.meals} repas, ${pv.recipes} recettes, ${pv.missing} repas sans valeurs ; aucune écriture avant confirmation)`);
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const after = await nut();
const dayCards = await pg.locator('[data-menu-day]').count();
await pg.screenshot({ path: join(shots, 'v120-menu-semaine.png'), fullPage: true });
ok('N1', 'Menu de 7 jours importable', after.plans.length === 1 && after.plans[0].id === EX && after.meals.length === 34 && dayCards === 7 && after.plans[0].content.recipes.length === 9,
  `(1 menu, 34 repas prévus, 7 journées affichées dans la vue Menu)`);

/* ============ N6. Repas dans les bonnes journées ============ */
const byDay = {}; for (const m of after.meals) (byDay[m.date] ||= []).push(m.sourceMealId);
const expected = Object.fromEntries(example.plan.days.map((d) => [d.date, d.meals.map((m) => m.id).sort()]));
const allRight = Object.entries(expected).every(([d, ids]) => JSON.stringify((byDay[d] || []).sort()) === JSON.stringify(ids));
const tue = await pg.locator('[data-menu-day="2027-01-05"]').innerText();
ok('N6', 'Repas dans les bonnes journées', allRight && /Omelette/.test(tue) && /Saumon/.test(tue) && !/Chili/.test(tue), '(chaque repas importé est rattaché à sa date ; mardi 5 janv. : omelette, restants de poulet, saumon…)');

/* ============ N7. Recettes accessibles ============ */
// Pastilles de recettes : grille de 2, sans flèche, icône Repas/Collation déduite des repas qui les utilisent.
await pg.getByRole('tab', { name: 'Recettes', exact: true }).click(); await pg.waitForTimeout(150); // V1.2.4 : recettes dans la pastille Recettes
const tile = pg.locator('[data-recipe="r-poulet-citron"]');
await tile.scrollIntoViewIfNeeded();
const tileInfo = await tile.evaluate((el) => ({ kinds: el.querySelector('[data-recipe-kinds]')?.getAttribute('data-recipe-kinds') || '', svgs: el.querySelectorAll('svg').length, w: el.getBoundingClientRect().width, gw: el.parentElement.getBoundingClientRect().width, text: el.innerText }));
await pg.locator('[data-recipes]').screenshot({ path: join(shots, 'v120-recettes-pastilles.png') });
ok('N7a', 'Pastilles de recettes', tileInfo.kinds.split(' ').includes('meal') && tileInfo.svgs === tileInfo.kinds.split(' ').length && tileInfo.w < tileInfo.gw * 0.6 && /min/.test(tileInfo.text) && /portion/.test(tileInfo.text) && /kcal/.test(tileInfo.text), `(icônes : ${tileInfo.kinds} ; largeur ${Math.round(tileInfo.w)} px sur ${Math.round(tileInfo.gw)})`);
await pg.locator('[data-recipe="r-poulet-citron"]').click(); await pg.waitForSelector('[data-recipe-screen]');
const rtxt = await pg.locator('[data-recipe-screen]').innerText();
await pg.screenshot({ path: join(shots, 'v120-recette.png'), fullPage: true });
await h.back();
await openNutrition(); await gotoDay('2027-01-04');
await openMealSheet(`${EX}:d1-sou`);
await pg.locator('[data-open-recipe]').click(); await pg.waitForSelector('[data-recipe-screen="r-poulet-citron"]');
const fromMeal = await pg.locator('[data-recipe-screen]').count();
await h.back();
ok('N7', 'Recettes accessibles (liste du menu et depuis un repas)', /Hauts de cuisse/.test(rtxt) && /Rôtir 20 minutes/.test(rtxt) && /4\s*portions préparées/.test(rtxt) && /3 jours au réfrigérateur/.test(rtxt) && fromMeal === 1, '(ingrédients, étapes, portions, conservation ; accessible depuis la feuille du repas)');

/* ============ N8. Macros prévues correctement affichées ============ */
await openNutrition(); await gotoDay('2027-01-04');
const k = await macro('kcal'), p = await macro('proteinG'), cb = await macro('carbsG'), f = await macro('fatG');
const tgt = 'objectif ' + (await pg.locator('[data-macro-summary] [data-target=kcal]').innerText()).trim();
await pg.screenshot({ path: join(shots, 'v120-journee.png'), fullPage: true });
const kcalRow = await pg.locator(`[data-meal="${EX}:d1-din"] [data-meal-kcal]`).getAttribute('data-meal-kcal');
ok('N8', 'Macros prévues correctement affichées', k.v === '1905' && p.v === '122.5' && cb.v === '214' && f.v === '60.8' && /objectif 2500/.test(tgt) && kcalRow === '490' && /prévu/i.test(k.t),
  `(lundi 4 janv. : ${k.v} kcal, P ${p.v} g, G ${cb.v} g, L ${f.v} g prévus ; objectif du profil Endurance « ${tgt} » ; dîner 2 muffins + pita = ${kcalRow} kcal)`);

/* ============ N9. Portions personnelles et familiales distinctes ============ */
await openMealSheet(`${EX}:d1-sou`);
const sheet = await pg.locator('[data-meal-sheet]').innerText();
const sk = await pg.locator('[data-meal-sheet] [data-macro=kcal]').getAttribute('data-value');
await pg.screenshot({ path: join(shots, 'v120-repas-familial.png'), fullPage: true });
await h.closeSheet();
ok('N9', 'Portions personnelles et familiales distinctes', sk === '560' && /Moi\s+1 portion/.test(sheet) && /Recette\s+4 portions préparées/.test(sheet) && /Partenaire\s+1 portion/.test(sheet) && /Restants\s+2 portions/.test(sheet) && /Dîner du Mar 5/.test(sheet),
  `(souper familial : ma portion = 560 kcal, jamais la recette entière (2240 kcal) ; partenaire 1 portion ; 2 portions de restants → dîner du mardi)`);

/* ============ N10 + N14. Portions fractionnaires ; portions prévues modifiables ============ */
await gotoDay('2027-01-07');
const pasta = `${EX}:d4-sou`;
const k15 = await pg.locator(`[data-meal="${pasta}"] [data-meal-kcal]`).getAttribute('data-meal-kcal');
await openMealSheet(pasta);
await planBtn('Portion prévue');
await pg.getByLabel('Portion personnelle').fill('0.75'); await pg.locator('[data-save-portion]').click(); await pg.waitForTimeout(300);
const m075 = (await h.idb('nutritionMeals')).find((m) => m.id === pasta);
const sheetTxt = await pg.locator('[data-meal-sheet]').innerText();
await h.closeSheet();
const k075 = await pg.locator(`[data-meal="${pasta}"] [data-meal-kcal]`).getAttribute('data-meal-kcal');
ok('N10', 'Portions fractionnaires supportées', k15 === '810' && m075.personalServings === 0.75 && k075 === '405' && /¾/.test(sheetTxt), `(1,5 portion = ${k15} kcal ; ¾ portion = ${k075} kcal ; affichage « ¾ »)`);
await gotoDay('2027-01-04');
const din = `${EX}:d1-din`;
await openMealSheet(din);
await planBtn('Portion prévue');
await pg.getByRole('button', { name: 'Augmenter d’un quart de portion' }).click(); await pg.getByRole('button', { name: 'Augmenter d’un quart de portion' }).click();
await pg.getByRole('button', { name: 'Augmenter d’un quart de portion' }).click(); await pg.getByRole('button', { name: 'Augmenter d’un quart de portion' }).click();
await pg.locator('[data-save-portion]').click(); await pg.waitForTimeout(300);
await h.closeSheet();
const dinRec = (await h.idb('nutritionMeals')).find((m) => m.id === din);
const kDin = await pg.locator(`[data-meal="${din}"] [data-meal-kcal]`).getAttribute('data-meal-kcal');
const planAfter = (await h.idb('nutritionPlans'))[0];
ok('N14', 'Portions prévues modifiables (historique conservé, menu importé intact)', dinRec.personalServings === 3 && dinRec.originalServings === 2 && kDin === '650' && dinRec.changes.some((c) => c.kind === 'portion') && dinRec.revision === 2 && planAfter.content.days[0].meals[2].personalServings === 2,
  `(2 → 3 muffins : ${kDin} kcal ; changement journalisé, révision ${dinRec.revision} ; le menu importé garde 2)`);

/* ============ N11. Valeurs manquantes non remplacées par zéro ============ */
await gotoDay('2027-01-09');
const sat = await macro('kcal');
const unknownRow = await pg.locator(`[data-meal="${EX}:d6-sou"] [data-meal-kcal]`).getAttribute('data-meal-kcal');
await openMealSheet(`${EX}:d6-sou`); const unkSheet = await pg.locator('[data-meal-sheet]').innerText(); await h.closeSheet();
const d2post = (await h.idb('nutritionMeals')).find((m) => m.id === `${EX}:d2-post`);
ok('N11', 'Valeurs manquantes non remplacées par zéro', unknownRow === 'null' && sat.v === '1195' && sat.u >= 1 && /\+ \?/.test(sat.t) && /non renseigné/.test(unkSheet) && d2post.mealValues.fiberG === undefined,
  `(souper chez des amis : « kcal ? » ; samedi : ${sat.v} kcal « + ? » (partiel), jamais 1195 + 0 présenté comme complet ; fibres absentes = non renseignées)`);

/* ============ N12. Repas déplaçables ============ */
const mv = `${EX}:d3-colpm`;
await gotoDay('2027-01-06');
await openMealSheet(mv);
await planBtn('Déplacer');
await pg.locator('[data-move-date="2027-01-07"]').click(); await pg.locator('[data-confirm-move]').click(); await pg.waitForTimeout(300);
await h.closeSheet();
const mvRec = (await h.idb('nutritionMeals')).find((m) => m.id === mv);
const wedHas = await pg.locator(`[data-meal="${mv}"]`).count();
await gotoDay('2027-01-07'); const thuHas = await pg.locator(`[data-meal="${mv}"]`).count();
const planMv = (await h.idb('nutritionPlans'))[0];
ok('N12', 'Repas déplaçables', mvRec.date === '2027-01-07' && mvRec.plannedDate === '2027-01-06' && wedHas === 0 && thuHas === 1 && mvRec.changes.some((c) => c.kind === 'move') && planMv.content.days[2].meals.some((m) => m.id === 'd3-colpm'),
  '(collation de mercredi → jeudi ; date prévue d’origine conservée ; menu importé inchangé)');

/* ============ N13. Deux repas interchangeables ============ */
const A = `${EX}:d2-dej`, B = `${EX}:d3-dej`;
await gotoDay('2027-01-05'); await openMealSheet(A);
await planBtn('Interchanger');
await pg.locator(`[data-swap-with="${B}"]`).click(); await pg.waitForTimeout(300); await h.closeSheet();
const all13 = await h.idb('nutritionMeals'); const a = all13.find((m) => m.id === A), b = all13.find((m) => m.id === B);
const tueNow = await pg.locator('[data-nutrition-day]').innerText();
await pg.screenshot({ path: join(shots, 'v120-apres-interchange.png'), fullPage: true });
ok('N13', 'Deux repas interchangeables', a.date === '2027-01-06' && b.date === '2027-01-05' && a.time === '08:00' && b.time === '07:00' && /Bol de yogourt/.test(tueNow) && a.changes.at(-1).kind === 'swap' && b.changes.at(-1).kind === 'swap',
  '(omelette du mardi ⇄ bol de yogourt du mercredi : jours et heures échangés, les deux modifications journalisées)');

/* ============ N4. Fichier identique sans doublon ============ */
const s4 = await snap();
await openImport(); await pick(exPath);
const dup = await pg.locator('[data-import-duplicate]').count(); const noConfirm = (await pg.locator('[data-confirm-import]').count()) === 0;
await pg.screenshot({ path: join(shots, 'v120-import-doublon.png') });
ok('N4', 'Fichier identique sans doublon', dup === 1 && noConfirm && s4 === await snap(), '(réimport du même fichier, après modifications du menu : « déjà importé à l’identique », aucune écriture)');

/* ============ N3. Fichier invalide rejeté sans modification ============ */
const bad = JSON.parse(JSON.stringify(example)); bad.plan.days[0].meals[0].recipeId = 'recette-inexistante'; bad.plan.days[1].date = '2027-13-01'; bad.plan.recipes[0].perServing.kcal = -50;
const s3 = await snap();
await h.back(); await openImport(); await pick(file('menu-invalide.json', bad));
const errTxt = await pg.locator('[data-import-error]').innerText();
const c1 = (await pg.locator('[data-confirm-import]').count()) === 0;
await pg.screenshot({ path: join(shots, 'v120-import-invalide.png') });
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(join(process.cwd(), 'examples/exemple-programme-1-semaine.json')); await pg.waitForTimeout(300);
const progTxt = await pg.locator('[data-import-error]').innerText();
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('casse.json', '{ "format": "hybrid2027.nutritionPlan", "plan": { ')); await pg.waitForTimeout(300);
const brokenTxt = await pg.locator('[data-import-error]').innerText();
ok('N3', 'Fichier invalide rejeté sans modification (aucun plan partiel)', /introuvable/.test(errTxt) && /2027-13-01/.test(errTxt) && /négatif/.test(errTxt) && c1 && /programme d’entraînement/.test(progTxt) && /JSON invalide/.test(brokenTxt) && s3 === await snap(),
  '(recette inexistante, date invalide, valeur négative, programme d’entraînement, JSON tronqué : refusés, base identique)');

/* ============ N5. Conflits de périodes détectés ============ */
await pick(file('menu-chevauche.json', variant('menu-chevauche', 'Menu chevauchant', 4)));
const conf = await pg.locator('[data-import-conflicts]').innerText();
await pg.screenshot({ path: join(shots, 'v120-import-chevauchement.png'), fullPage: true });
await pg.locator('[data-import-conflicts] .seg button', { hasText: 'Garder l’ancien' }).click();
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
await openImport(); // V1.2.1 : après un import, l'onglet Nutrition › Menus s'affiche (pas de bouton Retour)
await pick(file('menu-remplace.json', variant('menu-remplace', 'Menu remplaçant', -6)));
const conf2 = await pg.locator('[data-import-conflicts]').innerText();
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const plans5 = await h.idb('nutritionPlans');
const ch = plans5.find((p) => p.planId === 'menu-chevauche'), ex5 = plans5.find((p) => p.id === EX), rp = plans5.find((p) => p.planId === 'menu-remplace');
await openNutrition(); await gotoDay('2027-01-08'); const p08 = await pg.locator('[data-day-plan]').getAttribute('data-day-plan');
await gotoDay('2027-01-04'); const p04 = await pg.locator('[data-day-plan]').getAttribute('data-day-plan');
await gotoDay('2027-01-11'); const p11 = await pg.locator('[data-day-plan]').getAttribute('data-day-plan');
ok('N5', 'Conflits de périodes détectés, stratégie explicite, rien d’écrasé', /3 jour\(s\) commun\(s\)/.test(conf) && /Menu exemple/.test(conf2) && /1 jour\(s\) commun/.test(conf2) && !/Menu chevauchant/.test(conf2) && JSON.stringify(ch.yields.flatMap((y) => y.dates)) === JSON.stringify(['2027-01-08', '2027-01-09', '2027-01-10']) && ex5.yields?.[0]?.dates.includes('2027-01-04') && p08 === EX && p04 === rp.id && p11 === ch.id && ex5.content.days.length === 7,
  `(chevauchement de 3 jours signalé ; « garder l’ancien » puis « le nouveau s’applique » : 4 janv. → menu remplaçant, 8 janv. → exemple, 11 janv. → menu chevauchant ; contenus conservés)`);

/* ============ N15 + N16. Anciens menus accessibles ; menus futurs identifiés ============ */
await openImport(); /* V1.2.1 : après un import, Nutrition › Menus (pas de Retour) */ await pick(file('menu-passe.json', variant('menu-passe', 'Menu passé (décembre)', -14)));
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
await openImport(); /* V1.2.1 : après un import, Nutrition › Menus (pas de Retour) */ await pick(file('menu-futur.json', variant('menu-futur', 'Menu futur (fin janvier)', 14)));
const futPhase = await pg.locator('[data-import-preview]').innerText();
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const futChip = await pg.locator('[data-menu-plan] [data-plan-phase]').first().getAttribute('data-plan-phase');
const futBanner = await pg.locator('[data-menu-plan]').innerText();
await pg.screenshot({ path: join(shots, 'v120-menu-futur.png'), fullPage: true });
const upcomingGroup = await pg.locator('[data-plan-group=upcoming]').innerText();
const pastGroup = await pg.locator('[data-plan-group=past]').innerText();
await pg.locator('[data-plan-list]').scrollIntoViewIfNeeded();
await pg.locator('[data-plan-list]').screenshot({ path: join(shots, 'v120-menus-pastilles.png') });
await pg.locator('[data-plan-group=past] [data-plan-item="menu-passe#1"]').click(); await pg.waitForTimeout(200);
const pastShown = await pg.locator('[data-menu-plan="menu-passe#1"] [data-plan-phase]').first().getAttribute('data-plan-phase');
const pastMeals = await pg.locator('[data-menu-plan="menu-passe#1"] [data-meal]').count();
await pg.screenshot({ path: join(shots, 'v120-menus-historique.png'), fullPage: true });
ok('N15', 'Anciens menus accessibles', /Menu passé/.test(pastGroup) && pastShown === 'past' && pastMeals === 34, `(groupe « Historique », menu terminé consultable : ${pastMeals} repas)`);
ok('N16', 'Menus futurs clairement identifiés', /À venir/.test(futPhase) && futChip === 'upcoming' && /Menu à venir : il s’appliquera à partir du/.test(futBanner) && /Menu futur/.test(upcomingGroup), '(aperçu « À venir », pastille et bandeau « Menu à venir », groupe « À venir »)');

/* ============ N17. Aucun repas prévu considéré comme consommé ============ */
await h.tab('Aujourd’hui');
const todayLine = await pg.locator('[data-today-section=nutrition]').innerText();
await pg.screenshot({ path: join(shots, 'v120-aujourdhui.png'), fullPage: true });
const meals17 = await h.idb('nutritionMeals'); const logs17 = await h.idb('logs');
await openNutrition(); const dayTxt = await pg.locator('[data-nutrition-screen]').innerText();
const nlogs17 = (await h.idb('nutritionLogs')) || []; const consumed17 = await pg.locator('[data-macro-row=kcal]').getAttribute('data-consumed');
ok('N17', 'Aucun repas prévu considéré comme consommé', meals17.every((m) => m.status === 'planned') && logs17.length === 0 && nlogs17.length === 0 && consumed17 === 'null' && /0\/\d+ repas confirmé/.test(todayLine) && /Prévu/.test(dayTxt) && /non renseigné/.test(dayTxt) && !/restant(es)? à consommer|calories restantes/i.test(dayTxt),
  `(${meals17.length} repas, tous « prévus » ; aucune consommation tant que rien n’est confirmé (consommé : ${consumed17}) ; aucune mention de calories restantes)`);

/* ============ N18. Données conservées après fermeture ============ */
const s18 = await snap();
await ctx.close();
({ ctx, pg } = await persistent(prof)); h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
const s18b = await snap();
await openNutrition(); await gotoDay('2027-01-07'); const thuAgain = await pg.locator(`[data-meal="${mv}"]`).count();
ok('N18', 'Données conservées après fermeture', s18 === s18b && thuAgain === 1, '(fermeture complète du navigateur puis réouverture : menus, repas déplacés et portions identiques)');

/* ============ N19. Sauvegardes et restaurations ============ */
await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
const dl = pg.waitForEvent('download'); await h.btn('Sauvegarde complète').click(); const d = await dl; const bp = join(shots, 'v120-sauvegarde-test.json'); await d.saveAs(bp);
const bk = JSON.parse(readFileSync(bp, 'utf8'));
await h.btn('Supprimer toutes mes données').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Tout supprimer' }).last().click(); await pg.waitForTimeout(200);
await pg.locator('.sheet .btn').filter({ hasText: 'Oui, tout supprimer' }).last().click(); await pg.waitForTimeout(600);
const wiped = await nut();
await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
await pg.locator('input[type=file]').first().setInputFiles(bp); await pg.waitForSelector('text=Restaurer (remplace');
await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(300);
const restored = await snap();
// Une sauvegarde 1.0 (sans section Nutrition) se restaure toujours
await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
await pg.locator('input[type=file]').first().setInputFiles(join(process.cwd(), 'tests/fixtures/sauvegarde-v1.0-demo.json')); await pg.waitForSelector('text=Restaurer (remplace');
await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(300);
const old = await nut(); const oldProgs = await h.idb('programs');
await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
await pg.locator('input[type=file]').first().setInputFiles(bp); await pg.waitForSelector('text=Restaurer (remplace');
await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(300);
ok('N19', 'Sauvegardes et restaurations fonctionnent', bk.format === 'hybrid2027.backup' && /^1\.[2-9]$/.test(bk.schemaVersion) && Array.isArray(bk.data.nutritionLogs) && bk.data.nutritionPlans.length === 5 && bk.data.nutritionMeals.length === 34 * 5 && wiped.plans.length === 0 && restored === s18 && old.plans.length === 0 && oldProgs.length >= 1 && (await snap()) === s18,
  `(sauvegarde ${bk.schemaVersion} : ${bk.data.nutritionPlans.length} menus, ${bk.data.nutritionMeals.length} repas ; suppression puis restauration à l’identique ; une sauvegarde 1.0 se restaure toujours)`);

/* ============ N21. Training et Wellness opérationnels ============ */
await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
if (await pg.getByRole('button', { name: 'Supprimer les données de démonstration' }).count()) { await h.btn('Supprimer les données de démonstration').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Supprimer' }).last().click(); await pg.waitForTimeout(500); }
await h.btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(300);
await h.tab('Aujourd’hui');
const order = await pg.locator('[data-plan], [data-today-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-today-section') || 'plan'));
await pg.locator('[data-checkin=morning]').click(); await pg.waitForTimeout(300);
await pg.locator('.field, .card', { hasText: 'Qualité du sommeil' }).last().locator('button', { hasText: /^4$/ }).first().click(); await pg.waitForTimeout(500);
const rec = (await h.idb('recovery')).find((r) => r.date === TODAY);
await h.tab('Aujourd’hui');
const planKind = await pg.locator('[data-plan]').getAttribute('data-plan');
let workoutOk = true;
if (planKind === 'session') { await pg.locator('[data-plan] .btn.primary').click(); await pg.waitForTimeout(500); workoutOk = (await pg.locator('.wk-header').count()) === 1; await h.back().catch(() => {}); }
await h.tab('Programme'); const progTxt2 = await pg.locator('.screen').innerText();
await h.tab('Nutrition'); const progressOk = (await pg.locator('[data-nutrition-screen]').count()) === 1; // V1.2.1 : Progression n'est plus un onglet
const nut21 = await snap();
ok('N21', 'Training et Wellness opérationnels', order[0] === 'plan' && order[1] === 'week' && order[2] === 'checkins' && order[3] === 'nutrition' && !!rec && workoutOk && /Semaine/.test(progTxt2) && progressOk && nut21 === s18,
  `(ordre d’Aujourd’hui : ${order.slice(0, 4).join(' → ')}… ; check-in du matin enregistré ; séance ${planKind === 'session' ? 'démarrée' : 'non prévue ce jour'} ; Programme et Nutrition affichés ; menus intacts)`);

/* ============ N22. Contrats JSON existants compatibles ============ */
await h.tab('Coaching'); await pg.waitForTimeout(300);
await h.btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const dl2 = pg.waitForEvent('download'); await h.btn('JSON', true).click(); const d2 = await dl2; const wp = join(shots, 'v120-bilan.json'); await d2.saveAs(wp);
const rep = JSON.parse(readFileSync(wp, 'utf8'));
const repOk = ajv.validate('weekly-report.schema.json', rep);
const mentionsNutrition = /nutrition/i.test(JSON.stringify(Object.keys(rep)));
await h.back();
await h.tab('Programme');
ok('N22', 'Contrats JSON existants compatibles', rep.format === 'hybrid2027.weeklyReport' && Number(rep.schemaVersion.split('.')[1]) >= 7 && repOk && mentionsNutrition === !!rep.nutrition,
  `(bilan ${rep.schemaVersion} valide selon son schéma ; section Nutrition facultative ${rep.nutrition ? 'présente' : 'absente'} (V1.2.1) ; programmes, ajustements et sauvegardes 1.0 vérifiés par « Contrats JSON » et N19)`);
await ctx.close();

/* ============ N20. Navigation utilisable sur iPhone (3 tailles) ============ */
const sizes = [[375, 667, 'SE'], [390, 844, '15'], [430, 932, 'Pro Max']];
const nav = [];
for (const [w, hh, name] of sizes) {
  const c = await persistent(prof, w, hh); const P = c.pg; const HH = H(P);
  await P.goto(URL0); await P.waitForSelector('.tabbar');
  const tabs = await P.locator('.tabbar .tab').count();
  const m = await P.evaluate(() => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); return { bar: r('.tabbar').top, week: r('[data-today-section=week] .week7')?.bottom, checkins: r('[data-today-section=checkins] .grid2')?.bottom, btn: r('.tabbar .tab:nth-child(3)'), overflow: document.documentElement.scrollWidth > innerWidth + 1 }; });
  await P.locator('.tabbar').getByRole('button', { name: 'Nutrition' }).click(); await P.waitForSelector('[data-nutrition-screen]');
  const ov1 = await P.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const tabbarOnNut = await P.locator('.tabbar').count();
  await P.screenshot({ path: join(shots, `v120-iphone-${name.replace(/ /g, '')}-nutrition.png`) });
  await P.getByRole('tab', { name: 'Menus', exact: true }).click(); await P.waitForTimeout(200);
  const ov2 = await P.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await P.locator('[data-meal]').first().click(); await P.waitForSelector('[data-meal-sheet]');
  const sheetFits = await P.evaluate(() => { const s = document.querySelector('.sheet').getBoundingClientRect(); return s.width <= innerWidth + 1; });
  const btnSize = m.btn ? Math.min(m.btn.width, m.btn.height) : 0;
  nav.push({ name, ok: tabs === 5 && !m.overflow && !ov1 && !ov2 && tabbarOnNut === 1 && sheetFits && btnSize >= 40 && (name === 'SE' || (m.week <= m.bar && m.checkins <= m.bar)), tabs, checkins: Math.round(m.checkins), bar: Math.round(m.bar) });
  await c.ctx.close();
}
ok('N20', 'Navigation utilisable sur iPhone', nav.every((x) => x.ok), `(${nav.map((x) => `${x.name} : ${x.tabs} onglets, sans débordement horizontal${x.name === 'SE' ? '' : `, check-ins visibles (${x.checkins} ≤ ${x.bar} px)`}`).join(' ; ')} ; bouton Nutrition ≥ 40 px ; barre du bas inchangée)`);

/* ============ N24. Régression : migration v5 (RC4) → v6 et suites précédentes ============ */
if (RC4 && existsSync(join(RC4, 'index.html'))) {
  root = RC4;
  const p2 = join(tmpdir(), `h27-v120m-${Date.now()}`);
  let c = await persistent(p2); let HH = H(c.pg);
  await c.pg.goto(URL0); await c.pg.waitForSelector('.tabbar');
  await c.pg.getByRole('button', { name: 'Réglages et données' }).click(); await c.pg.getByRole('button', { name: 'Charger la démo' }).click(); await c.pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await c.pg.waitForTimeout(300);
  const m0 = await HH.meta();
  const bef = {}; for (const s of ['programs', 'versions', 'logs', 'recovery', 'reviews', 'recoveryLogs', 'symptomEpisodes', 'careVisits', 'rehabPrescriptions', 'restrictions']) bef[s] = JSON.stringify(await HH.idb(s));
  root = NEW; await c.pg.reload(); await c.pg.waitForSelector('.tabbar'); await c.pg.waitForTimeout(800);
  const m1 = await HH.meta();
  const aft = {}; for (const s of Object.keys(bef)) aft[s] = JSON.stringify(await HH.idb(s));
  const same = Object.keys(bef).every((s) => bef[s] === aft[s]);
  await c.ctx.close();
  ok('N24', 'Régression : migration directe RC4 (base v5) → V1.2.x (base v7) sans perte', m0.v === 5 && m1.v >= 7 && same && m1.stores.includes('nutritionPlans') && m1.stores.includes('nutritionMeals') && m1.stores.includes('nutritionLogs'),
    `(IndexedDB v${m0.v} → v${m1.v} : 3 magasins Nutrition ajoutés, 10 magasins Training et Wellness identiques ; les suites de régression précédentes sont exécutées par « npm test »)`);
  rmSync(p2, { recursive: true, force: true });
} else ok('N24', 'Régression : migration depuis la RC4', false, '(build RC4 absent)');

/* ============ N23. Aucune donnée personnelle transmise ============ */
ok('N23', 'Aucune donnée personnelle transmise à l’extérieur', external.length === 0, `(${external.length} requête(s) hors de l’application pendant tous les tests${external.length ? ' : ' + external.slice(0, 3).join(', ') : ''})`);

if (errs.length) console.log('Erreurs console :', errs.slice(0, 5));
await browser.close(); srv.close();
rmSync(prof, { recursive: true, force: true }); rmSync(tmpFiles, { recursive: true, force: true });
writeFileSync(join(shots, 'e2e-v120.json'), JSON.stringify({ results: res, errors: errs, external }, null, 2));
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests V1.2.0 réussis${errs.length ? ` · ${errs.length} erreur(s) console` : ''}`);
process.exit(failed || errs.length ? 1 : 0);
