/**
 * V1.2.4 — Organisation familiale : tests de logique (sans navigateur ; stockage en mémoire).
 * Rendement et portions familiales, quantités, restants, absence de double comptabilisation, consolidation, unités incompatibles,
 * actualisation de la liste d'épicerie et cases cochées, sauvegarde et restauration.
 *   npx tsx scripts/test-famille.ts
 */
import { readFileSync } from 'node:fs';
import { getState } from '../src/db';
import { applyNutritionImport, parseNutritionPlan } from '../src/logic/importNutrition';
import { addMeal, mealTotals, moveMeal, removeMeal, setServings } from '../src/logic/nutrition';
import { confirmMeal, logForMeal } from '../src/logic/nutritionLog';
import { addMenuRecipe, saveEntry } from '../src/logic/foodLibrary';
import {
  leftoverSourceOf, menuRecipeView, preparationOf, replaceMealRecipe, scaledQuantity, setHouseholdServings, setLeftoverSource, setPreparedServings, wholeRecipeValues,
} from '../src/logic/family';
import { computeGrocery, consolidate, displayQty, generateGrocery, groceryCategory, ingredientKey, isStale, refreshGrocery, toggleGrocery, unitFamily, walmartParts } from '../src/logic/grocery';
import { buildBackup, checkBackup } from '../src/logic/backup';
import { addDays, diffDays, mondayOf, todayISO } from '../src/logic/dates';

let failed = 0;
const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const throws = async (f: () => Promise<unknown>) => { try { await f(); return false; } catch { return true; } };
// Menu exemple recalé sur la semaine en cours (lundi = J0), pour pouvoir confirmer les repas passés.
const example = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const J0 = mondayOf(todayISO()); const off = diffDays(J0, example.plan.startDate); const D = (n: number) => addDays(J0, n);
example.plan.startDate = D(0); example.plan.endDate = D(6); for (const d of example.plan.days) d.date = addDays(d.date, off);

const plan0 = await applyNutritionImport(parseNutritionPlan(example));
const P = () => getState().nutritionPlans.find((p) => p.id === plan0.id)!;
const M = (s: string) => getState().nutritionMeals.find((m) => m.id === `${plan0.id}:${s}`)!;
const line = (name: string) => computeGrocery(P()).lines.find((l) => l.key.startsWith(ingredientKey(name) + '|'));
const lineOf = (lines: any[], name: string) => lines.find((l) => l.key.startsWith(ingredientKey(name) + '|'));

/* 1. Rendement et portions familiales */
const poulet = preparationOf(M('d1-sou'), P());
ok('Portions familiales : servies, réservées et préparées distinguées de ma portion', poulet.kind === 'prepared' && poulet.served === 2 && poulet.reserved === 2 && poulet.prepared === 4 && (M('d1-sou').personalServings ?? 1) === 1, `(servies ${poulet.served}, réservées ${poulet.reserved}, préparées ${poulet.prepared})`);
const before = mealTotals(M('d1-sou')).kcal.value;
await setPreparedServings(M('d1-sou').id, 8);
await setHouseholdServings(M('d1-sou').id, { served: 4, reserved: 4 });
ok('Rendement modifié : les macros personnelles ne changent pas', mealTotals(M('d1-sou')).kcal.value === before && M('d1-sou').revision === 1 && preparationOf(M('d1-sou'), P()).prepared === 8, `(${before} kcal avant et après ; révision inchangée)`);
const view = menuRecipeView(P(), 'r-poulet-citron')!;
ok('Quantités recalculées selon le rendement (règle de trois)', scaledQuantity(600, view.servings, 8) === 1200 && scaledQuantity(2, view.servings, 6) === 3 && scaledQuantity(null, 4, 8) === null && line('Hauts de cuisse de poulet désossés')!.quantity === 1200, '(600 g pour 4 → 1 200 g pour 8 ; quantité non précisée reste inconnue)');
const whole = wholeRecipeValues(view, 8);
ok('Valeurs : par portion ≠ recette complète', whole.kcal === Math.round(view.perServing.kcal! * 8 * 10) / 10 && view.perServing.kcal! < whole.kcal!, `(par portion ${view.perServing.kcal} kcal ; recette complète ×8 ${whole.kcal} kcal)`);
await setPreparedServings(M('d1-sou').id, undefined); await setHouseholdServings(M('d1-sou').id, { served: 2, reserved: 2 });
ok('Retour au calcul automatique (servies + réservées)', preparationOf(M('d1-sou'), P()).prepared === 4 && !M('d1-sou').preparedServings);

/* 2. Restants : jamais comptés deux fois */
const g0 = computeGrocery(P());
ok('Restants : 4 repas couverts, ingrédients comptés une seule fois', g0.leftoverMeals === 4 && line('Hauts de cuisse de poulet désossés')!.quantity === 600 && line('Dinde hachée maigre')!.quantity === 450, '(poulet 600 g et dinde 450 g malgré les repas de restants)');
ok('Saumon : deux préparations distinctes additionnées (1 kg)', line('Filets de saumon')!.quantity === 1000 && line('Filets de saumon')!.display === '1 kg');
ok('Recette en lot (muffins aux œufs) : portions réellement servies, pas 4 recettes entières', line('Œufs')!.quantity === 17, `(œufs : ${line('Œufs')!.quantity} = 8 pour 6 muffins + 3 × 3 pour les omelettes)`);
const lf = M('d2-din');
ok('Repas « restants » identifié et relié à son origine', preparationOf(lf, P()).kind === 'leftover' && leftoverSourceOf(lf)!.id === M('d1-sou').id);
// incohérences signalées, non bloquantes
await setHouseholdServings(M('d1-sou').id, { reserved: 0.5 });
const w1 = preparationOf(M('d1-sou'), P()).warnings;
ok('Incohérence signalée (restants prévus > réservés), sans bloquer', w1.some((w) => /dépassent/.test(w)) && line('Hauts de cuisse de poulet désossés')!.quantity === 375, `(« ${w1[0]} »)`);
await setPreparedServings(M('d1-sou').id, 2);
ok('Incohérence signalée (servies + réservées > préparées)', preparationOf(M('d1-sou'), P()).warnings.some((w) => /plus que les 2 portions préparées/.test(w)));
await setPreparedServings(M('d1-sou').id, undefined); await setHouseholdServings(M('d1-sou').id, { reserved: 2 });
await moveMeal(M('d2-din').id, D(0), 'breakfast');
ok('Restants placés avant la préparation : signalé', preparationOf(M('d2-din'), P()).warnings.some((w) => /préparés plus tard/.test(w)));
await moveMeal(M('d2-din').id, D(1), 'lunch');
// modifier l'utilisation prévue des restants
await setLeftoverSource(M('d4-din').id, null);
ok('Utilisation des restants modifiée : le repas devient une préparation (comptée)', preparationOf(M('d4-din'), P()).kind === 'prepared' && !M('d3-sou').household!.leftoverFor!.includes('d4-din') && line('Dinde hachée maigre')!.quantity === 525, `(dinde : ${line('Dinde hachée maigre')!.quantity} g = 450 + 1 portion)`);
await setLeftoverSource(M('d4-din').id, M('d3-sou').id);
ok('… puis de nouveau en restants (aucun double comptage)', preparationOf(M('d4-din'), P()).kind === 'leftover' && M('d3-sou').household!.leftoverFor!.includes('d4-din') && line('Dinde hachée maigre')!.quantity === 450);
ok('Un repas « restants » ne peut pas servir d’origine', await throws(() => setLeftoverSource(M('d5-din').id, M('d4-din').id)));
await removeMeal(M('d3-sou').id);
ok('Origine retirée du menu : restants signalés, ingrédients comptés pour le repas qui reste', preparationOf(M('d4-din'), P()).warnings.some((w) => /n’est plus au menu/.test(w)) && line('Dinde hachée maigre')!.quantity === 150, `(dinde : ${line('Dinde hachée maigre')!.quantity} g = 2 repas × 1 portion)`);
const { restoreMeal } = await import('../src/logic/nutrition'); await restoreMeal(M('d3-sou').id);

/* 3. Consolidation et unités */
ok('Unités compatibles converties (g/kg, ml/l, cl)', unitFamily('kg', true).factor === 1000 && unitFamily('L', true).family === 'volume' && unitFamily('cl', true).factor === 10 && unitFamily('unités', true).family === 'count' && unitFamily(undefined, true).family === 'count' && unitFamily('tasses', true).base === 'tasse');
const N = (name: string, quantity: number | null, unit: string) => { const f = unitFamily(unit, quantity !== null); return { key: ingredientKey(name), name, quantity: quantity === null ? null : quantity * f.factor, family: f.family, unit: f.base, source: 'test', mealId: 'x' }; };
const cons = consolidate([N('Lait', 250, 'ml'), N('Lait', 1, 'l'), N('Riz basmati', 0.5, 'kg'), N('Riz basmati', 180, 'g'), N('Épinards', 1, 'tasse'), N('Épinards', 100, 'g'), N('Pommes', 2, 'unités'), N('Pomme', 1, 'unité'), N('Sel', null, ''), N('Citron (jus et zeste)', 1, 'unité'), N('Citron', null, '')]);
const L = (n: string) => cons.filter((l) => l.key.startsWith(ingredientKey(n) + '|'));
ok('Ingrédients identiques consolidés (unités compatibles, pluriel, parenthèses)', L('Lait')[0].quantity === 1250 && L('Lait')[0].display === '1,25 l' && L('Riz basmati')[0].display === '680 g' && L('Pomme').length === 1 && L('Pomme')[0].quantity === 3 && L('Citron').length === 1 && L('Citron')[0].unknownQty === 1);
ok('Unités incompatibles : lignes séparées et signalées (jamais additionnées)', L('Épinards').length === 2 && L('Épinards').every((l) => l.mixedUnits), `(${L('Épinards').map((l) => l.display).join(' / ')})`);
ok('Quantité non précisée : jamais 0', L('Sel')[0].quantity === null && L('Sel')[0].display === 'quantité à préciser');
ok('Arrondis pour les courses', displayQty(2.67, 'count', 'unité') === '3' && displayQty(1003, 'mass', 'g') === '1 kg' && displayQty(37, 'volume', 'ml') === '35 ml' && displayQty(0.33, 'other', 'tasse') === '⅓ tasse');
ok('Regroupement par rayon', groceryCategory('Filets de saumon') === 'protein' && groceryCategory('Courgettes') === 'produce' && groceryCategory('Tomates en dés') === 'pantry' && groceryCategory('Petits fruits surgelés') === 'frozen' && groceryCategory('Yogourt grec 2 %') === 'dairy' && groceryCategory('Pain pita de blé entier') === 'bakery' && groceryCategory('Origan séché') === 'spices' && groceryCategory('Truc inconnu') === 'other');
ok('Rayons : noms au pluriel ou invariables, mots composés (cas réels)', groceryCategory('Beurre arachide') === 'pantry' && groceryCategory('Nouilles aux œufs sèches') === 'pantry' && groceryCategory('Noix de Grenoble') === 'pantry' && groceryCategory('Maïs') === 'produce' && groceryCategory('Petits pois') === 'produce' && groceryCategory('Haricots verts') === 'produce' && groceryCategory('Haricots noirs cuits') === 'pantry' && groceryCategory('Houmous') === 'pantry' && groceryCategory('Cheddar extra-fort') === 'dairy' && groceryCategory('Œuf entier') === 'protein' && displayQty(16.2, 'mass', 'g') === '16 g' && displayQty(0.5, 'mass', 'g') === '0,5 g');
ok('Toutes les collations et repas du menu : repas sans ingrédients listés à part', g0.incomplete.length === 7 && line('Clémentines')!.quantity === 2 && line('Dattes medjool')!.quantity === 2);

/* 4. Liste enregistrée, désuète, actualisation et cases cochées */
await generateGrocery(plan0.id);
const g1 = P().grocery!;
await toggleGrocery(plan0.id, lineOf(g1.lines, 'Orzo').key);
await toggleGrocery(plan0.id, lineOf(g1.lines, 'Hauts de cuisse de poulet désossés').key);
await toggleGrocery(plan0.id, lineOf(g1.lines, 'Quinoa').key);
ok('Liste enregistrée, cases cochées (déjà disponible ou acheté)', P().grocery!.lines.filter((l) => l.checked).length === 3 && !isStale(P()));
await setPreparedServings(M('d1-sou').id, 6);
const gStale = P().grocery!;
ok('Modification du menu : la liste reste telle quelle, signalée désuète', isStale(P()) && lineOf(gStale.lines, 'Hauts de cuisse de poulet désossés').quantity === 600);
const rf = await refreshGrocery(plan0.id);
const g2 = P().grocery!;
ok('Actualisation : cases cochées conservées si ingrédient et quantité inchangés', lineOf(g2.lines, 'Quinoa').checked === true && !lineOf(g2.lines, 'Orzo').checked && lineOf(g2.lines, 'Orzo').changed === 'quantity' && !lineOf(g2.lines, 'Hauts de cuisse de poulet désossés').checked && lineOf(g2.lines, 'Hauts de cuisse de poulet désossés').quantity === 900 && rf.kept === 1 && rf.changed >= 2 && !isStale(P()), `(${rf.kept} conservée, ${rf.changed} modifiées, ${rf.added} ajoutées, ${rf.removed} retirées)`);
await removeMeal(M('d5-sou').id);
const rf2 = await refreshGrocery(plan0.id);
ok('Ingrédients retirés listés après actualisation', rf2.removed >= 1 && (P().grocery!.removedOnRefresh || []).some((n) => /Crevettes/.test(n)));

/* 5. Remplacement, réorganisation, consommations confirmées préservées */
await confirmMeal(M('d1-sou').id);
const logBefore = JSON.stringify(logForMeal(M('d1-sou').id));
ok('Repas déjà documenté : remplacement refusé', await throws(() => replaceMealRecipe(M('d1-sou').id, { recipeId: 'r-crevettes' })));
await setPreparedServings(M('d1-sou').id, 8);
ok('Rendement d’un repas documenté modifiable : consommation confirmée intacte', JSON.stringify(logForMeal(M('d1-sou').id)) === logBefore && !!logBefore);
const libE = await addMenuRecipe(P(), P().content.recipes.find((r) => r.id === 'r-crevettes')!);
await replaceMealRecipe(M('d6-din').id, { libraryId: libE.id });
const rep = M('d6-din');
ok('Remplacement par une recette de ma bibliothèque (réutilisée, sans doublon)', rep.libraryRecipe?.entryId === libE.id && rep.name === libE.name && !rep.recipeId && rep.revision === 2 && preparationOf(rep, P()).recipe?.origin === 'library' && getState().foodLibrary.filter((e) => e.type === 'recipe').length === 1);
const added = await addMeal(plan0.id, { date: D(5), category: 'dinner', libraryId: libE.id, servings: 1 });
await setHouseholdServings(added.id, { served: 3 });
ok('Repas ajouté depuis la bibliothèque : ses ingrédients entrent dans l’épicerie', computeGrocery(P()).lines.some((l) => l.key.startsWith('crevette decortiquee|') && (l.quantity || 0) >= 450));
await setServings(M('d7-din').id, 2);
ok('Portion personnelle modifiée : n’affecte pas le rendement déclaré d’un autre repas', preparationOf(M('d7-sou'), P()).prepared === 4);
// Sous-recette de la bibliothèque (données fictives) : « 2 portions » d'une pâte → ses ingrédients, jamais une ligne « portions »
const pate = await saveEntry({ type: 'recipe', name: 'Pâte à crêpes fictive', reference: { quantity: 1, unit: 'portion' }, portions: [], values: { kcal: 150, proteinG: 10, carbsG: 15, fatG: 4, source: 'manual' }, recipe: { servings: 8, ingredients: [{ name: 'Farine fictive', quantity: 120, unit: 'g' }, { name: 'Lait fictif', quantity: 480, unit: 'ml' }], instructions: ['Mélanger'] } } as any);
const garnie = await saveEntry({ type: 'recipe', name: 'Crêpes garnies fictives', reference: { quantity: 1, unit: 'portion' }, portions: [], values: { kcal: 350, proteinG: 25, carbsG: 35, fatG: 10, source: 'manual' }, recipe: { servings: 1, ingredients: [{ name: pate.name, ref: pate.id, quantity: 2, unit: 'portion' }, { name: 'Bleuets fictifs', quantity: 70, unit: 'g' }], instructions: ['Garnir'] } } as any);
const gm = await addMeal(plan0.id, { date: D(6), category: 'breakfast', libraryId: garnie.id, servings: 1 });
await setHouseholdServings(gm.id, { served: 2 });
const gl = computeGrocery(P()).lines;
ok('Sous-recette de la bibliothèque développée en ingrédients (aucune ligne « portions »)', lineOf(gl, 'Farine fictive')?.quantity === 60 && lineOf(gl, 'Lait fictif')?.quantity === 240 && lineOf(gl, 'Bleuets fictifs')?.quantity === 140 && !lineOf(gl, pate.name), '(2 crêpes garnies = 4 portions de pâte sur 8 : farine 60 g, lait 240 ml ; bleuets 140 g)');
await removeMeal(gm.id);
await saveEntry({ type: 'recipe', name: 'Soupe test', reference: { quantity: 1, unit: 'portion' }, portions: [], values: { kcal: 200, proteinG: 10, carbsG: 20, fatG: 5, source: 'manual' }, recipe: { servings: 4, ingredients: [{ name: 'Bouillon de légumes', quantity: 1, unit: 'l' }], instructions: ['Chauffer'], freezer: true } } as any);

/* 6. Persistance : sauvegarde 1.4 et restauration (aucune migration) */
const bk = buildBackup(); const ck = checkBackup(JSON.parse(JSON.stringify(bk)));
const restoredPlan = ck.data!.nutritionPlans.find((p: any) => p.id === plan0.id);
const restoredMeal = ck.data!.nutritionMeals.find((m: any) => m.id === M('d1-sou').id);
ok('Sauvegarde et restauration : liste d’épicerie, cases cochées, rendements et restants conservés', bk.schemaVersion === '1.6' && ck.ok && restoredPlan.grocery.lines.length === P().grocery!.lines.length && restoredPlan.grocery.lines.filter((l: any) => l.checked).length === P().grocery!.lines.filter((l) => l.checked).length && restoredMeal.preparedServings === 8 && ck.data!.nutritionMeals.find((m: any) => m.id === M('d4-din').id).leftoverFrom === 'd3-sou');

/* 7. Copier pour Walmart (V1.2.12) */
{
  const L = (name: string, checked = false, key = name) => ({ key, name, quantity: 240, unit: 'g', family: 'mass', display: '240 g', category: 'other', sources: [], checked }) as any;
  const G = (lines: any[]) => ({ generatedAt: '', hash: '', lines, incomplete: [], leftoverMeals: 0 }) as any;
  const J = (g: any) => { const r = walmartParts(g); return { text: r.parts.map((p) => p.text).join(', '), count: r.total, skipped: r.skipped }; };
  const W = (...lines: any[]) => J(G(lines));
  const a = W(L('Orzo'), L('Quinoa', true), L('Courgettes'), L('Œufs'));
  ok('Walmart : seulement les lignes non cochées, sans quantités, séparées par des virgules', a.text === 'orzo, courgettes, œufs' && a.count === 3 && a.skipped === 1, `(${a.text})`);
  const b = W(L('Lait 3,25 %'), L('Tomates (en dés)'), L('Thon, en conserve'), L('Fromage, râpé'), L('Poivron, épinards et feta'), L('Sel, poivre'));
  ok('Walmart : parenthèses retirées, aucune virgule trompeuse, aucun aliment perdu', b.text === 'lait 3.25 %, tomates, thon en conserve, fromage râpé, poivron, épinards et feta, sel, poivre', `(${b.text})`);
  const c = W(L('Citron', false, 'citron|count'), L('Citrons', false, 'citron|mass'), L('Yogourt', true, 'y|count'), L('Yogourt', false, 'y|mass'));
  ok('Walmart : même aliment en deux unités copié une fois ; gardé si une des lignes manque encore', c.text === 'citron, yogourt' && c.count === 2, `(${c.text})`);
  const d = W(L('Orzo', true)), e = W();
  ok('Walmart : tout coché ou liste vide : rien à copier', d.text === '' && d.count === 0 && d.skipped === 1 && e.count === 0);
  const before = JSON.stringify(P()); const real = J(P().grocery!); const unchecked = P().grocery!.lines.filter((l) => !l.checked);
  ok('Walmart : vraie liste du menu exemple, aucune donnée modifiée', JSON.stringify(P()) === before && real.count > 10 && real.count >= unchecked.length - 5 && !/\[|\]|—|\n|\(|\d+ (g|ml|kg)\b/.test(real.text), `(${real.count} articles, ${real.text.length} caractères : ${real.text})`);
  // Walmart ne garde que 15 aliments par collage
  const N = (n: number) => Array.from({ length: n }, (_, i) => L(`Bo${String.fromCharCode(97 + (i % 26))}${i > 25 ? "o" : "i"}la`));
  const sizes = (n: number) => walmartParts(G(N(n))).parts.map((p) => p.count).join('+');
  ok('Walmart : parties de 15 au plus (15, 16, 25)', sizes(15) === '15' && sizes(16) === '15+1' && sizes(25) === '15+10', `(${sizes(15)} ; ${sizes(16)} ; ${sizes(25)})`);
  const et = walmartParts(G([...N(14), L('Épinards et feta'), L('Orzo')])).parts;
  ok('Walmart : « épinards et feta » compte pour deux, jamais plus de 15', et.length === 2 && et[0].count === 14 && et[1].text === 'épinards et feta, orzo');
  const rp = walmartParts(P().grocery!);
  ok('Walmart : vraie liste, chaque aliment dans une seule partie', new Set(rp.parts.flatMap((p) => p.keys)).size === rp.total && rp.parts.reduce((t, p) => t + p.count, 0) === rp.total && rp.parts.every((p) => p.count <= 15), `(${rp.parts.map((p) => p.count).join('+')})`);
  const lines = N(32), p1 = walmartParts(G(lines)).parts[0]; lines[0].checked = true; lines[20].checked = true;
  const rest = walmartParts(G(lines), p1.keys).parts;
  ok('Walmart : cocher entre deux parties ne fait perdre ni répéter aucun aliment', rest.map((p) => p.count).join('+') === '15+1' && !rest.some((p) => p.keys.some((k) => p1.keys.includes(k))));
}

console.log(`\n${failed ? `${failed} échec(s)` : 'Tous les tests de l’organisation familiale sont réussis'}`);
process.exit(failed ? 1 : 0);
