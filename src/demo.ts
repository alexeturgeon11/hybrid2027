/**
 * Générateur de programme (démo 4 semaines + exemple 12 semaines) et de données fictives.
 * Toutes les données de démonstration portent isDemo = true et sont supprimables.
 */
import type { BodyCompEntry, ProgramVersion, RecoveryEntry, SessionLog } from './types';
import { addDays, isoDow, mondayOf, todayISO, uid } from './logic/dates';
import { lbToKg, weighInId } from './logic/weight';
import { validateProgram } from './logic/importProgram';
import { createProgramFromContent, findSession } from './logic/program';
import { startLog } from './logic/workout';
import { getState, write } from './db';
import { seedDemoRecovery } from './logic/wellness';
import { seedDemoSymptoms } from './logic/body';

const r25 = (x: number) => Math.round(x / 2.5) * 2.5;

export function buildProgramJSON(opts: { weeks: number; startDate: string; id: string; name: string; demo?: boolean }): any {
  const { weeks: N } = opts;
  const deloads = Array.from({ length: N }, (_, i) => i + 1).filter((n) => n % 4 === 0);
  const phaseSize = N <= 4 ? N : 4;
  const phaseNames = ['Fondations', 'Développement', 'Intensification', 'Consolidation'];
  const phaseGoals = [
    'Installer la technique, le volume de base et l’endurance aérobie.',
    'Augmenter progressivement les charges et le volume de course.',
    'Plus d’intensité sur la force et la puissance, maintien HYROX.',
    'Consolider les acquis et tester les progrès.',
  ];
  const phases: any[] = [];
  for (let p = 0; p * phaseSize < N; p++) {
    const weeks: any[] = [];
    for (let n = p * phaseSize + 1; n <= Math.min(N, (p + 1) * phaseSize); n++) weeks.push(buildWeek(n, deloads.includes(n)));
    phases.push({ id: `${opts.id}-ph${p + 1}`, name: N <= 4 ? 'Démonstration' : phaseNames[p % 4], goal: N <= 4 ? 'Programme fictif de démonstration' : phaseGoals[p % 4], weeks });
  }
  function buildWeek(n: number, deload: boolean) {
    // progression linéaire par bloc de 4 semaines, retour partiel après la récupération
    const step = deload ? 0 : (n - 1) - Math.floor((n - 1) / 4);
    const k = deload ? 0.85 : 1;
    const squat = r25((60 + step * 2.5) * k), press = r25((30 + step * 1.25) * k), clean = r25((40 + step * 1.25) * k);
    const rdl = r25((50 + step * 2.5) * k);
    const z2 = Math.min(50, 30 + Math.floor(step / 2) * 5) - (deload ? 10 : 0);
    const id = (s: string) => `w${n}-${s}`;
    return {
      id: `w${n}`, number: n, label: deload ? 'Semaine de récupération' : `Semaine ${n}`, isDeload: deload,
      notes: deload ? 'Volume réduit d’environ 30 %, intensité modérée.' : undefined,
      sessions: [
        {
          id: id('mon'), day: 1, name: 'Endurance & Stability', type: 'Endurance & Stability',
          objective: 'Développer la base aérobie et la stabilité du tronc', estimatedDurationMin: 60, targetRPE: deload ? 5 : 6,
          warmup: ['5 min marche rapide ou course très facile', 'Leg swings, hip openers, ankle rocks — 2 min'],
          blocks: [
            { id: id('mon-b1'), name: 'Course Zone 2', format: 'zone2', instructions: 'Allure conversationnelle, respiration nasale si possible.',
              exercises: [{ id: id('mon-run'), name: 'Run Zone 2', category: 'run', sets: 1, durationSec: z2 * 60, distanceM: Math.round(z2 / 6.3 * 1000 / 100) * 100, pace: '6:15-6:45/km', targetHR: 'Z2 (135-150)' }] },
            { id: id('mon-b2'), name: 'Circuit tronc', format: 'rounds', rounds: deload ? 2 : 3, instructions: 'Contrôle, qualité de mouvement, 30 s de transition.',
              exercises: [
                { id: id('mon-deadbug'), name: 'Dead bug', category: 'core', sets: deload ? 2 : 3, reps: 10, tempo: 'lent', notes: 'Bas du dos plaqué au sol' },
                { id: id('mon-sideplank'), name: 'Side plank', category: 'core', sets: deload ? 2 : 3, durationSec: 30 + Math.min(step, 4) * 5, notes: 'Chaque côté' },
                { id: id('mon-pallof'), name: 'Pallof press', category: 'core', sets: deload ? 2 : 3, reps: 12, loadText: 'Élastique moyen' },
                { id: id('mon-copenhagen'), name: 'Copenhagen plank', category: 'core', sets: deload ? 2 : 3, durationSec: 20, alternative: 'Copenhagen genou fléchi' },
              ] },
            { id: id('mon-b3'), name: 'Mobilité', format: 'mobility',
              exercises: [{ id: id('mon-mob'), name: 'Mobilité hanches & thoracique', category: 'mobility', sets: 1, durationSec: 480, notes: '90/90, couch stretch, open books' }] },
          ],
          cooldown: ['Respiration 4-6 : 2 min'],
        },
        {
          id: id('tue'), day: 2, name: 'Strength & Power', type: 'Strength & Power',
          objective: 'Force générale, haut du corps et puissance', estimatedDurationMin: 70, targetRPE: deload ? 6 : 8,
          warmup: ['Rameur 5 min progressif', 'Barbell complex à vide : 2 tours'],
          blocks: [
            { id: id('tue-b1'), name: 'Puissance', format: 'olympic', instructions: 'Vitesse avant la charge.',
              exercises: [{ id: id('tue-clean'), name: 'Power clean', category: 'olympic', sets: deload ? 4 : 5, reps: 3, load: clean, restSec: 90, targetRPE: 7 }] },
            { id: id('tue-b2'), name: 'Force bas du corps', format: 'strength',
              exercises: [{ id: id('tue-squat'), name: 'Back squat', category: 'strength', sets: deload ? 3 : 4, reps: 5, load: squat, restSec: 150, targetRPE: deload ? 6 : 8, tempo: '30X1' }] },
            { id: id('tue-b3'), name: 'Force haut du corps (superset)', format: 'strength', instructions: 'Alterner A1 et A2.',
              exercises: [
                { id: id('tue-press'), name: 'Strict press', category: 'strength', sets: 4, reps: 6, load: press, restSec: 60, targetRPE: 8 },
                { id: id('tue-pullup'), name: 'Pull-ups', category: 'gymnastics', sets: 4, reps: deload ? 4 : 5 + Math.min(step, 3), restSec: 90, alternative: 'Pull-ups avec élastique', notes: 'Strict' },
              ] },
            { id: id('tue-b4'), name: 'Accessoires', format: 'strength',
              exercises: [
                { id: id('tue-rdl'), name: 'Romanian deadlift', category: 'strength', sets: 3, reps: 10, load: rdl, restSec: 90, targetRPE: 7 },
                { id: id('tue-dbrow'), name: 'DB row', category: 'accessory', sets: 3, reps: 10, load: 16, restSec: 60 },
              ] },
          ],
          cooldown: ['Étirements dorsaux et ischios 5 min'],
        },
        {
          id: id('thu'), day: 4, name: 'Hybrid CrossFit', type: 'Hybrid CrossFit',
          objective: 'Gymnastique, conditioning et maintien HYROX', estimatedDurationMin: 65, targetRPE: deload ? 6 : 8,
          warmup: ['SkiErg 4 min facile', 'Kip swings, scap pull-ups, air squats : 2 tours'],
          blocks: [
            { id: id('thu-b1'), name: 'Gymnastique', format: 'emom', durationMin: deload ? 8 : 10, intervalSec: 60, instructions: 'EMOM : minutes impaires T2B, minutes paires hollow hold.',
              exercises: [
                { id: id('thu-t2b'), name: 'Toes-to-bar', category: 'gymnastics', sets: deload ? 4 : 5, reps: 6 + Math.min(step, 4), alternative: 'Hanging knee raises' },
                { id: id('thu-hollow'), name: 'Hollow hold', category: 'core', sets: deload ? 4 : 5, durationSec: 30 },
              ] },
            { id: id('thu-b2'), name: 'Metcon hybride', format: 'amrap', durationMin: deload ? 12 : 16, instructions: 'Allure soutenable, transitions rapides.',
              exercises: [
                { id: id('thu-wb'), name: 'Wall balls', category: 'hyrox', sets: 1, reps: 15, load: 6 },
                { id: id('thu-row'), name: 'Row', category: 'erg', sets: 1, distanceM: 250 },
                { id: id('thu-bbj'), name: 'Burpee broad jumps', category: 'hyrox', sets: 1, reps: 8 },
                { id: id('thu-farmer'), name: 'Farmer carry', category: 'hyrox', sets: 1, distanceM: 50, load: 24, loadText: '2 × 24 kg' },
              ] },
            { id: id('thu-b3'), name: 'Sled', format: 'hyrox', instructions: 'Poussée basse, pas courts.',
              exercises: [{ id: id('thu-sled'), name: 'Sled push', category: 'hyrox', sets: deload ? 3 : 4, distanceM: 20, load: 80 + step * 5, restSec: 90 }] },
          ],
          cooldown: ['Marche 3 min', 'Étirements quadriceps et mollets'],
        },
      ],
    };
  }
  return {
    format: 'hybrid2027.program', schemaVersion: '1.0',
    program: {
      id: opts.id, name: opts.name,
      goals: ['Force générale et du haut du corps', 'Puissance (haltérophilie)', 'Gymnastique CrossFit', 'Endurance aérobie et course', 'Maintien des acquis HYROX', 'Stabilité du tronc et prévention des blessures'],
      startDate: opts.startDate,
      generalInstructions: (opts.demo ? 'DONNÉES FICTIVES DE DÉMONSTRATION. ' : '') + '3 séances par semaine. Prioriser la qualité technique. En cas de douleur > 3/10, réduire la charge ou remplacer l’exercice.',
      progressionCriteria: ['Augmenter de 2,5 kg si toutes les séries sont réalisées à RPE ≤ cible', 'Maintenir si RPE réel = cible', 'Réduire de 5 % si RPE réel > cible + 1 ou douleur'],
      deloadWeeks: deloads,
      phases,
    },
  };
}

/* ------------------------------ Données fictives ------------------------------ */

function rng(seed: number) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export async function loadDemo(): Promise<void> {
  const start = addDays(mondayOf(todayISO()), -14);
  const raw = buildProgramJSON({ weeks: 4, startDate: start, id: 'demo-hybrid-4s', name: 'Démo — Hybrid 4 semaines', demo: true });
  const v = validateProgram(raw);
  if (!v.ok || !v.content) throw new Error('Démo invalide : ' + v.errors.join(' '));
  if (getState().programs.some((p) => p.id === v.content!.id)) return;
  await createProgramFromContent(v.content, 'demo', 'Programme de démonstration (données fictives)', { isDemo: true, createdAt: new Date(`${start}T00:00:00`).toISOString() }); // en vigueur dès son début : ses repos étaient prévus
  const version: ProgramVersion = getState().versions.find((x) => x.programId === v.content!.id)!;
  const rand = rng(42);
  const today = todayISO();
  const logs: SessionLog[] = [];
  for (const ph of v.content.phases) for (const w of ph.weeks) for (const s of w.sessions) {
    if (!s.date || s.date >= today || w.number >= 4) continue;
    if (w.number === 3 && s.day === 4) continue; // laisse une séance à essayer
    const log = startLog(version, s.id);
    log.isDemo = true; log.date = s.date;
    const t0 = new Date(`${s.date}T07:00:00`).getTime();
    log.startedAt = new Date(t0).toISOString();
    if (w.number === 2 && s.day === 1) {
      log.status = 'skipped'; log.skipReason = 'Journée de travail chargée (fictif)';
      log.finishedAt = log.updatedAt = new Date(t0).toISOString();
      logs.push(log); continue;
    }
    const tired = w.number === 3;
    log.checkin = {
      physicalEnergy: tired ? 3 : 4, mentalEnergy: tired ? 2 : 4, sleepQuality: tired ? 2 : 4, muscleRecovery: tired ? 3 : 4, motivation: 4,
      pain: w.number === 3 && s.day === 2, at: log.startedAt,
      painReport: w.number === 3 && s.day === 2 ? { location: 'Épaule droite', intensity: 3, comment: 'Gêne en haut du strict press (fictif)' } : undefined,
    };
    log.exercises = log.exercises.map((e) => ({
      ...e,
      sets: e.sets.map((st) => ({
        ...st, done: rand() > 0.04, doneAt: log.startedAt,
        reps: st.reps !== undefined ? Math.max(1, st.reps - (rand() > 0.85 ? 1 : 0)) : undefined,
        durationSec: st.durationSec !== undefined ? Math.round(st.durationSec * (0.95 + rand() * 0.1)) : undefined,
      })),
    }));
    const amrap = s.blocks.find((b) => b.format === 'amrap');
    if (amrap) log.blocks = log.blocks.map((b) => (b.blockId === amrap.id ? { ...b, score: `${4 + Math.floor(rand() * 2)} rounds + ${Math.floor(rand() * 20)} reps` } : b));
    const target = s.targetRPE || 7;
    log.post = {
      rpe: Math.min(10, target + (tired ? 1 : rand() > 0.5 ? 0 : -1) + (s.day === 2 && tired ? 1 : 0)),
      energyAfter: tired ? 3 : 4, pain: log.checkin.pain ? 3 : 0, muscleFeel: tired ? ['Courbatures légères'] : ['Normal'],
      durationMin: w.number === 1 && s.day === 4 ? undefined : (s.estimatedDurationMin || 60) + Math.round((rand() - 0.5) * 10), enjoyment: tired ? 3 : 4, avgHR: s.day === 1 ? 142 : undefined,
      comment: tired && s.day === 2 ? 'Séance plus difficile que prévu, semaine stressante (fictif).' : undefined,
    };
    log.status = log.exercises.every((e) => e.sets.every((x) => x.done)) ? 'completed' : 'modified';
    log.finishedAt = log.updatedAt = new Date(t0 + (log.post.durationMin || 60) * 60000).toISOString();
    logs.push(log);
  }
  const recovery: RecoveryEntry[] = [];
  const personal = new Set(getState().recovery.filter((r) => !r.isDemo).map((r) => r.date));
  for (let d = 0; d < 100; d++) { // v1.1.4 : 100 jours pour les tendances 90 jours
    const date = addDays(today, -d - 1);
    if (personal.has(date)) continue; // RC1 : ne jamais écraser un check-in personnel
    if (rand() < 0.3 && d % 29 !== 9) continue;
    const late = d < 9;
    recovery.push({
      date, isDemo: true, updatedAt: new Date().toISOString(),
      physicalEnergy: late ? 3 : 4, mentalEnergy: late ? 3 : 4, wakeEnergy: late ? 3 : 4, sleepQuality: late ? (rand() > 0.5 ? 2 : 3) : 4,
      sleepHours: Math.round((late ? 6.3 : 7.4) * 10 + (rand() - 0.5) * 8) / 10, stress: late ? 4 : 2, mentalLoad: late ? 4 : 2, motivation: 4,
      muscleRecovery: late ? 3 : 4, restingHR: Math.round((late ? 58 : 55) + (rand() - 0.5) * 3), hrv: Math.round((late ? 52 : 60) + (rand() - 0.5) * 6),
      fatigueMorning: late ? 3 : 2, muscleFatigue: late ? 3 : 2, mood: late ? 3 : 4, ...(d % 9 === 3 ? { wakePain: 2 } : {}),
      ...(d % 29 === 9 ? { periodStart: true } : {}), // cycle fictif : débuts des menstruations tous les 29 jours
    });
  }
  const bodycomp: BodyCompEntry[] = [];
  // V1.2.7 : pesées du dimanche (aujourd'hui exclu, pour laisser voir le rappel) et trois anciennes mesures détaillées pour les « données historiques »
  const lastSun = addDays(today, -(isoDow(today) % 7) - (isoDow(today) === 7 ? 7 : 0));
  const weighed = new Set(getState().bodycomp.map((b) => b.id));
  for (let i = 0; i < 6; i++) {
    const date = addDays(lastSun, -7 * i);
    if (i === 3 || weighed.has(weighInId(date))) continue; // une semaine sans pesée ; ne jamais écraser une pesée personnelle
    bodycomp.push({ id: weighInId(date), date, weightKg: lbToKg(Math.round((139.4 + (rand() - 0.5) * 1.6) * 10) / 10), source: 'manual', weekly: true, isDemo: true });
  }
  for (let i = 0; i < 3; i++) bodycomp.push({ id: uid('bc'), date: addDays(today, -150 - i * 30), weightKg: 63.4, bodyFatPct: 24.2, muscleMassKg: 45.3, bodyWaterPct: 54.1, skeletalMusclePct: 41.2, leanMassKg: 48.1, source: i === 1 ? 'csv' : 'manual', isDemo: true });
  await write([
    { store: 'logs', put: logs }, { store: 'recovery', put: recovery }, { store: 'bodycomp', put: bodycomp },
    { store: 'references', put: [{ id: uid('ref'), type: 'competition', date: addDays(today, -120), title: 'HYROX Women Open (fictif)', value: '1:24:10', sensitive: false, isDemo: true }] },
  ]);
  await seedDemoRecovery(today);
  await seedDemoSymptoms(today);
  await seedDemoCare(today);
  void findSession;
}

/* ------------------------------ Démo : soins, réhabilitation, restriction (RC1) ------------------------------ */

async function seedDemoCare(today: string) {
  const s = getState(); const t = new Date().toISOString();
  const ep = s.symptomEpisodes.find((e) => e.isDemo);
  const visitId = uid('visit'), logId = uid('rec');
  const rxA = uid('rx'), rxB = uid('rx'), rxC = uid('rx');
  const start = addDays(today, -5);
  const rx = (id: string, name: string, frequency: any, extra: any) => ({ id, name, frequency, ...extra, visitId, regionIds: ['calf-l'], episodeIds: ep ? [ep.id] : [], startDate: start, status: 'active', version: 1, statusHistory: [{ date: start, status: 'active' }], createdAt: t, updatedAt: t, isDemo: true });
  const A = rx(rxA, 'Tibialis raises (fictif)', { kind: 'daily' }, { sets: 3, reps: 12 });
  const B = rx(rxB, 'Calf raises excentriques (fictif)', { kind: 'per_week', times: 3, days: [1, 3, 5] }, { sets: 3, reps: 15, load: 'poids du corps' });
  const C = rx(rxC, 'Mobilité cheville (fictif)', { kind: 'as_needed' }, { durationSec: 300 });
  const ver = (p: any) => ({ id: `${p.id}@v1`, prescriptionId: p.id, version: 1, effectiveFrom: start, params: { name: p.name, frequency: p.frequency, sets: p.sets, reps: p.reps, load: p.load, durationSec: p.durationSec }, visitId, createdAt: t, isDemo: true });
  const comp = (p: any, d: number, status: string, extra: any = {}) => ({ id: uid('rxc'), prescriptionId: p.id, versionId: `${p.id}@v1`, date: addDays(today, d), slot: 1, status, prescribed: { sets: p.sets, reps: p.reps }, createdAt: t, updatedAt: t, isDemo: true, ...extra });
  await write([
    { store: 'careVisits', put: [
      { id: visitId, date: start, proType: 'physio', status: 'done', proName: 'Physio (fictif)', reason: 'Douleur au mollet gauche à la course (fictif)', regionIds: ['calf-l'], episodeIds: ep ? [ep.id] : [], recommendations: 'Réduire la course 2 semaines ; renforcement (fictif)', recoveryLogId: logId, nextVisitDate: addDays(today, 7), createdAt: t, updatedAt: t, isDemo: true },
      { id: uid('visit'), date: addDays(today, 7), proType: 'physio', status: 'planned', createdAt: t, updatedAt: t, isDemo: true },
    ] as any },
    { store: 'recoveryLogs', put: [{ id: logId, activityId: 'physio', date: start, durationMin: 45, appointmentId: visitId, createdAt: t, updatedAt: t, isDemo: true }] as any },
    { store: 'rehabPrescriptions', put: [A, B, C] as any },
    { store: 'rehabVersions', put: [ver(A), ver(B), ver(C)] as any },
    { store: 'rehabCompletions', put: [comp(A, -4, 'done'), comp(A, -3, 'done'), comp(A, -2, 'partial', { setsDone: 2 }), comp(A, -1, 'done'), comp(B, -3, 'done'), comp(C, -2, 'done')] as any },
    { store: 'restrictions', put: [{ id: uid('rst'), description: 'Limiter temporairement la course (fictif)', visitId, regionIds: ['calf-l'], episodeIds: ep ? [ep.id] : [], startDate: start, endDate: addDays(today, 9), activityTypes: ['run'], adaptations: 'Remplacer par du vélo ou du rameur', status: 'active', history: [{ date: start, change: 'Créée' }], createdAt: t, updatedAt: t, isDemo: true }] as any },
  ]);
}
