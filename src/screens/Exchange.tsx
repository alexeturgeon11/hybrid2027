import { useMemo, useState } from 'react';
import { Banner, FilePick, Icon, TopBar, confirmDialog, toast, useData } from '../ui/kit';
import { back, resetTo } from '../nav';
import { getState, put } from '../db';
import { formatDayShort } from '../logic/dates';
import { activeContent, activeProgram, addVersion, findSession } from '../logic/program';
import { calendarWeekMetrics, previousCalendarWeeks, previousWeeks, weekMetrics } from '../logic/review';
import { computeIndicator } from '../logic/recovery';
import { buildMarkdown, buildReportJSON, copyText, DEFAULT_EXPORT, downloadText, EXPORT_LABELS, ExportOptions, PROGRAM_ONLY_OPTIONS, shareReport } from '../logic/export';
import { historicalMeasures } from '../logic/weight';
import { parseJSONText } from '../logic/importProgram';
import { parseAdjustment, reviewAdjustment } from '../logic/adjust';
import type { AdjustmentParse, ProtectedState, ReasonEffect } from '../logic/adjust';
import { cancelEmptyStarts } from '../logic/workout';
import { ensureCalendarReview, ensureReview } from './Coaching';
import { exerciseSummary, resetProgramSpace } from './Program';
import { formatShort, todayISO } from '../logic/dates';

/* ------------------------------ Export ------------------------------ */

const SENSITIVE: (keyof ExportOptions)[] = ['cycle', 'sensitiveReferences', 'weeklyWeight', 'bodyComp'];
/** Toujours décochées à l'ouverture : le choix vaut pour cet export seulement. */
const SENSITIVE_OFF: Partial<ExportOptions> = Object.fromEntries(SENSITIVE.map((k) => [k, false]));

export function ExportScreen({ weekNumber, weekStart }: { weekNumber: number; weekStart?: string }) {
  useData();
  const prog = activeProgram();
  const ver = activeContent();
  const calendar = !!weekStart && (!prog || !ver); // bilan 1.9 : semaine civile sans programme
  const [opts, setOpts] = useState<ExportOptions>(() => { try { return { ...DEFAULT_EXPORT, ...JSON.parse(localStorage.getItem('h27-export-opts') || '{}'), ...SENSITIVE_OFF }; } catch { return DEFAULT_EXPORT; } });
  const [showPreview, setShowPreview] = useState(false);
  const built = useMemo(() => {
    if (calendar && weekStart) {
      const m = calendarWeekMetrics(weekStart);
      const prev = previousCalendarWeeks(weekStart, 3);
      const review = ensureCalendarReview(weekStart, m, prev, true);
      const indicator = computeIndicator(getState().settings.rules, m.end < todayISO() ? m.end : todayISO(), { excludeBodyMap: !opts.bodyMap });
      const inp = { version: null, metrics: m, prev, indicator, review, options: opts };
      return { md: buildMarkdown(inp), json: JSON.stringify(buildReportJSON(inp), null, 2), review };
    }
    if (!prog || !ver) return null;
    const m = weekMetrics(ver.content, prog.id, weekNumber);
    const prev = previousWeeks(ver.content, prog.id, weekNumber, 3);
    const review = ensureReview(prog.id, weekNumber, m, prev, true);
    const indicator = computeIndicator(getState().settings.rules, m.end < todayISO() ? m.end : todayISO(), { excludeBodyMap: !opts.bodyMap });
    const inp = { version: ver, metrics: m, prev, indicator, review, options: opts };
    return { md: buildMarkdown(inp), json: JSON.stringify(buildReportJSON(inp), null, 2), review };
  }, [prog?.id, ver?.id, weekNumber, weekStart, opts, getState().reviews]);
  if (!built) return null;
  const base = calendar ? `hybrid2027-bilan-semaine-${weekStart}-${todayISO()}` : `hybrid2027-bilan-S${weekNumber}-${todayISO()}`;
  const title = calendar ? `semaine du ${formatShort(weekStart as string)}` : `semaine ${weekNumber}`;
  const optionKeys = (Object.keys(EXPORT_LABELS) as (keyof ExportOptions)[]).filter((k) => !calendar || !(PROGRAM_ONLY_OPTIONS as readonly string[]).includes(k)).filter((k) => k !== 'bodyComp' || historicalMeasures().length > 0);
  const mark = () => { void put('reviews', { ...built.review, exportedAt: new Date().toISOString() }); };
  const toggle = (k: keyof ExportOptions) => { const next = { ...opts, [k]: !opts[k] }; setOpts(next); try { localStorage.setItem('h27-export-opts', JSON.stringify({ ...next, ...SENSITIVE_OFF })); } catch { /* ignore */ } };
  const unanswered = built.review.questions.filter((q) => !built.review.answers[q.id]).length;

  return (
    <div className="screen full">
      <TopBar title={`Exporter — ${title}`} onBack={back} />
      <Banner>Rien n’est envoyé automatiquement. Vous choisissez quoi copier, télécharger ou partager, et avec qui.</Banner>
      {unanswered > 0 && <div className="mt12"><Banner kind="warn">{unanswered} question(s) sans réponse. Vous pouvez y répondre dans l’onglet Coaching avant d’exporter.</Banner></div>}

      <div className="stack mt16">
        <button className="btn primary block" onClick={async () => { const ok = await copyText(built.md); toast(ok ? 'Rapport copié — collez-le dans ChatGPT' : 'Copie impossible : utilisez le téléchargement'); if (ok) mark(); }}><Icon name="copy" /> Copier le rapport</button>
        <div className="btn-row">
          <button className="btn" onClick={() => { downloadText(`${base}.md`, built.md, 'text/markdown'); mark(); }}><Icon name="download" /> Markdown</button>
          <button className="btn" onClick={() => { downloadText(`${base}.json`, built.json, 'application/json'); mark(); }}><Icon name="download" /> JSON</button>
        </div>
        <button className="btn block" onClick={async () => { const r = await shareReport(`HYBRID 2027 — bilan ${title}`, built.md, built.json, `${base}.md`, `${base}.json`); if (r === 'unsupported') toast('Partage natif non disponible sur cet appareil'); if (r === 'shared') mark(); }}><Icon name="share" /> Partager…</button>
      </div>

      <div className="section">
        <div className="section-title"><h3>Données incluses</h3></div>
        <div className="card tight">
          {optionKeys.map((k) => (
            <label key={k} className="list-item" style={{ cursor: 'pointer' }}>
              <span className="grow">{EXPORT_LABELS[k]}{SENSITIVE.includes(k) && <span className="chip red" style={{ marginLeft: 6 }}>sensible</span>}</span>
              <input type="checkbox" checked={opts[k]} onChange={() => toggle(k)} style={{ width: 22, height: 22 }} />
            </label>
          ))}
        </div>
        <p className="xs muted mt8">Les données sensibles (cycle, notes médicales, poids) sont toujours désactivées par défaut à chaque export.</p>
      </div>

      <div className="section">
        <button className="btn block" onClick={() => setShowPreview(!showPreview)}>{showPreview ? 'Masquer' : 'Afficher'} l’aperçu Markdown</button>
        {showPreview && <pre className="card code mt12" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 520, overflow: 'auto' }}>{built.md}</pre>}
        <p className="xs muted mt8">{(built.md.length / 1000).toFixed(1)} k caractères · JSON {(built.json.length / 1000).toFixed(1)} k</p>
      </div>
    </div>
  );
}

/* ------------------------------ Import ajustement ------------------------------ */

const STATE_TXT: Record<ProtectedState, string> = { done: 'déjà réalisée', skipped: 'marquée sautée', started: 'commencée ; des données peuvent y avoir été saisies', emptyStart: 'commencée, sans aucune saisie' };
const REASON_GROUPS: { k: ReasonEffect; title: string; note?: string }[] = [
  { k: 'applied', title: 'Raisons des modifications' },
  { k: 'unlinked', title: 'Autres remarques du coach', note: 'Non reliées à une séance précise : vérifiez-les dans le comparatif.' },
  { k: 'ignored', title: 'Modifications ignorées', note: 'Elles visent une séance protégée. Rien ne changera pour elle.' },
  { k: 'none', title: 'Sans changement', note: 'Ces éléments restent comme dans la version actuelle.' },
];

export function ImportAdjustScreen() {
  useData();
  const prog = activeProgram();
  const ver = activeContent();
  const [text, setText] = useState('');
  const [res, setRes] = useState<AdjustmentParse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!prog || !ver) return <div className="screen"><TopBar title="Importer" onBack={back} /><p>Aucun programme actif.</p></div>;

  const analyse = (t = text) => {
    setRes(null); setErr(null);
    const p = parseJSONText(t);
    if (p.error) { setErr(p.error); return; }
    setRes(parseAdjustment(p.data, ver.content, ver.version));
  };
  const review = res?.proposed ? reviewAdjustment(ver.content, { proposed: res.proposed, changes: res.changes }, prog.id) : null;
  const proposed = review?.proposed ?? null; const diff = review?.diff ?? null; const ignored = review?.ignored ?? [];
  const emptyStarts = ignored.filter((s) => s.state === 'emptyStart');
  const changedWeeks = diff?.weeks.filter((w) => w.status !== 'unchanged') || [];

  const apply = async () => {
    if (!review?.applicable || !proposed || !res) return;
    const ok = await confirmDialog('Appliquer les modifications ?', `Une nouvelle version (v${ver.version + 1}) sera créée. La version actuelle reste consultable dans l’historique. Les séances déjà réalisées ne sont jamais modifiées.`, { ok: 'Appliquer' });
    if (!ok) return;
    setBusy(true);
    try {
      await addVersion(prog.id, proposed, 'coach_adjustment', `${res.summary || 'Ajustement du coach IA'}${ignored.length ? ` (${ignored.length} séance(s) protégée(s) : modification ignorée)` : ''}`, review.reasons.filter((c) => c.effect === 'applied' || c.effect === 'unlinked').map(({ effect: _, ...c }) => c));
      toast(`Version ${ver.version + 1} appliquée`);
      resetProgramSpace(); resetTo('program'); // V1.2.1 : nouvelle version → Planification
    } catch (e: any) { toast(`Erreur : ${e.message}`); }
    setBusy(false);
  };

  const release = async (s: (typeof ignored)[number]) => {
    const ok = await confirmDialog('Annuler le démarrage ?', `« ${s.name} » a été ouverte, mais rien n’y a été saisi. Elle redeviendra « à venir » et pourra être ajustée. Aucune séance réalisée n’est touchée.`, { ok: 'Annuler le démarrage' });
    if (!ok) return;
    try { toast(await cancelEmptyStarts(s.logIds) ? 'Séance de nouveau à venir' : 'Cette séance contient des données : elle reste protégée'); } catch (e: any) { toast(`Erreur : ${e.message}`); }
  };

  return (
    <div className="screen full">
      <TopBar title="Programmation ajustée" onBack={back} />
      <p className="small muted">Collez la réponse JSON de votre coach IA (format <span className="code">hybrid2027.adjustment</span>, ou un programme complet). Vous verrez toutes les différences avant de confirmer.</p>
      <div className="stack mt12">
        <FilePick accept=".json,application/json,text/plain" label="Importer un fichier JSON" onStart={() => { setText(''); setRes(null); setErr(null); }} onText={(t) => { setText(t); analyse(t); }} />
        <textarea className="code" placeholder='{ "format": "hybrid2027.adjustment", … }' value={text} onChange={(e: any) => setText(e.target.value)} />
        <button className="btn primary block" disabled={!text.trim()} onClick={() => analyse()}>Analyser</button>
      </div>

      {err && <div className="mt16"><Banner kind="err">{err}</Banner></div>}
      {res && (
        <div className="stack mt16">
          {res.errors.length > 0 && <Banner kind="err"><b>Impossible d’appliquer :</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{res.errors.map((e) => <li key={e}>{e}</li>)}</ul></Banner>}
          {res.warnings.length > 0 && <Banner kind="warn"><ul style={{ margin: 0, paddingLeft: 18 }}>{res.warnings.slice(0, 12).map((w) => <li key={w}>{w}</li>)}</ul></Banner>}
          {res.summary && <div className="card"><div className="small muted">Résumé du coach</div><p className="mt8">{res.summary}</p></div>}
          {diff && (
            <div className="card">
              <h3>Comparatif</h3>
              <div className="grid2 mt12">
                <div className="stat"><div className="v diff-add">+{diff.totals.added}</div><div className="l">Exercices ajoutés</div></div>
                <div className="stat"><div className="v diff-del" style={{ textDecoration: 'none' }}>−{diff.totals.removed}</div><div className="l">Exercices supprimés</div></div>
                <div className="stat"><div className="v diff-mod">{diff.totals.loads}</div><div className="l">Charges modifiées</div></div>
                <div className="stat"><div className="v diff-mod">{diff.totals.volumes}</div><div className="l">Volumes modifiés</div></div>
              </div>
              {diff.programChanges.length > 0 && <ul className="small mt12" style={{ paddingLeft: 18, margin: '12px 0 0' }}>{diff.programChanges.map((x) => <li key={x}>{x}</li>)}</ul>}
              {changedWeeks.length === 0 && diff.programChanges.length === 0 && <p className="small muted mt12">{ignored.length ? 'Aucune modification ne peut être appliquée.' : 'Aucune différence avec la version actuelle.'}</p>}
            </div>
          )}
          {changedWeeks.map((w) => (
            <div key={w.number} className="card">
              <div className="row between"><h3>Semaine {w.number}</h3><span className="chip">{w.status === 'new' ? 'nouvelle' : 'modifiée'}</span></div>
              {w.meta.length > 0 && <ul className="small mt8" data-week-meta style={{ paddingLeft: 18, margin: '8px 0 0' }}>{w.meta.map((x) => <li key={x}>{x}</li>)}</ul>}
              {w.sessions.filter((s) => s.status !== 'unchanged').map((s) => {
                const cur = findSession(ver.content, s.id)?.session;
                const nxt = proposed ? findSession(proposed, s.id)?.session : undefined;
                return (
                  <details key={s.id} className="mt12" open={w.sessions.length <= 3}>
                    <summary className="row between"><span className="bold">{s.name}<span className="small muted"> · {s.date ? formatDayShort(s.date) : ''}</span></span>
                      <span className={`chip ${s.status === 'added' ? 'completed' : s.status === 'removed' ? 'skipped' : s.status === 'locked' ? 'upcoming' : 'in_progress'}`}>{({ added: 'ajoutée', removed: 'supprimée', changed: 'modifiée', locked: 'protégée', unchanged: '' } as any)[s.status]}</span></summary>
                    <div className="small mt8">
                      {s.exAdded.map((x) => <div key={'a' + x} className="diff-add">+ {x}</div>)}
                      {s.exRemoved.map((x) => <div key={'r' + x} className="diff-del">− {x}</div>)}
                      {s.loadChanges.map((x) => <div key={'l' + x.name} className="diff-mod">Charge · {x.name} : {x.from} → <b>{x.to}</b></div>)}
                      {s.volumeChanges.map((x) => <div key={'v' + x.name} className="diff-mod">Volume · {x.name} : {x.from} → <b>{x.to}</b></div>)}
                      {s.other.map((x) => <div key={'o' + x} className="muted">{x}</div>)}
                    </div>
                    {(cur || nxt) && s.status !== 'locked' && (
                      <div className="grid2 mt8">
                        <div className="card soft tight"><div className="xs muted bold">Actuelle</div>{cur ? cur.blocks.flatMap((b) => b.exercises).map((e) => <div key={e.id} className="xs mt8"><b>{e.name}</b><br />{exerciseSummary(e)}</div>) : <div className="xs muted mt8">—</div>}</div>
                        <div className="card soft tight"><div className="xs muted bold">Proposée</div>{nxt ? nxt.blocks.flatMap((b) => b.exercises).map((e) => <div key={e.id} className="xs mt8"><b>{e.name}</b><br />{exerciseSummary(e)}</div>) : <div className="xs muted mt8">—</div>}</div>
                      </div>
                    )}
                  </details>
                );
              })}
            </div>
          ))}
          {review && REASON_GROUPS.map((g) => ({ ...g, list: review.reasons.filter((c) => c.effect === g.k) })).filter((g) => g.list.length).map((g) => (
            <div key={g.k} className="card" data-reasons={g.k}>
              <h3>{g.title}</h3>
              {g.note && <p className="xs muted mt8">{g.note}</p>}
              {g.list.map((c, i) => <div key={i} className="list-item" style={{ display: 'block' }}><div className="bold small">{c.change}</div>{c.reason && <div className="small muted">{c.reason}</div>}</div>)}
            </div>
          ))}
          {res.ok && review && ignored.length > 0 && (
            <div className="card" data-protected>
              <h3>Séances protégées</h3>
              <p className="small muted mt8">L’ajustement propose de les changer, mais elles ont déjà un enregistrement. Elles restent telles quelles.</p>
              {ignored.map((s) => (
                <div key={s.id} className="list-item" style={{ display: 'block' }} data-protected-session={s.id}>
                  <div className="bold small">{s.name}{s.date ? ` · ${formatDayShort(s.date)}` : ''}</div>
                  <div className="small muted">{STATE_TXT[s.state]}</div>
                  {s.state === 'emptyStart' && <button className="btn sm mt8" onClick={() => release(s)}>Annuler le démarrage</button>}
                </div>
              ))}
            </div>
          )}
          {res.ok && review && !review.applicable && (
            <div id="adjust-blocked" role="status" data-adjust-blocked><Banner kind="warn"><b>Rien à appliquer.</b> {!ignored.length ? 'Cet ajustement est identique à la version actuelle du programme.'
              : emptyStarts.length ? 'Cet ajustement ne change que des séances protégées. Pour ajuster une séance ouverte sans saisie, touchez « Annuler le démarrage » ci-dessus.'
                : 'Cet ajustement ne change que des séances protégées. Pour prévoir autre chose, demandez à votre coach une nouvelle séance, avec un nouvel identifiant.'}</Banner></div>
          )}
          {res.ok && review && <button className="btn primary block" disabled={busy || !review.applicable} aria-describedby={review.applicable ? undefined : 'adjust-blocked'} onClick={apply}><Icon name="check" /> Accepter et créer la version {ver.version + 1}</button>}
          {res.ok && <button className="btn ghost block" onClick={() => { setRes(null); setText(''); }}>Rejeter</button>}
        </div>
      )}
    </div>
  );
}
