/**
 * 1.1.5 (RC4) — Entraînements supplémentaires.
 *
 * Un entraînement supplémentaire est un SessionLog avec `kind: 'extra'`. Il ne dépend d'aucune séance prescrite :
 * - sessionId unique « extra-… » (jamais présent dans un programme) ;
 * - programId = '' (aucun lien de programmation, n'est jamais supprimé avec un programme) ;
 * - plannedSnapshot = définition saisie par l'utilisatrice (peut être vide en saisie rapide) ;
 * - context = programme actif à la date (analyse seulement, jamais l'adhérence).
 *
 * Il est compté dans les volumes, durées, charges, progression, tendances et Readiness (calculs par date),
 * et exclu du numérateur comme du dénominateur de l'adhérence prescrite.
 */
import type { ActivityType, Block, Exercise, PostWorkout, Session, SessionLog } from '../types';
import { ACTIVITY_TYPES } from '../types';
import { getState, write } from '../db';
import { addDays, todayISO, uid } from './dates';
import { activeContent, allWeeks, findSession, isWithinProgram, currentWeekNumber } from './program';
import { buildExerciseResult } from './workout';

export const isExtra = (l: Pick<SessionLog, 'kind'>): boolean => l.kind === 'extra';
export const activityLabel = (t?: ActivityType): string => ACTIVITY_TYPES.find((a) => a.id === t)?.label || 'Autre';
export const activityCategory = (t?: ActivityType) => ACTIVITY_TYPES.find((a) => a.id === t)?.category || 'other';

/** Entraînements supplémentaires d'une période (bornes incluses), triés par date puis création. */
export function extrasInRange(start: string, end: string): SessionLog[] {
  return getState().logs.filter((l) => isExtra(l) && l.date >= start && l.date <= end)
    .sort((a, b) => (a.date + a.startedAt).localeCompare(b.date + b.startedAt));
}
export const extrasOn = (date: string) => extrasInRange(date, date);

/** Contexte d'analyse : programme actif si la date tombe dans ses semaines. */
export function contextFor(date: string): SessionLog['context'] {
  const ver = activeContent();
  if (!ver || isWithinProgram(ver.content, date) !== 'during') return undefined;
  return { programId: ver.programId, programVersion: ver.version, weekNumber: currentWeekNumber(ver.content, date) };
}

const cleanPost = (p: Partial<PostWorkout>): PostWorkout | undefined => {
  const o: any = {};
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)) o[k] = v;
  return Object.keys(o).length ? o : undefined;
};

function baseLog(name: string, date: string, activityType: ActivityType, mode: SessionLog['entryMode'], snapshot: Session): SessionLog {
  const now = new Date().toISOString();
  return {
    id: uid('log'), sessionId: snapshot.id, programId: '', programVersion: 0, weekNumber: 0,
    date, status: 'in_progress', plannedSnapshot: snapshot, exercises: [], blocks: [],
    startedAt: now, updatedAt: now, kind: 'extra', activityType, entryMode: mode, context: contextFor(date),
  };
}

export function emptyExtraSession(name = '', activityType: ActivityType = 'other'): Session {
  const id = uid('extra');
  return { id, name, type: activityLabel(activityType), blocks: [] };
}

export interface QuickInput { name: string; date: string; activityType: ActivityType; durationMin?: number; rpe?: number; comment?: string }

/** A. Saisie rapide : séance terminée, valeurs manquantes laissées absentes (jamais 0 ni estimées). */
export async function createQuickExtra(q: QuickInput): Promise<SessionLog> {
  const s = emptyExtraSession(q.name.trim() || activityLabel(q.activityType), q.activityType);
  const log = baseLog(s.name, q.date, q.activityType, 'quick', s);
  log.status = 'completed';
  log.post = cleanPost({ durationMin: q.durationMin, rpe: q.rpe, comment: q.comment?.trim() });
  log.finishedAt = new Date().toISOString();
  await write([{ store: 'logs', put: [log] }]);
  return log;
}

/** Mise à jour d'une saisie rapide (ou des champs rapides de n'importe quel supplémentaire). */
export async function updateQuickExtra(log: SessionLog, q: QuickInput): Promise<SessionLog> {
  const name = q.name.trim() || activityLabel(q.activityType);
  const post = cleanPost({ ...(log.post || {}), durationMin: q.durationMin, rpe: q.rpe, comment: q.comment?.trim() || undefined });
  const next: SessionLog = {
    ...log, date: q.date, activityType: q.activityType, plannedSnapshot: { ...log.plannedSnapshot, name, type: activityLabel(q.activityType) },
    post, context: contextFor(q.date), updatedAt: new Date().toISOString(),
  };
  if (!post) delete next.post;
  await write([{ store: 'logs', put: [next] }]);
  return next;
}

/** B/C. Carnet détaillé : crée un enregistrement « en cours » à partir de la définition saisie. */
export async function startDetailedExtra(session: Session, date: string, activityType: ActivityType, mode: 'detailed' | 'duplicate', from?: SessionLog['duplicatedFrom']): Promise<SessionLog> {
  const snap: Session = JSON.parse(JSON.stringify({ ...session, name: session.name.trim() || activityLabel(activityType), type: activityLabel(activityType) }));
  delete snap.date; delete snap.day;
  const log = baseLog(snap.name, date, activityType, mode, snap);
  log.exercises = snap.blocks.flatMap((b) => b.exercises).map((e) => { const r = buildExerciseResult(e, log.id); delete (r as any).prefillFrom; return r; });
  log.blocks = snap.blocks.map((b) => ({ blockId: b.id }));
  if (from) log.duplicatedFrom = from;
  await write([{ store: 'logs', put: [log] }]);
  return log;
}

/** Modification du contenu d'un supplémentaire déjà enregistré : conserve les résultats existants. */
export async function applySnapshotEdit(log: SessionLog, session: Session, date: string, activityType: ActivityType): Promise<SessionLog> {
  const snap: Session = JSON.parse(JSON.stringify({ ...session, id: log.sessionId, name: session.name.trim() || activityLabel(activityType), type: activityLabel(activityType) }));
  delete snap.date; delete snap.day;
  const exs = snap.blocks.flatMap((b) => b.exercises);
  const exercises = exs.map((e) => {
    const old = log.exercises.find((r) => r.exerciseId === e.id);
    if (!old) { const r = buildExerciseResult(e, log.id); delete (r as any).prefillFrom; return r; }
    const sets = e.sets.map((ps) => old.sets.find((x) => x.setId === ps.id) || { setId: ps.id, done: false, reps: typeof ps.reps === 'number' ? ps.reps : undefined, load: ps.load, distanceM: ps.distanceM, durationSec: ps.durationSec });
    const added = old.sets.filter((x) => x.added);
    return { ...old, plannedName: e.name, actualName: old.replaced ? old.actualName : e.name, sets: [...sets, ...added] };
  });
  const blocks = snap.blocks.map((b) => log.blocks.find((x) => x.blockId === b.id) || { blockId: b.id });
  const next: SessionLog = { ...log, plannedSnapshot: snap, exercises, blocks, date, activityType, context: contextFor(date), updatedAt: new Date().toISOString() };
  await write([{ store: 'logs', put: [next] }]);
  return next;
}

/** Copie indépendante d'une séance : nouveaux identifiants partout, aucun résultat copié. */
export function cloneSessionFresh(src: Session): Session {
  const sid = uid('extra');
  const s: Session = JSON.parse(JSON.stringify(src));
  s.id = sid; delete s.date; delete s.day;
  s.blocks = s.blocks.map((b: Block, bi: number) => {
    const bid = `${sid}-b${bi + 1}`;
    return { ...b, id: bid, exercises: b.exercises.map((e: Exercise, ei: number) => { const eid = `${bid}-e${ei + 1}`; return { ...e, id: eid, sets: e.sets.map((st, si) => ({ ...st, id: `${eid}-s${si + 1}` })) }; }) };
  });
  return s;
}

/** Sources proposées pour la duplication : séances du programme actif et séances déjà enregistrées. */
export function duplicateSources(): { programmed: { session: Session; date?: string; weekNumber: number }[]; history: SessionLog[] } {
  const ver = activeContent();
  const programmed = ver ? allWeeks(ver.content).flatMap((w) => w.sessions.map((s) => ({ session: s, date: s.date, weekNumber: w.number }))) : [];
  const history = getState().logs.filter((l) => l.status !== 'skipped' && l.plannedSnapshot?.blocks?.length)
    .sort((a, b) => (b.date + b.updatedAt).localeCompare(a.date + a.updatedAt)).slice(0, 40);
  return { programmed, history };
}

export function sourceSession(fromSessionId?: string, fromLogId?: string): { session: Session; from: NonNullable<SessionLog['duplicatedFrom']> } | undefined {
  if (fromLogId) {
    const l = getState().logs.find((x) => x.id === fromLogId);
    if (!l) return undefined;
    return { session: cloneSessionFresh(l.plannedSnapshot), from: { logId: l.id, sessionId: l.sessionId, programId: l.programId || undefined, name: l.plannedSnapshot.name } };
  }
  if (fromSessionId) {
    const ver = activeContent();
    const f = ver ? findSession(ver.content, fromSessionId) : undefined;
    if (!f || !ver) return undefined;
    return { session: cloneSessionFresh(f.session), from: { sessionId: f.session.id, programId: ver.programId, name: f.session.name } };
  }
  return undefined;
}

/** Devine un type d'activité à partir d'une séance (duplication). */
export function guessActivity(s: Session): ActivityType {
  const t = `${s.name} ${s.type || ''}`.toLowerCase();
  if (/hyrox/.test(t)) return 'hyrox';
  if (/crossfit|wod|metcon/.test(t)) return 'crossfit';
  if (/course|run|footing|endurance/.test(t)) return 'run';
  if (/halt|olymp|snatch|clean/.test(t)) return 'olympic';
  if (/strength|force|muscu/.test(t)) return 'strength';
  if (/gym/.test(t)) return 'gymnastics';
  if (/v[ée]lo|bike/.test(t)) return 'bike';
  if (/rameur|row/.test(t)) return 'row';
  if (/ski/.test(t)) return 'ski';
  if (/nata|swim/.test(t)) return 'swim';
  if (/marche|walk/.test(t)) return 'walk';
  return 'other';
}

/* ------------------------------ Statistiques ------------------------------ */

export const isRealizedLog = (l: SessionLog) => l.status === 'completed' || l.status === 'modified' || (l.status === 'in_progress' && !!l.post);
export const loadOf = (l: SessionLog): number | null => (typeof l.post?.durationMin === 'number' && typeof l.post?.rpe === 'number' ? l.post.durationMin * l.post.rpe : null);

export interface ExtraSummary { count: number; inProgress: number; durationMin: number | null; durationKnown: number; load: number | null; loadKnown: number }
export function summarizeExtras(start: string, end: string): ExtraSummary {
  const all = extrasInRange(start, end);
  const done = all.filter(isRealizedLog);
  const d = done.map((l) => l.post?.durationMin).filter((x): x is number => typeof x === 'number');
  const ld = done.map(loadOf).filter((x): x is number => x !== null);
  return {
    count: done.length, inProgress: all.filter((l) => l.status === 'in_progress' && !l.post).length,
    durationMin: d.length ? d.reduce((a, b) => a + b, 0) : null, durationKnown: d.length,
    load: ld.length ? ld.reduce((a, b) => a + b, 0) : null, loadKnown: ld.length,
  };
}

/** Statistiques par type d'activité (programmé = « Séances programmées ») sur une période. */
export function statsByType(from: string, to: string): { key: string; label: string; sessions: number; durationMin: number | null; durationKnown: number }[] {
  const m = new Map<string, { label: string; sessions: number; d: number[] }>();
  for (const l of getState().logs.filter((x) => x.date >= from && x.date <= to && isRealizedLog(x))) {
    const key = isExtra(l) ? l.activityType || 'other' : 'programmed';
    const label = isExtra(l) ? activityLabel(l.activityType) : 'Séances programmées';
    const cur = m.get(key) || { label, sessions: 0, d: [] };
    cur.sessions++; if (typeof l.post?.durationMin === 'number') cur.d.push(l.post.durationMin);
    m.set(key, cur);
  }
  return [...m].map(([key, v]) => ({ key, label: v.label, sessions: v.sessions, durationMin: v.d.length ? v.d.reduce((a, b) => a + b, 0) : null, durationKnown: v.d.length }))
    .sort((a, b) => b.sessions - a.sessions);
}

export const last28 = (date = todayISO()) => ({ from: addDays(date, -27), to: date });
