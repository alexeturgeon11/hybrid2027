# Inventaire des fichiers du dépôt — V1.1 Training & Wellness `1.1.5` (RC4)

> **Document historique** : instantané de la RC4, préparé pour l’ancien envoi par le navigateur. Depuis le 2026-12-18, les commits passent par git (`PUBLICATION-GITHUB.md`). Les fichiers obsolètes listés ci-dessous ont déjà été retirés du dépôt. Pour la liste à jour : `git ls-files`.

Total : **113 fichiers**. Les archives de livraison (`*.zip`) ne font **pas** partie du dépôt. Les dossiers `node_modules/`, `dist/`, `dist-standalone/` et `test-results/` non plus : ils sont exclus par `.gitignore`.

| Envoi (`PUBLICATION-GITHUB.md`) | Contenu | Fichiers |
|---|---|---|
| 1 | A. Application : `index.html`, `sw.js`, `manifest.webmanifest`, `.nojekyll`, dossier `icons/` | 9 |
| 2 | B. Sources : `package.json`, `tsconfig.json`, `.gitignore`, dossiers `src/`, `public/`, `scripts/` (sources et scripts de test) | 58 |
| 3 | C et D : dossiers `tests/`, `docs/`, `schemas/`, `examples/`, plus `README.md` et `CHANGELOG.md` | 46 |

Chaque envoi reste sous la limite de 100 fichiers de GitHub.

Fichiers obsolètes à supprimer du dépôt actuel : `hybrid2027-v1.1-mise-a-jour.zip`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `icon.svg` (à la racine).

Changements par rapport à l'inventaire de la RC3 :
- **8 ajouts** :
  - `src/logic/extra.ts`, `src/screens/Extra.tsx`, `scripts/e2e-rc4.mjs` ;
  - `schemas/historique/weekly-report-1.5.schema.json` ;
  - `examples/exemple-bilan-v1.6-supplementaires.json` / `.md` ;
  - `docs/DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`, `docs/RAPPORT-MODIFICATIONS-RC4.md`.
- **2 déplacements** : `examples/exemple-bilan-complet-v1.5.json` / `.md` vont dans `examples/historique/`.
  - Avec l'envoi par le navigateur, l'ancien emplacement doit être **supprimé** sur la branche, comme les fichiers obsolètes.
  - Ce n'est fait que si les deux fichiers existent dans le dépôt. La 1.1.0 publiée ne les contient pas : rien à faire dans ce cas.

## A. Application — GitHub Pages (envoi 1) — 9 fichiers

- `.nojekyll`
- `icons/apple-touch-icon.png`
- `icons/icon-192.png`
- `icons/icon-512.png`
- `icons/icon-maskable-512.png`
- `icons/icon.svg`
- `index.html`
- `manifest.webmanifest`
- `sw.js`

## B. Sources (envoi 2, avec les scripts de test de C) — 44 fichiers

- `.gitignore`
- `package.json`
- `scripts/_smoke114.mjs`
- `scripts/build.mjs`
- `scripts/deploy-root.mjs`
- `scripts/examples.ts`
- `src/App.tsx`
- `src/db.ts`
- `src/demo.ts`
- `src/logic/adjust.ts`
- `src/logic/backup.ts`
- `src/logic/body.ts`
- `src/logic/care.ts`
- `src/logic/dates.ts`
- `src/logic/export.ts`
- `src/logic/extra.ts`
- `src/logic/importProgram.ts`
- `src/logic/insights.ts`
- `src/logic/program.ts`
- `src/logic/questions.ts`
- `src/logic/readiness.ts`
- `src/logic/recovery.ts`
- `src/logic/review.ts`
- `src/logic/wellness.ts`
- `src/logic/workout.ts`
- `src/main.tsx`
- `src/nav.ts`
- `src/screens/BodyMap.tsx`
- `src/screens/Care.tsx`
- `src/screens/Coaching.tsx`
- `src/screens/Exchange.tsx`
- `src/screens/Extra.tsx`
- `src/screens/Insights.tsx`
- `src/screens/Program.tsx`
- `src/screens/Progress.tsx`
- `src/screens/Settings.tsx`
- `src/screens/Today.tsx`
- `src/screens/Wellness.tsx`
- `src/screens/Workout.tsx`
- `src/shims.d.ts`
- `src/styles.css`
- `src/types.ts`
- `src/ui/kit.tsx`
- `tsconfig.json`

## C. Tests — 16 fichiers

- `scripts/e2e-rc1.mjs`
- `scripts/e2e-rc2.mjs`
- `scripts/e2e-rc4.mjs`
- `scripts/e2e-v11.mjs`
- `scripts/e2e-v111.mjs`
- `scripts/e2e-v112.mjs`
- `scripts/e2e-v113.mjs`
- `scripts/e2e-v114.mjs`
- `scripts/e2e.mjs`
- `scripts/screens-rc1.mjs`
- `scripts/test-all.mjs`
- `scripts/test-readiness.ts`
- `scripts/verify-formats.ts`
- `scripts/verify-ui.mjs`
- `tests/fixtures/builds.zip`
- `tests/fixtures/sauvegarde-v1.0-demo.json`

## D. Documentation et contrats JSON — 44 fichiers

- `CHANGELOG.md`
- `README.md`
- `docs/DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`
- `docs/FONCTIONNALITES.md`
- `docs/FORMATS.md`
- `docs/GUIDE.md`
- `docs/INVENTAIRE-FICHIERS.md`
- `docs/MIGRATIONS.md`
- `docs/MODELE-DONNEES.md`
- `docs/PUBLICATION-GITHUB.md`
- `docs/RAPPORT-CONSOLIDATION.md`
- `docs/RAPPORT-MODIFICATIONS-FINAL.md`
- `docs/RAPPORT-MODIFICATIONS-RC2.md`
- `docs/RAPPORT-MODIFICATIONS-RC4.md`
- `docs/RAPPORT-TESTS.md`
- `docs/READINESS-CORRECTION-1.1.md`
- `docs/READINESS.md`
- `docs/SAUVEGARDE-RESTAURATION.md`
- `docs/SPECIFICATION-FORMATS.md`
- `docs/VALIDATION-MANUELLE.md`
- `examples/adjustment-semaine-2.json`
- `examples/exemple-ajustement-semaine-2.json`
- `examples/exemple-bilan-semaine-1.json`
- `examples/exemple-bilan-semaine-1.md`
- `examples/exemple-bilan-v1.6-supplementaires.json`
- `examples/exemple-bilan-v1.6-supplementaires.md`
- `examples/exemple-programme-1-semaine.json`
- `examples/historique/exemple-bilan-complet-v1.5.json`
- `examples/historique/exemple-bilan-complet-v1.5.md`
- `examples/historique/exemple-bilan-v1.2-wellness.json`
- `examples/historique/exemple-bilan-v1.2-wellness.md`
- `examples/historique/exemple-bilan-v1.3-bodymap.json`
- `examples/historique/exemple-bilan-v1.3-bodymap.md`
- `examples/historique/exemple-bilan-v1.4-soins.json`
- `examples/historique/exemple-bilan-v1.4-soins.md`
- `examples/historique/exemple-bilan-v1.5-insights.json`
- `examples/historique/exemple-bilan-v1.5-insights.md`
- `examples/program-12-semaines.json`
- `examples/weekly-report-exemple.json`
- `examples/weekly-report-exemple.md`
- `schemas/adjustment.schema.json`
- `schemas/historique/weekly-report-1.5.schema.json`
- `schemas/program.schema.json`
- `schemas/weekly-report.schema.json`
