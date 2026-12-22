/**
 * Bibliothèque alimentaire personnelle (V1.2.3).
 *  • LibraryScreen : recherche, filtres, favoris ; en mode « choisir », toucher une entrée l'ajoute au journal.
 *  • LibraryEntryScreen : fiche (valeurs par référence, portions, provenance, précision, recette complète, historique).
 *  • LibraryEditScreen : création et modification manuelles (aussi depuis un repas analysé).
 *  • LibraryImportScreen : import hybrid2027.foodLibrary avec aperçu et choix des entrées.
 *  • UseEntrySheet / RecentSheet : ajouter au journal une entrée ou un repas récent.
 */
import { useState } from 'react';
import { Banner, FilePick, Icon, Seg, Sheet, TopBar, toast, useData } from '../ui/kit';
import { back, go } from '../nav';
import { formatDayShort, todayISO } from '../logic/dates';
import type { FoodLibraryEntry, ISODate, LibraryEntryType, LibraryRecipe, MealCategory, MealConsumptionRecord, NutritionSource, NutritionValues, ValuePrecision } from '../types';
import { MEAL_CATEGORIES, MEAL_CATEGORY_LABELS, NUTRITION_SOURCE_LABELS } from '../types';
import { parseJSONText } from '../logic/importProgram';

import { canLog } from '../logic/nutritionLog';
import { plannedMealFor } from '../logic/hungry';
import { openMeal } from './Nutrition';
import {
  EntryDraft, ImportLine, LibraryParse, PRECISION_LABELS, SOURCE_SHORT, TYPE_LABELS, UNITS, applyFoodLibrary, byId, canSaveToLibrary, describeQuantity, draftFromLog,
  emptyValues, knownValues, logFromLibrary, logFromRecent, parseFoodLibrary, recentMeals, saveEntry, searchLibrary, setArchived, setFavorite, valuesFor,
} from '../logic/foodLibrary';

const TYPES: LibraryEntryType[] = ['food', 'product', 'recipe', 'meal'];
const TYPE_ICON: Record<LibraryEntryType, string> = { food: 'bowl', product: 'tag', recipe: 'book', meal: 'list' };
const fmtN = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
/** kcal entières, grammes à une décimale ; inconnu = « ? » (jamais 0). */
const fv = (v: number | null | undefined, u: 'kcal' | 'g') => (typeof v !== 'number' ? `? ${u}` : u === 'kcal' ? `${Math.round(v)} kcal` : `${fmtN(Math.round(v * 10) / 10)} g`);
const macroLine = (v: NutritionValues) => `${fv(v.kcal, 'kcal')} · P ${fv(v.proteinG, 'g')} · G ${fv(v.carbsG, 'g')} · L ${fv(v.fatG, 'g')}${v.fiberG !== undefined ? ` · F ${fv(v.fiberG, 'g')}` : ''}`;
const refLabel = (e: Pick<FoodLibraryEntry, 'reference'>) => e.reference.label || `${fmtN(e.reference.quantity)} ${e.reference.unit}`;

/** Choix en attente : la bibliothèque ouverte depuis « Ajouter un repas » ajoute l'entrée touchée au journal. */
export interface LibraryPick { date: ISODate; category?: MealCategory; preferPlanned?: boolean }

/* ------------------------------ Liste ------------------------------ */

export function LibraryScreen({ pick }: { pick?: LibraryPick }) {
  useData();
  const [q, setQ] = useState('');
  const [f, setF] = useState<LibraryEntryType | 'fav' | 'archived' | ''>('');
  const [use, setUse] = useState<FoodLibraryEntry | null>(null);
  /** Depuis « J'ai faim » : un plat prévu aujourd'hui et non noté s'ouvre comme repas prévu (aucun doublon). */
  const choose = (e: FoodLibraryEntry) => { const m = pick?.preferPlanned ? plannedMealFor(e.id, pick.date) : undefined; if (m) { back(); openMeal(m.id); } else setUse(e); };
  const list = searchLibrary(q, { type: f || undefined });
  const total = searchLibrary('').length;
  const filters: [typeof f, string][] = [['', 'Tout'], ['fav', 'Favoris'], ['food', 'Aliments'], ['product', 'Produits'], ['recipe', 'Recettes'], ['meal', 'Repas'], ['archived', 'Archivés']];
  return (
    <div className="screen full" data-library-screen={pick ? 'pick' : 'browse'}>
      <TopBar title={pick ? 'Ajouter depuis ma bibliothèque' : 'Ma bibliothèque'} onBack={back} right={!pick ? <button className="icon-btn" aria-label="Importer des entrées" data-lib-import onClick={() => go({ name: 'libraryImport' })}><Icon name="upload" /></button> : undefined} />
      {pick && <p className="xs muted">Pour le {formatDayShort(pick.date)}. Touchez une entrée pour choisir la quantité.</p>}
      <input className="mt8" type="search" data-lib-search placeholder="Rechercher un aliment, une marque, une recette…" value={q} onChange={(e: any) => setQ(e.target.value)} />
      <div className="chip-filter mt8" role="tablist" aria-label="Filtrer">
        {filters.filter(([k]) => !(pick && k === 'archived')).map(([k, l]) => <button key={k || 'all'} role="tab" aria-selected={f === k} className={`toggle-chip${f === k ? ' on' : ''}`} data-lib-filter={k || 'all'} onClick={() => setF(k)}>{l}</button>)}
      </div>
      <div className="card tight mt12" data-lib-list={list.length}>
        {list.map((e) => <EntryRow key={e.id} e={e} onOpen={() => (pick ? choose(e) : go({ name: 'libraryEntry', id: e.id }))} />)}
        {!list.length && (
          <div className="empty" style={{ padding: '18px 8px' }} data-lib-empty>
            <Icon name="book" />
            <p>{total ? 'Aucune entrée ne correspond.' : 'Votre bibliothèque est vide : ajoutez vos aliments, produits, recettes et repas habituels pour les réutiliser en un toucher.'}</p>
          </div>
        )}
      </div>
      {!pick && (
        <div className="stack mt12">
          <button className="btn primary block" data-lib-new onClick={() => go({ name: 'libraryEdit' })}><Icon name="plus" /> Nouvelle entrée</button>
          <button className="btn sm block ghost" onClick={() => go({ name: 'libraryImport' })}><Icon name="upload" /> Importer des entrées (JSON du coach)</button>
        </div>
      )}
      <p className="xs muted mt12">Votre bibliothèque reste sur cet appareil et dans vos sauvegardes. Utiliser une entrée en copie les valeurs dans le journal : la modifier plus tard ne change pas les repas passés.</p>
      {use && pick && <UseEntrySheet e={use} pick={pick} onClose={() => setUse(null)} onDone={() => { setUse(null); back(); }} />}
    </div>
  );
}

function EntryRow({ e, onOpen }: { e: FoodLibraryEntry; onOpen: () => void }) {
  return (
    <div className={`lib-row${e.archived ? ' archived' : ''}`} data-lib-row={e.id}>
      <button className="lib-main" onClick={onOpen}>
        <span className="lib-ico"><Icon name={TYPE_ICON[e.type]} size={18} /></span>
        <span className="grow" style={{ minWidth: 0 }}>
          <b className="clamp2">{e.name}</b>
          <span className="xs muted">{[e.brand, TYPE_LABELS[e.type], `${fv(e.values.kcal, 'kcal')} / ${refLabel(e)}`].filter(Boolean).join(' · ')}</span>
        </span>
      </button>
      <button className={`icon-btn plain lib-fav${e.favorite ? ' on' : ''}`} data-lib-fav={e.id} aria-pressed={!!e.favorite} aria-label={e.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => setFavorite(e.id, !e.favorite)}><Icon name="star" size={20} /></button>
    </div>
  );
}

/* ------------------------------ Ajout au journal ------------------------------ */

export function UseEntrySheet({ e, pick, onClose, onDone, onOpenEntry }: { e: FoodLibraryEntry; pick: LibraryPick; onClose: () => void; onDone: () => void; onOpenEntry?: () => void }) {
  const def = e.recipe?.personalServings ?? e.portions[0]?.quantity ?? e.reference.quantity;
  const [qty, setQty] = useState<number>(def);
  const [txt, setTxt] = useState(fmtN(def));
  const [cat, setCat] = useState<MealCategory>(pick.category || 'snack_pm');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const v = valuesFor(e, qty);
  const setN = (n: number) => { setQty(n); setTxt(fmtN(n)); };
  return (
    <Sheet title={e.name} onClose={onClose}>
      <div data-use-entry={e.id}>
        <p className="xs muted">{[e.brand, TYPE_LABELS[e.type]].filter(Boolean).join(' · ')} · valeurs pour {refLabel(e)}</p>
        {onOpenEntry && <button className="btn sm block mt12" data-use-open-entry onClick={onOpenEntry}><Icon name="list" /> {e.type === 'recipe' ? 'Voir la recette' : 'Voir la fiche'}</button>}
        {e.portions.length > 0 && <div className="row wrap mt12" style={{ gap: 6 }}>{e.portions.map((p) => <button key={p.label} className={`toggle-chip${Math.abs(p.quantity - qty) < 1e-6 ? ' on' : ''}`} data-use-portion={p.quantity} onClick={() => setN(p.quantity)}>{p.label}</button>)}</div>}
        <div className="field"><label>Quantité ({e.reference.unit})</label><input inputMode="decimal" data-use-qty value={txt} onChange={(ev: any) => { setTxt(ev.target.value); const n = Number(String(ev.target.value).replace(',', '.')); if (n > 0 && isFinite(n)) setQty(n); }} /></div>
        <div className="grid2 mt12">
          <div className="field" style={{ marginTop: 0 }}><label>Catégorie</label><select value={cat} data-use-category onChange={(ev: any) => setCat(ev.target.value)}>{MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{MEAL_CATEGORY_LABELS[c]}</option>)}</select></div>
          <div className="field" style={{ marginTop: 0 }}><label>Heure (facultatif)</label><input type="time" value={time} onChange={(ev: any) => setTime(ev.target.value)} /></div>
        </div>
        <div className="card tight mt12" data-use-preview={v.kcal ?? ''}><div className="small bold">{describeQuantity(e, qty)}</div><p className="small mt8">{macroLine(v)}</p>{!knownValues(v) && <p className="xs muted mt8">Valeurs inconnues : le repas sera marqué « À analyser ».</p>}</div>
        <div className="btn-row mt16"><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" data-use-save disabled={busy} onClick={async () => {
          setBusy(true);
          try { await logFromLibrary(e.id, { date: pick.date, category: cat, time: time || undefined, quantity: qty }); toast('Repas noté depuis la bibliothèque'); onDone(); } catch (err: any) { toast(err.message); }
          setBusy(false);
        }}>Noter ce repas</button></div>
      </div>
    </Sheet>
  );
}

/** Repas récents (hors menu ou remplacés) à reprendre en un toucher. */
export function RecentSheet({ date, onClose }: { date: ISODate; onClose: () => void }) {
  useData();
  const list = recentMeals(todayISO());
  const [sel, setSel] = useState<MealConsumptionRecord | null>(null);
  const [cat, setCat] = useState<MealCategory>('snack_pm');
  return (
    <Sheet title="Repas récents" onClose={onClose}>
      <div data-recent-sheet={list.length}>
        {!list.length && <p className="small muted">Aucun repas hors menu ou remplacé dans les 60 derniers jours.</p>}
        {!sel && list.map((l) => (
          <button key={l.id} className="recent-row" data-recent-row={l.id} onClick={() => { setSel(l); setCat(l.category); }}>
            <b className="clamp2">{l.name}</b>
            <span className="xs muted">{formatDayShort(l.date)} · {MEAL_CATEGORY_LABELS[l.category]}{l.quantities ? ` · ${l.quantities}` : ''} · {knownValues(l.ownValues) ? fv(l.ownValues!.kcal, 'kcal') : 'valeurs inconnues'}</span>
          </button>
        ))}
        {sel && (
          <div data-recent-selected={sel.id}>
            <p className="bold">{sel.name}</p>
            {sel.description && <p className="xs muted">{sel.description}</p>}
            <p className="small mt8">{knownValues(sel.ownValues) ? macroLine(sel.ownValues!) : 'Valeurs inconnues : le repas sera marqué « À analyser ».'}</p>
            <div className="field"><label>Catégorie</label><select value={cat} onChange={(ev: any) => setCat(ev.target.value)}>{MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{MEAL_CATEGORY_LABELS[c]}</option>)}</select></div>
            <p className="xs muted mt8">Ajouté au {formatDayShort(date)}. Les photos ne sont pas recopiées.</p>
            <div className="btn-row mt16"><button className="btn" onClick={() => setSel(null)}>Retour</button><button className="btn primary" data-recent-save onClick={async () => {
              try { await logFromRecent(sel.id, { date, category: cat }); toast('Repas noté'); onClose(); } catch (e: any) { toast(e.message); }
            }}>Noter ce repas</button></div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** Proposition (jamais automatique) d'enregistrer un repas analysé dans la bibliothèque. */
export function SaveToLibraryButton({ log }: { log: MealConsumptionRecord }) {
  useData();
  if (!canSaveToLibrary(log)) return null;
  return <button className="btn sm block ghost mt8" data-save-to-library={log.id} onClick={() => go({ name: 'libraryEdit', fromLog: log.id })}><Icon name="book" /> Enregistrer dans ma bibliothèque</button>;
}

/* ------------------------------ Fiche ------------------------------ */

export function LibraryEntryScreen({ id, category }: { id: string; category?: MealCategory }) {
  useData();
  const e = byId(id);
  const [use, setUse] = useState(false);
  if (!e) return <div className="screen full"><TopBar title="Bibliothèque" onBack={back} /><Banner kind="warn">Entrée introuvable.</Banner></div>;
  const r = e.recipe;
  const today = todayISO();
  return (
    <div className="screen full" data-lib-entry={e.id}>
      <TopBar title={TYPE_LABELS[e.type]} onBack={back} right={<button className={`icon-btn lib-fav${e.favorite ? ' on' : ''}`} data-lib-fav={e.id} aria-pressed={!!e.favorite} aria-label="Favori" onClick={() => setFavorite(e.id, !e.favorite)}><Icon name="star" /></button>} />
      <h1 style={{ fontSize: 24 }}>{e.name}</h1>
      <p className="muted small">{[e.brand, e.category].filter(Boolean).join(' · ')}</p>
      {e.archived && <div className="mt8"><Banner kind="warn">Entrée archivée : elle n’apparaît plus dans les recherches. Les repas passés qui l’utilisent sont conservés.</Banner></div>}
      <div className="card tight mt12" data-lib-values>
        <div className="small bold">Valeurs pour {refLabel(e)}</div>
        <p className="small mt8" data-lib-kcal={e.values.kcal ?? ''}>{macroLine(e.values)}</p>
        <p className="xs muted mt8">{SOURCE_SHORT[e.values.source] || NUTRITION_SOURCE_LABELS[e.values.source]}{e.precision ? ` · précision ${PRECISION_LABELS[e.precision]}` : ''} · mise à jour le {formatDayShort(e.updatedAt.slice(0, 10))} · version {e.version}</p>
        {e.portions.length > 0 && <p className="xs muted mt8">Portions : {e.portions.map((p) => `${p.label} (${fmtN(p.quantity)} ${e.reference.unit})`).join(' · ')}</p>}
      </div>
      {e.components?.length ? (
        <div className="section"><div className="section-title"><h3>Composition</h3></div>
          <div className="card tight">{e.components.map((c, i) => { const t = byId(c.ref); return <p key={i} className="small" style={{ padding: '3px 0' }}>• <b>{fmtN(c.quantity)} {c.unit}</b> {t?.name || c.name}{t?.archived ? <span className="muted"> (archivée)</span> : null}</p>; })}</div>
        </div>
      ) : null}
      {r && (
        <>
          <div className="card tight mt12">
            <div className="grid3">
              <div className="stat"><div className="v">{fmtN(r.servings)}</div><div className="l">portions préparées</div></div>
              <div className="stat"><div className="v">{typeof r.prepMin === 'number' ? r.prepMin : '—'}<small>min</small></div><div className="l">préparation</div></div>
              <div className="stat"><div className="v">{typeof r.cookMin === 'number' ? r.cookMin : '—'}<small>min</small></div><div className="l">cuisson</div></div>
            </div>
            {r.personalServings !== undefined && <p className="xs muted mt8">Ma portion : {fmtN(r.personalServings)}</p>}
            {r.total && <p className="xs muted mt8">Recette entière : {macroLine(r.total)}</p>}
            {r.totalQuantity && <p className="xs muted mt8">Quantité totale : {fmtN(r.totalQuantity.amount)} {r.totalQuantity.unit}</p>}
          </div>
          <div className="section"><div className="section-title"><h3>Ingrédients ({r.ingredients.length})</h3></div>
            <div className="card tight">{r.ingredients.map((g, i) => <p key={i} className="small" style={{ padding: '3px 0' }}>• {typeof g.quantity === 'number' ? <b>{fmtN(g.quantity)}{g.unit ? ` ${g.unit}` : ''} </b> : null}{g.name}{g.note ? <span className="muted"> ({g.note})</span> : null}</p>)}{!r.ingredients.length && <p className="small muted">Non précisés.</p>}</div>
          </div>
          {r.instructions.length > 0 && <div className="section"><div className="section-title"><h3>Préparation</h3></div><div className="card tight"><ol className="small" style={{ paddingLeft: 18, margin: 0 }}>{r.instructions.map((s, i) => <li key={i} style={{ padding: '3px 0' }}>{s}</li>)}</ol></div></div>}
          {(r.storage || r.freezer !== undefined || r.leftovers !== undefined) && (
            <div className="section"><div className="section-title"><h3>Conservation et restants</h3></div>
              <div className="card tight small">
                {r.storage && <p>{r.storage}</p>}
                {r.freezer !== undefined && <p>{r.freezer ? 'Se congèle' : 'Ne se congèle pas'}{r.freezerNote ? ` : ${r.freezerNote}` : '.'}</p>}
                {r.leftovers !== undefined && <p>{r.leftovers ? 'Restants possibles.' : 'À manger le jour même.'}</p>}
              </div>
            </div>
          )}
          {r.variants?.length ? <div className="section"><div className="section-title"><h3>Variantes</h3></div><div className="card tight small">{r.variants.map((v, i) => <p key={i}>• {v}</p>)}</div></div> : null}
        </>
      )}
      {e.notes && <div className="section"><div className="section-title"><h3>Notes</h3></div><div className="card tight small" style={{ whiteSpace: 'pre-wrap' }}>{e.notes}</div></div>}
      <div className="stack mt16">
        {!e.archived && canLog(today) && <button className="btn primary block" data-lib-use onClick={() => setUse(true)}><Icon name="plus" /> Noter ce repas aujourd’hui</button>}
        <button className="btn block" data-lib-edit onClick={() => go({ name: 'libraryEdit', id: e.id })}><Icon name="edit" /> Modifier</button>
        <button className="btn sm block ghost" data-lib-archive={e.archived ? 'restore' : 'archive'} onClick={async () => { await setArchived(e.id, !e.archived); toast(e.archived ? 'Entrée restaurée' : 'Entrée archivée'); }}>{e.archived ? 'Restaurer dans la bibliothèque' : 'Archiver (sans rien supprimer)'}</button>
      </div>
      <details className="mt12"><summary className="xs muted">Historique ({e.history.length})</summary>{e.history.map((h, i) => <p key={i} className="xs muted">{formatDayShort(h.at.slice(0, 10))} · v{h.version} · {h.detail}</p>)}{e.importedFrom && <p className="xs muted">Importée{e.importedFrom.source ? ` de « ${e.importedFrom.source} »` : ''}{e.importedVersion ? ` (version du coach ${e.importedVersion})` : ''}.</p>}</details>
      {use && <UseEntrySheet e={e} pick={{ date: today, category }} onClose={() => setUse(false)} onDone={() => setUse(false)} />}
    </div>
  );
}

/* ------------------------------ Création, modification ------------------------------ */

const numIn = (s: string): number | null => { const t = s.trim().replace(',', '.'); if (!t) return null; const n = Number(t); return isFinite(n) ? n : NaN; };
const numTxt = (n: number | null | undefined) => (typeof n === 'number' ? fmtN(n) : '');
type VTxt = Record<'kcal' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG', string>;
const vtxt = (v?: NutritionValues): VTxt => ({ kcal: numTxt(v?.kcal), proteinG: numTxt(v?.proteinG), carbsG: numTxt(v?.carbsG), fatG: numTxt(v?.fatG), fiberG: numTxt(v?.fiberG) });

export function LibraryEditScreen({ id, fromLog }: { id?: string; fromLog?: string }) {
  const data = useData();
  const ex = id ? byId(id) : undefined;
  const log = fromLog ? data.nutritionLogs.find((l) => l.id === fromLog) : undefined;
  const init: EntryDraft = ex ? JSON.parse(JSON.stringify(ex)) : log ? draftFromLog(log) : { type: 'food', name: '', reference: { quantity: 100, unit: 'g' }, portions: [], values: emptyValues('manual') };
  const [d, setD] = useState<EntryDraft>(init);
  const [vt, setVt] = useState<VTxt>(vtxt(init.values));
  const [refQ, setRefQ] = useState(numTxt(init.reference.quantity));
  const [portions, setPortions] = useState<{ label: string; q: string }[]>(init.portions.map((p) => ({ label: p.label, q: numTxt(p.quantity) })));
  const [recipe, setRecipe] = useState<LibraryRecipe>(init.recipe || { servings: 4, ingredients: [], instructions: [] });
  const [ingTxt, setIngTxt] = useState((init.recipe?.ingredients || []).map((g) => [numTxt(g.quantity ?? null), g.unit || '', g.name].filter(Boolean).join(' ')).join('\n'));
  const [instTxt, setInstTxt] = useState((init.recipe?.instructions || []).join('\n'));
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<EntryDraft>) => setD((cur) => ({ ...cur, ...p }));
  /** Une recette porte par défaut sur 1 portion (si la référence n'a pas été modifiée). */
  const setType = (t: LibraryEntryType) => {
    const p: Partial<EntryDraft> = { type: t };
    if (t === 'recipe' && d.reference.unit === 'g' && refQ.trim() === '100') { p.reference = { quantity: 1, unit: 'portion' }; setRefQ('1'); }
    if (t !== 'recipe' && d.reference.unit === 'portion' && refQ.trim() === '1' && d.type === 'recipe') { p.reference = { quantity: 100, unit: 'g' }; setRefQ('100'); }
    set(p);
  };
  const save = async () => {
    setBusy(true);
    try {
      const values: any = { source: d.values.source };
      for (const k of ['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const) { const n = numIn(vt[k]); if (Number.isNaN(n)) throw new Error('Valeur nutritionnelle invalide : utilisez des nombres.'); if (k !== 'fiberG' || n !== null || d.values.fiberG !== undefined) values[k] = n; }
      const draft: EntryDraft = {
        ...d, values, reference: { ...d.reference, quantity: numIn(refQ) as number },
        portions: portions.filter((p) => p.label.trim() || p.q.trim()).map((p) => ({ label: p.label.trim(), quantity: numIn(p.q) as number })),
      };
      if (d.type === 'recipe') {
        draft.recipe = {
          ...recipe,
          ingredients: ingTxt.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => { const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l|tasses?|c\. à soupe|c\. à thé|unités?|tranches?|boîtes?|œufs?|pincées?|poignées?)?\s+(.+)$/i); return m ? { quantity: Number(m[1].replace(',', '.')), unit: m[2] || undefined, name: m[3] } : { name: s }; }),
          instructions: instTxt.split('\n').map((s) => s.trim()).filter(Boolean),
        };
      } else delete draft.recipe;
      const e = await saveEntry(draft, log ? 'analysis' : 'manual', log ? { sourceRef: `log:${log.id}` } : {});
      toast(ex ? 'Entrée mise à jour' : 'Entrée ajoutée à la bibliothèque');
      back(); if (!ex) go({ name: 'libraryEntry', id: e.id });
    } catch (err: any) { toast(err.message); }
    setBusy(false);
  };
  const sources: NutritionSource[] = ['product_label', 'ai_estimate', 'recipe_calculated', 'manual'];
  return (
    <div className="screen full" data-lib-edit-screen={ex?.id || (log ? `log:${log.id}` : 'new')}>
      <TopBar title={ex ? 'Modifier l’entrée' : 'Nouvelle entrée'} onBack={back} />
      {log && <p className="xs muted">À partir du repas « {log.name} » du {formatDayShort(log.date)}. Vérifiez et ajustez avant d’enregistrer : rien n’est ajouté sans votre accord.</p>}
      {ex?.importedFrom && <p className="xs muted">Entrée importée : la modifier ici la protège d’un remplacement automatique au prochain import.</p>}
      {!ex && <div className="mt12"><Seg options={TYPES.map((t) => ({ v: t, l: TYPE_LABELS[t] }))} value={d.type} onChange={setType} /></div>}
      <div className="field"><label>Nom</label><input value={d.name} data-lib-name onChange={(e: any) => set({ name: e.target.value })} placeholder="ex. Yogourt grec nature" /></div>
      <div className="grid2 mt12">
        {d.type === 'product' ? <div className="field" style={{ marginTop: 0 }}><label>Marque</label><input value={d.brand || ''} data-lib-brand onChange={(e: any) => set({ brand: e.target.value })} /></div> : null}
        <div className="field" style={{ marginTop: 0 }}><label>Catégorie (facultatif)</label><input value={d.category || ''} onChange={(e: any) => set({ category: e.target.value })} placeholder="ex. Collations" /></div>
      </div>
      <div className="card tight mt12">
        <div className="small bold">Les valeurs portent sur</div>
        <div className="grid2 mt8">
          <div className="field" style={{ marginTop: 0 }}><label>Quantité</label><input inputMode="decimal" value={refQ} data-lib-ref-qty onChange={(e: any) => setRefQ(e.target.value)} /></div>
          <div className="field" style={{ marginTop: 0 }}><label>Unité</label><select value={d.reference.unit} data-lib-ref-unit onChange={(e: any) => set({ reference: { ...d.reference, unit: e.target.value } })}>{(UNITS as readonly string[]).includes(d.reference.unit) ? null : <option value={d.reference.unit}>{d.reference.unit}</option>}{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</select></div>
        </div>
        <div className="grid2 mt8">
          {(['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const).map((k) => <div key={k} className="field" style={{ marginTop: 0 }}><label>{{ kcal: 'Calories (kcal)', proteinG: 'Protéines (g)', carbsG: 'Glucides (g)', fatG: 'Lipides (g)', fiberG: 'Fibres (g)' }[k]}</label><input inputMode="decimal" data-lib-value={k} value={vt[k]} placeholder="inconnu" onChange={(e: any) => setVt({ ...vt, [k]: e.target.value })} /></div>)}
        </div>
        <p className="xs muted mt8">Laissez vide une valeur inconnue : elle ne sera jamais comptée comme zéro.</p>
        <div className="grid2 mt8">
          <div className="field" style={{ marginTop: 0 }}><label>Provenance</label><select value={d.values.source} data-lib-source onChange={(e: any) => set({ values: { ...d.values, source: e.target.value } })}>{(sources.includes(d.values.source) ? sources : [d.values.source, ...sources]).map((s) => <option key={s} value={s}>{SOURCE_SHORT[s]}</option>)}</select></div>
          <div className="field" style={{ marginTop: 0 }}><label>Précision</label><select value={d.precision || ''} data-lib-precision onChange={(e: any) => set({ precision: (e.target.value || undefined) as ValuePrecision | undefined })}><option value="">Non précisée</option>{(Object.keys(PRECISION_LABELS) as ValuePrecision[]).map((p) => <option key={p} value={p}>{PRECISION_LABELS[p]}</option>)}</select></div>
        </div>
      </div>
      <div className="card tight mt12" data-lib-portions>
        <div className="small bold">Portions habituelles ({d.reference.unit})</div>
        {portions.map((p, i) => (
          <div key={i} className="row mt8" style={{ gap: 8 }}>
            <input className="grow" value={p.label} placeholder="ex. 1 pot" data-lib-portion-label={i} onChange={(e: any) => setPortions(portions.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input style={{ width: 84 }} inputMode="decimal" value={p.q} placeholder={d.reference.unit} data-lib-portion-qty={i} onChange={(e: any) => setPortions(portions.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} />
            <button className="icon-btn plain" aria-label="Retirer cette portion" onClick={() => setPortions(portions.filter((_, j) => j !== i))}><Icon name="trash" size={18} /></button>
          </div>
        ))}
        <button className="btn sm mt8" data-lib-add-portion onClick={() => setPortions([...portions, { label: '', q: '' }])}><Icon name="plus" /> Portion</button>
      </div>
      {d.type === 'recipe' && (
        <div className="card tight mt12" data-lib-recipe>
          <div className="small bold">Recette</div>
          <div className="grid2 mt8">
            <div className="field" style={{ marginTop: 0 }}><label>Portions préparées</label><input inputMode="decimal" data-lib-servings value={numTxt(recipe.servings)} onChange={(e: any) => setRecipe({ ...recipe, servings: numIn(e.target.value) ?? 0 })} /></div>
            <div className="field" style={{ marginTop: 0 }}><label>Ma portion</label><input inputMode="decimal" value={numTxt(recipe.personalServings)} onChange={(e: any) => setRecipe({ ...recipe, personalServings: numIn(e.target.value) ?? undefined })} /></div>
            <div className="field" style={{ marginTop: 0 }}><label>Préparation (min)</label><input inputMode="numeric" value={numTxt(recipe.prepMin)} onChange={(e: any) => setRecipe({ ...recipe, prepMin: numIn(e.target.value) ?? undefined })} /></div>
            <div className="field" style={{ marginTop: 0 }}><label>Cuisson (min)</label><input inputMode="numeric" value={numTxt(recipe.cookMin)} onChange={(e: any) => setRecipe({ ...recipe, cookMin: numIn(e.target.value) ?? undefined })} /></div>
          </div>
          <div className="field"><label>Ingrédients (un par ligne, ex. « 200 g poulet »)</label><textarea data-lib-ingredients value={ingTxt} onChange={(e: any) => setIngTxt(e.target.value)} style={{ minHeight: 96 }} /></div>
          <div className="field"><label>Préparation (une étape par ligne)</label><textarea value={instTxt} onChange={(e: any) => setInstTxt(e.target.value)} style={{ minHeight: 80 }} /></div>
          <div className="field"><label>Conservation</label><input value={recipe.storage || ''} onChange={(e: any) => setRecipe({ ...recipe, storage: e.target.value || undefined })} placeholder="ex. 4 jours au réfrigérateur" /></div>
          <label className="row mt12" style={{ gap: 10 }}><input type="checkbox" checked={!!recipe.freezer} onChange={(e: any) => setRecipe({ ...recipe, freezer: e.target.checked })} style={{ width: 22, height: 22 }} /><span className="small">Se congèle</span></label>
          <label className="row mt8" style={{ gap: 10 }}><input type="checkbox" checked={!!recipe.leftovers} onChange={(e: any) => setRecipe({ ...recipe, leftovers: e.target.checked })} style={{ width: 22, height: 22 }} /><span className="small">Restants possibles</span></label>
          <p className="xs muted mt8">Les valeurs ci-dessus portent sur 1 portion de la recette.</p>
        </div>
      )}
      <div className="field"><label>Notes, variantes (facultatif)</label><textarea value={d.notes || ''} onChange={(e: any) => set({ notes: e.target.value })} style={{ minHeight: 64 }} /></div>
      <div className="btn-row mt16"><button className="btn" onClick={back}>Annuler</button><button className="btn primary" data-lib-save disabled={busy} onClick={save}>Enregistrer</button></div>
    </div>
  );
}

/* ------------------------------ Import ------------------------------ */

const STATE_LABEL: Record<ImportLine['state'], string> = { new: 'Nouvelle', update: 'Mise à jour', unchanged: 'Identique', older: 'Version plus ancienne', similar: 'Doublon probable', local: 'Modifiée sur l’appareil' };

export function LibraryImportScreen() {
  const [text, setText] = useState('');
  const [p, setP] = useState<LibraryParse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [done, setDone] = useState<{ added: number; updated: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const check = (t = text) => {
    setP(null); setErr(null); setDone(null);
    const j = parseJSONText(t);
    if (j.error) { setErr(j.error); return; }
    const r = parseFoodLibrary(j.data); setP(r);
    if (r.ok) setChosen(r.lines.filter((l) => l.defaultOn).map((l) => l.draft.id));
  };
  return (
    <div className="screen full" data-lib-import-screen>
      <TopBar title="Importer dans la bibliothèque" onBack={back} />
      <p className="xs muted">Fichier ou texte JSON au format <span className="code">hybrid2027.foodLibrary</span> (aliments, produits, recettes, repas habituels). Il est vérifié et présenté avant toute modification.</p>
      <div className="stack mt8">
        <FilePick accept=".json,application/json,text/plain" label="Choisir un fichier" onStart={() => { setText(''); setP(null); setErr(null); setDone(null); }} onText={(t) => { setText(t); check(t); }} />
        <textarea className="code" data-lib-import-text placeholder='{ "format": "hybrid2027.foodLibrary", … }' value={text} onChange={(e: any) => setText(e.target.value)} />
        <button className="btn sm primary" data-lib-check disabled={!text.trim()} onClick={() => check()}>Vérifier</button>
      </div>
      {done && <div className="mt12" data-lib-imported={`${done.added}/${done.updated}`}><Banner kind="ok">{done.added} entrée(s) ajoutée(s), {done.updated} mise(s) à jour.</Banner></div>}
      {err && <div className="mt12" data-lib-import-error><Banner kind="err">{err}</Banner></div>}
      {p && !p.ok && <div className="mt12" data-lib-import-error><Banner kind="err"><b>Fichier refusé : {p.errors.length} erreur(s).</b> Rien n’a été importé.<ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{p.errors.slice(0, 8).map((e) => <li key={e}>{e}</li>)}</ul></Banner></div>}
      {p?.ok && (
        <div className="stack mt12" data-lib-preview={p.lines.length}>
          {p.warnings.length > 0 && <Banner kind="warn">{p.warnings.slice(0, 5).map((w) => <div key={w}>{w}</div>)}</Banner>}
          {p.lines.map((l) => {
            const on = chosen.includes(l.draft.id);
            return (
              <label key={l.draft.id} className={`card tight result-line${on ? ' on' : ''}`} data-lib-line={l.draft.id} data-lib-state={l.state}>
                <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <input type="checkbox" data-lib-line-check={l.draft.id} disabled={!l.selectable} checked={on} onChange={(e: any) => setChosen(e.target.checked ? [...chosen, l.draft.id] : chosen.filter((x) => x !== l.draft.id))} style={{ width: 22, height: 22, flex: 'none' }} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row between" style={{ gap: 6 }}><b className="small clamp2">{l.draft.name}</b><span className={`chip lib-st-${l.state}`}>{STATE_LABEL[l.state]}</span></div>
                    <div className="xs muted">{[l.draft.brand, TYPE_LABELS[l.draft.type], `${refLabel(l.draft)}`].filter(Boolean).join(' · ')}</div>
                    <div className="xs mt4">{macroLine(l.draft.values)}</div>
                    <div className="xs muted mt4">{l.reason}</div>
                  </div>
                </div>
              </label>
            );
          })}
          <button className="btn primary block" data-lib-apply disabled={busy || !chosen.length} onClick={async () => {
            setBusy(true);
            try { const r = await applyFoodLibrary(p, chosen); setDone(r); setP(null); setText(''); toast('Bibliothèque mise à jour'); } catch (e: any) { toast(e.message); setErr(e.message); }
            setBusy(false);
          }}>Importer {chosen.length} entrée{chosen.length > 1 ? 's' : ''}</button>
        </div>
      )}
    </div>
  );
}
