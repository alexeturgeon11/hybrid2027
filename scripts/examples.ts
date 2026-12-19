/**
 * Génère les exemples et les valide (schémas JSON + validateurs de l'application).
 *   npx tsx scripts/examples.ts
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// @ts-ignore — ajv 6 (draft-07) : les schémas 2020-12 sont compatibles hormis la déclaration $schema
import Ajv from 'ajv';
import { buildProgramJSON } from '../src/demo';
import { validateProgram } from '../src/logic/importProgram';
import { parseAdjustment } from '../src/logic/adjust';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ex = (f: string) => join(root, 'examples', f);
const sc = (f: string) => ({ ...JSON.parse(readFileSync(join(root, 'schemas', f), 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });

// 1. Programme 12 semaines
const program = buildProgramJSON({ weeks: 12, startDate: '2027-01-04', id: 'hybrid2027-hiver-12s', name: 'HYBRID 2027 — Hiver (12 semaines)' });
writeFileSync(ex('program-12-semaines.json'), JSON.stringify(program, null, 2));

// 2. Ajustement : semaine 2 modifiée
const w2 = program.program.phases[0].weeks[1];
const adjust = {
  format: 'hybrid2027.adjustment', schemaVersion: '1.0', programId: program.program.id, basedOnVersion: 1,
  summary: 'Semaine 1 bien tolérée côté force (RPE réel = prévu) mais sommeil moyen et gêne légère à l’épaule droite : progression du squat maintenue, strict press remplacé, course allongée de 5 min.',
  changes: [
    { target: 'w2-tue-squat', change: 'Back squat 4 × 5 à 65 kg (au lieu de 62,5 kg)', reason: 'Toutes les séries réalisées à RPE 7 pour 8 prévu' },
    { target: 'w2-tue-press', change: 'Strict press remplacé par Landmine press 4 × 8 à 15 kg', reason: 'Gêne 2/10 à l’épaule droite en fin d’amplitude' },
    { target: 'w2-mon-run', change: 'Run Zone 2 : 35 min au lieu de 30', reason: 'FC restée en zone 2 tout du long' },
    { target: 'w2-thu', change: 'Ajout de Single-leg RDL en fin de séance', reason: 'Renforcer la stabilité de hanche' },
  ],
  weeks: [{
    ...w2,
    sessions: w2.sessions.map((s: any) => ({
      ...s,
      blocks: s.blocks.map((b: any) => ({
        ...b,
        exercises: [
          ...b.exercises.map((e: any) => {
            if (e.id === 'w2-tue-squat') return { ...e, load: 65 };
            if (e.id === 'w2-tue-press') return { id: 'w2-tue-landmine', name: 'Landmine press', category: 'strength', sets: 4, reps: 8, load: 15, restSec: 60, targetRPE: 7, notes: 'Unilatéral, 4 × 8 par bras', alternative: 'DB floor press' };
            if (e.id === 'w2-mon-run') return { ...e, durationSec: 2100, distanceM: 5600 };
            return e;
          }),
          ...(b.id === 'w2-thu-b3' ? [{ id: 'w2-thu-slrdl', name: 'Single-leg RDL', category: 'accessory', sets: 3, reps: 8, load: 12, restSec: 45, notes: 'Par jambe, kettlebell controlatérale' }] : []),
        ],
      })),
    })),
  }],
};
writeFileSync(ex('adjustment-semaine-2.json'), JSON.stringify(adjust, null, 2));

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
