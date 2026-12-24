# Modèle de données — base v11 (V1.2.11, candidate) ; v10 en production (1.2.10)

Toutes les données sont stockées **localement**, dans la base IndexedDB `hybrid2027` du navigateur (version 11 depuis la V1.2.11 : préparations `mealPreps` ; version 10 depuis la V1.2.6 : eau et suppléments ; version 9 depuis la V1.2.3 : bibliothèque `foodLibrary` ; version 8 depuis la V1.2.2 : photos de repas `foodPhotos` ; version 7 depuis la V1.2.1 : journal alimentaire `nutritionLogs`). Aucune donnée ne quitte l'appareil sans action explicite : sauvegarde ou export d'un bilan. Le code est dans `src/types.ts` (types) et `src/db.ts` (stores).

Conventions :
- dates locales `AAAA-MM-JJ` ; horodatages ISO 8601 ;
- identifiants stables, jamais réutilisés ;
- `null` ou champ absent = non renseigné ; `0` = valeur réellement nulle ;
- `isDemo: true` = donnée de démonstration, supprimable sans toucher aux données personnelles.

## Stores

| Store (clé) | Type | Depuis | Contenu |
|---|---|---|---|
| `programs` (`id`) | `ProgramRecord` | 1.0 | Programme : nom, version active |
| `versions` (`id`) | `ProgramVersion` | 1.0 | Versions immuables d'un programme : contenu complet, source, journal des changements |
| `logs` (`id`) | `SessionLog` | 1.0 | Séance réalisée : copie figée de la séance prévue, séries, check-in avant séance, bilan après séance. RC4 : aussi les **entraînements supplémentaires** (`kind: 'extra'`), voir plus bas |
| `recovery` (`date`) | `RecoveryEntry` | 1.0 | Journée Wellness (une par date) : check-ins du matin et du soir, cycle, anciens champs v1.0 |
| `bodycomp` (`id`) | `BodyCompEntry` | 1.0 | Pesées hebdomadaires (`weekly: true`, `weightKg` seul, `id` = `weigh:<date>`, depuis la 1.2.7) et données historiques (sans `weekly` : composition corporelle, saisie manuelle ou CSV). Toujours en kg ; les livres ne servent qu'à l'affichage |
| `references` (`id`) | `ReferenceEntry` | 1.0 | Tests, compétitions, références de santé (champ `sensitive`) |
| `reviews` (`id`) | `WeeklyReviewRecord` | 1.0 | Revue hebdomadaire : questions, réponses, contraintes |
| `recoveryDefs` (`id`) | `RecoveryActivityDef` | 1.1.1 | Activités de récupération personnalisées ; les activités intégrées sont dans le code |
| `recoveryLogs` (`id`) | `RecoveryActivityLog` | 1.1.1 | Occurrence d'une activité de récupération. `appointmentId` → consultation liée |
| `symptomEpisodes` (`id`) | `SymptomEpisode` | 1.1.2 | Épisode : région, type, statut, période |
| `symptomObservations` (`id`) | `SymptomObservation` | 1.1.2 | Observation datée d'un épisode : intensité 0-10, moment |
| `careVisits` (`id`) | `CareVisit` | 1.1.3 | Consultation professionnelle, réalisée ou à venir. `recoveryLogId` → activité liée |
| `rehabPrescriptions` (`id`) | `RehabPrescription` | 1.1.3 | Prescription : fréquence, statut, `statusHistory` (RC1) |
| `rehabVersions` (`id` = `<prescription>@v<n>`) | `RehabVersion` | 1.1.3 | Paramètres applicables à partir de `effectiveFrom` |
| `rehabCompletions` (`id`) | `RehabCompletion` | 1.1.3 | Réalisation : statut, paramètres prescrits figés (`prescribed`), valeurs réelles |
| `restrictions` (`id`) | `TrainingRestriction` | 1.1.3 | Restriction : types d'activité, mots-clés, adaptations, historique des changements |
| `readiness` (`date`) | `ReadinessSnapshot` | 1.1.4 | Score Readiness conservé avec la version de son algorithme |
| `nutritionPlans` (`id` = `<plan.id>#<n>`) | `NutritionPlanRecord` | 1.2.0 | Menu importé : contenu original immuable (journées, repas, recettes, objectifs, foyer), empreinte, version, jours cédés (`yields`), remplacement (`supersededBy`) |
| `nutritionMeals` (`id` = `<planRecord>:<meal.id>`) | `PlannedMealRecord` | 1.2.0 | Repas **prévu** (copie de travail) : date, catégorie, portion personnelle, valeurs figées, portions familiales, restants, historique des modifications ; statut toujours `planned` |
| `nutritionLogs` (`id` = `eat:<repas prévu>`, ou identifiant unique `eat…` hors menu) | `MealConsumptionRecord` | 1.2.1 | Consommation **réelle** (journal) : statut (mangé comme prévu, modifié, remplacé, pas mangé, hors menu), portion mangée, valeurs propres ou ajouts, « à analyser », **instantané figé** du repas prévu (`planned`), révision et historique. Jamais modifiée par un changement de menu. Depuis la 1.2.2 : `quantities` (texte), `photoIds`, `analysis` (statut `to_analyze`, `awaiting`, `analyzed`, `needs_info` ; demande, révision demandée, précisions, résultat appliqué avec hypothèses, incertitude, questions et provenance, `resultId` déjà appliqués). Depuis la 1.2.3 : `library` (instantané figé de l'entrée de bibliothèque utilisée : id, version, quantité, unité, valeurs de référence) et `reusedFrom` (repas récent repris) ; `extras[].libraryRef` |
| `foodPhotos` (`id`) | `FoodPhotoRecord` | 1.2.2 | Photo d'un repas ou d'une étiquette, **réduite** (≤ 1280 px, JPEG) et stockée en data URL : `logId`, `kind` (`meal`, `label`), `ref` (nom de fichier cité dans une demande d'analyse), dimensions, taille. Jamais envoyée automatiquement ; supprimée avec son repas |
| `foodLibrary` (`id` stable) | `FoodLibraryEntry` | 1.2.3 | Bibliothèque personnelle : `type` (aliment, produit, recette, repas habituel), nom, marque, catégorie, `reference` (quantité et unité des valeurs), `portions`, `values` (+ provenance), `precision`, `recipe` (modèle des recettes de menu + portion perso, congélation, restants, variantes), `components` (repas habituel), favori, **archivage**, `version`, `importedVersion`, `localEdit`, `origin`, `sourceRef`, historique. Jamais supprimée par l'app |
| `hydrationLogs` (`id`) | `HydrationLog` | 1.2.6 | Un ajout d'eau : `date` locale, `seq` (ordre dans la journée), `ml` (entier, 0 = zéro réel), `at` (heure, seulement le jour même) |
| `supplements` (`id` stable) | `SupplementDef` | 1.2.6 | Routine : `name`, `quantity` et `unit` facultatifs, `order`, `archived`. Jamais supprimé par l'app |
| `supplementLogs` (`supp:<date>:<id>`) | `SupplementLog` | 1.2.6 | Prise confirmée : copie de `name`, `quantity`, `unit` au moment de la confirmation (`null` = non précisé) |
| `mealPreps` (`prep:<menu>:<tâche>`, ou identifiant propre si manuelle) | `MealPrepRecord` | 1.2.11 | Préparation culinaire : `origin` (menu ou manuelle), `date`, nom, `quantity`, `unit`, durée, bloc, recette, repas liés avec une copie de leur état (`links`, pour détecter un changement), `done`, `edited`, `removed`, historique `changes`. N'écrit jamais dans les repas, le journal ni l'épicerie |
| `kv` (`key`) | — | 1.0 | `settings` : réglages (dont les trois quantités d'eau rapides, `hydration`, et le dimanche dont le rappel de pesée est ignoré, `weighIn.ignoredOn`), règles des signaux de vigilance, favoris, préférences d'affichage |

## Relations

```
ProgramRecord 1─n ProgramVersion ; SessionLog → (programId, sessionId, programVersion) + copie figée plannedSnapshot
RecoveryActivityLog.appointmentId ⇄ CareVisit.recoveryLogId      (une consultation réalisée = une seule activité)
SymptomObservation.episodeId → SymptomEpisode ; SymptomEpisode.regionId → référentiel hybrid2027.bodyRegions.v1 (68 régions)
CareVisit.episodeIds / regionIds ; RehabPrescription.visitId / episodeIds / regionIds ; TrainingRestriction.visitId / episodeIds / regionIds
RehabVersion.prescriptionId → RehabPrescription ; RehabCompletion.prescriptionId + versionId (version en vigueur à la date)
ReadinessSnapshot.date ↔ données du jour (calculé, jamais saisi)
```

Les liens vont toujours **de la donnée dérivée vers la source**. Une suppression ne se propage jamais silencieusement. Supprimer une consultation retire l'activité qu'elle a créée et détache ses prescriptions et restrictions ; supprimer une activité liée détache la consultation.

## Connexion à la base (correctif BUG-NUT-001, `1.2.3-rc.2` ; même code publié en production en `1.1.6`)

Toutes les écritures passent par `src/db.ts` (`write`, `put`, `del`, `saveSettings`, `replaceAll`), en une transaction atomique.
- **Avant** : une seule connexion IndexedDB, ouverte au démarrage et gardée en mémoire, sans gestion de `close` ni de `versionchange`. Quand le navigateur la fermait (iOS : app en arrière-plan, sélecteur de photos ou appareil photo, visionneuse Claude ; autre page qui met la base à niveau), **chaque** écriture suivante échouait avec « The database connection is closing », jusqu'au rechargement de l'app. L'état affiché n'était pas modifié (l'écriture est confirmée avant la mise à jour de l'écran), mais rien n'était enregistré.
- **Maintenant** : la connexion est surveillée (`onclose`, `onversionchange` : on la libère pour laisser une autre page mettre la base à niveau), vérifiée au retour au premier plan (`visibilitychange`, `pageshow`) et **rouverte à la demande**. Une transaction refusée ou annulée pour cause de connexion fermée est **rejouée** (2 reprises au plus) : elle n'a rien écrit, et les opérations sont idempotentes (écriture ou suppression par clé, vidage puis écriture). Une erreur de données (quota, clé invalide) n'est pas rejouée.
- Ouverture bloquée par une ancienne page : attente de 10 s avant d'abandonner (avant : abandon immédiat, l'app passait en mode mémoire). Page plus ancienne que la base (`VersionError`) : message « rechargez l'application ».
- En cas d'échec définitif : message « Enregistrement impossible… Rien n'a été modifié ; vos saisies restent à l'écran », la fenêtre de saisie reste ouverte et l'on peut réessayer, sans doublon. Les échecs non interceptés par un écran (enregistrement automatique d'un check-in, mesure) sont aussi affichés (`main.tsx`). `saveSettings` ne modifie plus l'état avant la confirmation de l'écriture.
- **Annulation complète (BUG-IMPORT-001, `1.1.7-rc.1`)** : quand la base refuse un enregistrement (identifiant invalide), `txOnce` annule explicitement la transaction (`tx.abort()`). Sans cela, IndexedDB validait les vidages et écritures déjà demandés, d'où une restauration partielle. L'état affiché n'est modifié qu'après la confirmation de l'écriture.
- Aucune suppression ni réinitialisation automatique de la base ; le correctif n'a changé ni les migrations ni la version de base (v9 à ce moment).

## Données sensibles

- **Cycle** : `cycleDay`, `periodStart`, `flow`, `cyclePhase`, `pmsSymptoms`, `cycleOtherSymptoms`. Exportés uniquement si « Cycle menstruel » est coché.
- **Consultations** : textes de `CareVisit` (`reason`, `observations`, `treatments`, `recommendations`, `notes`) et `proName`. Exportés uniquement si « Données médicales sensibles » est coché.
- **Références** marquées `sensitive`.

## Champs historiques conservés

Ces champs restent en base et dans les sauvegardes, même s'ils ne sont plus affichés comme avant :
- `SessionLog.stopwatch` : chronomètre retiré en v1.1.
- `RecoveryEntry` : `mentalEnergy`, `muscleRecovery`, `appetite`, `pains` (douleurs localisées en texte, convertibles en épisodes), `unusualSymptoms`.
- `SymptomEpisode` : `appointmentIds`, `restrictionIds` (réservés).

Les indicateurs secondaires restent visibles dans Wellness › Tendances › Indicateurs › « Autres indicateurs ».

## Calculs (jamais stockés, sauf Readiness)

Un seul moteur de calcul, `src/logic/insights.ts`, sert Wellness › Tendances, Progression › Sport & Wellness et les observations automatiques. Le Readiness est calculé dans `src/logic/readiness.ts`, puis conservé par date. Le bilan hebdomadaire dans `src/logic/review.ts` et `src/logic/export.ts`. La distance de course suit la même règle partout (`review.runStats`).

## Entraînements supplémentaires (RC4, `1.1.5-rc.4`)

Ils sont stockés dans le store `logs` existant : pas de nouveau store ni de migration. Champs facultatifs ajoutés à `SessionLog` :

| Champ | Valeurs | Sens |
|---|---|---|
| `kind` | `'extra'` ou absent | Absent : séance programmée (comportement d'origine). |
| `activityType` | `crossfit`, `hyrox`, `run`, `strength`, `olympic`, `gymnastics`, `bike`, `row`, `ski`, `swim`, `walk`, `other` | Chaque type renvoie à une catégorie d'exercice existante (`ACTIVITY_TYPES` dans `types.ts`). |
| `entryMode` | `quick`, `detailed`, `duplicate` | Mode de création. |
| `duplicatedFrom` | `{ sessionId?, logId?, programId?, name }` | Source d'une copie. Informatif : l'original n'est jamais modifié. |
| `context` | `{ programId, programVersion, weekNumber }` | Programme actif à la date réelle. Sert à l'analyse, jamais à l'adhérence. |

Valeurs des champs existants pour un supplémentaire :
- `sessionId` = `extra-…`, unique ;
- `programId` = `''` ;
- `programVersion` = `0` et `weekNumber` = `0` ;
- `plannedDate` absent ;
- `date` = date réelle ;
- `plannedSnapshot` = définition saisie (sans blocs en saisie rapide) ;
- `post.durationMin` et `post.rpe` absents s'ils ne sont pas saisis.

Règles :
- un supplémentaire n'est jamais supprimé avec un programme ;
- il n'entre pas dans les séances verrouillées ;
- il n'est jamais associé automatiquement à une séance prescrite ;
- les calculs par date (Readiness, tendances, analyses croisées, progression) l'incluent ;
- l'adhérence l'exclut.


## Nutrition (V1.2.0, `1.2.0-rc.1`)

Deux stores ajoutés (base v6), aucune transformation des données existantes. Détails, entités futures et décisions : `NUTRITION-ARCHITECTURE.md`.

```
NutritionPlanRecord 1─n PlannedMealRecord (planRecordId) ; PlannedMealRecord.sourceMealId → content.days[].meals[].id
PlannedMealRecord.recipeId → content.recipes[].id (valeurs par portion COPIÉES dans recipePerServing à l'import)
NutritionPlanRecord.yields[].to → NutritionPlanRecord (menu prioritaire sur ces jours) ; supersededBy → version plus récente
```

Règles :
- un repas prévu n'est jamais une consommation (le journal réel arrive en V1.2.1) ;
- `null` = inconnu, jamais additionné comme 0 ;
- les apports personnels portent sur la portion personnelle, jamais sur la recette entière ;
- le contenu importé n'est jamais modifié ; chaque modification d'un repas prévu incrémente `revision` et s'ajoute à `changes` ;
- supprimer un menu (action explicite) supprime ses repas prévus et rend les jours que d'autres menus lui avaient cédés ;
- `isDemo` : le menu de démonstration se supprime avec les autres données fictives.

## Bilans sans programme (bilan 1.9, `1.2.3-rc.4`)

Store `reviews` inchangé (aucune migration). Un bilan de semaine civile, sans programme, a l'identifiant `calendar:<lundi>` (`programId` = '', `weekNumber` = 0) et le champ facultatif `weekStart` (lundi). Les bilans de programme gardent l'identifiant `<programId>:w<n>`. Les deux sont sauvegardés et restaurés comme avant (sauvegarde 1.4).

## Organisation familiale (V1.2.4, `1.2.4-rc.1`)

Aucune migration (base v9) ; champs **facultatifs** ajoutés aux stores existants, sauvegardés et restaurés tels quels (sauvegarde 1.4) :

| Store | Champ | Sens |
|---|---|---|
| `nutritionMeals` | `preparedServings` | Portions préparées choisies pour ce repas (rendement). Absent = portions servies + réservées. N'influence jamais `personalServings` ni les valeurs personnelles. |
| `nutritionMeals` | `libraryRecipe` | `{ entryId, version }` : recette de `foodLibrary` utilisée (ajout ou remplacement). |
| `nutritionMeals` | `changes[].kind` | Nouveaux types : `replace`, `yield`, `household`, `leftover`. |
| `nutritionPlans` | `grocery` | Liste d'épicerie du menu : `lines[]` (clé, nom, quantité en g, ml ou unités, affichage arrondi, rayon, sources, `checked`, `changed`), `incomplete[]`, `leftoverMeals`, `hash` des besoins, dates de création et d'actualisation. Une liste par menu ; pas d'inventaire. |

Une version antérieure de l'application ignore ces champs sans erreur.
