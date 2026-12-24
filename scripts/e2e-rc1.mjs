/**
 * Tests de consolidation RC1 — V1.1 Training & Wellness.
 *   node scripts/build.mjs && node scripts/e2e-rc1.mjs <build-en-production>
 * <build-en-production> : dossier des fichiers réellement publiés sur GitHub Pages (ex. clone du dépôt), servi sous /hybrid2027/.
 * Couvre : migration depuis la production, chemin GitHub Pages, service worker / hors ligne, mise à jour, fermeture-réouverture,
 * écran Aujourd'hui, 4 espaces Wellness et anciennes routes, analyses croisées dans Progression, intégrité des sauvegardes,
 * isolement de la démo, pause de prescription, cycle, barre fixe, confidentialité, terminologie.
 */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const NEW = join(process.cwd(), 'dist'); const PROD = process.argv[2];
const BASE = '/hybrid2027/';
let root = PROD && existsSync(PROD) ? PROD : NEW;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const hits = [];
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0]; hits.push(p);
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(readFileSync(f));
}).listen(5310);
const URL0 = `http://localhost:5310${BASE}`;

const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const profile = join(tmpdir(), `h27-rc1-${Date.now()}`);
const opts = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' };
let ctx = await browser.launchPersistentContext(profile, opts);
await ctx.addInitScript(() => { window.__FORCE_SW__ = true; });
let pg = ctx.pages()[0] || await ctx.newPage();
const errs = []; const external = [];
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://localhost:5310') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); }); };
wire(pg);
const shot = (n, full = false) => pg.screenshot({ path: join(shots, `rc1-${n}.png`), fullPage: full });
const btn = (n, exact = false) => pg.getByRole('button', { name: n, exact }).first();
const tab = async (n) => { await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(250); };
const wtab = async (n) => { await pg.getByRole('tab', { name: n, exact: true }).first().click(); await pg.waitForTimeout(250); };
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const idbPut = (store, rows) => pg.evaluate(([s, rows]) => new Promise((res, rej) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; const tx = db.transaction(s, 'readwrite'); rows.forEach((x) => tx.objectStore(s).put(x)); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = () => rej(tx.error); }; }), [store, rows]);
const dbMeta = () => pg.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { res({ v: r.result.version, s: Array.from(r.result.objectStoreNames) }); r.result.close(); }; }));
const iso = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const day = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return iso(d); };
const today = day(0); const now = new Date().toISOString();
const STORES = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'references', 'reviews'];
const counts = async (list = STORES) => Object.fromEntries(await Promise.all(list.map(async (s) => [s, (await idb(s)).length])));

/* ---------- R1. Migration depuis la version réellement publiée ---------- */
await pg.goto(URL0); await pg.waitForSelector('text=Bienvenue');
const prodVersion = root === PROD && existsSync(join(PROD, 'sw.js')) ? (readFileSync(join(PROD, 'sw.js'), 'utf8').match(/Build ([^ ]+)/) || [])[1] : null;
let r1 = 'non testée (dossier de production absent)';
if (root === PROD) {
  await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(1200);
  await idbPut('recovery', [{ date: day(-2), hrv: 61, restingHR: 54, sleepHours: 7.25, sleepQuality: 4, updatedAt: now }]);
  const before = await counts(); const beforeMeta = await dbMeta();
  const rec2 = JSON.stringify((await idb('recovery')).find((r) => r.date === day(-2)));
  root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(800);
  const after = await counts(); const meta = await dbMeta();
  const rec2b = JSON.stringify((await idb('recovery')).find((r) => r.date === day(-2)));
  r1 = JSON.stringify(before) === JSON.stringify(after) && meta.v >= 5 && rec2 === rec2b ? 'ok' : `échec ${JSON.stringify({ before, after, v: meta.v })}`;
  ok('R1', 'Migration depuis la version publiée sur GitHub Pages', r1 === 'ok', `(production ${prodVersion} · IndexedDB v${beforeMeta.v} → v${meta.v} · ${Object.values(after).reduce((a, b) => a + b, 0)} enregistrements identiques)`);
} else { ok('R1', 'Migration depuis la version publiée', false, r1); }

/* ---------- R2. Chemin GitHub Pages, ressources, service worker, hors ligne ---------- */
const swReady = await pg.evaluate(() => Promise.race([navigator.serviceWorker.ready.then((r) => r.scope), new Promise((r) => setTimeout(() => r(null), 8000))]));
const res404 = hits.filter((h) => h.startsWith(BASE)).filter((h) => !existsSync(join(NEW, h.slice(BASE.length - 1).replace(/\/$/, '/index.html'))));
const manifest = JSON.parse(readFileSync(join(NEW, 'manifest.webmanifest'), 'utf8'));
const iconsOk = manifest.icons.every((i) => existsSync(join(NEW, i.src))) && existsSync(join(NEW, 'icons/apple-touch-icon.png'));
await pg.waitForTimeout(800);
await ctx.setOffline(true); await pg.reload().catch(() => {}); const offlineOk = await pg.waitForSelector('.tabbar', { timeout: 10000 }).then(() => true).catch(() => false);
const offlineData = (await idb('logs')).length > 0;
await ctx.setOffline(false);
ok('R2', 'Fonctionnement sous le chemin GitHub Pages /hybrid2027/ et hors ligne', swReady === `${URL0}` && iconsOk && offlineOk && offlineData, `(service worker actif, portée ${swReady} ; icônes et manifeste présents ; rechargement hors ligne : ${offlineOk ? 'OK' : 'échec'})`);

/* ---------- R3. Mise à jour de l'application (nouvelle version publiée) ---------- */
const NEXT = join(tmpdir(), `h27-next-${Date.now()}`); cpSync(NEW, NEXT, { recursive: true });
for (const f of ['index.html', 'sw.js']) writeFileSync(join(NEXT, f), readFileSync(join(NEXT, f), 'utf8').replaceAll(JSON.parse(readFileSync('package.json', 'utf8')).version, JSON.parse(readFileSync('package.json', 'utf8')).version + '+next'));
const beforeUpd = await counts();
root = NEXT; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.reload(); await pg.waitForSelector('.tabbar');
await tab('Aujourd’hui'); await btn('Réglages et données').click(); const verTxt = await pg.locator('text=/HYBRID 2027 · v/').innerText();
const afterUpd = await counts();
ok('R3', 'Mise à jour : nouvelle version chargée, données conservées', /\+next/.test(verTxt) && JSON.stringify(beforeUpd) === JSON.stringify(afterUpd), `(${verTxt.trim()})`);
root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar');

/* ---------- R4. Fermeture et réouverture ---------- */
const beforeClose = await counts();
await ctx.close();
ctx = await browser.launchPersistentContext(profile, opts); await ctx.addInitScript(() => { window.__FORCE_SW__ = true; });
pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);
await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500);
ok('R4', 'Fermeture et réouverture de l’application', JSON.stringify(await counts()) === JSON.stringify(beforeClose), '(navigateur fermé puis relancé sur le même profil)');

/* ---------- Données v1.1.x récentes pour les parcours ---------- */
await btn('Réglages et données').click();
if (await pg.getByRole('button', { name: 'Supprimer les données de démonstration' }).count()) { await btn('Supprimer les données de démonstration').click(); await pg.locator('.sheet .btn, [role=dialog] .btn').filter({ hasText: 'Supprimer' }).last().click(); await pg.waitForTimeout(500); }
await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(1500);

/* ---------- R5. Écran Aujourd'hui : centre de contrôle ---------- */
await tab('Aujourd’hui'); await pg.waitForTimeout(400);
// RC2 : plan de match — séance, semaine, check-ins, restrictions, réhabilitation, symptômes, favoris, Readiness, signaux.
const order = await pg.locator('[data-plan], [data-today-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-today-section') || 'plan'));
await shot('01-aujourdhui', true);
const want = ['plan', 'week', 'checkins', 'restrictions', 'rehab', 'readiness'];
const idx = want.map((w) => order.indexOf(w));
ok('R5', 'Aujourd’hui : plan de match dans l’ordre demandé', idx.every((x, k) => x >= 0 && (k === 0 || x > idx[k - 1])) && (await pg.locator('[data-rehab-day]').count()) === 1 && (await pg.locator('.section', { hasText: 'Symptômes à suivre' }).count()) >= 1 && (await pg.locator('.pill[data-activity]').count()) >= 3,
  `(${order.join(' → ')})`);

/* ---------- R6. Actions depuis Aujourd'hui reflétées immédiatement ---------- */
const recBefore = (await idb('recoveryLogs')).filter((l) => l.date === today && l.activityId === 'sauna').length;
const t1 = Date.now(); await pg.locator('.pill[data-activity="sauna"]').first().click(); await pg.waitForTimeout(400); const tSauna = Date.now() - t1;
const rx = (await idb('rehabPrescriptions')).find((p) => p.frequency.kind === 'daily');
await pg.locator(`[data-rehab-day] [data-rx-row="${rx.id}"] .check`).first().click(); await pg.waitForTimeout(400);
const symSec = pg.locator('.section', { hasText: 'Symptômes à suivre' }).first();
if ((await symSec.locator('[aria-expanded=false]').count())) await symSec.locator('[aria-expanded]').click();
await symSec.locator('.scale button').nth(3).click(); await pg.waitForTimeout(400);
const recAfter = (await idb('recoveryLogs')).filter((l) => l.date === today && l.activityId === 'sauna').length;
const comp = (await idb('rehabCompletions')).find((c) => c.prescriptionId === rx.id && c.date === today);
const obs = (await idb('symptomObservations')).find((o) => o.date === today && o.intensity === 3);
await tab('Wellness'); await wtab('Récupération'); await wtab('Journal'); const journal = await pg.locator('.screen').innerText();
await wtab('Corps & Soins'); await wtab('Soins & Réhab'); await pg.locator('.seg button', { hasText: 'Réhabilitation' }).first().click(); await pg.waitForTimeout(200);
const careRow = await pg.locator(`[data-rx-row="${rx.id}"] .check`).first().getAttribute('aria-label');
ok('R6', 'Une action faite depuis Aujourd’hui est reflétée dans le module concerné', recAfter === recBefore + 1 && /Sauna/.test(journal) && comp?.status === 'done' && /réalisé/.test(careRow) && !!obs, `(activité en un toucher ${tSauna} ms ; réhabilitation confirmée en un toucher ; symptôme mis à jour ; mêmes enregistrements dans Wellness)`);

/* ---------- R7. Wellness en 4 espaces, anciennes routes ---------- */
const spaces = await pg.locator('[aria-label="Espaces Wellness"] [role=tab]').allInnerTexts();
await wtab('Tendances'); const tGrid = await pg.locator('[aria-label=Tendances] [role=tab]').count();
const noScroll = await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
await tab('Aujourd’hui'); await pg.locator('.section', { hasText: 'Réhabilitation' }).getByRole('button', { name: 'Tout ›' }).click(); await pg.waitForTimeout(300);
const legacy = (await pg.getByRole('tab', { name: 'Corps & Soins', exact: true }).getAttribute('aria-selected')) === 'true' && (await pg.getByRole('tab', { name: 'Soins & Réhab', exact: true }).getAttribute('aria-selected')) === 'true';
await shot('02-wellness-corps-soins');
await tab('Aujourd’hui'); await pg.locator('[data-checkin=morning]').click(); await pg.waitForTimeout(300);
const morningOn = await pg.locator('.seg button.on', { hasText: 'Matin' }).count();
ok('R7', 'Wellness : 4 espaces, accès conservé à toutes les fonctions', spaces.join('|') === 'Aujourd’hui|Récupération|Corps & Soins|Tendances' && tGrid === 7 && /* V1.2.1 : + Sport & Wellness */ noScroll && legacy && morningOn === 1, `(${spaces.join(' · ')} ; Tendances : ${tGrid} vues en grille ; lien « Tout › » de la réhabilitation → Corps & Soins › Soins & Réhab ; check-in du matin ouvert directement)`);

/* ---------- R8. Analyses croisées (moteur unique) : Wellness › Tendances › Sport & Wellness depuis la V1.2.1 (NAV-05) ---------- */
await tab('Wellness'); await wtab('Tendances'); await pg.locator('[aria-label=Tendances]').getByRole('tab', { name: 'Sport & Wellness' }).click(); await pg.waitForTimeout(300);
const pairs = await pg.locator('[data-cross]').count(); const chips = await pg.locator('.toggle-chip').allInnerTexts();
await shot('03-progression-croisees');
await tab('Wellness'); await wtab('Tendances');
const crossInWellness = await pg.locator('[aria-label=Tendances] [role=tab]', { hasText: 'Croisées' }).count();
ok('R8', 'Analyses croisées accessibles (Wellness › Tendances › Sport & Wellness)', pairs === 1 && ['Charge et HRV', 'Sommeil et énergie', 'Course et symptômes', 'Cycle et séances', 'Réhab et symptômes'].every((c) => chips.includes(c)) && crossInWellness === 0, `(${chips.filter((c) => /et /.test(c)).length} analyses existantes, aucune nouvelle ; un seul emplacement)`);

/* ---------- R9. Intégrité des sauvegardes ---------- */
await tab('Aujourd’hui'); await btn('Réglages et données').click();
const dl = pg.waitForEvent('download'); await btn('Sauvegarde complète').click(); const d = await dl; const bp = join(shots, 'rc1-sauvegarde.json'); await d.saveAs(bp);
const bk = JSON.parse(readFileSync(bp, 'utf8'));
const tryFile = async (name, content) => { const p = join(shots, name); writeFileSync(p, content); await pg.locator('input[type=file]').first().setInputFiles(p); await pg.waitForTimeout(300); return pg.locator('.banner').filter({ hasText: /Ce fichier|illisible|invalide|Contrôle|Sauvegarde du/ }).allInnerTexts(); };
const inv1 = await tryFile('rc1-invalide.json', '{ ceci n’est pas du JSON');
const inv2 = await tryFile('rc1-autre-format.json', JSON.stringify({ format: 'autre', data: {} }));
const inv3 = await tryFile('rc1-section.json', JSON.stringify({ ...bk, data: { ...bk.data, logs: 'x' } }));
const broken = JSON.parse(JSON.stringify(bk));
broken.data.recovery.push({ ...broken.data.recovery[0], hrv: 99, updatedAt: '2099-01-01T00:00:00.000Z' });
broken.data.rehabCompletions.push({ id: 'rxc-orphan', prescriptionId: 'rx-absent', versionId: 'rx-absent@v1', date: today, slot: 1, status: 'done', prescribed: {}, createdAt: now, updatedAt: now });
broken.data.symptomObservations.push({ id: 'obs-orphan', episodeId: 'ep-absent', date: today, createdAt: now, updatedAt: now });
broken.data.logs.push({ status: 'completed' });
const inv4 = await tryFile('rc1-doublons.json', JSON.stringify(broken));
const warn = await pg.locator('[data-restore-warnings]').innerText().catch(() => '');
 await pg.getByText('Données restaurées').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {}); /* message de la restauration précédente disparu */ await btn('Restaurer (remplace').click(); await pg.locator('.sheet .btn, [role=dialog] .btn').filter({ hasText: 'Restaurer' }).last().click(); await pg.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */ await pg.waitForTimeout(800);
const recs = await idb('recovery'); const dupDate = broken.data.recovery[0].date;
const restoredOk = recs.filter((r) => r.date === dupDate).length === 1 && recs.find((r) => r.date === dupDate).hrv === 99 && (await idb('rehabCompletions')).some((c) => c.id === 'rxc-orphan');
await tab('Wellness'); await wtab('Tendances'); await pg.locator('[aria-label=Tendances] [role=tab]', { hasText: 'Réhab' }).click(); await pg.waitForTimeout(300);
ok('R9', 'Fichiers invalides, doublons et références manquantes gérés', /illisible/.test(inv1.join()) && /n’est pas une sauvegarde/.test(inv2.join()) && /invalide/.test(inv3.join()) && /doublon/.test(warn) && /sans identifiant/.test(warn) && /sans prescription/.test(warn) && /sans épisode/.test(warn) && restoredOk && !errs.length,
  '(JSON illisible, autre format, section invalide refusés ; doublon → version la plus récente ; références manquantes signalées et conservées ; application stable)');

/* ---------- R10. Démonstration isolée ---------- */
await tab('Aujourd’hui'); await btn('Réglages et données').click();
await btn('Supprimer les données de démonstration').click(); await pg.locator('.sheet .btn, [role=dialog] .btn').filter({ hasText: 'Supprimer' }).last().click(); await pg.waitForTimeout(600);
await idbPut('recovery', [{ date: day(-3), hrv: 77, sleepHours: 8, updatedAt: now }]);
await idbPut('rehabPrescriptions', [{ id: 'rx-perso', name: 'Gainage perso', frequency: { kind: 'daily' }, sets: 3, startDate: day(-10), status: 'active', version: 1, createdAt: now, updatedAt: now }]);
await idbPut('rehabVersions', [{ id: 'rx-perso@v1', prescriptionId: 'rx-perso', version: 1, effectiveFrom: day(-10), params: { name: 'Gainage perso', frequency: { kind: 'daily' }, sets: 3 }, createdAt: now }]);
await idbPut('rehabCompletions', [{ id: 'rxc-p1', prescriptionId: 'rx-perso', versionId: 'rx-perso@v1', date: day(-2), slot: 1, status: 'done', prescribed: { sets: 3 }, createdAt: now, updatedAt: now }]);
await pg.reload(); await pg.waitForSelector('.tabbar');
const personalBefore = { rec: JSON.stringify((await idb('recovery')).filter((r) => !r.isDemo)), rx: (await idb('rehabPrescriptions')).filter((p) => !p.isDemo).length };
await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(1500);
const kept = (await idb('recovery')).find((r) => r.date === day(-3));
const stores = ['programs', 'logs', 'recovery', 'recoveryLogs', 'symptomEpisodes', 'careVisits', 'rehabPrescriptions', 'rehabCompletions', 'restrictions'];
const demoCounts = Object.fromEntries(await Promise.all(stores.map(async (s) => [s, (await idb(s)).filter((x) => x.isDemo).length])));
await tab('Aujourd’hui'); await btn('Réglages et données').click(); await btn('Supprimer les données de démonstration').click(); await pg.locator('.sheet .btn, [role=dialog] .btn').filter({ hasText: 'Supprimer' }).last().click(); await pg.waitForTimeout(600);
const leftDemo = (await Promise.all(stores.map(async (s) => (await idb(s)).filter((x) => x.isDemo).length))).reduce((a, b) => a + b, 0);
const personalAfter = { rec: JSON.stringify((await idb('recovery')).filter((r) => !r.isDemo)), rx: (await idb('rehabPrescriptions')).filter((p) => !p.isDemo).length };
ok('R10', 'Démo complète, isolée et supprimable sans toucher aux données personnelles', kept?.hrv === 77 && !kept.isDemo && Object.values(demoCounts).every((n) => n > 0) && leftDemo === 0 && JSON.stringify(personalBefore) === JSON.stringify(personalAfter), `(démo : ${Object.entries(demoCounts).map(([k, v]) => `${k} ${v}`).join(', ')} ; check-in personnel du ${day(-3)} jamais écrasé ; tout le fictif supprimé, le personnel intact)`);

/* ---------- R11. Pause d'une prescription : l'historique n'est pas réécrit ---------- */
await tab('Wellness'); await wtab('Tendances'); await pg.locator('[aria-label=Tendances] [role=tab]', { hasText: 'Réhab' }).click(); await pg.locator('[data-period] .seg button', { hasText: '28 j' }).click(); await pg.waitForTimeout(300);
const plannedBefore = (await pg.locator('[data-rehab-stat="rx-perso"]').innerText()).match(/Prévu (\d+)/)?.[1];
await wtab('Corps & Soins'); await wtab('Soins & Réhab'); await pg.locator('.seg button', { hasText: 'Réhabilitation' }).first().click(); await pg.locator('[data-rx="rx-perso"]').click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet').last().getByRole('button', { name: 'Pause', exact: true }).click(); await pg.waitForTimeout(400);
await pg.keyboard.press('Escape'); await pg.locator('.sheet-backdrop').last().click({ position: { x: 5, y: 5 } }).catch(() => {});
await wtab('Tendances'); await pg.locator('[aria-label=Tendances] [role=tab]', { hasText: 'Réhab' }).click(); await pg.waitForTimeout(300);
const plannedAfter = (await pg.locator('[data-rehab-stat="rx-perso"]').innerText().catch(() => '')).match(/Prévu (\d+)/)?.[1];
const rxStored = (await idb('rehabPrescriptions')).find((p) => p.id === 'rx-perso');
ok('R11', 'Pause d’une prescription : occurrences passées conservées, futures suspendues', Number(plannedBefore) === 11 && Number(plannedAfter) === 10 && rxStored.status === 'paused' && rxStored.statusHistory?.at(-1)?.date === today, `(prévu ${plannedBefore} → ${plannedAfter} : seul le jour de la pause et la suite sont retirés ; historique des statuts daté)`);

/* ---------- R12. Cycle : aucune phase inventée ---------- */
await idbPut('recovery', [{ date: day(-50), periodStart: true, updatedAt: now }]);
await pg.reload(); await pg.waitForSelector('.tabbar');
await tab('Wellness'); await wtab('Aujourd’hui'); await pg.locator('.seg button', { hasText: 'Cycle' }).click(); await pg.waitForTimeout(200);
const cycTxt = await pg.locator('.screen').innerText();
ok('R12', 'Cycle : pas de phase inventée quand les données sont insuffisantes', /trop ancien pour estimer/.test(cycTxt) && /Aucune estimation disponible/.test(cycTxt), '(dernier début il y a 50 jours : ni jour ni phase estimés)');

/* ---------- R13. Barre de navigation fixe ---------- */
const covered = [];
for (const t of ['Aujourd’hui', 'Programme', 'Nutrition', 'Wellness', 'Coaching']) {
  await tab(t); await pg.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await pg.waitForTimeout(150);
  const g = await pg.evaluate(() => { const bar = document.querySelector('.tabbar').getBoundingClientRect().top; const items = [...document.querySelectorAll('.screen button, .screen .card')].filter((e) => e.getBoundingClientRect().height > 0); const last = items[items.length - 1]; return { bar, bottom: last ? last.getBoundingClientRect().bottom : 0 }; });
  if (g.bottom > g.bar + 1) covered.push(`${t} (${Math.round(g.bottom - g.bar)} px)`);
}
ok('R13', 'La barre fixe ne masque ni contenu ni bouton', !covered.length, covered.length ? `(masqué : ${covered.join(', ')})` : '(dernier élément visible au-dessus de la barre sur les 5 espaces)');

/* ---------- R14. Confidentialité et terminologie ---------- */
const html = readFileSync(join(NEW, 'index.html'), 'utf8');
const urls = [...new Set(html.match(/https?:\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)]*/gi) || [])];
const allowed = urls.filter((u) => !/^https?:\/\/(www\.w3\.org|hybrid2027\.local|react\.dev|reactjs\.org|fb\.me)/.test(u));
const ui = await pg.locator('body').innerText();
ok('R14', 'Aucune requête externe ; terminologie harmonisée', external.length === 0 && !/Indicateur de récupération|Indicateur : (Vert|Jaune|Rouge)/.test(ui) && !/fetch\(\s*['"]https?:/.test(html), `(${external.length} requête externe ; URL externes présentes dans le code : ${allowed.length ? allowed.join(', ') : 'aucune hors espaces de noms'})`);

/* ---------- R15. Retour arrière : une ancienne version n'altère pas une base plus récente ---------- */
if (PROD && existsSync(PROD)) {
  await tab('Aujourd’hui'); const before = await counts(); const v0 = (await dbMeta()).v;
  root = PROD; await pg.reload(); await pg.waitForTimeout(1500);
  const memBanner = /Stockage persistant indisponible/.test(await pg.locator('body').innerText());
  await btn('Réglages et données').click().catch(() => {}); await pg.getByRole('button', { name: /Charger la démo/ }).first().click().catch(() => {}); await pg.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {}); /* WebKit : attendre la fin réelle du chargement */ await pg.waitForTimeout(800);
  root = NEW; await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(500);
  ok('R15', 'Retour à une ancienne version : base récente non modifiée', memBanner && JSON.stringify(before) === JSON.stringify(await counts()) && (await dbMeta()).v === v0, '(la version 1.1.0 démarre en mode mémoire avec un avertissement ; aucune écriture ; retour à la RC1 sans perte)');
}

console.log(`\n${res.filter((r) => r.pass).length}/${res.length} vérifications réussies`);
console.log('Erreurs console :', errs.length ? errs : 'aucune');
writeFileSync(join(shots, 'rc1-results.json'), JSON.stringify({ res, errs, external, prodVersion }, null, 2));
await ctx.close(); srv.close(); rmSync(profile, { recursive: true, force: true }); rmSync(NEXT, { recursive: true, force: true });
process.exit(res.every((r) => r.pass) && !errs.length ? 0 : 1);
