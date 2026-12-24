/**
 * Nutrition — onglet principal depuis la V1.2.1 (NAV-01, NAV-04).
 *  • Journal (par défaut) : repas du jour à confirmer en un toucher, puis résumé consommé / prévu / objectif (NUT-01 à NUT-03).
 *  • Menus : menus hebdomadaires importés (V1.2.0), recettes, portions, historique.
 * Présentation non punitive : pas de « calories restantes », pas de rouge, pas de dépassement présenté comme un échec, aucune compensation.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Banner, FilePick, Icon, Seg, Sheet, TopBar, confirmDialog, toast, toastAction, useData, useToday } from '../ui/kit';
import { back, go, resetTo } from '../nav';
import { addDays, formatDayShort, formatLong, formatShort, todayISO } from '../logic/dates';
import type { ConsumptionStatus, FoodItemPortion, ISODate, MealCategory, MealConsumptionRecord, NutritionPlanRecord, NutritionTarget, NutritionValues, PlannedMealRecord, Recipe } from '../types';
import { CONSUMPTION_LABELS, DAY_PROFILE_LABELS, MEAL_CATEGORIES, MEAL_CATEGORY_LABELS, NUTRITION_SOURCE_LABELS } from '../types';
import {
  MACROS, MACRO_LABEL, MACRO_UNIT, MacroKey, PHASE_LABEL, Totals, activeDatesOf, addMeal, categoryLabel, deletePlan, fmtServings, fmtTotal, fmtValue, isLocked, mealBySource,
  mealTotals, mealsOfPlan, mealsOn, memberLabel, moveMeal, movableDates, nextMeal, planForDate, planPhase, plansSorted, postponeMeal,
  recipeOf, removeMeal, restoreMeal, setServings, sumMeals, swapMeals, targetFor,
} from '../logic/nutrition';
import { STATUS_SHORT, addSpontaneous, analysisStatus, canLog, isAnalyzable, confirmDay, confirmMeal, dayJournal, draftFor, getLog, logForMeal, logTotals, markNotEaten, saveLog, unconfirm } from '../logic/nutritionLog';
import { parseJSONText } from '../logic/importProgram';
import { NutritionParseResult, OverlapStrategy, analyzeNutritionImport, applyNutritionImport, missingMeals, parseNutritionPlan, previewPreps, restoreMissingMeals } from '../logic/importNutrition';
import type { PrepMerge } from '../logic/mealPrep';
import { DEMO_NUTRITION_PLAN_ID, loadNutritionDemo } from '../logic/nutritionDemo';
import { AnalysisChip, AnalysisPanel, PhotoEdit, PhotoPicker, PhotoStrip, photoEditFor } from './NutritionAnalysis';
import { analysisQueue } from '../logic/foodAnalysis';
import { RecentSheet, SaveToLibraryButton, UseEntrySheet } from './NutritionLibrary';
import { HungryPill, HungrySheet } from './NutritionHungry';
import { HydrationCard, SupplementsCard } from './DailyIntake';
import { defaultCategory } from '../logic/hungry';
import { addMenuRecipe, byId, libraryEntryForRecipe } from '../logic/foodLibrary';
import { PlanningView, planDeleteText } from './MealPrep';
import { FamilyPrepCard, GroceryView, RecipeTile, RecipesView, ReplaceEditor } from './NutritionFamily';
import { libraryRecipes, preparationOf } from '../logic/family';
export { RecipeScreen } from './NutritionFamily';

/* ------------------------------ État de l'onglet ------------------------------ */

export type NutritionSpace = 'journal' | 'menus';
/** V1.2.4 (NUT-04) : pastilles de Nutrition › Menus. */
export type MenuPill = 'menu' | 'planning' | 'recipes' | 'grocery';
const MENU_PILLS: [MenuPill, string][] = [['menu', 'Menu'], ['planning', 'Planification'], ['recipes', 'Recettes'], ['grocery', 'Épicerie']];
let ns = { space: 'journal' as NutritionSpace, date: todayISO(), planId: undefined as string | undefined, menuView: 'menu' as MenuPill, prepWeek: undefined as ISODate | undefined };
const nl = new Set<() => void>(); let nrev = 0;
const nemit = () => { nrev++; nl.forEach((f) => f()); };
function useNS() { useSyncExternalStore((cb) => { nl.add(cb); return () => { nl.delete(cb); }; }, () => nrev); return ns; }
const setNS = (p: Partial<typeof ns>) => { ns = { ...ns, ...p }; nemit(); };
/** Ouvre l'onglet Nutrition sur un espace (raccourcis d'Aujourd'hui, de Coaching et de l'import). */
export function openNutrition(space: NutritionSpace = 'journal', opts: { date?: ISODate; planId?: string; menuView?: MenuPill } = {}) {
  ns = { ...ns, space, date: opts.date || (space === 'journal' ? todayISO() : ns.date), planId: opts.planId ?? ns.planId, menuView: opts.menuView || (space === 'menus' ? 'menu' : ns.menuView), prepWeek: undefined }; nemit();
  resetTo('nutrition');
}

/** Toucher l'onglet Nutrition ouvre le journal du jour (NAV-04). */
export function resetNutritionSpace() { ns = { ...ns, space: 'journal', date: todayISO() }; nemit(); }

/* ------------------------------ Petits composants ------------------------------ */

const PLANNED_WORD: Record<string, string> = { kcal: 'prévue', proteinG: 'prévues', carbsG: 'prévus', fatG: 'prévus', fiberG: 'prévues' };
const unitOf = (k: MacroKey) => (MACRO_UNIT[k] === 'kcal' ? ' kcal' : ' g');

export function PlannedChip({ label = 'Prévu' }: { label?: string }) {
  return <span className="chip planned" data-planned>{label}</span>;
}

/** Valeurs d'un repas (compact, une ligne de 4 cases). */
export function MacroGrid({ totals, target, word = PLANNED_WORD }: { totals: Totals; target?: NutritionTarget; word?: Record<string, string> }) {
  const keys = MACROS.filter((k) => k !== 'fiberG' || totals.fiberG.known > 0 || (target?.fiberG ?? null) !== null);
  const anyUnknown = keys.some((k) => totals[k].unknown > 0);
  return (
    <>
    <div className="macros compact" style={{ gridTemplateColumns: `repeat(${keys.length}, minmax(0, 1fr))` }}>
      {keys.map((k) => {
        const t = totals[k];
        const tg = target ? (target as any)[k] as number | null | undefined : undefined;
        return (
          <div key={k} className="macro" data-macro={k} data-value={t.value ?? 'null'} data-unknown={t.unknown}>
            <div className="v">{t.value === null ? <span className="muted small">?</span> : <>{Math.round(t.value)}<small>{unitOf(k)}</small>{t.unknown ? <small title="Certaines valeurs sont inconnues"> +?</small> : null}</>}</div>
            <div className="l">{MACRO_LABEL[k]}{word[k] ? ` ${word[k]}` : ''}</div>
            {typeof tg === 'number' && <div className="t" data-target={k}>objectif {Math.round(tg)}{unitOf(k)}</div>}
          </div>
        );
      })}
    </div>
    {anyUnknown && <p className="xs muted mt8" data-unknown-note>« ? » : valeur non renseignée, jamais comptée comme zéro.</p>}
    </>
  );
}

const cell = (t: { value: number | null; unknown: number }, k: MacroKey, empty = '—') =>
  t.value === null ? (t.unknown ? <span className="muted">?</span> : <span className="muted">{empty}</span>) : <>{Math.round(t.value)}{k === 'kcal' ? '' : ' g'}{t.unknown ? <small className="muted"> + ?</small> : null}</>;

/** Résumé compact : consommé / prévu / objectif, par macro (jamais d'écart ni de couleur). */
function MacroSummary({ consumed, planned, target }: { consumed: Totals; planned?: Totals; target?: NutritionTarget }) {
  const keys = MACROS.filter((k) => k !== 'fiberG' || consumed.fiberG.known > 0 || (planned?.fiberG.known ?? 0) > 0 || typeof target?.fiberG === 'number');
  return (
    <table className="macro-table" data-macro-summary>
      <thead><tr><th></th><th>Consommé</th>{planned && <th>Prévu</th>}{target && <th>Objectif</th>}</tr></thead>
      <tbody>
        {keys.map((k) => (
          <tr key={k} data-macro-row={k} data-consumed={consumed[k].value ?? 'null'} data-consumed-unknown={consumed[k].unknown} data-planned={planned?.[k].value ?? 'null'} data-planned-unknown={planned?.[k].unknown ?? 0}>
            <th>{MACRO_LABEL[k]}{k === 'kcal' ? <small> kcal</small> : null}</th>
            <td className="strong" data-col="consumed">{cell(consumed[k], k, '0')}</td>
            {planned && <td data-col="planned">{cell(planned[k], k)}</td>}
            {target && <td data-target={k}>{typeof (target as any)[k] === 'number' ? <>{Math.round((target as any)[k])}{k === 'kcal' ? '' : ' g'}</> : <span className="muted">—</span>}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Portions, en clair : « ma portion : ½ · recette de 4 portions ». */
function servingsText(m: { personalServings?: number; recipeId?: string }, plan?: NutritionPlanRecord): string {
  const r = recipeOf(plan, m.recipeId);
  const n = m.personalServings ?? 1;
  const mine = `ma portion : ${fmtServings(n)}`;
  return r && r.servings > 1 ? `${mine} · recette de ${fmtServings(r.servings)} portions` : mine;
}

function profileText(plan: NutritionPlanRecord | undefined, date: ISODate): string | undefined {
  const d = plan?.content.days.find((x) => x.date === date);
  if (!d?.profile) return undefined;
  return d.profile === 'custom' && d.profileLabel ? d.profileLabel : DAY_PROFILE_LABELS[d.profile] + (d.profileLabel && d.profile !== 'custom' ? ` · ${d.profileLabel}` : '');
}

/** Ligne d'un repas dans le menu de la semaine (planification). */
export function MealRow({ m, plan, showDay }: { m: PlannedMealRecord; plan?: NutritionPlanRecord; showDay?: boolean }) {
  const t = mealTotals(m);
  const prep = preparationOf(m, plan);
  const fam = prep.kind === 'prepared' && (m.household || m.preparedServings !== undefined) ? ` · préparé : ${fmtServings(prep.prepared)}` : '';
  return (
    <button className="meal-row" data-meal={m.id} data-meal-source={m.sourceMealId || ''} data-category={m.category} onClick={() => openMeal(m.id)}>
      <span className="meal-when">{m.time || '—'}</span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="meal-cat">{categoryLabel(m.category)}{showDay ? ` · ${formatDayShort(m.date)}` : ''}</span>
        <b className="clamp2">{m.name}</b>
        <span className="xs muted">{servingsText(m, plan)}{fam}{m.leftoverFrom ? ' · restants' : ''}{m.household?.servingsServed ? ' · repas familial' : ''}{prep.warnings.length ? <span data-row-warning title={prep.warnings[0]}> · <Icon name="warn" size={12} /></span> : null}</span>
      </span>
      <span className="meal-kcal num" data-meal-kcal={t.kcal.value ?? 'null'}>{t.kcal.value === null ? <span className="muted xs">kcal ?</span> : <>{Math.round(t.kcal.value)}<small> kcal{t.kcal.unknown ? '+?' : ''}</small></>}</span>
    </button>
  );
}

/* ------------------------------ Écran principal ------------------------------ */

export function NutritionScreen() {
  const s = useNS();
  useToday(); // « Aujourd'hui » et « Hier » restent justes après minuit
  useData();
  const pick = (space: NutritionSpace) => { setNS(space === 'menus' && s.space !== 'menus' ? { space, menuView: 'menu' } : { space }); window.scrollTo(0, 0); };
  return (
    <div className="screen" data-nutrition-screen data-nutrition-space={s.space}>
      <div className="topbar">
        <div><div className="eyebrow" style={{ textTransform: 'none' }}>Journal et menus</div><h1>Nutrition</h1></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="icon-btn" aria-label="Ma bibliothèque" data-open-library onClick={() => go({ name: 'nutritionLibrary' })}><Icon name="book" /></button>
          <button className="icon-btn" aria-label="Importer un menu" onClick={() => go({ name: 'importNutrition' })}><Icon name="upload" /></button>
        </div>
      </div>
      <div className="wtabs two mb12" role="tablist" aria-label="Espaces Nutrition">
        {([['journal', 'Journal'], ['menus', 'Menus']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={s.space === k} className={s.space === k ? 'on' : ''} onClick={() => pick(k)}>{l}</button>)}
      </div>
      {s.space === 'journal' && <JournalView date={s.date} />}
      {s.space === 'menus' && <MenusSpace />}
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

/* ------------------------------ Journal ------------------------------ */

function DateNav({ date }: { date: ISODate }) {
  const today = todayISO();
  return (
    <div className="datebar">
      <button className="icon-btn plain" aria-label="Jour précédent" onClick={() => setNS({ date: addDays(date, -1) })}><Icon name="back" /></button>
      <div className="lbl" data-journal-date={date}>{date === today ? 'Aujourd’hui' : date === addDays(today, 1) ? 'Demain' : date === addDays(today, -1) ? 'Hier' : formatDayShort(date)}<small>{formatLong(date)}</small></div>
      <button className="icon-btn plain" aria-label="Jour suivant" onClick={() => setNS({ date: addDays(date, 1) })}><span style={{ transform: 'rotate(180deg)', display: 'grid' }}><Icon name="back" /></span></button>
    </div>
  );
}

function JournalView({ date }: { date: ISODate }) {
  const data = useData();
  const today = todayISO();
  const j = dayJournal(date);
  const { plan, day } = mealsOn(date);
  const tgt = targetFor(plan, day?.profile);
  const prof = profileText(plan, date);
  const loggable = canLog(date);
  const next = date === today ? nextMeal(j.entries.filter((e) => e.kind === 'planned' && !e.log).map((e) => (e as any).meal)) : undefined;
  const upcoming = !plan ? plansSorted().filter((p) => !p.supersededBy && p.startDate > date).sort((a, b) => a.startDate.localeCompare(b.startDate))[0] : undefined;
  const [busy, setBusy] = useState(false);
  const allDay = async () => {
    setBusy(true);
    try { const n = await confirmDay(date); toast(n ? `${n} repas confirmé${n > 1 ? 's' : ''} comme prévu` : 'Tous les repas sont déjà documentés'); } catch (e: any) { toast(e.message); }
    setBusy(false);
  };
  const c = j.counts;
  return (
    <div data-journal={date} data-nutrition-day={date}>
      <DateNav date={date} />
      {plan && <MissingMealsBanner plan={plan} date={date} />}
      {plan && (
        <div className="row wrap mt8" style={{ gap: 6 }} data-day-plan={plan.id}>
          <span className="xs muted">Menu <b style={{ color: 'var(--ink-2)' }}>{plan.name}</b></span>
          {prof && <span className="chip free" data-day-profile>{prof}</span>}
          {day?.training && <span className="xs muted">{day.training}</span>}
        </div>
      )}

      {!plan && !j.entries.length ? (
        data.nutritionPlans.length ? (<>
          <div className="card mt12" data-day-noplan>
            <p className="bold">Aucun menu prévu pour cette journée.</p>
            {upcoming && <button className="small mt8" style={{ color: 'var(--sage-d)', textAlign: 'left' }} onClick={() => setNS({ date: upcoming.startDate })}>Prochain menu : « {upcoming.name} », à partir du {formatDayShort(upcoming.startDate)} ›</button>}
            <div className="btn-row mt12">
              <button className="btn sm" onClick={() => go({ name: 'importNutrition' })}><Icon name="upload" /> Importer un menu</button>
              {loggable && <button className="btn sm" data-add-meal onClick={() => openAddChoice(date)}><Icon name="plus" /> Ajouter un repas</button>}
            </div>
            {date === today && <div className="mt12"><HungryPill onOpen={openHungry} /></div>}
          </div>
          <AnalysesLink />
        </>) : (
          <div className="mt12">
            <NutritionEmpty />
            {loggable && <button className="btn block mt12" data-add-meal onClick={() => openAddChoice(date)}><Icon name="plus" /> Ajouter un repas</button>}
            {date === today && <div className="mt12"><HungryPill onOpen={openHungry} /></div>}
            <AnalysesLink />
          </div>
        )
      ) : (
        <>
          {next && <p className="xs muted mt8" data-next-meal={next.id}>Prochain repas : <b style={{ color: 'var(--ink-2)' }}>{categoryLabel(next.category)} {next.time} · {next.name}</b></p>}
          <div className="card tight mt12" data-journal-meals>
            {j.entries.map((e) => <JournalRow key={e.kind === 'planned' ? e.meal.id : e.log.id} e={e} plan={plan} loggable={loggable} />)}
            {!j.entries.length && <p className="small muted">Aucun repas prévu ce jour-là.</p>}
          </div>
          <AnalysesLink />
          {loggable && (
            <div className="stack mt12">
              {c.notLogged > 0 && <button className="btn primary block" data-confirm-day disabled={busy} onClick={allDay}><Icon name="check" /> Tout mangé comme prévu</button>}
              <div className="quick-row">
                <button className="btn sm ghost" data-add-meal onClick={() => openAddChoice(date)}><Icon name="plus" /> Ajouter un repas hors menu</button>
                {date === today && <HungryPill onOpen={openHungry} />}
              </div>
            </div>
          )}
          {!loggable && <p className="xs muted mt8">Journée à venir : les repas pourront être confirmés le jour venu.</p>}

          <div className="card tight mt16" data-journal-summary>
            <div className="row between wrap" style={{ gap: 6 }}>
              <span className="small bold">Apports de la journée</span>
              <span className="xs muted" data-journal-counts={`${c.documented}/${c.planned}`}>{c.planned ? `${c.documented}/${c.planned} repas documentés` : ''}{c.spontaneous ? `${c.planned ? ' · ' : ''}${c.spontaneous} hors menu` : ''}</span>
            </div>
            <div className="mt8"><MacroSummary consumed={j.consumed} planned={plan ? j.planned : undefined} target={tgt.target} /></div>
            <div className="xs muted mt8" data-journal-notes>
              {c.notLogged > 0 && loggable && <div>{c.notLogged} repas non renseigné{c.notLogged > 1 ? 's' : ''} : pas compté{c.notLogged > 1 ? 's' : ''} comme consommé{c.notLogged > 1 ? 's' : ''}.</div>}
              {c.pendingAnalysis > 0 && <div data-pending-count={c.pendingAnalysis}>{c.pendingAnalysis} repas en attente d’analyse : valeurs inconnues (« ? »), jamais comptées comme zéro.</div>}
              {tgt.target && <div>Objectif {tgt.basis === 'profil' ? 'du profil de journée' : 'quotidien'} fourni par votre coach, à titre de repère : manger selon votre faim reste prioritaire.</div>}
            </div>
          </div>
        </>
      )}
      {loggable && <div className="mt16" data-journal-intake><HydrationCard key={`eau-${date}`} date={date} /><SupplementsCard key={`supp-${date}`} date={date} setup /></div>}
    </div>
  );
}

/** Accès aux échanges avec le coach IA (demandes d'analyse, résultats) : toujours visible (GAP-NUT-001, NI-21). */
function AnalysesLink() {
  useData();
  const q = analysisQueue();
  const n = q.toAnalyze.length + q.needsInfo.length; const w = q.awaiting.length;
  return (<>
    <button className="card tight mt12 analyses-link" style={{ width: '100%', textAlign: 'left' }} data-analyses-link={`${n}/${w}`} onClick={() => go({ name: 'nutritionAnalyses' })}>
      <div className="row" style={{ gap: 10 }}>
        <Icon name="share" size={20} />
        <div className="grow small" style={{ minWidth: 0 }}><b>Analyses des repas avec mon coach IA</b><div className="xs muted">{n || w ? [n ? `${n} à analyser ou à préciser` : '', w ? `${w} en attente de résultat` : ''].filter(Boolean).join(' · ') : 'Envoyer des repas à analyser · importer un résultat'}</div></div>
        <Icon name="chev" size={16} />
      </div>
    </button>
    {/* Bilan 1.9 (P-NI-22, option A) : envoyer sa semaine au coach, avec ou sans programme d'entraînement */}
    <button className="card tight mt8 analyses-link" style={{ width: '100%', textAlign: 'left' }} data-week-report-link onClick={() => resetTo('coaching')}>
      <div className="row" style={{ gap: 10 }}>
        <Icon name="coach" size={20} />
        <div className="grow small" style={{ minWidth: 0 }}><b>Envoyer ma semaine au coach IA</b><div className="xs muted">Bilan hebdomadaire consolidé : Nutrition, Wellness et entraînements</div></div>
        <Icon name="chev" size={16} />
      </div>
    </button>
  </>);
}

const STATUS_ICON: Record<ConsumptionStatus, string> = { eaten_as_planned: 'check', eaten_modified: 'check', replaced: 'swap', not_eaten: 'close', eaten: 'check' };

function JournalRow({ e, plan, loggable }: { e: ReturnType<typeof dayJournal>['entries'][number]; plan?: NutritionPlanRecord; loggable: boolean }) {
  const log = e.log;
  const m = e.kind === 'planned' ? e.meal : undefined;
  const name = log && (log.status === 'replaced' || log.origin === 'spontaneous') ? log.name : m?.name || log?.name || '';
  const cat = m?.category || log!.category;
  const time = m?.time || log?.time;
  const consumed = log ? logTotals(log) : undefined;
  const planned = m ? mealTotals(m) : undefined;
  const onCheck = async () => {
    if (!loggable) { toast('Ce repas pourra être confirmé le jour venu.'); return; }
    try {
      if (!log && m) { await confirmMeal(m.id); return; }
      if (log && log.status === 'eaten_as_planned' && m) {
        await unconfirm(log.id);
        toastAction('Confirmation annulée', [{ label: 'Rétablir', run: () => { confirmMeal(m.id); } }]);
        return;
      }
      if (log) openLog(log, m);
    } catch (err: any) { toast(err.message); }
  };
  const status = log?.status;
  const sub = log
    ? [log.origin === 'spontaneous' ? 'hors menu' : CONSUMPTION_LABELS[log.status].toLowerCase(), log.servings !== undefined && log.planned && log.servings !== log.planned.plannedServings ? `portion ${fmtServings(log.servings)}` : '', (log.extras || []).length ? `+ ${log.extras!.length} ajout${log.extras!.length > 1 ? 's' : ''}` : '', log.status === 'replaced' && m ? `au lieu de « ${m.name} »` : ''].filter(Boolean).join(' · ')
    : m ? servingsText(m, plan) : '';
  return (
    <div className={`journal-row${log ? ` done s-${status}` : ''}`} data-meal={m?.id} data-meal-source={m?.sourceMealId} data-journal-row={m?.id || log!.id} data-status={status || 'not_logged'} data-pending={log?.pendingAnalysis ? 'true' : undefined}>
      <button className={`check-btn${log ? ` on s-${status}` : ''}`} data-check={m?.id || log!.id} disabled={!loggable}
        aria-label={!log ? `Confirmer : ${name}` : status === 'eaten_as_planned' ? `Annuler la confirmation : ${name}` : `Modifier : ${name}`} aria-pressed={!!log}
        onClick={onCheck}>
        {log ? <Icon name={STATUS_ICON[status!]} size={18} /> : null}
      </button>
      <button className="journal-main" onClick={() => (m ? openMeal(m.id) : openLog(log!))}>
        <span className="meal-cat">{time ? `${time} · ` : ''}{categoryLabel(cat)}{log ? <AnalysisChip log={log} /> : null}{(log?.photoIds || []).length ? <span className="xs muted" data-row-photos={log!.photoIds!.length}> · <Icon name="camera" size={12} /> {log!.photoIds!.length}</span> : null}</span>
        <b className="clamp2">{name}</b>
        <span className="xs muted">{sub}</span>
      </button>
      <span className="meal-kcal num" data-meal-kcal={planned ? planned.kcal.value ?? 'null' : undefined} data-kcal-consumed={consumed ? consumed.kcal.value ?? 'null' : undefined}>
        {consumed
          ? (status === 'not_eaten' ? <span className="muted xs">—</span> : consumed.kcal.value === null ? <span className="muted xs">kcal ?</span> : <>{Math.round(consumed.kcal.value)}<small> kcal{consumed.kcal.unknown ? '+?' : ''}</small></>)
          : planned && planned.kcal.value !== null ? <span className="muted"><small>prévu</small> {Math.round(planned.kcal.value)}</span> : <span className="muted xs">—</span>}
      </span>
    </div>
  );
}

/* ------------------------------ Menus ------------------------------ */

/** Menu affiché : choisi, sinon celui du jour, sinon le prochain, sinon le plus récent. */
function shownPlan(planId?: string): NutritionPlanRecord | undefined {
  const today = todayISO();
  const plans = plansSorted();
  const def = planId && plans.some((p) => p.id === planId) ? planId : (planForDate(today)?.id || plans.filter((p) => !p.supersededBy && planPhase(p, today) === 'upcoming').sort((a, b) => a.startDate.localeCompare(b.startDate))[0]?.id || plans[0]?.id);
  return plans.find((p) => p.id === def) || plans[0];
}

function MenusSpace() {
  const data = useData();
  const s = useNS();
  const has = data.nutritionPlans.length > 0;
  const plan = shownPlan(s.planId);
  return (
    <div data-menu-view={s.menuView}>
      <div className="seg menu4 mb12" role="tablist" aria-label="Menu, planification, recettes et épicerie" data-menu-pills>
        {MENU_PILLS.map(([k, l]) => <button key={k} role="tab" aria-selected={s.menuView === k} className={s.menuView === k ? 'on' : ''} data-menu-pill={k} onClick={() => { setNS({ menuView: k }); window.scrollTo(0, 0); }}>{l}</button>)}
      </div>
      {!has && s.menuView !== 'planning' && <NutritionEmpty />}
      {has && s.menuView === 'menu' && <MenuView />}
      {s.menuView === 'planning' && <PlanningView plan={plan} week={s.prepWeek} onWeek={(d) => setNS({ prepWeek: d })} />}
      {s.menuView === 'recipes' && plan && <RecipesView plan={plan} />}
      {s.menuView === 'grocery' && plan && <GroceryView plan={plan} />}
    </div>
  );
}

/**
 * BUG-OF-002 : le menu est là mais des repas importés sont introuvables sur l'appareil.
 * Récupération non destructive depuis le contenu original du menu : seuls les repas absents sont recréés.
 */
function MissingMealsBanner({ plan, date }: { plan: NutritionPlanRecord; date?: ISODate }) {
  useData();
  const [busy, setBusy] = useState(false);
  const all = missingMeals(plan);
  const miss = date ? all.filter((m) => m.date === date) : all;
  if (!miss.length) return null;
  return (
    <div className="mt8" data-plan-missing={all.length}>
      <Banner kind="warn">
        {date ? `${miss.length} repas de ce jour` : `${all.length} repas de ce menu`} {miss.length > 1 ? 'sont introuvables' : 'est introuvable'} sur cet appareil. Le menu importé est intact : ces repas peuvent être rétablis tels qu’ils étaient prévus. Vos repas modifiés et votre journal ne changent pas.
        <button className="btn sm primary block mt8" data-restore-meals disabled={busy} onClick={async () => { setBusy(true); try { const n = await restoreMissingMeals(plan.id); toast(`${n} repas rétabli${n > 1 ? 's' : ''}`); } catch (e: any) { toast(e.message); } setBusy(false); }}>Rétablir {all.length > 1 ? `les ${all.length} repas` : 'le repas'}</button>
      </Banner>
    </div>
  );
}

function MenuView() {
  const data = useData();
  const s = useNS();
  const today = todayISO();
  const plans = plansSorted();
  const plan = shownPlan(s.planId);
  void data;
  if (!plan) return null;
  const setPid = (id: string | undefined) => setNS({ planId: id, prepWeek: undefined });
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
        <p className="xs muted mt8">Valeurs <b>prévues</b>. Ce que vous mangez réellement se note dans le Journal.</p>
        {plan.planId === DEMO_NUTRITION_PLAN_ID && phase !== 'current' && !plans.some((p) => p.planId === DEMO_NUTRITION_PLAN_ID && !p.supersededBy && planPhase(p, today) === 'current') && (
          <button className="btn sm mt8" data-reload-demo onClick={async () => { try { const r = await loadNutritionDemo(); setPid(r.id); toast('Menu de démonstration chargé pour cette semaine (fictif)'); } catch (e: any) { toast(e.message); } }}>Charger la démo pour cette semaine</button>
        )}
      </div>
      <MissingMealsBanner plan={plan} />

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

      <button className="btn sm block ghost mt12" data-goto-recipes onClick={() => setNS({ menuView: 'recipes' })}><Icon name="list" /> Recettes du menu ({plan.content.recipes.length}) ›</button>

      <div className="section" data-plan-list>
        <div className="section-title"><h3>Tous les menus</h3></div>
        {groups.filter((g) => g.list.length).map((g) => (
          <div key={g.k} className="mt8" data-plan-group={g.k}>
            <div className="xs muted bold mb8">{g.l}</div>
            <div className="card tight">
              {g.list.map((p) => {
                const shown = p.id === plan.id;
                return (
                  <button key={p.id} className={`plan-row${shown ? ' selected' : ''}`} data-plan-item={p.id} aria-current={shown ? 'true' : undefined}
                    onClick={() => { setPid(p.id); document.querySelector('[data-menu-plan]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <b className="ellipsis" style={{ display: 'block' }}>{p.name}</b>
                      <span className="xs muted">{formatShort(p.startDate)} → {formatShort(p.endDate)} · {p.content.recipes.length} recette{p.content.recipes.length > 1 ? 's' : ''} · v{p.importSeq}{p.supersededBy ? ' · remplacé' : ''}{p.isDemo ? ' · fictif' : ''}</span>
                    </span>
                    {shown ? <span className="xs bold" style={{ color: 'var(--sage-d)' }}>affiché</span> : <Icon name="chev" size={14} />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <button className="btn sm danger mt12" onClick={async () => {
          if (!(await confirmDialog(`Supprimer le menu « ${plan.name} » ?`, 'Le menu et ses repas prévus seront supprimés de cet appareil. Les repas déjà notés dans le journal sont conservés. Les jours que d’autres menus lui avaient laissés leur seront rendus. Vos données d’entraînement et de Wellness ne sont pas touchées.' + planDeleteText(plan, data.mealPreps, plans.find((p) => p.supersededBy === plan.id)), { ok: 'Supprimer', danger: true }))) return;
          await deletePlan(plan.id); setPid(undefined); toast('Menu supprimé');
        }}><Icon name="trash" /> Supprimer ce menu</button>
      </div>
    </div>
  );
}

/* ------------------------------ Feuilles (repas, consommation, ajout) ------------------------------ */

type SheetState =
  | { kind: 'meal'; id: string }
  | { kind: 'log'; draft: MealConsumptionRecord; isNew: boolean }
  | { kind: 'add'; planRecordId: string; date: ISODate; libraryId?: string }
  | { kind: 'spontaneous'; date: ISODate; photoFirst?: boolean }
  | { kind: 'choice'; date: ISODate }
  | { kind: 'recent'; date: ISODate }
  | { kind: 'hungry'; shown?: number }
  | { kind: 'hungryUse'; entryId: string; shown?: number };
let sheetSet: ((s: SheetState | null) => void) | null = null;
export function openMeal(id: string) { sheetSet?.({ kind: 'meal', id }); }
export function openAdd(planRecordId: string, date: ISODate, libraryId?: string) { sheetSet?.({ kind: 'add', planRecordId, date, libraryId }); }
function openSpontaneous(date: ISODate, photoFirst = false) { sheetSet?.({ kind: 'spontaneous', date, photoFirst }); }
/** Ajout rapide (V1.2.3) : bibliothèque, repas récent, description libre ou photo. */
function openAddChoice(date: ISODate) { sheetSet?.({ kind: 'choice', date }); }
/** « J'ai faim » (V1.2.5) : même feuille depuis Aujourd'hui et le Journal. */
function openHungry() { sheetSet?.({ kind: 'hungry' }); }
/** Correction d'une consommation (ou création avec options : portion différente, remplacement, ajout). */
function openLog(log: MealConsumptionRecord, _m?: PlannedMealRecord, isNew = false) { sheetSet?.({ kind: 'log', draft: JSON.parse(JSON.stringify(log)), isNew }); }
/** Demande d'analyse individuelle : ouvre l'écran Analyses avec ce repas sélectionné et la demande prête. */
function requestAnalysis(logId: string) { sheetSet?.(null); go({ name: 'nutritionAnalyses', select: [logId] }); }

export function MealSheetHost() {
  const [s, set] = useState<SheetState | null>(null);
  useEffect(() => { sheetSet = set; return () => { sheetSet = null; }; }, []);
  if (!s) return null;
  const close = () => set(null);
  if (s.kind === 'meal') return <MealSheet id={s.id} onClose={close} />;
  if (s.kind === 'log') return <LogSheet initial={s.draft} isNew={s.isNew} onClose={close} />;
  if (s.kind === 'add') return <AddMealSheet planRecordId={s.planRecordId} date={s.date} libraryId={s.libraryId} onClose={close} />;
  if (s.kind === 'choice') return <AddChoiceSheet date={s.date} onClose={close} onPick={(k) => {
    if (k === 'library') { close(); go({ name: 'nutritionLibrary', pick: { date: s.date } }); }
    else if (k === 'recent') set({ kind: 'recent', date: s.date });
    else set({ kind: 'spontaneous', date: s.date, photoFirst: k === 'photo' });
  }} />;
  if (s.kind === 'recent') return <RecentSheet date={s.date} onClose={close} />;
  if (s.kind === 'hungry') return <HungrySheet shown={s.shown} onClose={close} onShow={(shown) => set({ kind: 'hungry', shown })} onOther={() => set({ kind: 'choice', date: todayISO() })}
    onPick={(x) => set(x.kind === 'planned' ? { kind: 'meal', id: x.meal.id } : { kind: 'hungryUse', entryId: x.entry.id, shown: s.shown })} />;
  if (s.kind === 'hungryUse') {
    const e = byId(s.entryId); if (!e) return null;
    const category = defaultCategory(new Date(), e);
    return <UseEntrySheet e={e} pick={{ date: todayISO(), category }} onClose={() => set({ kind: 'hungry', shown: s.shown })} onDone={close} onOpenEntry={() => { close(); go({ name: 'libraryEntry', id: e.id, category }); }} />;
  }
  return <SpontaneousSheet key={s.photoFirst ? 'photo' : 'text'} date={s.date} photoFirst={s.photoFirst} onClose={close} />;
}

function AddChoiceSheet({ date, onClose, onPick }: { date: ISODate; onClose: () => void; onPick: (k: 'library' | 'recent' | 'describe' | 'photo') => void }) {
  const data = useData();
  const nLib = data.foodLibrary.filter((e) => !e.archived).length;
  const choices: { k: 'library' | 'recent' | 'describe' | 'photo'; icon: string; t: string; d: string }[] = [
    { k: 'library', icon: 'book', t: 'Ma bibliothèque', d: nLib ? `${nLib} aliment${nLib > 1 ? 's' : ''}, produits, recettes et repas habituels` : 'Vos aliments, produits, recettes et repas habituels' },
    { k: 'recent', icon: 'list', t: 'Repas récent', d: 'Reprendre un repas déjà noté' },
    { k: 'describe', icon: 'edit', t: 'Description libre', d: 'En mots simples, sans calcul' },
    { k: 'photo', icon: 'camera', t: 'Photo', d: 'Du repas ou de l’étiquette, à analyser plus tard' },
  ];
  return (
    <Sheet title="Ajouter un repas" onClose={onClose}>
      <div data-add-choice-sheet={date}>
        <p className="xs muted">{formatDayShort(date)} · hors menu</p>
        <div className="add-choices mt12">
          {choices.map((c) => <button key={c.k} className="add-choice" data-add-choice={c.k} {...(c.k === 'describe' ? { 'data-add-spontaneous': '' } : {})} onClick={() => onPick(c.k)}><Icon name={c.icon} size={22} /><span><b>{c.t}</b><span className="xs muted">{c.d}</span></span></button>)}
        </div>
      </div>
    </Sheet>
  );
}

function MealSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const data = useData();
  const m = data.nutritionMeals.find((x) => x.id === id);
  const [mode, setMode] = useState<'detail' | 'move' | 'swap' | 'portion' | 'replace'>('detail');
  const [servings, setServ] = useState<number>(m?.personalServings ?? 1);
  const [moveDate, setMoveDate] = useState<ISODate | undefined>(m?.date);
  const [moveCat, setMoveCat] = useState<MealCategory | undefined>(m?.category);
  if (!m) return null;
  const plan = data.nutritionPlans.find((p) => p.id === m.planRecordId);
  const r = recipeOf(plan, m.recipeId);
  const t = mealTotals(m);
  const log = logForMeal(m.id);
  const locked = isLocked(m);
  const loggable = canLog(m.date);
  const run = async (f: () => Promise<unknown>, msg: string) => { try { await f(); toast(msg); setMode('detail'); } catch (e: any) { toast(e.message); } };
  const leftoverTargets = (m.household?.leftoverFor || []).map((sid) => mealBySource(m.planRecordId, sid)).filter(Boolean) as PlannedMealRecord[];
  const leftoverSource = mealBySource(m.planRecordId, m.leftoverFrom);
  const dates = movableDates(m);
  const edit = (patch: Partial<MealConsumptionRecord>) => { try { const d = draftFor(m.id); openLog({ ...d, ...patch }, m, !log); } catch (e: any) { toast(e.message); } };
  return (
    <Sheet title={m.name} onClose={onClose}>
      <div data-meal-sheet={m.id}>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="chip">{categoryLabel(m.category)}{m.time ? ` · ${m.time}` : ''}</span><span className="chip">{formatDayShort(m.date)}</span>
          {log ? <span className={`chip consumed s-${log.status}`} data-meal-status={log.status}>{CONSUMPTION_LABELS[log.status]}</span> : <PlannedChip label={loggable ? 'Prévu · non renseigné' : 'Prévu'} />}
          {log?.pendingAnalysis && <span className="chip pending">À analyser</span>}
          {m.removed && <span className="chip skipped">Retiré</span>}
        </div>
        {m.description && <p className="small muted mt8">{m.description}</p>}

        {mode === 'detail' && (
          <>
            {loggable && !m.removed && (
              <div className="card tight mt12" data-consumption>
                <div className="small bold mb8">Ce que j’ai mangé</div>
                {!log ? (
                  <div className="grid2">
                    <button className="btn sm primary" data-eat-planned onClick={() => run(() => confirmMeal(m.id), 'Repas confirmé')}><Icon name="check" /> Comme prévu</button>
                    <button className="btn sm" data-eat-portion onClick={() => edit({ status: 'eaten_modified' })}><Icon name="edit" /> Autre portion</button>
                    <button className="btn sm" data-eat-replace onClick={() => edit({ status: 'replaced', name: '', ownValues: undefined, pendingAnalysis: true })}><Icon name="swap" /> Remplacé</button>
                    <button className="btn sm" data-eat-none onClick={() => run(() => markNotEaten(m.id), 'Noté : pas mangé')}><Icon name="close" /> Pas mangé</button>
                    <button className="btn sm" style={{ gridColumn: 'span 2' }} data-eat-extra onClick={() => edit({ status: 'eaten_modified', extras: [{ name: '', values: emptyValues() }] })}><Icon name="plus" /> Comme prévu + un aliment ou complément</button>
                  </div>
                ) : (
                  <>
                    <LogSummary log={log} />
                    <div className="grid2 mt12">
                      <button className="btn sm" data-edit-log onClick={() => openLog(log, m)}><Icon name="edit" /> Corriger</button>
                      <button className="btn sm" data-unconfirm onClick={async () => { if (log.status !== 'eaten_as_planned' && !(await confirmDialog('Annuler cette consommation ?', 'Le repas redeviendra « non renseigné ». Les corrections notées seront perdues.', { ok: 'Annuler la consommation', danger: true }))) return; await unconfirm(log.id); toast('Confirmation annulée'); }}><Icon name="history" /> Annuler</button>
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="card tight mt12">
              <div className="small bold mb8">Valeurs prévues pour ma portion</div>
              <MacroGrid totals={t} />
              <p className="xs muted mt8" data-values-source>{valuesSourceText(m)}</p>
            </div>
            <div className="card tight mt12" data-portions>
              <div className="small bold">Portions</div>
              <PortionBreakdown m={m} plan={plan} recipe={r} leftoverTargets={leftoverTargets} />
              {leftoverSource && <p className="small muted mt8" data-leftover-from>Restants du repas « {leftoverSource.name} » ({formatDayShort(leftoverSource.date)}).</p>}
            </div>
            <FamilyPrepCard m={m} plan={plan} />
            {(m.items || []).length > 0 && (
              <div className="card tight mt12"><div className="small bold mb8">Aliments</div>{m.items!.map((it, i) => <p key={i} className="small">• {it.name}{typeof it.quantity === 'number' ? ` — ${it.quantity}${it.unit ? ` ${it.unit}` : ''}` : ''} <span className="muted">({fmtValue(it.values.kcal, 'kcal')})</span></p>)}</div>
            )}
            {(r || m.libraryRecipe) && <button className="btn block mt12" data-open-recipe onClick={() => { onClose(); go(r ? { name: 'nutritionRecipe', planRecordId: m.planRecordId, recipeId: r.id, mealId: m.id } : { name: 'nutritionRecipe', planRecordId: m.planRecordId, libraryId: m.libraryRecipe!.entryId, mealId: m.id }); }}><Icon name="list" /> Voir la recette</button>}
            {m.notes && <p className="small muted mt12">{m.notes}</p>}
            <details className="mt12" data-planning open={!loggable}>
              <summary className="small bold" style={{ color: 'var(--sage-d)' }}>Modifier la planification ›</summary>
              {locked && <p className="xs muted mt8" data-locked>Repas déjà documenté dans le journal : annulez la confirmation pour le replanifier.</p>}
              {!m.removed ? (
                <div className="grid2 mt8">
                  <button className="btn sm" disabled={locked} onClick={() => setMode('portion')}><Icon name="edit" /> Portion prévue</button>
                  <button className="btn sm" disabled={locked} onClick={() => setMode('move')}><Icon name="calendar" /> Déplacer</button>
                  <button className="btn sm" disabled={locked} onClick={() => setMode('swap')}><Icon name="swap" /> Interchanger</button>
                  <button className="btn sm" disabled={locked} data-open-replace onClick={() => setMode('replace')}><Icon name="edit" /> Remplacer</button>
                  <button className="btn sm" disabled={locked || !dates.includes(addDays(m.date, 1))} onClick={() => run(() => postponeMeal(m.id), 'Repas reporté au lendemain')}><Icon name="history" /> Reporter</button>
                  <button className="btn sm danger" disabled={locked} onClick={() => run(async () => { await removeMeal(m.id); }, 'Repas retiré du menu')}><Icon name="trash" /> Retirer du menu</button>
                </div>
              ) : <button className="btn block mt8" onClick={() => run(() => restoreMeal(m.id), 'Repas rétabli')}>Rétablir dans le menu</button>}
            </details>
            {(m.changes.length > 0 || (log?.changes.length ?? 0) > 0) && (
              <details className="mt12" data-meal-history>
                <summary className="small bold" style={{ color: 'var(--sage-d)' }}>Historique ({m.changes.length + (log?.changes.length ?? 0)}) ›</summary>
                {[...m.changes.map((c) => ({ at: c.at, d: `Menu : ${c.detail}` })), ...(log?.changes || []).map((c) => ({ at: c.at, d: `Journal : ${c.detail}` }))].sort((a, b) => a.at.localeCompare(b.at)).map((c, i) => <p key={i} className="xs muted mt8">{new Date(c.at).toLocaleString('fr-CA')} — {c.d}</p>)}
              </details>
            )}
          </>
        )}

        {mode === 'portion' && (
          <div className="card tight mt12" data-portion-editor>
            <div className="small bold">Ma portion prévue</div>
            <Stepper value={servings} onChange={setServ} label="Portion personnelle prévue" />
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

        {mode === 'replace' && <ReplaceEditor m={m} plan={plan} onDone={() => setMode('detail')} />}

        {mode === 'swap' && (
          <div className="mt12" data-swap-editor>
            <div className="small bold mb8">Interchanger avec…</div>
            <div className="recipe-grid">{mealsOfPlan(m.planRecordId).filter((x) => x.id !== m.id && !isLocked(x)).map((x) => (
              <RecipeTile key={x.id} data-swap-with={x.id} data-swap-source={x.sourceMealId || ''} name={x.name} onClick={() => run(() => swapMeals(m.id, x.id), 'Repas interchangés')}
                meta={<><span>{formatDayShort(x.date)}</span><span>{categoryLabel(x.category)}{x.time ? ` · ${x.time}` : ''}</span><span>{fmtTotal(mealTotals(x).kcal, 'kcal')}</span></>} />
            ))}</div>
            <button className="btn sm mt12" onClick={() => setMode('detail')}>Annuler</button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** Répartition explicite des portions d'un repas (moi, autres membres, restants). */
function PortionBreakdown({ m, plan, recipe, leftoverTargets }: { m: PlannedMealRecord; plan?: NutritionPlanRecord; recipe?: Recipe; leftoverTargets: PlannedMealRecord[] }) {
  const mine = m.personalServings ?? 1;
  const prep = preparationOf(m, plan);
  const made = prep.kind === 'prepared' ? prep.prepared : recipe?.servings ?? 0;
  const others = m.household?.portions || [];
  const left = m.household?.leftoverServings;
  return (
    <>
      <table className="portion-table mt8">
        <tbody>
          <tr data-personal-servings={mine}><th>Moi</th><td><b>{fmtServings(mine)}</b> portion{mine > 1 ? 's' : ''}{m.originalServings !== undefined && m.originalServings !== m.personalServings ? <span className="muted xs"> (menu : {fmtServings(m.originalServings)})</span> : null}</td></tr>
          {others.map((p) => <tr key={p.memberId} data-member-portion={p.memberId}><th>{memberLabel(plan, p.memberId)}</th><td>{fmtServings(p.servings)} portion{p.servings > 1 ? 's' : ''}</td></tr>)}
          {left !== undefined && <tr data-leftover-servings><th>Restants</th><td>{fmtServings(left)} portion{left > 1 ? 's' : ''}{leftoverTargets.length ? <span className="muted xs"> → {leftoverTargets.map((x) => `${categoryLabel(x.category)} du ${formatDayShort(x.date)}`).join(', ')}</span> : null}</td></tr>}
          {recipe && prep.kind !== 'leftover' && <tr className="total" data-prepared-row={made}><th>Recette</th><td>{fmtServings(made)} portion{made > 1 ? 's' : ''} préparée{made > 1 ? 's' : ''}{made !== recipe.servings ? <span className="muted xs"> (rendement d’origine : {fmtServings(recipe.servings)})</span> : recipe.totalQuantity ? <span className="muted xs"> ({recipe.totalQuantity.amount} {recipe.totalQuantity.unit})</span> : null}</td></tr>}
        </tbody>
      </table>
      {m.household?.servingsServed !== undefined && <p className="xs muted mt8" data-household-served>Repas familial : {fmtServings(m.household.servingsServed)} portion{m.household.servingsServed > 1 ? 's' : ''} servie{m.household.servingsServed > 1 ? 's' : ''}.</p>}
      <p className="xs muted mt8">Seule ma portion compte dans mes apports, jamais la recette entière.</p>
    </>
  );
}

function LogSummary({ log }: { log: MealConsumptionRecord }) {
  const t = logTotals(log);
  return (
    <div data-log-summary={log.status}>
      {log.status === 'not_eaten' ? <p className="small">Noté : pas mangé.</p> : (
        <>
          {log.status === 'replaced' && <p className="small">Remplacé par <b>{log.name}</b>{log.description ? <span className="muted"> — {log.description}</span> : null}</p>}
          {log.servings !== undefined && <p className="small" data-consumed-servings={log.servings}>Portion mangée : <b>{fmtServings(log.servings)}</b>{log.planned && log.servings !== log.planned.plannedServings ? <span className="muted"> (prévu {fmtServings(log.planned.plannedServings)})</span> : null}</p>}
          {(log.extras || []).map((e, i) => <p key={i} className="small">+ {e.name} <span className="muted">({fmtValue(e.values.kcal, 'kcal')})</span></p>)}
          <div className="mt8"><MacroGrid totals={t} word={{ kcal: 'mangée', proteinG: 'mangées', carbsG: 'mangés', fatG: 'mangés', fiberG: 'mangées' }} /></div>
          {log.quantities && <p className="xs muted mt8">Quantités : {log.quantities}</p>}
          <PhotoStrip log={log} />
          {(isAnalyzable(log) || log.analysis) && <AnalysisPanel log={log} onRequest={() => requestAnalysis(log.id)} />}
          {log.library && <p className="xs muted mt8" data-log-library={log.library.entryId}>Depuis ma bibliothèque : {log.library.label} (valeurs de la version {log.library.version}, figées).</p>}
          <SaveToLibraryButton log={log} />
        </>
      )}
    </div>
  );
}

function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="row mt12" style={{ gap: 8 }}>
      <button className="btn sm" aria-label="Diminuer d’un quart de portion" onClick={() => onChange(Math.max(0.25, Math.round((value - 0.25) * 100) / 100))}>−</button>
      <input type="number" inputMode="decimal" step="0.25" min="0.05" aria-label={label} value={value} onChange={(e: any) => onChange(Number(String(e.target.value).replace(',', '.')))} style={{ textAlign: 'center', fontWeight: 650 }} />
      <button className="btn sm" aria-label="Augmenter d’un quart de portion" onClick={() => onChange(Math.round((value + 0.25) * 100) / 100)}>+</button>
    </div>
  );
}

const emptyValues = (): NutritionValues => ({ kcal: null, proteinG: null, carbsG: null, fatG: null, source: 'manual' });
const hasValues = (v?: NutritionValues) => !!v && MACROS.some((k) => typeof (v as any)[k] === 'number');

/** Saisie facultative des valeurs : un champ vide reste inconnu (jamais zéro). */
function ValuesFields({ value, onChange, prefix }: { value?: NutritionValues; onChange: (v: NutritionValues) => void; prefix: string }) {
  const v = value || emptyValues();
  const set = (k: MacroKey, raw: string) => { const x = raw.trim() === '' ? null : Number(raw.replace(',', '.')); onChange({ ...v, [k]: x === null || isNaN(x) || x < 0 ? null : x, source: 'manual' }); };
  return (
    <div className="values-fields">
      {(['kcal', 'proteinG', 'carbsG', 'fatG'] as MacroKey[]).map((k) => (
        <label key={k}><span>{k === 'kcal' ? 'kcal' : MACRO_LABEL[k].slice(0, 4) + '. (g)'}</span>
          <input type="number" inputMode="decimal" min="0" data-value-input={`${prefix}-${k}`} value={typeof (v as any)[k] === 'number' ? (v as any)[k] : ''} placeholder="?" onChange={(e: any) => set(k, e.target.value)} />
        </label>
      ))}
    </div>
  );
}

function ExtrasEditor({ extras, onChange }: { extras: FoodItemPortion[]; onChange: (x: FoodItemPortion[]) => void }) {
  return (
    <div data-extras>
      {extras.map((e, i) => (
        <div key={i} className="extra-item">
          <div className="row" style={{ gap: 8 }}>
            <input className="grow" value={e.name} data-extra-name={i} placeholder="ex. Protéine en poudre, banane…" onChange={(ev: any) => onChange(extras.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)))} />
            <button className="icon-btn plain" aria-label="Retirer cet aliment" onClick={() => onChange(extras.filter((_, j) => j !== i))}><Icon name="trash" size={18} /></button>
          </div>
          <ValuesFields value={e.values} prefix={`extra${i}`} onChange={(v) => onChange(extras.map((x, j) => (j === i ? { ...x, values: v } : x)))} />
        </div>
      ))}
      <button className="btn sm mt8" data-add-extra onClick={() => onChange([...extras, { name: '', values: emptyValues() }])}><Icon name="plus" /> Aliment ou complément</button>
    </div>
  );
}

/** Correction ou création détaillée d'une consommation (repas du menu ou hors menu). */
function LogSheet({ initial, isNew, onClose }: { initial: MealConsumptionRecord; isNew: boolean; onClose: () => void }) {
  const [d, setD] = useState<MealConsumptionRecord>(initial);
  const [busy, setBusy] = useState(false);
  const [ph, setPh] = useState<PhotoEdit>(() => photoEditFor(initial));
  const stored = useData().nutritionLogs.find((l) => l.id === initial.id);
  const planned = d.origin === 'planned';
  const set = (p: Partial<MealConsumptionRecord>) => setD({ ...d, ...p });
  const preview = logTotals({ ...d, status: d.status === 'eaten_as_planned' ? 'eaten_modified' : d.status });
  const save = async () => {
    setBusy(true);
    try {
      let x = d;
      if (planned && d.status === 'replaced' && !d.name.trim()) throw new Error('Indiquez ce que vous avez mangé à la place (une description suffit).');
      if ((d.status === 'replaced' || d.status === 'eaten') && !hasValues(d.ownValues) && !d.pendingAnalysis) x = { ...d, pendingAnalysis: true };
      x = { ...x, extras: (x.extras || []).filter((e) => e.name.trim() || hasValues(e.values)) };
      const own = x.status === 'replaced' || x.status === 'eaten';
      await saveLog(x, undefined, own ? { put: ph.added.map((p) => ({ ...p, logId: x.id })), del: ph.removed } : {});
      toast(isNew ? 'Repas noté' : 'Consommation corrigée');
      onClose();
    } catch (e: any) { toast(e.message); }
    setBusy(false);
  };
  const statusOpts: { v: ConsumptionStatus; l: string }[] = planned ? [{ v: 'eaten_modified', l: 'Mangé' }, { v: 'replaced', l: 'Remplacé' }, { v: 'not_eaten', l: 'Pas mangé' }] : [];
  const segVal: ConsumptionStatus = d.status === 'eaten_as_planned' ? 'eaten_modified' : d.status;
  return (
    <Sheet title={planned ? (d.planned?.name || d.name) : 'Repas hors menu'} onClose={onClose}>
      <div data-log-sheet={d.id}>
        <p className="xs muted">{formatDayShort(d.date)} · {categoryLabel(d.category)}{d.time ? ` · ${d.time}` : ''}</p>
        {planned && <div className="mt12"><Seg options={statusOpts} value={segVal} onChange={(v) => set({ status: v, ...(v === 'replaced' && d.name === d.planned?.name ? { name: '' } : {}), ...(v !== 'replaced' && d.planned ? { name: d.planned.name } : {}) })} /></div>}

        {(d.status === 'eaten_as_planned' || d.status === 'eaten_modified') && (
          <div className="card tight mt12" data-consumed-portion>
            <div className="small bold">Portion mangée</div>
            <Stepper value={d.servings ?? d.planned?.plannedServings ?? 1} onChange={(n) => set({ servings: n })} label="Portion mangée" />
            <p className="xs muted mt8">Prévu : {fmtServings(d.planned?.plannedServings)} portion. Fractions acceptées.</p>
          </div>
        )}

        {(d.status === 'replaced' || d.status === 'eaten') && (
          <div className="card tight mt12" data-replacement>
            <div className="field" style={{ marginTop: 0 }}><label>{d.status === 'replaced' ? 'Mangé à la place' : 'Nom du repas'}</label><input value={d.name} data-log-name onChange={(e: any) => set({ name: e.target.value })} placeholder="ex. Sandwich au poulet du café" /></div>
            {d.status === 'eaten' && (
              <div className="grid2 mt8">
                <div className="field" style={{ marginTop: 0 }}><label>Catégorie</label><select value={d.category} onChange={(e: any) => set({ category: e.target.value })}>{MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{MEAL_CATEGORY_LABELS[c]}</option>)}</select></div>
                <div className="field" style={{ marginTop: 0 }}><label>Heure</label><input type="time" value={d.time || ''} onChange={(e: any) => set({ time: e.target.value || undefined })} /></div>
              </div>
            )}
            <div className="field"><label>Description (facultatif)</label><textarea value={d.description || ''} data-log-description onChange={(e: any) => set({ description: e.target.value })} placeholder="Ce que contenait le repas…" style={{ minHeight: 64 }} /></div>
            <div className="field"><label>Quantités approximatives (facultatif)</label><input value={d.quantities || ''} data-log-quantities onChange={(e: any) => set({ quantities: e.target.value })} placeholder="ex. 1 bol, environ 150 g de poulet" /></div>
            <div className="small bold mt12">Photos (facultatif)</div>
            <PhotoPicker value={ph} onChange={setPh} />
            <div className="small bold mt12">Valeurs, si vous les connaissez</div>
            <ValuesFields value={d.ownValues} prefix="own" onChange={(v) => set({ ownValues: v, pendingAnalysis: hasValues(v) ? d.pendingAnalysis && !hasValues(d.ownValues) ? false : d.pendingAnalysis : true })} />
            <label className="row mt12" style={{ gap: 10 }}><input type="checkbox" data-pending-toggle checked={!!d.pendingAnalysis} onChange={(e: any) => set({ pendingAnalysis: e.target.checked })} style={{ width: 22, height: 22 }} /><span className="small">À analyser plus tard (sans calcul à faire)</span></label>
          </div>
        )}

        {d.status !== 'not_eaten' && (
          <div className="card tight mt12">
            <div className="small bold">Ajouts</div>
            <p className="xs muted">Un aliment ou un complément en plus du repas.</p>
            <ExtrasEditor extras={d.extras || []} onChange={(x) => set({ extras: x })} />
          </div>
        )}

        {!isNew && stored && (isAnalyzable(stored) || stored.analysis) && <AnalysisPanel log={stored} onRequest={() => requestAnalysis(stored.id)} />}
        {!isNew && stored && <SaveToLibraryButton log={stored} />}

        {d.status !== 'not_eaten' && <div className="card tight mt12" data-log-preview><div className="small bold mb8">Valeurs notées</div><MacroGrid totals={preview} word={{}} /></div>}

        <div className="btn-row mt16">
          {!isNew && <button className="btn danger" data-delete-log aria-label={planned ? 'Annuler cette consommation' : 'Supprimer ce repas'} onClick={async () => { if (!(await confirmDialog(planned ? 'Annuler cette consommation ?' : 'Supprimer ce repas hors menu ?', planned ? 'Le repas redeviendra « non renseigné ».' : undefined, { ok: planned ? 'Annuler la consommation' : 'Supprimer', danger: true }))) return; await unconfirm(d.id); toast(planned ? 'Confirmation annulée' : 'Repas supprimé'); onClose(); }}><Icon name="trash" /></button>}
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn primary" data-save-log disabled={busy} onClick={save}>Enregistrer</button>
        </div>
      </div>
    </Sheet>
  );
}

function SpontaneousSheet({ date, onClose, photoFirst }: { date: ISODate; onClose: () => void; photoFirst?: boolean }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState<MealCategory>('snack_pm');
  const [time, setTime] = useState('');
  const [vals, setVals] = useState<NutritionValues>(emptyValues());
  const [qty, setQty] = useState('');
  const [ph, setPh] = useState<PhotoEdit>({ existing: [], removed: [], added: [] });
  const [d, setD] = useState<ISODate>(date);
  const today = todayISO();
  return (
    <Sheet title="Repas hors menu" onClose={onClose}>
      <div data-spontaneous>
        <p className="xs muted">Un repas ou une collation qui n’était pas au menu. Une description ou une photo suffit : les valeurs sont facultatives.</p>
        {photoFirst && <div className="mt12" data-photo-first><div className="small bold">Photo du repas ou de l’étiquette</div><PhotoPicker value={ph} onChange={setPh} /></div>}
        <div className="field"><label>Journée</label><input type="date" value={d} max={today} onChange={(e: any) => setD(e.target.value)} /></div>
        <div className="field"><label>Nom (facultatif)</label><input value={name} data-spont-name onChange={(e: any) => setName(e.target.value)} placeholder="ex. Muffin et café au lait" /></div>
        <div className="grid2 mt12">
          <div className="field" style={{ marginTop: 0 }}><label>Catégorie</label><select value={cat} onChange={(e: any) => setCat(e.target.value)}>{MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{MEAL_CATEGORY_LABELS[c]}</option>)}</select></div>
          <div className="field" style={{ marginTop: 0 }}><label>Heure (facultatif)</label><input type="time" value={time} onChange={(e: any) => setTime(e.target.value)} /></div>
        </div>
        <div className="field"><label>Description (facultatif)</label><textarea value={desc} data-spont-description onChange={(e: any) => setDesc(e.target.value)} placeholder="Ce que j’ai mangé, en mots simples" style={{ minHeight: 64 }} /></div>
        <div className="field"><label>Quantités approximatives (facultatif)</label><input value={qty} data-spont-quantities onChange={(e: any) => setQty(e.target.value)} placeholder="ex. 1 assiette, 2 tranches" /></div>
        {!photoFirst && <><div className="small bold mt12">Photos (facultatif)</div>
        <PhotoPicker value={ph} onChange={setPh} /></>}
        <div className="small bold mt12">Valeurs, si vous les connaissez</div>
        <ValuesFields value={vals} prefix="spont" onChange={setVals} />
        <p className="xs muted mt8">{hasValues(vals) ? 'Les valeurs vides restent inconnues.' : 'Sans valeurs, le repas sera marqué « À analyser » : rien n’est inventé.'}</p>
        <div className="btn-row mt16"><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" data-save-spontaneous onClick={async () => {
          try { await addSpontaneous({ date: d, category: cat, time: time || undefined, name, description: desc, quantities: qty, values: hasValues(vals) ? vals : undefined, photos: ph.added }); toast('Repas hors menu noté'); onClose(); } catch (e: any) { toast(e.message); }
        }}>Enregistrer</button></div>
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

function AddMealSheet({ planRecordId, date, libraryId, onClose }: { planRecordId: string; date: ISODate; libraryId?: string; onClose: () => void }) {
  const data = useData();
  const plan = data.nutritionPlans.find((p) => p.id === planRecordId);
  const [recipeId, setRecipeId] = useState<string>(libraryId ? `lib:${libraryId}` : '');
  const lib = libraryRecipes();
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
        <div className="field"><label>Recette (menu ou ma bibliothèque)</label>
          <select value={recipeId} data-add-recipe onChange={(e: any) => setRecipeId(e.target.value)}><option value="">— Aucune (nom libre) —</option><optgroup label="Recettes du menu">{plan.content.recipes.map((r: Recipe) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>{lib.length > 0 && <optgroup label="Ma bibliothèque">{lib.map((e) => <option key={e.id} value={`lib:${e.id}`}>{e.name}</option>)}</optgroup>}</select>
        </div>
        {!recipeId && <div className="field"><label>Nom du repas</label><input value={name} data-add-name onChange={(e: any) => setName(e.target.value)} placeholder="ex. Yogourt grec et petits fruits" /></div>}
        <div className="grid2 mt12">
          <div className="field"><label>Catégorie</label><select value={cat} onChange={(e: any) => setCat(e.target.value)}>{MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{MEAL_CATEGORY_LABELS[c]}</option>)}</select></div>
          <div className="field" style={{ marginTop: 0 }}><label>Heure (facultatif)</label><input type="time" value={time} onChange={(e: any) => setTime(e.target.value)} /></div>
        </div>
        <div className="field"><label>Ma portion</label><input type="number" inputMode="decimal" step="0.25" min="0.05" value={serv} onChange={(e: any) => setServ(Number(e.target.value))} /></div>
        {!recipeId && <p className="xs muted mt8">Sans recette, les valeurs restent « non renseignées » (rien n’est inventé).</p>}
        <div className="btn-row mt16"><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" data-confirm-add onClick={async () => {
          try { const isLib = recipeId.startsWith('lib:'); await addMeal(planRecordId, { date: d, category: cat, time: time || undefined, name, recipeId: !isLib && recipeId ? recipeId : undefined, libraryId: isLib ? recipeId.slice(4) : undefined, servings: serv }); toast('Repas ajouté au menu'); onClose(); } catch (e: any) { toast(e.message); }
        }}>Ajouter</button></div>
      </div>
    </Sheet>
  );
}

/* ------------------------------ Recette ------------------------------ */

/** Repas ou collation, déduit des repas prévus qui utilisent la recette (une recette n'a pas de type en soi). */
const SNACK_CATEGORIES: MealCategory[] = ['snack_am', 'snack_pm', 'snack_evening', 'pre_workout', 'during_workout'];
export function recipeKinds(cats: MealCategory[]): ('meal' | 'snack')[] {
  const out: ('meal' | 'snack')[] = [];
  if (cats.some((c) => !SNACK_CATEGORIES.includes(c))) out.push('meal');
  if (cats.some((c) => SNACK_CATEGORIES.includes(c))) out.push('snack');
  return out;
}

/** Recette d'un menu → bibliothèque personnelle (jamais automatique ; sans doublon). */
export function RecipeLibraryLink({ plan, r }: { plan: NutritionPlanRecord; r: Recipe }) {
  useData();
  const ex = libraryEntryForRecipe(plan, r);
  if (ex) return (
    <div className="card tight mt12 row between" style={{ gap: 8 }} data-recipe-library-state="present">
      <span className="small row" style={{ gap: 8 }}><Icon name="check" size={18} /><span><b>Déjà dans ma bibliothèque</b>{ex.name !== r.name ? ` (« ${ex.name} »)` : ''}</span></span>
      <button className="btn sm ghost" data-recipe-in-library={ex.id} onClick={() => go({ name: 'libraryEntry', id: ex.id })}>Voir ›</button>
    </div>
  );
  return <button className="btn sm block mt12" data-recipe-to-library onClick={async () => { try { const before = libraryEntryForRecipe(plan, r); await addMenuRecipe(plan, r); toast(before ? 'Déjà dans ma bibliothèque : rien n’a été dupliqué' : 'Recette ajoutée à ma bibliothèque'); } catch (e: any) { toast(e.message); } }}><Icon name="book" /> Ajouter à ma bibliothèque</button>;
}

export function valuesToTotals(v: Recipe['perServing']): Totals {
  return mealTotals({ mealValues: v, personalServings: 1, originalServings: 1 });
}

/* ------------------------------ Import du menu (Coaching) ------------------------------ */

/** Effet d'une réimportation sur les préparations (MP-A3), avant de confirmer. */
function PrepMergeNote({ pm }: { pm: PrepMerge }) {
  const names = pm.kept.map((r) => r.name);
  return (
    <div className="card tight" data-import-preps-merge data-kept={pm.kept.length} data-added={pm.added} data-replaced={pm.updated} data-deleted={pm.del.length}>
      <div className="small bold">Vos préparations culinaires</div>
      {pm.absent ? <p className="small muted mt8">Ce fichier n’en contient pas : celles déjà planifiées sont conservées.</p> : (
        <>
          <p className="small muted mt8">{pm.added} nouvelle(s) · {pm.updated} mise(s) à jour · {pm.del.length} retirée(s) du menu.</p>
          {names.length > 0 && <p className="small muted mt8">Conservées sans doublon (terminées ou modifiées par vous) : {names.slice(0, 6).join(', ')}{names.length > 6 ? ` et ${names.length - 6} autre(s)` : ''}.</p>}
          {pm.deduped.length > 0 && <p className="small muted mt8">Déjà ajoutées par vous, donc non répétées : {pm.deduped.join(', ')}.</p>}
        </>
      )}
    </div>
  );
}

export function ImportNutritionScreen() {
  const data = useData();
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
  const pm = res?.ok && an && !an.duplicate ? previewPreps(res, an) : undefined;
  const confirm = async () => {
    if (!res?.ok || !c) return;
    setBusy(true);
    try {
      const rec = await applyNutritionImport(res, { strategy, fileName });
      toast('Menu importé');
      openNutrition('menus', { planId: rec.id });
    } catch (e: any) { toast(`Erreur : ${e.message} — rien n’a été modifié.`); }
    setBusy(false);
  };
  return (
    <div className="screen full" data-import-nutrition>
      <TopBar title="Importer un menu" onBack={back} />
      <p className="muted small">Fichier JSON préparé par votre coach IA (format <span className="code">hybrid2027.nutritionPlan</span>). Le fichier est vérifié et présenté avant tout enregistrement ; rien n’est modifié tant que vous n’avez pas confirmé.</p>
      <div className="stack mt12">
        <FilePick accept=".json,application/json,text/plain" label="Choisir un fichier JSON" onStart={() => { setText(''); setFileName(undefined); setRes(null); setParseErr(null); }} onText={(t, n) => { setText(t); setFileName(n); validate(t); }} />
        <textarea className="code" placeholder='{ "format": "hybrid2027.nutritionPlan", "schemaVersion": "1.1", "plan": { … } }' value={text} onChange={(e: any) => { setText(e.target.value); setFileName(undefined); }} />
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
            {!!res.stats!.preps && <p className="xs muted mt8" data-preview-preps={res.stats!.preps}>Préparations culinaires : <b>{res.stats!.preps}</b> en {res.stats!.prepBlocks} bloc(s), à cocher dans Planification.</p>}
            <p className="xs muted mt8">Tous les repas seront enregistrés comme <b>prévus</b> : aucun ne sera considéré comme consommé.</p>
          </div>
          {res.warnings.length > 0 && <Banner kind="warn"><b>{res.warnings.length} remarque(s)</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{res.warnings.slice(0, 8).map((w) => <li key={w}>{w}</li>)}</ul></Banner>}
          {an.duplicate ? (
            <div data-import-duplicate>{missingMeals(an.duplicate).length > 0 && <div className="mb8" data-import-restore={missingMeals(an.duplicate).length}><Banner kind="warn">{missingMeals(an.duplicate).length} repas de ce menu sont introuvables sur l’appareil : « Rétablir les repas » les recrée tels qu’importés, sans doublon.</Banner><button className="btn primary block mt8" data-import-restore-btn onClick={async () => { try { const n = await restoreMissingMeals(an.duplicate!.id, 'Réimport à l’identique : repas manquants rétablis'); toast(`${n} repas rétabli${n > 1 ? 's' : ''}`); openNutrition('menus', { planId: an.duplicate!.id }); } catch (e: any) { toast(e.message); } }}>Rétablir les repas</button></div>}<Banner kind="ok">Ce menu est déjà importé à l’identique (« {an.duplicate.name} », importé le {new Date(an.duplicate.importedAt).toLocaleDateString('fr-CA')}). Aucun doublon ne sera créé.</Banner>
              <button className="btn block mt12" onClick={() => openNutrition('menus', { planId: an.duplicate!.id })}>Voir ce menu</button></div>
          ) : (
            <>
              {an.prepsOnly && <div data-import-prepsonly><Banner>Mêmes repas et recettes que le menu en place : seuls les textes du menu et les préparations culinaires sont mis à jour. Vos repas déplacés ou modifiés ne changent pas.</Banner></div>}
              {pm && an.previousVersion && data.mealPreps.length > 0 && <PrepMergeNote pm={pm} />}
              {an.previousVersion && !an.prepsOnly && <div data-import-newversion><Banner>Une version précédente de ce menu existe (version {an.previousVersion.importSeq}). Elle sera conservée dans l’historique et remplacée par celle-ci ; ses modifications restent consultables.</Banner></div>}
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

/* ------------------------------ Aujourd'hui : accès compact ------------------------------ */

/** Accès compact dans Aujourd'hui : prochain repas, état des confirmations, ouverture du journal. Le journal n'y est pas dupliqué. */
export function TodayNutritionLine({ today }: { today: ISODate }) {
  const data = useData();
  const j = dayJournal(today);
  const { plan } = mealsOn(today);
  const hasDay = !!plan || j.entries.length > 0;
  // sans menu ni repas noté : seulement la pastille, si la bibliothèque permet des suggestions
  if (!hasDay && !data.foodLibrary.some((e) => !e.archived)) return null;
  const open = j.entries.filter((e) => e.kind === 'planned' && !e.log).map((e) => (e as any).meal as PlannedMealRecord);
  const nx = nextMeal(open);
  const c = j.counts;
  return (
    <div className="section tsec" data-today-section="nutrition">
      <div className="section-title with-pill"><h3>Nutrition</h3><HungryPill onOpen={openHungry} /></div>
      {hasDay && <button className="card tight" style={{ width: '100%', textAlign: 'left' }} data-today-nutrition onClick={() => openNutrition('journal', { date: today })}>
        <div className="row" style={{ gap: 10 }}>
          <Icon name="bowl" size={22} />
          <div className="grow small" style={{ minWidth: 0 }}>
            <b data-today-nutrition-counts={`${c.documented}/${c.planned}`}>{c.planned ? `${c.documented}/${c.planned} repas confirmé${c.documented > 1 ? 's' : ''}` : 'Journal du jour'}</b>
            {j.consumed.kcal.value !== null && <span className="muted"> · {fmtTotal(j.consumed.kcal, 'kcal')}</span>}
            {nx ? <div className="xs muted ellipsis">Prochain : {categoryLabel(nx.category)} {nx.time} · {nx.name}</div> : c.planned && c.notLogged === 0 ? <div className="xs muted">Tous les repas prévus sont documentés.</div> : null}
          </div>
          <Icon name="chev" size={16} />
        </div>
      </button>}
    </div>
  );
}
