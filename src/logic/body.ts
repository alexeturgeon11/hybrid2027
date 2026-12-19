/**
 * Body Map (v1.1.2) — référentiel des régions corporelles (BodyRegion), épisodes de symptômes
 * (SymptomEpisode) et observations datées (SymptomObservation).
 * Outil de suivi personnel : aucune interprétation médicale, aucune cause attribuée automatiquement.
 *
 * Identifiants de régions STABLES : `${base}` pour une région centrale, `${base}-l` / `${base}-r`
 * pour la gauche / la droite ANATOMIQUES. Ne jamais renommer un identifiant existant.
 */
import type { SymptomEpisode, SymptomMoment, SymptomObservation, SymptomTrigger, SymptomType } from '../types';
import { SYMPTOM_TYPE_LABELS } from '../types';
import { del, getState, put, write } from '../db';
import { addDays, uid } from './dates';

export const BODY_REGIONS_VERSION = 'hybrid2027.bodyRegions.v1';

type Shape = { t: 'r'; x: number; y: number; w: number; h: number; r?: number } | { t: 'e'; cx: number; cy: number; rx: number; ry: number } | { t: 'p'; pts: [number, number][] };
type Gender = 'm' | 'f' | 'mp' | 'fp';
export type BodyGroup = 'head' | 'upper' | 'trunk' | 'lower';
export const BODY_GROUP_LABELS: Record<BodyGroup, string> = { head: 'Tête et cou', upper: 'Haut du corps', trunk: 'Tronc et bassin', lower: 'Bas du corps' };

interface BaseDef { base: string; label: string; group: BodyGroup; lateral: boolean; g: Gender; front?: Shape; back?: Shape }

const r = (x: number, y: number, w: number, h: number, rr = 6): Shape => ({ t: 'r', x, y, w, h, r: rr });
const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({ t: 'e', cx, cy, rx, ry });
const p = (...pts: [number, number][]): Shape => ({ t: 'p', pts });

/** Formes dessinées dans un repère 200 × 460 ; pour les régions latérales, la forme décrit le côté GAUCHE DE L'ÉCRAN. */
const BASES: BaseDef[] = [
  // Tête et cou
  { base: 'head', label: 'Tête', group: 'head', lateral: false, g: 'f', front: e(100, 34, 21, 26), back: e(100, 34, 21, 26) },
  { base: 'nape', label: 'Nuque', group: 'head', lateral: false, g: 'f', back: r(88, 60, 24, 12, 4) },
  { base: 'cervical', label: 'Cervicales', group: 'head', lateral: false, g: 'fp', back: r(91, 73, 18, 11, 4) },
  { base: 'neck', label: 'Cou', group: 'head', lateral: true, g: 'm', front: r(86, 60, 14, 17, 4) },
  // Haut du corps
  { base: 'shoulder', label: 'Épaule', group: 'upper', lateral: true, g: 'f', front: e(64, 92, 15, 13), back: e(64, 94, 15, 13) },
  { base: 'trap', label: 'Trapèze', group: 'upper', lateral: true, g: 'm', back: p([99, 78], [99, 96], [79, 100], [72, 86]) },
  { base: 'scapula', label: 'Omoplate', group: 'upper', lateral: true, g: 'f', back: r(72, 104, 19, 34) },
  { base: 'pec', label: 'Pectoral', group: 'upper', lateral: true, g: 'm', front: r(73, 82, 26, 38, 8) },
  { base: 'upper-back', label: 'Haut du dos', group: 'upper', lateral: false, g: 'm', back: r(92, 100, 16, 40, 4) },
  { base: 'mid-back', label: 'Milieu du dos', group: 'upper', lateral: false, g: 'm', back: r(76, 142, 48, 32) },
  { base: 'biceps', label: 'Biceps', group: 'upper', lateral: true, g: 'm', front: r(46, 104, 16, 46, 7) },
  { base: 'triceps', label: 'Triceps', group: 'upper', lateral: true, g: 'm', back: r(46, 108, 16, 44, 7) },
  { base: 'elbow', label: 'Coude', group: 'upper', lateral: true, g: 'm', front: e(52, 160, 9, 8), back: e(53, 160, 9, 8) },
  { base: 'forearm', label: 'Avant-bras', group: 'upper', lateral: true, g: 'm', front: r(39, 169, 17, 44, 7), back: r(39, 169, 17, 44, 7) },
  { base: 'wrist', label: 'Poignet', group: 'upper', lateral: true, g: 'm', front: r(37, 215, 17, 10, 4), back: r(37, 215, 17, 10, 4) },
  { base: 'hand', label: 'Main', group: 'upper', lateral: true, g: 'f', front: e(44, 240, 10, 15), back: e(44, 240, 10, 15) },
  // Tronc et bassin
  { base: 'abs-upper', label: 'Abdominaux supérieurs', group: 'trunk', lateral: false, g: 'mp', front: r(83, 123, 34, 37) },
  { base: 'abs-lower', label: 'Abdominaux inférieurs', group: 'trunk', lateral: false, g: 'mp', front: r(83, 162, 34, 36) },
  { base: 'oblique', label: 'Oblique', group: 'trunk', lateral: true, g: 'm', front: r(70, 124, 12, 72) },
  { base: 'lumbar', label: 'Lombaires', group: 'trunk', lateral: false, g: 'fp', back: r(80, 176, 40, 28) },
  { base: 'sacrum', label: 'Sacrum', group: 'trunk', lateral: false, g: 'm', back: r(89, 206, 22, 18) },
  { base: 'pelvis', label: 'Bassin', group: 'trunk', lateral: false, g: 'm', front: r(81, 200, 38, 20) },
  { base: 'hip', label: 'Hanche', group: 'trunk', lateral: true, g: 'f', front: e(69, 212, 10, 13) },
  { base: 'groin', label: 'Aine', group: 'trunk', lateral: true, g: 'f', front: p([80, 222], [99, 222], [99, 237], [88, 237]) },
  { base: 'glute', label: 'Fessier', group: 'trunk', lateral: true, g: 'm', back: e(80, 236, 19, 19) },
  // Bas du corps
  { base: 'quad', label: 'Quadriceps', group: 'lower', lateral: true, g: 'm', front: r(69, 240, 22, 76, 9) },
  { base: 'adductor', label: 'Adducteurs', group: 'lower', lateral: true, g: 'mp', front: r(92, 240, 8, 62, 4) },
  { base: 'thigh-lateral', label: 'Face externe de la cuisse', group: 'lower', lateral: true, g: 'f', front: r(59, 236, 9, 78, 4), back: r(59, 258, 9, 62, 4) },
  { base: 'hamstring', label: 'Ischio-jambiers', group: 'lower', lateral: true, g: 'mp', back: r(69, 258, 29, 64, 9) },
  { base: 'knee', label: 'Genou', group: 'lower', lateral: true, g: 'm', front: e(81, 330, 13, 11), back: e(83, 333, 13, 10) },
  { base: 'calf', label: 'Mollet', group: 'lower', lateral: true, g: 'm', back: r(71, 346, 26, 54, 11) },
  { base: 'shin-medial', label: 'Face interne du tibia', group: 'lower', lateral: true, g: 'f', front: r(89, 347, 7, 60, 3) },
  { base: 'shin-anterior', label: 'Face antérieure du tibia', group: 'lower', lateral: true, g: 'f', front: r(75, 345, 13, 64, 5) },
  { base: 'achilles', label: 'Tendon d’Achille', group: 'lower', lateral: true, g: 'm', back: r(80, 402, 10, 16, 3) },
  { base: 'ankle', label: 'Cheville', group: 'lower', lateral: true, g: 'f', front: r(74, 412, 21, 11, 4), back: r(74, 420, 22, 9, 4) },
  { base: 'heel', label: 'Talon', group: 'lower', lateral: true, g: 'm', back: e(85, 438, 11, 8) },
  { base: 'arch', label: 'Voûte plantaire', group: 'lower', lateral: true, g: 'f', back: r(76, 448, 20, 10, 4) },
  { base: 'foot-top', label: 'Dessus du pied', group: 'lower', lateral: true, g: 'm', front: r(71, 425, 24, 13, 4) },
  { base: 'forefoot', label: 'Avant-pied', group: 'lower', lateral: true, g: 'm', front: r(66, 440, 28, 12, 5) },
];

export type Side = 'l' | 'r' | null;
export interface BodyRegion { id: string; base: string; label: string; short: string; group: BodyGroup; side: Side; views: ('front' | 'back')[] }

const sideWord = (g: Gender, s: 'l' | 'r') => (s === 'l' ? (g.endsWith('p') ? 'gauches' : 'gauche') : ({ m: 'droit', f: 'droite', mp: 'droits', fp: 'droites' } as const)[g]);

export const BODY_REGIONS: BodyRegion[] = BASES.flatMap((b): BodyRegion[] => {
  const views = ([b.front && 'front', b.back && 'back'].filter(Boolean)) as ('front' | 'back')[];
  if (!b.lateral) return [{ id: b.base, base: b.base, label: b.label, short: b.label, group: b.group, side: null, views }];
  return (['l', 'r'] as const).map((s) => ({ id: `${b.base}-${s}`, base: b.base, label: `${b.label} ${sideWord(b.g, s)}`, short: `${b.label} ${s === 'l' ? 'G' : 'D'}`, group: b.group, side: s, views }));
});
// Régions accessibles uniquement par la liste (non dessinées) : extensible ici sans changer les identifiants existants.
export const LIST_ONLY: BodyRegion[] = [];
export const ALL_REGIONS = [...BODY_REGIONS, ...LIST_ONLY];
export const regionById = (id: string): BodyRegion => ALL_REGIONS.find((x) => x.id === id) || { id, base: id, label: id, short: id, group: 'trunk', side: null, views: [] };
export const regionLabel = (id: string) => regionById(id).label;

/* ------------------------------ Géométrie SVG ------------------------------ */

const mirrorShape = (s: Shape): Shape => (s.t === 'r' ? { ...s, x: 200 - s.x - s.w } : s.t === 'e' ? { ...s, cx: 200 - s.cx } : { t: 'p', pts: s.pts.map(([x, y]) => [200 - x, y] as [number, number]) });
export interface DrawnRegion { id: string; shape: Shape }

/** Formes d'une vue. Face : la DROITE anatomique est à gauche de l'écran. Dos : la GAUCHE anatomique est à gauche. */
export function regionsForView(view: 'front' | 'back'): DrawnRegion[] {
  const out: DrawnRegion[] = [];
  for (const b of BASES) {
    const s = b[view]; if (!s) continue;
    if (!b.lateral) { out.push({ id: b.base, shape: s }); continue; }
    const screenLeftSide = view === 'front' ? 'r' : 'l';
    const other = screenLeftSide === 'r' ? 'l' : 'r';
    out.push({ id: `${b.base}-${screenLeftSide}`, shape: s }, { id: `${b.base}-${other}`, shape: mirrorShape(s) });
  }
  // dessiner les grandes formes d'abord pour que les petites restent touchables
  const area = (s: Shape) => (s.t === 'r' ? s.w * s.h : s.t === 'e' ? Math.PI * s.rx * s.ry : 600);
  return out.sort((a, b) => area(b.shape) - area(a.shape));
}
export function shapeToSvg(s: Shape): { tag: 'rect' | 'ellipse' | 'polygon'; attrs: Record<string, any> } {
  if (s.t === 'r') return { tag: 'rect', attrs: { x: s.x, y: s.y, width: s.w, height: s.h, rx: s.r ?? 6 } };
  if (s.t === 'e') return { tag: 'ellipse', attrs: { cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry } };
  return { tag: 'polygon', attrs: { points: s.pts.map((q) => q.join(',')).join(' ') } };
}

/* ------------------------------ Épisodes et observations ------------------------------ */

const now = () => new Date().toISOString();
const clean = <T extends object>(o: T): T => { const x: any = { ...o }; Object.keys(x).forEach((k) => (x[k] === undefined || x[k] === '' || (Array.isArray(x[k]) && !x[k].length)) && delete x[k]); return x; };

export const episodes = () => getState().symptomEpisodes;
export const observationsOf = (episodeId: string) => getState().symptomObservations.filter((o) => o.episodeId === episodeId).sort((a, b) => (a.date + a.createdAt).localeCompare(b.date + b.createdAt));
export const activeEpisodes = () => episodes().filter((e) => e.status === 'active').sort((a, b) => a.startDate.localeCompare(b.startDate));
export const episodesForRegion = (regionId: string) => episodes().filter((e) => e.regionId === regionId).sort((a, b) => b.startDate.localeCompare(a.startDate));
export const episodeById = (id: string) => episodes().find((e) => e.id === id);

export function lastWithIntensity(episodeId: string, upTo?: string): SymptomObservation | undefined {
  return observationsOf(episodeId).filter((o) => typeof o.intensity === 'number' && (!upTo || o.date <= upTo)).pop();
}
export function firstWithIntensity(episodeId: string): SymptomObservation | undefined {
  return observationsOf(episodeId).find((o) => typeof o.intensity === 'number');
}
export function lastObservation(episodeId: string): SymptomObservation | undefined { return observationsOf(episodeId).pop(); }

/** Tendance simple sur les deux dernières intensités renseignées (aucune interprétation clinique). */
export function trend(episodeId: string): 'down' | 'up' | 'stable' | null {
  const xs = observationsOf(episodeId).filter((o) => typeof o.intensity === 'number');
  if (xs.length < 2) return null;
  const a = xs[xs.length - 2].intensity!, b = xs[xs.length - 1].intensity!;
  return b < a ? 'down' : b > a ? 'up' : 'stable';
}
export const TREND_LABEL = { down: 'en baisse', up: 'en hausse', stable: 'stable' } as const;

/** États de la carte : 'active' = épisode actif ; 'history' = uniquement des épisodes résolus / archivés. */
export function regionStates(): Map<string, 'active' | 'history'> {
  const m = new Map<string, 'active' | 'history'>();
  for (const e of episodes()) { if (e.status === 'active') m.set(e.regionId, 'active'); else if (!m.has(e.regionId)) m.set(e.regionId, 'history'); }
  return m;
}

export interface SymptomDraft { regionId: string; type?: SymptomType; intensity?: number; moment?: SymptomMoment; trigger?: SymptomTrigger; triggerDetail?: string; comment?: string; continueEpisodeId?: string | null }

/** Crée (ou complète) les épisodes d'une saisie groupée / individualisée. Une observation par région. */
export async function saveSymptoms(drafts: SymptomDraft[], date: string, links: { sessionLogId?: string; recoveryLogId?: string } = {}, isDemo = false): Promise<{ created: number; continued: number }> {
  const eps: SymptomEpisode[] = []; const obs: SymptomObservation[] = []; let continued = 0;
  const t = now();
  for (const d of drafts) {
    let epId = d.continueEpisodeId || undefined;
    if (epId && episodeById(epId)) {
      continued++;
      const cur = episodeById(epId)!;
      const patch: any = { updatedAt: t };
      if (d.trigger && !cur.trigger) patch.trigger = d.trigger;
      if (d.triggerDetail && !cur.triggerDetail) patch.triggerDetail = d.triggerDetail;
      eps.push({ ...cur, ...patch });
    } else {
      epId = uid('ep');
      eps.push(clean<SymptomEpisode>({ id: epId, regionId: d.regionId, type: d.type || 'pain', status: 'active', startDate: date, trigger: d.trigger, triggerDetail: d.triggerDetail, createdAt: t, updatedAt: t, isDemo: isDemo || undefined }));
    }
    obs.push(clean<SymptomObservation>({ id: uid('obs'), episodeId: epId!, date, intensity: d.intensity, moment: d.moment, comment: d.comment, sessionLogId: links.sessionLogId, recoveryLogId: links.recoveryLogId, createdAt: t, updatedAt: t, isDemo: isDemo || undefined }));
  }
  await write([{ store: 'symptomEpisodes', put: eps }, { store: 'symptomObservations', put: obs }]);
  return { created: drafts.length - continued, continued };
}

/** Mise à jour rapide depuis le check-in : crée l'observation du jour, ou modifie celle déjà saisie ce jour-là. */
export async function quickIntensity(episodeId: string, date: string, intensity: number | undefined) {
  const today = observationsOf(episodeId).filter((o) => o.date === date);
  const t = now();
  if (today.length) {
    const o = today[today.length - 1];
    const nextObs = clean({ ...o, intensity, updatedAt: t });
    // observation devenue vide (intensité effacée, sans autre information) → supprimée
    if (intensity === undefined && !o.comment && !o.moment && !o.sessionLogId && !o.recoveryLogId) { await del('symptomObservations', o.id); return; }
    await put('symptomObservations', nextObs);
  } else if (intensity !== undefined) {
    await put('symptomObservations', { id: uid('obs'), episodeId, date, intensity, createdAt: t, updatedAt: t });
  }
}

/** Mise à jour groupée (v1.1.3) : même logique que la mise à jour rapide (une observation par jour, rien sans valeur). */
export async function quickUpdate(episodeId: string, date: string, f: { intensity?: number; moment?: SymptomMoment }) {
  if (f.intensity === undefined && !f.moment) return;
  const today = observationsOf(episodeId).filter((o) => o.date === date);
  const t = now();
  if (today.length) { const o = today[today.length - 1]; await put('symptomObservations', clean({ ...o, ...(f.intensity !== undefined ? { intensity: f.intensity } : {}), ...(f.moment ? { moment: f.moment } : {}), updatedAt: t })); }
  else await put('symptomObservations', clean({ id: uid('obs'), episodeId, date, intensity: f.intensity, moment: f.moment, createdAt: t, updatedAt: t }));
}

export async function addObservation(episodeId: string, date: string, fields: Partial<SymptomObservation> = {}) {
  const t = now();
  await put('symptomObservations', clean({ id: uid('obs'), episodeId, date, ...fields, createdAt: t, updatedAt: t }));
}
export async function updateObservation(o: SymptomObservation, patch: Partial<SymptomObservation>) {
  const x: any = clean({ ...o, ...patch, updatedAt: now() }); if (o.isDemo) delete x.isDemo;
  for (const k of Object.keys(patch)) if ((patch as any)[k] === undefined) delete x[k];
  await put('symptomObservations', x);
}
export const deleteObservation = (id: string) => del('symptomObservations', id);
export async function updateEpisode(e: SymptomEpisode, patch: Partial<SymptomEpisode>) {
  const x: any = clean({ ...e, ...patch, updatedAt: now() }); if (e.isDemo) delete x.isDemo;
  for (const k of Object.keys(patch)) if ((patch as any)[k] === undefined) delete x[k];
  await put('symptomEpisodes', x);
}
export const resolveEpisode = (e: SymptomEpisode, date: string) => updateEpisode(e, { status: 'resolved', resolvedDate: date });
export const reactivateEpisode = (e: SymptomEpisode) => updateEpisode(e, { status: 'active', resolvedDate: undefined });
export const archiveEpisode = (e: SymptomEpisode) => updateEpisode(e, { status: 'archived' });
/** Récidive : NOUVEL épisode (jamais de fusion automatique avec l'ancien). */
export async function recurEpisode(e: SymptomEpisode, date: string) { await saveSymptoms([{ regionId: e.regionId, type: e.type }], date); }
/** Suppression en cascade (épisode + toutes ses observations) ; libère une douleur ancienne convertie. */
export async function deleteEpisode(e: SymptomEpisode) {
  const obsIds = getState().symptomObservations.filter((o) => o.episodeId === e.id).map((o) => o.id);
  const ops: any[] = [{ store: 'symptomEpisodes', del: [e.id] }, { store: 'symptomObservations', del: obsIds }];
  if (e.legacyRef) {
    const entry = getState().recovery.find((x) => x.date === e.legacyRef!.date);
    if (entry?.pains?.some((pp) => pp.convertedEpisodeId === e.id)) ops.push({ store: 'recovery', put: [{ ...entry, pains: entry.pains.map((pp) => (pp.convertedEpisodeId === e.id ? (({ convertedEpisodeId, ...rest }) => rest)(pp) : pp)) }] });
  }
  await write(ops);
}

export const episodeTitle = (e: SymptomEpisode) => `${regionLabel(e.regionId)} · ${SYMPTOM_TYPE_LABELS[e.type]}`;

/* ------------------------------ Douleurs anciennes (texte libre) ------------------------------ */

const KEYWORDS: [RegExp, string][] = [
  [/nuque/, 'nape'], [/cervical/, 'cervical'], [/haut du dos/, 'upper-back'], [/milieu du dos/, 'mid-back'], [/(bas du dos|lombaire)/, 'lumbar'], [/sacrum/, 'sacrum'], [/bassin/, 'pelvis'], [/t[eê]te/, 'head'],
  [/[ée]paule/, 'shoulder'], [/trap[eè]ze/, 'trap'], [/omoplate/, 'scapula'], [/pectora/, 'pec'], [/biceps/, 'biceps'], [/triceps/, 'triceps'], [/coude/, 'elbow'], [/avant-bras/, 'forearm'], [/poignet/, 'wrist'],
  [/oblique/, 'oblique'], [/hanche/, 'hip'], [/aine/, 'groin'], [/fess/, 'glute'], [/quadri/, 'quad'], [/ischio/, 'hamstring'], [/adduct/, 'adductor'], [/genou/, 'knee'], [/mollet/, 'calf'],
  [/achille/, 'achilles'], [/cheville/, 'ankle'], [/talon/, 'heel'], [/vo[uû]te/, 'arch'],
];
/** Correspondance proposée UNIQUEMENT si elle est explicite (région reconnue et, pour une région latérale, côté précisé). */
export function legacySuggestion(location: string): string | undefined {
  const t = location.toLowerCase().normalize('NFC');
  const hit = KEYWORDS.find(([re]) => re.test(t));
  if (!hit) return undefined;
  const base = hit[1];
  const def = BASES.find((b) => b.base === base);
  if (!def) return undefined;
  if (!def.lateral) return base;
  const left = /\bgauche/.test(t), right = /\bdroit/.test(t);
  if (left === right) return undefined; // côté absent ou ambigu → pas de correspondance automatique
  return `${base}-${left ? 'l' : 'r'}`;
}

export interface LegacyPain { date: string; index: number; location: string; intensity: number; comment?: string; convertedEpisodeId?: string; suggestion?: string }
export function legacyPains(): LegacyPain[] {
  return getState().recovery.flatMap((e) => (e.pains || []).map((pp, i) => ({ date: e.date, index: i, ...pp, suggestion: legacySuggestion(pp.location) }))).sort((a, b) => b.date.localeCompare(a.date));
}
/** Conversion à la demande : crée un épisode RÉSOLU OU ACTIF choisi par l'utilisatrice, avec l'observation d'origine, et marque la douleur ancienne (non supprimée). */
export async function convertLegacy(lp: LegacyPain, regionId: string, type: SymptomType, active: boolean) {
  const t = now(); const epId = uid('ep');
  const entry = getState().recovery.find((x) => x.date === lp.date);
  if (!entry?.pains?.[lp.index]) return;
  const ep: SymptomEpisode = clean({ id: epId, regionId, type, status: active ? 'active' : 'resolved', startDate: lp.date, resolvedDate: active ? undefined : lp.date, legacyRef: { date: lp.date, location: lp.location }, createdAt: t, updatedAt: t });
  const ob: SymptomObservation = clean({ id: uid('obs'), episodeId: epId, date: lp.date, intensity: lp.intensity, comment: lp.comment, createdAt: t, updatedAt: t });
  const pains = entry.pains.map((pp, i) => (i === lp.index ? { ...pp, convertedEpisodeId: epId } : pp));
  await write([{ store: 'symptomEpisodes', put: [ep] }, { store: 'symptomObservations', put: [ob] }, { store: 'recovery', put: [{ ...entry, pains }] }]);
}

/* ------------------------------ Données pour l'indicateur et le bilan ------------------------------ */

/** Observations de type « douleur » avec intensité (pour l'indicateur de récupération et le bilan). */
export function painObservations(from: string, to: string): { date: string; intensity: number; regionId: string; episodeId: string }[] {
  const eps = new Map(episodes().filter((e) => e.type === 'pain').map((e) => [e.id, e]));
  return getState().symptomObservations.filter((o) => eps.has(o.episodeId) && typeof o.intensity === 'number' && o.date >= from && o.date <= to)
    .map((o) => ({ date: o.date, intensity: o.intensity!, regionId: eps.get(o.episodeId)!.regionId, episodeId: o.episodeId }));
}

/* ------------------------------ Démo ------------------------------ */

export async function seedDemoSymptoms(today: string) {
  const t = now(); const ep = uid('ep');
  await write([
    { store: 'symptomEpisodes', put: [{ id: ep, regionId: 'calf-l', type: 'pain', status: 'active', startDate: addDays(today, -6), trigger: 'running', createdAt: t, updatedAt: t, isDemo: true }] },
    { store: 'symptomObservations', put: [[-6, 4, 'after_training'], [-4, 3, 'wake'], [-2, 2, 'rest']].map(([d, i, m]) => ({ id: uid('obs'), episodeId: ep, date: addDays(today, d as number), intensity: i, moment: m, createdAt: t, updatedAt: t, isDemo: true })) },
  ]);
}
