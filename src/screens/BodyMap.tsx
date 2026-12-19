/**
 * Carte corporelle (v1.1.2) : silhouette SVG locale face / dos, sélection multiple persistante,
 * saisie groupée ou individualisée, épisodes et observations, symptômes à suivre dans le check-in.
 * Outil de suivi personnel — aucune interprétation médicale.
 */
import { useMemo, useState, useSyncExternalStore } from 'react';
import { Icon, Scale, Sheet, ToggleChips, confirmDialog, toast, useData } from '../ui/kit';
import { getState, saveSettings } from '../db';
import { formatDayShort, formatShort, addDays, todayISO } from '../logic/dates';
import {
  ALL_REGIONS, BODY_GROUP_LABELS, BodyGroup, activeEpisodes, archiveEpisode, convertLegacy, deleteEpisode, deleteObservation, episodeById, episodeTitle,
  episodes, episodesForRegion, firstWithIntensity, lastObservation, lastWithIntensity, legacyPains, observationsOf, quickIntensity, reactivateEpisode,
  recurEpisode, quickUpdate, regionById, regionLabel, regionStates, regionsForView, resolveEpisode, saveSymptoms, shapeToSvg, trend, TREND_LABEL, updateEpisode, updateObservation, addObservation,
} from '../logic/body';
import type { LegacyPain, SymptomDraft } from '../logic/body';
import { logsOn, defById } from '../logic/wellness';
import type { EpisodeStatus, SymptomEpisode, SymptomMoment, SymptomObservation, SymptomTrigger, SymptomType } from '../types';
import { EPISODE_STATUS_LABELS, SYMPTOM_MOMENT_LABELS, SYMPTOM_TRIGGER_LABELS, SYMPTOM_TYPE_LABELS } from '../types';

/* ------------------------------ État partagé (sélection, feuilles) ------------------------------ */

let bs = { sel: [] as string[], zoom: 'all' as Zoom, view: 'front' as 'front' | 'back', moment: undefined as SymptomMoment | undefined, episodeSheet: null as string | null };
const bl = new Set<() => void>(); let brev = 0;
const bemit = () => { brev++; bl.forEach((l) => l()); };
const useBody = () => { useSyncExternalStore((cb) => { bl.add(cb); return () => { bl.delete(cb); }; }, () => brev); return bs; };
export const setBodyContext = (ctx: { moment?: SymptomMoment; preselect?: string[] }) => { bs = { ...bs, moment: ctx.moment, sel: ctx.preselect ?? bs.sel }; bemit(); };
const setSel = (sel: string[]) => { bs = { ...bs, sel }; bemit(); };
const toggleSel = (id: string) => setSel(bs.sel.includes(id) ? bs.sel.filter((x) => x !== id) : [...bs.sel, id]);
const setView = (view: 'front' | 'back') => { bs = { ...bs, view }; bemit(); };
const setZoom = (zoom: Zoom) => { bs = { ...bs, zoom }; bemit(); };
export const openEpisode = (id: string) => { bs = { ...bs, episodeSheet: id }; bemit(); };
const closeEpisode = () => { bs = { ...bs, episodeSheet: null }; bemit(); };

/* ------------------------------ Silhouette ------------------------------ */

const FILL = { base: '#E6E9E2', history: '#CBD8C6', active: 'var(--sage)', selected: 'var(--ink)' };

export type Zoom = 'all' | 'upper' | 'lower';
const VB: Record<Zoom, [number, number, number, number]> = { all: [-6, -4, 212, 470], upper: [22, 48, 156, 214], lower: [36, 224, 128, 238] };
export function ZoomSeg({ zoom, onChange }: { zoom: Zoom; onChange: (z: Zoom) => void }) {
  return <div className="seg" style={{ flex: 1 }}>{([['all', 'Entier'], ['upper', 'Haut ⤢'], ['lower', 'Bas ⤢']] as const).map(([k, l]) => <button key={k} className={zoom === k ? 'on' : ''} onClick={() => onChange(k)} aria-label={k === 'all' ? 'Silhouette entière' : k === 'upper' ? 'Agrandir le haut du corps' : 'Agrandir le bas du corps'}>{l}</button>)}</div>;
}

export function BodyFigure({ view, selected, onToggle, states, height = 520, zoom = 'all', fills }: { view: 'front' | 'back'; selected: string[]; onToggle: (id: string) => void; states?: Map<string, 'active' | 'history'>; height?: number; zoom?: Zoom; fills?: Map<string, string> }) {
  const shapes = useMemo(() => regionsForView(view), [view]);
  const [vx, vy, vw, vh] = VB[zoom];
  const leftLabel = view === 'front' ? 'Droite' : 'Gauche', rightLabel = view === 'front' ? 'Gauche' : 'Droite';
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
    <div className="row" style={{ justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: 'var(--muted)', padding: '0 2px 2px' }} aria-hidden="true"><span>{leftLabel}</span><span>{rightLabel}</span></div>
    <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} role="group" aria-label={`Silhouette, vue de ${view === 'front' ? 'face' : 'dos'}`} style={{ display: 'block', width: '100%', maxWidth: 320, height: 'auto', maxHeight: height, margin: '0 auto', touchAction: 'manipulation' }}>
      <g aria-hidden="true" fill="#F1F3EE" stroke="#F1F3EE" strokeLinecap="round" strokeLinejoin="round">
        <rect x="84" y="56" width="32" height="30" rx="8" />
        <path d="M52 84 Q100 74 148 84 L134 200 L130 236 L70 236 L66 200 Z" />
        <path d="M60 96 L50 160 L44 242 M140 96 L150 160 L156 242" fill="none" strokeWidth="24" />
        <path d="M82 232 L81 330 L83 422 L82 450 M118 232 L119 330 L117 422 L118 450" fill="none" strokeWidth="34" />
      </g>
      {shapes.map(({ id, shape }) => {
        const { tag, attrs } = shapeToSvg(shape);
        const sel = selected.includes(id); const st = states?.get(id);
        const fill = sel ? FILL.selected : fills ? (fills.get(id) || FILL.base) : st === 'active' ? FILL.active : st === 'history' ? FILL.history : FILL.base;
        const Tag: any = tag;
        return (
          <Tag key={id} {...attrs} fill={fill} stroke="#fff" strokeWidth={1.6} data-region={id} role="button" tabIndex={0}
            aria-pressed={sel} aria-label={`${regionLabel(id)}${st === 'active' ? ', symptôme actif' : st === 'history' ? ', historique' : ''}`}
            style={{ cursor: 'pointer', transition: 'fill .12s ease' }}
            onClick={() => onToggle(id)} onKeyDown={(e: any) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(id); } }} />
        );
      })}
    </svg>
    </div>
  );
}

function Legend() {
  const it = (c: string, l: string, ring = false) => <span className="row" style={{ gap: 6 }}><span style={{ width: 14, height: 14, borderRadius: 4, background: c, border: ring ? '1px solid var(--line)' : 'none', display: 'inline-block' }} /><span className="xs">{l}</span></span>;
  return <div className="row wrap" style={{ gap: 12, justifyContent: 'center' }}>{it(FILL.selected, 'Sélection')}{it('var(--sage)', 'Symptôme actif')}{it(FILL.history, 'Historique')}{it(FILL.base, 'Aucun', true)}</div>;
}

function RegionList({ selected, onToggle }: { selected: string[]; onToggle: (id: string) => void }) {
  const [q, setQ] = useState('');
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const groups = Object.keys(BODY_GROUP_LABELS) as BodyGroup[];
  return (
    <details className="card tight mt12">
      <summary className="row between"><span className="small bold">Choisir dans la liste</span><Icon name="chev" size={16} /></summary>
      <input className="mt8" placeholder="Rechercher (ex. mollet, épaule droite)" value={q} onChange={(e: any) => setQ(e.target.value)} />
      {groups.map((g) => {
        const list = ALL_REGIONS.filter((r) => r.group === g && (!q || norm(r.label).includes(norm(q))));
        if (!list.length) return null;
        return (
          <div key={g} className="mt12">
            <div className="xs muted bold mb8">{BODY_GROUP_LABELS[g]}</div>
            <div className="toggle-chips">{list.map((r) => <button key={r.id} className={`toggle-chip${selected.includes(r.id) ? ' on' : ''}`} style={{ minHeight: 36, padding: '6px 11px', fontSize: 13.5 }} onClick={() => onToggle(r.id)}>{r.label}</button>)}</div>
          </div>
        );
      })}
    </details>
  );
}

function SelectionPills({ sel, onRemove, onClear }: { sel: string[]; onRemove: (id: string) => void; onClear: () => void }) {
  if (!sel.length) return <p className="small muted center mt8">Touchez une ou plusieurs régions (face et dos). Touchez à nouveau pour retirer.</p>;
  return (
    <div className="mt12">
      <div className="row between mb8"><span className="small bold">{sel.length} région(s) sélectionnée(s)</span><button className="small bold" style={{ color: 'var(--sage-d)' }} onClick={onClear}>Tout effacer</button></div>
      <div className="toggle-chips">{sel.map((id) => <button key={id} className="toggle-chip on" style={{ minHeight: 36, padding: '6px 10px', fontSize: 13.5 }} onClick={() => onRemove(id)} aria-label={`Retirer ${regionLabel(id)}`}>{regionLabel(id)} ×</button>)}</div>
    </div>
  );
}

/* ------------------------------ Vue Carte corporelle ------------------------------ */

export function BodyMapView({ date }: { date: string }) {
  useData();
  const b = useBody();
  const [tab, setTab] = useState<'map' | 'episodes'>('map');
  const [saving, setSaving] = useState(false);
  const states = regionStates();
  const related = b.sel.flatMap((id) => episodesForRegion(id));
  return (
    <>
      <div className="seg"><button className={tab === 'map' ? 'on' : ''} onClick={() => setTab('map')}>Carte</button><button className={tab === 'episodes' ? 'on' : ''} onClick={() => setTab('episodes')}>Épisodes{activeEpisodes().length ? ` · ${activeEpisodes().length} actif(s)` : ''}</button></div>
      {tab === 'map' ? (
        <>
          <div className="card mt12" style={{ paddingBottom: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <div className="seg" style={{ flex: 1 }}><button className={b.view === 'front' ? 'on' : ''} onClick={() => setView('front')}>Face</button><button className={b.view === 'back' ? 'on' : ''} onClick={() => setView('back')}>Dos</button></div>
            </div>
            <div className="row mt8"><ZoomSeg zoom={b.zoom} onChange={setZoom} /></div>
            <p className="xs muted center mt8">{b.view === 'front' ? 'Vue de face : votre côté droit est à gauche de l’écran.' : 'Vue de dos : votre côté gauche est à gauche de l’écran.'}</p>
            <BodyFigure view={b.view} selected={b.sel} onToggle={toggleSel} states={states} zoom={b.zoom} />
            <Legend />
            <SelectionPills sel={b.sel} onRemove={toggleSel} onClear={() => setSel([])} />
          </div>
          <RegionList selected={b.sel} onToggle={toggleSel} />
          {related.length > 0 && (
            <div className="section"><div className="section-title"><h3>Épisodes de ces régions</h3></div>
              <div className="stack">{related.map((e) => <EpisodeCard key={e.id} e={e} />)}</div>
            </div>
          )}
          <p className="xs muted center mt16">Suivi personnel : la carte n’établit aucun diagnostic et n’attribue aucune cause.</p>
          {b.sel.length > 0 && (
            <div className="timer-bar" style={{ bottom: 'calc(var(--nav-h) + var(--safe-b))', paddingBottom: 10 }}><div className="timer-bar-inner">
              <button className="btn primary grow" onClick={() => setSaving(true)}><Icon name="plus" /> Enregistrer {b.sel.length} région(s)</button>
            </div></div>
          )}
          {saving && <SymptomSheet regionIds={b.sel} date={date} defaultMoment={b.moment} onClose={() => setSaving(false)} onSaved={() => { setSaving(false); setSel([]); setBodyContext({}); }} />}
        </>
      ) : <EpisodesView />}
    </>
  );
}

/* ------------------------------ Saisie groupée / individualisée ------------------------------ */

interface Fields { type?: SymptomType; intensity?: number; moment?: SymptomMoment; trigger?: SymptomTrigger; triggerDetail?: string; comment?: string }

function FieldsEditor({ f, onChange, compact }: { f: Fields; onChange: (f: Fields) => void; compact?: boolean }) {
  const pick = <T extends string>(labels: Record<T, string>, v: string | undefined): T | undefined => (Object.keys(labels) as T[]).find((k) => labels[k] === v);
  return (
    <>
      <div className="field"><label>Type</label><ToggleChips multi={false} options={Object.values(SYMPTOM_TYPE_LABELS)} value={f.type ? [SYMPTOM_TYPE_LABELS[f.type]] : []} onChange={(v) => onChange({ ...f, type: pick(SYMPTOM_TYPE_LABELS, v[0]) })} /></div>
      <div className="field"><div className="scale-label"><span className="lbl">Intensité</span><span className="small muted">{f.intensity !== undefined ? `${f.intensity}/10` : 'non renseignée'}</span></div><Scale min={0} max={10} value={f.intensity} onChange={(v) => onChange({ ...f, intensity: v })} ends={['0 = aucune', '10 = maximale']} /></div>
      <div className="field"><label>Moment</label><ToggleChips multi={false} options={Object.values(SYMPTOM_MOMENT_LABELS)} value={f.moment ? [SYMPTOM_MOMENT_LABELS[f.moment]] : []} onChange={(v) => onChange({ ...f, moment: pick(SYMPTOM_MOMENT_LABELS, v[0]) })} /></div>
      {!compact && <div className="field"><label>Déclencheur possible (facultatif)</label><ToggleChips multi={false} options={Object.values(SYMPTOM_TRIGGER_LABELS)} value={f.trigger ? [SYMPTOM_TRIGGER_LABELS[f.trigger]] : []} onChange={(v) => onChange({ ...f, trigger: pick(SYMPTOM_TRIGGER_LABELS, v[0]) })} /></div>}
      {!compact && f.trigger === 'specific_exercise' && <div className="field"><label>Exercice</label><input value={f.triggerDetail || ''} onChange={(e: any) => onChange({ ...f, triggerDetail: e.target.value || undefined })} placeholder="ex. Back squat" /></div>}
      <div className="field"><label>Commentaire (facultatif)</label><input value={f.comment || ''} onChange={(e: any) => onChange({ ...f, comment: e.target.value || undefined })} /></div>
    </>
  );
}

function SymptomSheet({ regionIds, date, defaultMoment, onClose, onSaved }: { regionIds: string[]; date: string; defaultMoment?: SymptomMoment; onClose: () => void; onSaved: () => void }) {
  const [group, setGroup] = useState<Fields>({ type: 'pain', moment: defaultMoment });
  const [own, setOwn] = useState<Record<string, Fields | undefined>>({});
  const [open, setOpen] = useState<string | null>(null);
  // Épisode actif existant (même région, même type) : poursuivi par défaut, modifiable
  const typeOf = (id: string) => (own[id]?.type ?? group.type ?? 'pain');
  const activeFor = (id: string) => episodes().find((e) => e.status === 'active' && e.regionId === id && e.type === typeOf(id));
  const [cont, setCont] = useState<Record<string, boolean>>({});
  const sessions = getState().logs.filter((l) => l.date === date && l.status !== 'skipped');
  const recs = logsOn(date);
  const [link, setLink] = useState<string>('');
  const save = async () => {
    const drafts: SymptomDraft[] = regionIds.map((id) => {
      const f = { ...group, ...(own[id] || {}) };
      const a = activeFor(id);
      return { regionId: id, ...f, continueEpisodeId: a && cont[id] !== false ? a.id : null };
    });
    const links = link.startsWith('s:') ? { sessionLogId: link.slice(2) } : link.startsWith('r:') ? { recoveryLogId: link.slice(2) } : {};
    const r = await saveSymptoms(drafts, date, links);
    toast(`${r.created} épisode(s) créé(s)${r.continued ? `, ${r.continued} suivi(s) mis à jour` : ''}`);
    onSaved();
  };
  return (
    <Sheet title={`${regionIds.length} région(s) · ${formatShort(date)}`} onClose={onClose}>
      <p className="small muted" style={{ marginTop: -6 }}>Seule la région est indispensable : vous pouvez enregistrer tout de suite et compléter plus tard.</p>
      <button className="btn primary block mt12" onClick={save}><Icon name="check" /> Enregistrer</button>
      <div className="section-title mt16"><h3>Caractéristiques communes</h3></div>
      <div className="card"><FieldsEditor f={group} onChange={setGroup} /></div>
      <div className="section-title mt16"><h3>Par région</h3></div>
      <div className="card tight">
        {regionIds.map((id) => {
          const a = activeFor(id); const o = own[id];
          return (
            <div key={id} className="list-item" style={{ display: 'block' }}>
              <div className="row between">
                <div><div className="bold">{regionLabel(id)}</div><div className="xs muted">{o ? 'Caractéristiques personnalisées' : 'Caractéristiques communes'}{o?.intensity !== undefined ? ` · ${o.intensity}/10` : ''}{o?.type ? ` · ${SYMPTOM_TYPE_LABELS[o.type]}` : ''}</div></div>
                <button className="btn sm" onClick={() => { if (!o) setOwn({ ...own, [id]: { ...group } }); setOpen(open === id ? null : id); }}>{open === id ? 'Fermer' : 'Personnaliser'}</button>
              </div>
              {a && (
                <label className="row mt8 small" style={{ gap: 8 }}>
                  <input type="checkbox" checked={cont[id] !== false} onChange={(e: any) => setCont({ ...cont, [id]: e.target.checked })} style={{ width: 20, height: 20 }} />
                  <span>Ajouter au suivi en cours (depuis le {formatShort(a.startDate)}) — décocher pour un nouvel épisode</span>
                </label>
              )}
              {open === id && o && (
                <div className="card soft tight mt8">
                  <FieldsEditor f={o} onChange={(f) => setOwn({ ...own, [id]: f })} />
                  <button className="btn sm mt8" onClick={() => { const n = { ...own }; delete n[id]; setOwn(n); setOpen(null); }}>Revenir aux caractéristiques communes</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {(sessions.length > 0 || recs.length > 0) && (
        <div className="field mt16"><label>Associer à (facultatif)</label>
          <select value={link} onChange={(e: any) => setLink(e.target.value)}>
            <option value="">Aucune association</option>
            {sessions.map((s) => <option key={s.id} value={`s:${s.id}`}>Séance · {s.plannedSnapshot.name}</option>)}
            {recs.map((r) => <option key={r.id} value={`r:${r.id}`}>Activité de récupération · {defById(r.activityId).name}</option>)}
          </select>
          <p className="xs muted mt8">Simple lien de contexte : aucune cause n’est déduite.</p>
        </div>
      )}
      <button className="btn primary block mt16" onClick={save}><Icon name="check" /> Enregistrer</button>
    </Sheet>
  );
}

/* ------------------------------ Cartes, épisodes ------------------------------ */

const statusChip = (s: EpisodeStatus) => <span className={`chip ${s === 'active' ? 'green' : s === 'resolved' ? 'completed' : 'upcoming'}`}>{EPISODE_STATUS_LABELS[s]}</span>;

function EpisodeCard({ e }: { e: SymptomEpisode }) {
  const last = lastWithIntensity(e.id); const first = firstWithIntensity(e.id); const tr = trend(e.id);
  const n = observationsOf(e.id).length;
  return (
    <button className="card tight" style={{ textAlign: 'left', width: '100%' }} onClick={() => openEpisode(e.id)}>
      <div className="row between"><span className="bold">{episodeTitle(e)}</span>{statusChip(e.status)}</div>
      <div className="small muted mt8">Depuis le {formatShort(e.startDate)}{e.resolvedDate ? ` · résolu le ${formatShort(e.resolvedDate)}` : ''} · {n} observation(s)</div>
      <div className="small mt8">Intensité : {first ? `${first.intensity}/10` : 'non renseignée'} → {last ? <b>{last.intensity}/10</b> : 'non renseignée'}{last ? <span className="muted"> ({formatShort(last.date)})</span> : null}{tr ? <span className="muted"> · {TREND_LABEL[tr]}</span> : null}</div>
    </button>
  );
}

function EpisodesView() {
  useData();
  const [status, setStatus] = useState<EpisodeStatus | 'all'>('active');
  const [type, setType] = useState<SymptomType | ''>('');
  const [region, setRegion] = useState('');
  const [period, setPeriod] = useState<'30' | '90' | 'all'>('all');
  const from = period === 'all' ? '' : addDays(todayISO(), -Number(period));
  const list = episodes().filter((e) => (status === 'all' || e.status === status) && (!type || e.type === type) && (!region || e.regionId === region || regionById(e.regionId).base === region) && (!from || (lastObservation(e.id)?.date || e.startDate) >= from))
    .sort((a, b) => (lastObservation(b.id)?.date || b.startDate).localeCompare(lastObservation(a.id)?.date || a.startDate));
  const usedRegions = Array.from(new Set(episodes().map((e) => e.regionId)));
  const legacy = legacyPains();
  return (
    <>
      <div className="mt12 hscroll">
        {([['active', 'Actifs'], ['resolved', 'Résolus'], ['archived', 'Archivés'], ['all', 'Tous']] as const).map(([k, l]) => <button key={k} className={`toggle-chip${status === k ? ' on' : ''}`} onClick={() => setStatus(k)}>{l} ({k === 'all' ? episodes().length : episodes().filter((e) => e.status === k).length})</button>)}
      </div>
      <div className="grid3 mt8">
        <select value={type} onChange={(e: any) => setType(e.target.value)} aria-label="Filtrer par type"><option value="">Type</option>{(Object.keys(SYMPTOM_TYPE_LABELS) as SymptomType[]).map((t) => <option key={t} value={t}>{SYMPTOM_TYPE_LABELS[t]}</option>)}</select>
        <select value={region} onChange={(e: any) => setRegion(e.target.value)} aria-label="Filtrer par région"><option value="">Région</option>{usedRegions.map((id) => <option key={id} value={id}>{regionLabel(id)}</option>)}</select>
        <select value={period} onChange={(e: any) => setPeriod(e.target.value)} aria-label="Période"><option value="all">Toute période</option><option value="30">30 jours</option><option value="90">90 jours</option></select>
      </div>
      <div className="stack mt12">
        {list.length === 0 && <div className="card empty small">Aucun épisode pour ces filtres.</div>}
        {list.map((e) => <EpisodeCard key={e.id} e={e} />)}
      </div>
      {legacy.length > 0 && <LegacySection items={legacy} />}
    </>
  );
}

function LegacySection({ items }: { items: LegacyPain[] }) {
  const [conv, setConv] = useState<LegacyPain | null>(null);
  return (
    <div className="section">
      <div className="section-title"><h3>Douleurs saisies avant la carte ({items.length})</h3></div>
      <p className="xs muted mb8">Conservées telles quelles. Vous pouvez en convertir une en épisode en choisissant vous-même la région ; une correspondance n’est proposée que si le texte est explicite.</p>
      <div className="card tight">
        {items.map((lp) => (
          <div key={`${lp.date}-${lp.index}`} className="list-item">
            <span className="grow"><b>{lp.location || 'Non précisée'}</b> <span className="muted small">· {formatDayShort(lp.date)} · {lp.intensity}/10</span>{lp.comment && <div className="xs muted">{lp.comment}</div>}</span>
            {lp.convertedEpisodeId && episodeById(lp.convertedEpisodeId) ? <button className="btn sm ghost" onClick={() => openEpisode(lp.convertedEpisodeId!)}>Voir l’épisode</button> : <button className="btn sm" onClick={() => setConv(lp)}>Convertir</button>}
          </div>
        ))}
      </div>
      {conv && <ConvertSheet lp={conv} onClose={() => setConv(null)} />}
    </div>
  );
}

function ConvertSheet({ lp, onClose }: { lp: LegacyPain; onClose: () => void }) {
  const [sel, setSelLocal] = useState<string[]>(lp.suggestion ? [lp.suggestion] : []);
  const [view, setV] = useState<'front' | 'back'>('front');
  const [zoom, setZ] = useState<Zoom>('all');
  const [active, setActive] = useState(false);
  return (
    <Sheet title="Convertir en épisode" onClose={onClose}>
      <p className="small">« <b>{lp.location || 'Non précisée'}</b> », {lp.intensity}/10, le {formatShort(lp.date)}</p>
      <p className="xs muted mt8">{lp.suggestion ? `Correspondance proposée : ${regionLabel(lp.suggestion)} (modifiable).` : 'Aucune correspondance explicite : choisissez la région (côté compris).'}</p>
      <div className="seg mt12"><button className={view === 'front' ? 'on' : ''} onClick={() => setV('front')}>Face</button><button className={view === 'back' ? 'on' : ''} onClick={() => setV('back')}>Dos</button></div>
      <BodyFigure view={view} selected={sel} onToggle={(id) => setSelLocal([id])} height={380} zoom={zoom} />
      <div className="row mt8"><ZoomSeg zoom={zoom} onChange={setZ} /></div>
      <RegionList selected={sel} onToggle={(id) => setSelLocal([id])} />
      <label className="row mt12 small" style={{ gap: 8 }}><input type="checkbox" checked={active} onChange={(e: any) => setActive(e.target.checked)} style={{ width: 20, height: 20 }} /><span>Ce symptôme est toujours présent (épisode actif)</span></label>
      <button className="btn primary block mt16" disabled={sel.length !== 1} onClick={async () => { await convertLegacy(lp, sel[0], 'pain', active); toast('Épisode créé ; la saisie d’origine est conservée'); onClose(); }}>Convertir{sel[0] ? ` : ${regionLabel(sel[0])}` : ''}</button>
    </Sheet>
  );
}

/* ------------------------------ Détail d'un épisode ------------------------------ */

export function EpisodeSheetHost() {
  const b = useBody(); useData();
  if (!b.episodeSheet) return null;
  const e = episodeById(b.episodeSheet);
  if (!e) return null;
  return <EpisodeSheet e={e} />;
}

function EpisodeSheet({ e }: { e: SymptomEpisode }) {
  const obs = observationsOf(e.id).slice().reverse();
  const [addDate, setAddDate] = useState(todayISO());
  const pick = <T extends string>(labels: Record<T, string>, v: string | undefined): T | undefined => (Object.keys(labels) as T[]).find((k) => labels[k] === v);
  return (
    <Sheet title={regionLabel(e.regionId)} onClose={closeEpisode}>
      <div className="row between" style={{ marginTop: -6 }}><span className="small muted">Depuis le {formatShort(e.startDate)}{e.resolvedDate ? ` · résolu le ${formatShort(e.resolvedDate)}` : ''}</span>{statusChip(e.status)}</div>
      <div className="card mt12">
        <div className="field"><label>Type</label><ToggleChips multi={false} options={Object.values(SYMPTOM_TYPE_LABELS)} value={[SYMPTOM_TYPE_LABELS[e.type]]} onChange={(v) => { const t = pick(SYMPTOM_TYPE_LABELS, v[0]); if (t) void updateEpisode(e, { type: t }); }} /></div>
        <div className="field"><label>Déclencheur possible</label><ToggleChips multi={false} options={Object.values(SYMPTOM_TRIGGER_LABELS)} value={e.trigger ? [SYMPTOM_TRIGGER_LABELS[e.trigger]] : []} onChange={(v) => void updateEpisode(e, { trigger: pick(SYMPTOM_TRIGGER_LABELS, v[0]) })} /></div>
        {e.legacyRef && <p className="xs muted mt8">Converti depuis la saisie « {e.legacyRef.location} » du {formatShort(e.legacyRef.date)}.</p>}
      </div>
      <div className="btn-row mt12">
        {e.status === 'active' && <button className="btn sage" onClick={async () => { await resolveEpisode(e, todayISO()); toast('Épisode marqué comme résolu'); }}><Icon name="check" /> Résolu</button>}
        {e.status !== 'active' && <button className="btn" onClick={() => reactivateEpisode(e)}>Réactiver</button>}
        {e.status === 'resolved' && <button className="btn" onClick={async () => { await recurEpisode(e, todayISO()); toast('Nouvel épisode créé (récidive)'); closeEpisode(); }}>Récidive</button>}
        {e.status !== 'archived' && <button className="btn" onClick={() => archiveEpisode(e)}>Archiver</button>}
      </div>
      <div className="section-title mt16"><h3>Observations ({obs.length})</h3></div>
      <div className="row" style={{ gap: 8 }}>
        <input type="date" value={addDate} max={todayISO()} onChange={(ev: any) => setAddDate(ev.target.value)} style={{ flex: 1 }} />
        <button className="btn sm" onClick={() => addObservation(e.id, addDate || todayISO())}><Icon name="plus" /> Observation</button>
      </div>
      <div className="stack mt8">{obs.map((o) => <ObservationRow key={o.id} o={o} />)}</div>
      <button className="btn danger block mt16" onClick={async () => { if (await confirmDialog('Supprimer cet épisode ?', `L’épisode et ses ${obs.length} observation(s) seront supprimés. Pour le garder sans l’afficher, préférez « Archiver ».`, { ok: 'Supprimer', danger: true })) { await deleteEpisode(e); closeEpisode(); toast('Épisode supprimé'); } }}><Icon name="trash" /> Supprimer l’épisode</button>
      <button className="btn primary block mt8" onClick={closeEpisode}>Terminé</button>
    </Sheet>
  );
}

function ObservationRow({ o }: { o: SymptomObservation }) {
  const [edit, setEdit] = useState(false);
  const pick = (v?: string) => (Object.keys(SYMPTOM_MOMENT_LABELS) as SymptomMoment[]).find((k) => SYMPTOM_MOMENT_LABELS[k] === v);
  const sess = o.sessionLogId ? getState().logs.find((l) => l.id === o.sessionLogId) : undefined;
  const rec = o.recoveryLogId ? getState().recoveryLogs.find((l) => l.id === o.recoveryLogId) : undefined;
  return (
    <div className="card tight">
      <div className="row between">
        <span><b>{formatDayShort(o.date)}</b> · {o.intensity !== undefined ? `${o.intensity}/10` : <span className="muted">intensité non renseignée</span>}{o.moment ? <span className="muted"> · {SYMPTOM_MOMENT_LABELS[o.moment]}</span> : null}</span>
        <button className="icon-btn plain" style={{ width: 34, height: 34 }} onClick={() => setEdit(!edit)} aria-label="Modifier l’observation"><Icon name="edit" size={16} /></button>
      </div>
      {o.comment && !edit && <div className="small mt8">{o.comment}</div>}
      {(sess || rec) && <div className="xs muted mt8">Associée à : {sess ? `séance « ${sess.plannedSnapshot.name} »` : `récupération « ${defById(rec!.activityId).name} »`}</div>}
      {edit && (
        <div className="mt8">
          <Scale min={0} max={10} value={o.intensity} onChange={(v) => updateObservation(o, { intensity: v })} />
          <div className="mt8"><ToggleChips multi={false} options={Object.values(SYMPTOM_MOMENT_LABELS)} value={o.moment ? [SYMPTOM_MOMENT_LABELS[o.moment]] : []} onChange={(v) => updateObservation(o, { moment: pick(v[0]) })} /></div>
          <input className="mt8" type="date" value={o.date} max={todayISO()} onChange={(e: any) => e.target.value && updateObservation(o, { date: e.target.value })} />
          <input className="mt8" placeholder="Commentaire" defaultValue={o.comment || ''} onBlur={(e: any) => updateObservation(o, { comment: e.target.value || undefined })} />
          <button className="btn sm danger mt8" onClick={async () => { if (await confirmDialog('Supprimer cette observation ?', undefined, { ok: 'Supprimer', danger: true })) await deleteObservation(o.id); }}>Supprimer l’observation</button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Symptômes à suivre (check-in) ------------------------------ */

export function ActiveSymptomsSection({ date, onLocate }: { date: string; onLocate: () => void }) {
  const data = useData();
  const [group, setGroup] = useState(false);
  const act = activeEpisodes().filter((e) => e.startDate <= date);
  if (!act.length) return null;
  const collapsed = !!data.settings.ui?.symptomsCollapsed;
  const updatedToday = act.filter((e) => observationsOf(e.id).some((o) => o.date === date && typeof o.intensity === 'number')).length;
  return (
    <div className="section" style={{ marginTop: 14 }}>
      <div className="section-title">
        <button className="row" style={{ gap: 6 }} aria-expanded={!collapsed} onClick={() => saveSettings({ ui: { ...(data.settings.ui || {}), symptomsCollapsed: !collapsed } })}>
          <span style={{ display: 'grid', transform: collapsed ? '' : 'rotate(90deg)', transition: 'transform .15s' }}><Icon name="chev" size={16} /></span>
          <h3>Symptômes à suivre ({act.length}){collapsed ? ` · ${updatedToday} mis à jour` : ''}</h3>
        </button>
        <button className="small bold" style={{ color: 'var(--sage-d)' }} onClick={onLocate}>+ Nouveau</button>
      </div>
      {collapsed ? null : <>
      {act.length > 1 && <button className="btn sm block mb8" onClick={() => setGroup(true)}>Mise à jour groupée ({act.length})</button>}
      <div className="stack">
        {act.map((e) => {
          const todayObs = observationsOf(e.id).filter((o) => o.date === date && typeof o.intensity === 'number').pop();
          const last = lastWithIntensity(e.id, date);
          return (
            <div key={e.id} className="card tight" data-episode={e.id}>
              <div className="row between">
                <button className="grow" style={{ textAlign: 'left' }} onClick={() => openEpisode(e.id)}><div className="bold">{episodeTitle(e)}</div>
                  <div className="xs muted">{last ? `Dernière intensité : ${last.intensity}/10 le ${formatShort(last.date)}` : 'Aucune intensité renseignée'}</div></button>
                <button className="btn sm" onClick={async () => { await resolveEpisode(e, date); toast(`${regionLabel(e.regionId)} : résolu`); }}>Résolu</button>
              </div>
              <div className="mt8">
                <div className="xs muted mb8">{todayObs ? `Intensité du ${formatShort(date)} : ${todayObs.intensity}/10 (toucher à nouveau pour effacer)` : `Mettre à jour pour le ${formatShort(date)} :`}</div>
                <Scale min={0} max={10} value={todayObs?.intensity} onChange={(v) => quickIntensity(e.id, date, v)} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="xs muted mt8">Sans mise à jour, rien n’est enregistré : l’absence de saisie ne signifie ni amélioration ni stabilité.</p>
      </>}
      {group && <GroupUpdateSheet date={date} onClose={() => setGroup(false)} />}
    </div>
  );
}

function GroupUpdateSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const act = activeEpisodes().filter((e) => e.startDate <= date);
  const [sel, setSelLocal] = useState<string[]>(act.map((e) => e.id));
  const [intensity, setIntensity] = useState<number | undefined>(undefined);
  const [moment, setMoment] = useState<SymptomMoment | undefined>(undefined);
  return (
    <Sheet title={`Mise à jour groupée · ${formatShort(date)}`} onClose={onClose}>
      <p className="small muted" style={{ marginTop: -6 }}>La même valeur est appliquée aux symptômes cochés. Les autres ne reçoivent rien.</p>
      <div className="card tight mt12">
        {act.map((e) => <label key={e.id} className="list-item" style={{ cursor: 'pointer' }}><input type="checkbox" checked={sel.includes(e.id)} onChange={() => setSelLocal(sel.includes(e.id) ? sel.filter((x) => x !== e.id) : [...sel, e.id])} style={{ width: 20, height: 20 }} /><span className="grow">{episodeTitle(e)}<div className="xs muted">{(() => { const l = lastWithIntensity(e.id, date); return l ? `Dernière : ${l.intensity}/10 le ${formatShort(l.date)}` : 'Aucune intensité'; })()}</div></span></label>)}
      </div>
      <div className="field mt12"><div className="scale-label"><span className="lbl">Intensité</span><span className="small muted">{intensity !== undefined ? `${intensity}/10` : 'non renseignée'}</span></div><Scale min={0} max={10} value={intensity} onChange={setIntensity} /></div>
      <div className="field"><label>Moment (facultatif)</label><ToggleChips multi={false} options={Object.values(SYMPTOM_MOMENT_LABELS)} value={moment ? [SYMPTOM_MOMENT_LABELS[moment]] : []} onChange={(v) => setMoment((Object.keys(SYMPTOM_MOMENT_LABELS) as SymptomMoment[]).find((k) => SYMPTOM_MOMENT_LABELS[k] === v[0]))} /></div>
      <button className="btn primary block mt16" disabled={!sel.length || (intensity === undefined && !moment)} onClick={async () => { for (const id of sel) await quickUpdate(id, date, { intensity, moment }); toast(`${sel.length} symptôme(s) mis à jour`); onClose(); }}>Appliquer à {sel.length} symptôme(s)</button>
    </Sheet>
  );
}

/* ------------------------------ Sélecteur de régions (activités de récupération) ------------------------------ */

export function RegionPickerSheet({ value, onSave, onClose, title = 'Régions corporelles' }: { value: string[]; onSave: (ids: string[]) => void; onClose: () => void; title?: string }) {
  const [sel, setSelLocal] = useState<string[]>(value);
  const [view, setV] = useState<'front' | 'back'>('front');
  const [zoom, setZ] = useState<Zoom>('all');
  const toggle = (id: string) => setSelLocal(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="seg"><button className={view === 'front' ? 'on' : ''} onClick={() => setV('front')}>Face</button><button className={view === 'back' ? 'on' : ''} onClick={() => setV('back')}>Dos</button></div>
      <div className="row mt8"><ZoomSeg zoom={zoom} onChange={setZ} /></div>
      <BodyFigure view={view} selected={sel} onToggle={toggle} height={400} zoom={zoom} />
      <SelectionPills sel={sel} onRemove={toggle} onClear={() => setSelLocal([])} />
      <RegionList selected={sel} onToggle={toggle} />
      <button className="btn primary block mt16" onClick={() => onSave(sel)}>Valider ({sel.length})</button>
    </Sheet>
  );
}

