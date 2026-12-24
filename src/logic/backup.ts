import type { BodyCompEntry } from '../types';
import { APP_SCHEMA_VERSION } from '../types';
import { getState, replaceAll, DataState } from '../db';
import { isValidISODate, toISODate, uid } from './dates';

export const BACKUP_FORMAT = 'hybrid2027.backup';
/** 1.6 (app 1.2.11) : section facultative mealPreps (préparations culinaires). 1.5 (app 1.2.6) : sections facultatives hydrationLogs, supplements et supplementLogs. 1.4 (app 1.2.3) : section facultative foodLibrary (bibliothèque alimentaire personnelle). 1.3 (app 1.2.2) : section facultative foodPhotos (photos de repas, en data URL ; exclues si l'utilisatrice choisit une sauvegarde allégée). 1.2 (app 1.2.1) : section facultative nutritionLogs (journal alimentaire). 1.1 (app 1.2.0) : nutritionPlans et nutritionMeals. Les sauvegardes 1.0 et 1.1 restent acceptées (sections absentes = listes vides). */
export const BACKUP_SCHEMA_VERSION = '1.6';

export function buildBackup(opts: { photos?: boolean } = {}): any {
  const s = getState();
  const withPhotos = opts.photos !== false;
  return {
    format: BACKUP_FORMAT, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: new Date().toISOString(),
    data: {
      programs: s.programs, versions: s.versions, logs: s.logs, recovery: s.recovery, bodycomp: s.bodycomp,
      references: s.references, reviews: s.reviews, recoveryDefs: s.recoveryDefs, recoveryLogs: s.recoveryLogs, symptomEpisodes: s.symptomEpisodes, symptomObservations: s.symptomObservations, careVisits: s.careVisits, rehabPrescriptions: s.rehabPrescriptions, rehabVersions: s.rehabVersions, rehabCompletions: s.rehabCompletions, restrictions: s.restrictions, readiness: s.readiness, nutritionPlans: s.nutritionPlans, nutritionMeals: s.nutritionMeals, nutritionLogs: s.nutritionLogs, foodPhotos: withPhotos ? s.foodPhotos : [], foodLibrary: s.foodLibrary, hydrationLogs: s.hydrationLogs, supplements: s.supplements, supplementLogs: s.supplementLogs, mealPreps: s.mealPreps, settings: s.settings,
    },
    ...(withPhotos ? {} : { photosExcluded: s.foodPhotos.length }),
  };
}

export interface BackupCheck { ok: boolean; error?: string; counts?: Record<string, number>; data?: DataState; exportedAt?: string; warnings?: string[] }

export function checkBackup(obj: any): BackupCheck {
  if (!obj || obj.format !== BACKUP_FORMAT || !obj.data) return { ok: false, error: 'Ce fichier n’est pas une sauvegarde HYBRID 2027 (format hybrid2027.backup attendu).' };
  if (String(obj.schemaVersion || '').split('.')[0] !== APP_SCHEMA_VERSION.split('.')[0]) return { ok: false, error: `Version de sauvegarde ${obj.schemaVersion} incompatible.` };
  const d = obj.data;
  // recoveryDefs / recoveryLogs : absents des sauvegardes antérieures à 1.1.1 → listes vides
  const keys = ['programs', 'versions', 'logs', 'recovery', 'bodycomp', 'references', 'reviews', 'recoveryDefs', 'recoveryLogs', 'symptomEpisodes', 'symptomObservations', 'careVisits', 'rehabPrescriptions', 'rehabVersions', 'rehabCompletions', 'restrictions', 'readiness', 'nutritionPlans', 'nutritionMeals', 'nutritionLogs', 'foodPhotos', 'foodLibrary', 'hydrationLogs', 'supplements', 'supplementLogs', 'mealPreps'];
  for (const k of keys) if (d[k] !== undefined && !Array.isArray(d[k])) return { ok: false, error: `Section « ${k} » invalide.` };
  const data: DataState = {
    programs: d.programs || [], versions: d.versions || [], logs: d.logs || [], recovery: d.recovery || [], bodycomp: d.bodycomp || [],
    references: d.references || [], reviews: d.reviews || [], recoveryDefs: d.recoveryDefs || [], recoveryLogs: d.recoveryLogs || [], symptomEpisodes: d.symptomEpisodes || [], symptomObservations: d.symptomObservations || [], careVisits: d.careVisits || [], rehabPrescriptions: d.rehabPrescriptions || [], rehabVersions: d.rehabVersions || [], rehabCompletions: d.rehabCompletions || [], restrictions: d.restrictions || [], readiness: d.readiness || [], nutritionPlans: d.nutritionPlans || [], nutritionMeals: d.nutritionMeals || [], nutritionLogs: d.nutritionLogs || [], foodPhotos: d.foodPhotos || [], foodLibrary: d.foodLibrary || [], hydrationLogs: d.hydrationLogs || [], supplements: d.supplements || [], supplementLogs: d.supplementLogs || [], mealPreps: d.mealPreps || [], settings: d.settings || undefined,
  } as DataState;
  const warnings = sanitize(data, keys);
  // Sauvegarde antérieure à la 1.5 : la restauration remplace tout, donc l'eau et les suppléments notés depuis seraient perdus. On le dit avant de confirmer.
  const cur = getState();
  if (d.hydrationLogs === undefined && d.supplements === undefined && cur.hydrationLogs.length + cur.supplements.length + cur.supplementLogs.length > 0) warnings.push('Cette sauvegarde ne contient ni hydratation ni suppléments : ceux présents dans l’application seront effacés par la restauration.');
  if (d.mealPreps === undefined && cur.mealPreps.length) warnings.push('Cette sauvegarde ne contient aucune préparation culinaire : celles présentes dans l’application seront effacées par la restauration.');
  const counts: Record<string, number> = {};
  for (const k of keys) counts[k] = (data as any)[k].length;
  return { ok: true, counts, data, exportedAt: obj.exportedAt, warnings };
}

const KEY: Record<string, string> = { recovery: 'date', readiness: 'date' };
/**
 * RC1 — contrôle d'intégrité non destructif d'une sauvegarde avant restauration :
 *  • enregistrement sans identifiant (inutilisable, rejeté par IndexedDB) → écarté et signalé ;
 *  • identifiant en double → une seule version conservée (la plus récente selon updatedAt, sinon la dernière) et signalé ;
 *  • référence manquante (ex. réalisation sans prescription) → conservée telle quelle et signalée.
 */
export function sanitize(data: DataState, keys: string[]): string[] {
  const w: string[] = [];
  for (const k of keys) {
    const kp = KEY[k] || 'id';
    const arr = ((data as any)[k] || []) as any[];
    const noKey = arr.filter((r) => !r || typeof r !== 'object' || r[kp] === undefined || r[kp] === null || r[kp] === '');
    const byKey = new Map<string, any>();
    let dups = 0;
    for (const r of arr) {
      if (noKey.includes(r)) continue;
      const id = String(r[kp]); const prev = byKey.get(id);
      if (prev) { dups++; if (String(r.updatedAt || '') >= String(prev.updatedAt || '')) byKey.set(id, r); } else byKey.set(id, r);
    }
    if (noKey.length) w.push(`${noKey.length} enregistrement(s) sans identifiant écarté(s) dans « ${k} ».`);
    if (dups) w.push(`${dups} doublon(s) d’identifiant dans « ${k} » : la version la plus récente est conservée.`);
    (data as any)[k] = [...byKey.values()];
  }
  const ids = (k: string) => new Set(((data as any)[k] as any[]).map((r) => r.id));
  const miss = (label: string, list: any[], field: string, target: Set<string>) => { const n = list.filter((r) => r[field] && !target.has(r[field])).length; if (n) w.push(`${n} ${label} (conservé(s) tels quels).`); };
  const progs = ids('programs'), eps = ids('symptomEpisodes'), rx = ids('rehabPrescriptions'), visits = ids('careVisits'), recl = ids('recoveryLogs');
  miss('version(s) de programme sans programme', data.versions, 'programId', progs);
  miss('observation(s) de symptôme sans épisode', data.symptomObservations, 'episodeId', eps);
  miss('version(s) de prescription sans prescription', data.rehabVersions, 'prescriptionId', rx);
  miss('réalisation(s) de réhabilitation sans prescription', data.rehabCompletions, 'prescriptionId', rx);
  miss('activité(s) liée(s) à une consultation absente', data.recoveryLogs, 'appointmentId', visits);
  miss('consultation(s) liée(s) à une activité absente', data.careVisits, 'recoveryLogId', recl);
  miss('repas prévu(s) sans menu', data.nutritionMeals, 'planRecordId', ids('nutritionPlans'));
  miss('prise(s) de supplément absent de la routine', data.supplementLogs, 'supplementId', ids('supplements'));
  miss('photo(s) sans repas du journal', data.foodPhotos, 'logId', ids('nutritionLogs'));
  const photoIds = ids('foodPhotos');
  const gone = data.nutritionLogs.reduce((a, l) => a + (l.photoIds || []).filter((p) => !photoIds.has(p)).length, 0);
  if (gone) w.push(`${gone} photo(s) de repas absente(s) de la sauvegarde (sauvegarde sans photos) : les repas sont conservés, les photos manquantes sont signalées.`);
  if (data.settings?.activeProgramId && !progs.has(data.settings.activeProgramId)) w.push('Programme actif introuvable : le premier programme disponible sera utilisé.');
  return w;
}

export async function restoreBackup(data: DataState) {
  await replaceAll(data);
}

export async function wipeAll() {
  await replaceAll({ programs: [], versions: [], logs: [], recovery: [], bodycomp: [], references: [], reviews: [], recoveryDefs: [], recoveryLogs: [], symptomEpisodes: [], symptomObservations: [], careVisits: [], rehabPrescriptions: [], rehabVersions: [], rehabCompletions: [], restrictions: [], readiness: [], nutritionPlans: [], nutritionMeals: [], nutritionLogs: [], foodPhotos: [], foodLibrary: [], hydrationLogs: [], supplements: [], supplementLogs: [], mealPreps: [], settings: { rules: getState().settings.rules, onboarded: true } });
}

/* ------------------------------ CSV composition corporelle ------------------------------ */

function splitCSVLine(line: string, sep: string): string[] {
  const out: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (ch === sep && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const COLS: { key: keyof BodyCompEntry; patterns: RegExp[] }[] = [
  { key: 'weightKg', patterns: [/^weight/i, /^poids/i] },
  { key: 'bodyFatPct', patterns: [/body ?fat/i, /graisse corporelle/i, /masse grasse.*%/i, /^fat ?%/i, /gras/i] },
  { key: 'leanMassKg', patterns: [/fat-?free/i, /lean/i, /masse maigre/i, /sans graisse/i] },
  { key: 'muscleMassKg', patterns: [/^muscle mass/i, /masse musculaire/i] },
  { key: 'skeletalMusclePct', patterns: [/skeletal/i, /squelettique/i] },
  { key: 'bodyWaterPct', patterns: [/water/i, /eau/i] },
];

function parseDate(s: string): string | undefined {
  const t = s.trim().replace(/"/g, '');
  const iso = t.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) { const d = `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`; return isValidISODate(d) ? d : undefined; }
  const mdy = t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (mdy) {
    const a = Number(mdy[1]), b = Number(mdy[2]);
    // RENPHO (anglais) exporte souvent MM/DD/YYYY ; si a > 12 c'est JJ/MM
    const [m, d] = a > 12 ? [b, a] : [a, b];
    const out = `${mdy[3]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return isValidISODate(out) ? out : undefined;
  }
  const dt = new Date(t);
  return isNaN(dt.getTime()) ? undefined : toISODate(dt);
}

export function parseBodyCompCSV(text: string): { entries: BodyCompEntry[]; errors: string[]; mapped: string[] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { entries: [], errors: ['Fichier CSV vide ou sans données.'], mapped: [] };
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const header = splitCSVLine(lines[0], sep);
  const dateIdx = header.findIndex((h) => /(date|time|heure|mesure)/i.test(h));
  if (dateIdx < 0) return { entries: [], errors: ['Colonne de date introuvable (Date, Time of Measurement…).'], mapped: [] };
  const map: { idx: number; key: keyof BodyCompEntry }[] = [];
  const mapped: string[] = [`${header[dateIdx]} → date`];
  for (const col of COLS) {
    const idx = header.findIndex((h, i) => i !== dateIdx && !map.some((m) => m.idx === i) && col.patterns.some((p) => p.test(h)));
    if (idx >= 0) { map.push({ idx, key: col.key }); mapped.push(`${header[idx]} → ${col.key}`); }
  }
  const errors: string[] = [];
  const entries: BodyCompEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCSVLine(lines[i], sep);
    const date = parseDate(cells[dateIdx] || '');
    if (!date) { errors.push(`Ligne ${i + 1} : date illisible « ${cells[dateIdx]} ».`); continue; }
    const e: BodyCompEntry = { id: uid('bc'), date, source: 'csv' };
    let any = false;
    for (const m of map) {
      const raw = (cells[m.idx] || '').replace(/[^\d.,-]/g, '').replace(',', '.');
      const n = parseFloat(raw);
      if (!isNaN(n)) { (e as any)[m.key] = n; any = true; }
    }
    if (any) entries.push(e);
  }
  return { entries, errors: errors.slice(0, 10), mapped };
}
