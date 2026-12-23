/**
 * Tests du bloc « Nutrition quotidienne » (V1.2.0 + V1.2.1) : nouvelle navigation, journal alimentaire, bilan 1.7.
 *   node scripts/build.mjs && node scripts/e2e-v121.mjs [<build-1.1.5>]
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit (npm run test:webkit). Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge fixée au mercredi 6 janvier 2027, 12 h 30 (Toronto) : le menu exemple (4 → 10 janvier) est en cours.
 * J16 : migration directe depuis la V1.1.5 stable publiée (tests/fixtures/build-1.1.5.zip, base v5) vers la base v7.
 * J23 : fuseau horaire — à 23 h 30 à Toronto (04 h 30 UTC le lendemain), le journal reste sur la date locale.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = join(process.cwd(), 'dist'); const V115 = process.argv[2];
const BASE = '/hybrid2027/';
let root = NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const SFX = engineName === 'webkit' ? '-webkit' : '';
const tmpFiles = join(tmpdir(), `h27-v121-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5321;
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
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return p; };
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
for (const f of ['program.schema.json', 'adjustment.schema.json', 'weekly-report.schema.json', 'nutrition-plan.schema.json']) ajv.addSchema(sc(f), f);

const prof = join(tmpdir(), `h27-v121-${Date.now()}`);
let { ctx, pg } = await persistent(prof); let h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');

const logs = async () => (await h.idb('nutritionLogs')) || [];
const journal = async (date) => {
  await h.tab('Nutrition'); await h.sub('Journal');
  for (let i = 0; i < 40; i++) { const cur = await pg.locator('[data-journal]').getAttribute('data-journal'); if (cur === date) break; await pg.getByRole('button', { name: cur < date ? 'Jour suivant' : 'Jour précédent' }).click(); await pg.waitForTimeout(80); }
};
const row = (k) => pg.locator(`[data-macro-summary] [data-macro-row=${k}]`);
const consumed = async (k = 'kcal') => ({ v: await row(k).getAttribute('data-consumed'), u: Number(await row(k).getAttribute('data-consumed-unknown')) });
const check = (id) => pg.locator(`[data-check="${id}"]`);
const openSheet = async (id) => { await pg.locator(`[data-journal-row="${id}"] .journal-main`).click(); await pg.waitForSelector('[data-meal-sheet], [data-log-sheet]'); };
const M = (s) => `${EX}:${s}`;

/* ============ J1. Nouvelle navigation : 5 onglets, toutes les fonctionnalités déplacées accessibles ============ */
await h.btn('Réglages et données').click(); await h.btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(400);
await h.tab('Aujourd’hui');
const tabs = await pg.locator('.tabbar .tab span').allInnerTexts();
await h.tab('Programme'); const progDefault = await pg.locator('[data-program-space]').getAttribute('data-program-space');
await h.sub('Historique'); const hist = await pg.locator('[data-program-space=history]').innerText();
await h.sub('Performances'); const perfChips = await pg.locator('[data-performances] [role=tablist] [role=tab]').allInnerTexts();
const forceChart = await pg.locator('[data-performances=force] svg.chart, [data-performances=force] .card').count();
await h.sub('Références'); const sportRefs = await pg.locator('[data-references=sport]').innerText();
await pg.screenshot({ path: join(shots, `v121-programme-performances${SFX}.png`) });
await h.tab('Programme'); const progReset = await pg.locator('[data-program-space]').getAttribute('data-program-space');
await h.tab('Wellness'); await h.sub('Corps & Soins'); await h.sub('Références santé'); const healthRefs = await pg.locator('[data-references=health]').innerText();
await pg.locator('[data-references=health]').getByRole('button', { name: /Ajouter une référence/ }).click(); await pg.waitForSelector('.sheet');
const healthTypes = await pg.locator('.sheet select option').allInnerTexts(); const sensitiveDefault = await pg.locator('.sheet input[type=checkbox]').isChecked(); await h.closeSheet();
await h.sub('Tendances'); await pg.locator('[aria-label=Tendances]').getByRole('tab', { name: 'Sport & Wellness' }).click(); await pg.waitForTimeout(300);
const cross = await pg.locator('[data-cross]').count();
await h.tab('Nutrition'); const nutDefault = await pg.locator('[data-nutrition-screen]').getAttribute('data-nutrition-space');
await h.tab('Wellness'); await h.sub('Corps & Soins'); await h.sub('Poids'); const poids = await pg.locator('[data-weekly-weight]').innerText(); await pg.locator('[data-body-history-open]').click(); const body = await pg.locator('[data-body-history]').innerText();
await pg.screenshot({ path: join(shots, `v121-donnees-historiques${SFX}.png`), fullPage: true });
const refsStore = await h.idb('references');
ok('J1', 'Nouvelle navigation : 5 onglets, fonctionnalités déplacées accessibles',
  JSON.stringify(tabs) === JSON.stringify(['Aujourd’hui', 'Programme', 'Nutrition', 'Wellness', 'Coaching']) && progDefault === 'plan' && progReset === 'plan' && /Séances|séance/i.test(hist)
  && JSON.stringify(perfChips) === JSON.stringify(['Force', 'Course', 'HYROX', 'Références']) && forceChart >= 1 && /VO2 max|tests/i.test(sportRefs) && !/physioth/i.test(sportRefs.split('\n').slice(1).join(' '))
  && /physioth/i.test(healthRefs) && JSON.stringify(healthTypes) === JSON.stringify(['Note de physiothérapie', 'Référence de santé']) && sensitiveDefault && cross === 1
  && nutDefault === 'journal' && /Poids hebdomadaire/.test(poids) && /CSV/.test(body) && Array.isArray(refsStore),
  `(onglets : ${tabs.join(' · ')} ; Programme ouvre Planification ; Historique, Performances (${perfChips.join(' · ')}) ; références sport / santé (case « sensible » cochée d’office) sur le même store ; Sport & Wellness dans Tendances ; poids hebdomadaire et import CSV historique dans Wellness (V1.2.7))`);

/* ============ J2. Import d'un menu valide (Coaching) puis journal du jour ============ */
await h.tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]');
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', example)); await pg.waitForSelector('[data-import-preview]');
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const space2 = await pg.locator('[data-nutrition-screen]').getAttribute('data-nutrition-space');
await journal(TODAY);
const rows = await pg.locator('[data-journal-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-journal-row')));
const order = await pg.locator('[data-journal] > *').evaluateAll((els) => els.map((e) => (e.matches('.datebar') ? 'date' : e.matches('[data-journal-meals]') ? 'meals' : e.querySelector('[data-confirm-day]') ? 'all' : e.matches('[data-journal-summary]') ? 'summary' : '')).filter(Boolean));
const plannedK = await row('kcal').getAttribute('data-planned'); const c0 = await consumed();
await pg.screenshot({ path: join(shots, `v121-journal-vide${SFX}.png`), fullPage: true });
ok('J2', 'Importation d’un menu valide ; journal du jour alimenté par le menu', space2 === 'menus' && JSON.stringify(rows) === JSON.stringify([M('d3-dej'), M('d3-din'), M('d3-colpm'), M('d3-sou')]) && JSON.stringify(order) === JSON.stringify(['date', 'meals', 'all', 'summary']) && plannedK === '1620' && c0.v === 'null' && (await logs()).length === 0,
  `(4 repas du mercredi ; ordre : date → repas → « Tout mangé comme prévu » → résumé ; prévu ${plannedK} kcal, consommé « ${c0.v} » tant que rien n’est confirmé)`);

/* ============ J3. Confirmation individuelle en un toucher ; J4. annulation ============ */
await check(M('d3-dej')).click(); await pg.waitForTimeout(300);
const L3 = await logs(); const c3 = await consumed(); const sheetOpen3 = await pg.locator('.sheet').count();
ok('J3', 'Confirmation individuelle en un toucher (sans formulaire)', L3.length === 1 && L3[0].id === `eat:${M('d3-dej')}` && L3[0].status === 'eaten_as_planned' && L3[0].servings === 1 && L3[0].planned.plannedServings === 1 && c3.v === '360' && sheetOpen3 === 0 && (await pg.locator(`[data-journal-row="${M('d3-dej')}"]`).getAttribute('data-status')) === 'eaten_as_planned',
  `(consommation créée à partir de la portion prévue : ${c3.v} kcal ; aucune fenêtre ouverte)`);
await check(M('d3-dej')).click(); await pg.waitForTimeout(300);
const L4 = await logs(); const c4 = await consumed();
const undoBtn = pg.locator('.toast').getByRole('button', { name: 'Rétablir' }); const hasUndo = await undoBtn.count();
await undoBtn.click().catch(() => {}); await pg.waitForTimeout(300); const L4b = await logs();
await check(M('d3-dej')).click(); await pg.waitForTimeout(300); const L4c = await logs();
ok('J4', 'Annulation d’une confirmation', L4.length === 0 && c4.v === 'null' && hasUndo === 1 && L4b.length === 1 && L4c.length === 0, '(second toucher : le repas redevient non renseigné ; « Rétablir » possible ; le repas prévu n’est pas touché)');

/* ============ J5. Modification de la portion consommée ; J6. confirmation groupée sans écrasement ni doublon ============ */
await openSheet(M('d3-din')); await pg.locator('[data-eat-portion]').click(); await pg.waitForSelector('[data-log-sheet]');
await pg.getByLabel('Portion mangée').fill('0.5'); await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(300); await h.closeSheet();
const L5 = await logs(); const din5 = L5.find((l) => l.id === `eat:${M('d3-din')}`); const c5 = await consumed();
const plannedMeal5 = (await h.idb('nutritionMeals')).find((m) => m.id === M('d3-din'));
ok('J5', 'Modification de la portion consommée', din5?.status === 'eaten_modified' && din5.servings === 0.5 && din5.planned.plannedServings === 1 && c5.v === '295' && plannedMeal5.personalServings === 1,
  `(½ portion : ${c5.v} kcal consommées ; la portion prévue reste 1)`);
await pg.locator('[data-confirm-day]').click(); await pg.waitForTimeout(400);
const L6 = await logs(); const din6 = L6.find((l) => l.id === `eat:${M('d3-din')}`); const c6 = await consumed();
const allBtnGone = (await pg.locator('[data-confirm-day]').count()) === 0;
await pg.screenshot({ path: join(shots, `v121-journal-confirme${SFX}.png`), fullPage: true });
ok('J6', 'Confirmation groupée « Tout mangé comme prévu » : aucune modification écrasée, aucun doublon', L6.length === 4 && new Set(L6.map((l) => l.id)).size === 4 && din6.status === 'eaten_modified' && din6.servings === 0.5 && JSON.stringify(din6) === JSON.stringify(din5) && c6.v === String(360 + 295 + 190 + 480) && allBtnGone,
  `(4 consommations distinctes ; le dîner corrigé (½) est conservé tel quel ; ${c6.v} kcal)`);

/* ============ J7. Confirmation rétroactive ; jour futur non confirmable ============ */
await journal('2027-01-04');
await check(M('d1-dej')).click(); await pg.waitForTimeout(300);
const L7 = (await logs()).find((l) => l.id === `eat:${M('d1-dej')}`);
await journal('2027-01-08'); const futureDisabled = await check(M('d5-dej')).isDisabled().catch(() => true); const futureAll = await pg.locator('[data-confirm-day]').count();
ok('J7', 'Confirmation rétroactive (jour passé) ; un jour à venir reste non confirmable', L7?.date === '2027-01-04' && L7.status === 'eaten_as_planned' && futureDisabled && futureAll === 0, '(lundi confirmé depuis mercredi, à sa date ; vendredi : cases désactivées)');

/* ============ J8. Repas non consommé ; J9. remplacé, valeurs inconnues, « À analyser » ============ */
await journal('2027-01-05');
await openSheet(M('d2-colpm')); await pg.locator('[data-eat-none]').click(); await pg.waitForTimeout(300); await h.closeSheet();
const L8 = (await logs()).find((l) => l.id === `eat:${M('d2-colpm')}`); const c8 = await consumed();
ok('J8', 'Indiquer qu’un repas n’a pas été consommé', L8?.status === 'not_eaten' && c8.v === '0' && c8.u === 0, '(statut « Pas mangé » : zéro réel (consommé 0 kcal), et non une valeur inconnue)');
await openSheet(M('d2-din')); await pg.locator('[data-eat-replace]').click(); await pg.waitForSelector('[data-log-sheet]');
await pg.locator('[data-log-name]').fill('Sandwich au poulet du café'); await pg.locator('[data-log-description]').fill('Pain multigrain, poulet, crudités, café au lait');
await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(300); await h.closeSheet();
const L9 = (await logs()).find((l) => l.id === `eat:${M('d2-din')}`); const c9 = await consumed();
const chip9 = await pg.locator(`[data-journal-row="${M('d2-din')}"] [data-pending-chip]`).count();
await pg.screenshot({ path: join(shots, `v121-journal-a-analyser${SFX}.png`), fullPage: true });
ok('J9', 'Repas remplacé avec description libre, valeurs inconnues → « À analyser », jamais zéro', L9?.status === 'replaced' && L9.name === 'Sandwich au poulet du café' && L9.pendingAnalysis === true && L9.ownValues === undefined && /multigrain/.test(L9.description) && c9.u >= 1 && chip9 === 1 && L9.planned.name === 'Restants de poulet citron-origan',
  `(« À analyser » visible ; total partiel « + ? » (${c9.u} inconnue(s)) ; le repas prévu remplacé est conservé dans l’instantané)`);

/* ============ J10. Ajout d'un aliment / complément ; J11. correction d'une consommation enregistrée ============ */
await journal(TODAY);
const before10 = Number((await consumed()).v);
await openSheet(M('d3-sou')); await pg.locator('[data-edit-log]').click(); await pg.waitForSelector('[data-log-sheet]');
await pg.locator('[data-add-extra]').click(); await pg.locator('[data-extra-name="0"]').fill('Protéine en poudre');
await pg.locator('[data-value-input="extra0-kcal"]').fill('120'); await pg.locator('[data-value-input="extra0-proteinG"]').fill('24');
await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(300); await h.closeSheet();
const L10 = (await logs()).find((l) => l.id === `eat:${M('d3-sou')}`); const after10 = await consumed(); const p10 = await consumed('carbsG');
ok('J10', 'Ajouter un aliment ou un complément à un repas', L10.extras?.length === 1 && L10.extras[0].values.kcal === 120 && L10.extras[0].values.carbsG === null && L10.status === 'eaten_modified' && Number(after10.v) === before10 + 120 && p10.u >= 1,
  `(+120 kcal, +24 g de protéines ; glucides et lipides de l’ajout inconnus → « + ? », pas 0)`);
await openSheet(M('d3-sou')); await pg.locator('[data-edit-log]').click(); await pg.waitForSelector('[data-log-sheet]');
await pg.getByLabel('Portion mangée').fill('1.5'); await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(300); await h.closeSheet();
const L11 = (await logs()).find((l) => l.id === `eat:${M('d3-sou')}`); const after11 = await consumed();
ok('J11', 'Corriger une consommation déjà enregistrée (historique conservé)', L11.servings === 1.5 && L11.revision === 3 && L11.changes.length === 3 && Number(after11.v) === before10 + 120 + 240 && L11.extras.length === 1,
  `(1 → 1,5 portion : ${after11.v} kcal ; révision ${L11.revision}, ${L11.changes.length} entrées d’historique)`);

/* ============ J12. Repas spontané (avec et sans valeurs) ============ */
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-name]').fill('Muffin et café au lait'); await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(300);
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-name]').fill('Barre tendre'); await pg.locator('[data-value-input="spont-kcal"]').fill('150'); await pg.locator('[data-value-input="spont-proteinG"]').fill('3'); await pg.locator('[data-value-input="spont-carbsG"]').fill('22'); await pg.locator('[data-value-input="spont-fatG"]').fill('6');
await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(300);
const sp = (await logs()).filter((l) => l.origin === 'spontaneous'); const c12 = await consumed(); const counts12 = await pg.locator('[data-journal-counts]').innerText();
const muffin = sp.find((l) => l.name === 'Muffin et café au lait'), barre = sp.find((l) => l.name === 'Barre tendre');
ok('J12', 'Ajout d’un repas spontané (hors menu)', sp.length === 2 && muffin.pendingAnalysis === true && muffin.status === 'eaten' && muffin.date === TODAY && !muffin.ownValues && barre.ownValues.kcal === 150 && !barre.pendingAnalysis && Number(c12.v) === Number(after11.v) + 150 && c12.u >= 1 && /2 hors menu/.test(counts12),
  `(sans valeurs : « À analyser » ; avec valeurs : +150 kcal ; « ${counts12} »)`);

/* ============ J13. Calcul des macros (contre-vérification indépendante) ============ */
const Lall = (await logs()).filter((l) => l.date === TODAY);
const kOf = (l) => { if (l.status === 'not_eaten') return 0; let k = 0; const p = l.planned; if (l.status === 'eaten_as_planned' || l.status === 'eaten_modified') { if (p.mealValues) k += (p.mealValues.kcal || 0) * (l.servings / (p.originalServings || p.plannedServings)); else if (p.recipePerServing) k += p.recipePerServing.kcal * l.servings; for (const it of p.items || []) k += (it.values.kcal || 0) * (p.recipePerServing ? 1 : l.servings / p.plannedServings); } else if (l.ownValues) k += l.ownValues.kcal || 0; for (const e of l.extras || []) k += e.values.kcal || 0; return k; };
const expect13 = Math.round(Lall.reduce((a, l) => a + kOf(l), 0) * 10) / 10;
const shownP = await consumed('proteinG'); const shownTarget = await pg.locator('[data-macro-summary] [data-target=kcal]').innerText();
ok('J13', 'Calcul des macros consommées (objectif, prévu, consommé distincts)', Number((await consumed()).v) === expect13 && shownP.v !== 'null' && /2100/.test(shownTarget) && (await row('kcal').getAttribute('data-planned')) === '1620',
  `(consommé ${expect13} kcal recalculé depuis la base ; prévu 1620 ; objectif du profil Repos ${shownTarget.trim()} kcal)`);

/* ============ J14. Consommations historiques conservées après modification du menu ============ */
const snap14 = JSON.stringify((await logs()).filter((l) => l.date <= TODAY).sort((a, b) => a.id.localeCompare(b.id)));
const v2 = JSON.parse(JSON.stringify(example)); v2.plan.version = 2; v2.plan.recipes.find((r) => r.id === 'r-chili-lentilles').perServing.kcal = 999; v2.plan.days[2].meals.find((m) => m.id === 'd3-sou').personalServings = 2;
await h.tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]');
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu-v2.json', v2)); await pg.waitForSelector('[data-import-preview]');
const newVersion = await pg.locator('[data-import-newversion]').count();
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
await journal(TODAY);
const rows14 = await pg.locator('[data-journal-row]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-journal-row')}|${e.getAttribute('data-status')}`));
const c14 = await consumed();
const snap14b = JSON.stringify((await logs()).filter((l) => l.date <= TODAY).sort((a, b) => a.id.localeCompare(b.id)));
const plannedNow = await row('kcal').getAttribute('data-planned');
// le menu ne peut pas replanifier un repas déjà documenté
await openSheet('exemple-menu-2027-s01#2:d3-sou'); const locked = await pg.locator('[data-locked]').count(); await h.closeSheet();
await h.sub('Menus'); await pg.getByRole('button', { name: /Supprimer ce menu/ }).click(); await pg.locator('.sheet .btn, .modal .btn, [role=dialog] .btn').filter({ hasText: 'Supprimer' }).last().click(); await pg.waitForTimeout(400);
const snap14c = JSON.stringify((await logs()).filter((l) => l.date <= TODAY).sort((a, b) => a.id.localeCompare(b.id)));
await journal(TODAY); const c14c = await consumed();
ok('J14', 'Consommations historiques intactes après modification puis suppression du menu', newVersion === 1 && snap14 === snap14b && snap14 === snap14c && c14.v === (await Promise.resolve(c12.v)) && c14c.v === c12.v && rows14.filter((r) => r.startsWith('exemple-menu-2027-s01#2:')).length === 4 && rows14.every((r) => !r.endsWith('|not_logged') || !r.includes(':d3-')) && plannedNow !== '1620' && locked === 1,
  `(nouvelle version : recette modifiée (999 kcal) et portion prévue 2, mais consommé toujours ${c14.v} kcal ; aucun repas déjà documenté ne réapparaît ; replanification bloquée ; version 2 supprimée (la version 1 reprend) : ${JSON.parse(snap14c).length} consommations conservées)`);

/* ============ J15. Persistance après fermeture et réouverture ============ */
const s15 = JSON.stringify(await logs());
await ctx.close(); ({ ctx, pg } = await persistent(prof)); h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
await journal(TODAY); const c15 = await consumed();
ok('J15', 'Persistance après fermeture et réouverture', JSON.stringify(await logs()) === s15 && c15.v === c12.v, `(${JSON.parse(s15).length} consommations identiques ; consommé du jour ${c15.v} kcal)`);

/* ============ J16. Bilan hebdomadaire JSON 1.7 (Nutrition) et autorisations d'export ============ */
await h.tab('Coaching'); await pg.waitForTimeout(300);
// semaine du programme qui contient le 6 janvier (la démo peut afficher la semaine précédente, à faire le bilan)
for (let i = 0; i < 3 && !(await pg.locator('.screen .center .small').first().innerText()).match(/\b4 janv\S* →/); i++) { const nx = pg.getByRole('button', { name: 'Semaine suivante' }); if (await nx.isDisabled()) break; await nx.click(); await pg.waitForTimeout(200); }
await h.btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const dl = pg.waitForEvent('download'); await h.btn('JSON', true).click(); const d = await dl; const wp = join(shots, `v121-bilan${SFX}.json`); await d.saveAs(wp);
const dlm = pg.waitForEvent('download'); await h.btn('Markdown', true).click().catch(async () => { await h.btn('.md').click(); }); const dm = await dlm.catch(() => null); const mp = join(shots, `v121-bilan${SFX}.md`); if (dm) await dm.saveAs(mp);
const rep = JSON.parse(readFileSync(wp, 'utf8')); const repOk = ajv.validate('weekly-report.schema.json', rep); const ajvErr = ajv.errorsText();
const nd = rep.nutrition; const wed = nd?.days.find((x) => x.date === TODAY); const tue = nd?.days.find((x) => x.date === '2027-01-05');
const md = dm ? readFileSync(mp, 'utf8') : '';
// option décochée → section absente
await pg.locator('label', { hasText: 'Nutrition (objectifs, repas prévus et consommés)' }).locator('input[type=checkbox]').uncheck();
const dl2 = pg.waitForEvent('download'); await h.btn('JSON', true).click(); const d2 = await dl2; const wp2 = join(tmpFiles, 'bilan2.json'); await d2.saveAs(wp2); const rep2 = JSON.parse(readFileSync(wp2, 'utf8'));
await pg.locator('label', { hasText: 'Nutrition (objectifs, repas prévus et consommés)' }).locator('input[type=checkbox]').check();
await h.back();
ok('J16', 'Bilan hebdomadaire JSON valide (1.7) avec Nutrition ; autorisation d’export respectée',
  Number(rep.schemaVersion.split('.')[1]) >= 7 && repOk && !!nd && nd.menus.length === 1 && wed?.consumed.kcal.value === Number(c12.v) && wed.planned.kcal.value === 1620 && wed.target.kcal === 2100 && wed.meals.spontaneous === 2 && wed.meals.pendingAnalysis === 1
  && tue?.meals.notEaten === 1 && tue.meals.replaced === 1 && tue.meals.notLogged === 3 && nd.meals.some((m) => m.status === 'replaced' && m.pendingAnalysis && m.replacedMeal) && nd.meals.some((m) => m.status === 'not_logged') && nd.days.find((x) => x.date === '2027-01-08').meals.upcoming > 0
  && nd.summary.completenessPct !== null && /section nutrition/.test(rep.coachInstruction) && (!dm || /## Nutrition/.test(md) && /À ANALYSER/.test(md)) && !('nutrition' in rep2) && rep2.included.nutrition === false,
  `(schéma 1.7 ${repOk ? 'valide' : 'INVALIDE : ' + ajvErr} ; mercredi : objectif 2100, prévu 1620, consommé ${wed?.consumed.kcal.value} ; mardi : 1 pas mangé, 1 remplacé, ${tue?.meals.notLogged} non renseignés ; complétude ${nd?.summary.completenessPct} % ; option décochée → section absente)`);
writeFileSync(join(shots, `v121-bilan-reference${SFX}.json`), JSON.stringify(rep, null, 2));

/* ============ J17. Sauvegarde et restauration (1.2), sauvegarde 1.1 acceptée ============ */
const before17 = JSON.stringify({ p: await h.idb('nutritionPlans'), m: await h.idb('nutritionMeals'), l: await logs() });
await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
const dlb = pg.waitForEvent('download'); await h.btn('Sauvegarde complète').click(); const db = await dlb; const bp = join(tmpFiles, 'sauvegarde.json'); await db.saveAs(bp);
const bk = JSON.parse(readFileSync(bp, 'utf8'));
const restore = async (path) => {
  await h.btn('Réglages et données').click().catch(() => {}); await pg.waitForTimeout(200);
  await pg.locator('input[type=file]').first().setInputFiles(path); await pg.waitForSelector('text=Restaurer (remplace');
  await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(400);
};
await h.btn('Supprimer toutes mes données').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Tout supprimer' }).last().click(); await pg.waitForTimeout(200);
await pg.locator('.sheet .btn').filter({ hasText: 'Oui, tout supprimer' }).last().click(); await pg.waitForTimeout(600);
const wiped = (await logs()).length;
await restore(bp);
const after17 = JSON.stringify({ p: await h.idb('nutritionPlans'), m: await h.idb('nutritionMeals'), l: await logs() });
const b11 = JSON.parse(JSON.stringify(bk)); b11.schemaVersion = '1.1'; delete b11.data.nutritionLogs;
await restore(file('sauvegarde-1.1.json', b11)); const l11 = (await logs()).length; const p11 = (await h.idb('nutritionPlans')).length;
await restore(bp); const again = JSON.stringify({ p: await h.idb('nutritionPlans'), m: await h.idb('nutritionMeals'), l: await logs() });
ok('J17', 'Sauvegarde et restauration (journal compris) ; sauvegarde 1.1 acceptée', /^1\.[2-9]$/.test(bk.schemaVersion) && bk.data.nutritionLogs.length === JSON.parse(before17).l.length && wiped === 0 && after17 === before17 && l11 === 0 && p11 >= 1 && again === before17,
  `(sauvegarde 1.2 : ${bk.data.nutritionLogs.length} consommations ; restauration à l’identique ; une sauvegarde 1.1 se restaure avec un journal vide)`);

/* ============ J18. Intégration dans Aujourd'hui (compacte) ============ */
await h.tab('Aujourd’hui');
const todayOrder = await pg.locator('[data-plan], [data-today-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-today-section') || 'plan'));
const line = await pg.locator('[data-today-section=nutrition]').innerText();
const journalRowsOnToday = await pg.locator('[data-journal-row]').count();
await pg.locator('[data-today-nutrition]').click(); await pg.waitForTimeout(300);
const landed = await pg.locator('[data-journal]').getAttribute('data-journal');
ok('J18', 'Accès compact dans Aujourd’hui (état des confirmations, accès au journal)', todayOrder[0] === 'plan' && todayOrder.indexOf('checkins') < todayOrder.indexOf('nutrition') && /4\/4 repas confirmés/.test(line) && journalRowsOnToday === 0 && landed === TODAY,
  `(« ${line.replace(/\s+/g, ' ').trim()} » ; ordre ${todayOrder.join(' → ')} ; le journal n’est pas dupliqué ; un toucher ouvre le journal du jour)`);

/* ============ J19. Menus : retouches ergonomiques ============ */
await h.sub('Menus'); await pg.waitForTimeout(300); // WebKit : laisser la mise en page se stabiliser
const planRowH = await pg.locator('[data-plan-item]').first().evaluate((e) => e.getBoundingClientRect().height);
const chevSvg = await pg.locator('[data-plan-item] svg').first().evaluate((e) => e.getBoundingClientRect().width).catch(() => 0);
const truncated = await pg.locator('.meal-cat').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
const soirée = await pg.locator('[data-menu-day="2027-01-08"]').innerText();
await pg.locator(`[data-menu-day="2027-01-04"] [data-meal="${M('d1-sou')}"]`).click(); await pg.waitForSelector('[data-meal-sheet]'); await pg.waitForTimeout(300);
const macroTops = await pg.locator('[data-meal-sheet] .macros .macro').evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))].length);
const macroH = await pg.locator('[data-meal-sheet] .macros .macro').first().evaluate((e) => e.getBoundingClientRect().height);
const portions = await pg.locator('[data-portions]').innerText();
await pg.screenshot({ path: join(shots, `v121-repas-portions${SFX}.png`) });
await h.closeSheet();
await pg.screenshot({ path: join(shots, `v121-menus${SFX}.png`), fullPage: true });
ok('J19', 'Menus : liste compacte, catégories lisibles, portions explicites, macros compactes', planRowH < 72 && chevSvg <= 16 && truncated === 0 && /Collation soirée/.test(soirée) && macroTops === 1 && macroH <= 80 && /Moi\s+1 portion/.test(portions) && /Partenaire/.test(portions) && /Restants/.test(portions) && /Recette\s+4 portions préparées/.test(portions),
  `(ligne de menu ${Math.round(planRowH)} px, chevron ${Math.round(chevSvg)} px ; catégories tronquées : ${truncated} ; macros sur ${macroTops} ligne(s) (${Math.round(macroH)} px) ; portions : moi / partenaire / restants / recette)`);

/* ============ J20. Fuseau horaire : la journée reste la date locale de Toronto ============ */
await ctx.close();
({ ctx, pg } = await persistent(prof, 390, 844, '2027-01-07T04:30:00Z')); h = H(pg); // 6 janv., 23 h 30 à Toronto
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
await h.tab('Nutrition'); const lateDate = await pg.locator('[data-journal]').getAttribute('data-journal');
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
const spDate = await pg.locator('[data-spontaneous] input[type=date]').inputValue();
await pg.locator('[data-spont-name]').fill('Tisane'); await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(300);
const tisane = (await logs()).find((l) => l.name === 'Tisane');
ok('J20', 'Fuseau horaire (régression) : à 23 h 30 à Toronto, le journal reste sur la date locale', lateDate === TODAY && spDate === TODAY && tisane?.date === TODAY, `(04 h 30 UTC le 7 janvier = 23 h 30 le 6 à Toronto : journal du ${lateDate}, repas daté du ${tisane?.date})`);
await ctx.close();

/* ============ J21. Ergonomie mobile (3 tailles d'iPhone) ============ */
const sizes = [[375, 667, 'SE'], [390, 844, '15'], [430, 932, 'ProMax']];
const mob = [];
for (const [w, hh, name] of sizes) {
  const c = await persistent(prof, w, hh); const P = c.pg; const HH = H(P);
  await P.goto(URL0); await P.waitForSelector('.tabbar');
  const over = []; const ovf = async (where) => { if (await P.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) over.push(where); };
  await HH.tab('Nutrition'); await ovf('Journal'); const chkSize = await P.locator('[data-check]').first().evaluate((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height));
  await P.screenshot({ path: join(shots, `v121-iphone-${name}-journal${SFX}.png`) });
  await HH.sub('Menus'); await ovf('Menus'); const T3 = await P.getByRole('tab', { name: 'Composition', exact: true }).count(); if (T3) over.push('Composition encore présente');
  await HH.tab('Wellness'); await HH.sub('Corps & Soins'); await HH.sub('Poids'); await ovf('Poids');
  await HH.tab('Programme'); await ovf('Planification'); await HH.sub('Historique'); await ovf('Historique'); await HH.sub('Performances'); await ovf('Performances');
  await HH.tab('Wellness'); await HH.sub('Tendances'); await ovf('Tendances');
  await HH.tab('Nutrition'); await P.locator('[data-journal-row] .journal-main').first().click(); await P.waitForSelector('[data-meal-sheet]');
  const sheetFits = await P.evaluate(() => document.querySelector('.sheet').getBoundingClientRect().width <= innerWidth + 1); await ovf('Feuille repas');
  mob.push({ name, ok: !over.length && sheetFits && chkSize >= 32, over, chk: Math.round(chkSize) });
  await c.ctx.close();
}
ok('J21', `Ergonomie mobile (${engineName}, 3 tailles d’iPhone)`, mob.every((x) => x.ok), `(${mob.map((x) => `${x.name} : ${x.over.length ? 'débordement ' + x.over.join(', ') : 'aucun débordement'}, case ${x.chk} px`).join(' ; ')})`);

/* ============ J22. Migration depuis la V1.1.5 stable publiée (base v5 → v7) ============ */
if (V115 && existsSync(join(V115, 'index.html'))) {
  root = V115;
  const p2 = join(tmpdir(), `h27-v121m-${Date.now()}`);
  const c = await persistent(p2); const HH = H(c.pg);
  await c.pg.goto(URL0); await c.pg.waitForSelector('.tabbar');
  await c.pg.getByRole('button', { name: 'Réglages et données' }).click(); await c.pg.getByRole('button', { name: 'Charger la démo' }).click(); await c.pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await c.pg.waitForTimeout(400);
  const m0 = await HH.meta();
  const ST = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'references', 'reviews', 'recoveryDefs', 'recoveryLogs', 'symptomEpisodes', 'symptomObservations', 'careVisits', 'rehabPrescriptions', 'rehabVersions', 'rehabCompletions', 'restrictions', 'readiness', 'kv'];
  const bef = {}; for (const s of ST) bef[s] = JSON.stringify(await HH.idb(s));
  root = NEW; await c.pg.reload(); await c.pg.waitForSelector('.tabbar'); await c.pg.waitForTimeout(900);
  const m1 = await HH.meta();
  const aft = {}; for (const s of ST) aft[s] = JSON.stringify(await HH.idb(s));
  const diff = ST.filter((s) => s !== 'readiness' && s !== 'kv' && bef[s] !== aft[s]);
  // Toutes les fonctionnalités déplacées restent accessibles avec les données migrées
  await HH.tab('Programme'); await HH.sub('Performances'); const perfOk = (await c.pg.locator('[data-performances] svg.chart').count()) >= 1;
  await HH.sub('Historique'); const histOk = (await c.pg.locator('[data-program-space=history]').innerText()).length > 50;
  await HH.tab('Wellness'); await HH.sub('Corps & Soins'); await HH.sub('Poids'); await c.pg.locator('[data-body-history-open]').click(); const bodyOk = /kg/.test(await c.pg.locator('[data-body-history]').innerText());
  await c.ctx.close(); rmSync(p2, { recursive: true, force: true });
  ok('J22', 'Migration depuis la V1.1.5 stable publiée, sans perte (IndexedDB v5 → v7)', m0.v === 5 && m1.v >= 7 && !diff.length && ['nutritionPlans', 'nutritionMeals', 'nutritionLogs'].every((s) => m1.stores.includes(s)) && perfOk && histOk && bodyOk,
    `(v${m0.v} → v${m1.v} : 3 magasins Nutrition ajoutés ; ${ST.length - 2} magasins Training et Wellness identiques${diff.length ? ' SAUF ' + diff.join(', ') : ''} ; performances, historique et composition accessibles)`);
} else ok('J22', 'Migration depuis la V1.1.5 stable', false, '(build 1.1.5 absent)');

/* ============ J23. Aucune donnée transmise à l'extérieur ============ */
ok('J23', 'Aucune donnée transmise à l’extérieur', external.length === 0, `(${external.length} requête(s) hors de l’application)`);

if (errs.length) console.log('Erreurs console :', errs.slice(0, 5));
srv.close();
rmSync(prof, { recursive: true, force: true }); rmSync(tmpFiles, { recursive: true, force: true });
writeFileSync(join(shots, `e2e-v121${SFX}.json`), JSON.stringify({ engine: engineName, results: res, errors: errs, external }, null, 2));
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Nutrition quotidienne » réussis (${engineName})${errs.length ? ` · ${errs.length} erreur(s) console` : ''}`);
process.exit(failed || errs.length ? 1 : 0);
