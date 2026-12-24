/**
 * Meal Prep (V1.2.11) — Nutrition › Menus › Planification, et carte du jour dans Aujourd'hui.
 * Les deux écrans lisent les mêmes enregistrements (mealPreps). Présentation non punitive : pas de retard, pas de rouge, pas de score.
 */
import { useEffect, useState } from 'react';
import { Banner, Icon, NumField, Sheet, TextField, toast, toastAction, useData } from '../ui/kit';
import { go } from '../nav';
import { addDays, formatDayShort, formatShort, isValidISODate, mondayOf, todayISO } from '../logic/dates';
import type { ISODate, MealPrepRecord, NutritionPlanRecord, PrepStorage } from '../types';
import { PREP_TYPE_LABELS } from '../types';
import { categoryLabel, fmtServings, planPhase } from '../logic/nutrition';
import { libraryRecipes } from '../logic/family';
import {
  PrepGroup, addManualPrep, datesBefore, daysAround, fmtMinutes, fmtPrepQty, groupsOn, keepPrep, livePlan, moveBlock, movePrep, otherMenuPreps, prepStatus, prepTime, prepsOn,
  proposalFor, removePrep, removedPreps, restorePrep, setPrepDone, setPrepQuantity, updatePrep,
} from '../logic/mealPrep';
import { openNutrition } from './Nutrition';

const run = async (f: () => Promise<unknown>, msg?: string): Promise<boolean> => { try { await f(); if (msg) toast(msg); return true; } catch (e: any) { toast(e.message); return false; } };
const minutesText = (r: MealPrepRecord) => (r.minutes ? `${fmtServings(r.minutes)} min` : '');
const GROCERY_NOTE = 'L’épicerie se calcule sur les repas du menu. Une préparation n’y ajoute rien.';
const STORAGE_LABELS: [keyof PrepStorage, string][] = [['refrigeration', 'Réfrigération'], ['freezing', 'Congélation'], ['thawing', 'Décongélation'], ['duration', 'Durée indicative'], ['notes', 'À savoir']];

/* ------------------------------ Feuilles ------------------------------ */

type PrepSheet = { k: 'detail' | 'move' | 'quantity'; id: string } | { k: 'add'; date: ISODate } | { k: 'block'; planId?: string; blockId: string; title: string; from: ISODate };
let sheetSet: ((s: PrepSheet | null) => void) | null = null;
export const openPrep = (id: string) => sheetSet?.({ k: 'detail', id });
export function PrepSheetHost() {
  const data = useData();
  const [s, set] = useState<PrepSheet | null>(null);
  useEffect(() => { sheetSet = set; return () => { sheetSet = null; }; }, []);
  if (!s) return null;
  const close = () => set(null);
  if (s.k === 'add') return <AddPrepSheet date={s.date} onClose={close} />;
  if (s.k === 'block') return <MoveSheet title={`Déplacer « ${s.title} »`} date={s.from} onClose={close} note="Toutes les préparations à faire de ce bloc suivent. Celles qui sont terminées restent à leur date."
    onMove={(d) => run(() => moveBlock(s.planId, s.blockId, s.from, d), 'Bloc déplacé')} />;
  const r = data.mealPreps.find((x) => x.id === s.id);
  if (!r) return null;
  if (s.k === 'move') return <MoveSheet title={`Déplacer « ${r.name} »`} date={r.date} onClose={() => set({ k: 'detail', id: r.id })} onMove={(d) => run(() => movePrep(r.id, d), 'Préparation déplacée')} />;
  if (s.k === 'quantity') return <QuantitySheet r={r} onClose={() => set({ k: 'detail', id: r.id })} />;
  return <DetailSheet r={r} onClose={close} go={set} />;
}

function DatePick({ value, onChange, around }: { value: ISODate; onChange: (d: ISODate) => void; around: ISODate }) {
  const today = todayISO();
  return (
    <>
      <div className="toggle-chips" data-prep-days>
        {daysAround(around, today).map((d) => <button key={d} type="button" className={`toggle-chip${value === d ? ' on' : ''}`} data-prep-day={d} onClick={() => onChange(d)}>{d === today ? 'Aujourd’hui' : formatDayShort(d)}</button>)}
      </div>
      <div className="field mt12"><label>Autre date</label><input type="date" data-prep-date value={value} onChange={(e: any) => { if (e.target.value) onChange(e.target.value); }} /></div>
    </>
  );
}

function MoveSheet({ title, date, onClose, onMove, note }: { title: string; date: ISODate; onClose: () => void; onMove: (d: ISODate) => Promise<boolean>; note?: string }) {
  const [d, setD] = useState(date);
  return (
    <Sheet title={title} onClose={onClose}>
      <div data-prep-move>
        <p className="small muted">Prévu le {formatDayShort(date)}.{note ? ` ${note}` : ''}</p>
        <div className="mt12"><DatePick value={d} onChange={setD} around={date} /></div>
        <button className="btn primary block mt16" data-prep-move-save disabled={d === date} onClick={async () => { if (await onMove(d)) onClose(); }}>Déplacer au {formatDayShort(d)}</button>
      </div>
    </Sheet>
  );
}

function QuantitySheet({ r, onClose }: { r: MealPrepRecord; onClose: () => void }) {
  const [q, setQ] = useState<number | undefined>(r.quantity ?? undefined); const [u, setU] = useState(r.unit || '');
  return (
    <Sheet title="Modifier la quantité" onClose={onClose}>
      <div data-prep-quantity-sheet>
        <p className="small muted">{r.name}</p>
        <div className="grid2 prep-pair mt12"><NumField label="Quantité" value={q} onChange={setQ} /><TextField label="Unité (facultatif)" value={u} onChange={setU} placeholder="portions, unités…" /></div>
        <p className="xs muted">Cette quantité ne change ni vos portions, ni vos valeurs, ni l’épicerie. Pour acheter plus, modifiez les portions préparées du repas.</p>
        <button className="btn primary block mt16" data-prep-quantity-save disabled={!q || q <= 0} onClick={async () => { if (await run(() => setPrepQuantity(r.id, q!, u), 'Quantité modifiée')) onClose(); }}>Enregistrer</button>
      </div>
    </Sheet>
  );
}

function AddPrepSheet({ date, onClose }: { date: ISODate; onClose: () => void }) {
  const data = useData();
  const [name, setName] = useState(''); const [q, setQ] = useState<number | undefined>(1); const [unit, setUnit] = useState('portion'); const [d, setD] = useState(date);
  const [min, setMin] = useState<number | undefined>(undefined); const [recipe, setRecipe] = useState(''); const [ins, setIns] = useState(''); const [sto, setSto] = useState(''); const [optional, setOptional] = useState(false);
  const plans = data.nutritionPlans.filter((p) => !p.supersededBy && planPhase(p) !== 'past');
  const lib = libraryRecipes();
  const save = async () => {
    const [kind, a, b] = recipe.split('\u0001');
    if (await run(() => addManualPrep({ name, quantity: q as number, unit, date: d, minutes: min, instructions: ins, storage: sto, optional, ...(kind === 'menu' ? { planRecordId: a, recipeId: b } : kind === 'lib' ? { libraryId: a } : {}) }), 'Préparation ajoutée')) onClose();
  };
  return (
    <Sheet title="Ajouter une préparation" onClose={onClose}>
      <div data-prep-add-sheet>
        <TextField label="Nom" value={name} onChange={setName} placeholder="Ex. : soupe pour les dîners" />
        <div className="grid2 prep-pair"><NumField label="Quantité" value={q} onChange={setQ} /><TextField label="Unité (facultatif)" value={unit} onChange={setUnit} /></div>
        <div className="field"><label>Journée</label><input type="date" data-prep-add-date value={d} onChange={(e: any) => setD(e.target.value)} /></div>
        <details className="mt8">
          <summary className="small bold" data-prep-more>Détails facultatifs</summary>
          <div className="mt12">
            <NumField label="Temps" unit="min" value={min} onChange={setMin} />
            {(plans.some((p) => p.content.recipes.length) || lib.length > 0) && (
              <div className="field"><label>Recette liée</label>
                <select data-prep-recipe value={recipe} onChange={(e: any) => { setRecipe(e.target.value); if (!name.trim() && e.target.value) setName(e.target.selectedOptions[0].textContent || ''); }}>
                  <option value="">Aucune</option>
                  {plans.map((p) => <optgroup key={p.id} label={p.name}>{p.content.recipes.map((r) => <option key={r.id} value={['menu', p.id, r.id].join('\u0001')}>{r.name}</option>)}</optgroup>)}
                  {lib.length > 0 && <optgroup label="Ma bibliothèque">{lib.map((e) => <option key={e.id} value={['lib', e.id].join('\u0001')}>{e.name}</option>)}</optgroup>}
                </select>
              </div>
            )}
            <TextField label="Instructions" multiline value={ins} onChange={setIns} /><TextField label="Conservation" value={sto} onChange={setSto} placeholder="Selon vos habitudes ou l’étiquette" />
            <label className="row small" style={{ gap: 8 }}><input type="checkbox" data-prep-optional checked={optional} onChange={(e: any) => setOptional(e.target.checked)} /> Facultative</label>
          </div>
        </details>
        <div className="mt12" data-prep-grocery-note><Banner><b>Non ajouté à l’épicerie.</b> Si des ingrédients manquent, notez-les de votre côté.</Banner></div>
        <button className="btn primary block mt16" data-prep-add-save disabled={!name.trim() || !q || q <= 0 || !isValidISODate(d)} onClick={save}>Ajouter</button>
      </div>
    </Sheet>
  );
}

function ReviewCard({ r, onDone }: { r: MealPrepRecord; onDone: () => void }) {
  const p = proposalFor(r); const { reasons } = prepStatus(r);
  const [q, setQ] = useState<number | undefined>(p.quantity ?? undefined); const [d, setD] = useState(p.date);
  const first = p.keptLinks.map((l) => l.date).sort()[0];
  return (
    <div className="card tight soft mt12" data-prep-review={p.canUpdate ? 'update' : 'orphan'}>
      <div className="small bold">Le menu a changé</div>
      <ul className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>{reasons.map((x) => <li key={x} data-prep-reason>{x}</li>)}</ul>
      {p.canUpdate ? (
        <>
          <div className="grid2 prep-pair mt12"><NumField label={`Quantité${p.unit ? ` (${p.unit})` : ''}`} value={q} onChange={setQ} />
            <div className="field"><label>Journée</label><input type="date" data-prep-review-date value={d} onChange={(e: any) => { if (e.target.value) setD(e.target.value); }} /></div></div>
          <p className="xs muted">{p.scaled ? 'Quantité proposée selon les nouvelles portions.' : 'Quantité à vérifier : l’application ne l’a pas recalculée.'}{first && first < d ? ` Attention : le premier repas concerné est le ${formatDayShort(first).replace(/\.$/, '')}.` : ''}</p>
          <button className="btn sm primary block mt8" data-prep-update onClick={async () => { if (await run(() => updatePrep(r.id, { quantity: q ?? null, date: d }), 'Préparation mise à jour')) onDone(); }}>Mettre à jour</button>
        </>
      ) : <p className="small muted mt8">Plus aucun repas prévu ne l’utilise.</p>}
      <div className="btn-row mt8">
        <button className="btn sm" data-prep-keep onClick={async () => { if (await run(() => keepPrep(r.id), 'Préparation gardée telle quelle')) onDone(); }}>Garder</button>
        <button className="btn sm" data-prep-drop onClick={async () => { if (await run(() => removePrep(r.id), 'Préparation retirée')) onDone(); }}>Retirer</button>
      </div>
    </div>
  );
}

function DetailSheet({ r, onClose, go: nav }: { r: MealPrepRecord; onClose: () => void; go: (s: PrepSheet | null) => void }) {
  const data = useData(); const today = todayISO();
  const st = prepStatus(r); const plan = livePlan(r.planId);
  const recipe = r.libraryId ? (data.foodLibrary.some((e) => e.id === r.libraryId) ? { libraryId: r.libraryId } : undefined)
    : r.recipeId ? ((r.recipePlanId ? data.nutritionPlans.find((p) => p.id === r.recipePlanId) : plan)?.content.recipes.some((x) => x.id === r.recipeId) ? { planRecordId: r.recipePlanId || plan!.id, recipeId: r.recipeId } : undefined) : undefined;
  const qty = fmtPrepQty(r); const min = minutesText(r);
  return (
    <Sheet title={r.name} onClose={onClose}>
      <div data-prep-sheet={r.id} data-done={!!r.done}>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="chip upcoming">{formatDayShort(r.date)}</span>
          {r.optional && <span className="chip extra">Facultatif</span>}
          {r.done && <span className="chip completed">Terminée</span>}
          {r.origin === 'manual' && <span className="chip upcoming">Ajoutée par vous</span>}
        </div>
        <p className="small mt12">{[qty, min, r.origin === 'import' ? PREP_TYPE_LABELS[r.type] : ''].filter(Boolean).join(' · ')}</p>
        {st.review && <ReviewCard key={r.updatedAt} r={r} onDone={() => undefined} />}
        {st.otherMenu && <div className="mt12"><Banner>Un autre menu s’applique à ces journées. Cette préparation n’apparaît donc pas dans Aujourd’hui.</Banner><div className="btn-row mt8"><button className="btn sm" data-prep-keep onClick={() => run(() => keepPrep(r.id), 'Préparation gardée')}>Garder quand même</button><button className="btn sm" data-prep-drop onClick={() => run(() => removePrep(r.id), 'Préparation retirée')}>Retirer</button></div></div>}
        {r.done && st.reasons.length > 0 && <div className="mt12" data-prep-done-note><Banner>Le menu a changé depuis : {st.reasons.join(' ')} Votre préparation terminée reste telle quelle.</Banner></div>}
        {!st.review && st.late && <p className="xs muted mt8" data-prep-late>À noter : le premier repas concerné est le {formatDayShort(st.late)}, avant cette préparation.</p>}
        {(r.links.length > 0 || !!r.forDates?.length) && (
          <div className="mt12"><div className="small bold">Pour</div>
            {r.links.map((l) => <div key={l.key} className="small mt8" data-prep-link={l.key}>{formatDayShort(l.date)}{l.category ? ` · ${categoryLabel(l.category)}` : ''} · {l.name}</div>)}
            {!r.links.length && <div className="small mt8">{r.forDates!.map(formatDayShort).join(', ')}</div>}
          </div>
        )}
        {r.instructions.length > 0 && <div className="mt12"><div className="small bold">Instructions</div><ol className="small" style={{ margin: '6px 0 0', paddingLeft: 20 }}>{r.instructions.map((x, i) => <li key={i}>{x}</li>)}</ol></div>}
        {r.storage && <div className="mt12" data-prep-storage><div className="small bold">Conservation</div>{STORAGE_LABELS.filter(([k]) => r.storage![k]).map(([k, l]) => <p key={k} className="small mt8"><b>{l} :</b> {r.storage![k]}</p>)}</div>}
        {recipe ? <button className="btn sm block mt12 prep-recipe" data-prep-open-recipe onClick={() => { onClose(); go({ name: 'nutritionRecipe', ...recipe }); }}><Icon name="book" /> Voir la recette{r.recipeName && r.recipeName !== r.name ? ` : ${r.recipeName}` : ''}</button>
          : r.recipeName ? <p className="xs muted mt12">Recette d’origine : {r.recipeName} (plus disponible sur cet appareil).</p> : null}
        <p className="xs muted mt12" data-prep-grocery-note>{r.origin === 'manual' ? 'Non ajouté à l’épicerie. ' : `${GROCERY_NOTE} `}La terminer ne note aucun repas dans votre journal.</p>
        {r.removed ? <button className="btn primary block mt16" data-prep-restore onClick={() => run(() => restorePrep(r.id), 'Préparation rétablie')}>Rétablir</button> : (
          <>
            <button className={`btn block mt16${r.done ? '' : ' primary'}`} data-prep-toggle onClick={async () => { if (await run(() => setPrepDone(r.id, !r.done), r.done ? 'Confirmation annulée' : 'Préparation terminée') && !r.done) onClose(); }}><Icon name="check" /> {r.done ? 'Annuler la confirmation' : 'Marquer comme terminée'}</button>
            {!r.done && r.date < today && <button className="btn sm block mt8" data-prep-today onClick={() => run(() => movePrep(r.id, today), 'Reportée à aujourd’hui')}>Reporter à aujourd’hui</button>}
            {!r.done && (
              <div className="row wrap mt8" style={{ gap: 6 }}>
                <button className="btn sm grow" data-prep-move-open onClick={() => nav({ k: 'move', id: r.id })}><Icon name="calendar" /> Déplacer</button>
                <button className="btn sm grow" data-prep-quantity-open onClick={() => nav({ k: 'quantity', id: r.id })}><Icon name="edit" /> Quantité</button>
                {!st.review && !st.otherMenu && <button className="btn sm grow" data-prep-remove onClick={async () => { if (await run(() => removePrep(r.id))) { onClose(); toastAction('Préparation retirée', [{ label: 'Annuler', run: () => run(() => restorePrep(r.id)) }]); } }}><Icon name="trash" /> Retirer</button>}
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ------------------------------ Ligne d'une préparation ------------------------------ */

/** Journées des repas concernés, en court : « lun. 4 janv., mar. 5 janv. ». */
const forText = (r: MealPrepRecord) => {
  const d = [...new Set(r.links.length ? r.links.filter((l) => !l.gone).map((l) => l.date) : r.forDates || [])].sort();
  return d.length ? `pour ${d.length > 3 ? `${formatDayShort(d[0])} → ${formatDayShort(d[d.length - 1])}` : d.map(formatDayShort).join(', ')}` : '';
};

export function PrepRow({ r }: { r: MealPrepRecord }) {
  const st = prepStatus(r);
  return (
    <div className={`prep-row${r.done ? ' done' : ''}`} data-prep={r.id} data-prep-done={!!r.done} data-prep-optional-row={!!r.optional}>
      <button className={`check-btn${r.done ? ' on' : ''}${r.optional && !r.done ? ' optional' : ''}`} role="checkbox" aria-checked={!!r.done} aria-label={r.done ? `Annuler la confirmation de « ${r.name} »` : `Marquer « ${r.name} » comme terminée`} data-prep-check={r.id} onClick={() => run(() => setPrepDone(r.id, !r.done))}><Icon name="check" size={18} /></button>
      <button className="grow prep-main" data-prep-open={r.id} onClick={() => openPrep(r.id)}>
        <b>{r.name}</b>
        <span className="xs muted">{[fmtPrepQty(r), minutesText(r), forText(r)].filter(Boolean).join(' · ')}</span>
        {(r.optional || st.review) && <span className="row wrap" style={{ gap: 5, marginTop: 4 }}>{r.optional && <span className="chip extra sm">Facultatif</span>}{st.review && <span className="chip pending" data-prep-needs-review>À vérifier</span>}</span>}
      </button>
      <Icon name="chev" size={16} />
    </div>
  );
}

function GroupCard({ g }: { g: PrepGroup }) {
  const n = g.preps.length;
  return (
    <div className="card tight mb12" data-prep-block={g.blockId || 'other'} data-prep-kind={g.kind} data-prep-count={`${g.done}/${n}`} data-prep-minutes={g.time.minutes ?? 'null'}>
      <div className="row between" style={{ gap: 8, alignItems: 'flex-start' }}>
        <div className="grow" style={{ minWidth: 0 }}><div className="bold prep-title">{g.title}</div><div className="xs muted">{fmtMinutes(g.time)} · {g.done}/{n} terminée{g.done > 1 ? 's' : ''}</div></div>
        {g.blockId && g.done < n && <button className="btn sm" data-prep-block-move={g.blockId} aria-label={`Déplacer le bloc « ${g.title} »`} onClick={() => sheetSet?.({ k: 'block', planId: g.planId, blockId: g.blockId!, title: g.title, from: g.date })}><Icon name="calendar" /> Déplacer</button>}
      </div>
      {g.notes && <p className="xs muted mt8">{g.notes}</p>}
      <div className="mt8">{g.preps.map((r) => <PrepRow key={r.id} r={r} />)}</div>
    </div>
  );
}

/* ------------------------------ Planification de la semaine ------------------------------ */

export function PlanningView({ plan, week, onWeek }: { plan?: NutritionPlanRecord; week?: ISODate; onWeek: (d: ISODate) => void }) {
  useData();
  const today = todayISO();
  const monday = week || mondayOf(plan && !plan.supersededBy && planPhase(plan, today) === 'upcoming' && !weekHasPreps(mondayOf(today)) ? plan.startDate : today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const before = datesBefore(monday);
  const shown = [...before, ...days].map((d) => ({ d, groups: groupsOn(d) })).filter((x) => x.groups.length);
  const all = shown.flatMap((x) => x.groups.flatMap((g) => g.preps));
  const review = all.filter((r) => prepStatus(r).review).length;
  const other = otherMenuPreps().filter((r) => r.date <= days[6] && r.date >= addDays(monday, -7)); const removed = removedPreps(monday, days[6]);
  const addDate = days.includes(today) ? today : monday;
  return (
    <div data-planning={monday}>
      <div className="datebar mb12">
        <button className="icon-btn" aria-label="Semaine précédente" onClick={() => onWeek(addDays(monday, -7))}><Icon name="back" /></button>
        <div className="center grow"><div className="bold small">{formatShort(monday)} → {formatShort(days[6])}</div><div className="xs muted">{days.includes(today) ? 'Cette semaine' : <button className="xs bold" style={{ color: 'var(--sage-d)' }} data-planning-today onClick={() => onWeek(mondayOf(today))}>Revenir à cette semaine</button>}</div></div>
        <button className="icon-btn" aria-label="Semaine suivante" onClick={() => onWeek(addDays(monday, 7))}><Icon name="chev" /></button>
      </div>
      {review > 0 && <div className="mb12" data-planning-review={review}><Banner>Le menu a changé : {review} préparation{review > 1 ? 's' : ''} à vérifier. Rien n’a été modifié.</Banner></div>}
      {!shown.length && <div className="card" data-planning-empty><p className="small muted">Aucune préparation prévue cette semaine. {plan && !plan.content.mealPrep ? 'Ce menu n’en contient pas : votre coach IA peut en proposer avec le prochain menu.' : 'Vous pouvez en ajouter une quand vous le souhaitez.'}</p></div>}
      {shown.map(({ d, groups }) => (
        <div key={d} className="section day-card" data-planning-day={d}>
          <div className="section-title"><h3>{formatDayShort(d)}{d === today ? ' · aujourd’hui' : d < monday ? ' · avant la semaine' : ''}</h3></div>
          {groups.map((g) => <GroupCard key={g.key} g={g} />)}
        </div>
      ))}
      <button className="btn block mt12" data-prep-add onClick={() => sheetSet?.({ k: 'add', date: addDate })}><Icon name="plus" /> Ajouter une préparation</button>
      {other.length > 0 && <div className="section" data-planning-other={other.length}><div className="section-title"><h3>Remplacées par un autre menu</h3></div><p className="xs muted mb8">Leurs journées relèvent d’un autre menu : elles ne sont pas affichées dans Aujourd’hui.</p><div className="card tight">{other.map((r) => <PrepRow key={r.id} r={r} />)}</div></div>}
      {removed.length > 0 && <div className="section" data-planning-removed={removed.length}><div className="section-title"><h3>Retirées ({removed.length})</h3></div><div className="card tight">{removed.map((r) => <button key={r.id} className="list-item" data-prep-removed={r.id} onClick={() => openPrep(r.id)}><span className="grow small">{r.name}<span className="xs muted"> · {formatDayShort(r.date)}</span></span><Icon name="chev" size={14} /></button>)}</div></div>}
      <p className="xs muted mt12">{GROCERY_NOTE} Une préparation terminée n’est pas un repas consommé.</p>
    </div>
  );
}
const weekHasPreps = (monday: ISODate) => Array.from({ length: 7 }, (_, i) => addDays(monday, i)).some((d) => prepsOn(d).length > 0);

/* ------------------------------ Aujourd'hui ------------------------------ */

/** Carte du jour (MP-03) : seulement si une préparation est prévue aujourd'hui. */
export function TodayPrepCard({ today }: { today: ISODate }) {
  useData();
  const groups = groupsOn(today); const preps = groups.flatMap((g) => g.preps);
  if (!preps.length) return null;
  const done = preps.filter((r) => r.done).length;
  const times = groups.map((g) => g.time); const known = times.filter((t) => t.minutes !== null);
  const left = preps.filter((r) => !r.done);
  const total = { minutes: known.length ? known.reduce((a, t) => a + t.minutes!, 0) : null, unknown: times.reduce((a, t) => a + t.unknown, 0) };
  const rest = prepTime(left.map((r) => ({ ...r, block: undefined })));
  const time = !done ? fmtMinutes(total) : left.length ? (rest.minutes === null ? '' : `reste ${fmtMinutes({ ...rest, minutes: total.minutes === null ? rest.minutes : Math.min(rest.minutes, total.minutes) })}`) : '';
  return (
    <div className="section tsec" data-today-section="mealprep">
      <div className="section-title"><h3>Préparations culinaires</h3></div>
      <div className="card tight" data-today-preps={`${done}/${preps.length}`}>
        <div className="small"><b>{done} préparation{done > 1 ? 's' : ''} terminée{done > 1 ? 's' : ''} sur {preps.length}</b>{time ? <span className="muted"> · {time}</span> : null}</div>
        <div className="mt8">{preps.map((r) => <PrepRow key={r.id} r={r} />)}</div>
        <button className="btn sm block mt12" data-today-planning onClick={() => openNutrition('menus', { menuView: 'planning' })}>Voir ma planification</button>
      </div>
    </div>
  );
}

/** Confirmation avant de supprimer un menu (MP-A5) : conséquences détaillées. */
export function planDeleteText(plan: NutritionPlanRecord, preps: MealPrepRecord[], previous?: NutritionPlanRecord): string {
  const mine = plan.supersededBy ? [] : preps.filter((r) => r.origin === 'import' && r.planId === plan.planId && !r.removed);
  const done = mine.filter((r) => r.done).length, todo = mine.length - done, manual = preps.filter((r) => r.origin === 'manual' && !r.removed).length;
  const s = (n: number) => (n > 1 ? 's' : '');
  const parts: string[] = [];
  if (todo) parts.push(`${todo} préparation${s(todo)} à faire ${todo > 1 ? 'seront supprimées' : 'sera supprimée'}`);
  if (done) parts.push(`${done} préparation${s(done)} terminée${s(done)} ${done > 1 ? 'seront conservées' : 'sera conservée'} dans Planification`);
  if (manual) parts.push('vos préparations ajoutées manuellement sont conservées');
  if (previous && previous.content.mealPrep && !plan.supersededBy) parts.push('la version précédente du menu, remise en vigueur, retrouvera les siennes');
  return parts.length ? ` Préparations culinaires : ${parts.join(' ; ')}.` : '';
}
