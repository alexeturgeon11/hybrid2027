/**
 * Hydratation et suppléments (V1.2.6) : cartes communes à Aujourd'hui et à Nutrition › Journal, et leurs réglages.
 * Un toucher enregistre. L'écran ne change qu'une fois l'enregistrement confirmé ; en cas d'échec, la saisie est gardée et peut être rejouée sans doublon.
 */
import { useRef, useState } from 'react';
import { Banner, Icon, NumField, Sheet, TextField, ToggleChips, toast, toastAction, useData } from '../ui/kit';
import { go } from '../nav';
import type { ISODate, SupplementDef } from '../types';
import { formatDayShort, todayISO, uid } from '../logic/dates';
import {
  MAX_ML, DEFAULT_QUICK_ML, SUPPLEMENT_UNITS, activeSupplements, addWater, archivedSupplements, archiveSupplement, fmtDose, fmtMl, moveSupplement, quickAmounts, removeWater,
  restoreSupplementLog, restoreWater, saveQuickAmounts, saveSupplement, supplementRows, toggleSupplement, undoLastWater, updateWater, validMl, waterOn, waterTotal,
} from '../logic/intake';

/* ------------------------------ Échecs d'enregistrement ------------------------------ */

interface Failure { key: string; label: string; reason: string; run: () => Promise<unknown> }
/** Exécute une action ; si elle échoue, la garde pour « Réessayer » (même identifiant, donc aucun doublon). */
export function useFailures() {
  const [list, setList] = useState<Failure[]>([]);
  const attempt = async (label: string, run: () => Promise<unknown>, key = uid('essai')): Promise<boolean> => {
    try { await run(); setList((l) => l.filter((x) => x.key !== key)); return true; }
    catch (e: any) { setList((l) => [...l.filter((x) => x.key !== key), { key, label, reason: e?.message || 'erreur inconnue', run }]); return false; }
  };
  const retry = async () => { for (const f of list) await attempt(f.label, f.run, f.key); };
  const view = list.length ? (
    <div className="mt8" role="alert" data-intake-error={list.length}>
      <Banner kind="err"><b>Non enregistré : {list.map((f) => f.label).join(', ')}.</b> {list[list.length - 1].reason}
        <div className="row mt8" style={{ gap: 8 }}><button className="btn sm" data-intake-retry onClick={() => { void retry(); }}>Réessayer</button><button className="btn sm ghost" onClick={() => setList([])}>Ignorer</button></div>
      </Banner>
    </div>
  ) : null;
  return { attempt, view };
}

/* ------------------------------ Hydratation ------------------------------ */

/** `live` (Aujourd'hui) : la date est relue au toucher, même si l'écran vient de passer minuit. */
export function HydrationCard({ date, live }: { date: ISODate; live?: boolean }) {
  useData();
  const [open, setOpen] = useState(false);
  const fail = useFailures();
  const day = () => (live ? todayISO() : date);
  const total = waterTotal(date); const last = waterOn(date).pop();
  const add = (ml: number) => { const d = day(); const id = uid('eau'); void fail.attempt(fmtMl(ml), () => addWater(d, ml, id)); };
  const undo = async () => {
    const d = day();
    await fail.attempt('annulation du dernier ajout', async () => { const l = await undoLastWater(d); if (l) toastAction(`${fmtMl(l.ml)} retirés`, [{ label: 'Rétablir', run: () => { void fail.attempt(`rétablir ${fmtMl(l.ml)}`, () => restoreWater(l)); } }]); });
  };
  return (
    <div className="card tight intake" data-hydration={date} data-water-ml={total ?? 'none'}>
      <button className="intake-head" data-water-open onClick={() => setOpen(true)} aria-label={`Hydratation : ${total === null ? 'non renseigné' : fmtMl(total)}. Voir et corriger les saisies`}>
        <Icon name="drop" size={20} /><b className="grow">Hydratation</b>
        <span className={total === null ? 'small muted' : 'intake-total'} data-water-total>{total === null ? 'Non renseigné' : fmtMl(total)}</span><Icon name="chev" size={16} />
      </button>
      <div className="water-pills">
        {quickAmounts().map((ml, i) => <button key={i} type="button" className="water-pill" data-water-add={ml} aria-label={`Ajouter ${fmtMl(ml)} d’eau`} onClick={() => add(ml)}>+ {fmtMl(ml)}</button>)}
      </div>
      <div className="intake-links">
        <button type="button" data-water-other onClick={() => setOpen(true)}>Autre quantité</button>
        {last && <button type="button" data-water-undo aria-label={`Annuler le dernier ajout, ${fmtMl(last.ml)}`} onClick={() => { void undo(); }}>Annuler {fmtMl(last.ml)}</button>}
      </div>
      {fail.view}
      {open && <WaterSheet date={day()} onClose={() => setOpen(false)} />}
    </div>
  );
}

function WaterSheet({ date, onClose }: { date: ISODate; onClose: () => void }) {
  useData();
  const [ml, setMl] = useState<number | undefined>(undefined);
  const [edit, setEdit] = useState<{ id: string; ml?: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const newId = useRef(uid('eau')); // gardé jusqu'à l'enregistrement : une nouvelle tentative ne crée pas de doublon
  const list = waterOn(date); const total = waterTotal(date);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setErr(null); let done = true; try { await f(); } catch (e: any) { done = false; setErr(`Non enregistré. ${e?.message || ''} Votre saisie est conservée : réessayez.`); } setBusy(false); return done; };
  const wrong = (v?: number) => v !== undefined && !validMl(v);
  return (
    <Sheet title="Hydratation" onClose={onClose}>
      <div data-water-sheet={date}>
        <p className="small muted">{date === todayISO() ? 'Aujourd’hui' : formatDayShort(date)} · <b style={{ color: 'var(--ink-2)' }} data-water-sheet-total>{total === null ? 'non renseigné' : fmtMl(total)}</b></p>
        <div className="row mt12" style={{ gap: 8, alignItems: 'flex-end' }}>
          <div className="grow" data-water-custom><NumField label="Ajouter une quantité" unit="ml" step="1" value={ml} onChange={setMl} placeholder="ex. 330" /></div>
          <button className="btn primary" data-water-custom-save disabled={busy || !validMl(ml)} onClick={async () => { if (await run(() => addWater(date, ml as number, newId.current))) { newId.current = uid('eau'); setMl(undefined); } }}>Ajouter</button>
        </div>
        {(wrong(ml) || wrong(edit?.ml)) && <p className="xs mt4" style={{ color: 'var(--red)' }} data-water-invalid>Nombre entier de 0 à {MAX_ML} ml.</p>}
        {err && <div className="mt8" role="alert" data-water-sheet-error><Banner kind="err">{err}</Banner></div>}
        {list.length > 0 && (
          <div className="card tight mt12" data-water-list={list.length}>
            {list.map((l) => (
              <div key={l.id} className="list-item" data-water-row={l.id}>
                {edit?.id === l.id ? (<>
                  <input className="grow" type="number" inputMode="numeric" step="1" aria-label="Quantité corrigée, en ml" data-water-edit-input value={edit.ml ?? ''} onChange={(e: any) => setEdit({ id: l.id, ml: e.target.value === '' ? undefined : Number(e.target.value) })} />
                  <button className="btn sm primary" data-water-edit-save disabled={busy || !validMl(edit.ml)} onClick={async () => { if (await run(() => updateWater(l.id, edit.ml as number))) setEdit(null); }}>OK</button>
                  <button className="icon-btn plain" aria-label="Annuler la correction" onClick={() => setEdit(null)}><Icon name="close" size={18} /></button>
                </>) : (<>
                  <span className="grow"><b>{fmtMl(l.ml)}</b>{l.at && <span className="xs muted"> · {l.at}</span>}</span>
                  <button className="icon-btn plain" data-water-edit aria-label={`Corriger ${fmtMl(l.ml)}`} onClick={() => setEdit({ id: l.id, ml: l.ml })}><Icon name="edit" size={18} /></button>
                  <button className="icon-btn plain" data-water-delete disabled={busy} aria-label={`Supprimer ${fmtMl(l.ml)}`} onClick={async () => { let gone: Awaited<ReturnType<typeof removeWater>>; if (await run(async () => { gone = await removeWater(l.id); }) && gone) { const g = gone; toastAction(`${fmtMl(g.ml)} supprimés`, [{ label: 'Rétablir', run: () => { void restoreWater(g).catch((e: any) => toast(`Non rétabli. ${e?.message || ''}`)); } }]); } }}><Icon name="trash" size={18} /></button>
                </>)}
              </div>
            ))}
          </div>
        )}
        <p className="xs muted mt12">Sans saisie, la journée reste « non renseignée ». Une saisie de 0 ml note un vrai zéro.</p>
        <button className="btn sm ghost mt8" style={{ paddingLeft: 0 }} data-water-settings onClick={() => { onClose(); go({ name: 'settings', section: 'hydration' }); }}>Changer les quantités rapides ›</button>
      </div>
    </Sheet>
  );
}

/* ------------------------------ Suppléments du jour ------------------------------ */

/** Absente d'Aujourd'hui tant qu'aucun supplément n'est configuré ; le Journal offre alors un lien discret (`setup`). */
export function SupplementsCard({ date, live, setup }: { date: ISODate; live?: boolean; setup?: boolean }) {
  useData();
  const fail = useFailures();
  const rows = supplementRows(date);
  if (!rows.length) return setup ? <button className="small bold mt12" style={{ color: 'var(--sage-d)', minHeight: 44, textAlign: 'left' }} data-supp-setup onClick={() => go({ name: 'settings', section: 'supplements' })}>Configurer mes suppléments ›</button> : null;
  const tap = (id: string, name: string) => {
    const d = live ? todayISO() : date;
    void fail.attempt(name, async () => {
      const r = await toggleSupplement(d, id);
      if (r.removed) { const old = r.removed; toastAction(`${name} : prise annulée`, [{ label: 'Rétablir', run: () => { void fail.attempt(name, () => restoreSupplementLog(old)); } }]); }
    }, `supp-${d}-${id}`);
  };
  return (
    <div className="card tight intake" data-supplements={date}>
      <button className="intake-head" data-supp-manage onClick={() => go({ name: 'settings', section: 'supplements' })} aria-label="Suppléments : gérer ma routine"><Icon name="list" size={20} /><b className="grow">Suppléments</b><Icon name="chev" size={16} /></button>
      <div className="supp-list">
        {rows.map((r) => (
          <button key={r.supplementId} type="button" role="checkbox" aria-checked={!!r.log} className="supp-row" data-supp-row={r.supplementId} onClick={() => tap(r.supplementId, r.name)}>
            <span className={`grocery-box${r.log ? ' on' : ''}`}>{r.log && <Icon name="check" size={16} />}</span>
            <span className="grow supp-name">{r.name}</span>{r.dose && <span className="small muted supp-dose">{r.dose}</span>}
          </button>
        ))}
      </div>
      {fail.view}
    </div>
  );
}

/* ------------------------------ Réglages ------------------------------ */

export function HydrationSettings() {
  useData();
  const [q, setQ] = useState<(number | undefined)[]>(quickAmounts());
  const [err, setErr] = useState<string | null>(null);
  const save = async (v: (number | undefined)[]) => { setErr(null); try { await saveQuickAmounts(v); setQ(v); toast('Quantités enregistrées'); } catch (e: any) { setErr(e?.message || 'Enregistrement impossible. Réessayez.'); } };
  return (
    <div className="card" data-settings-section="hydration">
      <p className="small muted">Les trois boutons d’ajout rapide, dans Aujourd’hui et dans le Journal.</p>
      <div className="grid3 mt8 quick-fields" data-quick-fields>{[0, 1, 2].map((i) => <NumField key={i} label={`Bouton ${i + 1}`} unit="ml" step="1" value={q[i]} onChange={(v) => setQ(q.map((x, k) => (k === i ? v : x)))} />)}</div>
      {err && <div className="mt8" role="alert" data-quick-error><Banner kind="err">{err}</Banner></div>}
      <div className="btn-row mt16">
        <button className="btn sm" data-quick-default onClick={() => { void save([...DEFAULT_QUICK_ML]); }}>Valeurs par défaut</button>
        <button className="btn sm primary" data-quick-save onClick={() => { void save(q); }}>Enregistrer</button>
      </div>
    </div>
  );
}

export function SupplementsSettings() {
  useData();
  const [edit, setEdit] = useState<SupplementDef | 'new' | null>(null);
  const fail = useFailures();
  const act = activeSupplements(); const arch = archivedSupplements();
  const small = { width: 40, height: 40 };
  return (
    <div className="card" data-settings-section="supplements">
      <p className="small muted">Votre routine quotidienne. Un changement vaut pour les prochaines prises ; celles déjà confirmées ne changent pas.</p>
      {act.length > 0 && <div className="mt8">{act.map((s, i) => (
        <div key={s.id} className="supp-def" data-supp-def={s.id}>
          <span className="grow supp-name"><b>{s.name}</b>{fmtDose(s) && <div className="xs muted">{fmtDose(s)}</div>}</span>
          <span className="row" style={{ gap: 0, flex: 'none' }}>
            <button className="icon-btn plain" style={small} disabled={i === 0} aria-label={`Monter ${s.name}`} onClick={() => { void fail.attempt(`ordre de ${s.name}`, () => moveSupplement(s.id, -1)); }}><Icon name="up" size={18} /></button>
            <button className="icon-btn plain" style={small} disabled={i === act.length - 1} aria-label={`Descendre ${s.name}`} onClick={() => { void fail.attempt(`ordre de ${s.name}`, () => moveSupplement(s.id, 1)); }}><Icon name="down" size={18} /></button>
            <button className="icon-btn plain" style={small} aria-label={`Modifier ${s.name}`} onClick={() => setEdit(s)}><Icon name="edit" size={18} /></button>
            <button className="icon-btn plain" style={small} aria-label={`Archiver ${s.name}`} onClick={async () => { if (await fail.attempt(`archivage de ${s.name}`, () => archiveSupplement(s.id, true))) toast(`${s.name} archivé (historique conservé)`); }}><Icon name="archive" size={18} /></button>
          </span>
        </div>
      ))}</div>}
      {fail.view}
      <button className="btn sm block mt12" data-supp-new onClick={() => setEdit('new')}><Icon name="plus" /> Ajouter un supplément</button>
      {arch.length > 0 && (
        <details className="mt12" data-supp-archived={arch.length}>
          <summary className="small bold" style={{ color: 'var(--sage-d)' }}>Archivés ({arch.length}) ›</summary>
          {arch.map((s) => <div key={s.id} className="list-item"><span className="grow supp-name">{s.name}<div className="xs muted">{fmtDose(s)}</div></span><button className="btn sm" aria-label={`Restaurer ${s.name}`} onClick={() => { void fail.attempt(`restauration de ${s.name}`, () => archiveSupplement(s.id, false)); }}>Restaurer</button></div>)}
        </details>
      )}
      {edit && <SupplementSheet s={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function SupplementSheet({ s, onClose }: { s?: SupplementDef; onClose: () => void }) {
  const [name, setName] = useState(s?.name || '');
  const [quantity, setQuantity] = useState<number | undefined>(s?.quantity);
  const [unit, setUnit] = useState(s?.unit || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const newId = useRef(uid('supp'));
  const known = SUPPLEMENT_UNITS.includes(unit);
  return (
    <Sheet title={s ? 'Modifier le supplément' : 'Nouveau supplément'} onClose={onClose}>
      <div data-supp-sheet={s?.id || 'new'}>
        <TextField label="Nom" value={name} onChange={setName} />
        <NumField label="Quantité habituelle (facultatif)" value={quantity} onChange={setQuantity} />
        <div className="field"><label>Unité (facultatif)</label><ToggleChips multi={false} options={SUPPLEMENT_UNITS} value={known ? [unit] : []} onChange={(v) => setUnit(v[0] || '')} /></div>
        <TextField label="Autre unité" value={known ? '' : unit} onChange={setUnit} placeholder="ex. sachet" />
        {s && <p className="xs muted mt8">Les prises déjà confirmées gardent leur nom et leur quantité.</p>}
        {err && <div className="mt8" role="alert" data-supp-error><Banner kind="err">{err}</Banner></div>}
        <button className="btn primary block mt16" data-supp-save disabled={busy || !name.trim()} onClick={async () => {
          setBusy(true); setErr(null);
          try { await saveSupplement({ name, quantity, unit }, s?.id, newId.current); toast(s ? 'Supplément modifié' : 'Supplément ajouté'); onClose(); return; } catch (e: any) { setErr(`Non enregistré. ${e?.message || ''} Votre saisie est conservée.`); }
          setBusy(false);
        }}>Enregistrer</button>
      </div>
    </Sheet>
  );
}
