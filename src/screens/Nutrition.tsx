/**
 * Nutrition (V1.2.0) — planification : écran du jour, menu de la semaine, recettes, import du menu.
 * Tout ce qui est affiché ici est PRÉVU : aucune donnée n'est présentée comme consommée.
 * Présentation non punitive : pas de « calories restantes », pas de rouge, pas de dépassement présenté comme un échec.
 */
import { useEffect, useState } from 'react';
import { Banner, FilePick, Icon, Seg, Sheet, TopBar, confirmDialog, toast, useData } from '../ui/kit';
import { back, go, replace } from '../nav';
import { addDays, formatDayShort, formatLong, formatShort, todayISO } from '../logic/dates';
import type { ISODate, MealCategory, NutritionPlanRecord, NutritionTarget, PlannedMealRecord, Recipe } from '../types';
import { DAY_PROFILE_LABELS, MEAL_CATEGORIES, MEAL_CATEGORY_LABELS, NUTRITION_SOURCE_LABELS } from '../types';
import {
  MACROS, MACRO_LABEL, MACRO_UNIT, PHASE_LABEL, Totals, activeDatesOf, addMeal, categoryLabel, deletePlan, fmtServings, fmtTotal, fmtValue, mealBySource,
  mealTotals, mealsOfPlan, mealsOn, memberLabel, moveMeal, movableDates, nextMeal, planForDate, planPhase, plansSorted, postponeMeal,
  recipeOf, removeMeal, restoreMeal, setServings, sumMeals, swapMeals, targetFor,
} from '../logic/nutrition';
import { parseJSONText } from '../logic/importProgram';
import { NutritionParseResult, OverlapStrategy, analyzeNutritionImport, applyNutritionImport, parseNutritionPlan } from '../logic/importNutrition';
import { loadNutritionDemo } from '../logic/nutritionDemo';

/* ------------------------------ Petits composants ------------------------------ */

const PLANNED_WORD: Record<string, string> = { kcal: 'prévue', proteinG: 'prévues', carbsG: 'prévus', fatG: 'prévus', fiberG: 'prévues' };

export function PlannedChip({ label = 'Prévu' }: { label?: string }) {
  return <span className="chip planned" data-planned>{label}</span>;
}

/** Valeurs prévues (et objectif importé, à titre indicatif, sans écart ni couleur). */
export function MacroGrid({ totals, target, compact }: { totals: Totals; target?: NutritionTarget; compact?: boolean }) {
  const keys = MACROS.filter((k) => k !== 'fiberG' || totals.fiberG.known > 0 || (target?.fiberG ?? null) !== null);
  return (
    <div className={`macros${compact ? ' compact' : ''}`}>
      {keys.map((k) => {
        const t = totals[k];
        const tg = target ? (target as any)[k] as number | null | undefined : undefined;
        return (
          <div key={k} className="macro" data-macro={k} data-value={t.value ?? 'null'} data-unknown={t.unknown}>
            <div className="v">{t.value === null ? <span className="muted small">non renseigné</span> : <>{Math.round(t.value)}<small>{MACRO_UNIT[k] === 'kcal' ? ' kcal' : ' g'}</small>{t.unknown ? <small title="Certaines valeurs sont inconnues"> + ?</small> : null}</>}</div>
            <div className="l">{MACRO_LABEL[k]} {PLANNED_WORD[k]}</div>
            {typeof tg === 'number' && <div className="t" data-target={k}>objectif {Math.round(tg)}{MACRO_UNIT[k] === 'kcal' ? ' kcal' : ' g'}</div>}
          </div>
        );
      })}
    </div>
  );
}

function servingsText(m: PlannedMealRecord, plan?: NutritionPlanRecord): string {
  const r = recipeOf(plan, m.recipeId);
  const mine = `Ma portion : ${fmtServings(m.personalServings ?? 1)}`;
  return r && r.servings > 1 ? `${mine} sur ${fmtServings(r.servings)} préparées` : mine;
}

function MealRow({ m, plan, showDay }: { m: PlannedMealRecord; plan?: NutritionPlanRecord; showDay?: boolean }) {
  const t = mealTotals(m);
  return (
    <button className="meal-row" data-meal={m.id} data-meal-source={m.sourceMealId || ''} data-category={m.category} onClick={() => openMeal(m.id)}>
      <span className="meal-when">{m.time || '—'}<small>{categoryLabel(m.category)}</small></span>
      <span className="grow">
        <b className="ellipsis" style={{ display: 'block' }}>{m.name}</b>
        <span className="xs muted">{showDay ? `${formatDayShort(m.date)} · ` : ''}{servingsText(m, plan)}{m.leftoverFrom ? ' · restants' : ''}{m.household?.servingsServed ? ' · repas familial' : ''}</span>
      </span>
      <span className="meal-kcal num" data-meal-kcal={t.kcal.value ?? 'null'}>{t.kcal.value === null ? <span className="muted xs">kcal ?</span> : <>{Math.round(t.kcal.value)}<small> kcal{t.kcal.unknown ? '+?' : ''}</small></>}</span>
    </button>
  );
}

function profileText(plan: NutritionPlanRecord | undefined, date: ISODate): string | undefined {
  const d = plan?.content.days.find((x) => x.date === date);
  if (!d?.profile) return undefined;
  return d.profile === 'custom' && d.profileLabel ? d.profileLabel : DAY_PROFILE_LABELS[d.profile] + (d.profileLabel && d.profile !== 'custom' ? ` · ${d.profileLabel}` : '');
}

/* ------------------------------ Écran principal ------------------------------ */

export function NutritionScreen({ view: view0, date: date0, planId: plan0 }: { view?: 'day' | 'menu'; date?: ISODate; planId?: string }) {
  const data = useData();
  const [view, setView] = useState<'day' | 'menu'>(view0 || 'day');
  const hasPlans = data.nutritionPlans.length > 0;
  return (
    <div className="screen" data-nutrition-screen>
      <TopBar title="Nutrition" onBack={back} right={<button className="icon-btn" aria-label="Importer un menu" onClick={() => go({ name: 'importNutrition' })}><Icon name="upload" /></button>} />
      {!hasPlans ? <NutritionEmpty /> : (
        <>
          <Seg options={[{ v: 'day', l: 'Journée' }, { v: 'menu', l: 'Menu de la semaine' }]} value={view} onChange={setView} />
          <div className="mt12">{view === 'day' ? <DayView initial={date0} /> : <MenuView initialPlanId={plan0} />}</div>
        </>
      )}
      <p className="xs muted center mt24">Menu planifié : les repas affichés sont prévus, pas consommés. La confirmation des repas arrivera avec le journal alimentaire.</p>
    </div>
  );
}

function NutritionEmpty() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="card" data-nutrition-empty>
      <h2>Planifier plutôt que compter</h2>
      <p className="muted small mt8">Chaque semaine, votre coach IA prépare un menu (format <span className="code">hybrid2027.nutritionPlan</span>) selon votre programme, vos préférences et l’organisation familiale. Importez-le ici : repas, recettes, portions et valeurs estimées seront prêts, sans aucun calcul à faire.</p>
      <div className="stack mt16">
        <button className="btn primary block" onClick={() => go({ name: 'importNutrition' })}><Icon name="upload" /> Importer mon menu (JSON)</button>
        <button className="btn ghost block" disabled={busy} onClick={async () => { setBusy(true); try { await loadNutritionDemo(); toast('Menu de démonstration chargé (fictif)'); } catch (e: any) { toast(e.message); } setBusy(false); }}>Charger un menu de démonstration (fictif)</button>
      </div>
    </div>
  );
}

function DayView({ initial }: { initial?: ISODate }) {
  useData();
  const today = todayISO();
  const [date, setDate] = useState<ISODate>(initial || today);
  const { plan, day, meals } = mealsOn(date);
  const totals = sumMeals(meals);
  const tgt = targetFor(plan, day?.profile);
  const next = date === today ? nextMeal(meals) : undefined;
  const prof = profileText(plan, date);
  const phase = plan ? planPhase(plan, today) : undefined;
  const upcoming = !plan ? plansSorted().filter((p) => !p.supersededBy && p.startDate > date).sort((a, b) => a.startDate.localeCompare(b.startDate))[0] : undefined;
  return (
    <div data-nutrition-day={date}>
      <div className="datebar">
        <button className="icon-btn plain" aria-label="Jour précédent" onClick={() => setDate(addDays(date, -1))}><Icon name="back" /></button>
        <div className="lbl">{date === today ? 'Aujourd’hui' : date === addDays(today, 1) ? 'Demain' : date === addDays(today, -1) ? 'Hier' : formatDayShort(date)}<small>{formatLong(date)}</small></div>
        <button className="icon-btn plain" aria-label="Jour suivant" onClick={() => setDate(addDays(date, 1))}><span style={{ transform: 'rotate(180deg)', display: 'grid' }}><Icon name="back" /></span></button>
      </div>
      {!plan ? (
        <div className="card mt12" data-day-noplan>
          <p className="bold">Aucun menu prévu pour cette journée.</p>
          {upcoming && <button className="small mt8" style={{ color: 'var(--sage-d)', textAlign: 'left' }} onClick={() => setDate(upcoming.startDate)}>Prochain menu : « {upcoming.name} », à partir du {formatDayShort(upcoming.startDate)} ›</button>}
          <button className="btn sm mt12" onClick={() => go({ name: 'importNutrition' })}><Icon name="upload" /> Importer un menu</button>
        </div>
      ) : (
        <>
          <div className="card tight mt12" data-day-plan={plan.id}>
            <div className="row between wrap" style={{ gap: 6 }}>
              <span className="small muted">Menu <b style={{ color: 'var(--ink)' }}>{plan.name}</b></span>
              <span className="row" style={{ gap: 6 }}><PlannedChip />{phase && <span className={`chip phase-${phase}`} data-plan-phase={phase}>{PHASE_LABEL[phase]}</span>}</span>
            </div>
            {(prof || day?.training) && <div className="small mt8" data-day-profile>{prof && <span className="chip">{prof}</span>} {day?.training && <span className="muted">{day.training}</span>}</div>}
            {day?.notes && <p className="xs muted mt8">{day.notes}</p>}
            <div className="divider" />
            <div className="small bold mb8">Apports prévus de la journée</div>
            <MacroGrid totals={totals} target={tgt.target} />
            {tgt.target && <p className="xs muted mt8">Objectif {tgt.basis === 'profil' ? 'du profil de journée' : 'quotidien'} importé de votre coach, à titre de repère : manger selon votre faim reste prioritaire.</p>}
            {totals.kcal.unknown > 0 && totals.kcal.value !== null && <p className="xs muted mt8">« + ? » : certaines valeurs sont inconnues ; elles ne sont jamais comptées comme zéro.</p>}
          </div>
          {next && (
            <button className="card tight soft mt12" style={{ width: '100%', textAlign: 'left' }} data-next-meal={next.id} onClick={() => openMeal(next.id)}>
              <div className="xs muted bold">Prochain repas prévu · {next.time}</div>
              <div className="bold">{categoryLabel(next.category)} : {next.name}</div>
            </button>
          )}
          <div className="section">
            <div className="section-title"><h3>Repas prévus ({meals.length})</h3><button className="small bold add-btn" onClick={() => openAdd(plan.id, date)}><Icon name="plus" /> Ajouter</button></div>
            <div className="card tight">
              {meals.length ? meals.map((m) => <MealRow key={m.id} m={m} plan={plan} />) : <p className="small muted">Aucun repas prévu ce jour-là dans ce menu.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MenuView({ initialPlanId }: { initialPlanId?: string }) {
  const data = useData();
  const today = todayISO();
  const plans = plansSorted();
  const def = initialPlanId && plans.some((p) => p.id === initialPlanId) ? initialPlanId : (planForDate(today)?.id || plans.filter((p) => !p.supersededBy && planPhase(p, today) === 'upcoming').sort((a, b) => a.startDate.localeCompare(b.startDate))[0]?.id || plans[0]?.id);
  const [pid, setPid] = useState<string | undefined>(def);
  const plan = data.nutritionPlans.find((p) => p.id === pid) || plans[0];
  if (!plan) return null;
  const phase = planPhase(plan, today);
  const meals = mealsOfPlan(plan.id);
  const removed = mealsOfPlan(plan.id, true).filter((m) => m.removed);
  const active = activeDatesOf(plan);
  const groups: { k: string; l: string; list: NutritionPlanRecord[] }[] = [
    { k: 'current', l: 'En cours', list: plans.filter((p) => !p.supersededBy && planPhase(p, today) === 'current') },
    { k: 'upcoming', l: 'À venir', list: plans.filter((p) => !p.supersededBy && planPhase(p, today) === 'upcoming') },
    { k: 'past', l: 'Historique', list: plans.filter((p) => p.supersededBy || planPhase(p, today) === 'past') },
  ];
  return (
    <div data-menu-plan={plan.id}>
      <div className="card tight">
        <div className="row between wrap" style={{ gap: 6 }}>
          <div className="grow"><div className="bold">{plan.name}</div><div className="xs muted">{formatDayShort(plan.startDate)} → {formatDayShort(plan.endDate)} · version {plan.importSeq}{plan.content.version !== undefined ? ` (coach : ${plan.content.version})` : ''}{plan.isDemo ? ' · démonstration fictive' : ''}</div></div>
          <span className={`chip phase-${plan.supersededBy ? 'past' : phase}`} data-plan-phase={plan.supersededBy ? 'superseded' : phase}>{plan.supersededBy ? 'Remplacé' : PHASE_LABEL[phase]}</span>
        </div>
        {plan.content.goals.length > 0 && <p className="xs muted mt8">Objectifs : {plan.content.goals.join(' · ')}</p>}
        {phase === 'upcoming' && !plan.supersededBy && <div className="mt8"><Banner>Menu à venir : il s’appliquera à partir du {formatDayShort(plan.startDate)}.</Banner></div>}
        {(plan.supersededBy || active.length < 7 && active.length < (plan.content.days.length || 7)) && <p className="xs muted mt8" data-plan-yield>{plan.supersededBy ? 'Ce menu a été remplacé par une version plus récente ; il reste consultable.' : `${(plan.yields || []).reduce((a, y) => a + y.dates.length, 0)} jour(s) assuré(s) par un autre menu.`}</p>}
      </div>

      {active.map((d) => {
        const list = meals.filter((m) => m.date === d).sort((a, b) => (a.time && b.time ? a.time.localeCompare(b.time) : 0) || MEAL_CATEGORIES.indexOf(a.category) - MEAL_CATEGORIES.indexOf(b.category) || a.order - b.order);
        const prof = profileText(plan, d);
        const tot = sumMeals(list);
        return (
          <div key={d} className="section day-card" data-menu-day={d}>
            <div className="section-title"><h3>{formatDayShort(d)}{d === today ? ' · aujourd’hui' : ''}</h3><span className="row" style={{ gap: 8 }}>{prof && <span className="xs muted" data-day-profile>{prof}</span>}<button className="small bold add-btn" aria-label={`Ajouter un repas le ${formatDayShort(d)}`} onClick={() => openAdd(plan.id, d)}><Icon name="plus" /></button></span></div>
            <div className="card tight">
              {list.length ? list.map((m) => <MealRow key={m.id} m={m} plan={plan} />) : <p className="small muted">Aucun repas prévu.</p>}
              <div className="xs muted mt8" data-day-total={tot.kcal.value ?? 'null'}>Prévu : {fmtTotal(tot.kcal, 'kcal')} · P {fmtTotal(tot.proteinG, 'g')} · G {fmtTotal(tot.carbsG, 'g')} · L {fmtTotal(tot.fatG, 'g')}</div>
            </div>
          </div>
        );
      })}

      {removed.length > 0 && (
        <div className="section">
          <div className="section-title"><h3>Repas retirés ({removed.length})</h3></div>
          <div className="card tight">{removed.map((m) => <MealRow key={m.id} m={m} plan={plan} showDay />)}</div>
        </div>
      )}

      <div className="section" data-recipes>
        <div className="section-title"><h3>Recettes du menu ({plan.content.recipes.length})</h3></div>
        {plan.content.recipes.length ? (
          <div className="recipe-grid">
            {plan.content.recipes.map((r) => {
              const kinds = recipeKinds(meals.filter((m) => m.recipeId === r.id).map((m) => m.category));
              const time = [r.prepMin, r.cookMin].some((x) => typeof x === 'number') ? `${(r.prepMin || 0) + (r.cookMin || 0)} min` : null;
              return (
                <button key={r.id} className="recipe-tile" data-recipe={r.id} onClick={() => go({ name: 'nutritionRecipe', planRecordId: plan.id, recipeId: r.id })}>
                  {kinds.length > 0 && (
                    <span className="recipe-kinds" data-recipe-kinds={kinds.join(' ')}>
                      {kinds.map((k) => <span key={k} title={k === 'meal' ? 'Repas' : 'Collation'} aria-label={k === 'meal' ? 'Repas' : 'Collation'}><Icon name={k === 'meal' ? 'meal' : 'apple'} /></span>)}
                    </span>
                  )}
                  <b className="recipe-name">{r.name}</b>
                  <span className="recipe-meta xs muted">
                    {time && <span>{time}</span>}
                    <span>{fmtServings(r.servings)} portion{r.servings > 1 ? 's' : ''}</span>
                    <span>{fmtValue(r.perServing.kcal, 'kcal')} / portion</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : <div className="card tight"><p className="small muted">Ce menu ne contient pas de recette.</p></div>}
      </div>

      <div className="section" data-plan-list>
        <div className="section-title"><h3>Tous les menus</h3></div>
        {groups.filter((g) => g.list.length).map((g) => (
          <div key={g.k} className="mt8" data-plan-group={g.k}>
            <div className="xs muted bold mb8">{g.l}</div>
            <div className="recipe-grid">
              {g.list.map((p) => {
                const shown = p.id === plan.id;
                return (
                  <button key={p.id} className={`recipe-tile${shown ? ' selected' : ''}`} data-plan-item={p.id} aria-current={shown ? 'true' : undefined}
                    onClick={() => { setPid(p.id); document.querySelector('[data-menu-plan]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                    <span className="recipe-kinds" title={shown ? 'Menu affiché' : 'Menu'} aria-label={shown ? 'Menu affiché' : 'Menu'}><Icon name={shown ? 'check' : 'calendar'} /></span>
                    <b className="recipe-name">{p.name}</b>
                    <span className="recipe-meta xs muted">
                      <span>{formatShort(p.startDate)} → {formatShort(p.endDate)}</span>
                      <span>{p.content.recipes.length} recette{p.content.recipes.length > 1 ? 's' : ''}</span>
                      <span>v{p.importSeq}{p.supersededBy ? ' · remplacé' : ''}{p.isDemo ? ' · fictif' : ''}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <button className="btn sm danger mt12" onClick={async () => {
          if (!(await confirmDialog(`Supprimer le menu « ${plan.name} » ?`, 'Le menu et ses repas prévus seront supprimés de cet appareil. Les jours que d’autres menus lui avaient laissés leur seront rendus. Vos données d’entraînement et de Wellness ne sont pas touchées.', { ok: 'Supprimer', danger: true }))) return;
          await deletePlan(plan.id); setPid(undefined); toast('Menu supprimé');
        }}><Icon name="trash" /> Supprimer ce menu</button>
      </div>
    </div>
  );
}

/* ------------------------------ Feuille d'un repas ------------------------------ */

let mealSet: ((id: string | null) => void) | null = null;
export function openMeal(id: string) { mealSet?.(id); }
let addSet: ((x: { planRecordId: string; date: ISODate } | null) => void) | null = null;
export function openAdd(planRecordId: string, date: ISODate) { addSet?.({ planRecordId, date }); }

export function MealSheetHost() {
  const [id, setId] = useState<string | null>(null);
  const [add, setAdd] = useState<{ planRecordId: string; date: ISODate } | null>(null);
  useEffect(() => { mealSet = setId; addSet = setAdd; return () => { mealSet = null; addSet = null; }; }, []);
  return <>{id && <MealSheet id={id} onClose={() => setId(null)} />}{add && <AddMealSheet {...add} onClose={() => setAdd(null)} />}</>;
}

function MealSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const data = useData();
  const m = data.nutritionMeals.find((x) => x.id === id);
  const [mode, setMode] = useState<'detail' | 'move' | 'swap' | 'portion'>('detail');
  const [servings, setServ] = useState<number>(m?.personalServings ?? 1);
  const [moveDate, setMoveDate] = useState<ISODate | undefined>(m?.date);
  const [moveCat, setMoveCat] = useState<MealCategory | undefined>(m?.category);
  if (!m) return null;
  const plan = data.nutritionPlans.find((p) => p.id === m.planRecordId);
  const r = recipeOf(plan, m.recipeId);
  const t = mealTotals(m);
  const run = async (f: () => Promise<void>, msg: string) => { try { await f(); toast(msg); setMode('detail'); } catch (e: any) { toast(e.message); } };
  const leftoverTargets = (m.household?.leftoverFor || []).map((sid) => mealBySource(m.planRecordId, sid)).filter(Boolean) as PlannedMealRecord[];
  const leftoverSource = mealBySource(m.planRecordId, m.leftoverFrom);
  const dates = movableDates(m);
  return (
    <Sheet title={m.name} onClose={onClose}>
      <div data-meal-sheet={m.id}>
        <div className="row wrap" style={{ gap: 6 }}><PlannedChip label="Prévu · non consommé" /><span className="chip">{categoryLabel(m.category)}{m.time ? ` · ${m.time}` : ''}</span><span className="chip">{formatDayShort(m.date)}</span>{m.removed && <span className="chip skipped">Retiré</span>}</div>
        {m.description && <p className="small muted mt8">{m.description}</p>}

        {mode === 'detail' && (
          <>
            <div className="card tight mt12">
              <div className="small bold mb8">Valeurs prévues pour ma portion</div>
              <MacroGrid totals={t} compact />
              <p className="xs muted mt8" data-values-source>{valuesSourceText(m)}</p>
            </div>
            <div className="card tight mt12" data-portions>
              <div className="small bold">Portions</div>
              <p className="small mt8" data-personal-servings={m.personalServings ?? 1}><b>Ma portion prévue : {fmtServings(m.personalServings ?? 1)}</b>{m.originalServings !== undefined && m.originalServings !== m.personalServings ? <span className="muted"> (prévu à l’import : {fmtServings(m.originalServings)})</span> : null}</p>
              {r && <p className="small muted">Recette de {fmtServings(r.servings)} portion{r.servings > 1 ? 's' : ''} préparée{r.servings > 1 ? 's' : ''}{r.totalQuantity ? ` (${r.totalQuantity.amount} ${r.totalQuantity.unit} au total)` : ''}. Seule ma portion est comptée dans mes apports.</p>}
              {m.household?.servingsServed !== undefined && <p className="small muted" data-household-served>Portions servies au repas familial : {fmtServings(m.household.servingsServed)}</p>}
              {(m.household?.portions || []).map((p) => <p key={p.memberId} className="small muted" data-member-portion={p.memberId}>• {memberLabel(plan, p.memberId)} : {fmtServings(p.servings)} portion{p.servings > 1 ? 's' : ''}</p>)}
              {m.household?.leftoverServings !== undefined && <p className="small muted" data-leftover-servings>Mises de côté pour des restants : {fmtServings(m.household.leftoverServings)}{leftoverTargets.length ? ` → ${leftoverTargets.map((x) => `${categoryLabel(x.category)} du ${formatDayShort(x.date)}`).join(', ')}` : ''}</p>}
              {leftoverSource && <p className="small muted" data-leftover-from>Restants du repas « {leftoverSource.name} » ({formatDayShort(leftoverSource.date)}).</p>}
            </div>
            {(m.items || []).length > 0 && (
              <div className="card tight mt12"><div className="small bold mb8">Aliments</div>{m.items!.map((it, i) => <p key={i} className="small">• {it.name}{typeof it.quantity === 'number' ? ` — ${it.quantity}${it.unit ? ` ${it.unit}` : ''}` : ''} <span className="muted">({fmtValue(it.values.kcal, 'kcal')})</span></p>)}</div>
            )}
            {r && <button className="btn block mt12" data-open-recipe onClick={() => { onClose(); go({ name: 'nutritionRecipe', planRecordId: m.planRecordId, recipeId: r.id }); }}><Icon name="list" /> Voir la recette</button>}
            {m.notes && <p className="small muted mt12">{m.notes}</p>}
            {!m.removed ? (
              <div className="grid2 mt12">
                <button className="btn sm" onClick={() => setMode('portion')}><Icon name="edit" /> Portion</button>
                <button className="btn sm" onClick={() => setMode('move')}><Icon name="calendar" /> Déplacer</button>
                <button className="btn sm" onClick={() => setMode('swap')}><Icon name="swap" /> Interchanger</button>
                <button className="btn sm" disabled={!dates.includes(addDays(m.date, 1))} onClick={() => run(() => postponeMeal(m.id), 'Repas reporté au lendemain')}><Icon name="history" /> Reporter</button>
                <button className="btn sm danger" style={{ gridColumn: 'span 2' }} onClick={() => run(async () => { await removeMeal(m.id); }, 'Repas retiré du menu')}><Icon name="trash" /> Retirer du menu</button>
              </div>
            ) : <button className="btn block mt12" onClick={() => run(() => restoreMeal(m.id), 'Repas rétabli')}>Rétablir dans le menu</button>}
            {m.changes.length > 0 && (
              <details className="mt12" data-meal-history>
                <summary className="small bold" style={{ color: 'var(--sage-d)' }}>Modifications ({m.changes.length}) ›</summary>
                {m.changes.map((c, i) => <p key={i} className="xs muted mt8">{new Date(c.at).toLocaleString('fr-CA')} — {c.detail}</p>)}
              </details>
            )}
            <p className="xs muted mt12">Le menu importé reste conservé tel quel ; les changements ne touchent que ce repas prévu.</p>
          </>
        )}

        {mode === 'portion' && (
          <div className="card tight mt12" data-portion-editor>
            <div className="small bold">Ma portion prévue</div>
            <div className="row mt12" style={{ gap: 8 }}>
              <button className="btn sm" aria-label="Diminuer d’un quart de portion" onClick={() => setServ(Math.max(0.25, Math.round((servings - 0.25) * 100) / 100))}>−</button>
              <input type="number" inputMode="decimal" step="0.25" min="0.05" aria-label="Portion personnelle" value={servings} onChange={(e: any) => setServ(Number(String(e.target.value).replace(',', '.')))} style={{ textAlign: 'center', fontWeight: 650 }} />
              <button className="btn sm" aria-label="Augmenter d’un quart de portion" onClick={() => setServ(Math.round((servings + 0.25) * 100) / 100)}>+</button>
            </div>
            <p className="xs muted mt8">Fractions acceptées (½, ¼, 1,5…). Valeurs prévues pour cette portion : {fmtTotal(mealTotals({ ...m, personalServings: servings }).kcal, 'kcal')}.</p>
            <div className="btn-row mt12"><button className="btn sm" onClick={() => setMode('detail')}>Annuler</button><button className="btn sm primary" data-save-portion onClick={() => run(() => setServings(m.id, servings), 'Portion modifiée')}>Enregistrer</button></div>
          </div>
        )}

        {mode === 'move' && (
          <div className="card tight mt12" data-move-editor>
            <div className="small bold mb8">Déplacer vers</div>
            <div className="toggle-chips">{dates.map((d) => <button key={d} type="button" className={`toggle-chip${moveDate === d ? ' on' : ''}`} data-move-date={d} onClick={() => setMoveDate(d)}>{formatDayShort(d)}</button>)}</div>
            <div className="field mt12"><label>Catégorie</label>
              <select value={moveCat} onChange={(e: any) => setMoveCat(e.target.value)}>{MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{MEAL_CATEGORY_LABELS[c]}</option>)}</select>
            </div>
            <div className="btn-row mt12"><button className="btn sm" onClick={() => setMode('detail')}>Annuler</button><button className="btn sm primary" data-confirm-move disabled={!moveDate || (moveDate === m.date && moveCat === m.category)} onClick={() => run(() => moveMeal(m.id, moveDate!, moveCat), 'Repas déplacé')}>Déplacer</button></div>
          </div>
        )}

        {mode === 'swap' && (
          <div className="card tight mt12" data-swap-editor>
            <div className="small bold mb8">Interchanger avec…</div>
            {mealsOfPlan(m.planRecordId).filter((x) => x.id !== m.id).map((x) => (
              <button key={x.id} className="list-item" data-swap-with={x.id} data-swap-source={x.sourceMealId || ''} onClick={() => run(() => swapMeals(m.id, x.id), 'Repas interchangés')}>
                <span className="grow"><b>{x.name}</b><div className="xs muted">{formatDayShort(x.date)} · {categoryLabel(x.category)}{x.time ? ` · ${x.time}` : ''}</div></span><Icon name="swap" />
              </button>
            ))}
            <button className="btn sm mt12" onClick={() => setMode('detail')}>Annuler</button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function valuesSourceText(m: PlannedMealRecord): string {
  const src = m.mealValues?.source || m.recipePerServing?.source || m.items?.[0]?.values.source;
  if (!m.mealValues && !m.recipePerServing && !(m.items || []).length) return 'Valeurs non renseignées dans le menu : rien n’est estimé à leur place.';
  const basis = m.mealValues ? 'valeurs du repas fournies par le menu' : m.recipePerServing ? 'valeurs par portion de la recette, figées à l’import' : 'valeurs des aliments';
  return `${src ? NUTRITION_SOURCE_LABELS[src] : 'Provenance inconnue'} · ${basis}. Valeurs estimées, pas observées.`;
}

function AddMealSheet({ planRecordId, date, onClose }: { planRecordId: string; date: ISODate; onClose: () => void }) {
  const data = useData();
  const plan = data.nutritionPlans.find((p) => p.id === planRecordId);
  const [recipeId, setRecipeId] = useState<string>('');
  const [name, setName] = useState('');
  const [cat, setCat] = useState<MealCategory>('snack_pm');
  const [time, setTime] = useState('');
  const [serv, setServ] = useState<number>(1);
  const [d, setD] = useState<ISODate>(date);
  if (!plan) return null;
  return (
    <Sheet title="Ajouter un repas prévu" onClose={onClose}>
      <div data-add-meal>
        <div className="field"><label>Journée</label><select value={d} onChange={(e: any) => setD(e.target.value)}>{activeDatesOf(plan).map((x) => <option key={x} value={x}>{formatDayShort(x)}</option>)}</select></div>
        <div className="field"><label>Recette du menu (réutiliser)</label>
          <select value={recipeId} data-add-recipe onChange={(e: any) => setRecipeId(e.target.value)}><option value="">— Aucune (nom libre) —</option>{plan.content.recipes.map((r: Recipe) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        </div>
        {!recipeId && <div className="field"><label>Nom du repas</label><input value={name} data-add-name onChange={(e: any) => setName(e.target.value)} placeholder="ex. Yogourt grec et petits fruits" /></div>}
        <div className="grid2 mt12">
          <div className="field"><label>Catégorie</label><select value={cat} onChange={(e: any) => setCat(e.target.value)}>{MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{MEAL_CATEGORY_LABELS[c]}</option>)}</select></div>
          <div className="field" style={{ marginTop: 0 }}><label>Heure (facultatif)</label><input type="time" value={time} onChange={(e: any) => setTime(e.target.value)} /></div>
        </div>
        <div className="field"><label>Ma portion</label><input type="number" inputMode="decimal" step="0.25" min="0.05" value={serv} onChange={(e: any) => setServ(Number(e.target.value))} /></div>
        {!recipeId && <p className="xs muted mt8">Sans recette, les valeurs restent « non renseignées » (rien n’est inventé).</p>}
        <div className="btn-row mt16"><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" data-confirm-add onClick={async () => {
          try { await addMeal(planRecordId, { date: d, category: cat, time: time || undefined, name, recipeId: recipeId || undefined, servings: serv }); toast('Repas ajouté au menu'); onClose(); } catch (e: any) { toast(e.message); }
        }}>Ajouter</button></div>
      </div>
    </Sheet>
  );
}

/* ------------------------------ Recette ------------------------------ */

/** Repas ou collation, déduit des repas prévus qui utilisent la recette (une recette n'a pas de type en soi). */
const SNACK_CATEGORIES: MealCategory[] = ['snack_am', 'snack_pm', 'snack_evening', 'pre_workout', 'during_workout'];
function recipeKinds(cats: MealCategory[]): ('meal' | 'snack')[] {
  const out: ('meal' | 'snack')[] = [];
  if (cats.some((c) => !SNACK_CATEGORIES.includes(c))) out.push('meal');
  if (cats.some((c) => SNACK_CATEGORIES.includes(c))) out.push('snack');
  return out;
}

export function RecipeScreen({ planRecordId, recipeId }: { planRecordId: string; recipeId: string }) {
  const data = useData();
  const plan = data.nutritionPlans.find((p) => p.id === planRecordId);
  const r = recipeOf(plan, recipeId);
  if (!plan || !r) return <div className="screen full"><TopBar title="Recette" onBack={back} /><Banner kind="warn">Recette introuvable.</Banner></div>;
  const uses = mealsOfPlan(plan.id).filter((m) => m.recipeId === r.id);
  return (
    <div className="screen full" data-recipe-screen={r.id}>
      <TopBar title="Recette" onBack={back} />
      <h1 style={{ fontSize: 24 }}>{r.name}</h1>
      {r.description && <p className="muted mt8">{r.description}</p>}
      <div className="card tight mt12">
        <div className="grid3">
          <div className="stat"><div className="v" data-recipe-servings={r.servings}>{fmtServings(r.servings)}</div><div className="l">portions préparées</div></div>
          <div className="stat"><div className="v">{typeof r.prepMin === 'number' ? r.prepMin : '—'}<small>min</small></div><div className="l">préparation</div></div>
          <div className="stat"><div className="v">{typeof r.cookMin === 'number' ? r.cookMin : '—'}<small>min</small></div><div className="l">cuisson</div></div>
        </div>
        {r.totalQuantity && <p className="xs muted mt8">Quantité totale : {r.totalQuantity.amount} {r.totalQuantity.unit}</p>}
      </div>
      <div className="section"><div className="section-title"><h3>Valeurs par portion</h3></div>
        <div className="card tight" data-recipe-per-serving>
          <MacroGrid totals={valuesToTotals(r.perServing)} compact />
          <p className="xs muted mt8">{NUTRITION_SOURCE_LABELS[r.perServing.source]} · valeurs estimées.</p>
          {r.total && <p className="xs muted mt8" data-recipe-total>Recette entière : {fmtValue(r.total.kcal, 'kcal')} · P {fmtValue(r.total.proteinG, 'g')} · G {fmtValue(r.total.carbsG, 'g')} · L {fmtValue(r.total.fatG, 'g')}</p>}
        </div>
      </div>
      <div className="section"><div className="section-title"><h3>Ingrédients ({r.ingredients.length})</h3></div>
        <div className="card tight">{r.ingredients.map((g, i) => <p key={i} className="small" style={{ padding: '3px 0' }}>• {typeof g.quantity === 'number' ? <b>{String(g.quantity).replace('.', ',')}{g.unit ? ` ${g.unit}` : ''} </b> : null}{g.name}{g.note ? <span className="muted"> ({g.note})</span> : null}</p>)}{!r.ingredients.length && <p className="small muted">Non précisés.</p>}</div>
      </div>
      <div className="section"><div className="section-title"><h3>Préparation</h3></div>
        <div className="card tight">{r.instructions.length ? <ol className="small" style={{ paddingLeft: 18, margin: 0 }}>{r.instructions.map((s, i) => <li key={i} style={{ padding: '3px 0' }}>{s}</li>)}</ol> : <p className="small muted">Non précisée.</p>}</div>
      </div>
      {r.storage && <div className="section"><div className="section-title"><h3>Conservation et restants</h3></div><div className="card tight small">{r.storage}</div></div>}
      <div className="section"><div className="section-title"><h3>Repas prévus avec cette recette ({uses.length})</h3></div>
        <div className="card tight">{uses.length ? uses.map((m) => <MealRow key={m.id} m={m} plan={plan} showDay />) : <p className="small muted">Aucun repas ne l’utilise actuellement.</p>}</div>
      </div>
    </div>
  );
}

function valuesToTotals(v: Recipe['perServing']): Totals {
  return mealTotals({ mealValues: v, personalServings: 1, originalServings: 1 });
}

/* ------------------------------ Import du menu (Coaching) ------------------------------ */

export function ImportNutritionScreen() {
  useData();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [res, setRes] = useState<NutritionParseResult | null>(null);
  const [parseErr, setParseErr] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<OverlapStrategy>('replace');
  const [busy, setBusy] = useState(false);
  const validate = (t = text) => {
    setRes(null); setParseErr(null);
    const p = parseJSONText(t);
    if (p.error) { setParseErr(p.error); return; }
    setRes(parseNutritionPlan(p.data));
  };
  const an = res?.ok && res.content && res.hash ? analyzeNutritionImport(res.content, res.hash) : undefined;
  const c = res?.content;
  const confirm = async () => {
    if (!res?.ok || !c) return;
    setBusy(true);
    try {
      const rec = await applyNutritionImport(res, { strategy, fileName });
      toast('Menu importé');
      replace({ name: 'nutrition', view: 'menu', planId: rec.id });
    } catch (e: any) { toast(`Erreur : ${e.message} — rien n’a été modifié.`); }
    setBusy(false);
  };
  return (
    <div className="screen full" data-import-nutrition>
      <TopBar title="Importer un menu" onBack={back} />
      <p className="muted small">Fichier JSON préparé par votre coach IA (format <span className="code">hybrid2027.nutritionPlan</span>). Le fichier est vérifié et présenté avant tout enregistrement ; rien n’est modifié tant que vous n’avez pas confirmé.</p>
      <div className="stack mt12">
        <FilePick accept=".json,application/json,text/plain" label="Choisir un fichier JSON" onText={(t, n) => { setText(t); setFileName(n); validate(t); }} />
        <textarea className="code" placeholder='{ "format": "hybrid2027.nutritionPlan", "schemaVersion": "1.0", "plan": { … } }' value={text} onChange={(e: any) => { setText(e.target.value); setFileName(undefined); }} />
        <button className="btn sm primary" disabled={!text.trim()} onClick={() => validate()}>Vérifier</button>
      </div>
      {parseErr && <div className="mt16" data-import-error><Banner kind="err">{parseErr}</Banner></div>}
      {res && !res.ok && <div className="mt16" data-import-error><Banner kind="err"><b>Menu refusé : {res.errors.length} erreur(s).</b> Rien n’a été importé.<ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{res.errors.slice(0, 12).map((e) => <li key={e}>{e}</li>)}</ul></Banner></div>}
      {res?.ok && c && an && (
        <div className="stack mt16" data-import-preview>
          <div className="card">
            <div className="eyebrow small muted">Aperçu avant import</div>
            <h2 className="mt8">{c.name}</h2>
            <p className="small muted">{formatDayShort(c.startDate)} → {formatDayShort(c.endDate)}{c.version !== undefined ? ` · version ${c.version}` : ''} · {PHASE_LABEL[planPhase(c)]}</p>
            <div className="grid3 mt12">
              <div className="stat"><div className="v" data-preview-days>{res.stats!.days}</div><div className="l">journées</div></div>
              <div className="stat"><div className="v" data-preview-meals>{res.stats!.meals}</div><div className="l">repas et collations</div></div>
              <div className="stat"><div className="v" data-preview-recipes>{res.stats!.recipes}</div><div className="l">recettes</div></div>
            </div>
            <p className="xs muted mt12">Dont {res.stats!.snacks} collation(s) · {res.stats!.householdMeals} repas familial(aux) · {res.stats!.leftoverMeals} repas liés à des restants · données manquantes : <b data-preview-missing>{res.stats!.mealsWithoutValues}</b> repas sans valeurs, {res.stats!.mealsPartialValues} partiellement renseigné(s).</p>
            <p className="xs muted mt8">Tous les repas seront enregistrés comme <b>prévus</b> : aucun ne sera considéré comme consommé.</p>
          </div>
          {res.warnings.length > 0 && <Banner kind="warn"><b>{res.warnings.length} remarque(s)</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{res.warnings.slice(0, 8).map((w) => <li key={w}>{w}</li>)}</ul></Banner>}
          {an.duplicate ? (
            <div data-import-duplicate><Banner kind="ok">Ce menu est déjà importé à l’identique (« {an.duplicate.name} », importé le {new Date(an.duplicate.importedAt).toLocaleDateString('fr-CA')}). Aucun doublon ne sera créé.</Banner>
              <button className="btn block mt12" onClick={() => replace({ name: 'nutrition', view: 'menu', planId: an.duplicate!.id })}>Voir ce menu</button></div>
          ) : (
            <>
              {an.previousVersion && <div data-import-newversion><Banner>Une version précédente de ce menu existe (version {an.previousVersion.importSeq}). Elle sera conservée dans l’historique et remplacée par celle-ci ; ses modifications restent consultables.</Banner></div>}
              {an.conflicts.length > 0 && (
                <div className="card tight" data-import-conflicts>
                  <div className="small bold">Chevauchement avec {an.conflicts.length} menu(s) existant(s)</div>
                  {an.conflicts.map((x) => <p key={x.record.id} className="small muted mt8">• « {x.record.name} » : {x.dates.length} jour(s) commun(s) ({x.dates.map(formatShort).join(', ')})</p>)}
                  <div className="mt12"><Seg options={[{ v: 'replace', l: 'Le nouveau menu s’applique' }, { v: 'keep', l: 'Garder l’ancien' }]} value={strategy} onChange={setStrategy} /></div>
                  <p className="xs muted mt8">{strategy === 'replace' ? 'Sur les jours communs, le nouveau menu s’applique. L’ancien est conservé intact dans l’historique (rien n’est effacé).' : 'Sur les jours communs, l’ancien menu reste en vigueur ; le nouveau s’applique seulement aux autres jours.'}</p>
                </div>
              )}
              <div className="btn-row">
                <button className="btn" onClick={() => { setRes(null); setText(''); toast('Import annulé : rien n’a été modifié'); }}>Annuler</button>
                <button className="btn primary" disabled={busy} data-confirm-import onClick={confirm}>Importer le menu</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Aujourd'hui : une ligne compacte ------------------------------ */

/** Ligne compacte affichée sous les check-ins (n'apparaît que si un menu couvre la journée). */
export function TodayNutritionLine({ today }: { today: ISODate }) {
  useData();
  const { plan, meals } = mealsOn(today);
  if (!plan) return null;
  const nx = nextMeal(meals);
  const tot = sumMeals(meals);
  return (
    <div className="section tsec" data-today-section="nutrition">
      <div className="section-title"><h3>Nutrition</h3><span className="xs muted">menu planifié</span></div>
      <button className="card tight" style={{ width: '100%', textAlign: 'left' }} data-today-nutrition onClick={() => go({ name: 'nutrition', view: 'day', date: today })}>
        <div className="row" style={{ gap: 10 }}>
          <Icon name="bowl" size={22} />
          <div className="grow small">
            <b>{meals.length} repas prévu{meals.length > 1 ? 's' : ''}</b>{tot.kcal.value !== null ? <span className="muted"> · {fmtTotal(tot.kcal, 'kcal')} prévues</span> : null}
            {nx && <div className="xs muted ellipsis">Prochain : {categoryLabel(nx.category)} {nx.time} · {nx.name}</div>}
          </div>
          <Icon name="chev" size={16} />
        </div>
      </button>
    </div>
  );
}

/** Raccourci : ouvre l'espace Nutrition (bouton de l'en-tête d'Aujourd'hui). */
export function openNutrition() { go({ name: 'nutrition' }); }
