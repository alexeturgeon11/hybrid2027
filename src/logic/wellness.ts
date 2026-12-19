/**
 * Wellness v1.1.1 — catalogue d'activités de récupération, occurrences, favoris, cycle estimé.
 * Les définitions intégrées vivent dans le code (identifiants stables) ; les activités personnalisées
 * et les occurrences sont en base (stores recoveryDefs / recoveryLogs) ; les préférences dans les réglages.
 */
import type { CyclePhase, RecoveryActivityDef, RecoveryActivityLog, RecoveryCategory, RecoveryEntry, RecoveryParam, RecoveryPreferences } from '../types';
import { getState, put, del, saveSettings, write } from '../db';
import { addDays, diffDays, uid } from './dates';
import { regionLabel } from './body';

const D: RecoveryParam[] = ['duration'];
const B = (id: string, name: string, category: RecoveryCategory, icon: string, params: RecoveryParam[]): RecoveryActivityDef => ({ id, name, category, icon, params, builtin: true });

export const BUILTIN_ACTIVITIES: RecoveryActivityDef[] = [
  B('sauna', 'Sauna', 'thermo', 'flame', ['duration', 'temperature']),
  B('hot-bath', 'Bain chaud', 'thermo', 'bath', D),
  B('cold-bath', 'Bain froid', 'thermo', 'snow', ['duration', 'temperature']),
  B('contrast-shower', 'Douche contrastée', 'thermo', 'contrast', D),
  B('compression-boots', 'Bottes de compression', 'compression', 'legs', ['duration', 'intensity', 'program']),
  B('compex', 'Compex', 'electro', 'bolt', ['duration', 'intensity', 'program', 'region']),
  B('foam-roller', 'Foam roller', 'release', 'roller', ['duration', 'region']),
  B('massage', 'Massage', 'release', 'hands', ['duration', 'region']),
  B('massage-gun', 'Pistolet de massage', 'release', 'gun', ['duration', 'region']),
  B('recovery-walk', 'Marche', 'active', 'walk', D),
  B('easy-bike', 'Vélo léger', 'active', 'bike', D),
  B('mobility', 'Mobilité', 'active', 'mobility', ['duration', 'region']),
  B('stretching', 'Étirements', 'active', 'stretch', ['duration', 'region']),
  B('meditation', 'Méditation', 'nervous', 'meditate', D),
  B('breathing', 'Respiration', 'nervous', 'breath', D),
  B('relaxation', 'Relaxation', 'nervous', 'relax', D),
  B('nap', 'Sieste', 'rest', 'moon', D),
  B('voluntary-rest', 'Repos volontaire', 'rest', 'couch', D),
  B('physio', 'Physiothérapie', 'professional', 'cross', ['duration', 'note']),
  B('chiro', 'Chiropratique', 'professional', 'cross', ['duration', 'note']),
  B('massotherapy', 'Massothérapie', 'professional', 'hands', ['duration', 'note']),
  B('osteo', 'Ostéopathie', 'professional', 'cross', ['duration', 'note']),
  // v1.1.3 : types de consultation sans activité équivalente
  B('medical', 'Médecine', 'professional', 'cross', ['duration', 'note']),
  B('kinesiology', 'Kinésiologie', 'professional', 'cross', ['duration', 'note']),
  B('pro-other', 'Autre soin', 'professional', 'cross', ['duration', 'note']),
];
export const CATEGORY_ORDER: RecoveryCategory[] = ['thermo', 'compression', 'electro', 'release', 'active', 'nervous', 'rest', 'professional', 'custom'];
export const CUSTOM_PARAMS: RecoveryParam[] = ['duration', 'note'];
export const DEFAULT_PREFS: RecoveryPreferences = { favorites: ['sauna', 'foam-roller', 'mobility', 'compression-boots'], archivedBuiltins: [] };

export function prefs(): RecoveryPreferences {
  const p = getState().settings.recoveryPrefs;
  return { ...DEFAULT_PREFS, ...(p || {}), favorites: p?.favorites ?? DEFAULT_PREFS.favorites, archivedBuiltins: p?.archivedBuiltins ?? [] };
}
export const savePrefs = (patch: Partial<RecoveryPreferences>) => saveSettings({ recoveryPrefs: { ...prefs(), ...patch } });

/** Toutes les définitions (intégrées + personnalisées), avec l'état d'archivage appliqué. */
export function allDefs(): RecoveryActivityDef[] {
  const arch = new Set(prefs().archivedBuiltins);
  return [...BUILTIN_ACTIVITIES.map((d) => ({ ...d, archived: arch.has(d.id) })), ...getState().recoveryDefs];
}
export function defById(id: string): RecoveryActivityDef {
  return allDefs().find((d) => d.id === id) || { id, name: 'Activité supprimée', category: 'custom', icon: 'star', params: CUSTOM_PARAMS, archived: true };
}

/* ------------------------------ Occurrences ------------------------------ */

export function logsOn(date: string, activityId?: string): RecoveryActivityLog[] {
  return getState().recoveryLogs.filter((l) => l.date === date && (!activityId || l.activityId === activityId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export function logsBetween(start: string, end: string): RecoveryActivityLog[] {
  return getState().recoveryLogs.filter((l) => l.date >= start && l.date <= end).sort((a, b) => (a.date + a.createdAt).localeCompare(b.date + b.createdAt));
}

/** Enregistrement en un geste : aucune valeur détaillée n'est attribuée automatiquement. */
export async function addOccurrence(activityId: string, date: string): Promise<RecoveryActivityLog> {
  const now = new Date().toISOString();
  const log: RecoveryActivityLog = { id: uid('rec'), activityId, date, createdAt: now, updatedAt: now };
  await put('recoveryLogs', log);
  return log;
}
/**
 * Mise à jour d'une occurrence (1.1.5-rc.5 : correctif « sauna »).
 * Les enregistrements d'une même occurrence passent en file, un à la fois, et chacun part de la version
 * la plus récente en mémoire. Avant, deux champs saisis à moins de 450 ms d'écart (durée puis température)
 * partaient de la même fiche et le second effaçait le premier.
 * Une occurrence supprimée entre-temps n'est pas recréée.
 */
const occQueues = new Map<string, Promise<void>>();
export function updateOccurrence(log: RecoveryActivityLog, patch: Partial<RecoveryActivityLog>): Promise<void> {
  const prev = occQueues.get(log.id) || Promise.resolve();
  const job = prev.catch(() => undefined).then(async () => {
    const cur = getState().recoveryLogs.find((x) => x.id === log.id);
    if (!cur) return;
    const next: any = { ...cur, ...patch, updatedAt: new Date().toISOString() };
    Object.keys(next).forEach((k) => (next[k] === undefined || next[k] === '' || (Array.isArray(next[k]) && !next[k].length)) && delete next[k]);
    if (cur.isDemo) delete next.isDemo;
    await put('recoveryLogs', next);
  });
  occQueues.set(log.id, job);
  void job.catch(() => undefined).then(() => { if (occQueues.get(log.id) === job) occQueues.delete(log.id); });
  return job;
}
/** Suppression ; une consultation liée perd seulement son lien (elle reste « réalisée »). */
export async function deleteOccurrence(id: string) {
  const v = getState().careVisits.find((x) => x.recoveryLogId === id);
  if (v) { const { recoveryLogId, ...rest } = v; await write([{ store: 'recoveryLogs', del: [id] }, { store: 'careVisits', put: [{ ...rest, updatedAt: new Date().toISOString() }] }]); return; }
  await del('recoveryLogs', id);
}
export const restoreOccurrence = (log: RecoveryActivityLog) => put('recoveryLogs', log);

/** Derniers paramètres renseignés pour une activité (proposés, jamais appliqués automatiquement). */
export function lastParams(activityId: string, excludeId?: string): Partial<RecoveryActivityLog> | undefined {
  const l = getState().recoveryLogs.filter((x) => x.activityId === activityId && x.id !== excludeId && hasDetails(x))
    .sort((a, b) => (b.date + b.updatedAt).localeCompare(a.date + a.updatedAt))[0];
  if (!l) return undefined;
  const { durationMin, temperatureC, intensity, program, bodyRegions, regionIds } = l;
  return { durationMin, temperatureC, intensity, program, bodyRegions, regionIds };
}
export const hasDetails = (l: RecoveryActivityLog) => l.durationMin !== undefined || l.temperatureC !== undefined || !!l.intensity || !!l.program || !!l.bodyRegions?.length || !!l.regionIds?.length || !!l.note;

export function detailText(l: RecoveryActivityLog): string {
  return [l.durationMin !== undefined && `${l.durationMin} min`, l.temperatureC !== undefined && `${l.temperatureC} °C`, l.intensity && `intensité ${l.intensity}`, l.program && `programme ${l.program}`, l.regionIds?.length && l.regionIds.map(regionLabel).join(', '), l.bodyRegions?.length && l.bodyRegions.join(', '), l.note].filter(Boolean).join(' · ');
}

/* ------------------------------ Activités personnalisées ------------------------------ */

export async function createCustom(name: string, category: RecoveryCategory): Promise<RecoveryActivityDef> {
  const now = new Date().toISOString();
  const d: RecoveryActivityDef = { id: uid('custom'), name: name.trim(), category, icon: 'star', params: CUSTOM_PARAMS, createdAt: now, updatedAt: now };
  await put('recoveryDefs', d);
  return d;
}
export async function updateCustom(d: RecoveryActivityDef, patch: Partial<RecoveryActivityDef>) {
  await put('recoveryDefs', { ...d, ...patch, updatedAt: new Date().toISOString() });
}
/** Archive / désarchive (intégrée ou personnalisée). L'historique est toujours conservé. */
export async function setArchived(d: RecoveryActivityDef, archived: boolean) {
  if (d.builtin) {
    const set = new Set(prefs().archivedBuiltins); archived ? set.add(d.id) : set.delete(d.id);
    await savePrefs({ archivedBuiltins: Array.from(set), favorites: archived ? prefs().favorites.filter((f) => f !== d.id) : prefs().favorites });
  } else {
    await updateCustom(d, { archived });
    if (archived) await savePrefs({ favorites: prefs().favorites.filter((f) => f !== d.id) });
  }
}
export async function toggleFavorite(id: string) {
  const f = prefs().favorites;
  await savePrefs({ favorites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] });
}
export async function moveFavorite(id: string, dir: -1 | 1) {
  const f = prefs().favorites.slice(); const i = f.indexOf(id); const j = i + dir;
  if (i < 0 || j < 0 || j >= f.length) return;
  [f[i], f[j]] = [f[j], f[i]];
  await savePrefs({ favorites: f });
}

/* ------------------------------ Journée Wellness ------------------------------ */

export function entryOn(date: string): RecoveryEntry | undefined { return getState().recovery.find((r) => r.date === date); }

/** Fusionne un changement dans l'entrée du jour et l'enregistre (champs vides supprimés : jamais convertis en 0). */
// Les écritures sont sérialisées : deux touches rapprochées ne peuvent pas s'écraser mutuellement.
let queue: Promise<void> = Promise.resolve();
export function patchEntry(date: string, patch: Partial<RecoveryEntry>): Promise<void> {
  queue = queue.then(() => applyPatch(date, patch)).catch(() => {});
  return queue;
}
async function applyPatch(date: string, patch: Partial<RecoveryEntry>) {
  const found = entryOn(date);
  // RC1 : une saisie personnelle sur une journée fictive remplace la journée fictive (aucun mélange démo / personnel).
  const cur = found && !found.isDemo ? found : { date, updatedAt: '' } as RecoveryEntry;
  const next: any = { ...cur, ...patch, date, updatedAt: new Date().toISOString() };
  Object.keys(next).forEach((k) => (next[k] === undefined || next[k] === '' || next[k] === false || (Array.isArray(next[k]) && !next[k].length)) && delete next[k]);
  delete next.isDemo;
  const meaningful = Object.keys(next).filter((k) => !['date', 'updatedAt'].includes(k));
  if (!meaningful.length) { if (entryOn(date)) await del('recovery', date); return; }
  await put('recovery', next);
}

/* ------------------------------ Cycle (estimation calendaire) ------------------------------ */

export interface CycleEstimate { day?: number; phase?: CyclePhase; length: number; source: 'manual' | 'estimated' | 'none'; lastStart?: string }

export function cycleEstimate(date: string): CycleEstimate {
  const starts = getState().recovery.filter((r) => r.periodStart).map((r) => r.date).sort();
  const intervals = starts.slice(1).map((d, i) => diffDays(d, starts[i])).filter((n) => n >= 21 && n <= 45);
  const length = intervals.length ? Math.round(intervals.reduce((a, b) => a + b, 0) / intervals.length) : 28;
  const manual = entryOn(date)?.cycleDay;
  const last = starts.filter((d) => d <= date).pop();
  let day: number | undefined; let source: CycleEstimate['source'] = 'none';
  if (manual) { day = manual; source = 'manual'; }
  else if (last && diffDays(date, last) < 60) { day = diffDays(date, last) + 1; source = 'estimated'; }
  if (!day) return { length, source: 'none', lastStart: last };
  // RC1 : au-delà de la durée habituelle + 7 jours, un début de menstruations n'a probablement pas été saisi :
  // aucune phase n'est inventée (le jour reste affiché s'il a été saisi).
  if (day > length + 7) return { day: source === 'manual' ? day : undefined, length, source: source === 'manual' ? 'manual' : 'none', lastStart: last };
  const ov = length - 14;
  const phase: CyclePhase = day <= 5 ? 'menstrual' : day < ov - 1 ? 'follicular' : day <= ov + 1 ? 'ovulatory' : 'luteal';
  return { day, phase, length, source, lastStart: last };
}

/* ------------------------------ Démo ------------------------------ */

export async function seedDemoRecovery(today: string) {
  const now = new Date().toISOString();
  const pick = [['sauna', 2, 20, 80], ['foam-roller', 3, 10], ['mobility', 1, 15], ['compression-boots', 4, 30], ['sauna', 6], ['breathing', 6, 5], ['cold-bath', 9, 3, 10], ['nap', 10, 25]] as const;
  const logs: RecoveryActivityLog[] = pick.map(([a, d, dur, t]) => ({ id: uid('rec'), activityId: a, date: addDays(today, -d), durationMin: dur, temperatureC: t, createdAt: now, updatedAt: now, isDemo: true } as RecoveryActivityLog))
    .map((l) => { const x: any = l; Object.keys(x).forEach((k) => x[k] === undefined && delete x[k]); return x; });
  await write([{ store: 'recoveryLogs', put: logs }]);
}
