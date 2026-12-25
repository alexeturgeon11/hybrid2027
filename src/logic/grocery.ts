/**
 * Liste d'épicerie (V1.2.4) — générée à partir de tous les repas et collations du menu.
 *
 * Règles (NUT-05 à NUT-08) :
 *  • quantités réellement nécessaires à la préparation familiale (portions préparées ÷ rendement de la recette) ;
 *  • un repas « restants » n'ajoute rien : ses ingrédients sont comptés une seule fois, dans le repas d'origine ;
 *  • ingrédients identiques consolidés si les unités sont compatibles (g/kg, ml/l, unités) ; sinon lignes séparées, signalées ;
 *  • une quantité non précisée n'est jamais comptée comme zéro ;
 *  • la liste enregistrée ne change pas quand le menu change : elle est signalée désuète et s'actualise à la demande,
 *    en gardant cochés les ingrédients dont la quantité n'a pas changé ;
 *  • aucun inventaire permanent : les cases cochées appartiennent à la liste du menu.
 */
import type { GroceryCategory, GroceryLine, GroceryList, ISODate, NutritionPlanRecord, PlannedMealRecord } from '../types';
import { GROCERY_CATEGORIES, GROCERY_CATEGORY_LABELS } from '../types';
import { getState, write } from '../db';
import { activeDatesOf, fmtServings, mealsOfPlan } from './nutrition';
import { normUnit } from './foodLibrary';
import { preparationOf, scaledQuantity } from './family';
import { formatDayShort } from './dates';

const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);

/* ------------------------------ Normalisation ------------------------------ */

const strip = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’`]/g, "'");
const singular = (w: string) => (w.length > 3 && /[sx]$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w);
/** Clé d'un nom d'ingrédient : minuscules, sans accents ni parenthèses, au singulier. */
export function ingredientKey(name: string): string {
  return strip(name).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9%' ]+/g, ' ').split(/\s+/).filter(Boolean).map(singular).join(' ').trim();
}

type Family = GroceryLine['family'];
const MASS: Record<string, number> = { g: 1, kg: 1000, mg: 0.001 };
const VOLUME: Record<string, number> = { ml: 1, l: 1000, cl: 10, dl: 100 };
const COUNT = new Set(['unité', 'œuf']);
/** Famille d'unités et facteur vers l'unité de base (g, ml, unité). */
export function unitFamily(unit: string | undefined, hasQty: boolean): { family: Family; base: string; factor: number } {
  if (!hasQty) return { family: 'none', base: '', factor: 1 };
  const raw = (unit || '').trim();
  if (!raw) return { family: 'count', base: 'unité', factor: 1 };
  const n = normUnit(raw) || strip(raw).split(/\s+/).map(singular).join(' ');
  if (n in MASS) return { family: 'mass', base: 'g', factor: MASS[n] };
  if (n in VOLUME) return { family: 'volume', base: 'ml', factor: VOLUME[n] };
  if (COUNT.has(n)) return { family: 'count', base: 'unité', factor: 1 };
  return { family: 'other', base: normUnit(raw) || raw.toLowerCase().replace(/s\b/g, ''), factor: 1 };
}

/* ------------------------------ Catégories (rayons) ------------------------------ */

const RULES: [GroceryCategory, RegExp][] = [
  ['frozen', /\b(surgele|congele)/],
  ['spices', /\b(salsa|dijon|ketchup|mayonnaise|epice|origan|sel|poivre noir|cumin|paprika|cannelle|curcuma|sauce soya|soya|moutarde|vinaigre|bouillon|herbes de provence|thym seche|basilic seche)\b/],
  ['pantry', /\b(en conserve|conserve|en de|cuite|boite|orzo|quinoa|riz|pate|couscous|avoine|flocon|lentille|haricot(?!s? vert)|pois chiche|granola|amande|noix|huile|olive|datte|hummu|farine|sucre|sirop|miel|beurre d'arachide|arachide|cereale|craquelin|chocolat|cacao|nouille|vermicelle|chia|graine|fecule|chapelure|poudre a pate|bicarbonate|houmous|pretzel|croustille|compote|proteine|whey|lait de coco|lait coco|sauce tomate|passata|cafe|espresso|the vert)/],
  ['protein', /\b(poulet|dinde|boeuf|porc|veau|agneau|saumon|thon|truite|morue|crevette|poisson|oeuf|tofu|tempeh|jambon|bacon|saucisse|haut de cuisse|poitrine)/],
  ['dairy', /\b(lait|yogourt|yaourt|fromage|feta|cottage|tzatziki|beurre|creme|ricotta|parmesan|mozzarella|cheddar|skyr|kefir)/],
  ['bakery', /\b(pain|pita|tortilla|bagel|baguette|muffin anglais|brioche)/],
  ['produce', /\b(pomme|courgette|poivron|oignon|citron|lime|brocoli|epinard|concombre|tomate|carotte|ail|gingembre|petit fruit|fruit|clementine|orange|banane|avocat|crudite|basilic|aneth|persil|coriandre|menthe|laitue|salade|chou|champignon|patate|pomme de terre|celeri|pois mange|haricot vert|petits? pois?\b|edamame|mais\b|courge|bleuet|fraise|framboise|raisin|poire|mangue|ananas|kiwi|legume|herbe)/],
];
export function groceryCategory(name: string): GroceryCategory {
  const k = ingredientKey(name); const raw = strip(name).replace(/[^a-z0-9%' ]+/g, ' '); // clé au singulier et nom brut (« noix », « maïs », « houmous »)
  for (const [c, re] of RULES) if (re.test(k) || re.test(raw)) return c;
  return 'other';
}

/* ------------------------------ Besoins du menu ------------------------------ */

export interface Need { key: string; name: string; quantity: number | null; family: Family; unit: string; source: string; mealId: string }
export interface Needs { needs: Need[]; incomplete: GroceryList['incomplete']; leftoverMeals: number }

/** Besoins d'ingrédients de tous les repas et collations actifs du menu. */
export function menuNeeds(plan: NutritionPlanRecord): Needs {
  const meals = getState().nutritionMeals;
  const dates = new Set(activeDatesOf(plan));
  const list = mealsOfPlan(plan.id).filter((m) => dates.has(m.date));
  const needs: Need[] = []; const incomplete: GroceryList['incomplete'] = []; let leftoverMeals = 0;
  const push = (name: string, q: number | null | undefined, unit: string | undefined, source: string, m: PlannedMealRecord) => {
    if (!name?.trim()) return;
    const has = isNum(q);
    const f = unitFamily(unit, has);
    needs.push({ key: ingredientKey(name), name: name.trim(), quantity: has ? Math.round(q! * f.factor * 1000) / 1000 : null, family: f.family, unit: f.base, source, mealId: m.id });
  };
  /** Sous-recette de la bibliothèque (ex. « 2 portions » d'une pâte) : ses propres ingrédients, à l'échelle, au lieu d'une ligne « portions ». */
  const lib = getState().foodLibrary;
  const pushIngredient = (g: { name: string; quantity?: number | null; unit?: string; ref?: string }, q: number | null, source: string, m: PlannedMealRecord, depth: number) => {
    const sub = g.ref ? lib.find((e) => e.id === g.ref && e.type === 'recipe' && e.recipe?.ingredients?.length) : undefined;
    if (sub && depth < 4 && isNum(q) && /^portions?$/i.test((g.unit || '').trim())) {
      const servings = sub.recipe!.servings > 0 ? sub.recipe!.servings : 1;
      for (const s of sub.recipe!.ingredients) pushIngredient(s, isNum(s.quantity) ? (s.quantity * q) / servings : null, `${source} (${sub.name})`, m, depth + 1);
      return;
    }
    push(g.name, q, g.unit, source, m);
  };
  for (const m of list) {
    const p = preparationOf(m, plan, meals);
    if (p.kind === 'leftover') { leftoverMeals++; continue; }
    let any = false;
    if (p.recipe && p.recipe.ingredients.length) {
      for (const g of p.recipe.ingredients) pushIngredient(g, scaledQuantity(g.quantity, p.recipe.servings, p.prepared), p.recipe.name, m, 0);
      any = true;
    }
    if (m.items?.length) {
      const base = isNum(m.originalServings) && m.originalServings > 0 ? m.originalServings : (isNum(m.personalServings) && m.personalServings > 0 ? m.personalServings : 1);
      const f = p.served / base;
      for (const it of m.items) push(it.name, isNum(it.quantity) ? it.quantity * f : null, it.unit, m.name, m);
      any = true;
    }
    if (!any) incomplete.push({ mealId: m.id, name: m.name, date: m.date });
  }
  return { needs, incomplete, leftoverMeals };
}

/* ------------------------------ Consolidation ------------------------------ */

/** Pluriel du premier mot d'une unité libre (« boîte de 170 g » → « boîtes de 170 g ») ; abréviations inchangées. */
const pluralUnit = (u: string) => u.replace(/^([^\s.]+)(?=\s|$)/, (w) => (/[sx]$/.test(w) ? w : w + 's'));
/** Quantité arrondie pour les courses (jamais une fausse précision). */
export function displayQty(q: number | null, family: Family, unit: string): string {
  if (q === null || family === 'none') return 'quantité à préciser';
  const num = (v: number, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
  if (family === 'mass') return q >= 1000 ? `${num(q / 1000)} kg` : `${q >= 20 ? Math.round(q / 5) * 5 : q >= 2 ? Math.round(q) : num(q, 1)} g`;
  if (family === 'volume') return q >= 1000 ? `${num(q / 1000)} l` : `${q >= 20 ? Math.round(q / 5) * 5 : q >= 2 ? Math.round(q) : num(q, 1)} ml`;
  if (family === 'count') { const c = Math.ceil(q - 0.05); return `${c}`; }
  const thirds = Math.abs(q * 3 - Math.round(q * 3)) < 0.06 && Math.abs(q * 4 - Math.round(q * 4)) > 0.06;
  const r = thirds ? Math.round(q * 3) / 3 : Math.round(q * 4) / 4 || Math.round(q * 100) / 100;
  return `${fmtServings(Math.round(r * 100) / 100)} ${r > 1 ? pluralUnit(unit) : unit}`;
}

export function consolidate(needs: Need[]): GroceryLine[] {
  const by = new Map<string, Need[]>();
  for (const n of needs) { const k = `${n.key}|${n.family === 'none' ? '?' : `${n.family}:${n.unit}`}`; (by.get(k) || by.set(k, []).get(k)!).push(n); }
  // quantités non précisées : rattachées à la ligne chiffrée du même ingrédient s'il n'y en a qu'une
  const lines: GroceryLine[] = [];
  const familiesOf = new Map<string, string[]>();
  for (const k of by.keys()) { const [name, fam] = k.split('|'); if (fam !== '?') (familiesOf.get(name) || familiesOf.set(name, []).get(name)!).push(k); }
  const unknownMerged = new Set<string>();
  for (const [k, arr] of by) {
    const [nameKey, fam] = k.split('|');
    if (fam === '?') continue;
    const known = arr.filter((n) => n.quantity !== null);
    const unk = by.get(`${nameKey}|?`) || [];
    const fams = familiesOf.get(nameKey) || [];
    const attach = fams.length === 1 && unk.length > 0;
    if (attach) unknownMerged.add(`${nameKey}|?`);
    const q = known.reduce((a, n) => a + (n.quantity as number), 0);
    const first = arr[0];
    lines.push({
      key: k, name: first.name, quantity: Math.round(q * 1000) / 1000, unit: first.unit || undefined, family: first.family,
      display: displayQty(q, first.family, first.unit), ...(attach ? { unknownQty: unk.length } : {}), ...(fams.length > 1 ? { mixedUnits: true } : {}),
      category: groceryCategory(first.name), sources: [...new Set([...arr, ...(attach ? unk : [])].map((n) => n.source))],
    });
  }
  for (const [k, arr] of by) {
    if (!k.endsWith('|?') || unknownMerged.has(k)) continue;
    const first = arr[0];
    lines.push({ key: k, name: first.name, quantity: null, family: 'none', display: 'quantité à préciser', unknownQty: arr.length, ...((familiesOf.get(k.split('|')[0]) || []).length > 1 ? { mixedUnits: true } : {}), category: groceryCategory(first.name), sources: [...new Set(arr.map((n) => n.source))] });
  }
  return lines.sort((a, b) => GROCERY_CATEGORIES.indexOf(a.category) - GROCERY_CATEGORIES.indexOf(b.category) || a.name.localeCompare(b.name, 'fr'));
}

function hashOf(lines: GroceryLine[], incomplete: GroceryList['incomplete']): string {
  const s = JSON.stringify([lines.map((l) => [l.key, l.display, l.unknownQty || 0]), incomplete.map((i) => i.mealId)]);
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Liste calculée à partir du menu actuel (non enregistrée). */
export function computeGrocery(plan: NutritionPlanRecord): Omit<GroceryList, 'generatedAt'> {
  const n = menuNeeds(plan);
  const lines = consolidate(n.needs);
  return { hash: hashOf(lines, n.incomplete), lines, incomplete: n.incomplete, leftoverMeals: n.leftoverMeals };
}

/** La liste enregistrée ne correspond plus au menu (modification du menu depuis la génération). */
export function isStale(plan: NutritionPlanRecord): boolean {
  return !!plan.grocery && plan.grocery.hash !== computeGrocery(plan).hash;
}

const getPlan = (id: string) => { const p = getState().nutritionPlans.find((x) => x.id === id); if (!p) throw new Error('Menu introuvable.'); return p; };
const sameQty = (a: GroceryLine, b: GroceryLine) => a.display === b.display && (a.unknownQty || 0) === (b.unknownQty || 0);

export async function generateGrocery(planId: string): Promise<GroceryList> {
  const p = getPlan(planId);
  const at = new Date().toISOString();
  const g: GroceryList = { ...computeGrocery(p), generatedAt: at };
  await write([{ store: 'nutritionPlans', put: [{ ...p, grocery: g, updatedAt: at }] }]);
  return g;
}

/** Actualisation manuelle : nouvelle liste ; une case cochée reste cochée si l'ingrédient et sa quantité n'ont pas changé. */
export async function refreshGrocery(planId: string): Promise<{ list: GroceryList; added: number; changed: number; removed: number; kept: number }> {
  const p = getPlan(planId);
  const old = p.grocery;
  const at = new Date().toISOString();
  const c = computeGrocery(p);
  let added = 0, changed = 0, kept = 0;
  const lines = c.lines.map((l) => {
    const o = old?.lines.find((x) => x.key === l.key);
    if (!o) { added++; return old ? { ...l, changed: 'new' as const } : l; }
    if (!sameQty(o, l)) { changed++; return { ...l, changed: 'quantity' as const }; }
    if (o.checked) { kept++; return { ...l, checked: true }; }
    return l;
  });
  const removedNames = (old?.lines || []).filter((o) => !c.lines.some((l) => l.key === o.key)).map((o) => o.name);
  const list: GroceryList = { ...c, lines, generatedAt: old?.generatedAt || at, refreshedAt: at, ...(removedNames.length ? { removedOnRefresh: removedNames } : {}) };
  await write([{ store: 'nutritionPlans', put: [{ ...p, grocery: list, updatedAt: at }] }]);
  return { list, added, changed, removed: removedNames.length, kept };
}

export async function toggleGrocery(planId: string, key: string, on?: boolean) {
  const p = getPlan(planId);
  if (!p.grocery) throw new Error('Aucune liste d’épicerie pour ce menu.');
  const lines = p.grocery.lines.map((l) => (l.key === key ? { ...l, checked: on ?? !l.checked } : l));
  await write([{ store: 'nutritionPlans', put: [{ ...p, grocery: { ...p.grocery, lines }, updatedAt: new Date().toISOString() }] }]);
}

/** Texte brut (copier, partager), groupé par rayon. */
export function groceryText(plan: NutritionPlanRecord, g: GroceryList): string {
  const out = [`Épicerie — ${plan.name} (${formatDayShort(plan.startDate)} → ${formatDayShort(plan.endDate)})`];
  for (const c of GROCERY_CATEGORIES) {
    const ls = g.lines.filter((l) => l.category === c);
    if (!ls.length) continue;
    out.push('', GROCERY_CATEGORY_LABELS[c]);
    for (const l of ls) out.push(`${l.checked ? '[x]' : '[ ]'} ${l.name} — ${l.display}${l.unknownQty && l.quantity !== null ? ' + quantité à préciser' : ''}`);
  }
  if (g.incomplete.length) out.push('', `À compléter (sans ingrédients connus) : ${g.incomplete.map((i) => `${i.name} (${formatDayShort(i.date)})`).join(', ')}`);
  return out.join('\n');
}

/** Suite d'un nom qui décrit l'aliment (« en dés », « sans lactose ») plutôt qu'un autre aliment. */
const DESCRIPTIVE = /^(en|de|sans|avec|au|aux|conserve|surgele|congele|cuit|cru|sec|seche)\b/;
/** Noms à chercher pour une ligne : sans parenthèses ; « Poivron, épinards » donne deux aliments, « Thon, en conserve » un seul. */
function shoppingNames(name: string): string[] {
  const out: string[] = [];
  for (const part of name.replace(/\([^)]*\)/g, ' ').replace(/(\d),(\d)/g, '$1.$2').split(/[,;\n]+/)) {
    const t = part.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    if (out.length && (DESCRIPTIVE.test(strip(t)) || (groceryCategory(t) === 'other' && !/^poivre\b/.test(strip(t))))) out[out.length - 1] += ` ${t}`;
    else out.push(t.charAt(0).toLowerCase() + t.slice(1));
  }
  return out;
}

/** Walmart ne garde que les 15 premiers aliments d'une liste collée et ignore les autres sans avertir (constaté le 2026-12-25). */
export const WALMART_MAX = 15;
/** « Épinards et feta » peut donner deux produits : compté pour deux, afin de ne jamais dépasser la limite. */
const walmartWeight = (name: string) => name.split(/\s+et\s+/).length;

export interface WalmartPart { text: string; count: number; keys: string[] }
/**
 * Listes à coller dans l'ajout rapide de Walmart (V1.2.12) : seulement les lignes non cochées, sans quantités, sans rayons,
 * sans doublon, séparées par des virgules, en parties de 15 aliments au plus. `sent` : aliments déjà copiés, à ne pas reprendre.
 * Lecture seule : ne coche rien et n'envoie rien.
 */
export function walmartParts(g: GroceryList, sent: string[] = []): { parts: WalmartPart[]; total: number; skipped: number } {
  const names = new Map<string, string>();
  for (const l of g.lines) if (!l.checked) for (const n of shoppingNames(l.name)) { const k = ingredientKey(n) || n; if (!names.has(k)) names.set(k, n); }
  const done = new Set(sent), parts: { keys: string[]; names: string[]; weight: number }[] = [];
  for (const [k, n] of names) {
    if (done.has(k)) continue;
    const w = walmartWeight(n); let p = parts[parts.length - 1];
    if (!p || p.weight + w > WALMART_MAX) parts.push(p = { keys: [], names: [], weight: 0 });
    p.keys.push(k); p.names.push(n); p.weight += w;
  }
  return { parts: parts.map((p) => ({ text: p.names.join(', '), count: p.names.length, keys: p.keys })), total: names.size, skipped: g.lines.filter((l) => l.checked).length };
}

export type { ISODate };
