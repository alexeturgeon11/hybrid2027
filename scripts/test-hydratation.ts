/**
 * V1.2.6 — Hydratation et suppléments : tests de logique (sans navigateur ; stockage en mémoire). Données FICTIVES seulement.
 *   npx tsx scripts/test-hydratation.ts
 */
import { getState, replaceAll } from '../src/db';
import { buildBackup, checkBackup, restoreBackup, wipeAll } from '../src/logic/backup';
import { addDays, todayISO } from '../src/logic/dates';
import {
  DEFAULT_QUICK_ML, activeSupplements, addWater, archivedSupplements, archiveSupplement, fmtDose, moveSupplement, quickAmounts, removeWater, restoreSupplementLog, restoreWater,
  saveQuickAmounts, saveSupplement, supplementLogsOn, supplementRows, toggleSupplement, undoLastWater, updateWater, waterOn, waterTotal,
} from '../src/logic/intake';
import { hasHydrationData, hasSupplementData, hydrationReportJSON, hydrationReportMarkdown, supplementsReportJSON, supplementsReportMarkdown } from '../src/logic/intakeReport';

let failed = 0;
const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const throws = async (f: () => Promise<unknown>) => { try { await f(); return false; } catch { return true; } };
const T = todayISO(); const Y = addDays(T, -1); const Y2 = addDays(T, -2); const Y3 = addDays(T, -3);

ok('Aucune saisie : null, jamais 0', waterTotal(T) === null);
await Promise.all([250, 500, 750, 250].map((m) => addWater(T, m)));
ok('Ajouts simultanés : aucun perdu, total exact, rangs distincts', waterTotal(T) === 1750 && new Set(waterOn(T).map((l) => l.seq)).size === 4);
await addWater(T, 330, 'eau-fixe'); await addWater(T, 330, 'eau-fixe');
ok('Même identifiant rejoué : aucun doublon', waterOn(T).filter((l) => l.id === 'eau-fixe').length === 1 && waterTotal(T) === 2080);
const u = await undoLastWater(T); ok('Annuler retire le dernier ajout', u?.id === 'eau-fixe' && waterTotal(T) === 1750);
const [a, b] = await Promise.all([undoLastWater(T), undoLastWater(T)]);
ok('Deux annulations rapides : deux ajouts différents', !!a && !!b && a.id !== b.id && waterTotal(T) === 750);
await restoreWater(a!); ok('Rétablir remet l’ajout d’origine', JSON.stringify(waterOn(T).find((l) => l.id === a!.id)) === JSON.stringify(a));
const first = waterOn(T)[0]; await updateWater(first.id, 300);
ok('Correction : quantité changée, date et rang conservés', waterOn(T)[0].ml === 300 && waterOn(T)[0].seq === first.seq && waterOn(T)[0].createdAt === first.createdAt);
await addWater(Y, 0); ok('Zéro réel dans une journée passée : 0, pas null ; aucune heure inventée', waterTotal(Y) === 0 && waterOn(Y)[0].at === undefined);
await removeWater(waterOn(Y)[0].id); ok('Dernière saisie supprimée : de nouveau « non renseigné »', waterTotal(Y) === null);
ok('Refusés : négatif, décimal, plus de 5000, NaN, jour à venir', (await Promise.all([throws(() => addWater(T, -1)), throws(() => addWater(T, 1.5)), throws(() => addWater(T, 5001)), throws(() => addWater(T, NaN)), throws(() => addWater(addDays(T, 1), 250)), throws(() => updateWater(first.id, -5))])).every(Boolean));
ok('Quantités rapides : défaut, modification, valeurs invalides refusées', JSON.stringify(quickAmounts()) === JSON.stringify(DEFAULT_QUICK_ML) && (await saveQuickAmounts([200, 355, 1000]), quickAmounts().join() === '200,355,1000') && await throws(() => saveQuickAmounts([0, 1, 2])) && await throws(() => saveQuickAmounts([1, undefined, 2])) && quickAmounts().join() === '200,355,1000');

await saveSupplement({ name: ' Supplément fictif A ', quantity: 2, unit: 'capsule' }, undefined, 's-a');
await saveSupplement({ name: 'Supplément fictif B', quantity: 0.5, unit: 'sachet' }, undefined, 's-b');
await saveSupplement({ name: 'Supplément fictif C' }, undefined, 's-c');
await saveSupplement({ name: 'Supplément fictif C' }, undefined, 's-c');
ok('Routine : ordre d’ajout, nom nettoyé, seul le nom est obligatoire, aucun doublon en cas de reprise', activeSupplements().map((s) => s.id).join() === 's-a,s-b,s-c' && activeSupplements()[0].name === 'Supplément fictif A' && await throws(() => saveSupplement({ name: '  ' })) && await throws(() => saveSupplement({ name: 'X', quantity: 0 })));
ok('Quantités affichées', fmtDose({ quantity: 2, unit: 'capsule' }) === '2 capsules' && fmtDose({ quantity: 1, unit: 'scoop' }) === '1 scoop' && fmtDose({ quantity: 0.5, unit: 'sachet' }) === '0,5 sachet' && fmtDose({}) === '');
await toggleSupplement(Y, 's-a'); await toggleSupplement(T, 's-a'); await toggleSupplement(T, 's-c');
ok('Prise confirmée : copie du nom et de la quantité ; quantité inconnue = null', supplementLogsOn(T).find((l) => l.supplementId === 's-a')!.quantity === 2 && supplementLogsOn(T).find((l) => l.supplementId === 's-c')!.quantity === null);
const before = JSON.stringify(getState().supplementLogs);
await saveSupplement({ name: 'Nom modifié', quantity: 9, unit: 'mg' }, 's-a'); await moveSupplement('s-c', -1); await archiveSupplement('s-c', true);
ok('Modifier, réordonner, archiver : prises passées identiques', JSON.stringify(getState().supplementLogs) === before);
ok('Archivé : hors de la routine, visible seulement les jours où il a été pris', !supplementRows(Y).some((r) => r.supplementId === 's-c') && supplementRows(T).some((r) => r.supplementId === 's-c' && r.log) && archivedSupplements().length === 1);
ok('Une journée passée affiche sa copie, une journée libre affiche la routine actuelle', supplementRows(Y).find((r) => r.supplementId === 's-a')!.name === 'Supplément fictif A' && supplementRows(Y2).find((r) => r.supplementId === 's-a')!.name === 'Nom modifié');
const { removed } = await toggleSupplement(Y, 's-a'); const gone = !supplementLogsOn(Y).length; await restoreSupplementLog(removed!);
ok('Annuler puis rétablir : la copie d’origine revient', gone && JSON.stringify(supplementLogsOn(Y)[0]) === JSON.stringify(removed));
await Promise.all([toggleSupplement(Y3, 's-b'), toggleSupplement(Y3, 's-b')]); ok('Deux touchers rapides : confirmée puis annulée, aucun doublon', supplementLogsOn(Y3).length === 0);
ok('Jour à venir refusé', await throws(() => toggleSupplement(addDays(T, 1), 's-b')));

/* Bilan : semaine Y3 → Y3 + 6 */
await addWater(Y3, 1000); await addWater(Y3, 500); await addWater(Y2, 0);
await removeWaterDay(T); const S = Y3, E = addDays(Y3, 6);
async function removeWaterDay(d: string) { for (const l of waterOn(d)) await removeWater(l.id); }
const h = hydrationReportJSON(S, E, T); const s = supplementsReportJSON(S, E, T);
ok('Bilan : sept jours ; absence = null, zéro réel = 0 ; moyenne des journées documentées', h.days.length === 7 && h.days[0].totalMl === 1500 && h.days[1].totalMl === 0 && h.days[1].documented && h.days[2].totalMl === null && !h.days[2].documented && h.summary.daysDocumented === 2 && h.summary.averageMlDocumentedDays === 750 && h.days[3].inProgress === true);
ok('Bilan : prises confirmées avec leur copie ; aucun pourcentage ni liste d’oublis', s.days[2].confirmed[0].name === 'Supplément fictif A' && s.days[2].confirmed[0].quantity === 2 && s.days[0].confirmed.length === 0 && !/pct|missed|score":/i.test(JSON.stringify(s.days)));
const md = [...hydrationReportMarkdown(S, E, T), ...supplementsReportMarkdown(S, E, T)].join('\n');
ok('Markdown : « non renseigné » distinct de « 0 ml »', /non renseigné/.test(md) && /\| 0 ml \|/.test(md) && /Supplément fictif A \(2 capsules\)/.test(md) && /aucune prise confirmée/.test(md));
ok('Semaine vide : aucune section', !hasHydrationData('2020-01-06', '2020-01-12') && !hasSupplementData('2020-01-06', '2020-01-12'));

/* Sauvegarde */
const snap = () => JSON.stringify([getState().hydrationLogs, getState().supplements, getState().supplementLogs, getState().settings.hydration]);
const s0 = snap(); const bk = JSON.parse(JSON.stringify(buildBackup())); await wipeAll(); const wiped = getState().hydrationLogs.length + getState().supplements.length + getState().supplementLogs.length;
const ck = checkBackup(bk); await restoreBackup(ck.data!);
ok('Sauvegarde 1.5 : aller-retour à l’identique, quantités rapides comprises', bk.schemaVersion === '1.5' && ck.ok && !ck.warnings!.length && wiped === 0 && snap() === s0);
const old = JSON.parse(JSON.stringify(bk)); old.schemaVersion = '1.4'; for (const k of ['hydrationLogs', 'supplements', 'supplementLogs']) delete old.data[k];
const cko = checkBackup(old); ok('Sauvegarde 1.4 acceptée, avec un avertissement si des données seraient effacées', cko.ok && cko.data!.hydrationLogs.length === 0 && cko.warnings!.some((w) => /ni hydratation ni suppléments/.test(w)));
await replaceAll(cko.data!); ok('Après une sauvegarde 1.4 : sections vides, aucune erreur', waterTotal(Y3) === null && supplementRows(T).length === 0 && !checkBackup(old).warnings!.length);
const orphan = JSON.parse(JSON.stringify(bk)); orphan.data.supplements = []; const cor = checkBackup(orphan);
ok('Prise sans supplément correspondant : conservée et signalée', cor.ok && cor.data!.supplementLogs.length === bk.data.supplementLogs.length && cor.warnings!.some((w) => /supplément absent/.test(w)));

console.log(failed ? `\n${failed} échec(s)` : '\nHydratation et suppléments : logique OK');
process.exit(failed ? 1 : 0);
