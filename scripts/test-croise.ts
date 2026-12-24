/**
 * V1.2.8 — Bilan consolidé et données croisées : tests de logique (sans navigateur ; stockage en mémoire). Données FICTIVES seulement.
 *   npx tsx scripts/test-croise.ts            EXAMPLE=<dossier> écrit aussi l'exemple de bilan 1.12
 * Horloge fixée au dimanche 10 janvier 2027, 20 h : données complètes, partielles, absentes et contradictoires, avec et sans programme ni menu.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv';

const RealDate = Date; const NOW = new RealDate('2027-01-10T20:00:00-05:00').getTime();
class FixedDate extends RealDate { constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(NOW); } static now() { return NOW; } }
(globalThis as any).Date = FixedDate;

const { getState, write } = await import('../src/db');
const { wipeAll } = await import('../src/logic/backup');
const { addDays, todayISO } = await import('../src/logic/dates');
const { validateProgram } = await import('../src/logic/importProgram');
const { activeContent, addVersion, createProgramFromContent } = await import('../src/logic/program');
const { calendarWeekMetrics, previousCalendarWeeks, weekMetrics } = await import('../src/logic/review');
const { DEFAULT_EXPORT, buildMarkdown, buildReportJSON } = await import('../src/logic/export');
const { computeIndicator } = await import('../src/logic/recovery');
const { parseNutritionPlan, applyNutritionImport } = await import('../src/logic/importNutrition');
const { parseAdjustment } = await import('../src/logic/adjust');
const { mealsOn } = await import('../src/logic/nutrition');
const { addSpontaneous, confirmDay, confirmMeal, draftFor, markNotEaten, saveLog } = await import('../src/logic/nutritionLog');
const { addWater } = await import('../src/logic/intake');
const { JOINT_COACH_NOTE, dayType, dayTypes } = await import('../src/logic/crossReport');

let failed = 0;
const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const j = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false } as any);
const sc = (f: string) => ({ ...j('schemas/' + f), $schema: 'http://json-schema.org/draft-07/schema#' });
ajv.addSchema(sc('program.schema.json'), 'program.schema.json'); ajv.addSchema(sc('weekly-report.schema.json'), 'wr'); ajv.addSchema({ ...sc('historique/weekly-report-1.11.schema.json'), $id: 'wr1.11' }, 'wr1.11');
const invalid = (d: any) => ['wr', 'wr1.11'].map((s) => (ajv.validate(s, JSON.parse(JSON.stringify(d))) ? '' : `${s} : ${ajv.errorsText(ajv.errors)}`)).join('').slice(0, 400);
const T = todayISO();
const review = (weekStart?: string): any => ({ id: 'r', programId: '', weekNumber: weekStart ? 0 : 1, weekStart, generatedAt: new Date().toISOString(), questions: [], answers: {} });
const calendar = (o: any = {}) => { const m = calendarWeekMetrics('2027-01-04'); const i = { version: null, metrics: m, prev: previousCalendarWeeks('2027-01-04', 3), indicator: computeIndicator(getState().settings.rules, T), review: review('2027-01-04'), options: { ...DEFAULT_EXPORT, ...o } }; return { json: buildReportJSON(i), md: buildMarkdown(i) }; };
const program = (o: any = {}) => { const v = activeContent()!; const i = { version: v, metrics: weekMetrics(v.content, v.programId, 1), prev: [], indicator: computeIndicator(getState().settings.rules, T), review: review(), options: { ...DEFAULT_EXPORT, ...o } }; return { json: buildReportJSON(i), md: buildMarkdown(i) }; };
const day = (r: any, d: string) => r.json.crossAnalysis.daily.find((x: any) => x.date === d);
const extra = (date: string, durationMin: number | undefined, rpe: number, name = 'Course facile (fictive)'): any => ({ id: `x-${date}`, sessionId: `extra-${date}`, programId: '', programVersion: 0, weekNumber: 0, date, status: 'completed', kind: 'extra', activityType: 'run', plannedSnapshot: { id: `extra-${date}`, name, blocks: [] }, exercises: [], blocks: [], post: { rpe, ...(durationMin ? { durationMin } : {}) }, startedAt: `${date}T17:00:00Z`, updatedAt: `${date}T18:00:00Z` });

ok('Horloge du test', T === '2027-01-10');

/* 1. Aucune donnée, sans programme ni menu */
let r = calendar();
ok('Sans aucune donnée : valide, 28 jours « non renseigné », aucun zéro inventé', !invalid(r.json) && r.json.schemaVersion === '1.12' && r.json.crossAnalysis.daily.length === 28 && r.json.crossAnalysis.daily.every((d: any) => d.nutritionStatus === 'notLogged' && d.consumedKcal === null && d.waterMl === null && d.trainingLoad === null && !d.consumedComplete), invalid(r.json));
ok('Sans aucune donnée : pas de moyenne, aucun repos supposé (28 jours indéterminés)', r.json.crossAnalysis.dayTypes.training.days === 0 && r.json.crossAnalysis.dayTypes.rest.days === 0 && r.json.crossAnalysis.dayTypes.undetermined.days === 28 && r.json.crossAnalysis.daily.every((d: any) => d.dayType === 'undetermined') && r.json.summaries.last28.metrics.consumedKcal.mean === null && r.json.comparison.every((w: any) => w.nutrition.avgKcal === null && w.hydration.avgMl === null) && !/\| Jour \| Séances/.test(r.md));

/* 2. Sans programme ni menu : repas notés seuls */
await addSpontaneous({ date: '2027-01-02', category: 'dinner', name: 'Repas fictif', values: { kcal: 700, proteinG: 35, carbsG: 80, fatG: 20, source: 'manual' } });
await addWater('2027-01-03', 0); await addWater('2027-01-02', 1500);
r = calendar();
ok('Sans menu : exhaustivité inconnue (noReference), total présenté comme un minimum, exclu des moyennes', day(r, '2027-01-02').nutritionStatus === 'noReference' && day(r, '2027-01-02').consumedKcal === 700 && !day(r, '2027-01-02').consumedComplete && r.json.summaries.last28.metrics.consumedKcal.n === 0 && /\| 2027-01-02 \|.*sans menu \| ≥ 700/.test(r.md));
ok('Eau : zéro noté (0) distinct de non noté (null), moyenne sur les jours notés', day(r, '2027-01-03').waterMl === 0 && day(r, '2027-01-04').waterMl === null && r.json.summaries.last28.metrics.waterMl.mean === 750 && r.json.summaries.last28.metrics.waterMl.n === 2);

/* 3. Programme, menu et semaine contrastée */
const vp = validateProgram(j('examples/program-12-semaines.json')); await createProgramFromContent(vp.content!, 'import', 'Import fictif', { createdAt: '2027-01-03T15:00:00Z' }); // importé la veille du premier jour
const menu = j('examples/exemple-menu-7-jours.json'); await applyNutritionImport(parseNutritionPlan(menu));
const known = (d: string) => mealsOn(d).meals;
await confirmDay('2027-01-04'); await confirmDay('2027-01-05'); await confirmDay('2027-01-06');
await confirmMeal(known('2027-01-07')[0].id);                                            // partielle
await confirmDay('2027-01-08'); { const m = known('2027-01-08')[1]; const d = draftFor(m.id); await saveLog({ ...d, status: 'replaced', name: 'Restaurant (fictif)', description: 'Plat inconnu', pendingAnalysis: true, ownValues: undefined, extras: [] } as any); } // en attente d'analyse
await markNotEaten(known('2027-01-09')[0].id);                                          // seul « pas mangé » noté
await confirmDay(T);                                                                    // journée en cours
await addWater('2027-01-04', 2000); await addWater('2027-01-05', 2200); await addWater('2027-01-07', 2600); await addWater('2027-01-06', 1600); await addWater(T, 500);
const energy: Record<string, number> = { '2027-01-04': 4, '2027-01-05': 4, '2027-01-06': 3, '2027-01-07': 4, '2027-01-08': 3, '2027-01-10': 4 };
await write([
  { store: 'logs', put: [extra('2027-01-04', 60, 6), extra('2027-01-05', 55, 7), extra('2027-01-07', undefined, 8), extra('2027-01-09', 75, 5)] },
  { store: 'recovery', put: Object.entries(energy).map(([date, e], i) => ({ date, wakeEnergy: e, physicalEnergy: e, sleepHours: 7 + (i % 3) * 0.5, sleepQuality: 4, updatedAt: `${date}T12:00:00Z` })) as any },
]);
const base = activeContent()!;
await addVersion(base.programId, JSON.parse(JSON.stringify(base.content)), 'coach_adjustment', 'Semaine allégée (fictif)', [{ target: 'w2', change: 'Volume réduit de 10 %', reason: 'Fatigue notée jeudi' }]);
r = program();
const st = (d: string) => day(r, d).nutritionStatus;
ok('Programme et menu : valide selon le schéma 1.12 et le 1.11 figé', !invalid(r.json), invalid(r.json));
ok('États par jour : complet, partiel, en attente, non renseigné, en cours', st('2027-01-04') === 'complete' && day(r, '2027-01-04').consumedComplete && st('2027-01-07') === 'partial' && !day(r, '2027-01-07').consumedComplete && day(r, '2027-01-08').mealsPendingAnalysis === 1 && day(r, '2027-01-08').mealsUnknownValues === 1 && !day(r, '2027-01-08').consumedComplete && st('2026-12-30') === 'notLogged' && day(r, T).inProgress === true && !day(r, T).consumedComplete);
ok('Journée partielle où seul « pas mangé » est noté : apport inconnu (null), jamais 0', st('2027-01-09') === 'partial' && day(r, '2027-01-09').consumedKcal === null && day(r, '2027-01-09').trainingLoad === 375);
const week = r.json.nutrition.days.find((d: any) => d.date === '2027-01-04');
ok('Mêmes valeurs que la section Nutrition ; rien de planifié compté comme consommé', day(r, '2027-01-04').consumedKcal === week.consumed.kcal.value && day(r, '2027-01-07').consumedKcal < r.json.nutrition.days.find((d: any) => d.date === '2027-01-07').planned.kcal.value);
const dt = r.json.crossAnalysis.dayTypes; const kc = ['2027-01-04', '2027-01-05', '2027-01-06'].map((d) => day(r, d).consumedKcal);
ok('Entraînement et repos : nombre de jours, moyenne seulement à partir de 3 observations', dt.training.days === 4 && dt.rest.days === 2 && dt.undetermined.days === 22 && dt.training.metrics.consumedKcal.n === 2 && dt.training.metrics.consumedKcal.mean === null && dt.training.metrics.waterMl.n === 3 && dt.training.metrics.waterMl.mean === 2266.7 && dt.rest.metrics.consumedKcal.n === 1);
ok('Séance sans durée : charge inconnue, exclue de la moyenne, journée comptée', day(r, '2027-01-07').trainingLoad === null && day(r, '2027-01-07').sessionsRealized === 1 && dt.training.metrics.trainingLoad.n === 3);
const cw = r.json.comparison[0]; const avg = Math.round((kc.reduce((a, b) => a + b, 0) / 3) * 10) / 10;
ok('Comparaison et résumés : moyennes des 3 journées complètes seulement, avec leur nombre', cw.nutrition.completeDays === 3 && cw.nutrition.avgKcal === avg && cw.nutrition.daysWithEntries === 7 && r.json.summaries.last7.metrics.consumedKcal.mean === avg && r.json.summaries.last7.metrics.consumedKcal.n === 3, `(${avg} kcal)`);
ok('Eau : la journée en cours n’abaisse pas la moyenne du résumé', r.json.summaries.last7.metrics.waterMl.n === 4 && r.json.summaries.last7.metrics.waterMl.mean === 2100);
ok('Traçabilité : version du coach avec ses raisons, date d’importation du menu', r.json.programChanges.length === 1 && r.json.programChanges[0].changes[0].reason === 'Fatigue notée jeudi' && r.json.programChanges[0].date === T && !!r.json.nutrition.menus[0].importedAt && r.json.nutrition.menus[0].replacesVersion === null && /Volume réduit de 10 % — Fatigue notée jeudi/.test(r.md));
ok('Markdown autonome : tableau croisé, minimum signalé, jours d’entraînement et de repos', /\| Jour \| Type de jour \| Séances \| Charge/.test(r.md) && /\| 2027-01-07 \|.*partiel 1\/5 \| ≥ /.test(r.md) && /\| Mesure \| Entraînement \(4 j\) \| Repos prévu \(2 j\)/.test(r.md) && /22 journée\(s\) indéterminée\(s\)/.test(r.md) && /\| 2027-01-06 \| repos prévu \| 0 \| 0 \|/.test(r.md) && /\| 2027-01-02 \| indéterminé \| — \| — \|/.test(r.md) && /1 en attente/.test(r.md) && !/dans le fichier JSON \(/.test(r.md));
ok('Consigne au coach : analyse conjointe, pas de causalité, couverture, l’utilisatrice décide ; deux réponses distinctes', r.json.coachInstruction.includes(JOINT_COACH_NOTE) && /jamais une preuve de cause/.test(JOINT_COACH_NOTE) && r.json.expectedResponse.format === 'hybrid2027.adjustment' && r.json.expectedResponse.nutrition.format === 'hybrid2027.nutritionPlan' && /second bloc de code JSON distinct/.test(r.md));
ok('Poids : exclu par défaut, absent des données croisées même coché', !('weeklyWeight' in r.json) && !/weight/i.test(JSON.stringify(program({ weeklyWeight: true }).json.crossAnalysis)));
ok('Aucun score nutritionnel ni objectif calculé dans le croisement', !/score|adherence|deficit|surplus|target/i.test(JSON.stringify(Object.keys(day(r, '2027-01-04'))) + JSON.stringify(dt)));

/* 3 bis. IN-06 : entraînement, repos prévu, activité indéterminée */
{
  const ver = getState().versions.filter((v) => v.programId === base.programId).sort((a, b) => a.version - b.version); const v1 = ver[0]; const saved = JSON.parse(JSON.stringify({ versions: getState().versions, logs: getState().logs, programs: getState().programs }));
  const w1 = v1.content.phases[0].weeks[0].sessions.map((x) => x.date);
  const type = (d: string) => dayType(d, T); const put = (store: any, ...x: any[]) => write([{ store, put: x }]); const del = (store: any, ...x: string[]) => write([{ store, del: x }]);
  ok('Séances prévues lundi, mardi et jeudi : repos prévu mercredi et vendredi ; entraînement libre un jour de repos = entraînement', w1.join() === '2027-01-04,2027-01-05,2027-01-07' && type('2027-01-06') === 'plannedRest' && type('2027-01-08') === 'plannedRest' && type('2027-01-09') === 'training', w1.join());
  ok('Journée en cours sans séance et jour avant le programme : indéterminés', type(T) === 'undetermined' && type('2027-01-03') === 'undetermined');
  await del('logs', 'x-2027-01-07'); const missed = type('2027-01-07');
  await put('logs', { ...extra('2027-01-07', undefined, 5), post: undefined, status: 'skipped' }); const skipped = type('2027-01-07'); await del('logs', 'x-2027-01-07');
  ok('Séance prévue sans saisie, ou marquée sautée : indéterminé, jamais repos', missed === 'undetermined' && skipped === 'undetermined');
  const before = program().json.crossAnalysis.dayTypes;
  ok('Une journée indéterminée n’entre dans aucune des deux moyennes', before.training.days === 3 && before.rest.days === 2 && before.undetermined.days === 23 && before.training.metrics.wakeEnergy.n + before.rest.metrics.wakeEnergy.n === 4);
  await put('logs', { ...extra('2027-01-06', undefined, 5), post: undefined, status: 'in_progress' }); const started = type('2027-01-06'); await del('logs', 'x-2027-01-06');
  ok('Séance commencée mais non terminée un jour de repos prévu : indéterminé', started === 'undetermined');
  await put('versions', { ...v1, createdAt: '2027-01-10T15:00:00Z' }); const late = [type('2027-01-06'), type('2027-01-08')];
  ok('Programme importé après coup : le passé reste indéterminé', late.every((x) => x === 'undetermined'));
  await put('versions', v1);
  const c2 = JSON.parse(JSON.stringify(v1.content)); c2.phases[0].weeks[0].sessions[2].date = '2027-01-08'; const v = (at: string) => ({ ...ver[1], content: c2, createdAt: at });
  await put('versions', v('2027-01-10T01:30:00Z')); const after = type('2027-01-08'); await put('versions', v('2027-01-08T15:00:00Z')); const same = type('2027-01-08');
  ok('Séance déplacée : le programme en vigueur ce jour-là fait foi, en heure locale', after === 'plannedRest' && same === 'undetermined'); await put('versions', ver[1]);
  const other = JSON.parse(JSON.stringify(v1.content)); other.id = 'autre'; other.phases[0].weeks[0].sessions[0].date = '2027-01-06';
  await put('programs', { ...getState().programs[0], id: 'autre' }); await put('versions', { ...v1, id: 'autre@v1', programId: 'autre', content: other });
  ok('Deux programmes en désaccord : indéterminé', type('2027-01-06') === 'undetermined' && type('2027-01-08') === 'plannedRest'); await del('versions', 'autre@v1'); await del('programs', 'autre');
  const empty = JSON.parse(JSON.stringify(v1.content)); empty.phases[0].weeks[0].sessions = []; await put('versions', { ...v1, content: empty }); const e1 = type('2027-01-06');
  const undated = JSON.parse(JSON.stringify(v1.content)); delete undated.phases[0].weeks[0].sessions[0].date; delete undated.phases[0].weeks[0].sessions[0].day; await put('versions', { ...v1, content: undated }); const e2 = type('2027-01-06');
  ok('Semaine sans séance définie, ou séance sans jour : indéterminé', e1 === 'undetermined' && e2 === 'undetermined');
  await put('versions', ...saved.versions); await put('logs', ...saved.logs);
  const again = program().json; ok('Contrat 1.12 : bilan valide avec et sans les nouveaux champs (bilans de la rc.1 acceptés)', !invalid(again) && !invalid({ ...again, crossAnalysis: { ...again.crossAnalysis, daily: again.crossAnalysis.daily.map(({ dayType: _, ...d }: any) => d), dayTypes: { ...again.crossAnalysis.dayTypes, undetermined: undefined } } }) && again.crossAnalysis.dayTypes.rest.days === 2);
}

/* 4. Choix d'export respectés */
const nn = program({ nutrition: false }); const nh = program({ hydration: false }); const nr = program({ results: false }); const nc = program({ crossData: false });
const has = (x: any, re: RegExp) => re.test(JSON.stringify([x.json.crossAnalysis?.daily, x.json.crossAnalysis?.dayTypes, x.json.summaries, x.json.comparison]));
ok('Nutrition décochée : absente partout (jours, moyennes, comparaison, Markdown, réponse attendue)', !invalid(nn.json) && !has(nn, /consumed|nutrition|meals/i) && !/kcal/.test(nn.md.replace(/^>.*$/gm, '')) && !nn.json.expectedResponse.nutrition && has(nn, /waterMl/));
ok('Hydratation décochée : absente partout', !invalid(nh.json) && !has(nh, /waterMl|hydration/) && !/Eau \(ml/.test(nh.md) && has(nh, /consumedKcal/));
ok('Résultats décochés : ni charge ni jours d’entraînement ; données croisées décochées : ni bloc ni tableau', !invalid(nr.json) && !('dayTypes' in nr.json.crossAnalysis) && !has(nr, /trainingLoad|sessionsRealized|dayType/) && !invalid(nc.json) && !('crossAnalysis' in nc.json) && !/Données croisées par jour/.test(nc.md));
ok('dayTypes : null sans historique de séances', dayTypes([{ date: T }]) === null);

/* 5. Menu ajusté et menu à venir ; mauvais fichier au mauvais endroit */
const v2 = JSON.parse(JSON.stringify(menu)); v2.plan.version = 2; v2.plan.days[6].meals[0].name = 'Déjeuner ajusté (fictif)'; await applyNutritionImport(parseNutritionPlan(v2), { strategy: 'replace' } as any);
const nx = JSON.parse(JSON.stringify(menu)); nx.plan.id = 'menu-suivant'; nx.plan.name = 'Menu suivant (fictif)'; for (const d of nx.plan.days) d.date = addDays(d.date, 7); nx.plan.startDate = addDays(nx.plan.startDate, 7); nx.plan.endDate = addDays(nx.plan.endDate, 7); await applyNutritionImport(parseNutritionPlan(nx));
const r5 = program();
ok('Menu ajusté : version remplacée indiquée, journal conservé ; menu suivant annoncé', !invalid(r5.json) && r5.json.nutrition.menus.some((m: any) => m.version === 2 && m.replacesVersion === 1) && r5.json.nutrition.upcomingMenus.length === 1 && r5.json.nutrition.upcomingMenus[0].planId === 'menu-suivant' && day(r5, '2027-01-04').consumedKcal === kc[0], invalid(r5.json) + JSON.stringify(r5.json.nutrition.menus.map((m: any) => [m.planId, m.version])));
const content = activeContent()!.content; const p1 = parseAdjustment(menu, content, 2); const p2 = parseNutritionPlan(j('examples/adjustment-semaine-2.json')); const p3 = parseAdjustment(j('examples/adjustment-semaine-2.json'), content, 2);
ok('Menu collé dans l’import sportif, ajustement collé dans l’import de menu : refus avec la bonne destination, rien d’écrit', !p1.ok && !p1.proposed && /menu de la semaine/.test(p1.errors[0]) && !p2.ok && /programmation ajustée/.test(p2.errors[0]) && p3.ok);

if (process.env.EXAMPLE) { const o = { plan: false, nextWeek: false }; const e = program(o); writeFileSync(join(process.env.EXAMPLE, 'exemple-bilan-v1.12-consolide.json'), JSON.stringify(e.json, null, 2) + '\n'); writeFileSync(join(process.env.EXAMPLE, 'exemple-bilan-v1.12-consolide.md'), e.md + '\n'); }
await wipeAll();
console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests de logique du bilan consolidé réussissent.');
process.exit(failed ? 1 : 0);
