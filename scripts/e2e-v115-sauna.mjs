/**
 * Tests 1.1.5-rc.5 — régression « sauna » : détails d'une occurrence saisis rapidement.
 * Défaut corrigé : deux champs saisis à moins de 450 ms d'écart (durée puis température) partaient
 * de la même fiche ; le second enregistrement effaçait le premier (e2e-v111 tests 5 et 12).
 *   node scripts/build.mjs && node scripts/e2e-v115-sauna.mjs [chromium|webkit]  (ou PW_ENGINE=webkit)
 */
import { chromium, webkit } from 'playwright';
import { engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';

const ENGINE = (process.argv[2] || engineName).toLowerCase();
const NEW = process.env.HYBRID_DIST || join(process.cwd(), 'dist'); // HYBRID_DIST : reproduire le défaut sur une ancienne version
const PORT = ENGINE === 'webkit' ? 5316 : 5315;
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(NEW, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f)); }).listen(PORT);

const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. [${ENGINE}] ${l} ${x}`); };
const b = await (ENGINE === 'webkit' ? webkit : chromium).launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: ENGINE !== 'firefox', hasTouch: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const pg = await ctx.newPage(); const errs = []; const external = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });

const idb = (store) => pg.evaluate((s) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(s)) { db.close(); res([]); return; } const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; }), store);
const today = await pg.evaluate(() => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; });
const saunas = async () => (await idb('recoveryLogs')).filter((l) => l.activityId === 'sauna' && l.date === today).sort((a, z) => a.createdAt.localeCompare(z.createdAt));
const pill = (id) => pg.locator(`.pill[data-activity="${id}"]`).first();
const field = (card, label) => card.locator('.field').filter({ hasText: label }).locator('input');
const openActivities = async () => {
  await pg.locator('.tabbar').getByRole('button', { name: 'Wellness' }).click(); await pg.waitForTimeout(250);
  for (const t of ['Récupération', 'Activités']) { const l = pg.getByRole('tab', { name: t, exact: true }).first(); if (await l.count()) { await l.click(); await pg.waitForTimeout(200); } }
  await pill('sauna').waitFor();
};
const closeSheet = async () => { await pg.locator('.sheet .btn').filter({ hasText: 'Terminé' }).last().click(); await pg.waitForTimeout(300); };

await pg.goto(`http://localhost:${PORT}/`); await pg.waitForSelector('.tabbar');
await openActivities();

/* S1. Un toucher sur la pastille enregistre le sauna (usage principal, inchangé) */
await pill('sauna').click(); await pg.waitForTimeout(400);
let L = await saunas();
ok('S1', 'Un toucher sur la pastille Sauna enregistre une occurrence sans détail', L.length === 1 && L[0].durationMin === undefined && L[0].temperatureC === undefined);

/* S2. Durée puis température saisies sans attendre (le défaut d'origine) */
await pill('sauna').locator('.more').click(); await pg.waitForSelector('.sheet');
let card = pg.locator('.sheet .card').nth(0);
await field(card, 'Durée').fill('20');
await field(card, 'Température').fill('80');
await pg.waitForTimeout(1000);
L = await saunas();
ok('S2', 'Durée et température saisies coup sur coup : les deux sont conservées', L[0].durationMin === 20 && L[0].temperatureC === 80, `(durée ${L[0].durationMin}, température ${L[0].temperatureC})`);

/* S3. Correction immédiate d'un champ pendant qu'un autre s'enregistre */
await field(card, 'Température').fill('85');
await pg.waitForTimeout(120);
await field(card, 'Durée').fill('25');
await pg.waitForTimeout(1000);
L = await saunas();
ok('S3', 'Correction rapide de deux champs : dernières valeurs gardées, rien d’effacé', L[0].durationMin === 25 && L[0].temperatureC === 85, `(durée ${L[0].durationMin}, température ${L[0].temperatureC})`);

/* S4. Fermer la feuille juste après la saisie (enregistrement en attente au démontage) */
await field(card, 'Durée').fill('30');
await field(card, 'Température').fill('90');
await closeSheet(); await pg.waitForTimeout(900);
L = await saunas();
ok('S4', 'Feuille fermée aussitôt après la saisie : les deux valeurs sont enregistrées', L[0].durationMin === 30 && L[0].temperatureC === 90, `(durée ${L[0].durationMin}, température ${L[0].temperatureC})`);

/* S5. Persistance : relecture après rechargement */
await pg.reload(); await pg.waitForSelector('.tabbar'); await openActivities();
await pill('sauna').locator('.more').click(); await pg.waitForSelector('.sheet');
card = pg.locator('.sheet .card').nth(0);
const dur = await field(card, 'Durée').inputValue(); const tmp = await field(card, 'Température').inputValue();
ok('S5', 'Après rechargement, la feuille réaffiche les valeurs enregistrées (IndexedDB)', dur === '30' && tmp === '90', `(« ${dur} min », « ${tmp} °C »)`);
await pg.screenshot({ path: join(shots, `v115-sauna-${ENGINE}.png`) });
await closeSheet();

/* S6. Supprimer une occurrence pendant qu'un enregistrement est en attente : elle n'est pas recréée */
await pill('sauna').click(); await pg.waitForTimeout(400);
const n2 = (await saunas()).length;
await pill('sauna').locator('.more').click(); await pg.waitForSelector('.sheet');
card = pg.locator('.sheet .card').nth(1);
await field(card, 'Durée').fill('15');
await card.getByRole('button', { name: 'Supprimer cette occurrence' }).click();
await pg.waitForTimeout(1200);
L = await saunas();
ok('S6', 'Occurrence supprimée pendant une saisie : pas de résurrection', n2 === 2 && L.length === 1 && L[0].durationMin === 30, `(${n2} → ${L.length} occurrence(s))`);
await closeSheet().catch(() => {});

ok('S7', 'Aucune erreur JavaScript et aucune requête externe', !errs.length && !external.length, errs.length || external.length ? `(${[...errs, ...external].slice(0, 3).join(' | ')})` : '');

await b.close(); srv.close();
const fails = res.filter((r) => !r.pass);
console.log(`\n${res.length - fails.length}/${res.length} tests réussis (${ENGINE})`);
process.exit(fails.length ? 1 : 0);
