/**
 * Soins & Réhabilitation (v1.1.3) : consultations, prescriptions versionnées, réalisations, restrictions.
 * Wellness est la source de vérité des prescriptions : rien n'est copié dans les programmes sportifs.
 * Aucune recommandation médicale n'est générée ; aucune modification automatique de la programmation.
 */
import type {
  CareVisit, ProType, RecoveryActivityLog, RehabCompletion, RehabFrequency, RehabParams, RehabPrescription, RehabVersion, RestrictionActivityType, TrainingRestriction,
} from '../types';
import { getState, write } from '../db';
import { addDays, isoDow, mondayOf, todayISO, uid } from './dates';
import { guessCategory } from './importProgram';
import { normName } from './workout';

const now = () => new Date().toISOString();
const clean = <T extends object>(o: T): T => { const x: any = { ...o }; Object.keys(x).forEach((k) => (x[k] === undefined || x[k] === '' || (Array.isArray(x[k]) && !x[k].length)) && delete x[k]); return x; };

/* ------------------------------ Consultations ------------------------------ */

export const PRO_TO_ACTIVITY: Record<ProType, string> = { physio: 'physio', chiro: 'chiro', massotherapy: 'massotherapy', osteo: 'osteo', medicine: 'medical', kinesiology: 'kinesiology', other: 'pro-other' };
export const ACTIVITY_TO_PRO: Record<string, ProType> = Object.fromEntries(Object.entries(PRO_TO_ACTIVITY).map(([k, v]) => [v, k as ProType]));
export const isProfessionalActivity = (activityId: string) => activityId in ACTIVITY_TO_PRO;

export const visits = () => getState().careVisits.slice().sort((a, b) => b.date.localeCompare(a.date));
export const visitById = (id?: string) => (id ? getState().careVisits.find((v) => v.id === id) : undefined);
export const visitForLog = (logId: string) => getState().careVisits.find((v) => v.recoveryLogId === logId);

/**
 * Enregistre une consultation. Règles :
 *  - date future → statut « à venir » forcé ; une consultation à venir n'a JAMAIS d'activité de récupération ;
 *  - réalisée → exactement une activité liée (créée si besoin, sinon mise à jour : date, type) ;
 *  - repassée « à venir » → l'activité créée pour elle est retirée (pas de double comptage).
 */
export async function saveVisit(input: CareVisit): Promise<CareVisit> {
  const t = now();
  const v: CareVisit = clean({ ...input, updatedAt: t, createdAt: input.createdAt || t });
  if (v.date > todayISO()) v.status = 'planned';
  const logs = getState().recoveryLogs;
  const linked = v.recoveryLogId ? logs.find((l) => l.id === v.recoveryLogId) : logs.find((l) => l.appointmentId === v.id);
  const ops: any[] = [];
  if (v.status === 'done') {
    const activityId = PRO_TO_ACTIVITY[v.proType];
    if (linked) {
      ops.push({ store: 'recoveryLogs', put: [{ ...linked, date: v.date, activityId, appointmentId: v.id, updatedAt: t }] });
      v.recoveryLogId = linked.id;
    } else {
      const log: RecoveryActivityLog = { id: uid('rec'), activityId, date: v.date, appointmentId: v.id, createdAt: t, updatedAt: t };
      ops.push({ store: 'recoveryLogs', put: [log] });
      v.recoveryLogId = log.id;
    }
  } else if (linked) {
    ops.push({ store: 'recoveryLogs', del: [linked.id] });
    delete v.recoveryLogId;
  }
  ops.push({ store: 'careVisits', put: [v] });
  await write(ops);
  return v;
}

/** Parcours rapide : une pastille « Physiothérapie » déjà enregistrée devient une consultation détaillée (sans nouvelle activité). */
export async function visitFromLog(log: RecoveryActivityLog): Promise<CareVisit> {
  const existing = visitForLog(log.id) || visitById(log.appointmentId);
  if (existing) return existing;
  const t = now();
  const v: CareVisit = { id: uid('visit'), date: log.date, proType: ACTIVITY_TO_PRO[log.activityId] || 'other', status: 'done', recoveryLogId: log.id, notes: log.note, createdAt: t, updatedAt: t };
  await write([{ store: 'careVisits', put: [clean(v)] }, { store: 'recoveryLogs', put: [{ ...log, appointmentId: v.id, updatedAt: t }] }]);
  return v;
}

/** Suppression : l'activité liée est retirée (keepActivity = false) ou conservée sans lien ; prescriptions et restrictions gardent leurs données mais perdent la référence. */
export async function deleteVisit(v: CareVisit, keepActivity: boolean) {
  const s = getState(); const t = now();
  const log = s.recoveryLogs.find((l) => l.id === v.recoveryLogId || l.appointmentId === v.id);
  const ops: any[] = [{ store: 'careVisits', del: [v.id] }];
  if (log) ops.push(keepActivity ? { store: 'recoveryLogs', put: [(({ appointmentId, ...rest }) => ({ ...rest, updatedAt: t }))(log)] } : { store: 'recoveryLogs', del: [log.id] });
  const ps = s.rehabPrescriptions.filter((p) => p.visitId === v.id).map(({ visitId, ...p }) => ({ ...p, updatedAt: t }));
  const rs = s.restrictions.filter((r) => r.visitId === v.id).map(({ visitId, ...r }) => ({ ...r, updatedAt: t }));
  if (ps.length) ops.push({ store: 'rehabPrescriptions', put: ps });
  if (rs.length) ops.push({ store: 'restrictions', put: rs });
  await write(ops);
}

export const proLabel = (v: Pick<CareVisit, 'proType' | 'proTypeLabel'>) => (v.proType === 'other' && v.proTypeLabel ? v.proTypeLabel : ({ physio: 'Physiothérapie', chiro: 'Chiropratique', massotherapy: 'Massothérapie', osteo: 'Ostéopathie', medicine: 'Médecine', kinesiology: 'Kinésiologie', other: 'Autre professionnel' } as Record<ProType, string>)[v.proType]);

/* ------------------------------ Prescriptions ------------------------------ */

export const prescriptions = () => getState().rehabPrescriptions.slice().sort((a, b) => a.name.localeCompare(b.name));
export const prescriptionById = (id: string) => getState().rehabPrescriptions.find((p) => p.id === id);
export const versionsOf = (pid: string) => getState().rehabVersions.filter((v) => v.prescriptionId === pid).sort((a, b) => a.version - b.version);
const PARAM_KEYS: (keyof RehabParams)[] = ['name', 'instructions', 'frequency', 'sets', 'reps', 'durationSec', 'load', 'restSec', 'tempo', 'comment'];
export const pickParams = (x: Partial<RehabParams>): RehabParams => clean(Object.fromEntries(PARAM_KEYS.map((k) => [k, (x as any)[k]])) as any);

export async function createPrescription(params: RehabParams, meta: { visitId?: string; proName?: string; regionIds?: string[]; episodeIds?: string[]; startDate: string; endDate?: string }): Promise<RehabPrescription> {
  const t = now(); const id = uid('rx');
  const p: RehabPrescription = clean({ ...pickParams(params), ...meta, id, status: 'active', version: 1, createdAt: t, updatedAt: t });
  const v: RehabVersion = clean({ id: `${id}@v1`, prescriptionId: id, version: 1, effectiveFrom: meta.startDate, params: pickParams(params), visitId: meta.visitId, createdAt: t });
  await write([{ store: 'rehabPrescriptions', put: [p] }, { store: 'rehabVersions', put: [v] }]);
  return p;
}

/**
 * Modification des paramètres prescrits : nouvelle version applicable à partir de `effectiveFrom`.
 * Les réalisations passées gardent leur copie des paramètres ; les occurrences futures utilisent la nouvelle version.
 */
export async function revisePrescription(p: RehabPrescription, params: RehabParams, effectiveFrom: string, meta: { visitId?: string; reason?: string } = {}): Promise<'new_version' | 'unchanged'> {
  const vs = versionsOf(p.id); const last = vs[vs.length - 1];
  const next = pickParams(params);
  if (last && JSON.stringify(last.params) === JSON.stringify(next)) return 'unchanged';
  const t = now(); const n = (last?.version || 0) + 1;
  const v: RehabVersion = clean({ id: `${p.id}@v${n}`, prescriptionId: p.id, version: n, effectiveFrom: last && effectiveFrom < last.effectiveFrom ? last.effectiveFrom : effectiveFrom, params: next, visitId: meta.visitId, reason: meta.reason, createdAt: t });
  const updated: RehabPrescription = clean({ ...p, ...next, version: n, updatedAt: t });
  for (const k of PARAM_KEYS) if ((next as any)[k] === undefined) delete (updated as any)[k];
  await write([{ store: 'rehabVersions', put: [v] }, { store: 'rehabPrescriptions', put: [updated] }]);
  return 'new_version';
}
/** Métadonnées non versionnées (statut, dates, régions, symptômes, consultation). */
export async function updatePrescriptionMeta(p: RehabPrescription, patch: Partial<Pick<RehabPrescription, 'status' | 'startDate' | 'endDate' | 'regionIds' | 'episodeIds' | 'visitId' | 'proName'>>) {
  const x: any = clean({ ...p, ...patch, updatedAt: now() });
  if (patch.status && patch.status !== p.status) {
    // Changement de statut daté du jour : les occurrences passées restent planifiées telles qu'elles l'étaient.
    const t = todayISO();
    const hist = (p.statusHistory?.length ? p.statusHistory : [{ date: p.startDate, status: 'active' as const }]).filter((h) => h.date < t);
    x.statusHistory = [...hist, { date: t, status: patch.status }];
  }
  for (const k of Object.keys(patch)) if ((patch as any)[k] === undefined) delete x[k];
  await write([{ store: 'rehabPrescriptions', put: [x] }]);
}

export function versionOn(p: RehabPrescription, date: string): RehabVersion | undefined {
  const vs = versionsOf(p.id);
  return vs.filter((v) => v.effectiveFrom <= date).pop() || vs[0];
}

/* ------------------------------ Planification ------------------------------ */

/** Jour d'entraînement = séance planifiée dans le programme actif ce jour-là, ou séance réalisée ce jour-là. */
export function isTrainingDay(date: string): boolean {
  const s = getState();
  const prog = s.programs.find((p) => p.id === s.settings.activeProgramId) || s.programs[0];
  const ver = prog && s.versions.find((v) => v.programId === prog.id && v.version === prog.activeVersion);
  const planned = !!ver && ver.content.phases.some((ph) => ph.weeks.some((w) => w.sessions.some((x) => x.date === date)));
  return planned || s.logs.some((l) => l.date === date && l.status !== 'skipped');
}

export const FREQ_DEFAULT_DAYS: Record<number, number[]> = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };
const DAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
export function frequencyLabel(f: RehabFrequency): string {
  switch (f.kind) {
    case 'daily': return 'Tous les jours';
    case 'multi_daily': return `${f.times} fois par jour`;
    case 'weekdays': return f.days.map((d) => DAYS[d - 1]).join(', ');
    case 'per_week': return `${f.times} fois par semaine${f.days.length ? ` (${f.days.map((d) => DAYS[d - 1]).join(', ')})` : ''}`;
    case 'training_days': return 'Jours d’entraînement';
    case 'rest_days': return 'Jours de repos';
    case 'as_needed': return 'Au besoin';
  }
}

/** Statut à une date : historique des statuts s'il existe (une pause ou un archivage ne réécrit pas le passé), sinon statut courant. */
export function statusOn(p: RehabPrescription, date: string): RehabPrescription['status'] {
  if (!p.statusHistory?.length) return p.status;
  const past = p.statusHistory.filter((h) => h.date <= date);
  return past.length ? past[past.length - 1].status : 'active';
}
export const activeOnDate = (p: RehabPrescription, date: string) => statusOn(p, date) === 'active' && date >= p.startDate && (!p.endDate || date <= p.endDate);

/** Nombre d'occurrences prévues ce jour-là (0 = pas d'obligation). « Au besoin » n'en génère jamais. */
export function dueSlots(p: RehabPrescription, date: string): number {
  if (!activeOnDate(p, date)) return 0;
  const f = versionOn(p, date)?.params.frequency || p.frequency;
  const dow = isoDow(date);
  switch (f.kind) {
    case 'daily': return 1;
    case 'multi_daily': return Math.max(1, f.times);
    case 'weekdays': return f.days.includes(dow) ? 1 : 0;
    case 'per_week': return f.days.includes(dow) ? 1 : 0;
    case 'training_days': return isTrainingDay(date) ? 1 : 0;
    case 'rest_days': return isTrainingDay(date) ? 0 : 1;
    case 'as_needed': return 0;
  }
}

export const completionsOf = (pid: string) => getState().rehabCompletions.filter((c) => c.prescriptionId === pid).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));
export const completionsOn = (pid: string, date: string) => getState().rehabCompletions.filter((c) => c.prescriptionId === pid && c.date === date);

export interface RehabDayItem { p: RehabPrescription; version: RehabVersion | undefined; slots: number; completions: RehabCompletion[]; weekDone?: number; weekTarget?: number }
export function rehabForDate(date: string): { due: RehabDayItem[]; flexible: RehabDayItem[]; asNeeded: RehabDayItem[] } {
  const ws = mondayOf(date), we = addDays(ws, 6);
  const due: RehabDayItem[] = [], flexible: RehabDayItem[] = [], asNeeded: RehabDayItem[] = [];
  for (const p of prescriptions()) {
    if (!activeOnDate(p, date)) continue;
    const version = versionOn(p, date); const f = version?.params.frequency || p.frequency;
    const completions = completionsOn(p.id, date);
    const slots = dueSlots(p, date);
    const item: RehabDayItem = { p, version, slots, completions };
    if (f.kind === 'per_week') { item.weekTarget = f.times; item.weekDone = getState().rehabCompletions.filter((c) => c.prescriptionId === p.id && c.date >= ws && c.date <= we && c.status !== 'not_done').length; }
    if (slots > 0) due.push(item);
    else if (f.kind === 'as_needed') asNeeded.push(item);
    else if (f.kind === 'per_week' || completions.length) flexible.push(item);
  }
  return { due, flexible, asNeeded };
}

const snapshot = (v: RehabVersion | undefined, p: RehabPrescription) => { const src = v?.params || pickParams(p); const { comment, instructions, frequency, ...rest } = src; return clean(rest); };

/** Case à cocher : réalisé (avec la copie des paramètres prescrits), ou retour à « non enregistré ». */
export async function toggleDone(p: RehabPrescription, date: string, slot: number) {
  const ex = completionsOn(p.id, date).find((c) => c.slot === slot);
  if (ex && ex.status === 'done') { await write([{ store: 'rehabCompletions', del: [ex.id] }]); return; }
  await setCompletion(p, date, slot, { status: 'done' });
}
export async function setCompletion(p: RehabPrescription, date: string, slot: number, fields: Partial<RehabCompletion>) {
  const ex = completionsOn(p.id, date).find((c) => c.slot === slot);
  const v = versionOn(p, date); const t = now();
  const base: RehabCompletion = ex || { id: uid('rxc'), prescriptionId: p.id, versionId: v?.id || `${p.id}@v1`, date, slot, status: 'done', prescribed: snapshot(v, p), createdAt: t, updatedAt: t };
  const next: any = clean({ ...base, ...fields, updatedAt: t });
  for (const k of Object.keys(fields)) if ((fields as any)[k] === undefined) delete next[k];
  await write([{ store: 'rehabCompletions', put: [next] }]);
}
export const clearCompletion = (c: RehabCompletion) => write([{ store: 'rehabCompletions', del: [c.id] }]);
/** « Au besoin » : réalisation libre, sans obligation. */
export async function logAsNeeded(p: RehabPrescription, date: string) {
  const n = completionsOn(p.id, date).length + 1;
  await setCompletion(p, date, n, { status: 'done' });
}

export function paramsText(x: Partial<RehabParams>): string {
  return [x.sets && x.reps ? `${x.sets} × ${x.reps}` : x.sets ? `${x.sets} série(s)` : x.reps ? `${x.reps} reps` : '', x.durationSec ? (x.durationSec >= 120 ? `${Math.round(x.durationSec / 60)} min` : `${x.durationSec} s`) : '', x.load, x.tempo && `tempo ${x.tempo}`, x.restSec && `repos ${x.restSec} s`].filter(Boolean).join(' · ');
}

/* ------------------------------ Restrictions ------------------------------ */

export const restrictions = () => getState().restrictions.slice().sort((a, b) => b.startDate.localeCompare(a.startDate));
/** Active à une date : en vigueur, dans sa période, non levée avant cette date. */
export function restrictionActiveOn(r: TrainingRestriction, date: string): boolean {
  if (r.status === 'archived' || date < r.startDate || (r.endDate && date > r.endDate)) return false;
  if (r.status === 'lifted') return !!r.liftedDate && date < r.liftedDate;
  return true;
}
export const activeRestrictions = (date = todayISO()) => restrictions().filter((r) => restrictionActiveOn(r, date));

export async function saveRestriction(r: TrainingRestriction, change?: string) {
  const t = now();
  const x: any = clean({ ...r, updatedAt: t, createdAt: r.createdAt || t, history: change ? [...(r.history || []), { date: todayISO(), change }] : r.history });
  await write([{ store: 'restrictions', put: [x] }]);
}
export const prolongRestriction = (r: TrainingRestriction, endDate: string | undefined) => saveRestriction({ ...r, endDate, status: 'active', liftedDate: undefined }, endDate ? `Prolongée jusqu’au ${endDate}` : 'Prolongée sans date de fin');
export const liftRestriction = (r: TrainingRestriction, date = todayISO()) => saveRestriction({ ...r, status: 'lifted', liftedDate: date }, `Levée le ${date}`);
export const archiveRestriction = (r: TrainingRestriction) => saveRestriction({ ...r, status: 'archived' }, 'Archivée');
export const reactivateRestriction = (r: TrainingRestriction) => saveRestriction({ ...r, status: 'active', liftedDate: undefined }, 'Réactivée');

const JUMP = /(jump|saut|burpee|bond|broad|box|pliom|plyo|skipping|double.?under|corde|bound)/;
const CAT_FOR_TYPE: Partial<Record<RestrictionActivityType, string>> = { run: 'run', erg: 'erg', hyrox: 'hyrox', olympic: 'olympic', gymnastics: 'gymnastics', strength: 'strength', conditioning: 'conditioning', core: 'core', mobility: 'mobility' };

/**
 * Correspondance EXPLICITE uniquement : nom d'exercice contenant un mot-clé déclaré, ou catégorie de l'exercice
 * égale à un type d'activité déclaré (« Sauts / impacts » = noms contenant saut, jump, burpee, box, bond…).
 * Aucune correspondance par région : l'absence d'avertissement ne signifie pas qu'un exercice est sans risque.
 */
export function matchRestriction(r: TrainingRestriction, ex: { name: string; category?: string }): string | undefined {
  const n = normName(ex.name);
  for (const k of r.exerciseKeywords || []) { const kk = normName(k); if (kk && (` ${n} `).includes(` ${kk}`)) return `exercice « ${k} »`; }
  const cat = ex.category || guessCategory(ex.name);
  for (const t of r.activityTypes || []) {
    if (t === 'jump' && JUMP.test(n)) return 'sauts / impacts';
    if (CAT_FOR_TYPE[t] && cat === CAT_FOR_TYPE[t]) return `type « ${t === 'run' ? 'course' : t} »`;
  }
  return undefined;
}
export function restrictionWarnings(ex: { name: string; category?: string }, date: string): { r: TrainingRestriction; why: string }[] {
  return activeRestrictions(date).map((r) => ({ r, why: matchRestriction(r, ex) })).filter((x): x is { r: TrainingRestriction; why: string } => !!x.why);
}
