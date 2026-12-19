/** Valide les exemples avec les schémas JSON ET les validateurs de l'application. */
import { readFileSync } from 'node:fs';
// @ts-ignore
import Ajv from 'ajv';
import { validateProgram } from '../src/logic/importProgram';
import { parseAdjustment } from '../src/logic/adjust';
const sc = (f: string) => ({ ...JSON.parse(readFileSync('schemas/' + f, 'utf8')), $schema: 'http://json-schema.org/draft-07/schema#' });
const ajv = new Ajv({ allErrors: true, unknownFormats: 'ignore', logger: false });
for (const f of ['program.schema.json', 'adjustment.schema.json', 'weekly-report.schema.json']) ajv.addSchema(sc(f), f);
const j = (f: string) => JSON.parse(readFileSync('examples/' + f, 'utf8'));
const sc15 = { ...sc('historique/weekly-report-1.5.schema.json'), $id: 'weekly-report-1.5' };
ajv.addSchema(sc15, 'weekly-report-1.5');
let bad = false;
const chk = (f: string, s: string) => { const ok = ajv.validate(s, j(f)); console.log(`${ok ? "✅" : "❌"} schéma  ${f} → ${s}`); if (!ok) { bad = true; console.log(ajv.errors); } };
chk('exemple-programme-1-semaine.json', 'program.schema.json');
chk('exemple-ajustement-semaine-2.json', 'adjustment.schema.json');
chk('program-12-semaines.json', 'program.schema.json');
chk('adjustment-semaine-2.json', 'adjustment.schema.json');
chk('weekly-report-exemple.json', 'weekly-report.schema.json');
chk('exemple-bilan-v1.6-supplementaires.json', 'weekly-report.schema.json');
// Rétrocompatibilité : les bilans 1.5 restent valides avec le schéma 1.6 ; le schéma 1.5 figé valide toujours ses exemples
chk('historique/exemple-bilan-complet-v1.5.json', 'weekly-report.schema.json');
chk('historique/exemple-bilan-complet-v1.5.json', 'weekly-report-1.5');
const v = validateProgram(j('exemple-programme-1-semaine.json'));
console.log(`${v.ok ? '✅' : '❌'} app     programme : ${v.errors.length} erreur(s), ${v.warnings.length} avertissement(s)`, v.errors, v.warnings);
const a = parseAdjustment(j('exemple-ajustement-semaine-2.json'), v.content!, 1);
console.log(`${a.ok ? '✅' : '❌'} app     ajustement : ${a.errors.length} erreur(s)`, a.errors, a.warnings);
if (!v.ok || !a.ok) bad = true;
process.exit(bad ? 1 : 0);
