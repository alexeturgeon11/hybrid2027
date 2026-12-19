/**
 * V1.2.0 — tests de la logique Nutrition (sans navigateur ; stockage en mémoire).
 *   npx tsx scripts/test-nutrition.ts
 */
import { readFileSync } from 'node:fs';
import { getState } from '../src/db';
import { applyNutritionImport, analyzeNutritionImport, hashContent, parseNutritionPlan } from '../src/logic/importNutrition';
import { addMeal, deletePlan, mealTotals, mealsOn, moveMeal, planForDate, scaleValues, setServings, sumMeals, swapMeals, targetFor } from '../src/logic/nutrition';
import { demoNutritionJSON } from '../src/logic/nutritionDemo';

let failed = 0;
const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const example = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const clone = (o: any) => JSON.parse(JSON.stringify(o));
const shift = (d: string, n: number) => { const t = new Date(`${d}T12:00:00`); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
const variant = (id: string, days: number) => { const j = clone(example); j.plan.id = id; j.plan.startDate = shift(j.plan.startDate, days); j.plan.endDate = shift(j.plan.endDate, days); j.plan.days.forEach((d: any) => { d.date = shift(d.date, days); }); return j; };
const throws = async (f: () => Promise<unknown>) => { try { await f(); return false; } catch { return true; } };

// 1. Valeurs inconnues : jamais zéro
const unknown = mealTotals({ mealValues: { kcal: null, proteinG: null, carbsG: null, fatG: null, source: 'unknown' }, personalServings: 1, originalServings: 1 });
const none = mealTotals({});
const partial = sumMeals([{ mealValues: { kcal: 300, proteinG: 20, carbsG: null, fatG: 10, source: 'manual' }, personalServings: 1, originalServings: 1 } as any, { recipePerServing: { kcal: null, proteinG: 5, carbsG: 30, fatG: 2, source: 'ai_estimate' }, personalServings: 1 } as any]);
ok('Valeur inconnue (null) jamais assimilée à 0', unknown.kcal.value === null && unknown.kcal.unknown === 1 && none.kcal.value === null && partial.kcal.value === 300 && partial.kcal.unknown === 1 && partial.carbsG.value === 30 && partial.carbsG.unknown === 1, '(repas sans valeurs → null ; somme partielle signalée)');
ok('Zéro réel conservé', mealTotals({ items: [{ name: 'Eau', values: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, source: 'product_label' } }] }).kcal.value === 0);

// 2. Portions fractionnaires et portion personnelle (jamais la recette entière)
const per = { kcal: 560, proteinG: 42, carbsG: 52, fatG: 18, fiberG: 7, source: 'ai_estimate' as const };
ok('Portions fractionnaires', mealTotals({ recipePerServing: per, personalServings: 0.5 }).kcal.value === 280 && mealTotals({ recipePerServing: per, personalServings: 1.5 }).proteinG.value === 63 && scaleValues(per, 0.25)!.fatG === 4.5);
ok('Valeurs du repas mises à l’échelle si la portion change', mealTotals({ mealValues: { kcal: 400, proteinG: 30, carbsG: 40, fatG: 10, source: 'manual' }, originalServings: 2, personalServings: 1 }).kcal.value === 200);

// 3. Validation : refus sans écriture
const bad = clone(example); bad.plan.days[0].meals[0].recipeId = 'nope'; bad.plan.endDate = '2027-03-30';
const pb = parseNutritionPlan(bad);
ok('Fichier invalide refusé (références, période)', !pb.ok && pb.errors.some((e) => /introuvable/.test(e)) && pb.errors.some((e) => /au plus 31 jours/.test(e)));
ok('Import d’un fichier invalide : rien n’est écrit', (await throws(() => applyNutritionImport(pb))) && getState().nutritionPlans.length === 0 && getState().nutritionMeals.length === 0);
ok('Programme d’entraînement refusé comme menu', !parseNutritionPlan(JSON.parse(readFileSync('examples/exemple-programme-1-semaine.json', 'utf8'))).ok);
ok('Version de schéma 2.x refusée', !parseNutritionPlan({ ...clone(example), schemaVersion: '2.0' }).ok);
ok('Alias tolérés (catégories et provenance en français)', (() => { const j = clone(example); j.plan.days[0].meals[0].category = 'Déjeuner'; j.plan.days[0].meals[1].category = 'collation AM'; j.plan.days[0].meals[4].category = 'souper'; j.plan.days[0].meals[0].values = { kcal: '420 kcal', source: 'ChatGPT' }; const r = parseNutritionPlan(j); const m = r.content!.days[0].meals; return r.ok && m[0].category === 'breakfast' && m[1].category === 'snack_am' && m[4].category === 'dinner' && m[0].values!.kcal === 420 && m[0].values!.source === 'ai_estimate' && m[0].values!.proteinG === null; })());

// 4. Empreinte stable, import, doublon
ok('Empreinte indépendante de l’ordre des clés', hashContent({ a: 1, b: { c: 2, d: [1, 2] } }) === hashContent({ b: { d: [1, 2], c: 2 }, a: 1 }) && hashContent({ a: 1 }) !== hashContent({ a: 2 }));
const p1 = parseNutritionPlan(example);
const r1 = await applyNutritionImport(p1);
ok('Import : 1 menu + 34 repas prévus, aucun consommé', getState().nutritionPlans.length === 1 && getState().nutritionMeals.length === 34 && getState().nutritionMeals.every((m) => m.status === 'planned'));
const again = await applyNutritionImport(parseNutritionPlan(clone(example)));
ok('Réimport identique : aucun doublon', again.id === r1.id && getState().nutritionPlans.length === 1 && getState().nutritionMeals.length === 34);

// 5. Valeurs figées : une nouvelle version avec une recette modifiée ne change pas les repas existants
const v2 = clone(example); v2.plan.recipes[0].perServing.kcal = 999; v2.plan.version = 2;
const pv2 = parseNutritionPlan(v2);
const an2 = analyzeNutritionImport(pv2.content!, pv2.hash!);
const r2 = await applyNutritionImport(pv2);
const oldMeal = getState().nutritionMeals.find((m) => m.id === `${r1.id}:d1-sou`)!;
const newMeal = getState().nutritionMeals.find((m) => m.id === `${r2.id}:d1-sou`)!;
ok('Nouvelle version d’un même menu : l’ancienne est conservée (remplacée), pas écrasée', an2.previousVersion?.id === r1.id && getState().nutritionPlans.find((p) => p.id === r1.id)!.supersededBy === r2.id && planForDate('2027-01-04')!.id === r2.id && r2.importSeq === 2);
ok('Valeurs historiques préservées (pas de recalcul silencieux)', oldMeal.recipePerServing!.kcal === 560 && newMeal.recipePerServing!.kcal === 999);

// 6. Chevauchements : « garder l'ancien » puis « le nouveau s'applique », suppression réversible
const pk = parseNutritionPlan(variant('m-keep', 3));
const ak = analyzeNutritionImport(pk.content!, pk.hash!);
const rk = await applyNutritionImport(pk, { strategy: 'keep' });
ok('Conflit détecté (4 jours communs)', ak.conflicts.length === 1 && ak.conflicts[0].dates.length === 4 && planForDate('2027-01-07')!.id === r2.id && planForDate('2027-01-11')!.id === rk.id);
const pr = parseNutritionPlan(variant('m-replace', 5));
const rr = await applyNutritionImport(pr, { strategy: 'replace' });
ok('Stratégie « le nouveau s’applique »', planForDate('2027-01-09')!.id === rr.id && planForDate('2027-01-07')!.id === r2.id && getState().nutritionPlans.find((p) => p.id === r2.id)!.content.days.length === 7);
await deletePlan(rr.id);
ok('Suppression d’un menu : les jours cédés sont rendus', planForDate('2027-01-09')!.id === r2.id && planForDate('2027-01-11')!.id === rk.id && !getState().nutritionMeals.some((m) => m.planRecordId === rr.id));

// 7. Modifications du menu
const sou = `${r2.id}:d1-sou`;
ok('Déplacement hors du menu refusé', await throws(() => moveMeal(sou, '2027-02-01')));
await moveMeal(sou, '2027-01-05', 'lunch');
await setServings(sou, 0.5);
const moved = getState().nutritionMeals.find((m) => m.id === sou)!;
ok('Déplacement + portion : historique et révision', moved.date === '2027-01-05' && moved.plannedDate === '2027-01-04' && moved.category === 'lunch' && moved.personalServings === 0.5 && moved.revision === 3 && moved.changes.length === 2 && mealTotals(moved).kcal.value === 499.5);
ok('Interchange entre deux menus différents refusé', await throws(() => swapMeals(sou, `${rk.id}:d1-dej`)));
const added = await addMeal(r2.id, { date: '2027-01-06', category: 'snack_evening', name: 'Tisane' });
ok('Repas ajouté sans recette : valeurs inconnues, pas zéro', mealTotals(added).kcal.value === null && mealsOn('2027-01-06').meals.some((m) => m.id === added.id));

// 8. Objectifs : importés, jamais calculés
const plan = getState().nutritionPlans.find((p) => p.id === r2.id)!;
ok('Objectif du profil de journée, sinon objectif quotidien', targetFor(plan, 'rest').target!.kcal === 2100 && targetFor(plan, 'hyrox').target!.kcal === 2300 && targetFor(undefined, 'rest').target === undefined);

// 9. Démo : recalée sur la semaine en cours, valide
const demo = parseNutritionPlan(demoNutritionJSON('2027-03-17'));
ok('Menu de démonstration recalé sur la semaine en cours', demo.ok && demo.content!.startDate === '2027-03-15' && demo.content!.endDate === '2027-03-21' && demo.content!.days.length === 7);

console.log(`\n${failed ? `${failed} échec(s)` : 'Tous les tests de logique Nutrition sont réussis'}`);
process.exit(failed ? 1 : 0);
