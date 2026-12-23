/**
 * Export du bilan hebdomadaire pour un coach IA externe :
 *  - Markdown lisible (copiable dans ChatGPT)
 *  - JSON structuré et versionné (hybrid2027.weeklyReport v1.0)
 * Aucune donnée n'est transmise automatiquement : l'utilisatrice copie,
 * télécharge ou partage elle-même.
 */
import type { ProgramVersion, Session, SessionLog, WeeklyReviewRecord, Week } from '../types';
import { BLOCK_FORMAT_LABELS, STATUS_LABELS } from '../types';
import { getState } from '../db';
import { defById } from './wellness';
import { dueSlots, frequencyLabel, paramsText, proLabel, restrictionActiveOn, versionOn, versionsOf as rxVersions } from './care';
import type { CareVisit, RehabPrescription, TrainingRestriction } from '../types';
import { BODY_REGIONS_VERSION, episodes, firstWithIntensity, lastWithIntensity, observationsOf, regionById, regionLabel as regionLabelOf, trend } from './body';
import { RECOVERY_CATEGORY_LABELS, RESTRICTION_ACTIVITY_LABELS, SYMPTOM_MOMENT_LABELS, SYMPTOM_TRIGGER_LABELS } from '../types';
import type { RestrictionActivityType } from '../types';
import type { SymptomMoment, SymptomTrigger } from '../types';
import { formatPace, formatShort, mondayOf, addDays, todayISO } from './dates';
import { allWeeks, versionsOf } from './program';
import type { Indicator } from './recovery';
import { LEVEL_LABEL } from './recovery';
import { CATEGORY_LABEL as READINESS_CATEGORY_LABEL, CONFIDENCE_LABEL as READINESS_CONFIDENCE_LABEL, DIMENSIONS, MIN_BASELINE_OBS, MIN_COVERAGE, READINESS_VERSION, computeReadiness, isRealized, personalRef, readinessOn, sessionLoad, toSnapshot as readinessToSnapshot } from './readiness';
import { firstLogDate, runKm as runKmOf } from './insights';
import { cycleEstimate } from './wellness';
import type { Num, WeekMetrics } from './review';
import { CONSUMED_KEYS, CROSS_DAY_NOTE, CROSS_NUTRITION_NOTE, CROSS_WATER_NOTE, JOINT_COACH_NOTE, crossMarkdown, dayTypes, nutritionDay, usable, waterDay, weekHydration, weekNutrition } from './crossReport';
import { hasNutritionData, nutritionReportJSON, nutritionReportMarkdown } from './nutritionReport';
import { INTAKE_COACH_NOTE, hasHydrationData, hasSupplementData, hydrationReportJSON, hydrationReportMarkdown, supplementsReportJSON, supplementsReportMarkdown } from './intakeReport';
import { WEIGHT_COACH_NOTE, hasWeighInData, historicalMeasures, weeklyWeightReportJSON, weeklyWeightReportMarkdown } from './weight';

export const REPORT_FORMAT = 'hybrid2027.weeklyReport';
export const REPORT_SCHEMA_VERSION = '1.12'; // 1.12 (app 1.2.8) : nutrition et hydratation par jour dans crossAnalysis.daily et summaries, crossAnalysis.dayTypes, comparison[].nutrition et .hydration, programChanges, dates d’importation des menus, expectedResponse.nutrition (ajouts facultatifs) ; 1.11 (app 1.2.7) : section facultative weeklyWeight (dates et poids, décochée par défaut), modules.wellness.weeklyWeight ; bodyComposition limité aux données historiques ; 1.10 (app 1.2.6 ; texte, vient après 1.9) : sections facultatives hydration et supplements, modules.nutrition.hydration et .supplements ; 1.9 (app 1.2.3-rc.4) : bilan sans programme (program et champs d'adhérence à null, week.basis = calendar), modules (état de Training, Wellness, Nutrition), notApplicable ; // 1.8 (app 1.2.2) : nutrition.summary.analysis et nutrition.meals[].analysis (couverture et suivi des analyses), facultatifs ; 1.7 (app 1.2.1) : section facultative nutrition (objectifs, prévu, consommé, couverture) ; // 1.6 (app 1.1.5) : entraînements supplémentaires (additionalSessions, summary.additional, summary.totals) — ajouts rétrocompatibles ; // 1.5 (app 1.1.4) : readiness, summaries, crossAnalysis ; // 1.1 : ajouts rétrocompatibles (plaisir, durées renseignées, exercices passés)

export const COACH_INSTRUCTION = 'Analyse les résultats de cette semaine en tenant compte des objectifs du programme, de la récupération, des douleurs, des performances et des tendances historiques. Identifie les éléments à maintenir, augmenter, réduire ou remplacer. Pose uniquement les questions réellement nécessaires. Propose ensuite une programmation ajustée pour la semaine suivante dans le format JSON compatible avec HYBRID 2027. Explique brièvement les raisons de chaque modification.';

export const EXTRA_NOTE = 'Les entraînements supplémentaires (additionalSessions) ont été ajoutés spontanément, hors prescription : ils comptent dans la charge, les volumes et la récupération, mais pas dans l’adhérence au programme.';
export const NUTRITION_COACH_NOTE = 'La section nutrition décrit le menu prévu et les repas réellement documentés (contexte d’énergie et de récupération) ; un repas non renseigné n’est pas un repas manqué. Ne propose pas de restriction ni de compensation calorique ; un nouveau menu ou un menu ajusté se transmet au format hybrid2027.nutritionPlan, dans un bloc de code JSON distinct de celui du programme. Les repas en attente d’analyse ont des valeurs inconnues (null, jamais 0) : leur estimation passe par une demande hybrid2027.foodAnalysisRequest et une réponse hybrid2027.foodAnalysisResult, jamais par le bilan.';
export const NO_PROGRAM_COACH_INSTRUCTION = 'Aucun programme d’entraînement actif cette semaine : il n’y a ni séance prescrite ni adhérence (champs à null, listés dans notApplicable ; aucun programme fictif). Analyse les modules présents (modules : Training, Wellness, Nutrition), les entraînements spontanés (additionalSessions : charge, volumes, récupération), la récupération, les douleurs et les tendances. Un module sans donnée n’est pas un échec. Pose uniquement les questions réellement nécessaires. Si un programme est souhaité, propose-le au format hybrid2027.program ; un menu se transmet au format hybrid2027.nutritionPlan.';
const withNutrition = (m: WeekMetrics, o: ExportOptions) => !!o.nutrition && hasNutritionData(m.start, m.end);
const withHydration = (m: WeekMetrics, o: ExportOptions) => !!o.hydration && hasHydrationData(m.start, m.end);
const withSupplements = (m: WeekMetrics, o: ExportOptions) => !!o.supplements && hasSupplementData(m.start, m.end);
const withWeight = (m: WeekMetrics, o: ExportOptions) => !!o.weeklyWeight && hasWeighInData(m.end);
/** Export détaillé des anciennes mesures : distinct du poids hebdomadaire, jamais coché par défaut. Les pesées n'y figurent pas. */
const historicalBody = (m: WeekMetrics) => historicalMeasures().filter((b) => b.date >= addDays(m.end, -90)).reverse();
function bodyMarkdown(m: WeekMetrics, o: ExportOptions): string[] {
  const out = withWeight(m, o) ? weeklyWeightReportMarkdown(m.end) : [];
  const bc = o.bodyComp ? historicalBody(m) : [];
  if (bc.length) {
    const first = bc[0], last = bc[bc.length - 1];
    out.push('', '## Composition corporelle, données historiques (estimations par impédancemétrie, non cliniques)', '', `- ${first.date} → ${last.date} : poids ${first.weightKg ?? '—'} → ${last.weightKg ?? '—'} kg, masse grasse ${first.bodyFatPct ?? '—'} → ${last.bodyFatPct ?? '—'} %, masse musculaire ${first.muscleMassKg ?? '—'} → ${last.muscleMassKg ?? '—'} kg`);
  }
  return out;
}
/** Sections Markdown Nutrition, Hydratation et Suppléments (bilan avec ou sans programme). */
const intakeMarkdown = (m: WeekMetrics, o: ExportOptions) => [...(withHydration(m, o) ? hydrationReportMarkdown(m.start, m.end, todayISO()) : []), ...(withSupplements(m, o) ? supplementsReportMarkdown(m.start, m.end, todayISO()) : [])];
const coachText = (m: WeekMetrics, o?: ExportOptions) => [m.basis === 'calendar' ? NO_PROGRAM_COACH_INSTRUCTION : COACH_INSTRUCTION, m.extra.rows.length && m.basis === 'program' ? EXTRA_NOTE : '', JOINT_COACH_NOTE, o && withNutrition(m, o) ? NUTRITION_COACH_NOTE : '', o && (withHydration(m, o) || withSupplements(m, o)) ? INTAKE_COACH_NOTE : '', o && (withWeight(m, o) || o.bodyComp) ? WEIGHT_COACH_NOTE : ''].filter(Boolean).join(' ');

/** Options sans objet quand il n'y a pas de programme (rien de prescrit, aucune semaine suivante, aucun ajustement attendu). */
export const PROGRAM_ONLY_OPTIONS = ['plan', 'nextWeek', 'responseFormat'] as const;

/** Bilan 1.9 : chemins JSON sans objet en l'absence de programme (valeur null, jamais 0). */
export const NOT_APPLICABLE_WITHOUT_PROGRAM = [
  'program', 'week.number', 'week.id', 'week.phase', 'week.isDeload', 'summary.planned', 'summary.completed', 'summary.modified', 'summary.skipped', 'summary.missed',
  'summary.inProgress', 'summary.upcoming', 'summary.tonnageKg', 'summary.setsDone', 'summary.runKm', 'summary.ergKm', 'summary.totalDurationMin',
  'summary.durationKnownSessions', 'summary.finishedSessions', 'summary.avgTargetRPE', 'summary.avgActualRPE', 'summary.rpeGap',
  'summary.totals.realizedProgrammed', 'summary.totals.adherencePct', 'modifications', 'plannedSessions', 'results', 'nextWeek', 'expectedResponse',
] as const;

/** Bilan 1.9 : état de chaque module pour la semaine (« data » = au moins une donnée, « noData » = rien d'enregistré, « excluded » = non coché à l'export). */
export function modulesBlock(m: WeekMetrics, o: ExportOptions) {
  const s = getState();
  const programmedLogs = m.sessions.filter((r) => r.log).length;
  const trainingData = m.sessions.length > 0 || m.extra.rows.length > 0;
  const careCount = s.careVisits.filter((v) => v.date >= m.start && v.date <= m.end).length;
  const activities = s.recoveryLogs.filter((l) => l.date >= m.start && l.date <= m.end).length;
  const wellnessData = m.recoveryDays > 0 || m.checkins > 0 || m.pains.length > 0 || activities > 0 || careCount > 0;
  const mealsLogged = s.nutritionLogs.filter((l) => l.date >= m.start && l.date <= m.end).length;
  const nutritionData = hasNutritionData(m.start, m.end);
  const menu = nutritionData && s.nutritionPlans.some((p) => p.startDate <= m.end && (p.endDate || p.startDate) >= m.start);
  const st = (included: boolean, data: boolean) => (!included ? 'excluded' : data ? 'data' : 'noData');
  return {
    training: { status: st(o.results || o.plan, trainingData), program: m.basis === 'program' ? 'active' : 'none', programmedSessions: m.basis === 'program' ? m.sessions.length : null, programmedLogged: m.basis === 'program' ? programmedLogs : null, spontaneousSessions: m.extra.rows.length },
    wellness: { status: st(o.recovery || o.dailyCheckins || o.recoveryActivities || o.bodyMap || o.careVisits, wellnessData), daysLogged: m.recoveryDays, sessionCheckins: m.checkins, recoveryActivities: activities, careVisits: careCount, weeklyWeight: { status: st(o.weeklyWeight, hasWeighInData(m.end)) } }, // weeklyWeight : 1.11
    nutrition: {
      status: st(o.nutrition, nutritionData), menu, mealsLogged, // menus et repas seulement
      hydration: { status: st(o.hydration, hasHydrationData(m.start, m.end)) }, supplements: { status: st(o.supplements, hasSupplementData(m.start, m.end)) }, // 1.10
    },
  };
}

export interface ExportOptions {
  plan: boolean; results: boolean; recovery: boolean; comparison: boolean; progression: boolean;
  questions: boolean; comments: boolean; nextWeek: boolean; responseFormat: boolean;
  bodyComp: boolean; cycle: boolean; references: boolean; sensitiveReferences: boolean;
  dailyCheckins: boolean; recoveryActivities: boolean; // v1.1.1
  bodyMap: boolean; // v1.1.2
  careVisits: boolean; rehab: boolean; restrictions: boolean; // v1.1.3
  readiness: boolean; crossData: boolean; // v1.1.4
  nutrition: boolean; // v1.2.1 (bilan 1.7)
  hydration: boolean; supplements: boolean; // v1.2.6 (bilan 1.10)
  weeklyWeight: boolean; // v1.2.7 (bilan 1.11)
}

export const DEFAULT_EXPORT: ExportOptions = {
  plan: true, results: true, recovery: true, comparison: true, progression: true, questions: true, comments: true,
  nextWeek: true, responseFormat: true, bodyComp: false, cycle: false, references: false, sensitiveReferences: false,
  dailyCheckins: true, recoveryActivities: true, bodyMap: true, careVisits: true, rehab: true, restrictions: true, readiness: true, crossData: true, nutrition: true, hydration: true, supplements: true, weeklyWeight: false,
};

export const EXPORT_LABELS: Record<keyof ExportOptions, string> = {
  plan: 'Programmation prévue', results: 'Résultats réels', recovery: 'Indicateurs Wellness de la semaine (moyennes, douleurs, signaux de vigilance)',
  comparison: 'Comparaison semaines précédentes', progression: 'Progression charges & course',
  questions: 'Questions & réponses', comments: 'Commentaires', nextWeek: 'Programmation semaine suivante',
  responseFormat: 'Format de réponse attendu (JSON)', weeklyWeight: 'Poids hebdomadaire',
  cycle: 'Cycle menstruel (sensible)', references: 'Références non sensibles (tests, compétitions)',
  sensitiveReferences: 'Données médicales sensibles',
  dailyCheckins: 'Check-ins quotidiens (Wellness)', recoveryActivities: 'Activités de récupération', bodyMap: 'Carte corporelle (douleurs, tensions…)',
  careVisits: 'Consultations professionnelles', rehab: 'Réhabilitation (prescriptions et réalisations)', restrictions: 'Restrictions d’entraînement',
  readiness: 'Readiness, références personnelles et résumés 7/28 jours', crossData: 'Données quotidiennes pour analyses croisées (28 jours)',
  nutrition: 'Nutrition (objectifs, repas prévus et consommés)',
  hydration: 'Hydratation (eau notée par jour)', supplements: 'Suppléments (prises confirmées, nom et quantité)',
  bodyComp: 'Données corporelles historiques (anciennes mesures détaillées)',
};

const v = (x: Num | undefined, unit = '', digits = 1): string => (x === null || x === undefined ? 'non renseigné' : `${Number.isInteger(x) ? x : x.toFixed(digits)}${unit}`);

/** Date locale d'un horodatage ISO (l'app raisonne toujours en dates locales). */
const localDay = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? iso.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* Bilan 1.12 : apports et eau dans la comparaison des semaines, toujours avec leur couverture */
const intakeWeek = (w: WeekMetrics, o: ExportOptions) => ({ ...(o.nutrition ? { nutrition: weekNutrition(w.start, w.end, todayISO()) } : {}), ...(o.hydration ? { hydration: weekHydration(w.start, w.end, todayISO()) } : {}) });
const nutHead = (o: ExportOptions) => `${o.nutrition ? ' kcal/jour (j. complets) | Protéines (g) |' : ''}${o.hydration ? ' Eau (ml, j. notés) |' : ''}`;
const nutSep = (o: ExportOptions) => `${o.nutrition ? '---|---|' : ''}${o.hydration ? '---|' : ''}`;
const nutCells = (w: WeekMetrics, o: ExportOptions) => { const x: any = intakeWeek(w, o); const r = (y: number | null) => (y === null ? '—' : String(Math.round(y))); return `${x.nutrition ? ` ${r(x.nutrition.avgKcal)} (${x.nutrition.completeDays} j) | ${r(x.nutrition.avgProteinG)} |` : ''}${x.hydration ? ` ${r(x.hydration.avgMl)} (${x.hydration.daysDocumented} j) |` : ''}`; };
const nutLegend = (o: ExportOptions) => (o.nutrition || o.hydration ? ['', '_Entre parenthèses : nombre de jours dans la moyenne. Les journées partielles ou non renseignées en sont exclues ; peu de jours = tendance incertaine._'] : []);

export interface ReportInput {
  /** null = aucun programme actif (bilan 1.9, semaine civile) */
  version: ProgramVersion | null; metrics: WeekMetrics; prev: WeekMetrics[]; indicator: Indicator;
  review: WeeklyReviewRecord; options: ExportOptions;
}

function setPlanText(s: Session['blocks'][number]['exercises'][number]['sets'][number]): string {
  const parts: string[] = [];
  if (s.reps !== undefined) parts.push(`${s.reps} reps`);
  if (s.load !== undefined) parts.push(`${s.load} kg`);
  else if (s.loadText) parts.push(s.loadText);
  if (s.distanceM) parts.push(`${s.distanceM} m`);
  if (s.durationSec) parts.push(`${Math.round(s.durationSec)} s`);
  if (s.pace) parts.push(`allure ${s.pace}`);
  if (s.targetHR) parts.push(`FC ${s.targetHR}`);
  if (s.targetRPE) parts.push(`RPE ${s.targetRPE}`);
  if (s.restSec) parts.push(`repos ${s.restSec} s`);
  return parts.join(', ');
}

export function sessionToMarkdown(s: Session): string {
  const out: string[] = [];
  out.push(`#### ${s.date ? formatShort(s.date) + ' — ' : ''}${s.name}${s.type ? ` (${s.type})` : ''}  \`id: ${s.id}\``);
  const meta = [s.objective && `Objectif : ${s.objective}`, s.estimatedDurationMin && `Durée : ${s.estimatedDurationMin} min`, s.targetRPE && `RPE cible : ${s.targetRPE}`].filter(Boolean);
  if (meta.length) out.push(meta.join(' · '));
  if (s.warmup?.length) out.push(`- Échauffement : ${s.warmup.join(' ; ')}`);
  for (const b of s.blocks) {
    const bm = [BLOCK_FORMAT_LABELS[b.format], b.durationMin && `${b.durationMin} min`, b.rounds && `${b.rounds} rounds`, b.timeCapMin && `cap ${b.timeCapMin} min`].filter(Boolean).join(', ');
    out.push(`- **${b.name}** (${bm})${b.instructions ? ` — ${b.instructions}` : ''}`);
    for (const e of b.exercises) {
      const uniform = e.sets.every((x) => setPlanText(x) === setPlanText(e.sets[0]));
      const detail = uniform ? `${e.sets.length} × ${setPlanText(e.sets[0]) || '—'}` : e.sets.map((x, i) => `S${i + 1} ${setPlanText(x)}`).join(' | ');
      out.push(`  - ${e.name} \`${e.id}\` : ${detail}${e.tempo ? `, tempo ${e.tempo}` : ''}${e.notes ? ` — ${e.notes}` : ''}`);
    }
  }
  if (s.cooldown?.length) out.push(`- Retour au calme : ${s.cooldown.join(' ; ')}`);
  return out.join('\n');
}

function resultsToMarkdown(m: WeekMetrics): string {
  const out: string[] = [];
  for (const r of m.sessions) {
    const st = r.status === 'missed' ? 'Non réalisée' : STATUS_LABELS[r.status];
    out.push(`#### ${r.plannedDate ? formatShort(r.plannedDate) + ' — ' : ''}${r.name} : **${st}**`);
    const log = r.log;
    if (!log) continue;
    if (log.status === 'skipped') { out.push(`Raison : ${log.skipReason || 'non précisée'}`); continue; }
    logBodyMarkdown(log, out);
  }
  return out.join('\n');
}

function logBodyMarkdown(log: SessionLog, out: string[]) {
  if (log.checkin && !log.checkin.skipped) {
    const c = log.checkin;
    out.push(`- Check-in : énergie physique ${c.physicalEnergy ?? '—'}/5, mentale ${c.mentalEnergy ?? '—'}/5, sommeil ${c.sleepQuality ?? '—'}/5, récup. musculaire ${c.muscleRecovery ?? '—'}/5, motivation ${c.motivation ?? '—'}/5, douleur : ${c.pain ? `oui (${c.painReport?.location || '?'} ${c.painReport?.intensity ?? '?'}/10${c.painReport?.comment ? ` — ${c.painReport.comment}` : ''})` : 'non'}`);
  } else out.push('- Check-in : non renseigné');
  for (const e of log.exercises) {
    const done = e.sets.filter((s) => s.done);
    const sets = e.sets.map((s) => {
      if (!s.done) return '✗';
      const p: string[] = [];
      if (s.reps !== undefined) p.push(`${s.reps}`);
      if (s.load !== undefined) p.push(`@${s.load}kg`);
      if (s.distanceM) p.push(`${s.distanceM}m`);
      if (s.durationSec) p.push(`${Math.floor(s.durationSec / 60)}:${String(Math.round(s.durationSec % 60)).padStart(2, '0')}`);
      if (s.rpe) p.push(`RPE${s.rpe}`);
      return p.join(' ') || '✓';
    }).join(' | ');
    if (e.skipped) { out.push(`- ${e.plannedName} : passé${e.note ? ` — ${e.note}` : ''}`); continue; }
    out.push(`- ${e.replaced ? `~~${e.plannedName}~~ → ${e.actualName}` : e.actualName} : ${done.length}/${e.sets.length} séries [${sets}]${e.rpe ? ` RPE ${e.rpe}` : ''}${e.note ? ` — ${e.note}` : ''}`);
  }
  for (const b of log.blocks) if (b.score) {
    const pb = log.plannedSnapshot.blocks.find((x) => x.id === b.blockId);
    out.push(`- Score ${pb?.name || b.blockId} : ${b.score}`);
  }
  const p = log.post;
  const extra = log.kind === 'extra';
  if (p) out.push(`- Après (réalisée le ${log.date}) : RPE ${p.rpe ?? '—'}/10${extra ? '' : ` (prévu ${log.plannedSnapshot.targetRPE ?? '—'})`}, énergie ${p.energyAfter ?? '—'}/5, plaisir ${p.enjoyment ?? '—'}/5, douleur ${p.pain ?? '—'}/10${p.painLocation ? ` (${p.painLocation})` : ''}, durée ${p.durationMin !== undefined ? `${p.durationMin} min` : 'non renseignée'}${p.avgHR ? `, FC moy ${p.avgHR}` : ''}${p.maxHR ? `, FC max ${p.maxHR}` : ''}${p.muscleFeel?.length ? `, sensations : ${p.muscleFeel.join(', ')}` : ''}${p.comment ? `\n  - Commentaire : ${p.comment}` : ''}`);
  else if (log.status === 'in_progress') out.push('- Séance commencée mais non terminée');
}

/** RC4 — entraînements supplémentaires (non prescrits, hors adhérence). */
function extrasToMarkdown(m: WeekMetrics): string {
  const out: string[] = [];
  for (const r of m.extra.rows) {
    out.push(`#### ${formatShort(r.date)} — ${r.name} (${r.activityLabel}) : **supplémentaire${r.status === 'in_progress' && !r.log.post ? ', en cours' : ''}**`);
    logBodyMarkdown(r.log, out);
  }
  return out.join('\n');
}

export function weekTotalsLine(m: WeekMetrics): string {
  const t = m.totals;
  return `${t.realizedProgrammed}/${m.planned} séance(s) programmée(s) réalisée(s) · +${t.realizedExtra} séance(s) supplémentaire(s) · ${t.realizedTotal} entraînement(s) réalisé(s) au total · adhérence au programme ${t.adherencePct !== null ? `${t.adherencePct} %` : '—'} (supplémentaires exclues)`;
}

/** RC4 — bloc JSON d'un entraînement supplémentaire (même forme que `results[]`, + champs propres). */
function extraResultJSON(r: WeekMetrics['extra']['rows'][number]) {
  const l = r.log; const strip = (x: any) => JSON.parse(JSON.stringify(x));
  return {
    sessionId: l.sessionId, kind: 'extra', name: r.name, activityType: r.activityType, activityLabel: r.activityLabel,
    date: l.date, status: l.status, entryMode: l.entryMode ?? null,
    duplicatedFrom: l.duplicatedFrom ? strip(l.duplicatedFrom) : null,
    context: l.context ? strip(l.context) : null,
    load: r.load,
    checkin: l.checkin ? strip(l.checkin) : null, post: l.post ? strip(l.post) : null,
    plannedDefinition: l.plannedSnapshot.blocks.length ? strip({ ...l.plannedSnapshot, id: undefined }) : null,
    exercises: l.exercises.map((e) => ({ exerciseId: e.exerciseId, plannedName: e.plannedName, actualName: e.actualName, replaced: !!e.replaced, skipped: !!e.skipped, replaceReason: e.replaceReason ?? null, rpe: e.rpe ?? null, note: e.note ?? null, sets: strip(e.sets) })),
    blockScores: l.blocks.filter((b) => b.score || b.note).map((b) => strip(b)),
  };
}

function nextWeekOf(version: ProgramVersion, n: number): (Week & { phaseName: string }) | undefined {
  return allWeeks(version.content).find((w) => w.number === n + 1);
}

/** Versions du programme créées pendant la semaine (mêmes bornes que « modifications »), avec les raisons fournies : le coach retrouve ce qu'il avait proposé. */
function programChanges(version: ProgramVersion, m: WeekMetrics) {
  return versionsOf(version.programId).filter((x) => { const d = localDay(x.createdAt); return x.version > 1 && d >= addDays(m.start, -1) && d <= addDays(m.end, 1); }).sort((a, b) => a.version - b.version)
    .map((x) => ({ version: x.version, date: localDay(x.createdAt), source: x.source, summary: x.reason ?? null, changes: (x.changeLog || []).map((c) => ({ target: c.target ?? null, change: c.change, reason: c.reason ?? null })) }));
}

function modificationsDuring(version: ProgramVersion, m: WeekMetrics, review: WeeklyReviewRecord): string[] {
  const out: string[] = [];
  for (const ver of versionsOf(version.programId)) {
    const d = localDay(ver.createdAt);
    if (d >= addDays(m.start, -1) && d <= addDays(m.end, 1) && ver.version > 1) out.push(`Version ${ver.version} du programme (${ver.source}) le ${d}${ver.reason ? ` : ${ver.reason}` : ''}`);
  }
  for (const r of m.sessions) r.log?.exercises.forEach((e) => { if (e.replaced) out.push(`${r.name} : ${e.plannedName} remplacé par ${e.actualName}${e.replaceReason ? ` (${e.replaceReason})` : ''}`); });
  if (review.modificationsNote) out.push(review.modificationsNote);
  return out;
}


/* ------------------------------ Wellness (v1.1.1) ------------------------------ */

const CYCLE_KEYS = ['cycleDay', 'pmsSymptoms', 'periodStart', 'flow', 'cyclePhase', 'cycleOtherSymptoms'] as const;

function dailyEntries(m: WeekMetrics, o: ExportOptions) {
  return getState().recovery.filter((r) => r.date >= m.start && r.date <= m.end).sort((a, b) => a.date.localeCompare(b.date)).map((r) => {
    const x: any = { ...r }; delete x.isDemo; delete x.updatedAt;
    if (!o.cycle) CYCLE_KEYS.forEach((k) => delete x[k]);
    return x;
  });
}

export function recoveryActivitiesBlock(m: WeekMetrics, o: ExportOptions) {
  const logs = getState().recoveryLogs.filter((l) => l.date >= m.start && l.date <= m.end).sort((a, b) => (a.date + a.createdAt).localeCompare(b.date + b.createdAt));
  const by = new Map<string, typeof logs>();
  logs.forEach((l) => by.set(l.activityId, [...(by.get(l.activityId) || []), l]));
  return {
    period: { start: m.start, end: m.end },
    totalOccurrences: logs.length,
    byActivity: Array.from(by.entries()).map(([id, list]) => {
      const d = defById(id); const durs = list.map((l) => l.durationMin).filter((x): x is number => typeof x === 'number');
      return { activityId: id, name: d.name, category: d.category, archived: !!d.archived, count: list.length, daysCount: new Set(list.map((l) => l.date)).size, durationKnownCount: durs.length, totalDurationMin: durs.length ? durs.reduce((a, b) => a + b, 0) : null };
    }).sort((a, b) => b.count - a.count),
    occurrences: logs.map((l) => {
      const d = defById(l.activityId);
      const noteAllowed = d.category !== 'professional' || o.sensitiveReferences;
      return { id: l.id, activityId: l.activityId, name: d.name, category: d.category, date: l.date, durationMin: l.durationMin ?? null, temperatureC: l.temperatureC ?? null, intensity: l.intensity ?? null, program: l.program ?? null, bodyRegions: l.bodyRegions ?? [], regionIds: l.regionIds ?? [], careVisitId: o.careVisits ? (l.appointmentId ?? null) : null, note: noteAllowed ? (l.note ?? null) : null };
    }),
  };
}

function wellnessMarkdown(m: WeekMetrics, o: ExportOptions): string[] {
  const L: string[] = [];
  if (o.dailyCheckins) {
    const rows = dailyEntries(m, o);
    L.push('', '## Check-ins quotidiens (Wellness)', '');
    if (!rows.length) L.push('Aucun check-in quotidien cette semaine.');
    for (const r of rows) {
      const h = typeof r.sleepHours === 'number' ? `${Math.floor(r.sleepHours)} h ${String(Math.round((r.sleepHours % 1) * 60)).padStart(2, '0')}` : null;
      const parts = [h && `sommeil ${h}`, r.sleepQuality && `qualité sommeil ${r.sleepQuality}/5`, r.wakeEnergy && `énergie réveil ${r.wakeEnergy}/5`, r.fatigueMorning && `fatigue matin ${r.fatigueMorning}/5`, r.muscleFatigue && `fatigue musculaire ${r.muscleFatigue}/5`, typeof r.wakePain === 'number' && `douleur réveil ${r.wakePain}/10`, r.motivation && `motivation ${r.motivation}/5`, r.hrv && `HRV ${r.hrv} ms`, r.restingHR && `FC repos ${r.restingHR}`,
        r.physicalEnergy && `énergie ${r.physicalEnergy}/5`, r.stress && `stress ${r.stress}/5`, r.mentalLoad && `charge mentale ${r.mentalLoad}/5`, r.mood && `humeur ${r.mood}/5`, r.muscleTension && `tensions ${r.muscleTension}/5`, r.fatigueEvening && `fatigue soir ${r.fatigueEvening}/5`,
        o.cycle && r.cycleDay && `cycle J${r.cycleDay}`, o.cycle && r.periodStart && 'début des règles', o.cycle && r.cyclePhase && `phase ${r.cyclePhase} (indiquée)`, o.cycle && r.flow && `flux ${r.flow}`, o.cycle && r.pmsSymptoms?.length && `symptômes ${r.pmsSymptoms.join(', ')}`].filter(Boolean);
      L.push(`- ${r.date} : ${parts.join(' · ') || 'saisie partielle'}${r.note ? ` — « ${r.note} »` : ''}`);
    }
    L.push('', '_Valeurs absentes = non renseignées (jamais 0). Échelles : fatigue, stress, charge mentale, tensions 5 = élevé ; énergie, humeur, sommeil, motivation 5 = excellent._');
  }
  if (o.recoveryActivities) {
    const b = recoveryActivitiesBlock(m, o);
    L.push('', '## Activités de récupération', '');
    if (!b.totalOccurrences) L.push('Aucune activité de récupération enregistrée.');
    b.byActivity.forEach((a) => L.push(`- ${a.name} (${RECOVERY_CATEGORY_LABELS[a.category]}) : ${a.count} fois sur ${a.daysCount} jour(s)${a.totalDurationMin !== null ? ` · ${a.totalDurationMin} min (durée renseignée ${a.durationKnownCount}/${a.count})` : ' · durée non renseignée'}`));
  }
  return L;
}


/* ------------------------------ Carte corporelle (v1.1.2) ------------------------------ */

/** Douleurs exportables : celles de la carte corporelle sont retirées si l'option est décochée (aucune fuite indirecte). */
const exportPains = (m: WeekMetrics, o: ExportOptions) => (o.bodyMap ? m.pains : m.pains.filter((p) => !p.bodyMap)).map(({ bodyMap, ...p }) => p);
/** Questions : sans la carte corporelle, la question « douleur » ne cite plus de région. */
function exportQuestions(review: WeeklyReviewRecord, m: WeekMetrics, o: ExportOptions) {
  return review.questions.map((q) => {
    if (o.bodyMap || q.id !== 'pain' || !m.pains.some((p) => p.bodyMap)) return q;
    const n = exportPains(m, o).length;
    return { ...q, why: n ? `${n} douleur(s) enregistrée(s) cette semaine.` : 'Douleur(s) enregistrée(s) cette semaine.', text: 'Une douleur a été enregistrée. Est-elle toujours présente ?' };
  });
}

export function bodyMapBlock(m: WeekMetrics, o: ExportOptions) {
  const inWeek = (d?: string) => !!d && d >= m.start && d <= m.end;
  const eps = episodes().filter((e) => (e.status === 'active' && e.startDate <= m.end) || inWeek(e.startDate) || inWeek(e.resolvedDate) || observationsOf(e.id).some((x) => inWeek(x.date)))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  return {
    regionsReference: BODY_REGIONS_VERSION,
    disclaimer: 'Suivi personnel déclaré par l’utilisatrice ; aucune interprétation médicale.',
    activeEpisodeIds: eps.filter((e) => e.status === 'active').map((e) => e.id),
    newEpisodeIds: eps.filter((e) => inWeek(e.startDate)).map((e) => e.id),
    resolvedEpisodeIds: eps.filter((e) => e.status === 'resolved' && inWeek(e.resolvedDate)).map((e) => e.id),
    episodes: eps.map((e) => {
      const r = regionById(e.regionId); const all = observationsOf(e.id); const first = firstWithIntensity(e.id); const last = lastWithIntensity(e.id);
      return {
        id: e.id, regionId: e.regionId, regionLabel: r.label, side: r.side === 'l' ? 'left' : r.side === 'r' ? 'right' : null,
        type: e.type, status: e.status, startDate: e.startDate, resolvedDate: e.resolvedDate ?? null,
        trigger: e.trigger ?? null, triggerDetail: e.triggerDetail ?? null, note: o.comments ? (e.note ?? null) : null,
        initialIntensity: first?.intensity ?? null, lastIntensity: last?.intensity ?? null, lastIntensityDate: last?.date ?? null,
        observationCount: all.length, trend: trend(e.id),
        observations: all.filter((x) => inWeek(x.date)).map((x) => ({
          id: x.id, date: x.date, intensity: x.intensity ?? null, moment: x.moment ?? null, comment: o.comments ? (x.comment ?? null) : null,
          sessionLogId: x.sessionLogId ?? null, recoveryLogId: x.recoveryLogId ?? null,
        })),
      };
    }),
  };
}

const TYPE_FR: Record<string, string> = { pain: 'douleur', tension: 'tension', stiffness: 'raideur', muscle_fatigue: 'fatigue musculaire', soreness: 'courbatures', other: 'autre' };
function bodyMapMarkdown(m: WeekMetrics, o: ExportOptions): string[] {
  if (!o.bodyMap) return [];
  const b = bodyMapBlock(m, o);
  const L = ['', '## Carte corporelle (suivi personnel, non diagnostique)', ''];
  if (!b.episodes.length) { L.push('Aucun symptôme localisé suivi cette semaine.'); return L; }
  for (const e of b.episodes) {
    const obs = e.observations.map((x) => `${x.date} ${x.intensity ?? '—'}/10${x.moment ? ` (${SYMPTOM_MOMENT_LABELS[x.moment as SymptomMoment].toLowerCase()})` : ''}${x.comment ? ` « ${x.comment} »` : ''}`).join(' ; ');
    const period = e.status === 'resolved' ? `épisode du ${e.startDate} au ${e.resolvedDate ?? '?'} (résolu)` : e.status === 'archived' ? `épisode archivé (débuté le ${e.startDate})` : `actif depuis le ${e.startDate}`;
    const trig = e.trigger ? ` · déclencheur possible : ${SYMPTOM_TRIGGER_LABELS[e.trigger as SymptomTrigger].toLowerCase()}${e.triggerDetail ? ` (${e.triggerDetail})` : ''}` : '';
    L.push(`- ${e.regionLabel} · ${TYPE_FR[e.type]} · ${period}${b.newEpisodeIds.includes(e.id) ? ' · nouveau cette semaine' : ''} — intensité initiale ${e.initialIntensity ?? 'non renseignée'}, dernière ${e.lastIntensity ?? 'non renseignée'}${trig}`);
    L.push(obs ? `  - Observations de la semaine : ${obs}` : '  - Aucune observation cette semaine (l’absence de mise à jour ne renseigne pas sur l’évolution).');
  }
  return L;
}


/* ------------------------------ Soins & Réhabilitation (v1.1.3) ------------------------------ */

const inRange = (m: WeekMetrics, d?: string) => !!d && d >= m.start && d <= m.end;
/** Références croisées filtrées selon les autorisations (aucune fuite par les identifiants). */
const xref = (o: ExportOptions, x: { visitId?: string; episodeIds?: string[]; proName?: string }) => ({
  careVisitId: o.careVisits ? (x.visitId ?? null) : null,
  episodeIds: o.bodyMap ? (x.episodeIds ?? []) : [],
  proName: o.sensitiveReferences ? (x.proName ?? null) : null,
});

export function careVisitsBlock(m: WeekMetrics, o: ExportOptions) {
  const s = getState(); const sens = o.sensitiveReferences;
  const map = (v: CareVisit, minimal = false) => ({
    id: v.id, date: v.date, proType: v.proType, proLabel: proLabel(v), status: v.status,
    regionIds: v.regionIds ?? [], episodeIds: o.bodyMap ? (v.episodeIds ?? []) : [],
    ...(minimal ? {} : {
      reason: sens ? (v.reason ?? null) : null, observations: sens ? (v.observations ?? null) : null, treatments: sens ? (v.treatments ?? null) : null,
      recommendations: sens ? (v.recommendations ?? null) : null, notes: sens ? (v.notes ?? null) : null, proName: sens ? (v.proName ?? null) : null,
      nextVisitDate: v.nextVisitDate ?? null,
      recoveryLogId: o.recoveryActivities ? (v.recoveryLogId ?? null) : null,
      prescriptionIds: o.rehab ? s.rehabPrescriptions.filter((p) => p.visitId === v.id).map((p) => p.id) : [],
      restrictionIds: o.restrictions ? s.restrictions.filter((r) => r.visitId === v.id).map((r) => r.id) : [],
    }),
  });
  return {
    textFieldsIncluded: sens,
    visits: s.careVisits.filter((v) => v.status === 'done' && inRange(m, v.date)).sort((a, b) => a.date.localeCompare(b.date)).map((v) => map(v)),
    upcoming: s.careVisits.filter((v) => v.status === 'planned' && v.date >= m.start && v.date <= addDays(m.end, 28)).sort((a, b) => a.date.localeCompare(b.date)).map((v) => map(v, true)),
  };
}

export function rehabBlock(m: WeekMetrics, o: ExportOptions) {
  const s = getState();
  const days = Array.from({ length: 7 }, (_, i) => addDays(m.start, i));
  const active = (p: RehabPrescription) => days.some((d) => d >= p.startDate && (!p.endDate || d <= p.endDate)) && p.status !== 'archived';
  const vsInWeek = (p: RehabPrescription) => rxVersions(p.id).filter((v) => v.version > 1 && (inRange(m, v.effectiveFrom) || inRange(m, v.createdAt.slice(0, 10))));
  const list = s.rehabPrescriptions.filter((p) => active(p) || vsInWeek(p).length || inRange(m, p.updatedAt.slice(0, 10)));
  const comps = s.rehabCompletions.filter((c) => inRange(m, c.date));
  return {
    prescriptions: list.map((p) => {
      const cur = versionOn(p, m.end) || versionOn(p, m.start);
      const params = cur?.params || p;
      const planned = days.reduce((a, d) => a + dueSlots(p, d), 0);
      const mine = comps.filter((c) => c.prescriptionId === p.id);
      const dueRecorded = mine.filter((c) => c.slot <= dueSlots(p, c.date)).length;
      return {
        id: p.id, name: params.name, status: p.status, version: cur?.version ?? p.version, startDate: p.startDate, endDate: p.endDate ?? null,
        frequency: params.frequency, frequencyLabel: frequencyLabel(params.frequency),
        prescribed: { sets: params.sets ?? null, reps: params.reps ?? null, durationSec: params.durationSec ?? null, load: params.load ?? null, restSec: params.restSec ?? null, tempo: params.tempo ?? null },
        instructions: params.instructions ?? null, comment: o.comments ? (params.comment ?? null) : null,
        regionIds: p.regionIds ?? [], ...xref(o, p),
        modifiedThisWeek: vsInWeek(p).length > 0,
        versionsThisWeek: vsInWeek(p).map((v) => ({ version: v.version, effectiveFrom: v.effectiveFrom, params: { ...v.params, comment: o.comments ? (v.params.comment ?? null) : null }, careVisitId: o.careVisits ? (v.visitId ?? null) : null })),
        week: {
          plannedOccurrences: planned,
          weeklyTarget: params.frequency.kind === 'per_week' ? params.frequency.times : null,
          done: mine.filter((c) => c.status === 'done').length, partial: mine.filter((c) => c.status === 'partial').length, notDone: mine.filter((c) => c.status === 'not_done').length,
          notRecorded: Math.max(0, planned - dueRecorded),
        },
      };
    }),
    completions: comps.filter((c) => list.some((p) => p.id === c.prescriptionId)).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot)).map((c) => ({
      id: c.id, prescriptionId: c.prescriptionId, version: Number(c.versionId.split('@v')[1]) || null, date: c.date, slot: c.slot, status: c.status,
      prescribed: c.prescribed, actual: { sets: c.setsDone ?? null, reps: c.repsDone ?? null, durationSec: c.durationSec ?? null, load: c.load ?? null },
      comment: o.comments ? (c.comment ?? null) : null,
    })),
    note: 'notRecorded = occurrences prévues sans saisie (≠ non réalisé). Ces exercices ne sont pas inclus dans le volume, le 1RM ni les statistiques HYROX.',
  };
}

export function restrictionsBlock(m: WeekMetrics, o: ExportOptions) {
  const s = getState();
  const activeDuring = (r: TrainingRestriction) => Array.from({ length: 7 }, (_, i) => addDays(m.start, i)).some((d) => restrictionActiveOn(r, d));
  const created = (r: TrainingRestriction) => inRange(m, r.createdAt.slice(0, 10)) || inRange(m, r.startDate);
  const changes = (r: TrainingRestriction) => (r.history || []).filter((h) => inRange(m, h.date) && h.change !== 'Créée');
  const list = s.restrictions.filter((r) => activeDuring(r) || created(r) || changes(r).length || inRange(m, r.liftedDate));
  return {
    activeIds: list.filter((r) => restrictionActiveOn(r, m.end)).map((r) => r.id),
    newIds: list.filter(created).map((r) => r.id),
    modifiedIds: list.filter((r) => !created(r) && changes(r).length).map((r) => r.id),
    liftedIds: list.filter((r) => inRange(m, r.liftedDate)).map((r) => r.id),
    restrictions: list.map((r) => ({
      id: r.id, description: r.description, status: r.status, startDate: r.startDate, endDate: r.endDate ?? null, liftedDate: r.liftedDate ?? null,
      activityTypes: r.activityTypes ?? [], exerciseKeywords: r.exerciseKeywords ?? [], adaptations: r.adaptations ?? null,
      regionIds: r.regionIds ?? [], ...xref(o, r), changesThisWeek: changes(r),
    })),
    disclaimer: 'Restrictions consignées par l’utilisatrice. La programmation n’est jamais modifiée automatiquement ; l’absence d’avertissement n’est pas une confirmation médicale.',
  };
}

function careMarkdown(m: WeekMetrics, o: ExportOptions): string[] {
  const L: string[] = [];
  if (o.careVisits) {
    const b = careVisitsBlock(m, o);
    L.push('', '## Consultations professionnelles', '');
    if (!b.visits.length) L.push('Aucune consultation réalisée cette semaine.');
    for (const v of b.visits) {
      L.push(`- ${v.date} · ${v.proLabel}${v.proName ? ` (${v.proName})` : ''}${v.regionIds.length ? ` · régions : ${v.regionIds.map(regionLabelOf).join(', ')}` : ''}`);
      if (b.textFieldsIncluded) for (const [k, l] of [['reason', 'Motif'], ['observations', 'Observations'], ['treatments', 'Traitements'], ['recommendations', 'Recommandations'], ['notes', 'Notes']] as const) if ((v as any)[k]) L.push(`  - ${l} : ${(v as any)[k]}`);
      if (v.nextVisitDate) L.push(`  - Prochain rendez-vous : ${v.nextVisitDate}`);
    }
    if (!b.textFieldsIncluded && b.visits.length) L.push('', '_Contenu des consultations (motif, observations, traitements, recommandations, notes) non partagé : données médicales sensibles non cochées._');
    if (b.upcoming.length) L.push(`- À venir : ${b.upcoming.map((v) => `${v.date} ${v.proLabel}`).join(' ; ')}`);
  }
  if (o.rehab) {
    const b = rehabBlock(m, o);
    L.push('', '## Réhabilitation (hors volume sportif)', '');
    if (!b.prescriptions.length) L.push('Aucune prescription active.');
    for (const p of b.prescriptions) {
      const w = p.week;
      L.push(`- ${p.name} (v${p.version}${p.modifiedThisWeek ? ', modifiée cette semaine' : ''}) · ${p.frequencyLabel} · prescrit : ${paramsText({ sets: p.prescribed.sets ?? undefined, reps: p.prescribed.reps ?? undefined, durationSec: p.prescribed.durationSec ?? undefined, load: p.prescribed.load ?? undefined, tempo: p.prescribed.tempo ?? undefined, restSec: p.prescribed.restSec ?? undefined }) || '—'}`);
      L.push(`  - Semaine : ${w.plannedOccurrences} prévue(s)${w.weeklyTarget ? ` (objectif ${w.weeklyTarget}/sem.)` : ''} · réalisées ${w.done} · partielles ${w.partial} · non réalisées ${w.notDone} · sans saisie ${w.notRecorded}`);
      for (const v of p.versionsThisWeek) L.push(`  - Nouvelle version v${v.version} dès le ${v.effectiveFrom} : ${paramsText({ ...v.params, comment: undefined }) || '—'}`);
    }
  }
  if (o.restrictions) {
    const b = restrictionsBlock(m, o);
    L.push('', '## Restrictions d’entraînement', '');
    if (!b.restrictions.length) L.push('Aucune restriction cette semaine.');
    for (const r of b.restrictions) {
      const tag = b.newIds.includes(r.id) ? 'nouvelle' : b.liftedIds.includes(r.id) ? 'levée' : b.modifiedIds.includes(r.id) ? 'modifiée' : b.activeIds.includes(r.id) ? 'active' : r.status;
      L.push(`- ${r.description} (${tag}) · du ${r.startDate} ${r.liftedDate ? `au ${r.liftedDate} (levée)` : r.endDate ? `au ${r.endDate}` : 'jusqu’à levée'}${r.activityTypes.length ? ` · types : ${r.activityTypes.map((t: RestrictionActivityType) => RESTRICTION_ACTIVITY_LABELS[t] || t).join(', ')}` : ''}${r.exerciseKeywords.length ? ` · exercices : ${r.exerciseKeywords.join(', ')}` : ''}${r.adaptations ? ` · adaptation : ${r.adaptations}` : ''}`);
    }
    L.push('', '_La programmation n’a pas été modifiée automatiquement. Merci de tenir compte de ces restrictions dans l’ajustement._');
  }
  return L;
}

export const RESPONSE_FORMAT_MD = `Réponds avec un bloc de code JSON unique au format suivant (les « id » existants doivent être conservés ; crée des id nouveaux et uniques pour les nouveaux éléments) :

\`\`\`json
{
  "format": "hybrid2027.adjustment",
  "schemaVersion": "1.0",
  "programId": "<id du programme>",
  "basedOnVersion": <version actuelle>,
  "summary": "Résumé en une ou deux phrases",
  "changes": [
    { "target": "<id séance ou exercice>", "change": "Back squat 4×5 @ 62,5 kg (au lieu de 60)", "reason": "RPE réel 7 pour 8 prévu" }
  ],
  "weeks": [
    {
      "number": <n° de la semaine suivante>,
      "id": "<id de semaine existant>",
      "label": "…",
      "sessions": [
        {
          "id": "<id séance>", "day": 1, "name": "Endurance & Stability", "type": "Endurance & Stability",
          "objective": "…", "estimatedDurationMin": 60, "targetRPE": 6,
          "warmup": ["…"],
          "blocks": [
            { "id": "<id bloc>", "name": "…", "format": "strength|olympic|gymnastics|emom|amrap|for_time|rounds|intervals|zone2|tempo|continuous_run|hyrox|mobility|recovery",
              "durationMin": 12, "rounds": 4, "timeCapMin": 15, "instructions": "…",
              "exercises": [
                { "id": "<id exercice>", "name": "Back squat", "category": "strength", "sets": 4, "reps": 5, "load": 62.5, "restSec": 150, "targetRPE": 8, "tempo": "30X1", "notes": "…", "alternative": "…" },
                { "id": "<id exercice>", "name": "Run", "category": "run", "sets": 1, "distanceM": 5000, "pace": "6:00/km", "targetHR": "Z2" }
              ] }
          ],
          "cooldown": ["…"], "technicalNotes": "…"
        }
      ]
    }
  ]
}
\`\`\`
Champs facultatifs lorsqu'ils ne sont pas pertinents. « day » : 1 = lundi … 7 = dimanche. Charges en kg, distances en mètres, durées en secondes. Les séances déjà réalisées ne seront jamais modifiées.`;

export function buildMarkdown(inp: ReportInput): string {
  if (!inp.version) return buildCalendarMarkdown(inp);
  const { metrics: m, prev, indicator, review, options: o } = inp;
  const version = inp.version;
  const c = version.content;
  const L: string[] = [];
  const total = allWeeks(c).length;
  L.push(`# HYBRID 2027 — Bilan semaine ${m.weekNumber}/${total}`);
  L.push(`Période : ${formatShort(m.start)} → ${formatShort(m.end)} · Généré le ${new Date().toLocaleString('fr-CA')} · Format ${REPORT_FORMAT} v${REPORT_SCHEMA_VERSION}`);
  L.push('', '## Instruction pour le coach IA', '', `> ${coachText(m, o)}`);
  L.push('', '## 1. Contexte et objectifs du programme', '');
  L.push(`- Programme : **${c.name}** (\`${c.id}\`, version ${version.version})`);
  L.push(`- Dates : ${c.startDate} → ${c.endDate || '—'} · ${total} semaines · Phase actuelle : ${m.phaseName || '—'}${m.isDeload ? ' · **semaine allégée (deload)**' : ''}`);
  if (c.goals.length) L.push(`- Objectifs : ${c.goals.join(' ; ')}`);
  if (c.generalInstructions) L.push(`- Instructions générales : ${c.generalInstructions}`);
  if (c.progressionCriteria?.length) L.push(`- Critères de progression : ${c.progressionCriteria.join(' ; ')}`);
  L.push('- Profil : athlète hybride (CrossFit, HYROX), 3 séances structurées/semaine. Objectif : condition physique polyvalente et bonne énergie quotidienne, pas l’intensité maximale ni la perte de poids.');

  L.push('', `## 2. Semaine analysée : ${m.weekNumber}`, '');
  L.push(`- Séances prévues : ${m.planned} · complétées : ${m.completed} · modifiées : ${m.modified} · sautées : ${m.skipped} · non réalisées : ${m.missed} · en cours : ${m.inProgress} · à venir : ${m.upcoming}`);
  L.push(`- Bilan réel : ${weekTotalsLine(m)}`);
  if (m.extra.rows.length) L.push(`- Entraînements supplémentaires (ajoutés spontanément, non prescrits) : ${m.extra.count} réalisé(s) · durée ${v(m.extra.durationMin, ' min', 0)} (renseignée pour ${m.extra.durationKnown}/${m.extra.count}) · charge ${v(m.extra.load, '', 0)} (calculable pour ${m.extra.loadKnown}/${m.extra.count})`);
  L.push(`- Totaux toutes séances : durée ${v(m.totals.durationMin, ' min', 0)} (renseignée ${m.totals.durationKnown}/${m.totals.finished}) · charge réelle (durée × RPE) ${v(m.totals.load, '', 0)} (calculable ${m.totals.loadKnown}/${m.totals.finished}) · volume ${v(m.totals.tonnageKg, ' kg')} · course ${v(m.totals.runKm, ' km', 2)}`);
  L.push(`- Volume (séances programmées) : ${v(m.tonnageKg, ' kg')} soulevés (charge × reps), ${m.setsDone} séries réalisées, course ${v(m.runKm, ' km', 2)}, ergomètres ${v(m.ergKm, ' km', 2)}`);
  L.push(`- Durée totale : ${v(m.totalDurationMin, ' min', 0)} (durée réelle renseignée pour ${m.durationKnownSessions}/${m.finishedSessions} séance(s) terminée(s) ; les durées non renseignées ne sont pas estimées) · RPE moyen prévu ${v(m.avgTargetRPE)} vs réel ${v(m.avgActualRPE)} (écart ${v(m.rpeGap)})`);

  if (o.plan) { L.push('', '## 3. Programmation prévue', ''); m.sessions.forEach((r) => L.push(sessionToMarkdown(r.planned), '')); }
  if (o.results) {
    L.push('', '## 4. Résultats réels', '', resultsToMarkdown(m));
    if (m.extra.rows.length) L.push('', '### Entraînements supplémentaires (non prescrits, hors adhérence)', '', extrasToMarkdown(m));
  }
  if (o.recovery) L.push(...recoveryMarkdown(m, o, indicator, '## 5. Indicateurs Wellness de la semaine'));
  L.push(...wellnessMarkdown(m, o));
  L.push(...bodyMapMarkdown(m, o));
  L.push(...careMarkdown(m, o));
  L.push(...insightsMarkdown(m, o));
  if (o.progression) {
    L.push('', '## 6. Progression', '');
    if (m.lifts.length) m.lifts.slice(0, 10).forEach((l) => L.push(`- ${l.name} : meilleure série ${l.topSet} → 1RM estimé ${v(l.bestE1RM, ' kg')} (précédent ${v(l.prevBestE1RM, ' kg')}${l.delta !== null ? `, ${l.delta >= 0 ? '+' : ''}${l.delta} kg` : ''})`));
    else L.push('- Charges : aucune série chargée enregistrée cette semaine');
    L.push(`- Course : ${v(m.runKm, ' km', 2)}, allure moyenne ${m.runPaceSecKm ? formatPace(m.runPaceSecKm) : 'non renseignée'} (4 semaines précédentes : ${m.prevRunPaceSecKm ? formatPace(m.prevRunPaceSecKm) : 'non renseignée'})`);
  }
  if (o.comparison && prev.length) {
    L.push('', '## 7. Comparaison avec les semaines précédentes', '', '| Semaine | Réalisées | Suppl. | Volume (kg) | Course (km) | RPE réel | Énergie avant | Sommeil |' + nutHead(o), '|---|---|---|---|---|---|---|---|' + nutSep(o));
    [m, ...prev].forEach((w) => L.push(`| S${w.weekNumber} | ${w.completed + w.modified}/${w.planned} | ${w.totals.realizedExtra ? `+${w.totals.realizedExtra}` : '0'} | ${w.tonnageKg ?? '—'} | ${w.runKm ?? '—'} | ${w.avgActualRPE ?? '—'} | ${w.energyBefore ?? '—'} | ${w.sleepQuality ?? '—'} |${nutCells(w, o)}`));
    L.push(...nutLegend(o));
  }
  if (o.questions) {
    L.push('', '## 8. Questions adaptatives et réponses', '');
    exportQuestions(review, m, o).forEach((q, i) => L.push(`${i + 1}. ${q.text}  \n   _Déclencheur : ${q.why}_  \n   **Réponse :** ${review.answers[q.id] || 'sans réponse'}`));
  }
  if (o.comments && m.comments.length) { L.push('', '## 9. Commentaires importants', ''); m.comments.forEach((x) => L.push(`- ${x}`)); }
  const mods = modificationsDuring(version, m, review);
  L.push('', '## 10. Modifications déjà effectuées', '', ...(mods.length ? mods.map((x) => `- ${x}`) : ['- Aucune']));
  for (const x of programChanges(version, m)) if (x.changes.length) L.push('', `Détail de la version ${x.version} (${x.date}) :`, ...x.changes.map((c) => `- ${c.change}${c.reason ? ` — ${c.reason}` : ''}`));
  L.push('', '## 11. Contraintes de la semaine prochaine', '', review.constraintsNextWeek?.trim() || 'Aucune contrainte signalée.');
  L.push(...bodyMarkdown(m, o));
  if (withNutrition(m, o)) L.push(...nutritionReportMarkdown(m.start, m.end, todayISO()));
  L.push(...intakeMarkdown(m, o));
  if (o.references || o.sensitiveReferences) {
    const refs = getState().references.filter((r) => (r.sensitive ? o.sensitiveReferences : o.references));
    if (refs.length) { L.push('', '## Références', ''); refs.forEach((r) => L.push(`- ${r.date} · ${r.title}${r.value ? ` : ${r.value}` : ''}${r.note ? ` — ${r.note}` : ''}`)); }
  }
  if (o.nextWeek) {
    const nw = nextWeekOf(version, m.weekNumber);
    L.push('', `## 12. Programmation actuellement prévue pour la semaine suivante${nw ? ` (S${nw.number}, id \`${nw.id}\`)` : ''}`, '');
    if (nw) nw.sessions.forEach((s) => L.push(sessionToMarkdown(s), ''));
    else L.push('Aucune semaine suivante dans le programme (fin de programme). Propose une semaine supplémentaire si pertinent.');
  }
  if (o.responseFormat) L.push('', '## Format de réponse attendu', '', RESPONSE_FORMAT_MD.replace('<id du programme>', c.id).replace('<version actuelle>', String(version.version))  .replace('<n° de la semaine suivante>', String(m.weekNumber + 1)), ...(withNutrition(m, o) ? ['', 'Si un menu ou un ajustement nutritionnel est utile, donne-le dans un second bloc de code JSON distinct, au format hybrid2027.nutritionPlan (menu complet, dates explicites). Chaque bloc est importé séparément, après vérification par l’utilisatrice.'] : []));
  return L.join('\n');
}

export function buildReportJSON(inp: ReportInput): any {
  if (!inp.version) return buildCalendarJSON(inp);
  const { metrics: m, prev, indicator, review, options: o } = inp;
  const version = inp.version;
  const c = version.content;
  const nw = nextWeekOf(version, m.weekNumber);
  const strip = (x: any) => JSON.parse(JSON.stringify(x));
  const out: any = {
    format: REPORT_FORMAT, schemaVersion: REPORT_SCHEMA_VERSION, generatedAt: new Date().toISOString(), app: 'HYBRID 2027',
    coachInstruction: coachText(m, o),
    included: o,
    program: {
      id: c.id, name: c.name, version: version.version, goals: c.goals, startDate: c.startDate, endDate: c.endDate,
      totalWeeks: allWeeks(c).length, generalInstructions: c.generalInstructions ?? null, progressionCriteria: c.progressionCriteria ?? [], deloadWeeks: c.deloadWeeks ?? [],
    },
    week: { basis: 'program', number: m.weekNumber, id: allWeeks(c).find((w) => w.number === m.weekNumber)?.id ?? null, start: m.start, end: m.end, phase: m.phaseName ?? null, isDeload: !!m.isDeload },
    summary: {
      planned: m.planned, completed: m.completed, modified: m.modified, skipped: m.skipped, missed: m.missed, inProgress: m.inProgress, upcoming: m.upcoming,
      tonnageKg: m.tonnageKg, setsDone: m.setsDone, runKm: m.runKm, ergKm: m.ergKm, totalDurationMin: m.totalDurationMin,
      durationKnownSessions: m.durationKnownSessions, finishedSessions: m.finishedSessions,
      avgTargetRPE: m.avgTargetRPE, avgActualRPE: m.avgActualRPE, rpeGap: m.rpeGap,
      additional: { count: m.extra.count, inProgress: m.extra.inProgress, durationMin: m.extra.durationMin, durationKnownSessions: m.extra.durationKnown, load: m.extra.load, loadKnownSessions: m.extra.loadKnown, tonnageKg: m.extra.tonnageKg, setsDone: m.extra.setsDone, runKm: m.extra.runKm },
      totals: { realizedProgrammed: m.totals.realizedProgrammed, realizedAdditional: m.totals.realizedExtra, realizedTotal: m.totals.realizedTotal, adherencePct: m.totals.adherencePct, durationMin: m.totals.durationMin, durationKnownSessions: m.totals.durationKnown, finishedSessions: m.totals.finished, load: m.totals.load, loadKnownSessions: m.totals.loadKnown, tonnageKg: m.totals.tonnageKg, setsDone: m.totals.setsDone, runKm: m.totals.runKm, ergKm: m.totals.ergKm },
    },
    modifications: modificationsDuring(version, m, review),
    programChanges: programChanges(version, m),
    constraintsNextWeek: review.constraintsNextWeek?.trim() || null,
    nullMeans: NULL_MEANS,
    modules: modulesBlock(m, o),
    notApplicable: [],
  };
  if (o.plan) out.plannedSessions = strip(m.sessions.map((r) => r.planned));
  if (o.results) out.results = m.sessions.map((r) => ({
    sessionId: r.sessionId, name: r.name, plannedDate: r.plannedDate ?? null, status: r.status,
    date: r.log?.date ?? null, programVersion: r.log?.programVersion ?? null, skipReason: r.log?.skipReason ?? null,
    targetRPE: r.targetRPE, checkin: r.log?.checkin ? strip(r.log.checkin) : null, post: r.log?.post ? strip(r.log.post) : null,
    exercises: r.log ? r.log.exercises.map((e) => ({ exerciseId: e.exerciseId, plannedName: e.plannedName, actualName: e.actualName, replaced: !!e.replaced, skipped: !!e.skipped, replaceReason: e.replaceReason ?? null, rpe: e.rpe ?? null, note: e.note ?? null, sets: strip(e.sets) })) : [],
    blockScores: r.log ? r.log.blocks.filter((b) => b.score || b.note).map((b) => strip(b)) : [],
  }));
  if (o.results) out.additionalSessions = m.extra.rows.map(extraResultJSON);
  Object.assign(out, wellnessJSON(m, o, indicator));
  if (o.progression) out.progression = { lifts: m.lifts, run: { km: m.runKm, paceSecPerKm: m.runPaceSecKm, prev4WeeksPaceSecPerKm: m.prevRunPaceSecKm } };
  if (o.comparison) out.comparison = [m, ...prev].map((w) => ({ weekNumber: w.weekNumber, done: w.completed + w.modified, planned: w.planned, additional: w.totals.realizedExtra, tonnageKg: w.tonnageKg, runKm: w.runKm, avgActualRPE: w.avgActualRPE, energyBefore: w.energyBefore, sleepQuality: w.sleepQuality, ...intakeWeek(w, o) }));
  if (o.questions) out.questions = exportQuestions(review, m, o).map((q) => ({ id: q.id, rule: q.rule, why: q.why, text: q.text, answer: review.answers[q.id] ?? null }));
  if (o.comments) out.comments = m.comments;
  if (o.nextWeek) out.nextWeek = nw ? strip({ ...nw, phaseName: undefined }) : null;
  Object.assign(out, commonTailJSON(m, o));
  if (o.responseFormat) out.expectedResponse = { format: 'hybrid2027.adjustment', schemaVersion: '1.0', programId: c.id, basedOnVersion: version.version, nextWeekNumber: m.weekNumber + 1, note: 'Conserver les id existants. day: 1=lundi…7=dimanche. kg, mètres, secondes.', ...(withNutrition(m, o) ? { nutrition: { format: 'hybrid2027.nutritionPlan', schemaVersion: '1.0', optional: true, note: 'Seulement si un ajustement du menu est utile. Bloc JSON distinct, importé séparément.' } } : {}) };
  return out;
}

export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }
}

export async function shareReport(title: string, md: string, json: string, mdName: string, jsonName: string): Promise<'shared' | 'unsupported' | 'cancelled'> {
  const nav: any = navigator;
  if (!nav.share) return 'unsupported';
  try {
    const files = [new File([md], mdName, { type: 'text/markdown' }), new File([json], jsonName, { type: 'application/json' })];
    if (nav.canShare && nav.canShare({ files })) await nav.share({ title, files });
    else await nav.share({ title, text: md });
    return 'shared';
  } catch (e: any) { return e?.name === 'AbortError' ? 'cancelled' : 'unsupported'; }
}

export const weekMondayLabel = (d: string) => formatShort(mondayOf(d));

/* ------------------------------ Readiness, résumés et données croisées (v1.1.4, bilan 1.5) ------------------------------ */

/**
 * Données quotidiennes exportables, construites UNIQUEMENT à partir des sources autorisées :
 *  check-ins (dailyCheckins), carte corporelle (bodyMap), séances (results), cycle (cycle), activités (recoveryActivities),
 *  réhabilitation (rehab), Readiness (readiness + dailyCheckins). Une source décochée → champ absent (jamais déduit d'un autre).
 */
export function exportDay(date: string, o: ExportOptions): Record<string, any> {
  const s = getState();
  const e = s.recovery.find((r) => r.date === date);
  const row: Record<string, any> = { date, ...(date === todayISO() ? { inProgress: true } : {}) };
  const num = (x: unknown) => (typeof x === 'number' ? x : null);
  if (o.dailyCheckins) {
    for (const k of ['hrv', 'restingHR', 'sleepHours', 'sleepQuality', 'wakeEnergy', 'fatigueMorning', 'muscleFatigue', 'wakePain', 'physicalEnergy', 'stress', 'mentalLoad', 'mood', 'fatigueEvening'] as const) row[k] = num(e?.[k]);
  }
  if (o.bodyMap) {
    const eps = new Set(s.symptomEpisodes.filter((x) => x.type === 'pain').map((x) => x.id));
    const ints = s.symptomObservations.filter((x) => x.date === date && eps.has(x.episodeId) && typeof x.intensity === 'number').map((x) => x.intensity!);
    row.bodyMapPainMax = ints.length ? Math.max(...ints) : null;
    row.symptomObservations = s.symptomObservations.filter((x) => x.date === date).length;
  }
  if (o.results) {
    const logs = s.logs.filter((l) => l.date === date && isRealized(l));
    const loads = logs.map(sessionLoad).filter((x): x is number => x !== null);
    const first = firstLogDate();
    row.sessionsRealized = logs.length;
    row.trainingLoad = date < first ? null : logs.length === 0 ? 0 : loads.length === logs.length ? loads.reduce((a, b) => a + b, 0) : null;
    row.runKm = date < first ? null : Math.round(logs.reduce((a, l) => a + runKmOf(l), 0) * 100) / 100;
    row.sessionRPE = logs.map((l) => l.post?.rpe).filter((x) => typeof x === 'number');
  }
  if (o.readiness && o.dailyCheckins) {
    const r = readinessForExport(date, o);
    row.readiness = r ? r.score : null;
    row.readinessConfidence = r ? r.confidence : null;
  }
  if (o.cycle) {
    const c = cycleEstimate(date);
    row.cyclePhase = e?.cyclePhase ?? c.phase ?? null;
    row.cyclePhaseSource = e?.cyclePhase ? 'manual' : c.phase ? 'estimated' : null; // « manual » = phase indiquée par l'utilisatrice
  }
  if (o.recoveryActivities) row.recoveryActivities = s.recoveryLogs.filter((l) => l.date === date).length;
  if (o.rehab) { const c = s.rehabCompletions.filter((x) => x.date === date); row.rehabDone = c.filter((x) => x.status === 'done').length; row.rehabPartial = c.filter((x) => x.status === 'partial').length; row.rehabNotDone = c.filter((x) => x.status === 'not_done').length; }
  if (o.nutrition) Object.assign(row, nutritionDay(date, todayISO())); // 1.12
  if (o.hydration) row.waterMl = waterDay(date);
  return row;
}

/** Readiness d'un jour pour l'export : instantané conservé (avec sa version) si la carte corporelle est autorisée, sinon recalcul sans elle. */
function readinessForExport(date: string, o: ExportOptions): { date: string; algorithmVersion: string; score: number | null; category: string; confidence: string; coverage: number; components: any[]; recomputedWithoutBodyMap: boolean; signals: string[] } | null {
  if (!o.bodyMap) {
    const r = computeReadiness(date, { excludeBodyMap: true });
    if (r.coverage === 0) return null;
    const snap = readinessToSnapshot(r);
    return { date, algorithmVersion: r.algorithmVersion, score: r.score, category: r.category, confidence: r.confidence, coverage: r.coverage, components: snap.components, recomputedWithoutBodyMap: true, signals: r.signals };
  }
  const ro = readinessOn(date);
  if (!ro) return null;
  const cur = computeReadiness(date);
  return { date, algorithmVersion: ro.snapshot.algorithmVersion, score: ro.snapshot.score, category: ro.snapshot.category, confidence: ro.snapshot.confidence, coverage: ro.snapshot.coverage, components: ro.snapshot.components, recomputedWithoutBodyMap: false, signals: cur.signals };
}

const SUMMARY_KEYS = ['readiness', 'hrv', 'restingHR', 'sleepHours', 'sleepQuality', 'wakeEnergy', 'fatigueMorning', 'muscleFatigue', 'wakePain', 'stress', 'mentalLoad', 'mood', 'bodyMapPainMax', 'trainingLoad', 'runKm', 'recoveryActivities', ...CONSUMED_KEYS, 'waterMl'];
function summarize(rows: Record<string, any>[]) {
  const out: Record<string, { mean: number | null; n: number; sum?: number }> = {};
  for (const k of SUMMARY_KEYS) {
    if (!rows.some((r) => k in r)) continue;
    const v = rows.map((r) => usable(r, k)).filter((x) => x !== null) as number[];
    out[k] = { mean: v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null, n: v.length };
    if (k === 'trainingLoad' || k === 'runKm' || k === 'recoveryActivities') out[k].sum = Math.round(v.reduce((a, b) => a + b, 0) * 10) / 10;
  }
  return out;
}

export function insightsBlocks(m: WeekMetrics, o: ExportOptions): Record<string, any> {
  const out: Record<string, any> = {};
  const today = todayISO();
  const end = m.end < today ? m.end : today;
  const notes: string[] = [];
  if (o.readiness && !o.dailyCheckins) notes.push('readiness et résumés Wellness omis : « Check-ins quotidiens » non coché (le score en dérive).');
  if (o.readiness && o.dailyCheckins) {
    const days: any[] = [];
    for (let d = m.start; d <= end; d = addDays(d, 1)) { const r = readinessForExport(d, o); days.push(r || { date: d, algorithmVersion: READINESS_VERSION, score: null, category: 'na', confidence: 'none', coverage: 0, components: [], recomputedWithoutBodyMap: !o.bodyMap, signals: [] }); }
    const refs = Object.fromEntries((['hrv', 'restingHR', 'sleepHours'] as const).map((k) => { const r = personalRef(k, end); return [k, { unit: r.unit, date: end, baseline: r.baseline, baselineObservations: r.baselineN, baselineWindow: { from: r.baselineFrom, to: r.baselineTo }, trend7: r.trend7, trend7Observations: r.trend7N, valueOnDate: r.today, status: r.status, nature: 'computed' }]; }));
    out.readiness = {
      algorithmVersion: READINESS_VERSION,
      method: { doc: 'docs/READINESS.md', dimensions: DIMENSIONS.map((d) => ({ id: d.id, label: d.label, weight: d.weight })), minCoverage: MIN_COVERAGE, minBaselineObservations: MIN_BASELINE_OBS, categories: { good: '80-100', moderate: '60-79', recover: '40-59', low: '0-39', na: 'non calculable' } },
      days: days.map((d) => ({ ...d, signals: o.recovery ? d.signals : [], nature: 'computed' })),
      references: refs,
      excluded: ['activités de récupération', 'phase du cycle', 'restrictions (affichées séparément, prioritaires)'],
      disclaimer: 'Outil personnel d’aide à la décision ; pondérations = hypothèses de conception ; ni diagnostic, ni autorisation médicale.',
    };
  }
  if (o.readiness) {
    const rows = (from: string) => { const r: any[] = []; for (let d = from; d <= end; d = addDays(d, 1)) r.push(exportDay(d, o)); return r; };
    out.summaries = { asOf: end, last7: { from: addDays(end, -6), to: end, metrics: summarize(rows(addDays(end, -6))) }, last28: { from: addDays(end, -27), to: end, metrics: summarize(rows(addDays(end, -27))) }, nature: 'computed', note: 'mean = moyenne des jours renseignés ; n = nombre de jours renseignés ; sum pour les cumuls.' + (o.nutrition ? ' Apports (consumed…) : journées complètes seulement.' : '') + (o.hydration ? ' Eau : journées notées, sans la journée en cours.' : '') };
  }
  if (o.crossData) {
    const daily: any[] = []; for (let d = addDays(end, -27); d <= end; d = addDays(d, 1)) daily.push(exportDay(d, o));
    out.crossAnalysis = {
      from: addDays(end, -27), to: end, daily,
      ...(o.results ? { dayTypes: dayTypes(daily, firstLogDate()) } : {}),
      dataNature: {
        observed: ['hrv', 'restingHR', 'sleepHours', 'sleepQuality', 'wakeEnergy', 'fatigueMorning', 'muscleFatigue', 'wakePain', 'physicalEnergy', 'stress', 'mentalLoad', 'mood', 'fatigueEvening', 'bodyMapPainMax', 'symptomObservations', 'sessionsRealized', 'runKm', 'sessionRPE', 'recoveryActivities', 'rehabDone', 'rehabPartial', 'rehabNotDone', ...(o.nutrition ? ['nutritionStatus', 'mealsPlanned', 'mealsDocumented', 'mealsOffMenu', 'mealsPendingAnalysis', 'mealsUnknownValues'] : []), ...(o.hydration ? ['waterMl'] : [])],
        computed: ['trainingLoad (durée réelle × RPE ; null si une séance du jour n’a pas l’un des deux ; null avant la première séance)', 'readiness', 'readinessConfidence', ...(o.nutrition ? ['consumedKcal, consumedProteinG, consumedCarbsG, consumedFatG (somme des repas confirmés aux valeurs connues)', 'consumedComplete'] : [])],
        estimated: ['cyclePhase lorsque cyclePhaseSource = « estimated » (calendrier)', ...(o.nutrition ? ['valeurs nutritionnelles des mealsEstimated repas estimés par le coach'] : [])],
      },
      note: 'Valeurs réalisées uniquement (jamais prévues). Champ absent = source non autorisée à l’export ; null = non renseigné ; 0 = valeur réellement nulle.' + (o.nutrition ? ` ${CROSS_NUTRITION_NOTE}` : '') + (o.hydration ? ` ${CROSS_WATER_NOTE}` : '') + ` ${CROSS_DAY_NOTE}`,
    };
  }
  if (notes.length) out.exclusionNotes = notes;
  return out;
}

export function insightsMarkdown(m: WeekMetrics, o: ExportOptions): string[] {
  const b = insightsBlocks(m, o); const L: string[] = [];
  if (b.readiness) {
    L.push('', `## Readiness (${b.readiness.algorithmVersion}, indicatif)`, '');
    for (const d of b.readiness.days) L.push(`- ${d.date} : ${d.score === null ? 'non calculable' : `${d.score}/100 (${READINESS_CATEGORY_LABEL[d.category as keyof typeof READINESS_CATEGORY_LABEL]})`} · couverture ${d.coverage} % · ${READINESS_CONFIDENCE_LABEL[d.confidence as keyof typeof READINESS_CONFIDENCE_LABEL]}${d.algorithmVersion !== READINESS_VERSION ? ` · algorithme ${d.algorithmVersion}` : ''}`);
    const r = b.readiness.references;
    L.push('', 'Références personnelles (28 jours précédents, ≥ 7 mesures) :');
    for (const [k, lab] of [['hrv', 'HRV'], ['restingHR', 'FC au repos'], ['sleepHours', 'Sommeil']] as const) L.push(`- ${lab} : ${r[k].baseline === null ? `en construction (${r[k].baselineObservations} mesure(s))` : `${String(r[k].baseline).replace('.', ',')} ${r[k].unit} (${r[k].baselineObservations} mesures)`} · tendance 7 j ${r[k].trend7 === null ? '—' : String(r[k].trend7).replace('.', ',')}`);
    L.push('', '_Pondérations = hypothèses de conception. Ni diagnostic, ni autorisation médicale. Restrictions affichées à part, prioritaires._');
  }
  if (b.summaries) {
    L.push('', '## Résumés 7 et 28 jours', '');
    for (const [k, x] of Object.entries(b.summaries.last28.metrics) as [string, any][]) { const a = b.summaries.last7.metrics[k]; L.push(`- ${k} : 7 j ${a?.mean ?? '—'} (n=${a?.n ?? 0}) · 28 j ${x.mean ?? '—'} (n=${x.n})`); }
  }
  if (b.crossAnalysis) L.push(...crossMarkdown(b.crossAnalysis));
  if (b.exclusionNotes) b.exclusionNotes.forEach((n: string) => L.push('', `_${n}_`));
  return L;
}

/* ------------------------------ Bilan 1.9 : parties communes et semaine sans programme ------------------------------ */

export const NULL_MEANS = 'null = donnée inconnue ou non renseignée ; 0 = valeur réellement nulle ; un champ listé dans notApplicable est sans objet cette semaine (null) ; un module sans aucune donnée a modules.<module>.status = "noData" ; un module non coché à l’export a le statut "excluded".';

function wellnessJSON(m: WeekMetrics, o: ExportOptions, indicator: Indicator): Record<string, any> {
  const out: Record<string, any> = {};
  if (o.recovery) {
    out.recovery = {
      indicator: { level: indicator.level, reasons: indicator.reasons, disclaimer: 'Règles indicatives configurables, non validées médicalement.' },
      averages: { energyBefore: m.energyBefore, energyAfter: m.energyAfter, enjoyment: m.enjoyment, mood: m.mood, fatigueMorning: m.fatigueMorning, fatigueEvening: m.fatigueEvening, muscleFatigue: m.muscleFatigue, wakePain: m.wakePain, sleepQuality: m.sleepQuality, sleepHours: m.sleepHours, stress: m.stress, mentalLoad: m.mentalLoad, muscleRecovery: m.muscleRecovery, motivation: m.motivation, restingHR: m.restingHR, hrv: m.hrv, baselineRestingHR: m.baselineRestingHR, baselineHRV: m.baselineHRV },
      pains: exportPains(m, o), unusualSymptoms: m.unusualSymptoms, daysLogged: m.recoveryDays, checkins: m.checkins,
      ...(o.dailyCheckins ? { daily: dailyEntries(m, o) } : {}),
    };
  }
  if (o.recoveryActivities) out.recoveryActivities = recoveryActivitiesBlock(m, o);
  if (o.bodyMap) out.bodyMap = bodyMapBlock(m, o);
  if (o.careVisits) out.careVisits = careVisitsBlock(m, o);
  if (o.rehab) out.rehab = rehabBlock(m, o);
  if (o.restrictions) out.restrictions = restrictionsBlock(m, o);
  Object.assign(out, insightsBlocks(m, o));
  if (o.dailyCheckins && !o.recovery) out.dailyCheckins = dailyEntries(m, o); // sinon dans recovery.daily (compatibilité 1.0)
  return out;
}

function commonTailJSON(m: WeekMetrics, o: ExportOptions): Record<string, any> {
  const out: Record<string, any> = {};
  if (withWeight(m, o)) out.weeklyWeight = weeklyWeightReportJSON(m.end);
  if (o.bodyComp) out.bodyComposition = { disclaimer: 'Estimations par impédancemétrie (balance grand public), non cliniques.', entries: historicalBody(m).map(({ isDemo, ...b }) => b) };
  if (o.references || o.sensitiveReferences) out.references = getState().references.filter((r) => (r.sensitive ? o.sensitiveReferences : o.references)).map(({ isDemo, ...r }) => r);
  if (withNutrition(m, o)) out.nutrition = nutritionReportJSON(m.start, m.end, todayISO());
  if (withHydration(m, o)) out.hydration = hydrationReportJSON(m.start, m.end, todayISO());
  if (withSupplements(m, o)) out.supplements = supplementsReportJSON(m.start, m.end, todayISO());
  return out;
}

function recoveryMarkdown(m: WeekMetrics, o: ExportOptions, indicator: Indicator, title: string): string[] {
  const L: string[] = ['', title, ''];
  L.push(`- Indicateur (règles indicatives, non médicales) : **${LEVEL_LABEL[indicator.level]}** — ${indicator.reasons.join(' ')}`);
  L.push(`- Énergie avant séance ${v(m.energyBefore, '/5')} · après ${v(m.energyAfter, '/5')} · motivation ${v(m.motivation, '/5')} · plaisir à l’entraînement ${v(m.enjoyment, '/5')}`);
  L.push(`- Sommeil : qualité ${v(m.sleepQuality, '/5')}, durée ${v(m.sleepHours, ' h')} · Stress ${v(m.stress, '/5')} · Charge mentale ${v(m.mentalLoad, '/5')} · Récupération musculaire ${v(m.muscleRecovery, '/5')}`);
  L.push(`- Humeur ${v(m.mood, '/5')} · fatigue générale matin ${v(m.fatigueMorning, '/5')} / soir ${v(m.fatigueEvening, '/5')} · fatigue musculaire ${v(m.muscleFatigue, '/5')} · douleurs au réveil ${v(m.wakePain, '/10')}`);
  L.push(`- FC repos ${v(m.restingHR, ' bpm', 0)} (référence ${v(m.baselineRestingHR, ' bpm', 0)}) · HRV ${v(m.hrv, ' ms', 0)} (référence ${v(m.baselineHRV, ' ms', 0)})`);
  L.push(`- Jours de suivi renseignés : ${m.recoveryDays}/7 · check-ins avant séance : ${m.checkins}`);
  const pz = exportPains(m, o);
  if (pz.length) { L.push('- Douleurs :'); pz.forEach((p) => L.push(`  - ${p.date} · ${p.source} : ${p.location ? p.location + ' ' : ''}${p.intensity}/10${p.comment ? ` — ${p.comment}` : ''}`)); }
  else L.push('- Douleurs : aucune enregistrée');
  if (m.unusualSymptoms.length) L.push(`- Symptômes inhabituels signalés : ${m.unusualSymptoms.join(' ; ')}`);
  if (o.cycle) {
    const rec = getState().recovery.filter((r) => r.date >= m.start && r.date <= m.end && (r.cycleDay || r.pmsSymptoms?.length));
    if (rec.length) L.push(`- Cycle (données sensibles, partagées volontairement) : ${rec.map((r) => `${r.date} J${r.cycleDay ?? '?'}${r.pmsSymptoms?.length ? ` (${r.pmsSymptoms.join(', ')})` : ''}`).join(' ; ')}`);
  }
  return L;
}

const MODULE_STATUS_FR: Record<string, string> = { data: 'données présentes', noData: 'aucune donnée cette semaine', excluded: 'non inclus dans cet export' };

/** Bilan 1.9 sans programme : JSON (un seul contrat, champs du programme à null, jamais d'adhérence artificielle). */
function buildCalendarJSON(inp: ReportInput): any {
  const { metrics: m, prev, indicator, review, options: o } = inp;
  const out: any = {
    format: REPORT_FORMAT, schemaVersion: REPORT_SCHEMA_VERSION, generatedAt: new Date().toISOString(), app: 'HYBRID 2027',
    coachInstruction: coachText(m, o),
    included: o,
    program: null,
    week: { basis: 'calendar', number: null, id: null, start: m.start, end: m.end, phase: null, isDeload: null },
    summary: {
      planned: null, completed: null, modified: null, skipped: null, missed: null, inProgress: null, upcoming: null,
      tonnageKg: null, setsDone: null, runKm: null, ergKm: null, totalDurationMin: null, durationKnownSessions: null, finishedSessions: null,
      avgTargetRPE: null, avgActualRPE: null, rpeGap: null,
      additional: { count: m.extra.count, inProgress: m.extra.inProgress, durationMin: m.extra.durationMin, durationKnownSessions: m.extra.durationKnown, load: m.extra.load, loadKnownSessions: m.extra.loadKnown, tonnageKg: m.extra.tonnageKg, setsDone: m.extra.setsDone, runKm: m.extra.runKm },
      totals: { realizedProgrammed: null, realizedAdditional: m.totals.realizedExtra, realizedTotal: m.totals.realizedTotal, adherencePct: null, durationMin: m.totals.durationMin, durationKnownSessions: m.totals.durationKnown, finishedSessions: m.totals.finished, load: m.totals.load, loadKnownSessions: m.totals.loadKnown, tonnageKg: m.totals.tonnageKg, setsDone: m.totals.setsDone, runKm: m.totals.runKm, ergKm: m.totals.ergKm },
    },
    modifications: null,
    constraintsNextWeek: review.constraintsNextWeek?.trim() || null,
    nullMeans: NULL_MEANS,
    modules: modulesBlock(m, o),
    notApplicable: [...NOT_APPLICABLE_WITHOUT_PROGRAM],
  };
  out.included = { ...o, plan: false, nextWeek: false, responseFormat: false };
  if (o.results) out.additionalSessions = m.extra.rows.map(extraResultJSON);
  Object.assign(out, wellnessJSON(m, o, indicator));
  if (o.progression) out.progression = { lifts: m.lifts, run: { km: m.extra.runKm, paceSecPerKm: m.runPaceSecKm, prev4WeeksPaceSecPerKm: m.prevRunPaceSecKm } };
  if (o.comparison) out.comparison = [m, ...prev].map((w) => ({ weekNumber: null, start: w.start, done: null, planned: null, additional: w.totals.realizedExtra, tonnageKg: w.totals.tonnageKg, runKm: w.totals.runKm, avgActualRPE: null, energyBefore: w.energyBefore, sleepQuality: w.sleepQuality, ...intakeWeek(w, o) }));
  if (o.questions) out.questions = exportQuestions(review, m, o).map((q) => ({ id: q.id, rule: q.rule, why: q.why, text: q.text, answer: review.answers[q.id] ?? null }));
  if (o.comments) out.comments = m.comments;
  Object.assign(out, commonTailJSON(m, o));
  out.expectedResponse = null;
  return out;
}

/** Bilan 1.9 sans programme : Markdown. */
function buildCalendarMarkdown(inp: ReportInput): string {
  const { metrics: m, prev, indicator, review, options: o } = inp;
  const mods = modulesBlock(m, o);
  const L: string[] = [];
  L.push(`# HYBRID 2027 — Bilan de la semaine du ${formatShort(m.start)} au ${formatShort(m.end)}`);
  L.push(`Période : ${formatShort(m.start)} → ${formatShort(m.end)} (lundi → dimanche) · Généré le ${new Date().toLocaleString('fr-CA')} · Format ${REPORT_FORMAT} v${REPORT_SCHEMA_VERSION}`);
  L.push('', '## Instruction pour le coach IA', '', `> ${coachText(m, o)}`);
  L.push('', '## 1. Contexte', '');
  L.push('- Programme d’entraînement : **aucun programme actif** cette semaine. Séances prescrites, adhérence et semaine suivante : *sans objet* (non applicables, jamais estimées).');
  L.push(`- Training : ${MODULE_STATUS_FR[mods.training.status]} · Wellness : ${MODULE_STATUS_FR[mods.wellness.status]} · Nutrition : ${MODULE_STATUS_FR[mods.nutrition.status]}${mods.nutrition.status === 'data' ? (mods.nutrition.menu ? ' (avec menu)' : ' (sans menu)') : ''} · Hydratation : ${MODULE_STATUS_FR[mods.nutrition.hydration.status]} · Suppléments : ${MODULE_STATUS_FR[mods.nutrition.supplements.status]}`);
  L.push('- Convention : « non renseigné » = donnée inconnue ; 0 = valeur réellement nulle ; « sans objet » = non applicable.');
  L.push('', '## 2. Entraînements de la semaine (spontanés, sans programme)', '');
  if (m.extra.rows.length) {
    L.push(`- ${m.extra.count} entraînement(s) réalisé(s) · durée ${v(m.extra.durationMin, ' min', 0)} (renseignée pour ${m.extra.durationKnown}/${m.extra.count}) · charge ${v(m.extra.load, '', 0)} (calculable pour ${m.extra.loadKnown}/${m.extra.count}) · volume ${v(m.totals.tonnageKg, ' kg')} · course ${v(m.totals.runKm, ' km', 2)}`);
    if (o.results) L.push('', extrasToMarkdown(m));
  } else L.push('- Aucun entraînement enregistré cette semaine.');
  if (o.recovery) L.push(...recoveryMarkdown(m, o, indicator, '## 3. Indicateurs Wellness de la semaine'));
  L.push(...wellnessMarkdown(m, o));
  L.push(...bodyMapMarkdown(m, o));
  L.push(...careMarkdown(m, o));
  L.push(...insightsMarkdown(m, o));
  if (o.progression && m.lifts.length) { L.push('', '## Progression', ''); m.lifts.slice(0, 10).forEach((l) => L.push(`- ${l.name} : meilleure série ${l.topSet} → 1RM estimé ${v(l.bestE1RM, ' kg')} (précédent ${v(l.prevBestE1RM, ' kg')})`)); }
  if (o.comparison && prev.length) {
    L.push('', '## Comparaison avec les semaines précédentes', '', '| Semaine du | Entraînements | Volume (kg) | Course (km) | Énergie avant | Sommeil |' + nutHead(o), '|---|---|---|---|---|---|' + nutSep(o));
    [m, ...prev].forEach((w) => L.push(`| ${formatShort(w.start)} | ${w.totals.realizedExtra} | ${w.totals.tonnageKg ?? '—'} | ${w.totals.runKm ?? '—'} | ${w.energyBefore ?? '—'} | ${w.sleepQuality ?? '—'} |${nutCells(w, o)}`));
    L.push(...nutLegend(o));
  }
  if (o.questions) {
    L.push('', '## Questions adaptatives et réponses', '');
    const qs = exportQuestions(review, m, o);
    if (qs.length) qs.forEach((q, i) => L.push(`${i + 1}. ${q.text}  \n   _Déclencheur : ${q.why}_  \n   **Réponse :** ${review.answers[q.id] || 'sans réponse'}`));
    else L.push('Aucune question cette semaine.');
  }
  if (o.comments && m.comments.length) { L.push('', '## Commentaires importants', ''); m.comments.forEach((x) => L.push(`- ${x}`)); }
  L.push('', '## Contraintes de la semaine prochaine', '', review.constraintsNextWeek?.trim() || 'Aucune contrainte signalée.');
  L.push(...bodyMarkdown(m, o));
  if (withNutrition(m, o)) L.push(...nutritionReportMarkdown(m.start, m.end, todayISO()));
  else if (o.nutrition) L.push('', '## Nutrition', '', '- Aucun menu ni repas enregistré cette semaine.');
  L.push(...intakeMarkdown(m, o));
  if (o.references || o.sensitiveReferences) {
    const refs = getState().references.filter((r) => (r.sensitive ? o.sensitiveReferences : o.references));
    if (refs.length) { L.push('', '## Références', ''); refs.forEach((r) => L.push(`- ${r.date} · ${r.title}${r.value ? ` : ${r.value}` : ''}${r.note ? ` — ${r.note}` : ''}`)); }
  }
  L.push('', '## Réponse attendue', '', 'Aucun ajustement de programme possible (pas de programme actif). Réponds en texte ; si un programme est souhaité, joins-le au format hybrid2027.program ; un menu, au format hybrid2027.nutritionPlan.');
  return L.join('\n');
}
