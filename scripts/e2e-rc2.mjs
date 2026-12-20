/**
 * Tests RC2 — écran Aujourd'hui « plan de match » (Chromium, émulation iPhone).
 *   node scripts/build.mjs && node scripts/e2e-rc2.mjs
 * Couvre : ordre des sections, premier écran sans défilement sur 3 tailles d'iPhone (zones de sécurité simulées),
 * carte de séance (restriction, détail), aperçu de semaine (jours de repos, séances multiples), check-ins (statuts),
 * Readiness en bas (accès au détail, pas de répétition des signaux), jour de repos, installation sans programme,
 * zones tactiles, débordements, barre fixe.
 */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = join(process.cwd(), 'dist');
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f)); }).listen(5314);
const URL0 = 'http://localhost:5314/';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const b = await browser.launch();
const errs = []; const external = [];
const SIZES = [
  { name: 'iPhone SE (375 × 667)', w: 375, h: 667, st: 20, sb: 0 },
  { name: 'iPhone 13/14 (390 × 844)', w: 390, h: 844, st: 47, sb: 34 },
  { name: 'iPhone Pro Max (430 × 932)', w: 430, h: 932, st: 59, sb: 34 },
];
async function open(size = SIZES[1], fixed) {
  const ctx = await b.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
  if (fixed) await ctx.clock.setFixedTime(new Date(fixed));
  // Zones de sécurité iOS simulées (Chromium n'en a pas) : mêmes variables CSS que env(safe-area-inset-*).
  await ctx.addInitScript(([st, sb]) => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `:root{--safe-t:${st}px !important;--safe-b:${sb}px !important}`; document.head.appendChild(s); }); }, [size.st, size.sb]);
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(URL0) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  await pg.goto(URL0); await pg.waitForSelector('.tabbar');
  return { ctx, pg };
}
const demo = async (pg) => { await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: 'Charger la démo' }).click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(1500); await pg.locator('.tabbar').getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(300); };
const idb = (pg, store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); r.result.close(); }; }; }), store);
const idbPut = (pg, store, rows) => pg.evaluate(([s, rows]) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const tx = r.result.transaction(s, 'readwrite'); rows.forEach((x) => tx.objectStore(s).put(x)); tx.oncomplete = () => { r.result.close(); res(true); }; }; }), [store, rows]);
const todayOf = (pg) => pg.evaluate(() => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; });

/* ---------- T1-T3. Premier écran, tailles d'iPhone, zones tactiles, débordements ---------- */
const fit = []; const targets = []; const overflow = []; let safeOk = true;
// RC4 : dates fixées pour ne plus dépendre du jour d'exécution. Démo : séances lundi, mardi, jeudi.
const SESSION_DAY = '2026-12-17T15:00:00Z'; // jeudi (jour de séance)
const REST_DAY = '2026-12-18T15:00:00Z';    // vendredi (jour de repos)
const restFit = [];
for (const size of SIZES) {
  { // jour de repos : carte « Jour de repos » + « Commencer plus tôt »
    const { ctx, pg } = await open(size, REST_DAY); await demo(pg);
    const m = await pg.evaluate(() => { const r = (sel) => document.querySelector(sel)?.getBoundingClientRect(); return { bar: r('.tabbar').top, week: r('[data-today-section=week] .week7')?.bottom, checkins: r('[data-today-section=checkins] .grid2')?.bottom, plan: document.querySelector('[data-plan]')?.getAttribute('data-plan') }; });
    restFit.push({ size: size.name, ok: m.plan === 'rest' && m.week <= m.bar && m.checkins <= m.bar, txt: `${size.name} : ${m.checkins <= m.bar ? 'tout visible' : `check-ins coupés de ${Math.round(m.checkins - m.bar)} px`}` });
    await pg.screenshot({ path: join(shots, `rc2-premier-ecran-repos-${size.w}x${size.h}.png`) });
    await ctx.close();
  }
  const { ctx, pg } = await open(size, SESSION_DAY); await demo(pg);
  const m = await pg.evaluate(() => {
    const r = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const bar = r('.tabbar').top;
    return { bar, plan: r('[data-plan]')?.bottom, start: r('[data-plan] .btn.primary')?.bottom, week: r('[data-today-section=week] .week7')?.bottom, checkins: r('[data-today-section=checkins] .grid2')?.bottom,
      tabPad: parseFloat(getComputedStyle(document.querySelector('.tabbar')).paddingBottom), top: r('.topbar')?.top };
  });
  fit.push(`${size.name} : ${m.checkins <= m.bar ? 'tout visible' : `check-ins coupés de ${Math.round(m.checkins - m.bar)} px`} (bas des check-ins ${Math.round(m.checkins)} px, barre ${Math.round(m.bar)} px)`);
  if (m.checkins > m.bar || m.start > m.bar || m.week > m.bar) fit.push('ÉCHEC');
  if (Math.abs(m.tabPad - size.sb) > 0.5 || m.top < size.st) safeOk = false;
  await pg.screenshot({ path: join(shots, `rc2-premier-ecran-${size.w}x${size.h}.png`) });
  const small = await pg.evaluate(() => [...document.querySelectorAll('.d7, [data-checkin], [data-plan] .btn, .pill[data-activity], .tabbar button, [data-readiness-row], [data-restriction-pill]')].map((e) => { const r = e.getBoundingClientRect(); return { c: e.className.split(' ')[0] || e.tagName, w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.h < 34 || x.w < 40));
  if (small.length) targets.push(`${size.w} px : ${small.map((x) => `${x.c} ${x.w}×${x.h}`).join(', ')}`);
  for (const t of ['Aujourd’hui', 'Programme', 'Progression', 'Wellness', 'Coaching']) { await pg.locator('.tabbar').getByRole('button', { name: t }).click(); await pg.waitForTimeout(150); if (!(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))) overflow.push(`${t} @${size.w}`); }
  await ctx.close();
}
ok('T1', 'Premier écran sans défilement : séance, bouton Commencer, semaine, check-ins', !fit.includes('ÉCHEC'), `(${fit.filter((x) => x !== 'ÉCHEC').join(' ; ')} ; avec le bandeau « Démo fictive »)`);
ok('T1b', 'Premier écran sans défilement un jour de repos : carte de repos, semaine, check-ins', restFit.every((x) => x.ok), `(${restFit.map((x) => x.txt).join(' ; ')} ; avec le bandeau « Démo fictive »)`);
ok('T2', 'Zones de sécurité iOS respectées (haut et barre du bas)', safeOk, '(variables safe-area appliquées : haut décalé, barre du bas rehaussée de l’encoche)');
ok('T3', 'Zones tactiles ≥ 34 px de haut et ≥ 40 px de large, aucun débordement horizontal', !targets.length && !overflow.length, targets.length || overflow.length ? `(${[...targets, ...overflow].join(' ; ')})` : '(3 tailles × 5 espaces)');

/* ---------- Scénario principal (iPhone 13/14) ---------- */
const { ctx, pg } = await open(SIZES[1], SESSION_DAY); await demo(pg);
const today = await todayOf(pg);

/* T4. Ordre des sections */
const order = await pg.locator('[data-plan], [data-today-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-today-section') || 'plan'));
const symIdx = await pg.evaluate(() => { const all = [...document.querySelectorAll('[data-plan], [data-today-section], .section')]; const i = (pred) => all.findIndex(pred); return { sym: i((e) => /Symptômes à suivre/.test(e.textContent || '') && e.classList.contains('section') && !e.hasAttribute('data-today-section')), fav: i((e) => /Activités favorites/.test(e.textContent || '') && !e.hasAttribute('data-today-section') && e.classList.contains('section')), rehab: i((e) => e.getAttribute('data-today-section') === 'rehab'), ready: i((e) => e.getAttribute('data-today-section') === 'readiness') }; });
const want = ['plan', 'week', 'checkins', 'restrictions', 'rehab', 'readiness', 'signals'];
const idx = want.map((w) => order.indexOf(w)).filter((x) => x >= 0);
await pg.screenshot({ path: join(shots, 'rc2-aujourdhui-complet.png'), fullPage: true });
ok('T4', 'Ordre : séance → semaine → check-ins → restrictions → réhab → symptômes → favoris → Readiness → signaux', idx.every((x, k) => k === 0 || x > idx[k - 1]) && order[0] === 'plan' && symIdx.rehab < symIdx.sym && symIdx.sym < symIdx.fav && symIdx.fav < symIdx.ready, `(${order.join(' → ')})`);

/* T5. Carte de séance + pastille de restriction → détail de séance */
const plan = await pg.locator('[data-plan]').innerText();
const pill = pg.locator('[data-restriction-pill]');
const hasPill = await pill.count();
await pill.click(); await pg.waitForTimeout(300);
const detail = await pg.locator('.screen').innerText();
await pg.getByRole('button', { name: 'Retour' }).first().click().catch(() => {}); await pg.waitForTimeout(300);
ok('T5', 'Carte « À faire aujourd’hui » complète, restriction signalée et visible dans le détail', /min/.test(plan) && /RPE cible/.test(plan) && /À venir|Complété|Modifié|En cours/.test(plan) && /Commencer/.test(plan) && /Détail/.test(plan) && hasPill === 1 && /Restrictions actives ce jour/.test(detail),
  `(${plan.split('\n').filter(Boolean).slice(0, 4).join(' · ')})`);

/* T6. Commencer depuis Aujourd'hui */
await pg.getByRole('button', { name: 'Commencer l’entraînement' }).first().click(); const started = await pg.waitForSelector('text=Check-in avant séance', { timeout: 5000 }).then(() => true).catch(() => false);
await pg.getByRole('button', { name: 'Retour' }).first().click().catch(() => {}); await pg.waitForTimeout(300);
await pg.locator('.tabbar').getByRole('button', { name: 'Aujourd’hui' }).click().catch(() => {}); await pg.waitForTimeout(300);
const resumeCard = await pg.locator('text=Séance en cours').count();
ok('T6', 'Commencer l’entraînement en un toucher depuis Aujourd’hui', started && resumeCard >= 1, '(check-in avant séance affiché ; carte « Séance en cours » pour reprendre)');

/* T7. Aperçu de la semaine */
const cells = await pg.locator('.d7[data-day]').evaluateAll((els) => els.map((e) => ({ d: e.getAttribute('data-day'), n: Number(e.getAttribute('data-sessions')), today: e.classList.contains('today'), rest: e.classList.contains('rest'), st: [...e.querySelectorAll('[data-status]')].map((x) => x.getAttribute('data-status')) })));
const countTxt = await pg.locator('[data-week-count]').innerText();
const doneDots = cells.flatMap((c) => c.st).filter((s) => s === 'completed' || s === 'modified').length;
const planned = cells.reduce((a, c) => a + c.n, 0);
const restCell = pg.locator('.d7.rest').first(); await restCell.click(); await pg.waitForTimeout(200);
const toastTxt = await pg.locator('.toast').innerText().catch(() => '');
const sessCell = pg.locator('.d7[data-sessions="1"]').first(); await sessCell.click(); await pg.waitForTimeout(300);
const openedDetail = await pg.getByRole('button', { name: 'Retour' }).count();
await pg.getByRole('button', { name: 'Retour' }).first().click().catch(() => {}); await pg.waitForTimeout(300);
ok('T7', 'Aperçu de la semaine : 7 jours, jour actuel, repos, statuts, réalisées / prévues, accès à la séance', cells.length === 7 && cells.filter((c) => c.today).length === 1 && cells.find((c) => c.today).d === today && cells.some((c) => c.rest && c.n === 0) && countTxt.startsWith(`${doneDots}/${planned} `) && /jour de repos/i.test(toastTxt) && openedDetail >= 1,
  `(${countTxt} ; ${cells.map((c) => `${c.d.slice(8)}:${c.n ? c.st.join('+') : 'repos'}`).join(' ')})`);

/* T8. Check-ins : statuts réels et ouverture directe */
const st0 = await pg.locator('[data-checkin]').evaluateAll((els) => els.map((e) => e.getAttribute('data-state')));
await idbPut(pg, 'recovery', [{ date: today, sleepHours: 7, sleepQuality: 4, hrv: 55, physicalEnergy: 4, stress: 2, mentalLoad: 2, mood: 4, muscleTension: 2, fatigueEvening: 2, note: 'ok', updatedAt: new Date().toISOString() }]);
await pg.reload(); await pg.waitForSelector('[data-checkin]');
const st1 = await pg.locator('[data-checkin]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-state')}:${e.innerText.replace(/\n/g, ' ')}`));
await pg.locator('[data-checkin=evening]').click(); await pg.waitForTimeout(300);
const eveningOn = await pg.locator('.seg button.on', { hasText: 'Soir' }).count();
await pg.locator('.tabbar').getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(200);
ok('T8', 'Check-ins Matin / Soir : non renseigné, partiel ou complété ; ouverture directe', st0.join() === 'none,none' && /^partial:Matin Partiel · 3\/9/.test(st1[0]) && /^done:Soir Complété/.test(st1[1]) && eveningOn === 1, `(${st1.join(' | ')})`);

/* T9. Réhabilitation : résumé quotidien et case à cocher */
const prog0 = await pg.locator('[data-rehab-progress]').innerText();
await pg.locator('[data-rehab-day] .check').first().click(); await pg.waitForTimeout(400);
const prog1 = await pg.locator('[data-rehab-progress]').innerText();
const n0 = Number(prog0.match(/(\d+)\//)[1]), n1 = Number(prog1.match(/(\d+)\//)[1]);
ok('T9', 'Réhabilitation : résumé de progression du jour mis à jour en un toucher', n1 === n0 + 1, `(${prog0.trim()} → ${prog1.trim()})`);

/* T10. Readiness en bas, sans répétition des signaux ; accès au détail */
const row = await pg.locator('[data-readiness-row]').innerText();
const signals = await pg.locator('[data-today-section=signals]').count();
await pg.locator('[data-readiness-row]').click(); await pg.waitForTimeout(400);
const readinessTab = await pg.locator('[aria-label=Tendances] [role=tab][aria-selected=true]').innerText().catch(() => '');
const missingVisible = await pg.locator('[data-list=missing]').count();
await pg.locator('.tabbar').getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(200);
ok('T10', 'Readiness compact en bas, signaux à part, détail complet dans Wellness', /Détail/.test(row) && /Confiance|Couverture|données/.test(row) && !/Signal|restriction/i.test(row) && readinessTab === 'Readiness' && missingVisible === 1, `(${row.split('\n').filter(Boolean).slice(0, 2).join(' · ')} ; signaux séparés : ${signals ? 'oui' : 'aucun ce jour'})`);

/* T11. Journée avec plusieurs séances */
const vers = await idb(pg, 'versions'); const v = vers.find((x) => x.programId === 'demo-hybrid-4s');
const wk = v.content.phases.flatMap((p) => p.weeks).find((w) => w.sessions.some((s) => s.date === today));
let multiOk = false, multiTxt = '';
if (wk) {
  const src = wk.sessions.find((s) => s.date === today);
  wk.sessions.push({ ...JSON.parse(JSON.stringify(src)), id: src.id + '-b', name: 'Séance B (test)', blocks: src.blocks.map((bk) => ({ ...bk, id: bk.id + '-b', exercises: bk.exercises.map((e) => ({ ...e, id: e.id + '-b' })) })) });
  await idbPut(pg, 'versions', [v]); await pg.reload(); await pg.waitForSelector('[data-plan]');
  await pg.screenshot({ path: join(shots, 'rc2-plusieurs-seances.png') });
  const kind = await pg.locator('[data-plan]').getAttribute('data-plan');
  const rows = await pg.locator('[data-plan-session]').count();
  const cellN = await pg.locator(`.d7[data-day="${today}"]`).getAttribute('data-sessions');
  await pg.locator(`.d7[data-day="${today}"]`).click(); await pg.waitForTimeout(300);
  const sheetItems = await pg.locator('.sheet .list-item').count();
  await pg.locator('.sheet .list-item', { hasText: 'Séance B (test)' }).click(); await pg.waitForTimeout(300);
  const title = await pg.locator('.screen').innerText();
  multiOk = kind === 'multi' && rows === 2 && cellN === '2' && sheetItems === 2 && /Séance B \(test\)/.test(title);
  multiTxt = `(carte : ${rows} séances ; jour ${today.slice(8)} : ${cellN} pastilles ; choix de la séance au toucher)`;
}
ok('T11', 'Journée comprenant plusieurs séances', multiOk, multiTxt);
await ctx.close();

/* T12. Jour de repos (mercredi de la démo) */
{
  const { ctx, pg } = await open(SIZES[1], '2026-12-16T15:00:00Z'); await demo(pg);
  const card = await pg.locator('[data-plan]').getAttribute('data-plan'); const txt = await pg.locator('[data-plan]').innerText();
  await pg.screenshot({ path: join(shots, 'rc2-jour-de-repos.png') });
  ok('T12', 'Jour sans entraînement : carte compacte « Jour de repos »', card === 'rest' && /Jour de repos/.test(txt) && /Prochaine séance/.test(txt), `(${txt.split('\n').filter(Boolean).join(' · ')})`);
  await ctx.close();
}

/* T13. Installation sans programme importé */
{
  const { ctx, pg } = await open(SIZES[0]);
  const t = await pg.locator('.screen').innerText();
  const secs = await pg.locator('[data-today-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-today-section')));
  await pg.screenshot({ path: join(shots, 'rc2-sans-programme.png') });
  await pg.locator('[data-checkin=morning]').click(); await pg.waitForTimeout(300);
  const matin = await pg.locator('.seg button.on', { hasText: 'Matin' }).count();
  ok('T13', 'Installation sans programme : accueil, check-ins et Readiness disponibles', /Bienvenue/.test(t) && secs.includes('checkins') && secs.includes('readiness') && !secs.includes('week') && matin === 1, `(${secs.join(' → ')})`);
  await ctx.close();
}

/* T15. RC3 — jour de repos : « Commencer plus tôt » (date prévue conservée, programme non déplacé) */
{
  const { ctx, pg } = await open(SIZES[1], '2026-12-16T15:00:00Z'); await demo(pg);
  const card = pg.locator('[data-plan=rest]');
  const title = await card.locator('h2').innerText();
  const pill = await card.locator('[data-restriction-pill]').count();
  const versBefore = JSON.stringify(await idb(pg, 'versions'));
  const next = await card.locator('[data-next-session]').innerText();
  await card.getByRole('button', { name: /Commencer plus tôt/ }).click(); await pg.waitForSelector('text=Check-in avant séance');
  const logs = await idb(pg, 'logs'); const l = logs.find((x) => x.status === 'in_progress');
  ok('T15', 'Jour de repos : information principale, « Commencer plus tôt » secondaire, dates distinctes', title === 'Jour de repos' && /prévue le/.test(next) && pill === 1 && l && l.plannedDate === '2026-12-17' && l.date === '2026-12-16' && JSON.stringify(await idb(pg, 'versions')) === versBefore,
    `(séance prévue le ${l?.plannedDate}, réalisée le ${l?.date} ; programme inchangé ; restriction visible)`);
  await ctx.close();
}

/* T16. RC3 — programme à venir : semaine 1 identifiée comme à venir, avec la date de début */
{
  const { ctx, pg } = await open(SIZES[1], '2026-12-17T15:00:00Z');
  await pg.getByRole('button', { name: 'Importer mon programme' }).click(); await pg.getByRole('button', { name: 'Exemple 12 semaines' }).click(); await pg.waitForSelector('text=Aperçu');
  await pg.getByRole('button', { name: 'Confirmer l’importation' }).click(); await pg.locator('.sheet .btn').filter({ hasText: 'Importer' }).last().click(); await pg.waitForTimeout(500);
  await pg.locator('.tabbar').getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(300);
  const start = (await idb(pg, 'versions'))[0].content.startDate;
  const head = await pg.locator('[data-today-section=week] .section-title').innerText();
  const phase = await pg.locator('[data-week-phase]').getAttribute('data-week-phase').catch(() => null);
  const plan = await pg.locator('[data-plan]').innerText();
  const todayCell = await pg.locator('.d7.today').count();
  const notMissed = await pg.locator('.d7 [data-status=missed], .d7 [data-status=completed]').count();
  await pg.screenshot({ path: join(shots, 'rc3-programme-a-venir.png') });
  ok('T16', 'Programme à venir : première semaine marquée « à venir » avec sa date de début', start > '2026-12-17' && phase === 'upcoming' && /à venir/i.test(head) && /débute le/.test(plan) && todayCell === 0 && notMissed === 0, `(${head.replace(/\n/g, ' ')} ; ${plan.split('\n').filter(Boolean).slice(0, 2).join(' · ')})`);
  await ctx.close();
}

/* T17. RC3 — programme terminé : dernière semaine marquée « historique » */
{
  const { ctx, pg } = await open(SIZES[1], '2026-12-17T15:00:00Z'); await demo(pg);
  await ctx.clock.setFixedTime(new Date('2027-02-10T15:00:00Z')); await pg.reload(); await pg.waitForSelector('[data-plan]');
  const phase = await pg.locator('[data-week-phase]').getAttribute('data-week-phase').catch(() => null);
  const plan = await pg.locator('[data-plan]').innerText();
  ok('T17', 'Programme terminé : dernière semaine identifiée comme historique', phase === 'history' && /Programme terminé/.test(plan), `(${await pg.locator('[data-today-section=week] .section-title').innerText().then((t) => t.replace(/\n/g, ' '))})`);
  await ctx.close();
}

ok('T14', 'Aucune requête externe', external.length === 0, `(${external.length})`);
console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'rc2-results.json'), JSON.stringify({ res, errs, external }, null, 2));
await b.close(); srv.close();
process.exit(res.every((r) => r.pass) && !errs.length ? 0 : 1);
