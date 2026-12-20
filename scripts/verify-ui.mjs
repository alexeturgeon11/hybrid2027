/** Importe les exemples par l'interface de l'app compilée (dist/) et exporte un bilan réel. */
import { browser } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
const dist = join(process.cwd(), 'dist');
const srv = createServer((q, r) => { let p = (q.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = join(dist, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': extname(f) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(5197);
const b = await browser.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
const btn = (n) => pg.getByRole('button', { name: n }).first();
const sheet = async (l) => { await pg.locator('.sheet .btn').filter({ hasText: l }).last().click(); await pg.waitForTimeout(300); };
await pg.goto('http://localhost:5197/'); await pg.waitForSelector('text=Bienvenue');
// Programme
await btn('Importer mon programme').click();
await pg.locator('textarea').fill(readFileSync('examples/exemple-programme-1-semaine.json', 'utf8'));
await btn('Valider').click(); await pg.waitForSelector('text=Aperçu');
const txt1 = await pg.locator('.screen').innerText();
console.log('Import programme — erreurs bloquantes :', /erreur\(s\) bloquante/.test(txt1) ? 'OUI' : 'aucune', '| avertissements :', (txt1.match(/(\d+) champ\(s\) manquant/) || [, '0'])[1]);
console.log('Aperçu :', (await pg.locator('.stat .v').allTextContents()).slice(0, 3).join(' / '), '(semaines / séances / exercices)');
await btn('Confirmer l’importation').click(); await sheet('Importer');
// Une séance réalisée pour produire un vrai bilan
await pg.getByRole('button', { name: 'Aujourd’hui' }).click(); await pg.waitForTimeout(200);
await pg.getByRole('button', { name: /^Commencer (l’entraînement|plus tôt)/ }).first().click(); await pg.locator('.timer-bar').getByRole('button', { name: 'Passer' }).click();
await pg.locator('.set-row .check').first().click(); await pg.waitForTimeout(200);
await pg.locator('.timer-bar').getByRole('button', { name: 'Terminer l’entraînement' }).click(); await sheet('Terminer tel quel');
await pg.locator('.field').filter({ hasText: 'RPE global' }).locator('.scale button').nth(5).click();
await pg.locator('.timer-bar').getByRole('button', { name: 'Enregistrer et terminer' }).click(); await pg.waitForTimeout(400);
// Ajustement
await pg.getByRole('button', { name: 'Coaching' }).click(); await pg.waitForTimeout(300);
await btn('IMPORTER MA PROGRAMMATION AJUSTÉE').click();
await pg.locator('textarea').fill(readFileSync('examples/exemple-ajustement-semaine-2.json', 'utf8'));
await btn('Analyser').click(); await pg.waitForSelector('text=Comparatif');
const txt2 = await pg.locator('.screen').innerText();
console.log('Import ajustement — erreurs :', /Impossible d’appliquer/.test(txt2) ? 'OUI' : 'aucune', '| semaine 2 :', /Semaine 2/.test(txt2) ? 'détectée' : 'absente');
await btn('Accepter et créer la version').click(); await sheet('Appliquer');
await pg.getByRole('button', { name: /Version \d/ }).click(); await pg.waitForTimeout(200);
console.log('Versions après ajustement :', await pg.locator('text=/^Version \\d+$/').count());
await pg.locator('.topbar-sticky .icon-btn').first().click();
// Export du bilan semaine 1
await pg.getByRole('button', { name: 'Coaching' }).click(); await pg.waitForTimeout(300);
await btn('EXPORTER MON BILAN').click(); await pg.waitForSelector('text=Données incluses');
const dl = pg.waitForEvent('download'); await pg.getByRole('button', { name: 'JSON' }).click();
const d = await dl; await d.saveAs('examples/exemple-bilan-semaine-1.json');
const dl2 = pg.waitForEvent('download'); await pg.getByRole('button', { name: 'Markdown', exact: true }).click();
const d2 = await dl2; await d2.saveAs('examples/exemple-bilan-semaine-1.md');
console.log('Bilan exporté. Erreurs JS :', errs.length ? errs : 'aucune');
await b.close(); srv.close();
