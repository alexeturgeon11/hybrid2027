# Modèle de données — V1.1 Training & Wellness (RC1)

Toutes les données sont stockées **localement**, dans la base IndexedDB `hybrid2027` du navigateur (version 5). Aucune donnée ne quitte l'appareil sans action explicite : sauvegarde ou export d'un bilan. Le code est dans `src/types.ts` (types) et `src/db.ts` (stores).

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
| `bodycomp` (`id`) | `BodyCompEntry` | 1.0 | Composition corporelle (estimations par impédancemétrie) |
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
| `kv` (`key`) | — | 1.0 | `settings` : réglages, règles des signaux de vigilance, favoris, préférences d'affichage |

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

## Connexion à la base (correctif BUG-NUT-001, `1.1.6-rc.1`, même code que la branche Nutrition `1.2.3-rc.2`)

Toutes les écritures passent par `src/db.ts` (`write`, `put`, `del`, `saveSettings`, `replaceAll`), en une transaction atomique.
- **Avant** : une seule connexion IndexedDB, ouverte au démarrage et gardée en mémoire, sans gestion de `close` ni de `versionchange`. Quand le navigateur la fermait (iOS : app en arrière-plan, sélecteur de photos ou appareil photo, visionneuse Claude ; autre page qui met la base à niveau), **chaque** écriture suivante échouait avec « The database connection is closing », jusqu'au rechargement de l'app. L'état affiché n'était pas modifié (l'écriture est confirmée avant la mise à jour de l'écran), mais rien n'était enregistré.
- **Maintenant** : la connexion est surveillée (`onclose`, `onversionchange` : on la libère pour laisser une autre page mettre la base à niveau), vérifiée au retour au premier plan (`visibilitychange`, `pageshow`) et **rouverte à la demande**. Une transaction refusée ou annulée pour cause de connexion fermée est **rejouée** (2 reprises au plus) : elle n'a rien écrit, et les opérations sont idempotentes (écriture ou suppression par clé, vidage puis écriture). Une erreur de données (quota, clé invalide) n'est pas rejouée.
- Ouverture bloquée par une ancienne page : attente de 10 s avant d'abandonner (avant : abandon immédiat, l'app passait en mode mémoire). Page plus ancienne que la base (`VersionError`) : message « rechargez l'application ».
- En cas d'échec définitif : message « Enregistrement impossible… Rien n'a été modifié ; vos saisies restent à l'écran », la fenêtre de saisie reste ouverte et l'on peut réessayer, sans doublon. Les échecs non interceptés par un écran (enregistrement automatique d'un check-in, mesure) sont aussi affichés (`main.tsx`). `saveSettings` ne modifie plus l'état avant la confirmation de l'écriture.
- **Annulation complète (BUG-IMPORT-001, `1.1.7-rc.1`)** : quand la base refuse un enregistrement (identifiant invalide), `txOnce` annule explicitement la transaction (`tx.abort()`). Sans cela, IndexedDB validait les vidages et écritures déjà demandés, d'où une restauration partielle. L'état affiché n'est modifié qu'après la confirmation de l'écriture.
- Aucune suppression ni réinitialisation automatique de la base ; migrations et version de base (v5) inchangées.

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

