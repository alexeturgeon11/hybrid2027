/**
 * Tests v1.1 « carnet sans chronomètre » + migration depuis la v1.0 déployée.
 *   node scripts/build.mjs && node scripts/e2e-v11.mjs [chemin/vers/ancien-dist]
 * Le même serveur (même origine, donc même IndexedDB) sert d'abord l'ancienne version puis la nouvelle.
 */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const NEW = join(process.cwd(), 'dist');
const OLD = process.argv[2];
let root = OLD || NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f)); }).listen(5301);

const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const b = await browser.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const shot = (n) => pg.screenshot({ path: join(shots, `v11-${n}.png`) });
const btn = (n, exact = false) => pg.getByRole('button', { name: n, exact }).first();
const sheet = async (l) => { await pg.locator('.sheet .btn').filter({ hasText: l }).last().click(); await pg.waitForTimeout(300); };
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); r.result.close(); }; }; }), store);
const counts = async () => Object.fromEntries(await Promise.all(['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'references', 'reviews'].map(async (s) => [s, (await idb(s)).length])));

await pg.goto('http://localhost:5301/'); await pg.waitForSelector('text=Bienvenue');

/* ---------- Phase A : données créées avec l'ANCIENNE version ---------- */
let before = null, oldInProgress = null;
if (OLD) {
  await btn('Importer mon programme').click(); await btn('Exemple 12 semaines').click(); await pg.waitForSelector('text=Aperçu');
  await btn('Confirmer l’importation').click(); await sheet('Importer');
  await pg.getByRole('button', { name: 'Aujourd’hui' }).click();
  await btn('Commencer l’entraînement').click(); await pg.locator('.timer-bar').getByRole('button', { name: 'Commencer' }).click();
  await pg.waitForSelector('.wk-clock'); // ancienne version : chronomètre présent
  await pg.locator('.set-row .check').first().click(); await pg.waitForTimeout(500);
  await pg.locator('.wk-header .icon-btn').first().click(); await pg.waitForTimeout(400);
  await pg.getByRole('button', { name: 'Réglages et données' }).click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(800);
  before = await counts();
  oldInProgress = (await idb('logs')).find((l) => l.status === 'in_progress');
  console.log('Données v1.0 :', JSON.stringify(before), '| séance en cours v1.0 :', !!oldInProgress);
  // Mise à jour : la même adresse sert maintenant la nouvelle version
  root = NEW; await pg.reload(); await pg.waitForTimeout(600);
} else {
  await pg.getByRole('button', { name: 'Réglages et données' }).click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(800);
}
const version = await pg.evaluate(() => document.body.innerHTML.length > 0);

/* ---------- 10. Données historiques après mise à jour ---------- */
if (OLD) {
  const after = await counts();
  const same = Object.keys(before).every((k) => after[k] === before[k]);
  const inProg = (await idb('logs')).find((l) => l.id === oldInProgress?.id);
  ok(10, 'Retrouver toutes mes données historiques après la mise à jour', same && inProg && inProg.exercises[0].sets[0].done, `(${JSON.stringify(after)})`);
  // La séance v1.0 en cours (avec ancien chronomètre) se reprend sans chronomètre
  await pg.getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(300);
  await pg.locator('text=Séance en cours').click(); await pg.waitForSelector('.wk-header');
  ok('10b', 'Reprendre une séance commencée en v1.0, sans chronomètre', (await pg.locator('.wk-clock').count()) === 0 && (await pg.locator('.check.on').count()) >= 1);
  await pg.locator('.wk-header .icon-btn').first().click(); await pg.waitForTimeout(300);
  await pg.locator('.tabbar').getByRole('button', { name: 'Programme' }).click(); await btn('Mes programmes').click();
  await pg.locator('.card').filter({ hasText: 'Démo' }).getByRole('button', { name: 'Activer' }).click().catch(() => {});
  await pg.waitForTimeout(300);
}

/* ---------- 1. Ouvrir une séance sans chronomètre ---------- */
await pg.getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(300);
await pg.getByRole('button', { name: /^Commencer (l’entraînement|plus tôt)/ }).first().click(); await pg.waitForSelector('text=Check-in avant séance');
await pg.locator('.scale').first().locator('button').nth(3).click();
await pg.locator('.timer-bar').getByRole('button', { name: 'Commencer' }).click(); await pg.waitForSelector('.wk-header');
const body = await pg.locator('.screen').innerText();
ok(1, 'Ouvrir un entraînement sans démarrer de chronomètre', (await pg.locator('.wk-clock').count()) === 0 && !/\b\d{2}:\d{2}\b/.test(await pg.locator('.wk-header').innerText()));
await shot('1-workout');

/* ---------- 2. Cocher séries et exercices ---------- */
await pg.locator('.set-row .check').first().click(); await pg.waitForTimeout(150);
const ex2 = pg.locator('.ex').nth(1);
await ex2.getByRole('button', { name: 'Exercice terminé' }).click(); await pg.waitForTimeout(150);
const ex2sets = await ex2.locator('.set-row').count(); const ex2on = await ex2.locator('.check.on').count();
await ex2.getByRole('button', { name: 'Tout décocher' }).click(); await pg.waitForTimeout(150);
const ex2off = await ex2.locator('.check.on').count();
await ex2.getByRole('button', { name: 'Exercice terminé' }).click(); await pg.waitForTimeout(150);
const noRestTimer = (await pg.locator('.rest-pill').count()) === 0;
ok(2, 'Cocher directement mes séries et mes exercices', ex2on === ex2sets && ex2sets > 1 && ex2off === 0 && noRestTimer, `(${ex2on}/${ex2sets} séries cochées d’un geste, aucun minuteur de repos déclenché)`);
// Passer un exercice + navigation libre (saut au dernier exercice)
const lastChip = pg.locator('.wk-header .toggle-chip').last(); const lastName = await lastChip.innerText();
await lastChip.click(); await pg.waitForTimeout(500);
const exLast = pg.locator('.ex').filter({ hasText: lastName.replace('✓ ', '') }).first();
await exLast.getByRole('button', { name: 'Passer', exact: true }).click(); await pg.waitForTimeout(200);
ok('2b', 'Passer un exercice et naviguer librement', (await exLast.locator('.chip.skipped').count()) === 1);

/* ---------- 3. Modifier les résultats ---------- */
const firstInput = pg.locator('.set-row').first().locator('input').first();
await firstInput.fill('47'); await pg.waitForTimeout(500);
await shot('2-checked');

/* ---------- 4. Fermer l'application et reprendre ---------- */
await pg.reload(); await pg.waitForSelector('text=Séance en cours'); await pg.locator('text=Séance en cours').click(); await pg.waitForSelector('.wk-header');
const kept = await pg.locator('.set-row').first().locator('input').first().inputValue();
const keptOn = await pg.locator('.check.on').count();
ok(3, 'Modifier mes résultats à tout moment', kept === '47');
ok(4, 'Fermer l’application et reprendre ma séance', kept === '47' && keptOn >= 3 && (await pg.locator('.chip.skipped').count()) >= 1, `(${keptOn} séries cochées conservées)`);

/* ---------- 5-7. Terminer partiellement, bilan direct, sans durée ---------- */
await pg.locator('.timer-bar').getByRole('button', { name: 'Terminer l’entraînement' }).click();
await pg.waitForSelector('text=Terminer maintenant ?'); await shot('3-confirm');
await sheet('Revenir à la séance'); const stillHere = await pg.locator('.wk-header').count();
await pg.locator('.timer-bar').getByRole('button', { name: 'Terminer l’entraînement' }).click(); await sheet('Terminer tel quel');
ok(5, 'Terminer une séance partiellement réalisée (confirmation non bloquante)', stillHere === 1);
await pg.waitForSelector('text=Bilan de la séance');
const durVal = await pg.locator('.field').filter({ hasText: 'Durée réelle' }).locator('input').inputValue();
ok(6, 'Accéder directement au questionnaire post-entraînement', durVal === '', '(durée vide par défaut)');
await pg.locator('.field').filter({ hasText: 'RPE global' }).locator('.scale button').nth(6).click();
await pg.locator('.field').filter({ hasText: 'Plaisir' }).locator('.scale button').nth(4).click();
await shot('4-post');
await pg.locator('.timer-bar').getByRole('button', { name: 'Enregistrer et terminer' }).click(); await pg.waitForTimeout(500);
const saved = (await idb('logs')).sort((a, z) => z.updatedAt.localeCompare(a.updatedAt))[0];
ok(7, 'Enregistrer ma séance sans renseigner de durée', saved.status === 'modified' && saved.post.durationMin === undefined && saved.post.enjoyment === 5 && !saved.stopwatch, `(statut ${saved.status}, durée ${saved.post.durationMin}, plaisir ${saved.post.enjoyment})`);
const onToday = await pg.locator('h1').filter({ hasText: 'Aujourd’hui' }).count();
ok('7b', 'Retour à la page principale après enregistrement', onToday === 1);

/* ---------- 8. Saisie rétroactive (séance passée non réalisée) ---------- */
const missed = pg.locator('.d7[data-sessions="1"]').filter({ has: pg.locator('[data-status=missed]') }).first(); // RC2 : aperçu 7 jours
let retro = false, planned = '', dateSaved = '';
if (await missed.count()) {
  await missed.click(); await pg.waitForTimeout(300);
  await pg.locator('.timer-bar').getByRole('button', { name: /Saisir après coup/ }).click();
  await pg.locator('.timer-bar').getByRole('button', { name: 'Passer' }).click(); await pg.waitForSelector('.wk-header');
  const n = await pg.locator('.ex').count();
  for (let i = 0; i < n; i++) { const e = pg.locator('.ex').nth(i); const bt = e.getByRole('button', { name: 'Exercice terminé' }); if (await bt.count()) await bt.click(); }
  await pg.locator('.timer-bar').getByRole('button', { name: 'Terminer l’entraînement' }).click();
  if (await pg.locator('text=Terminer maintenant ?').count()) await sheet('Terminer tel quel');
  await pg.waitForSelector('text=Bilan de la séance');
  dateSaved = await pg.locator('input[type=date]').inputValue();
  await pg.locator('.field').filter({ hasText: 'Durée réelle' }).locator('input').fill('52');
  await pg.locator('.field').filter({ hasText: 'Statut final' }).getByRole('button', { name: 'Complété' }).click();
  await pg.locator('.timer-bar').getByRole('button', { name: 'Enregistrer et terminer' }).click(); await pg.waitForTimeout(500);
  const l = (await idb('logs')).sort((a, z) => z.updatedAt.localeCompare(a.updatedAt))[0];
  planned = l.plannedDate; retro = l.date === l.plannedDate && l.status === 'completed' && l.post.durationMin === 52;
}
let via = 'Saisir après coup';
if (!(await missed.count())) {
  // Aucune séance passée non réalisée aujourd'hui : on enregistre la prochaine séance en indiquant une date passée
  via = 'date de réalisation modifiée';
  await pg.locator('.tabbar').getByRole('button', { name: 'Programme' }).click(); await pg.waitForTimeout(300);
  let up = pg.locator('.list-item').filter({ has: pg.locator('.chip.upcoming') }).first();
  if (!(await up.count())) { await pg.locator('.card.tight > button.row').last().click(); await pg.waitForTimeout(200); up = pg.locator('.list-item').filter({ has: pg.locator('.chip.upcoming') }).first(); }
  await up.click(); await pg.waitForTimeout(300);
  await pg.locator('.timer-bar .btn.primary').click(); await pg.locator('.timer-bar').getByRole('button', { name: 'Passer' }).click(); await pg.waitForSelector('.wk-header');
  await pg.locator('.ex').first().getByRole('button', { name: 'Exercice terminé' }).click();
  await pg.locator('.timer-bar').getByRole('button', { name: 'Terminer l’entraînement' }).click(); await sheet('Terminer tel quel');
  const y = new Date(); y.setDate(y.getDate() - 2); const p2 = (n) => String(n).padStart(2, '0'); const yIso = `${y.getFullYear()}-${p2(y.getMonth() + 1)}-${p2(y.getDate())}`;
  await pg.locator('input[type=date]').fill(yIso);
  await pg.locator('.field').filter({ hasText: 'Durée réelle' }).locator('input').fill('52');
  await pg.locator('.timer-bar').getByRole('button', { name: 'Enregistrer et terminer' }).click(); await pg.waitForTimeout(500);
  const l = (await idb('logs')).sort((a, z) => z.updatedAt.localeCompare(a.updatedAt))[0];
  planned = l.plannedDate; dateSaved = l.date; retro = l.date === yIso && l.post.durationMin === 52;
  await pg.locator('.tabbar').getByRole('button', { name: 'Programme' }).click(); await pg.waitForTimeout(200);
  const row = pg.locator('.list-item').filter({ hasText: l.plannedSnapshot.name }).filter({ has: pg.locator('.chip.completed, .chip.modified') });
  void row;
}
ok(8, 'Enregistrer rétroactivement un entraînement déjà effectué', retro, `(${via} : prévue ${planned}, réalisée ${dateSaved})`);

/* ---------- Rouvrir une séance terminée pour corriger ---------- */
await pg.locator('.tabbar').getByRole('button', { name: 'Programme' }).click(); await pg.waitForTimeout(300);
const doneRow = pg.locator('.list-item').filter({ has: pg.locator('.chip.completed, .chip.modified') }).first();
await doneRow.click(); await pg.waitForTimeout(200);
await pg.locator('.timer-bar').getByRole('button', { name: 'Résumé' }).click(); await pg.waitForTimeout(200);
const ipBefore = (await idb('logs')).filter((x) => x.status === 'in_progress').length;
await btn('Rouvrir et corriger').click(); await pg.waitForSelector('.wk-header');
await pg.locator('.set-row').first().locator('input').first().fill('99'); await pg.waitForTimeout(500);
await pg.locator('.wk-header .icon-btn').first().click(); await pg.waitForTimeout(400);
const logsNow = await idb('logs');
const corrected = logsNow.find((x) => x.exercises[0]?.sets[0]?.load === 99 || x.exercises[0]?.sets[0]?.reps === 99 || x.exercises[0]?.sets[0]?.distanceM === 99);
ok('8b', 'Rouvrir une séance terminée et corriger ses données', !!corrected && ['completed', 'modified'].includes(corrected.status) && logsNow.filter((x) => x.status === 'in_progress').length === ipBefore, `(statut conservé : ${corrected?.status})`);

/* ---------- 9. Bilan hebdomadaire fidèle ---------- */
await pg.reload(); await pg.waitForSelector('.tabbar');
await pg.getByRole('button', { name: 'Coaching' }).click(); await pg.waitForTimeout(400);
// semaine de la séance rétroactive (semaine courante de la démo)
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const dl = pg.waitForEvent('download'); await btn('JSON', true).click(); const d = await dl; const jp = join(shots, 'v11-bilan.json'); await d.saveAs(jp);
const rep = JSON.parse(readFileSync(jp, 'utf8'));
const expect = async (r) => {
  const wl = (await idb('logs')).filter((l) => l.programId === r.program.id && l.weekNumber === r.week.number && (l.status === 'completed' || l.status === 'modified'));
  const lb = new Map(); for (const l of wl) { const c = lb.get(l.sessionId); if (!c || l.updatedAt > c.updatedAt) lb.set(l.sessionId, l); }
  const ended = [...lb.values()]; const durs = ended.map((l) => l.post?.durationMin).filter((x) => typeof x === 'number');
  let ton = 0; for (const l of ended) for (const e of l.exercises) for (const st of e.sets) if (st.done && st.load && st.reps) ton += st.load * st.reps;
  return { total: durs.length ? durs.reduce((a, x) => a + x, 0) : null, known: durs.length, finished: ended.length, ton: ended.length ? Math.round(ton) : null, ended };
};
const ex = await expect(rep);
const fidelity = Number(rep.schemaVersion.split('.')[1]) >= 1 && rep.summary.totalDurationMin === ex.total && rep.summary.durationKnownSessions === ex.known && rep.summary.finishedSessions === ex.finished && rep.summary.tonnageKg === ex.ton && 'enjoyment' in rep.recovery.averages;
ok(9, 'Générer un bilan hebdomadaire fidèle aux données saisies', fidelity, `(S${rep.week.number} : durée ${rep.summary.totalDurationMin} min sur ${rep.summary.durationKnownSessions}/${rep.summary.finishedSessions} séances, volume ${rep.summary.tonnageKg} kg)`);
await pg.locator('.topbar-sticky .icon-btn').first().click(); await pg.waitForTimeout(300);
// Semaine contenant la séance enregistrée SANS durée : la durée doit rester « non renseignée » (null), jamais 0
// RC4 : on se place sur la semaine qui contient réellement la séance enregistrée (un jour de repos, « Commencer plus tôt » démarre la séance de la semaine suivante)
for (let i = 0; i < 6 && !(await pg.locator(`text=Semaine ${saved.weekNumber} /`).count()); i++) { await pg.getByRole('button', { name: (await pg.locator('.card.tight .center .bold').first().innerText()).match(/Semaine (\d+)/)?.[1] > saved.weekNumber ? 'Semaine précédente' : 'Semaine suivante' }).click(); await pg.waitForTimeout(300); }
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const dl4 = pg.waitForEvent('download'); await btn('JSON', true).click(); const d4 = await dl4; const jp4 = join(shots, 'v11-bilan-s4.json'); await d4.saveAs(jp4);
const r4 = JSON.parse(readFileSync(jp4, 'utf8'));
const ex4 = await expect(r4);
const noDur = ex4.ended.find((l) => l.id === saved.id);
ok('9b', 'Durée manquante traitée comme manquante (ni 0, ni prescrite)', !!noDur && r4.summary.totalDurationMin === ex4.total && r4.summary.durationKnownSessions === ex4.known && ex4.known < ex4.finished, `(S${r4.week.number} : durée ${r4.summary.totalDurationMin} = somme des seules durées saisies, ${r4.summary.durationKnownSessions}/${r4.summary.finishedSessions} renseignées)`);
await pg.locator('.topbar-sticky .icon-btn').first().click(); await pg.waitForTimeout(200); await pg.evaluate(() => window.scrollBy(0, 900)); await shot('5-coaching');

console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'v11-results.json'), JSON.stringify({ res, errs }, null, 2));
await b.close(); srv.close(); void version; void body;
process.exit(res.every((r) => r.pass) && !errs.length ? 0 : 1);
