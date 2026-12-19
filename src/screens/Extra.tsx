/**
 * 1.1.5 (RC4) — Entraînements supplémentaires : ajout (rapide, détaillé, duplication), modification, suppression,
 * historique des séances et statistiques par type.
 */
import { useState } from 'react';
import { Banner, Icon, NumField, ScaleField, TextField, TopBar, confirmDialog, toast, useData } from '../ui/kit';
import { back, go, replace } from '../nav';
import { del } from '../db';
import { addDays, formatDayShort, formatShort, todayISO } from '../logic/dates';
import type { ActivityType, Session, SessionLog } from '../types';
import { ACTIVITY_TYPES, STATUS_LABELS } from '../types';
import {
  activityLabel, applySnapshotEdit, createQuickExtra, duplicateSources, emptyExtraSession, guessActivity, isExtra, isRealizedLog,
  last28, loadOf, sourceSession, startDetailedExtra, statsByType, updateQuickExtra,
} from '../logic/extra';
import { SessionEditorFields } from './Program';
import { RestrictionsBanner } from './Care';

/** Bouton discret « + Ajouter un entraînement » (Aujourd'hui, Programme). */
export function AddWorkoutButton({ date, className = 'btn sm ghost', label = 'Ajouter un entraînement' }: { date?: string; className?: string; label?: string }) {
  return <button className={className} data-add-workout={date || ''} onClick={() => go({ name: 'extraAdd', date })}><Icon name="plus" /> {label}</button>;
}

/** Libellé discret « Supplémentaire ». */
export const ExtraChip = () => <span className="chip extra" data-extra-chip>Supplémentaire</span>;

function ActivityPicker({ value, onChange }: { value: ActivityType; onChange: (v: ActivityType) => void }) {
  return (
    <div className="field"><label>Type d’activité</label>
      <div className="toggle-chips" role="radiogroup" aria-label="Type d’activité">
        {ACTIVITY_TYPES.map((a) => <button key={a.id} role="radio" aria-checked={value === a.id} type="button" className={`toggle-chip${value === a.id ? ' on' : ''}`} onClick={() => onChange(a.id)}>{a.label}</button>)}
      </div>
    </div>
  );
}

const DateField = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <div className="field"><label>Date de réalisation</label><input type="date" aria-label="Date de réalisation" value={value} max={todayISO()} onChange={(e: any) => e.target.value && onChange(e.target.value)} /></div>
);

/* ------------------------------ Choix du mode ------------------------------ */

export function ExtraAddScreen({ date: d0 }: { date?: string }) {
  const [date, setDate] = useState(d0 && d0 <= todayISO() ? d0 : todayISO());
  const Opt = ({ k, title, text, onClick }: { k: string; title: string; text: string; onClick: () => void }) => (
    <button className="card tight" data-extra-mode={k} style={{ width: '100%', textAlign: 'left' }} onClick={onClick}>
      <div className="row"><div className="grow"><div className="bold">{title}</div><div className="small muted">{text}</div></div><Icon name="chev" size={18} /></div>
    </button>
  );
  return (
    <div className="screen full">
      <TopBar title="Ajouter un entraînement" onBack={back} />
      <p className="small muted">Un entraînement supplémentaire s’ajoute à votre historique sans modifier le programme ni les séances prescrites.</p>
      <div className="card mt12"><DateField value={date} onChange={setDate} /></div>
      <div className="mt12"><RestrictionsBanner date={date} compact /></div>
      <div className="stack mt12">
        <Opt k="quick" title="Saisie rapide" text="Nom, type, durée réelle, RPE réel, commentaire. Complétable plus tard." onClick={() => replace({ name: 'extraQuick', date })} />
        <Opt k="detailed" title="Séance détaillée" text="Carnet complet : blocs, exercices, séries, charges, distances, check-ins." onClick={() => replace({ name: 'extraEdit', date })} />
        <Opt k="duplicate" title="Dupliquer une séance" text="Copie indépendante d’une séance du programme ou de l’historique, sans résultats." onClick={() => replace({ name: 'extraDuplicate', date })} />
      </div>
    </div>
  );
}

/* ------------------------------ A. Saisie rapide ------------------------------ */

export function ExtraQuickScreen({ date: d0, logId }: { date?: string; logId?: string }) {
  const data = useData();
  const existing = logId ? data.logs.find((l) => l.id === logId) : undefined;
  const [name, setName] = useState(existing?.plannedSnapshot.name || '');
  const [date, setDate] = useState(existing?.date || (d0 && d0 <= todayISO() ? d0 : todayISO()));
  const [type, setType] = useState<ActivityType>(existing?.activityType || 'other');
  const [dur, setDur] = useState<number | undefined>(existing?.post?.durationMin);
  const [rpe, setRpe] = useState<number | undefined>(existing?.post?.rpe);
  const [comment, setComment] = useState(existing?.post?.comment || '');
  const [busy, setBusy] = useState(false);
  if (logId && !existing) return <div className="screen"><TopBar title="Entraînement" onBack={back} /><p>Enregistrement introuvable.</p></div>;
  const save = async () => {
    if (busy) return; setBusy(true);
    const q = { name, date, activityType: type, durationMin: dur, rpe, comment };
    const l = existing ? await updateQuickExtra(existing, q) : await createQuickExtra(q);
    toast(existing ? 'Entraînement mis à jour' : 'Entraînement supplémentaire enregistré');
    if (existing) back(); else replace({ name: 'logView', logId: l.id });
  };
  return (
    <div className="screen full" data-extra-form="quick">
      <TopBar title={existing ? 'Modifier l’entraînement' : 'Saisie rapide'} onBack={back} right={<button className="btn sm primary" onClick={save}>OK</button>} />
      <div className="card">
        <TextField label="Nom" value={name} onChange={setName} placeholder={activityLabel(type)} />
        <DateField value={date} onChange={setDate} />
        <ActivityPicker value={type} onChange={setType} />
        <NumField label="Durée réelle" unit="min" value={dur} onChange={setDur} step="1" placeholder="non renseignée" />
        <ScaleField label="RPE réel" min={1} max={10} value={rpe} onChange={setRpe} ends={['Très facile', 'Maximal']} />
        <TextField label="Commentaire (facultatif)" multiline value={comment} onChange={setComment} />
        <p className="xs muted mt8">Une durée ou un RPE laissés vides restent « non renseignés » : ils ne sont jamais estimés. La charge (durée × RPE) n’est calculée que si les deux sont saisis.</p>
      </div>
      <div className="mt12"><RestrictionsBanner date={date} compact /></div>
      <button className="btn primary block mt16" disabled={busy} onClick={save}><Icon name="check" /> Enregistrer</button>
    </div>
  );
}

/* ------------------------------ B/C. Séance détaillée (création, duplication, modification) ------------------------------ */

export function ExtraEditScreen({ date: d0, logId, fromSessionId, fromLogId }: { date?: string; logId?: string; fromSessionId?: string; fromLogId?: string }) {
  const data = useData();
  const existing = logId ? data.logs.find((l) => l.id === logId) : undefined;
  const [init] = useState(() => {
    if (existing) return { s: JSON.parse(JSON.stringify(existing.plannedSnapshot)) as Session, from: existing.duplicatedFrom, type: existing.activityType || 'other' as ActivityType };
    const src = sourceSession(fromSessionId, fromLogId);
    if (src) return { s: src.session, from: src.from, type: guessActivity(src.session) };
    const s = emptyExtraSession('', 'other');
    s.blocks = [{ id: `${s.id}-b1`, name: 'Bloc 1', format: 'strength', exercises: [] }];
    return { s, from: undefined, type: 'other' as ActivityType };
  });
  const [s, setS] = useState<Session>(init.s);
  const [type, setType] = useState<ActivityType>(init.type);
  const [date, setDate] = useState(existing?.date || (d0 && d0 <= todayISO() ? d0 : todayISO()));
  const [busy, setBusy] = useState(false);
  if (logId && !existing) return <div className="screen"><TopBar title="Entraînement" onBack={back} /><p>Enregistrement introuvable.</p></div>;
  const start = async () => {
    if (busy) return; setBusy(true);
    if (existing) {
      const n = await applySnapshotEdit(existing, s, date, type);
      toast('Entraînement mis à jour');
      if (n.status === 'in_progress' && !n.post) replace({ name: 'workout', logId: n.id }); else back();
      return;
    }
    const l = await startDetailedExtra(s, date, type, init.from ? 'duplicate' : 'detailed', init.from);
    replace({ name: 'workout', logId: l.id });
  };
  return (
    <div className="screen full" data-extra-form="detailed">
      <TopBar title={existing ? 'Modifier le contenu' : init.from ? 'Copie indépendante' : 'Séance détaillée'} onBack={back} />
      {init.from && !existing && <div className="mb12"><Banner>Copie de « {init.from.name} » avec de nouveaux identifiants. L’original n’est pas modifié ; aucun résultat ni check-in n’est copié.</Banner></div>}
      <div className="card">
        <DateField value={date} onChange={setDate} />
        <ActivityPicker value={type} onChange={setType} />
      </div>
      <div className="mt12"><RestrictionsBanner date={date} compact /></div>
      <div className="mt12"><SessionEditorFields s={s} setS={setS} extra /></div>
      <button className="btn primary block mt16" disabled={busy} onClick={start}>{existing ? <><Icon name="check" /> Enregistrer</> : <><Icon name="play" /> Ouvrir le carnet</>}</button>
      {!existing && <p className="xs muted mt8 center">Le carnet s’ouvre avec le check-in avant séance (facultatif), sans chronomètre imposé.</p>}
    </div>
  );
}

export function ExtraDuplicateScreen({ date }: { date?: string }) {
  useData();
  const { programmed, history } = duplicateSources();
  const [tab, setTab] = useState<'program' | 'history'>(programmed.length ? 'program' : 'history');
  return (
    <div className="screen full">
      <TopBar title="Dupliquer une séance" onBack={back} />
      <div className="seg mb12"><button className={tab === 'program' ? 'on' : ''} onClick={() => setTab('program')}>Programme</button><button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>Historique</button></div>
      <div className="card tight">
        {tab === 'program' && (programmed.length ? programmed.map((x) => (
          <button key={x.session.id} className="list-item" data-dup-session={x.session.id} style={{ width: '100%', textAlign: 'left' }} onClick={() => replace({ name: 'extraEdit', date, fromSessionId: x.session.id })}>
            <span className="grow"><b>{x.session.name}</b><div className="xs muted">Semaine {x.weekNumber}{x.date ? ` · ${formatDayShort(x.date)}` : ''}</div></span><Icon name="chev" size={18} />
          </button>
        )) : <p className="small muted">Aucun programme actif.</p>)}
        {tab === 'history' && (history.length ? history.map((l) => (
          <button key={l.id} className="list-item" data-dup-log={l.id} style={{ width: '100%', textAlign: 'left' }} onClick={() => replace({ name: 'extraEdit', date, fromLogId: l.id })}>
            <span className="grow"><b>{l.plannedSnapshot.name}</b><div className="xs muted">{formatDayShort(l.date)}{isExtra(l) ? ' · supplémentaire' : ''}</div></span><Icon name="chev" size={18} />
          </button>
        )) : <p className="small muted">Aucune séance détaillée dans l’historique.</p>)}
      </div>
    </div>
  );
}

/* ------------------------------ Actions sur un supplémentaire (Résumé) ------------------------------ */

export function ExtraLogActions({ log }: { log: SessionLog }) {
  return (
    <div className="stack mt16" data-extra-actions>
      {log.status === 'in_progress' && <button className="btn primary block" onClick={() => go({ name: 'workout', logId: log.id })}><Icon name="play" /> Reprendre</button>}
      <button className="btn block" onClick={() => go({ name: 'extraQuick', logId: log.id })}><Icon name="edit" /> Modifier nom, date, type, durée, RPE</button>
      <button className="btn block" onClick={() => go({ name: 'extraEdit', logId: log.id })}><Icon name="edit" /> Modifier le contenu (exercices, séries)</button>
      {log.status !== 'in_progress' && log.plannedSnapshot.blocks.length > 0 && <button className="btn block" onClick={() => go({ name: 'workout', logId: log.id })}><Icon name="edit" /> Rouvrir le carnet</button>}
      <button className="btn danger block" onClick={async () => { if (await confirmDialog('Supprimer cet entraînement ?', 'Cet entraînement supplémentaire et ses résultats seront définitivement supprimés. Le programme n’est pas concerné.', { ok: 'Supprimer', danger: true })) { await del('logs', log.id); toast('Entraînement supprimé'); back(); } }}><Icon name="trash" /> Supprimer</button>
    </div>
  );
}

/* ------------------------------ Historique des séances (Progression) ------------------------------ */

export function SessionsHistory() {
  const data = useData();
  const [filter, setFilter] = useState<'all' | 'programmed' | 'extra'>('all');
  const { from, to } = last28();
  const stats = statsByType(from, to);
  const logs = data.logs.filter((l) => l.status !== 'skipped' && (filter === 'all' || (filter === 'extra') === isExtra(l)))
    .sort((a, b) => (b.date + b.startedAt).localeCompare(a.date + a.startedAt));
  const shown = logs.slice(0, 80);
  return (
    <div data-sessions-history>
      <div className="card">
        <div className="row between"><div className="bold small">28 derniers jours · par type</div><span className="xs muted">{formatShort(from)} → {formatShort(to)}</span></div>
        {stats.length ? (
          <table className="t mt8" data-type-stats><thead><tr><th>Type</th><th>Séances</th><th>Durée réelle</th></tr></thead><tbody>
            {stats.map((x) => <tr key={x.key} data-type={x.key}><td>{x.label}</td><td className="num">{x.sessions}</td><td className="num">{x.durationMin !== null ? `${x.durationMin} min` : '—'}<span className="xs muted"> ({x.durationKnown}/{x.sessions})</span></td></tr>)}
          </tbody></table>
        ) : <p className="small muted mt8">Aucune séance réalisée sur la période.</p>}
        <p className="xs muted mt8">Durée : seules les durées réelles saisies sont additionnées (renseignées / séances).</p>
      </div>
      <div className="row between mt16 mb8">
        <div className="seg" style={{ flex: 1 }}>
          {([['all', 'Toutes'], ['programmed', 'Programmées'], ['extra', 'Supplémentaires']] as const).map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
      </div>
      <div className="mb8"><AddWorkoutButton date={todayISO()} /></div>
      <div className="card tight">
        {shown.length ? shown.map((l) => (
          <button key={l.id} className="list-item" data-history-log={l.id} style={{ width: '100%', textAlign: 'left' }} onClick={() => go({ name: 'logView', logId: l.id })}>
            <span className="grow">
              <span className="xs muted" style={{ textTransform: 'capitalize' }}>{formatDayShort(l.date)}</span>
              <div className="bold ellipsis">{l.plannedSnapshot.name}</div>
              <div className="xs muted">{[isExtra(l) ? activityLabel(l.activityType) : (l.plannedSnapshot.type || 'Séance programmée'), typeof l.post?.durationMin === 'number' ? `${l.post.durationMin} min` : null, typeof l.post?.rpe === 'number' ? `RPE ${l.post.rpe}` : null, loadOf(l) !== null ? `charge ${loadOf(l)}` : null].filter(Boolean).join(' · ')}</div>
            </span>
            <span className="stack" style={{ alignItems: 'flex-end', gap: 4 }}>
              {isExtra(l) && <ExtraChip />}
              <span className={`chip ${l.status}`}>{isExtra(l) && isRealizedLog(l) ? 'Réalisé' : STATUS_LABELS[l.status]}</span>
            </span>
          </button>
        )) : <p className="small muted">Aucune séance enregistrée.</p>}
        {logs.length > shown.length && <p className="xs muted mt8">{logs.length - shown.length} séance(s) plus ancienne(s) non affichée(s).</p>}
      </div>
    </div>
  );
}

/** Ligne compacte d'un supplémentaire (Aujourd'hui, Programme). */
export function ExtraRowItem({ l, showDate = false }: { l: SessionLog; showDate?: boolean }) {
  const st = l.status === 'in_progress' && !l.post ? 'in_progress' : 'completed';
  return (
    <button className="list-item" data-extra-log={l.id} style={{ width: '100%', textAlign: 'left' }} onClick={() => go({ name: st === 'in_progress' ? 'workout' : 'logView', logId: l.id })}>
      <span className="grow">
        {showDate && <span className="xs muted" style={{ textTransform: 'capitalize' }}>{formatDayShort(l.date)}</span>}
        <div className="bold ellipsis">{l.plannedSnapshot.name}</div>
        <div className="xs muted">{[activityLabel(l.activityType), typeof l.post?.durationMin === 'number' ? `${l.post.durationMin} min` : null, typeof l.post?.rpe === 'number' ? `RPE ${l.post.rpe}` : null].filter(Boolean).join(' · ')}</div>
      </span>
      <ExtraChip />
      <span className={`chip ${st}`}>{st === 'in_progress' ? 'En cours' : 'Réalisé'}</span>
    </button>
  );
}

export const weekRange = (monday: string) => ({ start: monday, end: addDays(monday, 6) });
