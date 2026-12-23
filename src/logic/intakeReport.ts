/**
 * Sections Hydratation et Suppléments du bilan hebdomadaire (hybrid2027.weeklyReport 1.10, app 1.2.6).
 * Ajouts facultatifs et rétrocompatibles, exclus séparément à l'export. Aucun score, aucune cible. Croisement par jour : crossReport.ts.
 */
import type { ISODate } from '../types';
import { getState } from '../db';
import { addDays } from './dates';
import { fmtDose, fmtMl, supplementLogsOn, waterTotal } from './intake';

export const HYDRATION_REPORT_NOTE = 'Hydratation : eau notée par l’utilisatrice, en ml. totalMl = null et documented = false : aucune saisie ce jour-là (ce n’est pas 0) ; 0 = zéro réellement noté. La moyenne porte seulement sur les journées documentées. inProgress = journée de l’export, peut-être incomplète. Aucune cible n’est définie dans l’application.';
export const SUPPLEMENTS_REPORT_NOTE = 'Suppléments : prises confirmées par l’utilisatrice, avec le nom et la quantité au moment de la confirmation. Une prise absente est « non confirmée », pas « non prise ». quantity ou unit = null : non précisé. Aucun score d’adhérence.';
export const INTAKE_COACH_NOTE = 'L’hydratation et les suppléments sont fournis comme contexte : ne calcule pas de besoins hydriques, ne propose pas de dose et n’interprète pas une absence de saisie comme un oubli.';

const week = (start: ISODate, end: ISODate): ISODate[] => { const out: ISODate[] = []; for (let d = start; d <= end && out.length < 31; d = addDays(d, 1)) out.push(d); return out; };
export const hasHydrationData = (start: ISODate, end: ISODate) => getState().hydrationLogs.some((l) => l.date >= start && l.date <= end);
export const hasSupplementData = (start: ISODate, end: ISODate) => getState().supplementLogs.some((l) => l.date >= start && l.date <= end);

export function hydrationReportJSON(start: ISODate, end: ISODate, today: ISODate) {
  const days = week(start, end).map((date) => { const t = waterTotal(date); return { date, documented: t !== null, totalMl: t, ...(date === today ? { inProgress: true } : {}) }; });
  const doc = days.filter((d) => d.totalMl !== null);
  return {
    note: HYDRATION_REPORT_NOTE, unit: 'ml',
    summary: { daysDocumented: doc.length, averageMlDocumentedDays: doc.length ? Math.round(doc.reduce((a, d) => a + (d.totalMl as number), 0) / doc.length) : null },
    days,
  };
}

export function supplementsReportJSON(start: ISODate, end: ISODate, today: ISODate) {
  return {
    note: SUPPLEMENTS_REPORT_NOTE,
    days: week(start, end).map((date) => ({
      date, ...(date === today ? { inProgress: true } : {}),
      confirmed: supplementLogsOn(date).sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((l) => ({ supplementId: l.supplementId, name: l.name, quantity: l.quantity, unit: l.unit })),
    })),
  };
}

const cell = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ');

export function hydrationReportMarkdown(start: ISODate, end: ISODate, today: ISODate): string[] {
  const h = hydrationReportJSON(start, end, today);
  return ['', '## Hydratation', '', `> ${HYDRATION_REPORT_NOTE}`, '',
    `Journées documentées : ${h.summary.daysDocumented}/${h.days.length} · moyenne des journées documentées : ${h.summary.averageMlDocumentedDays === null ? 'non renseignée' : fmtMl(h.summary.averageMlDocumentedDays)}`, '',
    '| Jour | Eau notée |', '|---|---|', ...h.days.map((d) => `| ${d.date} | ${d.totalMl === null ? (d.date > today ? 'à venir' : 'non renseigné') : fmtMl(d.totalMl)}${d.inProgress ? ' (journée en cours)' : ''} |`)];
}

export function supplementsReportMarkdown(start: ISODate, end: ISODate, today: ISODate): string[] {
  const s = supplementsReportJSON(start, end, today);
  return ['', '## Suppléments', '', `> ${SUPPLEMENTS_REPORT_NOTE}`, '', '| Jour | Prises confirmées |', '|---|---|',
    ...s.days.map((d) => `| ${d.date} | ${d.confirmed.length ? d.confirmed.map((c) => cell(`${c.name}${fmtDose(c) ? ` (${fmtDose(c)})` : ''}`)).join(' ; ') : d.date > today ? 'à venir' : 'aucune prise confirmée'}${d.inProgress ? ' (journée en cours)' : ''} |`)];
}
