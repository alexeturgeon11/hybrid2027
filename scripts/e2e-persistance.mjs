/**
 * Persistance IndexedDB (correctif BUG-NUT-001, 1.2.3-rc.2).
 *   node scripts/build.mjs && node scripts/e2e-persistance.mjs
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 *
 * Défaut constaté sur iPhone (aperçu) : « Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing. »
 * Cause : la connexion IndexedDB, ouverte une fois au démarrage, n'était jamais rouverte après sa fermeture par le
 * navigateur (iOS : arrière-plan, sélecteur de photos, visionneuse). Reproduction ici : on ferme réellement toutes les
 * connexions de la page (IDBDatabase.close()) AVANT chaque enregistrement, puis on vérifie la confirmation à l'écran,
 * l'écriture dans IndexedDB et la persistance après rechargement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

const NEW = process.argv[2] || join(process.cwd(), 'dist'); // argument : autre build (ex. version avant correctif)
const BASE = '/hybrid2027/';
const tmpFiles = join(tmpdir(), `h27-pers-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5324;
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
const errs = [];
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); };

// Accès aux connexions de la page (pour les fermer comme le fait iOS) et panne simulée à la demande.
const HOOK = () => {
  const open = indexedDB.open.bind(indexedDB); window.__conns = [];
  indexedDB.open = (...a) => { const r = open(...a); r.addEventListener('success', () => window.__conns.push(r.result)); return r; };
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (...a) { if (window.__failIDB) throw new DOMException('Failed to execute \'transaction\' on \'IDBDatabase\': The database connection is closing.', 'InvalidStateError'); return tx.apply(this, a); };
};
const prof = join(tmpdir(), `h27-pers-${Date.now()}`);
const ctx = await engine.launchPersistentContext(prof, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
await ctx.clock.setFixedTime(new Date(NOW));
await ctx.addInitScript(HOOK);
let pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);

const closeAll = (p = pg) => p.evaluate(() => { let n = 0; for (const c of window.__conns) { try { c.close(); n++; } catch { /* */ } } return n; });
const idb = (store, p = pg) => p.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const btn = (n, p = pg) => p.getByRole('button', { name: n }).first();
const tab = async (n, p = pg) => { for (let i = 0; i < 4 && !(await p.locator('.tabbar').count()); i++) await p.getByRole('button', { name: 'Retour' }).first().click(); await p.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await p.waitForTimeout(200); };
const sub = async (n, p = pg) => { await p.getByRole('tab', { name: n, exact: true }).first().click(); await p.waitForTimeout(200); };
const closeSheet = async () => { for (let i = 0; i < 3 && await pg.locator('.sheet').count(); i++) { await pg.locator('.sheet').last().getByRole('button', { name: 'Fermer' }).first().click(); await pg.waitForTimeout(200); } };
const toastSeen = (re) => pg.waitForFunction((src) => new RegExp(src).test(document.body.innerText), re.source, { timeout: 4000 }).then(() => true).catch(() => false);
const journal = async (date = TODAY) => {
  await tab('Nutrition'); await sub('Journal');
  for (let i = 0; i < 40; i++) { const cur = await pg.locator('[data-journal]').getAttribute('data-journal'); if (cur === date) break; await pg.getByRole('button', { name: cur < date ? 'Jour suivant' : 'Jour précédent' }).click(); await pg.waitForTimeout(80); }
};
const openSheet = async (id) => { await pg.locator(`[data-journal-row="${id}"] .journal-main`).click(); await pg.waitForSelector('[data-meal-sheet], [data-log-sheet]'); };
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return p; };
const example = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const EX = 'exemple-menu-2027-s01#1'; const M = (s) => `${EX}:${s}`;
const photo = join(tmpFiles, 'repas.jpg'); await sharp({ create: { width: 1600, height: 1200, channels: 3, background: { r: 200, g: 150, b: 90 } } }).jpeg({ quality: 90 }).toFile(photo);
const scaleSet = async (label, v) => { await pg.locator('.field', { hasText: label }).first().locator('.scale button', { hasText: new RegExp(`^${v}$`) }).click(); };
const fieldInput = (label) => pg.locator('.field', { has: pg.locator('label', { hasText: label }) }).first().locator('input, textarea').first();

await pg.goto(URL0); await pg.waitForSelector('.tabbar');
const seen = {}; // ce qui a été confirmé à l'écran (avant rechargement)

/* P0. GAP-NUT-001 : l'accès aux analyses (envoi au coach IA, import d'un résultat) est visible même sans repas en attente */
await tab('Nutrition'); const link0 = await pg.locator('[data-analyses-link]').getAttribute('data-analyses-link').catch(() => null);
await pg.locator('[data-analyses-link]').click().catch(() => {}); const scr0 = await pg.waitForSelector('[data-analyses-screen] [data-result-import]', { timeout: 4000 }).then(() => true).catch(() => false);
await pg.getByRole('button', { name: 'Retour' }).first().click().catch(() => {});
ok('P0', 'Analyses des repas avec le coach IA accessibles depuis le Journal, même sans repas en attente', link0 === '0/0' && scr0, `(lien « ${link0} », import de résultat disponible)`);

/* P1. Entraînements : démo (programme, séances) chargée après fermeture de la connexion */
await tab('Aujourd’hui'); const c1 = await closeAll();
await btn('Réglages et données').click(); await btn('Charger la démo').click();
seen.demo = await toastSeen(/Démo chargée/); await pg.waitForTimeout(400);
ok('P1', 'Connexion fermée par le navigateur puis enregistrement : reconnexion transparente (démo d’entraînement)', c1 >= 1 && seen.demo && (await idb('programs')).length >= 1, `(${c1} connexion(s) fermée(s) ; enregistrement ${seen.demo ? 'confirmé' : 'NON confirmé'})`);

/* P2. Importation d'un menu */
await closeAll();
await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.waitForSelector('[data-import-nutrition]');
await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', example)); await pg.waitForSelector('[data-import-preview]');
await closeAll(); await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
seen.menu = (await idb('nutritionPlans')).length === 1 && (await idb('nutritionMeals')).length > 10;
ok('P2', 'Importation d’un menu', seen.menu);

/* P3. Repas planifié ajouté au menu */
await closeAll();
await tab('Nutrition'); await sub('Menus');
await pg.getByRole('button', { name: /^Ajouter un repas le/ }).first().click(); await pg.waitForSelector('.sheet [data-add-name]');
await pg.locator('[data-add-name]').fill('Smoothie de récupération'); await closeAll(); await pg.locator('[data-confirm-add]').click();
seen.planned = await toastSeen(/Repas ajouté au menu/);
ok('P3', 'Repas planifié ajouté', seen.planned && (await idb('nutritionMeals')).some((m) => m.name === 'Smoothie de récupération'));

/* P4. Confirmation d'un repas consommé */
await journal(); await closeAll(); await pg.locator(`[data-check="${M('d3-dej')}"]`).click(); await pg.waitForTimeout(400);
seen.confirm = (await idb('nutritionLogs')).some((l) => l.id === `eat:${M('d3-dej')}`);
ok('P4', 'Confirmation d’un repas consommé', seen.confirm);

/* P5. Modification de la portion */
await closeAll(); await openSheet(M('d3-din')); await pg.locator('[data-eat-portion]').click(); await pg.waitForSelector('[data-log-sheet]');
await pg.getByLabel('Portion mangée').fill('0.5'); await closeAll(); await pg.locator('[data-save-log]').click(); await pg.waitForTimeout(400); await closeSheet();
seen.portion = (await idb('nutritionLogs')).find((l) => l.id === `eat:${M('d3-din')}`)?.servings === 0.5;
ok('P5', 'Modification de la portion consommée', seen.portion);

/* P6. Repas spontané ; P7. photo */
await journal(); await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-name]').fill('Muffin et café au lait'); await closeAll(); await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(400);
seen.spont = (await idb('nutritionLogs')).some((l) => l.name === 'Muffin et café au lait');
ok('P6', 'Repas spontané', seen.spont);
await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="photo"]').click(); await pg.waitForSelector('[data-spontaneous]');
await closeAll(); // iOS ferme souvent la connexion pendant le sélecteur de photos
await pg.locator('[data-spontaneous] [data-photo-input=meal]').setInputFiles(photo); await pg.waitForFunction(() => document.querySelector('[data-spontaneous]')?.querySelectorAll('[data-photo]').length >= 1, null, { timeout: 15000 });
await pg.locator('[data-spont-name]').fill('Assiette du midi (photo)'); await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(500);
const ph = (await idb('nutritionLogs')).find((l) => l.name === 'Assiette du midi (photo)');
seen.photo = !!ph && ph.photoIds?.length === 1 && (await idb('foodPhotos')).some((p) => p.id === ph.photoIds[0]);
ok('P7', 'Photo de repas (connexion fermée pendant le choix de la photo)', seen.photo);

/* P8. Aliment de la bibliothèque ; P9. recette */
await tab('Nutrition'); await pg.locator('[data-open-library]').click(); await pg.waitForSelector('[data-library-screen="browse"]');
await pg.locator('[data-lib-new]').click(); await pg.waitForSelector('[data-lib-edit-screen="new"]');
await pg.locator('[data-lib-name]').fill('Flocons d’avoine'); await pg.locator('[data-lib-ref-qty]').fill('100'); await pg.locator('[data-lib-value=kcal]').fill('380');
await closeAll(); await pg.locator('[data-lib-save]').click(); await pg.waitForSelector('[data-lib-entry]');
seen.food = (await idb('foodLibrary')).some((e) => e.name === 'Flocons d’avoine' && e.values.kcal === 380);
ok('P8', 'Aliment de la bibliothèque', seen.food);
await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForSelector('[data-library-screen="browse"]');
await pg.locator('[data-lib-new]').click(); await pg.waitForSelector('[data-lib-edit-screen="new"]');
await pg.locator('.seg button', { hasText: 'Recette' }).click(); await pg.locator('[data-lib-name]').fill('Chili maison'); await pg.locator('[data-lib-servings]').fill('6');
await pg.locator('[data-lib-ingredients]').fill('500 g dinde hachée\n1 boîte haricots'); await closeAll(); await pg.locator('[data-lib-save]').click(); await pg.waitForSelector('[data-lib-entry]');
seen.recipe = (await idb('foodLibrary')).some((e) => e.name === 'Chili maison' && e.recipe?.servings === 6);
ok('P9', 'Recette de la bibliothèque', seen.recipe);

/* P10. Pesée hebdomadaire (V1.2.7 : remplace la saisie détaillée de composition corporelle) */
await tab('Wellness'); await sub('Corps & Soins'); await sub('Poids'); await closeAll();
await pg.locator('[data-weigh-add]').click(); await pg.waitForSelector('[data-weigh-sheet]');
await pg.locator('[data-weigh-sheet] .field', { hasText: 'Poids' }).first().locator('input').fill('139.8'); await closeAll();
await pg.locator('[data-weigh-save]').click();
seen.body = await toastSeen(/Pesée enregistrée/);
ok('P10', 'Pesée hebdomadaire', seen.body && (await idb('bodycomp')).some((b) => b.weekly && b.weightKg === 63.41));

/* P11. Entraînement (saisie rapide) */
await tab('Aujourd’hui'); await closeAll();
await pg.locator('[data-plan] [data-add-workout]').click(); await pg.waitForSelector('[data-extra-mode]'); await pg.locator('[data-extra-mode=quick]').click();
await fieldInput('Nom').fill('Vélo du soir'); await pg.getByRole('radio', { name: 'Vélo' }).click(); await fieldInput('Durée réelle').fill('45'); await scaleSet('RPE réel', 6);
await closeAll(); await btn('Enregistrer').click(); await pg.waitForTimeout(500);
seen.workout = (await idb('logs')).some((l) => l.plannedSnapshot?.name === 'Vélo du soir');
ok('P11', 'Entraînement (saisie rapide)', seen.workout);

/* P12. Check-in Wellness (enregistrement automatique) */
await tab('Wellness'); await sub('Aujourd’hui'); await closeAll();
await pg.locator('.card .seg button').filter({ hasText: /^Matin/ }).click();
await pg.locator('input[aria-label="Heures de sommeil"]').fill('7'); await pg.locator('input[aria-label="Minutes de sommeil"]').fill('15'); await pg.waitForTimeout(900);
seen.checkin = (await idb('recovery')).some((r) => r.date === TODAY && r.sleepHours === 7.25);
ok('P12', 'Check-in Wellness (enregistrement automatique)', seen.checkin);

/* P13. Intervention et soins (consultation) */
await tab('Wellness'); await sub('Corps & Soins'); await sub('Soins & Réhab'); await closeAll();
await pg.getByRole('button', { name: /^Consultation$/ }).first().click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet').getByRole('button', { name: 'Physiothérapie' }).click(); await closeAll();
await pg.locator('.sheet').getByRole('button', { name: 'Enregistrer' }).first().click();
seen.care = await toastSeen(/Consultation enregistrée/);
ok('P13', 'Intervention et soins (consultation)', seen.care && (await idb('careVisits')).some((v) => v.proType === 'physio' && v.date === TODAY));

/* P14. Échec persistant : message clair, saisie conservée, nouvelle tentative sûre (sans doublon) */
await journal(); await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
await pg.locator('[data-spont-name]').fill('Pomme et beurre d’arachide'); await pg.locator('[data-spont-description]').fill('Collation de 15 h');
await pg.evaluate(() => { window.__failIDB = true; });
await pg.locator('[data-save-spontaneous]').click();
const msg14 = await toastSeen(/Enregistrement impossible/);
const kept = await pg.locator('[data-spont-name]').inputValue().catch(() => '') === 'Pomme et beurre d’arachide' && await pg.locator('[data-spont-description]').inputValue().catch(() => '') === 'Collation de 15 h';
await pg.evaluate(() => { window.__failIDB = false; });
const none14 = !(await idb('nutritionLogs')).some((l) => l.name === 'Pomme et beurre d’arachide');
await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(500);
const once14 = (await idb('nutritionLogs')).filter((l) => l.name === 'Pomme et beurre d’arachide').length === 1;
ok('P14', 'Échec d’enregistrement : message clair, saisie conservée à l’écran, nouvelle tentative sans doublon', msg14 && kept && none14 && once14, '(rien n’est écrit pendant la panne ; un seul repas après la reprise)');

/* P15. Mise en arrière-plan et navigations répétées */
let bg = true;
for (let i = 0; i < 12; i++) {
  if (i % 3 === 0) { await closeAll(); await pg.evaluate(() => { dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); document.dispatchEvent(new Event('visibilitychange')); }); }
  await tab(['Aujourd’hui', 'Programme', 'Nutrition', 'Wellness', 'Coaching'][i % 5]);
}
await journal(); await closeAll(); await pg.locator(`[data-check="${M('d3-sou')}"]`).click(); await pg.waitForTimeout(400);
bg = (await idb('nutritionLogs')).some((l) => l.id === `eat:${M('d3-sou')}`);
ok('P15', 'Retours d’arrière-plan et navigations répétées (12 changements d’onglet, connexions fermées 4 fois)', bg);

/* P16. Deux pages ouvertes (aperçu + application) : écritures dans les deux */
const pg2 = await ctx.newPage(); wire(pg2); await pg2.goto(URL0); await pg2.waitForSelector('.tabbar');
await tab('Wellness', pg2); await sub('Aujourd’hui', pg2);
await pg2.locator('.card .seg button').filter({ hasText: /^Soir/ }).click();
await pg2.locator('.field').filter({ hasText: 'Commentaire' }).locator('textarea').fill('Deuxième page'); await pg2.waitForTimeout(900);
await journal(); await pg.locator(`[data-check="${M('d3-col')}"]`).click().catch(async () => { await pg.locator('[data-check]').last().click(); }); await pg.waitForTimeout(400);
const two = (await idb('recovery')).some((r) => /Deuxième page/.test(r.note || '')) && (await idb('nutritionLogs')).length >= 5;
await pg2.close();
ok('P16', 'Deux pages de l’application ouvertes en même temps : aucune connexion bloquée', two);

/* P17. Persistance après rechargement (tout ce qui a été confirmé) */
await pg.reload(); await pg.waitForSelector('.tabbar');
const L = await idb('nutritionLogs'); const lib = await idb('foodLibrary');
const checks = {
  entraînements: (await idb('logs')).some((l) => l.plannedSnapshot?.name === 'Vélo du soir') && (await idb('programs')).length >= 1,
  menu: (await idb('nutritionPlans')).length === 1,
  repasPlanifié: (await idb('nutritionMeals')).some((m) => m.name === 'Smoothie de récupération'),
  confirmation: L.some((l) => l.id === `eat:${M('d3-dej')}`),
  portion: L.find((l) => l.id === `eat:${M('d3-din')}`)?.servings === 0.5,
  spontané: L.some((l) => l.name === 'Muffin et café au lait'),
  photo: (await idb('foodPhotos')).length === 1,
  aliment: lib.some((e) => e.name === 'Flocons d’avoine'),
  recette: lib.some((e) => e.name === 'Chili maison'),
  mesure: (await idb('bodycomp')).some((b) => b.weightKg === 63.41),
  checkin: (await idb('recovery')).some((r) => r.sleepHours === 7.25),
  soins: (await idb('careVisits')).some((v) => v.proType === 'physio'),
};
const bad = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
// Et l'application relit bien ces données (pas seulement IndexedDB)
await journal(); const shown = /Muffin et café au lait/.test(await pg.locator('[data-journal]').innerText());
ok('P17', 'Tout ce qui a été confirmé est retrouvé après rechargement (12 types de données)', bad.length === 0 && shown, bad.length ? `(manquant : ${bad.join(', ')})` : '(entraînements, menu, repas planifié, confirmation, portion, spontané, photo, aliment, recette, mesure, check-in, soins)');

const stray = errs.filter((e) => !/Enregistrement impossible|connection is closing/.test(e));
ok('P18', 'Aucune erreur JavaScript inattendue', stray.length === 0, stray.length ? stray.slice(0, 3).join(' | ') : '');

await ctx.close(); srv.close();
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Persistance » réussis (${engineName})`);
process.exit(failed ? 1 : 0);
