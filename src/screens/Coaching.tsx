import { useEffect, useState } from 'react';
import { Banner, BarChart, Icon, TextField, ToggleChips, useData, toast } from '../ui/kit';
import { go, setTab } from '../nav';
import { getState, put } from '../db';
import { formatDayShort, formatPace, formatShort, isoDow, todayISO, addDays, mondayOf } from '../logic/dates';
import { activeContent, activeProgram, allWeeks, currentWeekNumber, weekStart } from '../logic/program';
import { calendarWeekMetrics, previousCalendarWeeks, previousWeeks, weekMetrics } from '../logic/review';
import { DEFAULT_EXPORT, modulesBlock } from '../logic/export';
import type { Num, WeekMetrics } from '../logic/review';
import { computeIndicator } from '../logic/recovery';
import { CATEGORY_LABEL, readinessOn } from '../logic/readiness';
import { generateQuestions } from '../logic/questions';
import type { WeeklyReviewRecord } from '../types';
import { STATUS_LABELS } from '../types';
import { Onboarding } from './Today';
import { ExtraRowItem } from './Extra';
import { openNutrition } from './Nutrition';
import { hydrationReportJSON, supplementsReportJSON } from '../logic/intakeReport';
import { fmtMl } from '../logic/intake';

/** V1.2.0 — Import du menu hebdomadaire (hybrid2027.nutritionPlan) : disponible avec ou sans programme d'entraînement. */
function NutritionCoachingCard() {
  const data = useData();
  return (
    <div className="section" data-coaching-nutrition>
      <div className="section-title"><h3>Nutrition</h3>{data.nutritionPlans.length > 0 && <button className="small bold" style={{ color: 'var(--sage-d)' }} onClick={() => openNutrition('menus')}>Mes menus ›</button>}</div>
      <button className="btn block" style={{ minHeight: 56 }} onClick={() => go({ name: 'importNutrition' })}><Icon name="bowl" /> IMPORTER MON MENU DE LA SEMAINE</button>
      <p className="xs muted mt8">Menu préparé par votre coach IA (format hybrid2027.nutritionPlan). Il est vérifié et présenté avant tout enregistrement.</p>
    </div>
  );
}

/** V1.2.6 : eau et prises notées dans la semaine (absente si rien n'est noté). Aucun score, aucune cible. */
function IntakeWeek({ m }: { m: WeekMetrics }) {
  const h = hydrationReportJSON(m.start, m.end, todayISO()).summary;
  const n = supplementsReportJSON(m.start, m.end, todayISO()).days.reduce((a, d) => a + d.confirmed.length, 0);
  if (!h.daysDocumented && !n) return null;
  return (
    <div className="section" data-coaching-intake>
      <div className="section-title"><h3>Hydratation et suppléments</h3></div>
      <div className="card tight small">
        {h.averageMlDocumentedDays !== null && <p data-intake-water>Eau : {fmtMl(h.averageMlDocumentedDays)} en moyenne sur {h.daysDocumented} journée{h.daysDocumented > 1 ? 's' : ''} documentée{h.daysDocumented > 1 ? 's' : ''}.</p>}
        {n > 0 && <p data-intake-supps>Suppléments : {n} prise{n > 1 ? 's' : ''} confirmée{n > 1 ? 's' : ''}.</p>}
        <p className="xs muted mt4">Inclus dans le bilan. Vous pouvez les exclure au moment de l’export.</p>
      </div>
    </div>
  );
}

export const fmt = (v: Num | undefined, unit = '', d = 1) => (v === null || v === undefined ? <span className="muted small">non renseigné</span> : <>{Number.isInteger(v) ? v : v.toFixed(d)}{unit && <small>{unit}</small>}</>);

/** Semaine proposée par défaut : la semaine courante le dimanche, sinon la précédente si elle existe. */
export function defaultReviewWeek(c: ReturnType<typeof activeContent>): number {
  if (!c) return 1;
  const t = todayISO();
  const cur = currentWeekNumber(c.content, t);
  const start = weekStart(c.content, cur);
  if (isoDow(t) === 7 || t > addDays(start, 6)) return cur;
  return allWeeks(c.content).some((w) => w.number === cur - 1) && t >= start ? cur - 1 : cur;
}

/** Récupère ou crée (et persiste si la semaine est terminée) l'enregistrement de bilan. */
export function ensureReview(programId: string, n: number, m: WeekMetrics, prev: WeekMetrics[], persist: boolean): WeeklyReviewRecord {
  const id = `${programId}:w${n}`;
  const existing = getState().reviews.find((r) => r.id === id);
  const ind = computeIndicator(getState().settings.rules, m.end < todayISO() ? m.end : todayISO());
  if (existing) {
    // Tant qu'aucune réponse n'a été donnée, les questions suivent les données (ex. séance saisie après la génération)
    if (!Object.keys(existing.answers).length && !existing.exportedAt) {
      const q = generateQuestions(m, prev, ind);
      if (JSON.stringify(q) !== JSON.stringify(existing.questions)) {
        const upd = { ...existing, questions: q, generatedAt: new Date().toISOString() };
        void put('reviews', upd);
        return upd;
      }
    }
    return existing;
  }
  const rec: WeeklyReviewRecord = { id, programId, weekNumber: n, generatedAt: new Date().toISOString(), questions: generateQuestions(m, prev, ind), answers: {}, isDemo: getState().programs.find((p) => p.id === programId)?.isDemo };
  if (persist) void put('reviews', rec);
  return rec;
}

export function weekTotalsText(m: WeekMetrics): string {
  const t = m.totals;
  const p = `${t.realizedProgrammed}/${m.planned} séance${m.planned > 1 ? 's' : ''} programmée${m.planned > 1 ? 's' : ''} réalisée${t.realizedProgrammed > 1 ? 's' : ''}`;
  const e = t.realizedExtra ? ` · +${t.realizedExtra} séance${t.realizedExtra > 1 ? 's' : ''} supplémentaire${t.realizedExtra > 1 ? 's' : ''}` : '';
  return `${p}${e} · ${t.realizedTotal} entraînement${t.realizedTotal > 1 ? 's' : ''} réalisé${t.realizedTotal > 1 ? 's' : ''} au total`;
}

export function CoachingScreen() {
  const data = useData();
  const prog = activeProgram();
  const ver = activeContent();
  const [week, setWeek] = useState<number>(() => defaultReviewWeek(ver));
  const header = <div className="topbar"><div><div className="eyebrow">Bilan hebdomadaire</div><h1>Coaching</h1></div></div>;
  if (!prog || !ver) return <div className="screen">{header}<CalendarReview /><Onboarding /><NutritionCoachingCard /></div>;
  const c = ver.content;
  const weeks = allWeeks(c);
  const n = weeks.some((w) => w.number === week) ? week : weeks[0].number;
  const m = weekMetrics(c, prog.id, n);
  const prev = previousWeeks(c, prog.id, n, 3);
  const ended = todayISO() >= m.end; // dimanche atteint
  const review = ensureReview(prog.id, n, m, prev, ended);
  const ind = computeIndicator(data.settings.rules, m.end < todayISO() ? m.end : todayISO());

  return (
    <div className="screen">
      {header}
      <div className="card tight">
        <div className="row between">
          <button className="icon-btn plain" disabled={n <= weeks[0].number} onClick={() => setWeek(n - 1)} aria-label="Semaine précédente"><Icon name="back" /></button>
          <div className="center"><div className="bold">Semaine {n} / {weeks.length}</div><div className="small muted">{formatShort(m.start)} → {formatShort(m.end)}{m.isDeload ? ' · semaine allégée' : ''}</div></div>
          <button className="icon-btn plain" disabled={n >= weeks[weeks.length - 1].number} onClick={() => setWeek(n + 1)} aria-label="Semaine suivante"><span style={{ transform: 'rotate(180deg)', display: 'grid' }}><Icon name="back" /></span></button>
        </div>
      </div>
      {!ended && <div className="mt12"><Banner>Bilan provisoire : il est généré automatiquement à partir du dimanche {formatDayShort(m.end)}, à l’ouverture de l’application.</Banner></div>}

      <div className="section">
        <div className="section-title"><h3>Séances</h3></div>
        <div className="card">
          <div className="grid3">
            <div className="stat"><div className="v">{m.completed}<small>/{m.planned}</small></div><div className="l">Complétées</div></div>
            <div className="stat"><div className="v">{m.modified}</div><div className="l">Modifiées</div></div>
            <div className="stat"><div className="v">{m.skipped + m.missed}</div><div className="l">Sautées / non faites</div></div>
          </div>
          <div className="divider" />
          <table className="t"><thead><tr><th>Séance</th><th>Statut</th><th>RPE prévu → réel</th></tr></thead><tbody>
            {m.sessions.map((s) => (
              <tr key={s.sessionId}><td>{s.name}<div className="xs muted">{s.plannedDate ? formatDayShort(s.plannedDate) : ''}</div></td>
                <td><span className={`chip ${s.status}`}>{s.status === 'missed' ? 'Non réalisé' : STATUS_LABELS[s.status]}</span></td>
                <td className="num">{s.targetRPE ?? '—'} → <b style={{ color: s.actualRPE !== null && s.targetRPE !== null && s.actualRPE - s.targetRPE >= 1 ? 'var(--red)' : undefined }}>{s.actualRPE ?? '—'}</b></td></tr>
            ))}
          </tbody></table>
          <div className="divider" />
          <p className="small" data-week-totals>{weekTotalsText(m)}</p>
          <p className="xs muted">Adhérence au programme : {m.totals.adherencePct !== null ? `${m.totals.adherencePct} %` : '—'} (séances programmées uniquement ; les supplémentaires n’entrent ni au numérateur ni au dénominateur).</p>
          {m.extra.rows.length > 0 && (
            <div className="mt8" data-coaching-extras>
              <div className="bold small mb8">Entraînements supplémentaires</div>
              {m.extra.rows.map((r) => <ExtraRowItem key={r.logId} l={r.log} showDate />)}
            </div>
          )}
        </div>
      </div>

      <div className="section">
        <div className="section-title"><h3>Charge d’entraînement</h3></div>
        <div className="card grid2">
          <div className="stat"><div className="v">{fmt(m.totals.tonnageKg, ' kg', 0)}</div><div className="l">Volume soulevé</div></div>
          <div className="stat" data-total-duration><div className="v">{fmt(m.totals.durationMin, ' min', 0)}</div><div className="l">Durée réelle · {m.totals.durationKnown}/{m.totals.finished} séance(s) renseignée(s)</div></div>
          <div className="stat"><div className="v">{fmt(m.totals.runKm, ' km', 2)}</div><div className="l">Course</div></div>
          <div className="stat"><div className="v">{m.totals.setsDone}</div><div className="l">Séries réalisées</div></div>
          <div className="stat" data-total-load><div className="v">{fmt(m.totals.load, '', 0)}</div><div className="l">Charge (durée × RPE) · {m.totals.loadKnown}/{m.totals.finished} calculable(s)</div></div>
          <div className="stat"><div className="v">{fmt(m.avgTargetRPE)} → {fmt(m.avgActualRPE)}</div><div className="l">RPE moyen prévu → réel</div></div>
          <div className="stat"><div className="v">{m.runPaceSecKm ? formatPace(m.runPaceSecKm) : fmt(null)}</div><div className="l">Allure moyenne</div></div>
        </div>
        <p className="xs muted mt8">Toutes séances réalisées de la semaine, programmées et supplémentaires, sans double comptage. Une durée ou un RPE non renseignés ne sont jamais estimés.</p>
      </div>

      <div className="section">
        <div className="section-title"><h3>Wellness de la semaine</h3></div>
        <div className="card">
          {(() => { const d = m.end < todayISO() ? m.end : todayISO(); const ro = readinessOn(d); const sc = ro?.snapshot.score ?? null; return (
            <div className="row"><span className="bold">Readiness au {formatShort(d)} : {sc === null ? 'non calculable' : `${sc}/100`}</span><span className="muted small">&nbsp;· {CATEGORY_LABEL[ro?.snapshot.category || 'na']}</span></div>); })()}
          <p className="small muted mt8">Signaux de vigilance : {ind.level === 'red' || ind.level === 'yellow' ? ind.reasons.join(' ') : 'aucun.'}</p>
          <div className="grid2 mt12">
            <div className="stat"><div className="v">{fmt(m.energyBefore)} → {fmt(m.energyAfter)}</div><div className="l">Énergie avant → après (/5)</div></div>
            <div className="stat"><div className="v">{fmt(m.sleepQuality)}</div><div className="l">Qualité du sommeil (/5)</div></div>
            <div className="stat"><div className="v">{fmt(m.stress)}</div><div className="l">Stress (/5)</div></div>
            <div className="stat"><div className="v">{fmt(m.mentalLoad)}</div><div className="l">Charge mentale (/5)</div></div>
            <div className="stat"><div className="v">{fmt(m.muscleRecovery)}</div><div className="l">Récup. musculaire (/5)</div></div>
            <div className="stat"><div className="v">{fmt(m.enjoyment)}</div><div className="l">Plaisir à l’entraînement (/5)</div></div>
            <div className="stat"><div className="v">{fmt(m.hrv, ' ms', 0)}</div><div className="l">HRV (réf. {m.baselineHRV ?? '—'})</div></div>
            <div className="stat"><div className="v">{fmt(m.restingHR, ' bpm', 0)}</div><div className="l">FC repos (réf. {m.baselineRestingHR ?? '—'})</div></div>
            <div className="stat"><div className="v">{m.recoveryDays}<small>/7</small></div><div className="l">Jours de suivi</div></div>
          </div>
          {m.pains.length > 0 && <><div className="divider" /><div className="bold small mb8">Douleurs</div>{m.pains.map((p, i) => <p key={i} className="small">• {formatShort(p.date)} — {p.location || p.source} : <b>{p.intensity}/10</b>{p.comment ? ` (${p.comment})` : ''}</p>)}</>}
        </div>
      </div>

      {(m.lifts.length > 0) && (
        <div className="section">
          <div className="section-title"><h3>Progression des charges</h3></div>
          <div className="card"><table className="t"><thead><tr><th>Exercice</th><th>Top série</th><th>1RM est.</th><th>Δ</th></tr></thead><tbody>
            {m.lifts.slice(0, 8).map((l) => <tr key={l.name}><td>{l.name}</td><td>{l.topSet}</td><td>{l.bestE1RM}</td><td style={{ color: l.delta && l.delta > 0 ? 'var(--green)' : l.delta && l.delta < 0 ? 'var(--red)' : undefined }}>{l.delta === null ? 'nouveau' : `${l.delta > 0 ? '+' : ''}${l.delta}`}</td></tr>)}
          </tbody></table></div>
        </div>
      )}

      {prev.length > 0 && (
        <div className="section">
          <div className="section-title"><h3>Comparaison</h3></div>
          <div className="card">
            <div className="small muted">Séances réalisées</div>
            <BarChart data={[...prev].reverse().concat([m]).map((w) => ({ x: `S${w.weekNumber}`, y: w.completed + w.modified }))} height={100} />
            <div className="small muted mt8">Volume soulevé (kg)</div>
            <BarChart data={[...prev].reverse().concat([m]).map((w) => ({ x: `S${w.weekNumber}`, y: w.tonnageKg }))} height={100} color="var(--ink-2)" />
            <div className="small muted mt8">Énergie avant séance (/5)</div>
            <BarChart data={[...prev].reverse().concat([m]).map((w) => ({ x: `S${w.weekNumber}`, y: w.energyBefore }))} height={90} color="var(--green)" />
            <p className="xs muted">Un trait gris signale une donnée manquante (différente de zéro).</p>
          </div>
        </div>
      )}

      {m.comments.length > 0 && (
        <div className="section">
          <div className="section-title"><h3>Commentaires</h3></div>
          <div className="card tight">{m.comments.map((x, i) => <p key={i} className="small" style={{ padding: '4px 0' }}>• {x}</p>)}</div>
        </div>
      )}

      <IntakeWeek m={m} />

      <ReviewQuestions review={review} persist={ended} />

      <div className="stack mt24">
        <button className="btn primary block" style={{ minHeight: 60 }} onClick={() => { void put('reviews', getState().reviews.find((r) => r.id === review.id) || review); go({ name: 'export', weekNumber: n }); }}><Icon name="share" /> EXPORTER MON BILAN POUR MON COACH IA</button>
        <button className="btn sage block" style={{ minHeight: 60 }} onClick={() => go({ name: 'importAdjust' })}><Icon name="upload" /> IMPORTER MA PROGRAMMATION AJUSTÉE</button>
      </div>
      <NutritionCoachingCard />
    </div>
  );
}

function ReviewQuestions({ review, persist }: { review: WeeklyReviewRecord; persist: boolean }) {
  const [r, setR] = useState<WeeklyReviewRecord>(review);
  useEffect(() => { setR(review); }, [review.id, review.generatedAt]);
  const save = (next: WeeklyReviewRecord) => { setR(next); void put('reviews', next); };
  void persist;
  return (
    <div className="section">
      <div className="section-title"><h3>Questions de la semaine ({r.questions.length})</h3>
        <button className="small" style={{ color: 'var(--sage-d)', fontWeight: 600 }} onClick={() => {
          const prog = activeProgram(); const ver = activeContent();
          let m: WeekMetrics, prev: WeekMetrics[];
          if (r.weekStart) { m = calendarWeekMetrics(r.weekStart); prev = previousCalendarWeeks(r.weekStart, 3); }
          else { if (!prog || !ver) return; m = weekMetrics(ver.content, prog.id, r.weekNumber); prev = previousWeeks(ver.content, prog.id, r.weekNumber, 3); }
          const q = generateQuestions(m, prev, computeIndicator(getState().settings.rules, m.end < todayISO() ? m.end : todayISO()));
          save({ ...r, questions: q, generatedAt: new Date().toISOString() }); toast('Questions recalculées');
        }}>Recalculer</button>
      </div>
      <div className="stack">
        {r.questions.map((q, i) => (
          <div key={q.id} className="card">
            <div className="xs muted">Question {i + 1} · {q.why}</div>
            <div className="bold mt8">{q.text}</div>
            {q.options && <div className="mt12"><ToggleChips multi={false} options={q.options} value={[r.answers[q.id]?.split(' — ')[0] || '']} onChange={(v) => { const detail = (r.answers[q.id] || '').split(' — ')[1]; save({ ...r, answers: { ...r.answers, [q.id]: [v[0], detail].filter(Boolean).join(' — ') } }); }} /></div>}
            <input className="mt12" placeholder="Précision (facultatif)" value={(r.answers[q.id] || '').split(' — ')[1] || (q.options?.includes(r.answers[q.id] || '') ? '' : r.answers[q.id] || '')}
              onChange={(e: any) => { const base = (r.answers[q.id] || '').split(' — ')[0]; const opt = q.options?.includes(base) ? base : ''; save({ ...r, answers: { ...r.answers, [q.id]: [opt, e.target.value].filter(Boolean).join(' — ') } }); }} />
          </div>
        ))}
        <div className="card">
          <TextField label="Contraintes de la semaine prochaine" multiline value={r.constraintsNextWeek} onChange={(v) => save({ ...r, constraintsNextWeek: v })} placeholder="Voyage mercredi, pas d’accès au sled, moins de temps…" />
          <TextField label="Modifications déjà effectuées (facultatif)" multiline value={r.modificationsNote} onChange={(v) => save({ ...r, modificationsNote: v })} placeholder="ex. séance de jeudi raccourcie à 40 min" />
        </div>
      </div>
      <p className="xs muted mt8">Questions générées par des règles transparentes (aucune IA, aucune donnée transmise). Maximum 4.</p>
    </div>
  );
}

/* ------------------------------ Bilan 1.9 : semaine civile sans programme ------------------------------ */

/** Semaine proposée sans programme : la semaine courante le dimanche, sinon la précédente si elle contient des données. */
export function defaultCalendarWeek(): string {
  const t = todayISO(); const mon = mondayOf(t);
  if (isoDow(t) === 7) return mon;
  const prev = addDays(mon, -7); const md = modulesBlock(calendarWeekMetrics(prev), DEFAULT_EXPORT);
  return [md.training, md.wellness, md.nutrition, md.nutrition.hydration, md.nutrition.supplements].some((x) => x.status === 'data') ? prev : mon;
}

/** Récupère ou crée l'enregistrement de bilan d'une semaine civile (persisté si la semaine est terminée). */
export function ensureCalendarReview(monday: string, m: WeekMetrics, prev: WeekMetrics[], persist: boolean): WeeklyReviewRecord {
  const id = `calendar:${monday}`;
  const existing = getState().reviews.find((r) => r.id === id);
  const ind = computeIndicator(getState().settings.rules, m.end < todayISO() ? m.end : todayISO());
  if (existing) {
    if (!Object.keys(existing.answers).length && !existing.exportedAt) {
      const q = generateQuestions(m, prev, ind);
      if (JSON.stringify(q) !== JSON.stringify(existing.questions)) { const upd = { ...existing, questions: q, generatedAt: new Date().toISOString() }; void put('reviews', upd); return upd; }
    }
    return existing;
  }
  const rec: WeeklyReviewRecord = { id, programId: '', weekNumber: 0, weekStart: monday, generatedAt: new Date().toISOString(), questions: generateQuestions(m, prev, ind), answers: {} };
  if (persist) void put('reviews', rec);
  return rec;
}

const MOD_FR: Record<string, string> = { data: 'Données présentes', noData: 'Aucune donnée', excluded: 'Exclu' };

function CalendarReview() {
  useData();
  const [monday, setMonday] = useState<string>(() => defaultCalendarWeek());
  const m = calendarWeekMetrics(monday);
  const prev = previousCalendarWeeks(monday, 3);
  const ended = todayISO() >= m.end;
  const review = ensureCalendarReview(monday, m, prev, ended);
  const md = modulesBlock(m, DEFAULT_EXPORT);
  const thisMonday = mondayOf(todayISO());
  return (
    <div data-calendar-review={monday}>
      <div className="card tight">
        <div className="row between">
          <button className="icon-btn plain" onClick={() => setMonday(addDays(monday, -7))} aria-label="Semaine précédente"><Icon name="back" /></button>
          <div className="center"><div className="bold">Semaine du {formatShort(m.start)}</div><div className="small muted">{formatShort(m.start)} → {formatShort(m.end)} · sans programme</div></div>
          <button className="icon-btn plain" disabled={monday >= thisMonday} onClick={() => setMonday(addDays(monday, 7))} aria-label="Semaine suivante"><span style={{ transform: 'rotate(180deg)', display: 'grid' }}><Icon name="back" /></span></button>
        </div>
      </div>
      {!ended && <div className="mt12"><Banner>Bilan provisoire : la semaine se termine le dimanche {formatDayShort(m.end)}. Vous pouvez déjà l’exporter.</Banner></div>}
      <div className="section">
        <div className="section-title"><h3>Ma semaine</h3></div>
        <div className="card" data-modules={`${md.training.status}|${md.wellness.status}|${md.nutrition.status}`}>
          <div className="grid3">
            <div className="stat" data-module="training"><div className="v">{m.extra.count}</div><div className="l">Entraînement{m.extra.count > 1 ? 's' : ''} · {MOD_FR[md.training.status]}</div></div>
            <div className="stat" data-module="wellness"><div className="v">{m.recoveryDays}<small>/7</small></div><div className="l">Jours Wellness · {MOD_FR[md.wellness.status]}</div></div>
            <div className="stat" data-module="nutrition"><div className="v">{md.nutrition.mealsLogged}</div><div className="l">Repas notés · {MOD_FR[md.nutrition.status]}{md.nutrition.status === 'data' && !md.nutrition.menu ? ' (sans menu)' : ''}</div></div>
          </div>
          <p className="xs muted mt8">Aucun programme d’entraînement actif : pas de séances prévues ni d’adhérence (sans objet). Les entraînements libres, le Wellness et la Nutrition sont inclus dans un seul bilan.</p>
          {m.extra.rows.length > 0 && <div className="mt8">{m.extra.rows.map((r) => <ExtraRowItem key={r.logId} l={r.log} showDate />)}</div>}
        </div>
      </div>
      <IntakeWeek m={m} />
      <ReviewQuestions review={review} persist={ended} />
      <div className="stack mt24">
        <button className="btn primary block" style={{ minHeight: 60 }} data-export-calendar onClick={() => { void put('reviews', getState().reviews.find((r) => r.id === review.id) || review); go({ name: 'export', weekNumber: 0, weekStart: monday }); }}><Icon name="share" /> EXPORTER MON BILAN POUR MON COACH IA</button>
      </div>
    </div>
  );
}

/** Raccourci depuis Nutrition vers le bilan hebdomadaire consolidé (P-NI-22, option A). */
export function goToWeeklyReport() { setTab('coaching'); }
