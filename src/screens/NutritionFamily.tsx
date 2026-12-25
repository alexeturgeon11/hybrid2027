/**
 * Organisation familiale (V1.2.4) — Nutrition › Menus : pastilles Recettes et Épicerie, préparation familiale et restants
 * dans la fiche d'un repas, écran de recette avec rendement ajustable.
 * Principe : réduire la charge mentale. Rien n'est obligatoire pour les autres membres du foyer ; ma portion et mes valeurs
 * ne changent jamais quand les portions familiales changent ; une incohérence est signalée, jamais bloquante.
 */
import { useEffect, useState } from 'react';
import { groceryPdf, groceryPdfName } from '../logic/pdf';
import { inClaudePreview, prepareFileSave, saveFile } from '../logic/fileSave';
import { createPortal } from 'react-dom';
import { Banner, Icon, TopBar, toast, useData } from '../ui/kit';
import { back, go } from '../nav';
import { formatDayShort, todayISO } from '../logic/dates';
import { copyText } from '../logic/export';
import type { GroceryLine, GroceryList, NutritionPlanRecord, PlannedMealRecord } from '../types';
import { GROCERY_CATEGORIES, GROCERY_CATEGORY_LABELS, NUTRITION_SOURCE_LABELS } from '../types';
import { activeDatesOf, categoryLabel, fmtServings, fmtValue, mealsOfPlan } from '../logic/nutrition';
import {
  RecipeView, leftoverCandidates, libraryRecipes, menuRecipeView, preparationOf, recipeFromLibrary, replaceMealRecipe, scaledQuantity,
  setHouseholdServings, setLeftoverSource, setPreparedServings, wholeRecipeValues,
} from '../logic/family';
import { displayQty, unitFamily, computeGrocery, generateGrocery, groceryText, isStale, refreshGrocery, toggleGrocery, walmartParts, WALMART_MAX, type WalmartPart } from '../logic/grocery';
import { MacroGrid, MealRow, RecipeLibraryLink, openAdd, recipeKinds, valuesToTotals } from './Nutrition';

/* ------------------------------ Petits composants ------------------------------ */

/**
 * Pastille de recette ou de repas (grille de 2) : même modèle dans Recettes, Remplacer et Interchanger.
 * Toute la pastille est le bouton ; `kinds` = petites icônes repas / collation, facultatives.
 */
export function RecipeTile({ name, meta, kinds = [], onClick, ...attrs }: { name: string; meta: any; kinds?: string[]; onClick: () => void; [data: `data-${string}`]: any }) {
  return (
    <button className="recipe-tile" onClick={onClick} {...attrs}>
      {kinds.length > 0 && (
        <span className="recipe-kinds" data-recipe-kinds={kinds.join(' ')}>
          {kinds.map((k) => <span key={k} title={k === 'meal' ? 'Repas' : 'Collation'} aria-label={k === 'meal' ? 'Repas' : 'Collation'}><Icon name={k === 'meal' ? 'meal' : 'apple'} /></span>)}
        </span>
      )}
      <b className="recipe-name">{name}</b>
      <span className="recipe-meta xs muted">{meta}</span>
    </button>
  );
}
const portionsText = (n: number) => `${fmtServings(n)} portion${n > 1 ? 's' : ''}`;
const kcalPerPortion = (k: any) => `${fmtValue(typeof k === 'number' ? Math.round(k) : k, 'kcal')} / portion`;

/** Compteur de portions familiales (pas de ½), enregistré à chaque toucher. */
function Count({ value, onChange, label, step = 0.5, min = 0, attr }: { value: number; onChange: (n: number) => void; label: string; step?: number; min?: number; attr: string }) {
  const set = (n: number) => onChange(Math.max(min, Math.round(n * 100) / 100));
  return (
    <div className="row between" style={{ gap: 8, padding: '6px 0' }} {...{ [attr]: value }}>
      <span className="small grow">{label}</span>
      <span className="row" style={{ gap: 6 }}>
        <button className="btn sm" aria-label={`${label} : moins`} onClick={() => set(value - step)} disabled={value - step < min}>−</button>
        <b className="num" style={{ minWidth: 34, textAlign: 'center' }}>{fmtServings(value)}</b>
        <button className="btn sm" aria-label={`${label} : plus`} onClick={() => set(value + step)}>+</button>
      </span>
    </div>
  );
}

const run = async (f: () => Promise<unknown>, msg?: string) => { try { await f(); if (msg) toast(msg); } catch (e: any) { toast(e.message); } };
/** Quantité d'ingrédient lisible : mêmes arrondis que l'épicerie pour g et ml ; fractions simples sinon. */
const fmtQ = (q: number | null, unit?: string) => {
  if (q === null) return null;
  const u = unitFamily(unit, true);
  if (u.family === 'mass' || u.family === 'volume') return displayQty(q * u.factor, u.family, u.base);
  if (u.family === 'other') return displayQty(q, 'other', unit || '');
  return `${fmtServings(Math.round(q * 4) / 4 || Math.round(q * 100) / 100)}${unit ? ` ${unit}` : ''}`;
};

/* ------------------------------ Fiche d'un repas : préparation familiale et restants ------------------------------ */

export function FamilyPrepCard({ m, plan }: { m: PlannedMealRecord; plan?: NutritionPlanRecord }) {
  useData();
  const [choose, setChoose] = useState(false);
  const p = preparationOf(m, plan);
  if (p.kind === 'simple' && !m.leftoverFrom) return null;
  const cands = leftoverCandidates(m, plan);
  const mine = m.personalServings ?? 1;
  return (
    <div className="card tight mt12" data-family-prep={p.kind} data-prepared={p.prepared} data-served={p.served} data-reserved={p.reserved ?? ''}>
      <div className="small bold">{p.kind === 'leftover' ? 'Restants' : 'Préparation familiale'}</div>
      {p.kind === 'leftover' && p.source ? (
        <p className="small mt8" data-leftover-source={p.source.id}>Utilise les restants de « {p.source.name} » ({formatDayShort(p.source.date)} · {categoryLabel(p.source.category)}). Rien à racheter : les ingrédients sont comptés une seule fois, dans ce repas d’origine.</p>
      ) : (
        <>
          <Count label={`Portions préparées${p.recipe ? ` (recette : ${fmtServings(p.recipe.servings)})` : ''}`} value={p.prepared} step={1} min={1} attr="data-count-prepared" onChange={(n) => run(() => setPreparedServings(m.id, n))} />
          <Count label="Portions servies à ce repas" value={p.served} attr="data-count-served" onChange={(n) => run(() => setHouseholdServings(m.id, { served: n }))} />
          <Count label="Portions réservées (restants)" value={p.reserved ?? 0} attr="data-count-reserved" onChange={(n) => run(() => setHouseholdServings(m.id, { reserved: n }))} />
          {p.preparedExplicit && <button className="xs bold" style={{ color: 'var(--sage-d)' }} data-prepared-auto onClick={() => run(() => setPreparedServings(m.id, undefined))}>Revenir au calcul automatique (servies + réservées)</button>}
          {p.uses.length > 0 && <p className="xs muted mt8" data-leftover-uses={p.uses.length}>Restants prévus : {p.uses.map((u) => `${categoryLabel(u.category)} du ${formatDayShort(u.date)} (${fmtServings(u.household?.servingsServed ?? u.personalServings ?? 1)})`).join(', ')}.</p>}
        </>
      )}
      {p.warnings.map((w, i) => <div key={i} className="mt8" data-family-warning><Banner kind="warn">{w}</Banner></div>)}
      <p className="xs muted mt8" data-personal-unchanged>Ma portion : {fmtServings(mine)}. Mes valeurs ne changent pas avec les portions de la famille.</p>
      <div className="row wrap mt8" style={{ gap: 6 }}>
        {p.kind === 'leftover' || m.leftoverFrom
          ? <button className="btn sm" data-leftover-detach onClick={() => run(() => setLeftoverSource(m.id, null), 'Repas préparé (sans restants)')}><Icon name="edit" /> Préparer plutôt ce repas</button>
          : null}
        {cands.length > 0 && <button className="btn sm" data-leftover-choose-open onClick={() => setChoose(!choose)}><Icon name="history" /> {m.leftoverFrom ? 'Autres restants' : 'Utiliser des restants'}</button>}
      </div>
      {choose && (
        <div className="mt8" data-leftover-choices>
          {cands.map((c) => (
            <button key={c.id} className="list-item" data-leftover-choose={c.id} onClick={() => run(async () => { await setLeftoverSource(m.id, c.id); setChoose(false); }, 'Restants associés')}>
              <span className="grow"><b>{c.name}</b><div className="xs muted">{formatDayShort(c.date)} · {categoryLabel(c.category)}</div></span><Icon name="chev" size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Remplacer un repas prévu par une recette du menu ou de ma bibliothèque. */
export function ReplaceEditor({ m, plan, onDone }: { m: PlannedMealRecord; plan?: NutritionPlanRecord; onDone: () => void }) {
  useData();
  const menu = (plan?.content.recipes || []).filter((r) => r.id !== m.recipeId);
  const lib = libraryRecipes().filter((e) => e.id !== m.libraryRecipe?.entryId);
  const pick = (by: { recipeId?: string; libraryId?: string }) => run(async () => { await replaceMealRecipe(m.id, by); onDone(); }, 'Repas remplacé');
  return (
    <div className="mt12" data-replace-editor>
      <div className="small bold mb8">Remplacer par…</div>
      {menu.length > 0 && <div className="xs muted bold mb8">Recettes du menu</div>}
      {menu.length > 0 && <div className="recipe-grid">{menu.map((r) => <RecipeTile key={r.id} data-replace-with={`menu:${r.id}`} name={r.name} onClick={() => pick({ recipeId: r.id })} meta={<><span>{portionsText(r.servings)}</span><span>{kcalPerPortion(r.perServing.kcal)}</span></>} />)}</div>}
      {lib.length > 0 && <div className="xs muted bold mb8 mt12">Ma bibliothèque</div>}
      {lib.length > 0 && <div className="recipe-grid">{lib.map((e) => <RecipeTile key={e.id} data-replace-with={`lib:${e.id}`} name={e.name} onClick={() => pick({ libraryId: e.id })} meta={<><span>{portionsText(e.recipe!.servings)}</span><span>{kcalPerPortion(e.values.kcal)}</span></>} />)}</div>}
      {!menu.length && !lib.length && <p className="small muted">Aucune autre recette disponible.</p>}
      <p className="xs muted mt8">Ma portion est conservée ; les valeurs prévues deviennent celles de la nouvelle recette.</p>
      <button className="btn sm mt12" onClick={onDone}>Annuler</button>
    </div>
  );
}

/* ------------------------------ Pastille Recettes ------------------------------ */

/** Recherche et catégorie des recettes de ma bibliothèque : conservées en revenant d'une recette (pas de stockage). */
const libRecipeFilter = { q: '', cat: '' };
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe');

export function RecipesView({ plan }: { plan: NutritionPlanRecord }) {
  useData();
  const meals = mealsOfPlan(plan.id);
  const all = libraryRecipes();
  const [q, setQ0] = useState(libRecipeFilter.q); const [cat, setCat0] = useState(libRecipeFilter.cat);
  const setQ = (v: string) => { libRecipeFilter.q = v; setQ0(v); }; const setCat = (v: string) => { libRecipeFilter.cat = v === cat ? '' : v; setCat0(libRecipeFilter.cat); };
  const cats = [...all.reduce((m, e) => (e.category ? m.set(e.category, (m.get(e.category) || 0) + 1) : m), new Map<string, number>())].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const tools = all.length > 8;
  const lib = !tools ? all : all.filter((e) => (!cat || e.category === cat) && (!q.trim() || fold(`${e.name} ${e.category || ''} ${(e.recipe?.ingredients || []).map((g) => g.name).join(' ')}`).includes(fold(q.trim()))));
  return (
    <div data-recipes-view={plan.id}>
      <p className="xs muted mb8">Menu : <b>{plan.name}</b> ({formatDayShort(plan.startDate)} → {formatDayShort(plan.endDate)})</p>
      <div className="section" data-recipes style={{ marginTop: 0 }}>
        <div className="section-title"><h3>Recettes du menu ({plan.content.recipes.length})</h3></div>
        {plan.content.recipes.length ? (
          <div className="recipe-grid">
            {plan.content.recipes.map((r) => {
              const v = menuRecipeView(plan, r.id)!;
              const uses = meals.filter((m) => m.recipeId === r.id);
              const kinds = recipeKinds(uses.map((m) => m.category));
              const time = [r.prepMin, r.cookMin].some((x) => typeof x === 'number') ? `${(r.prepMin || 0) + (r.cookMin || 0)} min` : null;
              const left = uses.filter((m) => m.leftoverFrom).length;
              return (
                <RecipeTile key={r.id} data-recipe={r.id} name={r.name} kinds={kinds} onClick={() => go({ name: 'nutritionRecipe', planRecordId: plan.id, recipeId: r.id })} meta={<>
                    {time && <span>{time}</span>}
                    <span>{portionsText(r.servings)}</span>
                    <span>{fmtValue(r.perServing.kcal, 'kcal')} / portion</span>
                    {(uses.length > 0 || left > 0 || v.freezer) && <span data-recipe-badges>{[uses.length ? `${uses.length} repas` : '', left ? `${left} en restants` : '', v.freezer ? 'se congèle' : ''].filter(Boolean).join(' · ')}</span>}
                  </>} />
              );
            })}
          </div>
        ) : <div className="card tight"><p className="small muted">Ce menu ne contient pas de recette.</p></div>}
      </div>
      <div className="section" data-library-recipes={lib.length}>
        <div className="section-title"><h3>Ma bibliothèque ({lib.length === all.length ? all.length : `${lib.length} sur ${all.length}`})</h3></div>
        {tools && (
          <div className="mb8" data-lib-recipe-tools>
            <input type="search" data-lib-recipe-search placeholder="Rechercher une recette ou un ingrédient…" value={q} onChange={(e: any) => setQ(e.target.value)} />
            {cats.length > 1 && <div className="chip-filter mt8" role="tablist" aria-label="Catégorie">{cats.map((c) => <button key={c} role="tab" aria-selected={cat === c} className={`toggle-chip${cat === c ? ' on' : ''}`} data-lib-recipe-cat={c} onClick={() => setCat(c)}>{c}</button>)}</div>}
          </div>
        )}
        {lib.length ? (
          <div className="recipe-grid">
            {lib.map((e) => (
              <RecipeTile key={e.id} data-lib-recipe={e.id} name={e.name} onClick={() => go({ name: 'nutritionRecipe', planRecordId: plan.id, libraryId: e.id })}
                meta={<><span>{portionsText(e.recipe!.servings)}</span><span>{kcalPerPortion(e.values.kcal)}</span>{e.recipe!.freezer && <span>se congèle</span>}</>} />
            ))}
          </div>
        ) : all.length ? <div className="card tight" data-lib-recipe-none><p className="small muted">Aucune recette ne correspond.</p></div> : <div className="card tight"><p className="small muted">Les recettes de votre bibliothèque apparaîtront ici. Depuis une recette du menu : « Ajouter à ma bibliothèque ».</p></div>}
      </div>
    </div>
  );
}

/* ------------------------------ Écran d'une recette (menu ou bibliothèque) ------------------------------ */

export function RecipeScreen({ planRecordId, recipeId, libraryId, mealId }: { planRecordId?: string; recipeId?: string; libraryId?: string; mealId?: string }) {
  const data = useData();
  const plan = planRecordId ? data.nutritionPlans.find((p) => p.id === planRecordId) : undefined;
  const meal = mealId ? data.nutritionMeals.find((m) => m.id === mealId) : undefined;
  const entry = libraryId ? data.foodLibrary.find((e) => e.id === libraryId) : undefined;
  const r: RecipeView | undefined = recipeId && plan ? menuRecipeView(plan, recipeId) : entry ? recipeFromLibrary(entry) : undefined;
  const prep = meal ? preparationOf(meal, plan) : undefined;
  const [n, setN] = useState<number>(prep && prep.kind !== 'leftover' ? prep.prepared : r?.servings ?? 1);
  if (!r) return <div className="screen full"><TopBar title="Recette" onBack={back} /><Banner kind="warn">Recette introuvable.</Banner></div>;
  const uses = plan ? mealsOfPlan(plan.id).filter((m) => (r.origin === 'menu' ? m.recipeId === r.id : m.libraryRecipe?.entryId === r.id)) : [];
  const whole = wholeRecipeValues(r, n);
  const menuRecipe = r.origin === 'menu' && plan ? plan.content.recipes.find((x) => x.id === r.id) : undefined;
  const addDate = plan ? (activeDatesOf(plan).includes(todayISO()) ? todayISO() : activeDatesOf(plan)[0]) : undefined;
  return (
    <div className="screen full" data-recipe-screen={r.id} data-recipe-origin={r.origin} data-recipe-yield={n}>
      <TopBar title="Recette" onBack={back} />
      <h1 style={{ fontSize: 24 }}>{r.name}</h1>
      {r.description && <p className="muted mt8">{r.description}</p>}
      {meal && <p className="xs muted mt8" data-recipe-for-meal={meal.id}>Pour « {meal.name} », {formatDayShort(meal.date)} · {categoryLabel(meal.category)}{prep?.kind === 'leftover' ? ' (restants : rien à préparer)' : ''}.</p>}
      <div className="card tight mt12">
        <div className="grid3">
          <div className="stat"><div className="v" data-recipe-servings={n}>{fmtServings(n)}</div><div className="l">portions préparées</div></div>
          <div className="stat"><div className="v">{typeof r.prepMin === 'number' ? r.prepMin : '—'}<small>min</small></div><div className="l">préparation</div></div>
          <div className="stat"><div className="v">{typeof r.cookMin === 'number' ? r.cookMin : '—'}<small>min</small></div><div className="l">cuisson</div></div>
        </div>
        <div className="row between mt12" style={{ gap: 8 }} data-yield-editor>
          <span className="small grow">Portions à préparer <span className="xs muted">(recette : {fmtServings(r.servings)})</span></span>
          <span className="row" style={{ gap: 6 }}>
            <button className="btn sm" aria-label="Une portion de moins" disabled={n <= 1} onClick={() => setN(Math.max(1, n - 1))}>−</button>
            <b className="num" style={{ minWidth: 30, textAlign: 'center' }}>{fmtServings(n)}</b>
            <button className="btn sm" aria-label="Une portion de plus" onClick={() => setN(n + 1)}>+</button>
          </span>
        </div>
        {n !== r.servings && <button className="xs bold mt8" style={{ color: 'var(--sage-d)' }} data-yield-reset onClick={() => setN(r.servings)}>Revenir au rendement de la recette ({fmtServings(r.servings)})</button>}
        {meal && prep?.kind !== 'leftover' && n !== prep?.prepared && <button className="btn sm primary block mt12" data-save-yield onClick={() => run(() => setPreparedServings(meal.id, n), 'Portions préparées enregistrées')}>Enregistrer {fmtServings(n)} portions pour ce repas</button>}
        {r.totalQuantity && <p className="xs muted mt8">Quantité totale (recette d’origine) : {r.totalQuantity.amount} {r.totalQuantity.unit}</p>}
      </div>
      <div className="section"><div className="section-title"><h3>Ingrédients ({r.ingredients.length})</h3></div>
        <div className="card tight" data-recipe-ingredients>
          {r.ingredients.map((g, i) => { const q = fmtQ(scaledQuantity(g.quantity, r.servings, n), g.unit); return <p key={i} className="small" style={{ padding: '3px 0' }} data-recipe-ingredient={g.name} data-qty={scaledQuantity(g.quantity, r.servings, n) ?? 'null'}>• {q ? <b>{q} </b> : null}{g.name}{g.note ? <span className="muted"> ({g.note})</span> : null}{!q && <span className="muted xs"> — quantité non précisée</span>}</p>; })}
          {!r.ingredients.length && <p className="small muted">Non précisés.</p>}
          {n !== r.servings && r.ingredients.length > 0 && <p className="xs muted mt8">Quantités recalculées pour {fmtServings(n)} portions.</p>}
        </div>
      </div>
      <div className="section"><div className="section-title"><h3>Préparation</h3></div>
        <div className="card tight">{r.instructions.length ? <ol className="small" style={{ paddingLeft: 18, margin: 0 }}>{r.instructions.map((s, i) => <li key={i} style={{ padding: '3px 0' }}>{s}</li>)}</ol> : <p className="small muted">Non précisée.</p>}</div>
      </div>
      <div className="section"><div className="section-title"><h3>Valeurs nutritionnelles</h3></div>
        <div className="card tight" data-recipe-per-serving>
          <div className="small bold mb8">Par portion</div>
          <MacroGrid totals={valuesToTotals(r.perServing)} word={{}} />
          <p className="xs muted mt8">{NUTRITION_SOURCE_LABELS[r.perServing.source]} · valeurs estimées.{meal ? ` Ma portion prévue : ${fmtServings(meal.personalServings ?? 1)}.` : ''}</p>
        </div>
        <div className="card tight mt12" data-recipe-whole={whole.kcal ?? 'null'}>
          <div className="small bold mb8">Recette complète ({fmtServings(n)} portion{n > 1 ? 's' : ''})</div>
          <MacroGrid totals={valuesToTotals(whole)} word={{}} />
          <p className="xs muted mt8">Pour toute la famille : ce total n’est jamais compté dans mes apports.</p>
        </div>
        {r.total && n === r.servings && <p className="xs muted mt8" data-recipe-total>Recette entière (coach) : {fmtValue(r.total.kcal, 'kcal')} · P {fmtValue(r.total.proteinG, 'g')} · G {fmtValue(r.total.carbsG, 'g')} · L {fmtValue(r.total.fatG, 'g')}</p>}
      </div>
      <div className="section"><div className="section-title"><h3>Conservation et congélation</h3></div>
        <div className="card tight small" data-recipe-storage>
          <p>{r.storage || <span className="muted">Conservation non précisée.</span>}</p>
          <p className="mt8" data-recipe-freezer={r.freezer === undefined ? 'unknown' : r.freezer ? 'yes' : 'no'}>Congélation : {r.freezer === undefined ? <span className="muted">non précisée</span> : r.freezer ? <b>oui</b> : 'non'}{r.freezerNote ? ` — ${r.freezerNote}` : ''}</p>
        </div>
      </div>
      {menuRecipe && plan && <RecipeLibraryLink plan={plan} r={menuRecipe} />}
      {r.origin === 'library' && entry && <button className="btn sm block ghost mt12" data-open-lib-entry onClick={() => go({ name: 'libraryEntry', id: entry.id })}><Icon name="book" /> Fiche dans ma bibliothèque ›</button>}
      {r.origin === 'library' && plan && addDate && !plan.supersededBy && <button className="btn sm block mt12" data-plan-lib-recipe onClick={() => { back(); setTimeout(() => openAdd(plan.id, addDate, r.id), 50); }}><Icon name="plus" /> Ajouter au menu « {plan.name} »</button>}
      {plan && (
        <div className="section"><div className="section-title"><h3>Repas prévus avec cette recette ({uses.length})</h3></div>
          <div className="card tight">{uses.length ? uses.map((m) => <MealRow key={m.id} m={m} plan={plan} showDay />) : <p className="small muted">Aucun repas ne l’utilise actuellement.</p>}</div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Pastille Épicerie ------------------------------ */

/**
 * Copie pour Walmart en parties de 15 aliments. Les parties déjà copiées sont retenues sur l'appareil (préférence, hors base et
 * sauvegarde) : iOS peut recharger l'app pendant le passage dans Walmart, et cocher un aliment entre deux parties n'en fait perdre aucun.
 */
const WALMART_KEY = 'h27-walmart';
function WalmartCopy({ id, g }: { id: string; g: GroceryList }) {
  const [sent, setSent] = useState<WalmartPart[]>(() => { try { const s = JSON.parse(localStorage.getItem(WALMART_KEY) || ''); return s.id === id && Array.isArray(s.sent) ? s.sent : []; } catch { return []; } });
  const save = (next: WalmartPart[]) => { setSent(next); try { localStorage.setItem(WALMART_KEY, JSON.stringify({ id, sent: next })); } catch { /* copie possible sans mémoire */ } };
  const w = walmartParts(g, sent.flatMap((p) => p.keys));
  const over = sent.length > 0 && !w.parts.length;
  const all = sent.length + w.parts.length, n = sent.length + 1;
  const copy = async (p: WalmartPart, no: number, of: number, done: () => void) => {
    if (!await copyText(p.text)) { toast('Copie impossible ici : réessayez'); return; }
    done(); toast(`${of > 1 ? `Partie ${no} de ${of} : ` : ''}${p.count} aliment${p.count > 1 ? 's' : ''} copié${p.count > 1 ? 's' : ''}`);
  };
  const last = sent[sent.length - 1];
  return (
    <div data-walmart-sent={sent.length} data-walmart-parts={all}>
      <button className="btn block mt8" data-grocery-walmart={w.total} disabled={!w.total} onClick={() => {
        const from = over ? [] : sent; const parts = over ? walmartParts(g).parts : w.parts;
        void copy(parts[0], from.length + 1, from.length + parts.length, () => save([...from, parts[0]]));
      }}><Icon name="copy" /> {over && w.total ? 'Recommencer la copie Walmart' : `Copier pour Walmart${all > 1 && w.total ? ` · ${n} de ${all}` : ''}`}</button>
      <p className="xs muted mt8" data-grocery-walmart-note>{!w.total ? 'Tout est coché : rien à copier pour Walmart.'
        : over ? `${sent.length > 1 ? `Les ${sent.length} parties sont copiées.` : 'La liste est copiée.'} Vérifiez les produits et les quantités dans Walmart.`
          : all > 1 ? `Walmart garde ${WALMART_MAX} aliments à la fois : la liste est en ${all} parties. Collez chaque partie dans « Add grocery items fast », ajoutez-la au panier, puis revenez copier la suivante.`
            : 'Seulement ce qui n’est pas coché, sans les quantités. Collez dans « Add grocery items fast », dans votre panier Walmart, puis vérifiez les produits et les quantités.'}</p>
      {last && w.total > 0 && (
        <p className="row wrap" style={{ gap: 16 }}>
          <button className="small bold" style={{ color: 'var(--sage-d)', minHeight: 36 }} data-walmart-again onClick={() => void copy(last, sent.length, all, () => {})}>{all > 1 ? `Recopier la partie ${sent.length}` : 'Recopier'}</button>
          {!over && <button className="small bold" style={{ color: 'var(--sage-d)', minHeight: 36 }} data-walmart-reset onClick={() => save([])}>Reprendre au début</button>}
        </p>
      )}
    </div>
  );
}

export function GroceryView({ plan }: { plan: NutritionPlanRecord }) {
  useData();
  useEffect(() => { prepareFileSave(); }, []);
  const [pdfBusy, setPdfBusy] = useState(false);
  const g = plan.grocery;
  const stale = g ? isStale(plan) : false;
  if (!g) {
    const c = computeGrocery(plan);
    return (
      <div data-grocery-empty={plan.id}>
        <p className="xs muted mb8">Menu : <b>{plan.name}</b> ({formatDayShort(plan.startDate)} → {formatDayShort(plan.endDate)})</p>
        <div className="card">
          <div className="bold">Liste d’épicerie</div>
          <p className="small muted mt8">Créée à partir de tous les repas et collations du menu, selon les portions préparées pour la famille. Les restants ne sont comptés qu’une fois. Vous cochez ce que vous avez déjà ou ce que vous avez acheté : aucun inventaire à tenir.</p>
          <p className="small mt8" data-grocery-preview={c.lines.length}>{c.lines.length} ingrédient{c.lines.length > 1 ? 's' : ''} à prévoir{c.leftoverMeals ? ` · ${c.leftoverMeals} repas couverts par des restants` : ''}.</p>
          <button className="btn primary block mt12" data-grocery-generate onClick={() => run(() => generateGrocery(plan.id), 'Liste d’épicerie créée')}><Icon name="list" /> Créer la liste d’épicerie</button>
        </div>
      </div>
    );
  }
  const done = g.lines.filter((l) => l.checked).length;
  const text = groceryText(plan, g);
  return (
    <div data-grocery={plan.id} data-grocery-lines={g.lines.length} data-grocery-checked={done} data-grocery-stale={stale ? 'yes' : 'no'}>
      <p className="xs muted mb8">Menu : <b>{plan.name}</b> · liste du {new Date(g.refreshedAt || g.generatedAt).toLocaleString('fr-CA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
      {stale && (
        <div className="mb12" data-grocery-stale-banner>
          <Banner kind="warn">Le menu a changé depuis la création de cette liste : elle est peut-être désuète. Elle reste telle quelle jusqu’à ce que vous l’actualisiez.
            <button className="btn sm mt8" data-grocery-refresh onClick={() => run(async () => { const r = await refreshGrocery(plan.id); toast(`Liste actualisée : ${r.added} ajout${r.added > 1 ? 's' : ''}, ${r.changed} modifié${r.changed > 1 ? 's' : ''}, ${r.removed} retiré${r.removed > 1 ? 's' : ''}`); })}><Icon name="history" /> Actualiser la liste</button>
          </Banner>
        </div>
      )}
      <div className="card tight row between" style={{ gap: 8 }}>
        <span className="small"><b>{done}</b> / {g.lines.length} coché{done > 1 ? 's' : ''}</span>
        <span className="row" style={{ gap: 6 }}>
          <button className="btn sm" data-grocery-copy onClick={() => run(async () => { await navigator.clipboard.writeText(text); }, 'Liste copiée')}><Icon name="copy" /> Copier</button>
          <button className="btn sm" data-grocery-pdf disabled={pdfBusy} onClick={async () => {
            setPdfBusy(true);
            try {
              const bytes = groceryPdf(plan, plan.grocery!);
              const r = await saveFile(bytes, groceryPdfName(plan), 'application/pdf', `Épicerie — ${plan.name}`);
              if (r === 'saved' || r === 'downloaded') toast('PDF de la liste prêt');
              else if (r === 'shared') toast('PDF partagé');
            } catch (e: any) { toast(`PDF impossible ici : ${e.message} Utilisez « Copier ».`); }
            setPdfBusy(false);
          }}><Icon name="download" /> PDF</button>
        </span>
      </div>
      <WalmartCopy key={`${plan.id}|${g.generatedAt}`} id={`${plan.id}|${g.generatedAt}`} g={g} />
      {!inClaudePreview() && <p className="xs muted mt8" style={{ textAlign: 'right' }}><button className="small bold" style={{ color: 'var(--sage-d)', minHeight: 36 }} data-grocery-print-btn onClick={() => { try { window.print(); } catch { toast('Impression indisponible ici : utilisez « PDF » ou « Copier ».'); } }}>Imprimer avec le navigateur</button></p>}
      {g.removedOnRefresh?.length ? <p className="xs muted mt8" data-grocery-removed>Retirés à la dernière actualisation : {g.removedOnRefresh.join(', ')}.</p> : null}
      {GROCERY_CATEGORIES.map((c) => {
        const ls = g.lines.filter((l) => l.category === c);
        if (!ls.length) return null;
        return (
          <div key={c} className="section" data-grocery-category={c}>
            <div className="section-title"><h3>{GROCERY_CATEGORY_LABELS[c]} ({ls.length})</h3></div>
            <div className="card tight">{ls.map((l) => <GroceryRow key={l.key} l={l} planId={plan.id} />)}</div>
          </div>
        );
      })}
      {g.incomplete.length > 0 && (
        <div className="section" data-grocery-incomplete={g.incomplete.length}>
          <div className="section-title"><h3>À prévoir vous-même ({g.incomplete.length})</h3></div>
          <div className="card tight"><p className="xs muted mb8">Repas sans ingrédients connus dans le menu :</p>{g.incomplete.map((i) => <p key={i.mealId} className="small">• {i.name} <span className="muted xs">({formatDayShort(i.date)})</span></p>)}</div>
        </div>
      )}
      <p className="xs muted mt12" data-grocery-note>{g.leftoverMeals ? `${g.leftoverMeals} repas utilisent des restants : leurs ingrédients sont comptés une seule fois. ` : ''}Quantités arrondies pour les courses. Les cases cochées ne valent que pour cette liste (aucun inventaire).</p>
      {!stale && <button className="btn sm ghost block mt12" data-grocery-refresh onClick={() => run(async () => { await refreshGrocery(plan.id); }, 'Liste actualisée')}><Icon name="history" /> Actualiser la liste</button>}
      {createPortal(<GroceryPrint plan={plan} />, document.body)}
    </div>
  );
}

function GroceryRow({ l, planId }: { l: GroceryLine; planId: string }) {
  return (
    <button className={`grocery-row${l.checked ? ' checked' : ''}`} role="checkbox" aria-checked={!!l.checked} data-grocery-line={l.key} data-checked={l.checked ? 'yes' : 'no'} data-display={l.display} onClick={() => run(() => toggleGrocery(planId, l.key))}>
      <span className={`grocery-box${l.checked ? ' on' : ''}`} aria-hidden>{l.checked ? <Icon name="check" size={14} /> : null}</span>
      <span className="grow" style={{ minWidth: 0 }}>
        <b className="clamp2">{l.name}</b>
        <span className="xs muted" style={{ display: 'block' }}>{l.sources.slice(0, 3).join(' · ')}{l.sources.length > 3 ? ` · +${l.sources.length - 3}` : ''}{l.mixedUnits ? ' · unités différentes, non additionnées' : ''}</span>
      </span>
      <span className="grocery-qty num">{l.display}{l.unknownQty && l.quantity !== null ? <small className="muted"> + ?</small> : null}{l.changed && <small className="chip pending" data-grocery-changed={l.changed} style={{ marginLeft: 4 }}>{l.changed === 'new' ? 'nouveau' : 'modifié'}</small>}</span>
    </button>
  );
}

/** Version imprimable (portée sous <body>, visible seulement à l'impression). */
function GroceryPrint({ plan }: { plan: NutritionPlanRecord }) {
  const g = plan.grocery!;
  return (
    <div className="grocery-print" data-grocery-print-sheet>
      <h1>Épicerie — {plan.name}</h1>
      <p className="muted">{formatDayShort(plan.startDate)} → {formatDayShort(plan.endDate)} · HYBRID 2027</p>
      {GROCERY_CATEGORIES.map((c) => {
        const ls = g.lines.filter((l) => l.category === c);
        if (!ls.length) return null;
        return (
          <section key={c}>
            <h2>{GROCERY_CATEGORY_LABELS[c]}</h2>
            <ul>{ls.map((l) => <li key={l.key} className={l.checked ? 'done' : ''}><span className="box">{l.checked ? '✓' : ''}</span><span className="n">{l.name}</span><span className="q">{l.quantity === null ? 'à préciser' : l.display}{l.unknownQty && l.quantity !== null ? ' + ?' : ''}</span></li>)}</ul>
          </section>
        );
      })}
      {g.incomplete.length > 0 && <section><h2>À prévoir</h2><ul>{g.incomplete.map((i) => <li key={i.mealId}><span className="box"></span><span className="n">{i.name} ({formatDayShort(i.date)})</span><span className="q"></span></li>)}</ul></section>}
    </div>
  );
}


