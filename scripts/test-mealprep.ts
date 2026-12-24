/**
 * V1.2.11 — Meal Prep : tests de logique (sans navigateur ; stockage en mémoire). Données fictives.
 * Contrat 1.1 et refus, anciens menus, synchronisation avec le menu, protection, réimportation sans doublon, épicerie, macros, suppression, sauvegarde.
 *   npx tsx scripts/test-mealprep.ts
 */
import { readFileSync } from 'node:fs';
import { getState, write } from '../src/db';
import { analyzeNutritionImport, applyNutritionImport, parseNutritionPlan, previewPreps } from '../src/logic/importNutrition';
import { deletePlan, moveMeal, removeMeal, restoreMeal, sumMeals, mealsOfPlan } from '../src/logic/nutrition';
import { replaceMealRecipe, setHouseholdServings, setLeftoverSource } from '../src/logic/family';
import { computeGrocery } from '../src/logic/grocery';
import { confirmMeal } from '../src/logic/nutritionLog';
import { buildBackup, checkBackup, restoreBackup, wipeAll } from '../src/logic/backup';

import { deleteDemoData } from '../src/logic/program';
import { loadNutritionDemo } from '../src/logic/nutritionDemo';
import { addManualPrep, datesBefore, fmtMinutes, fmtPrepQty, groupsOn, keepPrep, moveBlock, movePrep, otherMenuPreps, prepStatus, prepsOn, proposalFor, removePrep, restorePrep, setPrepDone, setPrepQuantity, updatePrep } from '../src/logic/mealPrep';

// Horloge fixe (mercredi 6 janvier 2027, midi, Toronto) : résultats indépendants du jour d'exécution.
const RealDate = Date; const NOW = new RealDate('2027-01-06T12:30:00-05:00').getTime();
(globalThis as any).Date = class extends RealDate { constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(NOW); } static now() { return NOW; } };

let failed = 0;
const ok = (l: string, c: unknown, x: unknown = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const throws = async (f: () => unknown) => { try { await f(); return ''; } catch (e: any) { return String(e.message || 'erreur'); } };
const J = (f: string) => JSON.parse(readFileSync(`examples/${f}`, 'utf8'));
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const full = J('exemple-menu-meal-prep.json'); const old = J('exemple-menu-7-jours.json');
const imp = async (o: any, opts = {}) => { const p = parseNutritionPlan(o); if (!p.ok) throw new Error(p.errors.join(' | ')); return applyNutritionImport(p, opts); };
const preps = () => getState().mealPreps;
const T = (task: string) => preps().find((r) => r.taskId === task || r.aliases?.includes(task))!;
const task = (o: any, id: string) => o.plan.mealPrep.blocks.flatMap((b: any) => b.tasks).find((t: any) => t.id === id);
const errs = (f: (o: any) => void) => { const o = copy(full); f(o); return parseNutritionPlan(o).errors.join(' | '); };
const reset = async () => { await wipeAll(); };

/* 1. Contrat */
const r0 = parseNutritionPlan(full);
ok('Menu 1.1 complet accepté : 6 blocs, 14 préparations', r0.ok && r0.stats!.prepBlocks === 6 && r0.stats!.preps === 14, r0.errors);
const o0 = parseNutritionPlan(old);
ok('Ancien menu 1.0 : accepté, aucune préparation, contenu sans champ ajouté', o0.ok && !('mealPrep' in o0.content!) && o0.stats!.preps === undefined);
const refusals: [string, string, RegExp][] = [
  ['identifiant de préparation en double', errs((o) => { o.plan.mealPrep.blocks[1].tasks[0].id = 'mp-oats-1'; }), /en double/],
  ['identifiant de bloc en double', errs((o) => { o.plan.mealPrep.blocks[1].id = 'b-dimanche'; }), /en double/],
  ['recette introuvable', errs((o) => { task(o, 'mp-oats-1').recipeId = 'x'; }), /recette « x » introuvable/],
  ['repas introuvable', errs((o) => { task(o, 'mp-oats-1').mealIds = ['x']; }), /repas « x » introuvable/],
  ['date invalide', errs((o) => { o.plan.mealPrep.blocks[0].date = '2027-02-30'; }), /date invalide/],
  ['date hors période (plus de 7 jours avant)', errs((o) => { o.plan.mealPrep.blocks[0].date = '2026-12-27'; }), /hors de la période/],
  ['date après la fin du menu', errs((o) => { o.plan.mealPrep.blocks[0].date = '2027-01-11'; }), /hors de la période/],
  ['quantité négative', errs((o) => { task(o, 'mp-oats-1').quantity = -2; }), /quantité invalide/],
  ['quantité zéro', errs((o) => { task(o, 'mp-oats-1').quantity = 0; }), /quantité invalide/],
  ['durée non numérique', errs((o) => { task(o, 'mp-oats-1').minutes = 'long'; }), /durée invalide/],
  ['identifiant manquant', errs((o) => { delete task(o, 'mp-oats-1').id; }), /identifiant manquant/],
  ['liste de blocs absente', errs((o) => { o.plan.mealPrep = {}; }), /blocks/],
];
ok(`Refus clairs : ${refusals.length} incohérences du contrat`, refusals.every(([, e, re]) => re.test(e)), refusals.filter(([, e, re]) => !re.test(e)).map(([l, e]) => `${l} → ${e || 'accepté'}`).join(' ; '));
{ const o = copy(full); task(o, 'mp-poulet').quantity = -1; const msg = await throws(() => applyNutritionImport(parseNutritionPlan(o))); ok('Import atomique : une préparation invalide refuse tout le fichier', msg && !getState().nutritionPlans.length && !getState().nutritionMeals.length && !preps().length); }
{ const o = copy(full); o.plan.mealPrep.blocks[0].date = '2027-01-05'; task(o, 'mp-legumes').recipeId = 'r-poulet-citron'; delete task(o, 'mp-legumes').mealIds; delete task(o, 'mp-oats-1').quantity; delete task(o, 'mp-oats-1').minutes; const w = parseNutritionPlan(o); const t = w.warnings.join(' | ');
  ok('Signalé sans refuser : préparation après le repas, sans repas associé, sans quantité, sans durée', w.ok && /après le repas/.test(t) && /ingrédients absents de l’épicerie/.test(t) && /sans quantité/.test(t) && /sans durée/.test(t)); }
{ const o = copy(full); task(o, 'mp-poulet').type = 'lot familial'; task(o, 'mp-poulet').storage = 'Au frais'; const c = parseNutritionPlan(o).content!.mealPrep!.blocks[0].tasks.find((t) => t.id === 'mp-poulet')!; ok('Tolérances : type en français, conservation en texte simple', c.type === 'family_batch' && c.storage?.notes === 'Au frais'); }

/* 2. Import, dates, durées */
const plan = await imp(full); const P = () => getState().nutritionPlans.find((p) => p.id === plan.id)!;
ok('Préparations créées aux bonnes dates, y compris la veille du menu', preps().length === 14 && prepsOn('2027-01-03').length === 5 && prepsOn('2027-01-04').length === 2 && prepsOn('2027-01-06').length === 4 && prepsOn('2027-01-08').length === 0 && datesBefore('2027-01-04').join() === '2027-01-03');
const g3 = groupsOn('2027-01-06');
ok('Même journée : bloc principal et préparations quotidiennes distincts', g3.length === 2 && g3[0].kind === 'main' && g3[1].kind === 'daily');
ok('Durée : celle du coach si le bloc est intact (60 min pour 75 min de tâches)', groupsOn('2027-01-03')[0].time.minutes === 60 && fmtMinutes({ minutes: 75, unknown: 1 }) === 'environ 1 h 15 + ?' && fmtMinutes({ minutes: null, unknown: 2 }) === 'durée à préciser');
ok('Quantités et unités', fmtPrepQty(T('mp-muffins-bleuets')) === '6 unités' && fmtPrepQty(T('mp-legumes')) === '1 contenant' && fmtPrepQty({ quantity: 3, unit: 'contenant', type: 'other' }) === '3 contenants' && fmtPrepQty({ quantity: null, type: 'recipe' }) === 'quantité à préciser');
ok('Aucune conservation inventée : seulement ce que le menu fournit', !T('mp-smoothie-mardi').storage && Object.keys(T('mp-oats-1').storage!).join() === 'refrigeration');
ok('Rien à vérifier juste après l’import', preps().every((r) => !prepStatus(r).review && !prepStatus(r).reasons.length));

/* 3. Épicerie, macros, journal, bilan */
const lines = (o: any) => JSON.stringify(computeGrocery(o).lines);
const withPrep = lines(P()); const totals = JSON.stringify(sumMeals(mealsOfPlan(plan.id)));
{ const alone = copy(full); delete alone.plan.mealPrep; alone.schemaVersion = '1.0'; const keep = getState(); const saved = copy({ ...keep }); await reset(); const p2 = await imp(alone); const same = lines(p2) === withPrep && JSON.stringify(sumMeals(mealsOfPlan(p2.id))) === totals; ok('Épicerie identique avec et sans préparations : aucun ingrédient compté deux fois', same, `(${computeGrocery(p2).lines.length} lignes)`); await restoreBackup(saved as any); }
const report0 = JSON.stringify(getState().nutritionLogs);
for (const r of prepsOn('2027-01-03')) await setPrepDone(r.id, true);
await addManualPrep({ name: 'Soupe fictive', quantity: 4, unit: 'portion', date: '2027-01-05', planRecordId: plan.id, recipeId: 'r-chili-lentilles' });
await setPrepQuantity(T('mp-muffins-banane').id, 12);
ok('Terminer, ajouter ou modifier une préparation ne change ni l’épicerie, ni les macros, ni le journal', lines(P()) === withPrep && JSON.stringify(sumMeals(mealsOfPlan(plan.id))) === totals && JSON.stringify(getState().nutritionLogs) === report0 && !getState().nutritionLogs.length);
ok('Durée du bloc recalculée après une modification', groupsOn('2027-01-06')[0].time.minutes === 53);

/* 4. Réalisée : protégée ; confirmation annulable */
const done = T('mp-oats-1');
ok('Préparation terminée : déplacement, quantité et retrait refusés', [await throws(() => movePrep(done.id, '2027-01-04')), await throws(() => setPrepQuantity(done.id, 4)), await throws(() => removePrep(done.id))].every((m) => /terminée/.test(m)));
await setPrepDone(done.id, false); ok('Confirmation annulable', !T('mp-oats-1').done && T('mp-oats-1').changes.at(-1)!.kind === 'undone'); await setPrepDone(done.id, true);
ok('Ajout manuel : nom, quantité positive et date obligatoires', !!(await throws(() => addManualPrep({ name: ' ', quantity: 1, date: '2027-01-05' }))) && !!(await throws(() => addManualPrep({ name: 'x', quantity: 0, date: '2027-01-05' }))) && !!(await throws(() => addManualPrep({ name: 'x', quantity: 1, date: '2027-13-05' as any }))));

/* 5. Changements au menu : constatés, jamais appliqués */
const meal = (k: string) => `${plan.id}:${k}`;
const frozen = (id: string) => JSON.stringify(T(id));
const b1 = frozen('mp-restants-chili'), bOats = frozen('mp-oats-2');
await moveMeal(meal('d5-din'), '2027-01-09');
ok('Repas déplacé : préparation signalée, mais intacte', prepStatus(T('mp-restants-chili')).review && /passe du/.test(prepStatus(T('mp-restants-chili')).reasons.join()) && frozen('mp-restants-chili') === b1);
await moveMeal(meal('d5-din'), '2027-01-08'); ok('Repas remis à sa place : plus rien à vérifier', !prepStatus(T('mp-restants-chili')).review);
await setHouseholdServings(meal('d4-post'), { served: 3 });
{ const pr = proposalFor(T('mp-oats-2')); ok('Portions modifiées : quantité proposée (2 → 4), rien d’appliqué', prepStatus(T('mp-oats-2')).review && pr.quantity === 4 && pr.scaled && frozen('mp-oats-2') === bOats, `(${pr.quantity})`); }
await updatePrep(T('mp-oats-2').id, { quantity: 4, date: '2027-01-06' });
ok('« Mettre à jour » : seulement cette préparation, écart résolu', T('mp-oats-2').quantity === 4 && !prepStatus(T('mp-oats-2')).review);
await setHouseholdServings(meal('d4-colpm'), { served: 6 });
ok('Quantité modifiée par l’utilisatrice : conservée dans la proposition (12)', prepStatus(T('mp-muffins-banane')).review && proposalFor(T('mp-muffins-banane')).quantity === 12 && !proposalFor(T('mp-muffins-banane')).scaled);
await keepPrep(T('mp-muffins-banane').id); ok('« Garder » : préparation inchangée, plus signalée', T('mp-muffins-banane').quantity === 12 && !prepStatus(T('mp-muffins-banane')).review);
await replaceMealRecipe(meal('d7-din'), { recipeId: 'r-crevettes' });
ok('Repas remplacé : aucune mise à jour possible, garder ou retirer', prepStatus(T('mp-burritos')).review && /remplacé par/.test(prepStatus(T('mp-burritos')).reasons.join()) && !proposalFor(T('mp-burritos')).canUpdate && !!(await throws(() => updatePrep(T('mp-burritos').id, { quantity: 3, date: '2027-01-06' }))));
await removeMeal(meal('d3-colpm')); { const s = prepStatus(T('mp-legumes')); ok('Repas retiré, préparation terminée : note seulement, aucune décision demandée', !s.review && /plus au menu/.test(s.reasons.join()) && !!T('mp-legumes').done); } await restoreMeal(meal('d3-colpm'));
await setLeftoverSource(meal('d2-din'), null); ok('Restants modifiés : portionnement signalé', /n’utilise plus de restants/.test(prepStatus(T('mp-restants-mardi')).reasons.join())); await setLeftoverSource(meal('d2-din'), meal('d1-sou'));
{ const before = frozen('mp-smoothie-mardi'); await confirmMeal(meal('d2-pre')); ok('Manger un repas ne coche pas sa préparation', frozen('mp-smoothie-mardi') === before && !T('mp-smoothie-mardi').done); }

/* 6. Déplacements */
{ await setPrepDone(T('mp-restants-mercredi').id, true); const n = await moveBlock(P().planId, 'b-mardi-soir', '2027-01-05', '2027-01-07'); ok('Bloc déplacé : les préparations à faire suivent, la terminée reste à sa date', n === 1 && T('mp-decongeler-dinde').date === '2027-01-07' && T('mp-restants-mercredi').date === '2027-01-05'); }
ok('Préparation prévue après son repas : indication, sans blocage', prepStatus(T('mp-decongeler-dinde')).late === '2027-01-06');
await movePrep(T('mp-restants-mardi').id, '2027-01-09'); ok('Préparation déplacée : rejoint le bloc de cette journée', T('mp-restants-mardi').block!.id === 'b-samedi-soir'); await movePrep(T('mp-restants-mardi').id, '2027-01-04'); ok('Retour à la date d’origine : bloc d’origine retrouvé', T('mp-restants-mardi').block!.id === 'b-lundi-soir');
await removePrep(T('mp-decongeler-burritos').id); const gone = !prepsOn('2027-01-09').length; await restorePrep(T('mp-decongeler-burritos').id); ok('Retirer puis rétablir', gone && prepsOn('2027-01-09').length === 1);

/* 7. Réimportation (MP-A3) */
{ const n0 = preps().length, snap = JSON.stringify(preps()); await imp(full); ok('Réimport à l’identique : aucun doublon, aucun changement', preps().length === n0 && JSON.stringify(preps()) === snap); }
{ const v2 = copy(full); v2.plan.version = 2; v2.plan.recipes[0].name += ' (v2)'; v2.plan.days[4].meals[0].notes = 'Nouvelle version fictive';
  task(v2, 'mp-smoothie-mardi').minutes = 7; task(v2, 'mp-oats-1').id = 'oats-renomme'; task(v2, 'mp-muffins-banane').id = 'banane-renomme'; const b = v2.plan.mealPrep.blocks;
  b[4].tasks = [{ id: 'mp-nouveau', name: 'Nouvelle préparation fictive', type: 'other', quantity: 1, unit: 'portion', minutes: 3 }]; b[2].tasks.push({ id: 'mp-soupe', name: 'Soupe fictive', type: 'recipe', quantity: 2, unit: 'portions', minutes: 9 });
  const parsed = parseNutritionPlan(v2); const an = analyzeNutritionImport(parsed.content!, parsed.hash!); const pv = previewPreps(parsed, an); const before = copy(preps()); const doneB = before.filter((r) => r.done);
  const p2 = await applyNutritionImport(parsed); const names = preps().filter((r) => !r.removed).map((r) => `${r.date}|${r.name}`);
  ok('Nouvelle version : terminées et modifiées conservées à l’identique', doneB.every((r) => { const n = preps().find((x) => x.id === r.id); return n && n.done!.at === r.done!.at && n.quantity === r.quantity && n.date === r.date && n.name === r.name; }) && T('mp-muffins-banane').quantity === 12, `(${doneB.length} terminées)`);
  ok('Aucun doublon, même si le coach renomme les identifiants ou reprend un ajout manuel', new Set(names).size === names.length && preps().filter((r) => r.name === 'Overnight oats' && r.date === '2027-01-03').length === 1 && preps().filter((r) => r.name === 'Soupe fictive').length === 1 && preps().filter((r) => /banane/.test(r.name)).length === 1, names.filter((x, i) => names.indexOf(x) !== i).join());
  ok('Préparations intactes : mises à jour, ajoutées ou retirées selon le nouveau menu', T('mp-smoothie-mardi').minutes === 7 && !!T('mp-nouveau') && !T('mp-restants-chili'));
  ok('Aperçu avant import fidèle au résultat', pv.added === 1 && pv.del.length === 1 && pv.deduped.join() === 'Soupe fictive' && pv.kept.length >= doneB.length, `(${pv.added} ajoutée, ${pv.del.length} retirée, ${pv.kept.length} conservées)`);
  const n1 = preps().length; await imp(v2); ok('Réimport de la nouvelle version : toujours aucun doublon', preps().length === n1 && p2.importSeq === 2);
  await deletePlan(p2.id); ok('Suppression de la nouvelle version : terminées et manuelles conservées, menu précédent remis en vigueur sans doublon', doneB.every((r) => preps().some((x) => x.id === r.id && x.done)) && preps().some((r) => r.origin === 'manual') && !T('mp-nouveau') && !!T('mp-restants-chili') && preps().filter((r) => r.name === 'Overnight oats' && r.date === '2027-01-03').length === 1);
  await deletePlan(plan.id); ok('Suppression du menu : seules les terminées et les manuelles restent, lisibles et sans alerte', preps().every((r) => r.done || r.origin === 'manual') && preps().filter((r) => r.done).length === doneB.length && preps().every((r) => !prepStatus(r).review) && prepsOn('2027-01-03').length === 5 && T('mp-oats-1').recipeName === 'Overnight oats aux petits fruits');
  await imp(full); ok('Menu réimporté après suppression : aucune préparation terminée en double', preps().filter((r) => r.name === 'Overnight oats' && r.date === '2027-01-03').length === 1 && !!T('mp-oats-1').done); }

/* 8. Préparations ajoutées à un menu déjà en place (MP-T6) */
await reset();
{ const base = copy(full); delete base.plan.mealPrep; base.schemaVersion = '1.0'; const p = await imp(base); await moveMeal(`${p.id}:d2-sou`, '2027-01-07'); const meals0 = JSON.stringify(getState().nutritionMeals);
  const plus = copy(full); plus.plan.version = 2; const q = await imp(plus);
  ok('Menu 1.0 en place, puis même menu avec préparations : ajoutées sur place, repas déplacés intacts', q.id === p.id && getState().nutritionPlans.length === 1 && JSON.stringify(getState().nutritionMeals) === meals0 && preps().length === 14);
  ok('Un repas déplacé avant l’ajout est signalé', /passe du/.test(prepStatus(T('mp-legumes')).reasons.join()));
  await imp(base); ok('Réimport du même menu sans préparations : celles en place sont conservées', preps().length === 14 && getState().nutritionPlans.length === 1);
  const other = copy(base); other.plan.days[0].meals[0].name = 'Autre déjeuner fictif'; await imp(other); ok('Nouvelle version sans section de préparation : préparations conservées et signalées si touchées', preps().length === 14 && getState().nutritionPlans.length === 2 && prepStatus(T('mp-oats-1')).review);
  const empty = copy(full); empty.plan.version = 3; empty.plan.mealPrep = { blocks: [] }; await setPrepDone(T('mp-boules').id, true); await imp(empty); ok('Section vide : le menu ne prévoit plus rien, la terminée reste', preps().length === 1 && !!T('mp-boules').done); }

/* 9. Autre menu sur les mêmes jours ; même identifiant réutilisé une autre semaine */
await reset(); await imp(full);
{ const o = copy(old); const p = await imp(o, { strategy: 'replace' }); ok('Autre menu prioritaire : anciennes préparations hors de l’accueil, conservées dans Planification', prepsOn('2027-01-06').length === 0 && otherMenuPreps().length === 14); await deletePlan(p.id); ok('Menu prioritaire supprimé : préparations de retour', prepsOn('2027-01-06').length === 4 && !otherMenuPreps().length); }
{ for (const r of prepsOn('2027-01-03')) await setPrepDone(r.id, true); const w = copy(full); const sh = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10); w.plan.startDate = sh(w.plan.startDate); w.plan.endDate = sh(w.plan.endDate); for (const d of w.plan.days) d.date = sh(d.date); for (const b of w.plan.mealPrep.blocks) b.date = sh(b.date); await imp(w);
  ok('Même identifiant de menu réutilisé la semaine suivante : l’historique reste, la nouvelle semaine est complète', prepsOn('2027-01-03').length === 5 && prepsOn('2027-01-10').filter((r) => !r.done).length === 5 && prepsOn('2027-01-13').length === 4); }

/* 10. Sauvegarde, démo */
{ await addManualPrep({ name: 'Manuel fictif', quantity: 1, date: '2027-01-12' }); const bk = JSON.parse(JSON.stringify(buildBackup())); const snap = JSON.stringify(preps()); await reset(); const ck = checkBackup(bk); await restoreBackup(ck.data!);
  ok('Sauvegarde 1.6 : préparations restaurées à l’identique', bk.schemaVersion === '1.6' && ck.ok && !ck.warnings!.length && JSON.stringify(preps()) === snap);
  const b15 = copy(bk); b15.schemaVersion = '1.5'; delete b15.data.mealPreps; const c15 = checkBackup(b15); ok('Sauvegarde 1.5 acceptée, avec avertissement si des préparations seraient effacées', c15.ok && c15.data!.mealPreps.length === 0 && c15.warnings!.some((w) => /préparation culinaire/.test(w))); }
await reset(); { await addManualPrep({ name: 'À moi (fictif)', quantity: 1, date: '2027-01-05' }); await loadNutritionDemo(); const n = preps().filter((r) => r.isDemo).length; await deleteDemoData(); ok('Démo : préparations fictives supprimées avec elle, les vôtres conservées', n === 14 && preps().length === 1 && preps()[0].origin === 'manual'); }
void write;
console.log(`\n${failed ? `${failed} échec(s)` : 'Tous les tests de logique Meal Prep passent'}`);
process.exit(failed ? 1 : 0);
