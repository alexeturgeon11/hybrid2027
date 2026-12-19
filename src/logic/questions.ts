/**
 * Questions adaptatives — règles déterministes (max 4), par ordre de priorité.
 * Chaque question indique la règle qui l'a déclenchée.
 */
import type { ReviewQuestion } from '../types';
import type { Indicator } from './recovery';
import type { WeekMetrics } from './review';

export function generateQuestions(m: WeekMetrics, prev: WeekMetrics[], ind: Indicator): ReviewQuestion[] {
  const q: ReviewQuestion[] = [];
  const p1 = prev[0];

  // 1. Douleur
  if (m.pains.length) {
    const worst = m.pains.reduce((a, b) => (b.intensity > a.intensity ? b : a));
    q.push({
      id: 'pain', rule: 'douleur_enregistree',
      why: `${m.pains.length} douleur(s) enregistrée(s) cette semaine (max ${worst.intensity}/10${worst.location ? `, ${worst.location}` : ''}).`,
      text: `Une douleur a été enregistrée${worst.location ? ` (${worst.location})` : ''}. Est-elle toujours présente ?`,
      options: ['Non, disparue', 'Oui, en diminution', 'Oui, stable', 'Oui, en augmentation'],
    });
  }
  // 2. Symptôme inhabituel
  if (m.unusualSymptoms.length && q.length < 4) {
    q.push({ id: 'unusual', rule: 'symptome_inhabituel', why: 'Un symptôme inhabituel a été signalé dans le suivi quotidien.',
      text: 'Un symptôme inhabituel a été noté. As-tu pu en parler à un professionnel de santé ?', options: ['Oui', 'Pas encore', 'Ce n’est plus d’actualité'] });
  }
  // 3. RPE réel > prévu
  const over = m.sessions.filter((s) => s.actualRPE !== null && s.targetRPE !== null && (s.actualRPE as number) - (s.targetRPE as number) >= 1);
  if (over.length >= 2 || (m.rpeGap !== null && m.rpeGap >= 1.5)) {
    q.push({ id: 'rpe_high', rule: 'rpe_reel_superieur',
      why: `RPE réel supérieur au prévu sur ${over.length} séance(s) (écart moyen ${m.rpeGap !== null ? m.rpeGap.toFixed(1) : '—'}).`,
      text: 'Le RPE réel est régulièrement supérieur au RPE prévu. Quelle pourrait en être la raison ?',
      options: ['Charges trop ambitieuses', 'Fatigue / sommeil', 'Stress ou charge mentale', 'Technique / nouvel exercice', 'Autre'] });
  }
  // 4. Énergie en baisse
  if (m.energyBefore !== null && p1?.energyBefore != null && p1.energyBefore - m.energyBefore >= 0.5) {
    q.push({ id: 'energy_drop', rule: 'energie_en_baisse',
      why: `Énergie avant séance : ${p1.energyBefore.toFixed(1)} → ${m.energyBefore.toFixed(1)} / 5.`,
      text: 'L’énergie a diminué. As-tu remarqué un changement dans ton sommeil ou ton stress ?',
      options: ['Sommeil moins bon', 'Stress plus élevé', 'Les deux', 'Rien de particulier'] });
  } else if (m.sleepQuality !== null && m.sleepQuality <= 2.5) {
    q.push({ id: 'sleep_low', rule: 'sommeil_bas', why: `Qualité de sommeil moyenne : ${m.sleepQuality.toFixed(1)}/5.`,
      text: 'Ton sommeil semble moins bon cette semaine. Est-ce ponctuel ou durable ?', options: ['Ponctuel', 'Depuis plusieurs semaines', 'Je ne sais pas'] });
  }
  // 5. Séances sautées / non réalisées
  if (m.skipped + m.missed > 0) {
    q.push({ id: 'skipped', rule: 'seances_non_realisees', why: `${m.skipped} séance(s) sautée(s), ${m.missed} non réalisée(s).`,
      text: 'Une ou plusieurs séances n’ont pas été réalisées. Qu’est-ce qui a empêché de les faire ?',
      options: ['Manque de temps', 'Fatigue', 'Douleur', 'Imprévu', 'Autre'] });
  }
  // 6. Progression des charges avec récupération satisfaisante
  const up = m.lifts.filter((l) => l.delta !== null && l.delta > 0);
  if (up.length && ind.level === 'green') {
    q.push({ id: 'progress_ready', rule: 'charges_en_progression',
      why: `Progression sur ${up.map((l) => l.name).slice(0, 3).join(', ')} et indicateur vert.`,
      text: 'Les charges ont progressé. Te sens-tu prête à poursuivre cette progression ?', options: ['Oui', 'Oui, mais prudemment', 'Non, je préfère consolider'] });
  }
  // 7. Données insuffisantes
  if (m.checkins === 0 && m.recoveryDays === 0 && m.completed + m.modified > 0) {
    q.push({ id: 'low_data', rule: 'donnees_insuffisantes', why: 'Aucun check-in ni suivi quotidien cette semaine.',
      text: 'Peu de données Wellness cette semaine. Comment te sentais-tu globalement ?', options: ['Bien', 'Moyennement', 'Fatiguée'] });
  }
  // 8. Question de clôture par défaut
  q.push({ id: 'constraints', rule: 'contraintes_semaine_suivante', why: 'Question systématique si moins de 4 questions.',
    text: 'As-tu des contraintes particulières la semaine prochaine ?', options: ['Aucune', 'Moins de temps', 'Voyage', 'Événement / compétition'] });

  return q.slice(0, 4);
}
