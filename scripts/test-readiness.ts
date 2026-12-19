/**
 * Tests automatisés de l'algorithme Readiness 1.1 (logique pure, stockage en mémoire).
 *   npx tsx scripts/test-readiness.ts
 * Scénarios de docs/READINESS-CORRECTION-1.1.md : historique 3/7/14/21/28 jours, charge régulière, hausse, baisse,
 * séances sans durée ou RPE, historique insuffisant, référence nulle, couverture et redistribution,
 * conservation des scores historiques, export avec la bonne version et respect des autorisations.
 */
import { replaceAll, getState, write } from '../src/db';
import { computeReadiness, loadStat, syncReadinessHistory, READINESS_VERSION, DIMENSIONS } from '../src/logic/readiness';
import { insightsBlocks, DEFAULT_EXPORT } from '../src/logic/export';
import { addDays, mondayOf, todayISO } from '../src/logic/dates';

const results: { n: string; l: string; pass: boolean; x: string }[] = [];
const ok = (n: string, l: string, c: boolean, x = '') => { results.push({ n, l, pass: c, x }); console.log(`${c ? '✅' : '❌'} ${n}. ${l} ${x}`); };
const J = todayISO();
const empty = { programs: [], versions: [], logs: [], recovery: [], bodycomp: [], references: [], reviews: [], recoveryDefs: [], recoveryLogs: [], symptomEpisodes: [], symptomObservations: [], careVisits: [], rehabPrescriptions: [], rehabVersions: [], rehabCompletions: [], restrictions: [], readiness: [] } as any;
let seq = 0;
/** Séances aux jours 0, 2, 4 de chaque semaine depuis D0 = J - h ; charge = durée × RPE. */
function logs(h: number, perWeek: number[] | number = 420, opts: { noDuration?: number[]; status?: string } = {}) {
  const out: any[] = []; let i = 0;
  for (let k = 0; k < h; k++) {
    if (![0, 2, 4].includes(k % 7)) continue;
    const load = Array.isArray(perWeek) ? perWeek[Math.floor(k / 7)] / 3 : perWeek;
    const date = addDays(J, -(h - k));
    const missing = opts.noDuration?.includes(i);
    out.push({ id: `log-${++seq}`, sessionId: `s${seq}`, programId: 'p', programVersion: 1, weekNumber: 1, date, status: opts.status || 'completed', plannedSnapshot: { id: 's', name: 'S', blocks: [] }, exercises: [], blocks: [], post: { rpe: load === 0 ? 0 : 10, durationMin: missing ? undefined : load / 10 }, startedAt: `${date}T10:00:00Z`, updatedAt: `${date}T11:00:00Z` });
    i++;
  }
  return out;
}
async function load(data: any) { await replaceAll({ ...empty, ...data }); }
const comp = (id: string) => computeReadiness(J).components.find((c) => c.id === id)!;

(async () => {
  ok('0', 'Version de l’algorithme', READINESS_VERSION === 'readiness-1.1' && DIMENSIONS.find((d) => d.id === 'load')!.weight === 10 && DIMENSIONS.reduce((a, d) => a + d.weight, 0) === 100, `(${READINESS_VERSION} ; charge 10 % ; total 100 %)`);

  // Historique 3 / 7 / 14 / 21 / 28 jours, charge régulière (3 × 420 u.a. par semaine)
  const exp: Record<number, { avail: boolean; sub?: number; partial?: boolean; days: number }> = { 3: { avail: false, days: 3 }, 7: { avail: false, days: 7 }, 14: { avail: true, sub: 100, partial: true, days: 14 }, 21: { avail: true, sub: 100, partial: true, days: 21 }, 28: { avail: true, sub: 100, partial: false, days: 28 } };
  for (const h of [3, 7, 14, 21, 28]) {
    await load({ logs: logs(h) });
    const l = loadStat(J); const c = comp('load'); const e = exp[h];
    ok(`H${h}`, `Historique de ${h} jours, charge régulière`, c.available === e.avail && l.observedDays === e.days && (!e.avail || (c.subScore === e.sub && l.partial === e.partial && Math.round(l.ratio! * 100) === 100)) && (e.avail || l.reason === 'history'),
      `(${l.observedDays} j observés ; ${c.available ? `rapport ${l.ratio!.toFixed(2)} → ${c.subScore}/100${l.partial ? ', référence partielle' : ''}` : `exclue : ${c.missing}`})`);
  }
  // Hausse réelle de charge : 900, 900, 1 800 u.a. (21 jours) → 1,5 → 50
  await load({ logs: logs(21, [900, 900, 1800]) });
  ok('UP', 'Hausse réelle de charge détectée', Math.abs(loadStat(J).ratio! - 1.5) < 1e-9 && comp('load').subScore === 50, `(rapport ${loadStat(J).ratio!.toFixed(2)} → ${comp('load').subScore}/100 ; la version 1.0 aurait donné 2,0 → 0)`);
  await load({ logs: logs(28, [900, 900, 900, 1800]) });
  ok('UP28', 'Hausse à 28 jours : identique à la version 1.0', Math.abs(loadStat(J).ratio! - 1.6) < 1e-9 && comp('load').subScore === 40, `(rapport 1,60 → ${comp('load').subScore}/100)`);
  // Diminution de charge (semaine allégée) : non pénalisée
  await load({ logs: logs(28, [1800, 1800, 1800, 900]) });
  ok('DOWN', 'Diminution de charge non pénalisée', loadStat(J).ratio! < 1 && comp('load').subScore === 100, `(rapport ${loadStat(J).ratio!.toFixed(2)} → 100/100)`);
  // Séances sans durée ou RPE
  await load({ logs: logs(28, 420, { noDuration: [1, 4, 7, 10] }) });
  const lc = loadStat(J);
  ok('MISS1', 'Trop de séances sans durée ou RPE : dimension exclue', !comp('load').available && lc.reason === 'coverage', `(${lc.withLoad28}/${lc.sessions28} calculables < 75 %)`);
  await load({ logs: logs(28, 420, { noDuration: [3, 9] }) });
  const lc2 = loadStat(J);
  ok('MISS2', 'Quelques séances sans durée : exclues des sommes, dimension disponible', comp('load').available && lc2.withLoad28 === 10 && lc2.sessions28 === 12, `(${lc2.withLoad28}/${lc2.sessions28} ≥ 75 % ; charges inconnues jamais comptées comme 0)`);
  // Historique insuffisant en séances
  const few = logs(21).slice(0, 3);
  await load({ logs: few });
  ok('FEW', 'Moins de 4 séances avec charge : dimension exclue', !comp('load').available && loadStat(J).reason === 'sessions', `(${comp('load').missing})`);
  // Aucune séance
  await load({});
  ok('NONE', 'Aucune séance : dimension exclue', !comp('load').available && loadStat(J).reason === 'no_session');
  // Référence de charge nulle
  await load({ logs: logs(28, 0) });
  ok('ZERO', 'Référence de charge nulle : dimension exclue (pas de division par zéro)', !comp('load').available && loadStat(J).reason === 'zero' && Number.isFinite(computeReadiness(J).coverage), `(${comp('load').missing})`);
  // Jours antérieurs à D0 jamais comptés comme repos : 14 jours réguliers → 1,0 (et non 2,0)
  await load({ logs: logs(14) });
  ok('D0', 'Jours antérieurs à la première séance exclus', Math.abs(loadStat(J).ratio! - 1) < 1e-9 && loadStat(J).firstSession === addDays(J, -14), `(D0 = ${loadStat(J).firstSession})`);

  // Couverture et redistribution des pondérations
  const entry = { date: J, sleepHours: 8, sleepQuality: 5, wakeEnergy: 5, fatigueMorning: 1, muscleFatigue: 1, wakePain: 0, updatedAt: J };
  const prev = { date: addDays(J, -1), stress: 1, mentalLoad: 1, updatedAt: J };
  await load({ logs: logs(7), recovery: [entry, prev] });
  const r7 = computeReadiness(J);
  await load({ logs: logs(14, [600, 1800]), recovery: [entry, prev] });
  const r14 = computeReadiness(J);
  const subLoad = r14.components.find((c) => c.id === 'load')!.subScore!;
  const expected = Math.round((100 * 65 + subLoad * 10) / 75);
  ok('COV', 'Couverture avant redistribution et poids redistribués', r7.coverage === 65 && r7.score === 100 && r14.coverage === 75 && r14.score === expected && subLoad < 100,
    `(7 j : charge exclue, couverture 65 %, score 100 ; 14 j : couverture 75 %, charge ${subLoad}/100 → score ${r14.score} = (100×65 + ${subLoad}×10) ÷ 75)`);

  // Conservation des scores historiques
  const old = { date: addDays(J, -3), algorithmVersion: 'readiness-1.0', score: 33, category: 'low', coverage: 60, confidence: 'medium', components: [], computedAt: '2026-12-01T00:00:00.000Z' };
  await load({ logs: logs(28), recovery: [entry, prev, { ...entry, date: addDays(J, -3) }], readiness: [old] });
  await syncReadinessHistory(30);
  const snaps = getState().readiness;
  const kept = snaps.find((x) => x.date === addDays(J, -3));
  const todaySnap = snaps.find((x) => x.date === J);
  ok('HIST', 'Scores historiques conservés avec leur version', JSON.stringify(kept) === JSON.stringify(old) && todaySnap?.algorithmVersion === 'readiness-1.1', `(score 1.0 du ${old.date} intact ; nouveaux jours en 1.1)`);

  // Export : bonne version d'algorithme par jour, autorisations respectées
  const m: any = { start: mondayOf(J), end: addDays(mondayOf(J), 6) };
  const inWeek = old.date >= m.start;
  const blocks = insightsBlocks(m, { ...DEFAULT_EXPORT });
  const days = blocks.readiness?.days || [];
  const vOld = days.find((d: any) => d.date === old.date)?.algorithmVersion;
  const vToday = days.find((d: any) => d.date === J)?.algorithmVersion;
  const noCheck = insightsBlocks(m, { ...DEFAULT_EXPORT, dailyCheckins: false });
  const noBody = insightsBlocks(m, { ...DEFAULT_EXPORT, bodyMap: false });
  ok('EXP', 'Bilan : version d’algorithme exportée par jour', blocks.readiness.algorithmVersion === 'readiness-1.1' && vToday === 'readiness-1.1' && (!inWeek || vOld === 'readiness-1.0'), `(jour courant : ${vToday}${inWeek ? ` ; ${old.date} : ${vOld}` : ''})`);
  ok('PRIV', 'Bilan : autorisations respectées', !('readiness' in noCheck) && noCheck.exclusionNotes?.length && noBody.readiness.days.every((d: any) => d.recomputedWithoutBodyMap && d.algorithmVersion === 'readiness-1.1'), '(sans check-ins : pas de Readiness ; sans carte corporelle : recalcul 1.1 sans elle)');

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} vérifications réussies`);
  void write;
  process.exit(failed ? 1 : 0);
})();
