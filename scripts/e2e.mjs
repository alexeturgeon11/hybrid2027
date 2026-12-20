/**
 * Test de bout en bout des 16 critères d'acceptation (Playwright, viewport iPhone).
 * Prérequis : `node scripts/build.mjs`, puis `node scripts/e2e.mjs`.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const shots = join(root, 'test-results');
mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  let p = (req.url || '/').split('?')[0]; if (p.endsWith('/')) p += 'index.html';
  const f = join(dist, p);
  if (!existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
}).listen(5199);

const results = [];
const ok = (n, label, cond, extra = '') => { results.push({ n, label, pass: !!cond, extra }); console.log(`${cond ? '✅' : '❌'} ${n}. ${label} ${extra}`); };

const browser = await engine.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, permissions: engineName === 'chromium' ? ['clipboard-read', 'clipboard-write'] : [], /* WebKit ne connaît pas ces permissions */ locale: 'fr-CA', timezoneId: 'America/Toronto' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = (name) => page.screenshot({ path: join(shots, `${name}.png`), fullPage: false });
const click = async (text, opts = {}) => { await page.getByRole('button', { name: text, exact: opts.exact ?? false }).first().click(); await page.waitForTimeout(250); };
const confirmSheet = async (label) => { await page.locator('.sheet .btn').filter({ hasText: label }).last().click(); await page.waitForTimeout(300); };

await page.goto('http://localhost:5199/');
await page.waitForSelector('text=Bienvenue');
await shot('01-onboarding');

// 1. Importer un programme de 12 semaines
await click('Importer mon programme');
await click('Exemple 12 semaines');
await page.waitForSelector('text=Aperçu');
await shot('02-import-preview');
const txt = await page.locator('.stat .v').allTextContents();
await click('Confirmer l’importation');
await confirmSheet('Importer');
await page.waitForSelector('text=Mes programmes');
ok(1, 'Importer un programme de 12 semaines', txt.includes('12'), `(aperçu : ${txt.slice(0, 3).join(' / ')})`);

// 2. Visualiser les 3 séances de la semaine
await page.getByRole('button', { name: 'Aujourd’hui' }).click();
await page.waitForTimeout(300);
// RC2 : aperçu compact de la semaine (7 jours) — nombre de séances prévues cette semaine
const wcards = (await page.locator('.d7[data-day]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-sessions'))))).reduce((a, b) => a + b, 0);
await shot('03-today');
ok(2, 'Visualiser mes trois séances de la semaine', wcards === 3, `(${wcards} cartes)`);

// 3-4. Commencer + check-in
await page.getByRole('button', { name: /^Commencer (l’entraînement|plus tôt)/ }).first().click(); // RC3 : « Commencer plus tôt » avant le début du programme
await page.waitForSelector('text=Check-in avant séance');
const scales = page.locator('.scale');
for (let i = 0; i < 5; i++) await scales.nth(i).locator('button').nth(3).click();
await shot('04-checkin');
await page.locator('.timer-bar').getByRole('button', { name: 'Commencer' }).click();
await page.waitForSelector('.wk-header');
ok(3, 'Commencer un entraînement', true);
ok(4, 'Effectuer mon check-in', true);

// 5. Cocher des séries et enregistrer des charges (séance du lundi : course + tronc)
const firstInputs = page.locator('.set-row').first().locator('input');
await firstInputs.first().fill('5200');
await page.locator('.set-row').first().locator('.check').click();
await page.waitForTimeout(200);
// Rest timer may appear; check second exercise sets
await page.locator('.set-row').nth(1).locator('.check').click();
await page.waitForTimeout(400);
await shot('05-workout');
const doneCount = await page.locator('.check.on').count();
ok(5, 'Cocher mes séries et enregistrer mes charges', doneCount >= 2, `(${doneCount} séries cochées)`);

// 6. Quitter et reprendre
await page.locator('.wk-header .icon-btn').first().click();
await page.waitForSelector('text=Séance en cours');
await shot('06-resume-card');
await page.locator('text=Séance en cours').click();
await page.waitForSelector('.wk-header');
const stillDone = await page.locator('.check.on').count();
const kept = await page.locator('.set-row').first().locator('input').first().inputValue();
ok(6, 'Quitter et reprendre une séance', stillDone === doneCount && kept === '5200', `(séries ${stillDone}, valeur ${kept})`);

// 7. RPE + énergie après
await page.locator('.timer-bar').getByRole('button', { name: 'Terminer l’entraînement' }).click();
await confirmSheet('Terminer tel quel');
await page.waitForSelector('text=Bilan de la séance');
await page.locator('.field').filter({ hasText: 'RPE global' }).locator('.scale button').nth(6).click(); // RPE 7
await page.locator('.field').filter({ hasText: 'Énergie après' }).locator('.scale button').nth(3).click(); // énergie 4
await shot('07-post');
await page.locator('.timer-bar').getByRole('button', { name: 'Enregistrer et terminer' }).click();
await page.waitForTimeout(500);
ok(7, 'Enregistrer mon RPE et mon énergie après', (await page.locator('.chip.modified, .chip.completed, [data-status=modified], [data-status=completed]').count()) >= 1); // RC2 : statut aussi dans l’aperçu 7 jours

// 8. Persistance après fermeture
await page.reload();
await page.waitForSelector('.d7');
const persisted = await page.locator('.d7 [data-status=modified], .d7 [data-status=completed]').count();
ok(8, 'Retrouver mes données après fermeture', persisted >= 1, `(${persisted} séance(s) enregistrée(s))`);

// Charger la démo en plus pour alimenter progression / bilan
await page.getByRole('button', { name: 'Réglages et données' }).click();
await click('Charger la démo'); await page.getByText(/Démo chargée/).first().waitFor({ timeout: 15000 }).catch(() => {});
await page.waitForTimeout(600);

// 9. Progression (V1.2.1 : Programme › Performances)
await page.locator('.tabbar').getByRole('button', { name: 'Programme' }).click(); await page.waitForTimeout(200);
await page.getByRole('tab', { name: 'Performances' }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Back squat' }).first().click();
await page.waitForTimeout(200);
await shot('09-progress');
ok(9, 'Consulter ma progression', (await page.locator('svg.chart').count()) >= 1);

// 10-11. Bilan + questions
await page.getByRole('button', { name: 'Coaching' }).click();
await page.waitForTimeout(400);
await shot('10-coaching');
const nq = await page.locator('text=/^Question \\d/').count();
ok(10, 'Générer mon bilan hebdomadaire', (await page.locator('text=Charge d’entraînement').count()) === 1);
const qCards = page.locator('.card:has(.toggle-chips)');
await qCards.first().locator('.toggle-chip').first().click();
await page.waitForTimeout(200);
ok(11, 'Répondre à quatre questions adaptatives maximum', nq >= 1 && nq <= 4, `(${nq} questions)`);
await page.evaluate(() => window.scrollBy(0, 3000)); // défilement (mouse.wheel n'existe pas en WebKit mobile)
await shot('11-questions');

// 12. Export
// Semaine en cours (en semaine, Coaching s'ouvre sur la semaine précédente, dont les séances sont verrouillées)
if (new Date().getDay() !== 0 && await page.getByRole('button', { name: 'Semaine suivante' }).isEnabled()) { await page.getByRole('button', { name: 'Semaine suivante' }).click(); await page.waitForTimeout(300); }
await click('EXPORTER MON BILAN');
await page.waitForSelector('text=Données incluses');
await click('Copier le rapport');
let clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => ''); let clipVia = 'presse-papiers';
// WebKit (Playwright) ne permet pas de relire le presse-papiers : même vérification sur le Markdown téléchargé.
if (!clip && engineName === 'webkit') { const dm = page.waitForEvent('download'); await page.getByRole('button', { name: 'Markdown', exact: true }).click(); const f = await dm; const mp = join(shots, 'bilan-dl.md'); await f.saveAs(mp); clip = readFileSync(mp, 'utf8'); clipVia = 'téléchargement .md (WebKit)'; }
const dl = page.waitForEvent('download');
await page.getByRole('button', { name: 'JSON' }).click();
const d = await dl; const jpath = join(shots, 'bilan.json'); await d.saveAs(jpath);
const rep = JSON.parse(readFileSync(jpath, 'utf8'));
writeFileSync(join(shots, 'bilan.md'), clip);
await shot('12-export');
ok(12, 'Exporter mon rapport pour ChatGPT', clip.includes('Analyse les résultats de cette semaine') && rep.format === 'hybrid2027.weeklyReport', `(MD ${clip.length} car. via ${clipVia}, JSON ${rep.format})`);

// 13-14. Import ajustement + vérification
await page.locator('.topbar-sticky .icon-btn').first().click();
await page.waitForTimeout(200);
const progId = rep.program.id; const ver = rep.program.version; const nextW = rep.nextWeek;
const adj = {
  format: 'hybrid2027.adjustment', schemaVersion: '1.0', programId: progId, basedOnVersion: ver,
  summary: 'Semaine allégée : sommeil et stress en hausse, douleur à l’épaule.',
  changes: [{ target: nextW.sessions[1].id, change: 'Back squat −5 kg, strict press remplacé par landmine press', reason: 'RPE réel > prévu et gêne à l’épaule' }],
  weeks: [{ ...nextW, sessions: nextW.sessions.map((s, i) => i !== 1 ? s : ({ ...s, targetRPE: 7, blocks: s.blocks.map((b) => ({ ...b, exercises: b.exercises.map((e) => e.name === 'Back squat' ? { ...e, sets: e.sets.map((x) => ({ ...x, load: x.load - 5 })) } : e.name === 'Strict press' ? { ...e, id: e.id + '-landmine', name: 'Landmine press', sets: e.sets.map((x) => ({ ...x, id: x.id + '-lm', load: 15 })) } : e) })) })) }],
};
await click('IMPORTER MA PROGRAMMATION AJUSTÉE');
await page.locator('textarea').fill(JSON.stringify(adj, null, 2));
await click('Analyser');
await page.waitForSelector('text=Comparatif');
await shot('13-adjust-diff');
const diffTxt = await page.locator('.screen').innerText();
ok(13, 'Importer une programmation ajustée', diffTxt.includes('Landmine press'));
ok(14, 'Vérifier les modifications avant de les accepter', diffTxt.includes('Charge') && diffTxt.includes('Raisons des modifications'));
await click('Accepter et créer la version');
await confirmSheet('Appliquer');
await page.waitForTimeout(400);

// 15. Historique conservé
await page.getByRole('button', { name: /Version \d/ }).click();
await page.waitForTimeout(300);
const nVersions = await page.locator('text=/^Version \\d+$/').count();
await shot('15-versions');
ok(15, 'Conserver mon historique', nVersions >= 2, `(${nVersions} versions)`);
await page.locator('.topbar-sticky .icon-btn').first().click();

// 16. Sauvegarde / restauration
await page.getByRole('button', { name: 'Aujourd’hui' }).click();
await page.getByRole('button', { name: 'Réglages et données' }).click();
const dl2 = page.waitForEvent('download');
await click('Sauvegarde complète');
const b = await dl2; const bpath = join(shots, 'sauvegarde.json'); await b.saveAs(bpath);
const before = JSON.parse(readFileSync(bpath, 'utf8')).data.logs.length;
await click('Supprimer toutes mes données');
await confirmSheet('Tout supprimer');
await confirmSheet('Oui, tout supprimer');
await page.waitForSelector('text=Bienvenue');
await page.getByRole('button', { name: 'Réglages et données' }).click();
await page.locator('input[type=file]').first().setInputFiles(bpath);
await page.waitForSelector('text=Restaurer (remplace');
await click('Restaurer (remplace');
await confirmSheet('Restaurer'); await page.getByText('Données restaurées').first().waitFor({ timeout: 20000 }).catch(() => {}); /* WebKit : restauration ≈ 2,7 s */
await page.waitForTimeout(500);
await page.reload();
await page.waitForSelector('.d7');
const after = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const q = r.result.transaction('logs').objectStore('logs').count(); q.onsuccess = () => res(q.result); }; }));
ok(16, 'Sauvegarder et restaurer l’ensemble de mes données', before > 0 && after === before, `(${before} → ${after} séances)`);

// Captures supplémentaires
await page.getByRole('button', { name: 'Wellness' }).click(); await page.waitForTimeout(300); await shot('20-recovery');
await page.getByRole('button', { name: 'Programme' }).click(); await page.waitForTimeout(300); await shot('21-program');

console.log(`\n${results.filter((r) => r.pass).length}/${results.length} critères validés`);
console.log('Erreurs console :', errors.length ? errors : 'aucune');
writeFileSync(join(shots, 'results.json'), JSON.stringify({ results, errors }, null, 2));
await browser.close(); server.close();
process.exit(results.every((r) => r.pass) && !errors.length ? 0 : 1);
