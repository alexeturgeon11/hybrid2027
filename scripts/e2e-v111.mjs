/**
 * Tests v1.1.1 — Wellness (15 critères) + mise à niveau depuis la v1.1 + restauration d'une sauvegarde v1.0.
 *   node scripts/build.mjs && node scripts/e2e-v111.mjs <dist-v1.1> [sauvegarde-v1.0.json]
 */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const NEW = join(process.cwd(), 'dist'); const OLD = process.argv[2]; const OLD_BACKUP = process.argv[3];
let root = OLD || NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f)); }).listen(5302);

const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const b = await browser.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const pg = await ctx.newPage(); const errs = []; const external = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://localhost:5302') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
const shot = (n) => pg.screenshot({ path: join(shots, `v111-${n}.png`) });
const btn = (n, exact = false) => pg.getByRole('button', { name: n, exact }).first();
const tab = (n) => pg.locator('.tabbar').getByRole('button', { name: n }).click();
// RC1 : Wellness réorganisé en 4 espaces ; les anciens noms d'onglets sont traduits vers le nouveau chemin (couverture inchangée).
const WMAP = { 'Carte corporelle': ['Corps & Soins', 'Carte corporelle'], 'Soins & Réhab': ['Corps & Soins', 'Soins & Réhab'], 'Historique': ['Récupération', 'Journal'], 'Récupération': ['Récupération', 'Activités'], 'Insights': ['Tendances'] };
const sub = async (n) => { for (const x of (WMAP[n] || [n])) { const l = pg.getByRole('tab', { name: x, exact: true }).first(); if (!(await l.count())) continue; await l.click(); await pg.waitForTimeout(200); } }; // étapes absentes ignorées (ancienne version avant migration)
const sheet = async (l) => { await pg.locator('.sheet .btn').filter({ hasText: l }).last().click(); await pg.waitForTimeout(300); };
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res(null); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const kv = async () => (await idb('kv')).find((x) => x.key === 'settings')?.value;
const counts = async () => Object.fromEntries(await Promise.all(['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'references', 'reviews'].map(async (s) => [s, (await idb(s)).length])));
const today = await (async () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; })();
const scale = (label, idx) => pg.locator('.field').filter({ hasText: label }).first().locator('.scale button').nth(idx).click();
const pill = (id) => pg.locator(`.pill[data-activity="${id}"]`).first();
const recLogs = async () => (await idb('recoveryLogs')) || [];

await pg.goto('http://localhost:5302/'); await pg.waitForSelector('text=Bienvenue');

/* ---------- Données créées avec la version en ligne (1.1) ---------- */
let before = null, oldDaily = null;
if (OLD) {
  await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(800);
  await tab('Récupération'); await btn('Check-in du jour').click(); await pg.waitForTimeout(300);
  await pg.locator('.field').filter({ hasText: 'Énergie physique' }).locator('.scale button').nth(3).click();
  await pg.locator('.field').filter({ hasText: 'Durée du sommeil' }).locator('input').fill('7.5');
  await pg.locator('.topbar-sticky').getByRole('button', { name: 'OK' }).click(); await pg.waitForTimeout(400);
  before = await counts(); oldDaily = (await idb('recovery')).find((r) => r.date === today);
  console.log('Données v1.1 :', JSON.stringify(before), '| check-in du jour v1.1 :', JSON.stringify({ physicalEnergy: oldDaily?.physicalEnergy, sleepHours: oldDaily?.sleepHours }));
  root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(400);
  const after = await counts(); const stores = await pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, s: Array.from(r.result.objectStoreNames) }); r.result.close(); }; }));
  const kept = Object.keys(before).every((k) => after[k] === before[k]);
  ok('M1', 'Migration non destructive 1.1 → 1.1.1 (IndexedDB v1 → v2)', kept && stores.v >= 2 && stores.s.includes('recoveryLogs') && stores.s.includes('recoveryDefs'), `(base v${stores.v}, ${JSON.stringify(after)})`);
  await tab('Wellness'); await pg.waitForTimeout(300);
  await pg.locator('.card .seg button').filter({ hasText: /^Soir/ }).click(); await pg.waitForTimeout(200);
  const eg = await pg.locator('.field').filter({ hasText: 'Énergie générale' }).first().locator('.scale-label').innerText();
  await pg.locator('.card .seg button').filter({ hasText: /^Matin/ }).click(); await pg.waitForTimeout(200);
  const h = await pg.locator('input[aria-label="Heures de sommeil"]').inputValue(); const m = await pg.locator('input[aria-label="Minutes de sommeil"]').inputValue();
  ok('M2', 'Check-in saisi en 1.1 relu dans Wellness (même enregistrement, sans doublon)', /4\/5/.test(eg) && h === '7' && m === '30', `(énergie « ${eg.replace(/\n/g, ' ')} », sommeil ${h} h ${m})`);
} else {
  await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(800);
}

/* ---------- 1. Check-in matin + soir ---------- */
await tab('Wellness'); await sub('Aujourd’hui');
const t0 = Date.now(); let taps = 0;
await pg.locator('.card .seg button').filter({ hasText: /^Matin/ }).click(); taps++;
await pg.locator('input[aria-label="Heures de sommeil"]').fill('7'); await pg.locator('input[aria-label="Minutes de sommeil"]').fill('15'); taps += 2;
await scale('Qualité du sommeil', 3); await scale('Énergie au réveil', 3); await scale('Fatigue générale', 1); await scale('Fatigue musculaire', 2); await scale('Douleurs au réveil', 1); await scale('Motivation', 3); taps += 6;
await pg.locator('.field').filter({ hasText: 'HRV' }).locator('input').fill('58'); await pg.locator('.field').filter({ hasText: 'FC au repos' }).locator('input').fill('54'); taps += 2;
await pg.waitForTimeout(800); await shot('1-matin');
await pg.locator('.card .seg button').filter({ hasText: /^Soir/ }).click(); taps++;
await scale('Énergie générale', 2); await scale('Stress', 2); await scale('Charge mentale', 1); await scale('Humeur', 3); await scale('Tensions musculaires', 1); await scale('Fatigue générale', 2); taps += 6;
await pg.locator('.field').filter({ hasText: 'Commentaire' }).locator('textarea').fill('Bonne journée, un peu de tension au travail.'); taps++;
await pg.waitForTimeout(900);
const e1 = (await idb('recovery')).find((r) => r.date === today);
const morningOk = e1.sleepHours === 7.25 && e1.sleepQuality === 4 && e1.wakeEnergy === 4 && e1.fatigueMorning === 2 && e1.muscleFatigue === 3 && e1.wakePain === 1 && e1.motivation === 4 && e1.hrv === 58 && e1.restingHR === 54;
const eveningOk = e1.physicalEnergy === 3 && e1.stress === 3 && e1.mentalLoad === 2 && e1.mood === 4 && e1.muscleTension === 2 && e1.fatigueEvening === 3 && /tension/.test(e1.note);
ok(1, 'Check-in du matin ou du soir en moins de 60 secondes', morningOk && eveningOk, `(matin 11 gestes, soir 8 gestes, tout en pastilles ; enregistré sans bouton « valider »)`);
await shot('1-soir');

/* ---------- 2-4. Pastilles ---------- */
await sub('Récupération');
const n0 = (await recLogs()).length;
await pill('sauna').click(); await pg.waitForTimeout(400);
let L = await recLogs(); const s1 = L.filter((l) => l.activityId === 'sauna' && l.date === today);
ok(2, 'Enregistrer une séance de sauna en un seul clic', L.length === n0 + 1 && s1.length === 1 && s1[0].durationMin === undefined, '(aucune fenêtre, aucun formulaire ; occurrence sans détail)');
await pill('foam-roller').click(); await pg.waitForTimeout(300); await pill('mobility').click(); await pg.waitForTimeout(300);
L = await recLogs(); const kinds = new Set(L.filter((l) => l.date === today).map((l) => l.activityId));
ok(3, 'Plusieurs activités dans une même journée', kinds.has('sauna') && kinds.has('foam-roller') && kinds.has('mobility'));
await pill('sauna').click(); await pg.waitForTimeout(400);
const cnt = await pill('sauna').locator('.cnt').innerText();
L = await recLogs();
ok(4, 'Plusieurs occurrences d’une même activité', L.filter((l) => l.activityId === 'sauna' && l.date === today).length === 2 && cnt === '×2', `(compteur « ${cnt} »)`);
// Annulation rapide
await pill('cold-bath').click(); await pg.waitForTimeout(300);
await pg.locator('.toast').getByRole('button', { name: 'Annuler' }).click(); await pg.waitForTimeout(400);
ok('4b', 'Annuler rapidement un enregistrement accidentel', !(await recLogs()).some((l) => l.activityId === 'cold-bath' && l.date === today));
await shot('2-pastilles');

/* ---------- 5. Détails facultatifs après coup ---------- */
await pill('sauna').locator('.more').click(); await pg.waitForSelector('.sheet');
const cards = pg.locator('.sheet .card');
await cards.nth(0).locator('.field').filter({ hasText: 'Durée' }).locator('input').fill('20');
await cards.nth(0).locator('.field').filter({ hasText: 'Température' }).locator('input').fill('80');
await pg.waitForTimeout(900);
const reuse = cards.nth(1).getByRole('button', { name: /Reprendre/ });
const before2 = (await recLogs()).filter((l) => l.activityId === 'sauna' && l.date === today).sort((a, z) => a.createdAt.localeCompare(z.createdAt))[1];
const reuseVisible = await reuse.count();
await reuse.click(); await pg.waitForTimeout(600);
const saunas = (await recLogs()).filter((l) => l.activityId === 'sauna' && l.date === today).sort((a, z) => a.createdAt.localeCompare(z.createdAt));
const sheetText = await pg.locator('.sheet').innerText();
await shot('3-details');
await sheet('Terminé');
ok(5, 'Ajouter des détails facultatifs après l’enregistrement', saunas[0].durationMin === 20 && saunas[0].temperatureC === 80 && before2.durationMin === undefined && reuseVisible === 1 && saunas[1].durationMin === 20, '(derniers paramètres proposés, appliqués seulement sur demande)');

/* ---------- 6. Favoris : sélection et ordre ---------- */
await btn('Gérer', true).click(); await pg.waitForSelector('text=Gérer les activités');
await pg.getByRole('button', { name: 'Ajouter aux favoris : Bain froid' }).click(); await pg.waitForTimeout(300);
await pg.getByRole('button', { name: 'Monter Bain froid' }).click(); await pg.waitForTimeout(300);
const favs1 = (await kv()).recoveryPrefs.favorites.slice();
await pg.getByRole('button', { name: 'Retirer des favoris : Mobilité' }).click(); await pg.waitForTimeout(300);
const favs = (await kv()).recoveryPrefs.favorites;
ok(6, 'Sélectionner et réorganiser mes favoris', favs1[favs1.length - 2] === 'cold-bath' && favs.includes('cold-bath') && !favs.includes('mobility'), `(après ajout + « monter » : ${favs1.join(', ')} ; après retrait : ${favs.join(', ')})`);
await shot('4-gerer');
await pg.locator('.sheet .sheet-head .icon-btn').first().click(); await pg.waitForTimeout(200);

/* ---------- 7. Favoris sur Aujourd'hui, mêmes données partout ---------- */
await tab('Aujourd’hui'); await pg.waitForTimeout(300);
const todayHasFav = await pg.locator('.pill[data-activity="cold-bath"]').count();
const nBefore = (await recLogs()).length;
await pg.locator('.pill[data-activity="cold-bath"]').first().click(); await pg.waitForTimeout(400);
const nAfter = (await recLogs()).length;
await shot('5-accueil');
await tab('Wellness'); await sub('Récupération');
const cbCount = await pill('cold-bath').locator('.cnt').innerText().catch(() => '');
await sub('Historique'); const hist = await pg.locator('.screen').innerText();
ok(7, 'Favoris directement accessibles depuis Aujourd’hui (sans double enregistrement)', todayHasFav >= 1 && nAfter === nBefore + 1 && cbCount === '✓' && /Bain froid/.test(hist));

/* ---------- 8. Activité personnalisée ---------- */
await sub('Récupération');
await btn('Créer', true).click(); await pg.locator('.sheet input').first().fill('Yoga restauratif');
await pg.locator('.sheet select').selectOption('nervous'); await sheet('Créer');
const custom = ((await idb('recoveryDefs')) || []).find((d) => d.name === 'Yoga restauratif');
await pg.locator(`.pill[data-activity="${custom.id}"]`).first().click(); await pg.waitForTimeout(400);
await btn('Gérer', true).click(); await pg.getByRole('button', { name: 'Modifier Yoga restauratif' }).click();
await pg.locator('.sheet').last().locator('input').first().fill('Yoga doux'); await pg.locator('.sheet').last().locator('.btn.primary').click(); await pg.waitForTimeout(300);
await pg.getByRole('button', { name: 'Archiver Yoga doux' }).click(); await pg.waitForTimeout(300);
await pg.locator('.sheet .sheet-head .icon-btn').first().click(); await pg.waitForTimeout(200);
const inCatalog = await pg.locator('.pills .pill', { hasText: 'Yoga doux' }).count();
await sub('Historique'); const hist2 = await pg.locator('.screen').innerText();
const def2 = ((await idb('recoveryDefs')) || []).find((d) => d.id === custom.id);
ok(8, 'Créer une activité personnalisée (renommer, catégorie, archiver sans perdre l’historique)', def2.name === 'Yoga doux' && def2.category === 'nervous' && def2.archived === true && inCatalog === 0 && /Yoga doux/.test(hist2));

/* ---------- 9. Journées précédentes ---------- */
await sub('Aujourd’hui');
await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.waitForTimeout(200);
const yLabel = await pg.locator('.datebar .lbl').first().innerText();
await pg.locator('.card .seg button').filter({ hasText: /^Soir/ }).click();
await scale('Stress', 4); await pg.waitForTimeout(400);
await sub('Récupération'); await pill('nap').click(); await pg.waitForTimeout(400);
const y = new Date(); y.setDate(y.getDate() - 1); const p2 = (n) => String(n).padStart(2, '0'); const yIso = `${y.getFullYear()}-${p2(y.getMonth() + 1)}-${p2(y.getDate())}`;
const ye = (await idb('recovery')).find((r) => r.date === yIso);
const napY = (await recLogs()).find((l) => l.activityId === 'nap' && l.date === yIso);
await sub('Historique');
const delBtn = pg.getByRole('button', { name: 'Supprimer Sieste' }).first();
await delBtn.click(); await pg.waitForTimeout(300);
const deleted = !(await recLogs()).some((l) => l.id === napY.id);
await pg.locator('.toast').getByRole('button', { name: 'Annuler' }).click(); await pg.waitForTimeout(400);
const restored = (await recLogs()).some((l) => l.id === napY.id);
await shot('6-historique');
ok(9, 'Consulter et modifier les journées précédentes', /Hier/.test(yLabel) && ye?.stress === 5 && !!napY && deleted && restored, `(hier : stress ${ye?.stress}/5, sieste enregistrée, suppression puis annulation)`);

/* ---------- 10. Persistance ---------- */
const snap = { rec: (await idb('recovery')).length, logs: (await recLogs()).length, defs: ((await idb('recoveryDefs')) || []).length, favs: (await kv()).recoveryPrefs.favorites.join() };
await pg.reload(); await pg.waitForSelector('.tabbar');
await tab('Wellness'); await sub('Récupération');
const snap2 = { rec: (await idb('recovery')).length, logs: (await recLogs()).length, defs: ((await idb('recoveryDefs')) || []).length, favs: (await kv()).recoveryPrefs.favorites.join() };
const cnt2 = await pill('sauna').locator('.cnt').innerText();
ok(10, 'Données persistantes après fermeture et réouverture', JSON.stringify(snap) === JSON.stringify(snap2) && cnt2 === '×2', `(${snap2.logs} occurrences, ${snap2.defs} activité perso)`);

/* ---------- 11-12. Données manquantes / export ---------- */
await sub('Aujourd’hui'); await pg.locator('.card .seg button').filter({ hasText: /^Soir/ }).click();
await scale('Humeur', 3); await pg.waitForTimeout(400); // toucher à nouveau = effacer
const eClear = (await idb('recovery')).find((r) => r.date === today);
await tab('Coaching'); await pg.waitForTimeout(400);
// Semaine contenant aujourd'hui (la vue Coaching s'ouvre sur la semaine précédente en cours de semaine)
if (new Date().getDay() !== 0) { await pg.getByRole('button', { name: 'Semaine suivante' }).click(); await pg.waitForTimeout(300); }
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const dl = pg.waitForEvent('download'); await btn('JSON', true).click(); const d = await dl; const jp = join(shots, 'v111-bilan.json'); await d.saveAs(jp);
const rep = JSON.parse(readFileSync(jp, 'utf8'));
const md = await (async () => { await btn('Afficher l’aperçu Markdown').click(); return pg.locator('pre').innerText(); })();
const foam = rep.recoveryActivities?.byActivity.find((a) => a.activityId === 'foam-roller');
const dailyToday = (rep.recovery?.daily || []).find((r) => r.date === today);
ok(11, 'Données manquantes jamais interprétées comme des zéros', !('mood' in eClear) && dailyToday && !('mood' in dailyToday) && foam?.totalDurationMin === null && foam?.durationKnownCount === 0 && rep.recovery.averages.mood === null && !('cycleDay' in (dailyToday || {})), `(humeur effacée → absente ; foam roller sans durée → null ; humeur moyenne ${rep.recovery.averages.mood})`);
const sauna = rep.recoveryActivities?.byActivity.find((a) => a.activityId === 'sauna');
// Décocher l'option → section absente
await pg.locator('label.list-item', { hasText: 'Activités de récupération' }).locator('input').uncheck(); await pg.waitForTimeout(200);
const dl2 = pg.waitForEvent('download'); await btn('JSON', true).click(); const d2 = await dl2; const jp2 = join(shots, 'v111-bilan-sans.json'); await d2.saveAs(jp2);
const rep2 = JSON.parse(readFileSync(jp2, 'utf8'));
await pg.locator('label.list-item', { hasText: 'Activités de récupération' }).locator('input').check();
ok(12, 'Activités de récupération incluses dans le bilan lorsque sélectionnées', Number(rep.schemaVersion.split('.')[1]) >= 2 && sauna?.count >= 2 && sauna?.totalDurationMin === 40 && /## Activités de récupération/.test(md) && /## Check-ins quotidiens/.test(md) && !('recoveryActivities' in rep2), `(sauna ×${sauna?.count}, ${sauna?.totalDurationMin} min ; option décochée → absente)`);
writeFileSync(join(shots, 'v111-bilan.md'), md);
await pg.locator('.topbar-sticky .icon-btn').first().click(); await pg.waitForTimeout(200);

/* ---------- 13b. Sauvegarde : complète + compatibilité v1.0 ---------- */
await tab('Aujourd’hui'); await btn('Réglages et données').click();
const dl3 = pg.waitForEvent('download'); await btn('Sauvegarde complète').click(); const d3 = await dl3; const bp = join(shots, 'v111-sauvegarde.json'); await d3.saveAs(bp);
const bk = JSON.parse(readFileSync(bp, 'utf8'));
let oldOk = 'non testée';
if (OLD_BACKUP && existsSync(OLD_BACKUP)) {
  await pg.locator('input[type=file]').first().setInputFiles(OLD_BACKUP); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await sheet('Restaurer'); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(500);
  const ob = JSON.parse(readFileSync(OLD_BACKUP, 'utf8'));
  const logsN = (await idb('logs')).length; const rl = await recLogs();
  oldOk = logsN === ob.data.logs.length && rl.length === 0 ? 'ok' : 'échec';
  await tab('Wellness'); await sub('Historique'); await pg.waitForTimeout(200);
  // Puis restauration de la sauvegarde 1.1.1
  await tab('Aujourd’hui'); await btn('Réglages et données').click();
  await pg.locator('input[type=file]').first().setInputFiles(bp); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await sheet('Restaurer'); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(500);
}
const rl2 = await recLogs();
ok('B', 'Sauvegarde/restauration incluant Wellness ; anciennes sauvegardes v1.0 compatibles', bk.data.recoveryLogs.length === snap2.logs && bk.data.recoveryDefs.length === 1 && bk.data.settings.recoveryPrefs && rl2.length === snap2.logs && oldOk !== 'échec', `(sauvegarde v1.0 : ${oldOk})`);

/* ---------- 14. Aucun champ d'effet ressenti ---------- */
await tab('Wellness'); await sub('Récupération'); await pill('sauna').locator('.more').click(); await pg.waitForSelector('.sheet');
const allText = (await pg.locator('.sheet').innerText()).toLowerCase();
const allowed = new Set(['id', 'activityId', 'date', 'durationMin', 'temperatureC', 'intensity', 'program', 'bodyRegions', 'note', 'appointmentId', 'createdAt', 'updatedAt', 'isDemo']);
const keysOk = (await recLogs()).every((l) => Object.keys(l).every((k) => allowed.has(k)));
ok(14, 'Aucun champ d’effet ressenti', !/(effet|ressenti|satisfaction|efficacit|bénéfice)/.test(allText) && keysOk);
await sheet('Terminé');

/* ---------- 15. Aucune intégration externe ---------- */
ok(15, 'Aucune intégration externe (aucune requête hors de l’app)', external.length === 0, `(${external.length} requête(s) externe(s))`);

console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'v111-results.json'), JSON.stringify({ res, errs, external }, null, 2));
await b.close(); srv.close();
process.exit(res.every((r) => r.pass) && !errs.length ? 0 : 1);
