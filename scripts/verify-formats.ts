/** Valide les exemples avec les schémas JSON ET les validateurs de l'application. */
import { readFileSync } from 'node:fs';
// @ts-ignore
import Ajv from 'ajv';
import { validateProgram } from '../src/logic/importProgram';
import { parseAdjustment } from '../src/logic/adjust';
import { parseNutritionPlan } from '../src/logic/importNutrition';
import { parseAnalysisResult } from '../src/logic/foodAnalysis';
import { parseFoodLibrary } from '../src/logic/foodLibrary';
const sc = (f: string) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
for (const f of ['program.schema.json', 'adjustment.schema.json', 'weekly-report.schema.json', 'nutrition-plan.schema.json', 'food-analysis-request.schema.json', 'food-analysis-result.schema.json', 'food-library.schema.json']) ajv.addSchema(sc(f), f);
const j = (f: string) => JSON.parse(readFileSync('examples/' + f, 'utf8'));
const sc15 = { ...sc('historique/weekly-report-1.5.schema.json'), $id: 'weekly-report-1.5' };
ajv.addSchema(sc15, 'weekly-report-1.5');
const sc16 = { ...sc('historique/weekly-report-1.6.schema.json'), $id: 'weekly-report-1.6' };
ajv.addSchema(sc16, 'weekly-report-1.6');
const sc17 = { ...sc('historique/weekly-report-1.7.schema.json'), $id: 'weekly-report-1.7' };
ajv.addSchema(sc17, 'weekly-report-1.7');
const sc18 = { ...sc('historique/weekly-report-1.8.schema.json'), $id: 'weekly-report-1.8' };
ajv.addSchema(sc18, 'weekly-report-1.8');
const sc19 = { ...sc('historique/weekly-report-1.9.schema.json'), $id: 'weekly-report-1.9' };
ajv.addSchema(sc19, 'weekly-report-1.9');
const sc110 = { ...sc('historique/weekly-report-1.10.schema.json'), $id: 'weekly-report-1.10' };
ajv.addSchema(sc110, 'weekly-report-1.10');
const sc111 = { ...sc('historique/weekly-report-1.11.schema.json'), $id: 'weekly-report-1.11' };
ajv.addSchema(sc111, 'weekly-report-1.11');
ajv.addSchema({ ...sc('historique/nutrition-plan-1.0.schema.json'), $id: 'nutrition-plan-1.0' }, 'nutrition-plan-1.0');
let bad = false;
const chk = (f: string, s: string) => { const ok = ajv.validate(s, j(f)); console.log(`${ok ? "✅" : "❌"} schéma  ${f} → ${s}`); if (!ok) { bad = true; console.log(ajv.errors); } };
chk('exemple-programme-1-semaine.json', 'program.schema.json');
chk('exemple-ajustement-semaine-2.json', 'adjustment.schema.json');
chk('exemple-ajustement-demo.json', 'adjustment.schema.json'); // V1.2.9 : à importer avec la démo pour la validation manuelle
chk('program-12-semaines.json', 'program.schema.json');
chk('adjustment-semaine-2.json', 'adjustment.schema.json');
chk('weekly-report-exemple.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.6-supplementaires.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.6-supplementaires.json', 'weekly-report-1.6');
// V1.2.1 : bilan 1.7 avec section Nutrition (facultative)
chk('exemple-bilan-v1.7-nutrition.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.7-nutrition.json', 'weekly-report-1.7');
// V1.2.2 : bilan 1.8 (suivi des analyses)
chk('exemple-bilan-v1.8-analyses.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.8-analyses.json', 'weekly-report-1.8');
// 1.2.3-rc.4 : bilan 1.9 sans programme d’entraînement (program = null, modules, notApplicable)
chk('exemple-bilan-v1.9-sans-programme.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.9-sans-programme.json', 'weekly-report-1.9');
// V1.2.6 : bilan 1.10 (hydratation, suppléments) ; ajouts facultatifs, donc lisible aussi selon le schéma 1.9 figé
chk('exemple-bilan-v1.10-hydratation.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.10-hydratation.json', 'weekly-report-1.9');
// V1.2.7 : bilan 1.11 (poids hebdomadaire facultatif) ; ajout facultatif, donc lisible aussi selon le schéma 1.10 figé
chk('exemple-bilan-v1.11-poids.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.11-poids.json', 'weekly-report-1.10');
chk('exemple-bilan-v1.10-hydratation.json', 'weekly-report-1.10');
// V1.2.8 : bilan 1.12 consolidé (Sport, Wellness et Nutrition par jour) ; ajouts facultatifs, donc lisible aussi selon le schéma 1.11 figé
chk('exemple-bilan-v1.12-consolide.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.12-consolide.json', 'weekly-report-1.11');
chk('exemple-bilan-v1.11-poids.json', 'weekly-report-1.11');
// Rétrocompatibilité : les bilans 1.5 restent valides avec le schéma 1.6 ; le schéma 1.5 figé valide toujours ses exemples
chk('historique/exemple-bilan-complet-v1.5.json', 'weekly-report.schema.json');
chk('historique/exemple-bilan-complet-v1.5.json', 'weekly-report-1.5');
// V1.2.0 : menu hebdomadaire (hybrid2027.nutritionPlan 1.0)
chk('exemple-menu-7-jours.json', 'nutrition-plan.schema.json');
// V1.2.11 : menu 1.1 (préparations culinaires, section facultative). Un menu 1.0 reste valide selon le schéma courant ET selon le schéma 1.0 figé.
chk('exemple-menu-meal-prep.json', 'nutrition-plan.schema.json');
chk('exemple-menu-7-jours.json', 'nutrition-plan-1.0');
// V1.2.2 : demande et résultat d'analyse alimentaire
chk('exemple-demande-analyse.json', 'food-analysis-request.schema.json');
chk('exemple-resultat-analyse.json', 'food-analysis-result.schema.json');
// V1.2.3 : bibliothèque alimentaire personnelle
chk('exemple-bibliotheque.json', 'food-library.schema.json');
const v = validateProgram(j('exemple-programme-1-semaine.json'));
console.log(`${v.ok ? '✅' : '❌'} app     programme : ${v.errors.length} erreur(s), ${v.warnings.length} avertissement(s)`, v.errors, v.warnings);
const a = parseAdjustment(j('exemple-ajustement-semaine-2.json'), v.content!, 1);
console.log(`${a.ok ? '✅' : '❌'} app     ajustement : ${a.errors.length} erreur(s)`, a.errors, a.warnings);
const n = parseNutritionPlan(j('exemple-menu-7-jours.json'));
console.log(`${n.ok ? '✅' : '❌'} app     menu : ${n.errors.length} erreur(s), ${n.warnings.length} remarque(s), ${n.stats?.days} journées, ${n.stats?.meals} repas, ${n.stats?.recipes} recettes`, n.errors, n.warnings);
const np = parseNutritionPlan(j('exemple-menu-meal-prep.json'));
console.log(`${np.ok ? '✅' : '❌'} app     menu 1.1 : ${np.errors.length} erreur(s), ${np.stats?.preps} préparations en ${np.stats?.prepBlocks} blocs`, np.errors);
const fr = parseAnalysisResult(j('exemple-resultat-analyse.json'));
console.log(`${fr.ok ? '✅' : '❌'} app     résultat d’analyse : ${fr.errors.length} erreur(s), ${fr.lines.length} repas (${fr.lines.filter((l) => l.status === 'needs_info').length} à préciser)`, fr.errors);
const fl = parseFoodLibrary(j('exemple-bibliotheque.json'));
console.log(`${fl.ok ? '✅' : '❌'} app     bibliothèque : ${fl.errors.length} erreur(s), ${fl.lines.length} entrées (${[...new Set(fl.lines.map((l) => l.draft.type))].join(', ')})`, fl.errors);
if (!v.ok || !a.ok || !n.ok || !np.ok || !fr.ok || !fl.ok) bad = true;
process.exit(bad ? 1 : 0);
