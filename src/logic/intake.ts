/**
 * Hydratation et suppléments (V1.2.6).
 *
 * Une seule source pour Aujourd'hui, le Journal et le bilan : hydrationLogs, supplements, supplementLogs.
 *  • eau : un enregistrement par ajout ; le total est toujours calculé, jamais stocké ;
 *  • aucune saisie = « non renseigné » (null) ; une saisie de 0 ml = zéro réel ;
 *  • supplément : la prise garde une copie du nom, de la quantité et de l'unité → modifier ou archiver la routine ne change jamais le passé ;
 *  • une prise par supplément et par jour (identifiant stable) ; case non cochée = prise non confirmée, rien n'est enregistré ;
 *  • aucune cible, aucun rappel, aucun score, aucun conseil de dose.
 */
import type { HydrationLog, ISODate, SupplementDef, SupplementLog } from '../types';
import { del, getState, put, saveSettings } from '../db';
import { todayISO, uid } from './dates';

export const DEFAULT_QUICK_ML = [250, 500, 750];
export const MAX_ML = 5000;
export const SUPPLEMENT_UNITS = ['capsule', 'comprimé', 'scoop', 'g', 'mg', 'ml', 'goutte'];

const now = () => new Date().toISOString();
const pad = (n: number) => String(n).padStart(2, '0');

/** Écritures à la suite : deux touchers rapides relisent chacun l'état à jour (aucun ajout perdu, aucune annulation en double). */
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn, fn);
  chain = p.catch(() => undefined);
  return p;
}
function assertDay(date: ISODate) { if (date > todayISO()) throw new Error('Une journée à venir ne peut pas être remplie.'); }

/* ------------------------------ Hydratation ------------------------------ */

export const validMl = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= MAX_ML;
export const fmtMl = (v: number) => `${v.toLocaleString('fr-CA')} ml`;

/** Les trois quantités rapides (réglages), ou celles par défaut. */
export function quickAmounts(): number[] {
  const q = getState().settings.hydration?.quickMl;
  return Array.isArray(q) && q.length === 3 && q.every((x) => validMl(x, 1)) ? q : DEFAULT_QUICK_ML;
}
export async function saveQuickAmounts(q: (number | undefined)[]): Promise<void> {
  if (q.length !== 3 || !q.every((x) => validMl(x, 1))) throw new Error(`Chaque quantité doit être un nombre entier de 1 à ${MAX_ML} ml.`);
  await saveSettings({ hydration: { quickMl: q as number[] } });
}

export const waterOn = (date: ISODate): HydrationLog[] => getState().hydrationLogs.filter((l) => l.date === date).sort((a, b) => a.seq - b.seq || a.createdAt.localeCompare(b.createdAt));
/** Total du jour ; null = aucune saisie (différent de 0). */
export function waterTotal(date: ISODate): number | null {
  const l = waterOn(date);
  return l.length ? l.reduce((a, x) => a + (Number(x.ml) || 0), 0) : null;
}

/** Ajout. `id` est créé avant l'écriture : une nouvelle tentative ne peut pas créer de doublon. */
export function addWater(date: ISODate, ml: number, id = uid('eau')): Promise<void> {
  return serial(async () => {
    assertDay(date);
    if (!validMl(ml)) throw new Error(`La quantité doit être un nombre entier de 0 à ${MAX_ML} ml.`);
    if (getState().hydrationLogs.some((l) => l.id === id)) return;
    const d = new Date(); const t = now();
    const seq = waterOn(date).reduce((a, l) => Math.max(a, l.seq), 0) + 1;
    await put('hydrationLogs', { id, date, ml, seq, ...(date === todayISO() ? { at: `${pad(d.getHours())}:${pad(d.getMinutes())}` } : {}), createdAt: t, updatedAt: t } satisfies HydrationLog);
  });
}
export function updateWater(id: string, ml: number): Promise<void> {
  return serial(async () => {
    if (!validMl(ml)) throw new Error(`La quantité doit être un nombre entier de 0 à ${MAX_ML} ml.`);
    const cur = getState().hydrationLogs.find((l) => l.id === id);
    if (!cur) throw new Error('Cette saisie n’existe plus.');
    await put('hydrationLogs', { ...cur, ml, updatedAt: now() });
  });
}
/** Supprime une saisie et la retourne (pour « Rétablir »). */
export function removeWater(id: string): Promise<HydrationLog | undefined> {
  return serial(async () => {
    const cur = getState().hydrationLogs.find((l) => l.id === id);
    if (cur) await del('hydrationLogs', id);
    return cur;
  });
}
/** Annule le dernier ajout de la journée. */
export function undoLastWater(date: ISODate): Promise<HydrationLog | undefined> {
  return serial(async () => {
    const last = waterOn(date).pop();
    if (last) await del('hydrationLogs', last.id);
    return last;
  });
}
export const restoreWater = (l: HydrationLog) => serial(() => put('hydrationLogs', l));

/* ------------------------------ Suppléments : routine ------------------------------ */

const byOrder = (a: SupplementDef, b: SupplementDef) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);
export const activeSupplements = () => getState().supplements.filter((s) => !s.archived).sort(byOrder);
export const archivedSupplements = () => getState().supplements.filter((s) => s.archived).sort((a, b) => a.name.localeCompare(b.name, 'fr'));

const nextOrder = () => activeSupplements().reduce((a, s) => Math.max(a, s.order), 0) + 1;

export interface SupplementDraft { name: string; quantity?: number; unit?: string }
/** Crée ou modifie un supplément. N'écrit que dans la routine : les prises déjà confirmées gardent leur copie. */
export function saveSupplement(d: SupplementDraft, id?: string, newId = uid('supp')): Promise<void> {
  return serial(async () => {
    const name = d.name.trim(); if (!name) throw new Error('Donnez un nom au supplément.');
    if (d.quantity !== undefined && !(Number.isFinite(d.quantity) && d.quantity > 0)) throw new Error('La quantité doit être un nombre plus grand que 0, ou rester vide.');
    const cur = getState().supplements.find((s) => s.id === (id ?? newId)); const t = now();
    if (id && !cur) throw new Error('Ce supplément n’existe plus.');
    const base: SupplementDef = cur ?? { id: newId, name, order: nextOrder(), createdAt: t, updatedAt: t };
    const next: SupplementDef = { ...base, name, quantity: d.quantity, unit: d.unit?.trim() || undefined, updatedAt: t };
    await put('supplements', JSON.parse(JSON.stringify(next)));
  });
}
export function moveSupplement(id: string, dir: -1 | 1): Promise<void> {
  return serial(async () => {
    const l = activeSupplements(); const i = l.findIndex((s) => s.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    const t = now(); const changed = l.map((s, k) => ({ s, order: k + 1 })).filter((x) => x.s.order !== x.order).map((x) => ({ ...x.s, order: x.order, updatedAt: t }));
    if (changed.length) await put('supplements', ...changed);
  });
}
/** Archiver retire de la routine sans rien effacer ; restaurer remet à la fin. */
export function archiveSupplement(id: string, archived: boolean): Promise<void> {
  return serial(async () => {
    const cur = getState().supplements.find((s) => s.id === id); if (!cur) return;
    const { archived: _a, ...rest } = cur;
    await put('supplements', archived ? { ...rest, archived: true, updatedAt: now() } : { ...rest, order: nextOrder(), updatedAt: now() });
  });
}

/* ------------------------------ Suppléments : prises ------------------------------ */

export const supplementLogId = (date: ISODate, supplementId: string) => `supp:${date}:${supplementId}`;
export const supplementLogsOn = (date: ISODate) => getState().supplementLogs.filter((l) => l.date === date);

export function fmtDose(x: { quantity?: number | null; unit?: string | null }): string {
  const q = typeof x.quantity === 'number' ? x.quantity.toLocaleString('fr-CA', { maximumFractionDigits: 3 }) : '';
  const u = x.unit || '';
  const plural = typeof x.quantity === 'number' && x.quantity >= 2 && ['capsule', 'comprimé', 'scoop', 'goutte'].includes(u);
  return [q, u + (plural ? 's' : '')].filter(Boolean).join(' ');
}

export interface SupplementRow { supplementId: string; name: string; dose: string; log?: SupplementLog }
/** Liste d'une journée : la routine active, plus toute prise déjà enregistrée ce jour-là (même archivée depuis). Une prise affiche sa propre copie. */
export function supplementRows(date: ISODate): SupplementRow[] {
  const logs = supplementLogsOn(date); const act = activeSupplements();
  const row = (id: string, x: { name: string; quantity?: number | null; unit?: string | null }, log?: SupplementLog): SupplementRow => ({ supplementId: id, name: x.name, dose: fmtDose(x), log });
  return [
    ...act.map((s) => { const log = logs.find((l) => l.supplementId === s.id); return row(s.id, log ?? s, log); }),
    ...logs.filter((l) => !act.some((s) => s.id === l.supplementId)).sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((l) => row(l.supplementId, l, l)),
  ];
}

/** Confirme ou annule une prise. Retourne la prise annulée, pour pouvoir la rétablir à l'identique. */
export function toggleSupplement(date: ISODate, supplementId: string): Promise<{ removed?: SupplementLog }> {
  return serial(async () => {
    assertDay(date);
    const id = supplementLogId(date, supplementId);
    const cur = getState().supplementLogs.find((l) => l.id === id);
    if (cur) { await del('supplementLogs', id); return { removed: cur }; }
    const s = getState().supplements.find((x) => x.id === supplementId);
    if (!s) throw new Error('Ce supplément n’existe plus dans la routine.');
    await put('supplementLogs', { id, date, supplementId, name: s.name, quantity: s.quantity ?? null, unit: s.unit ?? null, confirmedAt: now() } satisfies SupplementLog);
    return {};
  });
}
export const restoreSupplementLog = (l: SupplementLog) => serial(() => put('supplementLogs', l));
