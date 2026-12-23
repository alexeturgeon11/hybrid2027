import type { Exercise, ExerciseResult, PlannedSet, Session, SessionLog, SetResult } from '../types';
import { getState, put, write } from '../db';
import { todayISO, uid } from './dates';
import { findSession, sameContent, sessionDate } from './program';
import type { ProgramVersion } from '../types';

export const normName = (n: string) => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export type FieldKind = 'load' | 'reps' | 'distance' | 'duration';

export function fieldsFor(ex: Exercise): FieldKind[] {
  const f = new Set<FieldKind>();
  for (const s of ex.sets) {
    if (s.load !== undefined || s.loadText) f.add('load');
    if (s.reps !== undefined) f.add('reps');
    if (s.distanceM !== undefined) f.add('distance');
    if (s.durationSec !== undefined) f.add('duration');
  }
  const c = ex.category;
  if (!f.size) {
    if (c === 'run' || c === 'erg') { f.add('distance'); f.add('duration'); }
    else if (c === 'mobility' || c === 'core') f.add('duration');
    else if (c === 'gymnastics') f.add('reps');
    else { f.add('load'); f.add('reps'); }
  }
  if ((c === 'strength' || c === 'olympic') && f.has('reps')) f.add('load');
  if ((c === 'run' || c === 'erg') && f.has('distance')) f.add('duration');
  if (c === 'hyrox' && (f.has('distance') || f.has('reps'))) { f.add('duration'); }
  const order: FieldKind[] = ['load', 'reps', 'distance', 'duration'];
  return order.filter((k) => f.has(k));
}

const repsNum = (r: PlannedSet['reps']): number | undefined => (typeof r === 'number' ? r : typeof r === 'string' && /^\d+/.test(r) ? parseInt(r, 10) : undefined);

/** Dernière exécution comparable (même nom d'exercice) avant la séance courante. */
export function lastComparable(exName: string, excludeLogId?: string): { log: SessionLog; result: ExerciseResult } | undefined {
  const key = normName(exName);
  const logs = getState().logs
    .filter((l) => l.id !== excludeLogId && (l.status === 'completed' || l.status === 'modified' || l.status === 'in_progress'))
    .sort((a, b) => (b.date + b.updatedAt).localeCompare(a.date + a.updatedAt));
  for (const log of logs) {
    const r = log.exercises.find((e) => normName(e.actualName) === key && e.sets.some((s) => s.done));
    if (r) return { log, result: r };
  }
  return undefined;
}

export function buildExerciseResult(ex: Exercise, excludeLogId?: string): ExerciseResult & { prefillFrom?: string } {
  const prev = lastComparable(ex.name, excludeLogId);
  const prevDone = prev?.result.sets.filter((s) => s.done) || [];
  const sets: SetResult[] = ex.sets.map((ps, i) => {
    const p = prevDone[Math.min(i, prevDone.length - 1)];
    const r: SetResult = { setId: ps.id, done: false };
    // Charge : on reprend la charge prévue si elle existe, sinon la dernière réalisée
    r.load = ps.load ?? p?.load;
    r.reps = repsNum(ps.reps) ?? p?.reps;
    r.distanceM = ps.distanceM ?? p?.distanceM;
    r.durationSec = ps.durationSec ?? p?.durationSec;
    return r;
  });
  return { exerciseId: ex.id, plannedName: ex.name, actualName: ex.name, sets, prefillFrom: prev ? prev.log.date : undefined };
}

export function startLog(version: ProgramVersion, sessionId: string): SessionLog {
  const found = findSession(version.content, sessionId);
  if (!found) throw new Error('Séance introuvable dans le programme');
  const snapshot: Session = JSON.parse(JSON.stringify(found.session));
  const now = new Date().toISOString();
  const id = uid('log');
  // Séance passée enregistrée après coup : date de réalisation = date prévue (modifiable au bilan)
  const pdate = sessionDate(version.content, found.week, found.session);
  return {
    id, sessionId, programId: version.programId, programVersion: version.version, weekNumber: found.week.number,
    plannedDate: pdate, date: pdate < todayISO() ? pdate : todayISO(), status: 'in_progress',
    plannedSnapshot: snapshot,
    exercises: snapshot.blocks.flatMap((b) => b.exercises).map((e) => {
      const r = buildExerciseResult(e, id); delete (r as any).prefillFrom; return r;
    }),
    blocks: snapshot.blocks.map((b) => ({ blockId: b.id })),
    startedAt: now, updatedAt: now,
  };
}

/**
 * Séance seulement ouverte : commencée, puis quittée sans aucune saisie. Ce n'est pas un historique.
 * Au moindre doute (check-in rempli, série cochée ou modifiée, note, score, symptôme lié…), la réponse est non et la séance reste protégée.
 */
export function isEmptyStart(log: SessionLog): boolean {
  if (log.kind === 'extra' || log.status !== 'in_progress' || log.post || log.finishedAt || log.stopwatch) return false;
  if (log.checkin && !log.checkin.skipped) return false;
  if (log.blocks.some((b) => Object.keys(b).some((k) => k !== 'blockId' && (b as any)[k] !== undefined && (b as any)[k] !== ''))) return false;
  if (getState().symptomObservations.some((o) => o.sessionLogId === log.id)) return false;
  const planned = log.plannedSnapshot.blocks.flatMap((b) => b.exercises);
  if (planned.length !== log.exercises.length) return false;
  return log.exercises.every((e, i) => { const fresh = buildExerciseResult(planned[i], log.id); delete (fresh as any).prefillFrom; return sameContent(fresh, e); });
}

/** Annule un démarrage sans saisie, à la demande de l'utilisatrice. Vérifié de nouveau au moment d'écrire ; un enregistrement réel n'est jamais supprimé. */
export async function cancelEmptyStarts(logIds: string[]): Promise<boolean> {
  const logs = getState().logs.filter((l) => logIds.includes(l.id));
  if (!logs.length || logs.length !== logIds.length || !logs.every(isEmptyStart)) return false;
  await write([{ store: 'logs', del: logIds }]);
  return true;
}

export async function saveLog(log: SessionLog) {
  await put('logs', { ...log, updatedAt: new Date().toISOString() });
}

/** Hérité v1.0 — n'est plus utilisé pour la durée d'entraînement. */
export function stopwatchMs(log: SessionLog, now = Date.now()): number {
  if (!log.stopwatch) return 0;
  return log.stopwatch.accumulatedMs + (log.stopwatch.startedAt ? now - log.stopwatch.startedAt : 0);
}

export function suggestFinalStatus(log: SessionLog): 'completed' | 'modified' {
  const replaced = log.exercises.some((e) => e.replaced || e.skipped);
  const allSets = log.exercises.flatMap((e) => e.sets.filter((s) => !s.added));
  const done = allSets.filter((s) => s.done).length;
  const added = log.exercises.some((e) => e.sets.some((s) => s.added));
  if (replaced || added || (allSets.length && done < allSets.length)) return 'modified';
  return 'completed';
}

export function e1rm(load?: number, reps?: number): number | undefined {
  if (!load || !reps || reps < 1) return undefined;
  if (reps === 1) return load;
  if (reps > 12) return undefined; // Epley peu fiable au-delà
  return Math.round(load * (1 + reps / 30) * 10) / 10;
}

export async function skipSession(version: ProgramVersion, sessionId: string, reason: string, isDemo = false) {
  const log = startLog(version, sessionId);
  log.status = 'skipped';
  log.skipReason = reason || undefined;
  log.finishedAt = new Date().toISOString();
  log.exercises = log.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) }));
  if (isDemo) log.isDemo = true;
  await saveLog(log);
}
