/** Captures d'écran de la version candidate + exemple de bilan complet (données fictives de démonstration). */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
const root = join(process.cwd(), 'dist'); const out = join(process.cwd(), 'test-results', 'captures'); mkdirSync(out, { recursive: true });
const srv = createServer((q, r) => { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(5311);
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
const btn = (n, exact = false) => pg.getByRole('button', { name: n, exact }).first();
const tab = async (n) => { await pg.locator('.tabbar').getByRole('button', { name: n }).click(); await pg.waitForTimeout(350); };
const wtab = async (n) => { await pg.getByRole('tab', { name: n, exact: true }).first().click(); await pg.waitForTimeout(350); };
const shot = async (n, y = 0) => { await pg.evaluate((y) => window.scrollTo(0, y), y); await pg.waitForTimeout(250); await pg.screenshot({ path: join(out, `${n}.png`) }); };
const iso = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
await pg.goto('http://localhost:5311/'); await btn('Réglages et données').click(); await btn('Charger la démo').click(); await pg.waitForTimeout(1500);
// Check-in du matin fictif (identifié comme démo)
await pg.evaluate((date) => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const tx = r.result.transaction('recovery', 'readwrite'); tx.objectStore('recovery').put({ date, hrv: 56, restingHR: 56, sleepHours: 7.2, sleepQuality: 4, wakeEnergy: 4, fatigueMorning: 2, muscleFatigue: 3, wakePain: 1, isDemo: true, updatedAt: new Date().toISOString() }); tx.oncomplete = () => res(true); }; }), iso(new Date()));
await pg.reload(); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(1500);
await tab('Aujourd’hui'); await shot('01-aujourdhui'); await shot('01b-aujourdhui-suite', 900);
await tab('Programme'); await shot('02-programme');
await pg.locator('.list-item').filter({ hasText: 'Hybrid CrossFit' }).first().click().catch(() => {}); await pg.waitForTimeout(400); await shot('02b-seance-restriction', 250); await pg.locator('.topbar-sticky .icon-btn').first().click().catch(() => {}); await pg.waitForTimeout(300);
await tab('Programme'); await pg.getByRole('tab', { name: 'Performances' }).click(); await shot('03-progression'); await tab('Wellness'); await pg.getByRole('tab', { name: 'Tendances' }).click(); await pg.locator('[aria-label=Tendances]').getByRole('tab', { name: 'Sport & Wellness' }).click(); await pg.locator('[data-period] .seg button', { hasText: '90 j' }).click(); await shot('03b-progression-sport-wellness');
await tab('Wellness'); await wtab('Aujourd’hui'); await shot('04-wellness-aujourdhui');
await wtab('Récupération'); await shot('05-wellness-recuperation');
await wtab('Corps & Soins'); await wtab('Carte corporelle'); await pg.getByRole('button', { name: 'Dos', exact: true }).first().click(); await shot('06-body-map');
await wtab('Soins & Réhab'); await shot('07-soins-rehab');
await wtab('Tendances'); await pg.locator('[aria-label=Tendances] [role=tab]', { hasText: 'Readiness' }).click(); await shot('08-readiness'); await shot('08b-readiness-detail', 1500);
await pg.locator('[aria-label=Tendances] [role=tab]', { hasText: 'Indicateurs' }).click(); await shot('09-tendances');
await tab('Coaching'); await shot('10-coaching');
// Bilan complet : toutes les options cochées (données fictives)
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
for (const l of ['Poids hebdomadaire', 'Données corporelles historiques', 'Cycle menstruel', 'Références non sensibles', 'Données médicales sensibles']) await pg.locator('label.list-item', { hasText: l }).locator('input').check();
const dl = pg.waitForEvent('download'); await btn('JSON', true).click(); await (await dl).saveAs(join(out, 'bilan-complet.json'));
await btn('Afficher l’aperçu Markdown').click(); writeFileSync(join(out, 'bilan-complet.md'), await pg.locator('pre').innerText());
console.log('erreurs', errs); await b.close(); srv.close();
