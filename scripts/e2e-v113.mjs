/**
 * Tests v1.1.3 — Soins & Réhabilitation (24 critères) + mise à niveau depuis la v1.1.2 + anciennes sauvegardes.
 *   node scripts/build.mjs && node scripts/e2e-v113.mjs <dist-v1.1.2> <sauvegarde-v1.0.json>
 */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const NEW = join(process.cwd(), 'dist'); const OLD = process.argv[2]; const OLD_BACKUP = process.argv[3];
let root = OLD || NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f)); }).listen(5304);

const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const b = await browser.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const pg = await ctx.newPage(); const errs = []; const external = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://localhost:5304') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
const shot = (n) => pg.screenshot({ path: join(shots, `v113-${n}.png`) });
const btn = (n, exact = false) => pg.getByRole('button', { name: n, exact }).first();
// Le dimanche, les anciennes versions (≤ 1.2.1) affichent l'icône de la carte « Bilan hebdomadaire prêt » en très grand, par-dessus la barre d'onglets (corrigé en 1.2.2) : clic direct sur l'onglet.
const tab = async (n) => { await pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await pg.waitForTimeout(250); };
// RC1 : Wellness réorganisé en 4 espaces ; les anciens noms d'onglets sont traduits vers le nouveau chemin (couverture inchangée).
const WMAP = { 'Carte corporelle': ['Corps & Soins', 'Carte corporelle'], 'Soins & Réhab': ['Corps & Soins', 'Soins & Réhab'], 'Historique': ['Récupération', 'Journal'], 'Récupération': ['Récupération', 'Activités'], 'Insights': ['Tendances'] };
const sub = async (n) => { for (const x of (WMAP[n] || [n])) { const l = pg.getByRole('tab', { name: x, exact: true }).first(); if (!(await l.count())) continue; await l.click(); await pg.waitForTimeout(200); } }; // étapes absentes ignorées (ancienne version avant migration)
const care = async (n) => { await pg.locator('.seg button').filter({ hasText: new RegExp(`^${n}`) }).first().click(); await pg.waitForTimeout(200); };
const sheet = () => pg.locator('.sheet').last();
const sheetPrimary = async (txt = 'Enregistrer') => { await sheet().locator('.btn.primary').filter({ hasText: txt }).first().click(); await pg.waitForTimeout(400); };
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const iso = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const day = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return iso(d); };
const today = day(0);
const goDate = async (target) => { // DateBar Wellness : navigation jusqu'à la date cible (passée)
  await pg.getByRole('button', { name: 'Auj.' }).click().catch(() => {}); await pg.waitForTimeout(100);
  let k = Math.round((new Date(today) - new Date(target)) / 86400000);
  while (k-- > 0) { await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.waitForTimeout(60); }
};

await pg.goto('http://localhost:5304/'); await pg.waitForSelector('text=Bienvenue');

/* ---------- Données v1.1.2 : pastille Physiothérapie déjà enregistrée ---------- */
if (OLD) {
  await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(900);
  await tab('Wellness'); await sub('Récupération');
  await pg.locator('.pill[data-activity="physio"]').first().click(); await pg.waitForTimeout(400);
  const before = { logs: (await idb('logs')).length, rec: (await idb('recoveryLogs')).length, eps: (await idb('symptomEpisodes')).length };
  root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500);
  const meta = await pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, s: Array.from(r.result.objectStoreNames) }); r.result.close(); }; }));
  const after = { logs: (await idb('logs')).length, rec: (await idb('recoveryLogs')).length, eps: (await idb('symptomEpisodes')).length };
  ok('M1', 'Migration non destructive 1.1.2 → 1.1.3 (IndexedDB v3 → v4)', meta.v >= 4 && ['careVisits', 'rehabPrescriptions', 'rehabVersions', 'rehabCompletions', 'restrictions'].every((s) => meta.s.includes(s)) && JSON.stringify(before) === JSON.stringify(after), `(base v${meta.v}, ${JSON.stringify(after)})`);
} else { await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(900); await tab('Wellness'); await sub('Récupération'); await pg.locator('.pill[data-activity="physio"]').first().click(); await pg.waitForTimeout(400); }

const versionsBefore = JSON.stringify(await idb('versions'));
const tonnageLogs = async () => { let t = 0; for (const l of await idb('logs')) if (l.status !== 'skipped') for (const e of l.exercises) for (const s of e.sets) if (s.done && s.load && s.reps) t += s.load * s.reps; return Math.round(t); };
const tonBefore = await tonnageLogs();

/* ---------- 2. Compléter une pastille Physiothérapie existante ---------- */
await tab('Wellness'); await sub('Récupération');
await pg.locator('.pill[data-activity="physio"]').first().locator('.more').click(); await pg.waitForSelector('.sheet');
await sheet().getByRole('button', { name: /Compléter : créer la consultation détaillée/ }).click(); await pg.waitForTimeout(400);
await sheet().locator('.field').filter({ hasText: 'Motif' }).locator('input').fill('Gêne tibiale à la course');
await sheet().locator('.field').filter({ hasText: 'Recommandations' }).locator('textarea').fill('Réduire le volume de course 2 semaines');
await sheetPrimary();
let V = await idb('careVisits'); let R = await idb('recoveryLogs');
const physioLogs = R.filter((l) => l.activityId === 'physio' && l.date === today);
const pv = V.find((v) => v.proType === 'physio');
ok(2, 'Compléter une activité professionnelle déjà enregistrée', pv && physioLogs.length === 1 && pv.recoveryLogId === physioLogs[0].id && physioLogs[0].appointmentId === pv.id && pv.reason === 'Gêne tibiale à la course', '(même activité, liée par identifiants stables)');

/* ---------- 1. Consultation rapide ---------- */
await sub('Soins & Réhab'); await care('Consultations');
const t0 = Date.now();
await btn('Consultation', true).click(); await pg.waitForSelector('.sheet');
await sheet().locator('.toggle-chip').filter({ hasText: /^Ostéopathie$/ }).click();
await sheetPrimary();
V = await idb('careVisits'); R = await idb('recoveryLogs');
const ov = V.find((v) => v.proType === 'osteo');
ok(1, 'Créer une consultation professionnelle rapidement', ov && ov.status === 'done' && ov.date === today, `(3 touches, ${((Date.now() - t0) / 1000).toFixed(1)} s automatisées)`);

/* ---------- 3. Comptée une seule fois ---------- */
await pg.locator(`[data-visit="${ov.id}"]`).click(); await pg.waitForSelector('.sheet');
await sheet().locator('.field').filter({ hasText: 'Motif' }).locator('input').fill('Bilan cheville');
await sheetPrimary();
R = await idb('recoveryLogs');
const osteoLogs = R.filter((l) => l.activityId === 'osteo' && l.appointmentId === ov.id);
ok(3, 'Une consultation réalisée n’est comptabilisée qu’une seule fois', osteoLogs.length === 1 && R.filter((l) => l.activityId === 'osteo').length === 1, '(ré-enregistrée : toujours une seule activité « Ostéopathie »)');

/* ---------- 4. Consultation future ---------- */
const recBefore = (await idb('recoveryLogs')).length;
await btn('Consultation', true).click(); await pg.waitForSelector('.sheet');
await sheet().locator('input[type=date]').first().fill(day(7));
await sheet().locator('.toggle-chip').filter({ hasText: /^Physiothérapie$/ }).click();
await sheetPrimary();
V = await idb('careVisits'); const fut = V.find((v) => v.date === day(7));
ok(4, 'Une consultation future n’est pas comptabilisée comme réalisée', fut?.status === 'planned' && !fut.recoveryLogId && (await idb('recoveryLogs')).length === recBefore && (await pg.locator('.section').filter({ hasText: 'À venir' }).locator(`[data-visit="${fut.id}"]`).count()) === 1);

/* ---------- 5-6. Régions + symptômes existants ---------- */
await sub('Carte corporelle');
await btn('Dos', true).click(); await pg.locator('.screen [data-region="hamstring-l"]').click();
await btn(/Enregistrer 1 région/).click(); await pg.waitForSelector('.sheet'); await sheet().locator('.btn.primary').first().click(); await pg.waitForTimeout(400);
const epsBefore = JSON.stringify(await idb('symptomEpisodes'));
await sub('Soins & Réhab'); await care('Consultations');
await pg.locator(`[data-visit="${ov.id}"]`).click(); await pg.waitForSelector('.sheet');
await sheet().getByRole('button', { name: /Choisir sur la carte/ }).click(); await pg.waitForTimeout(300);
await sheet().getByRole('button', { name: 'Dos', exact: true }).click();
await sheet().locator('[data-region="calf-l"]').click(); await sheet().locator('[data-region="calf-r"]').click();
await sheet().getByRole('button', { name: 'Face', exact: true }).click(); await sheet().locator('[data-region="knee-l"]').click();
await shot('1-regions');
await sheet().locator('.btn.primary').filter({ hasText: 'Valider' }).click(); await pg.waitForTimeout(300);
const tous = sheet().getByRole('button', { name: /Tous les symptômes/ });
if (await tous.count()) await tous.click();
const epChips = sheet().locator('.field').filter({ hasText: 'Symptômes associés' }).locator('.toggle-chip');
const nChips = await epChips.count();
for (let i = 0; i < nChips; i++) await epChips.nth(i).click();
await shot('2-consultation');
await sheetPrimary();
V = await idb('careVisits'); const ov2 = V.find((v) => v.id === ov.id);
ok(5, 'Associer plusieurs régions corporelles à une consultation', ov2.regionIds?.join() === 'calf-l,calf-r,knee-l', `(${ov2.regionIds?.join(', ')} — face et dos)`);
ok(6, 'Associer plusieurs symptômes existants', (ov2.episodeIds?.length || 0) >= 2 && JSON.stringify(await idb('symptomEpisodes')) === epsBefore, `(${ov2.episodeIds?.length} épisodes liés ; aucun épisode créé, résolu ni modifié)`);

/* ---------- 7-8. Prescriptions et fréquences ---------- */
const start = day(-7);
const newRx = async ({ name, freq, sets, reps, load, fromVisit = false, times }) => {
  if (fromVisit) { await pg.locator(`[data-visit="${ov.id}"]`).click(); await pg.waitForSelector('.sheet'); await sheet().getByRole('button', { name: /Prescrire un exercice/ }).click(); }
  else { await care('Réhabilitation'); await pg.getByRole('button', { name: '+ Nouvelle' }).click(); }
  await pg.waitForTimeout(250);
  const s = sheet();
  await s.locator('input[placeholder="ex. Tibialis raises"]').fill(name);
  await s.locator('.field').filter({ hasText: 'Fréquence' }).locator('.toggle-chip').filter({ hasText: freq }).click();
  if (times) await s.locator('.field').filter({ hasText: 'Fréquence' }).locator('.scale button').filter({ hasText: new RegExp(`^${times}$`) }).click();
  if (sets) await s.locator('.field').filter({ hasText: /^Séries/ }).locator('input').fill(String(sets));
  if (reps) await s.locator('.field').filter({ hasText: /^Répétitions/ }).locator('input').fill(String(reps));
  if (load) await s.locator('.field').filter({ hasText: /^Charge/ }).locator('input').fill(load);
  await s.locator('.field').filter({ hasText: /^Début/ }).locator('input').fill(start);
  await s.locator('.btn.primary').filter({ hasText: 'Enregistrer' }).first().click(); await pg.waitForTimeout(400);
  if (fromVisit) { await pg.locator('.sheet').last().locator('.btn.primary').filter({ hasText: 'Enregistrer' }).last().click(); await pg.waitForTimeout(300); }
};
await newRx({ name: 'Tibialis raises', freq: 'Tous les jours', sets: 3, reps: 8, fromVisit: true });
await sub('Soins & Réhab');
await newRx({ name: 'Calf raises excentriques', freq: 'X fois / semaine', sets: 3, reps: 15, load: '10 kg', times: 3 });
await newRx({ name: 'Isométrie quadriceps', freq: 'Jours de repos', sets: 4 });
await newRx({ name: 'Activation fessiers', freq: 'Jours d’entraînement', sets: 2, reps: 15 });
await newRx({ name: 'Respiration diaphragmatique', freq: 'Plusieurs fois / jour' });
await newRx({ name: 'Mobilité cheville', freq: 'Au besoin' });
const RX = await idb('rehabPrescriptions');
const rx = (n) => RX.find((p) => p.name === n);
await shot('3-prescriptions');
ok(7, 'Créer des prescriptions de réhabilitation', RX.length === 6 && rx('Tibialis raises').visitId === ov.id && (await idb('rehabVersions')).length === 6, '(depuis une consultation et depuis Réhabilitation ; version 1 enregistrée)');
ok(8, 'Définir différentes fréquences de réalisation', ['daily', 'per_week', 'rest_days', 'training_days', 'multi_daily', 'as_needed'].every((k) => RX.some((p) => p.frequency.kind === k)) && rx('Calf raises excentriques').frequency.days.join() === '1,3,5' && rx('Respiration diaphragmatique').frequency.times === 2, '(7 types disponibles ; 3×/sem. → lun, mer, ven proposés et modifiables)');

/* ---------- 9-10. Apparition dans la programmation, jours d'entraînement / de repos ---------- */
const versions = await idb('versions'); const progs = await idb('programs');
const kvs = (await idb('kv')).find((x) => x.key === 'settings')?.value || {};
const prog = progs.find((p) => p.id === kvs.activeProgramId) || progs[0];
const content = versions.find((v) => v.programId === prog.id && v.version === prog.activeVersion).content;
const sessionDates = new Set(content.phases.flatMap((ph) => ph.weeks.flatMap((w) => w.sessions.map((s) => s.date))));
for (const l of await idb('logs')) if (l.status !== 'skipped') sessionDates.add(l.date);
let T = null, Rd = null; for (let k = 0; k <= 6; k++) { const d = day(-k); if (!T && sessionDates.has(d)) T = d; }
// RC4 : jour de repos strictement passé (si aujourd'hui est un jour de repos, une modification « à partir d'aujourd'hui » le concernerait)
for (let k = 1; k <= 7; k++) { const d = day(-k); if (!Rd && !sessionDates.has(d)) Rd = d; }
const rowsAt = async (d) => { await care('Réhabilitation'); await goDate(d); await pg.waitForTimeout(250); return pg.locator('[data-rehab-day] [data-rx-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-rx-row'))); };
const dueT = await rowsAt(T); const dueR = await rowsAt(Rd);
const dow = (d) => { const g = new Date(d + 'T12:00:00').getDay(); return g === 0 ? 7 : g; };
const expect = (d, train) => ['Tibialis raises', 'Respiration diaphragmatique', train ? 'Activation fessiers' : 'Isométrie quadriceps', ...([1, 3, 5].includes(dow(d)) ? ['Calf raises excentriques'] : [])].map((n) => rx(n).id).sort().join();
await goDate(today);
await tab('Aujourd’hui'); await pg.waitForTimeout(300);
const todayRows = await pg.locator('[data-rehab-day] [data-rx-row]').count();
await shot('4-aujourdhui');
ok(9, 'Les exercices apparaissent automatiquement dans la programmation', dueT.slice().sort().join() === expect(T, true) && todayRows >= 3, `(jour d’entraînement ${T} : ${dueT.length} exercices ; « Au besoin » jamais dû)`);
ok(10, 'Les exercices apparaissent aussi les jours de repos', dueR.slice().sort().join() === expect(Rd, false), `(jour de repos ${Rd} : ${dueR.length} exercices, dont l’isométrie « jours de repos »)`);

/* ---------- 11-13. Réalisation, modification, historique ---------- */
await tab('Wellness'); await sub('Soins & Réhab'); await care('Réhabilitation'); await goDate(Rd);
const tib = rx('Tibialis raises');
await pg.locator(`[data-rx-row="${tib.id}"] .check`).first().click(); await pg.waitForTimeout(400);
let C = await idb('rehabCompletions'); const c1 = C.find((c) => c.prescriptionId === tib.id && c.date === Rd);
ok(11, 'Confirmer la réalisation en un clic', c1?.status === 'done' && c1.prescribed.sets === 3 && c1.prescribed.reps === 8, '(paramètres prescrits figés dans la réalisation)');
// Réalisation partielle avec charge sur un exercice chargé (ne doit pas compter dans le volume sportif)
const calf = rx('Calf raises excentriques');
let dCalf = null; for (let k = 0; k <= 6 && !dCalf; k++) { const d = day(-k); if ([1, 3, 5].includes(dow(d)) && dow(d) <= (dow(today) || 7)) dCalf = d; }
await goDate(dCalf || today);
await pg.getByRole('button', { name: 'Détails Calf raises excentriques' }).click(); await pg.waitForSelector('.sheet');
await sheet().getByRole('button', { name: /^Partiel/ }).click();
await sheet().locator('.field').filter({ hasText: /^Séries/ }).locator('input').first().fill('2');
await sheet().locator('.field').filter({ hasText: /^Charge/ }).locator('input').first().fill('10 kg');
await shot('5a-realisation');
await sheetPrimary();
// Modification : 3 × 8 → 3 × 12 à partir d'aujourd'hui
await care('Réhabilitation'); await pg.locator(`[data-rx="${tib.id}"]`).click(); await pg.waitForSelector('.sheet');
await sheet().locator('.field').filter({ hasText: /^Répétitions/ }).locator('input').fill('12');
await sheetPrimary();
const vs = (await idb('rehabVersions')).filter((v) => v.prescriptionId === tib.id).sort((a, z) => a.version - z.version);
const txtToday = await (async () => { await goDate(today); return pg.locator(`[data-rx-row="${tib.id}"]`).innerText(); })();
const txtPast = await (async () => { await goDate(Rd); return pg.locator(`[data-rx-row="${tib.id}"]`).innerText(); })();
C = await idb('rehabCompletions'); const c1b = C.find((c) => c.id === c1.id);
await shot('5-versions');
ok(12, 'Une modification de prescription adapte les exercices futurs', vs.length === 2 && vs[1].params.reps === 12 && vs[1].effectiveFrom === today && /3 × 12/.test(txtToday), '(v2 « 3 × 12 » dès aujourd’hui)');
ok(13, 'Les réalisations historiques restent intactes', c1b.prescribed.reps === 8 && /3 × 8/.test(txtPast) && c1b.versionId.endsWith('@v1'), `(réalisation du ${Rd} : prescrit 3 × 8, version 1)`);
await goDate(today);

/* ---------- 14. Restrictions : créer, prolonger, lever ---------- */
await care('Restrictions');
await btn('Restriction', true).click(); await pg.waitForSelector('.sheet');
await sheet().locator('input[placeholder="ex. Limiter temporairement la course"]').fill('Limiter temporairement la course');
await sheet().locator('.toggle-chip').filter({ hasText: /^Course$/ }).click();
await sheet().locator('.field').filter({ hasText: 'Adaptations' }).locator('textarea').fill('Remplacer par du vélo ou du rameur');
await sheet().locator('.field').filter({ hasText: /^Fin/ }).locator('input').fill(day(5));
await sheetPrimary();
await btn('Restriction', true).click(); await pg.waitForSelector('.sheet');
await sheet().locator('input[placeholder="ex. Limiter temporairement la course"]').fill('Éviter les wall balls');
await sheet().locator('.field').filter({ hasText: 'Exercices concernés' }).locator('input').fill('Wall balls');
await sheetPrimary();
let RS = await idb('restrictions'); const run = RS.find((r) => r.description.startsWith('Limiter')); const wb = RS.find((r) => r.description.startsWith('Éviter'));
await pg.locator(`[data-restriction="${run.id}"]`).click(); await pg.waitForSelector('.sheet');
await sheet().locator('.card').filter({ hasText: 'Prolonger jusqu’au' }).locator('input').fill(day(30));
await sheet().getByRole('button', { name: 'Prolonger', exact: true }).click(); await pg.waitForTimeout(400);
await pg.locator(`[data-restriction="${wb.id}"]`).click(); await pg.waitForSelector('.sheet');
await sheet().getByRole('button', { name: 'Lever', exact: true }).click(); await pg.waitForTimeout(400);
RS = await idb('restrictions'); const run2 = RS.find((r) => r.id === run.id), wb2 = RS.find((r) => r.id === wb.id);
await shot('6-restrictions');
ok(14, 'Créer, prolonger et lever une restriction', run2.endDate === day(30) && run2.status === 'active' && run2.history.some((h) => /Prolongée/.test(h.change)) && wb2.status === 'lifted' && wb2.liftedDate === today, '(course limitée prolongée de 25 jours ; restriction wall balls levée)');

/* ---------- 15-17. Visibles dans Entraînement, avertissements, programme intact ---------- */
await tab('Aujourd’hui'); await pg.waitForTimeout(300);
const banner = await pg.locator('.restriction-banner').first().innerText().catch(() => '');
// Séance à venir contenant une course (Run Zone 2) et des exercices non concernés
const runSession = content.phases.flatMap((ph) => ph.weeks.flatMap((w) => w.sessions)).find((s) => s.date >= today && s.date <= day(25) && s.blocks.some((bk) => bk.exercises.some((e) => /run/i.test(e.name))));
await tab('Programme'); await pg.waitForTimeout(200);
const rehabWeek = await pg.locator('[data-rehab-week]').count();
const openSession = async (s) => { const w = content.phases.flatMap((ph) => ph.weeks).find((x) => x.sessions.some((y) => y.id === s.id)); const hdr = pg.locator('.card.tight > button.row').filter({ hasText: `Semaine ${w.number}` }).first(); if (!(await pg.locator('.list-item').filter({ hasText: s.name }).count()) || !(await hdr.locator('..').locator('.list-item').count())) await hdr.click(); await pg.waitForTimeout(150); await hdr.locator('..').locator('.list-item').filter({ hasText: s.name }).first().click(); await pg.waitForTimeout(300); };
await openSession(runSession);
const warnRun = await pg.locator('.ex').filter({ hasText: 'Run' }).locator('.restriction-warn').count();
const warnOther = await pg.locator('.ex').filter({ hasNotText: 'Run' }).locator('.restriction-warn').count();
const detailBanner = await pg.locator('.restriction-banner').count();
const detailRehab = await pg.locator('[data-rehab-day]').count();
await shot('7-seance-avertissement');
ok(15, 'Les restrictions actives sont visibles dans Entraînement', /Limiter temporairement la course/.test(banner) && !/wall balls/i.test(banner) && detailBanner === 1 && rehabWeek >= 1 && detailRehab === 1, '(Aujourd’hui, détail de séance, vue hebdomadaire ; la restriction levée n’apparaît plus)');
ok(16, 'Avertissement sur les exercices concernés (correspondance explicite)', warnRun >= 1 && warnOther === 0, `(« ${runSession.name} » ${runSession.date} : avertissement sur la course uniquement)`);
ok(17, 'La programmation sportive n’est pas modifiée automatiquement', JSON.stringify(await idb('versions')) === versionsBefore, '(programmes et versions identiques, aucune prescription copiée)');

/* ---------- 18. Statistiques sportives non faussées ---------- */
await pg.locator('.topbar-sticky .icon-btn').first().click().catch(() => {});
await tab('Programme'); await pg.getByRole('tab', { name: 'Performances' }).click(); await pg.waitForTimeout(300); // V1.2.1 : Progression → Programme › Performances
const chips = await pg.locator('.toggle-chips .toggle-chip').allInnerTexts();
const tonAfter = await tonnageLogs();
ok(18, 'Les données de réhabilitation ne faussent pas les statistiques sportives', tonAfter === tonBefore && !chips.some((c) => /Tibialis|Calf raises|Isométrie|Activation/.test(c)), '(volume, 1RM et listes d’exercices calculés uniquement sur les séances)');

/* ---------- 19-20. Export et autorisations ---------- */
await tab('Coaching'); await pg.waitForTimeout(300);
if (new Date().getDay() !== 0 && await pg.getByRole('button', { name: 'Semaine suivante' }).isEnabled()) { await pg.getByRole('button', { name: 'Semaine suivante' }).click(); await pg.waitForTimeout(250); }
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const exportJSON = async (name) => { const dl = pg.waitForEvent('download'); await btn('JSON', true).click(); const d = await dl; const p = join(shots, name); await d.saveAs(p); return { txt: readFileSync(p, 'utf8'), json: JSON.parse(readFileSync(p, 'utf8')) }; };
const toggle = async (label, on) => { const i = pg.locator('label.list-item', { hasText: label }).locator('input'); on ? await i.check() : await i.uncheck(); await pg.waitForTimeout(150); };
const A = await exportJSON('v113-bilan.json');
await btn('Afficher l’aperçu Markdown').click(); const md = await pg.locator('pre').innerText(); writeFileSync(join(shots, 'v113-bilan.md'), md);
await toggle('Données médicales sensibles', true); const S = await exportJSON('v113-bilan-sensible.json'); await toggle('Données médicales sensibles', false);
await toggle('Consultations professionnelles', false); const NC = await exportJSON('v113-bilan-sans-consultations.json'); await toggle('Consultations professionnelles', true);
await toggle('Carte corporelle', false); const NB = await exportJSON('v113-bilan-sans-carte.json'); await toggle('Carte corporelle', true);
await toggle('Réhabilitation', false); await toggle('Restrictions', false); const NR = await exportJSON('v113-bilan-sans-rehab.json'); await toggle('Réhabilitation', true); await toggle('Restrictions', true);
const j = A.json;
const visitsWeek = j.careVisits?.visits || [];
const tibEx = j.rehab?.prescriptions.find((p) => p.id === tib.id);
const exportOk = Number(j.schemaVersion.split('.')[1]) >= 4 && visitsWeek.length >= 2 && j.careVisits.upcoming.some((v) => v.id === fut.id) && tibEx?.modifiedThisWeek && tibEx.versionsThisWeek[0].version === 2 && j.rehab.completions.some((c) => c.status === 'partial' && c.actual.sets === 2) && j.restrictions.newIds.length === 2 && j.restrictions.liftedIds.includes(wb.id) && j.restrictions.activeIds.includes(run.id) && /## Réhabilitation/.test(md) && /## Restrictions/.test(md) && /## Consultations/.test(md);
ok(19, 'Les nouvelles données sont exportables dans le bilan hebdomadaire', exportOk, `(bilan 1.4 : ${visitsWeek.length} consultations, ${j.rehab?.prescriptions.length} prescriptions, ${j.rehab?.completions.length} réalisations, ${j.restrictions?.restrictions.length} restrictions)`);
const leakSens = ['Gêne tibiale', 'Réduire le volume', 'Bilan cheville'].filter((w) => A.txt.includes(w));
const sensOk = S.txt.includes('Réduire le volume') && S.json.careVisits.textFieldsIncluded === true;
const visitIds = V.map((v) => v.id);
const leakVisits = visitIds.filter((id) => NC.txt.includes(id));
const leakEps = NB.txt.includes('"episodeIds": [\n') ? (NB.json.careVisits.visits.some((v) => v.episodeIds.length) || NB.json.rehab.prescriptions.some((p) => p.episodeIds.length)) : false;
const noRehab = !('rehab' in NR.json) && !('restrictions' in NR.json) && NR.json.careVisits.visits.every((v) => !v.prescriptionIds.length && !v.restrictionIds.length);
ok(20, 'Les autorisations d’exportation sont respectées', !leakSens.length && sensOk && !leakVisits.length && !('careVisits' in NC.json) && !leakEps && !('bodyMap' in NB.json) && noRehab,
  `(sans « sensibles » : aucun texte de consultation${leakSens.length ? ` FUITE ${leakSens}` : ''} ; sans consultations : aucun identifiant de consultation${leakVisits.length ? ` FUITE ${leakVisits}` : ''} ; sans carte : aucun épisode ; sans réhab/restrictions : aucune référence croisée)`);
await pg.locator('.topbar-sticky .icon-btn').first().click(); await pg.waitForTimeout(200);

/* ---------- Ergonomie Body Map ---------- */
await tab('Wellness'); await sub('Aujourd’hui');
const sect = pg.locator('.section').filter({ hasText: 'Symptômes à suivre' }).first();
await sect.getByRole('button', { name: /Mise à jour groupée/ }).click(); await pg.waitForSelector('.sheet');
await sheet().locator('.scale button').nth(2).click(); await sheet().locator('.btn.primary').click(); await pg.waitForTimeout(400);
const O = await idb('symptomObservations'); const actEps = (await idb('symptomEpisodes')).filter((e) => e.status === 'active');
const grouped = actEps.filter((e) => O.some((o) => o.episodeId === e.id && o.date === today && o.intensity === 2)).length;
await sect.locator('.section-title > button').first().click(); await pg.waitForTimeout(300);
const collapsedCards = await pg.locator('[data-episode]').count();
const kvAfter = (await idb('kv')).find((x) => x.key === 'settings').value;
await pg.reload(); await pg.waitForSelector('.tabbar'); await tab('Wellness'); await sub('Aujourd’hui');
const stillCollapsed = (await pg.locator('[data-episode]').count()) === 0;
await pg.locator('.section').filter({ hasText: 'Symptômes à suivre' }).locator('.section-title > button').first().click(); await pg.waitForTimeout(200);
await sub('Carte corporelle'); await btn('Face', true).click(); await btn('Bas ⤢', true).click().catch(async () => { await pg.getByRole('button', { name: 'Agrandir le bas du corps' }).click(); }); await pg.waitForTimeout(250);
const boxZoom = await pg.locator('.screen [data-region="shin-medial-l"]').boundingBox();
await pg.getByRole('button', { name: 'Silhouette entière' }).click(); await pg.waitForTimeout(250);
const boxAll = await pg.locator('.screen [data-region="shin-medial-l"]').boundingBox();
await pg.getByRole('button', { name: 'Agrandir le bas du corps' }).click(); await pg.waitForTimeout(250); await shot('8-zoom-bas');
ok('BM', 'Body Map : section repliable, mise à jour groupée, zoom des petites régions', grouped === actEps.length && actEps.length >= 2 && collapsedCards === 0 && kvAfter.ui?.symptomsCollapsed === true && stillCollapsed && boxZoom.width >= 1.9 * boxAll.width && boxZoom.width >= 18,
  `(${grouped} symptômes mis à jour d’un geste ; face interne du tibia : ${boxAll.width.toFixed(0)} px → ${boxZoom.width.toFixed(0)} px de large, ${boxAll.height.toFixed(0)} → ${boxZoom.height.toFixed(0)} px de haut)`);
await pg.getByRole('button', { name: 'Silhouette entière' }).click();

/* ---------- 21. Sauvegardes ---------- */
await tab('Aujourd’hui'); await btn('Réglages et données').click();
const dl = pg.waitForEvent('download'); await btn('Sauvegarde complète').click(); const d = await dl; const bp = join(shots, 'v113-sauvegarde.json'); await d.saveAs(bp);
const bk = JSON.parse(readFileSync(bp, 'utf8')); const counts = Object.fromEntries(['careVisits', 'rehabPrescriptions', 'rehabVersions', 'rehabCompletions', 'restrictions'].map((k) => [k, bk.data[k].length]));
let oldOk = 'non testée';
if (OLD_BACKUP && existsSync(OLD_BACKUP)) {
  await pg.locator('input[type=file]').first().setInputFiles(OLD_BACKUP); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(600);
  await tab('Wellness'); await sub('Soins & Réhab'); await care('Réhabilitation');
  oldOk = (await idb('careVisits')).length === 0 && (await idb('logs')).length === JSON.parse(readFileSync(OLD_BACKUP, 'utf8')).data.logs.length && (await pg.locator('text=Aucune prescription.').count()) === 1 ? 'ok' : 'échec';
  await tab('Aujourd’hui'); await btn('Réglages et données').click();
  await pg.locator('input[type=file]').first().setInputFiles(bp); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(600);
}
await pg.reload(); await pg.waitForSelector('.tabbar');
const restored = Object.fromEntries(await Promise.all(Object.keys(counts).map(async (k) => [k, (await idb(k)).length])));
ok(21, 'Les anciennes sauvegardes demeurent compatibles', JSON.stringify(restored) === JSON.stringify(counts) && oldOk !== 'échec', `(sauvegarde v1.0 : ${oldOk} ; 1.1.3 restaurée : ${JSON.stringify(restored)})`);

ok(24, 'Aucune intégration externe', external.length === 0, `(${external.length} requête(s))`);

console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'v113-results.json'), JSON.stringify({ res, errs, external }, null, 2));
await b.close(); srv.close();
process.exit(res.every((r) => r.pass) && !errs.length ? 0 : 1);
