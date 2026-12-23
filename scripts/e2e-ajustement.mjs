/**
 * BUG-ADJUST-001 (1.2.8-rc.3) — Parcours réel de la boucle de coaching : bilan S2 exporté, réponse JSON du coach, import, comparaison, acceptation, programme ajusté.
 *   node scripts/build.mjs && node scripts/e2e-ajustement.mjs
 * Chromium par défaut, WebKit avec PW_ENGINE=webkit. Horloge simulée au mercredi 23 décembre 2026. Démo FICTIVE demo-hybrid-4s seulement.
 */
import { browser as engine, engineName } from './_engine.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import Ajv from 'ajv';

const NEW = join(process.cwd(), 'dist'); let root = NEW;
const BASE = '/hybrid2027/'; const PORT = Number(process.env.AJ_PORT) || 5343;
const SFX = engineName === 'webkit' ? '-webkit' : '';
const shots = join(process.cwd(), 'test-results'); mkdirSync(shots, { recursive: true });
const tmp = join(tmpdir(), `h27-aj-${Date.now()}`); mkdirSync(tmp, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => {
  let p = (q.url || '/').split('?')[0];
  if (!p.startsWith(BASE)) { r.writeHead(404); r.end(); return; }
  p = p.slice(BASE.length - 1); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(f));
}).listen(PORT);
const URL0 = `http://localhost:${PORT}${BASE}`;
const res = []; const ok = (n, l, c, x = '') => { res.push({ n, l, pass: !!c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const errs = [], external = [];
const clock = (d, h, m = 0, tz = '-05:00') => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${tz}`);
const WED = '2026-12-23', THU = '2026-12-24';
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
const sc = (f) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
ajv.addSchema(sc('program.schema.json'), 'program.schema.json'); ajv.addSchema(sc('weekly-report.schema.json'), 'wr'); ajv.addSchema({ ...sc('historique/weekly-report-1.11.schema.json'), $id: 'wr1.11' }, 'wr1.11');
const invalid = (d) => ['wr', 'wr1.11'].map((s) => (ajv.validate(s, d) ? '' : ajv.errorsText(ajv.errors))).join('').slice(0, 300);

const HOOK = () => {
  window.__FORCE_SW__ = true;
  const open = indexedDB.open.bind(indexedDB); window.__conns = [];
  indexedDB.open = (...a) => { const r = open(...a); r.addEventListener('success', () => window.__conns.push(r.result)); return r; };
  const tx = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (...a) { if (window.__failIDB) throw new DOMException('Panne simulée', 'QuotaExceededError'); return tx.apply(this, a); };
};
let ctx, pg;
async function start(profile, now = clock(WED, 15)) {
  ctx = await engine.launchPersistentContext(join(tmp, profile), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-CA', timezoneId: 'America/Toronto' });
  await ctx.addInitScript(HOOK); await ctx.clock.setFixedTime(now);
  pg = ctx.pages()[0] || await ctx.newPage(); pg.setDefaultTimeout(12000);
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  pg.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  await pg.goto(URL0); await pg.waitForSelector('.tabbar'); await pg.waitForTimeout(200);
}
const wait = (ms = 200) => pg.waitForTimeout(ms);
const tab = async (n) => { for (let i = 0; i < 4 && !(await pg.locator('.tabbar').count()); i++) await pg.getByRole('button', { name: 'Retour' }).first().click(); await pg.locator('.tabbar').getByRole('button', { name: n }).dispatchEvent('click'); await wait(); };
const today = () => tab('Aujourd’hui');
const idb = (store) => pg.evaluate((s) => new Promise((ok) => { const r = indexedDB.open('hybrid2027'); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains(s)) { d.close(); ok([]); return; } const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { ok(q.result); d.close(); }; }; }), store);
const dl = async (loc) => { const d = pg.waitForEvent('download', { timeout: 10000 }); await loc.click(); const x = await d; const p = join(tmp, `${Date.now()}-${x.suggestedFilename()}`); await x.saveAs(p); return { p, text: readFileSync(p, 'utf8') }; };
const file = (n, o) => { const p = join(tmp, n); writeFileSync(p, JSON.stringify(o)); return p; };
const back = async () => { await pg.getByRole('button', { name: 'Retour' }).first().click(); await wait(); };
const exportScreen = async () => { await tab('Coaching'); await pg.getByRole('button', { name: /EXPORTER MON BILAN/ }).click(); await pg.getByRole('button', { name: 'JSON', exact: true }).waitFor(); };
const files = async () => ({ j: JSON.parse((await dl(pg.getByRole('button', { name: 'JSON', exact: true }))).text), md: (await dl(pg.getByRole('button', { name: 'Markdown', exact: true }))).text });
const openAdjust = async () => { await tab('Coaching'); await pg.getByRole('button', { name: /IMPORTER MA PROGRAMMATION AJUSTÉE/ }).click(); await pg.locator('input[type=file]').waitFor({ state: 'attached' }); };

const settled = async (s) => { let last = -1, same = 0; for (let i = 0; i < 60 && same < 3; i++) { const n = (await idb(s)).length; same = n > 0 && n === last ? same + 1 : 0; last = n; await wait(250); } return same >= 3; };
const demo = async (p) => { await start(p); await pg.getByRole('button', { name: 'Réglages et données' }).click(); await pg.getByRole('button', { name: /Charger la démo/ }).click(); await settled('recovery'); await settled('nutritionMeals').catch(() => 0); await pg.reload(); await pg.waitForSelector('.tabbar'); await wait(500); };
const accept = () => pg.getByRole('button', { name: /^Accepter et créer la version/ });
const text = () => pg.locator('.screen').innerText();
const versions = async () => (await idb('versions')).sort((a, b) => a.version - b.version);
const session = (v, id) => v.content.phases.flatMap((p) => p.weeks).flatMap((w) => w.sessions).find((s) => s.id === id);
const byId = (l) => JSON.stringify([...l].sort((a, b) => a.id.localeCompare(b.id)));
/** Comparaison du contenu, sans tenir compte de l'ordre des champs (la réponse du coach peut les ranger autrement). */
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const clone = (x) => JSON.parse(JSON.stringify(x));
const send = async (o, n) => { await openAdjust(); await pg.locator('input[type=file]').setInputFiles(file(n, o)); await accept().waitFor(); await wait(); };
const sheet = (n) => pg.locator('.sheet').getByRole('button', { name: n, exact: true });
const reopen = async (p) => { await ctx.close(); await start(p); };

/* A1. Bilan S2 exporté, puis réponse du coach bâtie sur le bilan : lundi et mardi conservés, jeudi en récupération active */
await demo('a'); const logs0 = byId(await idb('logs')); const v1 = (await versions())[0];
await exportScreen(); const rep = await files(); const nw = rep.j.nextWeek;
ok('A1', 'Bilan S2 (14 au 20 décembre 2026) exporté, avec la semaine 3 à ajuster', !invalid(rep.j) && rep.j.schemaVersion === '1.12' && rep.j.program.id === 'demo-hybrid-4s' && rep.j.program.version === 1 && rep.j.week.number === 2 && rep.j.week.start === '2026-12-14' && rep.j.week.end === '2026-12-20' && nw.id === 'w3' && nw.sessions.map((s) => s.id).join() === 'w3-mon,w3-tue,w3-thu', `${invalid(rep.j)} ${rep.j.program?.id} S${rep.j.week?.number}`);
const recovery = { id: 'w3-thu', day: 4, date: THU, name: 'Récupération active', type: 'Récupération', estimatedDurationMin: 30, targetRPE: 3, blocks: [{ id: 'w3-thu-recup', name: 'Mouvement doux', format: 'recovery', durationMin: 30, exercises: [{ id: 'w3-thu-marche', name: 'Marche facile', category: 'mobility', sets: [{ id: 'w3-thu-marche-s1', durationSec: 1800, targetRPE: 3 }] }] }] };
const coach = { format: 'hybrid2027.adjustment', schemaVersion: '1.0', programId: rep.j.expectedResponse.programId, basedOnVersion: rep.j.expectedResponse.basedOnVersion, summary: 'Semaine 3 allégée (réponse fictive)', changes: [{ target: 'w3-mon', change: 'Lundi conservé', reason: 'Séance adaptée' }, { target: 'w3-thu', change: 'Récupération active de 30 min à RPE 3', reason: 'Fatigue en hausse' }], weeks: [{ ...clone(nw), sessions: [...clone(nw.sessions.slice(0, 2)), recovery] }] };
ajv.addSchema(sc('adjustment.schema.json'), 'adj'); const coachOk = ajv.validate('adj', coach);

/* A2 et A3. Cause racine : la séance de jeudi a seulement été ouverte */
await today(); await pg.getByRole('button', { name: /^Commencer plus tôt/ }).click(); await pg.waitForSelector('text=Check-in avant séance'); await back(); await wait(500);
const opened = (await idb('logs')).find((l) => l.sessionId === 'w3-thu'); await send(coach, 'coach-s3.json');
const blocked = await pg.locator('[data-adjust-blocked]').innerText().catch(() => ''); const ign = await pg.locator('[data-reasons=ignored]').innerText().catch(() => ''); const prot = await pg.locator('[data-protected-session=w3-thu]').innerText().catch(() => '');
const near = await pg.evaluate(() => { const a = document.querySelector('[data-adjust-blocked]').getBoundingClientRect(); const b = [...document.querySelectorAll('button')].find((x) => /^\s*Accepter et créer/.test(x.textContent)).getBoundingClientRect(); return b.top - a.bottom; }).catch(() => 999);
ok('A2', 'Blocage reproduit : jeudi ouverte sans saisie ; explication juste au-dessus du bouton, modification dite « ignorée »', coachOk && opened?.status === 'in_progress' && await accept().isDisabled() && /Rien à appliquer/.test(blocked) && near >= 0 && near < 40 && /Récupération active de 30 min/.test(ign) && /sans aucune saisie/.test(prot) && !(await pg.locator('[data-reasons=applied]').count()), `(écart ${Math.round(near)} px) ${coachOk ? '' : ajv.errorsText(ajv.errors)}`);
await pg.screenshot({ path: join(shots, `ajustement-bloque${SFX}.png`), fullPage: true });
await pg.getByRole('button', { name: 'Annuler le démarrage' }).click(); await sheet('Annuler').click(); await wait(300); const still = (await idb('logs')).some((l) => l.id === opened.id);
await pg.getByRole('button', { name: 'Annuler le démarrage' }).click(); await sheet('Annuler le démarrage').click(); await wait(500);
ok('A3', '« Annuler le démarrage », après confirmation : bouton actif, séances réalisées intactes', still && byId(await idb('logs')) === logs0 && await accept().isEnabled() && !(await pg.locator('[data-adjust-blocked]').count()) && /Récupération active/.test(await pg.locator('[data-reasons=applied]').innerText()) && /Lundi conservé/.test(await pg.locator('[data-reasons=none]').innerText()));
await pg.screenshot({ path: join(shots, `ajustement-pret${SFX}.png`), fullPage: true });

/* A4 à A6. Acceptation, programme ajusté, réouverture, bilan suivant */
await accept().click(); await sheet('Annuler').click(); await wait(300); const n1 = (await versions()).length; await accept().click(); await sheet('Appliquer').click(); await wait(700);
const vs = await versions(); const v2 = vs[1];
ok('A4', 'Version 2 créée seulement après confirmation ; version 1, lundi, mardi et tout l’historique inchangés', n1 === 1 && vs.length === 2 && v2.version === 2 && session(v2, 'w3-thu').name === 'Récupération active' && JSON.stringify(vs[0]) === JSON.stringify(v1) && ['w1-mon', 'w2-thu', 'w3-mon', 'w3-tue', 'w4-mon'].every((id) => same(session(v2, id), session(v1, id))) && byId(await idb('logs')) === logs0 && v2.changeLog?.length === 1, `(${v2?.changeLog?.length} raison conservée)`);
await reopen('a'); const home = await pg.locator('[data-next-session]').innerText().catch(() => ''); await pg.locator('[data-next-session] button').first().click(); await wait(400); const det = await text();
ok('A5', 'Après fermeture et réouverture : programme ajusté consultable, version et historique conservés', /Récupération active/.test(home) && /Marche facile/.test(det) && /30\s*min/.test(det) && (await versions()).length === 2 && byId(await idb('logs')) === logs0);
await pg.screenshot({ path: join(shots, `ajustement-seance${SFX}.png`), fullPage: true });
await tab('Coaching'); await pg.getByRole('button', { name: 'Semaine suivante' }).click(); await wait(); await pg.getByRole('button', { name: /EXPORTER MON BILAN/ }).click(); await pg.getByRole('button', { name: 'JSON', exact: true }).waitFor(); const rep3 = await files();
await exportScreen(); const rep2 = await files(); ok('A6', 'Bilan de la semaine 3 : seule la modification appliquée y figure ; version 2 comme base', !invalid(rep3.j) && rep3.j.week.number === 3 && rep3.j.program.version === 2 && !JSON.stringify(rep3.j.programChanges).includes('Lundi conservé') && JSON.stringify(rep3.j.programChanges).includes('Récupération active de 30 min'));

/* A7. Identique ; A8. métadonnées de semaine seulement, collées depuis le presse-papiers */
const w3 = () => clone(rep2.j.nextWeek); const make = (week, changes) => ({ ...coach, basedOnVersion: 2, changes, weeks: [week] });
await send(make(w3(), [{ target: 'w3-thu', change: 'Séance maintenue' }]), 'identique.json');
ok('A7', 'Ajustement identique : bouton inactif, « identique à la version actuelle », raison classée sans changement', await accept().isDisabled() && /identique à la version actuelle/.test(await pg.locator('[data-adjust-blocked]').innerText()) && /Séance maintenue/.test(await pg.locator('[data-reasons=none]').innerText()) && !(await pg.locator('[data-protected]').count()));
const meta = '```json\n' + JSON.stringify(make({ ...w3(), label: 'Semaine douce', notes: 'Priorité au sommeil', isDeload: true }, [{ target: 'w3', change: 'Semaine allégée' }]), null, 2) + '\n```';
await openAdjust(); let via = 'collage simulé';
if (engineName !== 'webkit') { await ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await pg.evaluate((t) => navigator.clipboard.writeText(t), meta); await pg.locator('textarea').click(); await pg.keyboard.press('Control+V'); via = 'presse-papiers réel'; } else await pg.locator('textarea').fill(meta);
await wait(); await pg.getByRole('button', { name: 'Analyser' }).click(); await accept().waitFor(); const mt = await pg.locator('[data-week-meta]').innerText();
const can = await accept().isEnabled(); await accept().click(); await sheet('Appliquer').click(); await wait(700); const v3 = (await versions())[2]; const wk = v3?.content.phases[0].weeks[2];
ok('A8', 'Réponse collée : titre, note et semaine allégée détectés, affichés et enregistrés (version 3)', can && /Semaine douce/.test(mt) && /récupération/.test(mt) && /Priorité au sommeil/.test(mt) && wk?.label === 'Semaine douce' && wk.isDeload === true && wk.notes === 'Priorité au sommeil' && byId(await idb('logs')) === logs0, `(${via})`);

/* A9. Semaine commencée : séances verrouillées et non verrouillées ; A10. verrouillées seulement */
const mixed = w3(); mixed.sessions[0].targetRPE = 2; mixed.sessions[2].estimatedDurationMin = 20; await send({ ...make(mixed, [{ target: 'w3-mon', change: 'Lundi plus facile' }, { target: 'w3-thu', change: 'Jeudi à 20 min' }]), basedOnVersion: 3 }, 'mixte.json');
const mi = await pg.locator('[data-reasons=ignored]').innerText(), ma = await pg.locator('[data-reasons=applied]').innerText(), mp = await pg.locator('[data-protected-session=w3-mon]').innerText(); const mc = !(await pg.getByRole('button', { name: 'Annuler le démarrage' }).count());
await accept().click(); await sheet('Appliquer').click(); await wait(700); const v4 = (await versions())[3];
ok('A9', 'Semaine commencée : jeudi appliquée, lundi réalisée protégée et signalée, sans moyen de la déverrouiller', /Lundi plus facile/.test(mi) && !/Jeudi/.test(mi) && /Jeudi à 20 min/.test(ma) && !/Lundi/.test(ma) && /déjà réalisée/.test(mp) && mc && session(v4, 'w3-thu').estimatedDurationMin === 20 && same(session(v4, 'w3-mon'), session(v1, 'w3-mon')) && v4.changeLog.length === 1 && byId(await idb('logs')) === logs0);
const locked = clone(v4.content.phases[0].weeks[2]); locked.sessions[0].targetRPE = 1; locked.sessions[1].targetRPE = 1; await send({ ...make(locked, [{ target: 'w3-mon', change: 'Lundi' }, { target: 'w3-tue', change: 'Mardi' }]), basedOnVersion: 4 }, 'verrouillees.json');
ok('A10', 'Séances verrouillées seulement : bouton inactif, deux séances protégées nommées, aucune version créée', await accept().isDisabled() && /séances protégées/.test(await pg.locator('[data-adjust-blocked]').innerText()) && (await pg.locator('[data-protected-session]').count()) === 2 && (await versions()).length === 4);

/* A11. Séance future (semaine 4) ; A12. séance commencée avec une saisie */
const w4 = clone(v4.content.phases[0].weeks[3]); const sq = w4.sessions[1]; sq.targetRPE = 5; await send({ ...make(w4, [{ target: sq.id, change: 'Mardi S4 plus léger' }]), basedOnVersion: 4 }, 'future.json'); await accept().click(); await sheet('Appliquer').click(); await wait(700); const v5 = (await versions())[4];
ok('A11', 'Séance future (semaine 4) : appliquée, le reste inchangé', session(v5, sq.id)?.targetRPE === 5 && JSON.stringify(v5.content.phases[0].weeks[2]) === JSON.stringify(v4.content.phases[0].weeks[2]));
await today(); await pg.getByRole('button', { name: /^Commencer plus tôt/ }).click(); await pg.waitForSelector('text=Check-in avant séance'); await pg.getByRole('button', { name: 'Passer', exact: true }).click(); await pg.locator('.wk-header').waitFor(); await pg.getByRole('button', { name: 'Valider la série 1' }).first().click(); await wait(500); await pg.getByRole('button', { name: 'Quitter', exact: true }).click(); await wait(400);
const real = (await idb('logs')).find((l) => l.sessionId === 'w3-thu'); const w3b = clone(v5.content.phases[0].weeks[2]); w3b.sessions[2].targetRPE = 1; await send({ ...make(w3b, [{ target: 'w3-thu', change: 'Encore plus doux' }]), basedOnVersion: 5 }, 'commencee.json');
ok('A12', 'Séance commencée avec une série cochée : protégée, aucun « Annuler le démarrage »', real?.exercises.some((e) => e.sets.some((s) => s.done)) && await accept().isDisabled() && !(await pg.getByRole('button', { name: 'Annuler le démarrage' }).count()) && /commencée/.test(await pg.locator('[data-protected-session=w3-thu]').innerText()) && (await idb('logs')).some((l) => l.id === real.id));
for (const [w, h] of [[375, 667], [430, 932]]) { await pg.setViewportSize({ width: w, height: h }); await wait(); if (await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push(`débordement ${w}`); }
/* A14 (V1.2.9). À 320 px, les feuilles de soins ne débordent plus ; les boutons « corbeille » ont un nom */
await pg.setViewportSize({ width: 320, height: 640 }); await today(); await pg.getByRole('button', { name: /Limiter temporairement la course/ }).first().click(); await pg.locator('.sheet').waitFor(); await wait(300);
const wide = await pg.locator('.sheet').last().evaluate((e) => e.scrollWidth - e.clientWidth); const dates = await pg.locator('.sheet input[type=date]').count(); await pg.reload(); await pg.waitForSelector('.tabbar'); await tab('Programme'); await pg.getByRole('button', { name: 'Mes programmes' }).first().click(); await wait();
const unnamed = await pg.locator('button').evaluateAll((l) => l.filter((b) => !(b.getAttribute('aria-label') || b.textContent || '').trim()).length);
ok('A14', 'À 320 px : feuille de restriction sans débordement ; aucun bouton sans nom dans « Mes programmes »', dates >= 2 && wide <= 1 && unnamed === 0 && await pg.getByRole('button', { name: /^Supprimer «/ }).count() > 0, `(${wide} px, ${unnamed} sans nom)`);
await ctx.close();
/* A15 à A20 (1.2.9-rc.2). Annuler un démarrage accidentel depuis la fiche de la séance, sans importer d'ajustement */
await demo('fiche');
const STORES = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'symptomObservations', 'rehabCompletions', 'recoveryLogs', 'references'];
const snapAll = async () => JSON.stringify(await Promise.all(STORES.map(async (s) => (await idb(s)).map((x) => JSON.stringify(x)).sort())));
const fiche = async (day) => { await tab('Programme'); await wait(); await pg.getByRole('button', { name: day }).first().click(); await pg.locator('[data-session-add]').waitFor(); await wait(); };
const bar = () => pg.locator('[data-cancel-start], .timer-bar button').allInnerTexts().then((l) => l.map((x) => x.trim()));
const chip = () => pg.locator('.screen .chip').first().innerText();
const cancelBtn = () => pg.locator('[data-cancel-start]');
const begin = async (name, tick) => { await pg.locator('.timer-bar').getByRole('button', { name }).click(); if (name === 'Refaire') await sheet('Recommencer').click(); await pg.getByRole('button', { name: 'Passer', exact: true }).click(); await pg.locator('.wk-header').waitFor(); if (tick) { await pg.getByRole('button', { name: 'Valider la série 1' }).first().click(); await wait(400); } await pg.getByRole('button', { name: 'Quitter', exact: true }).click(); await wait(500); };
const stats = async () => { await tab('Programme'); await wait(); return (await pg.locator('.screen').innerText()).replace(/\s+/g, ' '); };
const before15 = await snapAll(); const stats15 = await stats(); await fiche(/^Jeu/); const bar0 = await bar(); const chip0 = await chip();
await begin('Commencer'); if (!(await pg.locator('[data-session-add]').count())) await fiche(/^Jeu/);
const bar1 = await bar(); const chip1 = await chip(); await pg.screenshot({ path: join(shots, `annuler-demarrage${SFX}.png`) });
const over15 = []; for (const [w, h] of [[320, 568], [375, 667], [430, 932]]) for (const big of [0, 1]) { await pg.setViewportSize({ width: w, height: h }); const st = big ? await pg.addStyleTag({ content: 'body, button { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' }) : null; await wait(); if (await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('.timer-bar button, [data-cancel-start]')].some((b) => { const r = b.getBoundingClientRect(); return r.right > innerWidth || r.left < 0 || r.height < 44 || b.scrollWidth > b.clientWidth + 1; }))) over15.push([w, big]); if (w === 320 && !big) await pg.screenshot({ path: join(shots, `annuler-demarrage-320${SFX}.png`) }); if (st) await st.evaluate((e) => e.remove()); }
await pg.setViewportSize({ width: 390, height: 844 });
ok('A15', 'Fiche d’une séance ouverte sans saisie : « Annuler le démarrage » en plus de « Reprendre », lisible de 320 à 430 px', !bar0.includes('Annuler le démarrage') && bar1.join() === 'Annuler le démarrage,Reprendre' && /En cours/i.test(chip1) && !over15.length, `(${bar1.join(' | ')}) ${over15.length ? JSON.stringify(over15) : ''}`);
await cancelBtn().click(); const ask = await pg.locator('.sheet').innerText(); await sheet('Annuler').click(); await wait(300); const kept = (await idb('logs')).some((l) => l.sessionId === 'w3-thu') && await cancelBtn().count() === 1;
await pg.evaluate(() => { window.__failIDB = true; }); await cancelBtn().click(); await sheet('Annuler le démarrage').click(); await wait(500); await pg.evaluate(() => { window.__failIDB = false; }); const failKept = (await idb('logs')).some((l) => l.sessionId === 'w3-thu') && await cancelBtn().count() === 1;
ok('A16', 'Confirmation demandée ; refus ou échec d’enregistrement : la séance reste « En cours »', /Annuler le démarrage \?/.test(ask) && /rien n’y a été saisi/.test(ask) && kept && failKept);
await cancelBtn().click(); await sheet('Annuler le démarrage').click(); await wait(500); const bar2 = await bar(); const chip2 = await chip(); const edit2 = await pg.getByRole('button', { name: 'Modifier', exact: true }).count(); const same2 = await snapAll() === before15; const stats2 = await stats();
await reopen('fiche'); const same3 = await snapAll() === before15; const stats3 = await stats(); await fiche(/^Jeu/); const bar3 = await bar();
ok('A17', 'Démarrage annulé : séance à son état initial, aucune réalisation, statistiques et données identiques, aussi après fermeture et réouverture', bar2.join() === bar0.join() && bar3.join() === bar0.join() && chip2 === chip0 && edit2 === 1 && same2 && same3 && stats2 === stats15 && stats3 === stats15);
await begin('Commencer', true); if (!(await pg.locator('[data-session-add]').count())) await fiche(/^Jeu/); const barTick = await bar(); await reopen('fiche'); await fiche(/^Jeu/); const barTick2 = await bar(); const thuLog = (await idb('logs')).find((l) => l.sessionId === 'w3-thu');
ok('A18', 'Une série cochée : aucun « Annuler le démarrage » sur la fiche, saisie conservée après réouverture', barTick.join() === 'Reprendre' && barTick2.join() === 'Reprendre' && thuLog.exercises.some((e) => e.sets.some((s) => s.done)));
await fiche(/^Lun/); const monBar = await bar(); const mon0 = await snapAll(); const nMon = (await idb('logs')).filter((l) => l.sessionId === 'w3-mon').length; await begin('Refaire'); if (!(await pg.locator('[data-session-add]').count())) await fiche(/^Lun/);
const nMon1 = (await idb('logs')).filter((l) => l.sessionId === 'w3-mon').length; await cancelBtn().click(); const askMon = await pg.locator('.sheet').innerText(); await sheet('Annuler le démarrage').click(); await wait(500);
ok('A19', 'Séance déjà réalisée, « Refaire » ouvert par erreur : seul le nouveau démarrage est retiré, la réalisation reste intacte', nMon === 1 && nMon1 === 2 && /réalisation précédente est conservée/.test(askMon) && (await bar()).join() === monBar.join() && await snapAll() === mon0);
await ctx.close();
ok('A13', 'Aucune requête externe, aucune erreur JavaScript, aucun débordement (375 et 430 px)', !external.length && !errs.length, `(${[...external, ...errs].slice(0, 3).join(' | ')})`);
srv.close(); writeFileSync(join(shots, `ajustement${SFX}.json`), JSON.stringify(res, null, 2));
const bad = res.filter((x) => !x.pass).length; console.log(`\n${res.length - bad}/${res.length} vérifications réussies (${engineName}).`); process.exit(bad ? 1 : 0);
