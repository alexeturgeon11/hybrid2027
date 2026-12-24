import { READINESS_VERSION } from './readiness';
import type {
  ChangeReason, ProgramContent, ProgramRecord, ProgramVersion, Session, SessionLog, SessionStatus, VersionSource, Week,
} from '../types';
import { getState, write, saveSettings } from '../db';
import { addDays, diffDays, mondayOf, todayISO } from './dates';

export function activeProgram(): ProgramRecord | undefined {
  const s = getState();
  return s.programs.find((p) => p.id === s.settings.activeProgramId) || s.programs[0];
}

export function versionsOf(programId: string): ProgramVersion[] {
  return getState().versions.filter((v) => v.programId === programId).sort((a, b) => a.version - b.version);
}

export function activeContent(p?: ProgramRecord): ProgramVersion | undefined {
  const prog = p || activeProgram();
  if (!prog) return undefined;
  return getState().versions.find((v) => v.programId === prog.id && v.version === prog.activeVersion)
    || versionsOf(prog.id).slice(-1)[0];
}

export function allWeeks(c: ProgramContent): (Week & { phaseName: string; phaseId: string })[] {
  return c.phases.flatMap((p) => p.weeks.map((w) => ({ ...w, phaseName: p.name, phaseId: p.id }))).sort((a, b) => a.number - b.number);
}

export function weekStart(c: ProgramContent, n: number): string {
  return addDays(mondayOf(c.startDate), (n - 1) * 7);
}

/** Semaine du programme contenant `date` (bornée au programme). */
export function currentWeekNumber(c: ProgramContent, date = todayISO()): number {
  const weeks = allWeeks(c);
  if (!weeks.length) return 1;
  const n = Math.floor(diffDays(date, mondayOf(c.startDate)) / 7) + 1;
  const min = weeks[0].number, max = weeks[weeks.length - 1].number;
  return Math.max(min, Math.min(max, n));
}

export function isWithinProgram(c: ProgramContent, date = todayISO()): 'before' | 'during' | 'after' {
  const weeks = allWeeks(c);
  const start = mondayOf(c.startDate);
  const end = addDays(start, (weeks[weeks.length - 1]?.number || 1) * 7 - 1);
  if (date < start) return 'before';
  if (date > end) return 'after';
  return 'during';
}

export function findSession(c: ProgramContent, sessionId: string): { session: Session; week: Week; phaseName: string } | undefined {
  for (const p of c.phases) for (const w of p.weeks) {
    const s = w.sessions.find((x) => x.id === sessionId);
    if (s) return { session: s, week: w, phaseName: p.name };
  }
  return undefined;
}

export function sessionDate(c: ProgramContent, w: Week, s: Session): string {
  return s.date || addDays(weekStart(c, w.number), (s.day || 1) - 1);
}

/** Dernier log (le plus récent) d'une séance planifiée. */
export function logFor(sessionId: string, programId?: string): SessionLog | undefined {
  return getState().logs
    .filter((l) => l.sessionId === sessionId && (!programId || l.programId === programId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

export function statusOf(sessionId: string, programId?: string): SessionStatus {
  return logFor(sessionId, programId)?.status || 'upcoming';
}

/* ------------------------------ Création / versions ------------------------------ */

export async function createProgramFromContent(content: ProgramContent, source: VersionSource, reason: string, opts: { isDemo?: boolean; createdAt?: string } = {}): Promise<ProgramRecord> {
  const now = opts.createdAt || new Date().toISOString();
  const rec: ProgramRecord = { id: content.id, name: content.name, createdAt: now, updatedAt: now, activeVersion: 1, isDemo: opts.isDemo };
  const ver: ProgramVersion = { id: `${content.id}@v1`, programId: content.id, version: 1, createdAt: now, source, reason, content };
  await write([{ store: 'programs', put: [rec] }, { store: 'versions', put: [ver] }]);
  await saveSettings({ activeProgramId: rec.id });
  return rec;
}

/**
 * Séances verrouillées : déjà commencées, complétées, modifiées ou sautées.
 * Une nouvelle version ne peut jamais les modifier.
 */
export function lockedSessionIds(programId: string): Set<string> {
  return new Set(getState().logs.filter((l) => l.programId === programId).map((l) => l.sessionId));
}

/** Même contenu, quel que soit l'ordre des champs (un champ absent équivaut à undefined). */
export function sameContent(a: unknown, b: unknown): boolean {
  const canon = (x: any): any => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => [k, canon(x[k])])) : x);
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
}

/**
 * Applique le verrouillage : toute séance verrouillée de la nouvelle version est
 * remplacée par sa définition dans la version actuelle. Renvoie les séances protégées.
 */
export function protectLocked(prev: ProgramContent, next: ProgramContent, programId: string): string[] {
  const locked = lockedSessionIds(programId);
  const protectedIds: string[] = [];
  for (const ph of next.phases) for (const w of ph.weeks) {
    w.sessions = w.sessions.map((s) => {
      if (!locked.has(s.id)) return s;
      const old = findSession(prev, s.id)?.session;
      if (old && !sameContent(old, s)) { protectedIds.push(s.id); return old; }
      return s;
    });
    // Séances verrouillées supprimées par la nouvelle version : on les réintègre
    const prevWeek = allWeeks(prev).find((x) => x.number === w.number);
    prevWeek?.sessions.forEach((os) => {
      if (locked.has(os.id) && !w.sessions.some((s) => s.id === os.id)) { w.sessions.push(os); protectedIds.push(os.id); }
    });
    w.sessions.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }
  return Array.from(new Set(protectedIds));
}

export async function addVersion(programId: string, content: ProgramContent, source: VersionSource, reason: string, changeLog?: ChangeReason[], opts: { coalesceManual?: boolean } = {}): Promise<ProgramVersion> {
  const s = getState();
  const prog = s.programs.find((p) => p.id === programId);
  if (!prog) throw new Error('Programme introuvable');
  const versions = versionsOf(programId);
  const last = versions[versions.length - 1];
  const now = new Date().toISOString();
  // Regroupe les modifications manuelles d'une même journée en une seule version
  if (opts.coalesceManual && last && last.source === 'manual' && last.createdAt.slice(0, 10) === now.slice(0, 10) && prog.activeVersion === last.version) {
    const upd: ProgramVersion = { ...last, content, createdAt: now };
    await write([{ store: 'versions', put: [upd] }, { store: 'programs', put: [{ ...prog, name: content.name, updatedAt: now }] }]);
    return upd;
  }
  const n = (last?.version || 0) + 1;
  const ver: ProgramVersion = { id: `${programId}@v${n}`, programId, version: n, createdAt: now, source, reason, changeLog, content };
  await write([
    { store: 'versions', put: [ver] },
    { store: 'programs', put: [{ ...prog, name: content.name, activeVersion: n, updatedAt: now }] },
  ]);
  return ver;
}

export async function deleteProgram(programId: string, alsoLogs: boolean) {
  const s = getState();
  await write([
    { store: 'programs', del: [programId] },
    { store: 'versions', del: s.versions.filter((v) => v.programId === programId).map((v) => v.id) },
    ...(alsoLogs ? [{ store: 'logs' as const, del: s.logs.filter((l) => l.programId === programId).map((l) => l.id) }] : []),
    { store: 'reviews', del: alsoLogs ? s.reviews.filter((r) => r.programId === programId).map((r) => r.id) : [] },
  ]);
  if (s.settings.activeProgramId === programId) await saveSettings({ activeProgramId: getState().programs[0]?.id });
}

export async function deleteDemoData() {
  const s = getState();
  const demoProgIds = s.programs.filter((p) => p.isDemo).map((p) => p.id);
  await write([
    { store: 'programs', del: demoProgIds },
    { store: 'versions', del: s.versions.filter((v) => demoProgIds.includes(v.programId)).map((v) => v.id) },
    { store: 'logs', del: s.logs.filter((l) => l.isDemo || demoProgIds.includes(l.programId)).map((l) => l.id) },
    { store: 'recovery', del: s.recovery.filter((r) => r.isDemo).map((r) => r.date) },
    { store: 'bodycomp', del: s.bodycomp.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'references', del: s.references.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'reviews', del: s.reviews.filter((r) => r.isDemo || demoProgIds.includes(r.programId)).map((r) => r.id) },
    { store: 'recoveryLogs', del: s.recoveryLogs.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'symptomEpisodes', del: s.symptomEpisodes.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'symptomObservations', del: s.symptomObservations.filter((r) => r.isDemo).map((r) => r.id) },
    // RC1 : soins, réhabilitation, restrictions fictifs ; scores Readiness de la version courante (recalculés sur les données personnelles)
    { store: 'careVisits', del: s.careVisits.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'rehabPrescriptions', del: s.rehabPrescriptions.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'rehabVersions', del: s.rehabVersions.filter((r) => r.isDemo || s.rehabPrescriptions.some((p) => p.isDemo && p.id === r.prescriptionId)).map((r) => r.id) },
    { store: 'rehabCompletions', del: s.rehabCompletions.filter((r) => r.isDemo || s.rehabPrescriptions.some((p) => p.isDemo && p.id === r.prescriptionId)).map((r) => r.id) },
    { store: 'restrictions', del: s.restrictions.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'readiness', del: s.readiness.filter((r) => r.algorithmVersion === READINESS_VERSION).map((r) => r.date) },
    // V1.2.0 : menu de démonstration et ses repas prévus (les menus personnels ne sont jamais touchés)
    { store: 'nutritionPlans', del: s.nutritionPlans.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'nutritionLogs', del: s.nutritionLogs.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'mealPreps', del: s.mealPreps.filter((r) => r.isDemo).map((r) => r.id) },
    { store: 'foodPhotos', del: s.foodPhotos.filter((p) => p.isDemo || s.nutritionLogs.some((l) => l.isDemo && l.id === p.logId)).map((p) => p.id) },
    { store: 'nutritionMeals', del: s.nutritionMeals.filter((r) => r.isDemo || s.nutritionPlans.some((p) => p.isDemo && p.id === r.planRecordId)).map((r) => r.id) },
  ]);
  if (demoProgIds.includes(s.settings.activeProgramId || '')) await saveSettings({ activeProgramId: getState().programs[0]?.id });
}

export function hasDemoData(): boolean {
  const s = getState();
  return s.programs.some((p) => p.isDemo) || s.mealPreps.some((p) => p.isDemo) || s.logs.some((l) => l.isDemo) || s.recovery.some((r) => r.isDemo) || s.bodycomp.some((b) => b.isDemo) || s.recoveryLogs.some((r) => r.isDemo) || s.symptomEpisodes.some((r) => r.isDemo) || s.careVisits.some((r) => r.isDemo) || s.rehabPrescriptions.some((r) => r.isDemo) || s.restrictions.some((r) => r.isDemo) || s.nutritionPlans.some((r) => r.isDemo) || s.nutritionLogs.some((r) => r.isDemo);
}

export function cloneContent(c: ProgramContent): ProgramContent {
  return JSON.parse(JSON.stringify(c));
}
