/**
 * Nutrition (V1.2.0) — logique de planification.
 *
 * Règles :
 *  • un repas prévu n'est jamais une consommation (la consommation réelle est dans logic/nutritionLog.ts, V1.2.1) ;
 *  • null = inconnu, 0 = réellement nul : une valeur inconnue n'est jamais additionnée comme un zéro ;
 *  • les apports personnels se calculent sur la portion personnelle, jamais sur la recette entière ;
 *  • les valeurs d'un repas sont figées à l'import (recipePerServing) : modifier une recette ne change pas un repas déjà planifié ;
 *  • aucune cible calculée par l'application (poids, formule, Readiness, entraînement annulé : rien n'est ajusté automatiquement).
 */
import type {
  DayProfile, ISODate, MealCategory, NutritionPlanRecord, NutritionTarget, NutritionValues, PlannedMealRecord, PlanDay, Recipe,
} from '../types';
import { MEAL_CATEGORIES, MEAL_CATEGORY_LABELS } from '../types';
import { getState, write } from '../db';
import { addDays, formatDayShort, todayISO, uid } from './dates';
import { prepsOnPlanDelete } from './mealPrep';
import { mealsFromContent } from './importNutrition';

export type MacroKey = 'kcal' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG';
export const MACROS: MacroKey[] = ['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'];
export const MACRO_LABEL: Record<MacroKey, string> = { kcal: 'Énergie', proteinG: 'Protéines', carbsG: 'Glucides', fatG: 'Lipides', fiberG: 'Fibres' };
export const MACRO_UNIT: Record<MacroKey, string> = { kcal: 'kcal', proteinG: 'g', carbsG: 'g', fatG: 'g', fiberG: 'g' };

/** Total d'une valeur : somme des valeurs connues + nombre de valeurs inconnues (jamais remplacées par zéro). */
export interface MacroTotal { value: number | null; known: number; unknown: number }
export type Totals = Record<MacroKey, MacroTotal>;

const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);
const round1 = (v: number) => Math.round(v * 10) / 10;

export function emptyTotals(): Totals {
  const t = {} as Totals;
  for (const k of MACROS) t[k] = { value: null, known: 0, unknown: 0 };
  return t;
}

/** Multiplie des valeurs (portion × facteur) ; une valeur inconnue reste inconnue. */
export function scaleValues(v: NutritionValues | undefined, factor: number): NutritionValues | undefined {
  if (!v) return undefined;
  const s = (x: number | null | undefined) => (isNum(x) ? round1(x * factor) : x === undefined ? undefined : null);
  return { kcal: s(v.kcal) as number | null, proteinG: s(v.proteinG) as number | null, carbsG: s(v.carbsG) as number | null, fatG: s(v.fatG) as number | null, ...(v.fiberG !== undefined ? { fiberG: s(v.fiberG) as number | null } : {}), source: v.source };
}

/** Ajoute des valeurs à un total. `optionalFiber` : des fibres absentes ne comptent pas comme inconnues (champ facultatif). */
function addTo(t: Totals, v: NutritionValues | undefined) {
  for (const k of MACROS) {
    const x = v ? (v as any)[k] : undefined;
    if (isNum(x)) { t[k].value = round1((t[k].value ?? 0) + x); t[k].known++; }
    else if (k !== 'fiberG' || x === null) t[k].unknown++;
  }
}
export function mergeTotals(a: Totals, b: Totals): Totals {
  const t = emptyTotals();
  for (const k of MACROS) {
    const va = a[k].value, vb = b[k].value;
    t[k] = { value: va === null && vb === null ? null : round1((va ?? 0) + (vb ?? 0)), known: a[k].known + b[k].known, unknown: a[k].unknown + b[k].unknown };
  }
  return t;
}

/**
 * Valeurs prévues d'UN repas pour la portion personnelle actuelle.
 * Priorité : valeurs du repas complet (mises à l'échelle si la portion change) ; sinon portion de recette (copie figée) + aliments.
 */
export function mealTotals(m: Pick<PlannedMealRecord, 'mealValues' | 'originalServings' | 'personalServings' | 'recipePerServing' | 'items'>): Totals {
  const t = emptyTotals();
  const servings = isNum(m.personalServings) ? m.personalServings : 1;
  if (m.mealValues) {
    const f = isNum(m.originalServings) && m.originalServings > 0 ? servings / m.originalServings : 1;
    addTo(t, scaleValues(m.mealValues, f));
    return t;
  }
  let any = false;
  if (m.recipePerServing) { addTo(t, scaleValues(m.recipePerServing, servings)); any = true; }
  for (const it of m.items || []) { addTo(t, it.values); any = true; }
  if (!any) addTo(t, undefined); // aucune valeur : tout est inconnu (jamais zéro)
  return t;
}

export function sumMeals(meals: PlannedMealRecord[]): Totals {
  return meals.reduce((acc, m) => mergeTotals(acc, mealTotals(m)), emptyTotals());
}

/** Texte d'une valeur prévue : « 520 kcal », « 520 kcal + ? » (partiel), « non renseigné ». */
export function fmtTotal(t: MacroTotal, unit: string): string {
  if (t.value === null) return 'non renseigné';
  return `${Math.round(t.value)}${unit === 'kcal' ? ' kcal' : ' g'}${t.unknown ? ' + ?' : ''}`;
}
export function fmtValue(v: number | null | undefined, unit: string): string {
  if (!isNum(v)) return 'non renseigné';
  return `${Math.round(v * 10) / 10}${unit === 'kcal' ? ' kcal' : ' g'}`;
}
export function fmtServings(n: number | undefined): string {
  if (!isNum(n)) return '—';
  const frac: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾', '0.33': '⅓', '0.67': '⅔' };
  const whole = Math.floor(n); const rest = round2(n - whole);
  const f = frac[String(rest)];
  if (rest === 0) return String(whole);
  if (f) return whole ? `${whole} ${f}` : f;
  return String(round2(n)).replace('.', ',');
}
const round2 = (v: number) => Math.round(v * 100) / 100;

/* ------------------------------ Plans : état et résolution ------------------------------ */

export type PlanPhase = 'upcoming' | 'current' | 'past';
export function planPhase(p: Pick<NutritionPlanRecord, 'startDate' | 'endDate'>, today = todayISO()): PlanPhase {
  if (p.startDate > today) return 'upcoming';
  if (p.endDate < today) return 'past';
  return 'current';
}
export const PHASE_LABEL: Record<PlanPhase, string> = { upcoming: 'À venir', current: 'En cours', past: 'Terminé' };

export function datesOf(p: Pick<NutritionPlanRecord, 'startDate' | 'endDate'>): ISODate[] {
  const out: ISODate[] = [];
  for (let d = p.startDate; d <= p.endDate && out.length < 62; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Jours cédés par un plan à d'autres menus. */
export function excludedDates(p: Pick<NutritionPlanRecord, 'yields'>): ISODate[] {
  return (p.yields || []).flatMap((y) => y.dates);
}

/** Supprime un menu (action explicite) : ses repas prévus sont retirés et les jours que d'autres menus lui avaient cédés leur sont rendus. */
export async function deletePlan(id: string) {
  const s = getState();
  const others = s.nutritionPlans.filter((p) => p.id !== id && ((p.yields || []).some((y) => y.to === id) || p.supersededBy === id));
  const at = new Date().toISOString();
  const plan = s.nutritionPlans.find((p) => p.id === id);
  const back = s.nutritionPlans.find((p) => p.supersededBy === id);
  await write([
    ...(plan ? [prepsOnPlanDelete(plan, back, back ? mealsFromContent(back) : [], at).op] : []),
    { store: 'nutritionPlans', del: [id], put: others.map((p) => { const n: NutritionPlanRecord = { ...p, yields: (p.yields || []).filter((y) => y.to !== id), updatedAt: at, history: [...(p.history || []), { at, change: 'Jours rendus : le menu prioritaire a été supprimé' }] }; if (n.supersededBy === id) delete n.supersededBy; return n; }) },
    { store: 'nutritionMeals', del: s.nutritionMeals.filter((m) => m.planRecordId === id).map((m) => m.id) },
  ]);
}

/** Plans triés : le plus récemment importé d'abord. */
export function plansSorted(): NutritionPlanRecord[] {
  return [...getState().nutritionPlans].sort((a, b) => b.importedAt.localeCompare(a.importedAt) || b.importSeq - a.importSeq);
}

/** Le plan qui s'applique à une date (le plus récent qui couvre la date, n'est pas remplacé et n'a pas cédé ce jour). */
export function planForDate(date: ISODate): NutritionPlanRecord | undefined {
  return plansSorted().find((p) => !p.supersededBy && p.startDate <= date && p.endDate >= date && !excludedDates(p).includes(date));
}

/** Jours d'un plan où il s'applique réellement (hors jours cédés à un autre menu). */
export function activeDatesOf(p: NutritionPlanRecord): ISODate[] {
  if (p.supersededBy) return [];
  return datesOf(p).filter((d) => !excludedDates(p).includes(d));
}

export function mealsOfPlan(planRecordId: string, includeRemoved = false): PlannedMealRecord[] {
  return getState().nutritionMeals.filter((m) => m.planRecordId === planRecordId && (includeRemoved || !m.removed)).sort(mealOrder);
}
export function mealOrder(a: PlannedMealRecord, b: PlannedMealRecord): number {
  return a.date.localeCompare(b.date) || MEAL_CATEGORIES.indexOf(a.category) - MEAL_CATEGORIES.indexOf(b.category) || (a.time || '99').localeCompare(b.time || '99') || a.order - b.order;
}
/** Ordre d'affichage dans une journée : par heure si connue, sinon par catégorie. */
export function dayOrder(a: PlannedMealRecord, b: PlannedMealRecord): number {
  if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time);
  return MEAL_CATEGORIES.indexOf(a.category) - MEAL_CATEGORIES.indexOf(b.category) || (a.time || '99').localeCompare(b.time || '99') || a.order - b.order;
}

export function mealsOn(date: ISODate): { plan?: NutritionPlanRecord; day?: PlanDay; meals: PlannedMealRecord[] } {
  const plan = planForDate(date);
  if (!plan) return { meals: [] };
  const meals = getState().nutritionMeals.filter((m) => m.planRecordId === plan.id && m.date === date && !m.removed).sort(dayOrder);
  return { plan, day: plan.content.days.find((d) => d.date === date), meals };
}

export function recipeOf(plan: NutritionPlanRecord | undefined, recipeId?: string): Recipe | undefined {
  if (!plan || !recipeId) return undefined;
  return plan.content.recipes.find((r) => r.id === recipeId);
}

/** Objectif importé applicable à une journée : objectif du profil de la journée, sinon objectif quotidien. Jamais calculé. */
export function targetFor(plan: NutritionPlanRecord | undefined, profile?: DayProfile): { target?: NutritionTarget; basis?: string } {
  const t = plan?.content.targets;
  if (!t) return {};
  if (profile && t.byProfile?.[profile]) return { target: t.byProfile[profile], basis: 'profil' };
  if (t.daily) return { target: t.daily, basis: 'quotidien' };
  return {};
}

/** Prochain repas prévu aujourd'hui : uniquement si une heure est indiquée (sinon non déterminable). */
export function nextMeal(meals: PlannedMealRecord[], now = new Date()): PlannedMealRecord | undefined {
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return meals.filter((m) => m.time && m.time >= hm).sort((a, b) => a.time!.localeCompare(b.time!))[0];
}

export const categoryLabel = (c: MealCategory) => MEAL_CATEGORY_LABELS[c] || 'Autre';

/* ------------------------------ Modifications du menu ------------------------------ */

/** Un repas déjà documenté dans le journal (V1.2.1) n'est plus replanifié : annuler d'abord la confirmation. */
export function isLocked(m: PlannedMealRecord): boolean {
  return m.status !== 'planned' || getState().nutritionLogs.some((l) => l.plannedMealId === m.id || (!!m.sourceMealId && l.sourceMealId === m.sourceMealId && l.date === m.date && (l.planRecordId || '').split('#')[0] === m.planRecordId.split('#')[0]));
}

function stamp(m: PlannedMealRecord, kind: PlannedMealRecord['changes'][number]['kind'], detail: string): PlannedMealRecord {
  const at = new Date().toISOString();
  return { ...m, revision: (m.revision || 1) + 1, updatedAt: at, changes: [...(m.changes || []), { at, kind, detail }] };
}
function guard(m: PlannedMealRecord | undefined): PlannedMealRecord {
  if (!m) throw new Error('Repas introuvable.');
  if (isLocked(m)) throw new Error('Ce repas est déjà documenté dans le journal : annulez la confirmation pour le replanifier.');
  return m;
}
const getMeal = (id: string) => getState().nutritionMeals.find((m) => m.id === id);
const nextOrder = (planRecordId: string, date: ISODate) => Math.max(0, ...getState().nutritionMeals.filter((m) => m.planRecordId === planRecordId && m.date === date).map((m) => m.order)) + 1;

export function movableDates(m: PlannedMealRecord): ISODate[] {
  const p = getState().nutritionPlans.find((x) => x.id === m.planRecordId);
  return p ? activeDatesOf(p) : [];
}

export async function moveMeal(id: string, date: ISODate, category?: MealCategory, kind: 'move' | 'postpone' = 'move') {
  const m = guard(getMeal(id));
  if (!movableDates(m).includes(date)) throw new Error('Cette journée ne fait pas partie du menu.');
  const cat = category || m.category;
  const detail = `${formatDayShort(m.date)} · ${categoryLabel(m.category)} → ${formatDayShort(date)} · ${categoryLabel(cat)}`;
  await write([{ store: 'nutritionMeals', put: [stamp({ ...m, date, category: cat, order: date === m.date && cat === m.category ? m.order : nextOrder(m.planRecordId, date) }, kind, detail)] }]);
}

export async function postponeMeal(id: string) {
  const m = guard(getMeal(id));
  const next = addDays(m.date, 1);
  if (!movableDates(m).includes(next)) throw new Error('Le lendemain ne fait pas partie de ce menu.');
  await moveMeal(id, next, undefined, 'postpone');
}

/** Interchange deux repas du même menu (jour, catégorie, heure et ordre). */
export async function swapMeals(idA: string, idB: string) {
  const a = guard(getMeal(idA)); const b = guard(getMeal(idB));
  if (a.planRecordId !== b.planRecordId) throw new Error('Les deux repas doivent appartenir au même menu.');
  const pos = (m: PlannedMealRecord) => ({ date: m.date, category: m.category, time: m.time, order: m.order });
  const na = stamp({ ...a, ...pos(b) }, 'swap', `Interchangé avec « ${b.name} » (${formatDayShort(b.date)} · ${categoryLabel(b.category)})`);
  const nb = stamp({ ...b, ...pos(a) }, 'swap', `Interchangé avec « ${a.name} » (${formatDayShort(a.date)} · ${categoryLabel(a.category)})`);
  if (!a.time) delete na.time; if (!b.time) delete nb.time;
  await write([{ store: 'nutritionMeals', put: [na, nb] }]);
}

export async function setServings(id: string, servings: number) {
  const m = guard(getMeal(id));
  if (!isNum(servings) || servings <= 0 || servings > 20) throw new Error('Portion invalide (entre 0,05 et 20).');
  const s = round2(servings);
  await write([{ store: 'nutritionMeals', put: [stamp({ ...m, personalServings: s }, 'portion', `Portion personnelle ${fmtServings(m.personalServings ?? 1)} → ${fmtServings(s)}`)] }]);
}

export async function removeMeal(id: string) {
  const m = guard(getMeal(id));
  await write([{ store: 'nutritionMeals', put: [stamp({ ...m, removed: true }, 'remove', 'Retiré du menu')] }]);
}
export async function restoreMeal(id: string) {
  const m = guard(getMeal(id));
  await write([{ store: 'nutritionMeals', put: [stamp({ ...m, removed: false }, 'restore', 'Rétabli dans le menu')] }]);
}

/** Ajoute un repas au menu, à partir d'une recette du menu (réutilisation) ou d'un simple nom (valeurs inconnues). */
export async function addMeal(planRecordId: string, input: { date: ISODate; category: MealCategory; time?: string; name?: string; recipeId?: string; libraryId?: string; servings?: number; notes?: string }): Promise<PlannedMealRecord> {
  const p = getState().nutritionPlans.find((x) => x.id === planRecordId);
  if (!p) throw new Error('Menu introuvable.');
  if (!activeDatesOf(p).includes(input.date)) throw new Error('Cette journée ne fait pas partie du menu.');
  const r = recipeOf(p, input.recipeId);
  const lib = !r && input.libraryId ? getState().foodLibrary.find((e) => e.id === input.libraryId && e.type === 'recipe') : undefined;
  if (input.libraryId && !r && !lib) throw new Error('Recette de la bibliothèque introuvable.');
  const name = (input.name || '').trim() || r?.name || lib?.name;
  if (!name) throw new Error('Indiquez un nom ou choisissez une recette.');
  const servings = isNum(input.servings) && input.servings > 0 ? round2(input.servings) : 1;
  const at = new Date().toISOString();
  const rec: PlannedMealRecord = {
    id: uid('meal'), planRecordId, origin: 'added', plannedDate: input.date, date: input.date, category: input.category,
    ...(input.time ? { time: input.time } : {}), order: nextOrder(planRecordId, input.date), name,
    ...(r ? { recipeId: r.id, recipePerServing: { ...r.perServing }, personalServings: servings, originalServings: servings } : lib ? { libraryRecipe: { entryId: lib.id, version: lib.version }, recipePerServing: { ...lib.values }, personalServings: servings, originalServings: servings } : { personalServings: servings, originalServings: servings }),
    ...(input.notes ? { notes: input.notes } : {}),
    status: 'planned', revision: 1, changes: [{ at, kind: 'add', detail: r ? `Ajouté à partir de la recette « ${r.name} »` : lib ? `Ajouté à partir de ma bibliothèque (« ${lib.name} »)` : 'Ajouté manuellement (valeurs non renseignées)' }],
    ...(p.isDemo ? { isDemo: true } : {}), createdAt: at, updatedAt: at,
  };
  await write([{ store: 'nutritionMeals', put: [rec] }]);
  return rec;
}

/** Nom d'un membre du foyer. */
export function memberLabel(plan: NutritionPlanRecord | undefined, id: string): string {
  return plan?.content.household?.members.find((m) => m.id === id)?.label || id;
}

/** Repas (dans tout le menu, y compris retirés) dont l'identifiant d'origine correspond. */
export function mealBySource(planRecordId: string, sourceMealId?: string): PlannedMealRecord | undefined {
  if (!sourceMealId) return undefined;
  return getState().nutritionMeals.find((m) => m.planRecordId === planRecordId && m.sourceMealId === sourceMealId);
}
