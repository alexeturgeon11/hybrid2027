/**
 * Bilan hebdomadaire 1.9 (DEC-01 / DEC-03, 2026-12-20) : un seul bilan consolidé, avec ou sans programme d'entraînement.
 *   node scripts/build.mjs && node scripts/e2e-bilan19.mjs
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 * Horloge fixée au mercredi 6 janvier 2027 : semaine civile du lundi 4 au dimanche 10 janvier.
 * Chaque scénario part d'une application neuve (profil séparé). Données fictives uniquement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = process.argv[2] || join(process.cwd(), 'dist');
const BASE = '/hybrid2027/';
const tmpFiles = join(tmpdir(), `h27-b19-files-${Date.now()}`); mkdirSync(tmpFiles, { recursive: true });
const outDir = join(process.cwd(), 'test-results'); mkdirSync(outDir, { recursive: true });
const SFX = engineName === 'webkit' ? '-webkit' : '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5326;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(NEW, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const NOW = '2027-01-06T17:30:00Z'; const TODAY = '2027-01-06'; const MONDAY = '2027-01-04';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = []; const external = [];
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
ajv.addSchema(sc('program.schema.json'), 'program.schema.json');
ajv.addSchema(sc('weekly-report.schema.json'), 'wr19');
for (const v of ['1.5', '1.6', '1.7', '1.8', '1.9', '1.10', '1.11']) ajv.addSchema({ ...sc(`historique/weekly-report-${v}.schema.json`), $id: `wr${v}` }, `wr${v}`);
const valid = (doc, s = 'wr19') => { const r = ajv.validate(s, doc); return r ? '' : ajv.errorsText(ajv.errors).slice(0, 300); };
const file = (name, obj) => { const p = join(tmpFiles, name); writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return p; };
const menu = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));

let ctx, pg;
async function fresh(name) {
  if (ctx) await ctx.close();
  ctx = await engine.launchPersistentContext(join(tmpdir(), `h27-b19-${name}-${Date.now()}`), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
  await ctx.clock.setFixedTime(new Date(NOW));
  pg = ctx.pages()[0] || await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
  pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  await pg.goto(URL0); await pg.waitForSelector('.tabbar');
}
const tab = async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await pg.waitForTimeout(250); };
const sub = async (n) => { await pg.getByRole('tab', { name: n, exact: true }).first().click(); await pg.waitForTimeout(200); };
const btn = (n) => pg.getByRole('button', { name: n }).first();
const fieldInput = (label) => pg.locator('.field', { has: pg.locator('label', { hasText: label }) }).first().locator('input, textarea').first();
const scaleSet = async (label, v) => { await pg.locator('.field', { hasText: label }).first().locator('.scale button', { hasText: new RegExp(`^${v}$`) }).click(); };
const dl = async (name) => { const d = pg.waitForEvent('download', { timeout: 10000 }); await pg.getByRole('button', { name, exact: true }).click(); const x = await d; const p = join(tmpFiles, `${Date.now()}-${x.suggestedFilename()}`); await x.saveAs(p); return { text: readFileSync(p, 'utf8'), name: x.suggestedFilename() }; };
/** Exporte le bilan affiché dans Coaching (JSON + Markdown), puis revient. */
async function exportReport(tag) {
  await tab('Coaching');
  const cal = await pg.locator('[data-export-calendar]').count();
  if (cal) await pg.locator('[data-export-calendar]').click(); else await btn(/EXPORTER MON BILAN/).click();
  await pg.getByRole('button', { name: 'JSON', exact: true }).waitFor();
  const j = await dl('JSON'); const md = await dl('Markdown');
  const doc = JSON.parse(j.text);
  writeFileSync(join(outDir, `bilan19-${tag}${SFX}.json`), j.text); writeFileSync(join(outDir, `bilan19-${tag}${SFX}.md`), md.text);
  await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.waitForTimeout(200);
  return { doc, md: md.text, name: j.name };
}
const st = (d) => `${d.modules?.training?.status}|${d.modules?.wellness?.status}|${d.modules?.nutrition?.status}`;
const noFakeProgram = (d) => d.program === null && d.week.basis === 'calendar' && d.week.number === null && d.summary.planned === null && d.summary.totals.adherencePct === null && d.summary.totals.realizedProgrammed === null && d.modifications === null && d.expectedResponse === null && !('plannedSessions' in d) && !('nextWeek' in d) && !('results' in d) && d.notApplicable.includes('summary.totals.adherencePct');
async function quickWorkout() {
  await tab('Aujourd’hui'); await pg.locator('[data-plan] [data-add-workout]').click(); await pg.waitForSelector('[data-extra-mode]'); await pg.locator('[data-extra-mode=quick]').click();
  await fieldInput('Nom').fill('Vélo du soir'); await pg.getByRole('radio', { name: 'Vélo' }).click(); await fieldInput('Durée réelle').fill('45'); await scaleSet('RPE réel', 6);
  await btn('Enregistrer').click(); await pg.waitForTimeout(500);
}
async function checkin() {
  await tab('Wellness'); await sub('Aujourd’hui');
  await pg.locator('.card .seg button').filter({ hasText: /^Matin/ }).click();
  await pg.locator('input[aria-label="Heures de sommeil"]').fill('7'); await pg.locator('input[aria-label="Minutes de sommeil"]').fill('15'); await pg.waitForTimeout(900);
}
async function describedMeal() {
  await tab('Nutrition'); await sub('Journal');
  await pg.locator('[data-add-meal]').first().click(); await pg.locator('[data-add-choice="describe"]').click(); await pg.waitForSelector('[data-spontaneous]');
  await pg.locator('[data-spont-description]').fill('Bol de riz, poulet et brocoli (exemple fictif)'); await pg.locator('[data-save-spontaneous]').click(); await pg.waitForTimeout(400);
}
async function importMenu() {
  await tab('Nutrition'); await pg.getByRole('button', { name: /Importer (mon|un) menu/ }).first().click(); await pg.waitForSelector('[data-import-nutrition]');
  await pg.locator('[data-import-nutrition] input[type=file]').setInputFiles(file('menu.json', menu)); await pg.waitForSelector('[data-import-preview]');
  await pg.locator('[data-confirm-import]').click(); await pg.waitForSelector('[data-menu-plan]');
}

/* B1. Semaine sans aucune donnée, sans programme */
await fresh('vide'); await tab('Coaching');
const cal1 = await pg.locator('[data-calendar-review]').getAttribute('data-calendar-review').catch(() => null);
const r1 = await exportReport('vide'); const d1 = r1.doc;
ok('B1', 'Semaine sans données, sans programme : bilan généré, aucun programme fictif, modules « noData »', cal1 === MONDAY && d1.schemaVersion === '1.12' && !valid(d1) && noFakeProgram(d1) && d1.week.start === MONDAY && d1.week.end === '2027-01-10' && st(d1) === 'noData|noData|noData' && d1.summary.totals.realizedAdditional === 0 && !('nutrition' in d1) && /aucun programme actif/.test(r1.md) && !/Adhérence/.test(r1.md) && /^hybrid2027-bilan-semaine-2027-01-04/.test(r1.name),
  `${valid(d1)} (${st(d1)} ; ${r1.name})`);

/* B2. Wellness uniquement */
await fresh('wellness'); await checkin();
const d2 = (await exportReport('wellness')).doc; const day2 = (d2.recovery?.daily || []).find((x) => x.date === TODAY);
ok('B2', 'Wellness uniquement : check-in exporté, Training et Nutrition « noData », adhérence non applicable', !valid(d2) && noFakeProgram(d2) && st(d2) === 'noData|data|noData' && d2.modules.wellness.daysLogged === 1 && day2?.sleepHours === 7.25 && d2.summary.totals.realizedTotal === 0, `${valid(d2)} (${st(d2)})`);

/* B3. Entraînements spontanés uniquement */
await fresh('spontane'); await quickWorkout();
const d3 = (await exportReport('spontane')).doc;
ok('B3', 'Entraînement spontané sans programme : compté (1), jamais dans une adhérence', !valid(d3) && noFakeProgram(d3) && st(d3) === 'data|noData|noData' && d3.modules.training.program === 'none' && d3.modules.training.spontaneousSessions === 1 && d3.summary.totals.realizedAdditional === 1 && d3.summary.additional.durationMin === 45 && d3.additionalSessions?.[0]?.name === 'Vélo du soir', `${valid(d3)} (${st(d3)})`);

/* B4. Nutrition uniquement, sans menu ; accès par le raccourci de Nutrition */
await fresh('nutrition'); await describedMeal();
await tab('Nutrition'); await sub('Journal'); await pg.locator('[data-week-report-link]').click(); await pg.waitForTimeout(300);
const viaLink = await pg.locator('[data-calendar-review]').count();
const d4 = (await exportReport('nutrition')).doc; const meals4 = d4.nutrition?.meals || []; const kcal4 = meals4[0]?.consumed?.kcal;
ok('B4', 'Nutrition uniquement, sans menu : repas exporté (valeurs inconnues à null), accessible depuis Nutrition', viaLink === 1 && !valid(d4) && noFakeProgram(d4) && st(d4) === 'noData|noData|data' && d4.modules.nutrition.menu === false && d4.modules.nutrition.mealsLogged === 1 && meals4.length === 1 && kcal4?.value === null && kcal4?.unknownItems === 1, `${valid(d4)} (${st(d4)} ; ${meals4.length} repas ; raccourci ${viaLink ? 'OK' : 'absent'})`);

/* B5. Combiné sans programme : Wellness + entraînement + menu + repas + contraintes ; puis semaine précédente sans données */
await fresh('combine'); await checkin(); await quickWorkout(); await importMenu(); await describedMeal();
await tab('Coaching'); await pg.locator('textarea').first().fill('Voyage jeudi (exemple fictif)'); await pg.waitForTimeout(300);
const r5 = await exportReport('combine'); const d5 = r5.doc;
ok('B5', 'Combiné sans programme : trois modules « data », menu présent, contraintes transmises, Markdown cohérent', !valid(d5) && noFakeProgram(d5) && st(d5) === 'data|data|data' && d5.modules.nutrition.menu === true && d5.constraintsNextWeek === 'Voyage jeudi (exemple fictif)' && (d5.nutrition?.days || []).length === 7 && /Vélo du soir/.test(r5.md) && /## Nutrition|Nutrition/.test(r5.md), `${valid(d5)} (${st(d5)})`);
await tab('Coaching'); await pg.getByRole('button', { name: 'Semaine précédente' }).click(); await pg.waitForTimeout(200);
const d5b = (await exportReport('combine-semaine-precedente')).doc;
ok('B6', 'Semaine précédente sans données (alors que d’autres semaines en ont) : « noData » partout, zéros réels distincts des inconnus', !valid(d5b) && d5b.week.start === '2026-12-28' && st(d5b) === 'noData|noData|noData' && d5b.summary.totals.realizedAdditional === 0 && d5b.summary.totals.durationMin === null && d5b.recovery?.averages?.sleepHours === null, `${valid(d5b)} (${st(d5b)} ; 0 entraînement = zéro réel, durée = null)`);

/* B7. Avec un programme actif (non-régression) + entraînement spontané + Wellness */
await fresh('programme');
await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(400);
await tab('Aujourd’hui'); await checkin();
const d7 = (await exportReport('programme')).doc;
ok('B7', 'Programme actif : bilan 1.9 avec programme, séances et adhérence comme avant, notApplicable vide, modules renseignés', !valid(d7) && d7.program && d7.program.id && d7.week.basis === 'program' && Number.isInteger(d7.week.number) && Number.isInteger(d7.summary.planned) && Array.isArray(d7.modifications) && d7.notApplicable.length === 0 && d7.modules.training.program === 'active' && d7.modules.wellness.status === 'data' && !!d7.expectedResponse && Array.isArray(d7.plannedSessions), `${valid(d7)} (${st(d7)} ; S${d7.week?.number}, ${d7.summary?.planned} séance(s) prévue(s))`);

/* B8. Compatibilité des contrats */
const ex = (f) => JSON.parse(readFileSync('examples/' + f, 'utf8'));
const olds = [['historique/exemple-bilan-complet-v1.5.json', 'wr1.5'], ['exemple-bilan-v1.6-supplementaires.json', 'wr1.6'], ['exemple-bilan-v1.7-nutrition.json', 'wr1.7'], ['exemple-bilan-v1.8-analyses.json', 'wr1.8'], ['exemple-bilan-v1.9-sans-programme.json', 'wr1.9']];
const oldOk = olds.every(([f]) => !valid(ex(f))) && olds.every(([f, s]) => !valid(ex(f), s));
const d7as18 = valid(d7, 'wr1.8') || valid(d7, 'wr1.9') || valid(d5, 'wr1.9') || valid(d1, 'wr1.9');
ok('B8', 'Compatibilité : bilans 1.5 à 1.9 valides avec le schéma courant et leur schéma figé ; un bilan courant reste lisible selon les schémas 1.8 (avec programme) et 1.9', oldOk && !d7as18, d7as18 || '(5 versions antérieures)');

ok('B9', 'Aucune donnée transmise à l’extérieur, aucune erreur JavaScript', external.length === 0 && errs.length === 0, `(${external.length} requête(s) externe(s) ; ${errs.slice(0, 2).join(' | ')})`);

await ctx.close(); srv.close();
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Bilan 1.9 » réussis (${engineName})`);
process.exit(failed ? 1 : 0);
