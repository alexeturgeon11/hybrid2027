/**
 * Wellness › Insights (v1.1.4) : Vue d'ensemble, Readiness, Tendances, Récupération, Symptômes, Réhab, Croisées.
 * Lecture seule : aucune nouvelle saisie, aucune modification de la programmation.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Banner, BarChart, Icon, Seg, useData } from '../ui/kit';
import { go } from '../nav';
import { getState } from '../db';
import { addDays, formatDayShort, formatShort, todayISO } from '../logic/dates';
import {
  CATEGORY_LABEL, CONFIDENCE_LABEL, DIMENSIONS, MIN_BASELINE_OBS, MIN_COVERAGE, MIN_DIMENSIONS, MIN_TREND_OBS, READINESS_VERSION,
  computeReadiness, personalRef, readinessOn, restrictionsFor, syncReadinessHistory, type Readiness, type RefKey,
} from '../logic/readiness';
import {
  episodeStat, METRICS, MIN_COMPARE_OBS, MIN_PAIR_WEEKS, MIN_PAIRS, PAIRS, PHASES, cyclePerformance, cycleWellness, dailyPair, dayRow, fr, metric, observations,
  recoveryStats, rehabSymptomSeries, rehabStats, runSymptomWeeks, strengthLabel, symptomStats, trendStat, type MetricKey, type PairId,
} from '../logic/insights';
import { allDefs, CATEGORY_ORDER } from '../logic/wellness';
import { episodeTitle, regionById } from '../logic/body';
import { restrictionPeriod } from './Care';
import { BodyFigure, ZoomSeg } from './BodyMap';
import { openWellness } from './Wellness';
import { CYCLE_PHASE_LABELS, EPISODE_STATUS_LABELS, RECOVERY_CATEGORY_LABELS } from '../types';
import type { ReadinessSnapshot } from '../types';

/* ------------------------------ État ------------------------------ */

export type InsightsTab = 'overview' | 'readiness' | 'trends' | 'recovery' | 'symptoms' | 'rehab' | 'cross';
const TABS: { v: InsightsTab; l: string }[] = [
  { v: 'overview', l: 'Aperçu' }, { v: 'readiness', l: 'Readiness' }, { v: 'trends', l: 'Indicateurs' }, { v: 'recovery', l: 'Récupération' },
  { v: 'symptoms', l: 'Symptômes' }, { v: 'rehab', l: 'Réhab' },
];
type Period = '7' | '28' | '90' | 'custom';
let st = { tab: 'overview' as InsightsTab, period: '28' as Period, from: addDays(todayISO(), -27), to: todayISO(), rDate: todayISO(), pair: 'load_hrv' as PairId };
const ls = new Set<() => void>(); let rev = 0;
const emit = () => { rev++; ls.forEach((l) => l()); };
function useInsights() { useSyncExternalStore((cb) => { ls.add(cb); return () => { ls.delete(cb); }; }, () => rev); return st; }
const set = (p: Partial<typeof st>) => { st = { ...st, ...p }; emit(); };
export function openInsights(tab: InsightsTab = 'overview', date?: string) {
  // Les analyses croisées sont dans Progression (même moteur de calcul : logic/insights.ts).
  if (tab === 'cross') { openCross(); return; }
  set({ tab, rDate: date || todayISO() }); openWellness('insights');
}
let crossOpener: () => void = () => {};
export const registerCrossOpener = (fn: () => void) => { crossOpener = fn; };
const openCross = () => crossOpener();

function range(): { from: string; to: string } {
  const today = todayISO();
  if (st.period === 'custom') return { from: st.from <= st.to ? st.from : st.to, to: (st.to <= today ? st.to : today) };
  return { from: addDays(today, -Number(st.period) + 1), to: today };
}

/** Conserve l'historique Readiness (instantanés versionnés), en différé pour ne jamais bloquer l'affichage. */
let syncTimer: any;
export function useReadinessSync() {
  const data = useData();
  useEffect(() => { clearTimeout(syncTimer); syncTimer = setTimeout(() => { void syncReadinessHistory(); }, 600); }, [data]);
}

/* ------------------------------ Éléments communs ------------------------------ */

const CAT_COLOR: Record<string, string> = { good: 'var(--green)', moderate: 'var(--sage)', recover: 'var(--yellow)', low: 'var(--red)', na: '#BDBAB3' };

export function Gauge({ score, category, size = 92, approx }: { score: number | null; category: string; size?: number; approx?: boolean }) {
  const r = size / 2 - 7, c = 2 * Math.PI * r, frac = score === null ? 0 : score / 100;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={score === null ? 'Readiness non calculable' : `Readiness ${score} sur 100`} style={{ flex: 'none' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={8} />
      {score !== null && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={CAT_COLOR[category]} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      <text x="50%" y="50%" dy={size > 70 ? 9 : 6} textAnchor="middle" style={{ fontSize: size > 70 ? 26 : 18, fontWeight: 700, fill: 'var(--ink)' }}>{score === null ? '—' : `${approx ? '≈' : ''}${score}`}</text>
    </svg>
  );
}

function PeriodBar({ allowCustom = true }: { allowCustom?: boolean }) {
  const s = useInsights();
  const opts: { v: Period; l: string }[] = [{ v: '7', l: '7 j' }, { v: '28', l: '28 j' }, { v: '90', l: '90 j' }];
  if (allowCustom) opts.push({ v: 'custom', l: 'Période' });
  return (
    <div data-period={s.period}>
      <Seg options={opts} value={s.period} onChange={(period) => set({ period })} />
      {s.period === 'custom' && (
        <div className="grid2 mt8">
          <label className="field"><span className="xs muted">Du</span><input type="date" value={s.from} max={todayISO()} onChange={(e: any) => e.target.value && set({ from: e.target.value })} /></label>
          <label className="field"><span className="xs muted">Au</span><input type="date" value={s.to} max={todayISO()} onChange={(e: any) => e.target.value && set({ to: e.target.value })} /></label>
        </div>
      )}
    </div>
  );
}

const U = (u: string) => (u.startsWith('/') ? u : ` ${u}`);
const Nature = ({ n }: { n: string }) => <span className="chip" style={{ fontSize: 10.5, padding: '2px 7px' }}>{n === 'observed' ? 'observé' : n === 'computed' ? 'calculé' : 'estimé'}</span>;
const Disclaimer = ({ children }: { children: any }) => <p className="xs muted mt12 center">{children}</p>;

/** Courbe sans interpolation (un jour vide coupe la ligne), avec référence personnelle facultative et seconde série superposée (axe droit). */
export function TimeChart({ a, b, refLine, height = 120, scaleA, scaleB, colorA = 'var(--sage-d)', colorB = 'var(--yellow)', unitA = '', unitB = '' }:
  { a: (number | null)[]; b?: (number | null)[]; labels?: string[]; refLine?: { v: number; label: string }; height?: number; scaleA?: [number, number]; scaleB?: [number, number]; colorA?: string; colorB?: string; unitA?: string; unitB?: string }) {
  const W = 320, H = height, pl = 30, pr = b ? 30 : 8, pt = 10, pb = 14, n = a.length;
  const bounds = (xs: (number | null)[], sc?: [number, number], extra?: number) => {
    if (sc) return sc;
    const v = xs.filter((x): x is number => x !== null); if (extra !== undefined) v.push(extra);
    if (!v.length) return [0, 1] as [number, number];
    let lo = Math.min(...v), hi = Math.max(...v); if (lo === hi) { lo -= 1; hi += 1; } const p = (hi - lo) * 0.12; return [lo - p, hi + p] as [number, number];
  };
  const [la, ha] = bounds(a, scaleA, refLine?.v); const [lb, hb] = b ? bounds(b, scaleB) : [0, 1];
  const X = (i: number) => pl + (n <= 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (n - 1));
  const Y = (v: number, lo: number, hi: number) => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  const path = (xs: (number | null)[], lo: number, hi: number) => { const segs: string[] = []; let cur = ''; xs.forEach((v, i) => { if (v === null) { if (cur) segs.push(cur); cur = ''; } else cur += `${cur ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v, lo, hi).toFixed(1)}`; }); if (cur) segs.push(cur); return segs; };
  const f = (v: number) => (Math.abs(v) >= 100 ? String(Math.round(v)) : fr(v));
  if (!a.some((x) => x !== null) && !(b || []).some((x) => x !== null)) return <div className="empty small" style={{ padding: 16 }}>Aucune donnée sur cette période</div>;
  const dot = n > 45 ? 1.4 : n > 20 ? 2.2 : 3;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      {[la + (ha - la) * 0.15, ha - (ha - la) * 0.15].map((g, i) => <g key={i}><line x1={pl} x2={W - pr} y1={Y(g, la, ha)} y2={Y(g, la, ha)} stroke="var(--line)" strokeDasharray="3 4" /><text x={pl - 4} y={Y(g, la, ha) + 3} textAnchor="end">{f(g)}{unitA}</text></g>)}
      {b && [lb + (hb - lb) * 0.15, hb - (hb - lb) * 0.15].map((g, i) => <text key={i} x={W - pr + 4} y={Y(g, lb, hb) + 3} style={{ fill: colorB }}>{f(g)}{unitB}</text>)}
      {refLine && <g><line x1={pl} x2={W - pr} y1={Y(refLine.v, la, ha)} y2={Y(refLine.v, la, ha)} stroke="var(--ink-2)" strokeWidth={1.2} strokeDasharray="6 4" /><text x={W - pr} y={Y(refLine.v, la, ha) - 4} textAnchor="end" style={{ fill: 'var(--ink-2)' }}>{refLine.label}</text></g>}
      {path(a, la, ha).map((d, i) => <path key={'a' + i} d={d} fill="none" stroke={colorA} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
      {a.map((v, i) => (v === null ? null : <circle key={'ca' + i} cx={X(i)} cy={Y(v, la, ha)} r={dot} fill="#fff" stroke={colorA} strokeWidth={1.5} />))}
      {b && path(b, lb, hb).map((d, i) => <path key={'b' + i} d={d} fill="none" stroke={colorB} strokeWidth={2} strokeDasharray="5 3" strokeLinejoin="round" />)}
      {b && b.map((v, i) => (v === null ? null : <rect key={'cb' + i} x={X(i) - dot} y={Y(v, lb, hb) - dot} width={dot * 2} height={dot * 2} fill={colorB} />))}
    </svg>
  );
}

/* ------------------------------ Vue principale ------------------------------ */

export function InsightsView() {
  const s = useInsights();
  useReadinessSync();
  return (
    <div data-insights={s.tab}>
      <div className="subgrid" role="tablist" aria-label="Tendances">
        {TABS.map((t) => <button key={t.v} role="tab" aria-selected={s.tab === t.v} className={s.tab === t.v ? 'on' : ''} onClick={() => set({ tab: t.v })}>{t.l}</button>)}
      </div>
      <div className="mt12">
        {s.tab === 'overview' && <OverviewTab />}
        {s.tab === 'readiness' && <ReadinessTab />}
        {s.tab === 'trends' && <TrendsTab />}
        {s.tab === 'recovery' && <RecoveryTab />}
        {s.tab === 'symptoms' && <SymptomsTab />}
        {s.tab === 'rehab' && <RehabTab />}
      </div>
    </div>
  );
}

/* ------------------------------ Restrictions (séparées, prioritaires) ------------------------------ */

export function RestrictionsApart({ date }: { date: string }) {
  const list = restrictionsFor(date);
  if (!list.length) return null;
  return (
    <div className="card tight restriction-apart" data-restrictions-apart style={{ borderLeft: '4px solid var(--yellow)' }}>
      <div className="bold small">Restrictions actives · prioritaires, quel que soit le score</div>
      {list.map((r) => <div key={r.id} className="small mt8"><b>{r.description}</b> <span className="muted xs">· {restrictionPeriod(r)}</span>{r.adaptations && <div className="xs muted">Adaptation : {r.adaptations}</div>}</div>)}
    </div>
  );
}

/* ------------------------------ Carte compacte (Aujourd'hui) ------------------------------ */

export function ReadinessCompact({ date = todayISO(), onOpen }: { date?: string; onOpen?: () => void }) {
  useData(); useReadinessSync();
  const r = computeReadiness(date);
  const n = restrictionsFor(date).length;
  const line = r.score === null ? `Non calculable : couverture ${r.coverage} % (minimum ${MIN_COVERAGE} %). ${r.missing[0] ? r.missing[0] + '.' : ''}` : r.vigilance[0] || r.signals[0] || r.favorable[0] || '';
  return (
    <button className="card" data-readiness-compact style={{ width: '100%', textAlign: 'left' }} onClick={onOpen || (() => openInsights('readiness', date))}>
      <div className="row" style={{ gap: 14 }}>
        <Gauge score={r.score} category={r.category} size={64} approx={r.confidence === 'low'} />
        <div className="grow">
          <div className="small muted">Readiness · disponibilité à l’entraînement</div>
          <div className="bold">{CATEGORY_LABEL[r.category]}</div>
          <div className="xs muted">{CONFIDENCE_LABEL[r.confidence]}{r.score !== null ? ` · données ${r.coverage} %` : ''}</div>
        </div>
        <Icon name="chev" size={18} />
      </div>
      {line && <div className="small mt8" style={{ color: 'var(--ink-2)' }}>{line}</div>}
      {r.confidence === 'low' && <div className="xs mt8 bold" style={{ color: '#8C6A16' }} data-low-confidence>Fiabilité limitée : seulement {r.coverage} % des données (score indicatif, arrondi).</div>}
      {r.signals.slice(0, 2).map((x) => <div key={x} className="xs mt8" data-signal style={{ color: r.consult ? 'var(--red)' : '#8C6A16' }}>Signal de vigilance : {x}</div>)}
      {n > 0 && <div className="xs mt8 bold" style={{ color: '#8C6A16' }}>{n} restriction(s) active(s) : prioritaire(s), indépendante(s) du score.</div>}
      <div className="xs muted mt8">Outil personnel d’aide à la décision, pas une autorisation médicale.</div>
    </button>
  );
}

/* ------------------------------ Vue d'ensemble ------------------------------ */

function OverviewTab() {
  useData();
  const today = todayISO();
  const obs = observations(today);
  const [open, setOpen] = useState<string | null>(null);
  const from = addDays(today, -6);
  const rec = recoveryStats(from, today), sym = symptomStats(from, today), rx = rehabStats(from, today).filter((x) => !x.asNeeded);
  return (
    <>
      <RestrictionsApart date={today} />
      <div className="mt12"><ReadinessCompact date={today} /></div>
      <div className="grid2 mt12">
        <button className="stat card tight" onClick={() => set({ tab: 'recovery', period: '7' })}><div className="v">{rec.total}</div><div className="l">Activités de récupération (7 j)</div></button>
        <button className="stat card tight" onClick={() => set({ tab: 'symptoms', period: '7' })}><div className="v">{sym.active.length}</div><div className="l">Symptômes actifs</div></button>
        <button className="stat card tight" onClick={() => set({ tab: 'rehab', period: '7' })}><div className="v">{rx.reduce((a, x) => a + x.done, 0)}/{rx.reduce((a, x) => a + x.planned, 0)}</div><div className="l">Réhab réalisée / prévue (7 j)</div></button>
        <button className="stat card tight" onClick={() => set({ tab: 'symptoms', period: '7' })}><div className="v">{sym.started.length}</div><div className="l">Nouveaux épisodes (7 j)</div></button>
      </div>
      <div className="section">
        <div className="section-title"><h3>Observations de la semaine</h3></div>
        {!obs.length && <div className="card empty"><p className="small">Rien de notable à signaler : pas assez de données comparables ou aucun changement au-delà des seuils descriptifs.</p></div>}
        <div className="stack">
          {obs.map((o) => (
            <div key={o.id} className="card tight" data-observation={o.id}>
              <div className="small">{o.text}</div>
              <div className="row between mt8">
                <button className="xs bold" style={{ color: 'var(--sage-d)' }} onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? 'Masquer les données' : 'Voir les données'}</button>
                <button className="xs bold" style={{ color: 'var(--sage-d)' }} onClick={() => set({ tab: o.view, period: '7' })}>Ouvrir ›</button>
              </div>
              {open === o.id && <div className="mt8" data-evidence>{o.evidence.map((e, i) => <div key={i} className="xs"><b>{e.label}</b> — {e.value}</div>)}</div>}
            </div>
          ))}
        </div>
      </div>
      <Disclaimer>Observations descriptives calculées sur vos propres saisies. Elles ne constituent ni un diagnostic, ni une prédiction, ni une recommandation thérapeutique.</Disclaimer>
    </>
  );
}

/* ------------------------------ Readiness détaillé ------------------------------ */

function ReadinessTab() {
  useData();
  const s = useInsights();
  const today = todayISO();
  const date = s.rDate > today ? today : s.rDate;
  const r = computeReadiness(date);
  const stored = getState().readiness.find((x) => x.date === date);
  const frozen = stored && stored.algorithmVersion !== READINESS_VERSION ? stored : null;
  const hist = useMemo(() => Array.from({ length: 28 }, (_, i) => addDays(today, -27 + i)).map((d) => readinessOn(d)), [getState().readiness, getState().recovery, today]);
  const versions = [...new Set(hist.filter(Boolean).map((h) => h!.snapshot.algorithmVersion))];
  return (
    <>
      <div className="datebar card tight row between">
        <button className="icon-btn" aria-label="Jour précédent" onClick={() => set({ rDate: addDays(date, -1) })}><Icon name="back" /></button>
        <div className="center"><div className="bold">{date === today ? 'Aujourd’hui' : formatDayShort(date)}</div><div className="xs muted">{formatShort(date)}</div></div>
        <button className="icon-btn" aria-label="Jour suivant" disabled={date >= today} onClick={() => set({ rDate: addDays(date, 1) })}><Icon name="chev" /></button>
      </div>
      <div className="mt12"><RestrictionsApart date={date} /></div>
      <div className="card mt12" data-readiness={r.score ?? 'na'}>
        <div className="row" style={{ gap: 16 }}>
          <Gauge score={frozen ? frozen.score : r.score} category={frozen ? frozen.category : r.category} approx={r.confidence === 'low'} />
          <div className="grow">
            <div className="small muted">Readiness</div>
            <h2 style={{ margin: '2px 0' }}>{CATEGORY_LABEL[frozen ? frozen.category : r.category]}</h2>
            <div className="small">{CONFIDENCE_LABEL[r.confidence]}</div>
            {r.confidence === 'low' && <div className="xs bold" style={{ color: '#8C6A16' }}>Score peu fiable : à considérer comme une indication</div>}
          </div>
        </div>
        <div className="mt12" aria-label={`Couverture des données ${r.coverage} %`}>
          <div className="row between xs"><span>Couverture des données</span><b>{r.coverage} %</b></div>
          <div className="progress mt8"><div style={{ width: `${r.coverage}%`, background: r.coverage >= 75 ? 'var(--green)' : r.coverage >= MIN_COVERAGE ? 'var(--sage)' : 'var(--yellow)' }} /></div>
          <div className="xs muted mt8">{r.score === null ? `Score non calculé : au moins ${MIN_COVERAGE} % de couverture et ${MIN_DIMENSIONS} dimensions sont nécessaires. Les données manquantes ne sont jamais remplacées par zéro.` : r.confidence === 'high' ? 'Score au point près.' : 'Score arrondi à 5 points : précision limitée par les données disponibles.'}</div>
        </div>
        {frozen && <div className="mt12"><Banner kind="info">Score conservé tel que calculé le {frozen.computedAt.slice(0, 10)} avec l’algorithme {frozen.algorithmVersion} (non réécrit). Calcul actuel ({READINESS_VERSION}) : {r.score ?? 'non calculable'}.</Banner></div>}
        <p className="xs muted mt12">Algorithme {READINESS_VERSION}. Outil personnel d’aide à la décision : ce n’est ni un diagnostic, ni une autorisation médicale à s’entraîner. Les pondérations sont des hypothèses de conception.</p>
      </div>

      {r.signals.length > 0 && (
        <div className="section"><div className="section-title"><h3>Signaux de vigilance</h3></div>
          <div className="card tight">{r.signals.map((x) => <div key={x} className="small mb8">• {x}</div>)}
            {r.consult && <Banner kind="err">En présence de douleur préoccupante ou de symptômes inhabituels, consultez un professionnel de santé approprié.</Banner>}
            <button className="btn sm ghost mt8" style={{ paddingLeft: 0 }} onClick={() => go({ name: 'settings' })}>Règles des signaux ›</button>
          </div>
        </div>
      )}
      <ListCard title="Facteurs favorables" items={r.favorable} empty="Aucun facteur au-dessus de 75/100." tone="ok" id="favorable" />
      <ListCard title="Points de vigilance" items={r.vigilance} empty="Aucune dimension sous 50/100." tone="warn" id="vigilance" />
      <ListCard title="Données manquantes" items={r.missing} empty="Toutes les dimensions sont documentées." tone="muted" id="missing" />

      <div className="section">
        <div className="section-title"><h3>Détail du calcul</h3></div>
        <div className="stack">
          {r.components.map((c) => (
            <div key={c.id} className="card tight" data-component={c.id}>
              <div className="row between"><span className="bold small">{c.label}</span><span className="xs muted">poids {c.weight} %</span></div>
              {c.available ? (
                <>
                  <div className="row mt8" style={{ gap: 8 }}><div className="progress grow"><div style={{ width: `${c.subScore}%`, background: c.subScore! >= 75 ? 'var(--green)' : c.subScore! >= 50 ? 'var(--sage)' : 'var(--yellow)' }} /></div><b className="small num">{c.subScore}/100</b></div>
                  <div className="xs mt8">{c.inputs.map((i) => <div key={i.key} className="row between"><span>{i.label} <span className="muted">· {i.date.slice(5)}</span></span><span>{fr(i.value)}{U(i.unit)} <Nature n={i.nature} /></span></div>)}</div>
                </>
              ) : <div className="xs muted mt8">Non disponible : {c.missing}. Exclue du calcul (poids redistribué).</div>}
            </div>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="section-title"><h3>Références personnelles</h3></div>
        <div className="stack">{(['hrv', 'restingHR', 'sleepHours'] as RefKey[]).map((k) => <RefCard key={k} k={k} date={date} />)}</div>
        <Disclaimer>Référence = moyenne des {28} jours précédents (jour évalué exclu), dès {MIN_BASELINE_OBS} mesures ; tendance = 7 derniers jours, dès {MIN_TREND_OBS} mesures. Aucune valeur n’est inventée quand l’historique manque.</Disclaimer>
      </div>

      <div className="section">
        <div className="section-title"><h3>Historique (28 jours)</h3></div>
        <div className="card tight">
          <TimeChart a={hist.map((h) => h?.snapshot.score ?? null)} scaleA={[0, 100]} height={110} />
          <div className="xs muted">Version(s) d’algorithme : {versions.join(', ') || '—'}. Chaque score est conservé avec sa version ; un jour sans score reste vide.</div>
        </div>
      </div>
      <MethodCard />
    </>
  );
}

function ListCard({ title, items, empty, tone, id }: { title: string; items: string[]; empty: string; tone: 'ok' | 'warn' | 'muted'; id: string }) {
  return (
    <div className="section" data-list={id}>
      <div className="section-title"><h3>{title}</h3></div>
      <div className="card tight">{items.length ? items.map((x) => <div key={x} className="small mb8" style={{ color: tone === 'warn' ? '#8C6A16' : tone === 'ok' ? '#3E6E43' : 'var(--ink-2)' }}>• {x}</div>) : <div className="small muted">{empty}</div>}</div>
    </div>
  );
}

function RefCard({ k, date }: { k: RefKey; date: string }) {
  const r = personalRef(k, date);
  return (
    <div className="card tight" data-ref={k}>
      <div className="row between"><span className="bold small">{r.label}</span><span className={`chip ${r.status === 'available' ? 'green' : r.status === 'building' ? 'yellow' : 'unknown'}`}>{r.status === 'available' ? 'Référence disponible' : r.status === 'building' ? `En construction ${r.baselineN}/${MIN_BASELINE_OBS}` : 'Aucune donnée'}</span></div>
      <div className="grid3 mt8">
        <div className="stat"><div className="v">{r.today === null ? '—' : fr(r.today)}</div><div className="l">Ce jour</div></div>
        <div className="stat"><div className="v">{fr(r.baseline)}</div><div className="l">Référence 28 j · {r.baselineN} mes.</div></div>
        <div className="stat"><div className="v">{fr(r.trend7)}</div><div className="l">Tendance 7 j · {r.trend7N} mes.</div></div>
      </div>
      <div className="xs muted mt8">Unité : {r.unit} · référence calculée du {formatShort(r.baselineFrom)} au {formatShort(r.baselineTo)}</div>
    </div>
  );
}

function MethodCard() {
  return (
    <details className="card tight mt16" data-method>
      <summary className="row between"><span className="small bold">Méthode {READINESS_VERSION} (hypothèses à valider)</span><Icon name="chev" size={16} /></summary>
      <div className="xs mt8" style={{ lineHeight: 1.5 }}>
        <p><b>Dimensions et poids</b> (une seule fois par dimension, les mesures redondantes sont moyennées) :</p>
        {DIMENSIONS.map((d) => <div key={d.id}>• {d.label} — {d.weight} % : {d.what}</div>)}
        <p className="mt8"><b>Normalisation (0-100)</b> : échelles 1-5 converties linéairement dans le sens favorable ; HRV : 75 + 2,5 × écart % à la référence ; FC au repos : 75 − 6,25 × écart en bpm ; sommeil : 4 h = 0, 5 h = 30, 6 h = 55, 7 h = 80, ≥ 8 h = 100 ; douleur : 100 − 10 × intensité ; charge : rapport entre les 7 derniers jours et la moyenne hebdomadaire des jours observés depuis votre première séance (28 au plus) ≤ 1 = 100, 1,5 = 50, ≥ 2 = 0 ; disponible après 14 jours d’historique (avant : dimension exclue, poids redistribué). Une charge stable n’est pas une preuve de récupération. Un jour sans séance enregistrée compte comme un repos : l’application ne peut pas distinguer un repos réel d’un entraînement non enregistré.</p>
        <p className="mt8"><b>Données manquantes</b> : dimension exclue, poids redistribué ; jamais comptée comme zéro. Score seulement si couverture ≥ {MIN_COVERAGE} % et ≥ {MIN_DIMENSIONS} dimensions. Confiance : élevée ≥ 75 %, moyenne ≥ 55 %, faible sinon (score arrondi à 5).</p>
        <p className="mt8"><b>Seuils indicatifs</b> : 80-100 bonne disponibilité ; 60-79 modérée ; 40-59 récupération à privilégier ; 0-39 faible.</p>
        <p className="mt8"><b>Non pris en compte</b> : activités de récupération réalisées, phase du cycle, restrictions (affichées à part et prioritaires), humeur, motivation, tensions.</p>
        <p className="mt8"><b>Limites</b> : poids non validés scientifiquement ; données subjectives ; une seule mesure HRV du matin est sensible aux conditions de mesure ; la charge dépend de la saisie de la durée et du RPE ; le score ne remplace pas votre ressenti ni un avis professionnel.</p>
      </div>
    </details>
  );
}

/* ------------------------------ Tendances ------------------------------ */

const TREND_KEYS: MetricKey[] = ['readiness', 'hrv', 'restingHR', 'sleepHours', 'sleepQuality', 'wakeEnergy', 'physicalEnergy', 'fatigueMorning', 'muscleFatigue', 'stress', 'mentalLoad', 'mood', 'painMax'];
/** Indicateurs secondaires (anciennement dans Historique › Tendances) : conservés, repliés par défaut. */
const OTHER_KEYS: MetricKey[] = ['fatigueEvening', 'muscleTension', 'motivation', 'mentalEnergy', 'muscleRecovery', 'appetite'];
function TrendsTab() {
  useData(); useInsights();
  const { from, to } = range();
  const stats = TREND_KEYS.map((k) => trendStat(k, from, to));
  const shown = stats.filter((t) => t.n > 0), empty = stats.filter((t) => t.n === 0);
  const others = OTHER_KEYS.map((k) => trendStat(k, from, to)).filter((t) => t.n > 0);
  return (
    <>
      <PeriodBar />
      <div className="xs muted mt8">{formatShort(from)} → {formatShort(to)} · {stats[0].days} jours</div>
      <div className="stack mt12">
        {shown.map((t) => <TrendCard key={t.k} t={t} to={to} />)}
      </div>
      {others.length > 0 && <details className="card tight mt12" data-other-trends><summary className="row between"><span className="small bold">Autres indicateurs ({others.length})</span><Icon name="chev" size={16} /></summary><div className="stack mt8">{others.map((t) => <TrendCard key={t.k} t={t} to={to} />)}</div></details>}
      {empty.length > 0 && <div className="xs muted mt12">Sans donnée sur la période : {empty.map((t) => metric(t.k).l).join(', ')}.</div>}
      <Disclaimer>Les jours sans donnée restent vides (aucune interpolation). Unités et sens des échelles inchangés.</Disclaimer>
    </>
  );
}

function TrendCard({ t, to }: { t: ReturnType<typeof trendStat>; to: string }) {
          const m = metric(t.k);
          const ref = m.ref ? personalRef(m.ref, to) : null;
          const diff = t.comparable ? t.mean! - t.prevMean! : null;
          return (
            <div className="card tight" data-trend={t.k}>
              <div className="row between"><span className="bold">{m.l}</span><span className="num"><b>{fr(t.mean)}</b><span className="muted small">{U(m.unit)} moy.</span></span></div>
              <div className="xs muted">{t.n} observation(s) sur {t.days} jours{m.note ? ` · ${m.note}` : ''}</div>
              <TimeChart a={t.points.map((p) => p.v)} scaleA={m.scale} refLine={ref?.baseline != null ? { v: ref.baseline, label: `réf. ${fr(ref.baseline)}` } : undefined} height={100} />
              <div className="xs">
                {t.comparable ? <>Période précédente : {fr(t.prevMean)}{U(m.unit)} ({t.prevN} obs.) · écart {diff! >= 0 ? '+' : ''}{fr(diff)}</> : <span className="muted">Comparaison avec la période précédente indisponible (minimum {MIN_COMPARE_OBS} observations par période ; {t.prevN} avant).</span>}
              </div>
              {ref && <div className="xs muted">Référence personnelle : {ref.baseline === null ? `en construction (${ref.baselineN}/${MIN_BASELINE_OBS} mesures)` : `${fr(ref.baseline)}${U(m.unit)} (${ref.baselineN} mesures, 28 jours précédant le ${formatShort(to)})`}</div>}
            </div>
          );
}

/* ------------------------------ Récupération ------------------------------ */

function RecoveryTab() {
  useData(); useInsights();
  const { from, to } = range();
  const [cat, setCat] = useState(''); const [act, setAct] = useState('');
  const r = recoveryStats(from, to, { category: cat || undefined, activityId: act || undefined });
  const defs = allDefs().filter((d) => !cat || d.category === cat);
  const maxCat = Math.max(1, ...r.byCategory.map((c) => c.count));
  return (
    <>
      <PeriodBar />
      <div className="grid2 mt12">
        <label className="field"><span className="xs muted">Catégorie</span><select value={cat} onChange={(e: any) => { setCat(e.target.value); setAct(''); }}><option value="">Toutes</option>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{RECOVERY_CATEGORY_LABELS[c]}</option>)}</select></label>
        <label className="field"><span className="xs muted">Activité</span><select value={act} onChange={(e: any) => setAct(e.target.value)}><option value="">Toutes</option>{defs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      </div>
      <div className="grid3 mt12" data-recovery-stats>
        <div className="stat card tight"><div className="v">{r.total}</div><div className="l">Occurrences</div></div>
        <div className="stat card tight"><div className="v">{r.days}</div><div className="l">Jours avec activité</div></div>
        <div className="stat card tight"><div className="v">{fr(r.total / r.weeks)}</div><div className="l">Par semaine</div></div>
      </div>
      <div className="section"><div className="section-title"><h3>Par activité</h3></div>
        {!r.byActivity.length && <div className="card empty"><p className="small">Aucune activité sur cette période.</p></div>}
        <div className="card tight">{r.byActivity.map((a) => (
          <div key={a.activityId} className="list-item" data-activity-stat={a.activityId}>
            <div className="grow"><b>{a.name}</b><div className="xs muted">{a.count} fois · {a.days} jour(s) · ≈ {fr(a.perWeek)} / sem.</div></div>
            <div className="xs right">{a.durationKnown ? <><b>{a.durationMin} min</b><div className="muted">{a.durationKnown}/{a.count} durée(s) renseignée(s)</div></> : <span className="muted">durée non renseignée</span>}</div>
          </div>))}
        </div>
      </div>
      {r.byCategory.length > 0 && <div className="section"><div className="section-title"><h3>Répartition par catégorie</h3></div>
        <div className="card tight">{r.byCategory.map((c) => <div key={c.category} className="mb8"><div className="row between xs"><span>{RECOVERY_CATEGORY_LABELS[c.category as keyof typeof RECOVERY_CATEGORY_LABELS] || c.category}</span><b>{c.count}</b></div><div className="progress"><div style={{ width: `${(c.count / maxCat) * 100}%` }} /></div></div>)}</div></div>}
      <div className="section"><div className="section-title"><h3>Évolution hebdomadaire</h3></div>
        <div className="card tight"><BarChart data={r.weekly.slice(-13).map((w, i, a) => ({ x: a.length > 7 && (a.length - 1 - i) % 3 ? '' : formatShort(w.weekStart).replace('.', ''), y: w.count || null }))} height={110} /></div></div>
      <Disclaimer>Une durée non renseignée n’est jamais comptée comme 0 min. Aucun objectif, score d’efficacité ou pénalité : simple suivi.</Disclaimer>
    </>
  );
}

/* ------------------------------ Symptômes ------------------------------ */

function heatFill(n: number, max: number) {
  if (!n) return undefined;
  const t = max <= 1 ? 1 : (n - 1) / (max - 1);
  const c = [[0xC9, 0xD4, 0xE6], [0x4F, 0x66, 0x8C]]; // échelle neutre (bleu ardoise) : fréquence, pas gravité
  const mix = (i: number) => Math.round(c[0][i] + (c[1][i] - c[0][i]) * t);
  return `rgb(${mix(0)},${mix(1)},${mix(2)})`;
}
function SymptomsTab() {
  useData(); useInsights();
  const { from, to } = range();
  const s = symptomStats(from, to);
  const [view, setView] = useState<'front' | 'back'>('front'); const [zoom, setZoom] = useState<'all' | 'upper' | 'lower'>('all');
  const [region, setRegion] = useState<string | null>(null);
  const fills = new Map(s.regions.map((r) => [r.regionId, heatFill(r.episodes, s.maxEpisodes)!]));
  const regionEps = region ? getState().symptomEpisodes.filter((e) => e.regionId === region).sort((a, b) => b.startDate.localeCompare(a.startDate)) : [];
  const EpRow = ({ t }: { t: ReturnType<typeof symptomStats>['touched'][number] }) => (
    <div className="list-item" data-episode-stat={t.e.id}>
      <div className="grow"><b className="small">{episodeTitle(t.e)}</b><div className="xs muted">{EPISODE_STATUS_LABELS[t.e.status]} · depuis le {formatShort(t.e.startDate)}{t.e.resolvedDate ? ` → ${formatShort(t.e.resolvedDate)}` : ''} · {t.durationDays} j</div>
        <div className="xs">Intensité initiale {t.initial ?? '—'}/10 · dernière {t.last ?? '—'}/10{t.lastDate ? ` (${formatShort(t.lastDate)})` : ''} · {t.obs.length} observation(s)</div></div>
      <div style={{ width: 90 }}><TimeChart a={t.obs.map((o) => o.intensity)} scaleA={[0, 10]} height={40} /></div>
    </div>
  );
  return (
    <>
      <PeriodBar />
      <div className="grid3 mt12">
        <div className="stat card tight"><div className="v">{s.active.length}</div><div className="l">Actifs</div></div>
        <div className="stat card tight"><div className="v">{s.started.length}</div><div className="l">Nouveaux</div></div>
        <div className="stat card tight"><div className="v">{s.resolved.length}</div><div className="l">Résolus</div></div>
      </div>
      <div className="section"><div className="section-title"><h3>Carte historique</h3></div>
        <div className="card tight" data-heatmap>
          <div className="row between"><Seg options={[{ v: 'front', l: 'Face' }, { v: 'back', l: 'Dos' }]} value={view} onChange={setView} /></div>
          <div className="mt8"><ZoomSeg zoom={zoom} onChange={setZoom} /></div>
          <BodyFigure view={view} selected={region ? [region] : []} fills={fills} zoom={zoom} height={420} onToggle={(id) => setRegion(region === id ? null : id)} />
          <div className="row wrap mt8" style={{ gap: 10, justifyContent: 'center' }}>
            {s.maxEpisodes > 0 ? <><span className="xs">Moins</span>{[1, Math.ceil(s.maxEpisodes / 2), s.maxEpisodes].filter((v, i, a) => a.indexOf(v) === i).map((n) => <span key={n} className="row xs" style={{ gap: 4 }}><span style={{ width: 14, height: 14, borderRadius: 4, background: heatFill(n, s.maxEpisodes) }} />{n}</span>)}<span className="xs">épisode(s)</span></> : <span className="xs muted">Aucun épisode sur la période.</span>}
          </div>
          <div className="xs muted center mt8">La couleur indique la fréquence des épisodes, pas leur gravité. Touchez une région pour voir ses épisodes.</div>
        </div>
        {region && (
          <div className="card tight mt12" data-region-episodes={region}>
            <div className="row between"><b>{regionById(region).label}</b><button className="xs bold" style={{ color: 'var(--sage-d)' }} onClick={() => setRegion(null)}>Fermer</button></div>
            {regionEps.length ? regionEps.map((e) => <EpRow key={e.id} t={episodeStat(e, to)} />) : <div className="small muted mt8">Aucun épisode enregistré pour cette région. L’absence d’observation n’est pas une absence de douleur.</div>}
          </div>
        )}
      </div>
      {s.regions.length > 0 && <div className="section"><div className="section-title"><h3>Régions signalées</h3></div>
        <div className="card tight">{s.regions.map((r) => <button key={r.regionId} className="list-item" style={{ width: '100%', textAlign: 'left' }} onClick={() => setRegion(r.regionId)}><span className="grow"><b className="small">{r.label}</b>{r.recurrent && <span className="chip yellow" style={{ marginLeft: 6 }}>récurrente</span>}</span><span className="xs">{r.episodes} épisode(s) · {r.observations} obs.</span></button>)}</div></div>}
      {[['Symptômes actifs', s.active], ['Nouveaux épisodes', s.started], ['Épisodes résolus', s.resolved]].map(([title, list]: any) => list.length > 0 && (
        <div key={title} className="section"><div className="section-title"><h3>{title}</h3></div><div className="card tight">{list.map((t: any) => <EpRow key={t.e.id} t={t} />)}</div></div>
      ))}
      <Disclaimer>Récurrente = au moins 2 épisodes distincts dans la même région. Un jour sans observation n’est pas un jour sans douleur.</Disclaimer>
    </>
  );
}

/* ------------------------------ Réhabilitation ------------------------------ */

function RehabTab() {
  useData(); useInsights();
  const { from, to } = range();
  const list = rehabStats(from, to);
  const planned = list.filter((x) => !x.asNeeded), needed = list.filter((x) => x.asNeeded);
  const C = ({ v, l, cls }: { v: number; l: string; cls?: string }) => <span className={`chip ${cls || ''}`}>{l} {v}</span>;
  return (
    <>
      <PeriodBar />
      {!list.length && <div className="card empty mt12"><p className="small">Aucune prescription sur cette période.</p></div>}
      <div className="stack mt12">
        {planned.map((x) => (
          <div key={x.p.id} className="card tight" data-rehab-stat={x.p.id}>
            <div className="row between"><b>{x.name}</b><span className="xs muted">{x.frequencyLabel}</span></div>
            <div className="row wrap mt8" style={{ gap: 6 }}>
              {!x.flexible && <C v={x.planned} l="Prévu" />}<C v={x.done} l="Réalisé" cls="green" /><C v={x.partial} l="Partiel" cls="yellow" /><C v={x.notDone} l="Non réalisé" cls="red" />{!x.flexible && <C v={x.notRecorded} l="Sans saisie" cls="unknown" />}
              {!x.flexible && x.outsidePlan > 0 && <C v={x.outsidePlan} l="Hors jours prévus" />}
            </div>
            {x.flexible && <div className="xs mt8" data-weekly>Suivi à la semaine (jours proposés, non obligatoires) : {x.weeks.map((w) => `sem. du ${formatShort(w.weekStart)} ${w.done + w.partial}/${w.target ?? '—'}`).join(' · ')}</div>}
            {x.versions.length > 1 && <div className="xs muted mt8">Versions : {x.versions.map((v) => `v${v.version} dès le ${formatShort(v.effectiveFrom)}`).join(' · ')}. Chaque réalisation garde les paramètres de sa version.</div>}
          </div>
        ))}
      </div>
      {needed.length > 0 && <div className="section"><div className="section-title"><h3>Au besoin (aucune obligation)</h3></div>
        <div className="card tight">{needed.map((x) => <div key={x.p.id} className="list-item" data-rehab-stat={x.p.id}><span className="grow">{x.name}</span><span className="xs">{x.asNeededDone} réalisation(s)</span></div>)}</div></div>}
      <Disclaimer>« Sans saisie » ≠ « non réalisé ». Les exercices « X fois par semaine » sont suivis à la semaine : un jour non proposé n’est jamais compté comme manqué. Aucune donnée de réhabilitation dans les statistiques sportives.</Disclaimer>
    </>
  );
}

/* ------------------------------ Analyses croisées ------------------------------ */

/** Analyses croisées : affichées dans Progression › Sport & Wellness (moteur unique logic/insights.ts). */
export function CrossTab() {
  useData();
  const s = useInsights();
  const { from, to } = range();
  const pair = PAIRS.find((p) => p.id === s.pair)!;
  return (
    <>
      <PeriodBar />
      <div className="hscroll mt12">{PAIRS.map((p) => <button key={p.id} className={`toggle-chip${s.pair === p.id ? ' on' : ''}`} style={{ flex: 'none', minHeight: 34, padding: '6px 11px', fontSize: 13 }} onClick={() => set({ pair: p.id })}>{p.l}</button>)}</div>
      <div className="card tight mt12" data-cross={pair.id}>
        <div className="bold">{pair.l}</div>
        <div className="xs muted">{pair.how}</div>
        {pair.a && pair.b && <DailyCross a={pair.a} b={pair.b} lag={pair.lag || 0} from={from} to={to} />}
        {pair.id === 'run_symptoms' && <RunSymptoms from={from} to={to} />}
        {pair.id === 'rehab_symptoms' && <RehabSymptoms from={from} to={to} />}
        {pair.id === 'cycle_wellness' && <CycleWellness from={from} to={to} />}
        {pair.id === 'cycle_perf' && <CyclePerf from={from} to={to} />}
      </div>
      <Disclaimer>Comparaisons descriptives : une association n’implique pas de causalité. Seules les valeurs réalisées sont utilisées (jamais les valeurs prévues).</Disclaimer>
    </>
  );
}
const Legend2 = ({ a, b }: { a: string; b: string }) => <div className="row xs mt8" style={{ gap: 14 }}><span className="row" style={{ gap: 4 }}><span style={{ width: 14, height: 3, background: 'var(--sage-d)' }} />{a}</span><span className="row" style={{ gap: 4 }}><span style={{ width: 14, height: 3, background: 'var(--yellow)' }} />{b}</span></div>;
function DailyCross({ a, b, lag, from, to }: { a: MetricKey; b: MetricKey; lag: number; from: string; to: string }) {
  const d = dailyPair(a, b, lag, from, to); const ma = metric(a), mb = metric(b);
  return (
    <>
      <Legend2 a={`${ma.l}${lag ? ' (veille)' : ''}`} b={mb.l} />
      <TimeChart a={d.points.map((p) => p.a)} b={d.points.map((p) => p.b)} scaleB={mb.scale} unitB="" height={140} />
      <div className="xs mt8" data-pairs={d.pairs}>Moyennes : {ma.l} {fr(d.meanA)}{U(ma.unit)} · {mb.l} {fr(d.meanB)}{U(mb.unit)} · {d.pairs} jour(s) comparable(s).</div>
      <div className="xs mt8" data-rho={d.rho ?? 'none'}>{d.rho === null ? `Association non affichée : ${d.pairs} jour(s) comparable(s), minimum ${MIN_PAIRS}.` : `Association descriptive ${strengthLabel(d.rho)} (Spearman ρ = ${fr(d.rho, 2)}, ${d.pairs} jours). Elle ne démontre aucun lien de cause à effet.`}</div>
      {a === 'load' && <div className="xs muted mt8">Charge = durée réelle × RPE des séances réalisées. Jour sans séance = 0 (à partir de la première séance enregistrée) ; séance sans durée ou RPE = inconnu (exclu).</div>}
    </>
  );
}
function RunSymptoms({ from, to }: { from: string; to: string }) {
  const r = runSymptomWeeks(from, to);
  return (
    <>
      <Legend2 a="Course (km / semaine)" b="Intensité max. des symptômes du bas du corps" />
      <TimeChart a={r.weeks.map((w) => w.km)} b={r.weeks.map((w) => w.maxIntensity)} scaleB={[0, 10]} height={130} />
      <table className="t mt8"><thead><tr><th>Semaine</th><th>km</th><th>Obs.</th><th>Max</th><th>Nouv.</th></tr></thead><tbody>{r.weeks.map((w) => <tr key={w.weekStart}><td>{formatShort(w.weekStart)}</td><td>{fr(w.km)}</td><td>{w.obs}</td><td>{w.maxIntensity ?? '—'}</td><td>{w.newEpisodes}</td></tr>)}</tbody></table>
      <div className="xs mt8">{r.rho === null ? `Association non affichée : ${r.pairedWeeks} semaine(s) avec observation, minimum ${MIN_PAIR_WEEKS}.` : `Association descriptive ${strengthLabel(r.rho)} (ρ = ${fr(r.rho, 2)}, ${r.pairedWeeks} semaines), sans causalité démontrée.`}</div>
    </>
  );
}
function RehabSymptoms({ from, to }: { from: string; to: string }) {
  const list = rehabSymptomSeries(from, to);
  if (!list.length) return <div className="small muted mt8">Aucune prescription liée à un symptôme ou à une région ayant des épisodes.</div>;
  return <>{list.map((x) => (
    <div key={x.p.id} className="mt12">
      <div className="small bold">{x.name} <span className="xs muted">· {x.episodes.length} épisode(s) associé(s)</span></div>
      <Legend2 a="Réalisations (complètes + partielles)" b="Intensité moyenne des symptômes" />
      <TimeChart a={x.weeks.map((w) => w.done + w.partial)} b={x.weeks.map((w) => w.meanIntensity)} scaleB={[0, 10]} height={100} />
    </div>
  ))}</>;
}
function CycleWellness({ from, to }: { from: string; to: string }) {
  const c = cycleWellness(from, to);
  if (!c.days) return <div className="small muted mt8">Aucune phase connue sur la période (ni saisie, ni estimable).</div>;
  const keys = c.phases[0].metrics.map((m) => m.k);
  return (
    <>
      <div className="xs mt8">{c.days} jour(s) avec une phase, dont {c.estimatedDays} estimée(s) par le calendrier (estimation, non une mesure).</div>
      <div style={{ overflowX: 'auto' }}><table className="t mt8"><thead><tr><th></th>{PHASES.map((p) => <th key={p}>{CYCLE_PHASE_LABELS[p]}</th>)}</tr></thead>
        <tbody>{keys.map((k) => <tr key={k}><td>{metric(k).l}</td>{c.phases.map((p) => { const m = p.metrics.find((x) => x.k === k)!; return <td key={p.phase}>{m.n >= MIN_COMPARE_OBS ? `${fr(m.mean)} (${m.n})` : <span className="muted">n={m.n}</span>}</td>; })}</tr>)}</tbody></table></div>
      <div className="xs muted mt8">Moyenne affichée dès {MIN_COMPARE_OBS} observations par phase (n entre parenthèses). La phase n’influence jamais le Readiness.</div>
    </>
  );
}
function CyclePerf({ from, to }: { from: string; to: string }) {
  const c = cyclePerformance(from, to);
  if (!c.withPhase) return <div className="small muted mt8">Aucune séance réalisée avec une phase connue sur la période.</div>;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="t mt8"><thead><tr><th></th>{PHASES.map((p) => <th key={p}>{CYCLE_PHASE_LABELS[p]}</th>)}</tr></thead><tbody>
        <tr><td>Séances</td>{c.phases.map((p) => <td key={p.phase}>{p.sessions}</td>)}</tr>
        <tr><td>RPE moyen</td>{c.phases.map((p) => <td key={p.phase}>{p.rpeN >= MIN_COMPARE_OBS ? fr(p.rpe) : <span className="muted">n={p.rpeN}</span>}</td>)}</tr>
        <tr><td>Écart RPE réel − prévu</td>{c.phases.map((p) => <td key={p.phase}>{p.gapN >= MIN_COMPARE_OBS ? fr(p.rpeGap) : <span className="muted">n={p.gapN}</span>}</td>)}</tr>
        <tr><td>Charge moyenne</td>{c.phases.map((p) => <td key={p.phase}>{p.loadN >= MIN_COMPARE_OBS ? p.load : <span className="muted">n={p.loadN}</span>}</td>)}</tr>
        <tr><td>Plaisir</td>{c.phases.map((p) => <td key={p.phase}>{p.enjoymentN >= MIN_COMPARE_OBS ? fr(p.enjoyment) : <span className="muted">n={p.enjoymentN}</span>}</td>)}</tr>
      </tbody></table>
      <div className="xs muted mt8">{c.withPhase}/{c.sessions} séance(s) avec une phase connue. Valeurs affichées dès {MIN_COMPARE_OBS} séances.</div>
    </div>
  );
}

