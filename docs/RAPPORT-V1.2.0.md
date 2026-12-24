# Rapport — V1.2.0 Nutrition Foundation & Meal Planning (`1.2.0-rc.1`)

Branche : `amelioration/nutrition-v1.2.0`. Point de retour : étiquette `pre-v1.2.0` (= RC4 publiée, commit `6c3d512`). **Non fusionnée dans `main`** : attend la validation sur l'iPhone (`VALIDATION-MANUELLE-V1.2.0.md`).

## 1. Ce qui est livré
- Import du menu hebdomadaire `hybrid2027.nutritionPlan` 1.0 : vérification, aperçu, confirmation, écriture atomique, doublons, nouvelles versions, chevauchements, menus futurs.
- Écrans Nutrition › Journée et › Menu de la semaine, recettes, feuille de repas (portion, déplacer, reporter, interchanger, ajouter, retirer/rétablir, historique), historique des menus, suppression explicite.
- Points d'entrée : icône bol et ligne « Nutrition prévue » dans Aujourd'hui ; carte « Importer mon menu de la semaine » dans Coaching.
- Règles : planification seulement (aucune consommation créée), portion personnelle seule comptée, `null` ≠ 0, objectifs importés jamais calculés, affichage neutre.
- Livrables A–D : `NUTRITION-ARCHITECTURE.md` (audit, architecture, modèle conceptuel, contrats futurs, connecteurs, décisions), `schemas/nutrition-plan.schema.json`, `examples/exemple-menu-7-jours.json` (fictif), ce rapport, guide de validation manuelle, captures (`docs/captures-v1.2.0/`).

## 2. Fichiers
**Nouveaux** : `src/logic/nutrition.ts`, `src/logic/importNutrition.ts`, `src/logic/nutritionDemo.ts`, `src/screens/Nutrition.tsx`, `schemas/nutrition-plan.schema.json`, `examples/exemple-menu-7-jours.json`, `scripts/test-nutrition.ts`, `scripts/e2e-v120.mjs`, `tests/fixtures/build-1.1.5-rc.4.zip`, `docs/NUTRITION-ARCHITECTURE.md`, `docs/VALIDATION-MANUELLE-V1.2.0.md`, `docs/RAPPORT-V1.2.0.md`, `docs/captures-v1.2.0/`, `package-lock.json`.

**Modifiés** : `src/types.ts` (types Nutrition), `src/db.ts` (v6, 2 stores), `src/logic/backup.ts` (sauvegarde 1.1), `src/logic/program.ts` (données fictives), `src/nav.ts`, `src/App.tsx`, `src/screens/Today.tsx`, `src/screens/Coaching.tsx`, `src/ui/kit.tsx` (icône), `src/styles.css`, `tsconfig.json` (`resolveJsonModule`), `scripts/verify-formats.ts`, `scripts/test-all.mjs`, `package.json`, `CHANGELOG.md`, `docs/SPECIFICATION-FORMATS.md` (§ 13), `docs/FORMATS.md` (consigne ChatGPT), `docs/MODELE-DONNEES.md`, `docs/MIGRATIONS.md`. `index.html`, `sw.js` régénérés par `npm run deploy:root`.

## 3. Migrations
- IndexedDB **v5 → v6** : création des stores `nutritionPlans` et `nutritionMeals` ; aucune donnée existante lue ni réécrite. Testé depuis le fichier RC4 réellement publié (N24) et par toute la chaîne v1.0 → v6 de `npm test`.
- Sauvegarde **1.0 → 1.1** : sections facultatives ; une sauvegarde 1.0 se restaure (Nutrition vide) ; une sauvegarde 1.1 restaure menus, repas modifiés et historiques (N19).
- Retour arrière : la RC4 n'ouvre pas une base v6 (mode mémoire, rien d'écrit) → restaurer une sauvegarde.

## 4. Tests
- `npm run typecheck` : OK.
- `npm test` : toutes les suites précédentes (v1.0 → RC4) + « Logique Nutrition » (23/23) + « V1.2.0 — Nutrition » (**24/24** tests d'acceptation du § 29) — résultat détaillé dans le rapport final de la session.
- Anciennes suites : leurs contrôles « base en v5 » (`e2e-v114`, `e2e-rc1`, `e2e-rc4`) acceptent désormais « v5 ou plus » (la base passe en v6). **Échec préexistant** : `e2e-v111` tests 5 et 12 (durée de sauna non enregistrée dans la feuille de détails) échouent aussi avec la RC4 publiée (`tests/fixtures/build-1.1.5-rc.4.zip`) sur ce laptop ; ce n'est pas une régression de la V1.2.0. À examiner à part. *Mise à jour du 2026-12-19 (1.2.0-rc.2) : corrigé par la V1.1.5 (correctif « sauna »), intégrée à cette branche. Les tests 5 et 12 passent de nouveau ; suite complète 17/17 étapes, 254/254 vérifications sous Chromium et sous WebKit.*
- Contrats : `nutrition-plan.schema.json` valide l'exemple, et l'application l'analyse sans erreur (7 journées, 34 repas, 9 recettes).
- Chiffres vérifiés : lundi 4 janv. 1905 kcal / P 122,5 / G 214 / L 60,8 (objectif Endurance 2500) ; 1,5 portion 810 kcal, ¾ 405 kcal ; samedi 1195 kcal « + ? » ; iPhone SE, 15 et Pro Max sans débordement ; 0 requête externe.

## 5. Limites connues
- Validé sous Chromium avec émulation iPhone, **pas encore sur un vrai iPhone/WebKit**.
- Objectifs modifiables seulement par import (pas d'édition manuelle dans l'app).
- Déplacement limité aux dates du menu ; interchange limité au même menu.
- Pas de journal réel, pas d'export Nutrition dans le bilan hebdomadaire (V1.2.1), pas d'ajustement nutritionnel (V1.2.2), pas d'analyse de photo (V1.2.3), pas de connecteurs.
  - *Note du 2026-12-19 :* la feuille de route officielle (`ROADMAP.md`, branche `documentation/consolidation-2026-12`) place les descriptions, photos et échanges JSON avec l’IA en **V1.2.2** (AI Food Exchange) et la bibliothèque d’aliments personnelle en **V1.2.3**. Les numéros ci-dessus datent de la livraison.
- Node.js v26 a été installé (winget) sur le laptop ; `node_modules` vit dans le dossier OneDrive (ignoré par git, mais synchronisé par OneDrive).
- Captures : ~4,7 Mo ajoutés au dépôt.

## 6. Décisions à valider
1. **D-N1 Navigation** : Nutrition sans nouvel onglet (icône bol dans Aujourd'hui + carte Coaching), pour garder 5 onglets sur téléphone.
2. **Catégories québécoises** : Déjeuner / Dîner / Souper (breakfast / lunch / dinner dans le JSON).
3. **D-N8 Sauvegarde 1.1** (mineure) plutôt que 2.0.
4. **D-N9 Version `1.2.0-rc.1`** : nouvelle base v6 et nouveau contrat, à valider sur l'iPhone avant la 1.2.0 stable.
5. Menu de démonstration chargé depuis l'écran Nutrition vide, supprimé avec les données fictives.
6. Chevauchement : choix « le nouveau s'applique » / « garder l'ancien » par import, jours cédés rendus si le menu prioritaire est supprimé.

## Note du 2026-12-19 : bloc « Nutrition quotidienne » (`1.2.1-rc.1`)
Ce rapport reste le constat de la `1.2.0-rc.1`. Le bloc V1.2.0 + V1.2.1 est décrit dans `CHANGELOG.md` (1.2.1-rc.1), `RAPPORT-TESTS.md` § 00 et `DECISIONS-FONCTIONNELLES.md` § 3 ter. D-N1 (§ 6, point 1) est remplacée par NAV-01 ; la sauvegarde passe en 1.2 et la base en v7.
