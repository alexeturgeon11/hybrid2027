/**
 * V1.2.0 — tests de la logique Nutrition (sans navigateur ; stockage en mémoire).
 * V1.2.1 — journal alimentaire : confirmation, regroupement sans doublon, instantané, valeurs inconnues.
 * V1.2.2 — analyse assistée : demande, validation et application des résultats (doublons, résultats obsolètes, atomicité), photos.
 *   npx tsx scripts/test-nutrition.ts
 */
import { readFileSync } from 'node:fs';
import { getState } from '../src/db';
import { applyNutritionImport, analyzeNutritionImport, hashContent, parseNutritionPlan } from '../src/logic/importNutrition';
import { addMeal, deletePlan, mealTotals, mealsOn, moveMeal, planForDate, scaleValues, setServings, sumMeals, swapMeals, targetFor } from '../src/logic/nutrition';
import { demoNutritionJSON } from '../src/logic/nutritionDemo';
import { addSpontaneous, confirmDay, confirmMeal, dayJournal, draftFor, logForMeal, logTotals, markNotEaten, saveLog, unconfirm } from '../src/logic/nutritionLog';
import { todayISO } from '../src/logic/dates';
import { analysisStatus } from '../src/logic/nutritionLog';
import { applyAnalysisResult, buildAnalysisRequest, markRequested, parseAnalysisResult, reviewAnalysisResult } from '../src/logic/foodAnalysis';
import { deletePhotos } from '../src/logic/photos';
import { nutritionReportJSON } from '../src/logic/nutritionReport';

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

// 10. V1.2.1 — journal alimentaire (menu recalé sur la semaine en cours : seuls aujourd'hui et le passé se confirment)
const today = todayISO();
const cur = await applyNutritionImport(parseNutritionPlan(demoNutritionJSON(today)));
const todays = mealsOn(today).meals.filter((m) => m.planRecordId === cur.id);
const [m1, m2, m3] = todays;
const l1 = await confirmMeal(m1.id); const again1 = await confirmMeal(m1.id);
ok('Confirmation en un geste : portion prévue, instantané figé, idempotente', l1.status === 'eaten_as_planned' && l1.servings === m1.personalServings && l1.planned!.name === m1.name && again1.id === l1.id && getState().nutritionLogs.filter((l) => l.plannedMealId === m1.id).length === 1);
const d2 = draftFor(m2.id); d2.status = 'eaten_as_planned'; d2.servings = (m2.personalServings || 1) / 2; await saveLog(d2);
const saved2 = JSON.stringify(logForMeal(m2.id));
const n = await confirmDay(today);
ok('Confirmation groupée : seulement les repas non documentés, sans écraser ni dupliquer', n === todays.length - 2 && JSON.stringify(logForMeal(m2.id)) === saved2 && logForMeal(m2.id)!.status === 'eaten_modified' && new Set(getState().nutritionLogs.map((l) => l.id)).size === getState().nutritionLogs.length && (await confirmDay(today)) === 0);
const before = logTotals(logForMeal(m1.id)!).kcal.value;
await setServings(m1.id, (m1.personalServings || 1) * 3).catch(() => {});
ok('Repas documenté : la planification est verrouillée et la consommation inchangée', logTotals(logForMeal(m1.id)!).kcal.value === before && getState().nutritionMeals.find((m) => m.id === m1.id)!.personalServings === m1.personalServings);
if (m3) { await unconfirm(logForMeal(m3.id)!.id); await markNotEaten(m3.id); }
ok('« Pas mangé » = zéro réel, pas une valeur inconnue', !m3 || (logTotals(logForMeal(m3.id)!).kcal.value === 0 && logTotals(logForMeal(m3.id)!).kcal.unknown === 0));
const sp = await addSpontaneous({ date: today, category: 'snack_pm', name: 'Collation imprévue' });
ok('Repas spontané sans valeurs : « à analyser », jamais zéro', sp.pendingAnalysis === true && logTotals(sp).kcal.value === null && logTotals(sp).kcal.unknown === 1);
const dj = dayJournal(today);
ok('Bilan de la journée : prévu et consommé distincts, inconnu signalé', dj.counts.documented === todays.length && dj.counts.spontaneous === 1 && dj.counts.pendingAnalysis === 1 && dj.consumed.kcal.unknown >= 1 && dj.planned!.kcal.value !== dj.consumed.kcal.value);
const future = mealsOn(cur.endDate).meals.find((m) => m.planRecordId === cur.id);
ok('Un jour à venir ne se confirme pas', cur.endDate <= today || (await throws(() => confirmMeal(future!.id))));
await deletePlan(cur.id);
ok('Suppression du menu : les consommations restent', getState().nutritionLogs.filter((l) => l.planRecordId === cur.id).length === todays.length && dayJournal(today).consumed.kcal.value !== null);

// 11. V1.2.2 — analyse alimentaire assistée (échanges manuels)
const fakePhoto = (id: string, kind: 'meal' | 'label' = 'meal') => ({ id, kind, ref: `hyb-${id}.jpg`, dataUrl: 'data:image/jpeg;base64,AAAA', width: 10, height: 10, bytes: 3, createdAt: new Date().toISOString() });
const a1 = await addSpontaneous({ date: today, category: 'lunch', name: '', description: 'Bol de riz au poulet', quantities: '1 grand bol', photos: [fakePhoto('ph-a1'), fakePhoto('ph-a1b', 'label')] });
ok('Repas sans macros : enregistré tout de suite, photos associées, valeurs inconnues', a1.name === 'Bol de riz au poulet' && a1.pendingAnalysis === true && analysisStatus(a1) === 'to_analyze' && a1.photoIds!.length === 2 && getState().foodPhotos.filter((p) => p.logId === a1.id).length === 2 && logTotals(a1).kcal.value === null);
const a2 = await addSpontaneous({ date: today, category: 'snack_pm', name: 'Barre', photos: [fakePhoto('ph-a2', 'label')] });
const req = buildAnalysisRequest([a1.id, a2.id]);
ok('Demande groupée : identifiants stables, révision, date réelle, références des photos (sans image)', req.json.format === 'hybrid2027.foodAnalysisRequest' && req.json.meals.length === 2 && req.json.meals.every((m: any) => m.revision === 1 && m.date === today) && req.json.meals.find((m: any) => m.mealRef === a1.id).photos.map((p: any) => p.ref).join() === 'hyb-ph-a1.jpg,hyb-ph-a1b.jpg' && !req.text.includes('base64') && req.photoCount === 3 && req.json.meals.find((m: any) => m.mealRef === a1.id).quantities === '1 grand bol');
await markRequested(req);
const la1 = getState().nutritionLogs.find((l) => l.id === a1.id)!;
ok('Demande transmise : « En attente de résultat », révision inchangée', analysisStatus(la1) === 'awaiting' && la1.revision === 1 && la1.analysis!.requestId === req.requestId && la1.pendingAnalysis === true);
const bad1 = parseAnalysisResult({ format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', results: [{ mealRef: a1.id, revision: 1, status: 'needs_info', values: {} }, { mealRef: a2.id, revision: 1, values: { kcal: -5 } }, { mealRef: a2.id, revision: 1, values: { kcal: 10 } }] });
ok('Résultat invalide refusé (resultId, questions, valeur négative, doublon de repas)', !bad1.ok && bad1.errors.some((e) => /resultId/.test(e)) && bad1.errors.some((e) => /needs_info/.test(e)) && bad1.errors.some((e) => /positif/.test(e)) && bad1.errors.some((e) => /deux fois/.test(e)));
ok('Une demande importée par erreur est reconnue', /demande d’analyse/.test(parseAnalysisResult(req.json).errors[0]));
const before11 = JSON.stringify(getState().nutritionLogs);
await applyAnalysisResult(bad1, [a1.id]).catch(() => {});
ok('Import invalide : rien n’est modifié', JSON.stringify(getState().nutritionLogs) === before11);
const res1 = { format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', resultId: 'res-1', requestId: req.requestId, analyst: { name: 'ChatGPT' }, results: [
  { mealRef: a1.id, revision: 1, status: 'analyzed', values: { kcal: 640, proteinG: 42, carbsG: 78, fatG: 14 }, assumptions: ['Bol de 500 ml'], uncertainty: 'medium', basis: ['description', 'photo'] },
  { mealRef: a2.id, revision: 1, status: 'needs_info', values: { kcal: null }, questions: ['Quelle marque ?'], uncertainty: 'high' },
] };
const pr1 = parseAnalysisResult(res1);
const rv1 = reviewAnalysisResult(pr1);
await applyAnalysisResult(pr1, [a1.id]);
const la1b = getState().nutritionLogs.find((l) => l.id === a1.id)!; const la2b = getState().nutritionLogs.find((l) => l.id === a2.id)!;
ok('Résultat appliqué après validation : valeurs estimées, hypothèses, incertitude, provenance, révision', pr1.ok && rv1.every((r) => r.state === 'ok' && r.defaultOn) && analysisStatus(la1b) === 'analyzed' && la1b.ownValues!.kcal === 640 && la1b.ownValues!.source === 'ai_estimate' && !la1b.pendingAnalysis && la1b.revision === 2 && la1b.analysis!.result!.assumptions[0] === 'Bol de 500 ml' && la1b.analysis!.result!.uncertainty === 'medium' && la1b.analysis!.result!.analyst!.name === 'ChatGPT' && logTotals(la1b).kcal.value === 640);
ok('Application partielle et atomique : la ligne non choisie reste en attente', analysisStatus(la2b) === 'awaiting' && la2b.revision === 1);
const rv1b = reviewAnalysisResult(parseAnalysisResult(res1));
ok('Doublon : un résultat déjà appliqué ne se réapplique pas', rv1b.find((r) => r.line.mealRef === a1.id)!.state === 'duplicate' && !rv1b.find((r) => r.line.mealRef === a1.id)!.selectable);
await applyAnalysisResult(parseAnalysisResult(res1), [a2.id]);
const la2c = getState().nutritionLogs.find((l) => l.id === a2.id)!;
ok('« À préciser » : questions conservées, valeurs toujours inconnues', analysisStatus(la2c) === 'needs_info' && la2c.pendingAnalysis === true && logTotals(la2c).kcal.value === null && la2c.analysis!.result!.questions[0] === 'Quelle marque ?');
// résultat obsolète : repas modifié après la demande
const a3 = await addSpontaneous({ date: today, category: 'dinner', name: 'Pâtes', description: 'pâtes sauce rosée' });
const req3 = buildAnalysisRequest([a3.id]); await markRequested(req3);
await saveLog({ ...getState().nutritionLogs.find((l) => l.id === a3.id)!, description: 'pâtes sauce rosée et saucisse' });
const res3 = parseAnalysisResult({ format: 'hybrid2027.foodAnalysisResult', schemaVersion: '1.0', resultId: 'res-3', requestId: req3.requestId, results: [{ mealRef: a3.id, revision: 1, status: 'analyzed', values: { kcal: 700, proteinG: 25, carbsG: 95, fatG: 22 } }] });
const rv3 = reviewAnalysisResult(res3)[0];
ok('Résultat obsolète : jamais appliqué en silence (décoché, signalé)', rv3.state === 'stale' && !rv3.defaultOn && rv3.selectable && getState().nutritionLogs.find((l) => l.id === a3.id)!.ownValues === undefined);
await applyAnalysisResult(res3, [a3.id]);
ok('Résultat obsolète appliqué seulement sur choix explicite', getState().nutritionLogs.find((l) => l.id === a3.id)!.ownValues!.kcal === 700);
const rep11 = nutritionReportJSON(today, today, today).summary.analysis;
ok('Bilan : renseignés, analysés, en attente, estimés, couverture', rep11.analyzed === 2 && rep11.needsInfo === 1 && rep11.estimated >= 2 && rep11.withPhotos === 2 && rep11.coveragePct !== null && rep11.pending === rep11.toAnalyze + rep11.awaiting + rep11.needsInfo);
await deletePhotos(['ph-a1b']);
ok('Suppression d’une photo : retirée du repas, le repas reste', getState().foodPhotos.every((p) => p.id !== 'ph-a1b') && getState().nutritionLogs.find((l) => l.id === a1.id)!.photoIds!.join() === 'ph-a1');
await unconfirm(a1.id);
ok('Suppression du repas : ses photos sont supprimées aussi', !getState().foodPhotos.some((p) => p.logId === a1.id));

console.log(`\n${failed ? `${failed} échec(s)` : 'Tous les tests de logique Nutrition sont réussis'}`);
process.exit(failed ? 1 : 0);
