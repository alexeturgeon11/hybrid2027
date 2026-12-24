/**
 * Exécute l'ensemble des tests automatisés et produit un rapport.
 *   npm test              (compile puis teste)
 *   node scripts/test-all.mjs --no-build
 * Prérequis : dépendances installées (npm install), navigateurs Playwright (npx playwright install chromium), commande « unzip » (ou « tar » de Windows 10+). WebKit : npx playwright install webkit, puis npm run test:webkit.
 * Les anciennes versions publiées (fixtures) sont dans tests/fixtures/builds.zip, build-1.1.5-rc.4.zip et build-1.1.5.zip (V1.1.5 stable publiée ; extraites dans un dossier temporaire).
 */
import { execSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// --engine webkit : mêmes parcours sous WebKit (npm run test:webkit). Rapport séparé : rapport-tests-webkit.md.
const ei = process.argv.indexOf('--engine');
if (ei > 0 && process.argv[ei + 1]) process.env.PW_ENGINE = process.argv[ei + 1];
const ENGINE = (process.env.PW_ENGINE || 'chromium').toLowerCase() === 'webkit' ? 'webkit' : 'chromium';
const SUFFIX = ENGINE === 'webkit' ? '-webkit' : '';
const root = process.cwd();
const fx = mkdtempSync(join(tmpdir(), 'h27-fx-'));
/** Extraction d'une archive zip : « unzip » si présent, sinon « tar » (bsdtar intégré à Windows 10+ lit les zip). */
const extract = (zip) => {
  try { execSync(`unzip -q -o "${zip}" -d "${fx}"`, { stdio: 'ignore' }); }
  catch { execSync(`"${process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar'}" -xf "${zip}" -C "${fx}"`, { stdio: 'ignore' }); }
};
extract(join(root, 'tests/fixtures/builds.zip'));
extract(join(root, 'tests/fixtures/build-1.1.5-rc.4.zip')); // V1.2.0 : RC4 telle que publiée (base v5), pour la migration v5 → v6
extract(join(root, 'tests/fixtures/build-1.1.5.zip')); // V1.2.1 : V1.1.5 stable publiée sur main (base v5), pour la migration v5 → v7
extract(join(root, 'tests/fixtures/build-1.2.1-rc.1.zip')); // V1.2.2 : 1.2.1-rc.1 (base v7, journal), pour la migration v7 → v8
extract(join(root, 'tests/fixtures/build-1.2.2-rc.1.zip')); // V1.2.3 : 1.2.2-rc.1 (base v8, photos), pour la migration v8 → v9
extract(join(root, 'tests/fixtures/build-1.2.3-rc.4.zip')); // V1.2.4 : 1.2.3-rc.4 (base v9, bilan 1.9), passage sans migration
extract(join(root, 'tests/fixtures/build-1.2.5-rc.2.zip')); // V1.2.6 : 1.2.5-rc.2 (base v9), pour la migration v9 → v10
extract(join(root, 'tests/fixtures/build-1.2.6-rc.2.zip')); // V1.2.7 : 1.2.6-rc.2 (base v10, bilan 1.10), passage sans migration
extract(join(root, 'tests/fixtures/build-1.2.7-rc.1.zip')); // V1.2.8 : 1.2.7-rc.1 (base v10, bilan 1.11), passage sans migration
extract(join(root, 'tests/fixtures/build-1.1.7.zip')); // V1.2.9 : 1.1.7 telle que publiée sur main (base v5), migration v5 → v10 et retour arrière
extract(join(root, 'tests/fixtures/build-1.2.10.zip')); // V1.2.11 : 1.2.10 telle que publiée sur main (base v10), migration v10 → v11, retour arrière et version de secours
const B = (v) => join(fx, 'builds', v);
const backup = join(root, 'tests/fixtures/sauvegarde-v1.0-demo.json');
const steps = [];
if (!process.argv.includes('--no-build')) steps.push({ id: 'build', label: 'Compilation', cmd: 'node scripts/build.mjs' });
steps.push(
  { id: 'typecheck', label: 'Vérification des types (TypeScript)', cmd: 'npx tsc --noEmit -p .' },
  { id: 'formats', label: 'Contrats JSON : schémas + validation par l’application', cmd: 'npx tsx scripts/verify-formats.ts' },
  { id: 'readiness', label: 'Readiness 1.1 — tests de l’algorithme (historique, charge, couverture, versions, export)', cmd: 'npx tsx scripts/test-readiness.ts' },
  { id: 'ui-export', label: 'Export du bilan depuis l’interface', cmd: 'node scripts/verify-ui.mjs' },
  { id: 'v1.0', label: 'V1.0 — 16 critères (entraînement, import, carnet, progression, export, sauvegarde)', cmd: 'node scripts/e2e.mjs' },
  { id: 'v1.1', label: 'V1.1 — carnet sans chronomètre (migration depuis 1.0.0)', cmd: `node scripts/e2e-v11.mjs "${B('1.0.0')}"` },
  { id: 'v1.1.1', label: 'V1.1.1 — Wellness (migration depuis 1.1.0)', cmd: `node scripts/e2e-v111.mjs "${B('1.1.0')}" "${backup}"` },
  { id: 'v1.1.2', label: 'V1.1.2 — Body Map (migration depuis 1.1.1)', cmd: `node scripts/e2e-v112.mjs "${B('1.1.1')}" "${backup}"` },
  { id: 'v1.1.3', label: 'V1.1.3 — Soins & réhabilitation (migration depuis 1.1.2)', cmd: `node scripts/e2e-v113.mjs "${B('1.1.2')}" "${backup}"` },
  { id: 'v1.1.4', label: 'V1.1.4 — Readiness & tendances (migration depuis 1.1.3)', cmd: `node scripts/e2e-v114.mjs "${B('1.1.3')}" "${backup}"` },
  { id: 'rc2', label: 'RC2/RC3 — Aujourd’hui « plan de match » (3 tailles d’iPhone, repos, commencer plus tôt, programme à venir ou terminé, séances multiples, sans programme)', cmd: 'node scripts/e2e-rc2.mjs' },
  { id: 'rc1', label: 'RC1 — consolidation (production 1.1.0, GitHub Pages, hors ligne, mise à jour, intégrité)', cmd: `node scripts/e2e-rc1.mjs "${B('1.1.0')}"` },
  { id: 'rc4', label: 'RC4 — entraînements supplémentaires (18 tests d’acceptation + défaut reproduit et migration directe depuis la production 1.1.0)', cmd: `node scripts/e2e-rc4.mjs "${B('1.1.0')}"` },
  { id: 'sauna', label: '1.1.5-rc.5 — régression « sauna » (détails saisis rapidement, fermeture immédiate, suppression pendant une saisie)', cmd: 'node scripts/e2e-v115-sauna.mjs' },
  { id: 'nutrition-logic', label: 'Nutrition : logique (valeurs inconnues, portions, import atomique, chevauchements, journal alimentaire)', cmd: 'npx tsx scripts/test-nutrition.ts' },
  { id: 'v1.2.0', label: 'V1.2.0 — Nutrition Foundation & Meal Planning (24 tests d’acceptation, migration depuis la RC4)', cmd: `node scripts/e2e-v120.mjs "${B('1.1.5-rc.4')}"` },
  { id: 'v1.2.1', label: 'V1.2.1 — Nutrition quotidienne (navigation à 5 onglets, journal alimentaire, bilan 1.7, migration depuis la V1.1.5 stable)', cmd: `node scripts/e2e-v121.mjs "${B('1.1.5')}"` },
  { id: 'v1.2.2', label: 'V1.2.2 — Analyse alimentaire assistée (photos, demandes et résultats d’analyse, doublons, résultats obsolètes, bilan 1.8, sauvegarde 1.3, migration depuis la 1.2.1-rc.1)', cmd: `node scripts/e2e-v122.mjs "${B('1.2.1-rc.1')}"` },
  { id: 'v1.2.3', label: 'V1.2.3 — Bibliothèque alimentaire personnelle (aliments, produits, recettes, repas habituels, import groupé, portions, historique, sauvegarde 1.4, migration depuis la 1.2.2-rc.1)', cmd: `node scripts/e2e-v123.mjs "${B('1.2.2-rc.1')}"` },
  { id: 'persistance', label: 'Persistance IndexedDB (BUG-NUT-001 : connexion fermée par le navigateur, échec et nouvelle tentative, arrière-plan, deux pages, rechargement ; 12 types de données)', cmd: 'node scripts/e2e-persistance.mjs' },
  { id: 'echanges', label: 'Échanges nutritionnels sans programme d’entraînement (import du menu et de la bibliothèque, export des repas à analyser, import des résultats, contrats JSON, persistance)', cmd: 'node scripts/e2e-echanges.mjs' },
  { id: 'famille-logic', label: 'Organisation familiale : logique (rendement, quantités, restants, double comptabilisation, consolidation, unités, actualisation, cases cochées, sauvegarde)', cmd: 'npx tsx scripts/test-famille.ts' },
  { id: 'v1.2.4', label: 'V1.2.4 — Organisation familiale (pastilles Menu · Recettes · Épicerie, portions familiales, restants, remplacement, épicerie, impression, persistance, sauvegarde, passage depuis la 1.2.3-rc.4)', cmd: `node scripts/e2e-v124.mjs "${B('1.2.3-rc.4')}"` },
  { id: 'v1.2.4-stab', label: 'V1.2.4 — Stabilisation (menu après fermeture et réouverture, réimport identique, récupération non destructive des repas, bibliothèque personnelle globale, recette déjà présente, PDF de l’épicerie sur téléphone)', cmd: 'node scripts/e2e-v124-stabilisation.mjs' },
  { id: 'faim-logic', label: '« J’ai faim » : logique (plages horaires, priorités, favoris, menu du jour, archivées, temps inconnus, déterminisme, aucun doublon, aucune écriture)', cmd: 'npx tsx scripts/test-faim.ts' },
  { id: 'v1.2.5', label: 'V1.2.5 — « J’ai faim » (accès, moments, sans menu, bibliothèque vide, favoris, archivées, portion, confirmation sans doublon, fermeture sans enregistrement, rendu mobile, hors ligne)', cmd: 'node scripts/e2e-v125.mjs' },
  { id: 'import', label: 'BUG-IMPORT-001 — Importation de fichiers (programme, ajustement, menu, bibliothèque, analyses, restauration, CSV, photo : annulation, fichier invalide, réimport, lecture impossible, choix rapprochés, réouverture)', cmd: 'node scripts/e2e-import.mjs' },
  { id: 'intake-logic', label: 'Hydratation et suppléments : logique (totaux, zéro réel, corrections, instantanés, archivage, bilan 1.10, sauvegarde 1.5)', cmd: 'npx tsx scripts/test-hydratation.ts' },
  { id: 'v1.2.6', label: 'V1.2.6 — Hydratation et suppléments (un toucher, touchers rapides, corrections, minuit, routine, historique, échec d’enregistrement, bilan, sauvegarde, hors ligne, tailles d’iPhone, migration depuis la 1.2.5-rc.2 et la 1.1.5)', cmd: `node scripts/e2e-v126.mjs "${B('1.2.5-rc.2')}" "${B('1.1.5')}"` },
  { id: 'poids-logic', label: 'Poids hebdomadaire : logique (conversion lb/kg, doublons, correction, rappel du dimanche, bilan 1.11, aucun effet sur la Readiness, sauvegardes 1.0 à 1.5)', cmd: 'npx tsx scripts/test-poids.ts' },
  { id: 'v1.2.7', label: 'V1.2.7 — Simplification du suivi corporel (Nutrition sans Composition, pesée dans Wellness, rappel du dimanche, historique et CSV, bilan 1.11, sauvegarde, hors ligne, tailles d’iPhone, passage depuis la 1.2.6-rc.2 et la 1.1.5)', cmd: `node scripts/e2e-v127.mjs "${B('1.2.6-rc.2')}" "${B('1.1.5')}"` },
  { id: 'croise-logic', label: 'Bilan consolidé : logique (données complètes, partielles, absentes, contradictoires ; avec et sans programme ou menu ; jours d’entraînement et de repos ; options d’export ; traçabilité ; bilan 1.12)', cmd: 'npx tsx scripts/test-croise.ts' },
  { id: 'v1.2.8', label: 'V1.2.8 — Bilan consolidé et parcours Coaching (export, réponses du coach, mauvais fichier orienté, confirmation, sauvegarde, hors ligne, tailles d’iPhone, passage depuis la 1.2.7-rc.1)', cmd: `node scripts/e2e-v128.mjs "${B('1.2.7-rc.1')}"` },
  { id: 'ajustement-logic', label: 'BUG-ADJUST-001 — Ajustement : logique (séances protégées, séance ouverte sans saisie, raisons appliquées ou ignorées, métadonnées de semaine, ajustement identique, nouvelle version)', cmd: 'npx tsx scripts/test-ajustement.ts' },
  { id: 'ajustement', label: 'BUG-ADJUST-001 — Parcours réel (bilan S2, réponse JSON du coach, import par fichier et par collage, comparaison, acceptation, programme ajusté, réouverture)', cmd: 'node scripts/e2e-ajustement.mjs' },
  { id: 'affichage', label: 'V1.2.10 — BUG-UI-002 : textes longs sans débordement ni dézoom (objectifs du programme, profil de journée, tous les onglets ; 320 à 430 px)', cmd: 'node scripts/e2e-affichage.mjs' },
  { id: 'mealprep-logic', label: 'V1.2.11 — Meal Prep : logique (contrat 1.1, refus, anciens menus, changements au menu, protection, réimportation sans doublon, épicerie, macros, suppression, sauvegarde 1.6)', cmd: 'npx tsx scripts/test-mealprep.ts' },
  { id: 'v1.2.11', label: 'V1.2.11 — Meal Prep : parcours (Planification, Aujourd’hui, déplacements, ajout manuel, menu modifié, réimportation, suppression, sauvegarde, affichage, migration depuis la 1.2.10, récupération)', cmd: `node scripts/e2e-v1211.mjs "${B('1.2.10')}"`, env: { MP_PART: 'parcours', MP_PORT: '5347' } },
  { id: 'v1.2.11-affichage', label: 'V1.2.11 — Meal Prep : affichage de 320 à 430 px, police large, textes longs, sans menu', cmd: `node scripts/e2e-v1211.mjs "${B('1.2.10')}"`, env: { MP_PART: 'affichage', MP_PORT: '5348' } },
  { id: 'v1.2.9-contrats', label: 'V1.2.9 — Contrats JSON : fichiers abîmés, valeurs absentes, ajustement partiel (logique)', cmd: 'npx tsx scripts/test-contrats.ts' },
  { id: 'v1.2.9-migration', label: 'V1.2.9 — Migration depuis la 1.1.7 publiée (conservation, interruption, cache, retour arrière, version de secours, sauvegardes)', cmd: `node scripts/e2e-migration.mjs "${fx}/builds"`, env: { MIG_PART: 'base', MIG_PORT: '5344' } },
  { id: 'v1.2.9-versions', label: 'V1.2.9 — Deux pages ouvertes et versions Nutrition intermédiaires', cmd: `node scripts/e2e-migration.mjs "${fx}/builds"`, env: { MIG_PART: 'versions', MIG_PORT: '5345' } },
  { id: 'bilan19', label: 'Bilan hebdomadaire, depuis la 1.9 (sans programme : semaine vide, Wellness seul, entraînement spontané, Nutrition seule sans menu, combiné, semaine sans données ; avec programme ; compatibilité 1.5 à 1.9)', cmd: 'node scripts/e2e-bilan19.mjs' },
  { id: 'v1.1.7', label: '1.1.7 — importations et restauration (fichier tronqué, illisible, choix rapprochés, identifiant invalide dans chaque section, transaction interrompue, ancienne sauvegarde, réouverture)', cmd: 'node scripts/e2e-v117.mjs' },
);
const out = [];
for (const s of steps) {
  const t0 = Date.now();
  const r = spawnSync(s.cmd, { shell: true, encoding: 'utf8', env: { ...process.env, ...(s.env || {}), TZ: 'America/Toronto' } /* même fuseau que les navigateurs des tests (timezoneId) : sinon « aujourd’hui » diffère entre Node et l’app de 19 h à minuit sur un serveur en UTC */, maxBuffer: 64 * 1024 * 1024 });
  const txt = (r.stdout || '') + (r.stderr || '');
  const checks = txt.split('\n').filter((l) => /^(✅|❌)/.test(l)).map((l) => ({ pass: l.startsWith('✅'), line: l.slice(2).trim() }));
  const pass = r.status === 0 && !checks.some((c) => !c.pass);
  out.push({ ...s, pass, status: r.status, seconds: Math.round((Date.now() - t0) / 1000), checks, tail: pass ? '' : txt.split('\n').slice(-15).join('\n') });
  console.log(`${pass ? '✅' : '❌'} ${s.label} — ${checks.length ? `${checks.filter((c) => c.pass).length}/${checks.length} vérifications` : r.status === 0 ? 'OK' : 'échec'} (${Math.round((Date.now() - t0) / 1000)} s)`);
  // CI : une annotation par étape en échec (lisible sans connexion, contrairement au journal)
  if (!pass && process.env.GITHUB_ACTIONS) { const bad = checks.filter((c) => !c.pass).map((c) => c.line).slice(0, 5); const msg = (bad.length ? bad.join(" | ") : txt.split("\n").filter(Boolean).slice(-6).join(" | ")).replace(/[\r\n%]/g, " ").slice(0, 900); console.log(`::error title=Échec — ${s.id}::${msg}`); }
}
rmSync(fx, { recursive: true, force: true });
mkdirSync(join(root, 'test-results'), { recursive: true });
const total = out.reduce((a, s) => a + s.checks.length, 0), ok = out.reduce((a, s) => a + s.checks.filter((c) => c.pass).length, 0);
const md = [`# Résultats des tests automatisés (${ENGINE})`, '', `Exécution : ${new Date().toLocaleString('fr-CA')} · ${out.filter((s) => s.pass).length}/${out.length} étapes réussies · ${ok}/${total} vérifications`, '',
  ...out.flatMap((s) => [`## ${s.pass ? '✅' : '❌'} ${s.label}`, '', `\`${s.cmd.replace(fx, '<fixtures>').replace(root + '/', '')}\` · ${s.seconds} s`, '', ...s.checks.map((c) => `- ${c.pass ? '✅' : '❌'} ${c.line}`), s.tail ? '\n```\n' + s.tail + '\n```' : '', ''])].join('\n');
writeFileSync(join(root, `test-results/rapport-tests${SUFFIX}.md`), md);
writeFileSync(join(root, `test-results/rapport-tests${SUFFIX}.json`), JSON.stringify(out.map(({ tail, ...s }) => s), null, 2));
console.log(`\n${out.filter((s) => s.pass).length}/${out.length} étapes · ${ok}/${total} vérifications → test-results/rapport-tests${SUFFIX}.md`);
process.exit(out.every((s) => s.pass) ? 0 : 1);
