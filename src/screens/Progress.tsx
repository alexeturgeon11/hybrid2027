import { useMemo, useState } from 'react';
import { Banner, BarChart, FilePick, Icon, LineChart, NumField, Seg, Sheet, TextField, confirmDialog, toast, useData } from '../ui/kit';
import { del, put, write } from '../db';
import { addDays, formatDayShort, formatDuration, formatMonth, formatPace, formatShort, mondayOf, monthKey, todayISO, uid } from '../logic/dates';
import { e1rm, normName } from '../logic/workout';
import { parseBodyCompCSV } from '../logic/backup';
import { avg } from '../logic/review';
import type { BodyCompEntry, ExerciseResult, ReferenceEntry, ReferenceType, SessionLog } from '../types';
import { REFERENCE_LABELS } from '../types';

const MAIN_LIFTS = ['Back squat', 'Front squat', 'Deadlift', 'Bench press', 'Strict press', 'Pull-ups', 'Power clean', 'Snatch'];
const HYROX: { name: string; keys: RegExp }[] = [
  { name: 'Sled push', keys: /sled push/ }, { name: 'Sled pull', keys: /sled pull/ }, { name: 'SkiErg', keys: /ski/ },
  { name: 'Row', keys: /\brow\b|rameur|rowing/ }, { name: 'Farmer carry', keys: /farmer/ }, { name: 'Sandbag lunges', keys: /sandbag/ },
  { name: 'Wall balls', keys: /wall ?ball/ }, { name: 'Burpee broad jumps', keys: /burpee broad/ },
];

interface Hist { log: SessionLog; r: ExerciseResult; cat?: string }

function history(logs: SessionLog[], match: (n: string) => boolean): Hist[] {
  const out: Hist[] = [];
  for (const l of logs) {
    if (l.status === 'skipped') continue;
    for (const r of l.exercises) {
      if (!r.sets.some((s) => s.done)) continue;
      if (match(normName(r.actualName))) out.push({ log: l, r, cat: l.plannedSnapshot.blocks.flatMap((b) => b.exercises).find((e) => e.id === r.exerciseId)?.category });
    }
  }
  return out.sort((a, b) => a.log.date.localeCompare(b.log.date));
}

const setsText = (r: ExerciseResult) => r.sets.filter((s) => s.done).map((s) => [s.reps, s.load !== undefined ? `${s.load}kg` : '', s.distanceM ? `${s.distanceM}m` : '', s.durationSec ? formatDuration(s.durationSec) : ''].filter((x) => x !== undefined && x !== '').join('×')).join(', ');

/**
 * V1.2.1 (NAV-03, P-NAV-C) : Progression n'est plus un onglet. Ce module garde les vues existantes, sans changer leurs calculs :
 * - Programme › Performances : Force · Course · HYROX · Références sportives ;
 * - Nutrition › Composition : composition corporelle (écran et import CSV inchangés, P-NAV-A) ;
 * - Wellness › Corps & Soins › Références santé (P-NAV-B, même store « references »).
 */
type PerfTab = 'force' | 'run' | 'hyrox' | 'refs';
let perfTab: PerfTab = 'force';
export function PerformancesView() {
  const [tab, setTab] = useState<PerfTab>(perfTab);
  const pick = (t: PerfTab) => { perfTab = t; setTab(t); };
  return (
    <div data-performances={tab}>
      <div className="hscroll" role="tablist" aria-label="Performances">
        {([['force', 'Force'], ['run', 'Course'], ['hyrox', 'HYROX'], ['refs', 'Références']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`toggle-chip${tab === k ? ' on' : ''}`} style={{ flex: 'none' }} onClick={() => pick(k)}>{l}</button>
        ))}
      </div>
      <div className="mt12">
        {tab === 'force' && <Strength />}
        {tab === 'run' && <Running />}
        {tab === 'hyrox' && <Hyrox />}
        {tab === 'refs' && <References scope="sport" />}
      </div>
    </div>
  );
}

/** Composition corporelle (déplacée telle quelle dans Nutrition, P-NAV-A). */
export function BodyCompView() { return <Body />; }

/* ------------------------------ Force ------------------------------ */

function Strength() {
  const data = useData();
  const loaded = useMemo(() => {
    const names = new Map<string, string>();
    for (const l of data.logs) for (const r of l.exercises) if (r.sets.some((s) => s.done && (s.load || s.reps))) names.set(normName(r.actualName), r.actualName);
    return names;
  }, [data.logs]);
  const options = Array.from(new Set([...MAIN_LIFTS, ...Array.from(loaded.values()).filter((n) => !MAIN_LIFTS.some((m) => normName(m) === normName(n)))]));
  const [sel, setSel] = useState(options.find((o) => loaded.has(normName(o))) || 'Back squat');
  const key = normName(sel);
  const h = history(data.logs, (n) => n === key);
  const isBW = h.length > 0 && h.every((x) => x.r.sets.every((s) => !s.load));
  const pts = h.map((x) => {
    const done = x.r.sets.filter((s) => s.done);
    const best = isBW ? Math.max(...done.map((s) => s.reps || 0)) : Math.max(0, ...done.map((s) => e1rm(s.load, s.reps) || 0));
    return { x: formatShort(x.log.date).replace('.', ''), y: best || null };
  });
  const top = h.map((x) => ({ x: formatShort(x.log.date).replace('.', ''), y: Math.max(0, ...x.r.sets.filter((s) => s.done).map((s) => s.load || 0)) || null }));
  const bestE = Math.max(0, ...pts.map((p) => p.y || 0));
  return (
    <>
      <div className="toggle-chips">
        {options.map((o) => <button key={o} className={`toggle-chip${sel === o ? ' on' : ''}`} onClick={() => setSel(o)} style={!loaded.has(normName(o)) ? { opacity: .55 } : undefined}>{o}</button>)}
      </div>
      <div className="card mt16">
        <div className="row between"><h3>{sel}</h3><span className="small muted">{h.length} séance(s)</span></div>
        {h.length === 0 ? <div className="empty"><Icon name="dumbbell" /><p>Aucune série enregistrée pour cet exercice.</p></div> : (
          <>
            <div className="grid2 mt12">
              <div className="stat"><div className="v">{bestE || '—'}<small>{isBW ? 'reps' : 'kg'}</small></div><div className="l">{isBW ? 'Meilleure série' : 'Meilleur 1RM estimé (Epley)'}</div></div>
              {!isBW && <div className="stat"><div className="v">{Math.max(0, ...top.map((t) => t.y || 0)) || '—'}<small>kg</small></div><div className="l">Charge max soulevée</div></div>}
            </div>
            <div className="small muted mt12">{isBW ? 'Répétitions max par séance' : '1RM estimé par séance'}</div>
            <LineChart data={pts} unit="" />
            {!isBW && <><div className="small muted mt8">Charge la plus lourde par séance</div><LineChart data={top} color="var(--ink-2)" /></>}
          </>
        )}
      </div>
      {h.length > 0 && (
        <div className="card mt12">
          <div className="bold small mb8">Historique</div>
          <table className="t"><thead><tr><th>Date</th><th>Séries</th><th>RPE</th></tr></thead><tbody>
            {h.slice().reverse().map((x, i) => <tr key={i}><td style={{ whiteSpace: 'nowrap' }}>{formatShort(x.log.date)}</td><td>{setsText(x.r)}</td><td>{x.r.rpe ?? x.log.post?.rpe ?? '—'}</td></tr>)}
          </tbody></table>
          <p className="xs muted mt8">RPE de l’exercice si renseigné, sinon RPE global de la séance.</p>
        </div>
      )}
    </>
  );
}

/* ------------------------------ Course ------------------------------ */

interface Run { date: string; distM: number; sec?: number; hr?: number; name: string }

function Running() {
  const data = useData();
  const [lo, setLo] = useState<number | undefined>(135);
  const [hi, setHi] = useState<number | undefined>(150);
  const runs: Run[] = [];
  for (const h of history(data.logs, (n) => /\b(run|running|course|footing|jog)\b/.test(n))) {
    if (h.cat && h.cat !== 'run' && !/run|course/.test(normName(h.r.actualName))) continue;
    const done = h.r.sets.filter((s) => s.done && s.distanceM);
    if (!done.length) continue;
    const distM = done.reduce((a, s) => a + (s.distanceM || 0), 0);
    const timed = done.filter((s) => s.durationSec);
    runs.push({ date: h.log.date, distM, sec: timed.length === done.length ? timed.reduce((a, s) => a + (s.durationSec || 0), 0) : undefined, hr: h.r.avgHR ?? h.log.post?.avgHR, name: h.r.actualName });
  }
  const today = todayISO();
  const weeks: { x: string; y: number | null }[] = [];
  for (let i = 11; i >= 0; i--) {
    const ws = addDays(mondayOf(today), -7 * i), we = addDays(ws, 6);
    const km = runs.filter((r) => r.date >= ws && r.date <= we).reduce((a, r) => a + r.distM, 0) / 1000;
    weeks.push({ x: formatShort(ws).replace('.', ''), y: km ? Math.round(km * 10) / 10 : null });
  }
  const paced = runs.filter((r) => r.sec);
  const band = paced.filter((r) => r.hr && lo !== undefined && hi !== undefined && r.hr >= lo && r.hr <= hi);
  return (
    <>
      <div className="card">
        <h3>Volume hebdomadaire</h3>
        <BarChart data={weeks} unit="" />
        <p className="xs muted">km par semaine (12 dernières semaines)</p>
      </div>
      <div className="card mt12">
        <h3>Allure</h3>
        {paced.length ? <LineChart data={paced.map((r) => ({ x: formatShort(r.date).replace('.', ''), y: Math.round(r.sec! / (r.distM / 1000)) / 60 }))} invert color="var(--sage-d)" /> : <div className="empty small">Enregistrez distance et durée de vos courses pour voir l’allure.</div>}
        <p className="xs muted">min/km (plus haut = plus rapide)</p>
      </div>
      <div className="card mt12">
        <h3>Allure à fréquence cardiaque comparable</h3>
        <p className="small muted mt8">Indicateur d’endurance : à FC égale, une allure plus rapide suggère une progression aérobie.</p>
        <div className="grid2 mt8">
          <NumField label="FC min" unit="bpm" value={lo} onChange={setLo} step="1" />
          <NumField label="FC max" unit="bpm" value={hi} onChange={setHi} step="1" />
        </div>
        {band.length ? (
          <>
            <LineChart data={band.map((r) => ({ x: formatShort(r.date).replace('.', ''), y: Math.round(r.sec! / (r.distM / 1000)) / 60 }))} invert color="var(--green)" />
            <table className="t mt8"><tbody>{band.slice().reverse().map((r, i) => <tr key={i}><td>{formatShort(r.date)}</td><td>{(r.distM / 1000).toFixed(1)} km</td><td>{formatPace(r.sec! / (r.distM / 1000))}</td><td>{r.hr} bpm</td></tr>)}</tbody></table>
          </>
        ) : <div className="empty small">Aucune course avec FC moyenne dans cette plage. Renseignez la FC moyenne de l’exercice (options ✎) ou de la séance.</div>}
      </div>
      {runs.length > 0 && (
        <div className="card mt12">
          <div className="bold small mb8">Historique</div>
          <table className="t"><thead><tr><th>Date</th><th>Distance</th><th>Durée</th><th>Allure</th><th>FC</th></tr></thead><tbody>
            {runs.slice().reverse().map((r, i) => <tr key={i}><td>{formatShort(r.date)}</td><td>{(r.distM / 1000).toFixed(2)} km</td><td>{r.sec ? formatDuration(r.sec) : '—'}</td><td>{r.sec ? formatPace(r.sec / (r.distM / 1000)) : '—'}</td><td>{r.hr ?? '—'}</td></tr>)}
          </tbody></table>
        </div>
      )}
    </>
  );
}

/* ------------------------------ HYROX ------------------------------ */

function Hyrox() {
  const data = useData();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="stack">
      <p className="small muted">Dernières performances enregistrées sur les 8 stations HYROX (reconnues par le nom de l’exercice).</p>
      {HYROX.map((st) => {
        const h = history(data.logs, (n) => st.keys.test(n));
        const last = h[h.length - 1];
        return (
          <div key={st.name} className="card tight">
            <button className="row between" style={{ width: '100%' }} onClick={() => setOpen(open === st.name ? null : st.name)}>
              <div style={{ textAlign: 'left' }}><div className="bold">{st.name}</div><div className="small muted">{last ? `${formatDayShort(last.log.date)} · ${setsText(last.r)}` : 'Aucune donnée'}</div></div>
              <span className="small muted">{h.length}</span>
            </button>
            {open === st.name && h.length > 0 && (
              <table className="t mt8"><tbody>{h.slice().reverse().map((x, i) => <tr key={i}><td style={{ whiteSpace: 'nowrap' }}>{formatShort(x.log.date)}</td><td>{x.r.actualName}</td><td>{setsText(x.r)}</td></tr>)}</tbody></table>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------ Composition corporelle ------------------------------ */

const BC_FIELDS: { k: keyof BodyCompEntry; l: string; u: string }[] = [
  { k: 'weightKg', l: 'Poids', u: 'kg' }, { k: 'muscleMassKg', l: 'Masse musculaire estimée', u: 'kg' }, { k: 'leanMassKg', l: 'Masse maigre estimée', u: 'kg' },
  { k: 'bodyFatPct', l: 'Masse grasse', u: '%' }, { k: 'bodyWaterPct', l: 'Eau corporelle', u: '%' }, { k: 'skeletalMusclePct', l: 'Muscle squelettique', u: '%' },
];

function Body() {
  const data = useData();
  const [add, setAdd] = useState(false);
  const [csv, setCsv] = useState<ReturnType<typeof parseBodyCompCSV> | null>(null);
  const [metric, setMetric] = useState<keyof BodyCompEntry>('weightKg');
  const entries = data.bodycomp.slice().sort((a, b) => a.date.localeCompare(b.date));
  const months = Array.from(new Set(entries.map((e) => monthKey(e.date)))).slice(-12);
  const monthly = months.map((m) => ({ m, vals: Object.fromEntries(BC_FIELDS.map((f) => [f.k, avg(entries.filter((e) => monthKey(e.date) === m).map((e) => e[f.k] as number | undefined))])) as Record<string, number | null> }));
  const f = BC_FIELDS.find((x) => x.k === metric)!;
  return (
    <>
      <Banner>Les balances à impédancemétrie (ex. RENPHO) fournissent des <b>estimations</b>, sensibles à l’hydratation et à l’heure de mesure. Les tendances mensuelles sont plus fiables que les variations quotidiennes. Ce ne sont pas des mesures cliniques.</Banner>
      <div className="hscroll mt12">{BC_FIELDS.map((x) => <button key={x.k} className={`toggle-chip${metric === x.k ? ' on' : ''}`} onClick={() => setMetric(x.k)}>{x.l}</button>)}</div>
      <div className="card mt12">
        <div className="row between"><h3>{f.l}</h3><span className="small muted">moyenne mensuelle</span></div>
        <LineChart data={monthly.map((m) => ({ x: formatMonth(m.m), y: m.vals[metric] !== null ? Math.round((m.vals[metric] as number) * 10) / 10 : null }))} unit={f.u === '%' ? '%' : ''} />
      </div>
      {monthly.length > 0 && (
        <div className="card mt12" style={{ overflowX: 'auto' }}>
          <table className="t"><thead><tr><th>Mois</th><th>Poids</th><th>Gras %</th><th>Muscle kg</th></tr></thead><tbody>
            {monthly.slice().reverse().map((m) => <tr key={m.m}><td>{formatMonth(m.m)}</td><td>{m.vals.weightKg?.toFixed(1) ?? '—'}</td><td>{m.vals.bodyFatPct?.toFixed(1) ?? '—'}</td><td>{m.vals.muscleMassKg?.toFixed(1) ?? '—'}</td></tr>)}
          </tbody></table>
        </div>
      )}
      <div className="btn-row mt12">
        <button className="btn" onClick={() => setAdd(true)}><Icon name="plus" /> Saisie</button>
        <FilePick accept=".csv,text/csv,text/plain" label="Import CSV" onStart={() => setCsv(null)} onText={(t) => setCsv(parseBodyCompCSV(t))} />
      </div>
      <details className="card tight mt12">
        <summary className="row between"><span className="bold small">{entries.length} mesure(s)</span><Icon name="chev" size={16} /></summary>
        {entries.slice().reverse().map((e) => (
          <div key={e.id} className="list-item">
            <div className="grow small"><b>{formatShort(e.date)}</b> {e.isDemo && <span className="chip demo">fictif</span>}<div className="muted">{[e.weightKg && `${e.weightKg} kg`, e.bodyFatPct && `${e.bodyFatPct} % gras`, e.muscleMassKg && `${e.muscleMassKg} kg muscle`].filter(Boolean).join(' · ')} · {e.source === 'csv' ? 'CSV' : 'manuel'}</div></div>
            <button className="icon-btn plain" onClick={() => del('bodycomp', e.id)} aria-label="Supprimer"><Icon name="trash" size={18} /></button>
          </div>
        ))}
      </details>
      {add && <BodyCompSheet onClose={() => setAdd(false)} />}
      {csv && (
        <Sheet title="Import CSV" onClose={() => setCsv(null)}>
          {csv.entries.length ? <Banner kind="ok">{csv.entries.length} mesure(s) reconnue(s) du {csv.entries[0]?.date} au {csv.entries[csv.entries.length - 1]?.date}.</Banner> : <Banner kind="err">Aucune mesure reconnue.</Banner>}
          {csv.mapped.length > 0 && <div className="small mt12"><b>Colonnes reconnues :</b><ul style={{ paddingLeft: 18, margin: '4px 0' }}>{csv.mapped.map((m) => <li key={m}>{m}</li>)}</ul></div>}
          {csv.errors.length > 0 && <div className="small mt8 muted">{csv.errors.join(' ')}</div>}
          <p className="xs muted mt8">Les mesures déjà présentes à la même date ne sont pas remplacées.</p>
          <button className="btn primary block mt16" disabled={!csv.entries.length} onClick={async () => {
            const existing = new Set(data.bodycomp.map((b) => b.date));
            const fresh = csv.entries.filter((e) => !existing.has(e.date));
            await write([{ store: 'bodycomp', put: fresh }]);
            toast(`${fresh.length} mesure(s) importée(s)`); setCsv(null);
          }}>Importer</button>
        </Sheet>
      )}
    </>
  );
}

function BodyCompSheet({ onClose }: { onClose: () => void }) {
  const [e, setE] = useState<BodyCompEntry>({ id: uid('bc'), date: todayISO(), source: 'manual' });
  return (
    <Sheet title="Nouvelle mesure" onClose={onClose}>
      <div className="field"><label>Date</label><input type="date" value={e.date} onChange={(ev: any) => setE({ ...e, date: ev.target.value })} /></div>
      <div className="grid2">{BC_FIELDS.map((f) => <NumField key={f.k} label={f.l} unit={f.u} value={e[f.k] as number | undefined} onChange={(v) => setE({ ...e, [f.k]: v })} />)}</div>
      <button className="btn primary block mt16" onClick={async () => { await put('bodycomp', e); toast('Mesure enregistrée'); onClose(); }}>Enregistrer</button>
    </Sheet>
  );
}

/* ------------------------------ Références ------------------------------ */

/** Types de références par espace (P-NAV-B) : un seul store, deux vues filtrées. */
const REF_SCOPE: Record<'sport' | 'health', ReferenceType[]> = { sport: ['vo2max', 'competition', 'test'], health: ['physio', 'health'] };
export function References({ scope }: { scope: 'sport' | 'health' }) {
  const data = useData();
  const [edit, setEdit] = useState<ReferenceEntry | null>(null);
  const types = REF_SCOPE[scope];
  const refs = data.references.filter((r) => types.includes(r.type)).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div data-references={scope}>
      <p className="small muted">{scope === 'sport' ? 'VO2 max, résultats de compétition et tests de performance.' : 'Notes de physiothérapie et références de santé.'} Les entrées marquées « sensibles » sont exclues des exports par défaut.</p>
      <button className="btn block mt12" onClick={() => setEdit({ id: uid('ref'), type: types[0], date: todayISO(), title: '', sensitive: scope === 'health' })}><Icon name="plus" /> Ajouter une référence</button>
      <div className="stack mt12">
        {refs.length === 0 && <div className="card empty small">Aucune référence enregistrée.</div>}
        {refs.map((r) => (
          <button key={r.id} className="card tight" style={{ textAlign: 'left' }} onClick={() => setEdit({ ...r })}>
            <div className="row between"><span className="small muted">{REFERENCE_LABELS[r.type]} · {formatShort(r.date)}</span>{r.sensitive ? <span className="chip red">sensible</span> : null}{r.isDemo ? <span className="chip demo">fictif</span> : null}</div>
            <div className="bold mt8">{r.title}{r.value ? ` — ${r.value}` : ''}</div>
            {r.note && <div className="small muted mt8">{r.note}</div>}
          </button>
        ))}
      </div>
      {edit && (
        <Sheet title="Référence" onClose={() => setEdit(null)}>
          <div className="field"><label>Type</label><select value={edit.type} onChange={(e: any) => { const t = e.target.value as ReferenceType; setEdit({ ...edit, type: t, sensitive: t === 'physio' || t === 'health' ? true : edit.sensitive }); }}>
            {types.map((t) => <option key={t} value={t}>{REFERENCE_LABELS[t]}</option>)}
          </select></div>
          <div className="field"><label>Date</label><input type="date" value={edit.date} onChange={(e: any) => setEdit({ ...edit, date: e.target.value })} /></div>
          <TextField label="Titre" value={edit.title} onChange={(v) => setEdit({ ...edit, title: v })} placeholder="ex. Test 5 km, HYROX Toronto" />
          <TextField label="Valeur" value={edit.value} onChange={(v) => setEdit({ ...edit, value: v })} placeholder="ex. 24:30, 42 ml/kg/min" />
          <TextField label="Note" multiline value={edit.note} onChange={(v) => setEdit({ ...edit, note: v })} />
          <label className="row mt12" style={{ gap: 12 }}><input type="checkbox" checked={edit.sensitive} onChange={(e: any) => setEdit({ ...edit, sensitive: e.target.checked })} style={{ width: 22, height: 22 }} /><span>Donnée sensible (exclue des exports par défaut)</span></label>
          <div className="btn-row mt16">
            {data.references.some((r) => r.id === edit.id) && <button className="btn danger" onClick={async () => { if (await confirmDialog('Supprimer cette référence ?', undefined, { danger: true, ok: 'Supprimer' })) { await del('references', edit.id); setEdit(null); } }}><Icon name="trash" /></button>}
            <button className="btn primary" disabled={!edit.title.trim()} onClick={async () => { await put('references', edit); toast('Référence enregistrée'); setEdit(null); }}>Enregistrer</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
