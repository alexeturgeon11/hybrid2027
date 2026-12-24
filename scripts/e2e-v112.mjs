/**
 * Tests v1.1.2 — Body Map (18 critères) + mise à niveau depuis la v1.1.1 + anciennes sauvegardes.
 *   node scripts/build.mjs && node scripts/e2e-v112.mjs <dist-v1.1.1> <sauvegarde-v1.0.json>
 */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const NEW = join(process.cwd(), 'dist'); const OLD = process.argv[2]; const OLD_BACKUP = process.argv[3];
let root = OLD || NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f)); }).listen(5303);

const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const b = await browser.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const pg = await ctx.newPage(); const errs = []; const external = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://localhost:5303') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
const shot = (n, full = false) => pg.screenshot({ path: join(shots, `v112-${n}.png`), fullPage: full });
const btn = (n, exact = false) => pg.getByRole('button', { name: n, exact }).first();
// Le dimanche, les anciennes versions (≤ 1.2.1) affichent l'icône de la carte « Bilan hebdomadaire prêt » en très grand, par-dessus la barre d'onglets (corrigé en 1.2.2) : clic direct sur l'onglet.
const tab = (n) => pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click');
// RC1 : Wellness réorganisé en 4 espaces ; les anciens noms d'onglets sont traduits vers le nouveau chemin (couverture inchangée).
const WMAP = { 'Carte corporelle': ['Corps & Soins', 'Carte corporelle'], 'Soins & Réhab': ['Corps & Soins', 'Soins & Réhab'], 'Historique': ['Récupération', 'Journal'], 'Récupération': ['Récupération', 'Activités'], 'Insights': ['Tendances'] };
const sub = async (n) => { for (const x of (WMAP[n] || [n])) { const l = pg.getByRole('tab', { name: x, exact: true }).first(); if (!(await l.count())) continue; await l.click(); await pg.waitForTimeout(200); } }; // étapes absentes ignorées (ancienne version avant migration)
const sheetBtn = (l) => pg.locator('.sheet').last().locator('.btn').filter({ hasText: l }).first();
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res(null); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const counts = async () => Object.fromEntries(await Promise.all(['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'references', 'reviews', 'recoveryLogs'].map(async (s) => [s, ((await idb(s)) || []).length])));
const iso = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const day = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return iso(d); };
const today = day(0);
const region = (id) => pg.locator(`.screen [data-region="${id}"]`).first();
const eps = async () => (await idb('symptomEpisodes')) || [];
const obs = async () => (await idb('symptomObservations')) || [];

await pg.goto('http://localhost:5303/'); await pg.waitForSelector('text=Bienvenue');

/* ---------- Données créées avec la version 1.1.1 (douleurs en texte libre) ---------- */
let before = null;
if (OLD) {
  await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(800);
  await tab('Wellness'); await sub('Aujourd’hui');
  await pg.locator('.card .seg button').filter({ hasText: /^Autres/ }).click(); await pg.waitForTimeout(200);
  await btn('Ajouter').click(); await pg.waitForTimeout(200);
  await pg.locator('.card.soft').last().locator('.toggle-chip').filter({ hasText: /^Genou$/ }).click();
  await pg.locator('.card.soft').last().locator('.scale button').nth(4).click(); await pg.waitForTimeout(300);
  await sub('Récupération'); await pg.locator('.pill[data-activity="foam-roller"]').first().click(); await pg.waitForTimeout(300);
  await pg.locator('.pill[data-activity="foam-roller"]').first().locator('.more').click(); await pg.waitForSelector('.sheet');
  await pg.locator('.sheet .field').filter({ hasText: 'Région(s)' }).locator('input').fill('mollets'); await pg.waitForTimeout(900);
  await sheetBtn('Terminé').click(); await pg.waitForTimeout(300);
  before = await counts();
  console.log('Données v1.1.1 :', JSON.stringify(before));
  root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500);
  const after = await counts();
  const meta = await pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, s: Array.from(r.result.objectStoreNames) }); r.result.close(); }; }));
  const rec = (await idb('recovery')).find((x) => x.date === today);
  const foam = ((await idb('recoveryLogs')) || []).find((l) => l.activityId === 'foam-roller' && l.date === today);
  ok('M1', 'Migration non destructive 1.1.1 → 1.1.2 (IndexedDB v2 → v3)', meta.v >= 3 && meta.s.includes('symptomEpisodes') && meta.s.includes('symptomObservations') && Object.keys(before).every((k) => after[k] === before[k]) && rec?.pains?.[0]?.location === 'Genou' && foam?.bodyRegions?.[0] === 'mollets' && (await eps()).length === 0,
    `(base v${meta.v} ; douleur « Genou » et région texte « mollets » intactes ; aucun épisode inventé)`);
} else {
  await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(800);
}

/* ---------- Redondance fatigue / récupération musculaire ---------- */
await tab('Wellness'); await sub('Aujourd’hui');
await pg.locator('.card .seg button').filter({ hasText: /^Autres/ }).click(); await pg.waitForTimeout(200);
const autres = await pg.locator('.card').filter({ hasText: 'Énergie mentale' }).first().innerText();
await pg.locator('.card .seg button').filter({ hasText: /^Matin/ }).click(); await pg.waitForTimeout(200);
const matin = await pg.locator('.screen').innerText();
ok('R', 'Check-in : un seul indicateur musculaire (Fatigue musculaire), historique conservé', /Fatigue musculaire/.test(matin) && !/Récupération musculaire\n/.test(autres) && !autres.includes('Très courbaturée'));

/* ---------- 1-6. Sélection multiple, face + dos, gauche/droite, saisie groupée/individuelle ---------- */
await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.waitForTimeout(200); // J-2
await sub('Carte corporelle');
await btn('Face', true).click();
await region('quad-r').click(); await region('knee-l').click();
await btn('Dos', true).click(); await pg.waitForTimeout(150);
await region('lumbar').click(); await region('calf-l').click(); await region('calf-r').click(); await region('trap-r').click();
await pg.waitForTimeout(300); await shot('1-dos-selection');
const pills = await pg.locator('.toggle-chip.on').filter({ hasText: '×' }).allInnerTexts();
await btn('Face', true).click(); await pg.waitForTimeout(150);
const frontKept = (await region('quad-r').getAttribute('aria-pressed')) === 'true' && (await region('knee-l').getAttribute('aria-pressed')) === 'true';
await shot('2-face-selection');
ok(1, 'Sélectionner plusieurs régions simultanément', pills.length === 6, `(${pills.map((x) => x.replace(' ×', '')).join(', ')})`);
ok(2, 'Sélectionner des régions de face et de dos dans une même saisie', frontKept && pills.some((x) => /Lombaires/.test(x)) && pills.some((x) => /Quadriceps/.test(x)));
ok(3, 'Distinguer la gauche et la droite', pills.some((x) => /Mollet gauche/.test(x)) && pills.some((x) => /Mollet droit/.test(x)) && (await region('calf-l').count()) === 0 /* mollets seulement de dos */);
await region('knee-l').click(); await region('knee-l').click(); // désélection puis resélection
await btn(/Enregistrer 6 région/).click(); await pg.waitForSelector('.sheet');
const sh = pg.locator('.sheet').last();
await sh.locator('.field').filter({ hasText: 'Intensité' }).first().locator('.scale button').nth(3).click();
await sh.locator('.field').filter({ hasText: 'Moment' }).first().locator('.toggle-chip').filter({ hasText: 'Après l’entraînement' }).click();
await sh.locator('.field').filter({ hasText: 'Déclencheur' }).first().locator('.toggle-chip').filter({ hasText: 'Course' }).click();
await sh.locator('.field').filter({ hasText: 'Commentaire' }).first().locator('input').fill('après fractionné');
const lumbarRow = sh.locator('.list-item').filter({ hasText: 'Lombaires' });
await lumbarRow.getByRole('button', { name: 'Personnaliser' }).click(); await pg.waitForTimeout(150);
await lumbarRow.locator('.toggle-chip').filter({ hasText: /^Raideur$/ }).click();
await lumbarRow.locator('.scale button').nth(5).click();
const continueBox = await sh.locator('.list-item').filter({ hasText: 'Mollet gauche' }).locator('input[type=checkbox]').count();
await shot('3-saisie');
await sh.locator('.btn.primary').filter({ hasText: 'Enregistrer' }).last().click(); await pg.waitForTimeout(500);
let E = await eps(); let O = await obs();
const byR = (id) => E.filter((e) => e.regionId === id);
const obsOf = (e) => O.filter((o) => o.episodeId === e.id);
const quad = byR('quad-r')[0], lum = byR('lumbar')[0], calfL = byR('calf-l');
ok(4, 'Enregistrer plusieurs régions avec les mêmes caractéristiques', ['quad-r', 'knee-l', 'calf-r', 'trap-r'].every((id) => { const e = byR(id)[0]; const o = e && obsOf(e)[0]; return e && e.type === 'pain' && e.trigger === 'running' && e.startDate === day(-2) && o.intensity === 3 && o.moment === 'after_training' && o.date === day(-2); }), '(4 régions : douleur 3/10, après l’entraînement, déclencheur course)');
ok(5, 'Modifier individuellement leurs caractéristiques', lum.type === 'stiffness' && obsOf(lum)[0].intensity === 5, `(lombaires : raideur 5/10 ; mollet gauche : ${continueBox ? 'suivi en cours proposé et poursuivi' : 'nouvel épisode'} → ${calfL.length} épisode)`);

// Saisie minimale : une région, aucun autre champ
await pg.locator('summary').filter({ hasText: 'Choisir dans la liste' }).click();
await pg.locator('input[placeholder^="Rechercher"]').fill('poignet droit');
await pg.locator('.toggle-chip').filter({ hasText: /^Poignet droit$/ }).click();
await btn(/Enregistrer 1 région/).click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet').last().locator('.btn.primary').first().click(); await pg.waitForTimeout(400);
E = await eps(); O = await obs();
const wr = byR('wrist-r')[0];
ok(6, 'Enregistrer une région sans formulaire long (recherche + 2 touches)', !!wr && obsOf(wr).length === 1 && !('intensity' in obsOf(wr)[0]), '(intensité absente = non renseignée, pas 0)');

// Modification individuelle après l'enregistrement
await btn('Face', true).click(); await region('quad-r').click();
await pg.locator('.card').filter({ hasText: 'Quadriceps droit · Douleur' }).first().click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet').last().locator('.field').filter({ hasText: 'Type' }).locator('.toggle-chip').filter({ hasText: /^Tension$/ }).click(); await pg.waitForTimeout(300);
await shot('4-episode');
await sheetBtn('Terminé').click(); await region('quad-r').click();
ok('5b', 'Modifier une région après l’enregistrement', (await eps()).find((e) => e.id === quad.id).type === 'tension');

/* ---------- 7-10. Suivi sur plusieurs jours depuis le check-in ---------- */
await sub('Aujourd’hui');
await pg.getByRole('button', { name: 'Jour suivant' }).click(); await pg.waitForTimeout(200); // J-1
let card = pg.locator('[data-episode]').filter({ hasText: 'Quadriceps droit' });
const cardsJ1 = await pg.locator('[data-episode]').count();
await card.locator('.scale button').nth(4).click(); await pg.waitForTimeout(300); // 4/10 à J-1
await pg.getByRole('button', { name: 'Jour suivant' }).click(); await pg.waitForTimeout(200); // J
card = pg.locator('[data-episode]').filter({ hasText: 'Quadriceps droit' });
const lastTxt = await card.innerText();
await card.locator('.scale button').nth(2).click(); await pg.waitForTimeout(300); // 2/10 aujourd'hui
await card.locator('.scale button').nth(1).click(); await pg.waitForTimeout(300); // correction : 1/10 (même jour → même observation)
await shot('5-checkin-symptomes');
O = await obs(); const qObs = O.filter((o) => o.episodeId === quad.id).sort((a, z) => a.date.localeCompare(z.date));
const untouched = O.filter((o) => o.episodeId === byR('trap-r')[0].id).length;
ok(7, 'Suivre un symptôme pendant plusieurs jours', qObs.map((o) => `${o.date.slice(5)}:${o.intensity}`).join(' ') === `${day(-2).slice(5)}:3 ${day(-1).slice(5)}:4 ${today.slice(5)}:1`, `(${qObs.map((o) => `${o.date.slice(5)} → ${o.intensity}/10`).join(', ')})`);
ok(8, 'Mettre à jour son intensité depuis le check-in quotidien', cardsJ1 >= 6 && /Dernière intensité : 4\/10/.test(lastTxt), '(rappel de la dernière intensité, une observation par jour, corrigeable)');
ok(9, 'Les observations précédentes sont conservées', qObs.length === 3 && untouched === 1, '(aucune observation créée automatiquement pour les symptômes non mis à jour)');
const kneeCard = pg.locator('[data-episode]').filter({ hasText: 'Genou gauche' });
await kneeCard.getByRole('button', { name: 'Résolu' }).click(); await pg.waitForTimeout(400);
const knee = (await eps()).find((e) => e.regionId === 'knee-l');
ok(10, 'Marquer un épisode comme résolu', knee.status === 'resolved' && knee.resolvedDate === today && (await pg.locator('[data-episode]').filter({ hasText: 'Genou gauche' }).count()) === 0);

/* ---------- 11. Épisodes résolus + récidive sans fusion ---------- */
await sub('Carte corporelle'); await btn(/^Épisodes/).click(); await pg.waitForTimeout(200);
await pg.locator('.toggle-chip').filter({ hasText: /^Résolus/ }).click(); await pg.waitForTimeout(200);
const resolvedList = await pg.locator('.screen').innerText();
await pg.locator('.card').filter({ hasText: 'Genou gauche · Douleur' }).first().click(); await pg.waitForSelector('.sheet');
await sheetBtn('Récidive').click(); await pg.waitForTimeout(400);
E = await eps(); const knees = E.filter((e) => e.regionId === 'knee-l');
await shot('6-episodes', false);
ok(11, 'Consulter les épisodes résolus (et créer une récidive sans fusion)', /Genou gauche · Douleur/.test(resolvedList) && /Résolu/.test(resolvedList) && knees.length === 2 && knees.some((k) => k.status === 'resolved') && knees.some((k) => k.status === 'active'));

/* ---------- 12. Anciennes douleurs accessibles ---------- */
await pg.locator('.toggle-chip').filter({ hasText: /^Tous/ }).click(); await pg.waitForTimeout(200);
let legacyOk = true, legacyTxt = '';
if (OLD) {
  legacyTxt = await pg.locator('.section').filter({ hasText: 'Douleurs saisies avant la carte' }).innerText();
  await pg.locator('.section').filter({ hasText: 'Douleurs saisies avant la carte' }).getByRole('button', { name: 'Convertir' }).first().click(); await pg.waitForSelector('.sheet');
  const noSuggestion = await pg.locator('.sheet').last().getByText('Aucune correspondance explicite').count();
  await pg.locator('.sheet').last().locator('summary').filter({ hasText: 'Choisir dans la liste' }).click();
  await pg.locator('.sheet').last().locator('input[placeholder^="Rechercher"]').fill('genou droit');
  await pg.locator('.sheet').last().locator('.toggle-chip').filter({ hasText: /^Genou droit$/ }).click();
  await pg.locator('.sheet').last().locator('.btn.primary').click(); await pg.waitForTimeout(400);
  const rec = (await idb('recovery')).find((x) => x.date === today);
  const conv = (await eps()).find((e) => e.legacyRef);
  legacyOk = /Genou/.test(legacyTxt) && noSuggestion === 1 && rec.pains[0].location === 'Genou' && rec.pains[0].convertedEpisodeId === conv?.id && conv.regionId === 'knee-r' && conv.status === 'resolved';
}
ok(12, 'Les anciennes douleurs demeurent accessibles', legacyOk, OLD ? '(« Genou » sans côté : aucune correspondance imposée ; conversion choisie → épisode, saisie d’origine conservée)' : '(sans ancienne version)');

/* ---------- 13. Activités de récupération ↔ régions ---------- */
await sub('Récupération');
await pg.locator('.pill[data-activity="foam-roller"]').first().click(); await pg.waitForTimeout(300);
await pg.locator('.pill[data-activity="foam-roller"]').first().locator('.more').click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet').last().getByRole('button', { name: /sur la carte/ }).last().click(); await pg.waitForTimeout(300);
const picker = pg.locator('.sheet').last();
await picker.getByRole('button', { name: 'Dos', exact: true }).click();
await picker.locator('[data-region="calf-l"]').click(); await picker.locator('[data-region="calf-r"]').click(); await picker.locator('[data-region="hamstring-l"]').click();
await shot('7-picker');
await picker.locator('.btn.primary').click(); await pg.waitForTimeout(500);
const legacyText = await pg.locator('.sheet').last().innerText();
await sheetBtn('Terminé').click();
const foams = ((await idb('recoveryLogs')) || []).filter((l) => l.activityId === 'foam-roller' && l.date === today && l.regionIds);
ok(13, 'Les activités de récupération référencent les régions corporelles', foams.length >= 1 && foams[foams.length - 1].regionIds.join() === 'calf-l,calf-r,hamstring-l' && (!OLD || /mollets/.test(legacyText)), '(3 régions choisies sur la silhouette ; ancien texte conservé)');

/* ---------- 14. Bilan : inclusion / exclusion ---------- */
await tab('Coaching'); await pg.waitForTimeout(300);
if (new Date().getDay() !== 0 && await pg.getByRole('button', { name: 'Semaine suivante' }).isEnabled()) { await pg.getByRole('button', { name: 'Semaine suivante' }).click(); await pg.waitForTimeout(250); }
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const exportJSON = async (name) => { const dl = pg.waitForEvent('download'); await btn('JSON', true).click(); const d = await dl; const p = join(shots, name); await d.saveAs(p); return { txt: readFileSync(p, 'utf8'), json: JSON.parse(readFileSync(p, 'utf8')) }; };
const toggle = async (label, on) => { const i = pg.locator('label.list-item', { hasText: label }).locator('input'); on ? await i.check() : await i.uncheck(); await pg.waitForTimeout(150); };
const A = await exportJSON('v112-bilan.json');
await btn('Afficher l’aperçu Markdown').click(); const md = await pg.locator('pre').innerText(); writeFileSync(join(shots, 'v112-bilan.md'), md);
await toggle('Commentaires', false); const B = await exportJSON('v112-bilan-sans-commentaires.json'); await toggle('Commentaires', true);
await toggle('Carte corporelle', false); const C = await exportJSON('v112-bilan-sans-carte.json'); await toggle('Carte corporelle', true);
const bm = A.json.bodyMap; const q = bm?.episodes.find((e) => e.regionId === 'quad-r');
const leak = ['Quadriceps droit', 'Lombaires', 'Mollet', 'Trapèze', 'Poignet droit', 'Genou gauche', 'après fractionné', quad.id, 'Carte corporelle', 'carte corporelle'].filter((w) => C.txt.includes(w));
// Le bilan ne contient que les observations de SA semaine : J-2 et J-1 tombent dans la semaine précédente le lundi et le mardi (test auparavant dépendant de la date).
const wk = A.json.week || {}; const inWeek = (d) => (!wk.start || d >= wk.start) && (!wk.end || d <= wk.end);
const expObs = qObs.filter((o) => inWeek(o.date)).length; const commentInWeek = inWeek(day(-2));
const inc = Number(A.json.schemaVersion.split('.')[1]) >= 3 && bm && q && q.initialIntensity === 3 && q.lastIntensity === 1 && expObs >= 1 && q.observations.length === expObs && bm.activeEpisodeIds.includes(quad.id) && bm.resolvedEpisodeIds.length >= 1 && A.json.recovery.pains.some((p) => p.source === 'Carte corporelle') && /## Carte corporelle/.test(md) && (!commentInWeek || bm.episodes.some((e) => e.observations.some((o) => o.comment === 'après fractionné')));
const noComments = B.json.bodyMap.episodes.every((e) => e.observations.every((o) => o.comment === null));
ok(14, 'Données incluses ou exclues du bilan selon les autorisations', inc && noComments && !('bodyMap' in C.json) && leak.length === 0, `(inclus : ${bm?.episodes.length} épisodes ; sans commentaires : commentaires nuls ; exclu : aucune trace${leak.length ? ` — FUITE : ${leak.join(', ')}` : ''})`);
await pg.locator('.topbar-sticky .icon-btn').first().click(); await pg.waitForTimeout(200);

/* ---------- 15. Sauvegardes ---------- */
await tab('Aujourd’hui'); await btn('Réglages et données').click();
const dl = pg.waitForEvent('download'); await btn('Sauvegarde complète').click(); const d = await dl; const bp = join(shots, 'v112-sauvegarde.json'); await d.saveAs(bp);
const bk = JSON.parse(readFileSync(bp, 'utf8'));
const nE = (await eps()).length, nO = (await obs()).length;
let oldOk = 'non testée';
if (OLD_BACKUP && existsSync(OLD_BACKUP)) {
  await pg.locator('input[type=file]').first().setInputFiles(OLD_BACKUP); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(600);
  const ob = JSON.parse(readFileSync(OLD_BACKUP, 'utf8'));
  await tab('Wellness'); await sub('Carte corporelle'); await pg.waitForTimeout(200);
  oldOk = (await idb('logs')).length === ob.data.logs.length && (await eps()).length === 0 && (await pg.locator('.screen [data-region]').count()) > 30 ? 'ok' : 'échec';
  await tab('Aujourd’hui'); await btn('Réglages et données').click();
  await pg.locator('input[type=file]').first().setInputFiles(bp); await pg.waitForSelector('text=Restaurer (remplace');
   await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(600);
}
await pg.reload(); await pg.waitForSelector('.tabbar');
const aE = (await eps()).length, aO = (await obs()).length;
ok(15, 'Anciennes sauvegardes compatibles ; sauvegarde 1.1.2 complète', bk.data.symptomEpisodes.length === nE && bk.data.symptomObservations.length === nO && aE === nE && aO === nO && oldOk !== 'échec', `(sauvegarde v1.0 : ${oldOk} ; avant ${nE} épisodes / ${nO} observations ; fichier ${bk.data.symptomEpisodes.length} / ${bk.data.symptomObservations.length} ; après restauration ${aE} / ${aO})`);

/* ---------- 18. Aucune intégration externe ---------- */
await tab('Wellness'); await sub('Carte corporelle'); await btn('Dos', true).click(); await pg.waitForTimeout(200); await shot('8-etats-dos');
ok(18, 'Aucune intégration externe', external.length === 0, `(${external.length} requête(s))`);

console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'v112-results.json'), JSON.stringify({ res, errs, external }, null, 2));
await b.close(); srv.close();
process.exit(res.every((r) => r.pass) && !errs.length ? 0 : 1);
