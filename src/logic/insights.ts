/**
 * Insights Wellness (v1.1.4) — calculs locaux, descriptifs et vérifiables.
 * Aucune interpolation : un jour sans donnée reste vide. Aucune interprétation causale.
 * Les données de réhabilitation n'entrent dans aucune statistique sportive.
 */
import type { RecoveryEntry, SessionLog, SymptomEpisode, RehabPrescription, CyclePhase } from '../types';
import { getRevision, getState } from '../db';
import { addDays, diffDays, isoDow, mondayOf, todayISO } from './dates';
import { cycleEstimate, defById } from './wellness';
import { regionById } from './body';
import { dueSlots, versionOn, versionsOf, frequencyLabel } from './care';
import { computeReadiness, isRealized, personalRef, readinessOn, sessionLoad } from './readiness';
import { runStats } from './review';

export const MIN_PAIRS = 14;      // jours appariés minimum pour afficher une association
export const MIN_PAIR_WEEKS = 8;  // semaines appariées minimum (analyses hebdomadaires)
export const MIN_COMPARE_OBS = 3; // observations minimum par période pour comparer deux périodes

const isNum = (v: unknown): v is number => typeof v === 'number' && !Number.isNaN(v);
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const r1 = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
export const fr = (v: number | null, d = 1) => (v === null ? '—' : String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ','));
export const daysBetween = (from: string, to: string) => { const out: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };

/* ------------------------------ Métriques quotidiennes ------------------------------ */

export type MetricKey = 'fatigueEvening' | 'muscleTension' | 'motivation' | 'mentalEnergy' | 'muscleRecovery' | 'appetite' | 'readiness' | 'hrv' | 'restingHR' | 'sleepHours' | 'sleepQuality' | 'wakeEnergy' | 'physicalEnergy' | 'fatigueMorning' | 'muscleFatigue' | 'stress' | 'mentalLoad' | 'mood' | 'painMax' | 'load' | 'runKm';
export interface MetricDef { k: MetricKey; l: string; unit: string; scale?: [number, number]; higherIs: 'good' | 'bad' | 'neutral'; nature: 'observed' | 'computed'; note?: string; ref?: 'hrv' | 'restingHR' | 'sleepHours' }
export const METRICS: MetricDef[] = [
  { k: 'readiness', l: 'Readiness', unit: '/100', scale: [0, 100], higherIs: 'good', nature: 'computed', note: 'Score conservé avec la version de son algorithme.' },
  { k: 'hrv', l: 'HRV', unit: 'ms', higherIs: 'good', nature: 'observed', ref: 'hrv' },
  { k: 'restingHR', l: 'FC au repos', unit: 'bpm', higherIs: 'bad', nature: 'observed', ref: 'restingHR' },
  { k: 'sleepHours', l: 'Durée du sommeil', unit: 'h', higherIs: 'good', nature: 'observed', ref: 'sleepHours' },
  { k: 'sleepQuality', l: 'Qualité du sommeil', unit: '/5', scale: [1, 5], higherIs: 'good', nature: 'observed' },
  { k: 'wakeEnergy', l: 'Énergie au réveil', unit: '/5', scale: [1, 5], higherIs: 'good', nature: 'observed' },
  { k: 'physicalEnergy', l: 'Énergie générale (soir)', unit: '/5', scale: [1, 5], higherIs: 'good', nature: 'observed' },
  { k: 'fatigueMorning', l: 'Fatigue générale', unit: '/5', scale: [1, 5], higherIs: 'bad', nature: 'observed', note: '5 = très fatiguée' },
  { k: 'muscleFatigue', l: 'Fatigue musculaire', unit: '/5', scale: [1, 5], higherIs: 'bad', nature: 'observed', note: '5 = très fatiguée' },
  { k: 'stress', l: 'Stress', unit: '/5', scale: [1, 5], higherIs: 'bad', nature: 'observed', note: '5 = très stressée' },
  { k: 'mentalLoad', l: 'Charge mentale', unit: '/5', scale: [1, 5], higherIs: 'bad', nature: 'observed', note: '5 = très lourde' },
  { k: 'mood', l: 'Humeur', unit: '/5', scale: [1, 5], higherIs: 'good', nature: 'observed' },
  { k: 'painMax', l: 'Douleurs', unit: '/10', scale: [0, 10], higherIs: 'bad', nature: 'observed', note: 'Plus haute douleur renseignée du jour (réveil, carte corporelle, séances).' },
  { k: 'load', l: 'Charge d’entraînement', unit: 'u.a.', higherIs: 'neutral', nature: 'computed', note: 'Somme des séances réalisées : durée réelle × RPE (séances sans l’une des deux exclues).' },
  { k: 'runKm', l: 'Course', unit: 'km', higherIs: 'neutral', nature: 'observed', note: 'Distance des séries de course réalisées.' },
  { k: 'fatigueEvening', l: 'Fatigue générale (soir)', unit: '/5', scale: [1, 5], higherIs: 'bad', nature: 'observed', note: '5 = très fatiguée' },
  { k: 'muscleTension', l: 'Tensions musculaires', unit: '/5', scale: [1, 5], higherIs: 'bad', nature: 'observed', note: '5 = très tendue' },
  { k: 'motivation', l: 'Motivation sportive', unit: '/5', scale: [1, 5], higherIs: 'good', nature: 'observed' },
  { k: 'mentalEnergy', l: 'Énergie mentale (v1.0)', unit: '/5', scale: [1, 5], higherIs: 'good', nature: 'observed' },
  { k: 'muscleRecovery', l: 'Récupération musculaire (v1.0)', unit: '/5', scale: [1, 5], higherIs: 'good', nature: 'observed' },
  { k: 'appetite', l: 'Appétit', unit: '/5', scale: [1, 5], higherIs: 'neutral', nature: 'observed' },
];
export const metric = (k: MetricKey) => METRICS.find((m) => m.k === k)!;

/** Kilomètres de course d'une séance : même règle que le bilan hebdomadaire (review.runStats) — un seul calcul. */
export function runKm(l: SessionLog): number { return runStats([l]).km ?? 0; }

export interface DayRow {
  date: string; entry?: RecoveryEntry;
  load: number | null; loadSessions: number; sessions: number; runKm: number | null;
  painMax: number | null; painMaxBodyMap: number | null; readiness: number | null; readinessVersion: string | null;
  cyclePhase: CyclePhase | null; cycleSource: 'manual' | 'estimated' | null;
}
let rowCache = new Map<string, DayRow>(); let rowRev = -1;
/** Ligne quotidienne. opts.bodyMap=false : douleurs de la carte corporelle exclues (export). */
export function dayRow(date: string, opts: { bodyMap?: boolean } = {}): DayRow {
  const rev = getRevision(); if (rev !== rowRev) { rowRev = rev; rowCache = new Map(); }
  const key = `${date}|${opts.bodyMap === false ? 0 : 1}`;
  const hit = rowCache.get(key); if (hit) return hit;
  const s = getState();
  const entry = s.recovery.find((r) => r.date === date);
  const logs = s.logs.filter((l) => l.date === date && isRealized(l));
  const loads = logs.map(sessionLoad).filter(isNum);
  const pains: number[] = [];
  if (isNum(entry?.wakePain)) pains.push(entry!.wakePain!);
  entry?.pains?.forEach((p) => { if (!p.convertedEpisodeId) pains.push(p.intensity); });
  for (const l of logs) { if (l.checkin?.painReport) pains.push(l.checkin.painReport.intensity); if (isNum(l.post?.pain)) pains.push(l.post!.pain!); }
  let bm: number | null = null;
  if (opts.bodyMap !== false) {
    const painEps = new Set(s.symptomEpisodes.filter((e) => e.type === 'pain').map((e) => e.id));
    const obs = s.symptomObservations.filter((o) => o.date === date && painEps.has(o.episodeId) && isNum(o.intensity)).map((o) => o.intensity!);
    if (obs.length) { bm = Math.max(...obs); pains.push(bm); }
  }
  const ro = opts.bodyMap === false ? null : readinessOn(date);
  const rd = opts.bodyMap === false ? computeReadiness(date, { excludeBodyMap: true }) : null;
  const cyc = cycleEstimate(date);
  const row: DayRow = {
    date, entry,
    load: logs.length === 0 ? 0 : loads.length === logs.length ? loads.reduce((a, b) => a + b, 0) : null,
    loadSessions: loads.length, sessions: logs.length,
    runKm: logs.length ? Math.round(logs.reduce((a, l) => a + runKm(l), 0) * 100) / 100 : 0,
    painMax: pains.length ? Math.max(...pains) : null, painMaxBodyMap: bm,
    readiness: ro ? ro.snapshot.score : rd ? rd.score : null, readinessVersion: ro ? ro.snapshot.algorithmVersion : rd ? rd.algorithmVersion : null,
    cyclePhase: entry?.cyclePhase || cyc.phase || null, cycleSource: entry?.cyclePhase ? 'manual' : cyc.phase ? 'estimated' : null, // phase calculée = toujours une estimation
  };
  rowCache.set(key, row);
  return row;
}
/** Avant la première séance enregistrée, la charge est inconnue (pas zéro). */
let flRev = -1, flDate = '';
export function firstLogDate(): string { const r = getRevision(); if (r !== flRev) { flRev = r; flDate = getState().logs.filter(isRealized).map((l) => l.date).sort()[0] || '9999-12-31'; } return flDate; }
/** Valeur d'une métrique pour un jour (null = non renseigné ; 0 = valeur réellement nulle, ex. aucune séance → charge 0). */
export function valueOf(row: DayRow, k: MetricKey): number | null {
  switch (k) {
    case 'readiness': return row.readiness;
    case 'painMax': return row.painMax;
    case 'load': return row.date < firstLogDate() ? null : row.load;
    case 'runKm': return row.date < firstLogDate() ? null : row.runKm;
    default: { const v = (row.entry as any)?.[k]; return isNum(v) ? v : null; }
  }
}

/* ------------------------------ Tendances ------------------------------ */

export interface TrendStat { k: MetricKey; points: { date: string; v: number | null }[]; mean: number | null; n: number; days: number; prevMean: number | null; prevN: number; comparable: boolean; min: number | null; max: number | null }
export function trendStat(k: MetricKey, from: string, to: string): TrendStat {
  const days = daysBetween(from, to);
  const pts = days.map((d) => ({ date: d, v: valueOf(dayRow(d), k) }));
  const vals = pts.map((p) => p.v).filter(isNum);
  const len = days.length;
  const prev = daysBetween(addDays(from, -len), addDays(from, -1)).map((d) => valueOf(dayRow(d), k)).filter(isNum);
  return {
    k, points: pts, mean: r1(mean(vals)), n: vals.length, days: len, prevMean: r1(mean(prev)), prevN: prev.length,
    comparable: vals.length >= MIN_COMPARE_OBS && prev.length >= MIN_COMPARE_OBS,
    min: vals.length ? Math.min(...vals) : null, max: vals.length ? Math.max(...vals) : null,
  };
}

/* ------------------------------ Activités de récupération ------------------------------ */

export interface RecoveryStats {
  from: string; to: string; weeks: number; total: number; days: number;
  byActivity: { activityId: string; name: string; category: string; count: number; days: number; durationKnown: number; durationMin: number; perWeek: number }[];
  byCategory: { category: string; count: number }[];
  weekly: { weekStart: string; count: number }[];
}
export function recoveryStats(from: string, to: string, filter: { category?: string; activityId?: string } = {}): RecoveryStats {
  const logs = getState().recoveryLogs.filter((l) => l.date >= from && l.date <= to)
    .filter((l) => (!filter.activityId || l.activityId === filter.activityId) && (!filter.category || defById(l.activityId).category === filter.category));
  const weeks = Math.max(1, (diffDays(to, from) + 1) / 7);
  const ids = [...new Set(logs.map((l) => l.activityId))];
  const byActivity = ids.map((id) => {
    const mine = logs.filter((l) => l.activityId === id); const d = defById(id);
    const known = mine.filter((l) => isNum(l.durationMin));
    return { activityId: id, name: d.name, category: d.category, count: mine.length, days: new Set(mine.map((l) => l.date)).size, durationKnown: known.length, durationMin: known.reduce((a, l) => a + l.durationMin!, 0), perWeek: Math.round((mine.length / weeks) * 10) / 10 };
  }).sort((a, b) => b.count - a.count);
  const cats = new Map<string, number>(); for (const l of logs) { const c = defById(l.activityId).category; cats.set(c, (cats.get(c) || 0) + 1); }
  const weekly: { weekStart: string; count: number }[] = [];
  for (let ws = mondayOf(from); ws <= to; ws = addDays(ws, 7)) weekly.push({ weekStart: ws, count: logs.filter((l) => l.date >= ws && l.date <= addDays(ws, 6)).length });
  return { from, to, weeks: Math.round(weeks * 10) / 10, total: logs.length, days: new Set(logs.map((l) => l.date)).size, byActivity, byCategory: [...cats].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count), weekly };
}

/* ------------------------------ Symptômes ------------------------------ */

export interface EpisodeStat { e: SymptomEpisode; durationDays: number; ongoing: boolean; initial: number | null; last: number | null; lastDate: string | null; obs: { date: string; intensity: number | null }[]; obsInPeriod: number }
export function episodeStat(e: SymptomEpisode, to = todayISO()): EpisodeStat {
  const obs = getState().symptomObservations.filter((o) => o.episodeId === e.id).sort((a, b) => a.date.localeCompare(b.date));
  const withI = obs.filter((o) => isNum(o.intensity));
  const end = e.resolvedDate || (e.status === 'archived' ? obs[obs.length - 1]?.date || e.startDate : to);
  return {
    e, durationDays: diffDays(end, e.startDate) + 1, ongoing: e.status === 'active',
    initial: withI[0]?.intensity ?? null, last: withI[withI.length - 1]?.intensity ?? null, lastDate: withI[withI.length - 1]?.date ?? null,
    obs: obs.map((o) => ({ date: o.date, intensity: isNum(o.intensity) ? o.intensity! : null })), obsInPeriod: 0,
  };
}
export interface SymptomStats {
  active: EpisodeStat[]; started: EpisodeStat[]; resolved: EpisodeStat[]; touched: EpisodeStat[];
  regions: { regionId: string; label: string; episodes: number; observations: number; recurrent: boolean }[];
  maxEpisodes: number;
}
/** Fréquence par région = nombre d'épisodes ayant au moins un jour dans la période (début, observation ou état actif). Pas une gravité. */
export function symptomStats(from: string, to: string): SymptomStats {
  const s = getState();
  const eps = s.symptomEpisodes;
  const obsIn = (id: string) => s.symptomObservations.filter((o) => o.episodeId === id && o.date >= from && o.date <= to).length;
  const overlaps = (e: SymptomEpisode) => e.startDate <= to && (!e.resolvedDate || e.resolvedDate >= from) && (e.status !== 'archived' || obsIn(e.id) > 0 || (e.startDate >= from));
  const touched = eps.filter(overlaps).map((e) => ({ ...episodeStat(e, to), obsInPeriod: obsIn(e.id) }));
  const regions = new Map<string, { episodes: number; observations: number }>();
  for (const t of touched) { const r = regions.get(t.e.regionId) || { episodes: 0, observations: 0 }; r.episodes++; r.observations += t.obsInPeriod; regions.set(t.e.regionId, r); }
  // Récurrence : au moins 2 épisodes distincts dans la région, sur tout l'historique.
  const allCount = new Map<string, number>(); for (const e of eps) allCount.set(e.regionId, (allCount.get(e.regionId) || 0) + 1);
  const list = [...regions].map(([regionId, v]) => ({ regionId, label: regionById(regionId).label, ...v, recurrent: (allCount.get(regionId) || 0) >= 2 })).sort((a, b) => b.episodes - a.episodes || b.observations - a.observations);
  return {
    active: touched.filter((t) => t.e.status === 'active'),
    started: touched.filter((t) => t.e.startDate >= from),
    resolved: touched.filter((t) => t.e.resolvedDate && t.e.resolvedDate >= from && t.e.resolvedDate <= to),
    touched, regions: list, maxEpisodes: Math.max(0, ...list.map((r) => r.episodes)),
  };
}

/* ------------------------------ Réhabilitation ------------------------------ */

export interface RehabStat {
  p: RehabPrescription; name: string; frequencyLabel: string; asNeeded: boolean; flexible: boolean;
  planned: number; done: number; partial: number; notDone: number; notRecorded: number; outsidePlan: number; asNeededDone: number;
  weeks: { weekStart: string; target: number | null; planned: number; done: number; partial: number; notDone: number }[];
  versions: { version: number; effectiveFrom: string; text: string }[];
}
/** Statistiques d'une prescription sur [from, to] (jours futurs exclus). Réalisations comptées avec la version de leur date. */
export function rehabStat(p: RehabPrescription, from: string, to: string): RehabStat {
  const end = to > todayISO() ? todayISO() : to;
  const days = from <= end ? daysBetween(from, end) : [];
  const comps = getState().rehabCompletions.filter((c) => c.prescriptionId === p.id && c.date >= from && c.date <= end);
  const cur = versionOn(p, end);
  const f = cur?.params.frequency || p.frequency;
  let planned = 0, recordedPlanned = 0, outside = 0;
  for (const d of days) {
    const slots = dueSlots(p, d); planned += slots;
    const mine = comps.filter((c) => c.date === d);
    recordedPlanned += Math.min(slots, mine.filter((c) => c.slot <= slots).length);
    if (!slots) outside += mine.length;
  }
  const weeks: RehabStat['weeks'] = [];
  for (let ws = mondayOf(from); ws <= end; ws = addDays(ws, 7)) {
    const we = addDays(ws, 6); const wd = days.filter((d) => d >= ws && d <= we);
    const wc = comps.filter((c) => c.date >= ws && c.date <= we);
    const fv = versionOn(p, we < end ? we : end)?.params.frequency || p.frequency;
    weeks.push({ weekStart: ws, target: fv.kind === 'per_week' ? fv.times : null, planned: wd.reduce((a, d) => a + dueSlots(p, d), 0), done: wc.filter((c) => c.status === 'done').length, partial: wc.filter((c) => c.status === 'partial').length, notDone: wc.filter((c) => c.status === 'not_done').length });
  }
  const asNeeded = f.kind === 'as_needed';
  return {
    p, name: cur?.params.name || p.name, frequencyLabel: frequencyLabel(f), asNeeded, flexible: f.kind === 'per_week',
    planned, done: comps.filter((c) => c.status === 'done').length, partial: comps.filter((c) => c.status === 'partial').length, notDone: comps.filter((c) => c.status === 'not_done').length,
    notRecorded: Math.max(0, planned - recordedPlanned), outsidePlan: asNeeded ? 0 : outside, asNeededDone: asNeeded ? comps.filter((c) => c.status !== 'not_done').length : 0,
    weeks, versions: versionsOf(p.id).map((v) => ({ version: v.version, effectiveFrom: v.effectiveFrom, text: v.params.name })),
  };
}
export function rehabStats(from: string, to: string): RehabStat[] {
  return getState().rehabPrescriptions
    .filter((p) => p.startDate <= to && (!p.endDate || p.endDate >= from) && (p.status !== 'archived' || getState().rehabCompletions.some((c) => c.prescriptionId === p.id && c.date >= from && c.date <= to)))
    .map((p) => rehabStat(p, from, to)).sort((a, b) => Number(a.asNeeded) - Number(b.asNeeded) || a.name.localeCompare(b.name));
}

/* ------------------------------ Analyses croisées ------------------------------ */

/** Corrélation de Spearman (rangs moyens en cas d'égalité). */
export function spearman(xs: number[], ys: number[]): number | null {
  const n = xs.length; if (n < 3) return null;
  const rank = (a: number[]) => { const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = new Array(n); let i = 0; while (i < n) { let j = i; while (j + 1 < n && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r as number[]; };
  const rx = rank(xs), ry = rank(ys); const mx = mean(rx)!, my = mean(ry)!;
  let num = 0, dx = 0, dy = 0; for (let i = 0; i < n; i++) { num += (rx[i] - mx) * (ry[i] - my); dx += (rx[i] - mx) ** 2; dy += (ry[i] - my) ** 2; }
  return dx && dy ? Math.round((num / Math.sqrt(dx * dy)) * 100) / 100 : null;
}
export const strengthLabel = (rho: number) => { const a = Math.abs(rho); return a < 0.2 ? 'très faible' : a < 0.4 ? 'faible' : a < 0.6 ? 'modérée' : 'marquée'; };

export type PairId = 'load_hrv' | 'load_rhr' | 'load_fatigue' | 'sleep_energy' | 'stress_hrv' | 'run_symptoms' | 'rehab_symptoms' | 'cycle_wellness' | 'cycle_perf';
export const PAIRS: { id: PairId; l: string; a?: MetricKey; b?: MetricKey; lag?: number; how: string }[] = [
  { id: 'load_hrv', l: 'Charge et HRV', a: 'load', b: 'hrv', lag: 1, how: 'Charge du jour J et HRV du matin J+1.' },
  { id: 'load_rhr', l: 'Charge et FC au repos', a: 'load', b: 'restingHR', lag: 1, how: 'Charge du jour J et FC au repos du matin J+1.' },
  { id: 'load_fatigue', l: 'Charge et fatigue', a: 'load', b: 'fatigueMorning', lag: 1, how: 'Charge du jour J et fatigue générale du matin J+1.' },
  { id: 'sleep_energy', l: 'Sommeil et énergie', a: 'sleepHours', b: 'wakeEnergy', lag: 0, how: 'Durée de la nuit et énergie au réveil du même matin.' },
  { id: 'stress_hrv', l: 'Stress et récupération', a: 'stress', b: 'hrv', lag: 1, how: 'Stress du soir J et HRV du matin J+1 (marqueur de récupération).' },
  { id: 'run_symptoms', l: 'Course et symptômes', how: 'Kilomètres de course par semaine et observations de symptômes du bas du corps par semaine.' },
  { id: 'rehab_symptoms', l: 'Réhab et symptômes', how: 'Réalisations hebdomadaires de chaque prescription et intensité des symptômes qui lui sont associés.' },
  { id: 'cycle_wellness', l: 'Cycle et Wellness', how: 'Moyennes des indicateurs Wellness par phase du cycle.' },
  { id: 'cycle_perf', l: 'Cycle et séances', how: 'Séances réalisées par phase du cycle : RPE, écart au RPE prévu, charge, plaisir.' },
];

export interface DailyPair { points: { date: string; a: number | null; b: number | null }[]; pairs: number; rho: number | null; meanA: number | null; meanB: number | null }
export function dailyPair(a: MetricKey, b: MetricKey, lag: number, from: string, to: string): DailyPair {
  const pts = daysBetween(from, to).map((d) => ({ date: d, a: valueOf(dayRow(addDays(d, -lag)), a), b: valueOf(dayRow(d), b) }));
  // Charge : un jour sans séance vaut 0 (aucune charge réelle) ; un jour avec séance sans durée/RPE reste inconnu.
  const ok = pts.filter((p) => isNum(p.a) && isNum(p.b));
  return { points: pts, pairs: ok.length, rho: ok.length >= MIN_PAIRS ? spearman(ok.map((p) => p.a!), ok.map((p) => p.b!)) : null, meanA: r1(mean(pts.map((p) => p.a).filter(isNum))), meanB: r1(mean(pts.map((p) => p.b).filter(isNum))) };
}

export function runSymptomWeeks(from: string, to: string) {
  const s = getState();
  const lower = new Set(s.symptomEpisodes.filter((e) => regionById(e.regionId).group === 'lower').map((e) => e.id));
  const out: { weekStart: string; km: number; obs: number; maxIntensity: number | null; newEpisodes: number }[] = [];
  for (let ws = mondayOf(from); ws <= to; ws = addDays(ws, 7)) {
    const we = addDays(ws, 6);
    const km = s.logs.filter((l) => l.date >= ws && l.date <= we && isRealized(l)).reduce((a, l) => a + runKm(l), 0);
    const obs = s.symptomObservations.filter((o) => lower.has(o.episodeId) && o.date >= ws && o.date <= we);
    const ints = obs.map((o) => o.intensity).filter(isNum);
    out.push({ weekStart: ws, km: Math.round(km * 10) / 10, obs: obs.length, maxIntensity: ints.length ? Math.max(...ints) : null, newEpisodes: s.symptomEpisodes.filter((e) => lower.has(e.id) && e.startDate >= ws && e.startDate <= we).length });
  }
  const paired = out.filter((w) => w.maxIntensity !== null);
  return { weeks: out, pairedWeeks: paired.length, rho: paired.length >= MIN_PAIR_WEEKS ? spearman(paired.map((w) => w.km), paired.map((w) => w.maxIntensity!)) : null };
}

export function rehabSymptomSeries(from: string, to: string) {
  const s = getState();
  return s.rehabPrescriptions.map((p) => {
    const epIds = new Set([...(p.episodeIds || []), ...s.symptomEpisodes.filter((e) => p.regionIds?.includes(e.regionId) && e.startDate <= to).map((e) => e.id)]);
    if (!epIds.size) return null;
    const st = rehabStat(p, from, to);
    const weeks = st.weeks.map((w) => {
      const we = addDays(w.weekStart, 6);
      const ints = s.symptomObservations.filter((o) => epIds.has(o.episodeId) && o.date >= w.weekStart && o.date <= we).map((o) => o.intensity).filter(isNum);
      return { weekStart: w.weekStart, done: w.done, partial: w.partial, planned: w.planned, target: w.target, meanIntensity: r1(mean(ints)), obs: ints.length };
    });
    return { p, name: st.name, episodes: [...epIds], weeks };
  }).filter(Boolean) as { p: RehabPrescription; name: string; episodes: string[]; weeks: { weekStart: string; done: number; partial: number; planned: number; target: number | null; meanIntensity: number | null; obs: number }[] }[];
}

export const PHASES: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];
export function cycleWellness(from: string, to: string) {
  const keys: MetricKey[] = ['hrv', 'restingHR', 'sleepHours', 'wakeEnergy', 'fatigueMorning', 'stress', 'mood'];
  const rows = daysBetween(from, to).map((d) => dayRow(d)).filter((r) => r.cyclePhase);
  return {
    days: rows.length, estimatedDays: rows.filter((r) => r.cycleSource === 'estimated').length,
    phases: PHASES.map((ph) => { const rs = rows.filter((r) => r.cyclePhase === ph); return { phase: ph, days: rs.length, metrics: keys.map((k) => { const v = rs.map((r) => valueOf(r, k)).filter(isNum); return { k, mean: r1(mean(v)), n: v.length }; }) }; }),
  };
}
export function cyclePerformance(from: string, to: string) {
  const logs = getState().logs.filter((l) => l.date >= from && l.date <= to && isRealized(l));
  const by = PHASES.map((ph) => {
    const ls = logs.filter((l) => dayRow(l.date).cyclePhase === ph);
    const rpe = ls.map((l) => l.post?.rpe).filter(isNum);
    const gap = ls.filter((l) => isNum(l.post?.rpe) && isNum(l.plannedSnapshot.targetRPE)).map((l) => l.post!.rpe! - l.plannedSnapshot.targetRPE!);
    const load = ls.map(sessionLoad).filter(isNum);
    const joy = ls.map((l) => l.post?.enjoyment).filter(isNum);
    return { phase: ph, sessions: ls.length, rpe: r1(mean(rpe)), rpeN: rpe.length, rpeGap: r1(mean(gap)), gapN: gap.length, load: mean(load) === null ? null : Math.round(mean(load)!), loadN: load.length, enjoyment: r1(mean(joy)), enjoymentN: joy.length };
  });
  return { sessions: logs.length, withPhase: by.reduce((a, p) => a + p.sessions, 0), phases: by };
}

/* ------------------------------ Observations automatiques (descriptives) ------------------------------ */

export interface Observation { id: string; text: string; evidence: { label: string; value: string }[]; view: 'trends' | 'readiness' | 'recovery' | 'symptoms' | 'rehab' }
/** Semaine glissante [date-6, date] comparée aux 7 jours précédents. Chaque observation porte ses données justificatives. */
export function observations(date = todayISO()): Observation[] {
  const from = addDays(date, -6), pFrom = addDays(date, -13), pTo = addDays(date, -7);
  const out: Observation[] = [];
  const vals = (k: MetricKey, a: string, b: string) => daysBetween(a, b).map((d) => ({ d, v: valueOf(dayRow(d), k) })).filter((x) => isNum(x.v)) as { d: string; v: number }[];
  const list = (xs: { d: string; v: number }[], u: string) => xs.map((x) => `${x.d.slice(5)} : ${fr(x.v)}${u}`).join(' · ');
  const compare = (k: MetricKey, thr: number, subject: string, unit: string) => {
    const cur = vals(k, from, date), prev = vals(k, pFrom, pTo);
    if (cur.length < MIN_COMPARE_OBS || prev.length < MIN_COMPARE_OBS) return;
    const a = mean(cur.map((x) => x.v))!, b = mean(prev.map((x) => x.v))!;
    if (Math.abs(a - b) < thr) return;
    out.push({ id: `cmp-${k}`, view: 'trends', text: `${subject} ${a < b ? 'a diminué' : 'a augmenté'} par rapport aux 7 jours précédents : ${fr(a)}${unit} (${cur.length} j) contre ${fr(b)}${unit} (${prev.length} j).`,
      evidence: [{ label: '7 derniers jours', value: list(cur, unit) }, { label: '7 jours précédents', value: list(prev, unit) }] });
  };
  compare('sleepHours', 0.3, 'Votre durée moyenne de sommeil', ' h');
  compare('stress', 0.5, 'Votre stress moyen', '/5');
  compare('wakeEnergy', 0.5, 'Votre énergie moyenne au réveil', '/5');
  for (const [k, thr, u] of [['hrv', 5, ' ms'], ['restingHR', 3, ' bpm']] as const) {
    const ref = personalRef(k, date);
    if (ref.baseline === null || ref.trend7 === null) continue;
    const diff = ref.trend7 - ref.baseline;
    const pct = (diff / ref.baseline) * 100;
    if (k === 'hrv' ? Math.abs(pct) < thr : Math.abs(diff) < thr) continue;
    out.push({ id: `ref-${k}`, view: 'readiness', text: `Votre ${ref.label} récente (moyenne 7 jours : ${fr(ref.trend7)}${u}) est ${diff < 0 ? 'inférieure' : 'supérieure'} à votre référence personnelle (${fr(ref.baseline)}${u}).`,
      evidence: [{ label: 'Tendance 7 jours', value: `${fr(ref.trend7)}${u} sur ${ref.trend7N} mesure(s)` }, { label: 'Référence', value: `${fr(ref.baseline)}${u} sur ${ref.baselineN} mesure(s), du ${ref.baselineFrom} au ${ref.baselineTo}` }] });
  }
  const s = getState();
  const newEps = s.symptomEpisodes.filter((e) => e.startDate >= from && e.startDate <= date);
  if (newEps.length) out.push({ id: 'eps-new', view: 'symptoms', text: `${newEps.length} nouvel(s) épisode(s) de symptôme enregistré(s) ces 7 derniers jours.`, evidence: newEps.map((e) => ({ label: e.startDate, value: `${regionById(e.regionId).label}` })) });
  const resolved = s.symptomEpisodes.filter((e) => e.resolvedDate && e.resolvedDate >= from && e.resolvedDate <= date);
  if (resolved.length) out.push({ id: 'eps-res', view: 'symptoms', text: `${resolved.length} épisode(s) marqué(s) résolu(s) ces 7 derniers jours.`, evidence: resolved.map((e) => ({ label: e.resolvedDate!, value: regionById(e.regionId).label })) });
  const rec = s.recoveryLogs.filter((l) => l.date >= from && l.date <= date);
  if (rec.length) out.push({ id: 'rec', view: 'recovery', text: `Vous avez réalisé ${rec.length} activité(s) de récupération ces 7 derniers jours.`, evidence: rec.sort((a, b) => a.date.localeCompare(b.date)).map((l) => ({ label: l.date, value: defById(l.activityId).name + (isNum(l.durationMin) ? ` · ${l.durationMin} min` : '') })) });
  const vs = s.rehabVersions.filter((v) => v.version > 1 && v.createdAt.slice(0, 10) >= from && v.createdAt.slice(0, 10) <= date);
  const modified = [...new Set(vs.map((v) => v.prescriptionId))];
  if (modified.length) out.push({ id: 'rx-mod', view: 'rehab', text: `${modified.length} prescription(s) de réhabilitation modifiée(s) ces 7 derniers jours.`, evidence: vs.map((v) => ({ label: v.createdAt.slice(0, 10), value: `${v.params.name} · v${v.version} dès le ${v.effectiveFrom}` })) });
  const st = rehabStats(from, date).filter((x) => !x.asNeeded && !x.flexible && x.planned > 0);
  const flex = rehabStats(from, date).filter((x) => x.flexible);
  if (flex.length) out.push({ id: 'rx-flex', view: 'rehab', text: `Exercices à fréquence hebdomadaire : ${flex.map((x) => { const w = x.weeks[x.weeks.length - 1]; return `${x.name} ${w ? w.done + w.partial : 0}/${w?.target ?? '—'} cette semaine`; }).join(' ; ')}.`, evidence: flex.map((x) => ({ label: x.name, value: x.weeks.map((w) => `sem. du ${w.weekStart} : ${w.done} fait, ${w.partial} partiel / objectif ${w.target ?? '—'}`).join(' · ') })) });
  if (st.length) {
    const planned = st.reduce((a, x) => a + x.planned, 0), done = st.reduce((a, x) => a + x.done, 0), partial = st.reduce((a, x) => a + x.partial, 0), nr = st.reduce((a, x) => a + x.notRecorded, 0);
    out.push({ id: 'rx-week', view: 'rehab', text: `Réhabilitation : ${done} réalisation(s) complète(s) et ${partial} partielle(s) pour ${planned} occurrence(s) prévue(s) ; ${nr} sans saisie (non comptées comme non réalisées).`, evidence: st.map((x) => ({ label: x.name, value: `prévu ${x.planned} · fait ${x.done} · partiel ${x.partial} · non réalisé ${x.notDone} · sans saisie ${x.notRecorded}` })) });
  }
  return out;
}
