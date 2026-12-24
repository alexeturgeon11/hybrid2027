/**
 * « J'ai faim » (V1.2.5) — suggestions contextuelles, locales, simples, explicables et déterministes.
 *
 * Règles :
 *  • l'heure donne une PRIORITÉ, jamais une restriction : tout ce qui est admissible reste dans la liste, plus bas ;
 *  • aucune valeur nutritionnelle, aucun objectif ni aucun repas déjà mangé n'empêche une suggestion ;
 *  • rien n'est inventé : moment ou temps inconnu = inconnu (neutre), aucune disponibilité des ingrédients n'est supposée ;
 *  • un plat déjà prévu aujourd'hui est proposé comme REPAS PRÉVU (à confirmer), jamais en double depuis la bibliothèque ;
 *  • rien n'est enregistré ici : ni la faim, ni les suggestions vues.
 *
 * `suggest` est pure (heure et données en entrée) ; `hungryNow` lit l'état de l'application.
 */
import type { FoodLibraryEntry, ISODate, MealCategory, PlannedMealRecord } from '../types';
import { getState } from '../db';
import { todayISO } from './dates';
import { mealsOn, nextMeal } from './nutrition';
import { findLog, logsOn } from './nutritionLog';
import { fold, libraryEntryForRecipe } from './foodLibrary';
import { recipeOfMeal } from './family';

/* ------------------------------ Moments de la journée ------------------------------ */

export type Moment = 'breakfast' | 'snack' | 'lunch' | 'dinner';
/** Plages horaires du mandat (minutes depuis minuit, fin exclue). Hors plage : repas et collations, sans priorité de moment. */
export const SLOTS: { from: number; to: number; moment: Moment; category: MealCategory }[] = [
  { from: 5 * 60, to: 10 * 60, moment: 'breakfast', category: 'breakfast' },
  { from: 10 * 60, to: 11 * 60 + 30, moment: 'snack', category: 'snack_am' },
  { from: 11 * 60 + 30, to: 13 * 60 + 30, moment: 'lunch', category: 'lunch' },
  { from: 13 * 60 + 30, to: 16 * 60 + 30, moment: 'snack', category: 'snack_pm' },
  { from: 16 * 60 + 30, to: 19 * 60 + 30, moment: 'dinner', category: 'dinner' },
];
const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();
const slotAt = (min: number) => SLOTS.find((s) => min >= s.from && min < s.to);
/** Moment prioritaire à cette heure ; undefined = aucune priorité (soir et nuit). */
export const momentAt = (now: Date): Moment | undefined => slotAt(minutes(now))?.moment;

const CATEGORY_MOMENT: Partial<Record<MealCategory, Moment>> = {
  breakfast: 'breakfast', snack_am: 'snack', lunch: 'lunch', snack_pm: 'snack', dinner: 'dinner', snack_evening: 'snack', pre_workout: 'snack', during_workout: 'snack',
};

/** Moments indiqués par la catégorie et les étiquettes d'une entrée (vocabulaire québécois). Aucun mot reconnu = aucun moment. */
const WORDS: [RegExp, Moment[]][] = [
  [/\b(dejeuners?|brunchs?|breakfasts?)\b/, ['breakfast']],
  [/\b(collations?|snacks?|desserts?|gouters?)\b/, ['snack']],
  [/\b(diners?|lunchs?|lunches)\b/, ['lunch']],
  [/\b(soupers?|suppers?)\b/, ['dinner']],
  [/\bplats? (principal|principaux)\b/, ['lunch', 'dinner']],
];
export function momentsOf(e: Pick<FoodLibraryEntry, 'category' | 'tags'>): Moment[] {
  const t = fold([e.category, ...(e.tags || [])].filter(Boolean).join(' | ')).replace(/[-_]/g, ' ');
  return [...new Set(WORDS.filter(([re]) => re.test(t)).flatMap(([, m]) => m))];
}

/** Catégorie du journal proposée par défaut (toujours modifiable) : celle de l'heure ; le soir, souper si l'entrée en est un, sinon collation. */
export function defaultCategory(now: Date, e?: Pick<FoodLibraryEntry, 'category' | 'tags'>): MealCategory {
  const s = slotAt(minutes(now));
  if (s) return s.category;
  return e && minutes(now) >= SLOTS[SLOTS.length - 1].to && momentsOf(e).includes('dinner') ? 'dinner' : 'snack_evening';
}

/* ------------------------------ Suggestions ------------------------------ */

/** Repas prévu aujourd'hui et non encore noté. `entryId` : même plat dans ma bibliothèque. */
export interface PlannedOption { meal: PlannedMealRecord; entryId?: string; prepMin?: number; cookMin?: number }
export type Suggestion = { key: string; name: string; score: number; prepMin?: number; cookMin?: number } & (
  | { kind: 'planned'; meal: PlannedMealRecord }
  | { kind: 'library'; entry: FoodLibraryEntry });

export interface HungryInput {
  now: Date;
  planned: PlannedOption[];
  library: FoodLibraryEntry[];
  /** Entrées déjà mangées aujourd'hui : proposées plus bas, jamais retirées. */
  eatenToday?: string[];
}

/** Poids, du plus fort au plus faible : moment, menu du jour, favori, rapidité. */
const W = { moment: 100, otherMain: 50, anyTime: 60, unknownMoment: 40, plannedNow: 50, plannedLater: 20, favorite: 30, quick15: 10, quick30: 5, eaten: -60 };

const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);
const totalMin = (o: { prepMin?: number; cookMin?: number }) => (isNum(o.prepMin) || isNum(o.cookMin) ? (o.prepMin || 0) + (o.cookMin || 0) : undefined);
const quick = (min?: number) => (min === undefined ? 0 : min <= 15 ? W.quick15 : min <= 30 ? W.quick30 : 0);
const main = (m: Moment) => m === 'lunch' || m === 'dinner';

function momentScore(moments: Moment[], at: Moment | undefined): number {
  if (!moments.length) return W.unknownMoment;
  if (!at) return W.anyTime;
  if (moments.includes(at)) return W.moment;
  return main(at) && moments.some(main) ? W.otherMain : 0;
}

const hm = (t?: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : undefined; };
/** Repas prévu : passé (2 h après son heure, ou après sa plage), proche (3 h ou moment actuel), ou plus tard. */
function plannedWhen(m: PlannedMealRecord, min: number): 'past' | 'near' | 'later' {
  const t = hm(m.time);
  if (t !== undefined) return min > t + 120 ? 'past' : t - min <= 180 ? 'near' : 'later';
  const s = SLOTS.find((x) => x.category === m.category);
  if (s) return min >= s.to ? 'past' : min >= s.from ? 'near' : 'later';
  return m.category === 'snack_evening' && min < 19 * 60 + 30 ? 'later' : 'near';
}

/**
 * Un aliment, un produit ou une préparation de base (utilisée dans une autre recette) n'est pas un repas en soi (farine, sauce…).
 * Il n'est suggéré que si l'utilisatrice l'a mis en favori, l'a déjà noté seul, ou si sa catégorie indique un moment. Il reste accessible par la recherche.
 */
function standalone(e: FoodLibraryEntry, usedAsIngredient: Set<string>): boolean {
  if (e.type === 'meal' || (e.type === 'recipe' && !usedAsIngredient.has(e.id))) return true;
  return !!e.favorite || (e.useCount || 0) > 0 || momentsOf(e).length > 0;
}

/** Ordre stable d'une journée, différent d'un jour à l'autre : à égalité, ce ne sont pas toujours les mêmes plats. */
function dayRank(day: string, key: string): number {
  let h = 2166136261;
  for (const c of `${day}|${key}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Toutes les options admissibles, les plus pertinentes d'abord. L'écran en montre trois, puis les suivantes à la demande. */
export function suggest(i: HungryInput): Suggestion[] {
  const min = minutes(i.now); const at = momentAt(i.now);
  const day = `${i.now.getFullYear()}-${i.now.getMonth() + 1}-${i.now.getDate()}`;
  const eaten = new Set(i.eatenToday || []);
  const covered = new Set(i.planned.map((p) => p.entryId).filter(Boolean));
  const active = i.library.filter((e) => !e.archived);
  const usedAsIngredient = new Set(active.flatMap((e) => (e.type === 'recipe' ? (e.recipe?.ingredients || []).map((g) => g.ref) : [])).filter(Boolean) as string[]);
  const out: Suggestion[] = i.planned.map(({ meal, entryId, prepMin, cookMin }) => {
    const m = CATEGORY_MOMENT[meal.category]; const w = plannedWhen(meal, min);
    const fav = active.some((e) => e.id === entryId && e.favorite);
    return {
      kind: 'planned', key: `meal:${meal.id}`, name: meal.name, meal, prepMin, cookMin,
      score: momentScore(m ? [m] : [], at) + (w === 'near' ? W.plannedNow : w === 'later' ? W.plannedLater : 0) + (fav ? W.favorite : 0) + quick(totalMin({ prepMin, cookMin })),
    };
  });
  for (const e of active) {
    if (covered.has(e.id) || !standalone(e, usedAsIngredient)) continue;
    const prepMin = e.recipe?.prepMin, cookMin = e.recipe?.cookMin;
    out.push({
      kind: 'library', key: `lib:${e.id}`, name: e.name, entry: e, prepMin, cookMin,
      score: momentScore(momentsOf(e), at) + (e.favorite ? W.favorite : 0) + quick(totalMin({ prepMin, cookMin })) + (eaten.has(e.id) ? W.eaten : 0),
    });
  }
  return out.sort((a, b) => b.score - a.score || dayRank(day, a.key) - dayRank(day, b.key) || (a.key < b.key ? -1 : 1));
}

/* ------------------------------ Lecture de l'application ------------------------------ */

function plannedToday(date: ISODate) {
  const { plan, meals } = mealsOn(date);
  const lib = getState().foodLibrary;
  return meals.map((meal) => {
    const r = recipeOfMeal(meal, plan);
    const e = (meal.libraryRecipe && lib.find((x) => x.id === meal.libraryRecipe!.entryId))
      || (r?.origin === 'menu' && plan ? libraryEntryForRecipe(plan, r) : undefined)
      || lib.find((x) => !x.archived && (x.type === 'recipe' || x.type === 'meal') && fold(x.name) === fold(meal.name));
    // restants : rien à préparer, donc aucun temps de préparation affiché
    const opt: PlannedOption = { meal, entryId: e?.id, ...(meal.leftoverFrom ? {} : { prepMin: r?.prepMin, cookMin: r?.cookMin }) };
    return { opt, log: findLog(meal) };
  });
}

/** Repas prévu aujourd'hui, non noté, qui correspond à cette entrée : à confirmer plutôt que d'ajouter un doublon. */
export function plannedMealFor(entryId: string, date: ISODate = todayISO()): PlannedMealRecord | undefined {
  return plannedToday(date).find((p) => !p.log && p.opt.entryId === entryId)?.opt.meal;
}

export function hungryNow(now = new Date()): { moment?: Moment; next?: PlannedMealRecord; list: Suggestion[] } {
  const date = todayISO();
  const all = plannedToday(date);
  const planned = all.filter((p) => !p.log).map((p) => p.opt);
  const eatenToday = [
    ...all.filter((p) => p.log?.status === 'eaten_as_planned' || p.log?.status === 'eaten_modified').map((p) => p.opt.entryId),
    ...logsOn(date).map((l) => l.library?.entryId),
  ].filter(Boolean) as string[];
  const open = planned.map((p) => p.meal);
  // sans heure indiquée, le prochain repas est déduit de l'ordre des plages
  const next = nextMeal(open, now) || open.find((m) => !m.time && plannedWhen(m, minutes(now)) !== 'past');
  return { moment: momentAt(now), next, list: suggest({ now, planned, library: getState().foodLibrary, eatenToday }) };
}
