/**
 * Import des ajustements du coach IA (format hybrid2027.adjustment v1.0)
 * + calcul du comparatif version actuelle / version proposée.
 */
import type { ChangeReason, Exercise, ProgramContent, Session, Week } from '../types';
import { allWeeks, cloneContent, lockedSessionIds, findSession, protectLocked, sameContent } from './program';
import { isEmptyStart } from './workout';
import { getState } from '../db';
import { newCtx, normalizeWeek, validateProgram } from './importProgram';
import { mondayOf } from './dates';

export interface AdjustmentParse {
  ok: boolean;
  errors: string[];
  warnings: string[];
  proposed?: ProgramContent;
  summary?: string;
  changes: ChangeReason[];
  basedOnVersion?: number;
}

export function parseAdjustment(data: any, current: ProgramContent, currentVersion: number): AdjustmentParse {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!data || typeof data !== 'object') return { ok: false, errors: ['Contenu JSON vide ou invalide.'], warnings, changes: [] };

  const changes: ChangeReason[] = Array.isArray(data.changes)
    ? data.changes.map((c: any) => ({ target: c?.target ? String(c.target) : undefined, change: String(c?.change ?? c?.description ?? ''), reason: c?.reason ? String(c.reason) : undefined })).filter((c: ChangeReason) => c.change)
    : [];
  const summary = typeof data.summary === 'string' ? data.summary : undefined;
  const basedOnVersion = typeof data.basedOnVersion === 'number' ? data.basedOnVersion : undefined;

  // Réponse destinée à un autre import : on oriente, rien n'est modifié
  if (data.format === 'hybrid2027.nutritionPlan') return { ok: false, errors: ['Ce fichier est un menu (hybrid2027.nutritionPlan). Importez-le depuis Coaching › « Importer mon menu de la semaine ».'], warnings, changes: [] };
  if (data.format === 'hybrid2027.foodAnalysisResult') return { ok: false, errors: ['Ce fichier est une réponse d’analyse de repas (hybrid2027.foodAnalysisResult). Importez-le depuis Nutrition › Analyses.'], warnings, changes: [] };
  if (data.format === 'hybrid2027.weeklyReport') return { ok: false, errors: ['Ce fichier est un bilan (hybrid2027.weeklyReport), pas une réponse du coach.'], warnings, changes: [] };

  // Cas 1 : programme complet
  if (data.format === 'hybrid2027.program' || (data.program && !data.weeks)) {
    const v = validateProgram(data);
    if (!v.ok || !v.content) return { ok: false, errors: v.errors, warnings: v.warnings, changes };
    if (v.content.id !== current.id) warnings.push(`L'identifiant du programme (« ${v.content.id} ») diffère du programme actif (« ${current.id} »). Il sera appliqué comme nouvelle version du programme actif.`);
    v.content.id = current.id;
    return { ok: true, errors: [], warnings: [...warnings, ...v.warnings], proposed: v.content, summary, changes, basedOnVersion };
  }

  // Cas 2 : ajustement partiel
  if (data.format && data.format !== 'hybrid2027.adjustment') warnings.push(`Format déclaré « ${data.format} » (attendu : hybrid2027.adjustment).`);
  if (data.programId && data.programId !== current.id) warnings.push(`programId « ${data.programId} » ≠ programme actif « ${current.id} ». Vérifiez qu'il s'agit du bon programme.`);
  if (basedOnVersion !== undefined && basedOnVersion !== currentVersion) warnings.push(`Ajustement préparé pour la version ${basedOnVersion}, version actuelle : ${currentVersion}.`);
  if (!Array.isArray(data.weeks) || !data.weeks.length) {
    if (!data.programUpdates) errors.push('Aucune semaine (« weeks ») ni mise à jour du programme (« programUpdates ») dans l’ajustement.');
  }
  if (!changes.length) warnings.push('Aucune raison de modification (« changes ») fournie par le coach.');

  const proposed = cloneContent(current);
  const ctx = newCtx();
  const noSessions = new Set<number>();
  const startMonday = mondayOf(current.startDate);
  for (const raw of (Array.isArray(data.weeks) ? data.weeks : [])) {
    const n = Number(raw?.number);
    if (!n || n < 1) { errors.push('Chaque semaine doit avoir un « number » (numéro de semaine dans le programme).'); continue; }
    ctx.seen.clear();
    const w = normalizeWeek(raw, n, startMonday, ctx);
    let placed = false;
    for (const ph of proposed.phases) {
      const i = ph.weeks.findIndex((x) => x.number === n);
      if (i >= 0) {
        if (!raw.id) w.id = ph.weeks[i].id; // conserve l'id stable de la semaine
        // Séances absentes de la réponse : conservées ; seule une liste vide explicite les retire
        if (raw.sessions === undefined || raw.sessions === null) { w.sessions = ph.weeks[i].sessions; noSessions.add(n); }
        // Ajustement partiel : une métadonnée absente de la réponse est conservée (null, '' ou false l'efface)
        for (const k of ['label', 'notes', 'isDeload'] as const) if (raw[k] === undefined && ph.weeks[i][k] !== undefined) (w as any)[k] = ph.weeks[i][k];
        ph.weeks[i] = w; placed = true; break;
      }
    }
    if (!placed) {
      const target = proposed.phases.find((p) => p.id === raw.phaseId) || proposed.phases[proposed.phases.length - 1];
      target.weeks.push(w); target.weeks.sort((a, b) => a.number - b.number);
      warnings.push(`Semaine ${n} ajoutée au programme (phase « ${target.name} »).`);
    }
  }
  errors.push(...ctx.errors);
  warnings.push(...ctx.warnings.filter((w) => !/identifiant\(s\) manquant/.test(w) && ![...noSessions].some((n) => w === `Semaine ${n} : aucune séance.`)));
  noSessions.forEach((n) => warnings.push(`Semaine ${n} : liste des séances absente de la réponse, séances actuelles conservées.`));
  if (ctx.generatedIds) warnings.push(`${ctx.generatedIds} identifiant(s) absent(s) dans l’ajustement : générés automatiquement.`);

  const pu = data.programUpdates;
  if (pu && typeof pu === 'object') {
    if (typeof pu.name === 'string') proposed.name = pu.name;
    if (Array.isArray(pu.goals)) proposed.goals = pu.goals.map(String);
    if (typeof pu.generalInstructions === 'string') proposed.generalInstructions = pu.generalInstructions;
    if (Array.isArray(pu.progressionCriteria)) proposed.progressionCriteria = pu.progressionCriteria.map(String);
    if (Array.isArray(pu.deloadWeeks)) proposed.deloadWeeks = pu.deloadWeeks.map(Number);
  }
  // Vérifie l'unicité globale des identifiants
  const ids = new Map<string, number>();
  for (const w of allWeeks(proposed)) for (const s of w.sessions) {
    ids.set(s.id, (ids.get(s.id) || 0) + 1);
  }
  ids.forEach((count, id) => { if (count > 1) errors.push(`Identifiant de séance en double après application : « ${id} ».`); });

  return { ok: errors.length === 0, errors, warnings: Array.from(new Set(warnings)), proposed, summary, changes, basedOnVersion };
}

/* ------------------------------ Comparatif ------------------------------ */

export interface ExerciseChange { name: string; from?: string; to?: string }
export interface SessionDiff {
  id: string; name: string; date?: string;
  status: 'added' | 'removed' | 'changed' | 'unchanged' | 'locked';
  exAdded: string[]; exRemoved: string[];
  loadChanges: ExerciseChange[]; volumeChanges: ExerciseChange[]; other: string[];
}
export interface WeekDiff { number: number; status: 'new' | 'removed' | 'changed' | 'unchanged'; sessions: SessionDiff[]; meta: string[] }
export interface ProgramDiff { weeks: WeekDiff[]; programChanges: string[]; totals: { added: number; removed: number; loads: number; volumes: number; sessionsChanged: number } }

const exKey = (e: Exercise) => e.id;
function topLoad(e: Exercise): number | undefined {
  const l = e.sets.map((s) => s.load).filter((x): x is number => typeof x === 'number');
  return l.length ? Math.max(...l) : undefined;
}
function loadDesc(e: Exercise): string {
  const t = topLoad(e);
  if (t !== undefined) return `${t} kg`;
  return e.sets.find((s) => s.loadText)?.loadText || '—';
}
function volumeDesc(e: Exercise): string {
  const s0 = e.sets[0] || {} as any;
  const reps = e.sets.map((s) => s.reps).filter((r) => r !== undefined);
  const uniform = reps.every((r) => String(r) === String(reps[0]));
  let main = `${e.sets.length} × ${uniform ? (reps[0] ?? '') : reps.join('/')}`;
  if (s0.distanceM) main += ` ${s0.distanceM} m`;
  if (s0.durationSec) main += ` ${Math.round(s0.durationSec / 60 * 10) / 10} min`;
  return main.replace(/ × $/, ' série(s)');
}
function exercises(s: Session): Exercise[] { return s.blocks.flatMap((b) => b.exercises); }

function diffSession(a: Session | undefined, b: Session | undefined, locked: Set<string>): SessionDiff {
  const base = b || a!;
  const d: SessionDiff = { id: base.id, name: base.name, date: base.date, status: 'unchanged', exAdded: [], exRemoved: [], loadChanges: [], volumeChanges: [], other: [] };
  if (!a) { d.status = 'added'; d.exAdded = exercises(b!).map((e) => e.name); return d; }
  if (!b) { d.status = locked.has(a.id) ? 'locked' : 'removed'; d.exRemoved = exercises(a).map((e) => e.name); return d; }
  if (sameContent(a, b)) return d;
  if (locked.has(a.id)) { d.status = 'locked'; return d; }
  d.status = 'changed';
  const ea = new Map(exercises(a).map((e) => [exKey(e), e]));
  const eb = new Map(exercises(b).map((e) => [exKey(e), e]));
  eb.forEach((e, k) => { if (!ea.has(k)) d.exAdded.push(e.name); });
  ea.forEach((e, k) => { if (!eb.has(k)) d.exRemoved.push(e.name); });
  eb.forEach((e, k) => {
    const o = ea.get(k); if (!o) return;
    if (o.name !== e.name) d.other.push(`${o.name} remplacé par ${e.name}`);
    if (loadDesc(o) !== loadDesc(e)) d.loadChanges.push({ name: e.name, from: loadDesc(o), to: loadDesc(e) });
    if (volumeDesc(o) !== volumeDesc(e)) d.volumeChanges.push({ name: e.name, from: volumeDesc(o), to: volumeDesc(e) });
    else if (JSON.stringify(o) !== JSON.stringify(e) && loadDesc(o) === loadDesc(e) && o.name === e.name) d.other.push(`${e.name} : détails modifiés (repos, RPE, notes…)`);
  });
  if (a.date !== b.date) d.other.push(`Date : ${a.date} → ${b.date}`);
  if (a.name !== b.name) d.other.push(`Nom : ${a.name} → ${b.name}`);
  if (a.targetRPE !== b.targetRPE) d.other.push(`RPE cible : ${a.targetRPE ?? '—'} → ${b.targetRPE ?? '—'}`);
  if (a.estimatedDurationMin !== b.estimatedDurationMin) d.other.push(`Durée estimée : ${a.estimatedDurationMin ?? '—'} → ${b.estimatedDurationMin ?? '—'} min`);
  if (!d.exAdded.length && !d.exRemoved.length && !d.loadChanges.length && !d.volumeChanges.length && !d.other.length) d.other.push('Modifications mineures (structure, consignes, échauffement…)');
  return d;
}

/** Différences propres à la semaine, hors séances. */
function weekMeta(a: Week, b: Week): string[] {
  const t = (x?: string) => (x ? `« ${x} »` : 'aucun');
  const out: string[] = [];
  if ((a.label || '') !== (b.label || '')) out.push(`Titre : ${t(a.label)} → ${t(b.label)}`);
  if (!!a.isDeload !== !!b.isDeload) out.push(b.isDeload ? 'Devient une semaine de récupération' : 'N’est plus une semaine de récupération');
  if ((a.notes || '') !== (b.notes || '')) out.push(b.notes ? `Note : « ${b.notes} »` : 'Note retirée');
  if (a.id !== b.id) out.push(`Identifiant : ${a.id} → ${b.id}`);
  return out;
}

export function diffPrograms(cur: ProgramContent, next: ProgramContent, programId: string): ProgramDiff {
  const locked = lockedSessionIds(programId);
  const wa = new Map(allWeeks(cur).map((w) => [w.number, w as Week]));
  const wb = new Map(allWeeks(next).map((w) => [w.number, w as Week]));
  const numbers = Array.from(new Set([...wa.keys(), ...wb.keys()])).sort((x, y) => x - y);
  const weeks: WeekDiff[] = [];
  for (const n of numbers) {
    const a = wa.get(n), b = wb.get(n);
    if (!a) { weeks.push({ number: n, status: 'new', meta: [], sessions: b!.sessions.map((s) => diffSession(undefined, s, locked)) }); continue; }
    if (!b) { weeks.push({ number: n, status: 'removed', meta: [], sessions: a.sessions.map((s) => diffSession(s, undefined, locked)) }); continue; }
    const ids = Array.from(new Set([...a.sessions.map((s) => s.id), ...b.sessions.map((s) => s.id)]));
    const sessions = ids.map((id) => diffSession(a.sessions.find((s) => s.id === id), b.sessions.find((s) => s.id === id), locked));
    const meta = weekMeta(a, b);
    weeks.push({ number: n, status: !meta.length && sessions.every((s) => s.status === 'unchanged') ? 'unchanged' : 'changed', sessions, meta });
  }
  const programChanges: string[] = [];
  if (cur.name !== next.name) programChanges.push(`Nom : ${cur.name} → ${next.name}`);
  if (JSON.stringify(cur.goals) !== JSON.stringify(next.goals)) programChanges.push('Objectifs modifiés');
  if ((cur.generalInstructions || '') !== (next.generalInstructions || '')) programChanges.push('Instructions générales modifiées');
  if (JSON.stringify(cur.progressionCriteria || []) !== JSON.stringify(next.progressionCriteria || [])) programChanges.push('Critères de progression modifiés');
  if (cur.startDate !== next.startDate) programChanges.push(`Date de début : ${cur.startDate} → ${next.startDate}`);
  if (!sameContent(cur.deloadWeeks || [], next.deloadWeeks || [])) programChanges.push(`Semaines de récupération : ${(cur.deloadWeeks || []).join(', ') || 'aucune'} → ${(next.deloadWeeks || []).join(', ') || 'aucune'}`);
  if (!programChanges.length && weeks.every((w) => w.status === 'unchanged') && !sameContent(cur, next)) programChanges.push('Autres détails du programme modifiés (phases, dates…)');
  const all = weeks.flatMap((w) => w.sessions);
  return {
    weeks, programChanges,
    totals: {
      added: all.reduce((a, s) => a + s.exAdded.length, 0),
      removed: all.reduce((a, s) => a + s.exRemoved.length, 0),
      loads: all.reduce((a, s) => a + s.loadChanges.length, 0),
      volumes: all.reduce((a, s) => a + s.volumeChanges.length, 0),
      sessionsChanged: all.filter((s) => ['added', 'removed', 'changed'].includes(s.status)).length,
    },
  };
}

/* ------------------------------ Ce qui sera vraiment appliqué (BUG-ADJUST-001) ------------------------------ */

export type ProtectedState = 'done' | 'skipped' | 'started' | 'emptyStart';
/** Séance que l'ajustement voulait changer, mais qui a déjà un enregistrement : la version actuelle est gardée. */
export interface IgnoredSession { id: string; name: string; date?: string; state: ProtectedState; logIds: string[] }
/** applied = effet réel ; ignored = vise une séance protégée ; none = la cible ne change pas ; unlinked = cible absente ou inconnue. */
export type ReasonEffect = 'applied' | 'ignored' | 'none' | 'unlinked';
export interface AdjustmentReview {
  proposed: ProgramContent; diff: ProgramDiff; ignored: IgnoredSession[];
  reasons: (ChangeReason & { effect: ReasonEffect })[];
  /** false : aucune différence ne resterait à enregistrer. */
  applicable: boolean;
}

function protectedState(sessionId: string, programId: string): Pick<IgnoredSession, 'state' | 'logIds'> {
  const logs = getState().logs.filter((l) => l.programId === programId && l.sessionId === sessionId);
  const state: ProtectedState = logs.some((l) => l.status === 'completed' || l.status === 'modified') ? 'done'
    : logs.some((l) => l.status === 'skipped') ? 'skipped' : logs.length && logs.every(isEmptyStart) ? 'emptyStart' : 'started';
  return { state, logIds: logs.map((l) => l.id) };
}

/** Applique la protection de l'historique, puis compare : l'écran, les raisons et la version créée reposent sur le même résultat. */
export function reviewAdjustment(current: ProgramContent, res: Pick<AdjustmentParse, 'changes'> & { proposed: ProgramContent }, programId: string): AdjustmentReview {
  const proposed = cloneContent(res.proposed);
  const ignored = protectLocked(current, proposed, programId).map((id) => { const s = findSession(current, id)!.session; return { id, name: s.name, date: s.date, ...protectedState(id, programId) }; });
  const diff = diffPrograms(current, proposed, programId);
  const applicable = diff.programChanges.length > 0 || diff.weeks.some((w) => w.status !== 'unchanged');

  // Cibles possibles, y compris celles qui n'existent que dans la réponse du coach : séance, bloc, exercice, semaine
  const owner = new Map<string, Set<string>>(); const weekOf = new Map<string, number>();
  for (const c of [current, res.proposed]) for (const w of allWeeks(c)) {
    weekOf.set(w.id, w.number);
    for (const s of w.sessions) for (const id of [s.id, ...s.blocks.flatMap((b) => [b.id, ...b.exercises.map((e) => e.id)])]) owner.set(id, new Set([...(owner.get(id) || []), s.id]));
  }
  const isIgnored = new Set(ignored.map((x) => x.id));
  const sessions = new Map(diff.weeks.flatMap((w) => w.sessions).map((s) => [s.id, s.status]));
  const exercise = (c: ProgramContent, id: string) => allWeeks(c).flatMap((w) => w.sessions).flatMap(exercises).find((e) => e.id === id);
  const effectOf = (id: string): ReasonEffect => {
    if (owner.has(id)) {
      const ids = [...owner.get(id)!];
      const a = exercise(current, id), b = exercise(proposed, id);
      if (ids.some((x) => !isIgnored.has(x) && ['added', 'removed', 'changed'].includes(sessions.get(x) || '')) && !(a && b && sameContent(a, b))) return 'applied';
      return ids.some((x) => isIgnored.has(x)) ? 'ignored' : 'none';
    }
    const w = diff.weeks.find((x) => x.number === weekOf.get(id))!;
    if (w.status !== 'unchanged') return 'applied';
    return allWeeks(res.proposed).find((x) => x.number === w.number)?.sessions.some((s) => isIgnored.has(s.id)) ? 'ignored' : 'none';
  };
  const reasons = res.changes.map((c) => {
    const t = (c.target || '').trim();
    const ids = owner.has(t) || weekOf.has(t) ? [t] : t.split(/[^\w-]+/).filter((x) => owner.has(x) || weekOf.has(x));
    const all = ids.map(effectOf);
    const effect: ReasonEffect = !all.length ? 'unlinked' : (['applied', 'ignored', 'none'] as const).find((e) => all.includes(e))!;
    return { ...c, effect };
  });
  return { proposed, diff, ignored, reasons, applicable };
}

export { findSession };
