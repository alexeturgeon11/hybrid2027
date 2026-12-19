import { useSyncExternalStore } from 'react';

export type Tab = 'today' | 'program' | 'progress' | 'recovery' | 'coaching';
export type Route =
  | { name: 'session'; sessionId: string }
  | { name: 'workout'; logId: string }
  | { name: 'logView'; logId: string }
  | { name: 'importProgram' }
  | { name: 'importAdjust' }
  | { name: 'export'; weekNumber: number }
  | { name: 'settings' }
  | { name: 'versions' }
  | { name: 'programs' }
  | { name: 'editSession'; sessionId: string }
  | { name: 'newProgram' }
  | { name: 'extraAdd'; date?: string }
  | { name: 'extraQuick'; date?: string; logId?: string }
  | { name: 'extraEdit'; date?: string; logId?: string; fromSessionId?: string; fromLogId?: string }
  | { name: 'extraDuplicate'; date?: string }
  // V1.2.0 — Nutrition (espace ouvert depuis Aujourd'hui et Coaching ; la barre du bas garde ses 5 onglets)
  | { name: 'nutrition'; view?: 'day' | 'menu'; date?: string; planId?: string }
  | { name: 'nutritionRecipe'; planRecordId: string; recipeId: string }
  | { name: 'importNutrition' };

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
