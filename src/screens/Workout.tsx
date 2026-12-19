import { useEffect, useMemo, useRef, useState } from 'react';
import { Banner, Icon, ScaleField, Scale, Sheet, TextField, NumField, ToggleChips, TopBar, confirmDialog, toast, useData } from '../ui/kit';
import { back, resetTo, go } from '../nav';
import { del } from '../db';
import { formatDayShort, formatDuration, parseDuration, todayISO } from '../logic/dates';
import { fieldsFor, lastComparable, saveLog, suggestFinalStatus } from '../logic/workout';
import type { FieldKind } from '../logic/workout';
import type { Block, Exercise, ExerciseResult, PreCheckin, PostWorkout, SessionLog, SetResult } from '../types';
import { BLOCK_FORMAT_LABELS, STATUS_LABELS } from '../types';
import { exerciseSummary, blockMeta, setText } from './Program';
import { ExerciseWarning, RestrictionsBanner } from './Care';
import { ExtraChip, ExtraLogActions } from './Extra';
import { activityLabel, isExtra } from '../logic/extra';

/* ------------------------------ Utilitaires ------------------------------ */

function useTick(active: boolean, ms = 250) {
  const [, setT] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setT((t) => t + 1), ms);
    return () => clearInterval(id);
  }, [active, ms]);
}

let audioCtx: any = null;
export function beep(freq = 880, dur = 0.15, times = 1) {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    for (let i = 0; i < times; i++) {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(audioCtx.destination);
      const t = audioCtx.currentTime + i * (dur + 0.08);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    }
    (navigator as any).vibrate?.(200);
  } catch { /* ignore */ }
}
function unlockAudio() { beep(440, 0.01, 1); }

const PAIN_ZONES = ['Épaule', 'Coude', 'Poignet', 'Nuque', 'Haut du dos', 'Bas du dos', 'Hanche', 'Genou', 'Cheville', 'Pied', 'Autre'];

/* ------------------------------ Écran principal ------------------------------ */

export function WorkoutScreen({ logId }: { logId: string }) {
  const data = useData();
  const stored = data.logs.find((l) => l.id === logId);
  const [log, setLog] = useState<SessionLog | undefined>(stored ? JSON.parse(JSON.stringify(stored)) : undefined);
  const [phase, setPhase] = useState<'checkin' | 'run' | 'post'>(stored?.checkin ? 'run' : 'checkin');
  const saveTimer = useRef<any>(null);
  const latest = useRef<SessionLog | undefined>(log);
  latest.current = log;

  const flush = () => { if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; } if (latest.current) void saveLog(latest.current); };
  const update = (fn: (l: SessionLog) => SessionLog) => {
    setLog((prev) => {
      if (!prev) return prev;
      const next = fn(JSON.parse(JSON.stringify(prev)));
      latest.current = next;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => { saveTimer.current = null; void saveLog(next); }, 250);
      return next;
    });
  };

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush); flush(); };
  }, []);

  if (!log) return <div className="screen"><TopBar title="Séance" onBack={back} /><p>Séance introuvable.</p></div>;

  const quit = () => {
    flush();
    toast('Séance sauvegardée — reprenez-la quand vous voulez');
    back();
  };

  if (phase === 'checkin') return <CheckinView log={log} onBack={quit} onDone={(c) => { update((l) => { l.checkin = c; return l; }); setPhase('run'); }} />;
  if (phase === 'post') return <PostView log={log} onBack={() => setPhase('run')} onSave={async (post, status, date) => {
    const l = latest.current!;
    const final: SessionLog = { ...l, post, status, date, finishedAt: l.finishedAt || new Date().toISOString() };
    if (saveTimer.current) clearTimeout(saveTimer.current);
    latest.current = final; setLog(final);
    await saveLog(final);
    toast(`Séance enregistrée : ${STATUS_LABELS[status]}`);
    resetTo('today');
  }} />;
  return <RunView log={log} update={update} onQuit={quit} onFinish={() => { flush(); setPhase('post'); }} />;
}

/* ------------------------------ Check-in ------------------------------ */

function CheckinView({ log, onDone, onBack }: { log: SessionLog; onDone: (c: PreCheckin) => void; onBack: () => void }) {
  const [c, setC] = useState<PreCheckin>(log.checkin || { pain: false, at: new Date().toISOString() });
  const u = (p: Partial<PreCheckin>) => setC({ ...c, ...p });
  return (
    <div className="screen full">
      <TopBar title="Check-in avant séance" onBack={onBack} />
      <h2>{log.plannedSnapshot.name}</h2>
      <p className="muted small mt8">Moins d’une minute. Touchez une valeur ; tout est facultatif.</p>
      <div className="card mt16">
        <ScaleField label="Énergie physique" value={c.physicalEnergy} onChange={(v) => u({ physicalEnergy: v })} max={5} ends={['Épuisée', 'Pleine forme']} />
        <ScaleField label="Énergie mentale" value={c.mentalEnergy} onChange={(v) => u({ mentalEnergy: v })} max={5} ends={['Vidée', 'Très alerte']} />
        <ScaleField label="Qualité du sommeil" value={c.sleepQuality} onChange={(v) => u({ sleepQuality: v })} max={5} ends={['Très mauvaise', 'Excellente']} />
        <ScaleField label="Récupération musculaire" value={c.muscleRecovery} onChange={(v) => u({ muscleRecovery: v })} max={5} ends={['Très courbaturée', 'Fraîche']} />
        <ScaleField label="Motivation" value={c.motivation} onChange={(v) => u({ motivation: v })} max={5} ends={['Aucune', 'Très motivée']} />
        <div className="field">
          <div className="scale-label"><span className="lbl">Douleur</span></div>
          <div className="seg"><button className={!c.pain ? 'on' : ''} onClick={() => u({ pain: false, painReport: undefined })}>Non</button><button className={c.pain ? 'on' : ''} onClick={() => u({ pain: true, painReport: c.painReport || { location: '', intensity: 2 } })}>Oui</button></div>
        </div>
        {c.pain && c.painReport && (
          <div className="card soft tight mt12">
            <div className="field"><label>Localisation</label>
              <ToggleChips multi={false} options={PAIN_ZONES} value={[c.painReport.location.split(' ')[0]]} onChange={(v) => u({ painReport: { ...c.painReport!, location: v[0] || '' } })} />
              <input className="mt8" placeholder="Préciser (ex. épaule droite)" value={c.painReport.location} onChange={(e: any) => u({ painReport: { ...c.painReport!, location: e.target.value } })} />
            </div>
            <ScaleField label="Intensité" min={0} max={10} danger optional={false} value={c.painReport.intensity} onChange={(v) => u({ painReport: { ...c.painReport!, intensity: v ?? 0 } })} />
            <TextField label="Commentaire (facultatif)" value={c.painReport.comment} onChange={(v) => u({ painReport: { ...c.painReport!, comment: v } })} />
            {c.painReport.intensity >= 7 && <div className="mt12"><Banner kind="err">Douleur importante : envisagez d’adapter ou de reporter la séance, et de consulter un professionnel de santé si elle persiste ou est inhabituelle.</Banner></div>}
          </div>
        )}
      </div>
      <div className="timer-bar"><div className="timer-bar-inner">
        <button className="btn" onClick={() => onDone({ pain: false, at: new Date().toISOString(), skipped: true })}>Passer</button>
        <button className="btn primary grow" onClick={() => onDone({ ...c, at: new Date().toISOString() })}><Icon name="play" /> Commencer</button>
      </div></div>
    </div>
  );
}

/* ------------------------------ Exécution (sans chronomètre) ------------------------------ */

function RunView({ log, update, onQuit, onFinish }: { log: SessionLog; update: (fn: (l: SessionLog) => SessionLog) => void; onQuit: () => void; onFinish: () => void }) {
  const [timerBlock, setTimerBlock] = useState<Block | null>(null);
  const [replaceIdx, setReplaceIdx] = useState<number | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const snapshot = log.plannedSnapshot;
  const exIndex = useMemo(() => { const m = new Map<string, number>(); log.exercises.forEach((e, i) => m.set(e.exerciseId, i)); return m; }, [log.exercises.length]);
  const active = log.exercises.filter((e) => !e.skipped);
  const allSets = active.flatMap((e) => e.sets);
  const done = allSets.filter((s) => s.done).length;
  const exDone = active.filter((e) => e.sets.length && e.sets.every((s) => s.done)).length;
  const skippedEx = log.exercises.filter((e) => e.skipped).length;
  const remaining = allSets.length - done;

  const toggleSet = (ei: number, si: number) => update((l) => { const s = l.exercises[ei].sets[si]; s.done = !s.done; s.doneAt = s.done ? new Date().toISOString() : undefined; return l; });
  const requestFinish = () => { if (remaining > 0 || skippedEx > 0) setConfirmEnd(true); else onFinish(); };
  const jump = (id: string) => document.getElementById(`ex-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="screen full">
      <div className="wk-header">
        <div className="row">
          <button className="icon-btn" onClick={onQuit} aria-label="Quitter"><Icon name="back" /></button>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="bold ellipsis">{snapshot.name}</div>
            <div className="xs muted">{exDone}/{active.length} exercices · {done}/{allSets.length} séries{skippedEx ? ` · ${skippedEx} passé(s)` : ''} · sauvegarde auto</div>
          </div>
        </div>
        <div className="progress mt8"><div style={{ width: `${allSets.length ? (done / allSets.length) * 100 : 0}%` }} /></div>
        <div className="hscroll mt8" role="navigation" aria-label="Aller à un exercice">
          {log.exercises.map((e) => {
            const full = !e.skipped && e.sets.length > 0 && e.sets.every((s) => s.done);
            return <button key={e.exerciseId} className={`toggle-chip${full ? ' on' : ''}`} style={{ minHeight: 34, padding: '6px 11px', fontSize: 13, whiteSpace: 'nowrap', flex: 'none', opacity: e.skipped ? .5 : 1, textDecoration: e.skipped ? 'line-through' : undefined }} onClick={() => jump(e.exerciseId)}>{full ? '✓ ' : ''}{e.actualName}</button>;
          })}
        </div>
      </div>

      {isExtra(log) && (
        <div className="mb12" data-extra-run>
          <RestrictionsBanner date={log.date} compact />
          <button className="btn sm block mt8" onClick={() => { onQuit(); go({ name: 'extraEdit', logId: log.id }); }}><Icon name="edit" /> Ajouter ou modifier des exercices</button>
        </div>
      )}
      {snapshot.warmup?.length ? <details className="card soft tight"><summary className="row between"><span className="bold small">Échauffement</span><Icon name="chev" size={16} /></summary>{snapshot.warmup.map((w, i) => <p key={i} className="small mt8">• {w}</p>)}</details> : null}

      {snapshot.blocks.map((b) => {
        const br = log.blocks.find((x) => x.blockId === b.id);
        const timed = ['emom', 'amrap', 'for_time', 'intervals'].includes(b.format);
        return (
          <div key={b.id} className="block-card mt12">
            <div className="block-head">
              <div className="row between"><div className="fmt">{blockMeta(b)}</div>
                {timed && <button className="btn sm ghost" style={{ minHeight: 32, padding: '0 8px' }} onClick={() => { unlockAudio(); setTimerBlock(b); }}><Icon name="timer" /> Minuteur (option)</button>}
              </div>
              <h3>{b.name}</h3>
              {b.instructions && <p className="small muted mt8">{b.instructions}</p>}
            </div>
            {b.exercises.map((ex) => {
              const ei = exIndex.get(ex.id);
              if (ei === undefined) return null;
              return <ExerciseRow key={ex.id} ex={ex} r={log.exercises[ei]} logId={log.id} date={log.date}
                onToggle={(si) => toggleSet(ei, si)}
                onChange={(fn) => update((l) => { fn(l.exercises[ei]); return l; })}
                onReplace={() => setReplaceIdx(ei)} />;
            })}
            {['amrap', 'for_time', 'rounds', 'emom', 'intervals', 'hyrox'].includes(b.format) && (
              <div className="ex">
                <div className="field"><label>Score du bloc ({BLOCK_FORMAT_LABELS[b.format]}, facultatif)</label>
                  <input placeholder={b.format === 'amrap' ? 'ex. 5 rounds + 12 reps' : b.format === 'for_time' ? 'ex. 12:34' : 'ex. temps, rounds, notes'} value={br?.score || ''} onChange={(e: any) => { const v = e.target.value; update((l) => { const x = l.blocks.find((y) => y.blockId === b.id); if (x) x.score = v; else l.blocks.push({ blockId: b.id, score: v }); return l; }); }} />
                </div>
              </div>
            )}
          </div>
        );
      })}

      {snapshot.cooldown?.length ? <div className="card soft tight mt12"><div className="bold small">Retour au calme</div>{snapshot.cooldown.map((w, i) => <p key={i} className="small mt8">• {w}</p>)}</div> : null}
      {snapshot.technicalNotes && <div className="card soft tight mt12"><div className="bold small">Instructions techniques</div><p className="small mt8 pre">{snapshot.technicalNotes}</p></div>}
      <button className="btn ghost block mt16" onClick={onQuit}>Quitter (reprendre plus tard)</button>

      <div className="timer-bar"><div className="timer-bar-inner">
        <button className="btn primary grow" onClick={requestFinish}><Icon name="check" /> Terminer l’entraînement</button>
      </div></div>

      {confirmEnd && (
        <Sheet title="Terminer maintenant ?" onClose={() => setConfirmEnd(false)}>
          <p className="muted">{remaining > 0 ? `${remaining} série(s) non cochée(s)` : ''}{remaining > 0 && skippedEx ? ' · ' : ''}{skippedEx ? `${skippedEx} exercice(s) passé(s)` : ''}. Les résultats saisis sont conservés tels quels ; la séance sera marquée « Modifié » par défaut (modifiable à l’étape suivante).</p>
          <div className="btn-row mt24">
            <button className="btn" onClick={() => setConfirmEnd(false)}>Revenir à la séance</button>
            <button className="btn primary" onClick={() => { setConfirmEnd(false); onFinish(); }}>Terminer tel quel</button>
          </div>
        </Sheet>
      )}
      {timerBlock && <BlockTimer block={timerBlock} logId={log.id} onClose={() => setTimerBlock(null)} />}
      {replaceIdx !== null && (
        <ReplaceSheet r={log.exercises[replaceIdx]} alternative={snapshot.blocks.flatMap((b) => b.exercises).find((e) => e.id === log.exercises[replaceIdx].exerciseId)?.alternative}
          onClose={() => setReplaceIdx(null)}
          onSave={(name, reason) => { update((l) => { const e = l.exercises[replaceIdx]; e.actualName = name; e.replaced = name !== e.plannedName; e.replaceReason = reason || undefined; return l; }); setReplaceIdx(null); }} />
      )}
    </div>
  );
}

function ExerciseRow({ ex, r, logId, date, onToggle, onChange, onReplace }: { ex: Exercise; r: ExerciseResult; logId: string; date: string; onToggle: (si: number) => void; onChange: (fn: (e: ExerciseResult) => void) => void; onReplace: () => void }) {
  const fields = fieldsFor(ex);
  const prev = useMemo(() => lastComparable(r.actualName, logId), [r.actualName, logId]);
  const [more, setMore] = useState(false);
  const prevText = prev ? prev.result.sets.filter((s) => s.done).map((s) => [s.reps, s.load !== undefined ? `${s.load}kg` : '', s.distanceM ? `${s.distanceM}m` : '', s.durationSec ? formatDuration(s.durationSec) : ''].filter((x) => x !== undefined && x !== '').join('×')).join(', ') : '';
  const unit: Record<FieldKind, string> = { load: 'kg', reps: 'reps', distance: 'm', duration: 'mm:ss' };
  const allDone = r.sets.length > 0 && r.sets.every((s) => s.done);
  return (
    <div className="ex" id={`ex-${r.exerciseId}`} style={{ scrollMarginTop: 150, opacity: r.skipped ? .55 : 1 }}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="ex-name">{r.replaced ? <><span className="diff-del" style={{ fontWeight: 500 }}>{r.plannedName}</span> → {r.actualName}</> : r.actualName}{r.skipped && <span className="chip skipped" style={{ marginLeft: 8 }}>Passé</span>}</div>
          <div className="ex-plan">{exerciseSummary(ex)}</div>
          <ExerciseWarning ex={{ name: r.actualName, category: r.replaced ? undefined : ex.category }} date={date} />
        </div>
        <button className="icon-btn plain" style={{ width: 36, height: 36 }} onClick={() => setMore(!more)} aria-label="Options"><Icon name="edit" size={18} /></button>
      </div>
      {ex.notes && <div className="xs muted mt8">{ex.notes}</div>}
      {prevText && !r.skipped && <div className="hint">Dernière fois ({formatDayShort(prev!.log.date)}) : {prevText}</div>}
      {r.skipped ? (
        <button className="btn sm mt8" onClick={() => onChange((e) => { e.skipped = false; })}>Reprendre cet exercice</button>
      ) : (
        <>
          <div className="mt8">
            {r.sets.map((s, si) => (
              <SetRow key={s.setId} idx={si} s={s} fields={fields} unit={unit} planned={ex.sets[si] ? setText(ex.sets[si]) : 'série ajoutée'}
                onToggle={() => onToggle(si)} onChange={(patch) => onChange((e) => { Object.assign(e.sets[si], patch); })} />
            ))}
          </div>
          <div className="btn-row mt8">
            <button className={`btn sm${allDone ? '' : ' sage'}`} aria-pressed={allDone} onClick={() => onChange((e) => { const v = !allDone; const t = new Date().toISOString(); e.sets.forEach((s) => { s.done = v; s.doneAt = v ? (s.doneAt || t) : undefined; }); })}>
              {allDone ? 'Tout décocher' : <><Icon name="check" /> Exercice terminé</>}
            </button>
            <button className="btn sm" onClick={() => onChange((e) => { e.skipped = true; e.sets.forEach((s) => { s.done = false; s.doneAt = undefined; }); })}>Passer</button>
          </div>
        </>
      )}
      {r.note && !more && <div className="small mt8"><span className="muted">Commentaire :</span> {r.note}</div>}
      {more && (
        <div className="card soft tight mt8">
          <div className="btn-row">
            <button className="btn sm" onClick={onReplace}><Icon name="swap" /> Remplacer</button>
            <button className="btn sm" onClick={() => onChange((e) => { const last = e.sets[e.sets.length - 1]; e.sets.push({ setId: `${e.exerciseId}-x${Date.now().toString(36)}`, done: false, added: true, load: last?.load, reps: last?.reps, distanceM: last?.distanceM, durationSec: last?.durationSec }); })}>+ Série</button>
            <button className="btn sm" disabled={!r.sets.some((s) => s.added)} onClick={() => onChange((e) => { const i = e.sets.map((s) => !!s.added).lastIndexOf(true); if (i >= 0) e.sets.splice(i, 1); })}>− Série</button>
          </div>
          <div className="field mt12"><div className="scale-label"><span className="lbl small">RPE de l’exercice</span><span className="xs muted">facultatif</span></div>
            <Scale min={5} max={10} value={r.rpe} onChange={(v) => onChange((e) => { e.rpe = v; })} /></div>
          {(ex.category === 'run' || ex.category === 'erg') && <NumField label="FC moyenne" unit="bpm" value={r.avgHR} onChange={(v) => onChange((e) => { e.avgHR = v; })} />}
          <TextField label="Commentaire" value={r.note} onChange={(v) => onChange((e) => { e.note = v || undefined; })} placeholder="Sensations, technique…" />
        </div>
      )}
    </div>
  );
}

function SetRow({ idx, s, fields, unit, planned, onToggle, onChange }: { idx: number; s: SetResult; fields: FieldKind[]; unit: Record<FieldKind, string>; planned: string; onToggle: () => void; onChange: (p: Partial<SetResult>) => void }) {
  const [durTxt, setDurTxt] = useState(s.durationSec !== undefined ? formatDuration(s.durationSec) : '');
  useEffect(() => { setDurTxt(s.durationSec !== undefined ? formatDuration(s.durationSec) : ''); }, [s.durationSec]);
  const val = (k: FieldKind) => (k === 'load' ? s.load : k === 'reps' ? s.reps : k === 'distance' ? s.distanceM : s.durationSec);
  const set = (k: FieldKind, v: number | undefined) => onChange(k === 'load' ? { load: v } : k === 'reps' ? { reps: v } : k === 'distance' ? { distanceM: v } : { durationSec: v });
  return (
    <div className={`set-row${s.done ? ' done' : ''}`} title={planned}>
      <span className="idx">{s.added ? '+' : idx + 1}</span>
      <div className="set-fields">
        {fields.map((k) => (
          <div key={k} className="sf">
            {k === 'duration'
              ? <input inputMode="numeric" aria-label={`Durée série ${idx + 1}`} placeholder="m:ss" value={durTxt} onChange={(e: any) => setDurTxt(e.target.value)} onBlur={() => set('duration', parseDuration(durTxt))} />
              : <input type="number" inputMode="decimal" step="any" aria-label={`${unit[k]} série ${idx + 1}`} value={val(k) ?? ''} onChange={(e: any) => set(k, e.target.value === '' ? undefined : Number(e.target.value))} />}
            <span className="unit">{k === 'duration' ? '' : unit[k]}</span>
          </div>
        ))}
      </div>
      <button className={`check${s.done ? ' on' : ''}`} onClick={() => { if (fields.includes('duration')) { const d = parseDuration(durTxt); if (d !== s.durationSec) onChange({ durationSec: d }); } onToggle(); }} aria-label={`Valider la série ${idx + 1}`} aria-pressed={s.done}><Icon name="check" /></button>
    </div>
  );
}

function ReplaceSheet({ r, alternative, onClose, onSave }: { r: ExerciseResult; alternative?: string; onClose: () => void; onSave: (name: string, reason: string) => void }) {
  const [name, setName] = useState(r.actualName);
  const [reason, setReason] = useState(r.replaceReason || '');
  return (
    <Sheet title="Remplacer l’exercice" onClose={onClose}>
      <p className="small muted mb12">Prévu : <b>{r.plannedName}</b>. Le programme n’est pas modifié ; le remplacement est enregistré dans cette séance.</p>
      {alternative && <button className="btn sm mb12" onClick={() => setName(alternative)}>Alternative prévue : {alternative}</button>}
      <TextField label="Exercice réalisé" value={name} onChange={setName} />
      <div className="field"><label>Raison</label><ToggleChips multi={false} options={['Douleur', 'Matériel indisponible', 'Fatigue', 'Technique', 'Préférence']} value={[reason]} onChange={(v) => setReason(v[0] || '')} /></div>
      <div className="btn-row mt16">
        <button className="btn" onClick={() => onSave(r.plannedName, '')}>Rétablir</button>
        <button className="btn primary" disabled={!name.trim()} onClick={() => onSave(name.trim(), reason)}>Valider</button>
      </div>
    </Sheet>
  );
}

/* ------------------------------ Minuteurs de bloc ------------------------------ */

interface TState { startedAt?: number; acc: number }

function BlockTimer({ block, logId, onClose }: { block: Block; logId: string; onClose: () => void }) {
  const key = `timer-${logId}-${block.id}`;
  const [t, setT] = useState<TState>(() => { try { return JSON.parse(sessionStorage.getItem(key) || '') as TState; } catch { return { acc: 0 }; } });
  const [mode, setMode] = useState<'auto' | 'stopwatch'>('auto');
  const [customMin, setCustomMin] = useState<number | undefined>(block.durationMin || block.timeCapMin);
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(t)); } catch { /* ignore */ } }, [t]);
  useTick(!!t.startedAt, 200);
  const elapsed = (t.acc + (t.startedAt ? Date.now() - t.startedAt : 0)) / 1000;
  const lastPhase = useRef<string>('');

  const f = block.format;
  let big = formatDuration(elapsed), sub = '', ended = false, phaseKey = '';
  if (mode === 'auto' && f === 'emom') {
    const iv = block.intervalSec || 60;
    const total = (block.durationMin ? block.durationMin * 60 : (block.rounds || 10) * iv);
    const round = Math.min(Math.floor(elapsed / iv) + 1, Math.ceil(total / iv));
    const left = iv - (elapsed % iv);
    ended = elapsed >= total;
    big = ended ? 'Terminé' : formatDuration(Math.ceil(left));
    sub = `Minute ${round} / ${Math.ceil(total / iv)}`;
    phaseKey = ended ? 'end' : `r${round}`;
  } else if (mode === 'auto' && f === 'intervals') {
    const w = block.intervalSec || 60, r = block.restIntervalSec || 0, n = block.rounds || 8, cyc = w + r;
    const k = Math.floor(elapsed / cyc), into = elapsed % cyc;
    ended = k >= n;
    const working = into < w;
    big = ended ? 'Terminé' : formatDuration(Math.ceil(working ? w - into : cyc - into));
    sub = ended ? '' : `${working ? 'Effort' : 'Récupération'} · ${k + 1}/${n}`;
    phaseKey = ended ? 'end' : `${k}-${working}`;
  } else if (mode === 'auto' && (customMin || f === 'amrap')) {
    const total = (customMin || 10) * 60;
    ended = elapsed >= total;
    big = ended ? 'Terminé' : formatDuration(Math.ceil(total - elapsed));
    sub = f === 'for_time' ? `Time cap ${customMin} min · écoulé ${formatDuration(elapsed)}` : `${f === 'amrap' ? 'AMRAP' : 'Compte à rebours'} ${customMin} min`;
    phaseKey = ended ? 'end' : 'run';
  } else { sub = 'Chronomètre'; phaseKey = 'sw'; }

  if (t.startedAt && phaseKey !== lastPhase.current) {
    if (lastPhase.current) beep(phaseKey === 'end' ? 660 : 880, phaseKey === 'end' ? 0.4 : 0.15, phaseKey === 'end' ? 3 : 1);
    lastPhase.current = phaseKey;
    if (phaseKey === 'end') setTimeout(() => setT((x) => (x.startedAt ? { acc: x.acc + (Date.now() - x.startedAt), startedAt: undefined } : x)), 0);
  }

  return (
    <Sheet title={block.name} onClose={onClose}>
      <div className="small muted center">{BLOCK_FORMAT_LABELS[f]}{block.instructions ? ` — ${block.instructions}` : ''}</div>
      <div className="card mt16" style={{ padding: '28px 18px' }}>
        <div className="big-timer">{big}</div>
        <div className="center muted mt8 bold">{sub}</div>
      </div>
      <div className="mt12"><div className="seg"><button className={mode === 'auto' ? 'on' : ''} onClick={() => setMode('auto')}>{f === 'emom' ? 'EMOM' : f === 'intervals' ? 'Intervalles' : 'Compte à rebours'}</button><button className={mode === 'stopwatch' ? 'on' : ''} onClick={() => setMode('stopwatch')}>Chronomètre</button></div></div>
      {mode === 'auto' && !['emom', 'intervals'].includes(f) && <NumField label="Durée" unit="min" value={customMin} onChange={setCustomMin} />}
      <div className="btn-row mt16">
        <button className="btn" onClick={() => { setT({ acc: 0 }); lastPhase.current = ''; }}>Réinitialiser</button>
        {t.startedAt
          ? <button className="btn primary" onClick={() => setT({ acc: t.acc + (Date.now() - t.startedAt!), startedAt: undefined })}><Icon name="pause" /> Pause</button>
          : <button className="btn primary" onClick={() => { unlockAudio(); if (ended) { setT({ acc: 0, startedAt: Date.now() }); lastPhase.current = ''; } else setT({ ...t, startedAt: Date.now() }); }}><Icon name="play" /> {t.acc ? 'Reprendre' : 'Démarrer'}</button>}
      </div>
      <p className="xs muted center mt12">Signal sonore à chaque changement d’intervalle (activez le son ; le mode silencieux de l’iPhone le coupe).</p>
    </Sheet>
  );
}

/* ------------------------------ Après séance ------------------------------ */

const FEELS = ['Frais', 'Normal', 'Courbatures légères', 'Courbatures fortes', 'Raideur', 'Jambes lourdes', 'Pump haut du corps'];

function PostView({ log, onBack, onSave }: { log: SessionLog; onBack: () => void; onSave: (p: PostWorkout, status: 'completed' | 'modified', date: string) => void }) {
  // La durée n'est jamais déduite du temps passé dans l'application : vide = donnée manquante
  const [p, setP] = useState<PostWorkout>(log.post ? { ...log.post } : { muscleFeel: [] });
  const [date, setDate] = useState<string>(log.date);
  const [status, setStatus] = useState<'completed' | 'modified'>(isExtra(log) ? 'completed' : log.status === 'completed' || log.status === 'modified' ? log.status : suggestFinalStatus(log));
  const u = (x: Partial<PostWorkout>) => setP({ ...p, ...x });
  const active = log.exercises.filter((e) => !e.skipped);
  const done = active.flatMap((e) => e.sets).filter((s) => s.done).length;
  const total = active.flatMap((e) => e.sets).length;
  const skipped = log.exercises.length - active.length;
  const save = () => {
    const clean: any = { ...p };
    if (!clean.pain) delete clean.painLocation;
    Object.keys(clean).forEach((k) => (clean[k] === undefined || clean[k] === '' || (Array.isArray(clean[k]) && !clean[k].length)) && delete clean[k]);
    onSave(clean, status, date || log.date);
  };
  return (
    <div className="screen full">
      <TopBar title="Bilan de la séance" onBack={onBack} />
      <h2>{log.plannedSnapshot.name}</h2>
      <p className="muted small mt8">{done}/{total} séries réalisées{skipped ? ` · ${skipped} exercice(s) passé(s)` : ''}{log.exercises.some((e) => e.replaced) ? ' · exercice(s) remplacé(s)' : ''}</p>
      <div className="card mt16">
        <div className="field"><label>Date de réalisation</label><input type="date" value={date} max={todayISO()} onChange={(e: any) => setDate(e.target.value)} /></div>
        <ScaleField label="RPE global réel" min={1} max={10} value={p.rpe} onChange={(v) => u({ rpe: v })} ends={['Très facile', 'Maximal']} />
        {log.plannedSnapshot.targetRPE && <p className="xs muted" style={{ marginTop: 6 }}>RPE prévu : {log.plannedSnapshot.targetRPE}</p>}
        <ScaleField label="Énergie après" max={5} value={p.energyAfter} onChange={(v) => u({ energyAfter: v })} ends={['Vidée', 'Pleine d’énergie']} />
        <ScaleField label="Plaisir à l’entraînement" max={5} value={p.enjoyment} onChange={(v) => u({ enjoyment: v })} ends={['Aucun', 'Énorme']} />
        <ScaleField label="Douleur" min={0} max={10} danger value={p.pain} onChange={(v) => u({ pain: v })} ends={['Aucune', 'Intense']} />
        {(p.pain ?? 0) > 0 && (
          <div className="field"><label>Localisation de la douleur</label>
            <ToggleChips multi={false} options={PAIN_ZONES} value={[(p.painLocation || '').split(' ')[0]]} onChange={(v) => u({ painLocation: v[0] || undefined })} />
            <input className="mt8" placeholder="Préciser (ex. genou gauche)" value={p.painLocation || ''} onChange={(e: any) => u({ painLocation: e.target.value || undefined })} />
          </div>
        )}
        <div className="field"><label>Sensations musculaires</label><ToggleChips options={FEELS} value={p.muscleFeel || []} onChange={(v) => u({ muscleFeel: v })} /></div>
        <div className="grid3">
          <NumField label="Durée réelle" unit="min" value={p.durationMin} onChange={(v) => u({ durationMin: v })} step="1" placeholder="—" />
          <NumField label="FC moy." unit="bpm" value={p.avgHR} onChange={(v) => u({ avgHR: v })} step="1" />
          <NumField label="FC max" unit="bpm" value={p.maxHR} onChange={(v) => u({ maxHR: v })} step="1" />
        </div>
        <p className="xs muted mt8">Tous les champs sont facultatifs. Une durée laissée vide est considérée comme non renseignée.</p>
        <TextField label="Commentaire (facultatif)" multiline value={p.comment} onChange={(v) => u({ comment: v || undefined })} placeholder="Ce qui a bien marché, ce qui a coincé…" />
        {!isExtra(log) && <div className="field"><label>Statut final</label>
          <div className="seg"><button className={status === 'completed' ? 'on' : ''} onClick={() => setStatus('completed')}>Complété</button><button className={status === 'modified' ? 'on' : ''} onClick={() => setStatus('modified')}>Modifié</button></div>
        </div>}
        {(p.pain ?? 0) >= 7 && <div className="mt12"><Banner kind="err">Douleur importante enregistrée. Si elle persiste, s’aggrave ou semble inhabituelle, consultez un professionnel de santé.</Banner></div>}
      </div>
      <div className="timer-bar"><div className="timer-bar-inner">
        <button className="btn" onClick={onBack}>Retour</button>
        <button className="btn primary grow" onClick={save}><Icon name="check" /> Enregistrer et terminer</button>
      </div></div>
    </div>
  );
}

/* ------------------------------ Résumé d'une séance enregistrée ------------------------------ */

export function LogView({ logId }: { logId: string }) {
  const data = useData();
  const log = data.logs.find((l) => l.id === logId);
  if (!log) return <div className="screen"><TopBar title="Séance" onBack={back} /><p>Enregistrement introuvable.</p></div>;
  const c = log.checkin;
  return (
    <div className="screen full">
      <TopBar title="Résumé" onBack={back} />
      <div className="row between"><span className="small muted">{formatDayShort(log.date)}{isExtra(log) ? ` · ${activityLabel(log.activityType)}` : ` · version ${log.programVersion}`}</span><span className="row" style={{ gap: 6 }}>{isExtra(log) && <ExtraChip />}<span className={`chip ${log.status}`}>{isExtra(log) && log.status !== 'in_progress' ? 'Réalisé' : STATUS_LABELS[log.status]}</span></span></div>
      <h1 className="mt8">{log.plannedSnapshot.name}</h1>
      {isExtra(log) && <p className="xs muted mt8" data-extra-note>Entraînement supplémentaire : non prescrit, hors adhérence au programme{log.duplicatedFrom ? ` · copie de « ${log.duplicatedFrom.name} »` : ''}.</p>}
      {log.isDemo && <span className="chip demo mt8">Données fictives</span>}
      {log.status === 'skipped' ? <div className="card mt16"><p>Séance sautée{log.skipReason ? ` : ${log.skipReason}` : ''}.</p></div> : (
        <>
          <div className="grid3 mt16">
            <div className="card tight"><div className="stat"><div className="v">{log.post?.rpe ?? '—'}</div><div className="l">{isExtra(log) ? 'RPE réel' : `RPE (prévu ${log.plannedSnapshot.targetRPE ?? '—'})`}</div></div></div>
            <div className="card tight"><div className="stat"><div className="v">{log.post?.durationMin !== undefined ? <>{log.post.durationMin}<small>min</small></> : <span className="small muted">non renseignée</span>}</div><div className="l">Durée réelle</div></div></div>
            <div className="card tight"><div className="stat"><div className="v">{log.post?.energyAfter ?? '—'}<small>{log.post?.enjoyment !== undefined ? ` · plaisir ${log.post.enjoyment}` : ''}</small></div><div className="l">Énergie après{log.post?.enjoyment !== undefined ? ' · plaisir /5' : ''}</div></div></div>
          </div>
          <div className="card mt12">
            <div className="bold small mb8">Check-in</div>
            {c && !c.skipped ? <p className="small">Énergie {c.physicalEnergy ?? '—'}/5 · mentale {c.mentalEnergy ?? '—'}/5 · sommeil {c.sleepQuality ?? '—'}/5 · récup. {c.muscleRecovery ?? '—'}/5 · motivation {c.motivation ?? '—'}/5 · douleur {c.pain ? `${c.painReport?.location} ${c.painReport?.intensity}/10` : 'non'}</p> : <p className="small muted">Non renseigné</p>}
          </div>
          <div className="card mt12">
            <div className="bold small mb8">Résultats</div>
            {log.exercises.map((e) => (
              <div key={e.exerciseId} className="list-item" style={{ display: 'block' }}>
                <div className="bold">{e.replaced ? `${e.actualName} (au lieu de ${e.plannedName})` : e.actualName}{e.skipped ? <span className="chip skipped" style={{ marginLeft: 6 }}>Passé</span> : null}</div>
                <div className="small muted">{e.sets.map((s) => (s.done ? [s.reps, s.load !== undefined ? `${s.load} kg` : '', s.distanceM ? `${s.distanceM} m` : '', s.durationSec ? formatDuration(s.durationSec) : ''].filter((x) => x !== undefined && x !== '').join(' × ') || '✓' : '✗')).join(' · ')}{e.rpe ? ` · RPE ${e.rpe}` : ''}</div>
                {e.note && <div className="small mt8">{e.note}</div>}
              </div>
            ))}
            {log.blocks.filter((b) => b.score).map((b) => <p key={b.blockId} className="small mt8"><b>Score {log.plannedSnapshot.blocks.find((x) => x.id === b.blockId)?.name} :</b> {b.score}</p>)}
          </div>
          {log.post?.comment && <div className="card mt12"><div className="bold small mb8">Commentaire</div><p className="small pre">{log.post.comment}</p></div>}
        </>
      )}
      {isExtra(log) ? <ExtraLogActions log={log} /> : <div className="stack mt16">
        {log.status !== 'skipped' && <button className="btn block" onClick={() => go({ name: 'workout', logId: log.id })}><Icon name="edit" /> Rouvrir et corriger</button>}
        <button className="btn danger block" onClick={async () => { if (await confirmDialog('Supprimer cet enregistrement ?', 'Les résultats de cette séance seront définitivement supprimés.', { ok: 'Supprimer', danger: true })) { await del('logs', log.id); toast('Enregistrement supprimé'); back(); } }}><Icon name="trash" /> Supprimer l’enregistrement</button>
      </div>}
    </div>
  );
}
