/**
 * V1.2.9 — Robustesse des échanges JSON (logique, sans navigateur). Données FICTIVES (démo et examples/) seulement.
 *   npx tsx scripts/test-contrats.ts
 * Chaque exemple officiel est abîmé champ par champ : l'import doit refuser ou tolérer, jamais planter, produire NaN ou modifier les données.
 */
import { readFileSync } from 'node:fs';
const RealDate = Date; const NOW = new RealDate('2026-12-23T15:00:00-05:00').getTime();
class FixedDate extends RealDate { constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(NOW); } static now() { return NOW; } }
(globalThis as any).Date = FixedDate;
const { getState } = await import('../src/db');
const { loadDemo } = await import('../src/demo');
const { activeContent, protectLocked, sameContent, findSession } = await import('../src/logic/program');
const { validateProgram, summarize } = await import('../src/logic/importProgram');
const { parseAdjustment, reviewAdjustment, diffPrograms } = await import('../src/logic/adjust');
const { parseNutritionPlan, applyNutritionImport } = await import('../src/logic/importNutrition');
const { parseAnalysisResult } = await import('../src/logic/foodAnalysis');
const { parseFoodLibrary } = await import('../src/logic/foodLibrary');
const { checkBackup } = await import('../src/logic/backup');

let failed = 0; const ok = (l: string, c: unknown, x = '') => { if (!c) failed++; console.log(`${c ? '✅' : '❌'} ${l} ${x}`); };
const j = (f: string) => JSON.parse(readFileSync(f, 'utf8')); const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
await loadDemo(); const v = activeContent()!; const cur = v.content; const pid = v.programId;
const dump = () => JSON.stringify(getState()); const before = dump();
const prog = validateProgram(j('examples/exemple-programme-1-semaine.json')).content!;

/* 1. Fichiers abîmés */
const cases: [string, any, (o: any) => any][] = [
  ['hybrid2027.program', j('examples/exemple-programme-1-semaine.json'), (o) => { const r = validateProgram(o); if (r.content) { summarize(r.content); diffPrograms(cur, r.content, pid); } return r; }],
  ['hybrid2027.adjustment', j('examples/exemple-ajustement-semaine-2.json'), (o) => { const r = parseAdjustment(o, prog, 1); if (r.proposed) reviewAdjustment(prog, { proposed: r.proposed, changes: r.changes }, prog.id); return r; }],
  ['hybrid2027.nutritionPlan', j('examples/exemple-menu-7-jours.json'), (o) => parseNutritionPlan(o)],
  ['hybrid2027.foodAnalysisResult', j('examples/exemple-resultat-analyse.json'), (o) => parseAnalysisResult(o)],
  ['hybrid2027.foodLibrary', j('examples/exemple-bibliotheque.json'), (o) => parseFoodLibrary(o)],
  ['hybrid2027.backup', j('tests/fixtures/sauvegarde-v1.0-demo.json'), (o) => checkBackup(o)],
];
const paths = (o: any, p: any[] = []): any[][] => { const out: any[][] = p.length ? [p] : []; if (o && typeof o === 'object') for (const k of Array.isArray(o) ? [...new Set([0, o.length - 1])].filter((x) => x >= 0) : Object.keys(o)) out.push(...paths(o[k], [...p, k])); return out; };
const bads: any[] = [undefined, null, '', 'abc', -5, 1e12, 0, true, [], {}, [null], '12,5', '2026-13-45'];
const hasNaN = (x: any): boolean => (typeof x === 'number' ? !Number.isFinite(x) : !!x && typeof x === 'object' && Object.values(x).some(hasNaN));
for (const [name, base, run] of cases) {
  let n = 0; const crash: string[] = [], nan: string[] = []; const ps = paths(base); const step = Math.max(1, Math.ceil(ps.length / 700));
  for (let i = 0; i < ps.length; i += step) for (const b of bads) {
    const p = ps[i]; const o = copy(base); let q = o; for (const k of p.slice(0, -1)) q = q[k]; const last = p[p.length - 1];
    if (b === undefined) { if (Array.isArray(q)) q.splice(last, 1); else delete q[last]; } else q[last] = b;
    n++; const lab = `${p.join('.')} = ${JSON.stringify(b)}`;
    try { const r = run(o); if (r.ok && hasNaN(r)) nan.push(lab); } catch (e: any) { crash.push(`${lab} (${e.message})`); }
  }
  for (const x of [null, 3, 'a', [], {}, [1], true]) try { n++; if (run(x).ok) crash.push(`accepté : ${JSON.stringify(x)}`); } catch (e: any) { crash.push(`${JSON.stringify(x)} (${e.message})`); }
  ok(`${name} : ${n} fichiers abîmés, aucun plantage, aucun nombre invalide`, !crash.length && !nan.length, [...crash, ...nan].slice(0, 3).join(' ; '));
}
ok('Lire un fichier, même abîmé, ne modifie aucune donnée', dump() === before);

/* 2. Valeurs absentes ou mal formées : jamais transformées en zéro */
const menu = j('examples/exemple-menu-7-jours.json');
{ const m = copy(menu); m.plan.recipes[0].perServing = 450; const r = parseNutritionPlan(m); ok('Menu : valeurs sous forme de nombre au lieu d’un objet : refusé avec un message', !r.ok && r.errors.some((e) => /objet attendu/.test(e))); }
{ const m = copy(menu); m.plan.days[0].meals[1] = null; const r = parseNutritionPlan(m); ok('Menu : repas « null » : refusé avec un message', !r.ok && r.errors.some((e) => /repas n° 2 : objet attendu/.test(e))); }
{ const m = copy(menu); delete m.plan.recipes[0].perServing; const r = parseNutritionPlan(m); const p = r.content!.recipes[0].perServing; ok('Menu : valeurs absentes = inconnues (null), pas zéro', r.ok && p.kcal === null && p.proteinG === null); }
{ const m = copy(menu); m.plan.id = 'fictif-invalide'; m.plan.days[2].date = '2026-13-45'; let refused = false; try { await applyNutritionImport(parseNutritionPlan(m)); } catch { refused = true; } ok('Menu invalide : aucun import partiel', refused && dump() === before); }

/* 3. Ajustement : ce que le coach n'a pas écrit est conservé */
const adj = (weeks: any[]) => ({ format: 'hybrid2027.adjustment', schemaVersion: '1.0', programId: pid, basedOnVersion: v.version, summary: 'Fictif', weeks, changes: [{ change: 'fictif' }] });
{ const r = parseAdjustment(adj([{ number: 4, notes: 'Semaine plus légère' }]), cur, v.version); const a = cur.phases[0].weeks[3], b = r.proposed!.phases[0].weeks[3];
  ok('Semaine envoyée sans « sessions » : séances conservées, note appliquée, avertissement', r.ok && sameContent(a.sessions, b.sessions) && b.notes === 'Semaine plus légère' && r.warnings.some((w) => /séances actuelles conservées/.test(w)) && !r.warnings.some((w) => /aucune séance/.test(w))); }
{ const r = parseAdjustment(adj([{ number: 4, sessions: [] }]), cur, v.version); ok('« sessions » vide et explicite : semaine vidée, signalée avant confirmation', r.ok && r.proposed!.phases[0].weeks[3].sessions.length === 0 && r.warnings.some((w) => /aucune séance/.test(w))); }
{ const wk = copy(cur.phases[0].weeks[2]); wk.sessions = wk.sessions.map((s: any) => ({ ...s, name: `${s.name} (ajustée)` })); const r = parseAdjustment(adj([wk]), cur, v.version); const next = copy(r.proposed!); const locked = protectLocked(cur, next, pid);
  const open = wk.sessions.filter((s: any) => !locked.includes(s.id)); ok('Séances verrouillées protégées, séances à venir de la même semaine ajustées', locked.length > 0 && open.length > 0 && locked.every((id) => sameContent(findSession(next, id)!.session, findSession(cur, id)!.session)) && open.every((s: any) => /ajustée/.test(findSession(next, s.id)!.session.name)), `(${locked.length} protégée(s), ${open.length} ajustée(s))`); }
{ const r = parseAdjustment(j('examples/exemple-ajustement-demo.json'), cur, v.version); const w = reviewAdjustment(cur, { proposed: r.proposed!, changes: r.changes }, pid);
  const p = r.proposed!; const next = copy(p); protectLocked(cur, next, pid);
  ok('Exemple de validation avec la démo : lundi et mardi (faites) protégées, jeudi applicable, reste du programme inchangé', r.ok && w.applicable && w.ignored.map((x: any) => x.id).sort().join() === 'w3-mon,w3-tue' && w.reasons.map((x: any) => x.effect).join() === 'ignored,applied' && sameContent(next.phases[0].weeks[3], cur.phases[0].weeks[3]) && ['w3-mon', 'w3-tue'].every((id) => sameContent(findSession(next, id)!.session, findSession(cur, id)!.session)), JSON.stringify([w.ignored.map((x: any) => x.id), w.reasons.map((x: any) => x.effect)])); }
console.log(`\n${failed ? `${failed} échec(s)` : 'Tout est conforme'}`); process.exit(failed ? 1 : 0);
