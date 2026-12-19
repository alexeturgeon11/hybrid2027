import { chromium } from 'playwright'; import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const root = join(process.cwd(), 'dist');
const srv = createServer((q, r) => { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(5306);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await pg.goto('http://localhost:5306/'); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: 'Charger la démo' }).click(); await pg.waitForTimeout(1500);
await pg.screenshot({ path: '/tmp/s-today.png', fullPage: true });
await pg.locator('.tabbar').getByRole('button', { name: 'Wellness' }).click(); await pg.getByRole('tab', { name: 'Insights' }).click(); await pg.waitForTimeout(800);
for (const t of ['Vue d’ensemble', 'Readiness', 'Tendances', 'Récupération', 'Symptômes', 'Réhabilitation', 'Croisées']) {
  await pg.locator('[aria-label=Insights]').getByRole('tab', { name: t, exact: true }).click(); await pg.waitForTimeout(400);
  if (t === 'Readiness') { await pg.getByRole('button', { name: 'Jour précédent' }).click(); await pg.waitForTimeout(300); }
  if (t === 'Tendances') { await pg.locator('.seg button', { hasText: '90 j' }).click(); await pg.waitForTimeout(300); }
  const t0 = Date.now(); await pg.screenshot({ path: `/tmp/s-${t.slice(0, 4).replace(/\W/g, '')}.png`, fullPage: true });
}
console.log('errs', errs);
await b.close(); srv.close();
