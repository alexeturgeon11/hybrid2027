/**
 * Wellness › Soins & Réhabilitation (v1.1.3) : Consultations, Réhabilitation, Restrictions.
 * Les feuilles (consultation, prescription, restriction) sont globales : elles s'ouvrent depuis
 * Wellness, les détails d'une activité de récupération, Aujourd'hui ou le programme.
 */
import { useState, useSyncExternalStore } from 'react';
import { Icon, Scale, Sheet, ToggleChips, confirmDialog, toast, useData } from '../ui/kit';
import { getState } from '../db';
import { formatDayShort, formatShort, todayISO, addDays, mondayOf, isoDow } from '../logic/dates';
import {
  activeRestrictions, archiveRestriction, clearCompletion, completionsOf, createPrescription, deleteVisit, dueSlots, FREQ_DEFAULT_DAYS, frequencyLabel,
  liftRestriction, logAsNeeded, paramsText, prescriptionById, prescriptions, proLabel, prolongRestriction, reactivateRestriction, rehabForDate, restrictionActiveOn,
  restrictions, restrictionWarnings, revisePrescription, saveRestriction, saveVisit, setCompletion, toggleDone, updatePrescriptionMeta, versionOn, versionsOf, visitById, visits,
} from '../logic/care';
import type { RehabDayItem } from '../logic/care';
import { episodeTitle, episodes, regionLabel } from '../logic/body';
import { RegionPickerSheet } from './BodyMap';
import type { CareVisit, ProType, RehabCompletion, RehabFrequency, RehabParams, RehabPrescription, RestrictionActivityType, TrainingRestriction } from '../types';
import { PRO_TYPE_LABELS, RESTRICTION_ACTIVITY_LABELS } from '../types';

/* ------------------------------ État global des feuilles ------------------------------ */

type SheetState =
  | null
  | { kind: 'visit'; visit: Partial<CareVisit> }
  | { kind: 'rx'; id?: string; init?: Partial<RehabPrescription> }
  | { kind: 'restriction'; id?: string; init?: Partial<TrainingRestriction> }
  | { kind: 'completion'; pid: string; date: string; slot: number };
let cs = { tab: 'visits' as 'visits' | 'rehab' | 'restrictions', stack: [] as SheetState[] };
const cl = new Set<() => void>(); let crev = 0;
const cemit = () => { crev++; cl.forEach((l) => l()); };
const useCare = () => { useSyncExternalStore((cb) => { cl.add(cb); return () => { cl.delete(cb); }; }, () => crev); return cs; };
const push = (s: SheetState) => { cs = { ...cs, stack: [...cs.stack, s] }; cemit(); };
const pop = () => { cs = { ...cs, stack: cs.stack.slice(0, -1) }; cemit(); };
export const setCareTab = (tab: typeof cs.tab) => { cs = { ...cs, tab }; cemit(); };
export const openVisit = (visit: Partial<CareVisit>) => push({ kind: 'visit', visit });
export const openPrescription = (id?: string, init?: Partial<RehabPrescription>) => push({ kind: 'rx', id, init });
export const openRestriction = (id?: string, init?: Partial<TrainingRestriction>) => push({ kind: 'restriction', id, init });

export function CareSheetHost() {
  const c = useCare(); useData();
  return <>{c.stack.map((s, i) => s && (
    s.kind === 'visit' ? <VisitSheet key={i} init={s.visit} /> :
    s.kind === 'rx' ? <PrescriptionSheet key={i} id={s.id} init={s.init} /> :
    s.kind === 'restriction' ? <RestrictionSheet key={i} id={s.id} init={s.init} /> :
    <CompletionSheet key={i} pid={s.pid} date={s.date} slot={s.slot} />
  ))}</>;
}

/* ------------------------------ Vue principale ------------------------------ */

export function CareView({ date }: { date: string }) {
  const c = useCare(); useData();
  const nAct = activeRestrictions(todayISO()).length;
  return (
    <>
      <div className="seg">
        <button className={c.tab === 'visits' ? 'on' : ''} onClick={() => setCareTab('visits')}>Consultations</button>
        <button className={c.tab === 'rehab' ? 'on' : ''} onClick={() => setCareTab('rehab')}>Réhabilitation</button>
        <button className={c.tab === 'restrictions' ? 'on' : ''} onClick={() => setCareTab('restrictions')}>Restrictions{nAct ? ` · ${nAct}` : ''}</button>
      </div>
      <div className="mt12">
        {c.tab === 'visits' && <VisitsView />}
        {c.tab === 'rehab' && <RehabView date={date} />}
        {c.tab === 'restrictions' && <RestrictionsView />}
      </div>
      <p className="xs muted center mt16">Consignation personnelle : l’application ne génère aucune recommandation médicale et ne modifie jamais la programmation sportive.</p>
    </>
  );
}

/* ------------------------------ Consultations ------------------------------ */

function VisitsView() {
  useData();
  const [pro, setPro] = useState<ProType | ''>('');
  const [region, setRegion] = useState('');
  const [period, setPeriod] = useState<'all' | '30' | '90'>('all');
  const t = todayISO(); const from = period === 'all' ? '' : addDays(t, -Number(period));
  const all = visits().filter((v) => (!pro || v.proType === pro) && (!region || v.regionIds?.includes(region)));
  const upcoming = all.filter((v) => v.status === 'planned').sort((a, b) => a.date.localeCompare(b.date));
  const past = all.filter((v) => v.status === 'done' && (!from || v.date >= from));
  const regions = Array.from(new Set(getState().careVisits.flatMap((v) => v.regionIds || [])));
  return (
    <>
      <button className="btn primary block" onClick={() => openVisit({ date: t, status: 'done' })}><Icon name="plus" /> Consultation</button>
      <div className="grid3 mt12">
        <select value={pro} onChange={(e: any) => setPro(e.target.value)} aria-label="Professionnel"><option value="">Professionnel</option>{(Object.keys(PRO_TYPE_LABELS) as ProType[]).map((k) => <option key={k} value={k}>{PRO_TYPE_LABELS[k]}</option>)}</select>
        <select value={region} onChange={(e: any) => setRegion(e.target.value)} aria-label="Région"><option value="">Région</option>{regions.map((r) => <option key={r} value={r}>{regionLabel(r)}</option>)}</select>
        <select value={period} onChange={(e: any) => setPeriod(e.target.value)} aria-label="Période"><option value="all">Toute période</option><option value="30">30 jours</option><option value="90">90 jours</option></select>
      </div>
      <div className="section"><div className="section-title"><h3>À venir ({upcoming.length})</h3></div>
        <div className="stack">{upcoming.length ? upcoming.map((v) => <VisitCard key={v.id} v={v} />) : <div className="card tight small muted">Aucune consultation prévue.</div>}</div>
      </div>
      <div className="section"><div className="section-title"><h3>Réalisées ({past.length})</h3></div>
        <div className="stack">{past.length ? past.map((v) => <VisitCard key={v.id} v={v} />) : <div className="card tight small muted">Aucune consultation enregistrée.</div>}</div>
      </div>
    </>
  );
}

function VisitCard({ v }: { v: CareVisit }) {
  const nRx = getState().rehabPrescriptions.filter((p) => p.visitId === v.id).length;
  const nRs = getState().restrictions.filter((r) => r.visitId === v.id).length;
  const overdue = v.status === 'planned' && v.date < todayISO();
  return (
    <button className="card tight" style={{ textAlign: 'left', width: '100%' }} onClick={() => openVisit(v)} data-visit={v.id}>
      <div className="row between"><span className="bold">{proLabel(v)}{v.proName ? <span className="muted"> · {v.proName}</span> : null}</span><span className={`chip ${v.status === 'done' ? 'completed' : overdue ? 'yellow' : 'upcoming'}`}>{v.status === 'done' ? 'Réalisée' : overdue ? 'À confirmer' : 'À venir'}</span></div>
      <div className="small muted mt8">{formatDayShort(v.date)}{v.reason ? ` · ${v.reason}` : ''}</div>
      {(v.regionIds?.length || nRx || nRs) ? <div className="xs muted mt8">{[v.regionIds?.length && v.regionIds.map(regionLabel).join(', '), nRx && `${nRx} prescription(s)`, nRs && `${nRs} restriction(s)`].filter(Boolean).join(' · ')}</div> : null}
    </button>
  );
}

function EpisodePicker({ value, onChange, regionIds }: { value: string[]; onChange: (v: string[]) => void; regionIds?: string[] }) {
  const all = episodes().slice().sort((a, b) => (a.status === 'active' ? -1 : 1) - (b.status === 'active' ? -1 : 1) || b.startDate.localeCompare(a.startDate));
  const rel = regionIds?.length ? all.filter((e) => regionIds.includes(e.regionId) || value.includes(e.id)) : all;
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? all : rel;
  if (!all.length) return <p className="xs muted">Aucun symptôme suivi dans la carte corporelle.</p>;
  return (
    <>
      <div className="toggle-chips">{list.slice(0, 30).map((e) => <button key={e.id} className={`toggle-chip${value.includes(e.id) ? ' on' : ''}`} style={{ minHeight: 36, padding: '6px 10px', fontSize: 13 }} onClick={() => onChange(value.includes(e.id) ? value.filter((x) => x !== e.id) : [...value, e.id])}>{episodeTitle(e)}{e.status !== 'active' ? ` (${e.status === 'resolved' ? 'résolu' : 'archivé'})` : ''}</button>)}</div>
      {regionIds?.length && rel.length < all.length ? <button className="small bold mt8" style={{ color: 'var(--sage-d)' }} onClick={() => setShowAll(!showAll)}>{showAll ? 'Seulement les régions choisies' : `Tous les symptômes (${all.length})`}</button> : null}
      <p className="xs muted mt8">Simple association : aucun symptôme n’est créé, résolu ou modifié.</p>
    </>
  );
}

function RegionsField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="field">
      <label>Régions corporelles</label>
      {value.length > 0 && <div className="toggle-chips mb8">{value.map((id) => <span key={id} className="chip">{regionLabel(id)}</span>)}</div>}
      <button className="btn sm" onClick={() => setOpen(true)}><Icon name="recovery" /> {value.length ? 'Modifier sur la carte' : 'Choisir sur la carte'}</button>
      {open && <RegionPickerSheet value={value} onClose={() => setOpen(false)} onSave={(v) => { onChange(v); setOpen(false); }} />}
    </div>
  );
}

const TA = ({ label, value, onChange, placeholder }: { label: string; value?: string; onChange: (v: string | undefined) => void; placeholder?: string }) => (
  <div className="field"><label>{label}</label><textarea style={{ minHeight: 64 }} value={value || ''} placeholder={placeholder} onChange={(e: any) => onChange(e.target.value || undefined)} /></div>
);

function VisitSheet({ init }: { init: Partial<CareVisit> }) {
  useData();
  const stored = init.id ? visitById(init.id) : undefined;
  const [v, setV] = useState<Partial<CareVisit>>(stored || { proType: 'physio', status: 'done', date: todayISO(), ...init });
  const [more, setMore] = useState(!!stored);
  const u = (p: Partial<CareVisit>) => setV({ ...v, ...p });
  const future = (v.date || '') > todayISO();
  const save = async (andClose = true) => {
    if (!v.date || !v.proType) return undefined;
    const saved = await saveVisit({ ...(v as CareVisit), id: v.id || `visit-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, status: future ? 'planned' : (v.status || 'done') } as CareVisit);
    setV(saved);
    if (andClose) { toast(saved.status === 'done' ? 'Consultation enregistrée (activité de récupération liée)' : 'Consultation à venir enregistrée'); pop(); }
    return saved;
  };
  const linkedRx = v.id ? getState().rehabPrescriptions.filter((p) => p.visitId === v.id) : [];
  const linkedRs = v.id ? getState().restrictions.filter((r) => r.visitId === v.id) : [];
  const log = v.recoveryLogId ? getState().recoveryLogs.find((l) => l.id === v.recoveryLogId) : undefined;
  return (
    <Sheet title={stored ? proLabel(v as CareVisit) : 'Nouvelle consultation'} onClose={pop}>
      <div className="grid2">
        <div className="field"><label>Date</label><input type="date" value={v.date || ''} onChange={(e: any) => u({ date: e.target.value })} /></div>
        <div className="field"><label>Statut</label><div className="seg"><button className={!future && v.status !== 'planned' ? 'on' : ''} disabled={future} onClick={() => u({ status: 'done' })}>Réalisée</button><button className={future || v.status === 'planned' ? 'on' : ''} onClick={() => u({ status: 'planned' })}>À venir</button></div></div>
      </div>
      <div className="field"><label>Professionnel</label><ToggleChips multi={false} options={Object.values(PRO_TYPE_LABELS)} value={v.proType ? [PRO_TYPE_LABELS[v.proType]] : []} onChange={(x) => { const k = (Object.keys(PRO_TYPE_LABELS) as ProType[]).find((p) => PRO_TYPE_LABELS[p] === x[0]); if (k) u({ proType: k }); }} /></div>
      {v.proType === 'other' && <div className="field"><label>Type de professionnel</label><input value={v.proTypeLabel || ''} onChange={(e: any) => u({ proTypeLabel: e.target.value || undefined })} placeholder="ex. Podiatrie" /></div>}
      <p className="xs muted">{future || v.status === 'planned' ? 'À venir : elle ne sera comptée comme activité qu’une fois marquée réalisée.' : 'Réalisée : une activité de récupération liée est enregistrée une seule fois.'}</p>
      <button className="btn primary block mt12" disabled={!v.date || !v.proType} onClick={() => save()}><Icon name="check" /> Enregistrer</button>
      {!more ? <button className="btn ghost block mt8" onClick={() => setMore(true)}>Plus de détails (facultatif)</button> : (
        <>
          <div className="card mt16">
            <div className="field"><label>Nom du professionnel</label><input value={v.proName || ''} onChange={(e: any) => u({ proName: e.target.value || undefined })} /></div>
            <div className="field"><label>Motif</label><input value={v.reason || ''} onChange={(e: any) => u({ reason: e.target.value || undefined })} placeholder="ex. douleur au mollet gauche" /></div>
            <RegionsField value={v.regionIds || []} onChange={(r) => u({ regionIds: r.length ? r : undefined })} />
            <div className="field"><label>Symptômes associés</label><EpisodePicker value={v.episodeIds || []} regionIds={v.regionIds} onChange={(x) => u({ episodeIds: x.length ? x : undefined })} /></div>
            <TA label="Observations du professionnel" value={v.observations} onChange={(x) => u({ observations: x })} />
            <TA label="Traitements effectués" value={v.treatments} onChange={(x) => u({ treatments: x })} />
            <TA label="Recommandations" value={v.recommendations} onChange={(x) => u({ recommendations: x })} />
            <TA label="Notes" value={v.notes} onChange={(x) => u({ notes: x })} />
            <div className="field"><label>Prochain rendez-vous</label><input type="date" value={v.nextVisitDate || ''} onChange={(e: any) => u({ nextVisitDate: e.target.value || undefined })} /></div>
            {v.nextVisitDate && v.nextVisitDate > todayISO() && !getState().careVisits.some((x) => x.status === 'planned' && x.date === v.nextVisitDate && x.proType === v.proType) && (
              <button className="btn sm mt8" onClick={async () => { await saveVisit({ id: `visit-${Date.now().toString(36)}`, date: v.nextVisitDate!, proType: v.proType!, proTypeLabel: v.proTypeLabel, proName: v.proName, status: 'planned', regionIds: v.regionIds, createdAt: '', updatedAt: '' } as CareVisit); toast('Rendez-vous ajouté aux consultations à venir'); }}>Ajouter ce rendez-vous à venir</button>
            )}
          </div>
          <div className="section-title mt16"><h3>Exercices prescrits ({linkedRx.length})</h3></div>
          <div className="card tight">
            {linkedRx.map((p) => <button key={p.id} className="list-item" onClick={() => openPrescription(p.id)}><span className="grow">{p.name}<div className="xs muted">{frequencyLabel(p.frequency)} · {paramsText(p)}</div></span><Icon name="chev" size={16} /></button>)}
            <button className="btn sm mt8" onClick={async () => { const s = await save(false); if (s) openPrescription(undefined, { visitId: s.id, proName: s.proName, regionIds: s.regionIds, episodeIds: s.episodeIds, startDate: s.date > todayISO() ? s.date : todayISO() }); }}><Icon name="plus" /> Prescrire un exercice</button>
          </div>
          <div className="section-title mt16"><h3>Restrictions ({linkedRs.length})</h3></div>
          <div className="card tight">
            {linkedRs.map((r) => <button key={r.id} className="list-item" onClick={() => openRestriction(r.id)}><span className="grow">{r.description}<div className="xs muted">{restrictionPeriod(r)}</div></span><Icon name="chev" size={16} /></button>)}
            <button className="btn sm mt8" onClick={async () => { const s = await save(false); if (s) openRestriction(undefined, { visitId: s.id, proName: s.proName, regionIds: s.regionIds, episodeIds: s.episodeIds, startDate: s.date }); }}><Icon name="plus" /> Ajouter une restriction</button>
          </div>
          {log && <p className="xs muted mt12">Activité de récupération liée : {proLabel(v as CareVisit)}, {formatShort(log.date)}.</p>}
          <button className="btn primary block mt16" onClick={() => save()}><Icon name="check" /> Enregistrer</button>
          {stored && <button className="btn danger block mt8" onClick={async () => {
            if (!(await confirmDialog('Supprimer cette consultation ?', `${log ? 'L’activité de récupération liée sera aussi retirée. ' : ''}Les prescriptions et restrictions créées depuis cette consultation sont conservées (sans lien).`, { ok: 'Supprimer', danger: true }))) return;
            await deleteVisit(stored, false); toast('Consultation supprimée'); pop();
          }}><Icon name="trash" /> Supprimer</button>}
        </>
      )}
    </Sheet>
  );
}

/* ------------------------------ Réhabilitation ------------------------------ */

function RehabView({ date }: { date: string }) {
  useData();
  const [status, setStatus] = useState<RehabPrescription['status'] | 'all'>('active');
  const [region, setRegion] = useState('');
  const list = prescriptions().filter((p) => (status === 'all' || p.status === status) && (!region || p.regionIds?.includes(region)));
  const regions = Array.from(new Set(getState().rehabPrescriptions.flatMap((p) => p.regionIds || [])));
  return (
    <>
      <div className="section-title"><h3>Prévu le {formatShort(date)}</h3></div>
      <RehabDayList date={date} />
      <div className="section">
        <div className="section-title"><h3>Prescriptions</h3><button className="small bold" style={{ color: 'var(--sage-d)' }} onClick={() => openPrescription(undefined, { startDate: todayISO() })}>+ Nouvelle</button></div>
        <div className="hscroll">{([['active', 'Actives'], ['paused', 'En pause'], ['ended', 'Terminées'], ['archived', 'Archivées'], ['all', 'Toutes']] as const).map(([k, l]) => <button key={k} className={`toggle-chip${status === k ? ' on' : ''}`} style={{ flex: 'none' }} onClick={() => setStatus(k)}>{l}</button>)}</div>
        {regions.length > 0 && <select className="mt8" value={region} onChange={(e: any) => setRegion(e.target.value)} aria-label="Région"><option value="">Toutes les régions</option>{regions.map((r) => <option key={r} value={r}>{regionLabel(r)}</option>)}</select>}
        <div className="stack mt12">
          {list.length === 0 && <div className="card tight small muted">Aucune prescription.</div>}
          {list.map((p) => (
            <button key={p.id} className="card tight rehab-card" style={{ textAlign: 'left', width: '100%' }} onClick={() => openPrescription(p.id)} data-rx={p.id}>
              <div className="row between"><span className="bold">{p.name}</span><span className={`chip ${p.status === 'active' ? 'green' : p.status === 'paused' ? 'yellow' : 'upcoming'}`}>{({ active: 'Active', paused: 'En pause', ended: 'Terminée', archived: 'Archivée' })[p.status]}</span></div>
              <div className="small muted mt8">{frequencyLabel(p.frequency)}{paramsText(p) ? ` · ${paramsText(p)}` : ''}</div>
              <div className="xs muted mt8">Depuis le {formatShort(p.startDate)}{p.endDate ? ` jusqu’au ${formatShort(p.endDate)}` : ''} · v{p.version}{p.regionIds?.length ? ` · ${p.regionIds.map(regionLabel).join(', ')}` : ''}</div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** Liste du jour : exercices dus (case à cocher), hebdomadaires flexibles et « au besoin ». Visuellement distincte du sport. */
export function RehabDayList({ date, compact }: { date: string; compact?: boolean }) {
  useData();
  const { due, flexible, asNeeded } = rehabForDate(date);
  if (!due.length && !flexible.length && !asNeeded.length) return compact ? null : <div className="card tight small muted">Aucun exercice de réhabilitation prévu ce jour.</div>;
  return (
    <div className="card rehab-card" data-rehab-day={date}>
      {due.map((it) => <RehabRow key={it.p.id} it={it} date={date} />)}
      {flexible.map((it) => (
        <div key={it.p.id} className="list-item" style={{ display: 'block' }}>
          <div className="row between"><button className="grow" style={{ textAlign: 'left' }} onClick={() => openPrescription(it.p.id)}><span className="bold">{it.p.name}</span><div className="xs muted">{frequencyLabel(it.version?.params.frequency || it.p.frequency)} · {it.weekDone ?? 0}/{it.weekTarget ?? '—'} cette semaine · pas prévu ce jour</div></button>
            {it.completions.length ? <span className="chip completed">Fait ✓</span> : <button className="btn sm" onClick={() => logAsNeeded(it.p, date)}>Fait</button>}</div>
        </div>
      ))}
      {asNeeded.length > 0 && (
        <details className="mt8"><summary className="small bold" style={{ color: 'var(--ink-2)' }}>Au besoin ({asNeeded.length}) ›</summary>
          {asNeeded.map((it) => <div key={it.p.id} className="list-item"><button className="grow" style={{ textAlign: 'left' }} onClick={() => openPrescription(it.p.id)}>{it.p.name}<div className="xs muted">{paramsText(it.version?.params || it.p) || 'Au besoin'}{it.completions.length ? ` · fait ${it.completions.length}× ce jour` : ''}</div></button><button className="btn sm" onClick={async () => { await logAsNeeded(it.p, date); toast(`${it.p.name} : enregistré`); }}>Fait</button></div>)}
        </details>
      )}
      <p className="xs muted mt8">Sans saisie, rien n’est considéré comme non réalisé. Ces exercices ne comptent pas dans les statistiques sportives.</p>
    </div>
  );
}

function RehabRow({ it, date }: { it: RehabDayItem; date: string }) {
  const params = it.version?.params || it.p;
  const slots = Array.from({ length: it.slots }, (_, i) => i + 1);
  return (
    <div className="list-item" style={{ display: 'block' }} data-rx-row={it.p.id}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <button className="grow" style={{ textAlign: 'left' }} onClick={() => openPrescription(it.p.id)}>
          <div className="bold">{params.name}</div>
          <div className="xs muted">{paramsText(params) || frequencyLabel(params.frequency)}{it.slots > 1 ? ` · ${it.slots} fois aujourd’hui` : ''}</div>
        </button>
        <div className="row" style={{ gap: 6 }}>
          {slots.map((s) => {
            const c = it.completions.find((x) => x.slot === s);
            const st = c?.status;
            return (
              <button key={s} className={`check${st === 'done' ? ' on' : ''}`} style={st === 'partial' ? { background: 'var(--yellow-l)', borderColor: 'var(--yellow)', color: '#8C6A16' } : st === 'not_done' ? { background: 'var(--card-2)', color: 'var(--muted)' } : undefined}
                aria-label={`${params.name}${it.slots > 1 ? ` (${s}/${it.slots})` : ''} : ${st === 'done' ? 'réalisé' : st === 'partial' ? 'partiel' : st === 'not_done' ? 'non réalisé' : 'à faire'}`} aria-pressed={st === 'done'}
                onClick={() => (st === 'partial' || st === 'not_done' ? push({ kind: 'completion', pid: it.p.id, date, slot: s }) : toggleDone(it.p, date, s))}>
                {st === 'partial' ? <span className="xs bold">½</span> : st === 'not_done' ? <span className="xs bold">✗</span> : <Icon name="check" />}
              </button>
            );
          })}
          <button className="icon-btn plain" style={{ width: 34, height: 34 }} aria-label={`Détails ${params.name}`} onClick={() => push({ kind: 'completion', pid: it.p.id, date, slot: 1 })}><Icon name="edit" size={16} /></button>
        </div>
      </div>
    </div>
  );
}

function CompletionSheet({ pid, date, slot }: { pid: string; date: string; slot: number }) {
  useData();
  const c = completionsOf(pid).find((x) => x.date === date && x.slot === slot);
  const [f, setF] = useState<Partial<RehabCompletion>>(c || { status: 'done' });
  const p = prescriptionById(pid);
  if (!p) return null;
  const v = versionOn(p, date);
  const n = (x: string) => (x.trim() === '' ? undefined : Number(x));
  return (
    <Sheet title={p.name} onClose={pop}>
      <p className="small muted" style={{ marginTop: -6 }}>{formatDayShort(date)}{dueSlots(p, date) > 1 ? ` · occurrence ${slot}` : ''} · prescrit : {paramsText(v?.params || p) || '—'} (v{v?.version ?? 1})</p>
      <div className="field"><label>Réalisation</label><div className="seg">{([['done', 'Réalisé'], ['partial', 'Partiel'], ['not_done', 'Non réalisé']] as const).map(([k, l]) => <button key={k} className={f.status === k ? 'on' : ''} onClick={() => setF({ ...f, status: k })}>{l}</button>)}</div></div>
      <div className="grid2">
        <div className="field"><label>Séries réalisées</label><input inputMode="numeric" value={f.setsDone ?? ''} onChange={(e: any) => setF({ ...f, setsDone: n(e.target.value) })} placeholder="—" /></div>
        <div className="field"><label>Répétitions</label><input value={f.repsDone ?? ''} onChange={(e: any) => setF({ ...f, repsDone: e.target.value === '' ? undefined : /^\d+$/.test(e.target.value) ? Number(e.target.value) : e.target.value })} placeholder="—" /></div>
        <div className="field"><label>Durée (s)</label><input inputMode="numeric" value={f.durationSec ?? ''} onChange={(e: any) => setF({ ...f, durationSec: n(e.target.value) })} placeholder="—" /></div>
        <div className="field"><label>Charge</label><input value={f.load ?? ''} onChange={(e: any) => setF({ ...f, load: e.target.value || undefined })} placeholder="—" /></div>
      </div>
      <div className="field"><label>Commentaire</label><input value={f.comment ?? ''} onChange={(e: any) => setF({ ...f, comment: e.target.value || undefined })} /></div>
      <button className="btn primary block mt16" onClick={async () => { await setCompletion(p, date, slot, { status: f.status || 'done', setsDone: f.setsDone, repsDone: f.repsDone, durationSec: f.durationSec, load: f.load, comment: f.comment }); pop(); }}>Enregistrer</button>
      {c && <button className="btn ghost block mt8" onClick={async () => { await clearCompletion(c); pop(); }}>Effacer (revenir à « non enregistré »)</button>}
    </Sheet>
  );
}

const DAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const FREQ_KINDS: { k: RehabFrequency['kind']; l: string }[] = [
  { k: 'daily', l: 'Tous les jours' }, { k: 'multi_daily', l: 'Plusieurs fois / jour' }, { k: 'weekdays', l: 'Jours précis' }, { k: 'per_week', l: 'X fois / semaine' },
  { k: 'training_days', l: 'Jours d’entraînement' }, { k: 'rest_days', l: 'Jours de repos' }, { k: 'as_needed', l: 'Au besoin' },
];
function FrequencyEditor({ f, onChange }: { f: RehabFrequency; onChange: (f: RehabFrequency) => void }) {
  const set = (k: RehabFrequency['kind']) => onChange(k === 'multi_daily' ? { kind: k, times: 2 } : k === 'weekdays' ? { kind: k, days: [1, 3, 5] } : k === 'per_week' ? { kind: k, times: 3, days: FREQ_DEFAULT_DAYS[3] } : { kind: k } as RehabFrequency);
  const days = (f as any).days as number[] | undefined;
  return (
    <div className="field"><label>Fréquence</label>
      <div className="toggle-chips">{FREQ_KINDS.map((x) => <button key={x.k} className={`toggle-chip${f.kind === x.k ? ' on' : ''}`} style={{ minHeight: 36, padding: '6px 10px', fontSize: 13 }} onClick={() => set(x.k)}>{x.l}</button>)}</div>
      {(f.kind === 'multi_daily' || f.kind === 'per_week') && (
        <div className="row mt8" style={{ gap: 8 }}><span className="small">Nombre :</span>
          <div style={{ flex: 1 }}><Scale min={f.kind === 'multi_daily' ? 2 : 1} max={f.kind === 'multi_daily' ? 5 : 7} value={f.times} onChange={(t) => { if (t === undefined) return; /* un nombre reste toujours choisi */ onChange(f.kind === 'per_week' ? { ...f, times: t, days: FREQ_DEFAULT_DAYS[t] } : { ...f, times: t }); }} /></div>
        </div>
      )}
      {(f.kind === 'weekdays' || f.kind === 'per_week') && days && (
        <>
          <div className="toggle-chips mt8">{DAY_LABELS.map((l, i) => <button key={l} className={`toggle-chip${days.includes(i + 1) ? ' on' : ''}`} style={{ minHeight: 36, padding: '6px 10px', fontSize: 13 }} onClick={() => onChange({ ...(f as any), days: days.includes(i + 1) ? days.filter((d) => d !== i + 1) : [...days, i + 1].sort() })}>{l}</button>)}</div>
          {f.kind === 'per_week' && <p className="xs muted mt8">Journées proposées, modifiables. Les autres jours, l’exercice reste disponible sans être dû.</p>}
        </>
      )}
      {f.kind === 'as_needed' && <p className="xs muted mt8">Toujours accessible, jamais dû.</p>}
    </div>
  );
}

function PrescriptionSheet({ id, init }: { id?: string; init?: Partial<RehabPrescription> }) {
  useData();
  const stored = id ? prescriptionById(id) : undefined;
  const [p, setP] = useState<Partial<RehabPrescription>>(stored || { frequency: { kind: 'daily' }, startDate: todayISO(), ...init });
  const [eff, setEff] = useState(todayISO());
  const u = (x: Partial<RehabPrescription>) => setP({ ...p, ...x });
  const num = (x: string) => (x.trim() === '' ? undefined : Number(x));
  const save = async () => {
    if (!p.name?.trim()) { toast('Nom de l’exercice requis'); return; }
    const params: RehabParams = { name: p.name.trim(), instructions: p.instructions, frequency: p.frequency!, sets: p.sets, reps: p.reps, durationSec: p.durationSec, load: p.load, restSec: p.restSec, tempo: p.tempo, comment: p.comment };
    if (!stored) { await createPrescription(params, { visitId: p.visitId, proName: p.proName, regionIds: p.regionIds, episodeIds: p.episodeIds, startDate: p.startDate || todayISO(), endDate: p.endDate }); toast('Prescription créée'); }
    else {
      const r = await revisePrescription(stored, params, eff, { visitId: p.visitId });
      await updatePrescriptionMeta(prescriptionById(stored.id)!, { startDate: p.startDate, endDate: p.endDate, regionIds: p.regionIds, episodeIds: p.episodeIds, proName: p.proName });
      toast(r === 'new_version' ? `Nouvelle version applicable dès le ${formatShort(eff)} (historique conservé)` : 'Prescription enregistrée');
    }
    pop();
  };
  const vs = stored ? versionsOf(stored.id).slice().reverse() : [];
  const comps = stored ? completionsOf(stored.id).slice(-10).reverse() : [];
  return (
    <Sheet title={stored ? stored.name : 'Nouvelle prescription'} onClose={pop}>
      {p.visitId && <p className="xs muted" style={{ marginTop: -6 }}>Prescrite lors de la consultation : {(() => { const v = visitById(p.visitId); return v ? `${proLabel(v)}, ${formatShort(v.date)}` : '—'; })()}</p>}
      <div className="field"><label>Exercice *</label><input value={p.name || ''} onChange={(e: any) => u({ name: e.target.value })} placeholder="ex. Tibialis raises" /></div>
      <FrequencyEditor f={p.frequency || { kind: 'daily' }} onChange={(f) => u({ frequency: f })} />
      <div className="grid3">
        <div className="field"><label>Séries</label><input inputMode="numeric" value={p.sets ?? ''} onChange={(e: any) => u({ sets: num(e.target.value) })} /></div>
        <div className="field"><label>Répétitions</label><input value={p.reps ?? ''} onChange={(e: any) => u({ reps: e.target.value === '' ? undefined : /^\d+$/.test(e.target.value) ? Number(e.target.value) : e.target.value })} /></div>
        <div className="field"><label>Durée (s)</label><input inputMode="numeric" value={p.durationSec ?? ''} onChange={(e: any) => u({ durationSec: num(e.target.value) })} /></div>
        <div className="field"><label>Charge</label><input value={p.load ?? ''} onChange={(e: any) => u({ load: e.target.value || undefined })} placeholder="élastique" /></div>
        <div className="field"><label>Repos (s)</label><input inputMode="numeric" value={p.restSec ?? ''} onChange={(e: any) => u({ restSec: num(e.target.value) })} /></div>
        <div className="field"><label>Tempo</label><input value={p.tempo ?? ''} onChange={(e: any) => u({ tempo: e.target.value || undefined })} /></div>
      </div>
      <TA label="Instructions techniques" value={p.instructions} onChange={(x) => u({ instructions: x })} />
      <div className="grid2">
        <div className="field"><label>Début</label><input type="date" value={p.startDate || ''} onChange={(e: any) => u({ startDate: e.target.value })} /></div>
        <div className="field"><label>Fin (facultatif)</label><input type="date" value={p.endDate || ''} onChange={(e: any) => u({ endDate: e.target.value || undefined })} /></div>
      </div>
      <RegionsField value={p.regionIds || []} onChange={(r) => u({ regionIds: r.length ? r : undefined })} />
      <div className="field"><label>Symptômes associés</label><EpisodePicker value={p.episodeIds || []} regionIds={p.regionIds} onChange={(x) => u({ episodeIds: x.length ? x : undefined })} /></div>
      <div className="field"><label>Professionnel (facultatif)</label><input value={p.proName || ''} onChange={(e: any) => u({ proName: e.target.value || undefined })} /></div>
      <div className="field"><label>Commentaire</label><input value={p.comment || ''} onChange={(e: any) => u({ comment: e.target.value || undefined })} /></div>
      {stored && <div className="field"><label>Changement des paramètres applicable à partir du</label><input type="date" value={eff} onChange={(e: any) => setEff(e.target.value || todayISO())} /><p className="xs muted mt8">Les réalisations déjà enregistrées gardent leurs paramètres d’origine.</p></div>}
      <button className="btn primary block mt12" onClick={save}><Icon name="check" /> Enregistrer</button>
      {stored && (
        <>
          <div className="btn-row mt12">
            {stored.status !== 'active' ? <button className="btn sm" onClick={() => updatePrescriptionMeta(stored, { status: 'active' })}>Réactiver</button> : <button className="btn sm" onClick={() => updatePrescriptionMeta(stored, { status: 'paused' })}>Pause</button>}
            {stored.status !== 'ended' && <button className="btn sm" onClick={() => updatePrescriptionMeta(stored, { status: 'ended', endDate: stored.endDate && stored.endDate < todayISO() ? stored.endDate : todayISO() })}>Terminer</button>}
            {stored.status !== 'archived' && <button className="btn sm" onClick={() => updatePrescriptionMeta(stored, { status: 'archived' })}>Archiver</button>}
          </div>
          <div className="section-title mt16"><h3>Versions ({vs.length})</h3></div>
          <div className="card tight">{vs.map((v) => <div key={v.id} className="list-item" style={{ display: 'block' }}><b>v{v.version}</b> <span className="muted small">· dès le {formatShort(v.effectiveFrom)}</span><div className="small">{v.params.name} · {frequencyLabel(v.params.frequency)}{paramsText(v.params) ? ` · ${paramsText(v.params)}` : ''}</div>{v.visitId && visitById(v.visitId) ? <div className="xs muted">Consultation : {proLabel(visitById(v.visitId)!)}, {formatShort(visitById(v.visitId)!.date)}</div> : null}</div>)}</div>
          <div className="section-title mt16"><h3>Dernières réalisations</h3></div>
          <div className="card tight">{comps.length ? comps.map((c) => <div key={c.id} className="list-item" style={{ display: 'block' }}><b>{formatDayShort(c.date)}</b> <span className={`chip ${c.status === 'done' ? 'completed' : c.status === 'partial' ? 'yellow' : 'upcoming'}`}>{({ done: 'Réalisé', partial: 'Partiel', not_done: 'Non réalisé' })[c.status]}</span><div className="xs muted">Prescrit : {paramsText(c.prescribed) || '—'}{c.setsDone !== undefined || c.repsDone !== undefined ? ` · réalisé : ${[c.setsDone !== undefined && `${c.setsDone} séries`, c.repsDone !== undefined && `${c.repsDone} reps`].filter(Boolean).join(', ')}` : ''}</div></div>) : <p className="small muted">Aucune réalisation enregistrée.</p>}</div>
        </>
      )}
    </Sheet>
  );
}

/* ------------------------------ Restrictions ------------------------------ */

export function restrictionPeriod(r: TrainingRestriction): string {
  const end = r.status === 'lifted' ? `levée le ${formatShort(r.liftedDate!)}` : r.endDate ? `jusqu’au ${formatShort(r.endDate)}` : 'jusqu’à levée';
  return `Depuis le ${formatShort(r.startDate)} · ${end}`;
}

function RestrictionsView() {
  useData();
  const [status, setStatus] = useState<'active' | 'history'>('active');
  const [region, setRegion] = useState('');
  const t = todayISO();
  const list = restrictions().filter((r) => (status === 'active' ? restrictionActiveOn(r, t) : !restrictionActiveOn(r, t)) && (!region || r.regionIds?.includes(region)));
  const regions = Array.from(new Set(getState().restrictions.flatMap((r) => r.regionIds || [])));
  return (
    <>
      <button className="btn primary block" onClick={() => openRestriction(undefined, { startDate: t })}><Icon name="plus" /> Restriction</button>
      <div className="seg mt12"><button className={status === 'active' ? 'on' : ''} onClick={() => setStatus('active')}>Actives</button><button className={status === 'history' ? 'on' : ''} onClick={() => setStatus('history')}>Historique</button></div>
      {regions.length > 0 && <select className="mt8" value={region} onChange={(e: any) => setRegion(e.target.value)} aria-label="Région"><option value="">Toutes les régions</option>{regions.map((r) => <option key={r} value={r}>{regionLabel(r)}</option>)}</select>}
      <div className="stack mt12">
        {list.length === 0 && <div className="card tight small muted">{status === 'active' ? 'Aucune restriction active.' : 'Aucune restriction passée.'}</div>}
        {list.map((r) => (
          <button key={r.id} className="card tight" style={{ textAlign: 'left', width: '100%', borderLeft: '4px solid var(--yellow)' }} onClick={() => openRestriction(r.id)} data-restriction={r.id}>
            <div className="row between"><span className="bold">{r.description}</span><span className={`chip ${restrictionActiveOn(r, t) ? 'yellow' : 'upcoming'}`}>{restrictionActiveOn(r, t) ? 'Active' : r.status === 'lifted' ? 'Levée' : r.status === 'archived' ? 'Archivée' : 'Expirée'}</span></div>
            <div className="xs muted mt8">{restrictionPeriod(r)}{r.activityTypes?.length ? ` · ${r.activityTypes.map((a) => RESTRICTION_ACTIVITY_LABELS[a]).join(', ')}` : ''}</div>
            {r.adaptations && <div className="small mt8">Adaptation : {r.adaptations}</div>}
          </button>
        ))}
      </div>
    </>
  );
}

function RestrictionSheet({ id, init }: { id?: string; init?: Partial<TrainingRestriction> }) {
  useData();
  const stored = id ? getState().restrictions.find((r) => r.id === id) : undefined;
  const [r, setR] = useState<Partial<TrainingRestriction>>(stored || { startDate: todayISO(), status: 'active', ...init });
  const [kw, setKw] = useState((stored?.exerciseKeywords || []).join(', '));
  const [newEnd, setNewEnd] = useState(stored?.endDate || '');
  const u = (x: Partial<TrainingRestriction>) => setR({ ...r, ...x });
  const save = async () => {
    if (!r.description?.trim()) { toast('Description requise'); return; }
    const keywords = kw.split(',').map((x) => x.trim()).filter(Boolean);
    await saveRestriction({ ...(r as TrainingRestriction), id: r.id || `rst-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, description: r.description.trim(), exerciseKeywords: keywords.length ? keywords : undefined, status: r.status || 'active' }, stored ? 'Modifiée' : 'Créée');
    toast(stored ? 'Restriction modifiée' : 'Restriction créée'); pop();
  };
  const types = Object.keys(RESTRICTION_ACTIVITY_LABELS) as RestrictionActivityType[];
  return (
    <Sheet title={stored ? 'Restriction' : 'Nouvelle restriction'} onClose={pop}>
      {r.visitId && <p className="xs muted" style={{ marginTop: -6 }}>Issue de la consultation : {(() => { const v = visitById(r.visitId); return v ? `${proLabel(v)}, ${formatShort(v.date)}` : '—'; })()}</p>}
      <div className="field"><label>Description *</label><input value={r.description || ''} onChange={(e: any) => u({ description: e.target.value })} placeholder="ex. Limiter temporairement la course" /></div>
      <div className="field"><label>Types d’activités concernés</label><div className="toggle-chips">{types.map((t) => <button key={t} className={`toggle-chip${r.activityTypes?.includes(t) ? ' on' : ''}`} style={{ minHeight: 36, padding: '6px 10px', fontSize: 13 }} onClick={() => { const cur = r.activityTypes || []; const next = cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]; u({ activityTypes: next.length ? next : undefined }); }}>{RESTRICTION_ACTIVITY_LABELS[t]}</button>)}</div></div>
      <div className="field"><label>Exercices concernés (séparés par des virgules)</label><input value={kw} onChange={(e: any) => setKw(e.target.value)} placeholder="ex. Back squat, Wall balls" /></div>
      <TA label="Adaptations recommandées" value={r.adaptations} onChange={(x) => u({ adaptations: x })} placeholder="ex. remplacer la course par du vélo" />
      <div className="grid2">
        <div className="field"><label>Début</label><input type="date" value={r.startDate || ''} onChange={(e: any) => u({ startDate: e.target.value })} /></div>
        <div className="field"><label>Fin (facultatif)</label><input type="date" value={r.endDate || ''} onChange={(e: any) => u({ endDate: e.target.value || undefined })} /></div>
      </div>
      <RegionsField value={r.regionIds || []} onChange={(x) => u({ regionIds: x.length ? x : undefined })} />
      <div className="field"><label>Symptômes associés</label><EpisodePicker value={r.episodeIds || []} regionIds={r.regionIds} onChange={(x) => u({ episodeIds: x.length ? x : undefined })} /></div>
      <div className="field"><label>Professionnel (facultatif)</label><input value={r.proName || ''} onChange={(e: any) => u({ proName: e.target.value || undefined })} /></div>
      <p className="xs muted mt8">Un avertissement s’affiche sur un exercice programmé seulement en cas de correspondance explicite (nom ou type). Son absence ne garantit pas qu’un exercice est sans risque.</p>
      <button className="btn primary block mt12" onClick={save}><Icon name="check" /> Enregistrer</button>
      {stored && (
        <>
          <div className="card tight mt12">
            <div className="field"><label>Prolonger jusqu’au</label><div className="row" style={{ gap: 8 }}><input type="date" value={newEnd} onChange={(e: any) => setNewEnd(e.target.value)} style={{ flex: 1 }} /><button className="btn sm" onClick={async () => { await prolongRestriction(stored, newEnd || undefined); toast(newEnd ? `Prolongée jusqu’au ${formatShort(newEnd)}` : 'Prolongée sans date de fin'); pop(); }}>Prolonger</button></div></div>
          </div>
          <div className="btn-row mt12">
            {stored.status === 'active' ? <button className="btn sage" onClick={async () => { await liftRestriction(stored); toast('Restriction levée'); pop(); }}>Lever</button> : <button className="btn" onClick={async () => { await reactivateRestriction(stored); toast('Restriction réactivée'); }}>Réactiver</button>}
            {stored.status !== 'archived' && <button className="btn" onClick={async () => { await archiveRestriction(stored); toast('Restriction archivée'); pop(); }}>Archiver</button>}
          </div>
          {stored.history?.length ? <div className="card tight mt12"><div className="xs muted bold mb8">Historique</div>{stored.history.slice().reverse().map((h, i) => <p key={i} className="small">{formatShort(h.date)} · {h.change}</p>)}</div> : null}
        </>
      )}
    </Sheet>
  );
}

/* ------------------------------ Affichage dans Entraînement ------------------------------ */

export function RestrictionsBanner({ date, title = 'Restrictions actives', compact }: { date: string; title?: string; compact?: boolean }) {
  useData();
  const act = activeRestrictions(date);
  if (!act.length) return null;
  return (
    <div className="card tight restriction-banner" data-restrictions={act.length} style={{ borderLeft: '4px solid var(--yellow)' }}>
      <div className="row between"><span className="small bold">{title} ({act.length})</span><Icon name="warn" size={16} /></div>
      {act.map((r) => <button key={r.id} className="small mt8" style={{ display: 'block', textAlign: 'left' }} onClick={() => openRestriction(r.id)}>• {r.description}{r.endDate ? <span className="muted"> (jusqu’au {formatShort(r.endDate)})</span> : null}{r.adaptations ? <span className="muted"> — {r.adaptations}</span> : null}</button>)}
      {!compact && <p className="xs muted mt8">Rappel : la programmation n’est pas modifiée automatiquement. Une absence d’avertissement sur un exercice n’est pas une confirmation médicale.</p>}
    </div>
  );
}

export function ExerciseWarning({ ex, date }: { ex: { name: string; category?: string }; date: string }) {
  useData();
  const w = restrictionWarnings(ex, date);
  if (!w.length) return null;
  return <div className="restriction-warn" role="note" data-warning={ex.name}>{w.map(({ r, why }) => <div key={r.id}>⚠ Restriction : {r.description} <span className="muted">({why})</span></div>)}</div>;
}

/** Résumé hebdomadaire pour la vue programme : nombre d'exercices de réhabilitation dus par jour. */
export function RehabWeekLine({ weekStartDate, onOpen }: { weekStartDate: string; onOpen: (date: string) => void }) {
  useData();
  const days = Array.from({ length: 7 }, (_, i) => addDays(mondayOf(weekStartDate), i));
  const counts = days.map((d) => getState().rehabPrescriptions.reduce((a, p) => a + dueSlots(p, d), 0));
  if (!counts.some(Boolean)) return null;
  return (
    <div className="rehab-week mt8" data-rehab-week={weekStartDate}>
      <span className="xs bold" style={{ color: 'var(--sage-d)' }}>Réhabilitation</span>
      <div className="row wrap mt8" style={{ gap: 6 }}>{days.map((d, i) => counts[i] ? <button key={d} className="chip" onClick={() => onOpen(d)}>{DAY_LABELS[isoDow(d) - 1]} {counts[i]}</button> : null)}</div>
    </div>
  );
}
