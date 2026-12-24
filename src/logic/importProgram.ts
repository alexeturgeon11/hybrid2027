/**
 * Validation + normalisation des programmes importés (format hybrid2027.program v1.0).
 * Tolérant : accepte des raccourcis (sets: 4 + reps: 5) et génère des identifiants
 * déterministes à partir de la position quand ils sont absents (stables si la
 * structure ne change pas), en le signalant.
 */
import type {
  Block, BlockFormat, Exercise, ExerciseCategory, Phase, PlannedSet, ProgramContent, Session, Week,
} from '../types';
import { addDays, isValidISODate, isoDow, mondayOf, parseDuration } from './dates';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  content?: ProgramContent;
}

const FORMATS: BlockFormat[] = ['strength', 'olympic', 'gymnastics', 'emom', 'amrap', 'for_time', 'rounds',
  'intervals', 'zone2', 'tempo', 'continuous_run', 'hyrox', 'mobility', 'recovery', 'warmup', 'cooldown', 'other'];
const FORMAT_ALIASES: Record<string, BlockFormat> = {
  force: 'strength', weightlifting: 'olympic', haltero: 'olympic', 'haltérophilie': 'olympic',
  gymnastique: 'gymnastics', fortime: 'for_time', 'for time': 'for_time', 'for-time': 'for_time',
  interval: 'intervals', intervalles: 'intervals', 'zone 2': 'zone2', z2: 'zone2',
  run: 'continuous_run', course: 'continuous_run', 'course continue': 'continuous_run',
  'mobilité': 'mobility', 'récupération': 'recovery', recup: 'recovery', metcon: 'for_time', conditioning: 'rounds',
};
const CATEGORIES: ExerciseCategory[] = ['strength', 'olympic', 'gymnastics', 'run', 'erg', 'hyrox', 'conditioning', 'core', 'mobility', 'accessory', 'other'];

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : undefined);
const num = (v: unknown): number | undefined => {
  if (typeof v === 'number' && isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() && !isNaN(Number(v.replace(',', '.')))) return Number(v.replace(',', '.'));
  return undefined;
};
const strList = (v: unknown): string[] | undefined => {
  if (Array.isArray(v)) {
    const out = v.map((x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? [x.name, x.reps, x.durationSec ? `${x.durationSec}s` : '', x.notes].filter(Boolean).join(' — ') : '')).filter(Boolean);
    return out.length ? out : undefined;
  }
  if (typeof v === 'string' && v.trim()) return v.split('\n').map((s) => s.trim()).filter(Boolean);
  return undefined;
};
const secs = (v: unknown): number | undefined => {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') { const s = v.includes(':') ? parseDuration(v) : num(v); return s; }
  return undefined;
};

function parseLoad(v: unknown): { load?: number; loadText?: string } {
  if (typeof v === 'number') return { load: v };
  if (typeof v === 'string') {
    const m = v.trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg)?$/i);
    if (m) return { load: Number(m[1].replace(',', '.')) };
    return v.trim() ? { loadText: v.trim() } : {};
  }
  return {};
}

function normFormat(v: unknown, warn: (s: string) => void, where: string): BlockFormat {
  const s = (str(v) || '').toLowerCase();
  if (!s) return 'other';
  if ((FORMATS as string[]).includes(s)) return s as BlockFormat;
  if (FORMAT_ALIASES[s]) return FORMAT_ALIASES[s];
  warn(`${where} : format « ${s} » inconnu, classé « other ».`);
  return 'other';
}

function setFrom(raw: any, defaults: any, id: string): PlannedSet {
  const src = { ...defaults, ...(raw || {}) };
  const { load, loadText } = parseLoad(src.load ?? src.weight);
  const s: PlannedSet = { id };
  const reps = src.reps;
  if (typeof reps === 'number' || (typeof reps === 'string' && reps.trim())) s.reps = typeof reps === 'string' && /^\d+$/.test(reps.trim()) ? Number(reps) : reps;
  if (load !== undefined) s.load = load;
  if (loadText || str(src.loadText)) s.loadText = loadText || str(src.loadText);
  const dist = num(src.distanceM ?? src.distance);
  if (dist !== undefined) s.distanceM = dist;
  const dur = secs(src.durationSec ?? src.duration);
  if (dur !== undefined) s.durationSec = dur;
  if (str(src.pace)) s.pace = str(src.pace);
  if (str(src.targetHR ?? src.hr)) s.targetHR = str(src.targetHR ?? src.hr);
  const rpe = num(src.targetRPE ?? src.rpe);
  if (rpe !== undefined) s.targetRPE = rpe;
  const rest = secs(src.restSec ?? src.rest);
  if (rest !== undefined) s.restSec = rest;
  return s;
}

export interface NormalizeCtx {
  errors: string[];
  warnings: string[];
  generatedIds: number;
  seen: Map<string, string>;
}

function ensureId(raw: any, fallback: string, ctx: NormalizeCtx, where: string): string {
  let id = str(raw?.id);
  if (!id) { id = fallback; ctx.generatedIds++; }
  if (ctx.seen.has(id)) ctx.errors.push(`Identifiant en double « ${id} » (${where} et ${ctx.seen.get(id)}). Les identifiants doivent être uniques.`);
  else ctx.seen.set(id, where);
  return id;
}

function normExercise(raw: any, fallbackId: string, ctx: NormalizeCtx, where: string): Exercise {
  const id = ensureId(raw, fallbackId, ctx, where);
  const name = str(raw?.name) || 'Exercice sans nom';
  if (!str(raw?.name)) ctx.warnings.push(`${where} : nom d'exercice manquant.`);
  const defaults = {
    reps: raw?.reps, load: raw?.load ?? raw?.weight, loadText: raw?.loadText, distanceM: raw?.distanceM ?? raw?.distance,
    durationSec: raw?.durationSec ?? raw?.duration, pace: raw?.pace, targetHR: raw?.targetHR, targetRPE: raw?.targetRPE ?? raw?.rpe,
    restSec: raw?.restSec ?? raw?.rest,
  };
  let sets: PlannedSet[] = [];
  if (Array.isArray(raw?.sets)) {
    sets = raw.sets.map((s: any, i: number) => setFrom(s, defaults, str(s?.id) || `${id}-s${i + 1}`));
  } else {
    const n = Math.max(1, Math.min(50, Math.round(num(raw?.sets) ?? 1)));
    if (num(raw?.sets) === undefined && !['mobility'].includes(raw?.category)) {
      // 1 série implicite (ex. course continue) : pas d'avertissement bruyant
    }
    for (let i = 0; i < n; i++) sets.push(setFrom(null, defaults, `${id}-s${i + 1}`));
  }
  const cat = (str(raw?.category) || '').toLowerCase();
  const ex: Exercise = { id, name, sets };
  if ((CATEGORIES as string[]).includes(cat)) ex.category = cat as ExerciseCategory;
  else ex.category = guessCategory(name);
  if (str(raw?.tempo)) ex.tempo = str(raw.tempo);
  if (str(raw?.notes)) ex.notes = str(raw.notes);
  if (str(raw?.alternative)) ex.alternative = str(raw.alternative);
  const rest = secs(defaults.restSec); if (rest !== undefined) ex.restSec = rest;
  const rpe = num(defaults.targetRPE); if (rpe !== undefined) ex.targetRPE = rpe;
  return ex;
}

export function guessCategory(name: string): ExerciseCategory {
  const n = name.toLowerCase();
  if (/(run|course|jog|footing|sprint|km)/.test(n)) return 'run';
  if (/(sled|farmer|sandbag|wall ball|burpee broad|hyrox)/.test(n)) return 'hyrox';
  if (/(row|ski|erg|bike|assault|echo)/.test(n)) return 'erg';
  if (/(snatch|clean|jerk)/.test(n)) return 'olympic';
  if (/(pull-up|pull up|toes|muscle-up|handstand|hspu|ring|dips|push-up|pompe)/.test(n)) return 'gymnastics';
  if (/(squat|deadlift|press|bench|row barbell|hip thrust|rdl|lunge)/.test(n)) return 'strength';
  if (/(plank|planche|hollow|dead bug|pallof|core|gainage|side plank|copenhagen)/.test(n)) return 'core';
  if (/(mobil|stretch|étirement|yoga|cars|90\/90)/.test(n)) return 'mobility';
  return 'other';
}

function normBlock(raw: any, fallbackId: string, ctx: NormalizeCtx, where: string): Block {
  const id = ensureId(raw, fallbackId, ctx, where);
  const format = normFormat(raw?.format ?? raw?.type, (w) => ctx.warnings.push(w), where);
  const exRaw = Array.isArray(raw?.exercises) ? raw.exercises : [];
  if (!exRaw.length) ctx.warnings.push(`${where} : bloc sans exercice.`);
  const b: Block = {
    id, name: str(raw?.name) || 'Bloc', format,
    exercises: exRaw.map((e: any, i: number) => normExercise(e, `${id}-e${i + 1}`, ctx, `${where} › exercice ${i + 1}`)),
  };
  const fields: [keyof Block, unknown][] = [
    ['durationMin', num(raw?.durationMin)], ['rounds', num(raw?.rounds)], ['intervalSec', secs(raw?.intervalSec)],
    ['restIntervalSec', secs(raw?.restIntervalSec)], ['timeCapMin', num(raw?.timeCapMin)],
  ];
  for (const [k, v] of fields) if (v !== undefined) (b as any)[k] = v;
  if (str(raw?.instructions)) b.instructions = str(raw.instructions);
  if ((format === 'amrap') && !b.durationMin) ctx.warnings.push(`${where} : AMRAP sans durée (durationMin).`);
  if (format === 'emom' && !b.durationMin && !b.rounds) ctx.warnings.push(`${where} : EMOM sans durée ni nombre de rounds.`);
  return b;
}

const DEFAULT_DAYS = [1, 2, 4, 5, 6, 3, 7];

function normSession(raw: any, idx: number, fallbackId: string, weekMonday: string | undefined, ctx: NormalizeCtx, where: string): Session {
  const id = ensureId(raw, fallbackId, ctx, where);
  const s: Session = { id, name: str(raw?.name) || `Séance ${idx + 1}`, blocks: [] };
  if (!str(raw?.name)) ctx.warnings.push(`${where} : nom de séance manquant.`);
  if (isValidISODate(raw?.date)) {
    s.date = raw.date;
    s.day = isoDow(raw.date);
  } else {
    if (raw?.date) ctx.warnings.push(`${where} : date invalide « ${raw.date} », recalculée.`);
    let day = num(raw?.day);
    if (typeof raw?.day === 'string' && day === undefined) {
      const map: Record<string, number> = { lundi: 1, monday: 1, mardi: 2, tuesday: 2, mercredi: 3, wednesday: 3, jeudi: 4, thursday: 4, vendredi: 5, friday: 5, samedi: 6, saturday: 6, dimanche: 7, sunday: 7 };
      day = map[raw.day.toLowerCase().trim()];
    }
    if (!day || day < 1 || day > 7) { day = DEFAULT_DAYS[idx % 7]; ctx.warnings.push(`${where} : jour non précisé, attribué au ${['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][day - 1]}.`); }
    s.day = day;
    if (weekMonday) s.date = addDays(weekMonday, day - 1);
  }
  if (str(raw?.type)) s.type = str(raw.type);
  if (str(raw?.objective ?? raw?.goal)) s.objective = str(raw.objective ?? raw.goal);
  const dur = num(raw?.estimatedDurationMin ?? raw?.durationMin); if (dur !== undefined) s.estimatedDurationMin = dur;
  const rpe = num(raw?.targetRPE ?? raw?.rpe); if (rpe !== undefined) s.targetRPE = rpe;
  if (rpe === undefined) ctx.warnings.push(`${where} : RPE cible manquant.`);
  const wu = strList(raw?.warmup); if (wu) s.warmup = wu;
  const cd = strList(raw?.cooldown); if (cd) s.cooldown = cd;
  if (str(raw?.technicalNotes ?? raw?.notes)) s.technicalNotes = str(raw.technicalNotes ?? raw.notes);
  const blocks = Array.isArray(raw?.blocks) ? raw.blocks : [];
  if (!blocks.length && Array.isArray(raw?.exercises)) {
    blocks.push({ id: `${id}-b1`, name: 'Bloc principal', format: 'other', exercises: raw.exercises });
  }
  if (!blocks.length) ctx.warnings.push(`${where} : séance sans bloc de travail.`);
  s.blocks = blocks.map((b: any, i: number) => normBlock(b, `${id}-b${i + 1}`, ctx, `${where} › bloc ${i + 1}`));
  return s;
}

export function normalizeWeek(raw: any, number: number, startMonday: string | undefined, ctx: NormalizeCtx, idPrefix = 'w'): Week {
  const n = num(raw?.number) ?? number;
  const id = ensureId(raw, `${idPrefix}${n}`, ctx, `Semaine ${n}`);
  const weekMonday = startMonday ? addDays(startMonday, (n - 1) * 7) : undefined;
  const sessRaw = Array.isArray(raw?.sessions) ? raw.sessions : [];
  if (!sessRaw.length) ctx.warnings.push(`Semaine ${n} : aucune séance.`);
  const w: Week = {
    id, number: n,
    sessions: sessRaw.map((s: any, i: number) => normSession(s, i, `${id}-d${num(s?.day) ?? i + 1}`, weekMonday, ctx, `Semaine ${n} › séance ${i + 1}`)),
  };
  if (str(raw?.label)) w.label = str(raw.label);
  if (raw?.isDeload === true) w.isDeload = true;
  if (str(raw?.notes)) w.notes = str(raw.notes);
  w.sessions.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.day || 0) - (b.day || 0));
  return w;
}

export function newCtx(): NormalizeCtx {
  return { errors: [], warnings: [], generatedIds: 0, seen: new Map() };
}

/** Extrait l'objet programme de différentes enveloppes possibles. */
export function unwrapProgram(data: any): any {
  if (!data || typeof data !== 'object') return null;
  if (data.program && typeof data.program === 'object') return data.program;
  if (data.phases || data.weeks) return data;
  return null;
}

export function parseJSONText(text: string): { data?: any; error?: string } {
  const raw = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, ''); // blocs de code ChatGPT
  if (!raw) return { error: 'Aucun contenu à importer.' };
  try { return { data: JSON.parse(raw) }; } catch { /* second essai ci-dessous */ }
  const t = raw.replace(/[“”]/g, '"'); // guillemets typographiques : seulement si le texte n'est pas déjà valide (ils peuvent figurer dans une phrase)
  try { return { data: JSON.parse(t) }; } catch (e: any) {
    const m = String(e?.message || '').match(/position (\d+)/);
    let hint = '';
    if (m) {
      const pos = Number(m[1]);
      const line = t.slice(0, pos).split('\n').length;
      hint = ` (ligne ${line} : « ${t.slice(Math.max(0, pos - 30), pos + 30).replace(/\s+/g, ' ')} »)`;
    }
    return { error: `JSON invalide : ${e?.message || e}${hint}` };
  }
}

export function validateProgram(data: any, overrides: { startDate?: string } = {}): ValidationResult {
  const ctx = newCtx();
  const p = unwrapProgram(data);
  if (!p) return { ok: false, errors: ['Aucun programme trouvé. Le JSON doit contenir un objet « program » avec des « phases » ou des « weeks ».'], warnings: [] };
  if (data.format && data.format !== 'hybrid2027.program') ctx.warnings.push(`Format déclaré « ${data.format} » (attendu : hybrid2027.program).`);
  if (data.schemaVersion && String(data.schemaVersion).split('.')[0] !== '1') ctx.warnings.push(`Version de schéma ${data.schemaVersion} : seule la version 1.x est garantie.`);

  // Phases
  let phasesRaw: any[] = Array.isArray(p.phases) ? p.phases : [];
  if (!phasesRaw.length && Array.isArray(p.weeks)) phasesRaw = [{ id: 'phase-1', name: 'Phase unique', weeks: p.weeks }];
  if (!phasesRaw.length) ctx.errors.push('Le programme ne contient aucune phase ni semaine.');

  // Date de début
  let startDate: string | undefined = overrides.startDate || (isValidISODate(p.startDate) ? p.startDate : undefined);
  if (!startDate) {
    const firstDated = phasesRaw.flatMap((ph) => ph?.weeks || []).flatMap((w: any) => w?.sessions || []).find((s: any) => isValidISODate(s?.date));
    if (firstDated) { startDate = mondayOf(firstDated.date); ctx.warnings.push(`Date de début absente : déduite des séances (${startDate}).`); }
  }
  if (!startDate) ctx.errors.push('Date de début (startDate, format AAAA-MM-JJ) manquante. Indiquez-la ci-dessous pour corriger.');
  else if (isoDow(startDate) !== 1) ctx.warnings.push(`La date de début ${startDate} n'est pas un lundi : les semaines commencent le lundi ${mondayOf(startDate)}.`);
  const startMonday = startDate ? mondayOf(startDate) : undefined;

  let weekCounter = 0;
  const phases: Phase[] = phasesRaw.map((ph: any, pi: number) => {
    const id = ensureId(ph, `phase-${pi + 1}`, ctx, `Phase ${pi + 1}`);
    const weeksRaw = Array.isArray(ph?.weeks) ? ph.weeks : [];
    if (!weeksRaw.length) ctx.warnings.push(`Phase ${pi + 1} : aucune semaine.`);
    const weeks = weeksRaw.map((w: any) => { weekCounter++; return normalizeWeek(w, weekCounter, startMonday, ctx); });
    const out: Phase = { id, name: str(ph?.name) || `Phase ${pi + 1}`, weeks };
    if (str(ph?.goal)) out.goal = str(ph.goal);
    return out;
  });

  const allWeeks = phases.flatMap((ph) => ph.weeks);
  const nums = allWeeks.map((w) => w.number);
  if (new Set(nums).size !== nums.length) ctx.errors.push('Numéros de semaine en double.');
  const sessionCount = allWeeks.reduce((a, w) => a + w.sessions.length, 0);
  if (allWeeks.length && !sessionCount) ctx.errors.push('Aucune séance dans le programme.');
  allWeeks.forEach((w) => { if (w.sessions.length && w.sessions.length !== 3) ctx.warnings.push(`Semaine ${w.number} : ${w.sessions.length} séance(s) (3 attendues habituellement).`); });

  if (!str(p.name)) ctx.warnings.push('Nom du programme manquant.');
  if (!str(p.id)) ctx.warnings.push('Identifiant de programme absent : un identifiant a été généré. Conservez-le dans les futures versions.');
  if (ctx.generatedIds > 0) ctx.warnings.push(`${ctx.generatedIds} identifiant(s) manquant(s) générés à partir de la position. Pour des versions futures fiables, le coach doit fournir des « id » stables.`);

  const maxWeek = Math.max(0, ...nums);
  const content: ProgramContent | undefined = startDate ? {
    id: str(p.id) || `prog-${(str(p.name) || 'programme').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)}-${startDate}`,
    name: str(p.name) || 'Programme importé',
    goals: Array.isArray(p.goals) ? p.goals.map(String) : str(p.goals) ? [str(p.goals)!] : [],
    startDate,
    endDate: isValidISODate(p.endDate) ? p.endDate : addDays(startMonday!, maxWeek * 7 - 1),
    generalInstructions: str(p.generalInstructions),
    progressionCriteria: strList(p.progressionCriteria),
    deloadWeeks: Array.isArray(p.deloadWeeks) ? p.deloadWeeks.map(Number).filter((n: number) => !isNaN(n)) : allWeeks.filter((w) => w.isDeload).map((w) => w.number),
    phases,
  } : undefined;
  if (content) {
    for (const w of allWeeks) if (content.deloadWeeks?.includes(w.number)) w.isDeload = true;
    if (!content.goals.length) ctx.warnings.push('Objectifs du programme non renseignés.');
  }
  return { ok: ctx.errors.length === 0 && !!content, errors: ctx.errors, warnings: dedupe(ctx.warnings), content };
}

function dedupe(a: string[]): string[] { return Array.from(new Set(a)); }

/** Résumé pour l'aperçu. */
export function summarize(c: ProgramContent) {
  const weeks = c.phases.flatMap((p) => p.weeks);
  const sessions = weeks.flatMap((w) => w.sessions);
  const exercises = sessions.flatMap((s) => s.blocks.flatMap((b) => b.exercises));
  return { phases: c.phases.length, weeks: weeks.length, sessions: sessions.length, exercises: exercises.length };
}
