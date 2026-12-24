/**
 * Génère les exemples et les valide (schémas JSON + validateurs de l'application).
 *   npx tsx scripts/examples.ts
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// @ts-ignore — ajv 6 (draft-07) : les schémas 2020-12 sont compatibles hormis la déclaration $schema
import Ajv from 'ajv';
import { validateProgram } from '../src/logic/importProgram';
import { parseAdjustment } from '../src/logic/adjust';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ex = (f: string) => join(root, 'examples', f);
const sc = (f: string) => ({ ...JSON.parse(readFileSync(join(root, 'schemas', f), 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });

// 1. Programme 12 semaines : EXEMPLE FICTIF, contenu inventé et charges arbitraires (V1.2.9)
const FICTIF = 'EXEMPLE FICTIF, sans lien avec une programmation réelle.';
const NOTE = 'Charge arbitraire (exemple fictif)';
function exampleWeek(n: number) {
  const light = n % 4 === 0; const id = (s: string) => `w${n}-${s}`; const sets = light ? 2 : 3; const load = 10 + (n % 4) * 2;
  return {
    id: `w${n}`, number: n, label: light ? `Semaine ${n} allégée (exemple)` : `Semaine ${n} (exemple)`, isDeload: light,
    sessions: [
      { id: id('a'), day: 1, name: 'Séance A (exemple)', type: 'Endurance', objective: 'Illustrer un bloc continu et un bloc en tours', estimatedDurationMin: 40, targetRPE: 5, warmup: ['Marche 5 min'],
        blocks: [
          { id: id('a-b1'), name: 'Vélo continu', format: 'zone2', instructions: 'Allure facile.', exercises: [{ id: id('a-velo'), name: 'Vélo stationnaire', category: 'erg', sets: 1, durationSec: light ? 1200 : 1500 }] },
          { id: id('a-b2'), name: 'Circuit', format: 'rounds', rounds: 2, exercises: [
            { id: id('a-planche'), name: 'Planche', category: 'core', sets: 2, durationSec: 20 },
            { id: id('a-birddog'), name: 'Bird dog', category: 'core', sets: 2, reps: 8, notes: 'Par côté' }] },
        ], cooldown: ['Respiration calme 2 min'] },
      { id: id('b'), day: 2, name: 'Séance B (exemple)', type: 'Force', objective: 'Illustrer des séries avec charge et une alternative', estimatedDurationMin: 45, targetRPE: 6, warmup: ['Mobilité 5 min'],
        blocks: [
          { id: id('b-b1'), name: 'Force', format: 'strength', exercises: [
            { id: id('b-goblet'), name: 'Goblet squat', category: 'strength', sets, reps: 12, load, restSec: 60, targetRPE: 6, notes: NOTE },
            { id: id('b-pompes'), name: 'Pompes inclinées', category: 'strength', sets, reps: 10, restSec: 60, alternative: 'Pompes au mur' }] },
          { id: id('b-b2'), name: 'Mobilité', format: 'mobility', exercises: [{ id: id('b-mob'), name: 'Mobilité générale', category: 'mobility', sets: 1, durationSec: 300 }] },
        ], cooldown: ['Étirements 3 min'] },
      { id: id('c'), day: 4, name: 'Séance C (exemple)', type: 'Mixte', objective: 'Illustrer un EMOM et un AMRAP', estimatedDurationMin: 35, targetRPE: light ? 5 : 6, warmup: ['Corde à sauter 3 min'],
        blocks: [
          { id: id('c-b1'), name: 'EMOM', format: 'emom', durationMin: 6, intervalSec: 60, exercises: [{ id: id('c-stepup'), name: 'Step-up', category: 'conditioning', sets: 6, reps: 10 }] },
          { id: id('c-b2'), name: 'AMRAP', format: 'amrap', durationMin: 8, exercises: [
            { id: id('c-swing'), name: 'Kettlebell swing', category: 'conditioning', sets: 1, reps: 12, load, notes: NOTE },
            { id: id('c-marche'), name: 'Marche rapide', category: 'conditioning', sets: 1, distanceM: 200 }] },
        ], cooldown: ['Marche 3 min'] },
    ],
  };
}
const program: any = {
  format: 'hybrid2027.program', schemaVersion: '1.0',
  program: {
    id: 'exemple-fictif-12s', name: 'EXEMPLE FICTIF — Programme 12 semaines',
    goals: ['Illustrer le format hybrid2027.program (exemple fictif)'],
    startDate: '2027-01-04',
    generalInstructions: `${FICTIF} Sert seulement à montrer le format et aux tests.`,
    progressionCriteria: ['Règle d’exemple : augmenter si la séance est plus facile que prévu'],
    deloadWeeks: [4, 8, 12],
    phases: [1, 2, 3].map((p) => ({ id: `exemple-ph${p}`, name: `Phase ${p} (exemple)`, goal: 'Phase fictive', weeks: [1, 2, 3, 4].map((k) => exampleWeek((p - 1) * 4 + k)) })),
  },
};
writeFileSync(ex('program-12-semaines.json'), JSON.stringify(program, null, 2) + '\n');

// 2. Ajustement fictif : semaine 2 modifiée (charge, remplacement, durée, ajout)
const w2 = JSON.parse(JSON.stringify(program.program.phases[0].weeks[1]));
const block = (s: number, b: number) => w2.sessions[s].blocks[b].exercises;
block(0, 0)[0].durationSec = 1800;
block(1, 0)[0].load = 16;
block(1, 0)[1] = { id: 'w2-b-elastique', name: 'Développé avec élastique', category: 'strength', sets: 3, reps: 12, loadText: 'Élastique léger', restSec: 60, alternative: 'Pompes au mur' };
block(2, 1).push({ id: 'w2-c-fente', name: 'Fente arrière', category: 'conditioning', sets: 1, reps: 8, notes: 'Par jambe' });
const adjust = {
  format: 'hybrid2027.adjustment', schemaVersion: '1.0', programId: program.program.id, basedOnVersion: 1,
  summary: `${FICTIF} Semaine 2 : une charge augmentée, un exercice remplacé, un bloc allongé et un exercice ajouté.`,
  changes: [
    { target: 'w2-b-goblet', change: 'Goblet squat à 16 kg au lieu de 14 kg', reason: 'Raison fictive : séries plus faciles que prévu' },
    { target: 'w2-b-elastique', change: 'Pompes inclinées remplacées par un développé avec élastique', reason: 'Raison fictive : varier l’exercice' },
    { target: 'w2-a-velo', change: 'Vélo : 30 min au lieu de 25', reason: 'Raison fictive : durée bien tolérée' },
    { target: 'w2-c-fente', change: 'Ajout de fentes arrière', reason: 'Raison fictive : compléter le bloc' },
  ],
  weeks: [w2],
};
writeFileSync(ex('adjustment-semaine-2.json'), JSON.stringify(adjust, null, 2) + '\n');

// 3. Bilan hebdomadaire (produit par le test e2e sur les données fictives)
for (const [src, dst] of [['test-results/bilan.json', 'weekly-report-exemple.json'], ['test-results/bilan.md', 'weekly-report-exemple.md']]) {
  if (existsSync(join(root, src))) copyFileSync(join(root, src), ex(dst));
}

// Validation
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
ajv.addSchema(sc('program.schema.json'), 'program.schema.json');
ajv.addSchema(sc('adjustment.schema.json'), 'adjustment.schema.json');
ajv.addSchema(sc('weekly-report.schema.json'), 'weekly-report.schema.json');
let failed = false;
const check = (name: string, schema: string, data: any) => {
  const v = ajv.getSchema(schema)!;
  const okk = v(data);
  console.log(`${okk ? '✅' : '❌'} ${name} ⟂ ${schema}`);
  if (!okk) { failed = true; console.log(v.errors?.slice(0, 8)); }
};
check('program-12-semaines.json', 'program.schema.json', program);
check('adjustment-semaine-2.json', 'adjustment.schema.json', adjust);
if (existsSync(ex('weekly-report-exemple.json'))) check('weekly-report-exemple.json', 'weekly-report.schema.json', JSON.parse(readFileSync(ex('weekly-report-exemple.json'), 'utf8')));

const v = validateProgram(program);
console.log(`${v.ok ? '✅' : '❌'} validateur app (programme) : ${v.errors.length} erreur(s), ${v.warnings.length} avertissement(s)`, v.warnings.slice(0, 3));
if (!v.ok) failed = true;
const a = parseAdjustment(adjust, v.content!, 1);
console.log(`${a.ok ? '✅' : '❌'} validateur app (ajustement) : ${a.errors.length} erreur(s)`, a.errors, a.warnings);
if (!a.ok) failed = true;
process.exit(failed ? 1 : 0);
