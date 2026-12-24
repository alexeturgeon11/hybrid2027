/**
 * Meal Prep (V1.2.11) — planification des préparations culinaires.
 *
 * Règles (MP-01 à MP-04, MP-A1 à MP-A6) :
 *  • une préparation terminée n'est jamais une consommation : rien n'est écrit dans le journal, les macros, le bilan ou l'épicerie ;
 *  • l'épicerie se calcule sur les repas seulement ; une préparation n'y ajoute jamais rien ;
 *  • un changement au menu ne modifie aucune préparation : l'écart est constaté par comparaison, puis l'utilisatrice décide ;
 *  • une préparation réalisée, manuelle ou modifiée est toujours conservée à la réimportation, sans doublon ;
 *  • une préparation non cochée n'est pas un oubli : elle reste à sa date, sans alerte ni report automatique ;
 *  • une durée ou une quantité inconnue reste inconnue ; aucune durée de conservation n'est déduite.
 */
import type {
  ISODate, MealPrepContent, MealPrepRecord, MealPrepTask, NutritionPlanRecord, PlannedMealRecord, PrepBlockKind, PrepLink, PrepSource, PrepStorage, PrepType,
} from '../types';
import { PREP_TYPES } from '../types';
import { getState, write } from '../db';
import type { WriteOp } from '../db';
import { addDays, diffDays, formatDayShort, isValidISODate, uid } from './dates';
import { activeDatesOf, fmtServings } from './nutrition';
import { preparationOf } from './family';
import { normUnit } from './foodLibrary';

const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);
const round2 = (v: number) => Math.round(v * 100) / 100;
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : undefined);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter((x): x is string => !!x) : typeof v === 'string' ? v.split('\n').map((s) => s.trim()).filter(Boolean) : []);
/** Nombre de jours avant le début du menu où une préparation est acceptée (préparer le dimanche un menu qui commence le lundi). */
export const PREP_LEAD_DAYS = 7;

/* ------------------------------ Lecture du contrat (nutritionPlan 1.1, plan.mealPrep) ------------------------------ */

const TYPE_ALIASES: Record<string, PrepType> = {
  recipe: 'recipe', recette: 'recipe', 'recette complete': 'recipe', portion: 'portion', 'portion individuelle': 'portion',
  'family batch': 'family_batch', 'lot familial': 'family_batch', familial: 'family_batch', ingredients: 'ingredients', ingredient: 'ingredients', 'preparation partielle': 'ingredients',
  leftovers: 'leftovers', restants: 'leftovers', portionnement: 'leftovers', thaw: 'thaw', decongelation: 'thaw', decongeler: 'thaw', other: 'other', autre: 'other', tache: 'other',
};

export interface PrepParseContext {
  startDate?: ISODate; endDate?: ISODate;
  recipeIds: Set<string>; mealDates: Map<string, ISODate>;
  errors: string[]; warnings: string[];
}

/** Valide plan.mealPrep. Une erreur refuse le fichier entier ; un manque est signalé. undefined = section absente (préparations existantes conservées). */
export function parseMealPrep(raw: any, cx: PrepParseContext): MealPrepContent | undefined {
  if (raw === undefined || raw === null) return undefined;
  const { errors, warnings } = cx;
  if (typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.blocks)) { errors.push('plan.mealPrep doit être un objet contenant une liste « blocks ».'); return undefined; }
  const num = (v: any, where: string): number | null | undefined => {
    if (v === undefined) return undefined;
    if (v === null || v === '') return null;
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
    if (!isFinite(n) || n <= 0) { errors.push(`${where} invalide (« ${v} ») : nombre positif attendu, ou null si inconnu.`); return null; }
    return n;
  };
  const min = isValidISODate(cx.startDate) ? addDays(cx.startDate, -PREP_LEAD_DAYS) : undefined;
  const out: MealPrepContent = { blocks: [] };
  const taskIds = new Set<string>(); let noQty = 0, noTime = 0; const unlinked: string[] = [];
  raw.blocks.forEach((b: any, bi: number) => {
    const bid = str(b?.id); const wb = `Bloc de préparation ${bid ? `« ${bid} »` : `n° ${bi + 1}`}`;
    if (!bid) { errors.push(`${wb} : identifiant manquant.`); return; }
    if (out.blocks.some((x) => x.id === bid)) { errors.push(`${wb} : identifiant en double.`); return; }
    const date = str(b.date);
    if (!isValidISODate(date)) { errors.push(`${wb} : date invalide ou absente (AAAA-MM-JJ attendu).`); return; }
    if (min && isValidISODate(cx.endDate) && (date < min || date > cx.endDate)) errors.push(`${wb} : date ${date} hors de la période permise (${min} → ${cx.endDate}).`);
    const title = str(b.title); if (!title) warnings.push(`${wb} : titre absent.`);
    const kr = norm(String(b.kind ?? 'main')); const kind: PrepBlockKind = kr === 'daily' || kr === 'quotidien' || kr === 'quotidienne' ? 'daily' : 'main';
    if (b.tasks !== undefined && !Array.isArray(b.tasks)) { errors.push(`${wb} : « tasks » doit être une liste.`); return; }
    const tasks: MealPrepTask[] = [];
    (b.tasks || []).forEach((t: any, ti: number) => {
      const tid = str(t?.id); const wt = `Préparation ${tid ? `« ${tid} »` : `n° ${ti + 1} du bloc « ${bid} »`}`;
      if (!tid) { errors.push(`${wt} : identifiant manquant.`); return; }
      if (taskIds.has(tid)) { errors.push(`${wt} : identifiant en double dans le menu.`); return; }
      taskIds.add(tid);
      const name = str(t.name); if (!name) errors.push(`${wt} : nom manquant.`);
      let type: PrepType = 'other'; const rt = str(t.type);
      if (rt) { const a = (PREP_TYPES as string[]).includes(rt) ? rt as PrepType : TYPE_ALIASES[norm(rt)]; if (a) type = a; else warnings.push(`${wt} : type « ${rt} » inconnu, classé dans « Autre tâche ».`); }
      const quantity = num(t.quantity, `${wt} : quantité`); const minutes = num(t.minutes, `${wt} : durée`);
      if (!isNum(quantity) && type !== 'other' && type !== 'thaw') noQty++;
      if (!isNum(minutes)) noTime++;
      const recipeId = str(t.recipeId);
      if (recipeId && !cx.recipeIds.has(recipeId)) errors.push(`${wt} : recette « ${recipeId} » introuvable dans plan.recipes.`);
      const mealIds = [...new Set(list(t.mealIds))];
      for (const m of mealIds) {
        const md = cx.mealDates.get(m);
        if (!md) errors.push(`${wt} : repas « ${m} » introuvable dans le menu.`);
        else if (md < date) warnings.push(`${wt} : prévue le ${formatDayShort(date)}, après le repas « ${m} » du ${formatDayShort(md)}.`);
      }
      const forDates = [...new Set(list(t.forDates))];
      for (const d of forDates) if (!isValidISODate(d)) errors.push(`${wt} : journée « ${d} » invalide (AAAA-MM-JJ attendu).`);
      if (recipeId && !mealIds.length) unlinked.push(name || tid);
      let storage: PrepStorage | undefined;
      if (typeof t.storage === 'string' && t.storage.trim()) storage = { notes: t.storage.trim() };
      else if (t.storage && typeof t.storage === 'object') {
        const s: PrepStorage = {};
        for (const k of ['refrigeration', 'freezing', 'thawing', 'duration', 'notes'] as const) { const v = str(t.storage[k]); if (v) s[k] = v; }
        if (Object.keys(s).length) storage = s;
      }
      tasks.push({
        id: tid, name: name || tid, type, ...(quantity !== undefined ? { quantity } : {}), ...(str(t.unit) ? { unit: str(t.unit) } : {}), ...(isNum(minutes) ? { minutes } : {}),
        ...(recipeId ? { recipeId } : {}), ...(mealIds.length ? { mealIds } : {}), ...(forDates.length ? { forDates: forDates as ISODate[] } : {}),
        ...(list(t.instructions).length ? { instructions: list(t.instructions) } : {}), ...(storage ? { storage } : {}), ...(t.optional === true ? { optional: true } : {}),
      });
    });
    if (!tasks.length) warnings.push(`${wb} : aucune préparation.`);
    const total = num(b.totalMinutes, `${wb} : durée totale`);
    out.blocks.push({ id: bid, date, title: title || (kind === 'daily' ? 'Petites préparations' : 'Préparation'), kind, ...(isNum(total) ? { totalMinutes: total } : {}), ...(str(b.notes) ? { notes: str(b.notes) } : {}), tasks });
  });
  if (noQty) warnings.push(`${noQty} préparation(s) sans quantité : elle sera affichée « à préciser ».`);
  if (noTime) warnings.push(`${noTime} préparation(s) sans durée : elle ne sera jamais comptée comme zéro.`);
  if (unlinked.length) warnings.push(`${unlinked.map((n) => `« ${n} »`).join(', ')} : aucun repas associé, donc ingrédients absents de l’épicerie (elle se calcule sur les repas).`);
  return out;
}

/* ------------------------------ Liens avec les repas ------------------------------ */

/** Version en vigueur d'un menu (non remplacée). */
export function livePlan(planId?: string): NutritionPlanRecord | undefined {
  if (!planId) return undefined;
  return getState().nutritionPlans.filter((p) => p.planId === planId && !p.supersededBy).sort((a, b) => b.importSeq - a.importSeq)[0];
}
const mealIn = (meals: PlannedMealRecord[], planRecordId: string, key: string) => meals.find((m) => m.planRecordId === planRecordId && (m.sourceMealId === key || m.id === key));

/** Photographie d'un repas : ce qui compte pour une préparation (journée, recette, portions, restants). */
function linkOf(key: string, plan: NutritionPlanRecord, meals: PlannedMealRecord[], prev?: PrepLink): PrepLink {
  const m = mealIn(meals, plan.id, key);
  if (!m || m.removed) return { ...(prev || { key, name: m?.name || key, date: m?.date || plan.startDate, prepared: 0, served: 0 }), key, gone: true };
  const p = preparationOf(m, plan, meals);
  const src = p.kind === 'leftover' ? p.source : undefined;
  return {
    key, name: m.name, date: m.date, category: m.category, ...(p.recipe ? { recipe: p.recipe.key, recipeName: p.recipe.name } : {}),
    ...(m.libraryRecipe && p.recipe?.libraryVersion ? { recipeVersion: p.recipe.libraryVersion } : {}),
    prepared: p.prepared, served: p.served, ...(src ? { leftoverOf: src.sourceMealId || src.id } : {}),
  };
}
const linksFor = (keys: string[] | undefined, plan: NutritionPlanRecord, meals: PlannedMealRecord[]) => (keys || []).map((k) => linkOf(k, plan, meals));

/** Portions couvertes : préparées, ou servies pour des restants dont le repas d'origine n'est pas lié (jamais deux fois). */
function portionsCovered(links: PrepLink[]): number {
  const keys = new Set(links.filter((l) => !l.gone).map((l) => l.key));
  return round2(links.filter((l) => !l.gone).reduce((a, l) => a + (l.leftoverOf ? (keys.has(l.leftoverOf) ? 0 : l.served) : l.prepared), 0));
}

/** Écarts entre un repas et sa photographie, en clair. */
function linkChanges(was: PrepLink, now: PrepLink): string[] {
  const n = `« ${was.name} »`;
  if (now.gone) return was.gone ? [] : [`${n} n’est plus au menu.`];
  if (was.gone) return [`${n} est de retour au menu.`];
  const out: string[] = [];
  if ((was.recipe || '') !== (now.recipe || '') || was.name !== now.name) out.push(`${n} est remplacé par « ${now.name} ».`);
  else if ((was.recipeVersion || 0) !== (now.recipeVersion || 0)) out.push(`La recette de ${n} a été modifiée.`);
  if (was.date !== now.date) out.push(`${n} passe du ${formatDayShort(was.date)} au ${formatDayShort(now.date)}.`);
  if ((was.leftoverOf || '') !== (now.leftoverOf || '')) out.push(now.leftoverOf ? `${n} utilise maintenant des restants.` : `${n} n’utilise plus de restants.`);
  else { const a = was.leftoverOf ? was.served : was.prepared, b = now.leftoverOf ? now.served : now.prepared; if (Math.abs(a - b) > 0.001) out.push(`${n} : ${fmtServings(a)} → ${fmtServings(b)} portion${b > 1 ? 's' : ''}.`); }
  return out;
}

export interface PrepStatus {
  /** Écarts constatés avec le menu. Préparation à faire : décision demandée. Préparation réalisée : simple note. */
  reasons: string[];
  review: boolean;
  /** Les journées concernées sont prises en charge par un autre menu : absente de l'accueil, conservée dans Planification. */
  otherMenu: boolean;
  /** Prévue après le premier repas concerné (indication, jamais bloquante). */
  late?: ISODate;
}
export function prepStatus(r: MealPrepRecord): PrepStatus {
  const none: PrepStatus = { reasons: [], review: false, otherMenu: false };
  if (r.origin !== 'import' || r.removed) return none;
  const plan = livePlan(r.planId);
  if (!plan) return none;
  const meals = getState().nutritionMeals;
  const now = r.links.map((l) => linkOf(l.key, plan, meals, l));
  const reasons = r.links.flatMap((l, i) => linkChanges(l, now[i]));
  if (r.incoming) reasons.push('Le menu importé en propose une version différente.');
  if (r.dropped) reasons.push('Le menu importé ne la prévoit plus.');
  const active = new Set(activeDatesOf(plan));
  const dates = now.length ? now.map((l) => l.date) : r.forDates || [];
  const otherMenu = !r.done && !r.keptAnyway && (dates.length ? dates.every((d) => !active.has(d)) : active.size === 0);
  const first = now.filter((l) => !l.gone).map((l) => l.date).sort()[0];
  return { reasons, review: !r.done && !otherMenu && reasons.length > 0, otherMenu, ...(!r.done && first && first < r.date ? { late: first } : {}) };
}

/* ------------------------------ Fusion à l'import (MP-A3, MP-T6) ------------------------------ */

export interface PrepMerge { put: MealPrepRecord[]; del: string[]; added: number; updated: number; kept: MealPrepRecord[]; deduped: string[]; absent: boolean }

/** Préparation à laquelle l'utilisatrice a touché : jamais remplacée ni effacée par un import. */
export const isProtected = (r: MealPrepRecord) => r.origin === 'manual' || !!r.done || !!r.removed || !!r.edited?.length;

const sameSource = (a?: PrepSource, b?: PrepSource) => JSON.stringify(a && [a.date, a.task]) === JSON.stringify(b && [b.date, b.task]);

/**
 * Rapproche les préparations d'un menu importé de celles déjà présentes. Ne touche à rien : renvoie les écritures à faire
 * (dans la même transaction que le menu). `original` = repas tels qu'importés : un repas déplacé avant l'ajout des préparations est donc signalé.
 */
export function mergePreps(plan: NutritionPlanRecord, original: PlannedMealRecord[], at: string, existing = getState().mealPreps): PrepMerge {
  const mine = existing.filter((r) => r.origin === 'import' && r.planId === plan.planId);
  const prep = plan.content.mealPrep;
  if (!prep) return { put: [], del: [], added: 0, updated: 0, kept: mine.filter((r) => !r.removed), deduped: [], absent: true };
  const overlaps = (r: MealPrepRecord) => !r.period || (r.period.start <= plan.endDate && r.period.end >= plan.startDate);
  const incoming: PrepSource[] = prep.blocks.flatMap((b) => b.tasks.map((task) => ({ date: b.date, block: { id: b.id, title: b.title, kind: b.kind, size: b.tasks.length, ...(b.totalMinutes ? { totalMinutes: b.totalMinutes } : {}), ...(b.notes ? { notes: b.notes } : {}) }, task })));
  const left = new Set(incoming); const out: PrepMerge = { put: [], del: [], added: 0, updated: 0, kept: [], deduped: [], absent: false };
  const pairs = new Map<string, PrepSource>();
  const candidates = mine.filter(overlaps);
  for (const r of candidates) { const s = [...left].find((x) => x.task.id === r.taskId || r.aliases?.includes(x.task.id)); if (s) { pairs.set(r.id, s); left.delete(s); } }
  // Identifiants renommés par le coach : même nom et même journée, ou même nom pour un même repas → même préparation.
  for (const r of candidates) {
    if (pairs.has(r.id) || !isProtected(r)) continue;
    const s = [...left].find((x) => norm(x.task.name) === norm(r.source?.task.name || r.name) && (x.date === r.date || x.date === r.source?.date || x.task.mealIds?.some((k) => r.links.some((l) => l.key === k))));
    if (s) { pairs.set(r.id, s); left.delete(s); }
  }
  for (const r of existing) {
    if (r.origin !== 'manual' || r.removed) continue;
    const s = [...left].find((x) => x.date === r.date && norm(x.task.name) === norm(r.name));
    if (s) { left.delete(s); out.deduped.push(s.task.name); }
  }
  const order = new Map(incoming.map((s, i) => [s, i + 1]));
  const fresh = (s: PrepSource, id: string, createdAt: string): MealPrepRecord => ({
    id, origin: 'import', planId: plan.planId, planName: plan.name, taskId: s.task.id, period: { start: plan.startDate, end: plan.endDate }, date: s.date, order: order.get(s)!, source: s,
    ...content(s, plan, original), changes: [{ at, kind: 'import', detail: `Proposée par le menu « ${plan.name} »` }], ...(plan.isDemo ? { isDemo: true } : {}), createdAt, updatedAt: at,
  });
  for (const r of mine) {
    const s = pairs.get(r.id);
    if (!isProtected(r)) {
      if (!s) out.del.push(r.id);
      else if (!sameSource(r.source, s) || JSON.stringify(r.block) !== JSON.stringify(s.block)) { out.put.push(fresh(s, r.id, r.createdAt)); out.updated++; }
      else { const links = linksFor(s.task.mealIds, plan, original); if (JSON.stringify(links) !== JSON.stringify(r.links)) { out.put.push({ ...r, links, updatedAt: at }); out.updated++; } }
      continue;
    }
    if (!r.removed) out.kept.push(r);
    const n: MealPrepRecord = { ...r };
    if (s && s.task.id !== r.taskId && !r.aliases?.includes(s.task.id)) n.aliases = [...(r.aliases || []), s.task.id];
    if (!r.done && !r.removed) {
      delete n.incoming; delete n.dropped;
      if (!s) { if (overlaps(r)) n.dropped = true; } else if (!sameSource(r.source, s)) n.incoming = s;
    }
    if (JSON.stringify(n) !== JSON.stringify(r)) out.put.push({ ...n, updatedAt: at });
  }
  for (const s of incoming) if (left.has(s)) { out.put.push(fresh(s, `prep:${plan.id}:${s.task.id}`, at)); out.added++; }
  return out;
}

/** Champs d'une préparation tirés du menu importé. */
function content(s: PrepSource, plan: NutritionPlanRecord, meals: PlannedMealRecord[]) {
  const t = s.task; const recipe = plan.content.recipes.find((r) => r.id === t.recipeId);
  return {
    block: s.block, name: t.name, type: t.type, quantity: t.quantity ?? null, ...(t.unit ? { unit: t.unit } : {}), ...(t.minutes ? { minutes: t.minutes } : {}),
    ...(recipe ? { recipeId: recipe.id, recipeName: recipe.name } : {}), links: linksFor(t.mealIds, plan, meals), ...(t.forDates ? { forDates: t.forDates } : {}),
    instructions: t.instructions || [], ...(t.storage ? { storage: t.storage } : {}), ...(t.optional ? { optional: true } : {}),
  };
}

/** Suppression d'un menu (MP-A5) : préparations à faire retirées, réalisées conservées ; un menu précédent remis en vigueur retrouve les siennes. */
export function prepsOnPlanDelete(plan: NutritionPlanRecord, reinstated: NutritionPlanRecord | undefined, original: PlannedMealRecord[], at: string): { op: WriteOp; removed: number; kept: number } {
  const mine = plan.supersededBy ? [] : getState().mealPreps.filter((r) => r.origin === 'import' && r.planId === plan.planId);
  const done = mine.filter((r) => r.done && !r.removed); const todo = mine.filter((r) => !done.includes(r));
  const back = reinstated ? mergePreps(reinstated, original, at, [...done, ...getState().mealPreps.filter((r) => r.origin === 'manual')]) : undefined;
  const put = new Map<string, MealPrepRecord>(done.map((r) => [r.id, { ...r, changes: [...r.changes, { at, kind: 'plan' as const, detail: `Menu « ${plan.name} » supprimé ; préparation conservée` }], updatedAt: at }]));
  for (const r of back?.put || []) put.set(r.id, r);
  return { op: { store: 'mealPreps', del: todo.map((r) => r.id).filter((id) => !put.has(id)), put: [...put.values()] }, removed: todo.filter((r) => !r.removed).length, kept: done.length };
}

/* ------------------------------ Lecture pour l'affichage ------------------------------ */

export interface PrepGroup { key: string; title: string; kind: PrepBlockKind | 'other'; blockId?: string; planId?: string; date: ISODate; notes?: string; preps: MealPrepRecord[]; done: number; time: PrepTime }
export interface PrepTime { minutes: number | null; unknown: number }

const byOrder = (a: MealPrepRecord, b: MealPrepRecord) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);

/** Durée : celle du coach si le bloc est intact (cuissons simultanées), sinon la somme. Une durée inconnue n'est jamais zéro. */
export function prepTime(preps: MealPrepRecord[]): PrepTime {
  const b = preps[0]?.block;
  if (b?.totalMinutes && preps.length === b.size && preps.every((r) => r.block?.id === b.id && r.planId === preps[0].planId && !r.edited?.includes('quantity') && r.date === preps[0].date)) return { minutes: b.totalMinutes, unknown: 0 };
  const known = preps.filter((r) => isNum(r.minutes));
  return { minutes: known.length ? known.reduce((a, r) => a + r.minutes!, 0) : null, unknown: preps.length - known.length };
}
export function fmtMinutes(t: PrepTime): string {
  if (t.minutes === null) return 'durée à préciser';
  const m = Math.round(t.minutes);
  return `environ ${m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`}${t.unknown ? ' + ?' : ''}`;
}
export function fmtPrepQty(r: Pick<MealPrepRecord, 'quantity' | 'unit' | 'type'>): string {
  if (!isNum(r.quantity)) return r.type === 'thaw' || r.type === 'other' ? '' : 'quantité à préciser';
  const u = r.unit || ''; const plural = r.quantity >= 2 && /^[a-zà-ÿ]{4,}$/i.test(u) && !/[sx]$/i.test(u) ? `${u}s` : u;
  return `${fmtServings(r.quantity)}${plural ? ` ${plural}` : ''}`;
}

/** Préparations d'une journée (accueil et Planification lisent les mêmes enregistrements). */
export function prepsOn(date: ISODate): MealPrepRecord[] {
  return getState().mealPreps.filter((r) => r.date === date && !r.removed && !prepStatus(r).otherMenu).sort(byOrder);
}
export function groupsOn(date: ISODate): PrepGroup[] {
  const by = new Map<string, MealPrepRecord[]>();
  for (const r of prepsOn(date)) { const k = r.block ? `${r.planId}|${r.block.id}` : 'other'; (by.get(k) || by.set(k, []).get(k)!).push(r); }
  const rank = { main: 0, daily: 1, other: 2 };
  return [...by].map(([key, preps]): PrepGroup => {
    const b = preps[0].block;
    return { key, title: b?.title || 'Autres préparations', kind: b?.kind || 'other', ...(b ? { blockId: b.id, planId: preps[0].planId } : {}), date, ...(b?.notes ? { notes: b.notes } : {}), preps, done: preps.filter((r) => r.done).length, time: prepTime(preps) };
  }).sort((a, b) => rank[a.kind] - rank[b.kind] || a.preps[0].order - b.preps[0].order);
}
/** Préparations faites avant une semaine pour des repas de cette semaine (ex. dimanche → menu du lundi). */
export function datesBefore(monday: ISODate): ISODate[] {
  const sunday = addDays(monday, 6);
  const set = new Set(getState().mealPreps.filter((r) => !r.removed && r.date < monday && r.date >= addDays(monday, -PREP_LEAD_DAYS) && (r.links.some((l) => l.date >= monday && l.date <= sunday) && !r.links.some((l) => l.date < monday))).map((r) => r.date));
  return [...set].filter((d) => prepsOn(d).length).sort();
}
export const otherMenuPreps = () => getState().mealPreps.filter((r) => !r.removed && prepStatus(r).otherMenu).sort((a, b) => a.date.localeCompare(b.date) || byOrder(a, b));
export const removedPreps = (from: ISODate, to: ISODate) => getState().mealPreps.filter((r) => r.removed && r.date >= from && r.date <= to).sort((a, b) => a.date.localeCompare(b.date) || byOrder(a, b));

/* ------------------------------ Actions ------------------------------ */

type Change = MealPrepRecord['changes'][number]['kind'];
const get = (id: string) => { const r = getState().mealPreps.find((x) => x.id === id); if (!r) throw new Error('Préparation introuvable.'); return r; };
/** Une préparation réalisée n'est plus modifiable : annuler d'abord la confirmation. */
const open = (id: string) => { const r = get(id); if (r.done) throw new Error('Cette préparation est terminée : annulez d’abord la confirmation pour la modifier.'); return r; };
const noted = (r: MealPrepRecord, kind: Change, detail: string, edit?: NonNullable<MealPrepRecord['edited']>[number]): MealPrepRecord => {
  const at = new Date().toISOString();
  return { ...r, updatedAt: at, changes: [...r.changes, { at, kind, detail }], ...(edit ? { edited: [...new Set([...(r.edited || []), edit])] } : {}) };
};
const save = (...rows: MealPrepRecord[]) => write([{ store: 'mealPreps', put: rows }]);

export async function setPrepDone(id: string, done: boolean) {
  const r = get(id); if (!!r.done === done) return;
  const n = noted(r, done ? 'done' : 'undone', done ? 'Terminée' : 'Confirmation annulée');
  if (done) n.done = { at: n.updatedAt }; else delete n.done;
  await save(n);
}
/** Déplace une préparation. Elle rejoint le bloc prévu ce jour-là s'il y en a un, sinon elle reste seule. */
export async function movePrep(id: string, date: ISODate) {
  const r = open(id); if (!isValidISODate(date)) throw new Error('Date invalide.');
  if (date === r.date) return;
  const n = noted({ ...r, date }, 'move', `${formatDayShort(r.date)} → ${formatDayShort(date)}`, 'date');
  const home = r.source?.date === date ? r.source.block : groupsOn(date).find((g) => g.blockId && g.planId === r.planId && r.origin === 'import')?.preps[0].block;
  if (home) n.block = home; else delete n.block;
  await save(n);
}
/** Déplace un bloc : les préparations déjà réalisées restent à leur date (MP-T7). Renvoie le nombre déplacé. */
export async function moveBlock(planId: string | undefined, blockId: string, from: ISODate, to: ISODate): Promise<number> {
  if (!isValidISODate(to)) throw new Error('Date invalide.');
  const rows = prepsOn(from).filter((r) => r.planId === planId && r.block?.id === blockId && !r.done);
  if (!rows.length) throw new Error('Toutes les préparations de ce bloc sont terminées : elles restent à leur date.');
  if (from === to) return 0;
  await save(...rows.map((r) => noted({ ...r, date: to }, 'move', `Bloc déplacé : ${formatDayShort(from)} → ${formatDayShort(to)}`, 'date')));
  return rows.length;
}
const checkQty = (q: number | null | undefined) => { if (!isNum(q) || q <= 0 || q > 9999) throw new Error('Quantité invalide : indiquez un nombre positif.'); return round2(q); };
export async function setPrepQuantity(id: string, quantity: number, unit?: string) {
  const r = open(id); const q = checkQty(quantity); const u = unit === undefined ? r.unit : unit.trim() || undefined;
  if (q === r.quantity && u === r.unit) return;
  const n: MealPrepRecord = { ...r, quantity: q }; if (u) n.unit = u; else delete n.unit;
  await save(noted(n, 'quantity', `${fmtPrepQty(r) || '—'} → ${fmtPrepQty(n)}`, 'quantity'));
}
export async function removePrep(id: string) { const r = open(id); await save(noted({ ...r, removed: true }, 'remove', 'Retirée de la planification', 'removed')); }
export async function restorePrep(id: string) { const r = get(id); const n = noted(r, 'restore', 'Rétablie'); delete n.removed; await save(n); }

export interface ManualPrep { name: string; quantity: number; unit?: string; date: ISODate; minutes?: number; planRecordId?: string; recipeId?: string; libraryId?: string; instructions?: string; storage?: string; optional?: boolean }
/** Préparation hors plan (MP-04) : nom, quantité et date. Rien n'est ajouté à l'épicerie (MP-A4). */
export async function addManualPrep(p: ManualPrep): Promise<MealPrepRecord> {
  const name = p.name.trim(); if (!name) throw new Error('Indiquez un nom.');
  const quantity = checkQty(p.quantity); if (!isValidISODate(p.date)) throw new Error('Indiquez une date.');
  if (p.minutes !== undefined && (!isNum(p.minutes) || p.minutes <= 0)) throw new Error('Durée invalide.');
  const s = getState(); const at = new Date().toISOString();
  const recipe = p.recipeId ? s.nutritionPlans.find((x) => x.id === p.planRecordId)?.content.recipes.find((r) => r.id === p.recipeId) : undefined;
  const lib = !recipe && p.libraryId ? s.foodLibrary.find((e) => e.id === p.libraryId) : undefined;
  const rec: MealPrepRecord = {
    id: uid('prep'), origin: 'manual', date: p.date, order: 1000 + s.mealPreps.length, name, type: 'other', quantity, ...(p.unit?.trim() ? { unit: p.unit.trim() } : {}), ...(p.minutes ? { minutes: p.minutes } : {}),
    ...(recipe ? { recipeId: recipe.id, recipePlanId: p.planRecordId, recipeName: recipe.name } : lib ? { libraryId: lib.id, recipeName: lib.name } : {}),
    links: [], instructions: list(p.instructions), ...(p.storage?.trim() ? { storage: { notes: p.storage.trim() } } : {}), ...(p.optional ? { optional: true } : {}),
    changes: [{ at, kind: 'add', detail: 'Ajoutée manuellement' }], createdAt: at, updatedAt: at,
  };
  await save(rec);
  return rec;
}

/* ------------------------------ Changement au menu : proposition, puis décision (MP-A1) ------------------------------ */

export interface PrepProposal { quantity: number | null; unit?: string; date: ISODate; keptLinks: PrepLink[]; scaled: boolean; canUpdate: boolean }
/** Ce que « Mettre à jour » propose. Rien n'est appliqué avant la confirmation ; une quantité ou une date choisie par l'utilisatrice est gardée. */
export function proposalFor(r: MealPrepRecord): PrepProposal {
  const plan = livePlan(r.planId); const meals = getState().nutritionMeals; const src = r.incoming;
  const base = src && plan ? linksFor(src.task.mealIds, plan, meals) : r.links;
  const recipe = src ? src.task.recipeId : r.recipeId;
  const now = plan ? base.map((l) => linkOf(l.key, plan, meals, l)) : base;
  const keptLinks = now.filter((l, i) => !l.gone && (!recipe || !base[i].recipe || base[i].recipe === l.recipe || l.recipe === `menu:${recipe}`));
  const q0 = src ? src.task.quantity ?? null : r.quantity, unit = src ? src.task.unit : r.unit;
  const mineQ = !!r.edited?.includes('quantity');
  let quantity = mineQ ? r.quantity : q0, scaled = false;
  const u = normUnit(unit || '') || '';
  const scalable = !unit || /^(portion|unité|g|kg|ml|l)s?$/i.test(u || unit);
  if (!mineQ && !src && isNum(quantity) && scalable) {
    const a = portionsCovered(r.links), b = portionsCovered(keptLinks);
    if (a > 0 && b > 0 && Math.abs(a - b) > 0.001) { const x = quantity * (b / a); quantity = Number.isInteger(quantity) ? Math.ceil(x - 0.05) : round2(x); scaled = true; }
  }
  return { quantity, ...(mineQ ? (r.unit ? { unit: r.unit } : {}) : unit ? { unit } : {}), date: r.date, keptLinks, scaled, canUpdate: keptLinks.length > 0 || (!!src && !src.task.mealIds?.length) || (!r.links.length && !!src) };
}
export async function updatePrep(id: string, choice: { quantity: number | null; date: ISODate }) {
  const r = open(id); const p = proposalFor(r); const plan = livePlan(r.planId);
  if (!p.canUpdate || !plan) throw new Error('Plus aucun repas associé : gardez ou retirez cette préparation.');
  if (!isValidISODate(choice.date)) throw new Error('Date invalide.');
  let n: MealPrepRecord = { ...r };
  if (r.incoming) {
    for (const k of ['unit', 'minutes', 'recipeId', 'recipeName', 'forDates', 'storage', 'optional'] as const) delete n[k];
    n = { ...n, ...content(r.incoming, plan, getState().nutritionMeals), source: r.incoming };
  }
  n.links = p.keptLinks; n.date = choice.date; n.quantity = choice.quantity === null ? null : checkQty(choice.quantity);
  if (p.unit) n.unit = p.unit; else delete n.unit;
  delete n.incoming; delete n.dropped;
  await save(noted(n, 'update', `Mise à jour selon le menu : ${[fmtPrepQty(n), formatDayShort(n.date)].filter(Boolean).join(', ')}`, 'kept'));
}
/** « Garder telle quelle » : l'écart est accepté, la préparation ne change pas. */
export async function keepPrep(id: string) {
  const r = open(id); const plan = livePlan(r.planId); const meals = getState().nutritionMeals;
  const n: MealPrepRecord = { ...r, links: plan ? r.links.map((l) => linkOf(l.key, plan, meals, l)) : r.links };
  if (prepStatus(r).otherMenu) n.keptAnyway = true;
  if (r.incoming) n.source = r.incoming;
  delete n.incoming; delete n.dropped;
  await save(noted(n, 'keep', 'Gardée telle quelle malgré un changement au menu', 'kept'));
}

/** Nombre de jours entre deux dates, pour proposer des journées proches. */
export const daysAround = (date: ISODate, today: ISODate): ISODate[] => { const start = date < today ? today : addDays(date, -Math.min(3, Math.max(0, diffDays(date, today)))); return Array.from({ length: 8 }, (_, i) => addDays(start, i)); };
