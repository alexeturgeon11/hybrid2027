import type { ISODate } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0); // midi : évite les décalages DST
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Date locale d'un horodatage ISO (l'app raisonne toujours en dates locales). */
export function localDay(iso: string): ISODate {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : toISODate(d);
}

/** 1 = lundi … 7 = dimanche */
export function isoDow(s: ISODate): number {
  const g = parseISODate(s).getDay();
  return g === 0 ? 7 : g;
}

export function mondayOf(s: ISODate): ISODate {
  return addDays(s, 1 - isoDow(s));
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((parseISODate(a).getTime() - parseISODate(b).getTime()) / 86400000);
}

export function isValidISODate(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISODate(s);
  return toISODate(d) === s;
}

const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const DAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export const dayName = (dow: number) => DAYS[(dow - 1 + 7) % 7];
export const dayShort = (dow: number) => DAYS_SHORT[(dow - 1 + 7) % 7];

export function formatLong(s: ISODate): string {
  const d = parseISODate(s);
  const name = dayName(isoDow(s));
  return `${name.charAt(0).toUpperCase() + name.slice(1)} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShort(s: ISODate): string {
  const d = parseISODate(s);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatDayShort(s: ISODate): string {
  return `${dayShort(isoDow(s))} ${formatShort(s)}`;
}

export function monthKey(s: ISODate): string {
  return s.slice(0, 7);
}

export function formatMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]} ${String(y).slice(2)}`;
}

export function formatDuration(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** "5:30" ou "1:02:03" → secondes */
export function parseDuration(txt: string): number | undefined {
  const t = txt.trim();
  if (!t) return undefined;
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(parseFloat(t) * 60); // minutes
  const parts = t.split(':').map(Number);
  if (parts.some(isNaN)) return undefined;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function formatPace(secPerKm: number): string {
  if (!isFinite(secPerKm) || secPerKm <= 0) return '—';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${pad(s === 60 ? 59 : s)}/km`;
}

export function uid(prefix = 'id'): string {
  const r = (globalThis.crypto && 'randomUUID' in globalThis.crypto)
    ? globalThis.crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${r}`;
}
