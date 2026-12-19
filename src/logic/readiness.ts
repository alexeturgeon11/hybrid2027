/**
 * Readiness — indicateur personnel de disponibilité à l'entraînement (0-100), v1.1.4.
 *
 * Évolution de l'indicateur de récupération : les règles configurables (feu vert / jaune / rouge) deviennent les
 * « signaux de vigilance » affichés avec le score ; il n'existe qu'un seul indicateur visible.
 *
 * Méthode déterministe, documentée (docs/READINESS.md) et versionnée (READINESS_VERSION). Les pondérations et seuils
 * sont des HYPOTHÈSES DE CONCEPTION à valider, pas des seuils médicaux. Outil personnel d'aide à la décision :
 * ce n'est ni un diagnostic, ni une autorisation médicale à s'entraîner.
 *
 * Règles clés :
 *  • donnée manquante ≠ 0 : une dimension absente est exclue et les poids restants sont renormalisés ;
 *  • score calculé seulement si la couverture (somme des poids disponibles) ≥ 40 % ET au moins 2 dimensions ;
 *  • références personnelles = 28 jours PRÉCÉDENTS (jour évalué exclu), au moins 7 observations, sinon aucune référence ;
 *  • les activités de récupération, la phase du cycle et les restrictions n'entrent jamais dans le score ;
 *  • chaque score historique est conservé avec la version de l'algorithme (store `readiness`), jamais réécrit
 *    silencieusement par une version ultérieure.
 */
import type { ReadinessSnapshot, RecoveryEntry, SessionLog } from '../types';
import { getRevision, getState, write } from '../db';
import { addDays, diffDays, todayISO } from './dates';
import { computeIndicator } from './recovery';
import { activeRestrictions } from './care';

export const READINESS_VERSION = 'readiness-1.1'; // 1.1 (app 1.1.5) : référence de charge limitée aux jours observés depuis la première séance
export const MIN_LOAD_DAYS = 14; // readiness-1.1 : jours observés minimum depuis la première séance réalisée
export const BASELINE_DAYS = 28;
export const TREND_DAYS = 7;
export const MIN_BASELINE_OBS = 7;
export const MIN_TREND_OBS = 3;
export const MIN_COVERAGE = 40;
export const MIN_DIMENSIONS = 2;
export const MIN_LOAD_SESSIONS = 4;

export type DimensionId = 'autonomic' | 'sleep' | 'energy' | 'muscle' | 'pain' | 'psych' | 'load';
export const DIMENSIONS: { id: DimensionId; label: string; weight: number; what: string }[] = [
  { id: 'autonomic', label: 'HRV et FC au repos', weight: 25, what: 'HRV et fréquence cardiaque au repos du matin, comparées à votre référence personnelle (28 jours précédents).' },
  { id: 'sleep', label: 'Sommeil', weight: 15, what: 'Durée et qualité du sommeil de la nuit.' },
  { id: 'energy', label: 'Énergie et fatigue générale', weight: 15, what: 'Énergie au réveil et fatigue générale du matin (même dimension : moyennées, non additionnées).' },
  { id: 'muscle', label: 'Fatigue musculaire', weight: 10, what: 'Fatigue musculaire du matin (à défaut : récupération musculaire, champ v1.0).' },
  { id: 'pain', label: 'Douleurs', weight: 15, what: 'Douleur la plus élevée renseignée : au réveil, ou observation « Douleur » de la carte corporelle du jour ou de la veille.' },
  { id: 'psych', label: 'Stress et charge mentale', weight: 10, what: 'Stress et charge mentale du check-in de la veille au soir.' },
  { id: 'load', label: 'Charge d’entraînement récente', weight: 10, what: 'Charge des 7 derniers jours rapportée à la moyenne hebdomadaire des jours observés depuis la première séance (28 jours au plus, 14 au moins ; charge de séance = durée réelle × RPE). Une charge stable n’est ni une preuve de récupération, ni une autorisation de s’entraîner.' },
];

export type Category = 'good' | 'moderate' | 'recover' | 'low' | 'na';
export const CATEGORY_LABEL: Record<Category, string> = { good: 'Bonne disponibilité', moderate: 'Disponibilité modérée', recover: 'Récupération à privilégier', low: 'Disponibilité faible', na: 'Non calculable' };
export const categoryOf = (score: number | null): Category => (score === null ? 'na' : score >= 80 ? 'good' : score >= 60 ? 'moderate' : score >= 40 ? 'recover' : 'low');
export type Confidence = 'high' | 'medium' | 'low' | 'none';
export const CONFIDENCE_LABEL: Record<Confidence, string> = { high: 'Confiance élevée', medium: 'Confiance moyenne', low: 'Confiance faible', none: 'Données insuffisantes' };

export type Nature = 'observed' | 'computed' | 'estimated';
export interface Input { key: string; label: string; value: number; unit: string; date: string; nature: Nature }
export interface Component {
  id: DimensionId; label: string; weight: number; available: boolean; subScore: number | null;
  inputs: Input[]; detail: string; missing?: string;
}
export interface Readiness {
  date: string; algorithmVersion: string; score: number | null; rawScore: number | null; category: Category;
  coverage: number; confidence: Confidence; components: Component[];
  favorable: string[]; vigilance: string[]; signals: string[]; consult: boolean; missing: string[];
  excludedBodyMap: boolean;
}

/* ------------------------------ Utilitaires ------------------------------ */

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const up15 = (v: number) => ((v - 1) / 4) * 100;     // échelle 1-5 où 5 = favorable
const down15 = (v: number) => ((5 - v) / 4) * 100;   // échelle 1-5 où 5 = défavorable
const isNum = (v: unknown): v is number => typeof v === 'number' && !Number.isNaN(v);
const fr = (v: number) => String(r1(v)).replace('.', ',');
/** Interpolation linéaire par morceaux (points triés par x). */
function piecewise(x: number, pts: [number, number][]): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0); }
  return pts[pts.length - 1][1];
}
export const SLEEP_CURVE: [number, number][] = [[4, 0], [5, 30], [6, 55], [7, 80], [8, 100]];
export const LOAD_CURVE: [number, number][] = [[1, 100], [1.5, 50], [2, 0]];

/* ------------------------------ Index mémoïsés ------------------------------ */

let cacheRev = -1;
let byDate = new Map<string, RecoveryEntry>();
let loadIdx: { date: string; load: number | null }[] = [];
const memo = new Map<string, Readiness>();
function index() {
  const rev = getRevision();
  if (rev === cacheRev) return;
  cacheRev = rev; memo.clear();
  byDate = new Map(getState().recovery.map((r) => [r.date, r]));
  loadIdx = getState().logs.filter(isRealized).map((l) => ({ date: l.date, load: sessionLoad(l) }));
}

/** Séance réalisée : ni sautée, ni seulement commencée sans bilan. */
export const isRealized = (l: SessionLog) => l.status === 'completed' || l.status === 'modified' || (l.status === 'in_progress' && !!l.post);
/** Charge de séance (calculée) = durée réelle (min) × RPE de séance ; null si l'une des deux manque. */
export const sessionLoad = (l: SessionLog): number | null => (isNum(l.post?.durationMin) && isNum(l.post?.rpe) ? l.post!.durationMin! * l.post!.rpe! : null);

export function entry(date: string): RecoveryEntry | undefined { index(); return byDate.get(date); }

/* ------------------------------ Références personnelles ------------------------------ */

export type RefKey = 'hrv' | 'restingHR' | 'sleepHours';
export const REF_META: Record<RefKey, { label: string; unit: string }> = { hrv: { label: 'HRV', unit: 'ms' }, restingHR: { label: 'FC au repos', unit: 'bpm' }, sleepHours: { label: 'Durée du sommeil', unit: 'h' } };
export interface PersonalRef {
  key: RefKey; label: string; unit: string; date: string;
  baseline: number | null; baselineN: number; baselineFrom: string; baselineTo: string;
  trend7: number | null; trend7N: number; today: number | null;
  status: 'available' | 'building' | 'none';
}
/** Référence glissante : moyenne des 28 jours PRÉCÉDENT `date` (jour exclu), ≥ 7 observations ; tendance : 7 derniers jours (jour inclus), ≥ 3 observations. */
export function personalRef(key: RefKey, date: string): PersonalRef {
  index();
  const vals = (from: string, to: string) => { const out: number[] = []; for (let d = from; d <= to; d = addDays(d, 1)) { const v = byDate.get(d)?.[key]; if (isNum(v)) out.push(v); } return out; };
  const bFrom = addDays(date, -BASELINE_DAYS), bTo = addDays(date, -1);
  const b = vals(bFrom, bTo), t = vals(addDays(date, -(TREND_DAYS - 1)), date);
  const today = byDate.get(date)?.[key];
  return {
    key, ...REF_META[key], date,
    baseline: b.length >= MIN_BASELINE_OBS ? r1(mean(b)!) : null, baselineN: b.length, baselineFrom: bFrom, baselineTo: bTo,
    trend7: t.length >= MIN_TREND_OBS ? r1(mean(t)!) : null, trend7N: t.length, today: isNum(today) ? today : null,
    status: b.length >= MIN_BASELINE_OBS ? 'available' : b.length ? 'building' : 'none',
  };
}

/* ------------------------------ Charge d'entraînement ------------------------------ */

export interface LoadStat {
  acute: number; chronicWeekly: number | null; ratio: number | null; sessions28: number; withLoad28: number;
  /** readiness-1.1 : date de la première séance réalisée (D0), jours observés dans J-28…J-1 depuis D0, référence partielle (< 28 j). */
  firstSession: string | null; observedDays: number; partial: boolean;
  reason: 'ok' | 'no_session' | 'history' | 'sessions' | 'coverage' | 'zero';
}
/**
 * readiness-1.1 — charge d'entraînement (documentation : docs/READINESS-CORRECTION-1.1.md).
 *  • D0 = première séance réalisée enregistrée ; les jours antérieurs à D0 ne sont jamais comptés comme du repos.
 *  • Jours observés n = jours de J-28…J-1 postérieurs ou égaux à D0 (max 28) ; disponible dès n ≥ 14.
 *  • Aiguë = somme J-7…J-1 ; chronique hebdomadaire = somme des jours observés × 7 ÷ n (= somme ÷ 4 avec 28 jours).
 *  • ≥ 4 séances avec charge calculable et ≥ 75 % des séances réalisées des jours observés ; référence nulle → indisponible.
 *  • Un jour sans séance après D0 vaut 0 (repos réel ou séance non enregistrée : indiscernables).
 */
export function loadStat(date: string): LoadStat {
  index();
  const d0 = loadIdx.length ? loadIdx.reduce((m, x) => (x.date < m ? x.date : m), loadIdx[0].date) : null;
  const from = addDays(date, -28);
  const start = d0 && d0 > from ? d0 : from;
  const observedDays = d0 && d0 < date ? Math.min(28, diffDays(date, start)) : 0;
  const inWin = loadIdx.filter((x) => x.date >= start && x.date <= addDays(date, -1));
  const withLoad = inWin.filter((x) => x.load !== null);
  const acute = withLoad.filter((x) => x.date >= addDays(date, -7)).reduce((a, x) => a + x.load!, 0);
  const total = withLoad.reduce((a, x) => a + x.load!, 0);
  let reason: LoadStat['reason'] = 'ok';
  if (!inWin.length) reason = 'no_session';
  else if (observedDays < MIN_LOAD_DAYS) reason = 'history';
  else if (withLoad.length < MIN_LOAD_SESSIONS) reason = 'sessions';
  else if (withLoad.length < 0.75 * inWin.length) reason = 'coverage';
  else if (total <= 0) reason = 'zero';
  const chronicWeekly = reason === 'ok' ? (total * 7) / observedDays : null;
  return { acute, chronicWeekly, ratio: chronicWeekly ? acute / chronicWeekly : null, sessions28: inWin.length, withLoad28: withLoad.length, firstSession: d0, observedDays, partial: observedDays < 28, reason };
}

/* ------------------------------ Calcul ------------------------------ */

export function computeReadiness(date = todayISO(), opts: { excludeBodyMap?: boolean } = {}): Readiness {
  index();
  const key = `${date}|${opts.excludeBodyMap ? 1 : 0}`;
  const hit = memo.get(key); if (hit) return hit;
  const s = getState();
  const e = byDate.get(date), prev = byDate.get(addDays(date, -1));
  const comps: Component[] = [];
  const add = (id: DimensionId, subs: { v: number; w?: number }[], inputs: Input[], detail: string, missing: string) => {
    const d = DIMENSIONS.find((x) => x.id === id)!;
    const tw = subs.reduce((a, x) => a + (x.w ?? 1), 0);
    const sub = subs.length ? Math.round(subs.reduce((a, x) => a + x.v * (x.w ?? 1), 0) / tw) : null;
    comps.push({ id, label: d.label, weight: d.weight, available: sub !== null, subScore: sub, inputs, detail: sub !== null ? detail : '', missing: sub === null ? missing : undefined });
  };

  // 1. HRV et FC au repos (références personnelles)
  {
    const hrv = personalRef('hrv', date), rhr = personalRef('restingHR', date);
    const subs: { v: number; w: number }[] = [], inputs: Input[] = [], parts: string[] = [], why: string[] = [];
    if (hrv.today !== null && hrv.baseline !== null) {
      const dev = (hrv.today - hrv.baseline) / hrv.baseline;
      subs.push({ v: clamp(75 + 250 * dev), w: 2 });
      inputs.push({ key: 'hrv', label: 'HRV', value: hrv.today, unit: 'ms', date, nature: 'observed' }, { key: 'hrvBaseline', label: 'Référence HRV', value: hrv.baseline, unit: 'ms', date, nature: 'computed' });
      parts.push(`HRV ${hrv.today} ms (${dev >= 0 ? '+' : ''}${Math.round(dev * 100)} % vs référence ${fr(hrv.baseline)} ms)`);
    } else why.push(hrv.today === null ? 'HRV non mesurée ce matin' : `référence HRV en construction (${hrv.baselineN}/${MIN_BASELINE_OBS} jours)`);
    if (rhr.today !== null && rhr.baseline !== null) {
      const diff = rhr.today - rhr.baseline;
      subs.push({ v: clamp(75 - 6.25 * diff), w: 1 });
      inputs.push({ key: 'restingHR', label: 'FC au repos', value: rhr.today, unit: 'bpm', date, nature: 'observed' }, { key: 'restingHRBaseline', label: 'Référence FC au repos', value: rhr.baseline, unit: 'bpm', date, nature: 'computed' });
      parts.push(`FC au repos ${rhr.today} bpm (${diff >= 0 ? '+' : ''}${fr(diff)} bpm vs référence ${fr(rhr.baseline)})`);
    } else why.push(rhr.today === null ? 'FC au repos non mesurée ce matin' : `référence FC au repos en construction (${rhr.baselineN}/${MIN_BASELINE_OBS} jours)`);
    add('autonomic', subs, inputs, parts.join(' ; '), why.join(' ; '));
  }
  // 2. Sommeil
  {
    const subs: { v: number }[] = [], inputs: Input[] = [], parts: string[] = [];
    if (isNum(e?.sleepHours)) { subs.push({ v: piecewise(e!.sleepHours!, SLEEP_CURVE) }); inputs.push({ key: 'sleepHours', label: 'Durée du sommeil', value: e!.sleepHours!, unit: 'h', date, nature: 'observed' }); parts.push(`${fr(e!.sleepHours!)} h de sommeil`); }
    if (isNum(e?.sleepQuality)) { subs.push({ v: up15(e!.sleepQuality!) }); inputs.push({ key: 'sleepQuality', label: 'Qualité du sommeil', value: e!.sleepQuality!, unit: '/5', date, nature: 'observed' }); parts.push(`qualité ${e!.sleepQuality}/5`); }
    add('sleep', subs, inputs, parts.join(', '), 'durée et qualité du sommeil non renseignées ce matin');
  }
  // 3. Énergie et fatigue générale (une seule dimension)
  {
    const subs: { v: number }[] = [], inputs: Input[] = [], parts: string[] = [];
    if (isNum(e?.wakeEnergy)) { subs.push({ v: up15(e!.wakeEnergy!) }); inputs.push({ key: 'wakeEnergy', label: 'Énergie au réveil', value: e!.wakeEnergy!, unit: '/5', date, nature: 'observed' }); parts.push(`énergie au réveil ${e!.wakeEnergy}/5`); }
    if (isNum(e?.fatigueMorning)) { subs.push({ v: down15(e!.fatigueMorning!) }); inputs.push({ key: 'fatigueMorning', label: 'Fatigue générale', value: e!.fatigueMorning!, unit: '/5 (5 = très fatiguée)', date, nature: 'observed' }); parts.push(`fatigue générale ${e!.fatigueMorning}/5`); }
    add('energy', subs, inputs, parts.join(', '), 'énergie et fatigue générale non renseignées ce matin');
  }
  // 4. Fatigue musculaire
  {
    const subs: { v: number }[] = [], inputs: Input[] = [];
    let detail = '';
    if (isNum(e?.muscleFatigue)) { subs.push({ v: down15(e!.muscleFatigue!) }); inputs.push({ key: 'muscleFatigue', label: 'Fatigue musculaire', value: e!.muscleFatigue!, unit: '/5 (5 = très fatiguée)', date, nature: 'observed' }); detail = `fatigue musculaire ${e!.muscleFatigue}/5`; }
    else if (isNum(e?.muscleRecovery)) { subs.push({ v: up15(e!.muscleRecovery!) }); inputs.push({ key: 'muscleRecovery', label: 'Récupération musculaire', value: e!.muscleRecovery!, unit: '/5', date, nature: 'observed' }); detail = `récupération musculaire ${e!.muscleRecovery}/5`; }
    add('muscle', subs, inputs, detail, 'fatigue musculaire non renseignée ce matin');
  }
  // 5. Douleurs (absence d'observation ≠ absence de douleur)
  {
    const inputs: Input[] = [];
    if (isNum(e?.wakePain)) inputs.push({ key: 'wakePain', label: 'Douleur au réveil', value: e!.wakePain!, unit: '/10', date, nature: 'observed' });
    if (!opts.excludeBodyMap) {
      const eps = new Map(s.symptomEpisodes.filter((x) => x.type === 'pain').map((x) => [x.id, x]));
      const obs = s.symptomObservations.filter((o) => eps.has(o.episodeId) && isNum(o.intensity) && (o.date === date || o.date === addDays(date, -1)));
      const worst = obs.sort((a, b) => b.intensity! - a.intensity!)[0];
      if (worst) inputs.push({ key: 'bodyMapPain', label: 'Douleur (carte corporelle)', value: worst.intensity!, unit: '/10', date: worst.date, nature: 'observed' });
    }
    const max = inputs.length ? Math.max(...inputs.map((i) => i.value)) : null;
    const activeNoObs = !opts.excludeBodyMap && s.symptomEpisodes.some((x) => x.status === 'active' && x.type === 'pain') && !inputs.some((i) => i.key === 'bodyMapPain');
    add('pain', max === null ? [] : [{ v: 100 - 10 * max }], inputs, max === 0 ? 'aucune douleur signalée (0/10)' : `douleur la plus élevée renseignée : ${max}/10`,
      `aucune douleur renseignée${activeNoObs ? ' (symptôme actif sans observation récente : non compté comme une absence de douleur)' : ''}`);
  }
  // 6. Stress et charge mentale (veille au soir)
  {
    const d1 = addDays(date, -1); const subs: { v: number }[] = [], inputs: Input[] = [], parts: string[] = [];
    if (isNum(prev?.stress)) { subs.push({ v: down15(prev!.stress!) }); inputs.push({ key: 'stress', label: 'Stress (veille au soir)', value: prev!.stress!, unit: '/5 (5 = très stressée)', date: d1, nature: 'observed' }); parts.push(`stress ${prev!.stress}/5`); }
    if (isNum(prev?.mentalLoad)) { subs.push({ v: down15(prev!.mentalLoad!) }); inputs.push({ key: 'mentalLoad', label: 'Charge mentale (veille au soir)', value: prev!.mentalLoad!, unit: '/5 (5 = très lourde)', date: d1, nature: 'observed' }); parts.push(`charge mentale ${prev!.mentalLoad}/5`); }
    add('psych', subs, inputs, parts.length ? `${parts.join(', ')} (veille au soir)` : '', 'check-in du soir de la veille absent');
  }
  // 7. Charge d'entraînement récente
  {
    const l = loadStat(date);
    const inputs: Input[] = [];
    if (l.ratio !== null) inputs.push({ key: 'acuteLoad', label: 'Charge 7 jours', value: Math.round(l.acute), unit: 'u.a.', date, nature: 'computed' }, { key: 'chronicLoad', label: l.partial ? `Moyenne hebdo (${l.observedDays} j observés)` : 'Moyenne hebdo 28 jours', value: Math.round(l.chronicWeekly!), unit: 'u.a.', date, nature: 'computed' });
    const why = {
      ok: '', no_session: 'aucune séance réalisée sur les 28 derniers jours',
      history: `historique de charge insuffisant (${l.observedDays}/${MIN_LOAD_DAYS} jours depuis la première séance)`,
      sessions: `moins de ${MIN_LOAD_SESSIONS} séances avec durée et RPE (${l.withLoad28}/${l.sessions28})`,
      coverage: `durée ou RPE manquant (${l.withLoad28}/${l.sessions28} séances avec charge calculable ; minimum 75 %)`,
      zero: 'référence de charge nulle',
    }[l.reason];
    add('load', l.ratio === null ? [] : [{ v: piecewise(l.ratio, LOAD_CURVE) }], inputs,
      l.ratio !== null ? `charge des 7 derniers jours = ${fr(l.ratio)} × votre moyenne hebdomadaire${l.partial ? ` (référence partielle : ${l.observedDays} jours)` : ''}` : '',
      why);
  }

  const avail = comps.filter((c) => c.available);
  const coverage = avail.reduce((a, c) => a + c.weight, 0);
  const calculable = coverage >= MIN_COVERAGE && avail.length >= MIN_DIMENSIONS;
  const raw = calculable ? avail.reduce((a, c) => a + c.subScore! * c.weight, 0) / coverage : null;
  const confidence: Confidence = !calculable ? 'none' : coverage >= 75 ? 'high' : coverage >= 55 ? 'medium' : 'low';
  // Précision affichée proportionnée aux données : entier si confiance élevée, sinon arrondi à 5.
  const score = raw === null ? null : confidence === 'high' ? Math.round(raw) : Math.round(raw / 5) * 5;

  // Signaux de vigilance : règles configurables de l'ancien indicateur (douleur, aggravation, symptômes inhabituels, RPE, HRV/FC 7 j).
  const ind = computeIndicator(s.settings.rules, date, { excludeBodyMap: opts.excludeBodyMap });
  const signals = ind.level === 'red' || ind.level === 'yellow' ? ind.reasons : [];

  const r: Readiness = {
    date, algorithmVersion: READINESS_VERSION, score, rawScore: raw === null ? null : r1(raw), category: categoryOf(score), coverage, confidence, components: comps,
    favorable: avail.filter((c) => c.subScore! >= 75).map((c) => `${c.label} : ${c.detail}`),
    vigilance: avail.filter((c) => c.subScore! < 50).map((c) => `${c.label} : ${c.detail}`),
    signals, consult: ind.consult,
    missing: comps.filter((c) => !c.available).map((c) => `${c.label} : ${c.missing}`),
    excludedBodyMap: !!opts.excludeBodyMap,
  };
  memo.set(key, r);
  return r;
}

/* ------------------------------ Historique versionné ------------------------------ */

export function toSnapshot(r: Readiness): ReadinessSnapshot {
  const t = new Date().toISOString();
  return {
    date: r.date, algorithmVersion: r.algorithmVersion, score: r.score, category: r.category, coverage: r.coverage, confidence: r.confidence,
    components: r.components.map((c) => ({ id: c.id, weight: c.weight, subScore: c.subScore, inputs: c.inputs.map((i) => ({ key: i.key, value: i.value, date: i.date, nature: i.nature })) })),
    computedAt: t,
  };
}
const sameResult = (a: ReadinessSnapshot, b: ReadinessSnapshot) => a.score === b.score && a.coverage === b.coverage && JSON.stringify(a.components) === JSON.stringify(b.components);

/** Score d'une date : instantané conservé s'il existe (avec sa version), sinon calcul courant (non encore conservé). */
export function readinessOn(date: string): { snapshot: ReadinessSnapshot; stored: boolean } | null {
  const snap = getState().readiness.find((x) => x.date === date);
  if (snap) return { snapshot: snap, stored: true };
  const r = computeReadiness(date);
  return r.coverage > 0 ? { snapshot: toSnapshot(r), stored: false } : null;
}

/**
 * Conserve les scores calculés : crée l'instantané manquant d'un jour documenté ; met à jour un instantané de la
 * MÊME version si les données du jour ont changé (saisie tardive) ; ne touche jamais un instantané d'une autre version.
 */
export async function syncReadinessHistory(days = 120): Promise<number> {
  const today = todayISO();
  const stored = new Map(getState().readiness.map((x) => [x.date, x]));
  const puts: ReadinessSnapshot[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const old = stored.get(d);
    if (old && old.algorithmVersion !== READINESS_VERSION) continue;
    const r = computeReadiness(d);
    if (r.coverage === 0 && !old) continue;
    const snap = toSnapshot(r);
    if (old && sameResult(old, snap)) continue;
    puts.push(old ? { ...snap, firstComputedAt: old.firstComputedAt || old.computedAt } : snap);
  }
  if (puts.length) await write([{ store: 'readiness', put: puts as any }]);
  return puts.length;
}

/** Restrictions actives : affichées séparément, prioritaires, sans effet sur le score. */
export const restrictionsFor = (date = todayISO()) => activeRestrictions(date);
