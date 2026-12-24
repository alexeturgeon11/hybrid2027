# Migrations — de la V1.0 à la V1.2.11

## Principe

À l'ouverture, la base IndexedDB `hybrid2027` passe à la version attendue par l'application. La mise à niveau **crée uniquement les stores manquants**. Elle ne supprime, ne renomme et ne transforme aucune donnée existante. Les nouveaux champs sont tous facultatifs : une donnée ancienne reste valide telle quelle.

| Application | Base | Ajout | Transformation de données |
|---|---|---|---|
| 1.0.0 | v1 | `programs`, `versions`, `logs`, `recovery`, `bodycomp`, `references`, `reviews`, `kv` | — |
| 1.1.0 | v1 | Aucun store ; carnet sans chronomètre (`stopwatch` conservé, non utilisé) | aucune |
| 1.1.1 | v2 | `recoveryDefs`, `recoveryLogs` ; nouveaux champs facultatifs de `recovery` | aucune |
| 1.1.2 | v3 | `symptomEpisodes`, `symptomObservations` ; `regionIds` sur les activités ; `convertedEpisodeId` sur les douleurs anciennes | aucune (conversion d'une douleur ancienne seulement à la demande) |
| 1.1.3 | v4 | `careVisits`, `rehabPrescriptions`, `rehabVersions`, `rehabCompletions`, `restrictions` | aucune |
| 1.1.4 | v5 | `readiness` (scores versionnés) | aucune ; les scores sont calculés à la première ouverture |
| 1.1.5-rc.1 | v5 | champ facultatif `RehabPrescription.statusHistory` ; `isDemo` facultatif sur les nouveaux types | aucune |
| 1.1.5-rc.2 | v5 | aucun (ergonomie de l'écran Aujourd'hui uniquement) | aucune |
| 1.1.5-rc.3 | v5 | aucun ; algorithme `readiness-1.1` (les scores `readiness-1.0` déjà conservés ne sont pas réécrits) | aucune |
| 1.1.5-rc.4 | v5 | champs facultatifs de `SessionLog` pour les entraînements supplémentaires : `kind`, `activityType`, `entryMode`, `duplicatedFrom`, `context` | aucune ; aucune association automatique d'une réalisation à une séance prescrite |
| **1.2.0-rc.1** | **v6** | `nutritionPlans` (menus importés, contenu immuable) et `nutritionMeals` (repas prévus modifiables) ; sauvegarde 1.1 | aucune ; aucune donnée Training ou Wellness n'est lue ni réécrite |
| **1.2.1-rc.1** | **v7** | `nutritionLogs` (journal alimentaire : consommations réelles avec instantané du repas prévu) ; sauvegarde 1.2 | aucune ; menus, repas prévus, Training et Wellness ne sont ni lus ni réécrits. Migration directe v5 → v7 depuis la 1.1.5 stable |
| **1.2.2-rc.1** | **v8** | `foodPhotos` (photos de repas) ; champs facultatifs `quantities`, `photoIds`, `analysis` sur les consommations ; sauvegarde 1.3 | aucune ; un ancien « À analyser » est lu comme `to_analyze`. Migration directe depuis v5, v6 ou v7 |
| **1.2.3-rc.1** | **v9** | `foodLibrary` (bibliothèque personnelle) ; champs facultatifs `library`, `reusedFrom` sur les consommations ; sauvegarde 1.4 | aucune. Migration directe depuis v5 à v8 |
| **1.2.6-rc.1** | **v10** | `hydrationLogs`, `supplements`, `supplementLogs` ; `settings.hydration` facultatif ; sauvegarde 1.5 | aucune. Migration directe depuis v1 à v9 |
| **1.2.7-rc.1** | v10 (inchangée) | aucun store ; champs facultatifs `weekly` (bodycomp) et `settings.weighIn` ; sauvegarde 1.5 inchangée | aucune : les mesures existantes, sans `weekly`, deviennent les données historiques |
| **1.2.8-rc.1** à **rc.3** | v10 (inchangée) | aucun ; sauvegarde 1.5 inchangée. Seul le bilan exporté change (1.12) | aucune |
| **1.2.9** (et ses rc) | v10 (inchangée) | aucun ; sauvegarde 1.5 et bilan 1.12 inchangés | aucune |
| **1.2.10** | v10 (inchangée) | aucun (affichage) | aucune |
| **1.2.11-rc.1** | **v11** | `mealPreps` (préparations culinaires) ; menu 1.1 ; sauvegarde 1.6 | aucune : famille vide ajoutée, rien d'existant n'est lu ni réécrit. Migration directe depuis v1 à v10. Retour arrière : `PUBLICATION-GITHUB.md` § 5 sexies |

**Retour arrière depuis la 1.2.1** (limites). La base v7 ne s'ouvre ni avec la 1.1.5 (v5) ni avec la 1.2.0 (v6) : ces versions passent en mode mémoire sans rien écrire. Pour revenir à la 1.1.5 : sauvegarde depuis la 1.2.1, suppression des données du site (ou réinstallation), installation de la 1.1.5, restauration de la sauvegarde. La 1.1.5 restaure Training et Wellness et **ignore** menus et journal (sections inconnues) ; une sauvegarde 1.2 restaurée dans une 1.2.0 perd le journal. Ces données ne sont reprises qu'en revenant à la 1.2.1 avec la même sauvegarde.

**Retour arrière depuis la 1.2.0.** Point de restauration du code : étiquette git `pre-v1.2.0`. La base v6 ne s'ouvre pas avec la RC4 (mode mémoire, rien d'écrit) : faire d'abord une sauvegarde depuis la 1.2.0, puis restaurer dans la RC4 si nécessaire (les menus ne seront pas repris).

Une version plus ancienne de l'application ne peut pas ouvrir une base d'une version plus récente : le navigateur refuse, et l'application passe en mode mémoire sans rien écrire. Pour revenir en arrière, il faut restaurer une sauvegarde (voir `SAUVEGARDE-RESTAURATION.md`).

## Production : de la 1.1.7 (v5) à la V1.2 (v10)

`main` publie la **1.2.10** (`554f4f4`, base **v10**, sans migration depuis la 1.2.9) ; la 1.2.9 (`4532540`) date du 2026-12-23 ; avant, la 1.1.7 (`c8e5a56`, base v5). La V1.2 fait passer la base de v5 à v10 en une fois : 8 familles Nutrition sont ajoutées, vides, et rien d'existant n'est réécrit.

Vérifié avec la build publiée et des données fictives dans les 17 familles (séances faites, modifiées, sautées, en cours et supplémentaires, check-ins, symptômes, consultations, prescriptions, restrictions, récupération, références, mesures, versions du programme, préférences) :

| Situation | Résultat |
|---|---|
| Mise à niveau normale | Chaque enregistrement identique, aucun en trop, préférences conservées |
| Mise à niveau **interrompue** | La base reste en v5, intacte ; elle se met à niveau à l'ouverture suivante |
| Ancienne page 1.1.7 encore ouverte | Mise à niveau non bloquée, rien de perdu |
| Retour à la 1.1.7 telle quelle | La 1.1.7 **ne peut pas lire** la base v10 : bandeau « Stockage persistant indisponible » et écran vide, mais **rien n'est effacé**. Une saisie faite dans cet état serait perdue |
| **Version de secours** (1.1.7, numéro de base 10) | S'ouvre normalement avec tout Training & Wellness ; Nutrition masquée, mais conservée et retrouvée ensuite |
| Sauvegarde 1.5 restaurée dans la 1.1.7 | Training & Wellness repris en entier ; Nutrition **ignorée** (gardez le fichier) |

Une seule chose peut changer d'elle-même : les questions d'un bilan **sans aucune réponse** sont recalculées à l'ouverture de Coaching, comme en 1.1.7.

*Historique : la production était en 1.1.0 (base v1) jusqu'au 2026-12-18 ; ce chemin reste testé (RC1 R1, RC4 M1).*

## Sauvegardes

- Format `hybrid2027.backup`. Schéma 1.0 jusqu'à la RC4 ; **1.1** depuis la V1.2.0 (sections facultatives `nutritionPlans` et `nutritionMeals`) ; **1.2** depuis la V1.2.1 (section facultative `nutritionLogs`, absente = journal vide) ; **1.4** depuis la V1.2.3 (section facultative `foodLibrary`, absente = bibliothèque vide) ; **1.5** depuis la V1.2.6 (sections facultatives `hydrationLogs`, `supplements`, `supplementLogs`, absentes = vides ; avertissement si la restauration en efface) ; **1.6** depuis la V1.2.11 (section facultative `mealPreps`, même règle) ; **1.3** depuis la V1.2.2 (section facultative `foodPhotos` ; une sauvegarde « sans photos » porte `photosExcluded` et se restaure avec les repas, les photos manquantes étant signalées). Les sauvegardes 1.0 et 1.1 se restaurent dans la 1.2.1. Une sauvegarde 1.0 se restaure dans la 1.2.0 (Nutrition vide). Une RC4 accepte une sauvegarde 1.1 mais en ignore les sections Nutrition : restaurer avec la 1.2.0 ou plus récente.
- Une sauvegarde de n'importe quelle version depuis la V1.0 se restaure. Les stores absents deviennent des listes vides.
- RC1 : avant de restaurer, l'application contrôle l'intégrité.
  - Enregistrement sans identifiant : écarté.
  - Identifiant en double : la version la plus récente est conservée.
  - Référence manquante : signalée, mais l'enregistrement est conservé.
  - La restauration se fait en une seule transaction et remplace toutes les données.

## Tests de migration (automatisés)

| Depuis | Vers | Test |
|---|---|---|
| 1.0.0 (v1) | courante | `e2e-v11.mjs` |
| 1.1.0 (v1) | courante | `e2e-v111.mjs`, `e2e-rc1.mjs` R1 et `e2e-rc4.mjs` M1 (fichier de production réel, chemin `/hybrid2027/`) |
| 1.1.1 (v2) | courante | `e2e-v112.mjs` |
| 1.1.2 (v3) | courante | `e2e-v113.mjs` |
| 1.1.3 (v4) | courante | `e2e-v114.mjs` |
| 1.1.5-rc.4 (v5) | courante (v7) | `e2e-v120.mjs` N24 (fichier RC4 publié, `tests/fixtures/build-1.1.5-rc.4.zip`) |
| sauvegardes 1.0 et 1.1 | 1.2.0 | `e2e-v120.mjs` N19 |
| 1.1.5 stable publiée (v5) | courante (v8) | `e2e-v121.mjs` J22 (fichier publié sur `main`, `tests/fixtures/build-1.1.5.zip`) |
| 1.2.1-rc.1 (v7, journal) | courante (v9) | `e2e-v122.mjs` K17 (build de la branche au commit `cd8d84c`, `tests/fixtures/build-1.2.1-rc.1.zip`) |
| 1.2.2-rc.1 (v8, photos) | 1.2.3 (v9) | `e2e-v123.mjs` L18 (build de la branche au commit `ba9b329`, `tests/fixtures/build-1.2.2-rc.1.zip`) |
| 1.2.5-rc.2 (v9) | courante (v10) | `e2e-v126.mjs` H18 (build de la branche, `tests/fixtures/build-1.2.5-rc.2.zip`) |
| 1.1.5 stable (v5) | courante (v10) | `e2e-v126.mjs` H19 |
| 1.1.7 en production (v5) | 1.2.6-rc.2 (v10) | contrôle ponctuel du 2026-12-23, `e2e-v126.mjs` H19 avec la build de `main` (`c8e5a56`) |
| sauvegarde 1.4 | courante (1.5) | `e2e-v126.mjs` H15 |
| 1.2.6-rc.2 (v10) et 1.1.5 stable (v5) | 1.2.7 (v10) | `e2e-v127.mjs` W20 et W21 (`tests/fixtures/build-1.2.6-rc.2.zip`) |
| 1.2.7-rc.1 (v10) | 1.2.8 (v10) | `e2e-v128.mjs` C13 (`tests/fixtures/build-1.2.7-rc.1.zip`) |
| **1.1.7 publiée (v5)** | **courante (v10)** | `e2e-migration.mjs` M1 à M9 (`tests/fixtures/build-1.1.7.zip`, identique au fichier servi en ligne) |
| 1.2.1-rc.1, 1.2.2-rc.1, 1.2.3-rc.4, 1.2.5-rc.2, 1.2.6-rc.2, 1.2.7-rc.1 | courante (v10) | `e2e-migration.mjs` M11 |
| **1.2.10 publiée (v10)** | **1.2.11 (v11)** | `e2e-v1211.mjs` P1 ; récupération P19 (`tests/fixtures/build-1.2.10.zip`, issue de `554f4f4`) |
| sauvegarde 1.5 de la 1.2.10 | 1.2.11 (1.6) | `e2e-v1211.mjs` P18, `test-mealprep.ts` |
| sauvegardes 1.0 à 1.4 avec mesures corporelles | 1.2.7 | `test-poids.ts`, `e2e-v127.mjs` W17 |
| sauvegardes 1.1 et 1.2 | 1.2.1 | `e2e-v121.mjs` J17 |
| sauvegarde 1.0 | courante | `e2e-v111` à `e2e-v114` (restauration de `tests/fixtures/sauvegarde-v1.0-demo.json`) |

Les anciennes versions sont conservées dans `tests/fixtures/builds.zip`, compressées pour ne pas être servies par GitHub Pages.
