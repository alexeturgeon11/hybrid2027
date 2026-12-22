/**
 * Tests de la V1.2.5 — « J'ai faim » : accès (Aujourd'hui, Journal), suggestions selon l'heure, sans menu, bibliothèque vide,
 * archivées, favoris, recette et portion, confirmation du repas prévu sans doublon, fermeture sans enregistrement,
 * rendu mobile et uniformité des pastilles (390 et 320 px), hors ligne, données et contrats inchangés.
 *   node scripts/build.mjs && node scripts/e2e-v125.mjs
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge simulée, mercredi 6 janvier 2027 (Toronto) : le menu exemple (4 → 10 janvier) est en cours. Données FICTIVES seulement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const root = join(process.cwd(), 'dist');
const BASE = '/hybrid2027/';
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const SFX = engineName === 'webkit' ? '-webkit' : '';
const tmpFiles = join(tmpdir(), `h27-v125-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5332;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const clock = (h, m = 0) => new Date(`2027-01-06T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-05:00`);

const ctx = await engine.launchPersistentContext(join(tmpdir(), `h27-v125-${Date.now()}`), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
await ctx.addInitScript(() => { window.__FORCE_SW__ = true; });
await ctx.clock.setFixedTime(clock(15));
const pg = ctx.pages()[0] || await ctx.newPage();
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
await pg.goto(URL0); await pg.waitForSelector('.tabbar');

const tab = async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(250); };
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); r.result.close(); }; }; }), store);
const meta = () => pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, stores: [...r.result.objectStoreNames].sort() }); r.result.close(); }; }));
const snapshot = async () => JSON.stringify([await idb('nutritionLogs'), await idb('nutritionMeals'), await idb('nutritionPlans'), await idb('foodLibrary')]);
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, JSON.stringify(obj, null, 2)); return p; };
const closeSheets = async () => { for (let i = 0; i < 4 && await pg.locator('.sheet').count(); i++) { await pg.locator('.sheet').last().getByRole('button', { name: 'Fermer' }).first().click(); await pg.waitForTimeout(200); } };
const openHungry = async () => { await pg.locator('[data-hungry-open]').click(); await pg.waitForSelector('[data-hungry-sheet]'); await pg.waitForTimeout(250); };
const tiles = () => pg.locator('[data-hungry-item]').evaluateAll((els) => els.map((e) => ({ key: e.getAttribute('data-hungry-item'), kind: e.getAttribute('data-hungry-kind'), name: e.querySelector('.recipe-name').textContent, meta: e.querySelector('.recipe-meta').innerText.replace(/\s+/g, ' ').trim() })));
const sheetText = () => pg.locator('[data-hungry-sheet]').innerText();
const PUNITIVE = /kcal|calorie|objectif|macro|protéine|trop |interdit|dépass|éviter|devriez|raisonnable|volonté|autorisé/i;
const before = await meta();

/* ============ J1. Application vide : pastille du Journal, aucune suggestion inventée ============ */
const todayPill0 = await pg.locator('[data-hungry-open]').count();
await tab('Nutrition');
await openHungry();
const empty = await pg.locator('[data-hungry-empty]').count(); const n0 = (await tiles()).length;
await pg.screenshot({ path: join(shots, `v125-vide${SFX}.png`) });
await pg.locator('[data-hungry-other]').click(); const choice = await pg.locator('[data-add-choice-sheet]').count();
await closeSheets();
ok('J1', 'Bibliothèque vide et aucun menu : message utile, rien d’inventé, accès à l’ajout rapide', empty === 1 && n0 === 0 && choice === 1 && todayPill0 === 0 && (await idb('nutritionLogs')).length === 0, '(Aujourd’hui reste inchangé tant que Nutrition est vide)');

/* ============ Bibliothèque fictive ============ */
const V = (kcal) => ({ kcal, proteinG: 15, carbsG: 30, fatG: 9, source: 'manual' });
const rec = (id, name, category, p = {}) => ({ id, version: 1, type: 'recipe', name, category, portions: [{ label: '½ portion', quantity: 0.5 }, { label: '1 portion', quantity: 1 }], values: V(400), favorite: p.favorite, recipe: { servings: 4, ingredients: [{ name: 'Ingrédient fictif', quantity: 100, unit: 'g', ref: p.ref }], instructions: ['Étape fictive.'], prepMin: p.prep, cookMin: p.cook } });
const lib = { format: 'hybrid2027.foodLibrary', schemaVersion: '1.0', libraryId: 'lib-test-faim', source: 'Test (fictif)', entries: [
  rec('r-gruau', 'Gruau fictif aux pommes', 'Déjeuner', { prep: 5 }), rec('r-crepes', 'Crêpes fictives', 'Déjeuner', { prep: 15, cook: 20 }), rec('r-omelette', 'Omelette fictive', 'Déjeuner'),
  rec('r-boules', 'Boules d’énergie fictives', 'Collation', { prep: 10, favorite: true }), rec('r-muffins', 'Muffins fictifs aux bananes et aux noix de Grenoble, version très longue pour tester les pastilles', 'Collation', { prep: 15, cook: 25 }), rec('r-trempette', 'Trempette fictive', 'Collation'),
  rec('r-salade', 'Salade-repas fictive', 'Dîner', { prep: 12 }), rec('r-wrap', 'Wrap fictif', 'Dîner'), rec('r-soupe', 'Soupe fictive', 'Dîner', { prep: 10, cook: 30 }),
  rec('r-chili', 'Chili de lentilles et dinde', 'Souper', { prep: 10, cook: 20 }), rec('r-tofu', 'Tofu fictif', 'Souper', { prep: 8, cook: 10 }), rec('r-lasagne', 'Lasagne fictive', 'Souper', { prep: 30, cook: 60 }), rec('r-poisson', 'Poisson fictif', 'Souper'),
  { id: 'f-farine', version: 1, type: 'food', name: 'Farine fictive', category: 'Céréales', reference: { quantity: 100, unit: 'g' }, portions: [], values: V(350) },
  { id: 'p-barre', version: 1, type: 'product', name: 'Barre fictive', brand: 'Marque fictive', category: 'Collation', reference: { quantity: 1, unit: 'barre' }, portions: [], values: V(200) },
] };
await pg.locator('[data-open-library]').click(); await pg.locator('[data-lib-import]').click();
await pg.locator('[data-lib-import-screen] input[type=file]').setInputFiles(file('bibliotheque.json', lib)); await pg.waitForSelector('[data-lib-preview]');
await pg.locator('[data-lib-apply]').click(); await pg.waitForSelector('[data-lib-imported]');
await tab('Aujourd’hui');

/* ============ J2. Sans menu actif, aux différents moments ============ */
const CAT = Object.fromEntries(lib.entries.map((e) => [`lib:${e.id}`, e.category]));
const seen = {};
for (const [k, hh, mm] of [['déjeuner', 7, 0], ['collation AM', 10, 30], ['dîner', 12, 0], ['collation PM', 15, 0], ['souper', 18, 0], ['soir', 21, 0]]) {
  await ctx.clock.setFixedTime(clock(hh, mm)); await openHungry();
  seen[k] = { t: await tiles(), m: await pg.locator('[data-hungry-sheet]').getAttribute('data-hungry-moment'), txt: await sheetText(), next: await pg.locator('[data-hungry-next]').count() };
  if (k === 'collation PM') await pg.screenshot({ path: join(shots, `v125-collation${SFX}.png`) });
  await closeSheets();
}
const all = (k, c) => seen[k].t.length === 3 && seen[k].t.every((t) => CAT[t.key] === c);
ok('J2', 'Sans menu actif : trois suggestions adaptées à l’heure, aucun prochain repas inventé',
  all('déjeuner', 'Déjeuner') && all('collation AM', 'Collation') && all('dîner', 'Dîner') && all('collation PM', 'Collation') && all('souper', 'Souper') && seen['soir'].t.length === 3 && seen['soir'].m === 'any' && Object.values(seen).every((s) => s.next === 0),
  `(${Object.entries(seen).map(([k, s]) => `${k} : ${s.t.map((t) => t.name.slice(0, 18)).join(', ')}`).join(' ; ')})`);
ok('J3', 'Favori en premier ; temps affiché seulement s’il est connu ; aucune valeur nutritionnelle ni message culpabilisant',
  seen['collation PM'].t[0].key === 'lib:r-boules' && /préparation 10 min/.test(seen['collation PM'].t[0].meta) && /favori/.test(seen['collation PM'].t[0].meta)
  && Object.values(seen).flatMap((s) => s.t).filter((t) => ['lib:r-omelette', 'lib:r-trempette', 'lib:r-wrap', 'lib:r-poisson', 'lib:p-barre'].includes(t.key)).every((t) => !/min/.test(t.meta)) && Object.values(seen).every((s) => !PUNITIVE.test(s.txt)));

/* ============ J4. Autres suggestions, bibliothèque ============ */
await ctx.clock.setFixedTime(clock(15)); await openHungry();
await pg.locator('[data-hungry-more]').click(); await pg.waitForTimeout(150); const n9 = (await tiles()).length;
await pg.screenshot({ path: join(shots, `v125-autres${SFX}.png`) });
await pg.locator('[data-hungry-more]').click(); await pg.waitForTimeout(150); const allT = await tiles(); const noMore = await pg.locator('[data-hungry-more]').count();
await pg.locator('[data-hungry-library]').click(); await pg.waitForSelector('[data-library-screen="pick"]'); const farine = await pg.locator('[data-lib-row="f-farine"]').count();
await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(200);
ok('J4', 'Autres suggestions à la demande (tous les moments restent accessibles), puis recherche dans toute la bibliothèque',
  n9 === 9 && allT.length === 14 && !allT.some((t) => t.key === 'lib:f-farine') && noMore === 0 && farine === 1, `(3 → 9 → ${allT.length} ; un ingrédient comme la farine n’est pas suggéré, mais se trouve par la recherche)`);

/* ============ J5. Archivées ============ */
const setEntry = (id, patch) => pg.evaluate(([id, patch]) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const tx = r.result.transaction('foodLibrary', 'readwrite'); const st = tx.objectStore('foodLibrary'); const g = st.get(id); g.onsuccess = () => st.put({ ...g.result, ...patch }); tx.oncomplete = () => { r.result.close(); res(true); }; }; }), [id, patch]);
await tab('Nutrition'); await pg.locator('[data-open-library]').click(); await pg.locator('[data-lib-row="r-boules"] .lib-main').click(); await pg.waitForSelector('[data-lib-entry]');
await pg.locator('[data-lib-archive="archive"]').click(); await pg.waitForTimeout(300);
await tab('Aujourd’hui'); await openHungry(); await pg.locator('[data-hungry-more]').click(); await pg.waitForTimeout(100); if (await pg.locator('[data-hungry-more]').count()) await pg.locator('[data-hungry-more]').click(); await pg.waitForTimeout(150);
const arch = await tiles(); await closeSheets();
await setEntry('r-boules', { archived: undefined }); await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(400);
ok('J5', 'Entrée archivée (même favorite) : jamais proposée', arch.length === 13 && !arch.some((t) => t.key === 'lib:r-boules'));

/* ============ J6. Fermer sans enregistrer ============ */
const s6 = await snapshot();
await openHungry(); await closeSheets();
await openHungry(); await pg.locator('[data-hungry-item]').first().click(); await pg.waitForSelector('[data-use-entry]'); await pg.locator('[data-use-qty]').fill('2');
await pg.locator('[data-use-entry]').getByRole('button', { name: 'Annuler' }).click(); await pg.waitForTimeout(200); const backTo = await pg.locator('[data-hungry-sheet]').count();
await pg.locator('.sheet-backdrop').click({ position: { x: 195, y: 10 } }); await pg.waitForTimeout(250); const closed = await pg.locator('.sheet').count();
await openHungry(); await pg.locator('[data-hungry-item]').first().click(); await pg.waitForSelector('[data-use-entry]'); await pg.locator('[data-use-open-entry]').click(); await pg.waitForSelector('[data-lib-entry]');
const fiche = await pg.locator('[data-lib-entry]').innerText(); await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(250);
ok('J6', 'Consulter une suggestion ou sa fiche, annuler ou fermer : rien n’est enregistré', backTo === 1 && closed === 0 && /Ingrédients/i.test(fiche) && /kcal/.test(fiche) && s6 === await snapshot(), '(« Annuler » revient aux suggestions ; valeurs dans la fiche)');

/* ============ J7. Recette, portion modifiée, confirmation explicite ============ */
await openHungry(); await pg.locator('[data-hungry-item="lib:r-boules"]').click(); await pg.waitForSelector('[data-use-entry]');
const cat7 = await pg.locator('[data-use-category]').inputValue();
await pg.locator('[data-use-portion="0.5"]').click(); await pg.waitForTimeout(100);
await pg.screenshot({ path: join(shots, `v125-portion${SFX}.png`) });
await pg.locator('[data-use-save]').click(); await pg.waitForTimeout(400);
const l7 = await idb('nutritionLogs');
ok('J7', 'Portion ajustée puis confirmée : une seule consommation, instantané figé',
  l7.length === 1 && l7[0].library.entryId === 'r-boules' && l7[0].library.quantity === 0.5 && l7[0].ownValues.kcal === 200 && l7[0].category === 'snack_pm' && cat7 === 'snack_pm' && l7[0].date === '2027-01-06' && (await pg.locator('.sheet').count()) === 0,
  `(½ portion : ${l7[0]?.ownValues?.kcal} kcal ; catégorie proposée selon l’heure)`);

/* ============ J8. Menu actif : repas prévu, prochain repas, confirmation sans doublon ============ */
await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]'); await pg.waitForTimeout(200);
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(join(process.cwd(), 'examples/exemple-menu-7-jours.json')); await pg.waitForSelector('[data-import-preview]');
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const EX = 'exemple-menu-2027-s01#1:'; const mealsJson = JSON.stringify(await idb('nutritionMeals'));
await tab('Aujourd’hui'); await ctx.clock.setFixedTime(clock(17, 30)); await openHungry();
const t8 = await tiles(); const next8 = await pg.locator('[data-hungry-next]').innerText();
await pg.screenshot({ path: join(shots, `v125-menu${SFX}.png`) });
await pg.locator('[data-hungry-more]').click(); await pg.waitForTimeout(100); while (await pg.locator('[data-hungry-more]').count()) { await pg.locator('[data-hungry-more]').click(); await pg.waitForTimeout(100); }
const full8 = await tiles();
// Le même plat, trouvé par la recherche dans la bibliothèque, mène aussi au repas prévu
await pg.locator('[data-hungry-library]').click(); await pg.waitForSelector('[data-library-screen="pick"]'); await pg.locator('[data-lib-row="r-chili"] .lib-main').click(); await pg.waitForTimeout(300);
const viaSearch = await pg.locator(`[data-meal-sheet="${EX}d3-sou"]`).count(); await closeSheets();
await tab('Aujourd’hui'); await openHungry(); await pg.locator(`[data-hungry-item="meal:${EX}d3-sou"]`).click(); await pg.waitForSelector(`[data-meal-sheet="${EX}d3-sou"]`);
const l8a = (await idb('nutritionLogs')).length;
await pg.locator('[data-eat-planned]').click(); await pg.waitForTimeout(350); await closeSheets();
const l8 = await idb('nutritionLogs');
await openHungry(); const after8 = await tiles(); await closeSheets();
ok('J8', 'Repas prévu en premier ; confirmé par le menu, sans doublon, même par la recherche ; menu inchangé',
  t8[0].key === `meal:${EX}d3-sou` && /Prévu · Souper 18:00/.test(t8[0].meta) && /Souper 18:00 · Chili/.test(next8) && !full8.some((t) => t.key === 'lib:r-chili') && viaSearch === 1 && l8a === 1
  && l8.length === 2 && l8.filter((l) => l.id === `eat:${EX}d3-sou` && l.origin === 'planned' && l.status === 'eaten_as_planned').length === 1 && !after8.some((t) => t.key === `meal:${EX}d3-sou`) && JSON.stringify(await idb('nutritionMeals')) === mealsJson,
  `(« ${next8} »)`);

/* ============ J9. Journal : même composant, jour courant seulement ============ */
await tab('Nutrition'); const jr = await pg.locator('[data-journal] [data-hungry-open]').count();
await openHungry(); const jt = (await tiles()).map((t) => t.key).join(); await closeSheets();
await pg.locator('[data-hungry-open]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v125-journal${SFX}.png`) });
await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.waitForTimeout(150); const past = await pg.locator('[data-hungry-open]').count();
await tab('Aujourd’hui'); await openHungry(); const tt = (await tiles()).map((t) => t.key).join(); await closeSheets();
const tabs = await pg.locator('.tabbar button').allInnerTexts();
ok('J9', 'Journal et Aujourd’hui : même composant et mêmes suggestions ; absent des autres jours ; cinq onglets inchangés', jr === 1 && jt === tt && jt.length > 0 && past === 0 && tabs.length === 5, `(${tabs.map((t) => t.trim()).join(', ')})`);

/* ============ J10. Rendu mobile ============ */
const look = async () => { await openHungry(); const m = await pg.evaluate(() => { const ts = [...document.querySelectorAll('[data-hungry-item]')].map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: r.height, over: [...e.children].some((c) => c.getBoundingClientRect().right > r.right + 1 || c.getBoundingClientRect().bottom > r.bottom + 1) }; }); const sh = document.querySelector('.sheet'); return { ts, sx: sh.scrollWidth - sh.clientWidth, icon: Math.max(...[...sh.querySelectorAll('svg')].map((s) => s.getBoundingClientRect().width)), allTiles: document.querySelectorAll('[data-hungry-list] > *').length === document.querySelectorAll('[data-hungry-list] > .recipe-tile').length }; }); return m; };
const views = {};
await ctx.clock.setFixedTime(clock(15));
for (const w of [390, 320]) {
  await pg.setViewportSize({ width: w, height: w === 390 ? 844 : 568 }); await pg.waitForTimeout(150);
  const pill = await pg.locator('[data-hungry-open]').evaluate((e) => { const r = e.getBoundingClientRect(); return { h: r.height, w: r.width, x: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  await pg.locator('[data-today-section=nutrition]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v125-aujourdhui-${w}${SFX}.png`) });
  const m = await look(); await pg.screenshot({ path: join(shots, `v125-suggestions-${w}${SFX}.png`) }); await closeSheets();
  await tab('Nutrition'); await pg.locator('[data-hungry-open]').scrollIntoViewIfNeeded(); const jx = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); await pg.screenshot({ path: join(shots, `v125-journal-${w}${SFX}.png`) }); await tab('Aujourd’hui');
  views[w] = { pill, m, jx };
}
await pg.setViewportSize({ width: 390, height: 844 });
const good = (v) => v.m.ts.length === 3 && new Set(v.m.ts.map((t) => t.w)).size === 1 && v.m.ts.every((t) => !t.over && t.h >= 112) && v.m.sx <= 0 && v.m.icon <= 24 && v.m.allTiles && v.pill.h >= 34 && v.pill.h <= 44 && v.pill.w < 140 && v.pill.x <= 0 && v.jx <= 0;
ok('J10', 'Rendu mobile (390 et 320 px) : pastilles de recettes uniformes, aucune grande icône, aucun débordement', good(views[390]) && good(views[320]), `(${[390, 320].map((w) => `${w} px : pastilles de ${views[w].m.ts[0]?.w} px, icône max. ${Math.round(views[w].m.icon)} px, accès ${Math.round(views[w].pill.w)} × ${Math.round(views[w].pill.h)} px`).join(' ; ')})`);

/* ============ J11. Hors ligne ============ */
await pg.evaluate(() => Promise.race([navigator.serviceWorker?.ready, new Promise((r) => setTimeout(r, 8000))]).then(() => true));
await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500);
await ctx.setOffline(true); await pg.reload().catch(() => {}); const off = await pg.waitForSelector('.tabbar', { timeout: 10000 }).then(() => true).catch(() => false);
let offTiles = 0, offLog = false;
if (off) {
  await pg.waitForSelector('[data-hungry-open]', { timeout: 5000 }); await openHungry(); offTiles = (await tiles()).length;
  await pg.locator('[data-hungry-item="lib:p-barre"], [data-hungry-item="lib:r-trempette"], [data-hungry-item="lib:r-muffins"]').first().click(); await pg.waitForSelector('[data-use-entry]'); await pg.locator('[data-use-save]').click(); await pg.waitForTimeout(400); offLog = (await idb('nutritionLogs')).length === 3;
}
await ctx.setOffline(false);
ok('J11', 'Hors ligne : ouverture, suggestions et confirmation', off && offTiles === 3 && offLog, `(rechargement hors ligne ${off ? 'OK' : 'ÉCHEC'}, ${offTiles} suggestions, repas noté : ${offLog ? 'oui' : 'non'})`);

/* ============ J12. Données ============ */
const after = await meta(); const ls = await pg.evaluate(() => JSON.stringify({ ...localStorage })); const logs = JSON.stringify(await idb('nutritionLogs')); const settings = JSON.stringify(await idb('kv'));
ok('J12', 'Base v9 et stores inchangés ; aucune donnée de faim conservée ; aucune erreur, aucune requête externe', after.v === 9 && JSON.stringify(after) === JSON.stringify(before) && !/hungry|faim/i.test(ls + logs + settings) && errs.length === 0 && external.length === 0, errs.length || external.length ? `(${[...errs, ...external].slice(0, 3).join(' | ')})` : `(base v${after.v}, ${after.stores.length} stores)`);

await ctx.close(); srv.close();
const fails = res.filter((r) => !r.pass);
writeFileSync(join(shots, `v125${SFX}.json`), JSON.stringify(res, null, 2));
console.log(`\n${res.length - fails.length}/${res.length} vérifications réussies (${engineName}).`);
process.exit(fails.length ? 1 : 0);
