/**
 * BUG-ADJUST-001 — Ajustement du coach : ce qui est applicable, ignoré ou identique (logique, sans navigateur). Données FICTIVES (démo) seulement.
 *   npx tsx scripts/test-ajustement.ts
 * Horloge fixée au mercredi 23 décembre 2026, 15 h : démo S3 en cours, lundi et mardi réalisés, jeudi 24 à venir.
 */
const RealDate = Date; const NOW = new RealDate('2026-12-23T15:00:00-05:00').getTime();
class FixedDate extends RealDate { constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(NOW); } static now() { return NOW; } }
(globalThis as any).Date = FixedDate;

const { getState, write } = await import('../src/db');
const { loadDemo } = await import('../src/demo');
const { activeContent, addVersion, findSession, lockedSessionIds, sameContent } = await import('../src/logic/program');
const { parseAdjustment, reviewAdjustment } = await import('../src/logic/adjust');
const { parseJSONText } = await import('../src/logic/importProgram');
const { cancelEmptyStarts, isEmptyStart, skipSession, startLog } = await import('../src/logic/workout');

let failed = 0; const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
await loadDemo();
const v = activeContent()!; const pid = v.programId; const cur = v.content;
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const w3 = () => copy(cur.phases[0].weeks[2]); const w4 = () => copy(cur.phases[0].weeks[3]);
const recovery = { id: 'w3-thu', day: 4, name: 'Récupération active', type: 'Récupération', estimatedDurationMin: 30, targetRPE: 3, blocks: [{ id: 'w3-thu-r1', name: 'Mouvement doux', format: 'recovery', durationMin: 30, exercises: [{ id: 'w3-thu-walk', name: 'Marche facile', category: 'mobility', sets: 1, durationSec: 1800, targetRPE: 3 }] }] };
const adj = (weeks: any[], changes: any[] = [{ target: 'w3-thu', change: 'Récupération active de 30 min', reason: 'Fatigue notée' }], more: any = {}) => ({ format: 'hybrid2027.adjustment', schemaVersion: '1.0', programId: pid, basedOnVersion: 1, summary: 'Semaine allégée (fictif)', changes, weeks, ...more });
const week = (thu: any, more: any = {}) => ({ number: 3, id: 'w3', sessions: [...w3().sessions.slice(0, 2), thu], ...more });
const run = (data: any) => { const p = parseAdjustment(copy(data), cur, 1); if (!p.proposed) throw new Error(p.errors.join()); return { p, r: reviewAdjustment(cur, { proposed: p.proposed, changes: p.changes }, pid) }; };
const eff = (r: any) => r.reasons.map((x: any) => x.effect).join();
const thu = (c: any) => findSession(c, 'w3-thu')!.session;
const putLog = (l: any) => write([{ store: 'logs', put: [l] }]); const delLog = (id: string) => write([{ store: 'logs', del: [id] }]);
const logs0 = JSON.stringify(getState().logs);

const scenario = adj([week(recovery)], [{ target: 'w3-mon', change: 'Séance conservée' }, { target: 'w3-thu', change: 'Récupération active de 30 min, RPE 3', reason: 'Fatigue notée' }]);
let { r } = run(scenario);
ok('Scénario réel, jeudi à venir : applicable, seule la séance de jeudi change', r.applicable && !r.ignored.length && r.diff.weeks.filter((w) => w.status !== 'unchanged').length === 1 && r.diff.weeks[2].sessions.filter((s) => s.status !== 'unchanged').map((s) => `${s.id}:${s.status}`).join() === 'w3-thu:changed');
ok('Raisons : jeudi appliquée, lundi « sans changement »', eff(r) === 'none,applied');

/* Cause racine : ouvrir la séance une fois la verrouillait, sans explication ni issue */
const open = startLog(v, 'w3-thu'); await putLog(open); r = run(scenario).r;
ok('Jeudi ouverte sans saisie : non applicable, séance et raison signalées comme ignorées', !r.applicable && r.ignored.length === 1 && r.ignored[0].id === 'w3-thu' && r.ignored[0].state === 'emptyStart' && eff(r) === 'none,ignored' && sameContent(r.proposed, cur) && lockedSessionIds(pid).has('w3-thu'));
await putLog({ ...open, checkin: { pain: false, at: open.startedAt, skipped: true } }); ok('Check-in passé, rien d’autre : toujours sans saisie', run(scenario).r.ignored[0].state === 'emptyStart');
const dirty: [string, any][] = [
  ['check-in rempli', { checkin: { pain: false, at: open.startedAt, physicalEnergy: 4 } }],
  ['série cochée', { exercises: open.exercises.map((e, i) => (i ? e : { ...e, sets: e.sets.map((s, k) => (k ? s : { ...s, done: true })) })) }],
  ['répétitions modifiées', { exercises: open.exercises.map((e, i) => (i ? e : { ...e, sets: e.sets.map((s, k) => (k ? s : { ...s, reps: 99 })) })) }],
  ['note', { exercises: open.exercises.map((e, i) => (i ? e : { ...e, note: 'ok' })) }], ['exercice passé', { exercises: open.exercises.map((e, i) => (i ? e : { ...e, skipped: true })) }],
  ['score', { blocks: open.blocks.map((b, i) => (i ? b : { ...b, score: '4 rounds' })) }], ['bilan de fin', { post: { rpe: 5 } }]];
let kept = true; for (const [, x] of dirty) { const l = { ...open, ...x }; await putLog(l); if (isEmptyStart(l) || await cancelEmptyStarts([l.id]) || !getState().logs.some((y) => y.id === l.id) || run(scenario).r.ignored[0].state === 'emptyStart') kept = false; }
ok(`Au moindre contenu (${dirty.map((x) => x[0]).join(', ')}) : protégée, démarrage impossible à annuler`, kept);
await putLog(open); await write([{ store: 'symptomObservations', put: [{ id: 'obs-t', episodeId: 'e', date: '2026-12-23', sessionLogId: open.id, createdAt: open.startedAt, updatedAt: open.startedAt } as any] }]);
ok('Symptôme relié à la séance : protégée', !isEmptyStart(open) && !(await cancelEmptyStarts([open.id]))); await write([{ store: 'symptomObservations', del: ['obs-t'] }]);
const real = getState().logs.find((l) => l.sessionId === 'w3-mon')!;
ok('Aucune séance réalisée ne peut être supprimée par ce chemin, même mêlée à une séance vide', !(await cancelEmptyStarts([real.id])) && !(await cancelEmptyStarts([open.id, real.id])) && getState().logs.some((l) => l.id === open.id));
ok('Démarrage annulé : ajustement applicable, historique réalisé intact', await cancelEmptyStarts([open.id]) && run(scenario).r.applicable && JSON.stringify(getState().logs) === logs0);

/* Séances protégées */
await skipSession(v, 'w3-thu', 'Voyage (fictif)', true); const sk = getState().logs.find((l) => l.sessionId === 'w3-thu')!; r = run(scenario).r;
ok('Séance sautée : protégée, état indiqué', !r.applicable && r.ignored[0].state === 'skipped' && !(await cancelEmptyStarts([sk.id])));
{ const n = run(adj([{ ...week({ ...recovery, id: 'w3-thu-recup', blocks: [{ ...recovery.blocks[0], id: 'nb', exercises: [{ ...recovery.blocks[0].exercises[0], id: 'ne' }] }] }) }], [{ target: 'w3-thu-recup', change: 'Récupération' }])).r;
  ok('Nouvel identifiant proposé à côté d’une séance protégée : ajoutée, la séance protégée est conservée', n.applicable && eff(n) === 'applied' && !!findSession(n.proposed, 'w3-thu') && !!findSession(n.proposed, 'w3-thu-recup')); }
await delLog(sk.id);
const mon = { ...w3().sessions[0], targetRPE: 2 };
r = run(adj([{ number: 3, id: 'w3', sessions: [mon, w3().sessions[1], recovery] }], [{ target: 'w3-mon-run', change: 'Course réduite' }, { target: 'w3-thu', change: 'Récupération' }, { change: 'Dormir plus' }])).r;
ok('Séances verrouillées et non verrouillées : jeudi appliquée, lundi ignorée, remarque générale à part', r.applicable && r.ignored.map((x) => `${x.id}:${x.state}`).join() === 'w3-mon:done' && eff(r) === 'ignored,applied,unlinked' && sameContent(findSession(r.proposed, 'w3-mon')!.session, w3().sessions[0]) && thu(r.proposed).name === 'Récupération active');
r = run(adj([{ number: 3, id: 'w3', sessions: [mon, { ...w3().sessions[1], targetRPE: 5 }, w3().sessions[2]] }], [{ target: 'w3', change: 'Semaine allégée' }])).r;
ok('Séances verrouillées seulement : non applicable, tout est signalé comme ignoré', !r.applicable && r.ignored.length === 2 && r.ignored.every((x) => x.state === 'done') && eff(r) === 'ignored');
r = run(adj([{ number: 3, id: 'w3', sessions: [recovery] }])).r;
ok('Séances réalisées omises par le coach : réintégrées', ['w3-mon', 'w3-tue', 'w3-thu'].every((id) => !!findSession(r.proposed, id)) && r.applicable);

/* Identique, métadonnées, semaine future */
r = run(adj([w3(), w4()], [{ target: 'w3-thu', change: 'Rien' }])).r; ok('Ajustement identique : non applicable, aucune séance ignorée', !r.applicable && !r.ignored.length && eff(r) === 'none');
const reversed = (x: any): any => (Array.isArray(x) ? x.map(reversed) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, y]) => [k, reversed(y)])) : x);
{ const c2 = reversed(cur); const p = parseAdjustment(adj([w3()]), c2, 1); ok('Ordre des champs différent : toujours identique', !reviewAdjustment(c2, { proposed: p.proposed!, changes: [] }, pid).applicable); }
r = run(adj([{ ...w3(), label: 'Semaine allégée', notes: 'Priorité au sommeil', isDeload: true }], [{ target: 'w3', change: 'Semaine allégée' }])).r;
ok('Métadonnées de semaine seules : détectées, décrites et applicables', r.applicable && r.diff.weeks[2].meta.length === 3 && r.diff.weeks[2].sessions.every((s) => s.status === 'unchanged') && eff(r) === 'applied', r.diff.weeks[2].meta.join(' · '));
const bare: any = w4(); delete bare.label; delete bare.notes; delete bare.isDeload;
ok('Métadonnées absentes de la réponse : conservées, pas effacées', !run(adj([bare])).r.applicable && !!run(adj([bare])).r.proposed.phases[0].weeks[3].isDeload);
ok('Métadonnées effacées explicitement : détectées', run(adj([{ ...w4(), notes: null, isDeload: false }])).r.diff.weeks[3].meta.length === 2);
ok('Semaines de récupération et objectifs du programme : détectés', run(adj([], [], { programUpdates: { deloadWeeks: [3, 4] } })).r.applicable && run(adj([], [], { programUpdates: { goals: ['Énergie'] } })).r.applicable && !run(adj([], [], { programUpdates: {} })).r.applicable);
{ const f = w4(); f.sessions[1].blocks[1].exercises[0].sets.forEach((s: any) => { s.load -= 5; }); r = run(adj([f], [{ target: 'w4-tue-squat', change: 'Squat −5 kg' }, { target: 'w4-tue-press', change: 'Press maintenu' }])).r; ok('Séance future : applicable ; dans la séance, seul l’exercice réellement changé est dit « appliqué »', r.applicable && r.diff.totals.loads === 1 && eff(r) === 'applied,none'); }

/* Nouvelle version */
{ const { p, r: rv } = run(scenario); await addVersion(pid, rv.proposed, 'coach_adjustment', p.summary!, rv.reasons.filter((x) => x.effect === 'applied')); const v2 = activeContent()!;
  ok('Version 2 créée et active ; version 1, séances réalisées et enregistrements intacts', v2.version === 2 && thu(v2.content).name === 'Récupération active' && thu(v2.content).date === '2026-12-24' && thu(getState().versions.find((x) => x.version === 1)!.content).name === 'Hybrid CrossFit' && ['w1-mon', 'w2-tue', 'w3-mon', 'w3-tue'].every((id) => sameContent(findSession(v2.content, id)!.session, findSession(cur, id)!.session)) && JSON.stringify(getState().logs) === logs0); }

/* Texte collé */
const txt = JSON.stringify(adj([week(recovery)], [{ target: 'w3-thu', change: 'Séance “récupération”' }]));
ok('Texte collé : bloc de code, guillemets typographiques dans une phrase ou autour des clés', parseJSONText('```json\n' + txt + '\n```').data?.changes[0].change === 'Séance “récupération”' && parseJSONText('{“a”: 1}').data?.a === 1 && !!parseJSONText('{a').error);
console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests de logique de l’ajustement réussissent.'); process.exit(failed ? 1 : 0);
