/**
 * V1.2.5 — « J'ai faim » : tests de logique (sans navigateur ; stockage en mémoire, données fictives).
 * Moments de la journée, priorités (jamais des restrictions), favoris, menu du jour, archivées, temps inconnus, déterminisme,
 * absence de doublon avec le menu, aucune influence des valeurs nutritionnelles, aucune écriture.
 *   npx tsx scripts/test-faim.ts
 */
import { readFileSync } from 'node:fs';
import { getState } from '../src/db';
import { HungryInput, PlannedOption, defaultCategory, hungryNow, momentAt, momentsOf, plannedMealFor, suggest } from '../src/logic/hungry';
import { applyNutritionImport, parseNutritionPlan } from '../src/logic/importNutrition';
import { confirmMeal, logForMeal } from '../src/logic/nutritionLog';
import { addMeal } from '../src/logic/nutrition';
import { logFromLibrary, saveEntry, setArchived, setFavorite } from '../src/logic/foodLibrary';
import { addDays, diffDays, mondayOf, todayISO } from '../src/logic/dates';
import type { FoodLibraryEntry, PlannedMealRecord } from '../src/types';

let failed = 0;
const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const at = (h: number, m = 0, day = 6) => new Date(2027, 0, day, h, m);
const E = (id: string, type: FoodLibraryEntry['type'], category?: string, p: Partial<FoodLibraryEntry> & { prep?: number; cook?: number; refs?: string[] } = {}): FoodLibraryEntry => {
  const { prep, cook, refs, ...rest } = p;
  return {
    id, type, version: 1, name: id, category, reference: { quantity: 1, unit: 'portion' }, portions: [], values: { kcal: 300, proteinG: 10, carbsG: 30, fatG: 10, source: 'manual' }, origin: 'manual', hash: id, history: [], createdAt: '', updatedAt: '',
    ...(type === 'recipe' ? { recipe: { servings: 2, ingredients: (refs || []).map((ref) => ({ name: ref, ref, quantity: 1, unit: 'portion' })), instructions: [], prepMin: prep, cookMin: cook } } : {}), ...rest,
  };
};
const P = (id: string, category: PlannedMealRecord['category'], time?: string, o: Partial<PlannedOption> = {}): PlannedOption =>
  ({ meal: { id, planRecordId: 'p', origin: 'imported', plannedDate: '2027-01-06', date: '2027-01-06', category, time, order: 1, name: id, status: 'planned', revision: 1, changes: [], createdAt: '', updatedAt: '' } as unknown as PlannedMealRecord, ...o });
const names = (i: Partial<HungryInput>, n = 3) => suggest({ now: at(15), planned: [], library: [], ...i }).slice(0, n).map((s) => s.name);

/* 1. Moments de la journée */
const b: [number, number, string | undefined][] = [[4, 59, undefined], [5, 0, 'breakfast'], [9, 59, 'breakfast'], [10, 0, 'snack'], [11, 29, 'snack'], [11, 30, 'lunch'], [13, 29, 'lunch'], [13, 30, 'snack'], [16, 29, 'snack'], [16, 30, 'dinner'], [19, 29, 'dinner'], [19, 30, undefined], [23, 0, undefined], [0, 0, undefined]];
ok('Plages horaires du mandat, bornes comprises', b.every(([h, m, x]) => momentAt(at(h, m)) === x), `(${b.length} heures vérifiées)`);
ok('Moment tiré de la catégorie ou des étiquettes (vocabulaire québécois), jamais inventé',
  momentsOf({ category: 'Déjeuners' }).join() === 'breakfast' && momentsOf({ category: 'Dîner' }).join() === 'lunch' && momentsOf({ category: 'Souper' }).join() === 'dinner' && momentsOf({ category: 'Collation' }).join() === 'snack'
  && momentsOf({ category: 'Plats principaux' }).join() === 'lunch,dinner' && momentsOf({ category: 'Divers', tags: ['souper', 'batch'] }).join() === 'dinner' && momentsOf({ category: 'Céréales' }).length === 0 && momentsOf({}).length === 0);
ok('Catégorie proposée au journal selon l’heure', defaultCategory(at(7)) === 'breakfast' && defaultCategory(at(10, 30)) === 'snack_am' && defaultCategory(at(12)) === 'lunch' && defaultCategory(at(15)) === 'snack_pm' && defaultCategory(at(18)) === 'dinner' && defaultCategory(at(21)) === 'snack_evening' && defaultCategory(at(21), { category: 'Soupers' }) === 'dinner');

/* 2. Priorités */
const lib = [E('gruau', 'recipe', 'Déjeuner'), E('crêpes', 'recipe', 'Déjeuner'), E('barre', 'product', 'Collation'), E('muffin', 'recipe', 'Collation'), E('bol', 'recipe', 'Dîner'), E('sandwich', 'meal', 'Dîner'), E('chili', 'recipe', 'Souper'), E('pâtes', 'recipe', 'Souper')];
const first2 = (h: number, m = 0) => names({ now: at(h, m), library: lib }, 2).sort().join('+');
ok('Chaque moment met ses catégories en premier', first2(7) === 'crêpes+gruau' && first2(10, 30) === 'barre+muffin' && first2(12) === 'bol+sandwich' && first2(15) === 'barre+muffin' && first2(18) === 'chili+pâtes');
ok('Priorités, jamais restrictions : toutes les options restent proposées à toute heure', [3, 7, 11, 12, 15, 18, 22].every((h) => suggest({ now: at(h), planned: [], library: lib }).length === lib.length), `(${lib.length} options à 7 heures différentes)`);
const third = names({ now: at(12), library: lib }, 4);
ok('Dîner : les soupers viennent avant les déjeuners et collations', third.slice(2).sort().join() === 'chili,pâtes');
ok('Favori en premier, à moment égal', names({ library: [...lib, E('noix', 'food', 'Collation', { favorite: true })] }, 1)[0] === 'noix');
ok('Un favori d’un autre moment ne passe pas devant une option du moment', names({ now: at(18), library: [E('gruau', 'recipe', 'Déjeuner', { favorite: true }), E('chili', 'recipe', 'Souper')] }, 1)[0] === 'chili');
ok('Temps connu et court : départage ; temps inconnu : neutre, jamais inventé',
  names({ now: at(18), library: [E('long', 'recipe', 'Souper', { prep: 20, cook: 60 }), E('court', 'recipe', 'Souper', { prep: 10 }), E('inconnu', 'recipe', 'Souper')] }, 1)[0] === 'court'
  && suggest({ now: at(18), planned: [], library: [E('inconnu', 'recipe', 'Souper')] })[0].prepMin === undefined);
ok('Entrées archivées : jamais proposées, même favorites', suggest({ now: at(15), planned: [], library: [E('vieux', 'recipe', 'Collation', { archived: true, favorite: true }), E('neuf', 'recipe', 'Collation')] }).map((s) => s.name).join() === 'neuf');
ok('Ingrédients et préparations de base : pas proposés comme repas, sauf favori, déjà noté ou catégorie de moment',
  suggest({ now: at(15), planned: [], library: [E('farine', 'food', 'Céréales'), E('pâte', 'recipe'), E('tarte', 'recipe', undefined, { refs: ['pâte'] }), E('banane', 'food', 'Fruits', { favorite: true }), E('yogourt', 'product', 'Produits laitiers', { useCount: 2 }), E('barre', 'product', 'Collations')] }).map((s) => s.name).sort().join() === 'banane,barre,tarte,yogourt');
ok('Données manquantes (aucune catégorie) : options proposées quand même', names({ library: [E('a', 'recipe'), E('b', 'recipe'), E('c', 'meal'), E('d', 'recipe')] }).length === 3);
ok('Bibliothèque vide et aucun menu : aucune suggestion inventée', suggest({ now: at(12), planned: [], library: [] }).length === 0);

/* 3. Menu du jour */
ok('Le repas prévu maintenant passe en premier', names({ now: at(12), planned: [P('prévu-dîner', 'lunch', '12:15')], library: [E('fav', 'recipe', 'Dîner', { favorite: true })] }, 1)[0] === 'prévu-dîner');
ok('Le souper prévu ne passe pas devant une collation à 15 h, mais reste proposé', (() => { const l = names({ planned: [P('prévu-souper', 'dinner', '18:30')], library: lib }, 9); return l.indexOf('prévu-souper') >= 2 && l.includes('prévu-souper'); })());
ok('Un déjeuner prévu et non noté ne revient pas en tête à 15 h', names({ planned: [P('prévu-déj', 'breakfast', '07:30')], library: lib }).indexOf('prévu-déj') === -1);
const dup = suggest({ now: at(18), planned: [P('Chili', 'dinner', '18:00', { entryId: 'chili' })], library: lib });
ok('Un plat prévu aujourd’hui n’apparaît qu’une fois, comme repas prévu', dup[0].kind === 'planned' && !dup.some((s) => s.kind === 'library' && s.entry.id === 'chili'));
ok('Déjà mangé aujourd’hui : plus bas, jamais retiré', (() => { const l = names({ now: at(18), library: lib, eatenToday: ['chili'] }, 9); return l[0] === 'pâtes' && l.includes('chili'); })());

/* 4. Garde-fous et déterminisme */
const heavy = lib.map((e) => ({ ...e, values: { ...e.values, kcal: 5000 } }));
const none = lib.map((e) => ({ ...e, values: { kcal: null, proteinG: null, carbsG: null, fatG: null, source: 'unknown' as const } }));
ok('Les valeurs nutritionnelles n’ont aucun effet sur les suggestions', [lib, heavy, none].map((l) => names({ library: l }, 9).join()).every((x, _, a) => x === a[0]));
ok('Déterministe : mêmes données et même heure, même ordre (quel que soit l’ordre de la bibliothèque)', names({ library: lib }, 9).join() === names({ library: [...lib].reverse() }, 9).join());
const big = Array.from({ length: 123 }, (_, k) => E(`r${k}`, k % 3 ? 'recipe' : 'food', ['Souper', 'Déjeuner', 'Collation', 'Légumes'][k % 4]));
const days = new Set([4, 5, 6, 7, 8].map((d) => names({ now: at(18, 0, d), library: big }).join()));
const t0 = performance.now(); for (let k = 0; k < 100; k++) suggest({ now: at(18), planned: [], library: big }); const ms = (performance.now() - t0) / 100;
ok('123 entrées : à égalité, l’ordre varie d’un jour à l’autre ; calcul rapide', days.size >= 4 && ms < 20, `(${days.size} ordres sur 5 jours ; ${ms.toFixed(1)} ms par calcul)`);

/* 5. Avec les données de l'application (menu exemple recalé sur la semaine en cours) */
const example = JSON.parse(readFileSync('examples/exemple-menu-7-jours.json', 'utf8'));
const J0 = mondayOf(todayISO()); const off = diffDays(J0, example.plan.startDate);
example.plan.startDate = J0; example.plan.endDate = addDays(J0, 6); for (const d of example.plan.days) d.date = addDays(d.date, off);
const noon = new Date(); noon.setHours(12, 0, 0, 0);
ok('Application vide : aucune suggestion, aucun prochain repas', hungryNow(noon).list.length === 0 && !hungryNow(noon).next);
const e1 = await saveEntry({ type: 'recipe', name: 'Soupe fictive', category: 'Dîner', reference: { quantity: 1, unit: 'portion' }, portions: [], values: { kcal: 250, proteinG: 12, carbsG: 30, fatG: 8, source: 'manual' }, recipe: { servings: 4, ingredients: [], instructions: [] } });
ok('Sans menu actif : suggestions de la bibliothèque', hungryNow(noon).list.map((s) => s.name).join() === 'Soupe fictive' && !hungryNow(noon).next);
const plan = await applyNutritionImport(parseNutritionPlan(example));
const added = await addMeal(plan.id, { date: todayISO(), category: 'lunch', time: '12:30', libraryId: e1.id });
const h1 = hungryNow(noon);
ok('Recette de ma bibliothèque prévue aujourd’hui : proposée comme repas prévu, sans doublon', h1.list.filter((s) => s.name === 'Soupe fictive').length === 1 && h1.list.find((s) => s.name === 'Soupe fictive')!.kind === 'planned' && plannedMealFor(e1.id)?.id === added.id);
ok('Prochain repas prévu : à venir et non noté', !!h1.next && h1.next.time! >= '12:00');
const snap = JSON.stringify({ m: getState().nutritionMeals, p: getState().nutritionPlans, l: getState().nutritionLogs, f: getState().foodLibrary });
for (const h of [3, 8, 12, 15, 18, 22]) { const d = new Date(noon); d.setHours(h); hungryNow(d); }
ok('Consulter les suggestions n’écrit rien', snap === JSON.stringify({ m: getState().nutritionMeals, p: getState().nutritionPlans, l: getState().nutritionLogs, f: getState().foodLibrary }));
await confirmMeal(added.id);
const h2 = hungryNow(noon);
ok('Repas prévu confirmé : une seule consommation ; il n’est plus proposé comme prévu', !!logForMeal(added.id) && getState().nutritionLogs.length === 1 && !h2.list.some((s) => s.kind === 'planned' && s.meal.id === added.id) && !plannedMealFor(e1.id));
const mealsBefore = JSON.stringify(getState().nutritionMeals);
const l = await logFromLibrary(e1.id, { date: todayISO(), category: 'lunch', quantity: 1.5 });
ok('Portion ajustée : instantané proportionnel, menu inchangé', l.ownValues?.kcal === 375 && l.library?.quantity === 1.5 && l.library?.version === e1.version && JSON.stringify(getState().nutritionMeals) === mealsBefore);
await setFavorite(e1.id, true); await setArchived(e1.id, true);
ok('Entrée archivée dans l’application : retirée des suggestions', !hungryNow(noon).list.some((s) => s.kind === 'library' && s.entry.id === e1.id));

console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests de logique « J’ai faim » passent.');
process.exit(failed ? 1 : 0);
