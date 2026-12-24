/**
 * Poids hebdomadaire (V1.2.7) : carte du dimanche (Aujourd'hui), suivi (Wellness › Corps & Soins) et données corporelles historiques.
 * Volontairement sobre : ni graphique, ni objectif, ni évaluation des variations.
 */
import { useState } from 'react';
import { Banner, FilePick, Icon, NumField, Sheet, TopBar, confirmDialog, toast, toastAction, useData } from '../ui/kit';
import { back, go } from '../nav';
import { del, write } from '../db';
import type { BodyCompEntry, ISODate } from '../types';
import { formatDayShort, isValidISODate, isoDow, parseISODate, todayISO } from '../logic/dates';
import { parseBodyCompCSV } from '../logic/backup';
import { MAX_LB, MIN_LB, fmtLb, historicalMeasures, ignoreWeighIn, kgToLb, lastSunday, saveWeighIn, unignoreWeighIn, validLb, weighInOn, weighInReminderDue, weighIns } from '../logic/weight';
import { useFailures } from './DailyIntake';

const longDate = (d: ISODate) => `${formatDayShort(d)} ${parseISODate(d).getFullYear()}`;

/* ------------------------------ Aujourd'hui : rappel du dimanche ------------------------------ */

export function WeighInReminder({ today }: { today: ISODate }) {
  useData();
  const [open, setOpen] = useState(false);
  const fail = useFailures();
  if (!open && !weighInReminderDue(today)) return null;
  const ignore = () => { void fail.attempt('rappel ignoré', () => ignoreWeighIn(today), 'ignorer').then((done) => { if (done) toastAction('Pesée ignorée cette semaine', [{ label: 'Annuler', run: () => { void unignoreWeighIn().catch((e: any) => toast(e?.message || 'Non enregistré')); } }]); }); };
  return (
    <div className="section tsec" data-today-section="weigh-in">
      <div className="card tight" data-weigh-reminder={today}>
        <b>Pesée hebdomadaire</b>
        <div className="xs muted">Dimanche matin · Au réveil</div>
        <div className="row mt8" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn sm" style={{ whiteSpace: 'nowrap' }} data-weigh-open onClick={() => setOpen(true)}>Enregistrer mon poids</button>
          <button className="btn sm ghost" style={{ padding: '0 8px' }} data-weigh-ignore onClick={ignore}>Ignorer</button>
        </div>
        {fail.view}
      </div>
      {open && <WeighInSheet date={today} onClose={() => setOpen(false)} />}
    </div>
  );
}

/* ------------------------------ Saisie et correction ------------------------------ */

function WeighInSheet({ entry, date: initial, onClose }: { entry?: BodyCompEntry; date?: ISODate; onClose: () => void }) {
  useData();
  const today = todayISO(); const sunday = lastSunday(today);
  const [date, setDate] = useState<ISODate>(entry?.date || initial || today);
  const [lb, setLb] = useState<number | undefined>(entry?.weightKg !== undefined ? kgToLb(entry.weightKg) : undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dateOk = isValidISODate(date) && date <= today;
  const found = dateOk ? weighInOn(date) : undefined;
  const other = found && found.id !== entry?.id ? found : undefined;
  const save = async () => {
    setBusy(true); setErr(null);
    try { await saveWeighIn(date, lb, { editId: entry?.id, replace: !!other }); toast(entry ? 'Pesée corrigée' : 'Pesée enregistrée'); onClose(); return; }
    catch (e: any) { setErr(`Non enregistré. ${e?.message || ''} Votre saisie est conservée : réessayez.`); }
    setBusy(false);
  };
  return (
    <Sheet title={entry ? 'Corriger la pesée' : 'Enregistrer mon poids'} onClose={onClose}>
      <div data-weigh-sheet={entry?.id || 'new'}>
        <NumField label="Poids" unit="lb" step="0.1" value={lb} onChange={setLb} />
        <div className="field"><label>Date</label><input type="date" max={today} value={date} onChange={(e: any) => setDate(e.target.value)} /></div>
        {!entry && isoDow(today) !== 7 && (
          <div className="toggle-chips mt8">
            {([[today, 'Aujourd’hui'], [sunday, `Dimanche dernier (${formatDayShort(sunday)})`]] as const).map(([d, l]) => <button key={d} type="button" className={`toggle-chip${date === d ? ' on' : ''}`} onClick={() => setDate(d)}>{l}</button>)}
          </div>
        )}
        {lb !== undefined && !validLb(lb) && <p className="xs mt8" style={{ color: 'var(--red)' }} data-weigh-invalid>Poids attendu entre {MIN_LB} et {MAX_LB} lb.</p>}
        {!dateOk && <p className="xs mt8" style={{ color: 'var(--red)' }} data-weigh-invalid>Choisissez une date qui n’est pas à venir.</p>}
        {other && <div className="mt12" data-weigh-duplicate><Banner kind="warn">Une pesée est déjà notée le {longDate(other.date)} : {fmtLb(other.weightKg)}. Continuer la remplacera.</Banner></div>}
        {err && <div className="mt12" role="alert" data-weigh-error><Banner kind="err">{err}</Banner></div>}
        <button className="btn primary block mt16" data-weigh-save disabled={busy || !dateOk || !validLb(lb)} onClick={() => { void save(); }}>{other ? 'Remplacer' : 'Enregistrer'}</button>
      </div>
    </Sheet>
  );
}

async function removeMeasure(e: BodyCompEntry, title: string, what: string) {
  if (!(await confirmDialog(title, what, { ok: 'Supprimer', danger: true }))) return;
  try { await del('bodycomp', e.id); toast('Mesure supprimée'); } catch (x: any) { toast(`Non supprimée. ${x?.message || ''}`); }
}

/* ------------------------------ Wellness › Corps & Soins ------------------------------ */

const PAGE = 12;
export function WeeklyWeightView() {
  useData();
  const [edit, setEdit] = useState<BodyCompEntry | 'new' | null>(null);
  const [all, setAll] = useState(false);
  const list = weighIns();
  return (
    <div data-weekly-weight={list.length}>
      <h3>Poids hebdomadaire</h3>
      <p className="small muted mt4">Facultatif. Repère : dimanche matin, au réveil.</p>
      <button className="btn block mt12" data-weigh-add onClick={() => setEdit('new')}><Icon name="plus" /> Ajouter une pesée</button>
      {list.length === 0 ? <div className="card empty small mt12">Aucune pesée enregistrée.</div> : (
        <div className="card tight mt12" data-weigh-list>
          {(all ? list : list.slice(0, PAGE)).map((e) => (
            <div key={e.id} className="list-item" style={{ padding: '6px 0' }} data-weigh-row={e.date}>
              <span className="grow"><b>{fmtLb(e.weightKg)}</b>{e.isDemo && <> <span className="chip demo">fictif</span></>}<div className="xs muted">{longDate(e.date)}</div></span>
              <button className="icon-btn plain" aria-label={`Corriger la pesée du ${longDate(e.date)}`} onClick={() => setEdit(e)}><Icon name="edit" size={18} /></button>
              <button className="icon-btn plain" aria-label={`Supprimer la pesée du ${longDate(e.date)}`} onClick={() => { void removeMeasure(e, 'Supprimer cette pesée ?', `${longDate(e.date)} · ${fmtLb(e.weightKg)}`); }}><Icon name="trash" size={18} /></button>
            </div>
          ))}
          {!all && list.length > PAGE && <button className="btn sm ghost block" onClick={() => setAll(true)}>Afficher les {list.length} pesées</button>}
        </div>
      )}
      <button className="small bold mt12" style={{ color: 'var(--sage-d)', minHeight: 44, textAlign: 'left' }} data-body-history-open onClick={() => go({ name: 'bodyHistory' })}>Données historiques ›</button>
      {edit && <WeighInSheet entry={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

/* ------------------------------ Données historiques (composition corporelle) ------------------------------ */

const FIELDS: { k: 'muscleMassKg' | 'leanMassKg' | 'bodyFatPct' | 'bodyWaterPct' | 'skeletalMusclePct'; l: string; u: string }[] = [
  { k: 'bodyFatPct', l: 'masse grasse', u: '%' }, { k: 'muscleMassKg', l: 'masse musculaire', u: 'kg' }, { k: 'leanMassKg', l: 'masse maigre', u: 'kg' }, { k: 'bodyWaterPct', l: 'eau', u: '%' }, { k: 'skeletalMusclePct', l: 'muscle squelettique', u: '%' },
];
const num = (n: number) => n.toLocaleString('fr-CA', { maximumFractionDigits: 2 });
const HPAGE = 50;

export function BodyHistoryScreen() {
  useData();
  const [csv, setCsv] = useState<ReturnType<typeof parseBodyCompCSV> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [shown, setShown] = useState(HPAGE);
  const list = historicalMeasures();
  const importCsv = async () => {
    if (!csv) return;
    setErr(null);
    // Comme avant : une date déjà présente dans l'historique n'est pas remplacée. Les pesées hebdomadaires ne comptent pas : elles sont suivies à part.
    const existing = new Set(list.map((b) => b.date));
    const fresh = csv.entries.filter((e) => !existing.has(e.date));
    try { await write([{ store: 'bodycomp', put: fresh }]); toast(`${fresh.length} mesure(s) importée(s)`); setCsv(null); }
    catch (e: any) { setErr(`Non importé. ${e?.message || ''} Réessayez.`); }
  };
  return (
    <div className="screen full" data-body-history={list.length}>
      <TopBar title="Données historiques" onBack={back} />
      <p className="small muted">Anciennes mesures de composition corporelle, conservées pour consultation. Ce sont des estimations de balance, pas des mesures cliniques.</p>
      <div className="mt12"><FilePick accept=".csv,text/csv,text/plain" label="Importer des mesures (CSV)" onStart={() => { setCsv(null); setErr(null); }} onText={(t) => setCsv(parseBodyCompCSV(t))} /></div>
      {list.length === 0 ? <div className="card empty small mt12">Aucune ancienne mesure.</div> : (
        <div className="card tight mt12">
          {list.slice(0, shown).map((e) => (
            <div key={e.id} className="list-item" style={{ padding: '10px 0' }} data-history-row={e.date}>
              <div className="grow small" style={{ minWidth: 0 }}><b>{longDate(e.date)}</b>{e.isDemo && <> <span className="chip demo">fictif</span></>}
                {typeof e.weightKg === 'number' && <div>{num(e.weightKg)} kg ({fmtLb(e.weightKg)})</div>}
                <div className="muted">{FIELDS.filter((f) => typeof e[f.k] === 'number').map((f) => `${f.l} ${num(e[f.k] as number)} ${f.u}`).join(' · ')}</div>
                <div className="xs muted">{e.source === 'csv' ? 'Source : import CSV' : 'Source : saisie manuelle'}</div></div>
              <button className="icon-btn plain" aria-label={`Supprimer la mesure du ${longDate(e.date)}`} onClick={() => { void removeMeasure(e, 'Supprimer cette mesure ?', `${longDate(e.date)}. Cette ancienne mesure sera supprimée définitivement.`); }}><Icon name="trash" size={18} /></button>
            </div>
          ))}
          {list.length > shown && <button className="btn sm ghost block" onClick={() => setShown(shown + HPAGE)}>Afficher plus ({list.length - shown})</button>}
        </div>
      )}
      {csv && (
        <Sheet title="Import CSV" onClose={() => setCsv(null)}>
          {csv.entries.length ? <Banner kind="ok">{csv.entries.length} mesure(s) reconnue(s) du {csv.entries[0]?.date} au {csv.entries[csv.entries.length - 1]?.date}.</Banner> : <Banner kind="err">Aucune mesure reconnue.</Banner>}
          {csv.mapped.length > 0 && <div className="small mt12"><b>Colonnes reconnues :</b><ul style={{ paddingLeft: 18, margin: '4px 0' }}>{csv.mapped.map((m) => <li key={m}>{m}</li>)}</ul></div>}
          {csv.errors.length > 0 && <div className="small mt8 muted">{csv.errors.join(' ')}</div>}
          <p className="xs muted mt8">Les mesures déjà présentes à la même date ne sont pas remplacées. Elles restent dans les données historiques, séparées du poids hebdomadaire.</p>
          {err && <div className="mt8" role="alert"><Banner kind="err">{err}</Banner></div>}
          <button className="btn primary block mt16" disabled={!csv.entries.length} onClick={() => { void importCsv(); }}>Importer</button>
        </Sheet>
      )}
    </div>
  );
}
