/**
 * Tests RC4 — entraînements supplémentaires (Chromium, émulation iPhone, chemin GitHub Pages /hybrid2027/).
 *   node scripts/build.mjs && node scripts/e2e-rc4.mjs <build-1.1.0-en-production>
 * Couvre les 18 tests d'acceptation de la correction (E1 → E18) + D1 (reproduction du défaut sur la production 1.1.0)
 * + M1 (migration directe 1.1.0 → RC4 avec une séance déplacée par le contournement) .
 * Horloge fixée au vendredi 18 décembre 2026, 10 h (Toronto) : jour de repos dans la démo (séances lundi, mardi, jeudi).
 */
import { browser as engine } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = join(process.cwd(), 'dist'); const PROD = process.argv[2];
const BASE = '/hybrid2027/';
let root = NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json' };
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(5315);
const URL0 = `http://localhost:5315${BASE}`;
const NOW = '2026-12-18T15:00:00Z'; const TODAY = '2026-12-18';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const opts = (w = 390, h = 844) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const browser = await engine.launch();
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://localhost:5315') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); }); };
async function persistent(profile, w, h) {
  const ctx = await engine.launchPersistentContext(profile, opts(w, h));
  await ctx.clock.setFixedTime(new Date(NOW));
  const pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);
  return { ctx, pg };
}
const H = (pg) => ({
  btn: (n, exact = false) => pg.getByRole('button', { name: n, exact }).first(),
  tab: async (n) => { await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(250); },
  idb: (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store),
  meta: () => pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version }); r.result.close(); }; })),
  back: async () => { await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(250); },
  demo: async () => { await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: 'Charger la démo' }).click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(1500); await pg.locator('.tabbar').getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(300); },
});
const scaleSet = async (pg, label, v) => { await pg.locator('.field', { hasText: label }).first().locator('.scale button', { hasText: new RegExp(`^${v}$`) }).click(); };
const fieldInput = (pg, label) => pg.locator('.field', { has: pg.locator('label', { hasText: label }) }).first().locator('input, textarea').first();
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
for (const f of ['program.schema.json', 'adjustment.schema.json', 'weekly-report.schema.json']) ajv.addSchema(sc(f), f);

/* =================== D1 + M1. Production 1.1.0 : contournement puis migration directe =================== */
if (PROD && existsSync(PROD)) {
  root = PROD;
  const prof = join(tmpdir(), `h27-rc4m-${Date.now()}`);
  let { ctx, pg } = await persistent(prof); let h = H(pg);
  await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await h.demo();
  const v0 = (await h.idb('versions')).find((v) => v.programId === 'demo-hybrid-4s');
  const w4 = v0.content.phases.flatMap((p) => p.weeks).find((w) => w.number === 4); const target = w4.sessions[1];
  // Contournement de l'utilisatrice : modifier une séance existante (semaine 4) pour la dater d'aujourd'hui
  await h.tab('Programme');
  await pg.locator('.card.tight > button.row', { hasText: 'Semaine 4' }).click(); await pg.waitForTimeout(200);
  await pg.locator('.list-item', { hasText: target.name }).last().click(); await pg.waitForTimeout(250);
  await h.btn('Modifier').click(); await pg.waitForTimeout(250);
  await pg.locator('.field', { hasText: /^Nom/ }).first().locator('input').fill('Séance ajoutée (contournement)');
  await pg.locator('input[type=date]').first().fill(TODAY);
  await h.btn('Enregistrer').click(); await pg.waitForTimeout(500);
  for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await h.back();
  await h.tab('Programme');
  const progTxt = await pg.locator('.screen').innerText(); // semaine 3 (en cours) ouverte par défaut
  const vers = (await h.idb('versions')).filter((v) => v.programId === 'demo-hybrid-4s').sort((a, b) => a.version - b.version);
  const last = vers[vers.length - 1].content.phases.flatMap((p) => p.weeks);
  const inW4 = last.find((w) => w.number === 4).sessions.find((s) => s.id === target.id);
  const lostOriginal = !last.flatMap((w) => w.sessions).some((s) => s.name === target.name && s.id === target.id);
  ok('D1', 'Défaut reproduit sur la production 1.1.0 (cause documentée)', inW4?.date === TODAY && !/Séance ajoutée/.test(progTxt) && lostOriginal,
    `(séance « ${target.name} » de la semaine 4 redatée du ${TODAY} : elle reste rattachée à la semaine 4, n’apparaît pas dans la semaine 3 en cours de l’écran Programme, et remplace la séance prescrite dans la version ${vers.length} — la version 1 la conserve)`);
  const before = {}; for (const s of ['programs', 'versions', 'logs', 'recovery', 'reviews']) before[s] = JSON.stringify((await h.idb(s)).map((x) => x.id || x.date).sort());
  const m0 = await h.meta();
  root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(800);
  const after = {}; for (const s of ['programs', 'versions', 'logs', 'recovery', 'reviews']) after[s] = JSON.stringify((await h.idb(s)).map((x) => x.id || x.date).sort());
  const m1 = await h.meta();
  const same = Object.keys(before).every((k) => before[k] === after[k]);
  await h.tab('Programme');
  await pg.locator('.card.tight > button.row', { hasText: 'Semaine 4' }).click(); await pg.waitForTimeout(200);
  const flag = await pg.locator('[data-out-of-week]').count();
  await h.tab('Aujourd’hui'); const todayTxt = await pg.locator('[data-plan]').innerText();
  // Ajout réel d'un supplémentaire après migration
  await pg.locator('[data-plan] [data-add-workout]').click(); await pg.locator('[data-extra-mode=quick]').click();
  await fieldInput(pg, 'Nom').fill('Course libre après migration'); await pg.getByRole('radio', { name: 'Course' }).click();
  await h.btn('Enregistrer').click(); await pg.waitForTimeout(400);
  const ex = (await h.idb('logs')).filter((l) => l.kind === 'extra');
  ok('M1', 'Migration directe 1.1.0 → RC4 sans version intermédiaire, données intactes', same && m0.v === 1 && m1.v >= 5 && flag >= 1 && /Séance ajoutée/.test(todayTxt) && ex.length === 1,
    `(IndexedDB v${m0.v} → v${m1.v} ; programmes, versions, réalisations, suivis et bilans identiques ; séance déplacée signalée « Datée hors de la semaine 4 » ; ajout d’un supplémentaire possible immédiatement)`);
  await ctx.close(); rmSync(prof, { recursive: true, force: true });
} else {
  ok('D1', 'Défaut reproduit sur la production 1.1.0', false, '(dossier de production absent)');
  ok('M1', 'Migration directe depuis 1.1.0', false, '(dossier de production absent)');
}

/* =================== Scénario principal RC4 =================== */
root = NEW;
const prof = join(tmpdir(), `h27-rc4-${Date.now()}`);
let { ctx, pg } = await persistent(prof); let h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await h.demo();
const versionsBefore = JSON.stringify(await h.idb('versions'));
const progLogsBefore = JSON.stringify((await h.idb('logs')).sort((a, b) => a.id.localeCompare(b.id)));
// Bilan de référence (avant tout supplémentaire)
async function exportWeek(name) {
  await h.tab('Coaching'); await pg.waitForTimeout(300);
  // Semaine 3 (en cours, 14 → 20 déc.) : la vue Coaching s'ouvre par défaut sur la semaine terminée précédente
  if (await pg.locator('text=Semaine 2 / 4').count()) { await pg.getByRole('button', { name: 'Semaine suivante' }).click(); await pg.waitForTimeout(250); }
  await h.btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
  const dl = pg.waitForEvent('download'); await h.btn('JSON', true).click(); const d = await dl; const p = join(shots, name); await d.saveAs(p);
  await h.btn('Afficher l’aperçu Markdown').click(); const md = await pg.locator('pre').innerText();
  await h.back();
  return { json: JSON.parse(readFileSync(p, 'utf8')), md };
}
const R0 = await exportWeek('rc4-bilan-avant.json');
await h.tab('Aujourd’hui');

/* E1. Saisie rapide un jour de repos */
const planKind = await pg.locator('[data-plan]').getAttribute('data-plan');
await pg.locator('[data-plan] [data-add-workout]').click(); await pg.waitForSelector('[data-extra-mode]');
const restrOnAdd = await pg.locator('.restriction-banner').count();
await pg.locator('[data-extra-mode=quick]').click();
await fieldInput(pg, 'Nom').fill('Vélo du soir'); await pg.getByRole('radio', { name: 'Vélo' }).click();
await fieldInput(pg, 'Durée réelle').fill('45'); await scaleSet(pg, 'RPE réel', 6);
const restrOnQuick = await pg.locator('.restriction-banner').count();
await h.btn('Enregistrer').click(); await pg.waitForTimeout(400);
const summary1 = await pg.locator('.screen').innerText();
await h.back(); await h.tab('Aujourd’hui');
let logs = await h.idb('logs');
const velo = logs.find((l) => l.plannedSnapshot?.name === 'Vélo du soir');
const planTxt = (await pg.locator('[data-plan]').innerText()) + ' ' + (await pg.locator('[data-today-extras]').getAttribute('aria-label'));
const d18 = await pg.locator(`.d7[data-day="${TODAY}"]`).getAttribute('data-extras');
ok('E1', 'Séance rapide un jour de repos', planKind === 'rest' && velo && velo.kind === 'extra' && velo.status === 'completed' && velo.date === TODAY && velo.programId === '' && /^extra-/.test(velo.sessionId) && velo.post.durationMin === 45 && velo.post.rpe === 6 && velo.activityType === 'bike' && /Jour de repos/.test(planTxt) && /Vélo du soir/.test(planTxt) && d18 === '1' && /Supplémentaire/.test(summary1),
  `(carte « Jour de repos » conservée + pastille « 1 suppl. » (« Vélo du soir » pour les lecteurs d’écran ; nom affiché sans restriction active) ; jour ${TODAY} marqué « + » dans l’aperçu ; résumé étiqueté « Supplémentaire »)`);

/* E3. Deux supplémentaires le même jour (le second sans durée ni RPE) */
await pg.locator('[data-plan] [data-add-workout]').click(); await pg.locator('[data-extra-mode=quick]').click();
await fieldInput(pg, 'Nom').fill('Mobilité'); await h.btn('Enregistrer').click(); await pg.waitForTimeout(400); await h.back(); await h.tab('Aujourd’hui');
logs = await h.idb('logs');
const mob = logs.find((l) => l.plannedSnapshot?.name === 'Mobilité');
const line = await pg.locator('[data-today-extras]').getAttribute('data-today-extras');
const d18b = await pg.locator(`.d7[data-day="${TODAY}"]`).getAttribute('data-extras');
await pg.locator('[data-today-extras]').click(); await pg.waitForTimeout(200);
const chooserItems = await pg.locator('.sheet [data-extra-log]').count();
await pg.keyboard.press('Escape'); await pg.locator('.sheet-backdrop, .sheet-bg').first().click({ position: { x: 5, y: 5 } }).catch(() => {}); await pg.waitForTimeout(200);
ok('E3', 'Deux séances supplémentaires le même jour', mob && mob.post === undefined && line === '2' && d18b === '2' && chooserItems === 2,
  `(2 supplémentaires le ${TODAY} ; « Mobilité » sans durée ni RPE : champs absents, jamais 0 ; choix des deux séances depuis la pastille compacte)`);

/* E2. Séance détaillée un jour d'entraînement (jeudi 17, séance programmée « Hybrid CrossFit ») */
const ver = JSON.parse(versionsBefore).find((v) => v.programId === 'demo-hybrid-4s' && v.version === 1);
const thu = ver.content.phases.flatMap((p) => p.weeks).flatMap((w) => w.sessions).find((s) => s.date === '2026-12-17');
const thuLogBefore = JSON.stringify(logs.filter((l) => l.sessionId === thu.id));
await pg.reload(); await pg.waitForSelector('.tabbar'); h = H(pg);
await h.tab('Programme');
await pg.locator('.list-item', { hasText: thu.name }).filter({ hasText: /17/ }).first().click(); await pg.waitForTimeout(250);
await pg.locator('[data-session-add] [data-add-workout]').click(); await pg.waitForSelector('[data-extra-mode]');
const dateDefault = await pg.locator('input[type=date]').first().inputValue();
await pg.locator('[data-extra-mode=detailed]').click(); await pg.waitForTimeout(200);
await pg.getByRole('radio', { name: 'Musculation' }).click();
await pg.locator('.field', { has: pg.locator('label', { hasText: /^Nom$/ }) }).first().locator('input').fill('Force bonus');
await h.btn('Exercice').click(); await pg.waitForTimeout(150);
await pg.locator('details[open] .field', { has: pg.locator('label', { hasText: /^Nom$/ }) }).first().locator('input').fill('Back squat');
await pg.locator('details[open] input[placeholder=kg]').first().fill('80');
await pg.locator('details[open]').getByRole('button', { name: '+ Série' }).click();
await h.btn('Ouvrir le carnet').click(); await pg.waitForSelector('text=Check-in avant séance');
await scaleSet(pg, 'Énergie physique', 4); await h.btn('Commencer', true).click(); await pg.waitForTimeout(300);
const runRestr = await pg.locator('[data-extra-run] .restriction-banner').count();
await pg.getByRole('button', { name: 'Valider la série 1' }).click(); await pg.getByRole('button', { name: 'Valider la série 2' }).click(); await pg.waitForTimeout(400);
await h.btn('Terminer l’entraînement').click(); await pg.waitForSelector('text=Bilan de la séance');
const statusSeg = await pg.locator('text=Statut final').count();
await scaleSet(pg, 'RPE global réel', 7); await fieldInput(pg, 'Durée réelle').fill('30');
await h.btn('Enregistrer et terminer').click(); await pg.waitForTimeout(600);
logs = await h.idb('logs');
const force = logs.find((l) => l.plannedSnapshot?.name === 'Force bonus');
ok('E2', 'Séance détaillée un jour d’entraînement', dateDefault === '2026-12-17' && force && force.kind === 'extra' && force.entryMode === 'detailed' && force.date === '2026-12-17' && force.status === 'completed' && force.checkin?.physicalEnergy === 4 && force.exercises[0]?.actualName === 'Back squat' && force.exercises[0].sets.filter((s) => s.done && s.load === 80 && s.reps === 5).length === 2 && force.post.rpe === 7 && force.post.durationMin === 30 && statusSeg === 0 && JSON.stringify(logs.filter((l) => l.sessionId === thu.id)) === thuLogBefore,
  `(ajout depuis la séance du jeudi 17 « ${thu.name} » : carnet réutilisé — check-in, 2 séries de back squat à 80 kg validées, bilan RPE 7 / 30 min ; séance programmée du jour inchangée)`);

/* E4. Saisie rétroactive (semaine 2) */
await h.tab('Aujourd’hui');
await pg.locator('[data-plan] [data-add-workout]').click(); await pg.locator('input[type=date]').first().fill('2026-12-09');
await pg.locator('[data-extra-mode=quick]').click();
const quickDate = await pg.locator('input[type=date]').first().inputValue();
await fieldInput(pg, 'Nom').fill('Course facile'); await pg.getByRole('radio', { name: 'Course' }).click();
await fieldInput(pg, 'Durée réelle').fill('40'); await scaleSet(pg, 'RPE réel', 4);
await h.btn('Enregistrer').click(); await pg.waitForTimeout(400); await h.back();
logs = await h.idb('logs');
const run = logs.find((l) => l.plannedSnapshot?.name === 'Course facile');
const futureBlocked = await (async () => { await h.tab('Aujourd’hui'); await pg.locator('[data-plan] [data-add-workout]').click(); const max = await pg.locator('input[type=date]').first().getAttribute('max'); await h.back(); return max === TODAY; })();
ok('E4', 'Saisie rétroactive', quickDate === '2026-12-09' && run?.date === '2026-12-09' && run.context?.weekNumber === 2 && futureBlocked,
  `(entraînement du 9 déc. saisi le 18 ; rattaché pour analyse à la semaine 2 du programme actif sans la modifier ; date future refusée : max = ${TODAY})`);

/* E6. Duplication sans modifier l'original */
const w4 = ver.content.phases.flatMap((p) => p.weeks).find((w) => w.number === 4); const src = w4.sessions[0];
await h.tab('Aujourd’hui');
await pg.locator('[data-plan] [data-add-workout]').click(); await pg.locator('[data-extra-mode=duplicate]').click(); await pg.waitForTimeout(200);
await pg.locator(`[data-dup-session="${src.id}"]`).click(); await pg.waitForTimeout(250);
const dupBanner = await pg.locator('text=nouveaux identifiants').count();
await h.btn('Ouvrir le carnet').click(); await pg.waitForSelector('text=Check-in avant séance');
await h.btn('Passer').click(); await pg.waitForTimeout(300);
await pg.getByRole('button', { name: 'Quitter', exact: true }).click(); await pg.waitForTimeout(400);
logs = await h.idb('logs');
const dup = logs.find((l) => l.kind === 'extra' && l.entryMode === 'duplicate');
const srcIds = new Set([src.id, ...src.blocks.flatMap((b) => [b.id, ...b.exercises.flatMap((e) => [e.id, ...e.sets.map((s) => s.id)])])]);
const dupIds = dup ? [dup.sessionId, ...dup.plannedSnapshot.blocks.flatMap((b) => [b.id, ...b.exercises.flatMap((e) => [e.id, ...e.sets.map((s) => s.id)])])] : [];
const versionsAfterDup = JSON.stringify(await h.idb('versions'));
ok('E6', 'Duplication sans modifier l’original', dup && dupBanner && dup.duplicatedFrom?.sessionId === src.id && dupIds.every((x) => !srcIds.has(x)) && dup.plannedSnapshot.blocks.length === src.blocks.length && dup.exercises.every((e) => e.sets.every((s) => !s.done)) && !dup.post && versionsAfterDup === versionsBefore && !logs.some((l) => l.sessionId === src.id),
  `(copie de « ${src.name} » (semaine 4) : ${dupIds.length} identifiants tous nouveaux, aucune série réalisée, aucun bilan copié ; versions du programme strictement identiques ; aucune réalisation créée pour l’original)`);

/* E7. Modifier puis supprimer un supplémentaire terminé */
await h.tab('Aujourd’hui');
await pg.locator('[data-today-extras]').click(); await pg.waitForTimeout(200);
await pg.locator('.sheet [data-extra-log]', { hasText: 'Vélo du soir' }).click(); await pg.waitForTimeout(250);
await h.btn('Modifier nom, date, type, durée, RPE').click(); await pg.waitForTimeout(200);
await fieldInput(pg, 'Nom').fill('Vélo du soir (modifié)'); await fieldInput(pg, 'Durée réelle').fill('50');
await h.btn('Enregistrer').click(); await pg.waitForTimeout(400);
logs = await h.idb('logs');
const velo2 = logs.find((l) => l.id === velo.id);
await h.back(); await h.tab('Aujourd’hui');
await pg.locator('[data-today-extras]').click(); await pg.waitForTimeout(200);
await pg.locator('.sheet [data-extra-log]', { hasText: 'Mobilité' }).click(); await pg.waitForTimeout(250);
await h.btn('Supprimer').click(); await pg.waitForTimeout(200);
const confirmShown = await pg.locator('text=Supprimer cet entraînement ?').count();
await pg.locator('.sheet .btn, [role=dialog] .btn').filter({ hasText: /^Supprimer$/ }).last().click(); await pg.waitForTimeout(400);
logs = await h.idb('logs');
ok('E7', 'Modifier une séance supplémentaire terminée (et la supprimer avec confirmation)', velo2.plannedSnapshot.name === 'Vélo du soir (modifié)' && velo2.post.durationMin === 50 && velo2.post.rpe === 6 && velo2.id === velo.id && confirmShown && !logs.some((l) => l.id === mob.id),
  '(même identifiant, durée 45 → 50 min, RPE conservé ; suppression de « Mobilité » après confirmation)');

/* E8. Fermer / rouvrir sans perte + reprise d'une séance commencée */
const countBefore = (await h.idb('logs')).filter((l) => l.kind === 'extra').length;
await ctx.close();
({ ctx, pg } = await persistent(prof)); h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500);
const countAfter = (await h.idb('logs')).filter((l) => l.kind === 'extra').length;
const banner = await pg.locator('text=Séance en cours').count();
await pg.locator('button', { hasText: 'Séance en cours' }).click(); await pg.waitForTimeout(400);
const resumed = await pg.locator('.wk-header').count();
await pg.getByRole('button', { name: 'Valider la série 1' }).first().click(); await pg.waitForTimeout(400);
await h.btn('Terminer l’entraînement').click(); await pg.waitForTimeout(200);
if (await pg.locator('text=Terminer maintenant ?').count()) await h.btn('Terminer tel quel').click();
await pg.waitForSelector('text=Bilan de la séance'); await scaleSet(pg, 'RPE global réel', 5); await fieldInput(pg, 'Durée réelle').fill('35');
await h.btn('Enregistrer et terminer').click(); await pg.waitForTimeout(600);
const dup2 = (await h.idb('logs')).find((l) => l.id === dup.id);
ok('E8', 'Fermer et rouvrir l’application sans perte', countBefore === countAfter && countAfter === 4 && banner && resumed && dup2.status === 'completed' && dup2.post.durationMin === 35,
  `(${countAfter} supplémentaires après fermeture complète du navigateur ; copie commencée reprise depuis « Séance en cours » puis terminée)`);

/* E9. Historique et bonne semaine */
await h.tab('Programme'); await pg.getByRole('tab', { name: 'Historique' }).click(); await pg.waitForTimeout(250);
const histAll = await pg.locator('[data-history-log]').count();
await pg.locator('[data-sessions-history] .seg button', { hasText: 'Supplémentaires' }).click(); await pg.waitForTimeout(150);
const histExtra = await pg.locator('[data-history-log]').count(); const histChips = await pg.locator('[data-history-log] [data-extra-chip]').count();
await h.tab('Programme');
const wk = async (n) => { const open = await pg.locator(`[data-week-extras="${n}"]`).count(); if (!open) { const btnW = pg.locator('.card.tight > button.row', { hasText: `Semaine ${n}` }); if (!(await pg.locator(`[data-week-progress="${n}"]`).count())) return -1; await btnW.click(); await pg.waitForTimeout(200); } return pg.locator(`[data-week-extras="${n}"] [data-extra-log]`).count(); };
const w2 = await wk(2), w3 = await wk(3), w4c = await pg.locator('.card.tight > button.row', { hasText: 'Semaine 4' }).locator('[data-week-progress]').innerText();
const realizedLogs = (await h.idb('logs')).filter((l) => l.status !== 'skipped').length;
ok('E9', 'Retrouvée dans l’historique et dans la bonne semaine', histAll === realizedLogs && histExtra === 4 && histChips === 4 && w2 === 1 && w3 === 3 && !/\+/.test(w4c),
  `(Programme › Historique : ${histAll} séances dont 4 « Supplémentaire » ; Programme : semaine 2 → 1 (9 déc.), semaine 3 → 3 (17 et 18 déc.), semaine 4 → 0)`);

/* E10. Statistiques et progression */
await h.tab('Programme'); await pg.getByRole('tab', { name: 'Historique' }).click(); await pg.waitForTimeout(250);
const types = await pg.locator('[data-type-stats] tr[data-type]').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-type')));
const bikeRow = await pg.locator('[data-type-stats] tr[data-type=bike]').innerText();
await pg.getByRole('tab', { name: 'Performances' }).click(); await pg.waitForTimeout(250); // V1.2.1 : Programme › Performances
await pg.getByRole('tab', { name: 'Force' }).click(); await pg.waitForTimeout(250);
const forceTxt = await pg.locator('.screen').innerText();
const R1 = await exportWeek('rc4-bilan-apres.json');
const lift = R1.json.progression?.lifts?.find((l) => /back squat/i.test(l.name));
ok('E10', 'Statistiques et progression', ['bike', 'strength', 'run'].every((t) => types.includes(t)) && types.includes('programmed') && /50 min/.test(bikeRow) && /Back squat/i.test(forceTxt) && lift && lift.bestE1RM >= 93,
  `(28 j par type : ${types.join(', ')} ; Vélo 50 min ; Back squat présent dans Force et dans la progression du bilan : 1RM estimé ${lift?.bestE1RM} kg)`);

/* E11. Readiness et charge */
const dayRow = (J, d) => J.crossAnalysis.daily.find((x) => x.date === d);
const load17 = [dayRow(R0.json, '2026-12-17')?.trainingLoad, dayRow(R1.json, '2026-12-17')?.trainingLoad];
const load18 = [dayRow(R0.json, TODAY)?.trainingLoad, dayRow(R1.json, TODAY)?.trainingLoad];
const rd = (J) => J.readiness?.days?.find((x) => x.date === TODAY)?.components?.find((c) => c.id === 'load');
const rdLoad0 = rd(R0.json), rdLoad1 = rd(R1.json);
const acute = (c) => c?.inputs?.find((i) => i.key === 'acuteLoad')?.value;
ok('E11', 'Intégration dans la Readiness', load17[1] - (load17[0] ?? 0) === 210 && load18[1] - (load18[0] ?? 0) === 50 * 6 + 35 * 5 && acute(rdLoad1) - acute(rdLoad0) === 210,
  `(charge du 17 : ${load17[0]} → ${load17[1]} (+30 min × RPE 7) ; du 18 : ${load18[0]} → ${load18[1]} (+50×6 +35×5) ; Readiness : charge aiguë (J-7 → J-1) ${acute(rdLoad0)} → ${acute(rdLoad1)}, soit +210 ; les séances du jour n’entrent pas dans la charge aiguë du jour)`);

/* E12. Adhérence */
const s0 = R0.json.summary, s1 = R1.json.summary;
const same = ['planned', 'completed', 'modified', 'skipped', 'missed', 'inProgress', 'upcoming'].every((k) => s0[k] === s1[k]);
ok('E12', 'Adhérence au programme non modifiée par les supplémentaires', same && s0.totals.adherencePct === s1.totals.adherencePct && s1.totals.realizedAdditional === 3 && s1.totals.realizedTotal === s1.totals.realizedProgrammed + 3,
  `(prévues ${s1.planned}, réalisées ${s1.totals.realizedProgrammed}, adhérence ${s1.totals.adherencePct} % avant et après ; +${s1.totals.realizedAdditional} supplémentaires ; « ${R1.md.match(/Bilan réel : ([^\n]+)/)?.[1]?.slice(0, 110)}… »)`);

/* E13. Export JSON conforme au schéma */
const valid = ajv.validate('weekly-report.schema.json', R1.json); const vErr = ajv.errors;
const valid0 = ajv.validate('weekly-report.schema.json', JSON.parse(readFileSync('examples/historique/exemple-bilan-complet-v1.5.json', 'utf8')));
const add = R1.json.additionalSessions || [];
const plannedIds = new Set((R1.json.results || []).map((r) => r.sessionId));
writeFileSync(join(shots, 'rc4-bilan-apres.md'), R1.md);
ok('E13', 'Export JSON valide contre le schéma (1.7 depuis la V1.2.1, rétrocompatible 1.5)', valid && valid0 && Number(R1.json.schemaVersion.split('.')[1]) >= 6 && add.length === 3 && add.every((a) => a.kind === 'extra' && !plannedIds.has(a.sessionId)) && /Entraînements supplémentaires/.test(R1.md) && /additionalSessions/.test(R1.json.coachInstruction),
  valid ? `(bilan 1.6 : ${add.length} additionalSessions, summary.additional + summary.totals ; l’exemple 1.5 reste valide avec le schéma 1.6 ; Markdown avec section dédiée)` : JSON.stringify(vErr).slice(0, 400));

/* E14. Sauvegarde / restauration */
await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200);
const dl = pg.waitForEvent('download'); await h.btn('Sauvegarde complète').click(); const d = await dl; const bp = join(shots, 'rc4-sauvegarde-test.json'); await d.saveAs(bp);
const bj = JSON.parse(readFileSync(bp, 'utf8')); const inBackup = (bj.data?.logs || bj.logs || []).filter((l) => l.kind === 'extra');
await pg.locator('input[type=file]').first().setInputFiles(join(process.cwd(), 'tests/fixtures/sauvegarde-v1.0-demo.json')); await pg.waitForSelector('text=Restaurer (remplace');
 await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn, [role=dialog] .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(800);
const gone = (await h.idb('logs')).filter((l) => l.kind === 'extra').length;
if (!(await pg.locator('input[type=file]').count())) { for (let i = 0; i < 3 && !(await pg.locator('.tabbar').count()); i++) await h.back(); await h.tab('Aujourd’hui'); await h.btn('Réglages et données').click(); await pg.waitForTimeout(200); }
await pg.locator('input[type=file]').first().setInputFiles(bp); await pg.waitForSelector('text=Restaurer (remplace');
 await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await h.btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn, [role=dialog] .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(800);
const back = (await h.idb('logs')).filter((l) => l.kind === 'extra');
rmSync(bp, { force: true });
ok('E14', 'Sauvegarde et restauration', inBackup.length === 4 && gone === 0 && back.length === 4 && JSON.stringify(back.map((l) => l.id).sort()) === JSON.stringify(inBackup.map((l) => l.id).sort()),
  '(4 supplémentaires dans la sauvegarde ; restauration d’une ancienne sauvegarde 1.0 (sans supplémentaires) puis de la nouvelle : 4 retrouvés à l’identique)');
for (let i = 0; i < 3 && !(await pg.locator('.tabbar').count()); i++) await h.back();

/* E15. Restrictions actives */
ok('E15', 'Restrictions actives visibles pendant la création et l’exécution', restrOnAdd > 0 && restrOnQuick > 0 && runRestr > 0,
  '(restriction de course de la démo affichée au choix du mode, dans la saisie rapide et dans le carnet en cours)');

/* E16. Aucun double comptage */
const t1 = s1.totals; const dbLogs = await h.idb('logs');
const wk3 = dbLogs.filter((l) => l.date >= R1.json.week.start && l.date <= R1.json.week.end && (l.status === 'completed' || l.status === 'modified'));
const durSum = wk3.reduce((a, l) => a + (typeof l.post?.durationMin === 'number' ? l.post.durationMin : 0), 0);
const sessions18 = dayRow(R1.json, TODAY)?.sessionsRealized;
ok('E16', 'Aucun double comptage', t1.realizedTotal === wk3.length && t1.durationMin === durSum && sessions18 === dbLogs.filter((l) => l.date === TODAY && (l.status === 'completed' || l.status === 'modified')).length && !(R1.json.results || []).some((r) => add.some((a) => a.sessionId === r.sessionId)),
  `(semaine 3 : ${t1.realizedTotal} réalisations uniques = ${t1.realizedProgrammed} programmées + ${t1.realizedAdditional} supplémentaires ; durée totale ${t1.durationMin} min = somme des enregistrements ; ${sessions18} séances le ${TODAY} dans les données croisées)`);

/* E17. Ergonomie mobile (iPhone SE avec un supplémentaire aujourd'hui) */
await ctx.close();
const small = []; let fitSE = '';
for (const [w, hh, st, sb] of [[375, 667, 20, 0], [430, 932, 59, 34]]) {
  ({ ctx, pg } = await persistent(prof, w, hh)); h = H(pg);
  // Zones de sécurité iOS simulées, comme dans e2e-rc2 (Chromium n'en a pas)
  await ctx.addInitScript(([st, sb]) => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `:root{--safe-t:${st}px !important;--safe-b:${sb}px !important}`; document.head.appendChild(s); }); }, [st, sb]);
  await pg.goto(URL0); await pg.waitForSelector('[data-plan]'); await pg.waitForTimeout(300);
  const m = await pg.evaluate(() => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); return { bar: r('.tabbar').top, week: r('[data-today-section=week] .week7')?.bottom, checkins: r('[data-today-section=checkins] .grid2')?.bottom, overflow: document.documentElement.scrollWidth > innerWidth + 1 }; });
  const tg = await pg.evaluate(() => [...document.querySelectorAll('[data-add-workout], [data-today-extras], .d7')].map((e) => { const r = e.getBoundingClientRect(); return { c: e.getAttribute('data-add-workout') !== null ? 'ajouter' : e.className.split(' ')[0], w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.h < 34 || x.w < 40));
  small.push(...tg.map((x) => `${w}px ${x.c} ${x.w}×${x.h}`));
  if (m.overflow) small.push(`${w}px débordement`);
  if (w === 375) fitSE = `semaine ${m.week <= m.bar ? 'visible' : 'coupée'}, check-ins ${m.checkins <= m.bar ? 'visibles' : `sous la ligne de flottaison (${Math.round(m.checkins - m.bar)} px)`}`;
  if (w === 375 && (m.week > m.bar || m.checkins > m.bar)) small.push(`SE : ${fitSE}`);
  if (w === 430 && m.checkins > m.bar) small.push('check-ins coupés sur Pro Max');
  await pg.screenshot({ path: join(shots, `rc4-aujourdhui-${w}x${hh}.png`) });
  if (w === 375) {
    await pg.locator('[data-plan] [data-add-workout]').click(); await pg.locator('[data-extra-mode=quick]').click(); await pg.waitForTimeout(200);
    if (await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) small.push('saisie rapide : débordement');
    const radios = await pg.getByRole('radio').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height).filter((x) => x < 34).length);
    if (radios) small.push(`${radios} types d’activité < 34 px`);
    await pg.screenshot({ path: join(shots, 'rc4-saisie-rapide-375x667.png'), fullPage: true });
    await h.back(); await h.tab('Programme'); await pg.getByRole('tab', { name: 'Historique' }).click(); await pg.waitForTimeout(200);
    if (await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) small.push('historique : débordement');
    await pg.screenshot({ path: join(shots, 'rc4-historique-375x667.png') });
  }
  await ctx.close();
}
ok('E17', 'Ergonomie mobile', !small.length, small.length ? `(${small.join(' ; ')})` : `(iPhone SE, zones de sécurité simulées : ${fitSE} ; zones tactiles ≥ 34 px ; aucun débordement ; Pro Max : premier écran complet)`);

/* E18. Non-régression de l'écran Aujourd'hui (la suite complète est exécutée par test-all) */
({ ctx, pg } = await persistent(prof)); h = H(pg);
await pg.goto(URL0); await pg.waitForSelector('[data-plan]');
const order = await pg.locator('[data-plan], [data-today-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-today-section') || 'plan'));
const early = await pg.getByRole('button', { name: /^Commencer plus tôt/ }).count();
const wc = await pg.locator('[data-week-count]').innerText();
ok('E18', 'Écran Aujourd’hui RC2/RC3 préservé avec des supplémentaires', order[0] === 'plan' && order[1] === 'week' && order.indexOf('checkins') > 1 && order[order.length - 1] !== 'plan' && early === 1 && /^\d+\/\d+ réalisées? · \+\d+ suppl\.$/.test(wc),
  `(ordre : ${order.join(' → ')} ; « Commencer plus tôt » conservé ; compteur « ${wc} »)`);
await ctx.close(); rmSync(prof, { recursive: true, force: true });

/* E5. Sans programme actif */
{
  const p2 = join(tmpdir(), `h27-rc4n-${Date.now()}`);
  ({ ctx, pg } = await persistent(p2)); h = H(pg);
  await pg.goto(URL0); await pg.waitForSelector('[data-plan=none]');
  await pg.locator('[data-plan=none] [data-add-workout]').click(); await pg.locator('[data-extra-mode=quick]').click();
  await fieldInput(pg, 'Nom').fill('Natation'); await pg.getByRole('radio', { name: 'Natation' }).click(); await fieldInput(pg, 'Durée réelle').fill('30');
  await h.btn('Enregistrer').click(); await pg.waitForTimeout(400); await h.back(); await h.tab('Aujourd’hui');
  const shown = await pg.locator('[data-plan=none] [data-extra-log]').count();
  const progs = (await h.idb('programs')).length; const l = (await h.idb('logs'))[0];
  await pg.locator('[data-plan=none] [data-add-workout]').click(); await pg.locator('[data-extra-mode=detailed]').click(); await pg.waitForTimeout(200);
  const detailedOk = await pg.locator('[data-extra-form=detailed]').count();
  await h.back();
  await pg.locator('[data-plan=none] [data-add-workout]').click(); await pg.locator('[data-extra-mode=duplicate]').click(); await pg.waitForTimeout(200);
  const histDup = await pg.locator('[data-dup-log]').count() + (await pg.locator('text=Aucune séance détaillée').count());
  await ctx.close(); rmSync(p2, { recursive: true, force: true });
  ok('E5', 'Sans programme actif', shown === 1 && progs === 0 && l?.kind === 'extra' && !l.context && detailedOk && histDup >= 1,
    '(aucun programme : « Natation 30 min » enregistrée et affichée dans Aujourd’hui ; séance détaillée et duplication accessibles ; aucun programme créé)');
}

ok('E0', 'Aucune requête externe, aucune erreur console', external.length === 0 && errs.length === 0, `(${external.length} requête(s) externe(s), ${errs.length} erreur(s))`);
console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'rc4-results.json'), JSON.stringify({ res, errs, external }, null, 2));
await browser.close(); srv.close();
process.exit(res.every((r) => r.pass) ? 0 : 1);
