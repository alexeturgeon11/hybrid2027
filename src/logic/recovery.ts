/**
 * Signaux de vigilance (ancien « indicateur de récupération » v1.0) — règles déterministes, transparentes et configurables.
 * Depuis la v1.1.4 ils sont affichés avec le Readiness (un seul indicateur visible) et restent exportés dans `recovery.indicator` (compatibilité).
 * INDICATIF UNIQUEMENT : non validé médicalement, ne constitue pas un diagnostic.
 * Ne déclenche jamais d'augmentation automatique de charge ou de volume.
 */
import type { RecoveryRules } from '../types';
import { getState } from '../db';
import { addDays, formatShort, todayISO } from './dates';
import { painObservations } from './body';
import { avg } from './review';

export type Level = 'green' | 'yellow' | 'red' | 'unknown';
export interface Indicator { level: Level; reasons: string[]; dataPoints: number; consult: boolean }

export const LEVEL_LABEL: Record<Level, string> = { green: 'Vert', yellow: 'Jaune', red: 'Rouge', unknown: 'Données insuffisantes' };

interface PainPoint { date: string; intensity: number; source: string; key?: string }

/** opts.excludeBodyMap : calcul sans les données de la carte corporelle (export quand l'option est décochée). */
export function computeIndicator(rules: RecoveryRules, date = todayISO(), opts: { excludeBodyMap?: boolean } = {}): Indicator {
  const s = getState();
  const from7 = addDays(date, -6), from3 = addDays(date, -2), from30 = addDays(date, -36);
  const rec7 = s.recovery.filter((r) => r.date >= from7 && r.date <= date);
  const base = s.recovery.filter((r) => r.date >= from30 && r.date < from7);
  const logs7 = s.logs.filter((l) => l.date >= from7 && l.date <= date);
  const red: string[] = [], yellow: string[] = [];

  // Douleurs — sources (logique documentée) :
  //  • suivi quotidien (douleurs localisées saisies avant v1.1.2) • douleurs au réveil (0-10, sans localisation)
  //  • carte corporelle : observations d'épisodes de type « Douleur » avec intensité (v1.1.2)
  //  • séances : douleur du check-in avant séance et douleur après séance
  // Les raisons affichées citent la SOURCE et la date, jamais la région (confidentialité des exports).
  const pains: PainPoint[] = [];
  const from14 = addDays(date, -13);
  for (const r of s.recovery.filter((x) => x.date >= from14 && x.date <= date)) {
    r.pains?.forEach((p) => { if (!p.convertedEpisodeId) pains.push({ date: r.date, intensity: p.intensity, source: 'suivi quotidien' }); });
    if (typeof r.wakePain === 'number') pains.push({ date: r.date, intensity: r.wakePain, source: 'au réveil' });
  }
  if (!opts.excludeBodyMap) for (const o of painObservations(from14, date)) pains.push({ date: o.date, intensity: o.intensity, source: 'carte corporelle', key: o.episodeId });
  for (const l of s.logs.filter((x) => x.date >= from14 && x.date <= date)) {
    if (l.checkin?.pain && l.checkin.painReport) pains.push({ date: l.date, intensity: l.checkin.painReport.intensity, source: 'avant séance' });
    if (typeof l.post?.pain === 'number') pains.push({ date: l.date, intensity: l.post.pain, source: 'après séance' });
  }
  pains.sort((a, b) => a.date.localeCompare(b.date));
  const recentPains = pains.filter((p) => p.date >= from3);
  const worst = recentPains.reduce<PainPoint | undefined>((a, b) => (!a || b.intensity > a.intensity ? b : a), undefined);
  const maxRecent = worst?.intensity ?? 0;
  const src = worst ? ` (${worst.source}, ${formatShort(worst.date)})` : '';
  if (maxRecent >= rules.redPain) red.push(`Douleur de ${maxRecent}/10${src} ces 3 derniers jours (seuil rouge : ${rules.redPain}).`);
  else if (maxRecent >= rules.yellowPain) yellow.push(`Douleur de ${maxRecent}/10${src} ces 3 derniers jours (seuil jaune : ${rules.yellowPain}).`);
  // Aggravation : n relevés consécutifs en hausse stricte, toutes sources confondues
  const positive = pains.filter((p) => p.intensity > 0);
  if (positive.length >= rules.painTrendSessions) {
    const tail = positive.slice(-rules.painTrendSessions);
    const rising = tail.every((p, i) => i === 0 || p.intensity > tail[i - 1].intensity);
    if (rising && tail[tail.length - 1].date >= from7) red.push(`Douleur en aggravation sur ${rules.painTrendSessions} relevés consécutifs (${tail.map((p) => `${p.intensity} ${p.source}`).join(' → ')}).`);
  }
  // Symptômes inhabituels
  const unusual = rec7.filter((r) => r.unusualSymptoms);
  if (unusual.length) red.push(`Symptôme inhabituel signalé le ${unusual.map((u) => u.date).join(', ')}.`);

  // RPE réel vs prévu
  const gaps = logs7.filter((l) => typeof l.post?.rpe === 'number' && typeof l.plannedSnapshot.targetRPE === 'number').map((l) => l.post!.rpe! - l.plannedSnapshot.targetRPE!);
  const g = avg(gaps);
  if (g !== null && g >= rules.rpeGap) yellow.push(`RPE réel supérieur au RPE prévu de ${g.toFixed(1)} point(s) en moyenne sur 7 jours.`);

  // Moyennes subjectives (check-ins + suivi quotidien)
  const checkins = logs7.map((l) => l.checkin).filter((c) => c && !c.skipped);
  const energy = avg([...rec7.map((r) => r.physicalEnergy), ...checkins.map((c) => c!.physicalEnergy)]);
  const sleep = avg([...rec7.map((r) => r.sleepQuality), ...checkins.map((c) => c!.sleepQuality)]);
  const stress = avg(rec7.map((r) => r.stress));
  const muscle = avg([...rec7.map((r) => r.muscleRecovery), ...checkins.map((c) => c!.muscleRecovery)]);
  if (energy !== null && energy <= rules.lowEnergy) yellow.push(`Énergie physique moyenne basse (${energy.toFixed(1)}/5).`);
  if (sleep !== null && sleep <= rules.lowSleep) yellow.push(`Qualité de sommeil moyenne basse (${sleep.toFixed(1)}/5).`);
  if (stress !== null && stress >= rules.highStress) yellow.push(`Stress perçu élevé (${stress.toFixed(1)}/5).`);
  if (muscle !== null && muscle <= rules.lowMuscleRecovery) yellow.push(`Récupération musculaire faible (${muscle.toFixed(1)}/5).`);

  // HRV / FC repos vs référence personnelle (30 jours précédents)
  const hrv = avg(rec7.map((r) => r.hrv)), hrvBase = avg(base.map((r) => r.hrv));
  if (hrv !== null && hrvBase !== null && base.filter((r) => r.hrv).length >= 5) {
    const drop = ((hrvBase - hrv) / hrvBase) * 100;
    if (drop >= rules.hrvDropPct) yellow.push(`HRV moyenne inférieure de ${Math.round(drop)} % à votre référence des semaines précédentes.`);
  }
  const rhr = avg(rec7.map((r) => r.restingHR)), rhrBase = avg(base.map((r) => r.restingHR));
  if (rhr !== null && rhrBase !== null && base.filter((r) => r.restingHR).length >= 5 && rhr - rhrBase >= rules.rhrRise) {
    yellow.push(`FC au repos supérieure de ${Math.round(rhr - rhrBase)} bpm à votre référence.`);
  }

  const dataPoints = rec7.length + checkins.length + logs7.filter((l) => l.post).length;
  if (red.length) return { level: 'red', reasons: [...red, ...yellow], dataPoints, consult: true };
  if (yellow.length) return { level: 'yellow', reasons: yellow, dataPoints, consult: false };
  if (dataPoints === 0) return { level: 'unknown', reasons: ['Aucun check-in, suivi quotidien ou bilan de séance sur les 7 derniers jours.'], dataPoints, consult: false };
  return { level: 'green', reasons: [`Aucun signal d'alerte sur ${dataPoints} relevé(s) des 7 derniers jours.`], dataPoints, consult: false };
}
