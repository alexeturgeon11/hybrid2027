/**
 * Menu de démonstration (V1.2.0) : l'exemple publié examples/exemple-menu-meal-prep.json (données fictives, préparations culinaires comprises),
 * recalé sur la semaine en cours. Marqué isDemo, il se supprime avec les autres données fictives
 * et n'écrase jamais un menu personnel (stratégie « garder l'ancien » sur les jours communs).
 */
import example from '../../examples/exemple-menu-meal-prep.json';
import { addDays, diffDays, mondayOf, todayISO } from './dates';
import { applyNutritionImport, parseNutritionPlan } from './importNutrition';
import { getState } from '../db';
import type { NutritionPlanRecord } from '../types';

export const DEMO_NUTRITION_PLAN_ID = 'demo-menu-7-jours';

export function demoNutritionJSON(today = todayISO()): any {
  const src: any = JSON.parse(JSON.stringify(example));
  const off = diffDays(mondayOf(today), src.plan.startDate);
  const sh = (d: string) => addDays(d, off);
  src.plan.id = DEMO_NUTRITION_PLAN_ID;
  src.plan.name = 'Menu de démonstration (fictif)';
  src.plan.startDate = sh(src.plan.startDate);
  src.plan.endDate = sh(src.plan.endDate);
  for (const d of src.plan.days) d.date = sh(d.date);
  for (const b of src.plan.mealPrep.blocks) b.date = sh(b.date);
  delete src.createdAt;
  return src;
}

/** Menu de démonstration le plus récent (non remplacé), s'il existe. */
export function currentDemoPlan(): NutritionPlanRecord | undefined {
  return getState().nutritionPlans.filter((p) => p.planId === DEMO_NUTRITION_PLAN_ID && !p.supersededBy).sort((a, b) => b.importSeq - a.importSeq)[0];
}

/** Charge le menu de démonstration de la semaine. Déjà chargé à l'identique : ses repas manquants sont rétablis (jamais de doublon, rien d'effacé). */
export async function loadNutritionDemo(): Promise<NutritionPlanRecord> {
  const parsed = parseNutritionPlan(demoNutritionJSON());
  if (!parsed.ok) throw new Error(`Menu de démonstration invalide : ${parsed.errors[0]}`);
  return applyNutritionImport(parsed, { strategy: 'keep', isDemo: true, fileName: 'exemple-menu-meal-prep.json' });
}
