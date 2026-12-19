/**
 * Menu de démonstration (V1.2.0) : l'exemple publié examples/exemple-menu-7-jours.json (données fictives),
 * recalé sur la semaine en cours. Marqué isDemo, il se supprime avec les autres données fictives
 * et n'écrase jamais un menu personnel (stratégie « garder l'ancien » sur les jours communs).
 */
import example from '../../examples/exemple-menu-7-jours.json';
import { addDays, diffDays, mondayOf, todayISO } from './dates';
import { applyNutritionImport, parseNutritionPlan } from './importNutrition';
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
  delete src.createdAt;
  return src;
}

export async function loadNutritionDemo(): Promise<NutritionPlanRecord> {
  const parsed = parseNutritionPlan(demoNutritionJSON());
  if (!parsed.ok) throw new Error(`Menu de démonstration invalide : ${parsed.errors[0]}`);
  return applyNutritionImport(parsed, { strategy: 'keep', isDemo: true, fileName: 'exemple-menu-7-jours.json' });
}
