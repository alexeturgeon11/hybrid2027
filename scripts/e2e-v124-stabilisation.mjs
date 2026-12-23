/**
 * Stabilisation de la V1.2.4 (`1.2.4-rc.2`), retour de validation manuelle :
 *  - BUG-OF-002 : menu actif après fermeture complète et réouverture (tous ses repas), réimport à l'identique,
 *    récupération non destructive d'un menu (démo ou réel) dont des repas sont introuvables ;
 *  - OF-16 : import global d'une bibliothèque personnelle (fichier FICTIF), sans doublon au réimport, enrichissement,
 *    mise à jour par version ; recette du menu déjà présente → état explicite, aucun doublon ;
 *  - BUG-OF-001 : PDF de l'épicerie généré sur l'appareil, remis par la feuille de partage (téléphone) ou en téléchargement.
 *  - BUG-UI-001 (`1.2.4-rc.3`) : Remplacer et Interchanger en pastilles de recettes, aucune icône disproportionnée.
 *   node scripts/build.mjs && node scripts/e2e-v124-stabilisation.mjs
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge fixée au mercredi 6 janvier 2027, 12 h 30 (Toronto) : la démo et le menu exemple couvrent la semaine du 4 janvier.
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
const tmpFiles = join(tmpdir(), `h27-v124s-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5331;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const NOW = '2027-01-06T17:30:00Z';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const opts = () => ({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: engineName !== 'firefox', hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); }); };
async function open(profile) {
  const ctx = await engine.launchPersistentContext(profile, opts());
  await ctx.clock.setFixedTime(new Date(NOW));
  const pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);
  await pg.goto(URL0); await pg.waitForSelector('.tabbar');
  return { ctx, pg, h: H(pg) };
}
const H = (pg) => ({
  btn: (n, exact = false) => pg.getByRole('button', { name: n, exact }).first(),
  tab: async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(250); },
  sub: async (n) => { await pg.getByRole('tab', { name: n, exact: true }).first().click(); await pg.waitForTimeout(200); },
  idb: (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res(null); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store),
  /** Simule l'état signalé (BUG-OF-002) : repas absents de la base, menu intact. */
  idbDelete: (store, ids) => pg.evaluate(([s, ids]) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; const tx = db.transaction(s, 'readwrite'); ids.forEach((id) => tx.objectStore(s).delete(id)); tx.oncomplete = () => { db.close(); res(true); }; }; }), [store, ids]),
  idbPut: (store, rows) => pg.evaluate(([s, rows]) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; const tx = db.transaction(s, 'readwrite'); rows.forEach((x) => tx.objectStore(s).put(x)); tx.oncomplete = () => { db.close(); res(true); }; }; }), [store, rows]),
  back: async () => { await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(250); },
});
const menus = async (h, pill = 'Menu') => { await h.tab('Nutrition'); await h.sub('Menus'); await h.sub(pill); };
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return p; };
const example = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const EX = 'exemple-menu-2027-s01#1';
const exMeals = example.plan.days.reduce((a, d) => a + d.meals.length, 0);
const visibleMeals = (pg) => pg.locator('[data-menu-day] [data-meal]').count();
const planOf = async (h, id) => ((await h.idb('nutritionPlans')) || []).find((p) => p.id === id);
const mealsOf = async (h, id) => ((await h.idb('nutritionMeals')) || []).filter((m) => m.planRecordId === id);

/* ============ S1. Démo : fermeture complète et réouverture, menu actif et tous ses repas ============ */
const prof1 = join(tmpdir(), `h27-v124s-a-${Date.now()}`);
let { ctx, pg, h } = await open(prof1);
await h.tab('Nutrition'); await h.btn(/menu de démonstration/).click(); await pg.waitForSelector('[data-menu-plan]', { timeout: 10000 }).catch(() => {});
await pg.waitForTimeout(300);
const demo = ((await h.idb('nutritionPlans')) || []).find((p) => p.isDemo);
const demoN = demo ? (await mealsOf(h, demo.id)).length : 0;
await ctx.close();
({ ctx, pg, h } = await open(prof1));
const demoN2 = (await mealsOf(h, demo.id)).length;
await menus(h, 'Menu');
const demoUi = await visibleMeals(pg); const demoNone = await pg.getByText('Aucun repas prévu.', { exact: true }).count();
await h.sub('Journal'); await h.tab('Nutrition');
const jRows = await pg.locator('[data-journal-row]').count();
const todayN = (await mealsOf(h, demo.id)).filter((m) => m.date === '2027-01-06').length;
ok('S1', 'Fermeture complète et réouverture : menu actif et tous ses repas (base, Menu, Journal)', demo && demoN >= 30 && demoN2 === demoN && demoUi === demoN && demoNone === 0 && jRows === todayN && todayN > 0,
  `(${demoN} repas enregistrés, ${demoN2} après réouverture, ${demoUi} affichés ; Journal du jour : ${jRows}/${todayN})`);

/* ============ S2. Démo incomplète : récupération non destructive ============ */
const dm = await mealsOf(h, demo.id);
const gone = dm.filter((m) => m.date === '2027-01-07').map((m) => m.id).concat(dm.filter((m) => m.date === '2027-01-06').slice(0, 1).map((m) => m.id));
const kept = dm.find((m) => !gone.includes(m.id) && m.date === '2027-01-08');
await h.idbPut('nutritionMeals', [{ ...kept, personalServings: 2, revision: 2, changes: [{ at: NOW, field: 'personalServings', from: 1, to: 2 }] }]);
await h.idbDelete('nutritionMeals', gone);
const logsBefore = JSON.stringify(await h.idb('nutritionLogs'));
await pg.reload(); await pg.waitForSelector('.tabbar');
await menus(h, 'Menu');
const banner = await pg.locator('[data-plan-missing]').first().getAttribute('data-plan-missing').catch(() => null);
await pg.screenshot({ path: join(shots, `v124s-menu-incomplet${SFX}.png`) });
await h.sub('Journal'); await h.tab('Nutrition');
const dayBanner = await pg.locator('[data-journal] [data-plan-missing]').count();
await menus(h, 'Menu');
await pg.locator('[data-restore-meals]').first().click(); await pg.waitForFunction(() => !document.querySelector('[data-plan-missing]'), null, { timeout: 5000 }).catch(() => {});
const after = await mealsOf(h, demo.id);
const keptAfter = after.find((m) => m.id === kept.id);
const hist = (await planOf(h, demo.id)).history.at(-1)?.change || '';
const uiAfter = await visibleMeals(pg);
ok('S2', 'Menu de démonstration incomplet : bannière, « Rétablir » recrée seulement les repas manquants', Number(banner) === gone.length && dayBanner === 1 && after.length === demoN && keptAfter.personalServings === 2 && keptAfter.revision === 2 && JSON.stringify(await h.idb('nutritionLogs')) === logsBefore && /rétablis/.test(hist) && uiAfter === demoN && (await pg.locator('[data-plan-missing]').count()) === 0,
  `(${gone.length} repas retirés de la base → bannière ${banner}, aussi dans le Journal du jour ; rétablis : ${after.length}/${demoN} ; repas modifié conservé ; journal inchangé ; historique « ${hist} »)`);
await ctx.close();

/* ============ S3. Menu réel importé : fermeture et réouverture ============ */
const prof2 = join(tmpdir(), `h27-v124s-b-${Date.now()}`);
({ ctx, pg, h } = await open(prof2));
const importMenu = async () => {
  await h.tab('Nutrition'); await pg.goto(`${URL0}#/`); await pg.waitForSelector('.tabbar');
  await h.tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]');
  await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', example)); await pg.waitForSelector('[data-import-preview], [data-import-duplicate]');
};
await importMenu(); await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
const n3 = (await mealsOf(h, EX)).length;
await ctx.close();
({ ctx, pg, h } = await open(prof2));
await menus(h, 'Menu');
const n3b = (await mealsOf(h, EX)).length; const ui3 = await visibleMeals(pg);
ok('S3', 'Menu importé : tous ses repas après fermeture et réouverture', n3 === exMeals && n3b === exMeals && ui3 === exMeals, `(${exMeals} repas dans le fichier, ${n3} enregistrés, ${n3b} après réouverture, ${ui3} affichés)`);

/* ============ S4. Réimport à l'identique : aucun doublon ; s'il manque des repas, ils sont rétablis ============ */
await importMenu();
const dup = await pg.locator('[data-import-duplicate]').count(); const noConfirm = (await pg.locator('[data-confirm-import]').count()) === 0; const noRestore = (await pg.locator('[data-import-restore]').count()) === 0;
const plans4 = ((await h.idb('nutritionPlans')) || []).length;
const gone4 = (await mealsOf(h, EX)).slice(0, 3).map((m) => m.id);
await h.idbDelete('nutritionMeals', gone4); await pg.reload(); await pg.waitForSelector('.tabbar');
await importMenu();
const restoreN = await pg.locator('[data-import-restore]').getAttribute('data-import-restore').catch(() => null);
await pg.locator('[data-import-restore-btn]').click(); await pg.waitForSelector('[data-menu-plan]');
const n4 = (await mealsOf(h, EX)).length; const plans4b = ((await h.idb('nutritionPlans')) || []).length;
ok('S4', 'Réimport d’un menu identique : reconnu, sans doublon ; repas manquants rétablis', dup === 1 && noConfirm && noRestore && Number(restoreN) === 3 && n4 === exMeals && plans4b === plans4 && plans4 === 1,
  `(reconnu à l’identique, pas de 2e menu ; après retrait de 3 repas : « Rétablir les repas » → ${n4}/${exMeals})`);

/* ============ S5. Import global d'une bibliothèque personnelle (fichier fictif) ============ */
const libFile = (entries, id = 'lib-fictive-test') => ({ format: 'hybrid2027.foodLibrary', schemaVersion: '1.0', libraryId: id, source: 'Bibliothèque fictive (test)', createdAt: '2027-01-02T10:00:00-05:00', entries });
const V = (kcal, p = 20) => ({ kcal, proteinG: p, carbsG: 30, fatG: 10, source: 'calculated', precision: 'approximate' });
const rec = (id, name, cat, ingredients, version = 1, kcal = 450) => ({ id, version, type: 'recipe', name, category: cat, reference: { quantity: 1, unit: 'portion' }, portions: [{ label: '1 portion', quantity: 1 }], values: V(kcal, 32), recipe: { servings: 4, ingredients } });
const entries = [
  rec('rec-fictif-saumon', 'Saumon au four, quinoa et brocoli', 'Souper', [{ name: 'Filet de saumon', quantity: 500, unit: 'g' }, { name: 'Quinoa', quantity: 200, unit: 'g' }]),
  rec('rec-fictif-tofu', 'Tofu général Tao (fictif)', 'Souper', [{ name: 'Tofu ferme', quantity: 450, unit: 'g' }, { name: 'Riz basmati', quantity: 300, unit: 'g' }]),
  rec('rec-fictif-muffins', 'Muffins banane-avoine (fictif)', 'Collation', [{ name: 'Banane', quantity: 3, unit: 'unité' }, { name: 'Flocons d’avoine', quantity: 150, unit: 'g' }]),
  { id: 'food-fictif-pomme', version: 1, type: 'food', name: 'Pomme (fictif)', category: 'Fruits', reference: { quantity: 100, unit: 'g' }, values: V(52, 0.3) },
  { id: 'prod-fictif-skyr', version: 1, type: 'product', name: 'Skyr nature (fictif)', brand: 'Marque fictive', category: 'Produits laitiers', reference: { quantity: 100, unit: 'g' }, values: V(63, 11) },
];
const libImport = async (obj, name) => {
  await h.tab('Nutrition'); await pg.locator('[data-open-library]').click(); await pg.waitForSelector('[data-library-screen="browse"]');
  await pg.locator('[data-lib-import]').click(); await pg.waitForSelector('[data-lib-import-screen]');
  await pg.locator('[data-lib-import-screen] input[type=file]').setInputFiles(file(name, obj)); await pg.waitForSelector('[data-lib-preview], [data-lib-import-error]');
  await pg.waitForFunction((n) => document.querySelectorAll('[data-lib-line]').length === n, obj.entries.length, { timeout: 5000 }).catch(() => {});
  return pg.locator('[data-lib-line]').evaluateAll((els) => els.map((e) => e.getAttribute('data-lib-state')));
};
const apply = async () => { if (await pg.locator('[data-lib-apply]').isDisabled()) return 'désactivé'; await pg.locator('[data-lib-apply]').click(); await pg.waitForSelector('[data-lib-imported]'); return pg.locator('[data-lib-imported]').getAttribute('data-lib-imported'); };
const libRows = async () => (await h.idb('foodLibrary')) || [];
const st1 = await libImport(libFile(entries), 'ma-bibliotheque.json'); const done1 = await apply();
const L1 = await libRows();
await menus(h, 'Recettes'); const tiles = await pg.locator('[data-lib-recipe]').count();
const st2 = await libImport(libFile(entries), 'ma-bibliotheque.json'); const done2 = await apply(); const L2 = await libRows();
const more = [{ ...entries[1], version: 2, values: V(470, 34) }, rec('rec-fictif-chili', 'Chili végé (fictif)', 'Souper', [{ name: 'Haricots rouges', quantity: 540, unit: 'ml' }])];
const st3 = await libImport(libFile(more, 'lib-fictive-test'), 'complement.json'); const done3 = await apply(); const L3 = await libRows();
const tofu = L3.find((e) => e.name === 'Tofu général Tao (fictif)');
ok('S5', 'Bibliothèque personnelle : import global en une opération, sans doublon au réimport, enrichissement et mise à jour par version',
  st1.every((s) => s === 'new') && done1 === '5/0' && L1.length === 5 && tiles === 3 && st2.every((s) => s === 'unchanged') && (done2 === 'désactivé' || done2 === '0/0') && L2.length === 5 && st3.join() === 'update,new' && done3 === '1/1' && L3.length === 6 && tofu?.values.kcal === 470,
  `(1er import : ${done1} ; ${tiles} recettes dans Menus › Recettes ; réimport : ${st2.join(',')} → ${done2} ; complément : ${st3.join(',')} → ${done3} ; ${L3.length} entrées)`);

/* ============ S6. Recette du menu déjà dans la bibliothèque : état explicite, aucun doublon ============ */
await menus(h, 'Recettes'); await pg.locator('[data-recipe="r-saumon-quinoa"]').click(); await pg.waitForSelector('[data-recipe-screen]');
const present = await pg.locator('[data-recipe-library-state="present"]').count(); const addBtn = await pg.locator('[data-recipe-to-library]').count();
const stateTxt = present ? await pg.locator('[data-recipe-library-state="present"]').innerText() : '';
await pg.screenshot({ path: join(shots, `v124s-recette-deja${SFX}.png`) });
await h.back();
await pg.locator('[data-recipe="r-crevettes"]').click(); await pg.waitForSelector('[data-recipe-screen]');
const n6a = (await libRows()).length;
await pg.locator('[data-recipe-to-library]').click(); await pg.waitForSelector('[data-recipe-library-state="present"]');
const n6b = (await libRows()).length; const addAfter = await pg.locator('[data-recipe-to-library]').count();
await h.back(); await pg.locator('[data-recipe="r-crevettes"]').click(); await pg.waitForSelector('[data-recipe-screen]');
const stillPresent = await pg.locator('[data-recipe-library-state="present"]').count();
ok('S6', '« Ajouter à ma bibliothèque » : recette déjà présente → « Déjà dans ma bibliothèque », jamais de doublon', present === 1 && addBtn === 0 && /Déjà dans ma bibliothèque/.test(stateTxt) && n6b === n6a + 1 && addAfter === 0 && stillPresent === 1,
  `(recette du même nom importée : état explicite, pas de bouton d’ajout ; autre recette : ajoutée une fois, ${n6a} → ${n6b} entrées)`);
await h.back();

/* ============ S7. PDF de l'épicerie sur téléphone ============ */
await menus(h, 'Épicerie'); await pg.locator('[data-grocery-generate]').click(); await pg.waitForSelector('[data-grocery]');
const pdfBtn = pg.locator('[data-grocery-pdf]');
const box = await pdfBtn.boundingBox(); const overflow = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const coarse = await pg.evaluate(() => matchMedia('(pointer: coarse)').matches);
// a) Feuille de partage (Safari et app installée sur iPhone) : on remplace navigator.share pour lire le fichier remis
await pg.evaluate(() => {
  window.__shared = null;
  Object.defineProperty(navigator, 'canShare', { value: (d) => !!d?.files?.length, configurable: true });
  Object.defineProperty(navigator, 'share', { value: async (d) => { const f = d.files[0]; const b = new Uint8Array(await f.arrayBuffer()); window.__shared = { name: f.name, type: f.type, size: f.size, head: String.fromCharCode(...b.slice(0, 8)), tail: String.fromCharCode(...b.slice(-6)), title: d.title }; }, configurable: true });
});
await pdfBtn.click(); await pg.waitForTimeout(500);
const shared = await pg.evaluate(() => window.__shared);
// b) Sans partage de fichiers : téléchargement
await pg.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
const dlP = pg.waitForEvent('download', { timeout: 10000 }); await pdfBtn.click(); const dl = await dlP;
const pdfPath = join(shots, `v124s-epicerie${SFX}.pdf`); await dl.saveAs(pdfPath);
const pdf = readFileSync(pdfPath); const s = pdf.toString('latin1');
const xref = Number(s.match(/startxref\n(\d+)/)?.[1]);
const okStruct = s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF') && s.slice(xref, xref + 4) === 'xref' && /\/Type \/Page /.test(s) && /Fruits et l\\351gumes/.test(s);
const ascii = [...pdf].every((b) => b < 128);
ok('S7', 'PDF de l’épicerie généré sur l’appareil : partage iPhone ou téléchargement, fichier valide et accentué', (!coarse || (shared && /^epicerie-2027-01-04-.+\.pdf$/.test(shared.name) && shared.type === 'application/pdf' && shared.head.startsWith('%PDF-') && shared.tail.includes('%%EOF'))) && /^epicerie-2027-01-04-.+\.pdf$/.test(dl.suggestedFilename()) && okStruct && ascii && pdf.length > 2000 && box && box.height >= 32 && overflow <= 0,
  `(${coarse ? `partage : ${shared?.name}, ${shared?.type}, ${Math.round((shared?.size || 0) / 1024)} Ko` : 'écran non tactile : partage non proposé'} ; téléchargement : ${dl.suggestedFilename()}, ${Math.round(pdf.length / 1024)} Ko, table xref exacte ; bouton ${Math.round(box?.height || 0)} px)`);
await pg.screenshot({ path: join(shots, `v124s-epicerie${SFX}.png`) });

/* ============ S9. BUG-UI-001 : Remplacer et Interchanger en pastilles de recettes ============ */
const openPlanning = async (id) => { await menus(h, 'Menu'); await pg.locator(`[data-meal="${id}"]`).first().click(); await pg.waitForSelector('[data-meal-sheet]'); await pg.locator('[data-planning]').evaluate((d) => { d.open = true; }); };
/** Mesures d'un sélecteur : pastilles uniformes et compactes, texte entier, aucune grande icône, aucun débordement. */
const measure = (sel) => pg.evaluate((sel) => {
  const box = document.querySelector(sel); const t = [...box.querySelectorAll('button.recipe-tile')]; const r = t.map((e) => e.getBoundingClientRect());
  return { n: t.length, others: box.querySelectorAll('.list-item').length, widths: new Set(r.map((x) => Math.round(x.width))).size, minW: Math.min(...r.map((x) => x.width)), maxH: Math.max(...r.map((x) => x.height)),
    icon: Math.max(0, ...[...box.querySelectorAll('svg')].map((s) => s.getBoundingClientRect().width)), clipped: t.filter((e) => e.scrollWidth > e.clientWidth + 1 || !e.querySelector('.recipe-name')?.textContent.trim()).length,
    nameW: Math.min(...t.map((e) => e.querySelector('.recipe-name').getBoundingClientRect().width)), metas: t.map((e) => e.querySelector('.recipe-meta').innerText.replace(/\s+/g, ' ')), sheet: box.closest('.sheet').scrollWidth - box.closest('.sheet').clientWidth };
}, sel).catch((e) => ({ n: 0, metas: [], erreur: e.message.split('\n')[0] }));
const good = (x, w) => x.n >= 5 && x.others === 0 && x.widths === 1 && x.minW >= w && x.maxH <= 180 && x.icon <= 24 && x.clipped === 0 && x.sheet <= 0;
const A9 = `${EX}:d6-din`; const views = {};
for (const w of [390, 320]) {
  await pg.setViewportSize({ width: w, height: 844 }); await openPlanning(A9);
  await pg.locator('[data-open-replace]').click(); await pg.waitForSelector('[data-replace-editor]'); views[`r${w}`] = await measure('[data-replace-editor]'); await pg.screenshot({ path: join(shots, `v124s-remplacer-${w}${SFX}.png`) });
  await pg.locator('[data-replace-editor]').getByRole('button', { name: 'Annuler' }).click(); await pg.locator('[data-planning]').evaluate((d) => { d.open = true; });
  await pg.getByRole('button', { name: 'Interchanger' }).click(); await pg.waitForSelector('[data-swap-editor]'); views[`s${w}`] = await measure('[data-swap-editor]'); await pg.screenshot({ path: join(shots, `v124s-interchanger-${w}${SFX}.png`) });
  if (w === 390) { await pg.locator('.sheet').getByRole('button', { name: 'Fermer' }).first().click(); await pg.waitForTimeout(200); }
}
await pg.setViewportSize({ width: 390, height: 844 });
// Toute la pastille est sélectionnable : toucher son coin inférieur droit interchange les repas
const before9 = await mealsOf(h, EX); const a0 = before9.find((m) => m.id === A9); const b0 = before9.find((m) => !m.removed && m.date !== a0.date && m.category !== a0.category);
const tile = pg.locator(`[data-swap-with="${b0.id}"]`); await tile.scrollIntoViewIfNeeded(); const tb = await tile.boundingBox(); await tile.click({ position: { x: tb.width - 8, y: tb.height - 8 } }); await pg.waitForTimeout(300);
const after9 = await mealsOf(h, EX); const a1 = after9.find((m) => m.id === A9); const b1 = after9.find((m) => m.id === b0.id);
const swapped = a1.date === b0.date && a1.category === b0.category && b1.date === a0.date && b1.category === a0.category;
ok('S9', 'Remplacer et Interchanger : pastilles de recettes uniformes, lisibles, entièrement sélectionnables, sans grande icône (390 et 320 px)',
  good(views.r390, 160) && good(views.s390, 160) && good(views.r320, 125) && good(views.s320, 125) && views.r390.metas.every((t) => /kcal/.test(t)) && views.s390.metas.every((t) => /janv\./.test(t) && /\d\d:\d\d|Déjeuner|Dîner|Souper|Collation|entraînement/.test(t)) && swapped,
  `(${['r390', 's390', 'r320', 's320'].map((k) => `${k} : ${views[k].n} pastilles, hauteur max. ${Math.round(views[k].maxH || 0)} px, icône max. ${Math.round(views[k].icon || 0)} px`).join(' ; ')} ; ex. « ${views.s390.metas[0]} » ; coin touché → ${swapped ? 'repas interchangés' : 'ÉCHEC'})`);

/* ============ S10. Aucune icône disproportionnée dans les écrans et les autres sélecteurs ============ */
const big = []; const scan = async (name) => { await pg.waitForTimeout(150); const n = await pg.evaluate(() => [...document.querySelectorAll('svg[viewBox="0 0 24 24"]')].filter((s) => { const r = s.getBoundingClientRect(); return r.width > 48 || r.height > 48; }).length); scanned++; if (n) big.push(`${name} (${n})`); };
let scanned = 0;
const closeSheets = async () => { for (let i = 0; i < 3 && await pg.locator('.sheet').count(); i++) { await pg.locator('.sheet').last().getByRole('button', { name: 'Fermer' }).first().click(); await pg.waitForTimeout(200); } };
await closeSheets();
for (const t of ['Aujourd’hui', 'Programme', 'Wellness', 'Coaching', 'Nutrition']) { await h.tab(t); await scan(t); }
await h.tab('Wellness'); await h.sub('Corps & Soins'); await h.sub('Poids'); await scan('Poids'); await pg.locator('[data-body-history-open]').click(); await pg.waitForSelector('[data-body-history]'); await scan('Données historiques'); await h.back(); await h.tab('Nutrition');
for (const p of ['Menu', 'Recettes', 'Épicerie']) { await menus(h, p); await scan(p); }
await menus(h, 'Recettes'); await pg.locator('[data-recipe="r-saumon-quinoa"]').click(); await pg.waitForSelector('[data-recipe-library-state="present"]'); await scan('Recette déjà présente'); await h.back();
await menus(h, 'Menu'); const lo = after9.find((m) => m.leftoverFrom && !m.removed);
if (lo) { await openPlanning(lo.id); if (await pg.locator('[data-leftover-choose-open]').count()) { await pg.locator('[data-leftover-choose-open]').click(); await scan('Choix des restants'); } await closeSheets(); }
await h.tab('Nutrition'); await pg.locator('[data-open-library]').click(); await pg.waitForSelector('[data-library-screen="browse"]'); await scan('Ma bibliothèque'); await h.back();
ok('S10', 'Autres écrans et sélecteurs : aucune icône disproportionnée', big.length === 0 && scanned >= 11, big.length ? `(${big.join(', ')})` : `(${scanned} écrans vérifiés)`);

ok('S8', 'Aucune erreur, aucune requête externe', errs.length === 0 && external.length === 0, errs.length || external.length ? `(${[...errs, ...external].slice(0, 3).join(' | ')})` : '');
await ctx.close(); srv.close();
const fails = res.filter((r) => !r.pass);
writeFileSync(join(shots, `v124-stabilisation${SFX}.json`), JSON.stringify(res, null, 2));
console.log(`\n${res.length - fails.length}/${res.length} vérifications réussies (${engineName}).`);
process.exit(fails.length ? 1 : 0);
