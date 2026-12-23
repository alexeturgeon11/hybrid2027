/**
 * Section Nutrition du bilan hebdomadaire (hybrid2027.weeklyReport 1.7, app 1.2.1 ; 1.8, app 1.2.2 : suivi des analyses).
 * 1.12 (app 1.2.8) : date d'importation, version remplacée et menus déjà prévus pour la suite. Croisement par jour : crossReport.ts.
 * Ajout facultatif et rétrocompatible : un bilan 1.6 reste valide ; 1.8 ajoute summary.analysis et meals[].analysis, facultatifs.
 * Distingue objectifs (fournis par le coach), valeurs prévues, valeurs consommées et valeurs inconnues (null, jamais 0).
 */
import type { ISODate, MealConsumptionRecord, NutritionTarget, NutritionValues } from '../types';
import { MEAL_CATEGORY_LABELS } from '../types';
import { getState } from '../db';
import { addDays } from './dates';
import { MACROS, MacroKey, Totals, mealTotals, mealsOn, planForDate, targetFor } from './nutrition';
import { analysisStatus, dayJournal, isAnalyzable, logTotals } from './nutritionLog';

const macroObj = (t: Totals) => Object.fromEntries(MACROS.map((k) => [k, { value: t[k].value, unknownItems: t[k].unknown }])) as Record<MacroKey, { value: number | null; unknownItems: number }>;
const targetObj = (t?: NutritionTarget) => (t ? { kcal: t.kcal ?? null, proteinG: t.proteinG ?? null, carbsG: t.carbsG ?? null, fatG: t.fatG ?? null, fiberG: t.fiberG ?? null } : null);
const values = (v?: NutritionValues) => (v ? { kcal: v.kcal, proteinG: v.proteinG, carbsG: v.carbsG, fatG: v.fatG, fiberG: v.fiberG ?? null, source: v.source } : null);

export const NUTRITION_REPORT_NOTE = 'Nutrition : planned = menu prévu (portions personnelles actuelles) ; consumed = repas réellement documentés seulement. Un repas non renseigné n’est jamais compté comme consommé. null = inconnu (jamais 0) ; unknownItems = nombre d’éléments aux valeurs inconnues dans le total. Les objectifs viennent du coach et ne sont jamais recalculés par l’application. analysis : renseignés = valeurs connues ; analysés = estimés par le coach à partir d’une demande d’analyse ; en attente = à analyser, demande transmise ou précisions demandées (valeurs inconnues, jamais 0) ; estimés = valeurs de source ai_estimate ; coveragePct = part des repas mangés dont les calories sont entièrement connues.';

function daysOf(start: ISODate, end: ISODate): ISODate[] { const out: ISODate[] = []; for (let d = start; d <= end && out.length < 31; d = addDays(d, 1)) out.push(d); return out; }

export function hasNutritionData(start: ISODate, end: ISODate): boolean {
  const s = getState();
  return s.nutritionLogs.some((l) => l.date >= start && l.date <= end) || daysOf(start, end).some((d) => !!planForDate(d));
}

/** Bloc JSON `nutrition` d'une semaine. */
export function nutritionReportJSON(start: ISODate, end: ISODate, today: ISODate) {
  const plans = new Map<string, any>();
  const days = daysOf(start, end).map((date) => {
    const j = dayJournal(date);
    const { plan, day } = mealsOn(date);
    if (plan) plans.set(plan.id, { planId: plan.planId, recordId: plan.id, name: plan.name, version: plan.importSeq, coachVersion: plan.content.version ?? null, startDate: plan.startDate, endDate: plan.endDate, goals: plan.content.goals, targetsSource: plan.content.targets?.source ?? null, isDemo: !!plan.isDemo, importedAt: plan.importedAt, replacesVersion: plan.importSeq > 1 ? plan.importSeq - 1 : null });
    const t = targetFor(plan, day?.profile);
    const c = j.counts;
    const documentable = date <= today;
    return {
      date, planId: plan?.planId ?? null, profile: day?.profile ?? null, training: day?.training ?? null,
      target: targetObj(t.target), targetBasis: t.basis === 'profil' ? 'profile' : t.basis === 'quotidien' ? 'daily' : null,
      planned: plan ? macroObj(j.planned) : null,
      consumed: macroObj(j.consumed),
      meals: { planned: c.planned, documented: c.documented, eatenAsPlanned: c.asPlanned, modified: c.modified, replaced: c.replaced, notEaten: c.notEaten, notLogged: documentable ? c.notLogged : 0, upcoming: documentable ? 0 : c.notLogged, spontaneous: c.spontaneous, pendingAnalysis: c.pendingAnalysis },
      completenessPct: documentable && c.planned ? Math.round((c.documented / c.planned) * 100) : null,
    };
  });
  const logs = getState().nutritionLogs.filter((l) => l.date >= start && l.date <= end).sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
  const meals: any[] = [
    ...logs.map((l) => mealEntry(l)),
    // repas prévus non renseignés (jours passés ou aujourd'hui)
    ...daysOf(start, end).filter((d) => d <= today).flatMap((d) => dayJournal(d).entries.filter((e) => e.kind === 'planned' && !e.log).map((e: any) => ({
      date: d, category: e.meal.category, time: e.meal.time ?? null, name: e.meal.name, origin: 'planned', status: 'not_logged',
      plannedServings: e.meal.personalServings ?? 1, consumedServings: null, planned: macroObj(mealTotals(e.meal)), consumed: null, pendingAnalysis: false, description: null, extras: [],
    }))),
  ].sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
  const docDays = days.filter((d) => d.date <= today);
  const plannedTotal = docDays.reduce((a, d) => a + d.meals.planned, 0);
  const documented = docDays.reduce((a, d) => a + d.meals.documented, 0);
  return {
    note: NUTRITION_REPORT_NOTE,
    menus: [...plans.values()],
    upcomingMenus: getState().nutritionPlans.filter((p) => !p.supersededBy && p.startDate > end).sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 3).map((p) => ({ planId: p.planId, name: p.name, version: p.importSeq, startDate: p.startDate, endDate: p.endDate })),
    summary: {
      daysWithMenu: days.filter((d) => d.planId).length,
      daysWithEntries: days.filter((d) => d.meals.documented + d.meals.spontaneous > 0).length,
      plannedMeals: plannedTotal, documentedMeals: documented,
      eatenAsPlanned: docDays.reduce((a, d) => a + d.meals.eatenAsPlanned, 0), modified: docDays.reduce((a, d) => a + d.meals.modified, 0),
      replaced: docDays.reduce((a, d) => a + d.meals.replaced, 0), notEaten: docDays.reduce((a, d) => a + d.meals.notEaten, 0),
      notLogged: docDays.reduce((a, d) => a + d.meals.notLogged, 0), spontaneous: days.reduce((a, d) => a + d.meals.spontaneous, 0),
      pendingAnalysis: days.reduce((a, d) => a + d.meals.pendingAnalysis, 0),
      completenessPct: plannedTotal ? Math.round((documented / plannedTotal) * 100) : null,
      analysis: analysisSummary(logs),
    },
    days,
    meals,
  };
}

/** Couverture des données nutritionnelles (bilan 1.8). */
function analysisSummary(logs: MealConsumptionRecord[]) {
  const eaten = logs.filter((l) => l.status !== 'not_eaten');
  const st = (s: string) => eaten.filter((l) => analysisStatus(l) === s).length;
  const full = (l: MealConsumptionRecord) => { const t = logTotals(l).kcal; return t.value !== null && t.unknown === 0; };
  const estimated = (l: MealConsumptionRecord) => l.ownValues?.source === 'ai_estimate' || (l.extras || []).some((e) => e.values.source === 'ai_estimate') || (!isAnalyzable(l) && [l.planned?.mealValues, l.planned?.recipePerServing].some((v) => v?.source === 'ai_estimate'));
  return {
    eatenEntries: eaten.length,
    withValues: eaten.filter(full).length,
    analyzed: st('analyzed'),
    pending: st('to_analyze') + st('awaiting') + st('needs_info'),
    toAnalyze: st('to_analyze'), awaiting: st('awaiting'), needsInfo: st('needs_info'),
    estimated: eaten.filter(estimated).length,
    withPhotos: eaten.filter((l) => (l.photoIds || []).length).length,
    coveragePct: eaten.length ? Math.round((eaten.filter(full).length / eaten.length) * 100) : null,
  };
}

function mealEntry(l: MealConsumptionRecord) {
  const p = l.planned;
  return {
    date: l.date, category: l.category, time: l.time ?? null, name: l.status === 'replaced' || l.origin === 'spontaneous' ? l.name : p?.name ?? l.name,
    origin: l.origin, status: l.status, replacedMeal: l.status === 'replaced' ? p?.name ?? null : undefined,
    plannedServings: p?.plannedServings ?? null, consumedServings: l.servings ?? null,
    planned: p ? macroObj(mealTotals({ mealValues: p.mealValues, originalServings: p.originalServings ?? p.plannedServings, personalServings: p.plannedServings, recipePerServing: p.recipePerServing, items: p.items })) : null,
    consumed: macroObj(logTotals(l)), ownValues: values(l.ownValues),
    pendingAnalysis: !!l.pendingAnalysis, description: l.description ?? null,
    extras: (l.extras || []).map((e) => ({ name: e.name, values: values(e.values) })),
    mealRevision: p?.revision ?? null, logRevision: l.revision,
    quantities: l.quantities ?? null,
    analysis: isAnalyzable(l) || l.analysis ? analysisEntry(l) : undefined,
  };
}

function analysisEntry(l: MealConsumptionRecord) {
  const r = l.analysis?.result;
  return {
    status: analysisStatus(l) ?? 'none', photos: (l.photoIds || []).length,
    uncertainty: r?.uncertainty ?? null, assumptions: r?.assumptions ?? [], openQuestions: analysisStatus(l) === 'needs_info' ? r?.questions ?? [] : [],
    source: l.ownValues?.source ?? null, resultId: r?.resultId ?? null,
  };
}

const fmt = (x: { value: number | null; unknownItems: number } | undefined, unit: string) => (!x || x.value === null ? (x?.unknownItems ? '?' : '—') : `${Math.round(x.value)}${unit}${x.unknownItems ? ' + ?' : ''}`);
const STATUS_MD: Record<string, string> = { eaten_as_planned: 'mangé comme prévu', eaten_modified: 'mangé, modifié', replaced: 'remplacé', not_eaten: 'pas mangé', eaten: 'hors menu', not_logged: 'non renseigné' };

/** Section Markdown correspondante. */
export function nutritionReportMarkdown(start: ISODate, end: ISODate, today: ISODate): string[] {
  const n = nutritionReportJSON(start, end, today);
  const s = n.summary;
  const L: string[] = ['', '## Nutrition', '', `> ${NUTRITION_REPORT_NOTE}`, ''];
  if (n.menus.length) L.push(`Menus : ${n.menus.map((m: any) => `« ${m.name} » (v${m.version}, ${m.startDate} → ${m.endDate}${m.replacesVersion ? `, remplace la v${m.replacesVersion}` : ''})`).join(' ; ')}`);
  if (n.upcomingMenus.length) L.push(`Menus déjà importés pour la suite : ${n.upcomingMenus.map((m) => `« ${m.name} » (${m.startDate} → ${m.endDate})`).join(' ; ')}`);
  const an = s.analysis;
  L.push(`Repas prévus : ${s.plannedMeals} · documentés : ${s.documentedMeals}${s.completenessPct !== null ? ` (${s.completenessPct} %)` : ''} · comme prévu ${s.eatenAsPlanned}, modifiés ${s.modified}, remplacés ${s.replaced}, pas mangés ${s.notEaten}, non renseignés ${s.notLogged} · hors menu ${s.spontaneous} · à analyser ${s.pendingAnalysis}`);
  L.push(`Données nutritionnelles : ${an.withValues}/${an.eatenEntries} repas mangés aux calories connues${an.coveragePct !== null ? ` (${an.coveragePct} %)` : ''} · analysés par le coach ${an.analyzed} · en attente ${an.pending} (à analyser ${an.toAnalyze}, demande transmise ${an.awaiting}, à préciser ${an.needsInfo}) · valeurs estimées ${an.estimated}`, '');
  L.push('| Jour | Profil | Objectif kcal | Prévu kcal | Consommé kcal | Prot. prévu / consommé (g) | Gluc. | Lip. | Documentés |', '|---|---|---|---|---|---|---|---|---|');
  for (const d of n.days) {
    if (!d.planId && !d.meals.documented && !d.meals.spontaneous) continue;
    L.push(`| ${d.date} | ${d.profile ?? '—'} | ${d.target?.kcal ?? '—'} | ${fmt(d.planned?.kcal, '')} | ${fmt(d.consumed.kcal, '')} | ${fmt(d.planned?.proteinG, '')} / ${fmt(d.consumed.proteinG, '')} | ${fmt(d.planned?.carbsG, '')} / ${fmt(d.consumed.carbsG, '')} | ${fmt(d.planned?.fatG, '')} / ${fmt(d.consumed.fatG, '')} | ${d.date > today ? 'à venir' : `${d.meals.documented}/${d.meals.planned}${d.meals.spontaneous ? ` + ${d.meals.spontaneous} hors menu` : ''}`} |`);
  }
  const notable = n.meals.filter((m: any) => m.status !== 'eaten_as_planned');
  if (notable.length) {
    L.push('', 'Repas à signaler :');
    for (const m of notable) L.push(`- ${m.date}${m.time ? ` ${m.time}` : ''} · ${MEAL_CATEGORY_LABELS[m.category as keyof typeof MEAL_CATEGORY_LABELS] ?? m.category} · ${m.name} — ${STATUS_MD[m.status]}${m.replacedMeal ? ` (au lieu de « ${m.replacedMeal} »)` : ''}${m.consumedServings !== null && m.plannedServings !== null && m.consumedServings !== m.plannedServings ? ` · portion ${m.consumedServings} (prévu ${m.plannedServings})` : ''}${m.extras.length ? ` · + ${m.extras.map((e: any) => e.name).join(', ')}` : ''}${m.pendingAnalysis ? ` · ${m.analysis?.status === 'awaiting' ? 'ANALYSE EN ATTENTE' : m.analysis?.status === 'needs_info' ? 'À PRÉCISER' : 'À ANALYSER'}` : m.analysis?.status === 'analyzed' ? ` · analysé${m.analysis.uncertainty ? ` (incertitude ${m.analysis.uncertainty})` : ''}` : ''}${m.description ? ` — « ${m.description} »` : ''}`);
  }
  return L;
}
