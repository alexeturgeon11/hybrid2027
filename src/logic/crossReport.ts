/**
 * Croisement Sport, Wellness et Nutrition par date locale (hybrid2027.weeklyReport 1.12, app 1.2.8).
 * L'application collecte et structure : faits, moyennes et couverture seulement. Aucun score, aucune cible, aucune corrélation interprétée.
 * Une journée non renseignée n'est jamais un zéro ; un total incomplet est un minimum et n'entre dans aucune moyenne.
 */
import type { ISODate } from '../types';
import { getState } from '../db';
import { addDays, localDay } from './dates';
import { MacroKey } from './nutrition';
import { dayJournal, logTotals } from './nutritionLog';
import { hydrationReportJSON } from './intakeReport';
import { waterTotal } from './intake';
import { allWeeks, sessionDate, versionsOf, weekStart } from './program';
import { isRealized } from './readiness';

/** complete = tous les repas prévus sont documentés ; partial = une partie ; noReference = repas notés sans repas prévu (exhaustivité inconnue) ; notLogged = aucune saisie. */
export type NutritionDayStatus = 'complete' | 'partial' | 'noReference' | 'notLogged';

const CORE: [MacroKey, string][] = [['kcal', 'consumedKcal'], ['proteinG', 'consumedProteinG'], ['carbsG', 'consumedCarbsG'], ['fatG', 'consumedFatG']];
export const CONSUMED_KEYS = CORE.map(([, k]) => k);
/** Observations minimales par groupe pour afficher une moyenne (même seuil que Tendances). */
export const MIN_GROUP_OBS = 3;

/** Champs Nutrition d'une ligne quotidienne : consommation confirmée seulement, avec son état. */
export function nutritionDay(date: ISODate, today: ISODate) {
  const j = dayJournal(date); const c = j.counts;
  const logs = getState().nutritionLogs.filter((l) => l.date === date);
  const eaten = logs.filter((l) => l.status !== 'not_eaten');
  const status: NutritionDayStatus = !logs.length ? 'notLogged' : !c.planned ? 'noReference' : c.notLogged ? 'partial' : 'complete';
  const unknown = eaten.filter((l) => { const t = logTotals(l); return CORE.some(([k]) => t[k].value === null || t[k].unknown > 0); }).length;
  // « Pas mangé » seul, sur une journée incomplète, ne dit rien de l'apport du jour : null, pas 0
  const known = eaten.length > 0 || status === 'complete';
  return {
    nutritionStatus: status,
    mealsPlanned: c.planned, mealsDocumented: c.documented, mealsOffMenu: c.spontaneous,
    mealsPendingAnalysis: c.pendingAnalysis, mealsUnknownValues: unknown,
    mealsEstimated: eaten.filter((l) => l.ownValues?.source === 'ai_estimate' || (l.extras || []).some((e) => e.values.source === 'ai_estimate') || ((l.status === 'eaten_as_planned' || l.status === 'eaten_modified') && [l.planned?.mealValues, l.planned?.recipePerServing].some((v) => v?.source === 'ai_estimate'))).length,
    ...Object.fromEntries(CORE.map(([k, name]) => [name, known ? j.consumed[k].value : null])),
    consumedComplete: status === 'complete' && unknown === 0 && date < today,
  };
}

/** training = au moins une séance réalisée ; plannedRest = repos prévu au programme, sans séance enregistrée ; undetermined = on ne sait pas. */
export type DayType = 'training' | 'plannedRest' | 'undetermined';

/**
 * Une absence de séance n'est jamais, à elle seule, un repos (IN-06). Le repos doit avoir été prévu par le programme tel qu'il existait ce jour-là :
 * un programme importé ou modifié après coup ne transforme pas le passé. En cas de doute (journée en cours, séance prévue non réalisée ou commencée,
 * semaine vide ou séance sans jour, deux programmes en désaccord) : undetermined.
 */
export function dayType(date: ISODate, today: ISODate): DayType {
  const s = getState();
  const logs = s.logs.filter((l) => l.date === date);
  if (logs.some(isRealized)) return 'training';
  if (date >= today || logs.some((l) => l.status !== 'skipped')) return 'undetermined';
  let rest = false;
  for (const p of s.programs) {
    const c = versionsOf(p.id).filter((v) => localDay(v.createdAt) <= date).pop()?.content;
    if (!c) continue;
    const weeks = allWeeks(c);
    if (weeks.some((w) => w.sessions.some((x) => (x.date || x.day) && sessionDate(c, w, x) === date))) return 'undetermined';
    const week = weeks.find((w) => { const start = weekStart(c, w.number); return date >= start && date <= addDays(start, 6); });
    if (!week || date < c.startDate) continue;
    if (!week.sessions.length || week.sessions.some((x) => !x.date && !x.day)) return 'undetermined';
    rest = true;
  }
  return rest ? 'plannedRest' : 'undetermined';
}

type Row = Record<string, any>;
/** Valeur utilisable dans une moyenne : apports des journées complètes, eau hors journée en cours. */
export function usable(row: Row, key: string): number | null {
  const v = row[key];
  if (typeof v !== 'number') return null;
  if (CONSUMED_KEYS.includes(key) && !row.consumedComplete) return null;
  if (key === 'waterMl' && row.inProgress) return null;
  return v;
}
const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

const GROUP_KEYS = ['trainingLoad', ...CONSUMED_KEYS, 'waterMl', 'wakeEnergy', 'physicalEnergy', 'fatigueEvening', 'sleepHours', 'sleepQuality', 'readiness'];
/** Jours d'entraînement et repos prévus : moyennes factuelles, avec n ; journées indéterminées comptées à part et exclues. null si l'historique des séances n'est pas inclus. */
export function dayTypes(rows: Row[]) {
  if (!rows.some((r) => 'dayType' in r)) return null;
  const group = (list: Row[]) => ({
    days: list.length,
    metrics: Object.fromEntries(GROUP_KEYS.filter((k) => rows.some((r) => k in r)).map((k) => {
      const v = list.map((r) => usable(r, k)).filter((x): x is number => x !== null);
      return [k, { mean: v.length >= MIN_GROUP_OBS ? mean(v) : null, n: v.length }];
    })),
  });
  return {
    training: group(rows.filter((r) => r.dayType === 'training')),
    rest: group(rows.filter((r) => r.dayType === 'plannedRest')),
    undetermined: { days: rows.filter((r) => r.dayType === 'undetermined').length },
    minObservations: MIN_GROUP_OBS,
    note: `training = au moins une séance réalisée ; rest = repos prévu au programme, sans séance enregistrée ; undetermined = activité non renseignée ou indéterminée, exclue des deux moyennes. mean = null si n < ${MIN_GROUP_OBS}. Différences descriptives : elles ne prouvent aucune cause.`,
  };
}

/** Nutrition et hydratation d'une semaine, pour la comparaison multi-semaines. */
export function weekNutrition(start: ISODate, end: ISODate, today: ISODate) {
  const rows: Row[] = []; for (let d = start; d <= end && d <= today; d = addDays(d, 1)) rows.push(nutritionDay(d, today));
  const full = rows.filter((r) => r.consumedComplete);
  const avg = (k: string) => mean(full.map((r) => r[k]));
  return {
    daysWithEntries: rows.filter((r) => r.nutritionStatus !== 'notLogged').length, completeDays: full.length,
    avgKcal: avg('consumedKcal'), avgProteinG: avg('consumedProteinG'), avgCarbsG: avg('consumedCarbsG'), avgFatG: avg('consumedFatG'),
  };
}
export function weekHydration(start: ISODate, end: ISODate, today: ISODate) {
  const s = hydrationReportJSON(start, end, today).summary;
  return { daysDocumented: s.daysDocumented, avgMl: s.averageMlDocumentedDays };
}
export const waterDay = (date: ISODate) => waterTotal(date);

export const CROSS_NUTRITION_NOTE = 'Nutrition par jour : consommation confirmée seulement. nutritionStatus : complete = tous les repas prévus documentés ; partial = une partie ; noReference = repas notés sans menu ce jour-là (exhaustivité inconnue) ; notLogged = aucune saisie (ni jeûne, ni zéro). consumed… = total des valeurs connues ; si consumedComplete = false, c’est un minimum, exclu des moyennes.';
export const CROSS_TYPE_NOTE = 'dayType : training = au moins une séance réalisée ; plannedRest = repos prévu au programme en vigueur ce jour-là, sans séance enregistrée ; undetermined = on ignore s’il y a eu une activité (sessionsRealized et trainingLoad à 0 signifient alors « rien d’enregistré », pas « repos »).';
export const CROSS_WATER_NOTE = 'waterMl = null : eau non notée.';
export const CROSS_DAY_NOTE = 'inProgress = journée de l’export, peut-être incomplète. Sommeil, HRV et énergie au réveil décrivent la nuit qui précède la date.';
export const JOINT_COACH_NOTE = 'Analyse ensemble l’entraînement, la récupération et la nutrition lorsque ces données sont présentes et suffisantes, en les reliant par date. Décris des faits et des tendances : une association n’est jamais une preuve de cause. Tiens compte de la couverture : une journée non renseignée, partielle ou en attente d’analyse n’est ni un jeûne ni un oubli, et un total partiel est un minimum. Un jour sans séance enregistrée n’est un repos que s’il était prévu ; sinon, l’activité est indéterminée. Si les données ne suffisent pas, dis-le au lieu de conclure. Priorités : performance, énergie, récupération, santé et plaisir, jamais le poids. Propose peu d’ajustements, réalistes, chacun relié à une observation du bilan, sans recommandation médicale. Ce sont des propositions : l’utilisatrice décide.';

const n0 = (x: unknown) => (typeof x === 'number' ? String(Math.round(x)) : '—');
const n1 = (x: unknown) => (typeof x === 'number' ? String(Math.round(x * 10) / 10).replace('.', ',') : '—');
const STATUS_MD: Record<NutritionDayStatus, string> = { complete: 'complet', partial: 'partiel', noReference: 'sans menu', notLogged: '—' };
const eatenCell = (k: string) => (r: Row) => (typeof r[k] !== 'number' ? '—' : `${r.consumedComplete ? '' : '≥ '}${Math.round(r[k])}`);
const TYPE_MD: Record<DayType, string> = { training: 'entraînement', plannedRest: 'repos prévu', undetermined: 'indéterminé' };
/** Séances et charge d'une journée indéterminée : non renseignées, pas zéro. */
const sportCell = (k: string) => (r: Row) => (r.dayType === 'undetermined' ? '—' : n0(r[k]));
const COLS: { k: string; l: string; f: (r: Row) => string }[] = [
  { k: 'dayType', l: 'Type de jour', f: (r) => TYPE_MD[r.dayType as DayType] ?? '—' }, { k: 'sessionsRealized', l: 'Séances', f: sportCell('sessionsRealized') }, { k: 'trainingLoad', l: 'Charge', f: sportCell('trainingLoad') },
  { k: 'sleepHours', l: 'Sommeil (h)', f: (r) => n1(r.sleepHours) }, { k: 'wakeEnergy', l: 'Énergie réveil', f: (r) => n1(r.wakeEnergy) }, { k: 'physicalEnergy', l: 'Énergie phys.', f: (r) => n1(r.physicalEnergy) },
  { k: 'fatigueEvening', l: 'Fatigue soir', f: (r) => n1(r.fatigueEvening) }, { k: 'hrv', l: 'HRV', f: (r) => n0(r.hrv) }, { k: 'readiness', l: 'Readiness', f: (r) => n0(r.readiness) },
  { k: 'bodyMapPainMax', l: 'Douleur max', f: (r) => n0(r.bodyMapPainMax) },
  { k: 'nutritionStatus', l: 'Repas notés', f: (r) => (r.nutritionStatus === 'notLogged' ? '—' : `${STATUS_MD[r.nutritionStatus as NutritionDayStatus]}${r.mealsPlanned ? ` ${r.mealsDocumented}/${r.mealsPlanned}` : ''}${r.mealsPendingAnalysis ? `, ${r.mealsPendingAnalysis} en attente` : ''}`) },
  { k: 'consumedKcal', l: 'kcal', f: eatenCell('consumedKcal') }, { k: 'consumedProteinG', l: 'Prot. (g)', f: eatenCell('consumedProteinG') }, { k: 'consumedCarbsG', l: 'Gluc. (g)', f: eatenCell('consumedCarbsG') }, { k: 'consumedFatG', l: 'Lip. (g)', f: eatenCell('consumedFatG') },
  { k: 'waterMl', l: 'Eau (ml)', f: (r) => n0(r.waterMl) },
];
const GROUP_LABEL: Record<string, string> = { trainingLoad: 'Charge', consumedKcal: 'Énergie consommée (kcal)', consumedProteinG: 'Protéines (g)', consumedCarbsG: 'Glucides (g)', consumedFatG: 'Lipides (g)', waterMl: 'Eau (ml)', wakeEnergy: 'Énergie au réveil (/5)', physicalEnergy: 'Énergie physique (/5)', fatigueEvening: 'Fatigue du soir (/5)', sleepHours: 'Sommeil (h)', sleepQuality: 'Qualité du sommeil (/5)', readiness: 'Readiness (/100)' };

/** Une ligne sans séance ni aucune saisie n'apporte rien au tableau. */
const hasData = (r: Row) => COLS.some(({ k }) => (k === 'nutritionStatus' ? r[k] && r[k] !== 'notLogged' : typeof r[k] === 'number' && (r[k] !== 0 || k === 'waterMl' || k === 'bodyMapPainMax')));

/** Tableaux Markdown : le rapport copié dans le coach suffit, sans le fichier JSON. */
export function crossMarkdown(ca: { from: string; to: string; daily: Row[]; dayTypes?: ReturnType<typeof dayTypes> }): string[] {
  const rows = ca.daily.filter(hasData);
  const cols = COLS.filter((c) => rows.some((r) => c.k in r && c.f(r) !== '—'));
  const L = ['', '## Données croisées par jour (28 jours)', '', `${ca.from} → ${ca.to} · ${rows.length} jour(s) avec une séance ou une saisie sur ${ca.daily.length}. « — » = non renseigné (jamais 0) ; « ≥ » = total partiel, donc un minimum. Un jour ou une colonne absents n’ont aucune valeur. Une association entre deux colonnes ne prouve pas une cause.`];
  if (rows.length && cols.length) L.push('', `| Jour | ${cols.map((c) => c.l).join(' | ')} |`, `|---|${cols.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.date}${r.inProgress ? ' (en cours)' : ''} | ${cols.map((c) => c.f(r)).join(' | ')} |`));
  const t = ca.dayTypes;
  if (t && (t.training.days || t.rest.days)) {
    const cell = (x: { mean: number | null; n: number }) => `${n1(x.mean)} (n=${x.n})`;
    const keys = Object.keys(t.training.metrics).filter((k) => t.training.metrics[k].n || t.rest.metrics[k].n);
    L.push('', `Jours d’entraînement et repos prévus (moyenne si n ≥ ${t.minObservations} ; apports des journées complètes seulement). ${t.undetermined.days} journée(s) indéterminée(s), sans séance enregistrée ni repos prévu confirmé, exclue(s) de cette comparaison :`, '', `| Mesure | Entraînement (${t.training.days} j) | Repos prévu (${t.rest.days} j) |`, '|---|---|---|', ...keys.map((k) => `| ${GROUP_LABEL[k] ?? k} | ${cell(t.training.metrics[k])} | ${cell(t.rest.metrics[k])} |`));
  }
  return L;
}
