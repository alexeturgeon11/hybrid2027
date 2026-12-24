/**
 * Import du menu hebdomadaire — format hybrid2027.nutritionPlan (schémas 1.0 et 1.1).
 *
 *  1. parseNutritionPlan : validation + normalisation (aucune écriture) ;
 *  2. analyzeNutritionImport : doublon exact, nouvelle version d'un même plan, chevauchements de périodes ;
 *  3. applyNutritionImport : écriture ATOMIQUE (une seule transaction IndexedDB : plan + repas prévus).
 * Un fichier invalide ne crée jamais de plan partiel. Un réimport identique ne crée aucun doublon.
 * Aucune consommation réelle n'est générée : les repas importés sont tous « prévus ».
 */
import type {
  DayProfile, FoodItemPortion, HouseholdMember, Ingredient, ISODate, MealCategory, MealHousehold, NutritionPlanContent,
  NutritionPlanRecord, NutritionSource, NutritionTarget, NutritionTargets, NutritionValues, PlanDay, PlanMeal, PlannedMealRecord, Recipe,
} from '../types';
import { DAY_PROFILES, MEAL_CATEGORIES } from '../types';
import { getState, write } from '../db';
import { diffDays, isValidISODate } from './dates';
import { activeDatesOf, datesOf } from './nutrition';
import { PrepMerge, mergePreps, parseMealPrep } from './mealPrep';

export const NUTRITION_PLAN_FORMAT = 'hybrid2027.nutritionPlan';
export const NUTRITION_PLAN_SCHEMA_VERSION = '1.0';
export const MAX_PLAN_DAYS = 31;

export interface NutritionParseStats { days: number; meals: number; snacks: number; recipes: number; datesWithoutMeals: ISODate[]; mealsWithoutValues: number; mealsPartialValues: number; householdMeals: number; leftoverMeals: number; prepBlocks?: number; preps?: number }
export interface NutritionParseResult { ok: boolean; errors: string[]; warnings: string[]; content?: NutritionPlanContent; schemaVersion?: string; hash?: string; stats?: NutritionParseStats }

const SNACKS: MealCategory[] = ['snack_am', 'snack_pm', 'snack_evening'];
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : undefined);
const strList = (v: unknown): string[] => {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x.trim() : typeof x === 'number' ? String(x) : '')).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return v.split('\n').map((s) => s.trim()).filter(Boolean);
  return [];
};
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();

const CATEGORY_ALIASES: Record<string, MealCategory> = {
  dejeuner: 'breakfast', 'petit dejeuner': 'breakfast', 'petit dej': 'breakfast', breakfast: 'breakfast',
  'collation am': 'snack_am', 'collation matin': 'snack_am', 'collation du matin': 'snack_am', 'snack am': 'snack_am', 'morning snack': 'snack_am',
  diner: 'lunch', lunch: 'lunch', midi: 'lunch',
  'collation pm': 'snack_pm', 'collation apres midi': 'snack_pm', "collation de l'apres midi": 'snack_pm', 'snack pm': 'snack_pm', 'afternoon snack': 'snack_pm',
  souper: 'dinner', dinner: 'dinner', supper: 'dinner',
  'collation soiree': 'snack_evening', 'collation du soir': 'snack_evening', 'collation soir': 'snack_evening', 'snack evening': 'snack_evening', 'evening snack': 'snack_evening',
  'avant entrainement': 'pre_workout', 'pre entrainement': 'pre_workout', 'pre workout': 'pre_workout', preworkout: 'pre_workout',
  'pendant entrainement': 'during_workout', 'pendant l entrainement': 'during_workout', 'intra entrainement': 'during_workout', 'during workout': 'during_workout',
  'apres entrainement': 'post_workout', 'post entrainement': 'post_workout', 'post workout': 'post_workout', postworkout: 'post_workout',
  autre: 'other', other: 'other',
};
const PROFILE_ALIASES: Record<string, DayProfile> = {
  repos: 'rest', rest: 'rest', endurance: 'endurance', force: 'strength', strength: 'strength', crossfit: 'crossfit', hyrox: 'hyrox',
  competition: 'competition', personnalise: 'custom', custom: 'custom',
};
const SOURCE_ALIASES: Record<string, NutritionSource> = {
  'ai estimate': 'ai_estimate', ai: 'ai_estimate', chatgpt: 'ai_estimate', estimate: 'ai_estimate', estimation: 'ai_estimate', ia: 'ai_estimate', coach: 'ai_estimate',
  'product label': 'product_label', label: 'product_label', etiquette: 'product_label', produit: 'product_label',
  manual: 'manual', manuel: 'manual', manuelle: 'manual', 'recipe calculated': 'recipe_calculated', recette: 'recipe_calculated', calculated: 'recipe_calculated',
  external: 'external', externe: 'external', unknown: 'unknown', inconnue: 'unknown', inconnu: 'unknown',
};

/** Empreinte stable (cyrb53) d'un contenu normalisé : sert à reconnaître un réimport identique. */
export function hashContent(obj: unknown): string {
  const s = stableStringify(obj);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  return `{${Object.keys(v as any).filter((k) => (v as any)[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableStringify((v as any)[k])}`).join(',')}}`;
}

export function parseNutritionPlan(data: any): NutritionParseResult {
  const errors: string[] = []; const warnings: string[] = [];
  const fail = (e: string): NutritionParseResult => ({ ok: false, errors: [e], warnings });
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('Le fichier doit contenir un objet JSON.');
  if (data.format === 'hybrid2027.program' || data.program) return fail('Ce fichier est un programme d’entraînement (hybrid2027.program). Importez-le depuis Programme, pas comme menu.');
  if (data.format === 'hybrid2027.adjustment') return fail('Ce fichier est un ajustement du programme (hybrid2027.adjustment), pas un menu. Importez-le depuis Coaching › « Importer ma programmation ajustée ».');
  if (data.format === 'hybrid2027.backup' || data.format === 'hybrid2027.weeklyReport') return fail(`Ce fichier est au format ${data.format}, pas un menu (hybrid2027.nutritionPlan attendu).`);
  if (data.format && data.format !== NUTRITION_PLAN_FORMAT) return fail(`Format « ${data.format} » inconnu (hybrid2027.nutritionPlan attendu).`);
  if (!data.format) warnings.push('Champ « format » absent : le fichier est lu comme un menu hybrid2027.nutritionPlan.');
  const sv = str(data.schemaVersion);
  if (!sv) warnings.push('Champ « schemaVersion » absent : version 1.0 supposée.');
  else if (sv.split('.')[0] !== '1') return fail(`Version de schéma ${sv} non prise en charge (1.x attendue).`);
  const p = data.plan && typeof data.plan === 'object' ? data.plan : (Array.isArray(data.days) ? data : null);
  if (!p) return fail('Aucun menu trouvé : le JSON doit contenir un objet « plan » avec des « days ».');

  const id = str(p.id);
  if (!id) errors.push('Identifiant du menu (plan.id) manquant : il est nécessaire pour reconnaître un réimport et conserver l’historique.');
  const startDate = str(p.startDate); const endDate = str(p.endDate);
  if (!isValidISODate(startDate)) errors.push(`Date de début (plan.startDate) invalide ou absente : « ${startDate ?? ''} » (AAAA-MM-JJ attendu).`);
  if (!isValidISODate(endDate)) errors.push(`Date de fin (plan.endDate) invalide ou absente : « ${endDate ?? ''} » (AAAA-MM-JJ attendu).`);
  if (isValidISODate(startDate) && isValidISODate(endDate)) {
    if (endDate < startDate) errors.push('La date de fin précède la date de début.');
    else if (diffDays(endDate, startDate) + 1 > MAX_PLAN_DAYS) errors.push(`Période de ${diffDays(endDate, startDate) + 1} jours : un menu couvre au plus ${MAX_PLAN_DAYS} jours.`);
  }
  const name = str(p.name) || (startDate ? `Menu du ${startDate}` : 'Menu');
  if (!str(p.name)) warnings.push(`Nom du menu absent : « ${name} » sera utilisé.`);
  const createdAt = str(data.createdAt) || str(p.createdAt);
  if (createdAt && isNaN(Date.parse(createdAt))) warnings.push(`Date de création « ${createdAt} » illisible (ignorée).`);
  const defaultSource = normSource(p.valuesSource ?? data.valuesSource, warnings, 'plan.valuesSource') || 'unknown';

  // Valeurs nutritionnelles : null = inconnu (jamais 0), négatif = erreur
  const values = (v: any, where: string, required = false): NutritionValues | undefined => {
    if (v === undefined || v === null) { if (required) return { kcal: null, proteinG: null, carbsG: null, fatG: null, source: 'unknown' }; return undefined; }
    if (typeof v !== 'object' || Array.isArray(v)) { errors.push(`${where} : valeurs nutritionnelles invalides (objet attendu).`); return required ? { kcal: null, proteinG: null, carbsG: null, fatG: null, source: 'unknown' } : undefined; }
    const pick = (keys: string[], label: string): number | null | undefined => {
      for (const k of keys) {
        if (!(k in v)) continue;
        const x = v[k];
        if (x === null || x === '') return null;
        const n = typeof x === 'number' ? x : typeof x === 'string' ? Number(x.replace(',', '.').replace(/[^\d.\-]/g, '')) : NaN;
        if (!isFinite(n) || (typeof x === 'string' && !/\d/.test(x))) { errors.push(`${where} : ${label} « ${x} » n’est pas un nombre (utiliser null si inconnu).`); return null; }
        if (n < 0) { errors.push(`${where} : ${label} négatif (${n}).`); return null; }
        return n;
      }
      return undefined;
    };
    const out: NutritionValues = {
      kcal: pick(['kcal', 'calories', 'energyKcal', 'energie'], 'kcal') ?? null,
      proteinG: pick(['proteinG', 'protein', 'proteins', 'proteines', 'protéines'], 'protéines') ?? null,
      carbsG: pick(['carbsG', 'carbs', 'carbohydratesG', 'glucides'], 'glucides') ?? null,
      fatG: pick(['fatG', 'fat', 'lipidesG', 'lipides'], 'lipides') ?? null,
      source: normSource(v.source, warnings, where) || defaultSource,
    };
    const fib = pick(['fiberG', 'fiber', 'fibres', 'fibresG'], 'fibres');
    if (fib !== undefined) out.fiberG = fib;
    return out;
  };
  const target = (t: any, where: string): NutritionTarget | undefined => {
    if (!t || typeof t !== 'object') return undefined;
    const v = values({ ...t, source: 'manual' }, where);
    if (!v) return undefined;
    const { source, ...rest } = v; void source;
    return { ...rest, ...(str(t.note) ? { note: str(t.note) } : {}) };
  };

  // Foyer
  const members: HouseholdMember[] = [];
  if (p.household?.members !== undefined) {
    if (!Array.isArray(p.household.members)) errors.push('plan.household.members doit être une liste.');
    else for (const [i, m] of p.household.members.entries()) {
      const mid = str(m?.id); if (!mid) { errors.push(`Membre du foyer n° ${i + 1} sans identifiant.`); continue; }
      if (members.some((x) => x.id === mid)) { errors.push(`Membre du foyer « ${mid} » en double.`); continue; }
      members.push({ id: mid, label: str(m.label) || str(m.name) || mid, ...(m.isUser ? { isUser: true } : {}) });
    }
  }

  // Objectifs (importés tels quels, jamais calculés)
  let targets: NutritionTargets | undefined;
  if (p.targets && typeof p.targets === 'object') {
    const t = p.targets;
    targets = { source: norm(String(t.source || '')) === 'manual' || norm(String(t.source || '')) === 'manuel' ? 'manual' : 'coach' };
    const d = target(t.daily, 'Objectif quotidien'); if (d) targets.daily = d;
    const w = target(t.weekly, 'Objectif hebdomadaire'); if (w) targets.weekly = w;
    if (t.byProfile && typeof t.byProfile === 'object') {
      targets.byProfile = {};
      for (const [k, v] of Object.entries(t.byProfile)) {
        const prof = PROFILE_ALIASES[norm(k)];
        if (!prof) { warnings.push(`Profil de journée « ${k} » inconnu dans les objectifs (ignoré).`); continue; }
        const tv = target(v, `Objectif du profil ${k}`); if (tv) targets.byProfile[prof] = tv;
      }
    }
  }

  // Recettes
  const recipes: Recipe[] = [];
  if (p.recipes !== undefined && !Array.isArray(p.recipes)) errors.push('plan.recipes doit être une liste.');
  for (const [i, r] of (Array.isArray(p.recipes) ? p.recipes : []).entries()) {
    const rid = str(r?.id); const where = `Recette ${rid ? `« ${rid} »` : `n° ${i + 1}`}`;
    if (!rid) { errors.push(`${where} : identifiant manquant.`); continue; }
    if (recipes.some((x) => x.id === rid)) { errors.push(`${where} : identifiant en double.`); continue; }
    const rname = str(r.name); if (!rname) errors.push(`${where} : nom manquant.`);
    const servings = typeof r.servings === 'number' ? r.servings : Number(r.servings);
    if (!isFinite(servings) || servings <= 0) errors.push(`${where} : nombre de portions (servings) manquant ou invalide.`);
    const per = values(r.perServing, `${where}, valeurs par portion`, true)!;
    if (r.perServing === undefined) warnings.push(`${where} : valeurs par portion absentes (affichées comme non renseignées).`);
    const ingredients: Ingredient[] = (Array.isArray(r.ingredients) ? r.ingredients : []).map((g: any) => typeof g === 'string' ? { name: g } : {
      ...(str(g?.id) ? { id: str(g.id) } : {}), name: str(g?.name) || '?',
      ...(g?.quantity === null ? { quantity: null } : typeof g?.quantity === 'number' ? { quantity: g.quantity } : {}),
      ...(str(g?.unit) ? { unit: str(g.unit) } : {}), ...(str(g?.note) ? { note: str(g.note) } : {}),
    });
    const tq = r.totalQuantity && typeof r.totalQuantity.amount === 'number' && str(r.totalQuantity.unit) ? { amount: r.totalQuantity.amount, unit: str(r.totalQuantity.unit)! } : undefined;
    recipes.push({
      id: rid, name: rname || rid, ...(str(r.description) ? { description: str(r.description) } : {}), servings: isFinite(servings) && servings > 0 ? servings : 1,
      ...(tq ? { totalQuantity: tq } : {}), ...(typeof r.prepMin === 'number' ? { prepMin: r.prepMin } : {}), ...(typeof r.cookMin === 'number' ? { cookMin: r.cookMin } : {}),
      ingredients, instructions: strList(r.instructions), perServing: per,
      ...(r.total !== undefined ? { total: values(r.total, `${where}, valeurs totales`) } : {}),
      ...(str(r.storage) ? { storage: str(r.storage) } : {}), ...(strList(r.tags).length ? { tags: strList(r.tags) } : {}),
    });
  }

  // Journées et repas
  const days: PlanDay[] = [];
  const mealIds = new Set<string>();
  if (!Array.isArray(p.days) || !p.days.length) errors.push('Aucune journée (plan.days) dans le menu.');
  for (const [di, d] of (Array.isArray(p.days) ? p.days : []).entries()) {
    const date = str(d?.date);
    const wd = `Journée ${date || `n° ${di + 1}`}`;
    if (!isValidISODate(date)) { errors.push(`${wd} : date invalide ou absente (AAAA-MM-JJ attendu).`); continue; }
    if (isValidISODate(startDate) && isValidISODate(endDate) && (date < startDate || date > endDate)) { errors.push(`${wd} : en dehors de la période du menu (${startDate} → ${endDate}).`); continue; }
    if (days.some((x) => x.date === date)) { errors.push(`${wd} : journée en double.`); continue; }
    let profile: DayProfile | undefined; let profileLabel = str(d.profileLabel);
    if (d.profile !== undefined && d.profile !== null) {
      profile = PROFILE_ALIASES[norm(String(d.profile))];
      if (!profile) { profile = 'custom'; profileLabel = profileLabel || String(d.profile); }
    }
    const meals: PlanMeal[] = [];
    if (d.meals !== undefined && !Array.isArray(d.meals)) errors.push(`${wd} : « meals » doit être une liste.`);
    for (const [mi, m] of (Array.isArray(d.meals) ? d.meals : []).entries()) {
      if (!m || typeof m !== 'object') { errors.push(`${wd}, repas n° ${mi + 1} : objet attendu.`); continue; }
      let mid = str(m.id);
      if (!mid) { mid = `${date}-${mi + 1}`; warnings.push(`${wd}, repas n° ${mi + 1} : identifiant absent, « ${mid} » généré (fournir un id stable est recommandé).`); }
      const wm = `Repas « ${mid} »`;
      if (mealIds.has(mid)) { errors.push(`${wm} : identifiant en double dans le menu.`); continue; }
      mealIds.add(mid);
      const mname = str(m.name); if (!mname) errors.push(`${wm} : nom manquant.`);
      let category: MealCategory = 'other';
      const rawCat = str(m.category);
      if (!rawCat) warnings.push(`${wm} : catégorie absente, classé dans « Autre ».`);
      else if ((MEAL_CATEGORIES as string[]).includes(rawCat)) category = rawCat as MealCategory;
      else if (CATEGORY_ALIASES[norm(rawCat)]) category = CATEGORY_ALIASES[norm(rawCat)];
      else warnings.push(`${wm} : catégorie « ${rawCat} » inconnue, classé dans « Autre ».`);
      let time = str(m.time);
      if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { const t2 = time.match(/^(\d{1,2})\s*[h:]\s*(\d{2})?$/i); if (t2 && Number(t2[1]) < 24) time = `${t2[1].padStart(2, '0')}:${t2[2] || '00'}`; else { warnings.push(`${wm} : heure « ${time} » illisible (ignorée).`); time = undefined; } }
      const recipeId = str(m.recipeId);
      if (recipeId && !recipes.some((r) => r.id === recipeId) && !(Array.isArray(p.recipes) && p.recipes.some((r: any) => str(r?.id) === recipeId))) errors.push(`${wm} : recette « ${recipeId} » introuvable dans plan.recipes.`);
      let personalServings: number | undefined;
      if (m.personalServings !== undefined && m.personalServings !== null) {
        const n = typeof m.personalServings === 'number' ? m.personalServings : Number(String(m.personalServings).replace(',', '.'));
        if (!isFinite(n) || n <= 0) errors.push(`${wm} : portion personnelle invalide (« ${m.personalServings} »).`); else personalServings = n;
      }
      const items: FoodItemPortion[] = [];
      for (const [ii, it] of (Array.isArray(m.items) ? m.items : []).entries()) {
        const iname = str(it?.name); if (!iname) { errors.push(`${wm}, aliment n° ${ii + 1} : nom manquant.`); continue; }
        items.push({ name: iname, ...(it.quantity === null ? { quantity: null } : typeof it.quantity === 'number' ? { quantity: it.quantity } : {}), ...(str(it.unit) ? { unit: str(it.unit) } : {}), values: values(it.values, `${wm}, ${iname}`, true)! });
      }
      let household: MealHousehold | undefined;
      if (m.household && typeof m.household === 'object') {
        const h = m.household; household = {};
        const pos = (x: any, label: string) => { if (x === undefined || x === null) return undefined; const n = Number(x); if (!isFinite(n) || n < 0) { errors.push(`${wm} : ${label} invalide.`); return undefined; } return n; };
        const ss = pos(h.servingsServed, 'portions servies'); if (ss !== undefined) household.servingsServed = ss;
        const lo = pos(h.leftoverServings, 'portions de restants'); if (lo !== undefined) household.leftoverServings = lo;
        if (Array.isArray(h.portions)) household.portions = h.portions.map((x: any) => ({ memberId: str(x?.memberId) || '?', servings: pos(x?.servings, 'portion d’un membre') ?? 0 }));
        if (Array.isArray(h.portions) && h.portions.some((x: any) => x?.servings === undefined || x?.servings === null)) warnings.push(`${wm} : portion d’un membre du foyer non précisée, comptée 0.`);
        household.portions?.forEach((x) => { if (!members.some((mm) => mm.id === x.memberId)) warnings.push(`${wm} : membre « ${x.memberId} » absent de plan.household.members.`); });
        const lf = Array.isArray(h.leftoverFor) ? strList(h.leftoverFor) : str(h.leftoverFor) ? [str(h.leftoverFor)!] : [];
        if (lf.length) household.leftoverFor = lf;
      }
      meals.push({
        id: mid, category, ...(time ? { time } : {}), name: mname || mid, ...(str(m.description) ? { description: str(m.description) } : {}),
        ...(recipeId ? { recipeId } : {}), ...(personalServings !== undefined ? { personalServings } : {}), ...(items.length ? { items } : {}),
        ...(m.values !== undefined && m.values !== null ? { values: values(m.values, wm) } : {}), ...(household ? { household } : {}),
        ...(str(m.leftoverFrom) ? { leftoverFrom: str(m.leftoverFrom) } : {}), ...(str(m.notes) ? { notes: str(m.notes) } : {}),
      });
    }
    days.push({ date, ...(profile ? { profile } : {}), ...(profileLabel ? { profileLabel } : {}), ...(str(d.training) ? { training: str(d.training) } : {}), ...(str(d.notes) ? { notes: str(d.notes) } : {}), meals });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  // Cohérence (avertissements) : restants, portions familiales
  const allMeals = days.flatMap((d) => d.meals);
  for (const m of allMeals) {
    m.household?.leftoverFor?.forEach((x) => { if (!mealIds.has(x)) warnings.push(`Repas « ${m.id} » : restants prévus pour « ${x} », repas introuvable.`); });
    if (m.leftoverFrom && !mealIds.has(m.leftoverFrom)) warnings.push(`Repas « ${m.id} » : restants issus de « ${m.leftoverFrom} », repas introuvable.`);
    const r = recipes.find((x) => x.id === m.recipeId);
    if (r && m.household) {
      const used = (m.personalServings ?? 1) + (m.household.portions || []).reduce((a, x) => a + x.servings, 0) + (m.household.leftoverServings || 0);
      if (used > r.servings + 1e-9) warnings.push(`Repas « ${m.id} » : ${used} portions utilisées pour une recette de ${r.servings} portions.`);
    }
  }

  // Préparations culinaires (contrat 1.1, facultatif)
  const mealPrep = parseMealPrep(p.mealPrep, { startDate, endDate, recipeIds: new Set(recipes.map((r) => r.id)), mealDates: new Map(days.flatMap((d) => d.meals.map((m) => [m.id, d.date] as [string, ISODate]))), errors, warnings });

  const stats: NutritionParseStats = {
    ...(mealPrep ? { prepBlocks: mealPrep.blocks.length, preps: mealPrep.blocks.reduce((a, b) => a + b.tasks.length, 0) } : {}),
    days: days.length, meals: allMeals.length, snacks: allMeals.filter((m) => SNACKS.includes(m.category)).length, recipes: recipes.length,
    datesWithoutMeals: isValidISODate(startDate) && isValidISODate(endDate) && endDate >= startDate ? datesOf({ startDate, endDate }).filter((d) => !days.some((x) => x.date === d && x.meals.length)) : [],
    mealsWithoutValues: 0, mealsPartialValues: 0,
    householdMeals: allMeals.filter((m) => m.household).length, leftoverMeals: allMeals.filter((m) => m.leftoverFrom || m.household?.leftoverFor?.length).length,
  };
  for (const m of allMeals) {
    const r = recipes.find((x) => x.id === m.recipeId);
    const sources: NutritionValues[] = m.values ? [m.values] : [...(r ? [r.perServing] : []), ...(m.items || []).map((i) => i.values)];
    const known = (v: NutritionValues) => [v.kcal, v.proteinG, v.carbsG, v.fatG].filter((x) => typeof x === 'number').length;
    const k = sources.reduce((a, v) => a + known(v), 0);
    if (!sources.length || k === 0) stats.mealsWithoutValues++;
    else if (k < sources.length * 4) stats.mealsPartialValues++;
  }
  if (stats.mealsWithoutValues) warnings.push(`${stats.mealsWithoutValues} repas sans valeurs nutritionnelles : ils seront affichés « non renseigné » (jamais comptés comme 0).`);
  if (stats.datesWithoutMeals.length) warnings.push(`${stats.datesWithoutMeals.length} journée(s) de la période sans repas prévu : ${stats.datesWithoutMeals.join(', ')}.`);

  if (errors.length || !id || !isValidISODate(startDate) || !isValidISODate(endDate)) return { ok: false, errors, warnings, stats };
  const content: NutritionPlanContent = {
    id, name, ...(p.version !== undefined && p.version !== null ? { version: typeof p.version === 'number' ? p.version : String(p.version) } : {}),
    ...(createdAt && !isNaN(Date.parse(createdAt)) ? { createdAt } : {}), startDate, endDate, goals: strList(p.goals),
    ...(str(p.notes) ? { notes: str(p.notes) } : {}),
    ...(p.sportContext && typeof p.sportContext === 'object' ? { sportContext: { ...(str(p.sportContext.programId) ? { programId: str(p.sportContext.programId) } : {}), ...(str(p.sportContext.summary) ? { summary: str(p.sportContext.summary) } : {}) } } : {}),
    ...(members.length ? { household: { members } } : {}), ...(targets ? { targets } : {}), recipes, days, ...(mealPrep ? { mealPrep } : {}),
  };
  return { ok: true, errors, warnings, content, schemaVersion: sv || NUTRITION_PLAN_SCHEMA_VERSION, hash: hashContent(content), stats };
}

function normSource(v: unknown, warnings: string[], where: string): NutritionSource | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const s = norm(String(v));
  if (['ai_estimate', 'product_label', 'manual', 'recipe_calculated', 'external', 'unknown'].includes(String(v))) return v as NutritionSource;
  const a = SOURCE_ALIASES[s];
  if (!a) warnings.push(`${where} : provenance « ${v} » inconnue (notée « inconnue »).`);
  return a || 'unknown';
}

/* ------------------------------ Analyse avant import ------------------------------ */

export interface NutritionConflict { record: NutritionPlanRecord; dates: ISODate[] }
export interface NutritionImportAnalysis {
  duplicate?: NutritionPlanRecord;          // contenu identique déjà importé : rien à faire
  previousVersion?: NutritionPlanRecord;    // même identifiant, contenu différent : nouvelle version (l'ancienne reste dans l'historique)
  /** Mêmes repas et recettes que la version en vigueur : seules les préparations (et les textes du menu) changent. Mise à jour sur place, repas intacts (MP-T6). */
  prepsOnly?: NutritionPlanRecord;
  conflicts: NutritionConflict[];           // autres menus actifs sur des jours communs
}

export function analyzeNutritionImport(content: NutritionPlanContent, hash: string): NutritionImportAnalysis {
  const plans = getState().nutritionPlans;
  const duplicate = plans.find((p) => p.planId === content.id && p.hash === hash);
  if (duplicate) return { duplicate, conflicts: [] };
  const previousVersion = plans.filter((p) => p.planId === content.id && !p.supersededBy).sort((a, b) => b.importSeq - a.importSeq)[0];
  if (previousVersion) {
    const { mealPrep: before, ...rest } = previousVersion.content;
    // Même menu, sans section de préparation : rien à faire, les préparations en place sont conservées.
    if (!content.mealPrep && before && hashContent(rest) === hash) return { duplicate: previousVersion, conflicts: [] };
    if ((content.mealPrep || before) && hashContent(menuCore(content)) === hashContent(menuCore(previousVersion.content))) return { previousVersion, prepsOnly: previousVersion, conflicts: [] };
  }
  const newDates = datesOf(content);
  const conflicts = plans
    .filter((p) => p.id !== previousVersion?.id && !p.supersededBy)
    .map((p) => ({ record: p, dates: activeDatesOf(p).filter((d) => newDates.includes(d)) }))
    .filter((c) => c.dates.length);
  return { previousVersion, conflicts };
}

/** Partie du menu dont dépendent les repas prévus. */
const menuCore = (c: NutritionPlanContent) => ({ s: c.startDate, e: c.endDate, r: c.recipes, d: c.days, h: c.household });

/** Effet d'un import sur les préparations, sans rien écrire (aperçu). */
export function previewPreps(parsed: NutritionParseResult, an: NutritionImportAnalysis): PrepMerge {
  const rec = { ...(an.prepsOnly || { id: 'preview', planId: parsed.content!.id, startDate: parsed.content!.startDate, endDate: parsed.content!.endDate, name: parsed.content!.name }), content: parsed.content! } as NutritionPlanRecord;
  return mergePreps(rec, mealsFromContent(rec), '');
}

export type OverlapStrategy = 'replace' | 'keep';

/** Enregistre le menu et ses repas prévus en UNE transaction. Rien n'est écrit si une étape échoue. */
export async function applyNutritionImport(parsed: NutritionParseResult, opts: { strategy?: OverlapStrategy; fileName?: string; isDemo?: boolean } = {}): Promise<NutritionPlanRecord> {
  if (!parsed.ok || !parsed.content || !parsed.hash) throw new Error('Menu invalide : rien n’a été importé.');
  const c = parsed.content;
  const an = analyzeNutritionImport(c, parsed.hash);
  // Réimport à l'identique : rien n'est dupliqué ; les repas manquants éventuels sont rétablis (BUG-OF-002).
  if (an.duplicate) { await restoreMissingMeals(an.duplicate.id, 'Réimport à l’identique : repas manquants rétablis'); return getState().nutritionPlans.find((p) => p.id === an.duplicate!.id)!; }
  const strategy: OverlapStrategy = opts.strategy || 'replace';
  const at = new Date().toISOString();
  if (an.prepsOnly) {
    const prev = an.prepsOnly;
    const kept = c.mealPrep ? undefined : prev.content.mealPrep; // section absente du fichier : celle en place est conservée
    const next: NutritionPlanRecord = { ...prev, name: c.name, hash: parsed.hash, schemaVersion: parsed.schemaVersion || prev.schemaVersion, content: JSON.parse(JSON.stringify(kept ? { ...c, mealPrep: kept } : c)), updatedAt: at, history: [...(prev.history || []), { at, change: kept ? 'Textes du menu mis à jour (repas et préparations inchangés)' : 'Préparations culinaires mises à jour (repas inchangés)' }] };
    const pm = kept ? { put: [], del: [] } : mergePreps(next, mealsFromContent(next, at), at);
    await write([{ store: 'nutritionPlans', put: [next] }, { store: 'mealPreps', put: pm.put, del: pm.del }]);
    return next;
  }
  const seq = Math.max(0, ...getState().nutritionPlans.filter((p) => p.planId === c.id).map((p) => p.importSeq)) + 1;
  const id = `${c.id}#${seq}`;
  const rec: NutritionPlanRecord = {
    id, planId: c.id, importSeq: seq, name: c.name, startDate: c.startDate, endDate: c.endDate, schemaVersion: parsed.schemaVersion || NUTRITION_PLAN_SCHEMA_VERSION,
    hash: parsed.hash, importedAt: at, ...(opts.fileName ? { fileName: opts.fileName } : {}), content: JSON.parse(JSON.stringify(c)),
    history: [{ at, change: an.previousVersion ? `Import (version ${seq}, remplace la version ${an.previousVersion.importSeq})` : 'Import initial' }],
    ...(opts.isDemo ? { isDemo: true } : {}), updatedAt: at,
  };
  const others: NutritionPlanRecord[] = [];
  if (an.previousVersion) others.push({ ...an.previousVersion, supersededBy: id, updatedAt: at, history: [...(an.previousVersion.history || []), { at, change: `Remplacé par la version ${seq}` }] });
  if (strategy === 'keep') {
    const dates = Array.from(new Set(an.conflicts.flatMap((x) => x.dates))).sort();
    if (dates.length) rec.yields = an.conflicts.map((x) => ({ to: x.record.id, dates: x.dates, at }));
    if (dates.length) rec.history!.push({ at, change: `${dates.length} jour(s) laissés aux menus existants` });
  } else {
    for (const x of an.conflicts) others.push({ ...x.record, yields: [...(x.record.yields || []), { to: id, dates: x.dates, at }], updatedAt: at, history: [...(x.record.history || []), { at, change: `${x.dates.length} jour(s) remplacés par le menu « ${c.name} »` }] });
  }
  const meals = mealsFromContent(rec, at);
  const pm = mergePreps(rec, meals, at);
  await write([{ store: 'nutritionPlans', put: [rec, ...others] }, { store: 'nutritionMeals', put: meals }, { store: 'mealPreps', put: pm.put, del: pm.del }]);
  return rec;
}

/** Repas prévus d'un menu, tels qu'à l'import, reconstruits depuis son contenu original (immuable). */
export function mealsFromContent(rec: NutritionPlanRecord, at = new Date().toISOString()): PlannedMealRecord[] {
  const c = rec.content; const id = rec.id;
  const meals: PlannedMealRecord[] = [];
  for (const d of c.days) d.meals.forEach((m, i) => {
    const r = c.recipes.find((x) => x.id === m.recipeId);
    const servings = m.personalServings ?? 1;
    meals.push({
      id: `${id}:${m.id}`, planRecordId: id, sourceMealId: m.id, origin: 'import', plannedDate: d.date, date: d.date, category: m.category,
      ...(m.time ? { time: m.time } : {}), order: i + 1, name: m.name, ...(m.description ? { description: m.description } : {}),
      ...(r ? { recipeId: r.id, recipePerServing: { ...r.perServing } } : {}), personalServings: servings, originalServings: servings,
      ...(m.items ? { items: m.items } : {}), ...(m.values ? { mealValues: m.values } : {}), ...(m.household ? { household: m.household } : {}),
      ...(m.leftoverFrom ? { leftoverFrom: m.leftoverFrom } : {}), ...(m.notes ? { notes: m.notes } : {}),
      status: 'planned', revision: 1, changes: [], ...(rec.isDemo ? { isDemo: true } : {}), createdAt: at, updatedAt: at,
    });
  });
  return meals;
}

/** BUG-OF-002 : repas du menu importé introuvables sur l'appareil (un repas retiré, déplacé ou modifié compte comme présent). */
export function missingMeals(rec: NutritionPlanRecord): PlannedMealRecord[] {
  if (rec.supersededBy) return [];
  const have = new Set(getState().nutritionMeals.filter((m) => m.planRecordId === rec.id).map((m) => m.id));
  return mealsFromContent(rec).filter((m) => !have.has(m.id));
}

/**
 * Récupération non destructive : recrée UNIQUEMENT les repas manquants, à partir du contenu original du menu.
 * Les repas présents (modifiés, déplacés, retirés, confirmés) et le journal ne sont jamais touchés.
 */
export async function restoreMissingMeals(planRecordId: string, why = 'Repas manquants rétablis à partir du menu importé'): Promise<number> {
  const rec = getState().nutritionPlans.find((p) => p.id === planRecordId);
  if (!rec) throw new Error('Menu introuvable.');
  const miss = missingMeals(rec);
  if (!miss.length) return 0;
  const at = new Date().toISOString();
  await write([
    { store: 'nutritionMeals', put: miss },
    { store: 'nutritionPlans', put: [{ ...rec, updatedAt: at, history: [...(rec.history || []), { at, change: `${why} (${miss.length})` }] }] },
  ]);
  return miss.length;
}
