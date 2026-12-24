/**
 * Poids hebdomadaire (V1.2.7) : indicateur contextuel et facultatif. Aucun objectif, aucune évaluation, aucun calcul de besoins ni de Readiness.
 * Une pesée est une BodyCompEntry marquée `weekly`, avec le poids seul. Les autres entrées du même store (imports CSV, anciennes saisies) sont les « données historiques ».
 */
import type { BodyCompEntry, ISODate } from '../types';
import { getState, saveSettings, write } from '../db';
import { addDays, formatDayShort, isValidISODate, isoDow, todayISO } from './dates';

const KG_PER_LB = 0.45359237;
export const MIN_LB = 44, MAX_LB = 660;
/** Conservation en kg (2 décimales) et affichage en lb (1 décimale) : l'aller-retour redonne toujours la valeur saisie. */
export const lbToKg = (lb: number) => Math.round(lb * KG_PER_LB * 100) / 100;
export const kgToLb = (kg: number) => Math.round((kg / KG_PER_LB) * 10) / 10;
export const fmtLb = (kg: number) => `${kgToLb(kg).toLocaleString('fr-CA', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} lb`;
export const validLb = (lb: unknown): lb is number => typeof lb === 'number' && Number.isFinite(lb) && lb >= MIN_LB && lb <= MAX_LB;

type WeighIn = BodyCompEntry & { weightKg: number };
const isWeighIn = (b: BodyCompEntry): b is WeighIn => !!b.weekly && typeof b.weightKg === 'number';
const desc = (a: BodyCompEntry, b: BodyCompEntry) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
export const weighIns = (): WeighIn[] => getState().bodycomp.filter(isWeighIn).sort(desc);
export const historicalMeasures = (): BodyCompEntry[] => getState().bodycomp.filter((b) => !b.weekly).sort(desc);
export const weighInOn = (date: ISODate) => weighIns().find((b) => b.date === date);
/** Identifiant tiré de la date : deux enregistrements pour la même date ne peuvent pas coexister. */
export const weighInId = (date: ISODate) => `weigh:${date}`;

/** Enregistre ou corrige une pesée. Une autre pesée à cette date n'est remplacée que si `replace` est demandé. */
export async function saveWeighIn(date: ISODate, lb: number | undefined, opts: { editId?: string; replace?: boolean } = {}): Promise<void> {
  if (!isValidISODate(date)) throw new Error('Date invalide.');
  if (date > todayISO()) throw new Error('La date ne peut pas être à venir.');
  if (!validLb(lb)) throw new Error(`Poids attendu entre ${MIN_LB} et ${MAX_LB} lb.`);
  const other = weighIns().find((b) => b.date === date && b.id !== opts.editId);
  if (other && !opts.replace) throw new Error(`Une pesée est déjà notée le ${formatDayShort(date)}.`);
  const id = weighInId(date);
  const gone = [opts.editId, other?.id].filter((x): x is string => !!x && x !== id);
  await write([{ store: 'bodycomp', del: gone, put: [{ id, date, weightKg: lbToKg(lb), source: 'manual', weekly: true } satisfies BodyCompEntry] }]);
}

/* ------------------------------ Rappel du dimanche ------------------------------ */

/** Le dimanche seulement, tant qu'aucun poids du jour n'est noté et que le rappel n'est pas ignoré. Jamais de relance un autre jour. */
export function weighInReminderDue(today: ISODate): boolean {
  if (isoDow(today) !== 7) return false;
  const s = getState();
  if (s.settings.weighIn?.ignoredOn === today) return false;
  return !s.bodycomp.some((b) => b.date === today && typeof b.weightKg === 'number' && !b.isDemo);
}
/** « Ignorer » est gardé dans les réglages (donc dans la sauvegarde), jamais comme une mesure. */
export const ignoreWeighIn = (sunday: ISODate) => saveSettings({ weighIn: { ignoredOn: sunday } });
export const unignoreWeighIn = () => saveSettings({ weighIn: undefined });
export const lastSunday = (today: ISODate): ISODate => addDays(today, -(isoDow(today) % 7));

/* ------------------------------ Bilan hebdomadaire (1.11) ------------------------------ */

const REPORT_DAYS = 84; // 12 semaines, semaine du bilan comprise
export const WEIGHT_COACH_NOTE = 'Le poids hebdomadaire est un indicateur contextuel facultatif. Il ne constitue pas un objectif de performance et ne doit jamais, à lui seul, déclencher une recommandation de restriction calorique ou de modification nutritionnelle.';
export const WEIGHT_REPORT_NOTE = 'Pesées facultatives notées par l’utilisatrice (repère : dimanche matin, au réveil), sur 12 semaines au plus. Une semaine sans pesée est non renseignée, pas une valeur nulle. Aucun objectif de poids n’est défini dans l’application.';
const inReport = (end: ISODate) => weighIns().filter((b) => b.date <= end && b.date > addDays(end, -REPORT_DAYS)).reverse();
export const hasWeighInData = (end: ISODate) => inReport(end).length > 0;
export const weeklyWeightReportJSON = (end: ISODate) => ({
  note: WEIGHT_REPORT_NOTE, unit: 'kg', period: { start: addDays(end, 1 - REPORT_DAYS), end },
  entries: inReport(end).map((b) => ({ date: b.date, weightKg: b.weightKg, weightLb: kgToLb(b.weightKg) })),
});
export const weeklyWeightReportMarkdown = (end: ISODate): string[] => ['', '## Poids hebdomadaire', '', `> ${WEIGHT_REPORT_NOTE}`, '', '| Date | Poids |', '|---|---|',
  ...inReport(end).map((b) => `| ${b.date} | ${fmtLb(b.weightKg)} (${b.weightKg} kg) |`)];
