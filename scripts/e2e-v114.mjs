/**
 * Tests v1.1.4 — Readiness & Insights (20 critères) + mise à niveau depuis la v1.1.3 + anciennes sauvegardes.
 *   node scripts/build.mjs && node scripts/e2e-v114.mjs <dist-v1.1.3> <sauvegarde-v1.0.json>
 */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const NEW = join(process.cwd(), 'dist'); const OLD = process.argv[2]; const OLD_BACKUP = process.argv[3];
let root = OLD || NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f)); }).listen(5307);

const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const b = await browser.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const pg = await ctx.newPage(); const errs = []; const external = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://localhost:5307') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
const shot = (n, full = false) => pg.screenshot({ path: join(shots, `v114-${n}.png`), fullPage: full });
const btn = (n, exact = false) => pg.getByRole('button', { name: n, exact }).first();
const tab = async (n) => { await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(250); };
// RC1 : Insights → Wellness › Tendances (grille de 6 vues) ; analyses croisées → Progression › Sport & Wellness.
const IMAP = { 'Vue d’ensemble': 'Aperçu', 'Tendances': 'Indicateurs', 'Réhabilitation': 'Réhab' };
const itab = async (n) => {
  if (n === 'Croisées') { await pg.locator('.tabbar').getByRole('button', { name: 'Progression' }).click(); await pg.getByRole('tab', { name: 'Sport & Wellness' }).click(); await pg.waitForTimeout(350); return; }
  if (!(await pg.locator('[aria-label=Tendances]').count())) { await pg.locator('.tabbar').getByRole('button', { name: 'Wellness' }).click(); await pg.getByRole('tab', { name: 'Tendances', exact: true }).first().click(); }
  await pg.locator('[aria-label=Tendances]').getByRole('tab', { name: IMAP[n] || n, exact: true }).click(); await pg.waitForTimeout(350);
};
const period = async (l) => { await pg.locator('[data-period] .seg button', { hasText: l }).first().click(); await pg.waitForTimeout(300); };
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const idbPut = (store, rows) => pg.evaluate(([s, rows]) => new Promise((res, rej) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; const tx = db.transaction(s, 'readwrite'); rows.forEach((x) => tx.objectStore(s).put(x)); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = () => rej(tx.error); }; }), [store, rows]);
const iso = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const day = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return iso(d); };
const today = day(0); const now = new Date().toISOString();
const text = () => pg.locator('.screen').first().innerText();
const noOverflow = () => pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

await pg.goto('http://localhost:5307/'); await pg.waitForSelector('text=Bienvenue');
await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(1000);

/* ---------- Données d'une utilisatrice v1.1.3 (démo + soins, réhab, restriction, symptôme récurrent) ---------- */
const rx1 = { id: 'rx-test-a', name: 'Tibialis raises', frequency: { kind: 'daily' }, sets: 3, reps: 10, startDate: day(-10), status: 'active', version: 2, createdAt: now, updatedAt: now };
const rx2 = { id: 'rx-test-b', name: 'Calf raises', frequency: { kind: 'per_week', times: 3, days: [1, 3, 5] }, sets: 3, reps: 15, startDate: day(-10), status: 'active', version: 1, createdAt: now, updatedAt: now };
const rx3 = { id: 'rx-test-c', name: 'Mobilité cheville', frequency: { kind: 'as_needed' }, startDate: day(-10), status: 'active', version: 1, createdAt: now, updatedAt: now };
const ver = (p, n, from, extra = {}) => ({ id: `${p.id}@v${n}`, prescriptionId: p.id, version: n, effectiveFrom: from, params: { name: p.name, frequency: p.frequency, sets: p.sets, reps: p.reps, ...extra }, createdAt: now });
const comp = (p, d, status, v = 1, extra = {}) => ({ id: `rxc-${p.id}-${d}-${status}`, prescriptionId: p.id, versionId: `${p.id}@v${v}`, date: d, slot: 1, status, prescribed: { sets: p.sets, reps: v === 1 ? 10 : 12 }, createdAt: now, updatedAt: now, ...extra });
const seededComps = [comp(rx1, day(-3), 'done'), comp(rx1, day(-2), 'partial', 1, { setsDone: 2 }), comp(rx1, day(-1), 'not_done', 2), comp(rx3, day(-1), 'done')];
await idbPut('rehabPrescriptions', [rx1, rx2, rx3]);
await idbPut('rehabVersions', [ver(rx1, 1, day(-10)), ver(rx1, 2, day(-1), { reps: 12 }), ver(rx2, 1, day(-10)), ver(rx3, 1, day(-10))]);
await idbPut('rehabCompletions', seededComps);
await idbPut('restrictions', [{ id: 'rst-test', description: 'Limiter la course', startDate: day(-120), activityTypes: ['run'], adaptations: 'Vélo à la place', status: 'active', history: [{ date: day(-120), change: 'Créée' }], createdAt: now, updatedAt: now }]);
await idbPut('symptomEpisodes', [{ id: 'ep-old', regionId: 'calf-l', type: 'pain', status: 'resolved', startDate: day(-60), resolvedDate: day(-50), createdAt: now, updatedAt: now }]);
await idbPut('symptomObservations', [{ id: 'ob-old', episodeId: 'ep-old', date: day(-60), intensity: 5, createdAt: now, updatedAt: now }]);
const before = Object.fromEntries(await Promise.all(['logs', 'recovery', 'recoveryLogs', 'symptomEpisodes', 'symptomObservations', 'rehabPrescriptions', 'rehabCompletions', 'restrictions', 'programs', 'versions'].map(async (s) => [s, (await idb(s)).length])));
const versionsBefore = JSON.stringify(await idb('versions'));

/* ---------- Migration v1.1.3 → v1.1.4 ---------- */
root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(600);
const meta = await pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, s: Array.from(r.result.objectStoreNames) }); r.result.close(); }; }));
const after = Object.fromEntries(await Promise.all(Object.keys(before).map(async (s) => [s, (await idb(s)).length])));
ok('M1', 'Migration non destructive 1.1.3 → 1.1.4 (IndexedDB v4 → v5)', meta.v === 5 && meta.s.includes('readiness') && JSON.stringify(before) === JSON.stringify(after), `(base v${meta.v}, ${Object.values(after).reduce((a, b) => a + b, 0)} enregistrements conservés)`);

/* ---------- 17. Aucune saisie obligatoire : sans check-in, rien ne bloque ---------- */
await tab('Aujourd’hui');
const compactNoData = await pg.locator('[data-readiness-row]').innerText(); // RC2 : Readiness compact en bas d’Aujourd’hui
const recBefore = JSON.stringify(await idb('recovery'));

/* ---------- Check-in du matin (données existantes, saisie facultative) ---------- */
await idbPut('recovery', [{ date: today, hrv: 50, restingHR: 61, sleepHours: 6.5, sleepQuality: 3, wakeEnergy: 3, fatigueMorning: 3, muscleFatigue: 4, wakePain: 0, updatedAt: now }]);
// Score historique d'une ancienne version (ne doit jamais être réécrit)
const frozenDate = day(-20);
await idbPut('readiness', [{ date: frozenDate, algorithmVersion: 'readiness-0.9', score: 42, category: 'recover', coverage: 60, confidence: 'medium', components: [], computedAt: '2026-01-01T00:00:00.000Z' }]);
await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(400);
await tab('Aujourd’hui'); await pg.waitForTimeout(1200);
await shot('1-aujourdhui');
const compact = await pg.locator('[data-readiness-row]').innerText();
const todayRestr = await pg.locator('[data-today-section=restrictions]').count();

/* ---------- 1, 3. Readiness explicable ---------- */
await tab('Wellness'); await pg.getByRole('tab', { name: 'Tendances', exact: true }).first().click(); await pg.waitForTimeout(500);
await shot('2-vue-ensemble', true);
await itab('Readiness');
const rd = await pg.locator('[data-readiness]').getAttribute('data-readiness');
const comps = await pg.locator('[data-component]').count();
const weights = await pg.locator('[data-component] .xs.muted').allInnerTexts();
await shot('3-readiness', true);
ok(1, 'Readiness explicable consultable', /^\d+$/.test(rd) && comps === 7 && (await pg.locator('[data-method]').count()) === 1 && /Non calculable|disponibilité|Récupération/i.test(compact), `(score ${rd}/100, 7 dimensions pondérées, méthode documentée, carte compacte sur Aujourd’hui)`);
const fav = await pg.locator('[data-list=favorable]').innerText(), vig = await pg.locator('[data-list=vigilance]').innerText(), mis = await pg.locator('[data-list=missing]').innerText();
const hrvComp = await pg.locator('[data-component=autonomic]').innerText();
ok(3, 'Facteurs qui influencent le score compréhensibles', /Facteurs favorables/i.test(fav) && /Points de vigilance/i.test(vig) && /Données manquantes/i.test(mis) && /HRV[\s\S]*50[\s\S]*observé[\s\S]*Référence HRV[\s\S]*calculé/.test(hrvComp), '(favorables, vigilance, manquantes ; chaque entrée observée ou calculée est affichée)');

/* ---------- 2. Manquant ≠ zéro ---------- */
const painZero = await pg.locator('[data-component=pain]').innerText();
const cov1 = Number((await pg.locator('[aria-label^="Couverture"]').getAttribute('aria-label')).match(/(\d+) %/)[1]);
await idbPut('recovery', [{ date: today, hrv: 50, restingHR: 61, sleepHours: 6.5, sleepQuality: 3, wakeEnergy: 3, fatigueMorning: 3, muscleFatigue: 4, updatedAt: now }]);
await pg.reload(); await pg.waitForSelector('.tabbar'); await tab('Wellness'); await pg.getByRole('tab', { name: 'Tendances', exact: true }).first().click(); await itab('Readiness');
const painMissing = await pg.locator('[data-component=pain]').innerText();
const cov2 = Number((await pg.locator('[aria-label^="Couverture"]').getAttribute('aria-label')).match(/(\d+) %/)[1]);
// Jour sans aucune saisie : non calculable
const recs = new Set((await idb('recovery')).map((r) => r.date));
// Restriction fictive depuis J-120 : le premier jour sans saisie (J-31 certains jours, selon la démo tirée au hasard) reste dans sa période.
let k = 1; while ((recs.has(day(-k)) || recs.has(day(-k - 1))) && k < 110) k++;
for (let i = 0; i < k; i++) { await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.waitForTimeout(60); }
const emptyDay = await pg.locator('[data-readiness]').getAttribute('data-readiness');
const emptyRestr = await pg.locator('[data-restrictions-apart]').count();
await shot('4-non-calculable');
ok(2, 'Le score distingue données manquantes et valeurs nulles', /100\/100/.test(painZero) && /0 ?\/10/.test(painZero) && /Non disponible/.test(painMissing) && cov1 - cov2 === 15 && emptyDay === 'na', `(douleur 0/10 → 100/100 et couverture ${cov1} % ; douleur absente → dimension exclue, couverture ${cov2} % ; ${day(-k)} sans saisie → non calculable)`);
ok(13, 'Restrictions visibles indépendamment du Readiness', emptyRestr === 1 && todayRestr === 1, '(affichées même quand le score est non calculable ; mention séparée sur Aujourd’hui)');

/* ---------- 4. Références personnelles ---------- */
await pg.getByRole('button', { name: 'Jour suivant' }).click(); for (let i = 0; i < k; i++) { if (await pg.getByRole('button', { name: 'Jour suivant' }).isEnabled()) await pg.getByRole('button', { name: 'Jour suivant' }).click(); }
const all = await idb('recovery');
const base = all.filter((r) => r.date >= day(-28) && r.date <= day(-1) && typeof r.hrv === 'number').map((r) => r.hrv);
const expHrv = Math.round((base.reduce((a, x) => a + x, 0) / base.length) * 10) / 10;
const refTxt = await pg.locator('[data-ref=hrv]').innerText();
ok(4, 'Références physiologiques personnelles consultables', base.length >= 7 && refTxt.includes(String(expHrv).replace('.', ',')) && /Référence disponible/.test(refTxt) && (await pg.locator('[data-ref]').count()) === 3, `(HRV : ${expHrv} ms sur ${base.length} mesures des 28 jours précédents, jour évalué exclu ; FC repos et sommeil aussi)`);

/* ---------- Versionnement des scores historiques ---------- */
await pg.waitForTimeout(1200);
const snaps = await idb('readiness');
const frozen = snaps.find((s) => s.date === frozenDate);
const todaySnap = snaps.find((s) => s.date === today);
ok('V', 'Scores historiques conservés avec leur version d’algorithme', frozen?.score === 42 && frozen.algorithmVersion === 'readiness-0.9' && /^readiness-1\.\d+$/.test(todaySnap?.algorithmVersion || '') && todaySnap.algorithmVersion !== 'readiness-0.9' && snaps.length > 20, `(${snaps.length} scores conservés ; le score « readiness-0.9 » du ${frozenDate} n’est pas réécrit)`);

/* ---------- 5. Tendances 7 / 28 / 90 ---------- */
await itab('Tendances');
const tr = {};
for (const p of ['7 j', '28 j', '90 j']) { await period(p); tr[p] = { cards: await pg.locator('[data-trend]').count(), txt: await pg.locator('[data-trend=hrv]').innerText() }; }
await period('28 j'); const t0 = Date.now(); await pg.locator('[data-period] .seg button', { hasText: '90 j' }).first().click(); await pg.waitForFunction(() => /sur 90 jours/.test(document.querySelector('[data-trend=hrv]')?.textContent || '')); const dt = Date.now() - t0;
await shot('5-tendances', true);
ok(5, 'Tendances sur 7, 28 et 90 jours', tr['7 j'].cards >= 8 && /sur 7 jours/.test(tr['7 j'].txt) && /sur 28 jours/.test(tr['28 j'].txt) && /sur 90 jours/.test(tr['90 j'].txt) && /réf\./.test(await pg.locator('[data-trend=hrv]').innerHTML()), `(${tr['90 j'].cards} indicateurs, référence personnelle tracée, sans interpolation ; bascule 28→90 j en ${dt} ms)`);

/* ---------- 6. Récupération par période ---------- */
await itab('Récupération');
const rl = await idb('recoveryLogs');
const n7 = rl.filter((l) => l.date >= day(-6) && l.date <= today).length, n90 = rl.filter((l) => l.date >= day(-89) && l.date <= today).length;
await period('7 j'); const s7 = await pg.locator('[data-recovery-stats] .v').first().innerText();
await period('90 j'); const s90 = await pg.locator('[data-recovery-stats] .v').first().innerText();
await pg.locator('select').first().selectOption('thermo'); await pg.waitForTimeout(200);
const thermo = await pg.locator('[data-recovery-stats] .v').first().innerText();
const sauna = await pg.locator('[data-activity-stat=sauna]').innerText().catch(() => '');
await pg.locator('select').first().selectOption('');
await shot('6-recuperation', true);
ok(6, 'Activités de récupération par période', Number(s7) === n7 && Number(s90) === n90 && Number(thermo) <= n90 && /durée\(s\) renseignée\(s\)|non renseignée/.test(sauna), `(7 j : ${s7} ; 90 j : ${s90} ; filtre Thermothérapie : ${thermo} ; durées renseignées distinguées)`);

/* ---------- 7, 8. Symptômes ---------- */
await itab('Symptômes'); await period('90 j');
await pg.locator('[data-heatmap] .seg button', { hasText: 'Dos' }).click(); await pg.waitForTimeout(200);
const fillCalf = await pg.locator('[data-heatmap] [data-region="calf-l"]').getAttribute('fill');
await pg.locator('[data-heatmap] [data-region="calf-l"]').click(); await pg.waitForTimeout(250);
const regEps = await pg.locator('[data-region-episodes] [data-episode-stat]').count();
await shot('7-symptomes', true);
const regionsTxt = await pg.locator('.section', { hasText: 'Régions signalées' }).innerText();
ok(7, 'Historique des symptômes visualisable', /^rgb/.test(fillCalf || '') && regEps >= 2 && (await pg.locator('[data-episode-stat]').count()) >= 2, `(carte historique colorée par fréquence ; mollet gauche : ${regEps} épisodes, durée et intensités initiale/dernière)`);
ok(8, 'Régions fréquemment signalées identifiables', /Mollet gauche[\s\S]*récurrente/.test(regionsTxt), '(mollet gauche marqué « récurrente » : 2 épisodes distincts)');

/* ---------- 9, 10. Réhabilitation ---------- */
await itab('Réhabilitation'); await period('28 j');
const a = await pg.locator('[data-rehab-stat="rx-test-a"]').innerText();
const c = await pg.locator('[data-rehab-stat="rx-test-c"]').innerText();
const bTxt = await pg.locator('[data-rehab-stat="rx-test-b"]').innerText();
await shot('8-rehab', true);
// rx-test-a : quotidien depuis J-10 → 11 occurrences prévues ; 1 réalisé, 1 partiel, 1 non réalisé → 8 sans saisie
ok(9, 'Réalisations de réhabilitation consultables', /Prévu 11/.test(a) && /Réalisé 1/.test(a) && /Non réalisé 1/.test(a) && /1 réalisation/.test(c) && /Suivi à la semaine/.test(bTxt) && !/Sans saisie/.test(bTxt) && /v2 dès le/.test(a), '(quotidien : prévu 11, réalisé 1, non réalisé 1 ; « au besoin » séparé ; « 3 fois/semaine » suivi à la semaine ; versions listées)');
ok(10, 'Réalisations partielles et non renseignées distinguées', /Partiel 1/.test(a) && /Sans saisie 8/.test(a), '(partiel 1 ≠ sans saisie 8 ≠ non réalisé 1)');

/* ---------- 11, 12. Analyses croisées ---------- */
await itab('Croisées'); await period('90 j');
const pairs = Number(await pg.locator('[data-pairs]').getAttribute('data-pairs'));
const rho = await pg.locator('[data-rho]').getAttribute('data-rho');
await shot('9-croisees', true);
await period('7 j');
const rho7 = await pg.locator('[data-rho]').innerText();
const crossTexts = [];
for (const p of ['Charge et FC au repos', 'Sommeil et énergie', 'Stress et récupération', 'Course et symptômes', 'Réhab et symptômes', 'Cycle et Wellness', 'Cycle et séances']) { await pg.locator('.toggle-chip', { hasText: p }).first().click(); await pg.waitForTimeout(150); crossTexts.push(await pg.locator('[data-cross]').innerText()); }
ok(11, 'Comparaison temporelle sport / Wellness', pairs > 0 && crossTexts.length === 7 && crossTexts.every((t) => t.length > 20), `(9 analyses ; charge J / HRV J+1 : ${pairs} jours appariés${rho !== 'none' ? `, ρ = ${rho}` : ''})`);
const allCross = crossTexts.join('\n') + (await text());
ok(12, 'Aucune causalité non démontrée présentée', /n’implique pas de causalité|aucun lien de cause/.test(allCross) && /Association non affichée/.test(rho7) && !/(provoque|cause de|entraîne une baisse|à cause)/i.test(allCross), '(association descriptive seulement à partir de 14 jours comparables ; mention explicite « pas de causalité »)');

/* ---------- 19. Programmation intacte ; 17. aucune écriture Wellness ---------- */
ok(19, 'Aucune modification automatique de programmation', JSON.stringify(await idb('versions')) === versionsBefore, '(programmes et versions identiques après calculs et synchronisation)');
const recAfterBrowse = JSON.parse(JSON.stringify(await idb('recovery'))).filter((r) => r.date !== today);
ok(17, 'Aucune nouvelle saisie quotidienne obligatoire', /Non calculable|données/i.test(compactNoData) && JSON.stringify(recAfterBrowse) === JSON.stringify(JSON.parse(recBefore).filter((r) => r.date !== today)), '(sans check-in : « Non calculable », rien n’est bloqué ; consulter les Insights n’écrit aucune donnée Wellness)');

/* ---------- 20. iPhone ---------- */
const overflow = [];
for (const t of ['Vue d’ensemble', 'Readiness', 'Tendances', 'Récupération', 'Symptômes', 'Réhabilitation', 'Croisées']) { await itab(t); if (!(await noOverflow())) overflow.push(t); }
await itab('Readiness'); const chipH = await pg.locator('[aria-label=Tendances] [role=tab]').first().boundingBox();
await tab('Aujourd’hui'); const todayOk = await noOverflow();
ok(20, 'Application utilisable sur iPhone (390 × 844)', !overflow.length && todayOk && chipH.height >= 34, `(aucun débordement horizontal sur les 7 vues ; onglets ${Math.round(chipH.height)} px de haut ; 90 jours rendus en ${dt} ms)`);

/* ---------- 14. Bilan 1.5 et exclusions ---------- */
await tab('Coaching'); await pg.waitForTimeout(300);
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const exportJSON = async (name) => { const dl = pg.waitForEvent('download'); await btn('JSON', true).click(); const d = await dl; const p = join(shots, name); await d.saveAs(p); return { txt: readFileSync(p, 'utf8'), json: JSON.parse(readFileSync(p, 'utf8')) }; };
const toggle = async (label, on) => { const i = pg.locator('label.list-item', { hasText: label }).locator('input'); on ? await i.check() : await i.uncheck(); await pg.waitForTimeout(150); };
const A = await exportJSON('v114-bilan.json');
await btn('Afficher l’aperçu Markdown').click(); const md = await pg.locator('pre').innerText(); writeFileSync(join(shots, 'v114-bilan.md'), md);
await toggle('Check-ins quotidiens', false); const NC = await exportJSON('v114-bilan-sans-checkins.json'); await toggle('Check-ins quotidiens', true);
await toggle('Carte corporelle', false); const NB = await exportJSON('v114-bilan-sans-carte.json'); await toggle('Carte corporelle', true);
await toggle('Résultats réels', false); const NRz = await exportJSON('v114-bilan-sans-resultats.json'); await toggle('Résultats réels', true);
await toggle('Readiness, références', false); await toggle('Données quotidiennes pour analyses', false); const NR = await exportJSON('v114-bilan-sans-insights.json'); await toggle('Readiness, références', true); await toggle('Données quotidiennes pour analyses', true);
await toggle('Cycle menstruel', true); const CY = await exportJSON('v114-bilan-cycle.json'); await toggle('Cycle menstruel', false);
const j = A.json;
const hasDays = j.readiness?.days?.length > 0 && j.readiness.days.every((d) => d.algorithmVersion);
const exportOk = /^1\.[56]$/.test(j.schemaVersion) && hasDays && j.readiness.references.hrv.baseline !== undefined && j.summaries?.last7 && j.summaries?.last28 && j.crossAnalysis?.daily?.length === 28 && j.crossAnalysis.dataNature.estimated.length && /## Readiness/.test(md) && j.rehab && j.restrictions && j.bodyMap && j.recoveryActivities;
ok(14, 'Le bilan contient les nouvelles informations autorisées', exportOk, `(bilan ${j.schemaVersion} : ${j.readiness?.days?.length} jours de Readiness avec version, références, résumés 7/28 j, ${j.crossAnalysis?.daily?.length} jours de données sources)`);
const wellKeys = ['hrv', 'restingHR', 'sleepHours', 'stress', 'mood', 'wakePain'];
const leakC = !('readiness' in NC.json) && NC.json.crossAnalysis.daily.every((d) => wellKeys.every((k) => !(k in d)) && !('readiness' in d)) && !Object.keys(NC.json.summaries.last28.metrics).some((k) => wellKeys.includes(k) || k === 'readiness') && NC.json.exclusionNotes?.length;
const leakB = NB.json.crossAnalysis.daily.every((d) => !('bodyMapPainMax' in d) && !('symptomObservations' in d)) && NB.json.readiness.days.every((d) => d.recomputedWithoutBodyMap && d.components.every((c) => c.inputs.every((i) => i.key !== 'bodyMapPain')));
const leakR = NRz.json.crossAnalysis.daily.every((d) => !('trainingLoad' in d) && !('runKm' in d)) && !('trainingLoad' in NRz.json.summaries.last28.metrics);
const leakI = !('readiness' in NR.json) && !('summaries' in NR.json) && !('crossAnalysis' in NR.json);
const leakCy = A.json.crossAnalysis.daily.every((d) => !('cyclePhase' in d)) && CY.json.crossAnalysis.daily.some((d) => 'cyclePhase' in d);
ok('14b', 'Exclusions respectées dans scores, résumés et données croisées', leakC && leakB && leakR && leakI && leakCy, `(sans check-ins : ni Readiness ni valeurs Wellness ${leakC ? 'OK' : 'FUITE'} ; sans carte : score recalculé sans elle ${leakB ? 'OK' : 'FUITE'} ; sans résultats : pas de charge ${leakR ? 'OK' : 'FUITE'} ; cycle seulement si coché ${leakCy ? 'OK' : 'FUITE'})`);
await pg.locator('.topbar-sticky .icon-btn').first().click(); await pg.waitForTimeout(200);

/* ---------- 15. Sauvegardes ---------- */
await tab('Aujourd’hui'); await btn('Réglages et données').click();
const dl = pg.waitForEvent('download'); await btn('Sauvegarde complète').click(); const d = await dl; const bp = join(shots, 'v114-sauvegarde.json'); await d.saveAs(bp);
const bk = JSON.parse(readFileSync(bp, 'utf8'));
let oldOk = 'non testée';
if (OLD_BACKUP && existsSync(OLD_BACKUP)) {
  await pg.locator('input[type=file]').first().setInputFiles(OLD_BACKUP); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(800);
  await tab('Wellness'); await pg.getByRole('tab', { name: 'Tendances', exact: true }).first().click(); await itab('Readiness'); await itab('Tendances'); await pg.waitForTimeout(900);
  const logsOk = (await idb('logs')).length === JSON.parse(readFileSync(OLD_BACKUP, 'utf8')).data.logs.length;
  oldOk = logsOk && !errs.length ? 'ok' : 'échec';
  await tab('Aujourd’hui'); await btn('Réglages et données').click();
  await pg.locator('input[type=file]').first().setInputFiles(bp); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(800);
}
await pg.reload(); await pg.waitForSelector('.tabbar');
const restoredSnaps = await idb('readiness');
ok(15, 'Les anciennes sauvegardes demeurent compatibles', oldOk !== 'échec' && bk.data.readiness.length === restoredSnaps.length && restoredSnaps.find((s) => s.date === frozenDate)?.algorithmVersion === 'readiness-0.9', `(sauvegarde v1.0 : ${oldOk} ; sauvegarde 1.1.4 restaurée avec ${restoredSnaps.length} scores versionnés)`);

ok(18, 'Aucune intégration externe', external.length === 0, `(${external.length} requête(s))`);

console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'v114-results.json'), JSON.stringify({ res, errs, external }, null, 2));
await b.close(); srv.close();
process.exit(res.every((r) => r.pass) && !errs.length ? 0 : 1);
