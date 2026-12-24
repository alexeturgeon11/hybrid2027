import { useEffect, useState } from 'react';
import { Banner, FilePick, Icon, NumField, Sheet, TextField, TopBar, confirmDialog, toast, useData } from '../ui/kit';
import { back, go, replace, resetTo, setTab } from '../nav';
import { addDays, formatDayShort, formatShort, isoDow, mondayOf, todayISO } from '../logic/dates';
import {
  activeContent, activeProgram, addVersion, allWeeks, cloneContent, createProgramFromContent, currentWeekNumber, deleteProgram,
  findSession, lockedSessionIds, logFor, protectLocked, statusOf, versionsOf, weekStart,
} from '../logic/program';
import { parseJSONText, summarize, validateProgram, ValidationResult } from '../logic/importProgram';
import { diffPrograms } from '../logic/adjust';
import { downloadText } from '../logic/export';
import { isEmptyStart, skipSession } from '../logic/workout';
import { buildProgramJSON } from '../demo';
import { saveSettings, getState } from '../db';
import { Onboarding, RehabSection, confirmCancelStart, startWorkout } from './Today';
import { ExerciseWarning, RehabWeekLine, RestrictionsBanner, setCareTab } from './Care';
import { openWellness } from './Wellness';
import { AddWorkoutButton, ExtraRowItem, SessionsHistory } from './Extra';
import { PerformancesView } from './Progress';
import { extrasInRange, isRealizedLog } from '../logic/extra';
import type { Block, BlockFormat, Exercise, PlannedSet, ProgramContent, Session } from '../types';
import { BLOCK_FORMAT_LABELS, STATUS_LABELS } from '../types';

/* ------------------------------ Vue programme ------------------------------ */

/** V1.2.1 (NAV-03, P-NAV-D) : Programme = Planification (par défaut, écran existant) · Historique · Performances. */
type ProgramSpace = 'plan' | 'history' | 'perf';
let programSpace: ProgramSpace = 'plan';
const pl = new Set<() => void>();
export function openProgramSpace(s: ProgramSpace) { programSpace = s; pl.forEach((f) => f()); setTab('program'); }
/** Toucher l'onglet Programme ouvre la Planification (P-NAV-D). */
export function resetProgramSpace() { programSpace = 'plan'; pl.forEach((f) => f()); }
export function ProgramScreen() {
  const [space, setSpace] = useState<ProgramSpace>(programSpace);
  useEffect(() => { const f = () => setSpace(programSpace); pl.add(f); return () => { pl.delete(f); }; }, []);
  const pick = (s: ProgramSpace) => { programSpace = s; setSpace(s); window.scrollTo(0, 0); };
  const tabs = (
    <div className="wtabs three mb12" role="tablist" aria-label="Espaces Programme" data-program-tabs>
      {([['plan', 'Planification'], ['history', 'Historique'], ['perf', 'Performances']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={space === k} className={space === k ? 'on' : ''} onClick={() => pick(k)}>{l}</button>)}
    </div>
  );
  if (space === 'plan') return <ProgramPlanning tabs={tabs} />;
  return (
    <div className="screen" data-program-space={space}>
      <div className="topbar"><div><div className="eyebrow">{space === 'history' ? 'Séances programmées et supplémentaires' : 'Performances sportives'}</div><h1>Programme</h1></div></div>
      {tabs}
      {space === 'history' ? <SessionsHistory /> : <PerformancesView />}
    </div>
  );
}

function ProgramPlanning({ tabs }: { tabs: any }) {
  useData();
  const prog = activeProgram();
  const ver = activeContent();
  const today = todayISO();
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const header = (
    <div className="topbar">
      <div><div className="eyebrow">Programmation</div><h1>Programme</h1></div>
      <button className="icon-btn" onClick={() => go({ name: 'importProgram' })} aria-label="Importer"><Icon name="upload" /></button>
    </div>
  );
  if (!prog || !ver) return <div className="screen" data-program-space="plan">{header}{tabs}<Onboarding /></div>;
  const c = ver.content;
  const cur = currentWeekNumber(c, today);
  const isOpen = (n: number) => open[n] ?? n === cur;
  return (
    <div className="screen" data-program-space="plan">
      {header}
      {tabs}
      <div className="card">
        <div className="row between">
          <h2 className="grow">{c.name}</h2>
          {prog.isDemo && <span className="chip demo">Fictif</span>}
        </div>
        <p className="muted small mt8">{formatShort(c.startDate)} → {c.endDate ? formatShort(c.endDate) : '—'} · {allWeeks(c).length} semaines · {c.phases.length} phase(s)</p>
        <button className="row mt12 small" style={{ color: 'var(--sage-d)', fontWeight: 600 }} onClick={() => go({ name: 'versions' })}><Icon name="history" size={18} /> Version {ver.version} · {versionsOf(prog.id).length} version(s) — historique</button>
        {c.goals.length > 0 && <div className="toggle-chips mt12" data-goals>{c.goals.map((g) => <span key={g} className="chip free">{g}</span>)}</div>}
        {(c.generalInstructions || c.progressionCriteria?.length) && (
          <details className="mt12">
            <summary className="small bold" style={{ color: 'var(--ink-2)' }}>Instructions & critères de progression ›</summary>
            {c.generalInstructions && <p className="small mt8 pre">{c.generalInstructions}</p>}
            {c.progressionCriteria?.length ? <ul className="small mt8" style={{ paddingLeft: 18, margin: '8px 0 0' }}>{c.progressionCriteria.map((p) => <li key={p}>{p}</li>)}</ul> : null}
            {c.deloadWeeks?.length ? <p className="small mt8 muted">Semaines allégées (deload) : {c.deloadWeeks.join(', ')}</p> : null}
          </details>
        )}
        <div className="btn-row mt16">
          <button className="btn sm" onClick={() => go({ name: 'programs' })}>Mes programmes</button>
          <button className="btn sm" onClick={() => downloadText(`${c.id}-v${ver.version}.json`, JSON.stringify({ format: 'hybrid2027.program', schemaVersion: '1.0', program: c }, null, 2), 'application/json')}><Icon name="download" /> JSON</button>
        </div>
      </div>

      {c.phases.map((ph) => (
        <div key={ph.id} className="section">
          <div className="section-title"><h3>{ph.name}</h3></div>
          {ph.goal && <p className="small muted" style={{ margin: '-4px 4px 10px' }}>{ph.goal}</p>}
          <div className="stack">
            {ph.weeks.map((w) => {
              const sts = w.sessions.map((s) => statusOf(s.id, prog.id));
              const done = sts.filter((s) => s === 'completed' || s === 'modified').length;
              // RC4 : semaine civile du programme → entraînements supplémentaires réalisés dans ces dates
              const ws = weekStart(c, w.number), we = addDays(ws, 6);
              const ex = extrasInRange(ws, we);
              const exDone = ex.filter(isRealizedLog).length;
              return (
                <div key={w.id} className="card tight">
                  <button className="row between" style={{ width: '100%' }} onClick={() => setOpen({ ...open, [w.number]: !isOpen(w.number) })}>
                    <div style={{ textAlign: 'left' }}>
                      <div className="bold">Semaine {w.number}{w.number === cur ? ' · en cours' : ''}</div>
                      <div className="small muted">{w.label && w.label !== `Semaine ${w.number}` ? `${w.label} · ` : ''}{w.sessions[0]?.date ? formatShort(mondayOf(w.sessions[0].date)) : ''}{w.isDeload ? ' · semaine allégée' : ''}</div>
                    </div>
                    <div className="row"><span className="small muted num" data-week-progress={w.number}>{done}/{w.sessions.length}{exDone ? ` · +${exDone}` : ''}</span><span style={{ transform: isOpen(w.number) ? 'rotate(90deg)' : '', transition: 'transform .15s', display: 'grid' }}><Icon name="chev" size={18} /></span></div>
                  </button>
                  {isOpen(w.number) && (
                    <div className="mt8">
                      {w.notes && <p className="small muted mb8">{w.notes}</p>}
                      {w.sessions.map((s, i) => (
                        <button key={s.id} className="list-item" onClick={() => go({ name: 'session', sessionId: s.id })}>
                          <div className="grow">
                            <div className="small muted" style={{ textTransform: 'capitalize' }}>{s.date ? formatDayShort(s.date) : `Jour ${s.day}`}</div>
                            <div className="bold ellipsis">{s.name}</div>
                            {s.date && (s.date < ws || s.date > we) && <div className="xs" data-out-of-week style={{ color: '#8C6A16' }}>Datée hors de la semaine {w.number}</div>}
                          </div>
                          {sts[i] === 'upcoming' && s.date && s.date < today ? <span className="chip missed">Non réalisé</span> : <span className={`chip ${sts[i]}`}>{STATUS_LABELS[sts[i]]}</span>}
                          <span className="chev"><Icon name="chev" size={18} /></span>
                        </button>
                      ))}
                      {ex.length > 0 && <div data-week-extras={w.number}>{ex.map((l) => <ExtraRowItem key={l.id} l={l} showDate />)}</div>}
                      <div className="add-line"><AddWorkoutButton date={today >= ws && today <= we ? today : we < today ? we : today} /></div>
                      {w.sessions[0]?.date && <RehabWeekLine weekStartDate={w.sessions[0].date} onOpen={(d) => { setCareTab('rehab'); openWellness('care', d); }} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ Détail séance ------------------------------ */

export function setText(s: PlannedSet): string {
  const p: string[] = [];
  if (s.reps !== undefined) p.push(`${s.reps} reps`);
  if (s.load !== undefined) p.push(`${s.load} kg`);
  else if (s.loadText) p.push(s.loadText);
  if (s.distanceM) p.push(s.distanceM >= 1000 ? `${s.distanceM / 1000} km` : `${s.distanceM} m`);
  if (s.durationSec) p.push(s.durationSec >= 120 ? `${Math.round(s.durationSec / 60 * 10) / 10} min` : `${s.durationSec} s`);
  if (s.pace) p.push(s.pace);
  if (s.targetHR) p.push(`FC ${s.targetHR}`);
  if (s.targetRPE) p.push(`RPE ${s.targetRPE}`);
  return p.join(' · ');
}

export function exerciseSummary(e: Exercise): string {
  const t = e.sets.map(setText);
  const uniform = t.every((x) => x === t[0]);
  const base = uniform ? `${e.sets.length > 1 ? `${e.sets.length} × ` : ''}${t[0] || ''}` : t.map((x, i) => `S${i + 1} ${x}`).join(' / ');
  const rest = e.sets[0]?.restSec ?? e.restSec;
  return [base, rest ? `repos ${rest} s` : '', e.tempo ? `tempo ${e.tempo}` : ''].filter(Boolean).join(' · ');
}

export function blockMeta(b: Block): string {
  return [BLOCK_FORMAT_LABELS[b.format], b.durationMin && `${b.durationMin} min`, b.rounds && `${b.rounds} rounds`, b.timeCapMin && `cap ${b.timeCapMin} min`, b.intervalSec && b.format === 'intervals' && `${b.intervalSec}s / ${b.restIntervalSec || 0}s`].filter(Boolean).join(' · ');
}

export function SessionPlan({ s, date }: { s: Session; date?: string }) {
  return (
    <>
      {s.warmup?.length ? <div className="card soft"><div className="bold small mb8">Échauffement</div>{s.warmup.map((w, i) => <p key={i} className="small">• {w}</p>)}</div> : null}
      {s.blocks.map((b) => (
        <div key={b.id} className="block-card mt12">
          <div className="block-head"><div className="fmt">{blockMeta(b)}</div><h3>{b.name}</h3>{b.instructions && <p className="small muted mt8">{b.instructions}</p>}</div>
          {b.exercises.map((e) => (
            <div key={e.id} className="ex">
              <div className="ex-name">{e.name}</div>
              <div className="ex-plan">{exerciseSummary(e)}</div>
              {e.notes && <div className="small mt8">{e.notes}</div>}
              {e.alternative && <div className="small muted mt8">Alternative : {e.alternative}</div>}
              {date && <ExerciseWarning ex={e} date={date} />}
            </div>
          ))}
        </div>
      ))}
      {s.cooldown?.length ? <div className="card soft mt12"><div className="bold small mb8">Retour au calme</div>{s.cooldown.map((w, i) => <p key={i} className="small">• {w}</p>)}</div> : null}
      {s.technicalNotes && <div className="card soft mt12"><div className="bold small mb8">Instructions techniques</div><p className="small pre">{s.technicalNotes}</p></div>}
    </>
  );
}

export function SessionDetail({ sessionId }: { sessionId: string }) {
  useData();
  const ver = activeContent();
  const [skip, setSkip] = useState(false);
  const [reason, setReason] = useState('');
  if (!ver) return null;
  const f = findSession(ver.content, sessionId);
  if (!f) return <div className="screen"><TopBar title="Séance" onBack={back} /><p>Séance introuvable dans la version active.</p></div>;
  const s = f.session;
  const st = statusOf(s.id, ver.programId);
  const log = logFor(s.id, ver.programId);
  const locked = lockedSessionIds(ver.programId).has(s.id);
  const emptyStart = !!log && isEmptyStart(log); // V1.2.9 : ouverte par erreur, sans saisie
  const again = emptyStart && getState().logs.some((l) => l.id !== log.id && l.programId === ver.programId && l.sessionId === s.id);
  return (
    <div className="screen full">
      <TopBar title={`Semaine ${f.week.number}`} onBack={back} right={!locked ? <button className="icon-btn" onClick={() => go({ name: 'editSession', sessionId })} aria-label="Modifier"><Icon name="edit" /></button> : undefined} />
      <div className="row between"><span className="small muted" style={{ textTransform: 'capitalize' }}>{s.date ? formatDayShort(s.date) : ''} · {f.phaseName}</span><span className={`chip ${st === 'upcoming' && s.date && s.date < todayISO() ? 'missed' : st}`}>{st === 'upcoming' && s.date && s.date < todayISO() ? 'Non réalisé' : STATUS_LABELS[st]}</span></div>
      <h1 className="mt8">{s.name}</h1>
      {s.objective && <p className="muted mt8">{s.objective}</p>}
      <div className="grid3 mt16">
        <div className="card tight"><div className="stat"><div className="v">{s.estimatedDurationMin ?? '—'}<small>min</small></div><div className="l">Durée estimée</div></div></div>
        <div className="card tight"><div className="stat"><div className="v">{s.targetRPE ?? '—'}</div><div className="l">RPE cible</div></div></div>
        <div className="card tight"><div className="stat"><div className="v">{s.blocks.reduce((a, b) => a + b.exercises.length, 0)}</div><div className="l">Exercices</div></div></div>
      </div>
      {locked && <div className="mt12"><Banner>{emptyStart ? 'Séance ouverte, sans aucune saisie. Vous pouvez la reprendre, ou annuler le démarrage si c’était une erreur.' : 'Séance enregistrée : elle est verrouillée et ne sera jamais modifiée par une nouvelle version du programme.'}</Banner></div>}
      {emptyStart && <button className="btn block mt12" data-cancel-start onClick={() => confirmCancelStart(s.name, [log.id], again ? 'La réalisation précédente est conservée telle quelle.' : 'Elle retrouvera son état d’avant.')}>Annuler le démarrage</button>}
      {s.date && <div className="mt12"><RestrictionsBanner date={s.date} title="Restrictions actives ce jour" /></div>}
      <div className="mt16"><SessionPlan s={s} date={s.date || todayISO()} /></div>
      {s.date && <RehabSection date={s.date} restrictions={false} />}
      <div className="card tight mt16 soft" data-session-add>
        <div className="small muted">Besoin d’une séance en plus ce jour-là, ou d’une copie libre de celle-ci ?</div>
        <div className="row mt8" style={{ gap: 8, flexWrap: 'wrap' }}>
          <AddWorkoutButton date={s.date && s.date <= todayISO() ? s.date : todayISO()} className="btn sm" />
          <button className="btn sm" onClick={() => go({ name: 'extraEdit', date: s.date && s.date <= todayISO() ? s.date : todayISO(), fromSessionId: s.id })}><Icon name="plus" /> Dupliquer en supplémentaire</button>
        </div>
      </div>

      <div className="timer-bar"><div className="timer-bar-inner">
        {log && log.status !== 'in_progress' && <button className="btn" onClick={() => go({ name: 'logView', logId: log.id })}>Résumé</button>}
        {(st === 'upcoming') && <button className="btn" onClick={() => setSkip(true)}>Sauter</button>}
        <button className="btn primary grow" onClick={() => startWorkout(s.id)}><Icon name="play" /> {st === 'in_progress' ? 'Reprendre' : st === 'upcoming' ? (s.date && s.date < todayISO() ? 'Saisir après coup' : 'Commencer') : 'Refaire'}</button>
      </div></div>

      {skip && (
        <Sheet title="Sauter la séance" onClose={() => setSkip(false)}>
          <TextField label="Raison (facultatif)" value={reason} onChange={setReason} placeholder="Fatigue, manque de temps, douleur…" />
          <div className="toggle-chips mt12">{['Manque de temps', 'Fatigue', 'Douleur', 'Maladie', 'Imprévu'].map((r) => <button key={r} className={`toggle-chip${reason === r ? ' on' : ''}`} onClick={() => setReason(r)}>{r}</button>)}</div>
          <button className="btn primary block mt16" onClick={async () => { await skipSession(ver, s.id, reason, !!getState().programs.find((p) => p.id === ver.programId)?.isDemo); setSkip(false); toast('Séance marquée comme sautée'); }}>Confirmer</button>
        </Sheet>
      )}
    </div>
  );
}

/* ------------------------------ Import programme ------------------------------ */

function nextMonday(): string { const t = todayISO(); return isoDow(t) === 1 ? t : addDays(mondayOf(t), 7); }

export function ImportProgramScreen() {
  useData();
  const [text, setText] = useState('');
  const [startOverride, setStartOverride] = useState('');
  const [res, setRes] = useState<ValidationResult | null>(null);
  const [parseErr, setParseErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const validate = (t = text, so = startOverride) => {
    setRes(null); setParseErr(null);
    const p = parseJSONText(t);
    if (p.error) { setParseErr(p.error); return; }
    setRes(validateProgram(p.data, { startDate: so || undefined }));
  };
  const existing = res?.content ? getState().programs.find((p) => p.id === res.content!.id) : undefined;
  const existingVer = existing ? activeContent(existing) : undefined;
  const diff = res?.content && existingVer ? diffPrograms(existingVer.content, res.content, existing!.id) : null;

  const confirm = async () => {
    if (!res?.content) return;
    setBusy(true);
    try {
      if (existing && existingVer) {
        const ok = await confirmDialog('Nouvelle version', `Le programme « ${existing.name} » existe déjà. L’import créera la version ${versionsOf(existing.id).length + 1}. Les séances déjà réalisées restent inchangées.`, { ok: 'Créer la version' });
        if (!ok) { setBusy(false); return; }
        const next = cloneContent(res.content);
        const prot = protectLocked(existingVer.content, next, existing.id);
        await addVersion(existing.id, next, 'import', `Import JSON${prot.length ? ` (${prot.length} séance(s) réalisée(s) protégée(s))` : ''}`);
        await saveSettings({ activeProgramId: existing.id });
      } else {
        const ok = await confirmDialog('Importer ce programme ?', `${res.content.name} — ${summarize(res.content).weeks} semaines, ${summarize(res.content).sessions} séances, à partir du ${formatDayShort(res.content.startDate)}.`, { ok: 'Importer' });
        if (!ok) { setBusy(false); return; }
        await createProgramFromContent(res.content, 'import', 'Import initial');
      }
      toast('Programme importé');
      resetProgramSpace(); resetTo('program');
    } catch (e: any) { toast(`Erreur : ${e.message}`); }
    setBusy(false);
  };

  return (
    <div className="screen full">
      <TopBar title="Importer un programme" onBack={back} />
      <p className="muted small">Collez le JSON généré par votre coach IA (format <span className="code">hybrid2027.program</span>) ou importez un fichier. Rien n’est enregistré avant votre confirmation.</p>
      <div className="stack mt12">
        <FilePick accept=".json,application/json,text/plain" label="Importer un fichier JSON" onStart={() => { setText(''); setRes(null); setParseErr(null); }} onText={(t) => { setText(t); validate(t); }} />
        <textarea className="code" placeholder='{ "format": "hybrid2027.program", "schemaVersion": "1.0", "program": { … } }' value={text} onChange={(e: any) => setText(e.target.value)} />
        <div className="btn-row">
          <button className="btn sm" onClick={() => { const t = JSON.stringify(buildProgramJSON({ weeks: 12, startDate: nextMonday(), id: 'hybrid2027-exemple-12s', name: 'Exemple — Hybrid 12 semaines' }), null, 2); setText(t); validate(t); }}>Exemple 12 semaines</button>
          <button className="btn sm primary" disabled={!text.trim()} onClick={() => validate()}>Valider</button>
        </div>
      </div>

      {parseErr && <div className="mt16"><Banner kind="err">{parseErr}</Banner></div>}
      {res && (
        <div className="stack mt16">
          {res.errors.length > 0 && <Banner kind="err"><b>{res.errors.length} erreur(s) bloquante(s)</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{res.errors.map((e) => <li key={e}>{e}</li>)}</ul></Banner>}
          <div className="card tight">
            <div className="field">
              <label>Date de début (correction)</label>
              <input type="date" value={startOverride || res.content?.startDate || ''} onChange={(e: any) => { setStartOverride(e.target.value); validate(text, e.target.value); }} />
            </div>
          </div>
          {res.warnings.length > 0 && (
            <details className="card tight">
              <summary className="row between"><span className="bold small">{res.warnings.length} champ(s) manquant(s) ou avertissement(s)</span><Icon name="chev" size={18} /></summary>
              <ul className="small mt8" style={{ paddingLeft: 18, margin: 0 }}>{res.warnings.slice(0, 80).map((w) => <li key={w} className="muted">{w}</li>)}</ul>
              {res.warnings.length > 80 && <p className="xs muted">… et {res.warnings.length - 80} autres</p>}
            </details>
          )}
          {res.content && <ImportPreview c={res.content} />}
          {diff && (
            <Banner kind="info">Ce programme existe déjà (« {existing!.name} », v{existingVer!.version}). Différences : {diff.totals.sessionsChanged} séance(s) modifiée(s), {diff.totals.added} exercice(s) ajouté(s), {diff.totals.removed} supprimé(s), {diff.totals.loads} charge(s) modifiée(s).</Banner>
          )}
          {res.ok && <button className="btn primary block" disabled={busy} onClick={confirm}><Icon name="check" /> {existing ? 'Créer une nouvelle version' : 'Confirmer l’importation'}</button>}
        </div>
      )}
    </div>
  );
}

function ImportPreview({ c }: { c: ProgramContent }) {
  const s = summarize(c);
  return (
    <div className="card">
      <div className="small muted">Aperçu</div>
      <h3 className="mt8">{c.name}</h3>
      <p className="small muted">{formatDayShort(c.startDate)} → {c.endDate ? formatDayShort(c.endDate) : '—'}</p>
      <div className="grid3 mt12">
        <div className="stat"><div className="v">{s.weeks}</div><div className="l">semaines</div></div>
        <div className="stat"><div className="v">{s.sessions}</div><div className="l">séances</div></div>
        <div className="stat"><div className="v">{s.exercises}</div><div className="l">exercices</div></div>
      </div>
      <div className="divider" />
      {c.phases.map((ph) => (
        <details key={ph.id}>
          <summary className="list-item"><div className="grow bold">{ph.name}</div><span className="small muted">{ph.weeks.length} sem.</span></summary>
          {ph.weeks.map((w) => (
            <div key={w.id} className="small" style={{ padding: '6px 4px' }}>
              <b>S{w.number}</b>{w.isDeload ? ' (allégée)' : ''} — {w.sessions.map((x) => `${x.date ? formatDayShort(x.date) : '?'} ${x.name}`).join(' · ')}
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}

/* ------------------------------ Versions ------------------------------ */

const SOURCE_LABEL: Record<string, string> = { import: 'Import', coach_adjustment: 'Ajustement coach', manual: 'Modification manuelle', demo: 'Démo', restore: 'Restauration' };

export function VersionsScreen() {
  useData();
  const prog = activeProgram();
  const cur = activeContent();
  if (!prog || !cur) return null;
  const versions = versionsOf(prog.id).slice().reverse();
  return (
    <div className="screen full">
      <TopBar title="Historique des versions" onBack={back} />
      <p className="small muted mb12">Chaque import, ajustement ou modification crée une version. Les résultats des séances sont conservés indépendamment des versions.</p>
      <div className="stack">
        {versions.map((v) => (
          <div key={v.id} className="card tight">
            <div className="row between"><h3>Version {v.version}</h3>{v.version === prog.activeVersion ? <span className="chip completed">Active</span> : null}</div>
            <p className="small muted">{new Date(v.createdAt).toLocaleString('fr-CA')} · {SOURCE_LABEL[v.source] || v.source}</p>
            {v.reason && <p className="small mt8">{v.reason}</p>}
            {v.changeLog?.length ? <ul className="small mt8" style={{ paddingLeft: 18, margin: '8px 0 0' }}>{v.changeLog.map((c, i) => <li key={i}>{c.change}{c.reason ? <span className="muted"> — {c.reason}</span> : null}</li>)}</ul> : null}
            <div className="btn-row mt12">
              <button className="btn sm" onClick={() => downloadText(`${v.programId}-v${v.version}.json`, JSON.stringify({ format: 'hybrid2027.program', schemaVersion: '1.0', program: v.content }, null, 2), 'application/json')}><Icon name="download" /> JSON</button>
              {v.version !== prog.activeVersion && (
                <button className="btn sm" onClick={async () => {
                  if (!(await confirmDialog(`Revenir à la version ${v.version} ?`, 'Une nouvelle version identique sera créée. Les séances déjà réalisées restent inchangées.', { ok: 'Restaurer' }))) return;
                  const next = cloneContent(v.content);
                  protectLocked(cur.content, next, prog.id);
                  await addVersion(prog.id, next, 'restore', `Restauration de la version ${v.version}`);
                  toast('Version restaurée');
                }}>Restaurer</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Liste des programmes ------------------------------ */

export function ProgramsScreen() {
  const data = useData();
  const act = activeProgram();
  return (
    <div className="screen full">
      <TopBar title="Mes programmes" onBack={back} />
      <div className="stack">
        {data.programs.map((p) => {
          const v = activeContent(p);
          return (
            <div key={p.id} className="card tight">
              <div className="row between"><h3 className="grow">{p.name}</h3>{p.id === act?.id ? <span className="chip completed">Actif</span> : null}{p.isDemo ? <span className="chip demo">Fictif</span> : null}</div>
              <p className="small muted">{v ? `${formatShort(v.content.startDate)} → ${v.content.endDate ? formatShort(v.content.endDate) : '—'} · v${p.activeVersion}` : ''}</p>
              <div className="btn-row mt12">
                {p.id !== act?.id && <button className="btn sm" onClick={async () => { await saveSettings({ activeProgramId: p.id }); toast('Programme activé'); }}>Activer</button>}
                <button className="btn sm danger" aria-label={`Supprimer « ${p.name} »`} onClick={async () => {
                  if (!(await confirmDialog(`Supprimer « ${p.name} » ?`, 'Le programme et ses versions seront supprimés. Les résultats des séances sont conservés dans l’historique.', { ok: 'Supprimer', danger: true }))) return;
                  await deleteProgram(p.id, false); toast('Programme supprimé');
                }}><Icon name="trash" /></button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="stack mt16">
        <button className="btn block" onClick={() => go({ name: 'importProgram' })}><Icon name="upload" /> Importer un programme</button>
        <button className="btn block" onClick={() => go({ name: 'newProgram' })}><Icon name="plus" /> Créer un programme vide</button>
      </div>
    </div>
  );
}

/* ------------------------------ Nouveau programme ------------------------------ */

export function NewProgramScreen() {
  const [name, setName] = useState('Mon programme hybride');
  const [start, setStart] = useState(nextMonday());
  const [weeks, setWeeks] = useState<number | undefined>(8);
  const [goals, setGoals] = useState('Force, endurance, maintien HYROX');
  const create = async () => {
    const n = Math.max(1, Math.min(52, weeks || 4));
    const slug = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
    const raw = {
      program: {
        id: `prog-${slug}-${Date.now().toString(36)}`, name, startDate: start, goals: goals.split(/[,;\n]/).map((g) => g.trim()).filter(Boolean),
        phases: [{ id: 'phase-1', name: 'Phase 1', weeks: Array.from({ length: n }, (_, i) => ({
          id: `w${i + 1}`, number: i + 1,
          sessions: [['mon', 1, 'Endurance & Stability'], ['tue', 2, 'Strength & Power'], ['thu', 4, 'Hybrid CrossFit']].map(([k, d, nm]) => ({
            id: `w${i + 1}-${k}`, day: d, name: nm, type: nm, targetRPE: 7, estimatedDurationMin: 60,
            blocks: [{ id: `w${i + 1}-${k}-b1`, name: 'Bloc principal', format: 'other', exercises: [] }],
          })),
        })) }],
      },
    };
    const v = validateProgram(raw);
    if (!v.content) { toast(v.errors[0] || 'Erreur'); return; }
    await createProgramFromContent(v.content, 'manual', 'Création manuelle');
    toast('Programme créé — ajoutez vos exercices dans chaque séance');
    resetProgramSpace(); resetTo('program');
  };
  return (
    <div className="screen full">
      <TopBar title="Nouveau programme" onBack={back} />
      <div className="card">
        <TextField label="Nom" value={name} onChange={setName} />
        <div className="field"><label>Date de début (lundi conseillé)</label><input type="date" value={start} onChange={(e: any) => setStart(e.target.value)} /></div>
        <div className="field"><label>Durée</label>
          <div className="toggle-chips">{[4, 8, 12].map((w) => <button key={w} className={`toggle-chip${weeks === w ? ' on' : ''}`} onClick={() => setWeeks(w)}>{w} semaines</button>)}</div>
        </div>
        <NumField label="Durée personnalisée" unit="semaines" value={weeks} onChange={setWeeks} step="1" />
        <TextField label="Objectifs (séparés par des virgules)" value={goals} onChange={setGoals} />
      </div>
      <p className="small muted mt12">Trois séances par semaine (lundi, mardi, jeudi) sont créées. Modifiez-les ensuite librement, ou importez un JSON complet pour aller plus vite.</p>
      <button className="btn primary block mt16" onClick={create} disabled={!name.trim() || !start}>Créer</button>
    </div>
  );
}

/* ------------------------------ Édition d'une séance ------------------------------ */

const FORMATS = Object.keys(BLOCK_FORMAT_LABELS) as BlockFormat[];
const CATS = ['strength', 'olympic', 'gymnastics', 'run', 'erg', 'hyrox', 'conditioning', 'core', 'mobility', 'accessory', 'other'];

export function EditSessionScreen({ sessionId }: { sessionId: string }) {
  useData();
  const ver = activeContent();
  const found = ver ? findSession(ver.content, sessionId) : undefined;
  const [s, setS] = useState<Session | null>(found ? JSON.parse(JSON.stringify(found.session)) : null);
  if (!ver || !found || !s) return <div className="screen"><TopBar title="Modifier" onBack={back} /><p>Séance introuvable.</p></div>;
  if (lockedSessionIds(ver.programId).has(sessionId)) return <div className="screen"><TopBar title="Modifier" onBack={back} /><Banner>Cette séance a déjà été réalisée ou commencée : elle ne peut plus être modifiée.</Banner></div>;

  const ws = weekStart(ver.content, found.week.number), we = addDays(ws, 6);
  const save = async () => {
    // RC4 : une séance déplacée hors de sa semaine restait rattachée à sa semaine d'origine (cause de la séance « invisible »).
    if (s.date && (s.date < ws || s.date > we)) {
      const ok = await confirmDialog('Date hors de la semaine', `Cette séance appartient à la semaine ${found.week.number} (${formatShort(ws)} → ${formatShort(we)}). Elle restera rattachée à cette semaine. Pour ajouter un entraînement à une autre date, utilisez plutôt « Ajouter un entraînement ».`, { ok: 'Enregistrer quand même' });
      if (!ok) return;
    }
    const next = cloneContent(ver.content);
    for (const ph of next.phases) for (const w of ph.weeks) {
      const i = w.sessions.findIndex((x) => x.id === sessionId);
      if (i >= 0) {
        const clean = { ...s, day: s.date ? isoDow(s.date) : s.day };
        w.sessions[i] = clean;
        w.sessions.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      }
    }
    await addVersion(ver.programId, next, 'manual', `Modification manuelle : ${s.name}`, undefined, { coalesceManual: true });
    toast('Séance enregistrée (nouvelle version)');
    replace({ name: 'session', sessionId });
  };

  return (
    <div className="screen full">
      <TopBar title="Modifier la séance" onBack={back} right={<button className="btn sm primary" onClick={save}>OK</button>} />
      <div className="mb12" data-edit-hint><Banner>Modifier remplace la séance prescrite dans une nouvelle version du programme. Pour ajouter une séance en plus, utilisez <button className="bold" style={{ textDecoration: 'underline' }} onClick={() => replace({ name: 'extraAdd', date: s.date && s.date <= todayISO() ? s.date : todayISO() })}>Ajouter un entraînement</button>.</Banner></div>
      <SessionEditorFields s={s} setS={setS} />
      <button className="btn primary block mt16" onClick={save}>Enregistrer</button>
    </div>
  );
}

/** Panneau d'exercice : ouvert à la création, ne se referme pas pendant la saisie du nom (RC4). */
function ExDetails({ initialOpen, children }: { initialOpen: boolean; children: any }) {
  const [open, setOpen] = useState(initialOpen);
  return <details className="card soft tight mt12" open={open} onToggle={(ev: any) => setOpen(ev.currentTarget.open)}>{children}</details>;
}

/** Éditeur de séance partagé (modification d'une séance prévue, carnet détaillé d'un entraînement supplémentaire). */
export function SessionEditorFields({ s, setS, extra = false }: { s: Session; setS: (s: Session) => void; extra?: boolean }) {
  const upd = (patch: Partial<Session>) => setS({ ...s, ...patch });
  const updBlock = (bi: number, patch: Partial<Block>) => upd({ blocks: s.blocks.map((b, i) => (i === bi ? { ...b, ...patch } : b)) });
  const updEx = (bi: number, ei: number, patch: Partial<Exercise>) => updBlock(bi, { exercises: s.blocks[bi].exercises.map((e, i) => (i === ei ? { ...e, ...patch } : e)) });
  const updSet = (bi: number, ei: number, si: number, patch: Partial<PlannedSet>) => {
    const e = s.blocks[bi].exercises[ei];
    updEx(bi, ei, { sets: e.sets.map((x, i) => (i === si ? { ...x, ...patch } : x)) });
  };
  const nid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const numOrU = (v: string) => (v === '' ? undefined : Number(v));

  return (
    <>
      <div className="card">
        <TextField label="Nom" value={s.name} onChange={(v) => upd({ name: v })} />
        {!extra && (
          <div className="grid2">
            <div className="field"><label>Date</label><input type="date" value={s.date || ''} onChange={(e: any) => upd({ date: e.target.value })} /></div>
            <TextField label="Type" value={s.type} onChange={(v) => upd({ type: v })} />
          </div>
        )}
        <TextField label="Objectif" value={s.objective} onChange={(v) => upd({ objective: v })} />
        <div className="grid2">
          <NumField label="Durée estimée" unit="min" value={s.estimatedDurationMin} onChange={(v) => upd({ estimatedDurationMin: v })} />
          <NumField label="RPE cible" value={s.targetRPE} onChange={(v) => upd({ targetRPE: v })} />
        </div>
        {extra && <p className="xs muted">Durée et RPE réels se saisissent au bilan de fin de séance.</p>}
        <TextField label="Échauffement (une ligne par élément)" multiline value={(s.warmup || []).join('\n')} onChange={(v) => upd({ warmup: v.split('\n').filter((x) => x.trim()) })} />
        <TextField label="Retour au calme" multiline value={(s.cooldown || []).join('\n')} onChange={(v) => upd({ cooldown: v.split('\n').filter((x) => x.trim()) })} />
        <TextField label="Instructions techniques" multiline value={s.technicalNotes} onChange={(v) => upd({ technicalNotes: v })} />
      </div>

      {s.blocks.map((b, bi) => (
        <div key={b.id} className="card mt16">
          <div className="row between"><h3>Bloc {bi + 1}</h3><button className="btn sm danger" aria-label={`Supprimer le bloc ${bi + 1}`} onClick={() => upd({ blocks: s.blocks.filter((_, i) => i !== bi) })}><Icon name="trash" /></button></div>
          <TextField label="Nom du bloc" value={b.name} onChange={(v) => updBlock(bi, { name: v })} />
          <div className="field"><label>Format</label><select value={b.format} onChange={(e: any) => updBlock(bi, { format: e.target.value })}>{FORMATS.map((f) => <option key={f} value={f}>{BLOCK_FORMAT_LABELS[f]}</option>)}</select></div>
          <div className="grid3">
            <NumField label="Durée" unit="min" value={b.durationMin} onChange={(v) => updBlock(bi, { durationMin: v })} />
            <NumField label="Rounds" value={b.rounds} onChange={(v) => updBlock(bi, { rounds: v })} />
            <NumField label="Cap" unit="min" value={b.timeCapMin} onChange={(v) => updBlock(bi, { timeCapMin: v })} />
          </div>
          <TextField label="Consignes" value={b.instructions} onChange={(v) => updBlock(bi, { instructions: v })} />
          {b.exercises.map((e, ei) => (
            <ExDetails key={e.id} initialOpen={!e.name}>
              <summary className="row between"><span className="bold">{e.name || 'Nouvel exercice'}</span><span className="small muted">{e.sets.length} série(s)</span></summary>
              <div className="mt12">
                <TextField label="Nom" value={e.name} onChange={(v) => updEx(bi, ei, { name: v })} />
                <div className="grid2">
                  <div className="field"><label>Catégorie</label><select value={e.category || 'other'} onChange={(ev: any) => updEx(bi, ei, { category: ev.target.value })}>{CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
                  <TextField label="Tempo" value={e.tempo} onChange={(v) => updEx(bi, ei, { tempo: v })} />
                </div>
                <div className="label small bold mt12 mb8">Séries : reps · kg · m · s · repos (s)</div>
                {e.sets.map((st, si) => (
                  <div key={st.id} className="row mb8" style={{ gap: 4 }}>
                    <span className="xs muted" style={{ width: 18 }}>{si + 1}</span>
                    <input placeholder="reps" value={st.reps ?? ''} onChange={(ev: any) => updSet(bi, ei, si, { reps: ev.target.value === '' ? undefined : /^\d+$/.test(ev.target.value) ? Number(ev.target.value) : ev.target.value })} style={{ padding: 8 }} />
                    <input placeholder="kg" inputMode="decimal" value={st.load ?? ''} onChange={(ev: any) => updSet(bi, ei, si, { load: numOrU(ev.target.value) })} style={{ padding: 8 }} />
                    <input placeholder="m" inputMode="numeric" value={st.distanceM ?? ''} onChange={(ev: any) => updSet(bi, ei, si, { distanceM: numOrU(ev.target.value) })} style={{ padding: 8 }} />
                    <input placeholder="s" inputMode="numeric" value={st.durationSec ?? ''} onChange={(ev: any) => updSet(bi, ei, si, { durationSec: numOrU(ev.target.value) })} style={{ padding: 8 }} />
                    <input placeholder="repos" inputMode="numeric" value={st.restSec ?? ''} onChange={(ev: any) => updSet(bi, ei, si, { restSec: numOrU(ev.target.value) })} style={{ padding: 8 }} />
                  </div>
                ))}
                <div className="btn-row">
                  <button className="btn sm" onClick={() => updEx(bi, ei, { sets: [...e.sets, { ...(e.sets[e.sets.length - 1] || {}), id: nid(`${e.id}-s`) }] })}>+ Série</button>
                  <button className="btn sm" disabled={e.sets.length <= 1} onClick={() => updEx(bi, ei, { sets: e.sets.slice(0, -1) })}>− Série</button>
                </div>
                <div className="grid2 mt12">
                  <TextField label="Charge (texte)" value={e.sets[0]?.loadText} onChange={(v) => updEx(bi, ei, { sets: e.sets.map((x) => ({ ...x, loadText: v || undefined })) })} placeholder="70 % 1RM" />
                  <TextField label="Allure" value={e.sets[0]?.pace} onChange={(v) => updEx(bi, ei, { sets: e.sets.map((x) => ({ ...x, pace: v || undefined })) })} placeholder="6:00/km" />
                  <TextField label="FC cible" value={e.sets[0]?.targetHR} onChange={(v) => updEx(bi, ei, { sets: e.sets.map((x) => ({ ...x, targetHR: v || undefined })) })} placeholder="Z2" />
                  <NumField label="RPE cible" value={e.sets[0]?.targetRPE} onChange={(v) => updEx(bi, ei, { sets: e.sets.map((x) => ({ ...x, targetRPE: v })) })} />
                </div>
                <TextField label="Notes techniques" value={e.notes} onChange={(v) => updEx(bi, ei, { notes: v })} />
                <TextField label="Alternative possible" value={e.alternative} onChange={(v) => updEx(bi, ei, { alternative: v })} />
                <button className="btn sm danger mt12" onClick={() => updBlock(bi, { exercises: b.exercises.filter((_, i) => i !== ei) })}>Supprimer l’exercice</button>
              </div>
            </ExDetails>
          ))}
          <button className="btn sm block mt12" onClick={() => { const id = nid(`${b.id}-e`); updBlock(bi, { exercises: [...b.exercises, { id, name: '', category: 'strength', sets: [{ id: `${id}-s1`, reps: 5 }] }] }); }}><Icon name="plus" /> Exercice</button>
        </div>
      ))}
      <button className="btn block mt16" onClick={() => upd({ blocks: [...s.blocks, { id: nid(`${s.id}-b`), name: `Bloc ${s.blocks.length + 1}`, format: 'strength', exercises: [] }] })}><Icon name="plus" /> Ajouter un bloc</button>
    </>
  );
}
