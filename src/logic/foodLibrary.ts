/**
 * Bibliothèque alimentaire personnelle (V1.2.3) — store foodLibrary.
 *
 * Ce n'est pas une base publique : seulement les aliments, produits, recettes et repas habituels de l'utilisatrice,
 * créés à la main, importés de son coach (hybrid2027.foodLibrary 1.0), tirés d'un repas analysé ou d'une recette de menu.
 *
 * Règles :
 *  • les valeurs d'une entrée portent sur sa QUANTITÉ DE RÉFÉRENCE (100 g, 1 barre, 1 portion de recette, 1 repas) ;
 *    une portion = une quantité dans la même unité ; aucune conversion d'unités n'est inventée ;
 *  • null = inconnu, jamais 0 ; un total calculé (recette, repas récurrent) reste inconnu si un composant l'est ;
 *  • utiliser une entrée copie un INSTANTANÉ dans la consommation : modifier, réimporter ou archiver l'entrée ne change jamais le passé ;
 *  • on archive, on ne supprime pas ; les identifiants sont stables ; chaque modification incrémente la version.
 */
import type { FoodItemPortion, FoodLibraryEntry, LibraryEntryType, LibraryRecipe, LibrarySnapshot, MealCategory, MealConsumptionRecord, NutritionPlanRecord, NutritionSource, NutritionValues, Recipe, ValuePrecision } from '../types';
import { getState, write, WriteOp } from '../db';
import { uid } from './dates';
import { hashContent } from './importNutrition';
import { addSpontaneous, analysisStatus } from './nutritionLog';

export const LIBRARY_FORMAT = 'hybrid2027.foodLibrary';
export const LIBRARY_SCHEMA_VERSION = '1.0';
const MACRO_KEYS = ['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const;
const round1 = (n: number) => Math.round(n * 10) / 10;
const iso = () => new Date().toISOString();

/* ------------------------------ Unités ------------------------------ */

/** Unités acceptées (et alias tolérés). Aucune conversion entre unités. */
export const UNITS = ['g', 'kg', 'ml', 'l', 'oz', 'lb', 'unité', 'portion', 'repas', 'tasse', 'c. à soupe', 'c. à thé', 'tranche', 'barre', 'sachet', 'boîte', 'bouteille', 'canette', 'pot', 'œuf', 'poignée', 'pincée'] as const;
const UNIT_ALIASES: Record<string, string> = {
  gramme: 'g', grammes: 'g', gr: 'g', grams: 'g', gram: 'g', kilogramme: 'kg', millilitre: 'ml', millilitres: 'ml', ml: 'ml', litre: 'l', litres: 'l',
  unite: 'unité', unites: 'unité', unités: 'unité', unit: 'unité', units: 'unité', u: 'unité', pièce: 'unité', piece: 'unité', pieces: 'unité', pièces: 'unité', item: 'unité',
  portions: 'portion', serving: 'portion', servings: 'portion', part: 'portion', parts: 'portion',
  cup: 'tasse', cups: 'tasse', tasses: 'tasse', tbsp: 'c. à soupe', 'c. a soupe': 'c. à soupe', 'cuillère à soupe': 'c. à soupe', 'cuillere a soupe': 'c. à soupe', cas: 'c. à soupe', 'c.s.': 'c. à soupe',
  tsp: 'c. à thé', 'c. a the': 'c. à thé', 'cuillère à thé': 'c. à thé', 'cuillere a the': 'c. à thé', cac: 'c. à thé', 'c.t.': 'c. à thé', 'cuillère à café': 'c. à thé',
  tranches: 'tranche', slice: 'tranche', slices: 'tranche', barres: 'barre', bar: 'barre', sachets: 'sachet', boites: 'boîte', boîtes: 'boîte', boite: 'boîte', can: 'canette', canettes: 'canette',
  oeuf: 'œuf', oeufs: 'œuf', œufs: 'œuf', egg: 'œuf', eggs: 'œuf', meal: 'repas', pots: 'pot', poignées: 'poignée', bouteilles: 'bouteille',
};
export function normUnit(u: unknown): string | undefined {
  if (typeof u !== 'string') return undefined;
  const t = u.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!t) return undefined;
  if ((UNITS as readonly string[]).includes(t)) return t;
  return UNIT_ALIASES[t] || UNIT_ALIASES[t.replace(/\.$/, '')];
}

export const TYPE_LABELS: Record<LibraryEntryType, string> = { food: 'Aliment', product: 'Produit', recipe: 'Recette', meal: 'Repas habituel' };
export const PRECISION_LABELS: Record<ValuePrecision, string> = { exact: 'précise (étiquette)', approximate: 'approximative', rough: 'grossière' };
export const SOURCE_SHORT: Record<NutritionSource, string> = { product_label: 'Étiquette', ai_estimate: 'Estimation IA', recipe_calculated: 'Calcul de recette', manual: 'Saisie manuelle', external: 'Source externe', unknown: 'Provenance inconnue' };

/* ------------------------------ Calculs ------------------------------ */

export const emptyValues = (source: NutritionSource = 'manual'): NutritionValues => ({ kcal: null, proteinG: null, carbsG: null, fatG: null, source });
export const knownValues = (v?: NutritionValues) => !!v && (['kcal', 'proteinG', 'carbsG', 'fatG'] as const).some((k) => typeof v[k] === 'number');

export function scale(v: NutritionValues, f: number): NutritionValues {
  const o: NutritionValues = { ...v };
  for (const k of MACRO_KEYS) { const x = (v as any)[k]; if (typeof x === 'number') (o as any)[k] = round1(x * f); else if (k !== 'fiberG' || x === null) (o as any)[k] = x ?? null; }
  return o;
}
/** Somme : une valeur inconnue dans un composant rend le total inconnu (jamais compté comme 0). */
function sumStrict(list: NutritionValues[], source: NutritionSource): NutritionValues {
  const o: NutritionValues = emptyValues(source);
  for (const k of MACRO_KEYS) {
    if (k === 'fiberG' && !list.some((v) => typeof v.fiberG === 'number')) continue;
    (o as any)[k] = list.length && list.every((v) => typeof (v as any)[k] === 'number') ? round1(list.reduce((a, v) => a + (v as any)[k], 0)) : null;
  }
  return o;
}

export const byId = (id?: string) => (id ? getState().foodLibrary.find((e) => e.id === id) : undefined);

/** Facteur pour une quantité exprimée dans l'unité de référence. */
export const factorFor = (e: Pick<FoodLibraryEntry, 'reference'>, quantity: number) => quantity / (e.reference.quantity || 1);
export const valuesFor = (e: FoodLibraryEntry, quantity: number) => scale(e.values, factorFor(e, quantity));

/** Valeurs d'un repas habituel ou d'une recette à partir de ses composants (références), si elles ne sont pas fournies. */
export function computedValues(e: Pick<FoodLibraryEntry, 'type' | 'components' | 'recipe'>, pool: FoodLibraryEntry[]): NutritionValues | undefined {
  const find = (id?: string) => pool.find((x) => x.id === id);
  if (e.type === 'meal' && e.components?.length) {
    const parts = e.components.map((c) => { const r = find(c.ref); return r ? scale(r.values, c.quantity / (r.reference.quantity || 1)) : emptyValues('unknown'); });
    return sumStrict(parts, 'recipe_calculated');
  }
  if (e.type === 'recipe' && e.recipe?.ingredients.length && e.recipe.ingredients.every((g) => g.ref)) {
    const parts = e.recipe.ingredients.map((g) => { const r = find(g.ref); return r && typeof g.quantity === 'number' ? scale(r.values, g.quantity / (r.reference.quantity || 1)) : emptyValues('unknown'); });
    const total = sumStrict(parts, 'recipe_calculated');
    return scale(total, 1 / (e.recipe.servings || 1));
  }
  return undefined;
}

/* ------------------------------ Lecture ------------------------------ */

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').toLowerCase().trim();
export const sameKey = (e: Pick<FoodLibraryEntry, 'name' | 'brand' | 'type'>) => `${e.type}|${fold(e.name)}|${fold(e.brand || '')}`;

export function searchLibrary(q: string, opts: { type?: LibraryEntryType | 'fav' | 'archived' } = {}): FoodLibraryEntry[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return getState().foodLibrary
    .filter((e) => (opts.type === 'archived' ? e.archived : !e.archived))
    .filter((e) => !opts.type || opts.type === 'archived' || (opts.type === 'fav' ? e.favorite : e.type === opts.type))
    .filter((e) => { const hay = fold([e.name, e.brand, e.category, ...(e.tags || [])].filter(Boolean).join(' ')); return words.every((w) => hay.includes(w)); })
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || (b.useCount || 0) - (a.useCount || 0) || a.name.localeCompare(b.name, 'fr'));
}

/** Repas récents réutilisables (hors menu ou remplacés, 60 derniers jours), un par nom. */
export function recentMeals(today: string, limit = 12): MealConsumptionRecord[] {
  const from = new Date(`${today}T12:00:00`); from.setDate(from.getDate() - 60); const fromISO = from.toISOString().slice(0, 10);
  const seen = new Set<string>(); const out: MealConsumptionRecord[] = [];
  const logs = getState().nutritionLogs.filter((l) => (l.status === 'eaten' || l.status === 'replaced') && l.date >= fromISO && l.date <= today)
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || b.createdAt.localeCompare(a.createdAt));
  for (const l of logs) { const k = l.library?.entryId || fold(l.name); if (seen.has(k)) continue; seen.add(k); out.push(l); if (out.length >= limit) break; }
  return out;
}

export const describeQuantity = (e: Pick<FoodLibraryEntry, 'reference' | 'portions'>, quantity: number) => {
  const p = e.portions.find((x) => Math.abs(x.quantity - quantity) < 1e-6);
  const q = `${String(round1(quantity)).replace('.', ',')} ${e.reference.unit}`;
  return p ? `${p.label} (${q})` : q;
};

/* ------------------------------ Réutilisation dans le journal ------------------------------ */

export function snapshotOf(e: FoodLibraryEntry, quantity: number): LibrarySnapshot {
  return { entryId: e.id, version: e.version, type: e.type, name: e.name, brand: e.brand, quantity, unit: e.reference.unit, label: describeQuantity(e, quantity), reference: { ...e.reference }, values: { ...e.values } };
}
const usedOp = (e: FoodLibraryEntry): WriteOp => ({ store: 'foodLibrary', put: [{ ...e, useCount: (e.useCount || 0) + 1, lastUsedAt: iso() }] });

/** Repas mangé à partir de la bibliothèque : valeurs mises à l'échelle et instantané figé. */
export async function logFromLibrary(entryId: string, p: { date: string; category: MealCategory; time?: string; quantity: number }) {
  const e = byId(entryId);
  if (!e) throw new Error('Entrée introuvable dans la bibliothèque.');
  if (!(p.quantity > 0 && isFinite(p.quantity))) throw new Error('Quantité invalide.');
  const values = valuesFor(e, p.quantity);
  return addSpontaneous({
    date: p.date, category: p.category, time: p.time, name: e.name + (e.brand ? ` (${e.brand})` : ''), quantities: describeQuantity(e, p.quantity),
    values: knownValues(values) ? values : undefined, extra: { library: snapshotOf(e, p.quantity) }, extraOps: [usedOp(e)],
  });
}

/** Aliment ajouté à un repas à partir de la bibliothèque. */
export function extraFromLibrary(e: FoodLibraryEntry, quantity: number): FoodItemPortion {
  return { name: e.name + (e.brand ? ` (${e.brand})` : ''), quantity, unit: e.reference.unit, values: valuesFor(e, quantity), libraryRef: { entryId: e.id, version: e.version } };
}

/** Reprend un repas récent pour une autre date (sans les photos ; une analyse en cours n'est pas recopiée). */
export async function logFromRecent(logId: string, p: { date: string; category: MealCategory; time?: string }) {
  const l = getState().nutritionLogs.find((x) => x.id === logId);
  if (!l) throw new Error('Repas introuvable.');
  const e = l.library ? byId(l.library.entryId) : undefined;
  return addSpontaneous({
    date: p.date, category: p.category, time: p.time, name: l.name, description: l.description, quantities: l.quantities,
    values: knownValues(l.ownValues) ? l.ownValues : undefined,
    extra: { library: l.library, extras: l.extras, reusedFrom: l.id } as Partial<MealConsumptionRecord>,
    extraOps: e ? [usedOp(e)] : [],
  });
}

/* ------------------------------ Création, modification, archivage ------------------------------ */

export interface EntryDraft {
  id?: string; type: LibraryEntryType; name: string; brand?: string; category?: string; tags?: string[];
  reference: { quantity: number; unit: string; label?: string }; portions: { label: string; quantity: number }[];
  values: NutritionValues; precision?: ValuePrecision; recipe?: LibraryRecipe; components?: { ref?: string; name: string; quantity: number; unit: string }[];
  notes?: string; favorite?: boolean;
}

/** Contrôle commun (saisie manuelle et import). Renvoie les erreurs ; normalise les unités. */
export function checkEntry(d: EntryDraft, pool: FoodLibraryEntry[], path = ''): string[] {
  const err: string[] = []; const P = path ? `${path} : ` : '';
  if (!d.name?.trim()) err.push(`${P}nom obligatoire.`);
  if (!['food', 'product', 'recipe', 'meal'].includes(d.type)) err.push(`${P}type « ${d.type} » inconnu (food, product, recipe ou meal).`);
  const u = normUnit(d.reference?.unit);
  if (!(typeof d.reference?.quantity === 'number' && d.reference.quantity > 0 && d.reference.quantity <= 100000)) err.push(`${P}quantité de référence invalide (nombre positif attendu).`);
  if (!u) err.push(`${P}unité « ${d.reference?.unit ?? ''} » non reconnue (unités acceptées : ${UNITS.join(', ')}).`); else d.reference.unit = u;
  for (const [i, p] of (d.portions || []).entries()) {
    if (!p.label?.trim()) err.push(`${P}portion ${i + 1} sans libellé.`);
    if (!(typeof p.quantity === 'number' && p.quantity > 0 && p.quantity <= 100000)) err.push(`${P}portion « ${p.label || i + 1} » : quantité invalide (dans l'unité de référence, ${u || '?'}).`);
  }
  for (const k of MACRO_KEYS) { const v = (d.values as any)?.[k]; if (v !== null && v !== undefined && !(typeof v === 'number' && v >= 0 && v <= (k === 'kcal' ? 20000 : 2000))) err.push(`${P}${k} : nombre positif ou null attendu.`); }
  if (d.type === 'recipe') {
    const r = d.recipe;
    if (!r || !(r.servings > 0 && r.servings <= 200)) err.push(`${P}recette : nombre de portions préparées invalide.`);
    if (r?.personalServings !== undefined && !(r.personalServings > 0 && r.personalServings <= 20)) err.push(`${P}recette : portion personnelle invalide.`);
    for (const [i, g] of (r?.ingredients || []).entries()) {
      if (!g.name?.trim()) err.push(`${P}ingrédient ${i + 1} sans nom.`);
      if (g.quantity !== undefined && g.quantity !== null && !(typeof g.quantity === 'number' && g.quantity > 0)) err.push(`${P}ingrédient « ${g.name} » : quantité invalide.`);
      if (g.unit !== undefined && g.unit !== null && g.unit !== '') { const gu = normUnit(g.unit); if (!gu) err.push(`${P}ingrédient « ${g.name} » : unité « ${g.unit} » non reconnue.`); else g.unit = gu; }
      if (g.ref) { const t = pool.find((x) => x.id === g.ref); if (!t) err.push(`${P}ingrédient « ${g.name} » : référence « ${g.ref} » introuvable.`); else if (g.unit && t.reference.unit !== g.unit) err.push(`${P}ingrédient « ${g.name} » : unité ${g.unit} différente de celle de « ${t.name} » (${t.reference.unit}) ; aucune conversion n'est faite.`); }
    }
  }
  if (d.type === 'meal') {
    if (!(d.components || []).length && !knownValues(d.values)) err.push(`${P}repas habituel : composants ou valeurs attendus.`);
    for (const [i, c] of (d.components || []).entries()) {
      const t = pool.find((x) => x.id === c.ref);
      if (!c.ref || !t) { err.push(`${P}composant ${i + 1} : référence « ${c.ref ?? ''} » introuvable dans la bibliothèque ou le fichier.`); continue; }
      if (t.type === 'meal') err.push(`${P}composant « ${t.name} » : un repas habituel ne peut pas en contenir un autre.`);
      if (!(typeof c.quantity === 'number' && c.quantity > 0)) err.push(`${P}composant « ${t.name} » : quantité invalide.`);
      const cu = c.unit ? normUnit(c.unit) : t.reference.unit;
      if (!cu || cu !== t.reference.unit) err.push(`${P}composant « ${t.name} » : unité ${c.unit} différente de sa référence (${t.reference.unit}) ; aucune conversion n'est faite.`);
      else { c.unit = cu; c.name = c.name || t.name; }
    }
  }
  return err;
}

/** Complète les valeurs calculables (recette, repas) et les champs dérivés. */
export function finalize(d: EntryDraft, pool: FoodLibraryEntry[]): EntryDraft {
  const out: EntryDraft = JSON.parse(JSON.stringify(d));
  if (out.type === 'recipe' && out.recipe) {
    if (!knownValues(out.values) && out.recipe.total && knownValues(out.recipe.total)) out.values = { ...scale(out.recipe.total, 1 / out.recipe.servings), source: out.recipe.total.source || 'recipe_calculated' };
    if (!knownValues(out.values)) { const c = computedValues(out as any, pool); if (c && knownValues(c)) out.values = c; }
    if (!out.recipe.total && knownValues(out.values)) out.recipe.total = { ...scale(out.values, out.recipe.servings), source: out.values.source };
  }
  if (out.type === 'meal' && !knownValues(out.values)) { const c = computedValues(out as any, pool); if (c) out.values = c; }
  return out;
}

function toEntry(d: EntryDraft, prev: FoodLibraryEntry | undefined, origin: FoodLibraryEntry['origin'], extra: Partial<FoodLibraryEntry> = {}): FoodLibraryEntry {
  const at = iso();
  const content = { type: d.type, name: d.name.trim(), brand: d.brand?.trim() || undefined, category: d.category?.trim() || undefined, tags: d.tags?.length ? d.tags : undefined, reference: d.reference, portions: d.portions || [], values: d.values, precision: d.precision, recipe: d.recipe, components: d.components?.length ? d.components : undefined, notes: d.notes?.trim() || undefined };
  return JSON.parse(JSON.stringify({
    ...(prev || {}), ...content, id: d.id || prev?.id || uid('lib'), favorite: d.favorite ?? prev?.favorite ?? undefined,
    version: prev ? prev.version + 1 : 1, origin: prev?.origin || origin, hash: hashContent(content),
    createdAt: prev?.createdAt || at, updatedAt: at, history: [...(prev?.history || []), { at, version: prev ? prev.version + 1 : 1, detail: prev ? 'Modifiée' : 'Créée' }], ...extra,
  }));
}

/** Création ou modification manuelle (une modification incrémente la version et marque l'entrée « modifiée sur l'appareil »). */
export async function saveEntry(d: EntryDraft, origin: FoodLibraryEntry['origin'] = 'manual', extra: Partial<FoodLibraryEntry> = {}): Promise<FoodLibraryEntry> {
  const pool = getState().foodLibrary;
  const prev = d.id ? pool.find((e) => e.id === d.id) : undefined;
  const errs = checkEntry(d, pool);
  if (errs.length) throw new Error(errs[0]);
  const f = finalize(d, pool);
  const e = toEntry(f, prev, origin, { ...(prev ? { localEdit: true } : {}), ...extra });
  await write([{ store: 'foodLibrary', put: [e] }]);
  return e;
}

export async function setFavorite(id: string, on: boolean) { const e = byId(id); if (e) await write([{ store: 'foodLibrary', put: [{ ...e, favorite: on || undefined, updatedAt: iso() }] }]); }
/** Archivage : l'entrée disparaît des recherches mais reste consultable ; les consommations passées gardent leur instantané. */
export async function setArchived(id: string, on: boolean) { const e = byId(id); if (e) await write([{ store: 'foodLibrary', put: [{ ...e, archived: on || undefined, updatedAt: iso(), history: [...(e.history || []), { at: iso(), version: e.version, detail: on ? 'Archivée' : 'Restaurée' }] }] }]); }

/* ------------------------------ Propositions (jamais automatiques) ------------------------------ */

/** Brouillon d'entrée à partir d'un repas du journal analysé ou aux valeurs connues. */
export function draftFromLog(l: MealConsumptionRecord): EntryDraft {
  const r = l.analysis?.result;
  const v = l.ownValues || r?.values || emptyValues();
  const precision: ValuePrecision | undefined = r ? (r.basis?.includes('label') && r.uncertainty === 'low' ? 'exact' : r.uncertainty === 'high' ? 'rough' : 'approximate') : v.source === 'product_label' ? 'exact' : undefined;
  return {
    type: (r?.items || []).length > 1 ? 'meal' : 'food', name: r?.name || l.name, category: undefined,
    reference: { quantity: 1, unit: 'portion', label: l.quantities || '1 portion' }, portions: [],
    values: { ...v }, precision, notes: [l.description, l.quantities ? `Quantité : ${l.quantities}` : '', r?.assumptions.length ? `Hypothèses : ${r.assumptions.join(' · ')}` : ''].filter(Boolean).join('\n') || undefined,
  };
}
export const canSaveToLibrary = (l: MealConsumptionRecord) => (l.status === 'eaten' || l.status === 'replaced') && knownValues(l.ownValues) && analysisStatus(l) !== 'needs_info' && !l.library && !getState().foodLibrary.some((e) => e.sourceRef === `log:${l.id}`);

/** Recette d'un menu importé → recette de la bibliothèque (identifiant stable dérivé de la recette du coach). */
export const menuRecipeRef = (plan: Pick<NutritionPlanRecord, 'planId'>, r: Pick<Recipe, 'id'>) => `menu:${plan.planId}:${r.id}`;
/**
 * Recette du menu déjà présente dans la bibliothèque (OF-16) : même source, même identifiant,
 * ou recette personnelle du même nom (ex. importée avec « Ma bibliothèque alimentaire »). Jamais de doublon.
 */
export function libraryEntryForRecipe(plan: Pick<NutritionPlanRecord, 'planId'>, r: Pick<Recipe, 'id'> & { name?: string }) {
  const lib = getState().foodLibrary;
  return lib.find((e) => e.sourceRef === menuRecipeRef(plan, r) || e.id === r.id && e.type === 'recipe')
    || (r.name ? lib.find((e) => e.type === 'recipe' && fold(e.name) === fold(r.name!)) : undefined);
}
export async function addMenuRecipe(plan: NutritionPlanRecord, r: Recipe, personalServings?: number) {
  const ex = libraryEntryForRecipe(plan, r);
  if (ex) return ex;
  const recipe: LibraryRecipe = {
    servings: r.servings, personalServings, totalQuantity: r.totalQuantity, ingredients: r.ingredients.map((g) => ({ name: g.name, quantity: g.quantity ?? undefined, unit: normUnit(g.unit) || g.unit || undefined, note: g.note })),
    instructions: r.instructions, prepMin: r.prepMin, cookMin: r.cookMin, storage: r.storage, total: r.total,
  };
  return saveEntry({ type: 'recipe', name: r.name, category: r.tags?.[0], tags: r.tags, reference: { quantity: 1, unit: 'portion' }, portions: [{ label: '½ portion', quantity: 0.5 }, { label: '1 portion', quantity: 1 }], values: { ...r.perServing }, recipe, notes: r.description }, 'menu', { sourceRef: menuRecipeRef(plan, r) });
}

/* ------------------------------ Import hybrid2027.foodLibrary ------------------------------ */

export type ImportState = 'new' | 'update' | 'unchanged' | 'older' | 'similar' | 'local';
export interface ImportLine { draft: EntryDraft & { id: string; version: number; favorite?: boolean }; state: ImportState; reason: string; existing?: FoodLibraryEntry; defaultOn: boolean; selectable: boolean }
export interface LibraryParse { ok: boolean; errors: string[]; warnings: string[]; libraryId?: string; source?: string; lines: ImportLine[] }

const numOrNull = (v: any) => (v === null || v === undefined || v === '' ? null : typeof v === 'number' ? v : NaN);
const SOURCES: NutritionSource[] = ['ai_estimate', 'product_label', 'manual', 'recipe_calculated', 'external', 'unknown'];

function valuesIn(o: any, def: NutritionSource): NutritionValues {
  const v = o && typeof o === 'object' ? o : {};
  const out: any = { kcal: numOrNull(v.kcal), proteinG: numOrNull(v.proteinG), carbsG: numOrNull(v.carbsG), fatG: numOrNull(v.fatG), source: SOURCES.includes(v.source) ? v.source : def };
  if (v.fiberG !== undefined) out.fiberG = numOrNull(v.fiberG);
  return out;
}

export function parseFoodLibrary(obj: any): LibraryParse {
  const errors: string[] = []; const warnings: string[] = [];
  const fail = (e: string): LibraryParse => ({ ok: false, errors: [e], warnings, lines: [] });
  if (!obj || typeof obj !== 'object') return fail('Le contenu n’est pas un objet JSON.');
  if (obj.format !== LIBRARY_FORMAT) return fail(`Format « ${obj.format ?? '?'} » inattendu : hybrid2027.foodLibrary attendu.`);
  if (String(obj.schemaVersion || '').split('.')[0] !== '1') return fail(`Version ${obj.schemaVersion ?? '?'} non prise en charge (1.x attendue).`);
  if (!Array.isArray(obj.entries) || !obj.entries.length) return fail('entries : au moins une entrée attendue.');
  const ids = new Set<string>();
  const drafts: (EntryDraft & { id: string; version: number })[] = [];
  obj.entries.forEach((x: any, i: number) => {
    const p = `entries[${i}]${x && typeof x.name === 'string' ? ` « ${x.name} »` : ''}`;
    if (!x || typeof x !== 'object') { errors.push(`${p} : objet attendu.`); return; }
    if (typeof x.id !== 'string' || !/^[\w.:@-]{1,120}$/.test(x.id)) { errors.push(`${p} : id stable obligatoire (lettres, chiffres, - _ . :).`); return; }
    if (ids.has(x.id)) { errors.push(`${p} : id « ${x.id} » en double dans le fichier.`); return; }
    ids.add(x.id);
    if (x.version !== undefined && !(Number.isInteger(x.version) && x.version >= 1)) errors.push(`${p} : version entière ≥ 1 attendue.`);
    const type = x.type as LibraryEntryType;
    const defRef = type === 'recipe' ? { quantity: 1, unit: 'portion' } : type === 'meal' ? { quantity: 1, unit: 'repas' } : undefined;
    const ref = x.reference && typeof x.reference === 'object' ? { quantity: x.reference.quantity, unit: x.reference.unit, label: typeof x.reference.label === 'string' ? x.reference.label : undefined } : defRef;
    if (!ref) { errors.push(`${p} : reference (quantité et unité des valeurs) obligatoire pour un aliment ou un produit.`); return; }
    const r = x.recipe;
    const values = valuesIn(x.values, type === 'recipe' ? 'recipe_calculated' : 'unknown');
    if (x.values?.precision !== undefined && !['exact', 'approximate', 'rough'].includes(x.values.precision)) errors.push(`${p} : values.precision : exact, approximate ou rough attendu.`);
    if (x.values?.source !== undefined && !SOURCES.includes(x.values.source)) warnings.push(`${p} : provenance « ${x.values.source} » inconnue, notée « inconnue ».`);
    drafts.push({
      id: x.id, version: x.version ?? 1, type, name: typeof x.name === 'string' ? x.name : '', brand: typeof x.brand === 'string' ? x.brand : undefined, category: typeof x.category === 'string' ? x.category : undefined,
      tags: Array.isArray(x.tags) ? x.tags.filter((t: any) => typeof t === 'string') : undefined, reference: ref as any,
      portions: Array.isArray(x.portions) ? x.portions.map((q: any) => ({ label: typeof q?.label === 'string' ? q.label : '', quantity: q?.quantity })) : [],
      values, precision: x.values?.precision, notes: typeof x.notes === 'string' ? x.notes : undefined, favorite: x.favorite === true ? true : undefined,
      recipe: type === 'recipe' && r && typeof r === 'object' ? {
        servings: r.servings, personalServings: r.personalServings, totalQuantity: r.totalQuantity && typeof r.totalQuantity === 'object' ? r.totalQuantity : undefined,
        ingredients: Array.isArray(r.ingredients) ? r.ingredients.map((g: any) => ({ name: g?.name, quantity: g?.quantity ?? undefined, unit: g?.unit ?? undefined, ref: typeof g?.ref === 'string' ? g.ref : undefined, note: typeof g?.note === 'string' ? g.note : undefined })) : [],
        instructions: Array.isArray(r.instructions) ? r.instructions.filter((s: any) => typeof s === 'string') : [],
        prepMin: typeof r.prepMin === 'number' ? r.prepMin : undefined, cookMin: typeof r.cookMin === 'number' ? r.cookMin : undefined,
        storage: typeof r.storage === 'string' ? r.storage : undefined, freezer: typeof r.freezer === 'boolean' ? r.freezer : undefined, freezerNote: typeof r.freezerNote === 'string' ? r.freezerNote : undefined,
        leftovers: typeof r.leftovers === 'boolean' ? r.leftovers : undefined, variants: Array.isArray(r.variants) ? r.variants.filter((s: any) => typeof s === 'string') : undefined,
        total: r.total ? valuesIn(r.total, 'recipe_calculated') : undefined,
      } : undefined,
      components: type === 'meal' && Array.isArray(x.components) ? x.components.map((c: any) => ({ ref: c?.ref, name: typeof c?.name === 'string' ? c.name : '', quantity: c?.quantity, unit: c?.unit })) : undefined,
    });
  });
  // références : le fichier d'abord, puis la bibliothèque existante
  const lib = getState().foodLibrary;
  const pool: FoodLibraryEntry[] = [...drafts.map((d) => ({ ...d, reference: { ...d.reference, unit: normUnit(d.reference.unit) || d.reference.unit } } as unknown as FoodLibraryEntry)), ...lib.filter((e) => !ids.has(e.id))];
  drafts.forEach((d, i) => { errors.push(...checkEntry(d, pool, `entries[${i}] « ${d.name || d.id} »`)); });
  if (errors.length) return { ok: false, errors, warnings, lines: [] };
  // valeurs calculées (recettes à partir des ingrédients référencés, repas à partir des composants), dans l'ordre des dépendances
  const done = new Map<string, EntryDraft>();
  const fin = (d: EntryDraft & { id: string; version: number }): EntryDraft => {
    if (done.has(d.id)) return done.get(d.id)!;
    const deps = [...(d.components || []).map((c) => c.ref), ...(d.recipe?.ingredients || []).map((g) => g.ref)].filter(Boolean) as string[];
    const depPool = deps.map((id) => { const fd = drafts.find((x) => x.id === id); return fd ? { ...fin(fd), id } : lib.find((e) => e.id === id); }).filter(Boolean) as FoodLibraryEntry[];
    const f = finalize(d, depPool); done.set(d.id, f); return f;
  };
  const lines: ImportLine[] = drafts.map((d0) => {
    const d = { ...fin(d0), id: d0.id, version: d0.version } as ImportLine['draft'];
    const ex = lib.find((e) => e.id === d.id);
    const h = hashContent(contentOf(d));
    if (ex) {
      if (ex.hash === h) return { draft: d, existing: ex, state: 'unchanged', reason: 'Identique à l’entrée existante : rien à faire.', defaultOn: false, selectable: false };
      if (ex.localEdit) return { draft: d, existing: ex, state: 'local', reason: `Vous avez modifié cette entrée sur l’appareil (version ${ex.version}) : cocher pour la remplacer par la version ${d.version} du fichier.`, defaultOn: false, selectable: true };
      if (d.version > (ex.importedVersion ?? ex.version)) return { draft: d, existing: ex, state: 'update', reason: `Mise à jour : version ${ex.importedVersion ?? ex.version} → ${d.version}.`, defaultOn: true, selectable: true };
      return { draft: d, existing: ex, state: 'older', reason: `Version ${d.version} du fichier non plus récente que celle de l’appareil (${ex.importedVersion ?? ex.version}) : cocher pour la remplacer quand même.`, defaultOn: false, selectable: true };
    }
    const sim = lib.find((e) => !e.archived && sameKey(e) === sameKey(d));
    if (sim) return { draft: d, existing: sim, state: 'similar', reason: `Doublon probable de « ${sim.name} » (identifiant différent) : cocher pour l’ajouter quand même.`, defaultOn: false, selectable: true };
    return { draft: d, state: 'new', reason: 'Nouvelle entrée.', defaultOn: true, selectable: true };
  });
  // une entrée cochée qui en utilise une autre du fichier, absente de la bibliothèque, la coche aussi (sinon l'import serait refusé)
  const libIds = new Set(lib.map((e) => e.id));
  for (let changed = true; changed;) {
    changed = false;
    for (const l of lines.filter((x) => x.defaultOn)) {
      const refs = [...(l.draft.components || []).map((c) => c.ref), ...(l.draft.recipe?.ingredients || []).map((g) => g.ref)].filter(Boolean) as string[];
      for (const r of refs) {
        const dep = lines.find((x) => x.draft.id === r);
        if (dep && !dep.defaultOn && dep.selectable && !libIds.has(r)) { dep.defaultOn = true; dep.reason += ` Cochée : utilisée par « ${l.draft.name} ».`; changed = true; }
      }
    }
  }
  return { ok: true, errors, warnings, libraryId: typeof obj.libraryId === 'string' ? obj.libraryId : undefined, source: typeof obj.source === 'string' ? obj.source : undefined, lines };
}

function contentOf(d: EntryDraft) {
  return { type: d.type, name: d.name.trim(), brand: d.brand?.trim() || undefined, category: d.category?.trim() || undefined, tags: d.tags?.length ? d.tags : undefined, reference: d.reference, portions: d.portions || [], values: d.values, precision: d.precision, recipe: d.recipe, components: d.components?.length ? d.components : undefined, notes: d.notes?.trim() || undefined };
}

/** Importe les lignes choisies en une transaction. Une référence vers une entrée ni choisie ni présente bloque tout. */
export async function applyFoodLibrary(p: LibraryParse, chosen: string[]): Promise<{ added: number; updated: number }> {
  if (!p.ok) throw new Error('Fichier invalide : rien n’a été importé.');
  const lines = p.lines.filter((l) => l.selectable && chosen.includes(l.draft.id));
  if (!lines.length) throw new Error('Aucune entrée choisie : rien n’a été importé.');
  const lib = getState().foodLibrary;
  const avail = new Set([...lib.map((e) => e.id), ...lines.map((l) => l.draft.id)]);
  for (const l of lines) {
    const refs = [...(l.draft.components || []).map((c) => c.ref), ...(l.draft.recipe?.ingredients || []).map((g) => g.ref)].filter(Boolean) as string[];
    const miss = refs.filter((r) => !avail.has(r));
    if (miss.length) throw new Error(`« ${l.draft.name} » utilise ${miss.map((m) => `« ${p.lines.find((x) => x.draft.id === m)?.draft.name || m} »`).join(', ')} : cochez aussi cette entrée. Rien n’a été importé.`);
  }
  const at = iso();
  const put = lines.map((l) => {
    const { version, favorite, ...d } = l.draft;
    const ex = l.existing && l.existing.id === d.id ? l.existing : undefined;
    const content = contentOf(d);
    return JSON.parse(JSON.stringify({
      ...(ex || {}), ...content, id: d.id, favorite: ex?.favorite ?? favorite, archived: ex?.archived,
      version: ex ? ex.version + 1 : 1, importedVersion: version, localEdit: undefined, origin: ex?.origin || 'import', importedFrom: { libraryId: p.libraryId, source: p.source, at },
      hash: hashContent(content), createdAt: ex?.createdAt || at, updatedAt: at,
      history: [...(ex?.history || []), { at, version: ex ? ex.version + 1 : 1, detail: ex ? `Mise à jour importée (version du coach ${version})` : `Importée (version du coach ${version})` }],
    })) as FoodLibraryEntry;
  });
  await write([{ store: 'foodLibrary', put }]);
  return { added: lines.filter((l) => !(l.existing && l.existing.id === l.draft.id)).length, updated: lines.filter((l) => l.existing && l.existing.id === l.draft.id).length };
}
