/**
 * Journal alimentaire (V1.2.1) — consommation réelle.
 *
 * Trois niveaux strictement séparés :
 *  1. menu original importé (nutritionPlans, immuable) ;
 *  2. planification modifiable (nutritionMeals) ;
 *  3. consommation réelle (nutritionLogs, ce module).
 *
 * Règles :
 *  • un repas non confirmé n'est jamais considéré comme consommé (« non renseigné ») ;
 *  • une confirmation copie un instantané du repas prévu : modifier ensuite le menu, la recette ou la portion prévue ne change pas la consommation ;
 *  • une seule consommation par repas prévu (identifiant stable `eat:<repas>`), donc aucun doublon, même en confirmation groupée ;
 *  • la confirmation groupée ne touche jamais une consommation déjà enregistrée ;
 *  • null = inconnu, jamais additionné comme 0 ; « Pas mangé » = réellement rien ;
 *  • aucune pénalité, aucune compensation, aucun objectif recalculé.
 */
import type { AnalysisStatus, ConsumptionStatus, FoodItemPortion, FoodPhotoRecord, ISODate, MealCategory, MealConsumptionRecord, NutritionValues, PlannedMealRecord } from '../types';
import { CONSUMPTION_LABELS } from '../types';
import { getState, write, WriteOp } from '../db';
import { todayISO, uid } from './dates';
import { Totals, dayOrder, emptyTotals, fmtServings, mealTotals, mealsOn, mergeTotals, sumMeals, MACROS } from './nutrition';

export const logIdFor = (plannedMealId: string) => `eat:${plannedMealId}`;
const planKey = (recordId?: string) => (recordId || '').split('#')[0];
/**
 * Consommation d'un repas prévu : par identifiant stable, sinon (nouvelle version du même menu importée après coup)
 * par menu logique + identifiant du repas dans le menu + date. Ainsi une nouvelle version ne fait réapparaître aucun repas déjà documenté.
 */
export function findLog(m: Pick<PlannedMealRecord, 'id' | 'planRecordId' | 'sourceMealId' | 'date'>): MealConsumptionRecord | undefined {
  const logs = getState().nutritionLogs;
  return logs.find((l) => l.id === logIdFor(m.id)) || (m.sourceMealId ? logs.find((l) => l.origin === 'planned' && l.sourceMealId === m.sourceMealId && l.date === m.date && planKey(l.planRecordId) === planKey(m.planRecordId)) : undefined);
}
export const logForMeal = (plannedMealId: string) => { const m = getState().nutritionMeals.find((x) => x.id === plannedMealId); return m ? findLog(m) : getState().nutritionLogs.find((l) => l.id === logIdFor(plannedMealId)); };
export const getLog = (id: string) => getState().nutritionLogs.find((l) => l.id === id);

/** État d'analyse d'une consommation (V1.2.2). Un ancien « À analyser » (1.2.1) sans suivi = to_analyze. */
export function analysisStatus(l: Pick<MealConsumptionRecord, 'analysis' | 'pendingAnalysis' | 'status'>): AnalysisStatus | undefined {
  if (l.status === 'not_eaten') return undefined;
  if (l.analysis?.status) return l.analysis.status;
  return l.pendingAnalysis ? 'to_analyze' : undefined;
}
/** Repas dont les valeurs peuvent être estimées par le coach : remplacés ou hors menu. */
export const isAnalyzable = (l: Pick<MealConsumptionRecord, 'status'>) => l.status === 'replaced' || l.status === 'eaten';
export const logsOn = (date: ISODate) => getState().nutritionLogs.filter((l) => l.date === date);

/** Confirmation possible aujourd'hui et pour les jours passés (rétroactive), jamais pour un jour futur. */
export const canLog = (date: ISODate) => date <= todayISO();

const now = () => new Date().toISOString();
const round2 = (n: number) => Math.round(n * 100) / 100;

function snapshot(m: PlannedMealRecord) {
  return {
    name: m.name, recipeId: m.recipeId, recipePerServing: m.recipePerServing, mealValues: m.mealValues, items: m.items,
    plannedServings: typeof m.personalServings === 'number' ? m.personalServings : 1, originalServings: m.originalServings, revision: m.revision || 1,
  };
}
function strip<T extends object>(o: T): T { return JSON.parse(JSON.stringify(o)); }

function newLog(m: PlannedMealRecord, status: ConsumptionStatus, extra: Partial<MealConsumptionRecord> = {}): MealConsumptionRecord {
  const at = now();
  const snap = snapshot(m);
  return strip({
    id: logIdFor(m.id), date: m.date, origin: 'planned', plannedMealId: m.id, planRecordId: m.planRecordId, sourceMealId: m.sourceMealId,
    category: m.category, time: m.time, name: m.name, status,
    servings: status === 'eaten_as_planned' || status === 'eaten_modified' ? snap.plannedServings : undefined,
    planned: snap, revision: 1, changes: [{ at, detail: CONSUMPTION_LABELS[status] }],
    isDemo: m.isDemo || undefined, confirmedAt: at, createdAt: at, updatedAt: at, ...extra,
  } as MealConsumptionRecord);
}

function guardMeal(plannedMealId: string): PlannedMealRecord {
  const m = getState().nutritionMeals.find((x) => x.id === plannedMealId);
  if (!m) throw new Error('Repas introuvable.');
  if (!canLog(m.date)) throw new Error('Ce repas est prévu plus tard : il pourra être confirmé le jour venu.');
  return m;
}

/** Un toucher : « mangé comme prévu » (portion prévue). Sans effet si le repas est déjà documenté. */
export async function confirmMeal(plannedMealId: string): Promise<MealConsumptionRecord> {
  const ex = logForMeal(plannedMealId);
  if (ex) return ex;
  const m = guardMeal(plannedMealId);
  const log = newLog(m, 'eaten_as_planned');
  await write([{ store: 'nutritionLogs', put: [log] }]);
  return log;
}

/** « Tout mangé comme prévu » : confirme seulement les repas non documentés du jour. Ne remplace rien, ne crée aucun doublon. */
export async function confirmDay(date: ISODate): Promise<number> {
  if (!canLog(date)) throw new Error('Cette journée est à venir.');
  const { meals } = mealsOn(date);
  const todo = meals.filter((m) => !findLog(m)).map((m) => newLog(m, 'eaten_as_planned'));
  if (todo.length) await write([{ store: 'nutritionLogs', put: todo }]);
  return todo.length;
}

/** Annule la confirmation (ou le « pas mangé ») : le repas redevient non renseigné. Le repas prévu n'est pas touché. */
export async function unconfirm(logId: string) {
  const l = getLog(logId);
  if (!l) return;
  const ph = (l.photoIds || []).filter((id) => getState().foodPhotos.some((p) => p.id === id));
  await write([{ store: 'nutritionLogs', del: [logId] }, ...(ph.length ? [{ store: 'foodPhotos' as const, del: ph }] : [])]);
}

export async function markNotEaten(plannedMealId: string) {
  const ex = logForMeal(plannedMealId);
  if (ex) { await saveLog({ ...ex, status: 'not_eaten', servings: undefined, extras: undefined, ownValues: undefined, pendingAnalysis: undefined, analysis: undefined }, 'Pas mangé'); return; }
  const m = guardMeal(plannedMealId);
  await write([{ store: 'nutritionLogs', put: [newLog(m, 'not_eaten')] }]);
}

/** Brouillon de consommation (formulaire) à partir d'un repas prévu non encore documenté. */
export function draftFor(plannedMealId: string): MealConsumptionRecord {
  const ex = logForMeal(plannedMealId);
  if (ex) return strip(ex);
  const m = guardMeal(plannedMealId);
  return newLog(m, 'eaten_as_planned');
}

/** Enregistre une consommation (création ou correction) ; chaque correction est journalisée. */
export async function saveLog(log: MealConsumptionRecord, detail?: string, photos: { put?: FoodPhotoRecord[]; del?: string[] } = {}) {
  if (!canLog(log.date)) throw new Error('Impossible de documenter un jour à venir.');
  if (log.servings !== undefined && !(log.servings > 0 && log.servings <= 20)) throw new Error('Portion invalide (entre 0 et 20).');
  for (const e of log.extras || []) if (!e.name.trim()) throw new Error('Chaque aliment ajouté doit avoir un nom.');
  const delPh = new Set(photos.del || []);
  const photoIds = [...(log.photoIds || []).filter((p) => !delPh.has(p)), ...(photos.put || []).map((p) => p.id).filter((id) => !(log.photoIds || []).includes(id))];
  if (photoIds.length > 6) throw new Error('Au plus 6 photos par repas.');
  const prev = getLog(log.id);
  const at = now();
  const st = log.status;
  const clean: MealConsumptionRecord = strip({
    ...log,
    servings: st === 'eaten_as_planned' || st === 'eaten_modified' ? round2(log.servings ?? log.planned?.plannedServings ?? 1) : undefined,
    ownValues: st === 'replaced' || st === 'eaten' ? log.ownValues : undefined,
    extras: st === 'not_eaten' ? undefined : (log.extras || []).length ? log.extras : undefined,
    pendingAnalysis: st === 'not_eaten' ? undefined : log.pendingAnalysis || undefined,
    analysis: syncAnalysis(log),
    quantities: st === 'not_eaten' ? undefined : log.quantities?.trim() || undefined,
    photoIds: photoIds.length ? photoIds : undefined,
    revision: prev ? (prev.revision || 1) + 1 : log.revision || 1,
    changes: prev ? [...(prev.changes || []), { at, detail: detail || describe(log) }] : log.changes?.length ? log.changes : [{ at, detail: detail || describe(log) }],
    updatedAt: at,
  });
  // « Mangé comme prévu » sans changement de portion ni ajout ; sinon « modifié »
  if (clean.status === 'eaten_as_planned' && (clean.servings !== clean.planned?.plannedServings || (clean.extras || []).length)) clean.status = 'eaten_modified';
  const ops: WriteOp[] = [{ store: 'nutritionLogs', put: [clean] }];
  if ((photos.put || []).length || delPh.size) ops.push({ store: 'foodPhotos', put: (photos.put || []).map((p) => ({ ...p, logId: clean.id })), del: [...delPh] });
  await write(ops);
  return clean;
}

/** Garde le suivi d'analyse cohérent avec « À analyser » choisi par l'utilisatrice. */
function syncAnalysis(l: MealConsumptionRecord) {
  const a = l.analysis;
  if (l.status === 'not_eaten') return undefined;
  if (!l.pendingAnalysis) return a && a.status === 'analyzed' ? a : undefined; // résolu à la main : plus d'attente
  if (a?.status === 'analyzed') return { ...a, status: 'to_analyze' as const }; // à refaire
  return a;
}

function describe(l: MealConsumptionRecord): string {
  const base = CONSUMPTION_LABELS[l.status];
  const parts = [base];
  if (l.servings !== undefined && l.planned && l.servings !== l.planned.plannedServings) parts.push(`portion ${fmtServings(l.servings)} (prévu ${fmtServings(l.planned.plannedServings)})`);
  if (l.status === 'replaced') parts.push(`par « ${l.name} »`);
  if ((l.extras || []).length) parts.push(`+ ${l.extras!.map((e) => e.name).join(', ')}`);
  if (l.pendingAnalysis) parts.push('à analyser');
  return parts.join(' · ');
}

/** Repas spontané (hors menu). Sans valeurs connues, il est marqué « À analyser » : rien n'est inventé. */
export async function addSpontaneous(p: { date: ISODate; category: MealCategory; time?: string; name: string; description?: string; quantities?: string; values?: NutritionValues; pendingAnalysis?: boolean; photos?: Omit<FoodPhotoRecord, 'logId'>[]; extra?: Partial<MealConsumptionRecord>; extraOps?: WriteOp[] }) {
  if (!canLog(p.date)) throw new Error('Impossible de documenter un jour à venir.');
  const photos = p.photos || [];
  if (photos.length > 6) throw new Error('Au plus 6 photos par repas.');
  const name = p.name.trim() || p.description?.trim().slice(0, 60) || (photos.length ? (photos.some((x) => x.kind === 'meal') ? 'Repas en photo' : 'Produit (étiquette en photo)') : '');
  if (!name) throw new Error('Indiquez un nom, une description ou ajoutez une photo.');
  const known = p.values && MACROS.some((k) => typeof (p.values as any)[k] === 'number');
  const at = now();
  const log: MealConsumptionRecord = strip({
    id: uid('eat'), date: p.date, origin: 'spontaneous', category: p.category, time: p.time || undefined, name, description: p.description?.trim() || undefined,
    status: 'eaten', ownValues: known ? p.values : undefined, pendingAnalysis: p.pendingAnalysis || !known || undefined,
    quantities: p.quantities?.trim() || undefined, photoIds: photos.length ? photos.map((x) => x.id) : undefined,
    revision: 1, changes: [{ at, detail: 'Repas hors menu ajouté' }], confirmedAt: at, createdAt: at, updatedAt: at, ...(p.extra || {}),
  } as MealConsumptionRecord);
  await write([{ store: 'nutritionLogs', put: [log] }, ...(photos.length ? [{ store: 'foodPhotos' as const, put: photos.map((x) => ({ ...x, logId: log.id })) }] : []), ...(p.extraOps || [])]);
  return log;
}

/* ------------------------------ Calculs ------------------------------ */

const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);
function valuesTotals(v: NutritionValues | undefined): Totals {
  return mealTotals({ mealValues: v, personalServings: 1, originalServings: 1 });
}
function allUnknown(): Totals {
  return mealTotals({}); // aucune valeur : tout inconnu
}

/** Valeurs consommées d'un enregistrement (instantané figé). « Pas mangé » = zéro réel ; valeurs inconnues = inconnues. */
export function logTotals(l: MealConsumptionRecord): Totals {
  let t = emptyTotals();
  if (l.status === 'not_eaten') { for (const k of MACROS) t[k] = { value: 0, known: 1, unknown: 0 }; return t; } // zéro réel
  if (l.status === 'eaten_as_planned' || l.status === 'eaten_modified') {
    const p = l.planned;
    t = p ? mealTotals({ mealValues: p.mealValues, originalServings: p.originalServings ?? p.plannedServings, personalServings: l.servings ?? p.plannedServings, recipePerServing: p.recipePerServing, items: p.items }) : allUnknown();
    if (p?.items?.length && !p.mealValues && !p.recipePerServing && isNum(l.servings) && l.servings !== p.plannedServings) {
      // aliments sans recette : mise à l'échelle proportionnelle à la portion consommée
      t = mergeTotals(emptyTotals(), scaleTotals(t, l.servings / (p.plannedServings || 1)));
    }
  } else {
    t = l.ownValues ? valuesTotals(l.ownValues) : allUnknown();
  }
  for (const e of l.extras || []) t = mergeTotals(t, valuesTotals(e.values));
  return t;
}
function scaleTotals(t: Totals, f: number): Totals {
  const o = emptyTotals();
  for (const k of MACROS) o[k] = { ...t[k], value: t[k].value === null ? null : Math.round(t[k].value! * f * 10) / 10 };
  return o;
}

export type JournalEntry =
  | { kind: 'planned'; meal: PlannedMealRecord; log?: MealConsumptionRecord }
  | { kind: 'spontaneous'; log: MealConsumptionRecord };

export interface DayJournal {
  date: ISODate;
  entries: JournalEntry[];
  planned: Totals;               // repas prévus du jour (portions prévues actuelles)
  consumed: Totals;              // consommations enregistrées seulement
  counts: { planned: number; documented: number; asPlanned: number; modified: number; replaced: number; notEaten: number; notLogged: number; spontaneous: number; pendingAnalysis: number; toAnalyze: number; awaiting: number; needsInfo: number; analyzed: number };
}

/** Journal d'une journée : repas prévus (avec leur consommation éventuelle) + consommations hors menu ou détachées du menu. */
export function dayJournal(date: ISODate): DayJournal {
  const { meals } = mealsOn(date);
  const logs = logsOn(date);
  const used = new Set<string>();
  const entries: JournalEntry[] = meals.map((m) => {
    const f = findLog(m); const log = f && f.date === date && !used.has(f.id) ? f : undefined;
    if (log) used.add(log.id);
    return { kind: 'planned', meal: m, log };
  });
  for (const l of logs) if (!used.has(l.id)) entries.push({ kind: 'spontaneous', log: l });
  const key = (e: JournalEntry) => (e.kind === 'planned' ? e.meal : { category: e.log.category, time: e.log.time, order: 999 } as any);
  entries.sort((a, b) => dayOrder(key(a), key(b)));
  const consumed = logs.reduce((acc, l) => mergeTotals(acc, logTotals(l)), emptyTotals());
  const pl = entries.filter((e) => e.kind === 'planned') as Extract<JournalEntry, { kind: 'planned' }>[];
  const st = (s: ConsumptionStatus) => logs.filter((l) => l.status === s).length;
  return {
    date, entries, planned: sumMeals(meals), consumed,
    counts: {
      planned: pl.length, documented: pl.filter((e) => e.log).length, asPlanned: st('eaten_as_planned'), modified: st('eaten_modified'), replaced: st('replaced'),
      notEaten: st('not_eaten'), notLogged: pl.filter((e) => !e.log).length, spontaneous: logs.filter((l) => l.origin === 'spontaneous').length,
      pendingAnalysis: logs.filter((l) => l.pendingAnalysis).length,
      toAnalyze: logs.filter((l) => analysisStatus(l) === 'to_analyze').length, awaiting: logs.filter((l) => analysisStatus(l) === 'awaiting').length,
      needsInfo: logs.filter((l) => analysisStatus(l) === 'needs_info').length, analyzed: logs.filter((l) => analysisStatus(l) === 'analyzed').length,
    },
  };
}

export const STATUS_SHORT: Record<ConsumptionStatus, string> = { eaten_as_planned: 'Mangé', eaten_modified: 'Modifié', replaced: 'Remplacé', not_eaten: 'Pas mangé', eaten: 'Hors menu' };
export type { FoodItemPortion };
