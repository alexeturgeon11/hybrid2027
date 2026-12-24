import { useSyncExternalStore } from 'react';

// V1.2.1 (NAV-01) : Progression n'est plus un onglet ; ses vues sont dans Programme, Nutrition et Wellness.
export type Tab = 'today' | 'program' | 'nutrition' | 'recovery' | 'coaching';
export type Route =
  | { name: 'session'; sessionId: string }
  | { name: 'workout'; logId: string }
  | { name: 'logView'; logId: string }
  | { name: 'importProgram' }
  | { name: 'importAdjust' }
  | { name: 'export'; weekNumber: number; weekStart?: string } // weekStart : bilan 1.9 sans programme (semaine civile)
  | { name: 'settings'; section?: 'hydration' | 'supplements' }
  | { name: 'bodyHistory' } // v1.2.7 : anciennes mesures de composition corporelle
  | { name: 'versions' }
  | { name: 'programs' }
  | { name: 'editSession'; sessionId: string }
  | { name: 'newProgram' }
  | { name: 'extraAdd'; date?: string }
  | { name: 'extraQuick'; date?: string; logId?: string }
  | { name: 'extraEdit'; date?: string; logId?: string; fromSessionId?: string; fromLogId?: string }
  | { name: 'extraDuplicate'; date?: string }
  // Nutrition : onglet principal depuis la V1.2.1 (openNutrition dans screens/Nutrition.tsx)
  | { name: 'nutritionRecipe'; planRecordId?: string; recipeId?: string; libraryId?: string; mealId?: string }
  | { name: 'importNutrition' }
  | { name: 'nutritionAnalyses'; select?: string[] }
  // V1.2.3 : bibliothèque alimentaire personnelle
  | { name: 'nutritionLibrary'; pick?: { date: string; category?: import('./types').MealCategory; preferPlanned?: boolean } } // preferPlanned (V1.2.5) : un plat prévu aujourd'hui se confirme au menu
  | { name: 'libraryEntry'; id: string; category?: import('./types').MealCategory }
  | { name: 'libraryEdit'; id?: string; fromLog?: string }
  | { name: 'libraryImport' };

interface NavState { tab: Tab; stack: Route[] }
let nav: NavState = { tab: 'today', stack: [] };
const ls = new Set<() => void>();
let rev = 0;
const emit = () => { rev++; ls.forEach((l) => l()); };

export function useNav(): NavState {
  useSyncExternalStore((cb) => { ls.add(cb); return () => { ls.delete(cb); }; }, () => rev);
  return nav;
}
export const go = (r: Route) => { nav = { ...nav, stack: [...nav.stack, r] }; emit(); window.scrollTo(0, 0); };
export const replace = (r: Route) => { nav = { ...nav, stack: [...nav.stack.slice(0, -1), r] }; emit(); window.scrollTo(0, 0); };
export const back = () => { nav = { ...nav, stack: nav.stack.slice(0, -1) }; emit(); };
export const setTab = (t: Tab) => { nav = { tab: t, stack: [] }; emit(); window.scrollTo(0, 0); };
export const resetTo = (t: Tab, r?: Route) => { nav = { tab: t, stack: r ? [r] : [] }; emit(); window.scrollTo(0, 0); };
