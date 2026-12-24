import { Component, useEffect, useState } from 'react';
import { ConfirmHost, Icon, ToastHost, useData } from './ui/kit';
import { Tab, setTab, useNav, back } from './nav';
import { TodayScreen } from './screens/Today';
import { EditSessionScreen, ImportProgramScreen, NewProgramScreen, ProgramScreen, ProgramsScreen, SessionDetail, VersionsScreen, resetProgramSpace } from './screens/Program';
import { LogView, WorkoutScreen } from './screens/Workout';
import { ExtraAddScreen, ExtraDuplicateScreen, ExtraEditScreen, ExtraQuickScreen } from './screens/Extra';
import { OccurrenceSheetHost, WellnessScreen, openWellness } from './screens/Wellness';
import { EpisodeSheetHost } from './screens/BodyMap';
import { CareSheetHost } from './screens/Care';
import { CoachingScreen, ensureReview } from './screens/Coaching';
import { ExportScreen, ImportAdjustScreen } from './screens/Exchange';
import { BodyHistoryScreen } from './screens/Weight';
import { SettingsScreen } from './screens/Settings';
import { PrepSheetHost } from './screens/MealPrep';
import { ImportNutritionScreen, MealSheetHost, NutritionScreen, RecipeScreen, resetNutritionSpace } from './screens/Nutrition';
import { AnalysesScreen } from './screens/NutritionAnalysis';
import { LibraryEditScreen, LibraryEntryScreen, LibraryImportScreen, LibraryScreen } from './screens/NutritionLibrary';
import { activeContent, activeProgram, allWeeks, currentWeekNumber, weekStart } from './logic/program';
import { previousWeeks, weekMetrics } from './logic/review';
import { addDays, todayISO } from './logic/dates';
import { getState } from './db';

const TABS: { t: Tab; l: string; i: string }[] = [
  { t: 'today', l: 'Aujourd’hui', i: 'today' }, { t: 'program', l: 'Programme', i: 'program' },
  { t: 'nutrition', l: 'Nutrition', i: 'bowl' }, { t: 'recovery', l: 'Wellness', i: 'recovery' },
  { t: 'coaching', l: 'Coaching', i: 'coach' },
];

/** Génère automatiquement les bilans des semaines terminées (dimanche atteint) qui n'en ont pas. */
function useAutoWeeklyReview() {
  const data = useData();
  useEffect(() => {
    const prog = activeProgram(); const ver = activeContent();
    if (!prog || !ver) return;
    const t = todayISO();
    const cur = currentWeekNumber(ver.content, t);
    for (const w of allWeeks(ver.content)) {
      if (w.number > cur) break;
      const end = addDays(weekStart(ver.content, w.number), 6);
      if (t < end) continue;
      if (getState().reviews.some((r) => r.id === `${prog.id}:w${w.number}`)) continue;
      if (w.number < cur - 1) continue; // uniquement la semaine qui vient de se terminer
      const m = weekMetrics(ver.content, prog.id, w.number);
      ensureReview(prog.id, w.number, m, previousWeeks(ver.content, prog.id, w.number, 3), true);
    }
  }, [data.settings.activeProgramId, data.programs.length]);
}

class ErrorBoundary extends Component<{ children: any }, { err?: Error }> {
  constructor(p: any) { super(p); this.state = {}; }
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (this.state.err) {
      return (
        <div className="screen">
          <div className="card">
            <h2>Une erreur est survenue</h2>
            <p className="small muted mt8">Vos données enregistrées ne sont pas affectées.</p>
            <pre className="code small mt12" style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.err?.message || this.state.err)}</pre>
            <button className="btn primary block mt16" onClick={() => { this.setState({ err: undefined }); back(); }}>Revenir</button>
            <button className="btn block mt8" onClick={() => location.reload()}>Recharger l’application</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Ancienne route du check-in quotidien (v1.0) : redirige vers Wellness › Aujourd'hui. */
function Routed() {
  const nav = useNav();
  const top = nav.stack[nav.stack.length - 1];
  if (top) {
    switch (top.name) {
      case 'session': return <SessionDetail sessionId={top.sessionId} />;
      case 'workout': return <WorkoutScreen key={top.logId} logId={top.logId} />;
      case 'logView': return <LogView logId={top.logId} />;
      case 'importProgram': return <ImportProgramScreen />;
      case 'importAdjust': return <ImportAdjustScreen />;
      case 'export': return <ExportScreen weekNumber={top.weekNumber} weekStart={top.weekStart} />;
      case 'settings': return <SettingsScreen section={top.section} />;
      case 'bodyHistory': return <BodyHistoryScreen />;
      case 'versions': return <VersionsScreen />;
      case 'programs': return <ProgramsScreen />;
      case 'editSession': return <EditSessionScreen sessionId={top.sessionId} />;
      case 'newProgram': return <NewProgramScreen />;
      case 'extraAdd': return <ExtraAddScreen date={top.date} />;
      case 'extraQuick': return <ExtraQuickScreen key={top.logId || 'new'} date={top.date} logId={top.logId} />;
      case 'extraEdit': return <ExtraEditScreen key={(top.logId || '') + (top.fromSessionId || '') + (top.fromLogId || '')} date={top.date} logId={top.logId} fromSessionId={top.fromSessionId} fromLogId={top.fromLogId} />;
      case 'extraDuplicate': return <ExtraDuplicateScreen date={top.date} />;
      case 'nutritionRecipe': return <RecipeScreen key={(top.mealId || '') + (top.recipeId || top.libraryId || '')} planRecordId={top.planRecordId} recipeId={top.recipeId} libraryId={top.libraryId} mealId={top.mealId} />;
      case 'importNutrition': return <ImportNutritionScreen />;
      case 'nutritionAnalyses': return <AnalysesScreen key={(top.select || []).join(',')} select={top.select} />;
      case 'nutritionLibrary': return <LibraryScreen key={top.pick ? `pick:${top.pick.date}` : 'browse'} pick={top.pick} />;
      case 'libraryEntry': return <LibraryEntryScreen key={top.id} id={top.id} category={top.category} />;
      case 'libraryEdit': return <LibraryEditScreen key={(top.id || '') + (top.fromLog || '')} id={top.id} fromLog={top.fromLog} />;
      case 'libraryImport': return <LibraryImportScreen />;
    }
  }
  switch (nav.tab) {
    case 'today': return <TodayScreen />;
    case 'program': return <ProgramScreen />;
    case 'nutrition': return <NutritionScreen />;
    case 'recovery': return <WellnessScreen />;
    case 'coaching': return <CoachingScreen />;
  }
}

export function App() {
  const nav = useNav();
  useAutoWeeklyReview();
  const top = nav.stack[nav.stack.length - 1];
  const hideTabs = top && ['workout', 'bodyHistory', 'importProgram', 'importAdjust', 'export', 'editSession', 'session', 'newProgram', 'logView', 'extraAdd', 'extraQuick', 'extraEdit', 'extraDuplicate', 'importNutrition', 'nutritionRecipe', 'nutritionAnalyses', 'nutritionLibrary', 'libraryEntry', 'libraryEdit', 'libraryImport'].includes(top.name);
  const [, force] = useState(0);
  useEffect(() => { const h = () => force((x) => x + 1); window.addEventListener('focus', h); return () => window.removeEventListener('focus', h); }, []);
  return (
    <div className="app">
      <ErrorBoundary key={(top?.name || nav.tab) + nav.stack.length}><Routed /></ErrorBoundary>
      {!hideTabs && (
        <nav className="tabbar" aria-label="Navigation principale">
          <div className="tabbar-inner">
            {TABS.map((t) => (
              <button key={t.t} className={`tab${nav.tab === t.t && !top ? ' active' : ''}`} onClick={() => { if (t.t === 'program') resetProgramSpace(); if (t.t === 'nutrition') resetNutritionSpace(); setTab(t.t); }} aria-current={nav.tab === t.t ? 'page' : undefined}>
                <Icon name={t.i} /><span>{t.l}</span>
              </button>
            ))}
          </div>
        </nav>
      )}
      <OccurrenceSheetHost />
      <EpisodeSheetHost />
      <CareSheetHost />
      <MealSheetHost />
      <PrepSheetHost />
      <ToastHost />
      <ConfirmHost />
    </div>
  );
}
