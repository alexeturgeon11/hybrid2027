/**
 * V1.2.10 (BUG-UI-002) — Aucun débordement horizontal avec des textes longs : objectifs du programme, profil de journée, puis tous les onglets.
 *   node scripts/build.mjs && node scripts/e2e-affichage.mjs
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Données FICTIVES seulement.
 * Les mesures se comparent à la largeur DEMANDÉE de l'écran, jamais à innerWidth : sur mobile, une page trop large est dézoomée
 * et innerWidth grandit avec elle ; « scrollWidth > innerWidth » peut alors ne rien signaler.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const root = join(process.cwd(), 'dist'); const BASE = '/hybrid2027/'; const PORT = Number(process.env.AF_PORT) || 5346;
const SFX = engineName === 'webkit' ? '-webkit' : '';
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'h27-af-'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0]; if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = [], external = [];
const WIDTHS = [[320, 568], [344, 882], [360, 740], [375, 667], [390, 844], [402, 874], [430, 932]];
const LONG = 'Développer la force maximale au squat et au soulevé de terre tout en conservant une bonne technique sous fatigue';
const GOALS = [LONG, 'Améliorer l’endurance aérobie, avec deux sorties faciles par semaine et une progression très graduelle du volume', 'Force', 'Mobilité', 'Entraînement-hybride-sans-aucun-espace-pour-vérifier-la-coupure-des-mots-vraiment-très-longs'];
const PROFILE = 'Journée d’endurance longue suivie d’une séance de mobilité douce et d’une récupération active en soirée';

const menu = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8')); const DAY = (menu.plan ?? menu.nutritionPlan ?? menu).startDate;
const prog = JSON.parse(readFileSync('examples/exemple-programme-1-semaine.json', 'utf8')); prog.program.goals = GOALS;
{ const d = (menu.plan ?? menu.nutritionPlan ?? menu).days.find((x) => x.date === DAY); d.profile = 'custom'; d.profileLabel = PROFILE; }
const file = (n, o) => { const p = join(tmp, n); writeFileSync(p, JSON.stringify(o)); return p; };

const ctx = await engine.launchPersistentContext(join(tmp, 'p'), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
await ctx.clock.setFixedTime(new Date(`${DAY}T10:00:00-05:00`));
const pg = ctx.pages()[0] || await ctx.newPage(); pg.setDefaultTimeout(12000);
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !/^(data|blob):/.test(u)) external.push(u); });
const wait = (ms = 150) => pg.waitForTimeout(ms);
const load = async () => { await pg.goto(`http://localhost:${PORT}${BASE}`); await pg.waitForSelector('.tabbar'); await wait(250); };
const tab = async (n) => { await pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await wait(); };
const goals = async () => { await tab('Programme'); await pg.locator('[data-goals]').waitFor(); };
const idb = (store) => pg.evaluate((s) => new Promise((done) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const d = r.result; const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { d.close(); done(q.result); }; }; }), store);
/** Défauts d'affichage à la largeur w : page élargie ou dézoomée, élément qui dépasse sa carte (hors zones de défilement volontaires). */
const over = (w) => pg.evaluate((W) => {
  const out = []; const doc = document.documentElement.scrollWidth; if (doc > W + 1) out.push(`page ${doc}`); if (Math.round(innerWidth) > W + 1) out.push(`dézoom ${Math.round(innerWidth)}`);
  for (const e of document.querySelectorAll('.screen *')) {
    if (e.closest('svg')) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    let lim = W, skip = false;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { if (getComputedStyle(a).overflowX !== 'visible') { skip = true; break; } if (a.classList.contains('card')) { lim = Math.min(W, a.getBoundingClientRect().right); break; } }
    if (!skip && r.right > lim + 1) out.push(`${e.tagName}.${e.className} « ${e.textContent.slice(0, 20)} » +${Math.round(r.right - lim)}`);
  } return out.slice(0, 3);
}, w);
const chips = (sel) => pg.locator(sel).evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(), c = e.closest('.card')?.getBoundingClientRect(); const s = getComputedStyle(e); const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(); return { text: e.textContent, lines: Math.round((r.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / parseFloat(s.lineHeight)), inCard: !c || (r.left >= c.left && r.right <= c.right), whole: t.right <= r.right + 1 && t.bottom <= r.bottom + 1 && s.overflowX === 'visible' && s.textOverflow !== 'ellipsis' }; }));
const each = async (fn) => { const bad = []; for (const [width, height] of WIDTHS) for (const big of [0, 1]) { await pg.setViewportSize({ width, height }); const st = big ? await pg.addStyleTag({ content: 'body, button { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' }) : null; await wait(80); const b = await fn(width); if (b.length) bad.push(`${width}${big ? ' police large' : ''} : ${b.join(', ')}`); if (st) await st.evaluate((e) => e.remove()); } await pg.setViewportSize({ width: 390, height: 844 }); await wait(); return bad; };

/* Importation réelle, par l'interface */
await load(); await tab('Programme'); await pg.getByRole('button', { name: /^Importer/ }).first().click(); await pg.locator('input[type=file]').setInputFiles(file('programme.json', prog));
await pg.getByRole('button', { name: 'Confirmer l’importation' }).click(); await pg.locator('.sheet').getByRole('button', { name: 'Importer' }).click(); await wait(600); await load();

await goals(); const bad1 = await each(over); await pg.screenshot({ path: join(shots, `objectifs-longs${SFX}.png`) });
ok('U1', `Objectifs longs : ni débordement ni dézoom, à ${WIDTHS.length} largeurs (320 à 430 px), police large comprise`, !bad1.length, bad1.slice(0, 3).join(' | '));
const bad2 = await each(async () => { const c = await chips('[data-goals] .chip'); return c.length === GOALS.length && c.every((x, i) => x.text === GOALS[i] && x.inCard && x.whole) && c[0].lines > 1 ? [] : [JSON.stringify(c).slice(0, 200)]; });
ok('U2', 'Texte intégral de chaque objectif, dans la carte, sur plusieurs lignes, sans coupure ni points de suspension', !bad2.length, bad2.slice(0, 2).join(' | '));
const short = (await chips('[data-goals] .chip')).filter((c) => ['Force', 'Mobilité'].includes(c.text)); const tops = await pg.locator('[data-goals] .chip').evaluateAll((l) => l.slice(2, 4).map((e) => Math.round(e.getBoundingClientRect().top)));
ok('U3', 'Objectifs courts : une seule ligne, toujours côte à côte', short.length === 2 && short.every((c) => c.lines === 1) && tops[0] === tops[1]);
const hidden = await pg.evaluate(() => { const l = []; for (let e = document.querySelector('[data-goals]'); e; e = e.parentElement) if (['hidden', 'clip', 'auto', 'scroll'].includes(getComputedStyle(e).overflowX)) l.push(e.tagName + '.' + e.className); return l; });
ok('U4', 'La cause est corrigée : aucun débordement simplement masqué par la page ou la carte', !hidden.length, hidden.join());
const old = await pg.addStyleTag({ content: '.chip.free { white-space: nowrap !important; max-width: none !important; overflow-wrap: normal !important; }' }); await wait(); const seen = await over(390); await old.evaluate((e) => e.remove()); await wait();
ok('U5', 'Contrôle du test : avec l’ancien style (1.2.9), le débordement est bien détecté', seen.some((x) => x.startsWith('page')), `(${seen.slice(0, 2).join(', ')})`);
const saved = (await idb('versions'))[0].content.goals; await load(); await goals(); const again = (await chips('[data-goals] .chip')).map((c) => c.text);
ok('U6', 'Données intactes : objectifs enregistrés tels qu’importés, identiques après réouverture', JSON.stringify(saved) === JSON.stringify(GOALS) && JSON.stringify(again) === JSON.stringify(GOALS));

/* Composant similaire : profil de journée du menu */
await tab('Nutrition'); await pg.getByRole('button', { name: /Importer (un|mon) menu/ }).first().click(); await pg.locator('input[type=file]').setInputFiles(file('menu.json', menu)); await pg.locator('[data-confirm-import]').click(); await wait(800); await load(); await tab('Nutrition'); await pg.locator('[data-day-profile]').waitFor();
const bad7 = await each(async (w) => { const c = (await chips('[data-day-profile]'))[0]; return [...await over(w), ...(c.text === PROFILE && c.whole ? [] : ['texte incomplet'])]; });
ok('U7', 'Nutrition, profil de journée long : même correction, texte intégral, aucun débordement', !bad7.length, bad7.slice(0, 3).join(' | '));

/* Tous les onglets et sous-onglets, avec chaque texte libre allongé (démo fictive) */
await tab('Aujourd’hui'); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); let last = -1; for (let i = 0, same = 0; i < 60 && same < 3; i++) { const n = (await idb('recovery')).length; same = n && n === last ? same + 1 : 0; last = n; await wait(250); }
const changed = await pg.evaluate(async () => {
  const KEYS = /^(name|title|label|goal|goals|notes|note|description|focus|location|proName|reason|brand|text|comment|instructions|actualName|plannedName|coachNotes|generalInstructions|progressionCriteria|products|equipment|profileLabel)$/;
  let n = 0; const X = ' avec une phrase fictive volontairement très longue pour vérifier le retour à la ligne sur un petit écran';
  const go = (o, k) => { if (typeof o === 'string') { if (!KEYS.test(k)) return o; n++; return o + X; } if (Array.isArray(o)) return o.map((x) => go(x, k)); if (o && Object.getPrototypeOf(o) === Object.prototype) return Object.fromEntries(Object.entries(o).map(([a, b]) => [a, go(b, a)])); return o; };
  const d = await new Promise((r) => { const q = indexedDB.open('hybrid2027'); q.onsuccess = () => r(q.result); });
  for (const s of ['programs', 'versions', 'logs', 'nutritionPlans', 'nutritionMeals', 'foodLibrary', 'supplements', 'references', 'recoveryLogs'].filter((x) => d.objectStoreNames.contains(x))) { const all = await new Promise((r) => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); }); const t = d.transaction(s, 'readwrite'); for (const x of all) t.objectStore(s).put(go(x, '')); await new Promise((r, j) => { t.oncomplete = r; t.onerror = j; }); }
  d.close(); return n;
});
const bad8 = []; let views = 0;
for (const [width, height] of [[320, 568], [390, 844]]) { await pg.setViewportSize({ width, height }); await load(); for (const t of ['Aujourd’hui', 'Programme', 'Nutrition', 'Wellness', 'Coaching']) { await tab(t); const subs = pg.locator('.screen .seg').first().locator('button'); const n = await subs.count(); for (let i = 0; i < Math.max(1, n); i++) { if (n) { await subs.nth(i).click(); await wait(200); } views++; const b = await over(width); if (b.length) bad8.push(`${t} ${i} @${width} : ${b.join(', ')}`); } } }
ok('U8', 'Tous les onglets et sous-onglets, tous les textes libres allongés : aucun débordement à 320 et 390 px', !bad8.length && changed > 100 && views > 15, `(${changed} textes, ${views} vues) ${bad8.slice(0, 4).join(' | ')}`);
ok('U9', 'Aucune requête externe, aucune erreur JavaScript', !external.length && !errs.length, [...external, ...errs].slice(0, 3).join(' | '));
await ctx.close(); srv.close(); writeFileSync(join(shots, `affichage${SFX}.json`), JSON.stringify(res, null, 2));
const bad = res.filter((x) => !x.pass).length; console.log(`\n${res.length - bad}/${res.length} vérifications réussies (${engineName}).`); process.exit(bad ? 1 : 0);
