/**
 * Tests de la V1.2.6 — Hydratation et suppléments (14 critères du mandat, migrations v9 → v10 et v5 → v10).
 *   node scripts/build.mjs && node scripts/e2e-v126.mjs <build 1.2.5-rc.2> <build 1.1.5>
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/. Horloge simulée. Données FICTIVES seulement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = join(process.cwd(), 'dist'); let root = NEW;
const [OLD9, OLD5] = process.argv.slice(2);
const BASE = '/hybrid2027/'; const PORT = Number(process.env.V126_PORT) || 5338;
const SFX = engineName === 'webkit' ? '-webkit' : '';
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const tmp = join(tmpdir(), `h27-v126-${Date.now()}`); mkdirSync(tmp, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = [], external = [];
const clock = (d, h, m = 0, tz = '-05:00') => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${tz}`);
const T = '2027-01-06', Y = '2027-01-05';
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
ajv.addSchema(sc('program.schema.json'), 'program.schema.json'); ajv.addSchema(sc('weekly-report.schema.json'), 'wr'); ajv.addSchema({ ...sc('historique/weekly-report-1.9.schema.json'), $id: 'wr1.9' }, 'wr1.9');
const invalid = (d) => ['wr', 'wr1.9'].map((s) => (ajv.validate(s, d) ? '' : ajv.errorsText(ajv.errors))).join('').slice(0, 300);

const HOOK = () => {
  window.__FORCE_SW__ = true;
  const open = indexedDB.open.bind(indexedDB); window.__conns = [];
  indexedDB.open = (...a) => { const r = open(...a); r.addEventListener('success', () => window.__conns.push(r.result)); return r; };
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (...a) { if (window.__failIDB) throw new DOMException('Panne simulée', 'QuotaExceededError'); return tx.apply(this, a); };
};
let ctx, pg;
async function start(profile, now = clock(T, 14)) {
  ctx = await engine.launchPersistentContext(join(tmp, profile), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
  await ctx.addInitScript(HOOK); await ctx.clock.setFixedTime(now);
  pg = ctx.pages()[0] || await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(200);
}
const wait = (ms = 200) => pg.waitForTimeout(ms);
const tab = async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await wait(); };
const today = () => tab('Aujourd’hui');
const settings = async () => { await today(); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.waitForSelector('[data-settings-section=supplements]'); };
const idb = (store) => pg.evaluate((s) => new Promise((ok) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains(s)) { d.close(); ok([]); return; } const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { ok(q.result); d.close(); }; }; }), store);
const meta = () => pg.evaluate(() => new Promise((ok) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { ok({ v: r.result.version, stores: [...r.result.objectStoreNames] }); r.result.close(); }; }));
const shown = () => pg.locator('[data-water-ml]').getAttribute('data-water-ml');
const water = async (d) => (await idb('hydrationLogs')).filter((l) => l.date === d);
const sum = (l) => l.reduce((a, x) => a + x.ml, 0);
const closeSheet = async () => { await pg.locator('.sheet').last().getByRole('button', { name: 'Fermer' }).first().click(); await wait(); };
/** Touchers dans la même tâche : plus rapide qu'un doigt, l'écran n'a pas le temps de se redessiner. */
const taps = (sel, n) => pg.locator(sel).evaluate((e, k) => { for (let i = 0; i < k; i++) e.click(); }, n);
const newSupp = async (name, q, u) => { await pg.locator('[data-supp-new]').click(); const s = pg.locator('[data-supp-sheet]'); await s.locator('input').nth(0).fill(name); if (q) await s.locator('input').nth(1).fill(q); if (u) await s.getByRole('button', { name: u, exact: true }).click(); await s.locator('[data-supp-save]').click(); await s.waitFor({ state: 'detached' }); await wait(100); };
const checked = (id) => pg.locator(`[data-supp-row="${id}"]`).getAttribute('aria-checked');
const dl = async (loc) => { const d = pg.waitForEvent('download', { timeout: 10000 }); await loc.click(); const x = await d; const p = join(tmp, `${Date.now()}-${x.suggestedFilename()}`); await x.saveAs(p); return { p, text: readFileSync(p, 'utf8') }; };

await start('p');
/* H1 */
const pills = await pg.locator('[data-water-add]').evaluateAll((e) => e.map((x) => x.getAttribute('data-water-add')).join());
const none = await shown(); const cardToday = await pg.locator('[data-supplements]').count(); const linkToday = await pg.locator('[data-supp-setup]').count();
await tab('Nutrition'); const linkJ = await pg.locator('[data-supp-setup]').count(); await today();
ok('H1', 'Premier affichage : « Non renseigné », 250/500/750 ml ; aucune carte Suppléments sans routine, lien dans le Journal', none === 'none' && pills === '250,500,750' && cardToday + linkToday === 0 && linkJ === 1 && (await idb('hydrationLogs')).length === 0);
/* H2 */
await pg.locator('[data-water-add="250"]').click(); await wait();
const w2 = await water(T);
ok('H2', 'Un toucher = un ajout enregistré, total à jour', w2.length === 1 && w2[0].ml === 250 && w2[0].at === '14:00' && await shown() === '250');
/* H3 */
await taps('[data-water-add="500"]', 10); await wait(500); const w3 = await water(T);
ok('H3', 'Dix touchers très rapides : dix enregistrements, total exact', w3.length === 11 && sum(w3) === 5250 && await shown() === '5250' && new Set(w3.map((l) => l.seq)).size === 11, `(${await shown()} ml)`);
/* H4 */
await taps('[data-water-undo]', 9); await wait(500); const a4 = await shown();
await pg.locator('[data-water-undo]').click(); await wait(); const b4 = await shown(); await pg.locator('.toast-act').click(); await wait(); const c4 = await shown();
await pg.locator('[data-water-open]').click(); await pg.locator('[data-water-edit]').first().click(); await pg.locator('[data-water-edit-input]').fill('300'); await pg.locator('[data-water-edit-save]').click(); await wait(); const d4 = await shown();
const cust = pg.locator('[data-water-custom] input'); const save = pg.locator('[data-water-custom-save]');
const bad = []; for (const v of ['-5', '1.5', '5001']) { await cust.fill(v); bad.push(await save.isDisabled() && await pg.locator('[data-water-invalid]').count() === 1); }
await cust.fill('330'); await save.click(); await wait(); const e4 = await shown(); await pg.screenshot({ path: join(shots, `v126-feuille${SFX}.png`) });
await pg.locator('[data-water-delete]').last().click(); await wait(); const f4 = await shown(); await closeSheet();
ok('H4', 'Annuler le dernier ajout, rétablir, corriger, quantité libre, supprimer ; valeurs invalides refusées', a4 === '750' && b4 === '250' && c4 === '750' && d4 === '800' && e4 === '1130' && f4 === '800' && bad.every(Boolean), `(${[a4, b4, c4, d4, e4, f4].join(' → ')})`);
/* H5 journées passées, zéro réel */
await tab('Nutrition'); await pg.getByRole('button', { name: 'Jour précédent' }).click(); await wait(); const y0 = await shown();
await pg.locator('[data-water-other]').click(); await cust.fill('0'); await save.click(); await wait(); const y1 = await shown(); await closeSheet();
await pg.locator('[data-water-undo]').click(); await wait(); const y2 = await shown();
await pg.getByRole('button', { name: 'Jour précédent' }).click(); await wait(); await pg.locator('[data-water-add="750"]').click(); await wait();
await pg.getByRole('button', { name: 'Jour suivant' }).click(); await wait(100); await pg.locator('[data-water-other]').click(); await cust.fill('0'); await save.click(); await wait(); await closeSheet();
await pg.getByRole('button', { name: 'Jour suivant' }).click(); await wait(100); await pg.getByRole('button', { name: 'Jour suivant' }).click(); await wait(100); const future = await pg.locator('[data-journal-intake]').count();
ok('H5', 'Journées passées modifiables ; 0 ml = zéro réel, distinct de « non renseigné » ; jour à venir non modifiable', y0 === 'none' && y1 === '0' && y2 === 'none' && (await water('2027-01-04'))[0]?.ml === 750 && (await water(Y))[0]?.ml === 0 && !('at' in (await water(Y))[0]) && future === 0);
/* H6 quantités rapides */
await settings(); const qf = pg.locator('[data-quick-fields] input'); await qf.nth(0).fill('0'); await pg.locator('[data-quick-save]').click(); await wait(); const refused = await pg.locator('[data-quick-error]').count();
await qf.nth(0).fill('200'); await qf.nth(2).fill('1000'); await pg.locator('[data-quick-save]').click(); await wait(); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait();
const list = () => pg.locator('[data-water-add]').evaluateAll((e) => e.map((x) => x.getAttribute('data-water-add')).join());
const q1 = await list(); await tab('Nutrition'); const q2 = await list();
ok('H6', 'Quantités rapides personnalisées aux deux endroits, conservées après rechargement ; valeur invalide refusée', refused === 1 && q1 === '200,500,1000' && q2 === q1);
/* H7 routine et prises */
await tab('Nutrition'); await pg.locator('[data-supp-setup]').click(); await pg.waitForSelector('[data-supp-new]');
await newSupp('Supplément fictif A', '2', 'capsule'); await newSupp('Supplément fictif au nom particulièrement long B', '5', 'g'); await newSupp('Supplément fictif C');
const defs = (await idb('supplements')).sort((a, b) => a.order - b.order); const [A, B, C] = defs.map((d) => d.id);
await today(); const rows7 = await pg.locator('[data-supp-row]').count(); const text7 = await pg.locator('[data-supplements]').innerText();
await pg.locator(`[data-supp-row="${A}"]`).click(); await wait(); const on = await checked(A); const l7 = await idb('supplementLogs');
await pg.locator(`[data-supp-row="${A}"]`).click(); await wait(); const off = await checked(A); const n7 = (await idb('supplementLogs')).length; await pg.locator('.toast-act').click(); await wait(); const back7 = await idb('supplementLogs');
await taps(`[data-supp-row="${B}"]`, 3); await wait(400); const three = await checked(B);
ok('H7', 'Routine configurée une fois ; un toucher confirme, un deuxième annule, l’original peut être rétabli ; touchers rapides sans doublon', rows7 === 3 && /2 capsules/.test(text7) && /5 g/.test(text7) && on === 'true' && l7.length === 1 && l7[0].name === 'Supplément fictif A' && l7[0].quantity === 2 && off === 'false' && n7 === 0 && JSON.stringify(back7) === JSON.stringify(l7) && three === 'true' && (await idb('supplementLogs')).length === 2);
/* H8 synchronisation */
await tab('Nutrition'); const j8 = [await shown(), await checked(A), await checked(C)]; await pg.locator(`[data-supp-row="${C}"]`).click(); await pg.locator('[data-water-add="200"]').click(); await wait(); await today();
ok('H8', 'Aujourd’hui et Journal : mêmes données, dans les deux sens', j8.join() === '800,true,false' && await shown() === '1000' && await checked(C) === 'true');
/* H9 historique */
await tab('Nutrition'); await pg.getByRole('button', { name: 'Jour précédent' }).click(); await wait(); await pg.locator(`[data-supp-row="${A}"]`).click(); await wait();
const hist = JSON.stringify(await idb('supplementLogs'));
await settings(); await pg.getByRole('button', { name: 'Modifier Supplément fictif A', exact: true }).click(); const sh = pg.locator('[data-supp-sheet]'); await sh.locator('input').nth(0).fill('Supplément fictif renommé'); await sh.locator('input').nth(1).fill('4'); await sh.locator('[data-supp-save]').click(); await wait(300);
await pg.getByRole('button', { name: 'Descendre Supplément fictif renommé' }).click(); await wait(); await pg.getByRole('button', { name: 'Archiver Supplément fictif C' }).click(); await wait();
await pg.locator('[data-settings-title=supplements]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v126-reglages${SFX}.png`) });
const same = JSON.stringify(await idb('supplementLogs')) === hist;
await tab('Nutrition'); const t9 = await pg.locator('[data-supplements]').innerText(); await pg.getByRole('button', { name: 'Jour précédent' }).click(); await wait(); const y9 = await pg.locator('[data-supplements]').innerText();
await pg.getByRole('button', { name: 'Jour précédent' }).click(); await wait(); const z9 = await pg.locator('[data-supplements]').innerText(); const order9 = await pg.locator('[data-supp-row]').evaluateAll((e) => e.map((x) => x.getAttribute('data-supp-row')).join());
ok('H9', 'Modifier, réordonner et archiver : prises passées identiques octet pour octet', same && /Supplément fictif A/.test(t9) && /Supplément fictif C/.test(t9) && /Supplément fictif A[\s\S]*2 capsules/.test(y9) && !/fictif C/.test(y9) && /renommé[\s\S]*4 capsules/.test(z9) && !/fictif C/.test(z9) && order9 === `${B},${A}`);
/* H10 minuit et changement d'heure */
await today(); await ctx.clock.setFixedTime(clock(T, 23, 59)); await pg.locator('[data-water-add="500"]').click(); await wait(); const late = await shown();
await ctx.clock.setFixedTime(clock('2027-01-07', 0, 1)); await pg.locator('[data-water-add="200"]').click(); await wait(); const direct = await water('2027-01-07');
await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await wait(); const newDay = [await pg.locator('[data-hydration]').getAttribute('data-hydration'), await shown(), await checked(B)]; const eve = await water(T);
await tab('Nutrition'); await pg.getByRole('button', { name: 'Jour précédent' }).click(); await wait(); const kept = await shown();
await ctx.clock.setFixedTime(clock('2027-03-14', 23, 30, '-04:00')); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(); await pg.locator('[data-water-add="200"]').click(); await wait(); const dst = await water('2027-03-14');
await ctx.clock.setFixedTime(clock('2027-03-15', 0, 10, '-04:00')); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(); const dst2 = await shown();
ok('H10', 'Nouvelle journée selon la date locale, app restée ouverte comprise ; veille intacte ; changement d’heure sans décalage', late === '1500' && direct.length === 1 && direct[0].ml === 200 && newDay.join() === '2027-01-07,200,false' && sum(eve) === 1500 && kept === '1500' && dst.length === 1 && dst2 === 'none', `(${T} : ${sum(eve)} ml ; 2027-01-07 : ${newDay[1]} ml)`);
/* H11 pannes */
await ctx.clock.setFixedTime(clock(T, 15)); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait();
await pg.evaluate(() => { for (const c of window.__conns) c.close(); }); await pg.locator('[data-water-add="200"]').click(); await wait(500); const re = await shown();
const n11 = (await idb('hydrationLogs')).length; const s11 = JSON.stringify(await idb('supplementLogs'));
await pg.evaluate(() => { window.__failIDB = true; }); await pg.locator('[data-water-add="500"]').click(); await wait(); await pg.locator('[data-water-add="200"]').click(); await wait(); await pg.locator(`[data-supp-row="${A}"]`).click(); await wait(300);
const fail = { ml: await shown(), a: await checked(A), msg: await pg.locator('[data-hydration] [data-intake-error]').innerText(), n: await pg.locator('[data-intake-error]').count() };
await pg.locator('[data-today-section=intake]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v126-echec${SFX}.png`) });
await pg.locator('[data-hydration] [data-intake-retry]').click(); await wait(300); const still = await pg.locator('[data-hydration] [data-intake-error]').getAttribute('data-intake-error');
await pg.evaluate(() => { window.__failIDB = false; }); const nFail = (await idb('hydrationLogs')).length; const sFail = JSON.stringify(await idb('supplementLogs'));
await pg.locator('[data-hydration] [data-intake-retry]').click(); await pg.locator('[data-supplements] [data-intake-retry]').click(); await wait(500);
const after = { ml: await shown(), a: await checked(A), n: (await idb('hydrationLogs')).length, err: await pg.locator('[data-intake-error]').count() };
await pg.locator(`[data-supp-row="${A}"]`).click(); await wait();
await pg.locator('[data-water-other]').click(); await cust.fill('330'); await pg.evaluate(() => { window.__failIDB = true; }); await save.click(); await wait(300); const keep = [await cust.inputValue(), await pg.locator('[data-water-sheet-error]').count()]; await pg.evaluate(() => { window.__failIDB = false; }); await save.click(); await wait(300); const n330 = (await idb('hydrationLogs')).filter((l) => l.ml === 330).length; await closeSheet();
ok('H11', 'Connexion fermée : reprise transparente. Échec : rien ne change à l’écran, saisies gardées, « Réessayer » sans doublon', re === '1700' && fail.ml === '1700' && fail.a === 'true' && fail.n === 2 && /500 ml, 200 ml/.test(fail.msg) && still === '2' && nFail === n11 && sFail === s11 && after.ml === '2400' && after.n === n11 + 2 && after.a === 'false' && after.err === 0 && keep.join() === '330,1' && n330 === 1, `(« ${fail.msg.split('\n')[0]} »)`);
/* H12 fermeture complète */
const all = async () => JSON.stringify([await idb('hydrationLogs'), await idb('supplements'), await idb('supplementLogs'), (await idb('kv')).find((k) => k.key === 'settings').value.hydration]);
const s12 = await all(); await ctx.close(); await start('p', clock(T, 16)); const v12 = await shown();
ok('H12', 'Fermeture complète puis réouverture : tout est conservé', await all() === s12 && v12 === '2730' && await checked(A) === 'true' && await checked(B) === 'true');
/* H13 bilan */
const report = async () => { await tab('Coaching'); const cal = pg.locator('[data-export-calendar]'); if (await cal.count()) await cal.click(); else await pg.getByRole('button', { name: /EXPORTER MON BILAN/ }).click(); await pg.getByRole('button', { name: 'JSON', exact: true }).waitFor(); };
const files = async () => ({ j: JSON.parse((await dl(pg.getByRole('button', { name: 'JSON', exact: true }))).text), md: (await dl(pg.getByRole('button', { name: 'Markdown', exact: true }))).text });
await tab('Coaching'); const line = await pg.locator('[data-coaching-intake]').innerText().catch(() => ''); await pg.locator('[data-coaching-intake]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v126-coaching${SFX}.png`) });
await report(); const r = await files(); const opt = (t) => pg.locator('label.list-item', { hasText: t }).locator('input');
const both = [await opt('Hydratation').isChecked(), await opt('Suppléments').isChecked()];
await opt('Suppléments').uncheck(); await wait(); const r2 = await files(); await opt('Hydratation').uncheck(); await wait(); const r3 = await files();
await pg.getByRole('button', { name: 'Retour' }).first().click(); await report(); const memo = [await opt('Hydratation').isChecked(), await opt('Suppléments').isChecked()]; await opt('Suppléments').check(); await opt('Hydratation').check(); await wait();
const day = (d) => r.j.hydration.days.find((x) => x.date === d); const sd = (d) => r.j.supplements.days.find((x) => x.date === d).confirmed;
const avg = Math.round((750 + 0 + 2730 + 200) / 4);
ok('H13', 'Bilan (depuis la 1.10) : absence ≠ zéro, moyenne des journées documentées, prises telles que confirmées ; valide selon le schéma actuel et le 1.9', !invalid(r.j) && r.j.schemaVersion === '1.12' && day('2027-01-04').totalMl === 750 && day(Y).totalMl === 0 && day(Y).documented && day(T).totalMl === 2730 && day(T).inProgress && day('2027-01-08').totalMl === null && !day('2027-01-08').documented && r.j.hydration.summary.daysDocumented === 4 && r.j.hydration.summary.averageMlDocumentedDays === avg
  && sd(Y)[0].name === 'Supplément fictif A' && sd(Y)[0].quantity === 2 && sd('2027-01-04').length === 0 && r.j.modules.nutrition.status === 'noData' && r.j.modules.nutrition.hydration.status === 'data' && /## Hydratation/.test(r.md) && /## Suppléments/.test(r.md) && /non renseigné/.test(r.md) && new RegExp(`${avg}`).test(line), `${invalid(r.j)}(moyenne ${r.j.hydration?.summary.averageMlDocumentedDays} ml sur ${r.j.hydration?.summary.daysDocumented} jours)`);
ok('H14', 'Export : les deux options sont cochées par défaut, s’excluent séparément et le choix est mémorisé', both.every(Boolean) && !('supplements' in r2.j) && 'hydration' in r2.j && !/Supplément fictif/.test(JSON.stringify(r2.j) + r2.md) && r2.j.modules.nutrition.supplements.status === 'excluded' && !('hydration' in r3.j) && r3.j.modules.nutrition.hydration.status === 'excluded' && !/## Hydratation/.test(r3.md) && !invalid(r3.j) && memo.every((x) => !x));
/* H15 sauvegarde */
await settings(); const bk = await dl(pg.getByRole('button', { name: 'Sauvegarde complète (JSON)' })); const bj = JSON.parse(bk.text); const s15 = await all();
const restore = async (p) => { await settings(); await pg.locator('input[type=file]').setInputFiles(p); await pg.getByRole('button', { name: /^Restaurer \(remplace/ }).waitFor(); const w = await pg.locator('[data-restore-warnings]').innerText().catch(() => ''); await pg.getByRole('button', { name: /^Restaurer \(remplace/ }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Restaurer', exact: true }).click(); await pg.waitForSelector('.tabbar'); await wait(400); return w; };
const old = JSON.parse(bk.text); old.schemaVersion = '1.4'; for (const k of ['hydrationLogs', 'supplements', 'supplementLogs']) delete old.data[k]; delete old.data.settings.hydration; const op = join(tmp, 'ancienne-1.4.json'); writeFileSync(op, JSON.stringify(old));
const warn = await restore(op); const empty = [await shown(), await pg.locator('[data-supplements]').count(), await list()].join(); const np = join(tmp, 'actuelle-1.5.json'); writeFileSync(np, bk.text); const warn2 = await restore(np);
ok('H15', 'Sauvegarde 1.5 restaurée à l’identique ; une 1.4 est acceptée, avec avertissement avant d’effacer l’eau et les suppléments', bj.schemaVersion === '1.5' && /ni hydratation ni suppléments/.test(warn) && empty === 'none,0,250,500,750' && !/ni hydratation/.test(warn2) && await all() === s15);
/* H16 tailles */
const views = {};
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932]]) {
  await pg.setViewportSize({ width: w, height: h }); await today(); const measure = () => pg.evaluate(() => {
    const over = document.documentElement.scrollWidth - document.documentElement.clientWidth; const cards = [...document.querySelectorAll('.intake')]; let out = 0, small = 0, icon = 0;
    for (const c of cards) { const R = c.getBoundingClientRect(); for (const e of c.querySelectorAll('button, span, b')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > R.right + 1 || r.left < R.left - 1)) out++; } for (const e of c.querySelectorAll('button')) { const r = e.getBoundingClientRect(); if (r.height < 43.5) small++; if (e.scrollWidth > e.clientWidth + 1) out++; } for (const s of c.querySelectorAll('svg')) icon = Math.max(icon, s.getBoundingClientRect().width); }
    return { over, out, small, icon, n: cards.length };
  });
  const a = await measure(); await pg.evaluate(() => document.querySelector('[data-today-section=intake]').scrollIntoView({ block: 'center' })); await pg.screenshot({ path: join(shots, `v126-aujourdhui-${w}${SFX}.png`) });
  await tab('Nutrition'); const b = await measure(); await pg.evaluate(() => document.querySelector('[data-journal-intake]').scrollIntoView({ block: 'center' })); await pg.screenshot({ path: join(shots, `v126-journal-${w}${SFX}.png`) });
  await settings(); const c = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); views[w] = [a, b, c];
}
await pg.setViewportSize({ width: 390, height: 844 }); await today();
const order = await pg.locator('[data-plan], [data-today-section]').evaluateAll((e) => e.map((x) => x.getAttribute('data-today-section') || 'plan')); const tabs = await pg.locator('.tabbar button').count();
ok('H16', 'iPhone 320, 375, 390 et 430 px : aucun débordement, zones tactiles de 44 px ; plan de match inchangé, cinq onglets', Object.values(views).every(([a, b, c]) => [a, b].every((x) => x.over <= 0 && !x.out && !x.small && x.icon <= 24 && x.n === 2) && c <= 0) && order.slice(0, 2).join() === 'plan,checkins' && order.indexOf('intake') > order.indexOf('checkins') && tabs === 5, `(${order.slice(0, 4).join(' → ')})`);
/* H17 hors ligne */
await pg.evaluate(() => Promise.race([navigator.serviceWorker?.ready, new Promise((r) => setTimeout(r, 8000))]).then(() => true)); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(500);
await ctx.setOffline(true); await pg.reload().catch(() => {}); const offl = await pg.waitForSelector('[data-water-add]', { timeout: 10000 }).then(() => true).catch(() => false); let o1 = '', o2 = '';
if (offl) { const b0 = Number(await shown()); await pg.locator('[data-water-add="500"]').click(); await pg.locator(`[data-supp-row="${B}"]`).click(); await wait(300); o1 = String(Number(await shown()) - b0); o2 = await checked(B); }
await ctx.setOffline(false); ok('H17', 'Hors ligne : ouverture, ajout d’eau et prise', offl && o1 === '500' && o2 === 'false', `(+${o1} ml)`);
await ctx.close();
/* H18-H19 migrations */
/** Attend qu'une section soit remplie et stable (chargement de la démo, premier calcul des journées de Readiness), plutôt qu'un délai fixe. */
const settled = async (s) => { let last = -1, same = 0; for (let i = 0; i < 60 && same < 3; i++) { const n = (await idb(s)).length; same = n > 0 && n === last ? same + 1 : 0; last = n; await wait(250); } return same >= 3; };
const ST = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'recoveryLogs', 'readiness', 'nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodLibrary'];
for (const [n, dir, v, label] of [['H18', OLD9, 9, '1.2.5-rc.2'], ['H19', OLD5, 5, '1.1.5']]) {
  if (!dir || !existsSync(join(dir, 'index.html'))) { ok(n, `Migration depuis la ${label}`, false, '(build absent)'); continue; }
  root = dir; await start(`m${v}`); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); const loaded = await settled('recovery');
  if (v === 9) { await tab('Nutrition'); await pg.getByRole('button', { name: /démonstration/ }).first().click(); await wait(800); }
  const m0 = await meta(); const bef = {}; for (const s of ST) bef[s] = JSON.stringify(await idb(s)); const filled = ST.filter((s) => bef[s] !== '[]');
  root = NEW; await pg.reload(); await pg.waitForSelector('[data-water-add]'); const ready = await settled('readiness');
  const m1 = await meta(); const diff = []; for (const s of ST) if (s !== 'readiness' && JSON.stringify(await idb(s)) !== bef[s]) diff.push(s);
  await today(); await pg.locator('[data-water-add="250"]').click(); await wait(300); const works = await shown();
  let prog = true; if (v === 9) { await tab('Coaching'); await pg.getByRole('button', { name: 'Semaine suivante' }).click(); await wait(); await pg.getByRole('button', { name: /EXPORTER MON BILAN/ }).click(); await pg.getByRole('button', { name: 'JSON', exact: true }).waitFor(); const p = await files(); prog = !invalid(p.j) && !!p.j.program && p.j.hydration?.summary.daysDocumented === 1 && p.j.modules.nutrition.status === 'data'; }
  ok(n, `Migration depuis la ${label} (base v${v} → v10) : données identiques, eau utilisable${v === 9 ? ', bilan avec programme valide' : ''}`, m0.v === v && m1.v === 10 && ['hydrationLogs', 'supplements', 'supplementLogs'].every((s) => m1.stores.includes(s)) && !diff.length && works === '250' && loaded && ready && filled.length >= 6 && prog, `(${filled.length} sections remplies${diff.length ? ', différences : ' + diff.join(', ') : ''})`);
  await ctx.close();
}
ok('H20', 'Aucune requête externe, aucune erreur JavaScript', !external.length && !errs.length, `(${[...external, ...errs].slice(0, 3).join(' | ')})`);
srv.close(); writeFileSync(join(shots, `v126${SFX}.json`), JSON.stringify(res, null, 2));
const bad20 = res.filter((x) => !x.pass).length; console.log(`\n${res.length - bad20}/${res.length} vérifications réussies (${engineName}).`); process.exit(bad20 ? 1 : 0);
