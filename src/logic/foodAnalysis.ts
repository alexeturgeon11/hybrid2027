/**
 * Analyse alimentaire assistée par le coach IA (V1.2.2) — échanges MANUELS par copier-coller ou fichier.
 *
 *  • hybrid2027.foodAnalysisRequest 1.0 : une ou plusieurs consommations à estimer (description, quantités, références des photos).
 *    Les photos ne sont jamais intégrées : seule leur référence (nom de fichier) est citée ; l'utilisatrice les joint elle-même.
 *  • hybrid2027.foodAnalysisResult 1.0 : valeurs estimées, hypothèses, incertitude, questions, provenance.
 *
 * Garanties à l'import d'un résultat :
 *  • validation complète avant tout enregistrement, application atomique (une seule transaction) des seules lignes choisies ;
 *  • un résultat déjà appliqué n'est jamais réappliqué (resultId mémorisé : anti-doublon) ;
 *  • un résultat établi sur une révision antérieure du repas (repas modifié depuis la demande) n'est jamais appliqué
 *    silencieusement : il est présenté comme « obsolète », décoché, et ne s'applique que sur choix explicite ;
 *  • valeurs absentes = inconnues (null), jamais 0.
 */
import type { AppliedAnalysis, FoodItemPortion, MealAnalysis, MealConsumptionRecord, NutritionValues, Uncertainty } from '../types';
import { ANALYSIS_LABELS, CONSUMPTION_LABELS, MEAL_CATEGORY_LABELS, UNCERTAINTY_LABELS } from '../types';
import { getState, write } from '../db';
declare const __APP_VERSION__: string;
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
import { uid } from './dates';
import { analysisStatus, isAnalyzable } from './nutritionLog';
import { photosOf } from './photos';

export const REQUEST_FORMAT = 'hybrid2027.foodAnalysisRequest';
export const RESULT_FORMAT = 'hybrid2027.foodAnalysisResult';
export const ANALYSIS_SCHEMA_VERSION = '1.0';

export const REQUEST_INSTRUCTION = [
  'Estime les valeurs nutritionnelles de chaque repas (kcal, protéines, glucides, lipides et, si possible, fibres) pour la quantité réellement mangée, à partir de la description, des quantités approximatives et des photos jointes (nommées selon photos[].ref ; une photo « label » est une étiquette nutritionnelle).',
  'Réponds uniquement par un JSON au format hybrid2027.foodAnalysisResult 1.0 : reprends requestId, et pour chaque repas mealRef et revision à l’identique.',
  'Utilise null pour une valeur que tu ne peux pas estimer (jamais 0 par défaut). Indique tes hypothèses, ton niveau d’incertitude (low, medium, high) et les éléments utilisés (basis).',
  'Si l’information est insuffisante, réponds status « needs_info » avec des questions de clarification plutôt que d’inventer.',
  'Aucun jugement, aucune restriction ni compensation calorique.',
].join(' ');

const round1 = (n: number) => Math.round(n * 10) / 10;
const iso = () => new Date().toISOString();

/** Consommations en attente d'analyse (à analyser, en attente, à préciser), les plus récentes d'abord. */
export function analysisQueue() {
  const logs = getState().nutritionLogs.filter((l) => isAnalyzable(l));
  const by = (s: string) => logs.filter((l) => analysisStatus(l) === s).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  return { toAnalyze: by('to_analyze'), awaiting: by('awaiting'), needsInfo: by('needs_info'), analyzed: by('analyzed') };
}

const valuesOut = (v?: NutritionValues) => (v ? { kcal: v.kcal ?? null, proteinG: v.proteinG ?? null, carbsG: v.carbsG ?? null, fatG: v.fatG ?? null, fiberG: v.fiberG ?? null } : null);

/** Ligne de demande pour une consommation. */
function requestMeal(l: MealConsumptionRecord) {
  const photos = photosOf(l);
  return {
    mealRef: l.id,
    revision: l.revision || 1,
    date: l.date,
    time: l.time ?? null,
    category: l.category,
    categoryLabel: MEAL_CATEGORY_LABELS[l.category],
    context: l.status === 'replaced' ? 'replaced' : 'spontaneous',
    contextLabel: CONSUMPTION_LABELS[l.status],
    plannedMeal: l.status === 'replaced' ? l.planned?.name ?? null : null,
    name: l.name,
    description: l.description ?? null,
    quantities: l.quantities ?? null,
    knownValues: valuesOut(l.ownValues),
    extras: (l.extras || []).map((e) => ({ name: e.name, quantity: e.quantity ?? null, unit: e.unit ?? null, values: valuesOut(e.values) })),
    photos: photos.map((p) => ({ ref: p.ref, kind: p.kind })),
    previousQuestions: l.analysis?.result?.questions?.length ? l.analysis.result.questions : undefined,
    clarification: l.analysis?.clarification || undefined,
  };
}

export interface BuiltRequest { requestId: string; json: any; text: string; logIds: string[]; photoCount: number }

/** Construit la demande (rien n'est modifié tant qu'elle n'est pas transmise : voir markRequested). */
export function buildAnalysisRequest(logIds: string[]): BuiltRequest {
  const logs = logIds.map((id) => getState().nutritionLogs.find((l) => l.id === id)).filter((l): l is MealConsumptionRecord => !!l && isAnalyzable(l));
  if (!logs.length) throw new Error('Aucun repas à analyser sélectionné.');
  const requestId = uid('far');
  const meals = logs.sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'))).map(requestMeal);
  const json = {
    format: REQUEST_FORMAT, schemaVersion: ANALYSIS_SCHEMA_VERSION, requestId, createdAt: iso(),
    app: { name: 'HYBRID 2027', version: APP_VERSION },
    instruction: REQUEST_INSTRUCTION,
    responseFormat: { format: RESULT_FORMAT, schemaVersion: ANALYSIS_SCHEMA_VERSION },
    photosNote: meals.some((m) => m.photos.length) ? 'Les photos sont transmises séparément de ce JSON ; chaque fichier porte le nom indiqué dans photos[].ref.' : undefined,
    meals,
  };
  return { requestId, json, text: JSON.stringify(json, null, 2), logIds: logs.map((l) => l.id), photoCount: meals.reduce((a, m) => a + m.photos.length, 0) };
}

/** Marque les repas « En attente de résultat » quand la demande est copiée, téléchargée ou partagée (sans changer leur révision). */
export async function markRequested(req: BuiltRequest) {
  const at = iso();
  const put = req.logIds.map((id) => getState().nutritionLogs.find((l) => l.id === id)).filter(Boolean).map((l) => {
    const prev = l!.analysis;
    if (prev?.requestId === req.requestId) return null;
    const analysis: MealAnalysis = { ...(prev || {}), status: 'awaiting', requestId: req.requestId, requestedAt: at, requestedRevision: l!.revision || 1 };
    return { ...l!, analysis, pendingAnalysis: true, changes: [...(l!.changes || []), { at, detail: `Demande d’analyse transmise (${req.requestId})` }] };
  }).filter(Boolean) as MealConsumptionRecord[];
  if (put.length) await write([{ store: 'nutritionLogs', put }]);
}

/** Réponses de l'utilisatrice aux questions du coach (envoyées avec la prochaine demande). Ne change pas la révision. */
export async function saveClarification(logId: string, text: string) {
  const l = getState().nutritionLogs.find((x) => x.id === logId);
  if (!l) return;
  const analysis: MealAnalysis = { ...(l.analysis || { status: 'to_analyze' }), clarification: text.trim() || undefined };
  await write([{ store: 'nutritionLogs', put: [{ ...l, analysis, updatedAt: iso() }] }]);
}

/* ------------------------------ Résultat : validation ------------------------------ */

export interface ResultLine {
  mealRef: string;
  revision: number;
  status: 'analyzed' | 'needs_info';
  name?: string;
  values: NutritionValues;
  items: FoodItemPortion[];
  assumptions: string[];
  uncertainty?: Uncertainty;
  questions: string[];
  basis: string[];
}
export interface ParsedResult { ok: boolean; errors: string[]; warnings: string[]; resultId?: string; requestId?: string; createdAt?: string; analyst?: { name?: string; model?: string }; lines: ResultLine[] }

const MAXV: Record<string, number> = { kcal: 10000, proteinG: 1000, carbsG: 1500, fatG: 1000, fiberG: 300 };
const BASIS = ['description', 'quantities', 'photo', 'label', 'library', 'plan', 'other'];

function num(v: unknown, path: string, k: string, errors: string[]): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'number' || !isFinite(v) || v < 0) { errors.push(`${path}.${k} : nombre positif ou null attendu.`); return null; }
  if (v > MAXV[k]) { errors.push(`${path}.${k} : valeur invraisemblable (${v}).`); return null; }
  return round1(v);
}
function valuesIn(o: any, path: string, errors: string[]): NutritionValues {
  if (o !== undefined && o !== null && (typeof o !== 'object' || Array.isArray(o))) errors.push(`${path} : objet attendu.`);
  const v = o && typeof o === 'object' ? o : {};
  const out: NutritionValues = { kcal: num(v.kcal, path, 'kcal', errors), proteinG: num(v.proteinG, path, 'proteinG', errors), carbsG: num(v.carbsG, path, 'carbsG', errors), fatG: num(v.fatG, path, 'fatG', errors), source: 'ai_estimate' };
  const f = num(v.fiberG, path, 'fiberG', errors); if (f !== null) out.fiberG = f;
  return out;
}
const strArr = (a: unknown, path: string, errors: string[]): string[] => {
  if (a === undefined || a === null) return [];
  if (!Array.isArray(a) || a.some((x) => typeof x !== 'string')) { errors.push(`${path} : liste de textes attendue.`); return []; }
  return (a as string[]).map((s) => s.trim()).filter(Boolean);
};
export const known = (v?: NutritionValues) => !!v && (['kcal', 'proteinG', 'carbsG', 'fatG'] as const).some((k) => typeof v[k] === 'number');

export function parseAnalysisResult(obj: any): ParsedResult {
  const errors: string[] = []; const warnings: string[] = [];
  const fail = (e: string): ParsedResult => ({ ok: false, errors: [e], warnings, lines: [] });
  if (!obj || typeof obj !== 'object') return fail('Le contenu n’est pas un objet JSON.');
  if (obj.format === REQUEST_FORMAT) return fail('Ce fichier est une demande d’analyse (hybrid2027.foodAnalysisRequest) : importez la réponse du coach (hybrid2027.foodAnalysisResult).');
  if (obj.format !== RESULT_FORMAT) return fail(`Format « ${obj.format ?? '?'} » inattendu : hybrid2027.foodAnalysisResult attendu.`);
  if (String(obj.schemaVersion || '').split('.')[0] !== '1') return fail(`Version ${obj.schemaVersion ?? '?'} non prise en charge (1.x attendue).`);
  if (typeof obj.resultId !== 'string' || !obj.resultId.trim()) errors.push('resultId : identifiant stable du résultat obligatoire.');
  if (obj.requestId !== undefined && typeof obj.requestId !== 'string') errors.push('requestId : texte attendu.');
  if (!Array.isArray(obj.results) || !obj.results.length) errors.push('results : au moins un résultat attendu.');
  const lines: ResultLine[] = []; const seen = new Set<string>();
  (Array.isArray(obj.results) ? obj.results : []).forEach((r: any, i: number) => {
    const p = `results[${i}]`;
    if (!r || typeof r !== 'object') { errors.push(`${p} : objet attendu.`); return; }
    if (typeof r.mealRef !== 'string' || !r.mealRef) { errors.push(`${p}.mealRef : référence du repas obligatoire (reprise de la demande).`); return; }
    if (seen.has(r.mealRef)) { errors.push(`${p} : le repas ${r.mealRef} figure deux fois.`); return; }
    seen.add(r.mealRef);
    if (!Number.isInteger(r.revision) || r.revision < 1) errors.push(`${p}.revision : entier ≥ 1 attendu (reprise de la demande).`);
    const status = r.status === undefined ? 'analyzed' : r.status;
    if (status !== 'analyzed' && status !== 'needs_info') errors.push(`${p}.status : « analyzed » ou « needs_info » attendu.`);
    const values = valuesIn(r.values, `${p}.values`, errors);
    const questions = strArr(r.questions, `${p}.questions`, errors);
    if (status === 'analyzed' && !known(values)) errors.push(`${p} : aucune valeur estimée ; utilisez status « needs_info » avec des questions.`);
    if (status === 'needs_info' && !questions.length) errors.push(`${p} : status « needs_info » sans question de clarification.`);
    if (r.uncertainty !== undefined && !['low', 'medium', 'high'].includes(r.uncertainty)) errors.push(`${p}.uncertainty : low, medium ou high attendu.`);
    const items: FoodItemPortion[] = [];
    if (r.items !== undefined) {
      if (!Array.isArray(r.items)) errors.push(`${p}.items : liste attendue.`);
      else r.items.forEach((it: any, j: number) => {
        if (!it || typeof it.name !== 'string' || !it.name.trim()) { errors.push(`${p}.items[${j}].name obligatoire.`); return; }
        if (it.quantity !== undefined && it.quantity !== null && !(typeof it.quantity === 'number' && it.quantity > 0)) errors.push(`${p}.items[${j}].quantity : nombre positif attendu.`);
        items.push({ name: it.name.trim(), quantity: typeof it.quantity === 'number' ? it.quantity : undefined, unit: typeof it.unit === 'string' ? it.unit : undefined, values: valuesIn(it.values, `${p}.items[${j}].values`, errors) });
      });
    }
    const basis = strArr(r.basis, `${p}.basis`, errors);
    const odd = basis.filter((b) => !BASIS.includes(b)); if (odd.length) warnings.push(`${p}.basis : élément(s) inconnu(s) conservé(s) : ${odd.join(', ')}.`);
    if (status === 'analyzed' && values.kcal === null) warnings.push(`${p} : calories non estimées (resteront « ? »).`);
    lines.push({ mealRef: r.mealRef, revision: r.revision, status, name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : undefined, values, items, assumptions: strArr(r.assumptions, `${p}.assumptions`, errors), uncertainty: r.uncertainty, questions, basis });
  });
  return { ok: !errors.length, errors, warnings, resultId: obj.resultId, requestId: obj.requestId, createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : undefined, analyst: obj.analyst && typeof obj.analyst === 'object' ? { name: obj.analyst.name, model: obj.analyst.model } : undefined, lines };
}

/* ------------------------------ Résultat : analyse avant application ------------------------------ */

export type LineState = 'ok' | 'stale' | 'replaces' | 'duplicate' | 'missing' | 'not_analyzable';
export interface LineReview { line: ResultLine; log?: MealConsumptionRecord; state: LineState; reason: string; selectable: boolean; defaultOn: boolean }

export function reviewAnalysisResult(p: ParsedResult): LineReview[] {
  return p.lines.map((line) => {
    const log = getState().nutritionLogs.find((l) => l.id === line.mealRef);
    if (!log) return { line, state: 'missing' as const, reason: 'Repas introuvable sur cet appareil (supprimé ou autre appareil) : ignoré.', selectable: false, defaultOn: false };
    if (!isAnalyzable(log)) return { line, log, state: 'not_analyzable' as const, reason: `Repas « ${CONSUMPTION_LABELS[log.status].toLowerCase()} » : il n’y a rien à estimer.`, selectable: false, defaultOn: false };
    if ((log.analysis?.appliedResults || []).includes(p.resultId!)) return { line, log, state: 'duplicate' as const, reason: 'Ce résultat est déjà appliqué à ce repas : aucun doublon ne sera créé.', selectable: false, defaultOn: false };
    if ((log.revision || 1) !== line.revision) return { line, log, state: 'stale' as const, reason: `Repas modifié depuis la demande (révision ${line.revision} analysée, ${log.revision || 1} actuelle) : l’estimation peut ne plus correspondre. Appliquer seulement si elle reste juste.`, selectable: true, defaultOn: false };
    if (analysisStatus(log) === 'analyzed') return { line, log, state: 'replaces' as const, reason: 'Ce repas est déjà analysé : cocher pour remplacer l’estimation actuelle.', selectable: true, defaultOn: false };
    return { line, log, state: 'ok' as const, reason: line.status === 'needs_info' ? 'Le coach demande des précisions.' : 'Prêt à appliquer.', selectable: true, defaultOn: true };
  });
}

/** Applique les lignes choisies, en une seule transaction. Renvoie les identifiants des repas mis à jour. */
export async function applyAnalysisResult(p: ParsedResult, chosen: string[]): Promise<string[]> {
  if (!p.ok || !p.resultId) throw new Error('Résultat invalide : rien n’a été appliqué.');
  const reviews = reviewAnalysisResult(p).filter((r) => r.selectable && chosen.includes(r.line.mealRef));
  const at = iso();
  const put = reviews.map(({ line, log }) => {
    const l = log!;
    const applied: AppliedAnalysis = JSON.parse(JSON.stringify({
      resultId: p.resultId, requestId: p.requestId, status: line.status, name: line.name, values: line.values, items: line.items.length ? line.items : undefined,
      assumptions: line.assumptions, uncertainty: line.uncertainty, questions: line.questions, basis: line.basis.length ? line.basis : undefined,
      analyst: p.analyst, analyzedRevision: line.revision, createdAt: p.createdAt, appliedAt: at,
    }));
    const analysis: MealAnalysis = { ...(l.analysis || {}), status: line.status, result: applied, appliedResults: [...(l.analysis?.appliedResults || []), p.resultId!] };
    const v = line.values;
    const detail = line.status === 'analyzed'
      ? `Analyse importée${p.analyst?.name ? ` (${p.analyst.name})` : ''} : ${v.kcal ?? '?'} kcal · P ${v.proteinG ?? '?'} g · G ${v.carbsG ?? '?'} g · L ${v.fatG ?? '?'} g${line.uncertainty ? ` · incertitude ${UNCERTAINTY_LABELS[line.uncertainty]}` : ''}`
      : `Le coach demande des précisions (${line.questions.length} question${line.questions.length > 1 ? 's' : ''})`;
    return {
      ...l,
      ownValues: known(v) ? v : l.ownValues,
      pendingAnalysis: line.status === 'analyzed' ? undefined : true,
      analysis,
      revision: (l.revision || 1) + 1,
      changes: [...(l.changes || []), { at, detail }],
      updatedAt: at,
    } as MealConsumptionRecord;
  });
  if (!put.length) throw new Error('Aucune ligne choisie : rien n’a été appliqué.');
  await write([{ store: 'nutritionLogs', put: JSON.parse(JSON.stringify(put)) }]);
  return put.map((x) => x.id);
}

export const statusLabel = (l: MealConsumptionRecord) => { const s = analysisStatus(l); return s ? ANALYSIS_LABELS[s] : ''; };
