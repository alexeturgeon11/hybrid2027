/**
 * V1.2.11 — Meal Prep : parcours réels (19 critères du mandat, arbitrages MP-A1 à MP-A6, récupération).
 *   node scripts/build.mjs && node scripts/e2e-v1211.mjs <build 1.2.10 publiée>
 * MP_PART=parcours (P1 à P19) ou affichage (P20, P21) pour lancer les deux parties en parallèle ; tout par défaut.
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Horloge fixée au mercredi 6 janvier 2027, 12 h 30 (Toronto). Données FICTIVES seulement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';

const NEW = join(process.cwd(), 'dist'); const OLD = process.argv[2]; const SFX = engineName === 'webkit' ? '-webkit' : '';
if (!OLD || !existsSync(join(OLD, 'index.html'))) { console.log('❌ P0. Build 1.2.10 introuvable'); process.exit(1); }
const BASE = '/hybrid2027/'; const PORT = Number(process.env.MP_PORT) || 5347; const URL0 = `http://localhost:${PORT}${BASE}`;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const tmp = join(tmpdir(), `h27p-${process.pid}`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
let root = OLD;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0]; if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const res = []; const ok = (n, l, out, x = '') => { const o = typeof out === 'object' && out ? out : { résultat: !!out }; const bad = Object.entries(o).filter(([, v]) => v !== true).map(([k, v]) => (v === false ? k : `${k} : ${v}`)); res.push({ n, l, pass: !bad.length }); console.log(`${bad.length ? '❌' : '✅'} ${n}. ${l} ${bad.length ? `(en échec : ${bad.join(' ; ')})` : x}`); };
const errs = [], external = [];
let ctx, pg;
const launch = async (profile) => {
  ctx = await engine.launchPersistentContext(join(tmp, profile), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
  await ctx.clock.setFixedTime(new Date('2027-01-06T17:30:00Z')); pg = ctx.pages()[0] || await ctx.newPage(); pg.setDefaultTimeout(12000);
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !/^(data|blob):/.test(u)) external.push(u); });
};
const wait = (ms = 200) => pg.waitForTimeout(ms);
const load = async () => { await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await wait(400); };
const reopen = async (profile) => { await ctx.close(); await launch(profile); await load(); };
const dump = () => pg.evaluate(() => new Promise((ok, ko) => { const r = indexedDB.open('hybrid2027'); r.onerror = () => ko(r.error); r.onsuccess = () => { const d = r.result; const out = { v: d.version }; const names = [...d.objectStoreNames]; const tx = d.transaction(names); names.forEach((n) => { const q = tx.objectStore(n).getAll(); q.onsuccess = () => { out[n] = q.result; }; }); tx.oncomplete = () => { d.close(); ok(out); }; }; }));
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const eq = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const same = (a, b, but = []) => { const bad = Object.keys(a).filter((k) => k !== 'v' && !but.includes(k) && !eq(a[k], b[k])); return bad.length ? `écart : ${bad.join(', ')}` : true; };
const preps = async () => (await dump()).mealPreps || [];
const P = async (task) => (await preps()).find((r) => r.taskId === task);
const tab = async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await wait(); };
const menus = async (pill) => { await tab('Nutrition'); await pg.getByRole('tab', { name: 'Menus', exact: true }).click(); await pg.locator(`[data-menu-pill=${pill}]`).click(); await wait(); };
const file = (o) => { const p = join(tmp, `f${Math.round(performance.now() * 1000)}.json`); writeFileSync(p, JSON.stringify(o)); return p; };
const choose = async (o) => { await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MON MENU DE LA SEMAINE/ }).click(); await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file(o)); await wait(400); };
const importMenu = async (o) => { await choose(o); await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]'); await wait(300); };
const settings = async () => { await tab('Aujourd’hui'); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await wait(); };
const backup = async () => { await settings(); const w = pg.waitForEvent('download'); await pg.getByRole('button', { name: /Sauvegarde complète/ }).first().click(); const f = await w; const p = join(tmp, `b${Math.round(performance.now())}.json`); await f.saveAs(p); return JSON.parse(readFileSync(p, 'utf8')); };
const restore = async (o) => { await settings(); await pg.locator('input[type=file]').first().setInputFiles(file(o)); await pg.getByRole('button', { name: /^Restaurer \(remplace/ }).click(); await pg.getByRole('button', { name: 'Restaurer', exact: true }).last().click(); await wait(1000); };
const memory = async () => (await pg.getByText(/Stockage persistant indisponible/).count()) > 0;
const openPrep = async (id) => { await pg.locator(`[data-prep-open="${id}"]`).first().click(); await pg.waitForSelector(`[data-prep-sheet="${id}"]`); };
const closeSheets = async () => { for (let i = 0; i < 3 && await pg.locator('.sheet').count(); i++) { await pg.locator('.sheet').last().getByRole('button', { name: 'Fermer' }).click(); await wait(100); } };
const visit = async () => { for (const t of ['Aujourd’hui', 'Programme', 'Nutrition', 'Wellness', 'Coaching']) { await tab(t); if (await pg.getByText('Une erreur est survenue').count()) return t; } return true; };
const full = JSON.parse(readFileSync('examples/exemple-menu-meal-prep.json', 'utf8')); const old = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const copy = (x) => JSON.parse(JSON.stringify(x));

const PART = process.env.MP_PART || '';
if (PART !== 'affichage') {
/* ===== P1 à P4 : depuis la 1.2.10 publiée, mise à niveau, retour arrière, version de secours ===== */
await launch('a'); await load();
await settings(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 20000 }).catch(() => {}); await wait(800);
await importMenu(old); await menus('menu').catch(() => {}); await menus('grocery'); { const b = pg.getByRole('button', { name: /Générer|Créer/ }).first(); if (await b.count()) await b.click(); } await wait(300);
const b15 = await backup(); await tab('Aujourd’hui'); const a0 = await dump();
root = NEW; await load(); const a1 = await dump();
ok('P1', 'Mise à niveau depuis la 1.2.10 publiée : base v10 → v11, toutes les données identiques', { 'départ v10': a0.v === 10, 'arrivée v11': a1.v === 11, 'nouvelle famille vide': eq(a1.mealPreps, []), données: same(a0, a1), 'pas de mode mémoire': !(await memory()), écrans: await visit() }, `(${Object.entries(a0).filter(([k]) => k !== 'v').reduce((n, [, l]) => n + l.length, 0)} enregistrements fictifs)`);

/* ===== Ancien menu sans planification (1), puis menu avec blocs (2, 3) ===== */
await tab('Aujourd’hui'); const noCard = await pg.locator('[data-today-section=mealprep]').count(); await menus('planning');
ok('P2', 'Ancien menu sans planification : tout fonctionne, aucune carte dans Aujourd’hui, Planification vide et explicite', { 'aucune carte': noCard === 0, 'écran vide': await pg.locator('[data-planning-empty]').count() === 1, pastilles: (await pg.locator('[data-menu-pill]').evaluateAll((l) => l.map((e) => e.textContent).join())) === 'Menu,Planification,Recettes,Épicerie' });
await choose(full); const shown = await pg.locator('[data-preview-preps]').getAttribute('data-preview-preps'); await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]'); await menus('planning');
const layout = await pg.locator('[data-planning-day]').evaluateAll((l) => l.map((d) => `${d.getAttribute('data-planning-day').slice(8)}:${[...d.querySelectorAll('[data-prep-block]')].map((b) => `${b.getAttribute('data-prep-block')}/${b.getAttribute('data-prep-count')}/${b.getAttribute('data-prep-minutes')}`).join('+')}`));
await pg.screenshot({ path: join(shots, `v1211-planification${SFX}.png`), fullPage: true });
ok('P3', 'Menu 1.1 : 14 préparations en 6 blocs, aux bonnes dates, durées du coach respectées', { aperçu: shown === '14', dates: layout.join(' ') === '03:b-dimanche/0/5/60 04:b-lundi-soir/0/2/10 05:b-mardi-soir/0/2/7 06:b-mercredi/0/3/35+b-mercredi-soir/0/1/5 09:b-samedi-soir/0/1/1' || layout.join(' ') });

/* ===== Confirmation et synchronisation (4, 5, 6) ===== */
const id = async (t) => (await P(t)).id;
const burr = await id('mp-burritos'), chili = await id('mp-restants-chili'), oats2 = await id('mp-oats-2'), choc = await id('mp-muffins-banane');
await pg.locator(`[data-prep-check="${burr}"]`).click(); await wait(300); const c4 = await pg.locator('[data-prep-block=b-mercredi]').getAttribute('data-prep-count');
await tab('Aujourd’hui'); const card = pg.locator('[data-today-preps]'); const t1 = await card.getAttribute('data-today-preps'); const seen = await pg.locator(`[data-today-preps] [data-prep="${burr}"]`).getAttribute('data-prep-done');
await card.scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v1211-aujourdhui${SFX}.png`) });
await pg.locator(`[data-today-preps] [data-prep-check="${chili}"]`).click(); await wait(300); const t2 = await card.getAttribute('data-today-preps');
await pg.locator('[data-today-planning]').click(); await wait(300); const inPlan = await pg.locator(`[data-planning] [data-prep="${chili}"]`).getAttribute('data-prep-done'); await pg.locator(`[data-prep-check="${chili}"]`).click(); await wait(300);
await tab('Aujourd’hui'); const t3 = await card.getAttribute('data-today-preps');
ok('P4', 'Cocher dans Nutrition ou dans Aujourd’hui : même état des deux côtés, confirmation annulable', { 'coché dans Nutrition': c4 === '1/3', 'vu dans Aujourd’hui': t1 === '1/4' && seen === 'true', 'coché dans Aujourd’hui': t2 === '2/4', 'vu dans Planification': inPlan === 'true', 'annulé partout': t3 === '1/4' });
const order = await pg.locator('[data-today-section]').evaluateAll((l) => l.map((e) => e.getAttribute('data-today-section')));
ok('P5', 'Carte placée après la programmation, les check-ins et Nutrition', { ordre: (order.indexOf('checkins') < order.indexOf('mealprep') && order.indexOf('nutrition') < order.indexOf('mealprep')) || order.join() });

/* ===== Déplacements (7, 8), ajout manuel (9), quantités (10) ===== */
await menus('planning'); await openPrep(chili); await pg.locator('[data-prep-move-open]').click(); await pg.locator('[data-prep-day="2027-01-07"]').click(); await pg.locator('[data-prep-move-save]').click(); await wait(300); await closeSheets();
await pg.locator('[data-prep-block-move=b-mercredi]').click(); await pg.locator('[data-prep-date]').fill('2027-01-08'); await pg.locator('[data-prep-move-save]').click(); await wait(300);
{ const l = await preps(); const d = (x) => l.find((r) => r.id === x).date; ok('P6', 'Préparation déplacée seule ; bloc déplacé : la préparation terminée reste à sa date', { seule: d(chili) === '2027-01-07', bloc: d(oats2) === '2027-01-08' && d(choc) === '2027-01-08', 'terminée protégée': d(burr) === '2027-01-06', 'autres intactes': l.filter((r) => r.edited).length === 3 }); }
await pg.locator('[data-prep-add]').click(); await pg.getByLabel('Nom').count(); await pg.locator('[data-prep-add-sheet] .field input').first().fill('Bouillon fictif'); await pg.locator('[data-prep-add-sheet] input[type=number]').first().fill('2,5'.replace(',', '.')); const noteG = await pg.locator('[data-prep-add-sheet] [data-prep-grocery-note]').innerText();
await pg.locator('[data-prep-more]').click(); await pg.locator('[data-prep-recipe]').selectOption({ label: 'Chili de lentilles et dinde' }).catch(async () => { await pg.locator('[data-prep-recipe]').selectOption({ index: 1 }); }); await pg.screenshot({ path: join(shots, `v1211-ajout${SFX}.png`) }); await pg.locator('[data-prep-add-save]').click(); await wait(300);
{ const m = (await preps()).find((r) => r.origin === 'manual'); ok('P7', 'Ajout manuel : nom, quantité, date et recette existante ; limite d’épicerie affichée', { enregistrée: m?.name === 'Bouillon fictif' && m.quantity === 2.5 && m.date === '2027-01-06' && !!m.recipeId, limite: /Non ajouté à l’épicerie/.test(noteG) }); }
await openPrep(oats2); await pg.locator('[data-prep-quantity-open]').click(); await pg.locator('[data-prep-quantity-sheet] input[type=number]').fill('4'); await pg.locator('[data-prep-quantity-save]').click(); await wait(300); await closeSheets();
ok('P8', 'Quantité modifiée et affichée avec son unité', { base: (await P('mp-oats-2')).quantity === 4, écran: /4 portions/.test(await pg.locator(`[data-prep="${oats2}"]`).innerText()) });
{ const sat = await id('mp-decongeler-burritos'); await openPrep(sat); await pg.locator('[data-prep-remove]').click(); await wait(300); const gone = await pg.locator(`[data-planning] [data-prep="${sat}"]`).count(); await pg.locator(`[data-prep-removed="${sat}"]`).click(); await pg.locator('[data-prep-restore]').click(); await wait(300); await closeSheets(); ok('P9', 'Préparation retirée, puis rétablie', { retirée: gone === 0, rétablie: await pg.locator(`[data-planning] [data-prep="${sat}"]`).count() === 1 }); }

/* ===== Recette et conservation ===== */
{ const m = await id('mp-muffins-bleuets'); await openPrep(m); await wait(400); const txt = await pg.locator('[data-prep-storage]').innerText(); await pg.screenshot({ path: join(shots, `v1211-fiche${SFX}.png`) }); await pg.locator('[data-prep-open-recipe]').click(); await wait(300); const r = await pg.locator('.screen').innerText(); await pg.getByRole('button', { name: 'Retour' }).first().click(); await wait(); const s = await id('mp-smoothie-mardi'); await openPrep(s); const none = await pg.locator('[data-prep-storage]').count(); await closeSheets();
  ok('P10', 'Fiche : conservation fournie par le menu, recette existante ouverte ; rien d’inventé quand elle est absente', { conservation: /Réfrigération/.test(txt) && /Durée indicative/.test(txt) && /Congélation/.test(txt), recette: /Farine de blé entier/.test(r), 'rien d’inventé': none === 0 }); }

/* ===== Persistance (11) ===== */
{ const x = await preps(); await reopen('a'); ok('P11', 'Tout est conservé après fermeture et réouverture', { identique: eq(x, await preps()) && x.length === 15 }); }

/* ===== Changement au menu (12, 13) ===== */
const planId = (await dump()).nutritionPlans.find((p) => p.planId === full.plan.id).id;
const mealSheet = async (k) => { await menus('menu'); await pg.locator(`[data-meal="${planId}:${k}"]`).first().click(); await pg.waitForSelector(`[data-meal-sheet="${planId}:${k}"]`); await wait(); };
const frozen = await preps();
await mealSheet('d7-din'); await pg.getByRole('button', { name: /^Retirer/ }).first().click(); await wait(300); { const c = pg.locator('.sheet').last().getByRole('button', { name: /^Retirer/ }); if (!(await dump()).nutritionMeals.find((m) => m.id === `${planId}:d7-din`).removed && await c.count()) { await c.last().click(); await wait(300); } } await closeSheets();
await mealSheet('d5-dej'); await pg.locator('[data-count-prepared]').getByRole('button', { name: /plus/ }).click(); await wait(300); await closeSheets();
const silent = eq(frozen, await preps());
await menus('planning'); const flagged = await pg.locator('[data-planning-review]').getAttribute('data-planning-review'); const burrFlag = await pg.locator(`[data-prep="${burr}"] [data-prep-needs-review]`).count();
await openPrep(burr); const doneNote = await pg.locator('[data-prep-done-note]').count(); await closeSheets();
await openPrep(oats2); await wait(400); const why = await pg.locator('[data-prep-reason]').allInnerTexts(); await pg.screenshot({ path: join(shots, `v1211-a-verifier${SFX}.png`) }); const propQ = await pg.locator('[data-prep-review] input[type=number]').inputValue(); await pg.locator('[data-prep-update]').click(); await wait(400); await closeSheets();
{ const sat = await P('mp-decongeler-burritos'); await openPrep(sat.id); const orphan = await pg.locator('[data-prep-review]').getAttribute('data-prep-review'); await pg.locator('[data-prep-keep]').click(); await wait(400); await closeSheets(); const l = await preps();
  ok('P12', 'Menu modifié : préparations signalées avec la raison, rien n’est changé avant la décision', { 'aucun changement silencieux': silent, signalées: flagged === '2' || flagged, raison: why.some((x) => /1 → 2 portions/.test(x)) || why.join(), 'quantité choisie gardée': propQ === '4', 'mise à jour individuelle': l.find((r) => r.id === oats2).changes.at(-1).kind === 'update', 'sans repas : garder ou retirer': orphan === 'orphan' && l.find((r) => r.id === sat.id).changes.at(-1).kind === 'keep', 'plus rien à vérifier': await pg.locator('[data-planning-review]').count() === 0 });
  ok('P13', 'Préparation terminée : jamais modifiée, simple note', { 'sans étiquette': burrFlag === 0, note: doneNote === 1, identique: eq(frozen.find((r) => r.id === burr), l.find((r) => r.id === burr)) }); }

/* ===== Épicerie, macros, journal (14, 15) ===== */
{ await launchB(); }
async function launchB() {
  const main = { ctx, pg }; const noPrep = copy(full); delete noPrep.plan.mealPrep; noPrep.schemaVersion = '1.0';
  const grocery = async () => { await menus('grocery'); const b = pg.getByRole('button', { name: /Générer|Créer|Actualiser/ }).first(); if (await b.count()) { await b.click(); await wait(400); } const g = (await dump()).nutritionPlans.find((p) => p.planId === full.plan.id).grocery; return g.lines.map((l) => [l.key, l.quantity, l.display]); };
  const day = async () => { await menus('menu'); return pg.locator('[data-day-total]').evaluateAll((l) => l.map((e) => e.textContent)); };
  await launch('b1'); await load(); await importMenu(noPrep); const g0 = await grocery(), m0 = await day(); await ctx.close();
  await launch('b2'); await load(); await importMenu(full); const g1 = await grocery(), m1 = await day(); const d0 = await dump();
  await menus('planning'); for (const r of (await preps()).filter((x) => x.date <= '2027-01-09')) { await pg.locator(`[data-planning] [data-prep-check="${r.id}"]`).click(); await wait(60); } await wait(300);
  const g2 = await grocery(), m2 = await day(); const d1 = await dump(); await ctx.close(); ({ ctx, pg } = main);
  ok('P14', 'Épicerie : mêmes ingrédients et quantités sans préparation, avec, et une fois toutes terminées', { 'sans et avec': eq(g0, g1), 'après confirmation': eq(g1, g2) }, `(${g0.length} lignes)`);
  ok('P15', 'Macros et journal : aucun effet ; aucune consommation créée', { macros: eq(m0, m1) && eq(m1, m2) && m0.length === 7, journal: d1.nutritionLogs.length === 0, 'toutes terminées': d1.mealPreps.every((r) => r.done), 'reste identique': same(d0, d1, ['mealPreps', 'nutritionPlans', 'kv']) });
}

/* ===== Réimportation et suppression (MP-A3, MP-A5) ===== */
{ const v2 = copy(full); v2.plan.version = 2; v2.plan.days[0].notes = 'Version 2 fictive'; for (const b of v2.plan.mealPrep.blocks) for (const t of b.tasks) if (t.id === 'mp-burritos') t.id = 'autre-id'; const keep = (await preps()).filter((r) => r.done || r.edited || r.origin === 'manual');
  await choose(v2); const note = await pg.locator('[data-import-preps-merge]').getAttribute('data-kept'); await pg.screenshot({ path: join(shots, `v1211-reimport${SFX}.png`), fullPage: true }); await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]'); await wait(400); const l = await preps();
  ok('P16', 'Nouvelle version du menu : réalisées, manuelles et modifiées conservées, aucun doublon même avec un identifiant renommé', { annoncé: Number(note) >= 4, conservées: keep.every((k) => { const n = l.find((r) => r.id === k.id); return n && n.date === k.date && n.quantity === k.quantity && !!n.done === !!k.done; }), 'aucun doublon': l.length === 15 && l.filter((r) => /Burritos aux œufs/.test(r.name)).length === 1 || `${l.length} préparations` });
  const undo = await dump(); await menus('menu'); await pg.getByRole('button', { name: 'Supprimer ce menu' }).click(); await wait(300); const text = await pg.locator('.sheet').last().innerText(); await pg.locator('.sheet').last().getByRole('button', { name: 'Annuler' }).click(); await wait(300); const same0 = same(undo, await dump());
  await pg.getByRole('button', { name: 'Supprimer ce menu' }).click(); await wait(200); await pg.locator('.sheet').last().getByRole('button', { name: 'Supprimer' }).click(); await wait(500); const l2 = await preps();
  ok('P17', 'Suppression d’un menu : conséquences affichées, annulation sans effet, historique des réalisées conservé', { texte: /à faire seront supprimées/.test(text) && /terminée/.test(text) && /manuellement/.test(text) || text.slice(0, 300), annulation: same0, conservées: l2.some((r) => r.id === burr && r.done) && l2.some((r) => r.origin === 'manual') }); }

/* ===== Sauvegarde et restauration (16) ===== */
{ const b16 = await backup(); await tab('Aujourd’hui'); const x = await dump(); await restore(b15); const y = await dump(); await restore(b16); const z = await dump();
  ok('P18', 'Sauvegarde 1.6 restaurée à l’identique ; sauvegarde 1.5 de la vraie 1.2.10 acceptée', { version: b16.schemaVersion === '1.6' && b15.schemaVersion === '1.5', '1.5 relue': eq(y.nutritionMeals.length, a0.nutritionMeals.length) && y.mealPreps.length === 0 && y.logs.length === a0.logs.length, '1.6 à l’identique': same(x, z, ['kv']) }); }

/* ===== Récupération après publication ===== */
{ const x = await dump(); root = OLD; await load(); const warn = await memory(); const y = await dump();
  const S = join(tmp, 'secours'); cpSync(OLD, S, { recursive: true }); const f = join(S, 'index.html'); const h = readFileSync(f, 'utf8'); const n = h.split('EI=10,').length - 1; writeFileSync(f, h.replace('EI=10,', 'EI=11,'));
  root = S; await load(); const mem = await memory(); const screens = await visit(); await menus('menu'); const menuOk = await pg.locator('[data-menu-plan]').count(); const bs = await backup(); await tab('Aujourd’hui'); const z = await dump();
  root = NEW; await load(); const w = await dump(); await menus('planning');
  ok('P19', 'Récupération : la 1.2.10 seule refuse la base v11 sans rien toucher ; sa version de secours s’ouvre avec toutes les données', { 'avertissement affiché': warn, 'base intacte': same(x, y), 'un seul numéro à changer': n === 1, 'secours : pas de mode mémoire': !mem, 'secours : écrans': screens, 'secours : Nutrition visible': menuOk === 1, 'secours : sauvegarde possible': bs.data.nutritionPlans.length === x.nutritionPlans.length, 'préparations conservées': eq(x.mealPreps, z.mealPreps) && eq(x.mealPreps, w.mealPreps) }); }

await ctx.close();
}
if (PART !== 'parcours') {
/* ===== Affichage (18) : 320 à 430 px, police large, textes longs ===== */
root = NEW; await launch('d'); await load(); await importMenu(full);
{ await pg.evaluate(() => new Promise((ok) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const d = r.result; const t = d.transaction('mealPreps', 'readwrite'); const s = t.objectStore('mealPreps'); const q = s.getAll(); q.onsuccess = () => q.result.forEach((x) => s.put({ ...x, name: `${x.name} avec un nom fictif volontairement très long pour vérifier le retour à la ligne`, block: x.block && { ...x.block, title: `${x.block.title} et un titre de bloc tout aussi long pour un petit écran` } })); t.oncomplete = () => { d.close(); ok(); }; }; }));
  const over = (W) => pg.evaluate((W) => { const o = []; const d = document.documentElement.scrollWidth; if (d > W + 1) o.push(`page ${d}`); if (Math.round(innerWidth) > W + 1) o.push(`dézoom ${Math.round(innerWidth)}`); for (const e of document.querySelectorAll('.screen *, .sheet *')) { const r = e.getBoundingClientRect(); if (r.width && r.height && !e.closest('svg, .chip-filter') && r.right > W + 1) o.push(`${e.tagName}.${e.className} +${Math.round(r.right - W)}`); if (e.matches('[data-menu-pill]') && e.scrollWidth > e.clientWidth + 1) o.push(`pastille ${e.textContent}`); } return o.slice(0, 3); }, W);
  const bad = []; let views = 0;
  for (const [width, height] of [[320, 568], [344, 882], [375, 667], [390, 844], [430, 932]]) for (const big of [0, 1]) { await pg.setViewportSize({ width, height }); await load(); if (big) await pg.addStyleTag({ content: 'body, button { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
    const see = async (l) => { views++; const b = await over(width); if (b.length) bad.push(`${l} @${width}${big ? ' large' : ''} : ${b.join(', ')}`); };
    await see('Aujourd’hui'); await menus('planning'); await see('Planification'); const first = pg.locator('[data-planning] [data-prep-open]').first(); await first.click(); await wait(100); await see('Fiche'); await closeSheets(); await pg.locator('[data-prep-add]').click(); await wait(100); await see('Ajout'); await closeSheets(); if (width === 320 && !big) await pg.screenshot({ path: join(shots, `v1211-320${SFX}.png`) }); }
  ok('P20', 'Aucun débordement ni dézoom de 320 à 430 px, police large et textes longs compris', { débordements: bad.length ? bad.slice(0, 4).join(' | ') : true }, `(${views} vues)`); await pg.setViewportSize({ width: 390, height: 844 }); }
await ctx.close();

/* ===== Sans menu ; menu de démonstration ===== */
await launch('c'); await load(); await menus('planning'); await pg.locator('[data-prep-add]').click(); await pg.locator('[data-prep-add-sheet] .field input').first().fill('Sans menu (fictif)'); await pg.locator('[data-prep-add-save]').click(); await wait(300); await tab('Aujourd’hui');
ok('P21', 'Sans aucun menu : ajout manuel possible et visible dans Aujourd’hui', { carte: await pg.locator('[data-today-preps]').getAttribute('data-today-preps') === '0/1' });
await ctx.close();
}
ok('P22', 'Aucune erreur JavaScript, aucune requête externe', { erreurs: errs.length ? [...new Set(errs)].slice(0, 3).join(' | ') : true, externes: external.length ? external[0] : true });
srv.close(); try { rmSync(tmp, { recursive: true, force: true }); } catch { /* verrouillé par le navigateur (Windows) */ }
const n = res.filter((x) => x.pass).length; console.log(`\n${n}/${res.length} (${engineName})`); process.exit(n === res.length ? 0 : 1);
