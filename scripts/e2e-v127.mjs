/**
 * Tests de la V1.2.7 — Simplification du suivi corporel (18 critères du mandat, passage depuis la 1.2.6-rc.2 et la 1.1.5).
 *   node scripts/build.mjs && node scripts/e2e-v127.mjs <build 1.2.6-rc.2> <build 1.1.5>
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/. Horloge simulée. Données FICTIVES seulement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = join(process.cwd(), 'dist'); let root = NEW;
const [OLD10, OLD5] = process.argv.slice(2);
const BASE = '/hybrid2027/'; const PORT = Number(process.env.V127_PORT) || 5339;
const SFX = engineName === 'webkit' ? '-webkit' : '';
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const tmp = join(tmpdir(), `h27-v127-${Date.now()}`); mkdirSync(tmp, { recursive: true });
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
const SUN = '2027-01-10', MON = '2027-01-11', WED = '2027-01-13', NEXT = '2027-01-17'; // 2027-01-10 est un dimanche
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
ajv.addSchema(sc('program.schema.json'), 'program.schema.json'); ajv.addSchema(sc('weekly-report.schema.json'), 'wr'); ajv.addSchema({ ...sc('historique/weekly-report-1.10.schema.json'), $id: 'wr1.10' }, 'wr1.10');
const invalid = (d) => ['wr', 'wr1.10'].map((s) => (ajv.validate(s, d) ? '' : ajv.errorsText(ajv.errors))).join('').slice(0, 300);

const HOOK = () => {
  window.__FORCE_SW__ = true;
  const open = indexedDB.open.bind(indexedDB); window.__conns = [];
  indexedDB.open = (...a) => { const r = open(...a); r.addEventListener('success', () => window.__conns.push(r.result)); return r; };
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (...a) { if (window.__failIDB) throw new DOMException('Panne simulée', 'QuotaExceededError'); return tx.apply(this, a); };
};
let ctx, pg;
async function start(profile, now = clock(SUN, 8)) {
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
const closeSheet = async () => { await pg.locator('.sheet').last().getByRole('button', { name: 'Fermer' }).first().click(); await wait(); };
const dl = async (loc) => { const d = pg.waitForEvent('download', { timeout: 10000 }); await loc.click(); const x = await d; const p = join(tmp, `${Date.now()}-${x.suggestedFilename()}`); await x.saveAs(p); return { p, text: readFileSync(p, 'utf8') }; };

const weigh = async () => (await idb('bodycomp')).filter((b) => b.weekly).sort((a, b) => a.date.localeCompare(b.date));
const setting = async () => (await idb('kv')).find((k) => k.key === 'settings')?.value.weighIn;
const poids = async () => { await tab('Wellness'); await pg.getByRole('tab', { name: 'Corps & Soins', exact: true }).click(); await pg.getByRole('tab', { name: 'Poids', exact: true }).click(); await pg.waitForSelector('[data-weekly-weight]'); };
const history = async () => { await poids(); await pg.locator('[data-body-history-open]').click(); await pg.waitForSelector('[data-body-history]'); };
const card = () => pg.locator('[data-weigh-reminder]').count();
const sheet = pg0 => pg0.locator('[data-weigh-sheet]');
const lbIn = () => sheet(pg).locator('.field', { hasText: 'Poids' }).locator('input'); const dateIn = () => sheet(pg).locator('input[type=date]');
const save = async () => { await pg.locator('[data-weigh-save]').click(); await wait(350); };
const rows = () => pg.locator('[data-weigh-row]').evaluateAll((e) => e.map((r) => [r.getAttribute('data-weigh-row'), r.querySelector('b').textContent.replace(/\s/g, ' ')].join('=')));
const at = async (d, h = 8, p = 'p') => { await ctx.close(); await start(p, clock(d, h)); };
const confirm = (name) => pg.locator('.sheet').getByRole('button', { name, exact: true }).click();

await start('p');
/* W1 à W3. Navigation et rappel */
const remind = { n: await card(), t: await pg.locator('[data-weigh-reminder]').innerText().catch(() => '') };
await pg.locator('[data-today-section=weigh-in]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v127-rappel${SFX}.png`) });
await tab('Nutrition'); const nutTabs = await pg.locator('.wtabs [role=tab]').allInnerTexts(); const nutText = await pg.locator('[data-nutrition-screen]').innerText();
ok('W1', 'Nutrition : Journal et Menus seulement, aucune mention de la composition', nutTabs.join() === 'Journal,Menus' && !/composition/i.test(nutText), `(${nutTabs.join(' · ')})`);
await poids(); const empty = await pg.locator('[data-weekly-weight]').innerText(); const tabs = await pg.locator('.tabbar button').count();
const noChart = async () => (await pg.locator('[data-weekly-weight] svg.chart, [data-weekly-weight] canvas').count()) === 0 && !/objectif|%|progression|perte|gain|bravo|▲|▼|\+\d/i.test(await pg.locator('[data-weekly-weight]').innerText());
ok('W2', 'Wellness › Corps & Soins › Poids : section présente, cinq onglets, rien d’enregistré', /Poids hebdomadaire/.test(empty) && /Aucune pesée enregistrée/.test(empty) && tabs === 5 && !(await weigh()).length && await noChart());
ok('W3', 'Rappel le dimanche : titre, sous-titre et deux actions', remind.n === 1 && /^Pesée hebdomadaire\s+Dimanche matin · Au réveil\s+Enregistrer mon poids\s+Ignorer$/.test(remind.t.trim()), `(« ${remind.t.replace(/\s+/g, ' ')} »)`);
/* W4. Enregistrement depuis le rappel */
await today(); await pg.locator('[data-weigh-open]').click(); const proposed = await dateIn().inputValue(); const disabled = await pg.locator('[data-weigh-save]').isDisabled(); const quick0 = await sheet(pg).locator('.toggle-chip').count();
await lbIn().fill('135.4'); await pg.screenshot({ path: join(shots, `v127-saisie${SFX}.png`) }); await save(); const w4 = await weigh(); const c4 = await card();
await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(300);
ok('W4', 'Enregistrer mon poids : dimanche proposé, saisie en lb, conservation en kg, la carte disparaît et ne revient pas', proposed === SUN && disabled && quick0 === 0 && w4.length === 1 && JSON.stringify(w4[0]) === JSON.stringify({ id: `weigh:${SUN}`, date: SUN, weightKg: 61.42, source: 'manual', weekly: true }) && c4 === 0 && await card() === 0, `(135,4 lb → ${w4[0]?.weightKg} kg)`);
/* W5. Suppression : le rappel du jour revient ; Ignorer ; Annuler */
await poids(); await pg.getByRole('button', { name: /^Supprimer la pesée/ }).click(); await confirm('Annuler'); await wait(); const kept = (await weigh()).length; await pg.getByRole('button', { name: /^Supprimer la pesée/ }).click(); await confirm('Supprimer'); await wait(300); const gone = (await weigh()).length;
await today(); const again = await card(); await pg.locator('[data-weigh-ignore]').click(); await wait(300); const ig1 = [await card(), (await setting())?.ignoredOn]; await pg.getByRole('button', { name: 'Annuler', exact: true }).click(); await wait(300); const un = [await card(), (await setting())?.ignoredOn];
await pg.locator('[data-weigh-ignore]').click(); await wait(300); const ig2 = await card();
ok('W5', 'Suppression avec confirmation ; Ignorer masque la carte, « Annuler » la rétablit, aucun poids nul créé', kept === 1 && gone === 0 && again === 1 && ig1.join() === `0,${SUN}` && un[0] === 1 && !un[1] && ig2 === 0 && !(await idb('bodycomp')).length);
/* W6 à W8. Fermeture, autres jours, dimanche suivant */
await at(SUN, 20); const closed = await card(); await at(MON, 8); const monday = await card();
const other = []; for (const d of ['2027-01-12', WED, '2027-01-14', '2027-01-15', '2027-01-16']) { await at(d, 8); other.push(await card()); }
await at(NEXT, 0); const midnight = await card(); await at(NEXT, 23); const late = await card(); await at('2027-01-18', 0); const mon2 = await card();
ok('W6', 'Ignoré : fermeture et réouverture le même dimanche ne réactivent pas le rappel', closed === 0);
ok('W7', 'Aucun rappel du lundi au samedi, ni relance après une pesée ignorée ou manquée', monday === 0 && other.every((x) => x === 0) && mon2 === 0 && !(await idb('bodycomp')).length);
ok('W8', 'Retour le dimanche suivant, de minuit à 23 h, selon le calendrier local', midnight === 1 && late === 1);
/* W9 et W10. Saisie rétroactive, doublon, correction */
await at(WED, 9); await poids(); await pg.locator('[data-weigh-add]').click(); const def = await dateIn().inputValue(); const max = await dateIn().getAttribute('max'); await sheet(pg).getByRole('button', { name: /Dimanche dernier/ }).click(); const ds = await dateIn().inputValue();
await lbIn().fill('136'); await save(); await pg.locator('[data-weigh-add]').click(); await dateIn().fill('2027-01-03'); await lbIn().fill('135.2'); await save(); const r9 = await rows();
await pg.locator('[data-weigh-add]').click(); await dateIn().fill(SUN); await lbIn().fill('140'); const dup = [await pg.locator('[data-weigh-duplicate]').innerText(), await pg.locator('[data-weigh-save]').innerText()]; await closeSheet(); const same = await rows();
await pg.locator('[data-weigh-add]').click(); await dateIn().fill(SUN); await lbIn().fill('134.6'); await pg.locator('[data-weigh-save]').evaluate((e) => { e.click(); e.click(); }); await wait(400); const rep = await rows();
await pg.locator('[data-weigh-add]').click(); await lbIn().fill('5'); const low = [await pg.locator('[data-weigh-invalid]').count(), await pg.locator('[data-weigh-save]').isDisabled()]; await lbIn().fill('135'); await dateIn().fill('2027-01-20'); const fut = [await pg.locator('[data-weigh-invalid]').count(), await pg.locator('[data-weigh-save]').isDisabled()]; await closeSheet();
ok('W9', 'Saisie rétroactive (« Dimanche dernier » ou date libre), historique du plus récent au plus ancien ; hors bornes et à venir refusés', def === WED && max === WED && ds === SUN && r9.join('|') === `${SUN}=136,0 lb|2027-01-03=135,2 lb` && low.join() === '1,true' && fut.join() === '1,true', `(${r9.join(' ; ')})`);
ok('W10', 'Doublon : annoncé avant d’enregistrer, remplacement explicite, une seule pesée par date', /déjà notée/.test(dup[0]) && /136,0/.test(dup[0]) && dup[1] === 'Remplacer' && same.join() === r9.join() && rep.join('|') === `${SUN}=134,6 lb|2027-01-03=135,2 lb`);
await pg.getByRole('button', { name: /^Corriger la pesée du .*10 janv/ }).click(); const pre = [await lbIn().inputValue(), await dateIn().inputValue()]; await lbIn().fill('135.9'); await dateIn().fill('2027-01-09'); await save(); const r11 = await rows();
ok('W11', 'Correction du poids et de la date : préremplie, déplacée sans doublon', pre[0].replace(',', '.') === '134.6' && pre[1] === SUN && r11.join('|') === '2027-01-09=135,9 lb|2027-01-03=135,2 lb' && await noChart());
/* W12. Échec d'enregistrement */
await pg.locator('[data-weigh-add]').click(); await lbIn().fill('137.1'); await pg.evaluate(() => { window.__failIDB = true; }); await save(); const f12 = [await pg.locator('[data-weigh-error]').count(), (await lbIn().inputValue()).replace(',', '.')]; await pg.evaluate(() => { window.__failIDB = false; }); const n12 = (await weigh()).length; await save(); const w12 = await weigh();
ok('W12', 'Échec d’enregistrement : message, saisie conservée, nouvelle tentative sans doublon', f12.join() === '1,137.1' && n12 === 2 && w12.length === 3 && w12[2].date === WED && w12[2].weightKg === 62.19);
/* W13. Données historiques et CSV */
const csvp = join(tmp, 'renpho-fictif.csv'); writeFileSync(csvp, 'Time of Measurement,Weight(kg),Body Fat(%),Muscle Mass(kg),Body Water(%),Skeletal Muscle(%),Fat-free Body Weight(kg)\n2027-01-03 07:10:00,61.2,22.5,44.1,55.3,42.2,47.4\n2026-12-27 07:12:00,61.5,22.7,44.0,55.1,42.0,47.5\n');
const noCsv = await pg.locator('input[type=file]').count(); await history(); const h0 = await pg.locator('[data-history-row]').count(); await pg.locator('[data-body-history] input[type=file]').setInputFiles(csvp); await pg.getByText(/2 mesure\(s\) reconnue/).waitFor(); await confirm('Importer'); await wait(400);
const hist = (await idb('bodycomp')).filter((b) => !b.weekly); const htxt = await pg.locator('[data-body-history]').innerText(); await pg.screenshot({ path: join(shots, `v127-historique${SFX}.png`), fullPage: true });
await pg.locator('[data-body-history] input[type=file]').setInputFiles(csvp); await pg.getByText(/2 mesure\(s\) reconnue/).waitFor(); await confirm('Importer'); await wait(400); const h2 = (await idb('bodycomp')).filter((b) => !b.weekly).length;
await poids(); const after13 = await rows();
ok('W13', 'Import CSV depuis l’historique seulement : colonnes détaillées et source conservées, réimport sans doublon, pesées inchangées', noCsv === 0 && h0 === 0 && hist.length === 2 && hist.every((b) => b.source === 'csv' && b.bodyFatPct && b.muscleMassKg && b.bodyWaterPct && b.skeletalMusclePct && b.leanMassKg) && /masse grasse 22,5 %/.test(htxt) && /import CSV/.test(htxt) && h2 === 2 && after13.length === 3 && !/22,5|masse/.test(await pg.locator('[data-weekly-weight]').innerText()), `(${hist.length} mesures)`);
/* W14 à W16. Bilan */
const report = async () => { await tab('Coaching'); const cal = pg.locator('[data-export-calendar]'); if (await cal.count()) await cal.click(); else await pg.getByRole('button', { name: /EXPORTER MON BILAN/ }).click(); await pg.getByRole('button', { name: 'JSON', exact: true }).waitFor(); };
const files = async () => ({ j: JSON.parse((await dl(pg.getByRole('button', { name: 'JSON', exact: true }))).text), md: (await dl(pg.getByRole('button', { name: 'Markdown', exact: true }))).text });
const opt = (t) => pg.locator('label.list-item', { hasText: t }).locator('input');
const NOTE = 'Le poids hebdomadaire est un indicateur contextuel facultatif. Il ne constitue pas un objectif de performance et ne doit jamais, à lui seul, déclencher une recommandation de restriction calorique ou de modification nutritionnelle.';
const LEAK = /weightKg|weightLb|bodyComposition|muscleMass|bodyFat|61\.2|61\.5|62\.19|masse grasse/;
// Un ancien choix mémorisé (option « Composition corporelle » cochée avant la V1.2.7) ne doit rien activer
await pg.evaluate(() => localStorage.setItem('h27-export-opts', JSON.stringify({ bodyComp: true, weeklyWeight: true })));
await report(); const off = [await opt('Poids hebdomadaire').isChecked(), await opt('Données corporelles historiques').isChecked()]; const none = await files();
ok('W14', 'Bilan (depuis la 1.11) par défaut : options décochées même si l’ancienne était mémorisée, aucune donnée corporelle', off.join() === 'false,false' && none.j.schemaVersion === '1.12' && !invalid(none.j) && !LEAK.test(JSON.stringify({ ...none.j, included: 0, modules: 0 }) + none.md) && !none.md.includes(NOTE) && none.j.modules.wellness.weeklyWeight.status === 'excluded', invalid(none.j));
await opt('Poids hebdomadaire').check(); await wait(); await pg.screenshot({ path: join(shots, `v127-bilan${SFX}.png`), fullPage: true }); const on = await files();
ok('W15', 'Option cochée : dates et poids seulement, consigne au coach mot pour mot, valide selon le schéma actuel et le 1.10', !invalid(on.j) && JSON.stringify(on.j.weeklyWeight.entries.map((e) => [e.date, e.weightKg, e.weightLb])) === JSON.stringify([['2027-01-03', 61.33, 135.2], ['2027-01-09', 61.64, 135.9], [WED, 62.19, 137.1]]) && on.j.weeklyWeight.entries.every((e) => Object.keys(e).length === 3) && !('bodyComposition' in on.j) && JSON.stringify(on.j).includes(NOTE) && on.md.includes(NOTE) && /## Poids hebdomadaire/.test(on.md) && !/masse grasse|22[.,]5/.test(on.md) && on.j.modules.wellness.weeklyWeight.status === 'data', invalid(on.j));
if (process.env.EXAMPLE) { writeFileSync(join(process.env.EXAMPLE, 'poids.json'), JSON.stringify(on.j, null, 2)); writeFileSync(join(process.env.EXAMPLE, 'poids.md'), on.md); }
await opt('Poids hebdomadaire').uncheck(); await opt('Données corporelles historiques').check(); await wait(); const hx = await files();
await pg.getByRole('button', { name: 'Retour' }).first().click(); await report(); const memo = [await opt('Poids hebdomadaire').isChecked(), await opt('Données corporelles historiques').isChecked()];
ok('W16', 'Export historique distinct, sans les pesées ; les deux choix valent pour un seul export', !invalid(hx.j) && hx.j.bodyComposition.entries.length === 2 && hx.j.bodyComposition.entries.every((e) => !e.weekly && e.bodyFatPct) && !('weeklyWeight' in hx.j) && /données historiques/.test(hx.md) && memo.join() === 'false,false', invalid(hx.j));
/* W17. Sauvegardes */
await at(NEXT, 8); await pg.locator('[data-weigh-ignore]').click(); await wait(300);
const snap = async () => JSON.stringify([(await idb('bodycomp')).sort((a, b) => a.id.localeCompare(b.id)), await setting()]);
await settings(); const bk = await dl(pg.getByRole('button', { name: 'Sauvegarde complète (JSON)' })); const s17 = await snap(); const bj = JSON.parse(bk.text);
const restore = async (p) => { await settings(); await pg.locator('input[type=file]').setInputFiles(p); await pg.getByRole('button', { name: /^Restaurer \(remplace/ }).click(); await confirm('Restaurer'); await pg.waitForSelector('.tabbar'); await wait(400); };
const old = JSON.parse(bk.text); old.schemaVersion = '1.0'; for (const k of Object.keys(old.data)) if (/nutrition|food|hydration|supplement/i.test(k)) delete old.data[k]; old.data.settings = { rules: old.data.settings.rules }; old.data.bodycomp = [{ id: 'bc-ancienne', date: '2026-11-01', weightKg: 61.9, bodyFatPct: 23.1, muscleMassKg: 43.9, source: 'csv' }];
const op = join(tmp, 'ancienne-1.0.json'); writeFileSync(op, JSON.stringify(old)); await restore(op); await today(); const back1 = await card(); await history(); const oldTxt = await pg.locator('[data-body-history]').innerText();
const np = join(tmp, 'actuelle.json'); writeFileSync(np, bk.text); await restore(np); await today(); const back2 = await card();
ok('W17', 'Sauvegarde 1.5 inchangée : pesées, historique et rappel ignoré restaurés ; une 1.0 est acceptée et retrouvée dans l’historique', bj.schemaVersion === '1.5' && back1 === 1 && /masse grasse 23,1 %/.test(oldTxt) && await snap() === s17 && back2 === 0);
/* W18. Rendu */
const tabsOut = () => pg.evaluate(() => { const b = document.querySelector('.wtabs').getBoundingClientRect(); return [...document.querySelectorAll('.wtabs button')].some((e) => e.getBoundingClientRect().right > b.right + 1 || e.scrollWidth > e.clientWidth + 1) ? 1 : 0; });
await pg.locator('.tabbar').waitFor(); const views = {};
const measure = (sel) => pg.evaluate((q) => { const b = document.querySelector(q); const R = b.getBoundingClientRect(); let out = 0, small = 0, icon = 0; for (const e of b.querySelectorAll('button, span, b, div, p, input')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1)) out++; } for (const e of b.querySelectorAll('button')) { const r = e.getBoundingClientRect(); if (r.height < 39.5) small++; if (e.scrollWidth > e.clientWidth + 1) out++; } for (const s of b.querySelectorAll('svg')) icon = Math.max(icon, s.getBoundingClientRect().width); return [document.documentElement.scrollWidth - innerWidth > 1 ? 1 : 0, out, small, icon <= 24 ? 0 : 1, R.width > 0 ? 0 : 1]; }, sel);
await pg.evaluate(() => new Promise((ok2) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const d = r.result; const t = d.transaction('kv', 'readwrite'); const s = t.objectStore('kv'); s.get('settings').onsuccess = (e) => { const v = e.target.result; delete v.value.weighIn; s.put(v); }; t.oncomplete = () => { d.close(); ok2(); }; }; })); await pg.reload(); await pg.waitForSelector('[data-weigh-reminder]');
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932]]) {
  await pg.setViewportSize({ width: w, height: h }); await today(); const v = [await measure('[data-weigh-reminder]'), [await pg.locator('[data-weigh-open]').evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length > 1 ? 1 : 0; })]]; await pg.locator('[data-weigh-reminder]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: join(shots, `v127-aujourdhui-${w}${SFX}.png`), fullPage: true });
  await poids(); v.push(await measure('[data-weekly-weight]'), await measure('.seg.four'), [await tabsOut()]); await pg.screenshot({ path: join(shots, `v127-poids-${w}${SFX}.png`), fullPage: true });
  await pg.locator('[data-weigh-add]').click(); await wait(300); v.push(await measure('[data-weigh-sheet]')); await pg.screenshot({ path: join(shots, `v127-feuille-${w}${SFX}.png`) }); await closeSheet();
  await pg.locator('[data-body-history-open]').click(); await pg.waitForSelector('[data-body-history]'); v.push(await measure('[data-body-history]')); await pg.screenshot({ path: join(shots, `v127-historique-${w}${SFX}.png`), fullPage: true }); await pg.getByRole('button', { name: 'Retour' }).first().click();
  await tab('Nutrition'); v.push(await measure('.wtabs')); await pg.screenshot({ path: join(shots, `v127-nutrition-${w}${SFX}.png`) }); views[w] = v;
}
const ko = Object.entries(views).filter(([, v]) => v.flat().some(Boolean));
ok('W18', 'iPhone 320, 375, 390 et 430 px : aucun débordement, texte non coupé, zones tactiles et icônes conformes', !ko.length, ko.length ? JSON.stringify(ko) : '');
// Police plus large (comme sur un autre système) : rien ne doit dépasser à 320 px
await pg.setViewportSize({ width: 320, height: 568 }); await poids(); const wide = await pg.addStyleTag({ content: 'body, button { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' }); const w18 = [await tabsOut(), (await measure('[data-weekly-weight]'))[0], (await measure('.seg.four'))[1]]; await pg.screenshot({ path: join(shots, `v127-police-large${SFX}.png`) }); await today(); w18.push((await measure('[data-weigh-reminder]'))[0], (await measure('[data-weigh-reminder]'))[1]); await wide.evaluate((e) => e.remove());
ok('W18b', 'Même contrôle à 320 px avec une police plus large', !w18.some(Boolean), w18.some(Boolean) ? JSON.stringify(w18) : '');
await pg.setViewportSize({ width: 390, height: 844 });
/* W19. Hors ligne */
await pg.evaluate(() => Promise.race([navigator.serviceWorker?.ready, new Promise((r) => setTimeout(r, 8000))]).then(() => true)); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(500);
await ctx.setOffline(true); await pg.reload().catch(() => {}); const offl = await pg.waitForSelector('[data-weigh-reminder]', { timeout: 10000 }).then(() => true).catch(() => false); let o19 = 0;
if (offl) { await pg.locator('[data-weigh-open]').click(); await lbIn().fill('136.5'); await save(); o19 = (await weigh()).filter((b) => b.date === NEXT).length; }
await ctx.setOffline(false); ok('W19', 'Hors ligne : rappel et enregistrement', offl && o19 === 1); await ctx.close();
/* W20 et W21. Passage depuis les versions précédentes, sans migration des mesures ; aucun effet sur le reste */
const settled = async (s) => { let last = -1, same2 = 0; for (let i = 0; i < 60 && same2 < 3; i++) { const n = (await idb(s)).length; same2 = n > 0 && n === last ? same2 + 1 : 0; last = n; await wait(250); } return same2 >= 3; };
const ST = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'recoveryLogs', 'nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodLibrary', 'hydrationLogs', 'supplements', 'supplementLogs'];
for (const [n, dir, v, label] of [['W20', OLD10, 10, '1.2.6-rc.2'], ['W21', OLD5, 5, '1.1.5']]) {
  if (!dir || !existsSync(join(dir, 'index.html'))) { ok(n, `Passage depuis la ${label}`, false, '(build absent)'); continue; }
  root = dir; await start(`m${v}`, clock(SUN, 14)); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); const loaded = await settled('recovery');
  const m0 = await meta(); const bef = {}; for (const s of ST) bef[s] = JSON.stringify(await idb(s));
  root = NEW; await pg.reload(); await pg.waitForSelector('[data-water-add]'); await settled('readiness');
  const m1 = await meta(); const cmp = async (skip = []) => { const d = []; for (const s of ST) if (!skip.includes(s) && JSON.stringify(await idb(s)) !== bef[s]) d.push(s); return d; }; const diff = await cmp();
  const score = async () => JSON.stringify((await idb('readiness')).map(({ date, score: x, category, coverage }) => [date, x, category, coverage])); const r0 = await score(); await history(); const hn = await pg.locator('[data-history-row]').count();
  await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('[data-weigh-add]').click(); await lbIn().fill('190'); await save(); await today(); await pg.reload(); await pg.waitForSelector('[data-water-add]'); await settled('readiness'); await wait(500); const r1 = await score(); const diff2 = await cmp(['bodycomp']);
  ok(n, `Passage depuis la ${label} (base v${v} → v10) : mesures détaillées dans l’historique, données identiques ; une pesée ne change ni Readiness, ni Training, ni Nutrition`, m0.v === v && m1.v === 10 && loaded && !diff.length && hn === JSON.parse(bef.bodycomp).length && hn > 0 && r0 === r1 && r0 !== '[]' && !diff2.length && (await weigh()).length === 1, `(${hn} mesures${diff.length || diff2.length ? ', différences : ' + [...diff, ...diff2].join(', ') : ''})`);
  await ctx.close();
}
ok('W22', 'Aucune requête externe, aucune erreur JavaScript', !external.length && !errs.length, `(${[...external, ...errs].slice(0, 3).join(' | ')})`);
srv.close(); writeFileSync(join(shots, `v127${SFX}.json`), JSON.stringify(res, null, 2));
const bad = res.filter((x) => !x.pass).length; console.log(`\n${res.length - bad}/${res.length} vérifications réussies (${engineName}).`); process.exit(bad ? 1 : 0);
