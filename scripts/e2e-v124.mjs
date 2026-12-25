/**
 * Tests de la V1.2.4 — Organisation familiale : pastilles Menu · Recettes · Épicerie, rendement et portions familiales,
 * restants, remplacement, liste d'épicerie (consolidation, cases cochées, liste désuète, actualisation, impression), persistance,
 * sauvegarde et restauration, passage depuis la 1.2.3-rc.4, non-régression.
 *   node scripts/build.mjs && node scripts/e2e-v124.mjs [<build-1.2.3-rc.4>]
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge fixée au mercredi 6 janvier 2027, 12 h 30 (Toronto) : le menu exemple (4 → 10 janvier) est en cours.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const NEW = join(process.cwd(), 'dist'); const OLD = process.argv[2];
const BASE = '/hybrid2027/';
let root = NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const SFX = engineName === 'webkit' ? '-webkit' : '';
const tmpFiles = join(tmpdir(), `h27-v124-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5327;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const NOW = '2027-01-06T17:30:00Z';
// Nettoyage du profil temporaire : Windows peut garder un fichier verrouillé un instant ; ce n'est pas une vérification
const cleanup = (p) => { try { rmSync(p, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { console.log(`(dossier temporaire laissé en place : ${e.code})`); } };
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const opts = (w = 390, h = 844) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); }); };
async function persistent(profile, w, h) {
  const ctx = await engine.launchPersistentContext(profile, opts(w, h));
  await ctx.clock.setFixedTime(new Date(NOW));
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

const prof = join(tmpdir(), `h27-v124-${Date.now()}`);
let { ctx, pg } = await persistent(prof); let h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar');
const meals = async () => (await h.idb('nutritionMeals')) || [];
const meal = async (s) => (await meals()).find((m) => m.id === M(s));
const plan = async () => ((await h.idb('nutritionPlans')) || []).find((p) => p.id === EX);
const download = async (click) => { const dl = pg.waitForEvent('download', { timeout: 10000 }); await click(); const d = await dl; const p = join(tmpFiles, `${Date.now()}-${d.suggestedFilename()}`); await d.saveAs(p); return { path: p, name: d.suggestedFilename() }; };
const menus = async (pill = 'Menu') => { await h.tab('Nutrition'); await h.sub('Menus'); await h.sub(pill); };
const openMeal = async (s) => { await menus('Menu'); const el = pg.locator(`[data-meal="${M(s)}"]`).first(); await el.scrollIntoViewIfNeeded(); await el.click(); await pg.waitForSelector(`[data-meal-sheet="${M(s)}"]`); await pg.waitForTimeout(150); };
const sheetKcal = () => pg.locator('[data-meal-sheet] .macros [data-macro=kcal]').first().getAttribute('data-value');
const overflowX = () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Démo d'entraînement + menu exemple ; un repas confirmé avant les modifications
await h.btn('Réglages et données').click(); await h.btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(400);
await h.tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]');
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', example)); await pg.waitForSelector('[data-import-preview]');
await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
await h.tab('Nutrition'); await h.sub('Journal');
for (let i = 0; i < 5; i++) { const cur = await pg.locator('[data-journal]').getAttribute('data-journal'); if (cur === '2027-01-04') break; await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.waitForTimeout(80); }
await pg.locator(`[data-check="${M('d1-sou')}"]`).click(); await pg.waitForTimeout(300);
const logs0 = JSON.stringify(await h.idb('nutritionLogs'));
const trainingBefore = JSON.stringify({ p: await h.idb('programs'), l: await h.idb('logs'), r: await h.idb('recovery'), rl: await h.idb('recoveryLogs') });

/* ============ F1. Navigation : Journal par défaut, pastilles Menu · Recettes · Épicerie ============ */
await h.tab('Aujourd’hui'); await h.tab('Nutrition');
const def1 = await pg.locator('[data-nutrition-screen]').getAttribute('data-nutrition-space');
await h.sub('Menus');
const pills = await pg.locator('[data-menu-pill]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-menu-pill')}:${e.getAttribute('aria-selected')}`));
const pillH = await pg.locator('[data-menu-pill]').first().evaluate((e) => e.getBoundingClientRect().height);
await h.sub('Épicerie'); await h.tab('Wellness'); await h.tab('Nutrition');
const def2 = await pg.locator('[data-nutrition-screen]').getAttribute('data-nutrition-space');
await h.sub('Menus'); const back2 = await pg.locator('[data-menu-view]').getAttribute('data-menu-view');
const compo = await pg.getByRole('tab', { name: 'Composition', exact: true }).count();
await pg.screenshot({ path: join(shots, `v124-pastilles${SFX}.png`) });
ok('F1', 'Journal par défaut ; Menus › pastilles Menu, Planification, Recettes, Épicerie', def1 === 'journal' && def2 === 'journal' && pills.join(' ') === 'menu:true planning:false recipes:false grocery:false' && pillH >= 34 && back2 === 'menu' && compo === 0,
  `(${pills.join(', ')} ; hauteur ${Math.round(pillH)} px ; retour sur Menu ; Composition retirée en V1.2.7)`);

/* ============ F2. Recettes : ingrédients, étapes, temps, conservation, congélation, portions ajustables, valeurs par portion et totales ============ */
await h.sub('Recettes');
const tiles = await pg.locator('[data-recipe]').count();
const libSec = await pg.locator('[data-library-recipes]').getAttribute('data-library-recipes');
await pg.screenshot({ path: join(shots, `v124-recettes${SFX}.png`), fullPage: true });
await pg.locator('[data-recipe="r-chili-lentilles"]').click(); await pg.waitForSelector('[data-recipe-screen]');
const r0 = await pg.locator('[data-recipe-screen]').innerText();
const per0 = await pg.locator('[data-recipe-per-serving] [data-macro=kcal]').getAttribute('data-value');
const whole0 = await pg.locator('[data-recipe-whole]').getAttribute('data-recipe-whole');
const dinde0 = await pg.locator('[data-recipe-ingredient="Dinde hachée maigre"]').getAttribute('data-qty');
await pg.getByRole('button', { name: 'Une portion de plus' }).click(); await pg.getByRole('button', { name: 'Une portion de plus' }).click(); await pg.waitForTimeout(150);
const per1 = await pg.locator('[data-recipe-per-serving] [data-macro=kcal]').getAttribute('data-value');
const whole1 = await pg.locator('[data-recipe-whole]').getAttribute('data-recipe-whole');
const dinde1 = await pg.locator('[data-recipe-ingredient="Dinde hachée maigre"]').getAttribute('data-qty');
const freezer = await pg.locator('[data-recipe-freezer]').getAttribute('data-recipe-freezer');
await pg.screenshot({ path: join(shots, `v124-recette${SFX}.png`), fullPage: true });
await h.back();
ok('F2', 'Recettes : ingrédients, instructions, temps, conservation, congélation ; portions préparées ajustables ; valeurs par portion ≠ recette complète',
  tiles === 9 && libSec === '0' && /Dinde hachée maigre/.test(r0) && /préparation/i.test(r0) && /cuisson/.test(r0) && /4 jours au réfrigérateur/.test(r0) && freezer === 'yes' && dinde0 === '450' && dinde1 === '600' && per0 === per1 && Number(whole1) === Math.round(Number(per0) * 8 * 10) / 10 && Number(whole0) === Math.round(Number(per0) * 6 * 10) / 10,
  `(${tiles} recettes ; dinde 450 g → 600 g pour 8 portions ; par portion ${per0} kcal inchangé ; recette complète ${whole0} → ${whole1} kcal ; congélation : ${freezer})`);

/* ============ F3. Planification familiale : portions personnelles ≠ quantités préparées ; rendement d'un repas ============ */
await openMeal('d7-sou');
const fam = await pg.locator('[data-family-prep]').evaluate((e) => ({ k: e.getAttribute('data-family-prep'), p: e.getAttribute('data-prepared'), s: e.getAttribute('data-served'), r: e.getAttribute('data-reserved'), t: e.innerText }));
const k0 = await sheetKcal();
await pg.screenshot({ path: join(shots, `v124-repas-famille${SFX}.png`) });
await pg.getByRole('button', { name: /Portions préparées.*: plus/ }).click(); await pg.waitForTimeout(250);
await pg.getByRole('button', { name: /Portions préparées.*: plus/ }).click(); await pg.waitForTimeout(250);
const k1 = await sheetKcal(); const m7 = await meal('d7-sou');
await pg.locator('[data-open-recipe]').click(); await pg.waitForSelector('[data-recipe-screen="r-saumon-quinoa"]');
const yieldFromMeal = await pg.locator('[data-recipe-screen]').getAttribute('data-recipe-yield');
const saumonQ = await pg.locator('[data-recipe-ingredient="Filets de saumon"]').getAttribute('data-qty');
await h.back();
ok('F3', 'Portions familiales distinctes de ma portion ; rendement modifié, quantités recalculées, macros personnelles inchangées',
  fam.k === 'prepared' && fam.p === '4' && fam.s === '3' && fam.r === '1' && /Mes valeurs ne changent pas/.test(fam.t) && k0 === k1 && m7.preparedServings === 6 && m7.personalServings === 1 && m7.revision === 1 && yieldFromMeal === '6' && saumonQ === '750',
  `(servies 3 + réservées 1 = préparées 4 → 6 ; ma portion 1, ${k0} kcal avant et après ; saumon 500 g → 750 g)`);

/* ============ F4. Restants : identifiés, servis / réservés, utilisation modifiable ============ */
await openMeal('d2-din');
const lf = await pg.locator('[data-family-prep]').getAttribute('data-family-prep');
const lfSrc = await pg.locator('[data-leftover-source]').getAttribute('data-leftover-source');
await pg.screenshot({ path: join(shots, `v124-restants${SFX}.png`) });
await pg.locator('[data-leftover-detach]').click(); await pg.waitForTimeout(300);
const det = await pg.locator('[data-family-prep]').getAttribute('data-family-prep'); const d2a = await meal('d2-din'); const d1a = await meal('d1-sou');
await pg.locator('[data-leftover-choose-open]').click(); await pg.locator(`[data-leftover-choose="${M('d1-sou')}"]`).click(); await pg.waitForTimeout(300);
const re = await pg.locator('[data-family-prep]').getAttribute('data-family-prep'); const d2b = await meal('d2-din'); const d1b = await meal('d1-sou');
await h.closeSheet();
ok('F4', 'Restants identifiés et reliés ; utilisation prévue modifiable (préparé ↔ restants)',
  lf === 'leftover' && lfSrc === M('d1-sou') && det === 'prepared' && !d2a.leftoverFrom && !(d1a.household.leftoverFor || []).includes('d2-din') && re === 'leftover' && d2b.leftoverFrom === 'd1-sou' && d1b.household.leftoverFor.includes('d2-din'),
  '(mardi midi : restants du poulet de lundi → préparé → de nouveau restants)');

/* ============ F5. Incohérence signalée sans bloquer ============ */
await openMeal('d3-sou');
for (let i = 0; i < 6; i++) { await pg.getByRole('button', { name: /Portions réservées.*: moins/ }).click(); await pg.waitForTimeout(150); }
const warn = await pg.locator('[data-family-warning]').allInnerTexts();
await h.closeSheet();
const rowWarn = await pg.locator(`[data-meal="${M('d3-sou')}"] [data-row-warning]`).count();
ok('F5', 'Incohérence de quantité signalée (restants > réservés), sans blocage', warn.some((w) => /dépassent/.test(w)) && rowWarn === 1, `(« ${warn[0] || ''} »)`);
await openMeal('d3-sou'); for (let i = 0; i < 6; i++) { await pg.getByRole('button', { name: /Portions réservées.*: plus/ }).click(); await pg.waitForTimeout(120); } await h.closeSheet();

/* ============ F6. Remplacer, déplacer : consommations confirmées préservées ============ */
await openMeal('d6-din');
await pg.locator('[data-planning]').evaluate((d) => { d.open = true; }); await pg.waitForTimeout(100); await pg.locator('[data-open-replace]').click(); await pg.waitForSelector('[data-replace-editor]');
await pg.locator('[data-replace-with="menu:r-crevettes"]').click(); await pg.waitForTimeout(300);
const d6 = await meal('d6-din'); await h.closeSheet();
await openMeal('d1-sou'); await pg.locator('[data-planning]').evaluate((d) => { d.open = true; }); await pg.waitForTimeout(100);
const lockedReplace = await pg.locator('[data-open-replace]').isDisabled();
await pg.getByRole('button', { name: /Portions préparées.*: plus/ }).click(); await pg.waitForTimeout(250);
await pg.getByRole('button', { name: /Portions préparées.*: moins/ }).click(); await pg.waitForTimeout(250);
await h.closeSheet();
const d1sou = await meal('d1-sou');
const logsAfter = JSON.stringify(await h.idb('nutritionLogs'));
ok('F6', 'Remplacer un repas ; un repas déjà confirmé reste protégé et sa consommation intacte',
  d6.recipeId === 'r-crevettes' && d6.name !== 'Bol grec' && d6.changes.some((c) => c.kind === 'replace') && lockedReplace && logsAfter === logs0 && d1sou.preparedServings === 4,
  '(dîner du samedi remplacé par la recette des crevettes ; lundi soir confirmé : remplacement désactivé, journal inchangé)');

/* ============ F7. Liste d'épicerie : création, consolidation, rayons, restants comptés une fois ============ */
await menus('Épicerie');
const preview = await pg.locator('[data-grocery-preview]').getAttribute('data-grocery-preview');
await pg.locator('[data-grocery-generate]').click(); await pg.waitForSelector('[data-grocery]');
const cats = await pg.locator('[data-grocery-category]').evaluateAll((els) => els.map((e) => e.getAttribute('data-grocery-category')));
const qty = (k) => pg.locator(`[data-grocery-line^="${k}|"]`).first().getAttribute('data-display');
const oeufs = await qty('oeuf'); const poulet = await qty('haut de cuisse de poulet desosse'); const dinde = await qty('dinde hachee maigre'); const saumon = await qty('filet de saumon');
const incomplete = await pg.locator('[data-grocery-incomplete]').getAttribute('data-grocery-incomplete');
const ox = await overflowX();
await pg.screenshot({ path: join(shots, `v124-epicerie${SFX}.png`), fullPage: true });
ok('F7', 'Épicerie : tous les repas et collations, quantités familiales, ingrédients consolidés et regroupés, restants comptés une fois',
  Number(preview) > 30 && cats[0] === 'produce' && cats.includes('protein') && cats.includes('dairy') && cats.includes('pantry') && poulet === '600 g' && dinde === '450 g' && saumon === '1,25 kg' && Number(oeufs) >= 17 && incomplete === '7' && ox <= 0,
  `(${preview} ingrédients ; rayons : ${cats.join(', ')} ; poulet 600 g, dinde 450 g, saumon 1,25 kg (4 + 6 portions), œufs ${oeufs} ; ${incomplete} repas à prévoir soi-même ; débordement ${ox} px)`);

/* ============ F8. Cases cochées, persistance au rechargement ============ */
await pg.locator('[data-grocery-line^="quinoa|"]').click(); await pg.waitForTimeout(200);
await pg.locator('[data-grocery-line^="orzo|"]').click(); await pg.waitForTimeout(200);
await pg.locator('[data-grocery-line^="filet de saumon|"]').click(); await pg.waitForTimeout(200);
await pg.locator('[data-grocery-line^="orzo|"]').click(); await pg.waitForTimeout(200); // décoché
await pg.locator('[data-grocery-line^="orzo|"]').click(); await pg.waitForTimeout(200); // recoché
await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500);
await menus('Épicerie');
const checked = await pg.locator('[data-grocery]').getAttribute('data-grocery-checked');
const stale0 = await pg.locator('[data-grocery]').getAttribute('data-grocery-stale');
ok('F8', 'Cases « déjà disponible ou acheté » ; liste et cases conservées après rechargement', checked === '3' && stale0 === 'no', `(${checked} cochées après rechargement)`);

/* ============ F9. Menu modifié : liste désuète signalée, conservée ; actualisation manuelle, cases conservées ============ */
const before9 = JSON.stringify((await plan()).grocery.lines);
await openMeal('d2-sou'); await pg.getByRole('button', { name: /Portions servies.*: plus/ }).click(); await pg.waitForTimeout(250); await pg.getByRole('button', { name: /Portions servies.*: plus/ }).click(); await pg.waitForTimeout(250); await h.closeSheet();
await menus('Épicerie');
const stale1 = await pg.locator('[data-grocery]').getAttribute('data-grocery-stale');
const banner = await pg.locator('[data-grocery-stale-banner]').count();
const kept9 = JSON.stringify((await plan()).grocery.lines) === before9;
await pg.screenshot({ path: join(shots, `v124-epicerie-desuete${SFX}.png`) });
await pg.locator('[data-grocery-stale-banner] [data-grocery-refresh]').click(); await pg.waitForTimeout(400);
const g9 = (await plan()).grocery;
const L9 = (k) => g9.lines.find((l) => l.key.startsWith(k + '|'));
const stale2 = await pg.locator('[data-grocery]').getAttribute('data-grocery-stale');
const chips = await pg.locator('[data-grocery-changed]').count();
ok('F9', 'Menu modifié : liste signalée désuète mais conservée ; actualisation : cases conservées si ingrédient et quantité inchangés',
  stale1 === 'yes' && banner === 1 && kept9 && stale2 === 'no' && L9('orzo').checked === true && L9('quinoa').checked !== true && L9('quinoa').changed === 'quantity' && L9('filet de saumon').checked !== true && chips >= 2,
  `(orzo inchangé : reste coché ; quinoa et saumon modifiés : décochés et marqués « modifié » ; ${chips} lignes marquées)`);

/* ============ F10. Impression et PDF ============ */
await pg.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
await pg.locator('[data-grocery-print-btn]').click();
const printed = await pg.evaluate(() => window.__printed);
await pg.emulateMedia({ media: 'print' });
const pv = await pg.evaluate(() => { const s = document.querySelector('[data-grocery-print-sheet]'); const app = document.getElementById('root'); return { sheet: s ? getComputedStyle(s).display : 'absent', app: app ? getComputedStyle(app).display : '?', items: s ? s.querySelectorAll('li').length : 0, h2: s ? s.querySelectorAll('h2').length : 0, done: s ? s.querySelectorAll('li.done').length : 0 }; });
let pdfBytes = 0;
if (engineName === 'chromium') { const pdfPath = join(shots, 'v124-epicerie.pdf'); await pg.pdf({ path: pdfPath, format: 'Letter', printBackground: true }); pdfBytes = statSync(pdfPath).size; }
await pg.screenshot({ path: join(shots, `v124-impression${SFX}.png`), fullPage: true });
await pg.emulateMedia({ media: 'screen' });
const sheetScreen = await pg.evaluate(() => getComputedStyle(document.querySelector('[data-grocery-print-sheet]')).display);
ok('F10', 'Impression lisible (« Imprimer · PDF ») : seule la liste, par rayon, cases à cocher', printed === 1 && pv.sheet === 'block' && pv.app === 'none' && pv.items >= 30 && pv.h2 >= 5 && pv.done === 1 && sheetScreen === 'none' && (engineName !== 'chromium' || pdfBytes > 20000),
  `(${pv.items} lignes, ${pv.h2} rayons, ${pv.done} cochée ; ${engineName === 'chromium' ? `PDF ${Math.round(pdfBytes / 1024)} Ko` : 'PDF non testé sous WebKit (impression du navigateur)'})`);

/* ============ F11. Copier la liste (texte) ============ */
await pg.evaluate(() => { window.__copied = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }); });
await pg.locator('[data-grocery-copy]').click(); await pg.waitForTimeout(200);
const copied = await pg.evaluate(() => window.__copied);
ok('F11', 'Copier la liste (texte groupé par rayon, cases)', /^Épicerie — /.test(copied) && /Fruits et légumes/.test(copied) && /\[x\] Orzo/.test(copied) && /À compléter/.test(copied), `(${copied.split('\n').length} lignes)`);

/* ============ F11b. Copier pour Walmart, en parties de 15 (V1.2.12) ============ */
{
  const before = JSON.stringify(await plan()); const g = (await plan()).grocery; const nChecked = g.lines.filter((l) => l.checked).length;
  const wb = pg.locator('[data-grocery-walmart]'), clip = async () => (await pg.evaluate(() => window.__copied)).split(', ');
  const box = pg.locator('[data-walmart-parts]'), sent = async () => Number(await box.getAttribute('data-walmart-sent'));
  const setClip = (okay) => pg.evaluate((o) => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { if (!o) throw new Error('refusé'); window.__copied = t; } }, configurable: true }), okay);
  await wb.scrollIntoViewIfNeeded(); const total = Number(await wb.getAttribute('data-grocery-walmart')), parts = Number(await box.getAttribute('data-walmart-parts'));
  const label1 = await wb.innerText(); await wb.click(); await pg.waitForTimeout(200);
  const p1 = await clip(); const toastOk = await pg.getByText(`Partie 1 de ${parts} : ${p1.length} aliments copiés`).count(); const label2 = await wb.innerText();
  await pg.screenshot({ path: join(shots, `v1212-walmart${SFX}.png`) });
  ok('F11b', '« Copier pour Walmart » : partie 1 de 15 au plus, message exact, partie suivante proposée, liste inchangée',
    nChecked >= 1 && parts >= 3 && p1.length <= 15 && toastOk >= 1 && label1.includes(`1 de ${parts}`) && label2.includes(`2 de ${parts}`) && JSON.stringify(await plan()) === before, `(${total} aliments en ${parts} parties)`);
  // Échec de copie : annoncé, la partie n'est pas considérée comme copiée
  await pg.waitForTimeout(3500); await pg.evaluate(() => { window.__exec = document.execCommand; document.execCommand = () => false; }); await setClip(false);
  await wb.click(); await pg.waitForTimeout(200); const bad = await pg.getByText('Copie impossible ici').count(); const falseOk = await pg.getByText(/aliments copiés/).count(); const stay = await sent();
  await pg.evaluate(() => { document.execCommand = window.__exec; }); await setClip(true);
  ok('F11c', 'Copie Walmart refusée : annoncée, même partie proposée de nouveau', bad >= 1 && falseOk === 0 && stay === 1 && (await wb.innerText()).includes(`2 de ${parts}`));
  // Cocher un aliment déjà copié, recharger l'app (retour de Walmart), puis copier le reste
  const q = pg.locator('[data-grocery-line^="quinoa|"]'); const early = p1.includes('quinoa'); await q.click(); await pg.waitForTimeout(300);
  await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500); await menus('Épicerie'); await wb.waitFor(); await setClip(true); const kept = await sent();
  await wb.click(); await pg.waitForTimeout(200); const p2 = await clip(); await pg.locator('[data-walmart-again]').click(); await pg.waitForTimeout(200); const again = await clip();
  const got = [p1, p2]; while (!/Recommencer/.test(await wb.innerText()) && got.length < 12) { await wb.click(); await pg.waitForTimeout(200); got.push(await clip()); }
  const flat = got.flat(), endNote = await pg.locator('[data-grocery-walmart-note]').innerText();
  ok('F11d', 'Walmart : parties retenues après rechargement ; tous les aliments copiés une seule fois, sans coché ni quantité',
    kept === 1 && again.join() === p2.join() && got.every((x) => x.length <= 15) && new Set(flat).size === flat.length && flat.length === total - (early ? 0 : 1) && !flat.includes('orzo') && !/\[|\n|—|\d+ (g|ml|kg)\b|Fruits et légumes/.test(flat.join()) && /parties sont copiées/.test(endNote), `(${got.map((x) => x.length).join('+')})`);
  await q.click(); await pg.waitForTimeout(300); // décoché : une partie de plus seulement s'il n'avait pas été copié
  if (/Recommencer/.test(await wb.innerText())) { await wb.click(); await pg.waitForTimeout(200); } 
  const restarted = await sent(); await pg.locator('[data-walmart-reset], [data-walmart-again]').last().waitFor();
  if (await pg.locator('[data-walmart-reset]').count()) { await pg.locator('[data-walmart-reset]').click(); await pg.waitForTimeout(200); }
  const checks = (ls) => ls.map((l) => `${l.key}:${!!l.checked}`).join(); const sameChecks = checks((await plan()).grocery.lines) === checks(g.lines);
  ok('F11e', 'Walmart : recommencer et reprendre au début', restarted >= 1 && await sent() === 0 && (await wb.innerText()).includes(`1 de ${parts}`) && sameChecks, `(${restarted} partie(s), ${await sent()}, ${await wb.innerText()}, cases identiques : ${sameChecks})`);
  await wb.click(); await pg.waitForTimeout(200);
  const wide = []; for (const width of [320, 375, 430]) { await pg.setViewportSize({ width, height: 844 }); await pg.waitForTimeout(150); const o = await overflowX(); for (const l of [wb, pg.locator('[data-walmart-again]'), pg.locator('[data-walmart-reset]')]) { const b = await l.boundingBox(); if (o > 0 || b.x < 0 || b.x + b.width > width || b.height < 36) wide.push(width); } }
  await pg.setViewportSize({ width: 390, height: 844 });
  ok('F11f', 'Copier pour Walmart : boutons entiers de 320 à 430 px, sans débordement', wide.length === 0, wide.join(','));
}

/* ============ F12. Bibliothèque réutilisée : recette ajoutée, planifiée depuis Recettes, sans doublon ============ */
await menus('Recettes'); await pg.locator('[data-recipe="r-crevettes"]').click(); await pg.waitForSelector('[data-recipe-screen]');
await pg.locator('[data-recipe-to-library]').click(); await pg.waitForSelector('[data-recipe-in-library]'); await h.back();
const libTiles = await pg.locator('[data-lib-recipe]').count();
await pg.locator('[data-lib-recipe]').first().click(); await pg.waitForSelector('[data-recipe-screen][data-recipe-origin=library]');
await pg.locator('[data-plan-lib-recipe]').click(); await pg.waitForSelector('[data-add-meal]');
const pre = await pg.locator('[data-add-recipe]').inputValue();
await pg.locator('[data-confirm-add]').click(); await pg.waitForTimeout(400);
const libMeal = (await meals()).find((m) => m.libraryRecipe);
const libCount = ((await h.idb('foodLibrary')) || []).filter((e) => e.type === 'recipe').length;
ok('F12', 'Recettes de la bibliothèque réutilisées (planifiées dans le menu, sans duplication)', libTiles === 1 && /^lib:/.test(pre) && !!libMeal && libMeal.recipePerServing && libCount === 1, `(1 recette en bibliothèque, ajoutée au menu le ${libMeal?.date})`);

/* ============ F13. Sauvegarde et restauration (liste, cases, rendements, restants) ============ */
const snap = async () => JSON.stringify({ g: (await plan()).grocery, m: (await meals()).map((x) => [x.id, x.preparedServings, x.leftoverFrom, x.household, x.libraryRecipe, x.removed]) });
const s0 = await snap();
await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
const full = await download(() => h.btn('Sauvegarde complète').click()); const bk = JSON.parse(readFileSync(full.path, 'utf8'));
await pg.locator('input[type=file]').first().setInputFiles(full.path); await pg.waitForSelector('text=Restaurer (remplace');
await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(500);
const s1 = await snap();
ok('F13', 'Sauvegarde et restauration à l’identique (liste d’épicerie, cases, rendements, restants)', bk.schemaVersion === '1.6' && !!bk.data.nutritionPlans.find((p) => p.id === EX).grocery && s0 === s1, `(${bk.data.nutritionPlans.find((p) => p.id === EX).grocery.lines.length} lignes sauvegardées et restaurées)`);

/* ============ F14. Non-régression Training, Wellness et Nutrition ============ */
const trainingAfter = JSON.stringify({ p: await h.idb('programs'), l: await h.idb('logs'), r: await h.idb('recovery'), rl: await h.idb('recoveryLogs') });
await h.tab('Aujourd’hui'); const today = await pg.locator('.screen').first().innerText();
await h.tab('Wellness'); const well = await pg.locator('.screen').first().innerText();
await h.tab('Coaching'); const coach = await pg.locator('.screen').first().innerText();
await h.tab('Nutrition'); await h.sub('Journal'); const jr = await pg.locator('[data-journal]').count();
ok('F14', 'Non-régression : entraînement et Wellness intacts, écrans principaux et Journal fonctionnels', trainingAfter === trainingBefore && today.length > 50 && well.length > 50 && coach.length > 50 && jr === 1);
await ctx.close(); cleanup(prof);

/* ============ F15. Passage depuis la 1.2.3-rc.4 (même base v9) : données conservées, nouvelles fonctions disponibles ============ */
if (OLD && existsSync(join(OLD, 'index.html'))) {
  root = OLD;
  const p2 = join(tmpdir(), `h27-v124m-${Date.now()}`);
  const c = await persistent(p2); const HH = H(c.pg); const P = c.pg;
  await P.goto(URL0); await P.waitForSelector('.tabbar');
  await HH.tab('Coaching'); await P.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await P.waitForSelector('[data-import-nutrition]');
  await P.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu-m.json', example)); await P.waitForSelector('[data-import-preview]');
  await P.locator('[data-confirm-import]').click(); await P.waitForSelector('[data-menu-plan]');
  await HH.tab('Nutrition'); await P.locator(`[data-check="${M('d3-dej')}"]`).click(); await P.waitForTimeout(300);
  const m0 = await HH.meta(); const ST = ['nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodPhotos', 'foodLibrary', 'programs', 'logs', 'recovery'];
  const bef = {}; for (const s of ST) bef[s] = JSON.stringify(await HH.idb(s));
  root = NEW; await P.reload(); await P.waitForSelector('.tabbar'); await P.waitForTimeout(800);
  const m1 = await HH.meta(); const diff = []; for (const s of ST) if (JSON.stringify(await HH.idb(s)) !== bef[s]) diff.push(s);
  await HH.tab('Nutrition'); await HH.sub('Menus'); await HH.sub('Épicerie');
  const gen = await P.locator('[data-grocery-generate]').count();
  await c.ctx.close(); cleanup(p2);
  ok('F15', 'Passage depuis la 1.2.3-rc.4 : base v9 → v11, données identiques, épicerie disponible', m0.v === 9 && m1.v === 11 && !diff.length && gen === 1,
    `(v${m0.v} → v${m1.v} ; menus, journal, bibliothèque, entraînement et Wellness identiques${diff.length ? ' SAUF ' + diff.join(', ') : ''})`);
} else ok('F15', 'Passage depuis la 1.2.3-rc.4', false, '(build 1.2.3-rc.4 absent)');

/* ============ F16. Aucune donnée transmise à l'extérieur ============ */
ok('F16', 'Aucune donnée transmise à l’extérieur, aucune erreur', external.length === 0 && errs.length === 0, `(${external.length} requête(s) hors de l’application ; ${errs.length} erreur(s))`);

if (errs.length) console.log('Erreurs console :', errs.slice(0, 5));
srv.close();
cleanup(tmpFiles);
writeFileSync(join(shots, `e2e-v124${SFX}.json`), JSON.stringify({ engine: engineName, results: res, errors: errs, external }, null, 2));
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Organisation familiale » réussis (${engineName})${errs.length ? ` · ${errs.length} erreur(s) console` : ''}`);
process.exit(failed || errs.length ? 1 : 0);
