# HYBRID 2027 — Training & Wellness

Application personnelle d'entraînement hybride (CrossFit, HYROX, course), de Wellness et de coaching par un IA externe.
Progressive Web App **locale** : React + TypeScript, stockage IndexedDB dans le navigateur, fonctionnement hors ligne, aucun serveur, aucun compte, aucune télémétrie.

**Version : V1.1 Training & Wellness — version stable `1.1.7`.** Elle consolide la V1.0, les incréments 1.1.1 à 1.1.4, les décisions de la RC3, la correction « Entraînements supplémentaires » (RC4) et le correctif « sauna » (RC5).

> **Branche `amelioration/nutrition-v1.2.0` (`1.2.9` stable, validée le 2026-12-23 ; publication sur autorisation)** : la V1.1.7 stable + les blocs « Nutrition quotidienne » (V1.2.0 + V1.2.1 : menus, journal alimentaire, navigation à 5 onglets) et « Nutrition intelligente » (V1.2.2 + V1.2.3 : repas décrits ou photographiés, échanges d'analyse avec le coach IA, bibliothèque personnelle d'aliments, produits, recettes et repas habituels), puis l'organisation familiale (V1.2.4), « J'ai faim » (V1.2.5), l'hydratation et les suppléments (V1.2.6), le suivi corporel simplifié (V1.2.7) et le bilan consolidé (V1.2.8). Voir `docs/ROADMAP.md`.

> Boucle centrale : **PLANIFIER → EXÉCUTER → MESURER → ANALYSER → AJUSTER**.
> Le coach IA (ChatGPT ou autre) fournit un programme JSON. L'application l'exécute et mesure, puis exporte un bilan hebdomadaire. Le coach renvoie un ajustement JSON, que l'application compare à la version en place et applique après confirmation. Aucun échange n'est automatisé.

## Fonctionnalités

| Espace | Contenu |
|---|---|
| **Aujourd'hui** | Plan de match quotidien : séance à faire (Commencer, détail, pastille de restriction), aperçu des 7 jours, check-ins Matin / Soir, restrictions actives, réhabilitation du jour, symptômes à suivre, favoris (un toucher), Readiness compact et signaux de vigilance |
| **Programme** | Import JSON, versions, semaines et séances, avertissements de restriction, modification manuelle |
| **Séance** | Carnet d'entraînement (sans chronomètre) : check-in, séries préremplies, remplacements, scores de blocs, bilan de séance |
| **Progression** | Force (1RM estimé), course, HYROX, composition corporelle, références ; **Sport & Wellness** : 9 analyses croisées descriptives *(production 1.1.5 ; depuis la V1.2, réparties entre Programme › Performances, et Wellness ; suivi corporel simplifié en `1.2.7-rc.1` ; bilan croisé Sport, Wellness et Nutrition en `1.2.8-rc.1`)* |
| **Wellness** | **Aujourd'hui** (check-ins, cycle, favoris, symptômes) · **Récupération** (catalogue, activités personnalisées, journal) · **Corps & Soins** (carte corporelle, épisodes, consultations, réhabilitation, restrictions) · **Tendances** (Readiness, indicateurs, récupération, symptômes, réhabilitation) |
| **Coaching** | Revue hebdomadaire, questions adaptatives, export du bilan (Markdown et JSON 1.6, rétrocompatible 1.5), import des ajustements |

## Installation et mise à jour

- **Publier ou mettre à jour** (GitHub Pages, par git, après autorisation) : `docs/PUBLICATION-GITHUB.md`.
- **Feuille de route et décisions validées** : `docs/ROADMAP.md`, `docs/DECISIONS-FONCTIONNELLES.md` (point d’entrée du projet : `CLAUDE.md`).
- **Sauvegarder avant toute mise à jour, restaurer après** : `docs/SAUVEGARDE-RESTAURATION.md`.
- **Valider la version candidate sur iPhone** : `docs/VALIDATION-MANUELLE.md`.

Sur iPhone : ouvrez l'adresse dans **Safari** › Partager › **Sur l'écran d'accueil**, puis utilisez toujours l'icône. L'application installée et l'onglet Safari ont des stockages **séparés**.

## Données : à connaître

- Les données n'existent **que sur l'appareil**, liées à l'adresse exacte de l'application. Changer d'adresse, effacer les données de Safari ou changer de téléphone donne une base vide.
- Safari peut effacer les données d'un site **non installé** après 7 jours d'utilisation sans visite ; l'application ajoutée à l'écran d'accueil n'est pas concernée.
- La **sauvegarde complète** (⚙︎) est la seule protection fiable. Un rappel s'affiche après 7 jours sans sauvegarde.
- Les données de démonstration sont marquées « fictif », jamais chargées sans action de votre part, et supprimables sans toucher à vos données.

## Développement

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npx playwright install chromium   # pour les tests
npm run build        # → dist/ (index.html autonome, sw.js, manifest, icons/)
npm run dev          # compilation + serveur local http://localhost:5173
npm test             # 14 étapes (compilation comprise) → test-results/rapport-tests.md
npm run deploy:root  # copie dist/ à la racine du dépôt (site GitHub Pages)
```

Le projet compile sans `@types/react` (`src/shims.d.ts` fournit des déclarations minimales). Les icônes PNG sont générées avec `sharp` s'il est installé ; sinon, celles qui sont déjà dans `icons/` restent valables.

```
src/
  types.ts  db.ts  nav.ts  demo.ts  main.tsx  App.tsx  styles.css
  logic/    dates, importProgram, program, workout, review, questions, export, adjust, backup,
            recovery (signaux de vigilance), wellness, body, care, readiness, insights (moteur d'analyse unique)
  screens/  Today, Program, Workout, Progress, Wellness, BodyMap, Care, Insights, Coaching, Exchange, Settings
  ui/kit.tsx
schemas/    program, adjustment, weekly-report (JSON Schema)
examples/   programme, ajustement, bilan 1.6 avec entraînements supplémentaires (+ historique/ : bilans 1.2 à 1.5)
scripts/    build, deploy-root, test-all, e2e-*, verify-formats, verify-ui, screens-rc1, examples
tests/fixtures/  anciennes versions publiées (zip) et sauvegarde 1.0 fictive, pour les tests de migration
docs/       documentation ci-dessous
```

## Documentation

| Document | Contenu |
|---|---|
| `docs/GUIDE.md` | Guide d'utilisation |
| `docs/SPECIFICATION-FORMATS.md` | Contrats JSON (programme 1.0, ajustement 1.0, bilan **1.6** rétrocompatible avec 1.5), règles d'exclusion |
| `docs/FORMATS.md` | Résumé des formats et consigne à donner au coach IA |
| `docs/READINESS.md` | Algorithme Readiness `readiness-1.1` : dimensions, poids, normalisation, limites, vérifications |
| `docs/READINESS-CORRECTION-1.1.md` | Correction `readiness-1.1` (historique < 28 jours), validée et appliquée |
| `docs/RAPPORT-MODIFICATIONS-FINAL.md` | Rapport de modifications (RC3) |
| `docs/RAPPORT-MODIFICATIONS-RC4.md` | Rapport de modifications RC4 : entraînements supplémentaires |
| `docs/RAPPORT-MODIFICATIONS-RC5.md` | Rapport de stabilisation RC5 : correctif « sauna », tests WebKit, CI |
| `docs/RAPPORT-INTEGRATION-V1.1.5.md` | Rapport final de la branche d’intégration V1.1.5 (publication coordonnée) |
| `docs/DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md` | Cause du défaut observé dans la version publiée 1.1.0 |
| `docs/RAPPORT-MODIFICATIONS-RC2.md` | Modifications de la RC2 |
| `docs/INVENTAIRE-FICHIERS.md` | Liste des fichiers du dépôt par catégorie (publication) |
| `docs/MODELE-DONNEES.md` | Stores, entités, relations, données sensibles |
| `docs/MIGRATIONS.md` | Versions de la base de données de 1 à 5, chemins testés |
| `docs/SAUVEGARDE-RESTAURATION.md` | Sauvegarde, restauration, changement d'adresse, retour arrière |
| `docs/PUBLICATION-GITHUB.md` | Publication et mise à jour GitHub Pages, étiquettes, retour arrière |
| `docs/RAPPORT-TESTS.md` | Résultats réels, matrice de traçabilité, validations manuelles |
| `docs/RAPPORT-CONSOLIDATION.md` | Rapport de consolidation RC1 |
| `docs/VALIDATION-MANUELLE.md` | Parcours à tester sur iPhone avant publication |
| `docs/FONCTIONNALITES.md` | État des fonctionnalités et limites connues |
| `CHANGELOG.md` | Journal des versions |

## Confidentialité

- Aucune requête réseau sortante. Ce point est vérifié par les tests, qui comptent toutes les requêtes.
- Aucune intégration Apple Health, aucun envoi automatique au coach IA, aucune télémétrie.
- Les données ne quittent l'appareil que par une action explicite : sauvegarde, ou copie, téléchargement ou partage d'un bilan.
- Données sensibles (cycle menstruel, contenu des consultations, références de santé) : exclues des exports par défaut. Les exclusions s'appliquent aussi aux résumés, aux scores et aux données croisées.
- Le dépôt ne contient aucune donnée personnelle. Les exemples et les fixtures de test sont fictifs, et le `.gitignore` exclut les sauvegardes et les bilans.
