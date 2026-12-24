/**
 * Organisation familiale (V1.2.4) — préparation, rendement et restants.
 *
 * Règles :
 *  • la portion personnelle (et ses valeurs) ne dépend jamais des portions familiales ni du rendement ;
 *  • portions préparées = rendement choisi pour ce repas, sinon portions servies + portions réservées ;
 *  • un repas « restants » ne déclenche aucune préparation : ses ingrédients sont ceux du repas d'origine (jamais comptés deux fois) ;
 *  • les incohérences de quantité sont signalées, jamais bloquantes ;
 *  • les consommations déjà confirmées (nutritionLogs) ne sont jamais modifiées : elles gardent leur instantané.
 */
import type { FoodLibraryEntry, Ingredient, ISODate, NutritionPlanRecord, NutritionValues, PlannedMealRecord } from '../types';
import { getState, write } from '../db';
import { categoryLabel, dayOrder, fmtServings, isLocked, recipeOf } from './nutrition';
import { libraryEntryForRecipe } from './foodLibrary';
import { formatDayShort } from './dates';

const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);
const round2 = (v: number) => Math.round(v * 100) / 100;

/** Recette affichable, qu'elle vienne du menu importé ou de la bibliothèque personnelle. */
export interface RecipeView {
  key: string;                   // `menu:<recipeId>` ou `lib:<entryId>`
  origin: 'menu' | 'library';
  id: string;
  name: string;
  description?: string;
  servings: number;              // rendement de la recette (portions préparées par la recette d'origine)
  totalQuantity?: { amount: number; unit: string };
  prepMin?: number;
  cookMin?: number;
  ingredients: (Ingredient & { ref?: string })[]; // ref : autre entrée de la bibliothèque (sous-recette possible)
  instructions: string[];
  perServing: NutritionValues;
  total?: NutritionValues;       // recette entière, pour `servings` portions
  storage?: string;
  freezer?: boolean;
  freezerNote?: string;
  libraryId?: string;
  libraryVersion?: number;
}

export function recipeFromLibrary(e: FoodLibraryEntry): RecipeView | undefined {
  if (e.type !== 'recipe' || !e.recipe) return undefined;
  const r = e.recipe;
  return {
    key: `lib:${e.id}`, origin: 'library', id: e.id, name: e.name, description: e.notes, servings: r.servings > 0 ? r.servings : 1, totalQuantity: r.totalQuantity,
    prepMin: r.prepMin, cookMin: r.cookMin, ingredients: r.ingredients.map((g) => ({ name: g.name, quantity: g.quantity ?? null, unit: g.unit, note: g.note, ref: g.ref })),
    instructions: r.instructions || [], perServing: e.values, total: r.total, storage: r.storage, freezer: r.freezer, freezerNote: r.freezerNote, libraryId: e.id, libraryVersion: e.version,
  };
}

export function menuRecipeView(plan: NutritionPlanRecord, recipeId: string): RecipeView | undefined {
  const r = recipeOf(plan, recipeId);
  if (!r) return undefined;
  const lib = libraryEntryForRecipe(plan, r);
  return {
    key: `menu:${r.id}`, origin: 'menu', id: r.id, name: r.name, description: r.description, servings: r.servings > 0 ? r.servings : 1, totalQuantity: r.totalQuantity,
    prepMin: r.prepMin, cookMin: r.cookMin, ingredients: r.ingredients, instructions: r.instructions, perServing: r.perServing, total: r.total,
    storage: r.storage || lib?.recipe?.storage, freezer: lib?.recipe?.freezer ?? (/congél/i.test(r.storage || '') ? true : undefined), freezerNote: lib?.recipe?.freezerNote,
    libraryId: lib?.id, libraryVersion: lib?.version,
  };
}

/** Recette utilisée par un repas prévu : recette du menu, sinon recette de la bibliothèque. */
export function recipeOfMeal(m: PlannedMealRecord, plan?: NutritionPlanRecord): RecipeView | undefined {
  if (plan && m.recipeId) { const v = menuRecipeView(plan, m.recipeId); if (v) return v; }
  if (m.libraryRecipe) { const e = getState().foodLibrary.find((x) => x.id === m.libraryRecipe!.entryId); if (e) return recipeFromLibrary(e); }
  return undefined;
}

/** Valeurs de la recette complète pour n portions préparées (par portion × n ; ou total proportionnel s'il est fourni). Inconnu reste inconnu. */
export function wholeRecipeValues(r: RecipeView, prepared: number): NutritionValues {
  const base = r.total, f = base ? prepared / r.servings : prepared;
  const src = base || r.perServing;
  const s = (x: number | null | undefined) => (isNum(x) ? Math.round(x * f * 10) / 10 : null);
  return { kcal: s(src.kcal), proteinG: s(src.proteinG), carbsG: s(src.carbsG), fatG: s(src.fatG), ...(src.fiberG !== undefined ? { fiberG: s(src.fiberG) } : {}), source: src.source };
}

/** Quantité d'un ingrédient pour n portions préparées (règle de trois sur le rendement). null = non précisée. */
export function scaledQuantity(q: number | null | undefined, recipeServings: number, prepared: number): number | null {
  if (!isNum(q)) return null;
  return Math.round(q * (prepared / (recipeServings > 0 ? recipeServings : 1)) * 1000) / 1000;
}

/* ------------------------------ Portions et restants ------------------------------ */

const mealKey = (m: PlannedMealRecord) => m.sourceMealId || m.id;

/** Repas d'origine des restants (dans le même menu, retiré ou non). */
export function leftoverSourceOf(m: PlannedMealRecord, meals = getState().nutritionMeals): PlannedMealRecord | undefined {
  if (!m.leftoverFrom) return undefined;
  return meals.find((x) => x.planRecordId === m.planRecordId && x.id !== m.id && (x.sourceMealId === m.leftoverFrom || x.id === m.leftoverFrom));
}

/** Repas qui consomment les restants de m (repas non retirés). */
export function leftoverUsesOf(m: PlannedMealRecord, meals = getState().nutritionMeals): PlannedMealRecord[] {
  return meals.filter((x) => x.planRecordId === m.planRecordId && !x.removed && x.id !== m.id && x.leftoverFrom && (x.leftoverFrom === m.sourceMealId || x.leftoverFrom === m.id)).sort(chrono);
}

function chrono(a: PlannedMealRecord, b: PlannedMealRecord) { return a.date.localeCompare(b.date) || dayOrder(a, b); }

/** Portions servies au repas (toutes personnes) : déclarées, sinon ma portion + celles des autres membres. */
export function servedAt(m: PlannedMealRecord): number {
  if (isNum(m.household?.servingsServed)) return m.household!.servingsServed!;
  return round2((isNum(m.personalServings) ? m.personalServings : 1) + (m.household?.portions || []).reduce((a, p) => a + (isNum(p.servings) ? p.servings : 0), 0));
}

export interface Preparation {
  kind: 'prepared' | 'leftover' | 'simple';  // simple = aucun ingrédient de recette (aliments seuls ou nom libre)
  recipe?: RecipeView;
  served: number;
  reserved?: number;             // portions réservées pour des restants (déclarées)
  prepared: number;              // portions préparées (rendement choisi, sinon servies + réservées)
  preparedExplicit: boolean;
  source?: PlannedMealRecord;    // repas d'origine (restants)
  uses: PlannedMealRecord[];     // repas qui consomment les restants
  usesServings: number;
  warnings: string[];
}

export function preparationOf(m: PlannedMealRecord, plan?: NutritionPlanRecord, meals = getState().nutritionMeals): Preparation {
  const recipe = recipeOfMeal(m, plan);
  const served = servedAt(m);
  const reserved = isNum(m.household?.leftoverServings) ? m.household!.leftoverServings! : undefined;
  const preparedExplicit = isNum(m.preparedServings) && m.preparedServings > 0;
  const prepared = preparedExplicit ? m.preparedServings! : round2(served + (reserved ?? 0));
  const src = leftoverSourceOf(m, meals);
  const uses = leftoverUsesOf(m, meals);
  const usesServings = round2(uses.reduce((a, u) => a + servedAt(u), 0));
  const warnings: string[] = [];
  let kind: Preparation['kind'] = recipe ? 'prepared' : 'simple';
  if (m.leftoverFrom) {
    if (src && !src.removed) {
      kind = 'leftover';
      if (chrono(m, src) < 0) warnings.push(`Ce repas utilise des restants du ${formatDayShort(src.date)}, préparés plus tard.`);
      const srcRecipe = recipeOfMeal(src, plan);
      if (srcRecipe && recipe && srcRecipe.key !== recipe.key) warnings.push(`Les restants viennent d’une autre recette (« ${srcRecipe.name} »).`);
    } else warnings.push('Le repas d’origine des restants n’est plus au menu : ses ingrédients sont comptés pour ce repas.');
  }
  if (kind !== 'leftover') {
    if (preparedExplicit && served + (reserved ?? 0) > prepared + 0.001) warnings.push(`Portions servies (${fmtServings(served)}) et réservées (${fmtServings(reserved ?? 0)}) : plus que les ${fmtServings(prepared)} portions préparées.`);
    const available = reserved ?? Math.max(0, round2(prepared - served));
    if (uses.length && usesServings > available + 0.001) warnings.push(`Les restants prévus (${fmtServings(usesServings)} portion${usesServings > 1 ? 's' : ''}) dépassent les portions ${reserved !== undefined ? 'réservées' : 'disponibles'} (${fmtServings(available)}).`);
  }
  return { kind, recipe, served, reserved, prepared, preparedExplicit, source: src, uses, usesServings, warnings };
}

/* ------------------------------ Modifications (planification familiale) ------------------------------ */

/** Journal de modification sans changer la révision : le rendement et les restants ne modifient pas la portion personnelle. */
function noted(m: PlannedMealRecord, kind: PlannedMealRecord['changes'][number]['kind'], detail: string): PlannedMealRecord {
  const at = new Date().toISOString();
  return { ...m, updatedAt: at, changes: [...(m.changes || []), { at, kind, detail }] };
}
const getMeal = (id: string) => { const m = getState().nutritionMeals.find((x) => x.id === id); if (!m) throw new Error('Repas introuvable.'); return m; };
const checkN = (n: number, label: string) => { if (!isNum(n) || n < 0 || n > 60) throw new Error(`${label} invalide (entre 0 et 60).`); return round2(n); };

/** Rendement choisi pour ce repas (portions préparées). undefined = revenir au calcul (servies + réservées). */
export async function setPreparedServings(id: string, n: number | undefined) {
  const m = getMeal(id);
  const v = n === undefined ? undefined : checkN(n, 'Nombre de portions préparées');
  if (v !== undefined && v <= 0) throw new Error('Nombre de portions préparées invalide.');
  const next: PlannedMealRecord = { ...m };
  if (v === undefined) delete next.preparedServings; else next.preparedServings = v;
  await write([{ store: 'nutritionMeals', put: [noted(next, 'yield', v === undefined ? 'Portions préparées : calcul automatique' : `Portions préparées : ${fmtServings(v)}`)] }]);
}

/** Portions servies et réservées (repas familial). Ne touche jamais la portion personnelle. */
export async function setHouseholdServings(id: string, p: { served?: number | null; reserved?: number | null }) {
  const m = getMeal(id);
  const h = { ...(m.household || {}) };
  const parts: string[] = [];
  if (p.served !== undefined) { if (p.served === null) delete h.servingsServed; else { h.servingsServed = checkN(p.served, 'Nombre de portions servies'); } parts.push(`servies ${p.served === null ? 'auto' : fmtServings(h.servingsServed)}`); }
  if (p.reserved !== undefined) { if (p.reserved === null) delete h.leftoverServings; else { h.leftoverServings = checkN(p.reserved, 'Nombre de portions réservées'); } parts.push(`réservées ${p.reserved === null ? '—' : fmtServings(h.leftoverServings)}`); }
  await write([{ store: 'nutritionMeals', put: [noted({ ...m, household: h }, 'household', `Portions ${parts.join(', ')}`)] }]);
}

/** Utilisation prévue des restants : ce repas utilise les restants de `sourceId`, ou est préparé (null). */
export async function setLeftoverSource(id: string, sourceId: string | null) {
  const s = getState();
  const m = getMeal(id);
  const puts: PlannedMealRecord[] = [];
  const old = leftoverSourceOf(m);
  const key = mealKey(m);
  if (old) puts.push(noted({ ...old, household: { ...(old.household || {}), leftoverFor: (old.household?.leftoverFor || []).filter((k) => k !== key) } }, 'leftover', `Restants : « ${m.name} » ne les utilise plus`));
  let next: PlannedMealRecord;
  if (sourceId) {
    const src = s.nutritionMeals.find((x) => x.id === sourceId);
    if (!src || src.planRecordId !== m.planRecordId || src.id === m.id) throw new Error('Repas d’origine introuvable dans ce menu.');
    if (src.leftoverFrom) throw new Error('Ce repas utilise lui-même des restants : choisissez le repas où le plat est préparé.');
    const base = puts.find((x) => x.id === src.id) || src;
    const withFor = noted({ ...base, household: { ...(base.household || {}), leftoverFor: [...new Set([...(base.household?.leftoverFor || []), key])] } }, 'leftover', `Restants prévus pour « ${m.name} » (${formatDayShort(m.date)} · ${categoryLabel(m.category)})`);
    const i = puts.findIndex((x) => x.id === src.id); if (i >= 0) puts[i] = withFor; else puts.push(withFor);
    next = noted({ ...m, leftoverFrom: mealKey(src) }, 'leftover', `Utilise les restants de « ${src.name} » (${formatDayShort(src.date)})`);
  } else {
    next = { ...m }; delete next.leftoverFrom;
    next = noted(next, 'leftover', 'Préparé pour ce repas (n’utilise plus de restants)');
  }
  puts.push(next);
  await write([{ store: 'nutritionMeals', put: puts }]);
}

/** Repas pouvant fournir des restants à m : même menu, avec recette, préparé (pas lui-même des restants), non retiré. */
export function leftoverCandidates(m: PlannedMealRecord, plan?: NutritionPlanRecord): PlannedMealRecord[] {
  const r = recipeOfMeal(m, plan);
  return getState().nutritionMeals.filter((x) => x.planRecordId === m.planRecordId && x.id !== m.id && !x.removed && !x.leftoverFrom && recipeOfMeal(x, plan) && (!r || recipeOfMeal(x, plan)!.key === r.key)).sort(chrono);
}

/** Remplace le repas prévu par une recette du menu ou de la bibliothèque. Refusé pour un repas déjà documenté (consommation conservée). */
export async function replaceMealRecipe(id: string, by: { recipeId?: string; libraryId?: string }) {
  const s = getState();
  const m = getMeal(id);
  if (isLocked(m)) throw new Error('Ce repas est déjà documenté dans le journal : annulez la confirmation pour le replanifier.');
  const plan = s.nutritionPlans.find((p) => p.id === m.planRecordId);
  let view: RecipeView | undefined;
  if (by.recipeId) view = plan ? menuRecipeView(plan, by.recipeId) : undefined;
  else if (by.libraryId) { const e = s.foodLibrary.find((x) => x.id === by.libraryId); view = e ? recipeFromLibrary(e) : undefined; }
  if (!view) throw new Error('Recette introuvable.');
  const at = new Date().toISOString();
  const n: PlannedMealRecord = { ...m, name: view.name, recipePerServing: { ...view.perServing }, revision: (m.revision || 1) + 1, updatedAt: at, changes: [...(m.changes || []), { at, kind: 'replace', detail: `Remplacé : « ${m.name} » → « ${view.name} »${view.origin === 'library' ? ' (ma bibliothèque)' : ''}` }] };
  delete n.mealValues; delete n.items; delete n.description; delete n.preparedServings;
  if (view.origin === 'menu') { n.recipeId = view.id; delete n.libraryRecipe; } else { delete n.recipeId; n.libraryRecipe = { entryId: view.id, version: view.libraryVersion || 1 }; }
  if (n.originalServings === undefined) n.originalServings = n.personalServings ?? 1;
  const puts: PlannedMealRecord[] = [];
  if (m.leftoverFrom) { // un repas remplacé n'utilise plus les restants d'un autre plat
    const src = leftoverSourceOf(m);
    if (src) puts.push(noted({ ...src, household: { ...(src.household || {}), leftoverFor: (src.household?.leftoverFor || []).filter((k) => k !== mealKey(m)) } }, 'leftover', `Restants : « ${m.name} » remplacé`));
    delete n.leftoverFrom;
  }
  puts.push(n);
  await write([{ store: 'nutritionMeals', put: puts }]);
}

/** Recettes de la bibliothèque (non archivées). */
export function libraryRecipes(): FoodLibraryEntry[] {
  return getState().foodLibrary.filter((e) => e.type === 'recipe' && !e.archived && e.recipe).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export type { ISODate };
