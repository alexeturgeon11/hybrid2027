/**
 * Analyse alimentaire assistée (V1.2.2) : photos, demandes d'analyse et résultats du coach IA (échanges manuels).
 *  • PhotoPicker : photos de repas ou d'étiquette, réduites et conservées sur l'appareil.
 *  • AnalysisPanel : état de l'analyse d'un repas, résultat appliqué, questions du coach.
 *  • AnalysesScreen : file des repas en attente, demande individuelle ou groupée, import et validation des résultats.
 */
import { useState } from 'react';
import { Banner, FilePick, Icon, TopBar, confirmDialog, toast, useData } from '../ui/kit';
import { back, go } from '../nav';
import { canSaveToLibrary } from '../logic/foodLibrary';
import { formatDayShort } from '../logic/dates';
import type { FoodPhotoRecord, MealConsumptionRecord } from '../types';
import { ANALYSIS_LABELS, MEAL_CATEGORY_LABELS, UNCERTAINTY_LABELS } from '../types';
import { copyText, downloadText } from '../logic/export';
import { parseJSONText } from '../logic/importProgram';
import { analysisStatus, logTotals } from '../logic/nutritionLog';
import { BuiltRequest, LineReview, ParsedResult, analysisQueue, applyAnalysisResult, buildAnalysisRequest, markRequested, parseAnalysisResult, reviewAnalysisResult, saveClarification } from '../logic/foodAnalysis';
import { MAX_PHOTOS_PER_MEAL, PhotoDraft, analyzedPhotoIds, deletePhotos, downloadPhoto, fmtBytes, photoStats, photosOf, preparePhoto, sharePhotos } from '../logic/photos';
import { fmtValue } from '../logic/nutrition';

/* ------------------------------ Photos ------------------------------ */

export interface PhotoEdit { existing: FoodPhotoRecord[]; removed: string[]; added: PhotoDraft[]; missing?: string[] }
export const photoEditFor = (log?: Pick<MealConsumptionRecord, 'photoIds'>): PhotoEdit => {
  const existing = log ? photosOf(log) : [];
  return { existing, removed: [], added: [], missing: (log?.photoIds || []).filter((id) => !existing.some((p) => p.id === id)) };
};
export const photoEditCount = (e: PhotoEdit) => e.existing.filter((p) => !e.removed.includes(p.id)).length + e.added.length;

function Thumb({ p, onRemove, onOpen }: { p: { id: string; dataUrl: string; kind: string; ref: string }; onRemove?: () => void; onOpen: () => void }) {
  return (
    <span className="photo-thumb" data-photo={p.id} data-photo-kind={p.kind}>
      <button type="button" className="photo-img" aria-label={`Voir la photo ${p.kind === 'label' ? 'de l’étiquette' : 'du repas'}`} onClick={onOpen}><img src={p.dataUrl} alt="" /></button>
      {p.kind === 'label' && <span className="photo-tag">étiquette</span>}
      {onRemove && <button type="button" className="photo-del" aria-label="Retirer la photo" data-photo-remove={p.id} onClick={onRemove}><Icon name="close" size={14} /></button>}
    </span>
  );
}

function PhotoViewer({ src, onClose }: { src: string; onClose: () => void }) {
  return <div className="photo-viewer" role="dialog" aria-label="Photo" onClick={onClose}><img src={src} alt="" /><button className="icon-btn" aria-label="Fermer la photo"><Icon name="close" /></button></div>;
}

/** Ajout et retrait de photos (repas, étiquette). Rien n'est enregistré avant « Enregistrer » ; aucune photo ne quitte l'appareil. */
export function PhotoPicker({ value, onChange }: { value: PhotoEdit; onChange: (v: PhotoEdit) => void }) {
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const count = photoEditCount(value);
  const add = async (files: FileList | null, kind: 'meal' | 'label') => {
    if (!files?.length) return;
    const room = MAX_PHOTOS_PER_MEAL - count;
    if (room <= 0) { toast(`Au plus ${MAX_PHOTOS_PER_MEAL} photos par repas.`); return; }
    setBusy(true);
    const added: PhotoDraft[] = [];
    try { for (const f of Array.from(files).slice(0, room)) added.push(await preparePhoto(f, kind)); } catch (e: any) { toast(e.message); }
    if (files.length > room) toast(`Au plus ${MAX_PHOTOS_PER_MEAL} photos par repas : ${files.length - room} photo(s) ignorée(s).`);
    onChange({ ...value, added: [...value.added, ...added] });
    setBusy(false);
  };
  const shown = [...value.existing.filter((p) => !value.removed.includes(p.id)), ...value.added];
  const missing = (value.missing || []).filter((id) => !value.removed.includes(id));
  return (
    <div data-photo-picker data-photo-count={count}>
      {shown.length > 0 && (
        <div className="photo-strip">
          {shown.map((p) => <Thumb key={p.id} p={p} onOpen={() => setView(p.dataUrl)} onRemove={() => onChange(value.added.some((a) => a.id === p.id) ? { ...value, added: value.added.filter((a) => a.id !== p.id) } : { ...value, removed: [...value.removed, p.id] })} />)}
        </div>
      )}
      {missing.length > 0 && <p className="xs muted mt8" data-photos-missing>{missing.length} photo(s) absente(s) de cet appareil (restaurée sans photos). <button type="button" className="xs bold" style={{ color: 'var(--sage-d)' }} onClick={() => onChange({ ...value, removed: [...value.removed, ...missing] })}>Retirer la mention</button></p>}
      <div className="grid2 mt8">
        <label className={`btn sm${busy || count >= MAX_PHOTOS_PER_MEAL ? ' disabled' : ''}`} style={{ cursor: 'pointer' }}>
          <Icon name="camera" /> Photo du repas
          <input type="file" accept="image/*" multiple data-photo-input="meal" style={{ display: 'none' }} disabled={busy || count >= MAX_PHOTOS_PER_MEAL} onChange={async (e: any) => { await add(e.target.files, 'meal'); e.target.value = ''; }} />
        </label>
        <label className={`btn sm${busy || count >= MAX_PHOTOS_PER_MEAL ? ' disabled' : ''}`} style={{ cursor: 'pointer' }}>
          <Icon name="tag" /> Étiquette
          <input type="file" accept="image/*" data-photo-input="label" style={{ display: 'none' }} disabled={busy || count >= MAX_PHOTOS_PER_MEAL} onChange={async (e: any) => { await add(e.target.files, 'label'); e.target.value = ''; }} />
        </label>
      </div>
      <p className="xs muted mt8">{busy ? 'Préparation de la photo…' : 'Photos réduites et gardées sur cet appareil. Elles ne sont jamais envoyées automatiquement.'}</p>
      {view && <PhotoViewer src={view} onClose={() => setView(null)} />}
    </div>
  );
}

/** Photos d'un repas enregistré (lecture seule). */
export function PhotoStrip({ log }: { log: MealConsumptionRecord }) {
  useData();
  const [view, setView] = useState<string | null>(null);
  const list = photosOf(log);
  const missing = (log.photoIds || []).length - list.length;
  if (!list.length && !missing) return null;
  return (
    <div className="mt8" data-photo-strip>
      <div className="photo-strip">{list.map((p) => <Thumb key={p.id} p={p} onOpen={() => setView(p.dataUrl)} />)}</div>
      {missing > 0 && <p className="xs muted mt8" data-photos-missing>{missing} photo(s) absente(s) de cet appareil (restaurée sans photos).</p>}
      {view && <PhotoViewer src={view} onClose={() => setView(null)} />}
    </div>
  );
}

/* ------------------------------ État d'analyse d'un repas ------------------------------ */

export function AnalysisChip({ log }: { log: Pick<MealConsumptionRecord, 'analysis' | 'pendingAnalysis' | 'status'> }) {
  const s = analysisStatus(log);
  if (!s) return null;
  return <span className={`chip pending a-${s}`} data-pending-chip={s} data-analysis-chip={s}>{ANALYSIS_LABELS[s]}</span>;
}

/** Résultat d'analyse et questions du coach, dans la fiche d'un repas. */
export function AnalysisPanel({ log, onRequest }: { log: MealConsumptionRecord; onRequest?: () => void }) {
  const s = analysisStatus(log);
  const r = log.analysis?.result;
  const [clar, setClar] = useState(log.analysis?.clarification || '');
  if (!s && !r) return null;
  const changed = s === 'awaiting' && (log.analysis?.requestedRevision ?? log.revision) < log.revision;
  return (
    <div className="card tight mt12" data-analysis-panel={s || 'none'}>
      <div className="row between wrap" style={{ gap: 6 }}><span className="small bold">Analyse par le coach</span>{s && <AnalysisChip log={log} />}</div>
      {s === 'to_analyze' && <p className="xs muted mt8">Valeurs inconnues (« ? »), jamais comptées comme zéro. Préparez une demande d’analyse pour votre coach IA.</p>}
      {s === 'awaiting' && <p className="xs muted mt8">Demande transmise le {new Date(log.analysis!.requestedAt!).toLocaleDateString('fr-CA')} : importez la réponse du coach dans « Analyses ».</p>}
      {changed && <p className="xs mt8" data-analysis-changed style={{ color: '#7A6330' }}>Repas modifié depuis la demande : renvoyez une demande à jour. Un résultat basé sur l’ancienne version ne sera pas appliqué sans votre accord.</p>}
      {r && (
        <div className="mt8" data-analysis-result={r.resultId}>
          {r.status === 'analyzed' && <p className="small">Estimation : <b>{fmtValue(r.values.kcal, 'kcal')}</b> · P {fmtValue(r.values.proteinG, 'g')} · G {fmtValue(r.values.carbsG, 'g')} · L {fmtValue(r.values.fatG, 'g')}{r.uncertainty ? <span className="muted"> · incertitude {UNCERTAINTY_LABELS[r.uncertainty]}</span> : null}</p>}
          {r.name && <p className="xs muted mt8">Identifié comme : {r.name}</p>}
          {(r.items || []).length > 0 && <div className="xs muted mt8">{r.items!.map((it, i) => <div key={i}>• {it.name}{typeof it.quantity === 'number' ? ` — ${it.quantity}${it.unit ? ` ${it.unit}` : ''}` : ''} ({fmtValue(it.values.kcal, 'kcal')})</div>)}</div>}
          {r.assumptions.length > 0 && <div className="xs muted mt8" data-analysis-assumptions><b>Hypothèses :</b> {r.assumptions.join(' · ')}</div>}
          <p className="xs muted mt8">Estimation du coach IA{r.analyst?.name ? ` (${r.analyst.name}${r.analyst.model ? `, ${r.analyst.model}` : ''})` : ''}, appliquée le {new Date(r.appliedAt).toLocaleDateString('fr-CA')}{r.basis?.length ? ` · d’après : ${r.basis.join(', ')}` : ''}.</p>
        </div>
      )}
      {s === 'needs_info' && r && r.questions.length > 0 && (
        <div className="mt8" data-analysis-questions>
          <div className="small bold">Questions du coach</div>
          {r.questions.map((q, i) => <p key={i} className="small mt8">• {q}</p>)}
          <div className="field"><label>Mes précisions</label><textarea data-clarification value={clar} onChange={(e: any) => setClar(e.target.value)} style={{ minHeight: 56 }} placeholder="ex. Environ 1 tasse de riz, sauce à part" /></div>
          <button className="btn sm mt8" data-save-clarification onClick={async () => { await saveClarification(log.id, clar); toast('Précisions enregistrées : elles accompagneront la prochaine demande'); }}>Enregistrer mes précisions</button>
        </div>
      )}
      {onRequest && s !== 'analyzed' && <button className="btn sm block mt12" data-request-one onClick={onRequest}><Icon name="share" /> {s === 'awaiting' ? 'Renvoyer la demande' : 'Demander une analyse'}</button>}
      {onRequest && s === 'analyzed' && <button className="btn sm ghost block mt8" data-request-again onClick={onRequest}>Demander une nouvelle analyse</button>}
    </div>
  );
}

/* ------------------------------ Écran Analyses ------------------------------ */

function QueueRow({ l, on, toggle }: { l: MealConsumptionRecord; on: boolean; toggle: () => void }) {
  const s = analysisStatus(l)!;
  const nPh = (l.photoIds || []).length;
  const changed = s === 'awaiting' && (l.analysis?.requestedRevision ?? l.revision) < l.revision;
  return (
    <label className="queue-row" data-queue-row={l.id} data-queue-status={s}>
      <input type="checkbox" checked={on} onChange={toggle} data-queue-check={l.id} />
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="meal-cat">{formatDayShort(l.date)} · {MEAL_CATEGORY_LABELS[l.category]}{l.time ? ` · ${l.time}` : ''}</span>
        <b className="clamp2">{l.name}</b>
        <span className="xs muted">{[ANALYSIS_LABELS[s], nPh ? `${nPh} photo${nPh > 1 ? 's' : ''}` : '', l.quantities ? 'quantités notées' : '', changed ? 'modifié depuis la demande' : ''].filter(Boolean).join(' · ')}</span>
      </span>
    </label>
  );
}

export function AnalysesScreen({ select }: { select?: string[] }) {
  useData();
  const q = analysisQueue();
  const open = [...q.toAnalyze, ...q.needsInfo, ...q.awaiting];
  const [sel, setSel] = useState<string[]>(() => (select?.length ? select : [...q.toAnalyze, ...q.needsInfo].map((l) => l.id)));
  const [req, setReq] = useState<BuiltRequest | null>(() => { if (!select?.length) return null; try { return buildAnalysisRequest(select); } catch { return null; } });
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const build = () => { try { setReq(buildAnalysisRequest(sel)); setTimeout(() => document.querySelector('[data-request-panel]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); } catch (e: any) { toast(e.message); } };
  const reqPhotos = req ? req.logIds.flatMap((id) => { const l = q.toAnalyze.concat(q.awaiting, q.needsInfo, q.analyzed).find((x) => x.id === id); return l ? photosOf(l) : []; }) : [];
  const sent = async () => { if (req) await markRequested(req); };
  const st = photoStats();
  const freeable = analyzedPhotoIds();
  return (
    <div className="screen full" data-analyses-screen>
      <TopBar title="Analyses des repas" onBack={back} />
      <p className="muted small">Votre coach IA estime les valeurs des repas que vous avez décrits ou photographiés. Les échanges sont manuels : vous transmettez la demande (et les photos) dans votre conversation, puis vous importez sa réponse. Rien n’est envoyé automatiquement.</p>

      <div className="section" data-analysis-queue>
        <div className="section-title"><h3>Repas en attente ({open.length})</h3></div>
        {open.length ? (
          <div className="card tight">
            {open.map((l) => <QueueRow key={l.id} l={l} on={sel.includes(l.id)} toggle={() => toggle(l.id)} />)}
          </div>
        ) : <div className="card tight"><p className="small muted">Aucun repas en attente d’analyse.</p></div>}
        {open.length > 0 && <button className="btn primary block mt12" data-build-request disabled={!sel.length} onClick={build}><Icon name="share" /> Préparer la demande ({sel.length} repas)</button>}
      </div>

      {req && (
        <div className="section" data-request-panel={req.requestId}>
          <div className="section-title"><h3>Demande d’analyse</h3><span className="xs muted">{req.logIds.length} repas</span></div>
          <div className="card tight">
            <p className="xs muted">1. Copiez ou téléchargez ce JSON (format <span className="code">hybrid2027.foodAnalysisRequest</span>) et collez-le dans votre conversation avec le coach.</p>
            <textarea className="code mt8" readOnly value={req.text} data-request-json style={{ minHeight: 120 }} />
            <div className="grid2 mt8">
              <button className="btn sm" data-copy-request onClick={async () => { const ok = await copyText(req.text); toast(ok ? 'Demande copiée' : 'Copie impossible : sélectionnez le texte'); if (ok) await sent(); }}><Icon name="copy" /> Copier</button>
              <button className="btn sm" data-download-request onClick={async () => { downloadText(`hybrid2027-demande-analyse-${req.requestId}.json`, req.text, 'application/json'); await sent(); }}><Icon name="download" /> Télécharger</button>
            </div>
            {reqPhotos.length > 0 && (
              <div className="mt12" data-request-photos={reqPhotos.length}>
                <p className="xs muted">2. Joignez les {reqPhotos.length} photo(s), séparément du JSON. Chaque fichier porte le nom cité dans la demande.</p>
                <div className="photo-strip mt8">{reqPhotos.map((p) => <span key={p.id} className="photo-thumb small"><img src={p.dataUrl} alt="" /><span className="photo-ref">{p.ref}</span></span>)}</div>
                <div className="grid2 mt8">
                  <button className="btn sm" data-share-photos onClick={async () => { const r = await sharePhotos(reqPhotos); if (r !== 'cancelled') { toast(r === 'shared' ? 'Photos partagées' : 'Photos téléchargées'); await sent(); } }}><Icon name="share" /> Partager les photos</button>
                  <button className="btn sm" data-download-photos onClick={async () => { reqPhotos.forEach(downloadPhoto); await sent(); }}><Icon name="download" /> Télécharger</button>
                </div>
              </div>
            )}
            <p className="xs muted mt12">{reqPhotos.length ? '3.' : '2.'} Importez ensuite la réponse du coach ci-dessous. Les repas passent « En attente de résultat » dès que la demande est copiée, téléchargée ou partagée.</p>
          </div>
        </div>
      )}

      <ResultImport />

      {q.analyzed.length > 0 && (
        <div className="section" data-analyzed-list>
          <div className="section-title"><h3>Analysés récemment</h3></div>
          <div className="card tight">
            {q.analyzed.slice(0, 8).map((l) => { const t = logTotals(l); return (
              <div key={l.id} className="queue-row" data-analyzed-row={l.id}>
                <span className="grow" style={{ minWidth: 0 }}><span className="meal-cat">{formatDayShort(l.date)} · {MEAL_CATEGORY_LABELS[l.category]}</span><b className="clamp2">{l.name}</b></span>
                <span className="meal-kcal num">{t.kcal.value === null ? <span className="muted xs">kcal ?</span> : <>{Math.round(t.kcal.value)}<small> kcal</small></>}</span>
              </div>
            ); })}
          </div>
        </div>
      )}

      <div className="section" data-photo-storage={st.count}>
        <div className="section-title"><h3>Photos sur cet appareil</h3></div>
        <div className="card tight">
          <p className="small">{st.count ? `${st.count} photo${st.count > 1 ? 's' : ''} · ${fmtBytes(st.bytes)}` : 'Aucune photo enregistrée.'}</p>
          <p className="xs muted mt8">Les photos sont réduites (1280 px au plus) et incluses dans la sauvegarde complète, sauf si vous choisissez une sauvegarde sans photos.</p>
          {freeable.length > 0 && <button className="btn sm mt12" data-free-photos onClick={async () => {
            if (!(await confirmDialog(`Supprimer ${freeable.length} photo(s) de repas déjà analysés ?`, 'Les repas et leurs valeurs estimées sont conservés ; seules les photos sont effacées de cet appareil.', { ok: 'Supprimer les photos', danger: true }))) return;
            await deletePhotos(freeable); toast('Photos supprimées');
          }}><Icon name="trash" /> Libérer l’espace des repas analysés ({freeable.length})</button>}
        </div>
      </div>
    </div>
  );
}

const STATE_LABEL: Record<string, string> = { ok: 'Prêt', stale: 'Obsolète', replaces: 'Déjà analysé', duplicate: 'Déjà appliqué', missing: 'Introuvable', not_analyzable: 'Rien à estimer' };

function ResultImport() {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [rev, setRev] = useState<LineReview[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const logs = useData().nutritionLogs;
  const check = (t = text) => {
    setParsed(null); setErr(null); setDone(null);
    const p = parseJSONText(t);
    if (p.error) { setErr(p.error); return; }
    const r = parseAnalysisResult(p.data);
    setParsed(r);
    if (r.ok) { const rv = reviewAnalysisResult(r); setRev(rv); setChosen(rv.filter((x) => x.defaultOn).map((x) => x.line.mealRef)); }
  };
  const apply = async () => {
    if (!parsed) return;
    setBusy(true);
    try { const ids = await applyAnalysisResult(parsed, chosen); setDone(ids.length); setAppliedIds(ids); setParsed(null); setText(''); toast(`${ids.length} repas mis à jour`); }
    catch (e: any) { toast(`${e.message}`); }
    setBusy(false);
  };
  return (
    <div className="section" data-result-import>
      <div className="section-title"><h3>Importer la réponse du coach</h3></div>
      <div className="card tight">
        <p className="xs muted">Fichier ou texte JSON au format <span className="code">hybrid2027.foodAnalysisResult</span>. Il est vérifié et présenté avant toute modification.</p>
        <div className="stack mt8">
          <FilePick accept=".json,application/json,text/plain" label="Choisir le fichier de réponse" onStart={() => { setText(''); setParsed(null); setErr(null); setDone(null); }} onText={(t) => { setText(t); check(t); }} />
          <textarea className="code" data-result-text placeholder='{ "format": "hybrid2027.foodAnalysisResult", … }' value={text} onChange={(e: any) => setText(e.target.value)} />
          <button className="btn sm primary" data-check-result disabled={!text.trim()} onClick={() => check()}>Vérifier</button>
        </div>
      </div>
      {done !== null && <div className="mt12" data-result-applied={done}><Banner kind="ok">{done} repas mis à jour. Les estimations sont marquées « Estimation du coach IA ».</Banner>{appliedIds.map((id) => logs.find((l) => l.id === id)).filter((l): l is MealConsumptionRecord => !!l && canSaveToLibrary(l)).length > 0 && <div className="card tight mt8" data-library-suggest><p className="xs muted">Un repas que vous reprenez souvent ? Enregistrez-le dans votre bibliothèque (facultatif).</p>{appliedIds.map((id) => logs.find((l) => l.id === id)).filter((l): l is MealConsumptionRecord => !!l && canSaveToLibrary(l)).map((l) => <button key={l.id} className="btn sm block ghost mt8" data-save-to-library={l.id} onClick={() => go({ name: 'libraryEdit', fromLog: l.id })}><Icon name="book" /> {l.name}</button>)}</div>}</div>}
      {err && <div className="mt12" data-result-error><Banner kind="err">{err}</Banner></div>}
      {parsed && !parsed.ok && <div className="mt12" data-result-error><Banner kind="err"><b>Réponse refusée : {parsed.errors.length} erreur(s).</b> Rien n’a été modifié.<ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{parsed.errors.slice(0, 10).map((e) => <li key={e}>{e}</li>)}</ul></Banner></div>}
      {parsed?.ok && (
        <div className="stack mt12" data-result-preview={parsed.resultId}>
          {parsed.warnings.length > 0 && <Banner kind="warn">{parsed.warnings.slice(0, 5).map((w) => <div key={w}>{w}</div>)}</Banner>}
          {rev.map((r) => {
            const v = r.line.values; const on = chosen.includes(r.line.mealRef);
            return (
              <div key={r.line.mealRef} className={`card tight result-line s-${r.state}`} data-result-line={r.line.mealRef} data-line-state={r.state}>
                <label className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <input type="checkbox" disabled={!r.selectable} checked={on} data-line-check={r.line.mealRef} onChange={() => setChosen(on ? chosen.filter((x) => x !== r.line.mealRef) : [...chosen, r.line.mealRef])} style={{ width: 22, height: 22, marginTop: 2 }} />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="meal-cat">{r.log ? `${formatDayShort(r.log.date)} · ${MEAL_CATEGORY_LABELS[r.log.category]}` : r.line.mealRef} <span className={`chip pending l-${r.state}`}>{STATE_LABEL[r.state]}</span></span>
                    <b className="clamp2">{r.log?.name || r.line.name || 'Repas'}</b>
                    {r.line.status === 'analyzed'
                      ? <span className="small" style={{ display: 'block' }}>{fmtValue(v.kcal, 'kcal')} · P {fmtValue(v.proteinG, 'g')} · G {fmtValue(v.carbsG, 'g')} · L {fmtValue(v.fatG, 'g')}{r.line.uncertainty ? <span className="muted"> · incertitude {UNCERTAINTY_LABELS[r.line.uncertainty]}</span> : null}</span>
                      : <span className="small" style={{ display: 'block' }}>Précisions demandées : {r.line.questions.join(' · ')}</span>}
                    {r.line.assumptions.length > 0 && <span className="xs muted" style={{ display: 'block' }}>Hypothèses : {r.line.assumptions.join(' · ')}</span>}
                    <span className="xs muted" style={{ display: 'block' }}>{r.reason}</span>
                  </span>
                </label>
              </div>
            );
          })}
          <div className="btn-row">
            <button className="btn" onClick={() => { setParsed(null); toast('Import annulé : rien n’a été modifié'); }}>Annuler</button>
            <button className="btn primary" data-apply-result disabled={busy || !chosen.length} onClick={apply}>Appliquer ({chosen.length})</button>
          </div>
        </div>
      )}
    </div>
  );
}
