# Nutrition — architecture (V1.2.0 « Nutrition Foundation & Meal Planning », complétée jusqu’à la V1.2.3)

> Version de référence : 1.1.5-rc.4 (étiquette git `pre-v1.2.0`, point de restauration). Version livrée : **1.2.0-rc.1**, branche `amelioration/nutrition-v1.2.0`.
> Principe : **planifier plutôt que comptabiliser**. Le coach IA prépare un menu ; l'app le présente, le rend modifiable et, plus tard (V1.2.1), permettra de confirmer ce qui a été mangé. Aucun calcul à faire pour l'utilisatrice.

## 1. Audit préalable (résumé)

| Point examiné | Constat | Conséquence pour la Nutrition |
|---|---|---|
| Persistance | IndexedDB `hybrid2027` v5, 17 stores + `kv`, cache mémoire réactif, écritures atomiques multi-stores (`write([...])`). La mise à niveau crée seulement les stores manquants. | Base **v6** : 2 stores ajoutés, aucune transformation. Import en une transaction. |
| Conventions | Dates locales `AAAA-MM-JJ`, horodatages ISO, identifiants stables, `null`/absent = inconnu, `0` = zéro réel, `isDemo` pour les données fictives. | Reprises telles quelles. |
| Import/export | Coach → app : `hybrid2027.program`, `hybrid2027.adjustment` ; app → coach : `hybrid2027.weeklyReport` (nom réel, pas `hybrid2027.weekly`) ; `hybrid2027.backup` (schéma 1.0). Importeur tolérant (bloc ```json, guillemets typographiques). | Nouveau contrat `hybrid2027.nutritionPlan` 1.0 ; le bilan reste **1.6 inchangé** ; sauvegarde **1.1** (sections ajoutées, 1.0 toujours acceptée). |
| Navigation | 5 onglets en bas ; écrans empilés (`go`/`back`) ; feuilles modales. Les tests RC1–RC4 vérifient l'ordre de l'écran Aujourd'hui et la place des check-ins sur 3 tailles d'iPhone. | Pas de 6ᵉ onglet (voir § 3). |
| Composants | `Sheet`, `Seg`, `Banner`, `TopBar`, `FilePick`, `confirmDialog`, `toast`, puces `.chip`, palette crème/sauge. | Réutilisés ; seuls ajouts CSS : `.macros`, `.meal-row`, `.chip.planned`. |
| Tests | 197 vérifications (Chromium), fixtures des versions publiées. `unzip` requis (absent sous Windows). | Repli sur `tar` de Windows ; fixture RC4 ajoutée pour la migration v5 → v6. |
| Risques | Perte de données à la migration ; écrasement silencieux d'un menu ; données inconnues comptées comme 0 ; surcharge de l'écran Aujourd'hui ; contrats IA modifiés en douce. | Chacun couvert par un test d'acceptation (N1–N24) et par `scripts/test-nutrition.ts`. |

## 2. Architecture fonctionnelle livrée

> **Mise à jour V1.2.1 (`1.2.1-rc.1`, bloc « Nutrition quotidienne »).** Nutrition devient le 3ᵉ onglet (NAV-01 ; D-N1 remplacée) avec trois espaces : **Journal** (par défaut), **Menus**, **Composition**. Le journal remplace la vue « Journée » : repas à cocher, « Tout mangé comme prévu », résumé consommé / prévu / objectif (NUT-01 à NUT-03). La feuille d'un repas commence par « Ce que j'ai mangé » ; la planification passe dans « Modifier la planification », verrouillée dès que le repas est documenté. Le bouton bol d'Aujourd'hui est retiré ; la ligne compacte reste (confirmations, consommé, prochain repas). Le tableau ci-dessous décrit la V1.2.0 ; les choix V1.2.1 sont NQ-01 à NQ-11 (`DECISIONS-FONCTIONNELLES.md` § 3 ter) et le journal est décrit au § 4 bis.

| Espace | Ce qui est opérationnel en V1.2.0 | Prévu plus tard (non affiché) |
|---|---|---|
| **Aujourd'hui** | Bouton « Nutrition » (bol) dans l'en-tête ; une ligne compacte « Nutrition · n repas prévus · prochain repas », **sous** les check-ins, seulement si un menu couvre la journée. | Pastille « J'ai faim » (1.2.5), hydratation et suppléments (1.2.6), repas en attente d'analyse (1.2.2). |
| **Nutrition › Journée** | Date sélectionnée, menu actif, profil de journée et contexte sportif, apports **prévus** (kcal, P, G, L, fibres si connues), objectif importé (repère neutre), prochain repas (si une heure est donnée), liste des repas prévus, ajout d'un repas. | Confirmation « mangé / modifié / remplacé / non mangé » (1.2.1). |
| **Nutrition › Menu de la semaine** | 7 journées, repas et totaux prévus, recettes du menu, repas retirés, tous les menus (en cours / à venir / historique), suppression explicite d'un menu. | Épicerie, restants complets, repas familiaux (1.2.4). |
| **Feuille d'un repas** | Valeurs pour ma portion et provenance, portions personnelles et familiales, restants, recette ; actions : portion, déplacer, interchanger, reporter au lendemain, retirer / rétablir ; historique des modifications. | — |
| **Recette** | Portions préparées, temps, valeurs par portion et totales, ingrédients, étapes, conservation, repas qui l'utilisent. | Banque personnelle (1.2.3). |
| **Coaching** | « IMPORTER MON MENU DE LA SEMAINE » (avec ou sans programme) : fichier ou collage → vérification → aperçu (période, journées, repas, recettes, données manquantes, chevauchements) → confirmation ou annulation. | Export `foodAnalysisRequest`, import `nutritionAdjustment` / `foodAnalysisResult` (1.2.2). |
| **Progression** | Inchangée. | Tendances nutrition, composition corporelle, analyses croisées (1.2.7–1.2.8). |

## 3. Navigation retenue en V1.2.0 (décision D-N1, **remplacée** par NAV-01 en V1.2.1)

**Solution : la barre du bas garde ses 5 onglets** (Aujourd'hui, Programme, Progression, Wellness, Coaching). La Nutrition est un **espace** ouvert depuis :
1. le bouton bol de l'en-tête d'Aujourd'hui (toujours visible, cible de 42 px) ;
2. la ligne Nutrition d'Aujourd'hui (placée **après** séance du jour → aperçu de la semaine → check-ins) ;
3. Coaching (import et « Mes menus »).

La barre du bas reste visible dans l'espace Nutrition. Justification :
- six onglets sur un iPhone SE (375 px) font des cibles de 62 px de large avec des libellés tronqués ;
- les 3 priorités de l'écran Aujourd'hui ne bougent pas (tests N20/N21 et RC2 T4) ;
- en V1.2.0 la Nutrition est consultée quelques fois par jour, sans saisie ;
- aucun test de régression ni habitude de l'utilisatrice n'est cassé.

**À réévaluer en V1.2.1** (journal quotidien, usage plus fréquent). Option envisagée : regrouper Programme et Progression sous un onglet « Entraînement », avec deux sous-vues, pour libérer une place à « Nutrition ».

## 4. Modèle conceptuel et persistance

```
NutritionPlanRecord (store nutritionPlans, v6)          ← un import = un enregistrement, jamais écrasé
 ├─ content : NutritionPlanContent (immuable)            ← le JSON importé, normalisé
 │    ├─ targets : NutritionTargets (daily, weekly, byProfile)        = NutritionTarget
 │    ├─ household.members[] : HouseholdMember
 │    ├─ recipes[] : Recipe ─ ingredients[] : Ingredient ; perServing / total : NutritionValues
 │    └─ days[] : PlanDay (profile : DayProfile) ─ meals[] : PlanMeal ─ items[] : FoodItemPortion ; household : MealHousehold
 ├─ yields[] : jours cédés à un autre menu (chevauchement)  ← réversible
 └─ supersededBy : version plus récente du même plan.id

PlannedMealRecord (store nutritionMeals, v6)            ← copie de travail d'un PlanMeal (ou repas ajouté)
 ├─ planRecordId → NutritionPlanRecord ; sourceMealId → PlanMeal.id
 ├─ date (actuelle) / plannedDate (d'origine) ; category ; time ; order
 ├─ recipePerServing : copie FIGÉE des valeurs de la recette à l'import
 ├─ personalServings / originalServings ; items ; mealValues ; household ; leftoverFrom
 ├─ status : MealLogStatus (toujours « planned » en V1.2.0)
 └─ revision + changes[] (move, swap, portion, add, remove, restore, postpone)
```

Correspondance avec les entités du cahier des charges :

| Entité | Réalisation V1.2.0 | Statut |
|---|---|---|
| NutritionPlan | `NutritionPlanRecord` + `NutritionPlanContent` | livré |
| NutritionDay | `PlanDay` (dans le contenu) | livré |
| PlannedMeal | `PlanMeal` (importé) + `PlannedMealRecord` (copie de travail) | livré |
| Recipe, Ingredient | `Recipe`, `Ingredient` (dans le contenu du plan) | livré |
| FoodItem | `FoodItemPortion` (aliment + quantité + valeurs) | livré (forme minimale) |
| NutritionValues | `NutritionValues` (+ `source` = DataSource) | livré |
| Portion | `personalServings`, `MealHousehold` (servies, par membre, restants) | livré |
| NutritionTarget | `NutritionTarget` / `NutritionTargets` | livré (import seulement) |
| DataSource | `NutritionSource` : ai_estimate, product_label, manual, recipe_calculated, external, unknown | livré |
| FoodLogEntry | futur store `foodLog` : `{ id, date, plannedMealId?, status: MealLogStatus, values, source, revision, createdAt }` | **1.2.1** |
| MealAnalysis | **livré en 1.2.2** sous la forme `MealConsumptionRecord.analysis` (pas de store séparé, NI-01) | livré |
| MealAttachment | **livré en 1.2.2** : store `foodPhotos` (JPEG réduit en data URL, référencé par `ref` ; jamais dans les JSON d'échange ni les bilans) | livré |
| FoodLibraryEntry | **livré en 1.2.3** : store `foodLibrary` (aliment, produit, recette, repas habituel) ; `LibrarySnapshot` figé dans la consommation | livré |
| GroceryItem, LeftoverBatch | dérivés des recettes et de `MealHousehold.leftover*` | **1.2.4** |
| HydrationEntry, SupplementRoutine, SupplementIntake | stores dédiés | **1.2.6** |
| BodyMeasurement | extension de `bodycomp` (ou store `measurements`) avec le format de mesure normalisé (§ 7) | **1.2.7** |

Aucun store futur n'est créé : chaque incrément ajoutera les siens (création seulement, comme depuis la v2).

### Règles de calcul (`src/logic/nutrition.ts`)
- **Inconnu ≠ zéro** : chaque total garde le nombre de valeurs connues et inconnues ; un total partiel s'affiche « 520 kcal + ? », un total sans valeur « non renseigné ».
- **Portion personnelle seulement** : valeurs du repas = `mealValues × (portion actuelle / portion d'origine)` ; sinon `recipePerServing × portion` + aliments. La recette entière n'est jamais comptée.
- **Valeurs figées** : une nouvelle version du menu, ou une recette modifiée, ne recalcule jamais un repas déjà planifié.
- **Objectifs** : importés, affichés comme repères neutres, jamais calculés ni ajustés automatiquement (poids, Readiness, séance annulée).
- **Présentation non punitive** : aucun rouge, aucune « calorie restante », aucun écart présenté comme un échec.

## 4 bis. Journal alimentaire (V1.2.1, store `nutritionLogs`, base v7)

Trois couches strictement séparées : **menu importé** (`nutritionPlans`, immuable) → **planification** (`nutritionMeals`, modifiable) → **consommation réelle** (`nutritionLogs`).

```
MealConsumptionRecord (store nutritionLogs, v7)
 ├─ id : eat:<repas prévu>  (un seul enregistrement par repas prévu) | eat… unique (repas hors menu)
 ├─ origin : planned | spontaneous ; plannedMealId, planRecordId, sourceMealId (retrouve le repas dans une nouvelle version du menu)
 ├─ status : eaten_as_planned | eaten_modified | replaced | not_eaten | eaten (hors menu)
 ├─ servings (portion mangée), ownValues (remplacement, hors menu), extras[] (aliments, compléments)
 ├─ pendingAnalysis : « À analyser » (valeurs inconnues ; V1.2.2)
 ├─ planned : PlannedSnapshot figé à la confirmation (nom, recette et valeurs par portion, valeurs du repas, aliments, portion prévue, révision)
 └─ revision, changes[] (historique), confirmedAt, isDemo
```

Règles (`src/logic/nutritionLog.ts`) :
- confirmer = créer l'enregistrement depuis la portion prévue ; aucune écriture dans le menu ni la planification ;
- « Tout mangé comme prévu » ne crée que les enregistrements manquants (jamais d'écrasement ni de doublon) ;
- aujourd'hui et le passé seulement ; annuler = supprimer l'enregistrement (« Rétablir » le recrée) ;
- consommé = calculé depuis l'**instantané** ; « pas mangé » = 0 réel ; valeur absente = inconnue (« + ? ») ;
- supprimer un menu conserve le journal ; un repas documenté n'est plus replanifiable ;
- bilan 1.7 : `src/logic/nutritionReport.ts` (`SPECIFICATION-FORMATS.md` § 14).

## 4 ter. Analyse assistée et bibliothèque (V1.2.2 + V1.2.3, base v8 puis v9)

```
MealConsumptionRecord (nutritionLogs)
 ├─ quantities, photoIds ──────────────► FoodPhotoRecord (foodPhotos : meal | label, ref « hyb-<id>.jpg »)
 ├─ analysis { status, requestId, requestedRevision, clarification, result, appliedResults }
 │     to_analyze → awaiting (demande copiée/téléchargée/partagée) → analyzed | needs_info
 ├─ library : LibrarySnapshot { entryId, version, quantity, unit, values } (figé)
 └─ reusedFrom (repas récent repris)

FoodLibraryEntry (foodLibrary)
 ├─ type food | product | recipe | meal ; reference { quantity, unit } ; portions[] (même unité)
 ├─ values (pour la référence ; null = inconnu) + source + precision
 ├─ recipe : LibraryRecipe (même modèle que Recipe des menus + portion perso, congélation, restants, variantes)
 ├─ components[] (repas habituel → autres entrées, même unité que leur référence)
 └─ version, importedVersion, localEdit, archived, favorite, origin, sourceRef, history
```

- **Analyse** (`src/logic/foodAnalysis.ts`) : la demande cite `mealRef` et `revision` ; l'export ne change pas la révision, toute correction l'incrémente. Un résultat est validé en entier, présenté ligne par ligne (ok, obsolète, remplace, déjà appliqué, introuvable, non analysable) puis appliqué en **une transaction** ; `resultId` mémorisé contre les doublons. Les valeurs appliquées deviennent `ownValues` (source `ai_estimate`).
- **Photos** (`src/logic/photos.ts`) : réduites par canvas (≤ 1280 px, JPEG 0,72), 6 par repas ; supprimées avec le repas ; partage natif ou téléchargement.
- **Bibliothèque** (`src/logic/foodLibrary.ts`) : aucune conversion d'unités ; un total calculé (repas habituel, recette à ingrédients référencés) reste inconnu si un composant l'est. Utiliser une entrée copie un instantané : le passé ne change jamais. Import `hybrid2027.foodLibrary` : validation complète (unités, quantités, références dans le fichier ou la bibliothèque), aperçu (nouvelle, mise à jour, identique, plus ancienne, doublon probable, modifiée sur l'appareil), application atomique. Une recette de menu s'ajoute avec un identifiant stable dérivé (`menu:<planId>:<recipeId>`), sans doublon : prête pour la V1.2.4.

## 4 quater. Échanges avec le coach IA : les quatre flux (audit du 2026-12-20, GAP-NUT-001)

Constat de la validation iPhone : l'import des menus était trouvé, pas l'envoi des données alimentaires au coach. Cause principale : la carte d'accès aux analyses n'apparaissait que si des repas attendaient une estimation, et aucun repas n'avait pu être enregistré (BUG-NUT-001). Correctif `1.2.3-rc.2` : carte toujours visible (NI-21). Aucun flux n'est manquant ; aucun nouveau contrat.

| Flux | Statut | Où dans l'app | Contrat | Données | Tests |
|---|---|---|---|---|---|
| 1. Import de la programmation nutritionnelle | Livré (V1.2.0) | Coaching › Nutrition › « IMPORTER MON MENU DE LA SEMAINE » ; Nutrition › icône d'import de l'en-tête ; Journal sans menu › « Importer un menu » | `hybrid2027.nutritionPlan` 1.0 | Objectifs, journées, repas, portions (moi, foyer, restants), recettes | `e2e-v120` (24 tests), `test-nutrition`, `verify-formats`, `e2e-persistance` P2 |
| 2. Export des repas à analyser | Livré (V1.2.2) | Nutrition › Journal › carte « Analyses des repas avec mon coach IA » › cocher › « Préparer la demande » › Copier / Télécharger + « Partager les photos » ; aussi depuis la fiche d'un repas « À analyser » | `hybrid2027.foodAnalysisRequest` 1.0 | Repas sans valeurs ou à préciser : date, catégorie, nom, description, quantités, valeurs partielles, précisions, noms des photos (photos jointes à part) | `e2e-v122` (K1-K18) |
| 3. Import des résultats d'analyse | Livré (V1.2.2) | Même écran, section « Importer la réponse du coach » (coller ou fichier) | `hybrid2027.foodAnalysisResult` 1.0 | Valeurs estimées, hypothèses, incertitude, questions ; aperçu, obsolètes, doublons | `e2e-v122`, `test-nutrition` |
| 4. Nutrition dans le bilan hebdomadaire consolidé | Livré (V1.2.1, enrichi en V1.2.2) | Coaching › bilan de la semaine (provisoire en cours de semaine, définitif le dimanche) › export JSON ou Markdown, case « Nutrition (objectifs, repas prévus et consommés) » **cochée par défaut** | `hybrid2027.weeklyReport` 1.8, section `nutrition` (§ 14) | Par jour : objectifs, entraînement prévu, repas prévus et consommés (conforme, modifié, remplacé, pas mangé, ajouts, spontanés), valeurs inconnues conservées (jamais 0), couverture, analyses en attente ; dans le même bilan que les séances, la récupération et la Readiness | `e2e-v121`, `e2e-v122`, `verify-formats` |

**Orientation proposée par ChatGPT** (export ponctuel depuis Nutrition ; nutrition intégrée au bilan consolidé de Coaching, sans rapport hebdomadaire indépendant ; prévu ≠ consommé ; inconnu conservé ; analyse croisée) : **déjà conforme** à l'implémentation et aux décisions (NUT, NI-01 à NI-20). L'analyse croisée est faite par le coach à partir du bilan unique ; l'app n'ajoute pas d'indicateurs croisés nutrition-entraînement (hors périmètre, à proposer avec une analyse d'impacts si souhaité).

**Limites** : la section `nutrition` n'apparaît dans le bilan que si la semaine contient un menu ou un repas noté ; l'export des analyses ne contient que les repas sans valeurs ou « À préciser » (un repas déjà chiffré n'est pas renvoyé) ; l'aperçu Claude ne permet ni téléchargement ni partage de photos (utiliser Copier, ou l'app installée).

## 4 quinquies. Échanges nutritionnels : audit complémentaire (2026-12-20, `1.2.3-rc.3`)

Demandé après la publication de la V1.1.6 : chaque échange prévu doit respecter son contrat, ne demander **aucun calcul manuel des macros** et rester accessible sur l'iPhone **même sans programme d'entraînement actif**. Vérifié dans l'application (Chromium et WebKit, `e2e-echanges.mjs`, application neuve sans programme) :

| Échange | Contrat | Sans programme | Macros |
|---|---|---|---|
| Import des menus et des recettes | `nutritionPlan` 1.0 (recettes comprises) | ✅ Nutrition › « Importer mon menu (JSON) » ou icône d'import de l'en-tête ; Coaching › carte Nutrition | Valeurs fournies par le coach |
| Import d'aliments et de recettes dans la bibliothèque | `foodLibrary` 1.0 | ✅ Nutrition › icône livre › Importer | Valeurs fournies par le coach ; portions mises à l'échelle par l'app |
| Export des repas en attente d'analyse | `foodAnalysisRequest` 1.0 | ✅ Nutrition › Journal › « Analyses des repas avec mon coach IA » | Aucune valeur demandée : description, quantités, photos |
| Import des résultats d'analyse | `foodAnalysisResult` 1.0 | ✅ même écran | Valeurs du coach appliquées et totalisées par l'app |
| Export du journal alimentaire de la semaine | `weeklyReport` **1.9**, section `nutrition` | ✅ depuis `1.2.3-rc.4` : Coaching › bilan de la semaine civile, ou Nutrition › Journal › « Envoyer ma semaine au coach IA » (avant : ❌, bilan seulement avec un programme) | Totaux calculés par l'app ; inconnu ≠ 0 |

**Manque constaté** : sans programme, aucun export hebdomadaire du journal. Le contrat `weeklyReport` exige `program`, `week` et `summary` (séances) ; il n'y a pas d'autre contrat d'export du journal, et l'orientation validée exclut un rapport nutritionnel indépendant (§ 4 quater). Le combler change un contrat : **proposition P-NI-22**, analyse d'impacts dans `DECISIONS-FONCTIONNELLES.md` § 3 quater. Rien n'est développé avant sa validation. **Mise à jour du 2026-12-20 :** option A validée (DEC-01), livrée en `1.2.3-rc.4` (bilan 1.9, `SPECIFICATION-FORMATS.md` § 14 bis).

Raccourci depuis Nutrition ajouté en `1.2.3-rc.4` (« Envoyer ma semaine au coach IA »), avec ou sans programme.

## 4 sexies. Organisation familiale (V1.2.4, `1.2.4-rc.1`, base v9 inchangée)

- **Logique** : `src/logic/family.ts` (recette d'un repas, du menu ou de la bibliothèque ; portions servies, réservées, préparées ; restants ; incohérences ; remplacement) et `src/logic/grocery.ts` (besoins du menu, consolidation, rayons, arrondis, liste enregistrée, actualisation). Écrans : `src/screens/NutritionFamily.tsx`.
- **Données** (champs facultatifs, aucune migration) : `nutritionMeals.preparedServings` (rendement choisi), `nutritionMeals.libraryRecipe` (`{ entryId, version }`, recette de la bibliothèque, référencée sans copie), `nutritionPlans.grocery` (liste enregistrée : lignes, cases cochées, empreinte des besoins, repas à compléter). Les champs du menu importé (`household.servingsServed`, `portions`, `leftoverServings`, `leftoverFor`, `leftoverFrom`) sont lus tels quels ; leurs modifications vivent dans la copie de travail `nutritionMeals`.
- **Règles** : choix OF-01 à OF-13 (`DECISIONS-FONCTIONNELLES.md` § 3 sexies). Ma portion et mes valeurs ne dépendent jamais des portions familiales ; un repas « restants » n'ajoute rien à l'épicerie ; quantité inconnue ≠ 0 ; unités incompatibles jamais additionnées.
- **Contrats** : `nutritionPlan` 1.0, `foodLibrary` 1.0, `weeklyReport` 1.9 et sauvegarde 1.4 inchangés. Un futur `nutritionPlan` 1.1 pourrait ajouter un rayon (`category`) aux ingrédients et la congélation aux recettes : proposition, non développée.

## 4 septies. « J'ai faim » (V1.2.5, `1.2.5-rc.1`, base v9 inchangée)

- **Calcul** : `src/logic/hungry.ts`. `suggest()` est une fonction pure et déterministe (heure, repas prévus, bibliothèque, déjà noté aujourd'hui) ; `hungryNow()` lui fournit l'état de l'app. Règles : JF-01 à JF-07.
- **Écran** : `src/screens/NutritionHungry.tsx` (`HungryPill`, `HungrySheet`), ouvert depuis Aujourd'hui et le Journal ; pastilles `RecipeTile`.
- **Enregistrement** : aucun chemin nouveau. Repas prévu → confirmation du repas ; entrée de bibliothèque → `logFromLibrary` (instantané).
- **Données** : lecture seule ; aucun magasin, champ, contrat ni migration.

## 4 octies. Hydratation et suppléments (V1.2.6, `1.2.6-rc.1`, base v10)

- **Logique** : `src/logic/intake.ts`. Écritures en file (touchers rapides sans perte ni doublon), identifiant fixé avant l'écriture pour qu'une reprise n'ajoute rien en double.
- **Écran** : `src/screens/DailyIntake.tsx` (`HydrationCard`, `SupplementsCard`, réglages), le même dans Aujourd'hui et le Journal ; aucune copie de données.
- **Bilan** : `src/logic/intakeReport.ts`, appelé par `export.ts`.
- **Nouvelle journée** : `useToday()` (`src/ui/kit.tsx`) suit la date locale quand l'app reste ouverte ; une écriture prend toujours la date réelle du moment.

## 4 nonies. Retrait de la composition corporelle (V1.2.7, `1.2.7-rc.1`)

- **Nutrition** n'a plus que deux espaces, Journal et Menus. Le suivi du poids est dans Wellness : `src/logic/weight.ts` (règles, rappel, bilan) et `src/screens/Weight.tsx` (carte du dimanche, écran Poids, données historiques).
- Même store `bodycomp`, aucun lien avec la Readiness, le journal ou les objectifs nutritionnels.

## 4 decies. Croisement par jour (V1.2.8, `1.2.8-rc.2`)

- `src/logic/crossReport.ts` calcule l'état nutritionnel d'une journée, le type de jour (`dayType` : entraînement, repos prévu, indéterminé) et les tableaux du rapport. Il lit le journal existant (`dayJournal`, `logTotals`), les séances et les versions du programme et n'écrit rien.
- `src/logic/export.ts` l'ajoute aux lignes de `crossAnalysis.daily`. Aucun store, aucun écran.

## 4 undecies. Meal Prep (V1.2.11, `1.2.11-rc.1`, base v11)

- Quatrième notion, à côté du menu importé, des repas planifiés et du journal : la **préparation** (`mealPreps`). Elle référence des repas et une recette ; elle n'écrit dans aucune des trois autres.
- `src/logic/mealPrep.ts` : lecture et validation du contrat, fusion à l'import, comparaison avec le menu, actions. `src/logic/importNutrition.ts` écrit menu et préparations dans **la même transaction**.
- `src/screens/MealPrep.tsx` : Planification, fiche, ajout manuel, carte d'Aujourd'hui.
- L'épicerie reste calculée depuis les repas : aucun double compte possible.

## 5. Versionnement et historique

| Situation | Comportement |
|---|---|
| Réimport identique (même `plan.id`, même empreinte de contenu normalisé) | « Déjà importé à l'identique », aucune écriture. |
| Même `plan.id`, contenu différent | Nouvelle version (`importSeq` + 1). L'ancienne reçoit `supersededBy` et reste consultable, avec ses modifications. |
| Autre menu sur des jours communs | Conflit présenté ; choix explicite : « le nouveau s'applique » (l'ancien cède ces jours) ou « garder l'ancien » (le nouveau cède ces jours). Les jours cédés sont notés dans `yields` et rendus si le menu prioritaire est supprimé. |
| Modification d'un repas prévu | Copie de travail seulement ; le contenu importé reste intact ; `revision` + 1 et entrée dans `changes`. |
| Repas documenté (V1.2.1+) | `isLocked()` : plus aucune modification rétroactive. |

`revision` et l'identifiant stable du repas (`PlannedMealRecord.id`) préparent la V1.2.2 : une analyse renvoyée par l'IA devra citer `mealId` et `mealRevision`. Une analyse portant sur une révision antérieure sera signalée, jamais appliquée en silence.

## 6. Contrats futurs (définis, non implémentés)

| Contrat | Sens | Relations prévues |
|---|---|---|
| `hybrid2027.nutritionPlan` **1.0** | coach → app | Livré (`schemas/nutrition-plan.schema.json`). |
| `hybrid2027.nutritionAdjustment` | coach → app | `planId` + `basedOnImportSeq` ; remplace des journées ou des repas par `id` (comme `adjustment` pour l'entraînement). Ne touche jamais un repas documenté. |
| `hybrid2027.foodAnalysisRequest` **1.0** | app → coach | **Livré en 1.2.2** (`schemas/food-analysis-request.schema.json`, `SPECIFICATION-FORMATS.md` § 15). |
| `hybrid2027.foodAnalysisResult` **1.0** | coach → app | **Livré en 1.2.2** (`schemas/food-analysis-result.schema.json`). |
| `hybrid2027.foodLibrary` **1.0** | coach → app | **Livré en 1.2.3** (`schemas/food-library.schema.json`, § 16). |
| `hybrid2027.weeklyReport` | app → coach | **Inchangé (1.6)**. Une section `nutrition` facultative (bilan 1.7) viendra avec le journal (1.2.1), en distinguant prévu, documenté et inconnu. |
| `hybrid2027.backup` | sauvegarde | **1.1** : sections `nutritionPlans`, `nutritionMeals`. 1.0 toujours acceptée. |

## 7. Intégrations futures (V1.3.x) — connecteurs

Architecture prévue : des **adaptateurs** qui transforment un fichier ou une source en mesures normalisées, puis un **importeur commun** (dédoublonnage, aperçu, confirmation), comme pour le CSV RENPHO actuel.

Mesure normalisée :

```
{ id, externalId?, source: 'apple_health' | 'renpho' | 'csv' | 'manual' | …, type: 'weight' | 'body_fat_pct' | 'hrv' | 'resting_hr' | 'steps' | 'active_kcal' | …,
  value, unit, measuredAt, importedAt, precision?: number, estimated: boolean,
  dedupKey: hash(source, type, measuredAt arrondi, value) , meta? }
```

Contraintes documentées :
- **Apple Health** : une application web n'y a **pas** accès (ni HealthKit, ni Apple Watch). Options : export XML de l'app Santé (volumineux, import manuel), un raccourci iOS qui exporte des mesures choisies en JSON ou CSV, ou une app native compagnon (hors local-first strict).
- **Renpho** : pas d'API publique officielle connue. L'option fiable reste l'export CSV, déjà géré, ou le passage par Apple Health. *(Note du 2026-12-19 : tout nouveau format CSV est reporté à la V1.3.x ; seul l’import CSV de composition corporelle existant reste.)*
- **Permissions** : l'utilisatrice choisit les types importés. Rien n'est automatique ni en arrière-plan, et rien ne part vers un service.
- **Doublons** : `dedupKey` + fenêtre de tolérance. En cas de doute, la mesure existante prime ; le conflit est présenté, jamais fusionné en silence.

## 8. Décisions techniques

| N° | Décision | Justification |
|---|---|---|
| D-N1 | Pas de 6ᵉ onglet ; espace Nutrition ouvert depuis Aujourd'hui et Coaching | § 3. **Remplacée en V1.2.1 par NAV-01** (onglet Nutrition). |
| D-N2 | 2 stores seulement (`nutritionPlans`, `nutritionMeals`) ; recettes et objectifs dans le contenu du plan | Pas de store inutile ; les recettes sont figées avec le menu qui les apporte. La banque (1.2.3) aura son store. |
| D-N3 | Contenu importé immuable + copies de travail | Historique fidèle (§ 15 du cahier des charges), retour possible au menu d'origine. |
| D-N4 | Empreinte du contenu **normalisé** pour reconnaître un doublon | Un même menu réindenté ou avec des clés dans un autre ordre n'est pas un nouveau menu. |
| D-N5 | Chevauchement : choix explicite, réversible (`yields`) | Rien n'est écrasé ; supprimer un menu rend les jours. |
| D-N6 | Catégories Québec : Déjeuner = breakfast, Dîner = lunch, Souper = dinner | Vocabulaire de l'utilisatrice ; codes anglais stables dans le JSON. Alias français acceptés. |
| D-N7 | « Prochain repas » seulement si une heure est indiquée | Pas de supposition sur l'horaire. |
| D-N8 | Sauvegarde 1.1 (mineure) | Une RC4 sait relire une sauvegarde 1.1, mais ignorerait les sections Nutrition : il faut restaurer avec la 1.2.0 ou plus récente. |
| D-N9 | Version `1.2.0-rc.1` plutôt que `1.2.0` | Validation sur iPhone et WebKit encore à faire ; la stable 1.1.5 n'est pas publiée non plus. |
| D-N10 | Menu de démonstration = l'exemple publié, recalé sur la semaine en cours, chargé depuis l'espace Nutrition seulement | Un seul jeu fictif à maintenir ; la démo Entraînement existante n'est pas modifiée ; suppression avec « Supprimer les données de démonstration ». |
