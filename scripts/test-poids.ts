/**
 * V1.2.7 — Poids hebdomadaire : tests de logique (sans navigateur ; stockage en mémoire). Données FICTIVES seulement.
 *   npx tsx scripts/test-poids.ts
 */
import { getState, replaceAll, write } from '../src/db';
import { buildBackup, checkBackup, parseBodyCompCSV, restoreBackup, wipeAll } from '../src/logic/backup';
import { addDays, isoDow, todayISO } from '../src/logic/dates';
import { computeReadiness } from '../src/logic/readiness';
import { MAX_LB, MIN_LB, fmtLb, hasWeighInData, historicalMeasures, ignoreWeighIn, kgToLb, lastSunday, lbToKg, saveWeighIn, unignoreWeighIn, validLb, weeklyWeightReportJSON, weeklyWeightReportMarkdown, weighInOn, weighInReminderDue, weighIns } from '../src/logic/weight';

let failed = 0;
const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const throws = async (f: () => Promise<unknown>) => { try { await f(); return ''; } catch (e: any) { return e.message as string; } };
const T = todayISO(); const S1 = lastSunday(addDays(T, -1)); const S2 = addDays(S1, -7), S3 = addDays(S1, -14);

let bad = 0; for (let i = MIN_LB * 10; i <= MAX_LB * 10; i++) if (kgToLb(lbToKg(i / 10)) !== i / 10) bad++;
ok('Conversion lb ↔ kg : chaque valeur saisie au dixième de livre est rendue à l’identique', bad === 0, `(${(MAX_LB - MIN_LB) * 10 + 1} valeurs)`);
ok('Repères de conversion : 100 lb = 45,36 kg ; 60 kg = 132,3 lb ; affichage en lb', lbToKg(100) === 45.36 && kgToLb(60) === 132.3 && /^132,3\slb$/.test(fmtLb(60)));
ok('Valeurs refusées : zéro, négatif, NaN, texte, hors bornes', ![0, -1, NaN, '140', MIN_LB - 1, MAX_LB + 1, undefined].some(validLb) && validLb(MIN_LB) && validLb(MAX_LB));
ok('lastSunday : un dimanche se rend lui-même ; sinon le précédent', lastSunday('2027-01-10') === '2027-01-10' && lastSunday('2027-01-16') === '2027-01-10' && lastSunday('2027-01-11') === '2027-01-10' && isoDow(S1) === 7);

const csv = parseBodyCompCSV(`Date,Weight(kg),Body Fat(%),Muscle Mass(kg)\n${S1},61.2,22.5,44.1\n${S2},61.0,22.4,44.0\n`);
await write([{ store: 'bodycomp', put: [...csv.entries, { id: 'ancienne', date: S3, weightKg: 62, source: 'manual' }] }]);
const hist0 = JSON.stringify(historicalMeasures());
ok('Import CSV et anciennes saisies : données historiques, absentes des pesées', historicalMeasures().length === 3 && weighIns().length === 0 && historicalMeasures()[0].bodyFatPct === 22.5);

await saveWeighIn(S1, 135.4); await saveWeighIn(S3, 134.8);
ok('Pesée : kg en interne, marquée hebdomadaire, sans autre champ ; coexiste avec une mesure historique du même jour', JSON.stringify(Object.keys(weighInOn(S1)!).sort()) === JSON.stringify(['date', 'id', 'source', 'weekly', 'weightKg']) && weighInOn(S1)!.weightKg === 61.42 && historicalMeasures().length === 3);
ok('Doublon refusé sans confirmation, valeur d’origine intacte', /déjà notée/.test(await throws(() => saveWeighIn(S1, 140))) && kgToLb(weighInOn(S1)!.weightKg) === 135.4);
await Promise.all([saveWeighIn(S2, 135), saveWeighIn(S2, 135)].map((p) => p.catch(() => null)));
ok('Deux enregistrements simultanés à la même date : une seule pesée', weighIns().filter((w) => w.date === S2).length === 1);
await saveWeighIn(S1, 136, { replace: true }); ok('Remplacement confirmé : une seule pesée, nouvelle valeur', weighIns().filter((w) => w.date === S1).length === 1 && kgToLb(weighInOn(S1)!.weightKg) === 136);
const mon = addDays(S2, 1); await saveWeighIn(mon, 135.2, { editId: weighInOn(S2)!.id });
ok('Correction de la date et du poids : déplacée, pas dupliquée', !weighInOn(S2) && kgToLb(weighInOn(mon)!.weightKg) === 135.2 && weighIns().length === 3);
ok('Refusés : date à venir, date invalide, poids absent', !!await throws(() => saveWeighIn(addDays(T, 1), 135)) && !!await throws(() => saveWeighIn('2027-02-30', 135)) && !!await throws(() => saveWeighIn(S1, undefined, { replace: true })));
ok('Données historiques inchangées', JSON.stringify(historicalMeasures()) === hist0);

/* Rappel : dates fixes, indépendantes du jour du test */
const SUN = '2027-01-10', NEXT = '2027-01-17';
ok('Rappel : dimanche seulement', weighInReminderDue(SUN) && [1, 2, 3, 4, 5, 6].every((i) => !weighInReminderDue(addDays(SUN, i))) && weighInReminderDue(NEXT));
const n0 = getState().bodycomp.length; await ignoreWeighIn(SUN);
ok('Ignorer : ce dimanche seulement, aucune mesure créée, aucune relance le lundi', !weighInReminderDue(SUN) && !weighInReminderDue(addDays(SUN, 1)) && weighInReminderDue(NEXT) && getState().bodycomp.length === n0);
await unignoreWeighIn(); ok('« Annuler » rétablit le rappel', weighInReminderDue(SUN)); await ignoreWeighIn(SUN);
await write([{ store: 'bodycomp', put: [{ id: 'csv-dim', date: NEXT, weightKg: 61, source: 'csv' }, { id: 'demo-dim', date: addDays(NEXT, 7), weightKg: 61, source: 'manual', weekly: true, isDemo: true }] }]);
ok('Poids importé ce jour-là : pas de rappel ; donnée fictive : rappel quand même', !weighInReminderDue(NEXT) && weighInReminderDue(addDays(NEXT, 7)));
await write([{ store: 'bodycomp', del: ['csv-dim', 'demo-dim'] }]);

/* Bilan */
const END = addDays(S1, 0); await saveWeighIn(addDays(END, -84), 150); await saveWeighIn(addDays(END, -83), 137);
const r = weeklyWeightReportJSON(END); const md = weeklyWeightReportMarkdown(END).join('\n');
ok('Bilan : 12 semaines, ordre chronologique, dates et poids seulement', r.entries.length === 4 && r.entries[0].date === addDays(END, -83) && r.period.start === addDays(END, -83) && r.entries.every((e) => JSON.stringify(Object.keys(e)) === '["date","weightKg","weightLb"]') && !/22\.5|44\.1|Fat|gras/i.test(JSON.stringify(r) + md));
ok('Bilan : sans pesée dans la période, aucune donnée', !hasWeighInData(addDays(END, -200)) && hasWeighInData(END));

/* Readiness : aucun effet */
const day = addDays(T, -1); await write([{ store: 'recovery', put: Array.from({ length: 20 }, (_, i) => ({ date: addDays(day, -i), sleepHours: 7 + (i % 3) * 0.3, sleepQuality: 4, physicalEnergy: 4, mentalEnergy: 4, stress: 2, muscleRecovery: 4, restingHR: 55, hrv: 60, updatedAt: '2027-01-01T00:00:00Z' })) as any }]);
const rd = () => { const { score, category, coverage, components } = computeReadiness(day); return JSON.stringify({ score, category, coverage, components }); };
const before = rd(); await saveWeighIn(day, 190, { replace: true }); const after = rd(); ok('Readiness identique avec ou sans pesée, même très différente', before === after && JSON.parse(before).score !== null);

/* Sauvegarde */
const snap = () => JSON.stringify([[...getState().bodycomp].sort((a, b) => a.id.localeCompare(b.id)), getState().settings.weighIn]);
const s0 = snap(); const bk = JSON.parse(JSON.stringify(buildBackup())); await wipeAll(); const wiped = getState().bodycomp.length === 0 && !getState().settings.weighIn;
const ck = checkBackup(bk); await restoreBackup(ck.data!);
ok('Sauvegarde 1.6 : pesées, historique et rappel ignoré restaurés à l’identique', bk.schemaVersion === '1.6' && ck.ok && wiped && snap() === s0 && !weighInReminderDue(SUN));
for (const v of ['1.0', '1.1', '1.2', '1.3', '1.4']) {
  const old = { format: 'hybrid2027.backup', schemaVersion: v, exportedAt: '2026-12-01T12:00:00Z', data: { programs: [], versions: [], logs: [], bodycomp: [{ id: 'bc-1', date: '2026-11-01', weightKg: 61.2, bodyFatPct: 22.5, source: 'csv' }] } };
  const c = checkBackup(old); await restoreBackup(c.data!);
  ok(`Sauvegarde ${v} : mesures détaillées retrouvées dans l’historique`, c.ok && historicalMeasures().length === 1 && historicalMeasures()[0].bodyFatPct === 22.5 && historicalMeasures()[0].source === 'csv' && weighIns().length === 0);
}
await replaceAll({ ...ck.data! });
process.exit(failed ? 1 : 0);
