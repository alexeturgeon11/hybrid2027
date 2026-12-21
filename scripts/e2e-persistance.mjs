/**
 * Persistance IndexedDB (correctif BUG-NUT-001, 1.1.6-rc.1, branche correctif/v1.1.6-persistance).
 *   node scripts/build.mjs && node scripts/e2e-persistance.mjs [<autre build>]
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Émulation iPhone, chemin GitHub Pages /hybrid2027/.
 *
 * Défaut constaté sur iPhone : « Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing. »
 * Cause : la connexion IndexedDB, ouverte une fois au démarrage, n'était jamais rouverte après sa fermeture par le
 * navigateur (iOS : arrière-plan, autre app). Reproduction : on ferme réellement toutes les connexions de la page
 * (IDBDatabase.close()) AVANT chaque enregistrement, puis on vérifie la confirmation, l'écriture et la persistance
 * après rechargement. Même test que sur la branche Nutrition (1.2.3-rc.2), limité aux données de la 1.1.5.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const NEW = process.argv[2] || join(process.cwd(), 'dist'); // argument : autre build (ex. version avant correctif)
const BASE = '/hybrid2027/';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 5324;
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(NEW, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const NOW = '2027-01-06T17:30:00Z'; const TODAY = '2027-01-06';
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = [];
const wire = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); };

// Accès aux connexions de la page (pour les fermer comme le fait iOS) et panne simulée à la demande.
const HOOK = () => {
  const open = indexedDB.open.bind(indexedDB); window.__conns = [];
  indexedDB.open = (...a) => { const r = open(...a); r.addEventListener('success', () => window.__conns.push(r.result)); return r; };
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (...a) { if (window.__failIDB) throw new DOMException('Failed to execute \'transaction\' on \'IDBDatabase\': The database connection is closing.', 'InvalidStateError'); return tx.apply(this, a); };
};
const prof = join(tmpdir(), `h27-pers115-${Date.now()}`);
const ctx = await engine.launchPersistentContext(prof, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
await ctx.clock.setFixedTime(new Date(NOW));
await ctx.addInitScript(HOOK);
const pg = ctx.pages()[0] || await ctx.newPage(); wire(pg);

const closeAll = (p = pg) => p.evaluate(() => { let n = 0; for (const c of window.__conns) { try { c.close(); n++; } catch { /* */ } } return n; });
const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const btn = (n, p = pg) => p.getByRole('button', { name: n }).first();
const tab = async (n, p = pg) => { for (let i = 0; i < 4 && !(await p.locator('.tabbar').count()); i++) await p.getByRole('button', { name: 'Retour' }).first().click(); await p.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await p.waitForTimeout(200); };
const sub = async (n, p = pg) => { await p.getByRole('tab', { name: n, exact: true }).first().click(); await p.waitForTimeout(200); };
const toastSeen = (re) => pg.waitForFunction((src) => new RegExp(src).test(document.body.innerText), re.source, { timeout: 4000 }).then(() => true).catch(() => false);
const scaleSet = async (label, v) => { await pg.locator('.field', { hasText: label }).first().locator('.scale button', { hasText: new RegExp(`^${v}$`) }).click(); };
const fieldInput = (label) => pg.locator('.field', { has: pg.locator('label', { hasText: label }) }).first().locator('input, textarea').first();

await pg.goto(URL0); await pg.waitForSelector('.tabbar');

/* P1. Programme et séances (démo) chargés après fermeture de la connexion */
const c1 = await closeAll();
await btn('Réglages et données').click(); await btn('Charger la démo').click();
const demo = await toastSeen(/Démo chargée/); await pg.waitForTimeout(400);
ok('P1', 'Connexion fermée par le navigateur puis enregistrement : reconnexion transparente (programme de démonstration)', c1 >= 1 && demo && (await idb('programs')).length >= 1, `(${c1} connexion(s) fermée(s) ; enregistrement ${demo ? 'confirmé' : 'NON confirmé'})`);

/* P2. Entraînement (saisie rapide) */
await tab('Aujourd’hui'); await closeAll();
await pg.locator('[data-plan] [data-add-workout]').click(); await pg.waitForSelector('[data-extra-mode]'); await pg.locator('[data-extra-mode=quick]').click();
await fieldInput('Nom').fill('Vélo du soir'); await pg.getByRole('radio', { name: 'Vélo' }).click(); await fieldInput('Durée réelle').fill('45'); await scaleSet('RPE réel', 6);
await closeAll(); await btn('Enregistrer').click(); await pg.waitForTimeout(500);
ok('P2', 'Entraînement (saisie rapide)', (await idb('logs')).some((l) => l.plannedSnapshot?.name === 'Vélo du soir'));

/* P3. Check-in Wellness (enregistrement automatique) */
await tab('Wellness'); await sub('Aujourd’hui'); await closeAll();
await pg.locator('.card .seg button').filter({ hasText: /^Matin/ }).click();
await pg.locator('input[aria-label="Heures de sommeil"]').fill('7'); await pg.locator('input[aria-label="Minutes de sommeil"]').fill('15'); await pg.waitForTimeout(900);
ok('P3', 'Check-in Wellness (enregistrement automatique)', (await idb('recovery')).some((r) => r.date === TODAY && r.sleepHours === 7.25));

/* P4. Intervention et soins (consultation) */
await tab('Wellness'); await sub('Corps & Soins'); await sub('Soins & Réhab'); await closeAll();
await pg.getByRole('button', { name: /^Consultation$/ }).first().click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet').getByRole('button', { name: 'Physiothérapie' }).click(); await closeAll();
await pg.locator('.sheet').getByRole('button', { name: 'Enregistrer' }).first().click();
const care = await toastSeen(/Consultation enregistrée/);
ok('P4', 'Intervention et soins (consultation)', care && (await idb('careVisits')).some((v) => v.proType === 'physio' && v.date === TODAY));

/* P5. Mesure corporelle */
await tab('Progression'); await sub('Composition'); await closeAll();
await pg.getByRole('button', { name: 'Saisie' }).first().click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet .field', { hasText: 'Poids' }).first().locator('input').fill('63.4'); await closeAll();
await pg.locator('.sheet').getByRole('button', { name: 'Enregistrer' }).click();
const body = await toastSeen(/Mesure enregistrée/);
ok('P5', 'Mesure corporelle', body && (await idb('bodycomp')).some((b) => b.weightKg === 63.4));

/* P6. Échec persistant : message clair, saisie conservée, nouvelle tentative sans doublon (écran sans gestion d'erreur : filet de sécurité) */
await pg.getByRole('button', { name: 'Saisie' }).first().click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet .field', { hasText: 'Poids' }).first().locator('input').fill('62.9');
await pg.evaluate(() => { window.__failIDB = true; });
await pg.locator('.sheet').getByRole('button', { name: 'Enregistrer' }).click();
const msg6 = await toastSeen(/Enregistrement impossible/);
const kept = await pg.locator('.sheet .field', { hasText: 'Poids' }).first().locator('input').inputValue().catch(() => '') === '62.9';
await pg.evaluate(() => { window.__failIDB = false; });
const none6 = !(await idb('bodycomp')).some((b) => b.weightKg === 62.9);
await pg.locator('.sheet').getByRole('button', { name: 'Enregistrer' }).click(); await pg.waitForTimeout(500);
const once6 = (await idb('bodycomp')).filter((b) => b.weightKg === 62.9).length === 1;
ok('P6', 'Échec d’enregistrement : message clair, saisie conservée à l’écran, nouvelle tentative sans doublon', msg6 && kept && none6 && once6, '(rien n’est écrit pendant la panne ; une seule mesure après la reprise)');

/* P7. Mise en arrière-plan et navigations répétées */
for (let i = 0; i < 12; i++) {
  if (i % 3 === 0) { await closeAll(); await pg.evaluate(() => { dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); document.dispatchEvent(new Event('visibilitychange')); }); }
  await tab(['Aujourd’hui', 'Programme', 'Progression', 'Wellness', 'Coaching'][i % 5]);
}
await tab('Wellness'); await sub('Aujourd’hui'); await closeAll();
await pg.locator('.card .seg button').filter({ hasText: /^Soir/ }).click();
await pg.locator('.field').filter({ hasText: 'Commentaire' }).locator('textarea').fill('Après navigation'); await pg.waitForTimeout(900);
ok('P7', 'Retours d’arrière-plan et navigations répétées (12 changements d’onglet, connexions fermées 4 fois)', (await idb('recovery')).some((r) => /Après navigation/.test(r.note || '')));

/* P8. Deux pages ouvertes : écritures dans les deux */
const pg2 = await ctx.newPage(); wire(pg2); await pg2.goto(URL0); await pg2.waitForSelector('.tabbar');
await tab('Progression', pg2); await sub('Composition', pg2);
await pg2.getByRole('button', { name: 'Saisie' }).first().click(); await pg2.waitForSelector('.sheet');
await pg2.locator('.sheet .field', { hasText: 'Poids' }).first().locator('input').fill('64.1'); await pg2.locator('.sheet').getByRole('button', { name: 'Enregistrer' }).click(); await pg2.waitForTimeout(500);
await pg.getByRole('button', { name: 'Saisie' }).count(); await tab('Progression'); await sub('Composition');
await pg.getByRole('button', { name: 'Saisie' }).first().click(); await pg.waitForSelector('.sheet');
await pg.locator('.sheet .field', { hasText: 'Poids' }).first().locator('input').fill('64.2'); await pg.locator('.sheet').getByRole('button', { name: 'Enregistrer' }).click(); await pg.waitForTimeout(500);
const bc8 = await idb('bodycomp'); await pg2.close();
ok('P8', 'Deux pages de l’application ouvertes en même temps : aucune connexion bloquée', bc8.some((b) => b.weightKg === 64.1) && bc8.some((b) => b.weightKg === 64.2));

/* P9. Persistance après rechargement */
await pg.reload(); await pg.waitForSelector('.tabbar');
const checks = {
  programme: (await idb('programs')).length >= 1,
  entraînement: (await idb('logs')).some((l) => l.plannedSnapshot?.name === 'Vélo du soir'),
  checkin: (await idb('recovery')).some((r) => r.sleepHours === 7.25 && /Après navigation/.test(r.note || '')),
  soins: (await idb('careVisits')).some((v) => v.proType === 'physio'),
  mesures: (await idb('bodycomp')).filter((b) => [63.4, 62.9, 64.1, 64.2].includes(b.weightKg)).length === 4,
};
const bad = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
ok('P9', 'Tout ce qui a été confirmé est retrouvé après rechargement', bad.length === 0, bad.length ? `(manquant : ${bad.join(', ')})` : '(programme, entraînement, check-in, soins, 4 mesures)');

const stray = errs.filter((e) => !/Enregistrement impossible|connection is closing/.test(e));
ok('P10', 'Aucune erreur JavaScript inattendue', stray.length === 0, stray.length ? stray.slice(0, 3).join(' | ') : '');

await ctx.close(); srv.close();
const failed = res.filter((r) => !r.pass).length;
console.log(`\n${res.length - failed}/${res.length} tests « Persistance » réussis (${engineName})`);
process.exit(failed ? 1 : 0);
