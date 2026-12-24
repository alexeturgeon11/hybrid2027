/**
 * Calcul du bilan hebdomadaire. Convention : `null` = donnée manquante
 * (non renseignée), 0 = valeur réellement nulle.
 */
import type { PainReport, ProgramContent, RecoveryEntry, Session, SessionLog, SessionStatus } from '../types';
import { getState } from '../db';
import { addDays, todayISO } from './dates';
import { allWeeks, weekStart } from './program';
import { e1rm, normName } from './workout';
import { painObservations, regionLabel } from './body';
import { extrasInRange, isRealizedLog, loadOf, activityLabel } from './extra';

export type Num = number | null;

export const avg = (xs: (number | undefined | null)[]): Num => {
  const v = xs.filter((x): x is number => typeof x === 'number' && isFinite(x));
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
};
const sum = (xs: (number | undefined | null)[]): Num => {
  const v = xs.filter((x): x is number => typeof x === 'number' && isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
};

export interface SessionRow {
  sessionId: string; name: string; type?: string; plannedDate?: string; status: SessionStatus | 'missed';
  targetRPE: Num; actualRPE: Num; durationMin: Num; energyBefore: Num; energyAfter: Num; comment?: string;
  log?: SessionLog; planned: Session;
}

export interface LiftProgress { name: string; bestE1RM: Num; prevBestE1RM: Num; topSet?: string; delta: Num }
export interface PainItem { date: string; source: string; location?: string; intensity: number; comment?: string; bodyMap?: boolean }

export interface WeekMetrics {
  weekNumber: number; start: string; end: string; phaseName?: string; isDeload?: boolean;
  /** Bilan 1.9 : 'program' = semaine d'un programme actif ; 'calendar' = semaine civile (lundi → dimanche) sans programme. */
  basis: 'program' | 'calendar';
  planned: number; completed: number; modified: number; skipped: number; inProgress: number; missed: number; upcoming: number;
  sessions: SessionRow[];
  tonnageKg: Num; setsDone: number; runKm: Num; ergKm: Num; totalDurationMin: Num;
  /** Séances terminées dont la durée réelle a été saisie / séances terminées */
  durationKnownSessions: number; finishedSessions: number; enjoyment: Num;
  avgTargetRPE: Num; avgActualRPE: Num; rpeGap: Num;
  energyBefore: Num; energyAfter: Num; sleepQuality: Num; sleepHours: Num; stress: Num; mentalLoad: Num;
  muscleRecovery: Num; motivation: Num; restingHR: Num; hrv: Num;
  mood: Num; fatigueMorning: Num; fatigueEvening: Num; muscleFatigue: Num; wakePain: Num; // v1.1.1
  baselineRestingHR: Num; baselineHRV: Num;
  pains: PainItem[]; unusualSymptoms: string[];
  lifts: LiftProgress[];
  runPaceSecKm: Num; prevRunPaceSecKm: Num;
  comments: string[];
  recoveryDays: number; checkins: number;
  /** RC4 — entraînements supplémentaires de la semaine (dates civiles de la semaine du programme). Jamais dans l'adhérence. */
  extra: ExtraWeek;
  /** RC4 — totaux réels, toutes séances confondues (programmées + supplémentaires), sans double comptage. */
  totals: WeekTotals;
}

export interface ExtraRow { logId: string; sessionId: string; name: string; activityType: string; activityLabel: string; date: string; status: SessionStatus; durationMin: Num; actualRPE: Num; load: Num; entryMode?: string; log: SessionLog }
export interface ExtraWeek { rows: ExtraRow[]; count: number; inProgress: number; durationMin: Num; durationKnown: number; load: Num; loadKnown: number; tonnageKg: Num; setsDone: number; runKm: Num }
export interface WeekTotals {
  realizedProgrammed: number; realizedExtra: number; realizedTotal: number;
  /** (complétées + modifiées) / prévues × 100 — séances programmées uniquement */
  adherencePct: Num;
  durationMin: Num; durationKnown: number; finished: number; load: Num; loadKnown: number;
  tonnageKg: Num; setsDone: number; runKm: Num; ergKm: Num;
}

const isRunLike = (name: string, cat?: string) => cat === 'run' || /\b(run|running|course|footing|jog)\b/i.test(name);
const isErgLike = (name: string, cat?: string) => cat === 'erg' || /(row|ski|bike|erg)/i.test(name);

export function logsInRange(start: string, end: string, programId?: string): SessionLog[] {
  return getState().logs.filter((l) => l.date >= start && l.date <= end && (!programId || l.programId === programId));
}
export function recoveryInRange(start: string, end: string): RecoveryEntry[] {
  return getState().recovery.filter((r) => r.date >= start && r.date <= end);
}

function doneSets(l: SessionLog) {
  return l.exercises.flatMap((e) => {
    const planned = l.plannedSnapshot.blocks.flatMap((b) => b.exercises).find((x) => x.id === e.exerciseId);
    return e.sets.filter((s) => s.done).map((s) => ({ ...s, exName: e.actualName, cat: e.replaced ? undefined : planned?.category }));
  });
}

export function tonnage(l: SessionLog): number {
  return doneSets(l).reduce((a, s) => a + (s.load && s.reps ? s.load * s.reps : 0), 0);
}

export function runStats(logs: SessionLog[]): { km: Num; paceSecKm: Num; ergKm: Num } {
  let dist = 0, distTimed = 0, time = 0, erg = 0, any = false, anyErg = false;
  for (const l of logs) for (const s of doneSets(l)) {
    if (!s.distanceM) continue;
    if (isRunLike(s.exName, s.cat)) {
      any = true; dist += s.distanceM;
      if (s.durationSec) { distTimed += s.distanceM; time += s.durationSec; }
    } else if (isErgLike(s.exName, s.cat)) { anyErg = true; erg += s.distanceM; }
  }
  return {
    km: any ? Math.round(dist / 10) / 100 : null,
    paceSecKm: distTimed > 0 ? Math.round(time / (distTimed / 1000)) : null,
    ergKm: anyErg ? Math.round(erg / 10) / 100 : null,
  };
}

export function bestE1RMByExercise(logs: SessionLog[]): Map<string, { name: string; best: number; top: string }> {
  const m = new Map<string, { name: string; best: number; top: string }>();
  for (const l of logs) for (const s of doneSets(l)) {
    const v = e1rm(s.load, s.reps);
    if (!v) continue;
    const k = normName(s.exName);
    const cur = m.get(k);
    if (!cur || v > cur.best) m.set(k, { name: s.exName, best: v, top: `${s.reps} × ${s.load} kg` });
  }
  return m;
}

/**
 * Indicateurs d'une semaine. Avec un programme : semaine n du programme. Sans programme (c = null, bilan 1.9) :
 * semaine civile commençant à `calendarStart` (un lundi) ; aucune séance prescrite, aucune adhérence (jamais de programme fictif).
 */
export function weekMetrics(c: ProgramContent | null, programId: string | null, n: number, calendarStart?: string): WeekMetrics {
  const weeks = c ? allWeeks(c) : [];
  const w = weeks.find((x) => x.number === n);
  const start = c ? weekStart(c, n) : (calendarStart as string);
  const end = addDays(start, 6);
  const today = todayISO();
  const logsAll = c ? getState().logs.filter((l) => l.programId === programId) : [];
  // dernier log par séance de la semaine (séances planifiées) + logs de la semaine
  const plannedIds = new Set((w?.sessions || []).map((s) => s.id));
  const latest = new Map<string, SessionLog>();
  for (const l of logsAll) {
    if (!plannedIds.has(l.sessionId) && !(l.weekNumber === n)) continue;
    const cur = latest.get(l.sessionId);
    if (!cur || l.updatedAt > cur.updatedAt) latest.set(l.sessionId, l);
  }
  const weekLogs = Array.from(latest.values());
  const rows: SessionRow[] = (w?.sessions || []).map((s) => {
    const log = latest.get(s.id);
    const pdate = s.date;
    let status: SessionRow['status'] = log?.status || 'upcoming';
    if (!log && pdate && pdate < today) status = 'missed';
    return {
      sessionId: s.id, name: s.name, type: s.type, plannedDate: pdate, status,
      targetRPE: s.targetRPE ?? null, actualRPE: log?.post?.rpe ?? null, durationMin: log?.post?.durationMin ?? null,
      energyBefore: log?.checkin?.physicalEnergy ?? null, energyAfter: log?.post?.energyAfter ?? null,
      comment: log?.post?.comment, log, planned: s,
    };
  });
  const finished = weekLogs.filter((l) => l.status === 'completed' || l.status === 'modified' || l.status === 'in_progress');
  // RC4 : entraînements supplémentaires de la semaine (indépendants du programme, jamais dans weekLogs → pas de double comptage)
  const extras = extrasInRange(start, end).filter((l) => !weekLogs.some((x) => x.id === l.id));
  const extraFinished = extras.filter((l) => l.status === 'completed' || l.status === 'modified' || l.status === 'in_progress');
  const allFinished = [...finished, ...extraFinished];
  const rec = recoveryInRange(start, end);
  const checkins = [...weekLogs, ...extras].map((l) => l.checkin).filter((x) => x && !x.skipped);

  const pains: PainItem[] = [];
  for (const l of [...weekLogs, ...extras]) {
    if (l.checkin?.pain && l.checkin.painReport) pains.push({ date: l.date, source: `Check-in · ${l.plannedSnapshot.name}`, ...l.checkin.painReport });
    if (typeof l.post?.pain === 'number' && l.post.pain > 0) pains.push({ date: l.date, source: `Après séance · ${l.plannedSnapshot.name}`, location: l.post.painLocation, intensity: l.post.pain, comment: l.post.comment });
  }
  for (const r of rec) r.pains?.forEach((p: PainReport) => { if (!p.convertedEpisodeId) { const { convertedEpisodeId, ...rest } = p; pains.push({ date: r.date, source: 'Suivi quotidien', ...rest }); } });
  // v1.1.2 : observations « Douleur » de la carte corporelle (marquées bodyMap pour pouvoir être exclues de l'export)
  for (const o of painObservations(start, end)) pains.push({ date: o.date, source: 'Carte corporelle', location: regionLabel(o.regionId), intensity: o.intensity, bodyMap: true });

  // Progression des charges : meilleure e1RM de la semaine vs historique antérieur
  const before = getState().logs.filter((l) => l.date < start && l.status !== 'skipped');
  const bestNow = bestE1RMByExercise(allFinished);
  const bestBefore = bestE1RMByExercise(before);
  const lifts: LiftProgress[] = Array.from(bestNow.entries()).map(([k, v]) => {
    const p = bestBefore.get(k)?.best ?? null;
    return { name: v.name, bestE1RM: v.best, prevBestE1RM: p, topSet: v.top, delta: p !== null ? Math.round((v.best - p) * 10) / 10 : null };
  }).sort((a, b) => (b.bestE1RM || 0) - (a.bestE1RM || 0));

  const rs = runStats(allFinished);
  const rsProg = runStats(finished);
  const rsExtra = runStats(extraFinished);
  const prevRun = runStats(getState().logs.filter((l) => l.date >= addDays(start, -28) && l.date < start && l.status !== 'skipped'));
  const base = recoveryInRange(addDays(start, -30), addDays(start, -1));

  const comments: string[] = [];
  for (const r of rows) {
    if (r.log?.post?.comment) comments.push(`${r.name} : ${r.log.post.comment}`);
    if (r.log?.skipReason) comments.push(`${r.name} (sautée) : ${r.log.skipReason}`);
    r.log?.exercises.forEach((e) => { if (e.skipped) comments.push(`${r.name} : ${e.plannedName} passé`); if (e.replaced) comments.push(`${r.name} : ${e.plannedName} remplacé par ${e.actualName}${e.replaceReason ? ` (${e.replaceReason})` : ''}`); if (e.note) comments.push(`${r.name} · ${e.actualName} : ${e.note}`); });
  }
  for (const l of extras) {
    if (l.post?.comment) comments.push(`${l.plannedSnapshot.name} (supplémentaire) : ${l.post.comment}`);
    l.exercises.forEach((e) => { if (e.note) comments.push(`${l.plannedSnapshot.name} (supplémentaire) · ${e.actualName} : ${e.note}`); });
  }
  rec.forEach((r) => { if (r.note) comments.push(`Suivi ${r.date} : ${r.note}`); });

  const targets = rows.filter((r) => r.actualRPE !== null && r.targetRPE !== null);
  const gap = targets.length ? avg(targets.map((r) => (r.actualRPE as number) - (r.targetRPE as number))) : null;
  // Durée : uniquement les durées réellement saisies (jamais le temps passé dans l'app ni la durée prescrite)
  const ended = weekLogs.filter((l) => l.status === 'completed' || l.status === 'modified');
  const durations = ended.map((l) => l.post?.durationMin).filter((d): d is number => typeof d === 'number');
  const extraDone = extras.filter(isRealizedLog);
  const exDur = extraDone.map((l) => l.post?.durationMin).filter((d): d is number => typeof d === 'number');
  const exLoads = extraDone.map(loadOf).filter((x): x is number => x !== null);
  const progLoads = ended.map(loadOf).filter((x): x is number => x !== null);
  const tonnageOf = (ls: SessionLog[]) => (ls.length ? Math.round(ls.reduce((a, l) => a + tonnage(l), 0)) : null);
  const setsOf = (ls: SessionLog[]) => ls.reduce((a, l) => a + doneSets(l).length, 0);
  const realizedProgrammed = rows.filter((r) => r.status === 'completed' || r.status === 'modified').length;
  const extra: ExtraWeek = {
    rows: extras.map((l) => ({ logId: l.id, sessionId: l.sessionId, name: l.plannedSnapshot.name, activityType: l.activityType || 'other', activityLabel: activityLabel(l.activityType), date: l.date, status: l.status, durationMin: l.post?.durationMin ?? null, actualRPE: l.post?.rpe ?? null, load: loadOf(l), entryMode: l.entryMode, log: l })),
    count: extraDone.length, inProgress: extras.filter((l) => l.status === 'in_progress' && !l.post).length,
    durationMin: sum(exDur), durationKnown: exDur.length, load: sum(exLoads), loadKnown: exLoads.length,
    tonnageKg: tonnageOf(extraFinished), setsDone: setsOf(extraFinished), runKm: rsExtra.km,
  };
  const totals: WeekTotals = {
    realizedProgrammed, realizedExtra: extraDone.length, realizedTotal: realizedProgrammed + extraDone.length,
    adherencePct: rows.length ? Math.round((realizedProgrammed / rows.length) * 100) : null,
    durationMin: sum([...durations, ...exDur]), durationKnown: durations.length + exDur.length, finished: ended.length + extraDone.length,
    load: sum([...progLoads, ...exLoads]), loadKnown: progLoads.length + exLoads.length,
    tonnageKg: tonnageOf(allFinished), setsDone: setsOf(allFinished), runKm: rs.km, ergKm: rs.ergKm,
  };

  return {
    weekNumber: n, start, end, phaseName: w?.phaseName, isDeload: w?.isDeload, basis: c ? 'program' : 'calendar',
    planned: rows.length,
    completed: rows.filter((r) => r.status === 'completed').length,
    modified: rows.filter((r) => r.status === 'modified').length,
    skipped: rows.filter((r) => r.status === 'skipped').length,
    inProgress: rows.filter((r) => r.status === 'in_progress').length,
    missed: rows.filter((r) => r.status === 'missed').length,
    upcoming: rows.filter((r) => r.status === 'upcoming').length,
    sessions: rows,
    // Champs historiques (1.0 → 1.5) : séances programmées uniquement (sens inchangé). Totaux toutes séances : `totals`.
    tonnageKg: tonnageOf(finished),
    setsDone: setsOf(finished),
    runKm: rsProg.km, ergKm: rsProg.ergKm,
    totalDurationMin: sum(durations),
    durationKnownSessions: durations.length, finishedSessions: ended.length,
    enjoyment: avg(ended.map((l) => l.post?.enjoyment)),
    avgTargetRPE: avg(rows.filter((r) => r.log && r.log.status !== 'skipped').map((r) => r.targetRPE)),
    avgActualRPE: avg(rows.map((r) => r.actualRPE)),
    rpeGap: gap,
    energyBefore: avg([...checkins.map((c) => c!.physicalEnergy)]),
    energyAfter: avg([...weekLogs, ...extras].map((l) => l.post?.energyAfter)),
    sleepQuality: avg([...checkins.map((c) => c!.sleepQuality), ...rec.map((r) => r.sleepQuality)]),
    sleepHours: avg(rec.map((r) => r.sleepHours)),
    stress: avg(rec.map((r) => r.stress)),
    mentalLoad: avg(rec.map((r) => r.mentalLoad)),
    muscleRecovery: avg([...checkins.map((c) => c!.muscleRecovery), ...rec.map((r) => r.muscleRecovery)]),
    motivation: avg([...checkins.map((c) => c!.motivation), ...rec.map((r) => r.motivation)]),
    restingHR: avg(rec.map((r) => r.restingHR)), hrv: avg(rec.map((r) => r.hrv)),
    mood: avg(rec.map((r) => r.mood)), fatigueMorning: avg(rec.map((r) => r.fatigueMorning)), fatigueEvening: avg(rec.map((r) => r.fatigueEvening)),
    muscleFatigue: avg(rec.map((r) => r.muscleFatigue)), wakePain: avg(rec.map((r) => r.wakePain)),
    baselineRestingHR: avg(base.map((r) => r.restingHR)), baselineHRV: avg(base.map((r) => r.hrv)),
    pains: pains.sort((a, b) => a.date.localeCompare(b.date)),
    unusualSymptoms: rec.filter((r) => r.unusualSymptoms).map((r) => `${r.date}${r.unusualNote ? ` : ${r.unusualNote}` : ''}`),
    lifts,
    runPaceSecKm: rs.paceSecKm, prevRunPaceSecKm: prevRun.paceSecKm,
    comments,
    recoveryDays: rec.length, checkins: checkins.length,
    extra, totals,
  };
}

/** Comparaison avec les semaines précédentes (jusqu'à `count`). */
export function previousWeeks(c: ProgramContent, programId: string, n: number, count = 3): WeekMetrics[] {
  const out: WeekMetrics[] = [];
  for (let k = n - 1; k >= 1 && out.length < count; k--) {
    if (allWeeks(c).some((w) => w.number === k)) out.push(weekMetrics(c, programId, k));
  }
  return out;
}

/** Bilan 1.9 : semaine civile sans programme (lundi → dimanche). */
export function calendarWeekMetrics(monday: string): WeekMetrics { return weekMetrics(null, null, 0, monday); }

/** Bilan 1.9 : semaines civiles précédentes (jusqu'à `count`). */
export function previousCalendarWeeks(monday: string, count = 3): WeekMetrics[] {
  return Array.from({ length: count }, (_, i) => calendarWeekMetrics(addDays(monday, -7 * (i + 1))));
}
