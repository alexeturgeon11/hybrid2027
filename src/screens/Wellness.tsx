/**
 * Onglet Wellness (v1.1.1) : Aujourd'hui (check-ins matin / soir / cycle / autres + favoris),
 * Récupération (catalogue de pastilles) et Historique (vue hebdomadaire + tendances).
 * v1.1.4 : vue Insights (Readiness, tendances, suivis, analyses croisées).
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Banner, Icon, Scale, Sheet, TextField, ToggleChips, confirmDialog, toast, toastAction, useData } from '../ui/kit';
import { setTab } from '../nav';
import { getState } from '../db';
import { addDays, formatDayShort, formatLong, formatShort, mondayOf, todayISO } from '../logic/dates';
import {
  addOccurrence, allDefs, CATEGORY_ORDER, createCustom, cycleEstimate, defById, deleteOccurrence, detailText, entryOn, lastParams,
  logsBetween, logsOn, moveFavorite, patchEntry, prefs, restoreOccurrence, setArchived, toggleFavorite, updateCustom, updateOccurrence, hasDetails,
} from '../logic/wellness';
import { InsightsView, ReadinessCompact } from './Insights';
import { ActiveSymptomsSection, BodyMapView, RegionPickerSheet, setBodyContext } from './BodyMap';
import { References } from './Progress';
import { WeeklyWeightView } from './Weight';
import { regionLabel } from '../logic/body';
import { CareView, openVisit } from './Care';
import { isProfessionalActivity, proLabel, visitForLog, visitFromLog } from '../logic/care';
import type { CyclePhase, SymptomMoment, RecoveryActivityDef, RecoveryActivityLog, RecoveryCategory, RecoveryEntry } from '../types';
import { CYCLE_PHASE_LABELS, FLOW_LABELS, RECOVERY_CATEGORY_LABELS } from '../types';

/* ------------------------------ État de l'onglet ------------------------------ */

/** Espaces Wellness (RC1) : Aujourd'hui · Récupération · Corps & Soins · Tendances. */
export type WellnessSpace = 'today' | 'recovery' | 'body' | 'insights';
/** Anciennes routes (v1.1.1 → v1.1.4) conservées pour la compatibilité des liens internes : 'care' et 'history' sont redirigés. */
export type WellnessView = WellnessSpace | 'care' | 'history';
const VIEWS: { v: WellnessSpace; l: string }[] = [{ v: 'today', l: 'Aujourd’hui' }, { v: 'recovery', l: 'Récupération' }, { v: 'body', l: 'Corps & Soins' }, { v: 'insights', l: 'Tendances' }];

let ws = { view: 'today' as WellnessSpace, bodySub: 'body' as 'body' | 'care' | 'refs' | 'weight', recSub: 'catalog' as 'catalog' | 'journal', date: todayISO(), sheet: null as null | { activityId: string; date: string } };
const wl = new Set<() => void>(); let wrev = 0;
const wemit = () => { wrev++; wl.forEach((l) => l()); };
function useWellness() { useSyncExternalStore((cb) => { wl.add(cb); return () => { wl.delete(cb); }; }, () => wrev); return ws; }
function resolve(view: WellnessView): Partial<typeof ws> {
  if (view === 'care') return { view: 'body', bodySub: 'care' };
  if (view === 'body') return { view: 'body', bodySub: 'body' };
  if (view === 'history') return { view: 'recovery', recSub: 'journal' };
  if (view === 'recovery') return { view: 'recovery', recSub: 'catalog' };
  return { view };
}
export function openWellness(view: WellnessView, date?: string, bodyCtx?: { moment?: SymptomMoment }) { if (bodyCtx) setBodyContext(bodyCtx); ws = { ...ws, ...resolve(view), date: date || ws.date }; wemit(); setTab('recovery'); window.scrollTo(0, 0); }
const setView = (view: WellnessSpace) => { ws = { ...ws, view }; wemit(); window.scrollTo(0, 0); };
const setSub = (p: Partial<typeof ws>) => { ws = { ...ws, ...p }; wemit(); };
const setDate = (date: string) => { ws = { ...ws, date: date > todayISO() ? todayISO() : date }; wemit(); };
export const openOccurrences = (activityId: string, date: string) => { ws = { ...ws, sheet: { activityId, date } }; wemit(); };
const closeSheet = () => { ws = { ...ws, sheet: null }; wemit(); };

/* ------------------------------ Écran ------------------------------ */

export function WellnessScreen() {
  const w = useWellness();
  useData();
  return (
    <div className="screen">
      <div className="topbar"><div><div className="eyebrow" style={{ textTransform: 'none' }}>Check-ins, récupération, corps et soins</div><h1>Wellness</h1></div></div>
      <div className="wtabs mb12" role="tablist" aria-label="Espaces Wellness">
        {VIEWS.map((x) => <button key={x.v} role="tab" aria-selected={w.view === x.v} className={w.view === x.v ? 'on' : ''} onClick={() => setView(x.v)}>{x.l}</button>)}
      </div>
      {w.view === 'today' && <TodayView date={w.date} />}
      {w.view === 'recovery' && (
        <>
          <div className="seg" role="tablist" aria-label="Récupération"><button role="tab" aria-selected={w.recSub === 'catalog'} className={w.recSub === 'catalog' ? 'on' : ''} onClick={() => setSub({ recSub: 'catalog' })}>Activités</button><button role="tab" aria-selected={w.recSub === 'journal'} className={w.recSub === 'journal' ? 'on' : ''} onClick={() => setSub({ recSub: 'journal' })}>Journal</button></div>
          <div className="mt12">{w.recSub === 'catalog' ? <RecoveryView date={w.date} /> : <HistoryView />}</div>
        </>
      )}
      {w.view === 'body' && (
        <>
          <div className="seg four" role="tablist" aria-label="Corps et soins"><button role="tab" aria-selected={w.bodySub === 'body'} className={w.bodySub === 'body' ? 'on' : ''} onClick={() => setSub({ bodySub: 'body' })}>Carte corporelle</button><button role="tab" aria-selected={w.bodySub === 'care'} className={w.bodySub === 'care' ? 'on' : ''} onClick={() => setSub({ bodySub: 'care' })}>Soins & Réhab</button><button role="tab" aria-selected={w.bodySub === 'refs'} className={w.bodySub === 'refs' ? 'on' : ''} onClick={() => setSub({ bodySub: 'refs' })}>Références santé</button><button role="tab" aria-selected={w.bodySub === 'weight'} className={w.bodySub === 'weight' ? 'on' : ''} onClick={() => setSub({ bodySub: 'weight' })}>Poids</button></div>
          {(w.bodySub === 'body' || w.bodySub === 'care') && <div className="mt12"><DateBar date={w.date} /></div>}
          <div className="mt12">{w.bodySub === 'body' ? <BodyMapView date={w.date} /> : w.bodySub === 'care' ? <CareView date={w.date} /> : w.bodySub === 'refs' ? <References scope="health" /> : <WeeklyWeightView />}</div>
        </>
      )}
      {w.view === 'insights' && <InsightsView />}
    </div>
  );
}

function DateBar({ date }: { date: string }) {
  const today = todayISO();
  const ref = useRef<any>(null);
  return (
    <div className="datebar">
      <button className="icon-btn plain" onClick={() => setDate(addDays(date, -1))} aria-label="Jour précédent"><Icon name="back" /></button>
      <label className="lbl" style={{ position: 'relative', cursor: 'pointer' }}>
        {date === today ? 'Aujourd’hui' : date === addDays(today, -1) ? 'Hier' : formatLong(date).split(' ').slice(0, 3).join(' ')}
        <small>{formatLong(date)}</small>
        <input ref={ref} type="date" value={date} max={today} aria-label="Choisir une date" onChange={(e: any) => e.target.value && setDate(e.target.value)} style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: 'pointer' }} />
      </label>
      <button className="icon-btn plain" disabled={date >= today} style={{ opacity: date >= today ? .3 : 1 }} onClick={() => setDate(addDays(date, 1))} aria-label="Jour suivant"><span style={{ transform: 'rotate(180deg)', display: 'grid' }}><Icon name="back" /></span></button>
      {date !== today && <button className="btn sm" onClick={() => setDate(today)}>Auj.</button>}
    </div>
  );
}

/* ------------------------------ Champs à sauvegarde automatique ------------------------------ */

const PILL_SCALE = (label: string, value: number | undefined, onChange: (v: number | undefined) => void, min: number, max: number, ends: [string, string], danger = false) => (
  <div className="field">
    <div className="scale-label"><span className="lbl">{label}</span><span className="muted small">{value !== undefined ? `${value}/${max}` : 'non renseigné'}</span></div>
    <Scale value={value} onChange={onChange} min={min} max={max} ends={ends} danger={danger} />
  </div>
);

function useDebounced(fn: (v: any) => void, ms = 450) {
  const t = useRef<any>(null); const last = useRef<any>(undefined); const pending = useRef(false);
  useEffect(() => () => { if (pending.current) { clearTimeout(t.current); fn(last.current); } }, []);
  return (v: any) => { last.current = v; pending.current = true; clearTimeout(t.current); t.current = setTimeout(() => { pending.current = false; fn(v); }, ms); };
}

function AutoNum({ label, unit, value, onCommit, step = 'any', placeholder }: { label: string; unit?: string; value?: number; onCommit: (v: number | undefined) => void; step?: string; placeholder?: string }) {
  const [txt, setTxt] = useState(value !== undefined ? String(value) : '');
  useEffect(() => { setTxt(value !== undefined ? String(value) : ''); }, [value]);
  const commit = useDebounced((t: string) => onCommit(t.trim() === '' ? undefined : Number(t.replace(',', '.'))));
  return (
    <div className="field">
      <label>{label}{unit ? <span className="muted"> ({unit})</span> : null}</label>
      <input type="number" inputMode="decimal" step={step} placeholder={placeholder || 'non renseigné'} value={txt} onChange={(e: any) => { setTxt(e.target.value); commit(e.target.value); }} />
    </div>
  );
}
function AutoText({ label, value, onCommit, placeholder, multiline }: { label: string; value?: string; onCommit: (v: string | undefined) => void; placeholder?: string; multiline?: boolean }) {
  const [txt, setTxt] = useState(value || '');
  useEffect(() => { setTxt(value || ''); }, [value]);
  const commit = useDebounced((t: string) => onCommit(t.trim() ? t : undefined), 600);
  const props = { value: txt, placeholder, onChange: (e: any) => { setTxt(e.target.value); commit(e.target.value); } };
  return <div className="field"><label>{label}</label>{multiline ? <textarea {...props} style={{ minHeight: 70 }} /> : <input {...props} />}</div>;
}

function SleepDuration({ value, onCommit }: { value?: number; onCommit: (v: number | undefined) => void }) {
  const split = (v?: number) => (v === undefined ? ['', ''] : [String(Math.floor(v)), String(Math.round((v - Math.floor(v)) * 60))]);
  const [hm, setHm] = useState<string[]>(split(value));
  useEffect(() => { setHm(split(value)); }, [value]);
  const commit = useDebounced((x: string[]) => { if (x[0] === '' && x[1] === '') onCommit(undefined); else onCommit(Math.round(((Number(x[0]) || 0) + (Number(x[1]) || 0) / 60) * 100) / 100); });
  const set = (i: number, v: string) => { const n = hm.slice(); n[i] = v.replace(/[^\d]/g, '').slice(0, 2); setHm(n); commit(n); };
  return (
    <div className="field">
      <label>Durée du sommeil</label>
      <div className="hm">
        <div className="sf"><input inputMode="numeric" aria-label="Heures de sommeil" placeholder="—" value={hm[0]} onChange={(e: any) => set(0, e.target.value)} /><span className="unit">h</span></div>
        <div className="sf"><input inputMode="numeric" aria-label="Minutes de sommeil" placeholder="—" value={hm[1]} onChange={(e: any) => set(1, e.target.value)} /><span className="unit">min</span></div>
      </div>
    </div>
  );
}

/* ------------------------------ Aujourd'hui ------------------------------ */

type Part = 'morning' | 'evening' | 'cycle' | 'other';
const PART_LABELS: Record<Part, string> = { morning: 'Matin', evening: 'Soir', cycle: 'Cycle', other: 'Autres' };
const SYMPTOMS = ['Irritabilité', 'Crampes', 'Ballonnements', 'Maux de tête', 'Fatigue', 'Sensibilité poitrine', 'Fringales'];
const ZONES = ['Épaule', 'Coude', 'Poignet', 'Nuque', 'Haut du dos', 'Bas du dos', 'Hanche', 'Genou', 'Cheville', 'Pied'];

const filled = (e: RecoveryEntry | undefined, keys: (keyof RecoveryEntry)[]) => (e ? keys.filter((k) => e[k] !== undefined).length : 0);
const MORNING_KEYS: (keyof RecoveryEntry)[] = ['sleepHours', 'sleepQuality', 'wakeEnergy', 'fatigueMorning', 'muscleFatigue', 'wakePain', 'motivation', 'hrv', 'restingHR'];
const EVENING_KEYS: (keyof RecoveryEntry)[] = ['physicalEnergy', 'stress', 'mentalLoad', 'mood', 'muscleTension', 'fatigueEvening', 'note'];

/** Ouvre le check-in d'une partie précise (depuis l'écran Aujourd'hui). */
let pendingPart: Part | null = null;
export function openCheckin(part: 'morning' | 'evening', date?: string) { pendingPart = part; openWellness('today', date); }
export const checkinProgress = (date: string) => { const e = entryOn(date); return { morning: filled(e, MORNING_KEYS), morningTotal: MORNING_KEYS.length, evening: filled(e, EVENING_KEYS), eveningTotal: EVENING_KEYS.length }; };

function TodayView({ date }: { date: string }) {
  useData();
  const [part, setPart] = useState<Part>(() => { const p = pendingPart; pendingPart = null; return p || (new Date().getHours() < 15 ? 'morning' : 'evening'); });
  const e = entryOn(date);
  const set = (k: keyof RecoveryEntry) => (v: any) => { void patchEntry(date, { [k]: v } as any); };
  return (
    <>
      <DateBar date={date} />
      <ActiveSymptomsSection date={date} onLocate={() => openWellness('body', date)} />
      <div className="card mt12">
        <div className="seg">
          {(Object.keys(PART_LABELS) as Part[]).map((p) => {
            const n = p === 'morning' ? filled(e, MORNING_KEYS) : p === 'evening' ? filled(e, EVENING_KEYS) : 0;
            return <button key={p} className={part === p ? 'on' : ''} onClick={() => setPart(p)}>{PART_LABELS[p]}{n ? ` · ${n}` : ''}</button>;
          })}
        </div>
        <p className="xs muted mt8">Tout est facultatif et enregistré automatiquement. Touchez à nouveau une valeur pour l’effacer.</p>

        {part === 'morning' && (
          <div className="mt12">
            <SleepDuration value={e?.sleepHours} onCommit={set('sleepHours')} />
            {PILL_SCALE('Qualité du sommeil', e?.sleepQuality, set('sleepQuality'), 1, 5, ['Très mauvaise', 'Excellente'])}
            {PILL_SCALE('Énergie au réveil', e?.wakeEnergy, set('wakeEnergy'), 1, 5, ['Épuisée', 'Pleine forme'])}
            {PILL_SCALE('Fatigue générale', e?.fatigueMorning, set('fatigueMorning'), 1, 5, ['Aucune', 'Très fatiguée'])}
            {PILL_SCALE('Fatigue musculaire', e?.muscleFatigue, set('muscleFatigue'), 1, 5, ['Aucune', 'Très fatiguée'])}
            {PILL_SCALE('Douleurs au réveil', e?.wakePain, set('wakePain'), 0, 10, ['Aucune', 'Intense'], true)}
            <button className="small bold" style={{ color: 'var(--sage-d)', marginTop: -4 }} onClick={() => openWellness('body', date, { moment: 'wake' })}>Localiser sur la carte corporelle (facultatif) ›</button>
            {PILL_SCALE('Motivation', e?.motivation, set('motivation'), 1, 5, ['Aucune', 'Très motivée'])}
            <div className="grid2">
              <AutoNum label="HRV" unit="ms" value={e?.hrv} onCommit={set('hrv')} step="1" />
              <AutoNum label="FC au repos" unit="bpm" value={e?.restingHR} onCommit={set('restingHR')} step="1" />
            </div>
          </div>
        )}
        {part === 'evening' && (
          <div className="mt12">
            {PILL_SCALE('Énergie générale', e?.physicalEnergy, set('physicalEnergy'), 1, 5, ['Très basse', 'Excellente'])}
            {PILL_SCALE('Stress', e?.stress, set('stress'), 1, 5, ['Aucun', 'Très élevé'])}
            {PILL_SCALE('Charge mentale', e?.mentalLoad, set('mentalLoad'), 1, 5, ['Légère', 'Très lourde'])}
            {PILL_SCALE('Humeur', e?.mood, set('mood'), 1, 5, ['Très basse', 'Excellente'])}
            {PILL_SCALE('Tensions musculaires', e?.muscleTension, set('muscleTension'), 1, 5, ['Aucune', 'Très tendue'])}
            {PILL_SCALE('Fatigue générale', e?.fatigueEvening, set('fatigueEvening'), 1, 5, ['Aucune', 'Très fatiguée'])}
            <AutoText label="Commentaire" multiline value={e?.note} onCommit={set('note')} placeholder="Ce qui a marqué la journée…" />
          </div>
        )}
        {part === 'cycle' && <CyclePart date={date} e={e} />}
        {part === 'other' && <OtherPart date={date} e={e} />}
      </div>

      <FavoritesSection date={date} />
      <div className="mt16"><ReadinessCompact date={date > todayISO() ? todayISO() : date} /></div>
    </>
  );
}

function CyclePart({ date, e }: { date: string; e?: RecoveryEntry }) {
  const est = cycleEstimate(date);
  const set = (k: keyof RecoveryEntry) => (v: any) => { void patchEntry(date, { [k]: v } as any); };
  const phase = e?.cyclePhase || est.phase;
  return (
    <div className="mt12">
      <p className="xs muted mb12">Données sensibles : elles restent sur cet appareil et sont exclues des exports par défaut.</p>
      <div className="field">
        <div className="scale-label"><span className="lbl">Début des menstruations ce jour</span></div>
        <div className="seg"><button className={!e?.periodStart ? 'on' : ''} onClick={() => set('periodStart')(undefined)}>Non</button><button className={e?.periodStart ? 'on' : ''} onClick={() => set('periodStart')(true)}>Oui</button></div>
      </div>
      <div className="card soft tight mt12">
        <div className="row between"><span className="bold">Jour du cycle</span><span className="num bold">{est.day ? `J${est.day}` : '—'}</span></div>
        <p className="xs muted mt8">{est.source === 'manual' ? 'Saisi manuellement.' : est.source === 'estimated' ? `Estimé depuis le début des menstruations du ${formatShort(est.lastStart!)} (cycle moyen ${est.length} j).` : est.lastStart ? `Dernier début saisi le ${formatShort(est.lastStart)} : trop ancien pour estimer le jour et la phase (aucune valeur inventée). Indiquez le début des menstruations.` : 'Indiquez un début des menstruations ou saisissez le jour.'}</p>
        <AutoNum label="Corriger le jour du cycle" value={e?.cycleDay} onCommit={set('cycleDay')} step="1" placeholder={est.source === 'estimated' ? `estimé : ${est.day}` : 'non renseigné'} />
      </div>
      <div className="field">
        <div className="scale-label"><span className="lbl">Phase</span><span className="xs muted">{e?.cyclePhase ? 'choisie par vous' : est.phase ? 'estimée' : ''}</span></div>
        <ToggleChips multi={false} options={Object.values(CYCLE_PHASE_LABELS)} value={phase ? [CYCLE_PHASE_LABELS[phase]] : []}
          onChange={(v) => set('cyclePhase')((Object.keys(CYCLE_PHASE_LABELS) as CyclePhase[]).find((x) => CYCLE_PHASE_LABELS[x] === v[0]))} />
        <p className="xs muted mt8">{!e?.cyclePhase && est.phase ? 'Estimation calendaire approximative, non confirmée biologiquement. Touchez une phase pour la corriger.' : e?.cyclePhase ? <>Phase indiquée par vous. <button className="bold" style={{ textDecoration: 'underline' }} onClick={() => set('cyclePhase')(undefined)}>Revenir à l’estimation</button></> : 'Aucune estimation disponible.'}</p>
      </div>
      <div className="field"><label>Flux menstruel</label>
        <ToggleChips multi={false} options={Object.values(FLOW_LABELS)} value={e?.flow ? [FLOW_LABELS[e.flow]] : []} onChange={(v) => set('flow')((Object.keys(FLOW_LABELS) as any[]).find((k) => (FLOW_LABELS as any)[k] === v[0]))} />
      </div>
      <div className="field"><label>Symptômes</label><ToggleChips options={SYMPTOMS} value={e?.pmsSymptoms || []} onChange={set('pmsSymptoms')} /></div>
      <AutoText label="Autres symptômes" value={e?.cycleOtherSymptoms} onCommit={set('cycleOtherSymptoms')} />
    </div>
  );
}

function OtherPart({ date, e }: { date: string; e?: RecoveryEntry }) {
  const set = (k: keyof RecoveryEntry) => (v: any) => { void patchEntry(date, { [k]: v } as any); };
  const legacy = e?.pains || [];
  return (
    <div className="mt12">
      {PILL_SCALE('Énergie mentale', e?.mentalEnergy, set('mentalEnergy'), 1, 5, ['Vidée', 'Très alerte'])}
      {PILL_SCALE('Appétit', e?.appetite, set('appetite'), 1, 5, ['Très faible', 'Très fort'])}
      <div className="field">
        <div className="bold">Douleurs, tensions, raideurs localisées</div>
        <p className="xs muted mt8">Elles se notent désormais sur la carte corporelle (plusieurs régions à la fois, suivi jour après jour).</p>
        <button className="btn block mt8" onClick={() => openWellness('body', date)}><Icon name="recovery" /> Ouvrir la carte corporelle</button>
        {legacy.length > 0 && (
          <div className="card soft tight mt8">
            <div className="xs muted bold mb8">Saisies antérieures de cette journée (conservées)</div>
            {legacy.map((p, i) => <p key={i} className="small">{p.location || 'Non précisée'} · {p.intensity}/10{p.comment ? ` — ${p.comment}` : ''}{p.convertedEpisodeId ? ' · convertie en épisode' : ''}</p>)}
          </div>
        )}
      </div>
      <label className="row mt12" style={{ gap: 12 }}><input type="checkbox" checked={!!e?.unusualSymptoms} onChange={(ev: any) => set('unusualSymptoms')(ev.target.checked || undefined)} style={{ width: 22, height: 22 }} /><span className="bold">Symptôme inhabituel</span></label>
      {e?.unusualSymptoms && <><AutoText label="Description" value={e?.unusualNote} onCommit={set('unusualNote')} /><div className="mt8"><Banner kind="warn">En cas de symptôme inhabituel (douleur thoracique, essoufflement anormal, malaise…), arrêtez l’effort et consultez un professionnel de santé.</Banner></div></>}
      {e?.muscleRecovery !== undefined && <p className="xs muted mt12">Récupération musculaire saisie ce jour (ancien indicateur, conservé) : {e.muscleRecovery}/5. Le check-in utilise désormais « Fatigue musculaire » (Matin).</p>}
    </div>
  );
}

/* ------------------------------ Pastilles ------------------------------ */

export function ActivityPill({ def, date }: { def: RecoveryActivityDef; date: string }) {
  useData();
  const count = logsOn(date, def.id).length;
  const press = useRef<any>(null); const longFired = useRef(false);
  const tap = async () => {
    if (longFired.current) { longFired.current = false; return; }
    const log = await addOccurrence(def.id, date);
    const n = logsOn(date, def.id).length;
    toastAction(`${def.name} enregistré${n > 1 ? ` (×${n})` : ''}`, [
      { label: 'Annuler', run: () => { void deleteOccurrence(log.id); toast('Enregistrement annulé'); } },
      { label: 'Détails', run: () => openOccurrences(def.id, date) },
    ]);
  };
  const startPress = () => { longFired.current = false; press.current = setTimeout(() => { longFired.current = true; (navigator as any).vibrate?.(15); openOccurrences(def.id, date); }, 550); };
  const endPress = () => clearTimeout(press.current);
  return (
    <button className={`pill${count ? ' on' : ''}${def.archived ? ' archived' : ''}`} onClick={tap} onPointerDown={startPress} onPointerUp={endPress} onPointerLeave={endPress} onContextMenu={(e: any) => e.preventDefault()}
      aria-label={`${def.name}${count ? `, ${count} fois` : ''} — toucher pour enregistrer, appui long pour les détails`} data-activity={def.id}>
      {count > 0 && <span className="more" role="button" aria-label={`Détails ${def.name}`} onClick={(e: any) => { e.stopPropagation(); openOccurrences(def.id, date); }} onPointerDown={(e: any) => e.stopPropagation()}><Icon name="list" /></span>}
      {count > 0 && <span className="cnt">{count > 1 ? `×${count}` : '✓'}</span>}
      <Icon name={def.icon} />
      <span>{def.name}</span>
    </button>
  );
}

export function FavoritesSection({ date, compact }: { date: string; compact?: boolean }) {
  useData();
  const defs = allDefs();
  const favs = prefs().favorites.map((id) => defs.find((d) => d.id === id)).filter((d): d is RecoveryActivityDef => !!d && !d.archived);
  return (
    <div className="section">
      <div className="section-title"><h3>Activités favorites{date !== todayISO() ? ` · ${formatShort(date)}` : ''}</h3><button className="small bold" style={{ color: 'var(--sage-d)' }} onClick={() => openWellness('recovery', date)}>Toutes ›</button></div>
      {favs.length ? <div className={`pills${compact ? ' compact' : ''}`}>{favs.map((d) => <ActivityPill key={d.id} def={d} date={date} />)}</div>
        : <div className="card tight small muted">Aucun favori. Ajoutez-en depuis Wellness › Récupération › Gérer.</div>}
      {!compact && <p className="xs muted mt8">Toucher : enregistrer (plusieurs fois possible). Appui long ou ≡ : détails facultatifs.</p>}
    </div>
  );
}

/* ------------------------------ Récupération (catalogue) ------------------------------ */

function RecoveryView({ date }: { date: string }) {
  useData();
  const [manage, setManage] = useState(false);
  const [create, setCreate] = useState(false);
  const defs = allDefs();
  const dayLogs = logsOn(date);
  return (
    <>
      <DateBar date={date} />
      <div className="row between mt12"><span className="small muted">{dayLogs.length ? `${dayLogs.length} activité(s) ce jour` : 'Aucune activité ce jour'}</span>
        <div className="row"><button className="btn sm" onClick={() => setCreate(true)}><Icon name="plus" /> Créer</button><button className="btn sm" onClick={() => setManage(true)}>Gérer</button></div>
      </div>
      <FavoritesSection date={date} compact />
      {CATEGORY_ORDER.map((c) => {
        const list = defs.filter((d) => d.category === c && !d.archived);
        if (!list.length) return null;
        return (
          <div key={c} className="section">
            <div className="section-title"><h3>{RECOVERY_CATEGORY_LABELS[c]}</h3></div>
            <div className="pills compact">{list.map((d) => <ActivityPill key={d.id} def={d} date={date} />)}</div>
          </div>
        );
      })}
      {defs.some((d) => d.archived) && (
        <details className="card tight mt24"><summary className="row between"><span className="small bold">Activités archivées ({defs.filter((d) => d.archived).length})</span><Icon name="chev" size={16} /></summary>
          {defs.filter((d) => d.archived).map((d) => <div key={d.id} className="list-item"><Icon name={d.icon} size={20} /><span className="grow">{d.name}</span><button className="btn sm" onClick={() => setArchived(d, false)}>Restaurer</button></div>)}
          <p className="xs muted mt8">Leur historique reste consultable.</p>
        </details>
      )}
      {manage && <ManageSheet onClose={() => setManage(false)} />}
      {create && <CustomSheet onClose={() => setCreate(false)} />}
    </>
  );
}

function CustomSheet({ def, onClose }: { def?: RecoveryActivityDef; onClose: () => void }) {
  const [name, setName] = useState(def?.name || '');
  const [cat, setCat] = useState<RecoveryCategory>(def?.category || 'custom');
  return (
    <Sheet title={def ? 'Modifier l’activité' : 'Nouvelle activité'} onClose={onClose}>
      <TextField label="Nom" value={name} onChange={setName} placeholder="ex. Yoga restauratif" />
      <div className="field"><label>Catégorie</label><select value={cat} onChange={(e: any) => setCat(e.target.value)}>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{RECOVERY_CATEGORY_LABELS[c]}</option>)}</select></div>
      <p className="xs muted mt8">Détails facultatifs proposés : durée et note.</p>
      <button className="btn primary block mt16" disabled={!name.trim()} onClick={async () => {
        if (def) await updateCustom(def, { name: name.trim(), category: cat });
        else { const d = await createCustom(name, cat); await toggleFavorite(d.id); }
        toast(def ? 'Activité modifiée' : 'Activité créée et ajoutée aux favoris'); onClose();
      }}>{def ? 'Enregistrer' : 'Créer'}</button>
    </Sheet>
  );
}

function ManageSheet({ onClose }: { onClose: () => void }) {
  useData();
  const [edit, setEdit] = useState<RecoveryActivityDef | null>(null);
  const defs = allDefs();
  const favs = prefs().favorites.filter((id) => defs.some((d) => d.id === id && !d.archived));
  return (
    <Sheet title="Gérer les activités" onClose={onClose}>
      <div className="section-title"><h3>Favoris — ordre d’affichage</h3></div>
      <div className="card tight">
        {favs.length === 0 && <p className="small muted">Aucun favori.</p>}
        {favs.map((id, i) => { const d = defById(id); return (
          <div key={id} className="list-item">
            <Icon name={d.icon} size={20} /><span className="grow">{d.name}</span>
            <button className="icon-btn plain" style={{ width: 36, height: 36 }} disabled={i === 0} onClick={() => moveFavorite(id, -1)} aria-label={`Monter ${d.name}`}><Icon name="up" size={18} /></button>
            <button className="icon-btn plain" style={{ width: 36, height: 36 }} disabled={i === favs.length - 1} onClick={() => moveFavorite(id, 1)} aria-label={`Descendre ${d.name}`}><Icon name="down" size={18} /></button>
          </div>
        ); })}
      </div>
      <div className="section-title mt16"><h3>Toutes les activités</h3></div>
      <div className="card tight">
        {defs.filter((d) => !d.archived).map((d) => {
          const fav = prefs().favorites.includes(d.id);
          return (
            <div key={d.id} className="list-item">
              <Icon name={d.icon} size={20} />
              <span className="grow">{d.name}<div className="xs muted">{RECOVERY_CATEGORY_LABELS[d.category]}{d.builtin ? '' : ' · personnalisée'}</div></span>
              {!d.builtin && <button className="icon-btn plain" style={{ width: 36, height: 36 }} onClick={() => setEdit(d)} aria-label={`Modifier ${d.name}`}><Icon name="edit" size={18} /></button>}
              <button className="icon-btn plain" style={{ width: 36, height: 36 }} onClick={async () => { await setArchived(d, true); toast(`${d.name} archivée (historique conservé)`); }} aria-label={`Archiver ${d.name}`}><Icon name="archive" size={18} /></button>
              <button className="icon-btn plain" style={{ width: 36, height: 36, color: fav ? 'var(--yellow)' : 'var(--muted)' }} onClick={() => toggleFavorite(d.id)} aria-pressed={fav} aria-label={`${fav ? 'Retirer des' : 'Ajouter aux'} favoris : ${d.name}`}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
              </button>
            </div>
          );
        })}
      </div>
      <p className="xs muted mt8">Étoile : favori. Boîte : archiver (masque l’activité sans effacer son historique).</p>
      {edit && <CustomSheet def={edit} onClose={() => setEdit(null)} />}
    </Sheet>
  );
}

/* ------------------------------ Détails des occurrences ------------------------------ */

export function OccurrenceSheetHost() {
  const w = useWellness();
  useData();
  if (!w.sheet) return null;
  const { activityId, date } = w.sheet;
  const def = defById(activityId);
  const occ = logsOn(date, activityId);
  return (
    <Sheet title={def.name} onClose={closeSheet}>
      <p className="small muted" style={{ marginTop: -6 }}>{formatLong(date)} · {occ.length} {occ.length > 1 ? 'enregistrements' : 'enregistrement'}</p>
      <div className="stack mt12">
        {occ.map((l, i) => <OccEditor key={l.id} log={l} def={def} index={i + 1} />)}
      </div>
      <button className="btn block mt16" onClick={() => addOccurrence(activityId, date)}><Icon name="plus" /> Ajouter une occurrence</button>
      <button className="btn primary block mt8" onClick={closeSheet}>Terminé</button>
      <p className="xs muted mt8 center">Les détails sont enregistrés automatiquement.</p>
    </Sheet>
  );
}

function OccEditor({ log, def, index }: { log: RecoveryActivityLog; def: RecoveryActivityDef; index: number }) {
  const save = (patch: Partial<RecoveryActivityLog>) => { void updateOccurrence(log, patch); };
  const last = lastParams(def.id, log.id);
  const p = def.params;
  return (
    <div className="card tight">
      <div className="row between"><span className="bold">#{index}</span>
        <button className="icon-btn plain" style={{ width: 36, height: 36 }} aria-label="Supprimer cette occurrence" onClick={async () => { const copy = { ...log }; await deleteOccurrence(log.id); toastAction(`${def.name} supprimé`, [{ label: 'Annuler', run: () => { void restoreOccurrence(copy); } }]); }}><Icon name="trash" size={18} /></button>
      </div>
      {last && !hasDetails(log) && <button className="btn sm mt8" onClick={() => save(last)}>Reprendre : {detailText(last as RecoveryActivityLog)}</button>}
      <div className="grid2">
        {p.includes('duration') && <AutoNum label="Durée" unit="min" value={log.durationMin} onCommit={(v) => save({ durationMin: v })} step="1" />}
        {p.includes('temperature') && <AutoNum label="Température" unit="°C" value={log.temperatureC} onCommit={(v) => save({ temperatureC: v })} />}
        {p.includes('intensity') && <AutoText label="Intensité" value={log.intensity} onCommit={(v) => save({ intensity: v })} placeholder="ex. 6, moyenne" />}
        {p.includes('program') && <AutoText label="Programme" value={log.program} onCommit={(v) => save({ program: v })} placeholder="ex. Récupération" />}
      </div>
      {p.includes('region') && <RegionField log={log} onSave={(ids) => save({ regionIds: ids.length ? ids : undefined })} />}
      {p.includes('note') && <AutoText label="Note" value={log.note} onCommit={(v) => save({ note: v })} />}
      {isProfessionalActivity(def.id) && (() => {
        const visit = visitForLog(log.id) || (log.appointmentId ? getState().careVisits.find((x) => x.id === log.appointmentId) : undefined);
        return visit
          ? <button className="btn sm mt8" onClick={() => { closeSheet(); openVisit(visit); }}><Icon name="edit" /> Consultation détaillée ({proLabel(visit)})</button>
          : <button className="btn sm mt8" onClick={async () => { const v = await visitFromLog(log); closeSheet(); openVisit(v); }}><Icon name="plus" /> Compléter : créer la consultation détaillée</button>;
      })()}
      {log.appointmentId
        ? <p className="xs muted mt8">Date gérée par la consultation liée.</p>
        : <div className="field"><label>Date</label><input type="date" value={log.date} max={todayISO()} onChange={(e: any) => { if (e.target.value) { save({ date: e.target.value }); toast(`Déplacé au ${formatShort(e.target.value)}`); } }} /></div>}
    </div>
  );
}
const useDataSnapshot = () => getState().recoveryLogs;

function RegionField({ log, onSave }: { log: RecoveryActivityLog; onSave: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const ids = log.regionIds || [];
  return (
    <div className="field">
      <label>Région(s) corporelle(s)</label>
      {ids.length > 0 && <div className="toggle-chips mb8">{ids.map((id) => <span key={id} className="chip">{regionLabel(id)}</span>)}</div>}
      {log.bodyRegions?.length ? <p className="xs muted mb8">Saisie texte antérieure (conservée) : {log.bodyRegions.join(', ')}</p> : null}
      <button className="btn sm" onClick={() => setOpen(true)}><Icon name="recovery" /> {ids.length ? 'Modifier sur la carte' : 'Choisir sur la carte'}</button>
      {open && <RegionPickerSheet value={ids} onClose={() => setOpen(false)} onSave={(v) => { onSave(v); setOpen(false); }} />}
    </div>
  );
}

/* ------------------------------ Historique ------------------------------ */

function HistoryView() {
  useData();
  const w = useWellness();
  const [weekStart, setWeekStart] = useState(mondayOf(w.date));
  const [kind, setKind] = useState<'all' | 'checkins' | 'activities'>('all');
  const [filter, setFilter] = useState<string>(''); // '' | 'cat:<c>' | '<activityId>'
  const end = addDays(weekStart, 6);
  const defs = allDefs();
  const match = (l: RecoveryActivityLog) => !filter || (filter.startsWith('cat:') ? defById(l.activityId).category === filter.slice(4) : l.activityId === filter);
  const logs = logsBetween(weekStart, end).filter(match);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, 6 - i)).filter((d) => d <= todayISO());
  const byAct = useMemo(() => {
    const m = new Map<string, RecoveryActivityLog[]>();
    logs.forEach((l) => m.set(l.activityId, [...(m.get(l.activityId) || []), l]));
    return Array.from(m.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [logs.map((l) => l.id + l.updatedAt).join()]);
  const usedIds = Array.from(new Set(getState().recoveryLogs.map((l) => l.activityId)));
  return (
    <>
      <div className="datebar">
        <button className="icon-btn plain" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Semaine précédente"><Icon name="back" /></button>
        <div className="lbl" style={{ textTransform: 'none' }}>Semaine du {formatShort(weekStart)}<small>{formatShort(weekStart)} → {formatShort(end)}</small></div>
        <button className="icon-btn plain" disabled={end >= todayISO()} style={{ opacity: end >= todayISO() ? .3 : 1 }} onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Semaine suivante"><span style={{ transform: 'rotate(180deg)', display: 'grid' }}><Icon name="back" /></span></button>
      </div>
      <div className="mt12"><div className="seg">{([['all', 'Tout'], ['checkins', 'Check-ins'], ['activities', 'Activités']] as const).map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div></div>
      {kind !== 'checkins' && (
        <select className="mt8" value={filter} onChange={(e: any) => setFilter(e.target.value)} aria-label="Filtrer les activités">
          <option value="">Toutes les activités</option>
          <optgroup label="Catégories">{CATEGORY_ORDER.map((c) => <option key={c} value={`cat:${c}`}>{RECOVERY_CATEGORY_LABELS[c]}</option>)}</optgroup>
          <optgroup label="Activités">{Array.from(new Set([...usedIds, ...defs.filter((d) => !d.archived).map((d) => d.id)])).map((id) => <option key={id} value={id}>{defById(id).name}{defById(id).archived ? ' (archivée)' : ''}</option>)}</optgroup>
        </select>
      )}

      {kind !== 'checkins' && (
        <div className="card mt12">
          <div className="bold small mb8">Activités de la semaine</div>
          {byAct.length === 0 ? <p className="small muted">Aucune activité enregistrée.</p> : byAct.map(([id, list]) => {
            const d = defById(id); const durs = list.map((l) => l.durationMin).filter((x): x is number => typeof x === 'number');
            return <div key={id} className="list-item"><Icon name={d.icon} size={20} /><span className="grow">{d.name}{d.archived ? <span className="xs muted"> · archivée</span> : null}<div className="xs muted">{durs.length ? `${durs.reduce((a, b) => a + b, 0)} min · durée renseignée ${durs.length}/${list.length}` : 'durée non renseignée'}</div></span><span className="chip">×{list.length}</span></div>;
          })}
        </div>
      )}

      {days.map((d) => {
        const e = entryOn(d);
        const dl = logs.filter((l) => l.date === d);
        const showCheck = kind !== 'activities' && e;
        const showAct = kind !== 'checkins' && dl.length;
        if (!showCheck && !showAct) return null;
        return (
          <div key={d} className="card tight day-block mt12">
            <div className="row between"><span className="bold" style={{ textTransform: 'capitalize' }}>{formatDayShort(d)}</span><button className="btn sm ghost" onClick={() => openWellness('today', d)}><Icon name="edit" /> Modifier</button></div>
            {showCheck && <CheckinSummary e={e!} />}
            {showAct ? dl.map((l) => { const def = defById(l.activityId); return (
              <div key={l.id} className="list-item">
                <Icon name={def.icon} size={20} />
                <button className="grow" style={{ textAlign: 'left' }} onClick={() => openOccurrences(l.activityId, d)}>{def.name}<div className="xs muted">{detailText(l) || 'sans détail'}</div></button>
                <button className="icon-btn plain" style={{ width: 36, height: 36 }} aria-label={`Supprimer ${def.name}`} onClick={async () => { const copy = { ...l }; await deleteOccurrence(l.id); toastAction(`${def.name} supprimé`, [{ label: 'Annuler', run: () => { void restoreOccurrence(copy); } }]); }}><Icon name="trash" size={18} /></button>
              </div>); }) : null}
          </div>
        );
      })}
      {days.every((d) => !(kind !== 'activities' && entryOn(d)) && !(kind !== 'checkins' && logs.some((l) => l.date === d))) && <div className="card mt12 empty small">Aucune donnée cette semaine.</div>}

      <p className="xs muted center mt16">Courbes et moyennes : Wellness › Tendances.</p>
    </>
  );
}

function CheckinSummary({ e }: { e: RecoveryEntry }) {
  const h = e.sleepHours !== undefined ? `${Math.floor(e.sleepHours)} h ${String(Math.round((e.sleepHours % 1) * 60)).padStart(2, '0')}` : undefined;
  const m = [h && `sommeil ${h}`, e.sleepQuality && `qualité ${e.sleepQuality}/5`, e.wakeEnergy && `énergie réveil ${e.wakeEnergy}/5`, e.fatigueMorning && `fatigue ${e.fatigueMorning}/5`, e.muscleFatigue && `fatigue musc. ${e.muscleFatigue}/5`, e.wakePain !== undefined && `douleur ${e.wakePain}/10`, e.motivation && `motivation ${e.motivation}/5`, e.hrv && `HRV ${e.hrv}`, e.restingHR && `FC ${e.restingHR}`].filter(Boolean);
  const s = [e.physicalEnergy && `énergie ${e.physicalEnergy}/5`, e.stress && `stress ${e.stress}/5`, e.mentalLoad && `charge mentale ${e.mentalLoad}/5`, e.mood && `humeur ${e.mood}/5`, e.muscleTension && `tensions ${e.muscleTension}/5`, e.fatigueEvening && `fatigue ${e.fatigueEvening}/5`].filter(Boolean);
  const c = [e.periodStart && 'début des règles', e.cycleDay && `J${e.cycleDay}`, e.cyclePhase && CYCLE_PHASE_LABELS[e.cyclePhase], e.flow && `flux ${FLOW_LABELS[e.flow].toLowerCase()}`, ...(e.pmsSymptoms || [])].filter(Boolean);
  return (
    <div className="small mt8">
      {m.length > 0 && <p><span className="muted">Matin :</span> {m.join(' · ')}</p>}
      {s.length > 0 && <p className="mt8"><span className="muted">Soir :</span> {s.join(' · ')}</p>}
      {e.note && <p className="mt8"><span className="muted">Commentaire :</span> {e.note}</p>}
      {c.length > 0 && <p className="mt8"><span className="muted">Cycle :</span> {c.join(' · ')}</p>}
      {e.isDemo && <span className="chip demo mt8">fictif</span>}
    </div>
  );
}

