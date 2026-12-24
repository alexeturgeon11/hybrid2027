import { useState } from 'react';
import { Banner, Icon, Sheet, confirmDialog, toast, useData, useToday } from '../ui/kit';
import { go, setTab } from '../nav';
import { storageMode } from '../db';
import { addDays, formatDayShort, formatLong, formatShort, isoDow, mondayOf, todayISO } from '../logic/dates';
import { activeContent, activeProgram, allWeeks, currentWeekNumber, hasDemoData, isWithinProgram, logFor, statusOf, deleteDemoData, weekStart } from '../logic/program';
import { CATEGORY_LABEL, CONFIDENCE_LABEL, MIN_COVERAGE, computeReadiness } from '../logic/readiness';
import { Gauge, openInsights, useReadinessSync } from './Insights';
import { cancelEmptyStarts, saveLog, startLog } from '../logic/workout';
import { loadDemo } from '../demo';
import type { ProgramContent, Session, SessionStatus } from '../types';
import { STATUS_LABELS } from '../types';
import { FavoritesSection, checkinProgress, openCheckin, openWellness } from './Wellness';
import { ActiveSymptomsSection } from './BodyMap';
import { RehabDayList, RestrictionsBanner, setCareTab } from './Care';
import { activeRestrictions, rehabForDate, restrictionWarnings } from '../logic/care';
import { extrasInRange, extrasOn, isRealizedLog } from '../logic/extra';
import { AddWorkoutButton, ExtraRowItem } from './Extra';
import type { SessionLog } from '../types';
import { TodayNutritionLine } from './Nutrition';
import { TodayPrepCard } from './MealPrep';
import { HydrationCard, SupplementsCard } from './DailyIntake';
import { WeighInReminder } from './Weight';

/** Réhabilitation du jour + restrictions actives (affichées même sans séance prévue). */
export function RehabSection({ date, restrictions = true }: { date: string; restrictions?: boolean }) {
  useData();
  const r = rehabForDate(date);
  const has = r.due.length + r.flexible.length + r.asNeeded.length > 0;
  if (!has && (!restrictions || !activeRestrictions(date).length)) return null;
  const slots = r.due.reduce((a, it) => a + it.slots, 0);
  const doneSlots = r.due.reduce((a, it) => a + Math.min(it.slots, it.completions.filter((c) => c.slot <= it.slots && c.status !== 'not_done').length), 0);
  return (
    <div className="section" data-today-section="rehab">
      <div className="section-title"><h3>Réhabilitation{slots ? <span className="muted" data-rehab-progress style={{ textTransform: 'none', letterSpacing: 0 }}> · {doneSlots}/{slots} aujourd’hui</span> : null}</h3><button className="small bold" style={{ color: 'var(--sage-d)' }} onClick={() => { setCareTab('rehab'); openWellness('care', date); }}>Tout ›</button></div>
      {restrictions && <RestrictionsBanner date={date} />}
      {has && <div className="mt8"><RehabDayList date={date} compact /></div>}
    </div>
  );
}

export async function startWorkout(sessionId: string) {
  const ver = activeContent();
  if (!ver) return;
  const existing = logFor(sessionId, ver.programId);
  if (existing?.status === 'in_progress') { go({ name: 'workout', logId: existing.id }); return; }
  if (existing && existing.status !== 'upcoming') {
    const ok = await confirmDialog('Séance déjà enregistrée', `Cette séance est marquée « ${STATUS_LABELS[existing.status]} ». Recommencer crée un nouvel enregistrement ; l’ancien reste dans l’historique.`, { ok: 'Recommencer' });
    if (!ok) return;
  }
  const log = startLog(ver, sessionId);
  await saveLog(log);
  go({ name: 'workout', logId: log.id });
}

/** Annule un démarrage sans saisie après confirmation (AJ-02) : fiche de la séance et import d'un ajustement. La règle est revérifiée au moment d'écrire. */
export async function confirmCancelStart(name: string, logIds: string[], after: string) {
  const ok = await confirmDialog('Annuler le démarrage ?', `« ${name} » a été ouverte, mais rien n’y a été saisi. ${after} Aucune séance réalisée n’est touchée.`, { ok: 'Annuler le démarrage' });
  if (!ok) return;
  try { toast(await cancelEmptyStarts(logIds) ? 'Démarrage annulé' : 'Cette séance contient des données : elle reste protégée'); } catch (e: any) { toast(`Erreur : ${e.message}`); }
}

export function Onboarding() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="card">
      <h2>Bienvenue dans HYBRID 2027</h2>
      <p className="muted mt8">Planifier → exécuter → mesurer → analyser → ajuster. Commencez par importer la programmation de votre coach IA, ou explorez l’application avec un programme fictif.</p>
      <div className="stack mt16">
        <button className="btn primary block" onClick={() => go({ name: 'importProgram' })}><Icon name="upload" /> Importer mon programme (JSON)</button>
        <button className="btn block" onClick={() => go({ name: 'newProgram' })}><Icon name="plus" /> Créer un programme vide</button>
        <button className="btn ghost block" disabled={busy} onClick={async () => { setBusy(true); try { await loadDemo(); toast('Démo chargée (données fictives)'); } catch (e: any) { toast(e.message); } setBusy(false); }}>Charger la démo (4 semaines, fictive)</button>
      </div>
    </div>
  );
}

/* ------------------------------ Aujourd'hui : plan de match (RC2) ------------------------------ */

const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const DOW_LONG = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
type DaySession = { s: Session; status: SessionStatus | 'missed' };
const isDone = (st: string) => st === 'completed' || st === 'modified';

/** Séances datées d'une semaine civile (lundi → dimanche), y compris plusieurs séances le même jour. */
function sessionsByDay(c: ProgramContent, progId: string, monday: string, today: string): DaySession[][] {
  const days: DaySession[][] = Array.from({ length: 7 }, () => []);
  for (const w of allWeeks(c)) for (const s of w.sessions) {
    const d = s.date || (s.day ? addDays(weekStart(c, w.number), s.day - 1) : undefined);
    if (!d || d < monday || d > addDays(monday, 6)) continue;
    const st = statusOf(s.id, progId);
    days[isoDow(d) - 1].push({ s: { ...s, date: d }, status: st === 'upcoming' && d < today ? 'missed' : st });
  }
  return days;
}
const STATUS_TXT: Record<string, string> = { ...STATUS_LABELS, missed: 'Non réalisé' };
function StatusDot({ st }: { st: string }) {
  const map: Record<string, [string, string, string]> = { completed: ['var(--green)', '#fff', '✓'], modified: ['#7A74A8', '#fff', '✓'], skipped: ['var(--red)', '#fff', '✕'], missed: ['#fff', 'var(--red)', '!'], in_progress: ['var(--yellow)', '#fff', '…'], upcoming: ['#fff', 'var(--muted)', ''] };
  const [bg, fg, g] = map[st] || map.upcoming;
  return <span aria-hidden="true" data-status={st} style={{ width: 16, height: 16, borderRadius: 99, background: bg, color: fg, border: `1.5px solid ${bg === '#fff' ? fg : bg}`, fontSize: 10, fontWeight: 700, display: 'inline-grid', placeItems: 'center', lineHeight: 1 }}>{g}</span>;
}

let chooser: { date: string; list: DaySession[]; extras?: SessionLog[] } | null = null; let chooserSet: ((x: typeof chooser) => void) | null = null;
function DayChooser() {
  const [c, setC0] = useState(chooser);
  // Le choix est réinitialisé à la fermeture pour ne pas réapparaître au retour sur l'écran
  const setC = (x: typeof chooser) => { chooser = x; setC0(x); };
  chooserSet = setC;
  if (!c) return null;
  return (
    <Sheet title={`${DOW_LONG[isoDow(c.date) - 1]} ${formatShort(c.date)} · ${c.list.length + (c.extras?.length || 0)} séances`} onClose={() => setC(null)}>
      {c.list.map((x) => <button key={x.s.id} className="list-item" style={{ width: '100%', textAlign: 'left' }} onClick={() => { setC(null); go({ name: 'session', sessionId: x.s.id }); }}><span className="grow"><b>{x.s.name}</b><div className="xs muted">{[x.s.estimatedDurationMin && `${x.s.estimatedDurationMin} min`, x.s.targetRPE && `RPE ${x.s.targetRPE}`].filter(Boolean).join(' · ')}</div></span><span className={`chip ${x.status}`}>{STATUS_TXT[x.status]}</span></button>)}
      {(c.extras || []).map((l) => <div key={l.id} onClick={() => setC(null)}><ExtraRowItem l={l} /></div>)}
    </Sheet>
  );
}

function WeekPreview({ c, progId, today, n, total }: { c: ProgramContent; progId: string; today: string; n: number; total: number }) {
  // Avant le début ou après la fin du programme : la semaine affichée est la première ou la dernière du programme.
  const phase = isWithinProgram(c, today);
  const monday = phase === 'during' ? mondayOf(today) : weekStart(c, n);
  const days = sessionsByDay(c, progId, monday, today);
  const all = days.flat();
  const done = all.filter((x) => isDone(x.status)).length;
  // RC4 : entraînements supplémentaires de la semaine civile affichée (jamais comptés comme programmés)
  const ex = extrasInRange(monday, addDays(monday, 6));
  const exDone = ex.filter(isRealizedLog).length;
  const exOn = (d: string) => ex.filter((l) => l.date === d);
  return (
    <div className="section tsec" data-today-section="week">
      <div className="section-title"><h3>Semaine {n}/{total}{phase === 'before' ? <span className="muted" data-week-phase="upcoming" style={{ textTransform: 'none', letterSpacing: 0 }}> · à venir, début le {formatShort(c.startDate)}</span> : phase === 'after' ? <span className="muted" data-week-phase="history" style={{ textTransform: 'none', letterSpacing: 0 }}> · terminée (historique)</span> : null}</h3><span className="small muted" data-week-count>{done}/{all.length} réalisée{all.length > 1 ? 's' : ''}{exDone ? <span data-week-extra> · +{exDone} suppl.</span> : null}</span></div>
      <div className="week7" role="list" aria-label="Aperçu de la semaine">
        {days.map((list, i) => {
          const d = addDays(monday, i);
          const xs = exOn(d);
          const label = `${DOW_LONG[i]} ${formatShort(d)} : ${list.length ? list.map((x) => `${x.s.name}, ${STATUS_TXT[x.status].toLowerCase()}`).join(' ; ') : 'jour de repos'}${xs.length ? ` ; ${xs.map((l) => `${l.plannedSnapshot.name}, supplémentaire`).join(' ; ')}` : ''}`;
          return (
            <button key={d} role="listitem" data-day={d} data-sessions={list.length} data-extras={xs.length} aria-label={label} className={`d7${d === today ? ' today' : ''}${list.length || xs.length ? '' : ' rest'}`}
              onClick={() => {
                if (!list.length && !xs.length) { toast(`${DOW_LONG[i]} : jour de repos`); return; }
                if (list.length === 1 && !xs.length) go({ name: 'session', sessionId: list[0].s.id });
                else if (!list.length && xs.length === 1) go({ name: xs[0].status === 'in_progress' && !xs[0].post ? 'workout' : 'logView', logId: xs[0].id });
                else { chooser = { date: d, list, extras: xs }; chooserSet?.(chooser); }
              }}>
              <span className="l">{DOW[i]}</span><span className="n">{Number(d.slice(8))}</span>
              <span className="dots">{list.length || xs.length ? <>{list.map((x) => <StatusDot key={x.s.id} st={x.status} />)}{xs.map((l) => <span key={l.id} aria-hidden="true" className="dot-extra" data-status="extra">+</span>)}</> : <span className="rest-dash" />}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RestrictionPill({ sessions, today }: { sessions: Session[]; today: string }) {
  const act = activeRestrictions(today);
  if (!act.length) return null;
  const n = sessions.flatMap((s) => s.blocks.flatMap((b) => b.exercises)).filter((e) => restrictionWarnings({ name: e.name, category: e.category }, today).length).length;
  return (
    <button className="chip free yellow mt8" style={{ minHeight: 36, padding: '6px 12px' }} data-restriction-pill onClick={() => (sessions.length === 1 ? go({ name: 'session', sessionId: sessions[0].id }) : (setCareTab('restrictions'), openWellness('care', today)))}>
      <Icon name="warn" size={14} /> {act.length} restriction{act.length > 1 ? 's' : ''} active{act.length > 1 ? 's' : ''}{n ? ` · ${n} exercice${n > 1 ? 's' : ''} concerné${n > 1 ? 's' : ''}` : ''} ›
    </button>
  );
}

function PlanCard({ c, progId, today, within }: { c: ProgramContent; progId: string; today: string; within: 'before' | 'during' | 'after' }) {
  const todays = sessionsByDay(c, progId, mondayOf(today), today)[isoDow(today) - 1];
  const extras = extrasOn(today);
  const add = <AddWorkoutButton date={today} className="small bold add-btn" label="Ajouter" />;
  const extraList = <TodayExtrasLine extras={extras} today={today} />;
  const upcoming = allWeeks(c).flatMap((w) => w.sessions.map((s) => ({ ...s, date: s.date || (s.day ? addDays(weekStart(c, w.number), s.day - 1) : undefined) })))
    .filter((s) => s.date && s.date > today && statusOf(s.id, progId) === 'upcoming').sort((a, b) => a.date!.localeCompare(b.date!))[0];
  const action = (x: DaySession, small = false) => isDone(x.status) || x.status === 'skipped'
    ? <button className={`btn${small ? ' sm' : ''}`} onClick={() => go({ name: 'logView', logId: logFor(x.s.id, progId)!.id })}>Résumé</button>
    : <button className={`btn primary${small ? ' sm' : ''}`} aria-label={x.status === 'in_progress' ? 'Reprendre l’entraînement' : 'Commencer l’entraînement'} onClick={() => startWorkout(x.s.id)}><Icon name="play" /> {x.status === 'in_progress' ? 'Reprendre' : 'Commencer'}</button>;
  if (!todays.length) {
    return (
      <div className="card tight" data-plan="rest">
        <div className="row between"><span className="muted small bold">À faire aujourd’hui</span><span className="row" style={{ gap: 8 }}>{within === 'before' ? <span className="chip">Programme à venir</span> : within === 'after' ? <span className="chip">Programme terminé</span> : null}{add}</span></div>
        <h2 className="mt8" style={{ fontSize: 20 }}>{within === 'before' ? `Le programme débute le ${formatDayShort(c.startDate)}` : within === 'after' ? 'Programme terminé' : 'Jour de repos'}</h2>
        {upcoming && (
          <div className="mt8" data-next-session>
            <button className="small" style={{ textAlign: 'left', color: 'var(--ink-2)', display: 'block' }} onClick={() => go({ name: 'session', sessionId: upcoming.id })}>Prochaine séance : <b>{upcoming.name}</b>, prévue le {formatDayShort(upcoming.date!)} ›</button>
            <div className="row mt8" style={{ gap: 8 }}>
              <button className="btn sm ghost" style={{ paddingLeft: 0 }} aria-label={`Commencer plus tôt : ${upcoming.name}`} onClick={() => startWorkout(upcoming.id)}><Icon name="play" /> Commencer plus tôt</button>
              <span className="xs muted grow" title="La date prévue est conservée ; la date réelle est enregistrée séparément.">Date prévue conservée ; date réelle notée à part.</span>
            </div>
          </div>
        )}
        <div className="pill-row">{extraList}<RestrictionPill sessions={[]} today={today} /></div>
      </div>
    );
  }
  if (todays.length === 1) {
    const x = todays[0];
    return (
      <div className="card tight" data-plan="session">
        <div className="row between"><span className="muted small bold">À faire aujourd’hui</span><span className="row" style={{ gap: 8 }}><span className={`chip ${x.status}`}>{STATUS_TXT[x.status]}</span>{add}</span></div>
        <h2 className="mt8" style={{ fontSize: 20 }}>{x.s.name}</h2>
        <div className="small muted">{[x.s.estimatedDurationMin && `${x.s.estimatedDurationMin} min`, x.s.targetRPE && `RPE cible ${x.s.targetRPE}`, x.s.type !== x.s.name && x.s.type].filter(Boolean).join(' · ') || 'Séance prévue'}</div>
        <div className="pill-row">{extraList}<RestrictionPill sessions={[x.s]} today={today} /></div>
        <div className="row mt12" style={{ gap: 8 }}>
          <div className="grow" style={{ display: 'grid' }}>{action(x)}</div>
          <button className="btn" onClick={() => go({ name: 'session', sessionId: x.s.id })}>Détail</button>
        </div>
      </div>
    );
  }
  return (
    <div className="card tight" data-plan="multi">
      <div className="row between"><span className="muted small bold">À faire aujourd’hui · {todays.length} séances</span><span className="row" style={{ gap: 8 }}><span className="small muted">{todays.filter((x) => isDone(x.status)).length}/{todays.length}</span>{add}</span></div>
      {todays.map((x) => (
        <div key={x.s.id} className="list-item" data-plan-session={x.s.id}>
          <button className="grow" style={{ textAlign: 'left' }} onClick={() => go({ name: 'session', sessionId: x.s.id })}><b>{x.s.name}</b><div className="xs muted">{[x.s.estimatedDurationMin && `${x.s.estimatedDurationMin} min`, x.s.targetRPE && `RPE cible ${x.s.targetRPE}`].filter(Boolean).join(' · ')} · <span className={`chip ${x.status}`} style={{ padding: '1px 7px' }}>{STATUS_TXT[x.status]}</span></div></button>
          {action(x, true)}
        </div>
      ))}
      <div className="pill-row">{extraList}<RestrictionPill sessions={todays.map((x) => x.s)} today={today} /></div>
    </div>
  );
}

/** Une seule ligne compacte pour les supplémentaires du jour (préserve le premier écran). */
function TodayExtrasLine({ extras, today }: { extras: SessionLog[]; today: string }) {
  if (!extras.length) return null;
  const open = () => { if (extras.length === 1) { const l = extras[0]; go({ name: l.status === 'in_progress' && !l.post ? 'workout' : 'logView', logId: l.id }); } else { chooser = { date: today, list: [], extras }; chooserSet?.(chooser); } };
  const first = extras[0];
  const txt = extras.length === 1
    ? `${first.plannedSnapshot.name}${typeof first.post?.durationMin === 'number' ? ` · ${first.post.durationMin} min` : ''}${first.status === 'in_progress' && !first.post ? ' · en cours' : ''}`
    : extras.map((l) => l.plannedSnapshot.name).join(', ');
  return (
    <button className="extra-pill" data-today-extras={extras.length} onClick={open} aria-label={`${extras.length} entraînement${extras.length > 1 ? 's' : ''} supplémentaire${extras.length > 1 ? 's' : ''} aujourd’hui : ${extras.map((l) => l.plannedSnapshot.name).join(', ')}`}>
      <span className="dot-extra" aria-hidden="true">+</span>
      <span className="ellipsis">{extras.length === 1 && !activeRestrictions(today).length ? txt : `${extras.length} suppl.`}</span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

/** Sans programme actif : ajout d'entraînements supplémentaires toujours possible. */
function NoProgramPlan({ today }: { today: string }) {
  const extras = extrasOn(today);
  return (
    <div className="card tight mb12" data-plan="none">
      <div className="row between"><span className="muted small bold">À faire aujourd’hui</span><AddWorkoutButton date={today} className="small bold add-btn" label="Ajouter" /></div>
      {extras.length ? <div className="mt8">{extras.map((l) => <ExtraRowItem key={l.id} l={l} />)}</div> : <p className="small muted mt8">Aucun programme actif. Vous pouvez enregistrer un entraînement libre.</p>}
    </div>
  );
}

function CheckinCards({ today }: { today: string }) {
  const cp = checkinProgress(today);
  const st = (n: number, t: number) => (n === 0 ? ['Non renseigné', 'none'] : n >= t ? ['Complété', 'done'] : [`Partiel · ${n}/${t}`, 'partial']);
  const [m, mk] = st(cp.morning, cp.morningTotal), [e, ek] = st(cp.evening, cp.eveningTotal);
  return (
    <div className="section tsec" data-today-section="checkins">
      <div className="section-title"><h3>Check-ins</h3><span className="xs muted">facultatifs</span></div>
      <div className="grid2">
        <button className="card tight ci" data-checkin="morning" data-state={mk} onClick={() => openCheckin('morning', today)}><span className="bold">Matin</span><span className={`ci-st ${mk}`}>{m}</span></button>
        <button className="card tight ci" data-checkin="evening" data-state={ek} onClick={() => openCheckin('evening', today)}><span className="bold">Soir</span><span className={`ci-st ${ek}`}>{e}</span></button>
      </div>
    </div>
  );
}

function TodayRestrictions({ today }: { today: string }) {
  if (!activeRestrictions(today).length) return null;
  return (
    <div className="section tsec" data-today-section="restrictions">
      <div className="section-title"><h3>Restrictions actives</h3><button className="small bold" style={{ color: 'var(--sage-d)' }} onClick={() => { setCareTab('restrictions'); openWellness('care', today); }}>Détails ›</button></div>
      <RestrictionsBanner date={today} compact />
    </div>
  );
}

/** Readiness compact (bas de l'écran) + signaux de vigilance, sans répétition. */
function ReadinessBottom({ today }: { today: string }) {
  useReadinessSync();
  const r = computeReadiness(today);
  return (
    <>
      <div className="section tsec" data-today-section="readiness">
        <div className="section-title"><h3>Readiness</h3></div>
        <button className="card tight" data-readiness-row style={{ width: '100%', textAlign: 'left' }} onClick={() => openInsights('readiness', today)}>
          <div className="row" style={{ gap: 12 }}>
            <Gauge score={r.score} category={r.category} size={46} approx={r.confidence === 'low'} />
            <div className="grow">
              <div className="bold">{r.score === null ? 'Non calculable' : CATEGORY_LABEL[r.category]}</div>
              <div className="xs muted">{r.score === null ? `Couverture ${r.coverage} % (minimum ${MIN_COVERAGE} %)` : `${CONFIDENCE_LABEL[r.confidence]} · données ${r.coverage} %${r.confidence === 'low' ? ' · peu fiable' : ''}`}</div>
            </div>
            <span className="small bold" style={{ color: 'var(--sage-d)' }}>Détail ›</span>
          </div>
          <div className="xs muted mt8">Aide à la décision, pas une autorisation médicale.</div>
        </button>
      </div>
      {r.signals.length > 0 && (
        <div className="section tsec" data-today-section="signals">
          <div className="section-title"><h3>Signaux de vigilance</h3></div>
          <div className="card tight">
            {r.signals.slice(0, 3).map((x) => <div key={x} className="xs mb8" style={{ color: r.consult ? 'var(--red)' : '#8C6A16' }}>• {x}</div>)}
            {r.consult && <div className="xs bold" style={{ color: 'var(--red)' }}>Douleur importante ou symptôme inhabituel : envisagez de consulter un professionnel de santé.</div>}
          </div>
        </div>
      )}
    </>
  );
}

export function TodayScreen() {
  const data = useData();
  const prog = activeProgram();
  const ver = activeContent();
  const today = useToday();
  const inProgress = data.logs.filter((l) => l.status === 'in_progress').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  const header = (
    <div className="topbar compact">
      <div><div className="eyebrow">{formatLong(today)}</div><h1>Aujourd’hui</h1></div>
      <div className="row" style={{ gap: 8 }}>
        <button className="icon-btn" onClick={() => go({ name: 'settings' })} aria-label="Réglages et données"><Icon name="gear" /></button>
      </div>
    </div>
  );
  const banners = (
    <>
      {storageMode === 'memory' && <div className="mb12"><Banner kind="err">Stockage persistant indisponible dans ce navigateur : les données seront perdues à la fermeture. Ouvrez l’application depuis son adresse installée (Safari → Partager → Sur l’écran d’accueil).</Banner></div>}
      {hasDemoData() && (
        <div className="demo-line mb12" role="note"><Icon name="warn" size={14} /> <b>Démo fictive</b><span className="grow" />
          <button className="bold" style={{ textDecoration: 'underline' }} onClick={async () => { if (await confirmDialog('Supprimer la démo ?', 'Les données fictives seront supprimées. Vos propres données sont conservées.', { ok: 'Supprimer', danger: true })) { await deleteDemoData(); toast('Démo supprimée'); } }}>Supprimer</button>
        </div>
      )}
    </>
  );
  const secondary = (
    <>
      <div className="section tsec" data-today-section="intake"><HydrationCard date={today} live /><SupplementsCard date={today} live /></div>
      <TodayRestrictions today={today} />
      <RehabSection date={today} restrictions={false} />
      <ActiveSymptomsSection date={today} onLocate={() => openWellness('body', today)} />
      <FavoritesSection date={today} compact />
      <ReadinessBottom today={today} />
    </>
  );

  if (!prog || !ver) return <div className="screen today">{header}{banners}<NoProgramPlan today={today} /><Onboarding /><CheckinCards today={today} /><WeighInReminder today={today} /><TodayNutritionLine today={today} /><TodayPrepCard today={today} />{secondary}<DayChooser /></div>;

  const c = ver.content;
  const n = currentWeekNumber(c, today);
  const weeks = allWeeks(c);
  const within = isWithinProgram(c, today);
  const isSunday = isoDow(today) === 7;

  return (
    <div className="screen today">
      {header}
      {banners}
      {inProgress && (
        <button className="card tight block mb12" style={{ width: '100%', textAlign: 'left', border: '2px solid var(--yellow)' }} onClick={() => go({ name: 'workout', logId: inProgress.id })}>
          <div className="row between"><span className="chip in_progress">Séance en cours</span><Icon name="chev" size={18} /></div>
          <div className="bold mt8">{inProgress.plannedSnapshot.name}</div>
          <div className="xs muted">Commencée le {formatDayShort(inProgress.startedAt.slice(0, 10))}. Toucher pour reprendre — vos données sont sauvegardées.</div>
        </button>
      )}
      <PlanCard c={c} progId={prog.id} today={today} within={within} />
      <WeekPreview c={c} progId={prog.id} today={today} n={n} total={weeks.length} />
      {(isSunday || within === 'after') && (
        <button className="card tight soft mt8" style={{ width: '100%', textAlign: 'left' }} onClick={() => setTab('coaching')}>
          <div className="row"><Icon name="coach" size={22} /><div className="grow small"><b>Bilan hebdomadaire prêt</b> · répondez aux questions et exportez-le</div><Icon name="chev" size={16} /></div>
        </button>
      )}
      <CheckinCards today={today} /><WeighInReminder today={today} />
      <TodayNutritionLine today={today} />
      <TodayPrepCard today={today} />
      {secondary}
      <DayChooser />
    </div>
  );
}
