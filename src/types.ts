/**
 * HYBRID 2027 — Modèle de données (schéma interne v1)
 *
 * Hiérarchie : Programme → Phase → Semaine → Séance → Bloc → Exercice → Série
 * Toutes les entités planifiées portent un identifiant unique et stable (id).
 * Les résultats (SessionLog) stockent une COPIE de la séance planifiée au moment
 * où elle a été commencée : une nouvelle version du programme ne peut donc jamais
 * modifier l'historique.
 */

export const APP_SCHEMA_VERSION = '1.0';

export type ISODate = string; // YYYY-MM-DD
export type ISODateTime = string; // ISO 8601

export type BlockFormat =
  | 'strength' | 'olympic' | 'gymnastics' | 'emom' | 'amrap' | 'for_time'
  | 'rounds' | 'intervals' | 'zone2' | 'tempo' | 'continuous_run' | 'hyrox'
  | 'mobility' | 'recovery' | 'warmup' | 'cooldown' | 'other';

export const BLOCK_FORMAT_LABELS: Record<BlockFormat, string> = {
  strength: 'Strength', olympic: 'Olympic lifting', gymnastics: 'Gymnastics',
  emom: 'EMOM', amrap: 'AMRAP', for_time: 'For Time', rounds: 'Rounds',
  intervals: 'Intervalles', zone2: 'Zone 2', tempo: 'Tempo',
  continuous_run: 'Course continue', hyrox: 'HYROX', mobility: 'Mobilité',
  recovery: 'Récupération', warmup: 'Échauffement', cooldown: 'Retour au calme', other: 'Autre',
};

export type ExerciseCategory =
  | 'strength' | 'olympic' | 'gymnastics' | 'run' | 'erg' | 'hyrox'
  | 'conditioning' | 'core' | 'mobility' | 'accessory' | 'other';

export interface PlannedSet {
  id: string;
  reps?: number | string;    // "8-10", "max", 5
  load?: number;             // kg
  loadText?: string;         // "70% 1RM", "RPE 8", "BW"
  distanceM?: number;
  durationSec?: number;
  pace?: string;             // "5:30/km"
  targetHR?: string;         // "Z2", "140-150"
  targetRPE?: number;
  restSec?: number;
}

export interface Exercise {
  id: string;
  name: string;
  category?: ExerciseCategory;
  sets: PlannedSet[];
  tempo?: string;
  notes?: string;
  alternative?: string;
  /** Valeurs par défaut communes (affichage) */
  restSec?: number;
  targetRPE?: number;
}

export interface Block {
  id: string;
  name: string;
  format: BlockFormat;
  durationMin?: number;     // AMRAP / EMOM durée totale
  rounds?: number;
  intervalSec?: number;     // EMOM : 60 ; intervalles : travail
  restIntervalSec?: number; // intervalles : repos
  timeCapMin?: number;      // For Time
  instructions?: string;
  exercises: Exercise[];
}

export interface Session {
  id: string;
  day?: number;             // 1 = lundi … 7 = dimanche
  date?: ISODate;           // calculée si absente
  name: string;
  type?: string;            // "Endurance & Stability", ...
  objective?: string;
  estimatedDurationMin?: number;
  targetRPE?: number;
  warmup?: string[];
  blocks: Block[];
  cooldown?: string[];
  technicalNotes?: string;
}

export interface Week {
  id: string;
  number: number;
  label?: string;
  isDeload?: boolean;
  notes?: string;
  sessions: Session[];
}

export interface Phase {
  id: string;
  name: string;
  goal?: string;
  weeks: Week[];
}

/** Contenu d'une version de programme (ce qui est importé / ajusté). */
export interface ProgramContent {
  id: string;
  name: string;
  goals: string[];
  startDate: ISODate;
  endDate?: ISODate;
  generalInstructions?: string;
  progressionCriteria?: string[];
  deloadWeeks?: number[];
  phases: Phase[];
}

export type VersionSource = 'import' | 'coach_adjustment' | 'manual' | 'demo' | 'restore';

export interface ProgramVersion {
  id: string;               // `${programId}@v${n}`
  programId: string;
  version: number;
  createdAt: ISODateTime;
  source: VersionSource;
  reason?: string;
  changeLog?: ChangeReason[];
  content: ProgramContent;
}

export interface ProgramRecord {
  id: string;
  name: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  activeVersion: number;
  isDemo?: boolean;
}

export interface ChangeReason {
  target?: string;  // id de séance / exercice ou description
  change: string;
  reason?: string;
}

/* ----------------------------- Résultats ----------------------------- */

export type Scale5 = 1 | 2 | 3 | 4 | 5;

export interface PainReport {
  location: string;
  intensity: number; // 0-10
  comment?: string;
  convertedEpisodeId?: string; // v1.1.2 : douleur ancienne convertie (à la demande) en épisode Body Map
}

export interface PreCheckin {
  physicalEnergy?: number;
  mentalEnergy?: number;
  sleepQuality?: number;
  muscleRecovery?: number;
  motivation?: number;
  pain: boolean;
  painReport?: PainReport;
  at: ISODateTime;
  skipped?: boolean;
}

export interface SetResult {
  setId: string;
  done: boolean;
  reps?: number;
  load?: number;
  distanceM?: number;
  durationSec?: number;
  rpe?: number;
  doneAt?: ISODateTime;
  added?: boolean; // série ajoutée pendant la séance
}

export interface ExerciseResult {
  exerciseId: string;
  plannedName: string;
  actualName: string;     // différent si remplacé
  replaced?: boolean;
  replaceReason?: string;
  skipped?: boolean;      // exercice passé volontairement (v1.1)
  sets: SetResult[];
  rpe?: number;
  avgHR?: number;
  note?: string;
}

export interface BlockResult {
  blockId: string;
  score?: string; // ex. AMRAP "5 rounds + 12", For Time "12:34"
  note?: string;
}

export interface PostWorkout {
  rpe?: number;           // 1-10
  energyAfter?: number;   // 1-5
  pain?: number;          // 0-10
  painLocation?: string;  // v1.1
  enjoyment?: number;     // plaisir 1-5 (v1.1)
  muscleFeel?: string[];
  durationMin?: number;   // saisie manuelle uniquement ; absente = donnée manquante
  avgHR?: number;
  maxHR?: number;
  comment?: string;
}

export type SessionStatus = 'upcoming' | 'in_progress' | 'completed' | 'modified' | 'skipped';

export const STATUS_LABELS: Record<SessionStatus, string> = {
  upcoming: 'À venir', in_progress: 'En cours', completed: 'Complété', modified: 'Modifié', skipped: 'Sauté',
};

export interface TimerState {
  startedAt?: number;     // epoch ms, chronomètre en cours
  accumulatedMs: number;  // temps cumulé lors des pauses
}

export interface SessionLog {
  id: string;                 // log id
  sessionId: string;          // id stable de la séance planifiée
  programId: string;
  programVersion: number;
  weekNumber: number;
  plannedDate?: ISODate;
  date: ISODate;              // date de réalisation
  status: SessionStatus;
  plannedSnapshot: Session;   // copie figée de la séance planifiée
  checkin?: PreCheckin;
  exercises: ExerciseResult[];
  blocks: BlockResult[];
  post?: PostWorkout;
  /** Hérité de la v1.0 (chronomètre de séance, retiré en v1.1). Conservé pour la compatibilité, jamais utilisé comme durée. */
  stopwatch?: TimerState;
  startedAt: ISODateTime;
  updatedAt: ISODateTime;
  finishedAt?: ISODateTime;
  skipReason?: string;
  isDemo?: boolean;
  /**
   * 1.1.5 (RC4) — Entraînement supplémentaire (indépendant du programme). Absent = séance programmée (comportement historique).
   * Pour un supplémentaire : sessionId unique « extra-… », programId = '' , programVersion = 0, weekNumber = 0, plannedDate absent.
   */
  kind?: 'extra';
  activityType?: ActivityType;
  /** Mode de création : saisie rapide, carnet détaillé ou duplication. */
  entryMode?: 'quick' | 'detailed' | 'duplicate';
  /** Source d'une duplication (informatif ; l'original n'est jamais modifié). */
  duplicatedFrom?: { sessionId?: string; logId?: string; programId?: string; name: string };
  /** Contexte d'analyse : programme actif à la date de réalisation (jamais utilisé pour l'adhérence). */
  context?: { programId: string; programVersion: number; weekNumber: number };
}

/** 1.1.5 (RC4) — Types d'activité des entraînements supplémentaires (réutilisent les catégories d'exercices). */
export type ActivityType = 'crossfit' | 'hyrox' | 'run' | 'strength' | 'olympic' | 'gymnastics' | 'bike' | 'row' | 'ski' | 'swim' | 'walk' | 'other';
export const ACTIVITY_TYPES: { id: ActivityType; label: string; category: ExerciseCategory }[] = [
  { id: 'crossfit', label: 'CrossFit', category: 'conditioning' },
  { id: 'hyrox', label: 'HYROX', category: 'hyrox' },
  { id: 'run', label: 'Course', category: 'run' },
  { id: 'strength', label: 'Musculation', category: 'strength' },
  { id: 'olympic', label: 'Haltérophilie', category: 'olympic' },
  { id: 'gymnastics', label: 'Gymnastique', category: 'gymnastics' },
  { id: 'bike', label: 'Vélo', category: 'erg' },
  { id: 'row', label: 'Rameur', category: 'erg' },
  { id: 'ski', label: 'SkiErg', category: 'erg' },
  { id: 'swim', label: 'Natation', category: 'conditioning' },
  { id: 'walk', label: 'Marche sportive', category: 'conditioning' },
  { id: 'other', label: 'Autre', category: 'other' },
];

/* ----------------------------- Récupération ----------------------------- */

/**
 * Journée Wellness (= DailyWellnessEntry). Une seule entrée par date locale ; tous les champs sont facultatifs.
 * v1.1.1 : champs ajoutés (facultatifs) — aucune migration nécessaire. Sens des échelles inchangé.
 */
export interface RecoveryEntry {
  date: ISODate;              // clé
  // Matin
  sleepHours?: number;        // heures décimales (7.5 = 7 h 30)
  sleepQuality?: number;      // 1-5 (5 = excellent)
  wakeEnergy?: number;        // 1-5 (5 = pleine forme)
  fatigueMorning?: number;    // v1.1.1 — 1-5 (5 = très fatiguée)
  muscleFatigue?: number;     // v1.1.1 — 1-5 (5 = très fatiguée)
  wakePain?: number;          // v1.1.1 — 0-10
  motivation?: number;        // 1-5
  hrv?: number;               // ms
  restingHR?: number;         // bpm
  // Soir
  physicalEnergy?: number;    // 1-5 « Énergie générale » (libellé v1.0 : énergie physique)
  stress?: number;            // 1-5 (5 = très stressée)
  mentalLoad?: number;        // 1-5 (5 = très lourde)
  mood?: number;              // v1.1.1 — 1-5 (5 = excellente)
  muscleTension?: number;     // 1-5 (5 = très tendue)
  fatigueEvening?: number;    // v1.1.1 — 1-5 (5 = très fatiguée)
  note?: string;              // commentaire du soir
  // Autres (v1.0, conservés)
  mentalEnergy?: number;
  muscleRecovery?: number;    // 1-5 (5 = très bien récupérée)
  appetite?: number;          // 1-5
  pains?: PainReport[];
  unusualSymptoms?: boolean;
  unusualNote?: string;
  // Cycle (sensible — exclu des exports par défaut)
  cycleDay?: number;          // saisi manuellement ; sinon estimé à partir du dernier début des menstruations
  periodStart?: boolean;      // v1.1.1 — début des menstruations ce jour-là
  flow?: 'none' | 'spotting' | 'light' | 'medium' | 'heavy'; // v1.1.1
  cyclePhase?: CyclePhase;    // v1.1.1 — phase choisie par l'utilisatrice (sinon estimation affichée, non enregistrée)
  pmsSymptoms?: string[];     // irritabilité, crampes, ballonnements, maux de tête…
  cycleOtherSymptoms?: string; // v1.1.1
  isDemo?: boolean;
  updatedAt: ISODateTime;
}

export type CyclePhase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
export const CYCLE_PHASE_LABELS: Record<CyclePhase, string> = { menstrual: 'Menstruelle', follicular: 'Folliculaire', ovulatory: 'Ovulatoire', luteal: 'Lutéale' };
export const FLOW_LABELS: Record<NonNullable<RecoveryEntry['flow']>, string> = { none: 'Aucun', spotting: 'Spotting', light: 'Léger', medium: 'Moyen', heavy: 'Abondant' };

/* ----------------------------- Activités de récupération (v1.1.1) ----------------------------- */

export type RecoveryCategory = 'thermo' | 'compression' | 'electro' | 'release' | 'active' | 'nervous' | 'rest' | 'professional' | 'custom';
export const RECOVERY_CATEGORY_LABELS: Record<RecoveryCategory, string> = {
  thermo: 'Thermothérapie', compression: 'Compression', electro: 'Électrostimulation', release: 'Relâchement musculaire',
  active: 'Récupération active', nervous: 'Système nerveux', rest: 'Repos', professional: 'Soins professionnels', custom: 'Personnalisé',
};
export type RecoveryParam = 'duration' | 'temperature' | 'intensity' | 'program' | 'region' | 'note';

/** Définition d'activité (= RecoveryActivityDefinition). Les intégrées sont dans le code ; les personnalisées en base. */
export interface RecoveryActivityDef {
  id: string;                 // stable : « sauna », « custom-… »
  name: string;
  category: RecoveryCategory;
  icon: string;
  params: RecoveryParam[];
  builtin?: boolean;
  archived?: boolean;         // masquée du catalogue, toujours visible dans l'historique
  createdAt?: ISODateTime;
  updatedAt?: ISODateTime;
}

/** Occurrence réalisée (= RecoveryActivityLog). */
export interface RecoveryActivityLog {
  id: string;                 // unique et stable
  activityId: string;         // référence à la définition
  date: ISODate;              // date locale de réalisation
  durationMin?: number;
  temperatureC?: number;
  intensity?: string;
  program?: string;
  bodyRegions?: string[];     // v1.1.1 : texte libre (conservé tel quel)
  regionIds?: string[];       // v1.1.2 : identifiants du référentiel Body Map
  note?: string;
  appointmentId?: string;     // v1.1.3 : identifiant de la consultation liée (CareVisit.id)
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  isDemo?: boolean;
}

/** Préférences (= RecoveryPreferences), enregistrées dans les réglages. */
export interface RecoveryPreferences {
  favorites: string[];        // ordre d'affichage
  archivedBuiltins: string[]; // activités intégrées masquées
}

/* ----------------------------- Composition / références ----------------------------- */

export interface BodyCompEntry {
  id: string;
  date: ISODate;
  weightKg?: number;
  muscleMassKg?: number;
  leanMassKg?: number;
  bodyFatPct?: number;
  bodyWaterPct?: number;
  skeletalMusclePct?: number;
  source: 'manual' | 'csv';
  weekly?: boolean; // v1.2.7 : pesée hebdomadaire (poids seul) ; absent = donnée historique
  isDemo?: boolean;
}

export type ReferenceType = 'vo2max' | 'competition' | 'test' | 'physio' | 'health';
export const REFERENCE_LABELS: Record<ReferenceType, string> = {
  vo2max: 'VO2 max', competition: 'Résultat de compétition', test: 'Test de performance',
  physio: 'Note de physiothérapie', health: 'Référence de santé',
};

export interface ReferenceEntry {
  id: string;
  type: ReferenceType;
  date: ISODate;
  title: string;
  value?: string;
  note?: string;
  sensitive: boolean; // exclu des exports par défaut
  isDemo?: boolean;
}

/* ----------------------------- Bilans ----------------------------- */

export interface ReviewQuestion {
  id: string;
  rule: string;       // règle déclenchée (transparence)
  why: string;        // explication lisible
  text: string;
  options?: string[];
}

export interface WeeklyReviewRecord {
  id: string;                  // `${programId}:w${n}`
  programId: string;
  weekNumber: number;
  generatedAt: ISODateTime;
  questions: ReviewQuestion[];
  answers: Record<string, string>;
  constraintsNextWeek?: string;
  modificationsNote?: string;
  /** Bilan 1.9 sans programme : lundi de la semaine civile (id `calendar:<lundi>`, programId '', weekNumber 0). */
  weekStart?: ISODate;
  exportedAt?: ISODateTime;
  isDemo?: boolean;
}

/* ----------------------------- Réglages ----------------------------- */

export interface RecoveryRules {
  redPain: number;           // douleur ≥ → rouge
  yellowPain: number;        // douleur ≥ → jaune
  painTrendSessions: number; // nb d'enregistrements en hausse consécutive → rouge
  rpeGap: number;            // RPE réel - prévu ≥ → jaune
  lowEnergy: number;         // moyenne ≤ → jaune
  lowSleep: number;          // moyenne ≤ → jaune
  highStress: number;        // moyenne ≥ → jaune
  lowMuscleRecovery: number; // moyenne ≤ → jaune
  hrvDropPct: number;        // baisse vs moyenne 30 j ≥ → jaune
  rhrRise: number;           // hausse bpm vs moyenne 30 j ≥ → jaune
}

export const DEFAULT_RULES: RecoveryRules = {
  redPain: 7, yellowPain: 3, painTrendSessions: 3, rpeGap: 1.5, lowEnergy: 2.5,
  lowSleep: 2.5, highStress: 4, lowMuscleRecovery: 2, hrvDropPct: 15, rhrRise: 5,
};

export interface Settings {
  activeProgramId?: string;
  rules: RecoveryRules;
  lastBackupAt?: ISODateTime;
  onboarded?: boolean;
  recoveryPrefs?: RecoveryPreferences; // v1.1.1
  ui?: { symptomsCollapsed?: boolean }; // v1.1.3
  hydration?: { quickMl: number[] };    // v1.2.6 : trois quantités d'eau rapides
  weighIn?: { ignoredOn?: ISODate };    // v1.2.7 : dimanche dont le rappel de pesée est ignoré
}

/* ----------------------------- Body Map (v1.1.2) ----------------------------- */

export type SymptomType = 'pain' | 'tension' | 'stiffness' | 'muscle_fatigue' | 'soreness' | 'other';
export const SYMPTOM_TYPE_LABELS: Record<SymptomType, string> = { pain: 'Douleur', tension: 'Tension', stiffness: 'Raideur', muscle_fatigue: 'Fatigue musculaire', soreness: 'Courbatures', other: 'Autre' };
export type SymptomMoment = 'wake' | 'rest' | 'during_training' | 'after_training' | 'other';
export const SYMPTOM_MOMENT_LABELS: Record<SymptomMoment, string> = { wake: 'Au réveil', rest: 'Au repos', during_training: 'Pendant l’entraînement', after_training: 'Après l’entraînement', other: 'Autre' };
export type SymptomTrigger = 'training' | 'running' | 'specific_exercise' | 'daily_activity' | 'unknown' | 'other';
export const SYMPTOM_TRIGGER_LABELS: Record<SymptomTrigger, string> = { training: 'Entraînement', running: 'Course', specific_exercise: 'Exercice spécifique', daily_activity: 'Activité quotidienne', unknown: 'Inconnu', other: 'Autre' };
export type EpisodeStatus = 'active' | 'resolved' | 'archived';
export const EPISODE_STATUS_LABELS: Record<EpisodeStatus, string> = { active: 'Actif', resolved: 'Résolu', archived: 'Archivé' };

/** Épisode de symptôme (= SymptomEpisode) : une région, un type, une période. */
export interface SymptomEpisode {
  id: string;
  regionId: string;              // référentiel BODY_REGIONS (stable)
  type: SymptomType;
  status: EpisodeStatus;
  startDate: ISODate;
  resolvedDate?: ISODate;
  trigger?: SymptomTrigger;      // déclencheur possible, déclaré par l'utilisatrice
  triggerDetail?: string;        // ex. nom de l'exercice
  note?: string;
  legacyRef?: { date: ISODate; location: string }; // conversion d'une douleur ancienne
  appointmentIds?: string[];     // réservé (non utilisé : les liens sont portés par CareVisit / prescriptions / restrictions)
  restrictionIds?: string[];     // réservé (idem)
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  isDemo?: boolean;
}

/** Observation datée (= SymptomObservation). Intensité absente = non renseignée (≠ 0). */
export interface SymptomObservation {
  id: string;
  episodeId: string;
  date: ISODate;
  intensity?: number;            // 0-10
  moment?: SymptomMoment;
  comment?: string;
  sessionLogId?: string;         // lien facultatif vers une séance réalisée
  recoveryLogId?: string;        // lien facultatif vers une activité de récupération
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  isDemo?: boolean;
}

/* ----------------------------- Soins & Réhabilitation (v1.1.3) ----------------------------- */

export type ProType = 'physio' | 'chiro' | 'massotherapy' | 'osteo' | 'medicine' | 'kinesiology' | 'other';
export const PRO_TYPE_LABELS: Record<ProType, string> = { physio: 'Physiothérapie', chiro: 'Chiropratique', massotherapy: 'Massothérapie', osteo: 'Ostéopathie', medicine: 'Médecine', kinesiology: 'Kinésiologie', other: 'Autre' };

/** Consultation (= ProfessionalCareVisit). Seuls `date` et `proType` sont nécessaires. */
export interface CareVisit {
  id: string;
  date: ISODate;
  proType: ProType;
  proTypeLabel?: string;       // libellé pour « Autre »
  status: 'done' | 'planned';  // réalisée / à venir (une consultation à venir n'est jamais comptée comme activité)
  proName?: string;
  reason?: string;
  regionIds?: string[];
  episodeIds?: string[];       // liens vers des épisodes existants (jamais créés, résolus ni modifiés par la consultation)
  observations?: string;
  treatments?: string;
  recommendations?: string;
  notes?: string;
  nextVisitDate?: ISODate;
  recoveryLogId?: string;      // activité de récupération liée (RecoveryActivityLog.appointmentId = id)
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  isDemo?: boolean;            // RC1 : donnée de démonstration (supprimable sans toucher aux données personnelles)
}

export type RehabFrequency =
  | { kind: 'daily' }
  | { kind: 'multi_daily'; times: number }
  | { kind: 'weekdays'; days: number[] }          // 1 = lundi … 7 = dimanche
  | { kind: 'per_week'; times: number; days: number[] } // journées proposées, modifiables
  | { kind: 'training_days' }
  | { kind: 'rest_days' }
  | { kind: 'as_needed' };

/** Paramètres prescrits (versionnés). */
export interface RehabParams {
  name: string;
  instructions?: string;
  frequency: RehabFrequency;
  sets?: number;
  reps?: number | string;
  durationSec?: number;
  load?: string;              // charge ou résistance (« élastique rouge », « 5 kg »)
  restSec?: number;
  tempo?: string;
  comment?: string;
}

/** Prescription (= RehabPrescription) : la source de vérité est ici, jamais dans le programme sportif. */
export interface RehabPrescription extends RehabParams {
  id: string;
  visitId?: string;
  proName?: string;
  regionIds?: string[];
  episodeIds?: string[];
  startDate: ISODate;
  endDate?: ISODate;
  status: 'active' | 'paused' | 'ended' | 'archived';
  /** RC1 : historique des changements de statut (date d'effet). Absent sur les données antérieures : le statut courant s'applique alors à toutes les dates (comportement v1.1.3). */
  statusHistory?: { date: ISODate; status: 'active' | 'paused' | 'ended' | 'archived' }[];
  version: number;            // version courante
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  isDemo?: boolean;            // RC1 : donnée de démonstration (supprimable sans toucher aux données personnelles)
}

/** Version (= RehabPrescriptionVersion) : paramètres applicables à partir de `effectiveFrom`. */
export interface RehabVersion {
  id: string;                 // `${prescriptionId}@v${n}`
  prescriptionId: string;
  version: number;
  effectiveFrom: ISODate;
  params: RehabParams;
  visitId?: string;           // consultation à l'origine de la modification
  reason?: string;
  createdAt: ISODateTime;
  isDemo?: boolean;            // RC1 : donnée de démonstration (supprimable sans toucher aux données personnelles)
}

/** Réalisation (= RehabCompletion). L'absence d'enregistrement n'est jamais un « non réalisé ». */
export interface RehabCompletion {
  id: string;
  prescriptionId: string;
  versionId: string;
  date: ISODate;
  slot: number;               // 1…n (plusieurs fois par jour)
  status: 'done' | 'partial' | 'not_done';
  prescribed: Omit<RehabParams, 'comment' | 'instructions' | 'frequency'>; // paramètres prescrits figés au moment de la réalisation
  setsDone?: number;
  repsDone?: number | string;
  durationSec?: number;
  load?: string;
  comment?: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  isDemo?: boolean;            // RC1 : donnée de démonstration (supprimable sans toucher aux données personnelles)
}

export type RestrictionActivityType = 'run' | 'jump' | 'erg' | 'hyrox' | 'olympic' | 'gymnastics' | 'strength' | 'conditioning' | 'core' | 'mobility';
export const RESTRICTION_ACTIVITY_LABELS: Record<RestrictionActivityType, string> = { run: 'Course', jump: 'Sauts / impacts', erg: 'Ergomètres', hyrox: 'HYROX', olympic: 'Haltérophilie', gymnastics: 'Gymnastique', strength: 'Force', conditioning: 'Conditioning', core: 'Tronc', mobility: 'Mobilité' };

/** Restriction (= TrainingRestriction). Sans date de fin : active jusqu'à sa levée manuelle. */
export interface TrainingRestriction {
  id: string;
  description: string;
  visitId?: string;
  proName?: string;
  regionIds?: string[];
  episodeIds?: string[];
  startDate: ISODate;
  endDate?: ISODate;
  exerciseKeywords?: string[];   // noms d'exercices concernés (correspondance explicite)
  activityTypes?: RestrictionActivityType[];
  adaptations?: string;
  status: 'active' | 'lifted' | 'archived';
  liftedDate?: ISODate;
  history?: { date: ISODate; change: string }[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  isDemo?: boolean;            // RC1 : donnée de démonstration (supprimable sans toucher aux données personnelles)
}

/* ----------------------------- Readiness (v1.1.4) ----------------------------- */

/** Score Readiness conservé pour une date, avec la version de l'algorithme qui l'a produit (jamais réécrit par une autre version). */
export interface ReadinessSnapshot {
  date: ISODate;                  // clé
  algorithmVersion: string;       // ex. « readiness-1.0 »
  score: number | null;           // null = non calculable
  category: 'good' | 'moderate' | 'recover' | 'low' | 'na';
  coverage: number;               // 0-100 : somme des poids des dimensions disponibles
  confidence: 'high' | 'medium' | 'low' | 'none';
  components: { id: string; weight: number; subScore: number | null; inputs: { key: string; value: number; date: ISODate; nature: 'observed' | 'computed' | 'estimated' }[] }[];
  computedAt: ISODateTime;
  firstComputedAt?: ISODateTime;
}

/* ----------------------------- Nutrition (v1.2.0) ----------------------------- */
/*
 * Planification d'abord : un menu hebdomadaire (hybrid2027.nutritionPlan) est importé tel quel
 * (contenu original immuable) et projeté en « repas prévus » modifiables (copies de travail).
 * Un repas prévu n'est JAMAIS une consommation : le journal réel arrive en V1.2.1.
 * Convention des valeurs : null (ou absent) = inconnu ; 0 = réellement nul. Jamais de micronutriments.
 */

/** Provenance d'une valeur nutritionnelle. */
export type NutritionSource = 'ai_estimate' | 'product_label' | 'manual' | 'recipe_calculated' | 'external' | 'unknown';
export const NUTRITION_SOURCE_LABELS: Record<NutritionSource, string> = {
  ai_estimate: 'Estimation du coach IA', product_label: 'Valeur déclarée du produit', manual: 'Saisie manuelle',
  recipe_calculated: 'Calculée à partir de la recette', external: 'Source externe', unknown: 'Provenance inconnue',
};

/** Valeurs nutritionnelles (une portion, une quantité, une recette entière ou un repas). */
export interface NutritionValues {
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG?: number | null;      // facultatif
  source: NutritionSource;
}

/** Catégories de repas (flexibles : aucun nombre fixe, plusieurs repas par catégorie possibles). */
export type MealCategory = 'breakfast' | 'snack_am' | 'lunch' | 'snack_pm' | 'dinner' | 'snack_evening' | 'pre_workout' | 'during_workout' | 'post_workout' | 'other';
export const MEAL_CATEGORIES: MealCategory[] = ['breakfast', 'snack_am', 'lunch', 'snack_pm', 'dinner', 'snack_evening', 'pre_workout', 'during_workout', 'post_workout', 'other'];
export const MEAL_CATEGORY_LABELS: Record<MealCategory, string> = {
  breakfast: 'Déjeuner', snack_am: 'Collation AM', lunch: 'Dîner', snack_pm: 'Collation PM', dinner: 'Souper',
  snack_evening: 'Collation soirée', pre_workout: 'Avant entraînement', during_workout: 'Pendant entraînement', post_workout: 'Après entraînement', other: 'Autre',
};

/** Profil de journée (associé aux objectifs importés ; jamais déduit automatiquement). */
export type DayProfile = 'rest' | 'endurance' | 'strength' | 'crossfit' | 'hyrox' | 'competition' | 'custom';
export const DAY_PROFILES: DayProfile[] = ['rest', 'endurance', 'strength', 'crossfit', 'hyrox', 'competition', 'custom'];
export const DAY_PROFILE_LABELS: Record<DayProfile, string> = { rest: 'Repos', endurance: 'Endurance', strength: 'Force', crossfit: 'CrossFit', hyrox: 'HYROX', competition: 'Compétition', custom: 'Personnalisé' };

/** Objectif nutritionnel importé (aucune valeur calculée par l'application). */
export interface NutritionTarget {
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG?: number | null;
  note?: string;
}
export interface NutritionTargets {
  source: 'coach' | 'manual';
  daily?: NutritionTarget;
  weekly?: NutritionTarget;
  byProfile?: Partial<Record<DayProfile, NutritionTarget>>;
}

export interface Ingredient { id?: string; name: string; quantity?: number | null; unit?: string; note?: string }

/** Recette du menu. perServing = valeurs d'UNE portion préparée ; total = recette entière (si fourni). */
export interface Recipe {
  id: string;
  name: string;
  description?: string;
  servings: number;                     // portions préparées
  totalQuantity?: { amount: number; unit: string };
  prepMin?: number;
  cookMin?: number;
  ingredients: Ingredient[];
  instructions: string[];
  perServing: NutritionValues;
  total?: NutritionValues;
  storage?: string;                     // conservation / restants
  tags?: string[];
}

/** Aliment ou produit hors recette, avec sa quantité et ses valeurs pour cette quantité. */
export interface FoodItemPortion { name: string; quantity?: number | null; unit?: string; values: NutritionValues; libraryRef?: { entryId: string; version: number } }

/** Membre du foyer (portions familiales). « isUser » = l'utilisatrice. */
export interface HouseholdMember { id: string; label: string; isUser?: boolean }

/** Portions familiales d'un repas : servies, par membre, mises de côté pour des restants. */
export interface MealHousehold {
  servingsServed?: number;                       // portions servies au repas (toutes personnes)
  portions?: { memberId: string; servings: number }[]; // portions des autres membres (jamais supposées identiques)
  leftoverServings?: number;                     // portions réservées pour des restants
  leftoverFor?: string[];                        // identifiants des repas qui consommeront ces restants
}

/** Repas prévu tel qu'importé (contenu original). */
export interface PlanMeal {
  id: string;
  category: MealCategory;
  time?: string;                 // HH:MM, facultatif
  name: string;
  description?: string;
  recipeId?: string;
  personalServings?: number;     // portion personnelle prévue (fractions acceptées)
  items?: FoodItemPortion[];
  values?: NutritionValues;      // valeurs du repas complet pour la portion personnelle (prioritaires)
  household?: MealHousehold;
  leftoverFrom?: string;         // repas d'origine des restants
  notes?: string;
}
export interface PlanDay {
  date: ISODate;
  profile?: DayProfile;
  profileLabel?: string;
  training?: string;             // contexte sportif facultatif (texte)
  notes?: string;
  meals: PlanMeal[];
}
/** Contenu normalisé d'un plan importé (immuable une fois enregistré). */
export interface NutritionPlanContent {
  id: string;                    // identifiant stable fourni par le coach
  name: string;
  version?: number | string;
  createdAt?: ISODateTime;
  startDate: ISODate;
  endDate: ISODate;
  goals: string[];
  notes?: string;
  sportContext?: { programId?: string; summary?: string };
  household?: { members: HouseholdMember[] };
  targets?: NutritionTargets;
  recipes: Recipe[];
  days: PlanDay[];
  mealPrep?: MealPrepContent;     // contrat 1.1 (V1.2.11) ; absent = aucune consigne de préparation
}

/** Store nutritionPlans : un import = un enregistrement (historique conservé, jamais écrasé). */
export interface NutritionPlanRecord {
  id: string;                    // interne : `${planId}#${importSeq}`
  planId: string;
  importSeq: number;             // 1, 2, 3… pour un même planId
  name: string;
  startDate: ISODate;
  endDate: ISODate;
  schemaVersion: string;
  hash: string;                  // empreinte du contenu (détection d'un réimport identique)
  importedAt: ISODateTime;
  fileName?: string;
  content: NutritionPlanContent;
  /** Jours cédés à un autre menu (stratégie de chevauchement choisie à l'import). Réversible : supprimer le menu prioritaire rend ces jours. */
  yields?: { to: string; dates: ISODate[]; at: ISODateTime }[];
  /** Plan entièrement remplacé par une version plus récente (conservé dans l'historique). */
  supersededBy?: string;
  history?: { at: ISODateTime; change: string }[];
  /** V1.2.4 : liste d'épicerie du menu, conservée telle quelle jusqu'à une actualisation manuelle (pas d'inventaire permanent). */
  grocery?: GroceryList;
  isDemo?: boolean;
  updatedAt: ISODateTime;
}

/* ----------------------------- Meal Prep (v1.2.11) ----------------------------- */

export type PrepType = 'recipe' | 'portion' | 'family_batch' | 'ingredients' | 'leftovers' | 'thaw' | 'other';
export const PREP_TYPES: PrepType[] = ['recipe', 'portion', 'family_batch', 'ingredients', 'leftovers', 'thaw', 'other'];
export const PREP_TYPE_LABELS: Record<PrepType, string> = {
  recipe: 'Recette complète', portion: 'Portion individuelle', family_batch: 'Lot familial', ingredients: 'Ingrédients à préparer', leftovers: 'Restants à portionner', thaw: 'Décongélation', other: 'Autre tâche',
};
export type PrepBlockKind = 'main' | 'daily';
/** Conservation, en texte fourni par le menu ou l'utilisatrice. Jamais déduite par l'application. */
export interface PrepStorage { refrigeration?: string; freezing?: string; thawing?: string; duration?: string; notes?: string }
/** Préparation telle qu'importée. */
export interface MealPrepTask {
  id: string; name: string; type: PrepType;
  quantity?: number | null; unit?: string; minutes?: number;
  recipeId?: string; mealIds?: string[]; forDates?: ISODate[];
  instructions?: string[]; storage?: PrepStorage; optional?: boolean;
}
export interface MealPrepBlock { id: string; date: ISODate; title: string; kind: PrepBlockKind; totalMinutes?: number; notes?: string; tasks: MealPrepTask[] }
export interface MealPrepContent { blocks: MealPrepBlock[] }

/** Repas concerné, tel qu'il était à l'import ou à la dernière décision : sert à constater un changement au menu. */
export interface PrepLink {
  key: string; name: string; date: ISODate; category?: MealCategory;
  recipe?: string; recipeName?: string; recipeVersion?: number;
  prepared: number; served: number; leftoverOf?: string; gone?: boolean;
}
export interface PrepSource { date: ISODate; block: PrepBlockRef; task: MealPrepTask }
export interface PrepBlockRef { id: string; title: string; kind: PrepBlockKind; size: number; totalMinutes?: number; notes?: string }

/** Store mealPreps (base v11) : préparation planifiée. Jamais une consommation ; aucune valeur nutritionnelle. */
export interface MealPrepRecord {
  id: string;                    // `prep:<menu>#<n>:<préparation>` ou identifiant généré (ajout manuel)
  origin: 'import' | 'manual';
  planId?: string; planName?: string; taskId?: string;
  aliases?: string[];            // identifiants donnés à la même préparation par une version suivante du menu
  period?: { start: ISODate; end: ISODate };
  date: ISODate; order: number; block?: PrepBlockRef;
  name: string; type: PrepType; quantity: number | null; unit?: string; minutes?: number;
  recipeId?: string; recipePlanId?: string; libraryId?: string; recipeName?: string;
  links: PrepLink[]; forDates?: ISODate[];
  instructions: string[]; storage?: PrepStorage; optional?: boolean;
  done?: { at: ISODateTime };
  removed?: boolean;             // retirée (rétablissable)
  edited?: ('date' | 'quantity' | 'removed' | 'kept')[]; // décisions de l'utilisatrice : protègent la préparation à la réimportation
  source?: PrepSource;           // contenu importé d'origine
  incoming?: PrepSource;         // version différente proposée par un menu réimporté, en attente de décision
  dropped?: boolean;             // absente de la dernière version du menu, en attente de décision
  keptAnyway?: boolean;          // gardée même si ses journées relèvent d'un autre menu
  changes: { at: ISODateTime; kind: 'import' | 'add' | 'done' | 'undone' | 'move' | 'quantity' | 'remove' | 'restore' | 'update' | 'keep' | 'plan'; detail: string }[];
  isDemo?: boolean;
  createdAt: ISODateTime; updatedAt: ISODateTime;
}

/* ----------------------------- Organisation familiale (v1.2.4) ----------------------------- */

export type GroceryCategory = 'produce' | 'protein' | 'dairy' | 'bakery' | 'pantry' | 'spices' | 'frozen' | 'other';
export const GROCERY_CATEGORIES: GroceryCategory[] = ['produce', 'protein', 'dairy', 'bakery', 'pantry', 'spices', 'frozen', 'other'];
export const GROCERY_CATEGORY_LABELS: Record<GroceryCategory, string> = {
  produce: 'Fruits et légumes', protein: 'Viandes, poissons et œufs', dairy: 'Produits laitiers', bakery: 'Boulangerie',
  pantry: 'Épicerie sèche et conserves', spices: 'Épices et condiments', frozen: 'Surgelés', other: 'Autres',
};
/** Ligne de la liste d'épicerie : un ingrédient consolidé (même nom, unités compatibles). quantity null = quantité non précisée (jamais 0). */
export interface GroceryLine {
  key: string;                   // nom normalisé + famille d'unités
  name: string;
  quantity: number | null;       // dans l'unité de base de la famille (g, ml, unité) ou l'unité d'origine
  unit?: string;
  family: 'mass' | 'volume' | 'count' | 'other' | 'none';
  display: string;               // quantité arrondie pour les courses (« 1,05 kg », « 3 unités »)
  unknownQty?: number;           // nombre de recettes où la quantité n'est pas précisée
  mixedUnits?: boolean;          // même ingrédient dans des unités incompatibles : lignes séparées
  category: GroceryCategory;
  sources: string[];             // recettes ou repas d'origine
  checked?: boolean;             // déjà disponible ou acheté
  changed?: 'new' | 'quantity';  // depuis la dernière actualisation
}
export interface GroceryList {
  generatedAt: ISODateTime;
  refreshedAt?: ISODateTime;
  hash: string;                  // empreinte des besoins au moment de la génération (détection d'une liste désuète)
  lines: GroceryLine[];
  incomplete: { mealId: string; name: string; date: ISODate }[]; // repas sans ingrédients connus
  leftoverMeals: number;         // repas couverts par des restants (ingrédients non comptés deux fois)
  removedOnRefresh?: string[];
}

/** États prévus d'un repas (seul « planned » est utilisé en V1.2.0 ; les autres arrivent avec le journal V1.2.1). */
export type MealLogStatus = 'planned' | 'eaten_as_planned' | 'eaten_modified' | 'replaced' | 'not_eaten' | 'not_logged' | 'pending_analysis';

/** Store nutritionMeals : copie de travail d'un repas prévu (déplaçable, portion modifiable…). */
export interface PlannedMealRecord {
  id: string;                    // `${planRecordId}:${sourceMealId}` ou identifiant généré (repas ajouté)
  planRecordId: string;
  sourceMealId?: string;         // identifiant du repas dans le plan importé
  origin: 'import' | 'added';
  plannedDate: ISODate;          // date d'origine (import) ou d'ajout
  date: ISODate;                 // date actuelle (après déplacement)
  category: MealCategory;
  time?: string;
  order: number;
  name: string;
  description?: string;
  recipeId?: string;
  personalServings?: number;     // portion personnelle prévue actuelle
  originalServings?: number;     // portion personnelle à l'import
  /** Copie figée des valeurs par portion de la recette au moment de l'import (une recette modifiée ensuite ne change pas ce repas). */
  recipePerServing?: NutritionValues;
  items?: FoodItemPortion[];
  mealValues?: NutritionValues;  // valeurs du repas complet pour originalServings
  household?: MealHousehold;
  leftoverFrom?: string;
  notes?: string;
  removed?: boolean;             // retiré du menu (conservé pour l'historique, rétablissable)
  /** V1.2.4 : portions préparées pour la famille (rendement choisi). Absent = portions servies + réservées. Ne change jamais la portion personnelle ni ses valeurs. */
  preparedServings?: number;
  /** V1.2.4 : recette de la bibliothèque personnelle utilisée par ce repas (ajout ou remplacement). */
  libraryRecipe?: { entryId: string; version: number };
  status: MealLogStatus;         // toujours « planned » : la consommation réelle vit dans nutritionLogs (V1.2.1)
  revision: number;              // incrémenté à chaque modification (futures analyses IA : détection de version)
  changes: { at: ISODateTime; kind: 'move' | 'swap' | 'portion' | 'add' | 'remove' | 'restore' | 'postpone' | 'replace' | 'yield' | 'household' | 'leftover'; detail: string }[];
  isDemo?: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ----------------------------- Analyse alimentaire assistée (v1.2.2) ----------------------------- */

/**
 * États d'une analyse. Absence d'analyse et pendingAnalysis = à analyser (compatibilité 1.2.1).
 * Un repas en attente reste une consommation réelle : ses valeurs inconnues restent null, jamais 0.
 */
export type AnalysisStatus = 'to_analyze' | 'awaiting' | 'analyzed' | 'needs_info';
export const ANALYSIS_LABELS: Record<AnalysisStatus, string> = { to_analyze: 'À analyser', awaiting: 'En attente de résultat', analyzed: 'Analysé', needs_info: 'À préciser' };
export type Uncertainty = 'low' | 'medium' | 'high';
export const UNCERTAINTY_LABELS: Record<Uncertainty, string> = { low: 'faible', medium: 'moyenne', high: 'élevée' };

/** Résultat d'analyse appliqué à un repas (copie de hybrid2027.foodAnalysisResult, après validation par l'utilisatrice). */
export interface AppliedAnalysis {
  resultId: string;
  requestId?: string;
  status: 'analyzed' | 'needs_info';
  name?: string;                 // nom proposé par le coach (indicatif)
  values: NutritionValues;       // source « ai_estimate »
  items?: FoodItemPortion[];
  assumptions: string[];
  uncertainty?: Uncertainty;
  questions: string[];
  basis?: string[];              // description, quantities, photo, label…
  analyst?: { name?: string; model?: string };
  analyzedRevision: number;      // révision du repas analysée
  createdAt?: ISODateTime;       // date du résultat (coach)
  appliedAt: ISODateTime;
}
export interface MealAnalysis {
  status: AnalysisStatus;
  requestId?: string;
  requestedAt?: ISODateTime;
  requestedRevision?: number;    // révision du repas au moment de la demande
  clarification?: string;        // réponses de l'utilisatrice aux questions (envoyées avec la demande suivante)
  result?: AppliedAnalysis;
  appliedResults?: string[];     // resultId déjà appliqués (anti-doublon)
}

/** Store foodPhotos (v8, app 1.2.2) : photo réduite, conservée localement, associée à un repas du journal. */
export interface FoodPhotoRecord {
  id: string;
  logId: string;
  kind: 'meal' | 'label';
  ref: string;                   // nom de fichier transmis séparément du JSON (ex. hyb-ph-xxxx.jpg)
  dataUrl: string;               // JPEG réduit (côté le plus long ≤ 1280 px)
  width: number;
  height: number;
  bytes: number;
  isDemo?: boolean;
  createdAt: ISODateTime;
}

/* ----------------------------- Journal alimentaire (v1.2.1) ----------------------------- */

/** Ce qui s'est réellement passé pour un repas. « eaten » = repas spontané (hors menu). Absence d'enregistrement = non renseigné. */
export type ConsumptionStatus = 'eaten_as_planned' | 'eaten_modified' | 'replaced' | 'not_eaten' | 'eaten';
export const CONSUMPTION_LABELS: Record<ConsumptionStatus, string> = {
  eaten_as_planned: 'Mangé comme prévu', eaten_modified: 'Mangé, modifié', replaced: 'Remplacé', not_eaten: 'Pas mangé', eaten: 'Hors menu',
};

/** Instantané du repas prévu au moment de la confirmation : une modification ultérieure du menu ou de la recette ne change jamais la consommation. */
export interface PlannedSnapshot {
  name: string;
  recipeId?: string;
  recipePerServing?: NutritionValues;
  mealValues?: NutritionValues;
  items?: FoodItemPortion[];
  plannedServings: number;       // portion personnelle prévue au moment de la confirmation
  originalServings?: number;     // base de mealValues
  revision: number;              // révision du repas prévu confirmée
}

/**
 * Store nutritionLogs (v7, app 1.2.1) : consommation réelle, séparée du menu importé (nutritionPlans) et de la planification (nutritionMeals).
 * Identifiant stable `eat:<id du repas prévu>` pour un repas du menu (une seule consommation par repas prévu, jamais de doublon),
 * identifiant généré pour un repas spontané.
 */
export interface MealConsumptionRecord {
  id: string;
  date: ISODate;
  origin: 'planned' | 'spontaneous';
  plannedMealId?: string;
  planRecordId?: string;
  sourceMealId?: string;
  category: MealCategory;
  time?: string;
  name: string;                  // nom affiché (repas prévu, remplacement ou repas spontané)
  description?: string;          // description libre (repas remplacé ou spontané, valeurs inconnues)
  status: ConsumptionStatus;
  servings?: number;             // portion consommée du repas prévu (eaten_as_planned / eaten_modified)
  planned?: PlannedSnapshot;
  ownValues?: NutritionValues;   // valeurs du repas remplacé ou spontané, si connues (null = inconnu)
  extras?: FoodItemPortion[];    // aliments ou compléments ajoutés
  library?: LibrarySnapshot;     // v1.2.3 : entrée de la bibliothèque utilisée (instantané figé)
  reusedFrom?: string;           // v1.2.3 : repas récent repris
  pendingAnalysis?: boolean;     // vrai tant que l'analyse n'est pas faite (statuts to_analyze, awaiting, needs_info)
  quantities?: string;           // V1.2.2 : quantités approximatives, en texte libre (« 1 bol », « environ 150 g »)
  photoIds?: string[];           // V1.2.2 : photos locales (store foodPhotos), jamais dans les JSON d'échange
  analysis?: MealAnalysis;       // V1.2.2 : suivi de l'analyse par le coach IA (échange manuel)
  revision: number;
  changes: { at: ISODateTime; detail: string }[];
  isDemo?: boolean;
  confirmedAt: ISODateTime;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ----------------------------- Bibliothèque alimentaire personnelle (v1.2.3) ----------------------------- */

export type LibraryEntryType = 'food' | 'product' | 'recipe' | 'meal';
/** Précision des valeurs : exact = étiquette ou mesure ; approximate = estimation raisonnable ; rough = estimation grossière. */
export type ValuePrecision = 'exact' | 'approximate' | 'rough';

/** Recette personnelle : même modèle que les recettes de menu (Recipe), avec la portion habituelle, la congélation, les restants et les variantes. */
export interface LibraryRecipe {
  servings: number;                                  // portions préparées
  personalServings?: number;                         // portion personnelle habituelle
  totalQuantity?: { amount: number; unit: string };
  ingredients: { name: string; quantity?: number | null; unit?: string; ref?: string; note?: string }[]; // ref = autre entrée de la bibliothèque
  instructions: string[];
  prepMin?: number;
  cookMin?: number;
  storage?: string;                                  // conservation
  freezer?: boolean;                                 // se congèle
  freezerNote?: string;
  leftovers?: boolean;                               // restants possibles
  variants?: string[];
  total?: NutritionValues;                           // recette complète
}

/** Store foodLibrary (v9, app 1.2.3). Valeurs pour la quantité de référence ; une recette a pour référence 1 portion. */
export interface FoodLibraryEntry {
  id: string;                                        // stable (fourni par le coach à l'import, généré sinon)
  type: LibraryEntryType;
  version: number;                                   // +1 à chaque modification
  importedVersion?: number;                          // version du coach au dernier import
  name: string;
  brand?: string;
  category?: string;
  tags?: string[];
  reference: { quantity: number; unit: string; label?: string };
  portions: { label: string; quantity: number }[];  // portions usuelles, dans l'unité de référence
  values: NutritionValues;                           // source = provenance (étiquette, estimation IA, calcul de recette, saisie manuelle)
  precision?: ValuePrecision;
  recipe?: LibraryRecipe;
  components?: { ref?: string; name: string; quantity: number; unit: string }[]; // repas habituel
  notes?: string;
  favorite?: boolean;
  archived?: boolean;
  origin: 'manual' | 'import' | 'analysis' | 'menu';
  sourceRef?: string;                                // `log:<id>` ou `menu:<planId>:<recipeId>`
  importedFrom?: { libraryId?: string; source?: string; at: ISODateTime };
  localEdit?: boolean;                               // modifiée sur l'appareil depuis le dernier import
  hash: string;
  useCount?: number;
  lastUsedAt?: ISODateTime;
  history: { at: ISODateTime; version: number; detail: string }[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/** Instantané d'une entrée utilisée dans le journal : modifier ou archiver l'entrée ne change jamais la consommation. */
export interface LibrarySnapshot {
  entryId: string;
  version: number;
  type: LibraryEntryType;
  name: string;
  brand?: string;
  quantity: number;
  unit: string;
  label: string;
  reference: { quantity: number; unit: string; label?: string };
  values: NutritionValues;                           // pour la quantité de référence, au moment de l'utilisation
}

/* ----------------------------- Hydratation et suppléments (v1.2.6) ----------------------------- */

/** Un ajout d'eau. Le total d'une journée est la somme de ses ajouts ; aucune saisie = non renseigné (≠ 0). */
export interface HydrationLog {
  id: string;
  date: ISODate;                 // date locale au moment de la saisie, jamais recalculée
  ml: number;                    // entier, 0 à 5000 (0 = zéro réellement noté)
  seq: number;                   // rang dans la journée (dernier ajout = le plus grand)
  at?: string;                   // HH:MM, seulement pour un ajout fait le jour même
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/** Un supplément de la routine quotidienne (configuré par l'utilisatrice). */
export interface SupplementDef {
  id: string;
  name: string;
  quantity?: number;
  unit?: string;                 // libre ou prédéfinie
  order: number;
  archived?: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/** Prise confirmée : copie du supplément au moment de la confirmation (id = supp:<date>:<supplément>). */
export interface SupplementLog {
  id: string;
  date: ISODate;
  supplementId: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  confirmedAt: ISODateTime;
}
