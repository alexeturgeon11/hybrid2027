# HYBRID 2027 — Spécification des formats JSON (référence pour le coach IA)

Version de référence : **bloc « Nutrition intelligente »** complété jusqu’à la **V1.2.9 stable**. Programme 1.0 et ajustement 1.0 inchangés. Bilan **1.12** (§ 14 à § 14 quinquies ; la version est un texte : 1.10 à 1.12 viennent après 1.9). Analyse alimentaire **`foodAnalysisRequest` / `foodAnalysisResult` 1.0** (§ 15). Bibliothèque **`hybrid2027.foodLibrary` 1.0** (§ 16). Menu hebdomadaire **`hybrid2027.nutritionPlan` 1.0** (§ 13) ; sauvegarde **1.5** (photos de repas, bibliothèque, eau, suppléments). Code source : `src/logic/importProgram.ts`, `src/logic/adjust.ts`, `src/logic/export.ts`, `src/logic/importNutrition.ts`.
Chaque exemple est validé à la fois par son schéma et par l'application (`npm test`, étape « Contrats JSON »).

## Contrats stables (RC1)

| Format | Sens | Version | Statut | Schéma |
|---|---|---|---|---|
| `hybrid2027.program` | Coach → application | 1.0 | stable, inchangé depuis la V1.0 | `program.schema.json` |
| `hybrid2027.adjustment` | Coach → application | 1.0 | stable, inchangé depuis la V1.0 | `adjustment.schema.json` |
| `hybrid2027.weeklyReport` | Application → coach | **1.12** | 1.6 (V1.1.5 stable) figé ; 1.7 (V1.2.1) : section facultative `nutrition` ; 1.8 (V1.2.2) : suivi des analyses ; 1.9 : avec ou sans programme ; 1.10 (V1.2.6) : hydratation et suppléments ; 1.11 (V1.2.7) : poids hebdomadaire facultatif ; **1.12 (V1.2.8)** : données croisées par jour ; les bilans 1.5 à 1.11 restent valides (§ 12, § 14 à § 14 quinquies) | `weekly-report.schema.json` (1.12) · `historique/weekly-report-1.11.schema.json`, `-1.10`, `-1.9`, `-1.8`, `-1.7`, `-1.6` et `-1.5` (figés) |
| `hybrid2027.foodAnalysisRequest` | Application → coach | **1.0** | **nouveau (V1.2.2)** : demande d'analyse d'un ou plusieurs repas (§ 15) | `food-analysis-request.schema.json` |
| `hybrid2027.foodAnalysisResult` | Coach → application | **1.0** | **nouveau (V1.2.2)** : valeurs estimées, hypothèses, incertitude, questions (§ 15) | `food-analysis-result.schema.json` |
| `hybrid2027.foodLibrary` | Coach → application | **1.0** | **nouveau (V1.2.3)** : bibliothèque personnelle (aliments, produits, recettes, repas habituels) (§ 16) | `food-library.schema.json` |
| `hybrid2027.nutritionPlan` | Coach → application | **1.0** | **nouveau (V1.2.0)** : menu hebdomadaire planifié (§ 13) | `nutrition-plan.schema.json` |
| `hybrid2027.backup` | Sauvegarde complète | **1.4** | interne ; 1.1 ajoute `nutritionPlans` et `nutritionMeals`, 1.2 ajoute `nutritionLogs` (journal), 1.3 ajoute `foodPhotos` (photos, sauf sauvegarde « sans photos »), 1.4 ajoute `foodLibrary` (bibliothèque) ; les sauvegardes de toutes les versions depuis la V1.0 se restaurent (sections absentes = vides) | — |

**Politique de version du bilan.** Un ajout facultatif et rétrocompatible incrémente la version mineure (1.6…). Un changement incompatible (champ retiré, sens d'un champ modifié) passerait à 2.0. Il serait documenté ici et proposé avant d'être appliqué, avec une période où l'ancienne version reste exportable. La RC1 n'apporte aucun changement incompatible. La RC4 passe à **1.6** par ajout seulement : le bilan 1.5 ne pouvait pas représenter un entraînement réalisé sans séance prescrite (§ 12).

Seule précision de la RC1 : `crossAnalysis.daily[].cyclePhaseSource` vaut `manual` uniquement pour une phase **choisie** par l'utilisatrice. Une phase calculée à partir d'un jour du cycle, même saisi, vaut `estimated`. Aucune phase n'est produite quand le dernier début des menstruations date de plus de la durée habituelle + 7 jours.

**Nature des données dans le bilan.**
- **Observée** : saisie par l'utilisatrice (check-ins, séries, observations).
- **Calculée** : charge, Readiness, références, résumés, statistiques. Marquée `computed`.
- **Estimée** : phase du cycle calculée. Marquée `estimated`.
- **Non renseignée** : `null`. Le zéro (`0`) est réservé aux valeurs réellement nulles.
- **Champ absent** : la source n'a pas été autorisée à l'export.

Fichiers de référence :
- `program.schema.json`, `adjustment.schema.json`, `weekly-report.schema.json` (JSON Schema 2020-12)
- `exemple-programme-1-semaine.json` : 1 semaine, 3 séances, 10 blocs, 16 exercices
- `exemple-ajustement-semaine-2.json` : ajoute la semaine 2 au programme ci-dessus
- `program-12-semaines.json` et `adjustment-semaine-2.json` : programme **explicitement fictif** de 12 semaines (`exemple-fictif-12s`) et son ajustement
- `exemple-ajustement-demo.json` : ajustement court et fictif, pour la démo de l'app (validation manuelle § 22, partie C)
- `exemple-bilan-v1.7-nutrition.json` / `.md` : bilan 1.7 réellement exporté par l'application (démo fictive + menu exemple) avec la section Nutrition : repas confirmés, modifiés, remplacés « à analyser », non mangés, hors menu, non renseignés
- `exemple-bilan-v1.6-supplementaires.json` / `.md` : bilan 1.6 réellement exporté par l'application avec trois entraînements supplémentaires (options par défaut, données fictives) ; valide avec les schémas 1.6 (figé) et 1.7
- `historique/exemple-bilan-complet-v1.5.json` / `.md` : bilan 1.5 **complet** (toutes les options cochées, données fictives) ; il reste valide avec le schéma 1.6
- `exemple-bilan-semaine-1.json` / `.md` : bilan minimal exporté après l'import des deux fichiers ci-dessus
- `exemple-menu-7-jours.json` : menu fictif de 7 jours (`hybrid2027.nutritionPlan` 1.0), recettes multiportions, repas familiaux, restants, avant/après entraînement
- `historique/` : exemples des versions 1.2 à 1.5 publiés pendant le développement, et le schéma 1.5 figé

> **Pour le coach : respecte le schéma JSON** (`program.schema.json`). Il est volontairement un peu plus strict que l'application (identifiants, noms et jour obligatoires) afin de garantir des versions futures fiables. L'application, elle, tolère davantage (voir § 6).

---

## 1. Programme — structure

```
{ "format": "hybrid2027.program", "schemaVersion": "1.0", "program": {
    id, name, startDate, goals[], generalInstructions, progressionCriteria[], deloadWeeks[], endDate,
    phases: [ { id, name, goal,
      weeks: [ { id, number, label, isDeload, notes,
        sessions: [ { id, day | date, name, type, objective, estimatedDurationMin, targetRPE,
                      warmup[], cooldown[], technicalNotes,
          blocks: [ { id, name, format, durationMin, rounds, intervalSec, restIntervalSec, timeCapMin, instructions,
            exercises: [ { id, name, category, sets, reps, load, loadText, distanceM, durationSec,
                           pace, targetHR, targetRPE, restSec, tempo, notes, alternative } ] } ] } ] } ] } ] } }
```

## 2. Champs obligatoires et facultatifs

**O** = obligatoire selon le schéma (à fournir par le coach). **App** = comportement de l'application si le champ est absent.

| Niveau | Champ | Statut | Type | App si absent |
|---|---|---|---|---|
| Enveloppe | `format` | O | `"hybrid2027.program"` | avertissement si autre valeur |
| | `schemaVersion` | O | `"1.0"` (1.x) | avertissement si la version majeure ≠ 1 |
| | `program` | O | objet | **erreur** |
| Programme | `id` | O | texte | généré + avertissement |
| | `name` | O | texte | « Programme importé » + avertissement |
| | `startDate` | O | `AAAA-MM-JJ` | déduite de la 1re séance datée, sinon **erreur** |
| | `phases` | O | tableau (≥ 1) | `weeks` directement sous `program` accepté (1 phase créée) ; sinon **erreur** |
| | `goals` | facultatif | tableau de textes | avertissement |
| | `generalInstructions` | facultatif | texte | — |
| | `progressionCriteria` | facultatif | tableau de textes (ou texte multiligne) | — |
| | `deloadWeeks` | facultatif | tableau d'entiers | déduit des semaines `isDeload: true` |
| | `endDate` | facultatif | `AAAA-MM-JJ` | calculée (dimanche de la dernière semaine) |
| Phase | `id`, `name`, `weeks` | O | | id/nom générés |
| | `goal` | facultatif | texte | — |
| Semaine | `id`, `number`, `sessions` | O | `number` entier ≥ 1 | numéro séquentiel ; id `w{n}` |
| | `label`, `isDeload`, `notes` | facultatif | texte / booléen / texte | — |
| Séance | `id`, `name`, `blocks` | O | | id/nom générés + avertissement |
| | `day` **ou** `date` | O (l'un des deux) | 1–7 ou `AAAA-MM-JJ` | jour attribué selon l'ordre (1, 2, 4, 5, 6, 3, 7) + avertissement |
| | `targetRPE` | recommandé | nombre | avertissement « RPE cible manquant » |
| | `type`, `objective`, `estimatedDurationMin`, `warmup`, `cooldown`, `technicalNotes` | facultatif | | — |
| Bloc | `id`, `name`, `format`, `exercises` | O | | id généré ; nom « Bloc » ; format `other` |
| | `durationMin`, `rounds`, `intervalSec`, `restIntervalSec`, `timeCapMin`, `instructions` | facultatif | | AMRAP sans `durationMin` ou EMOM sans `durationMin`/`rounds` → avertissement |
| Exercice | `id`, `name` | O | | id généré ; « Exercice sans nom » |
| | `category` | recommandé | voir § 4 | **devinée d'après le nom** |
| | `sets` | recommandé | entier 1–50 **ou** tableau de séries | 1 série |
| | tous les autres champs | facultatif | voir § 5 | — |
| Série (si `sets` est un tableau) | `id` | recommandé | texte | `{idExercice}-s{n}` |
| | `reps`, `load`, `loadText`, `distanceM`, `durationSec`, `pace`, `targetHR`, `targetRPE`, `restSec` | facultatif | | héritent des valeurs de l'exercice |

**Erreurs bloquantes** (import refusé) : JSON illisible ; pas d'objet programme ; aucune phase ni semaine ; aucune séance ; pas de date de début déductible ; **identifiant en double** ; numéro de semaine en double.

## 3. Valeurs autorisées — types d'entraînement (`block.format`)

| Valeur | Libellé affiché | Minuteur intégré / champs utiles |
|---|---|---|
| `strength` | Strength | repos automatique (`restSec`) |
| `olympic` | Olympic lifting | repos automatique |
| `gymnastics` | Gymnastics | repos automatique |
| `emom` | EMOM | minute par minute : `durationMin` (ou `rounds`) + `intervalSec` (60 par défaut) ; champ score |
| `amrap` | AMRAP | compte à rebours `durationMin` ; champ score |
| `for_time` | For Time | `timeCapMin` ; champ score |
| `rounds` | Rounds | `rounds` ; champ score |
| `intervals` | Intervalles | `intervalSec` (effort) / `restIntervalSec` (récupération) × `rounds` ; champ score |
| `zone2` | Zone 2 | chronomètre / compte à rebours |
| `tempo` | Tempo | idem |
| `continuous_run` | Course continue | idem |
| `hyrox` | HYROX | idem ; champ score |
| `mobility` | Mobilité | idem |
| `recovery` | Récupération | — |
| `warmup`, `cooldown`, `other` | Échauffement, Retour au calme, Autre | — |

Alias acceptés par l'application : `force`, `weightlifting`, `haltero`, `haltérophilie`, `gymnastique`, `fortime`, `for time`, `for-time`, `metcon` (→ for_time), `conditioning` (→ rounds), `interval`, `intervalles`, `zone 2`, `z2`, `run`, `course`, `course continue`, `mobilité`, `récupération`, `recup`. Valeur inconnue → `other` + avertissement. L'alias `type` est aussi lu à la place de `format`.

`session.type` est un **texte libre** (ex. « Endurance & Stability », « Strength & Power », « Hybrid CrossFit »).

## 4. Valeurs autorisées — catégories d'exercice (`exercise.category`)

`strength`, `olympic`, `gymnastics`, `run`, `erg`, `hyrox`, `conditioning`, `core`, `mobility`, `accessory`, `other`.

La catégorie détermine les champs proposés pendant la séance et alimente la progression :
- `strength` / `olympic` : charge + répétitions ; 1RM estimé (Epley, ≤ 12 répétitions)
- `run` : distance + durée → allure et km par semaine ; FC moyenne saisissable
- `erg` : distance + durée ; FC moyenne saisissable
- `hyrox` : charge / répétitions / distance + durée
- `gymnastics` : répétitions ; `core` / `mobility` : durée
- Les champs réellement présents dans les séries (`load`, `reps`, `distanceM`, `durationSec`) s'ajoutent toujours à ces valeurs par défaut.

Le suivi HYROX reconnaît les stations **par le nom** (en anglais) : `Sled push`, `Sled pull`, `SkiErg`, `Row`, `Farmer carry`, `Sandbag lunges`, `Wall balls`, `Burpee broad jumps`. Le préremplissage d'une séance à l'autre se fait aussi par le nom : **garder exactement le même nom** pour un même exercice (ex. toujours « Back squat »).

## 5. Formats : dates, unités, identifiants, RPE

**Dates**
- Format `AAAA-MM-JJ` (date locale, sans heure).
- `startDate` = de préférence un **lundi** ; sinon les semaines démarrent quand même au lundi de cette semaine-là (avertissement).
- Date d'une séance = lundi de la semaine `number` + (`day` − 1). `day` : 1 = lundi … 7 = dimanche. L'application accepte aussi `"lundi"`…`"dimanche"` et `"monday"`…`"sunday"`.
- Une `date` explicite sur la séance est **prioritaire** sur `day`.

**Unités**
| Champ | Unité | Notes |
|---|---|---|
| `load` | kg | nombre ; `"60"` ou `"60kg"` accepté ; tout autre texte → `loadText` |
| `loadText` | texte | « 70 % 1RM », « RPE 8 », « 2 × 24 kg », « Élastique moyen » |
| `reps` | entier ou texte | `5`, `"8-10"`, `"max"`, `"21-15-9"` |
| `distanceM` | mètres | alias `distance` |
| `durationSec` | secondes | alias `duration` ; `"5:30"` accepté |
| `restSec` | secondes | alias `rest` ; `"1:30"` accepté |
| `intervalSec`, `restIntervalSec` | secondes | |
| `durationMin`, `timeCapMin`, `estimatedDurationMin` | minutes | |
| `pace` | texte | « 5:45/km », « 6:15-6:45/km » |
| `targetHR` | texte | « Z2 », « 135-150 » (alias `hr`) |
| `tempo` | texte | « 30X1 » |

**Identifiants**
- Texte non vide, **uniques dans tout le programme, tous niveaux confondus** (phases, semaines, séances, blocs, exercices). Un doublon bloque l'import.
- **Stables** : le même élément garde le même id dans toutes les versions. Convention recommandée : `w{semaine}-{jour}` pour les séances (`w3-tue`), `w3-tue-b2` pour les blocs, `w3-tue-squat` pour les exercices, `w3-tue-squat-s1` pour les séries.
- Un id manquant est généré à partir de la position (avertissement), ce qui devient fragile si la structure change.
- Le même `program.id` réimporté crée une **nouvelle version** de ce programme.

**RPE et échelles**
- `targetRPE` (séance, exercice, série) : nombre de 1 à 10, décimales acceptées (7.5). L'application ne refuse pas une valeur hors plage, mais le schéma l'exige entre 1 et 10.
- Saisies de l'utilisatrice (dans le bilan) : RPE global réel 1–10 ; RPE d'exercice 5–10 ; check-in avant séance 1–5 ; énergie après 1–5 ; douleur 0–10 ; suivi quotidien 1–5 (stress, charge mentale et tensions : 5 = élevé).

## 6. Tolérances de l'application (au-delà du schéma)

L'importateur accepte, sans erreur : un bloc de code ```` ```json ```` collé tel quel ; les guillemets typographiques ; `program` sans enveloppe ; `sets: 4` + `reps`/`load` au niveau de l'exercice (séries identiques) ou `sets: [ … ]` (séries détaillées, qui héritent des valeurs de l'exercice) ; `warmup`/`cooldown` en texte multiligne ; une séance avec `exercises` sans `blocks` (un « Bloc principal » est créé) ; les alias `goal`→`objective`, `durationMin`→`estimatedDurationMin`, `rpe`→`targetRPE`, `notes`→`technicalNotes` (séance), `weight`→`load`.

---

## 7. Ajustement hebdomadaire (`hybrid2027.adjustment`) — `adjustment.schema.json`

| Champ | Statut | Règle dans l'application |
|---|---|---|
| `format` | O | `"hybrid2027.adjustment"` (un programme complet `"hybrid2027.program"` est aussi accepté et devient une nouvelle version) |
| `schemaVersion` | O | `"1.0"` |
| `programId` | O | avertissement s'il diffère du programme actif |
| `basedOnVersion` | recommandé | avertissement s'il diffère de la version active (`program.version` du bilan) |
| `summary` | recommandé | affiché avant la validation |
| `changes[]` | O | `{ target?, change, reason? }` — affiché dans « Raisons des modifications » ; avertissement si vide (alias `description` pour `change`) |
| `weeks[]` | O si pas de `programUpdates` | chaque semaine doit avoir `number` ≥ 1 (sinon **erreur**) |
| `programUpdates` | facultatif | `name`, `goals`, `generalInstructions`, `progressionCriteria`, `deloadWeeks` |

Comportement :
- Chaque semaine fournie **remplace entièrement** la semaine de même `number`. Si elle n'existe pas, elle est **ajoutée** à la phase `phaseId` (ou à la dernière phase).
- `id` de semaine omis → l'id existant est conservé. De même pour `label`, `notes` et `isDeload` depuis la `1.2.8-rc.3` ; pour les effacer : `null`, `""` ou `false`.
- `sessions` omis (depuis la `1.2.9-rc.1`) → les séances actuelles de la semaine sont conservées, avec un avertissement. Un tableau vide `[]` retire les séances non commencées. Le schéma demande toujours `sessions` : renvoyer la liste complète reste la règle.
- `changes[].target` (id de séance, de bloc, d'exercice ou de semaine) sert à dire si la modification est appliquée ou ignorée. Sans cible reconnue, elle est affichée dans « Autres remarques du coach ».
- Les séances déjà enregistrées (en cours, complétées, modifiées, sautées) sont **protégées** : leurs modifications sont ignorées et signalées. Pour prévoir autre chose le même jour, donner à la nouvelle séance un nouvel `id`.
- Les identifiants de séance doivent rester uniques dans tout le programme après application (sinon **erreur**).
- Rien n'est appliqué sans la confirmation de l'utilisatrice, après un comparatif (ajouts, suppressions, charges, volumes, raisons).

## 8. Bilan hebdomadaire exporté (`hybrid2027.weeklyReport`) — `weekly-report.schema.json`

Toujours présents : `format`, `schemaVersion`, `generatedAt`, `app`, `coachInstruction`, `included` (sections choisies), `program` (`id`, `name`, **`version`**, `goals`, `startDate`, `endDate`, `totalWeeks`, `generalInstructions`, `progressionCriteria`, `deloadWeeks`), `week` (`number`, `id`, `start`, `end`, `phase`, `isDeload`), `summary`, `modifications`, `constraintsNextWeek`, `nullMeans`.

Selon les cases cochées : `plannedSessions` (séances au format programme), `results` (par séance : `status`, `checkin`, `post`, `exercises[].sets[]` avec `done`/`reps`/`load`/`distanceM`/`durationSec`, `blockScores`), `recovery` (`indicator`, `averages`, `pains`, `unusualSymptoms`, `daily`), `progression`, `comparison` (semaine courante + 3 précédentes), `questions` (≤ 4, avec `answer`), `comments`, `nextWeek` (semaine suivante au format programme : **c'est elle que le coach renvoie modifiée dans `weeks[]`**), `expectedResponse` (`programId`, `basedOnVersion`, `nextWeekNumber`), `bodyComposition`, `references`.

Version **1.1** (app 1.1.0) : ajouts facultatifs, rétrocompatibles — `summary.durationKnownSessions` / `summary.finishedSessions`, `recovery.averages.enjoyment`, `results[].post.enjoyment` (1–5) et `post.painLocation`, `results[].exercises[].skipped`. `summary.totalDurationMin` ne somme que les durées réellement saisies (`null` si aucune).

Version **1.2** (app 1.1.1) : ajouts facultatifs — options `included.dailyCheckins` et `included.recoveryActivities` ; `recovery.daily[]` enrichi (`fatigueMorning`, `fatigueEvening`, `muscleFatigue` 1–5 avec 5 = très fatiguée, `wakePain` 0–10, `mood` 1–5 ; `physicalEnergy` = énergie générale du soir) ; champs du cycle (`cycleDay`, `periodStart`, `flow`, `cyclePhase` indiquée par l'utilisatrice, `pmsSymptoms`, `cycleOtherSymptoms`) seulement si `included.cycle` ; `recovery.averages` + `mood`, `fatigueMorning`, `fatigueEvening`, `muscleFatigue`, `wakePain` ; bloc `recoveryActivities` (`byActivity[]` : `activityId`, `name`, `category`, `count`, `daysCount`, `durationKnownCount`, `totalDurationMin` ; `occurrences[]` : `id`, `activityId`, `date`, `durationMin`, `temperatureC`, `intensity`, `program`, `bodyRegions`, `note`). Les notes de soins professionnels ne sont incluses qu'avec les données médicales sensibles. Exemple : `exemple-bilan-v1.2-wellness.json`.

Version **1.3** (app 1.1.2) : ajouts facultatifs, rétrocompatibles — option `included.bodyMap` (cochée par défaut) et bloc `bodyMap` ; `recoveryActivities.occurrences[].regionIds`. Exemple : `exemple-bilan-v1.3-bodymap.json` / `.md` (données fictives).

Version **1.4** (app 1.1.3) : ajouts facultatifs, rétrocompatibles — options `included.careVisits`, `included.rehab`, `included.restrictions` (cochées par défaut) et blocs `careVisits`, `rehab`, `restrictions` (voir §10) ; `recoveryActivities.occurrences[].careVisitId`. Exemple : `exemple-bilan-v1.4-soins.json` / `.md` (données fictives).

Version **1.5** (app 1.1.4) : ajouts facultatifs et rétrocompatibles. Options `included.readiness` et `included.crossData` (cochées par défaut) ; blocs `readiness`, `summaries`, `crossAnalysis` et `exclusionNotes` (voir §11). Exemple : `exemple-bilan-v1.5-insights.json` / `.md` (données fictives).

Version **1.6** (app 1.1.5) : ajouts facultatifs et rétrocompatibles pour les **entraînements supplémentaires** :
- `additionalSessions[]` ;
- `summary.additional` et `summary.totals` ;
- `comparison[].additional`.

Voir § 12. Exemple : `exemple-bilan-v1.6-supplementaires.json` / `.md` (données fictives).

Version **1.7** (app 1.2.1) : option `included.nutrition` (cochée par défaut) et bloc facultatif `nutrition` (voir § 14). Exemple : `exemple-bilan-v1.7-nutrition.json` / `.md`.

Conventions : **`null` = donnée non renseignée ; `0` = valeur réellement nulle**. `status` : `upcoming`, `in_progress`, `completed`, `modified`, `skipped`, `missed` (séance passée sans aucun enregistrement). Le cycle menstruel et les données médicales sensibles ne sont inclus que si l'utilisatrice les coche.

**Pour répondre à un bilan** : `programId` = `program.id`, `basedOnVersion` = `program.version`, `weeks[0]` = `nextWeek` ajustée en conservant ses `id`, et une entrée `changes[]` par modification.


---

## 9. Carte corporelle (`bodyMap`, bilan 1.3)

Suivi personnel déclaré par l'utilisatrice : **aucune interprétation médicale, aucune cause déduite**.

```
"bodyMap": {
  "regionsReference": "hybrid2027.bodyRegions.v1",
  "activeEpisodeIds": [...], "newEpisodeIds": [...], "resolvedEpisodeIds": [...],
  "episodes": [{
    "id", "regionId": "calf-l", "regionLabel": "Mollet gauche", "side": "left" | "right" | null,
    "type": "pain|tension|stiffness|muscle_fatigue|soreness|other",
    "status": "active|resolved|archived", "startDate", "resolvedDate" | null,
    "trigger": "training|running|specific_exercise|daily_activity|unknown|other" | null, "triggerDetail" | null,
    "note" | null, "initialIntensity" | null, "lastIntensity" | null, "lastIntensityDate" | null,
    "observationCount", "trend": "down|up|stable" | null,
    "observations": [{ "id", "date", "intensity" (0-10) | null, "moment": "wake|rest|during_training|after_training|other" | null,
                       "comment" | null, "sessionLogId" | null, "recoveryLogId" | null }]
  }]
}
```

- **Épisodes inclus** : actifs, ouverts ou résolus pendant la semaine, ou ayant une observation dans la semaine. `observations[]` = observations **datées de la semaine** ; `observationCount`, `initialIntensity`, `lastIntensity` portent sur tout l'épisode.
- **Intensité** : `null` = non renseignée (≠ 0). Une semaine sans observation n'indique ni amélioration ni stabilité.
- **`trend`** : comparaison des deux dernières intensités renseignées (`null` s'il y en a moins de deux).
- **Commentaires** (`note`, `observations[].comment`) : seulement si `included.comments`.
- **Exclusion** : si `included.bodyMap` est faux, le bloc est absent **et** aucune donnée de la carte n'apparaît ailleurs : les douleurs de la carte sont retirées de `recovery.pains`, l'indicateur de récupération est recalculé sans elles, et la question « douleur » ne cite plus de région.
- `recovery.pains[]` : une observation « Douleur » avec intensité y figure avec `source: "Carte corporelle"` et `location` = libellé de la région.
- Les douleurs saisies avant la v1.1.2 (texte libre) restent dans `recovery.pains` (`source: "Suivi quotidien"`), sauf si elles ont été converties en épisode, pour éviter un doublon.

### Référentiel des régions (`hybrid2027.bodyRegions.v1`)

Identifiants **stables**. Suffixe `-l` = gauche **anatomique**, `-r` = droite anatomique. Sur la vue de face, la droite anatomique est à gauche de l'écran.

| Région | Identifiant(s) | Vue(s) |
|---|---|---|
| **Tête et cou** | | |
| Tête | `head` | face + dos |
| Nuque | `nape` | dos |
| Cervicales | `cervical` | dos |
| Cou | `neck-l`, `neck-r` | face |
| **Haut du corps** | | |
| Épaule | `shoulder-l`, `shoulder-r` | face + dos |
| Trapèze | `trap-l`, `trap-r` | dos |
| Omoplate | `scapula-l`, `scapula-r` | dos |
| Pectoral | `pec-l`, `pec-r` | face |
| Haut du dos | `upper-back` | dos |
| Milieu du dos | `mid-back` | dos |
| Biceps | `biceps-l`, `biceps-r` | face |
| Triceps | `triceps-l`, `triceps-r` | dos |
| Coude | `elbow-l`, `elbow-r` | face + dos |
| Avant-bras | `forearm-l`, `forearm-r` | face + dos |
| Poignet | `wrist-l`, `wrist-r` | face + dos |
| Main | `hand-l`, `hand-r` | face + dos |
| **Tronc et bassin** | | |
| Abdominaux supérieurs | `abs-upper` | face |
| Abdominaux inférieurs | `abs-lower` | face |
| Oblique | `oblique-l`, `oblique-r` | face |
| Lombaires | `lumbar` | dos |
| Sacrum | `sacrum` | dos |
| Bassin | `pelvis` | face |
| Hanche | `hip-l`, `hip-r` | face |
| Aine | `groin-l`, `groin-r` | face |
| Fessier | `glute-l`, `glute-r` | dos |
| **Bas du corps** | | |
| Quadriceps | `quad-l`, `quad-r` | face |
| Adducteurs | `adductor-l`, `adductor-r` | face |
| Face externe de la cuisse | `thigh-lateral-l`, `thigh-lateral-r` | face + dos |
| Ischio-jambiers | `hamstring-l`, `hamstring-r` | dos |
| Genou | `knee-l`, `knee-r` | face + dos |
| Mollet | `calf-l`, `calf-r` | dos |
| Face interne du tibia | `shin-medial-l`, `shin-medial-r` | face |
| Face antérieure du tibia | `shin-anterior-l`, `shin-anterior-r` | face |
| Tendon d’Achille | `achilles-l`, `achilles-r` | dos |
| Cheville | `ankle-l`, `ankle-r` | face + dos |
| Talon | `heel-l`, `heel-r` | dos |
| Voûte plantaire | `arch-l`, `arch-r` | dos |
| Dessus du pied | `foot-top-l`, `foot-top-r` | face |
| Avant-pied | `forefoot-l`, `forefoot-r` | face |

---

## 10. Soins professionnels, réhabilitation et restrictions (bilan 1.4)

Ces trois blocs sont des **consignations personnelles** de l'utilisatrice. Ils ne font pas partie du contrat programme ni du contrat d'ajustement : le coach **ne renvoie jamais** de prescriptions ou de restrictions dans `weeks[]`. Les exercices de réhabilitation restent gérés dans l'application (Wellness) et ne sont jamais copiés dans le programme. Pour en tenir compte, le coach adapte la programmation sportive dans l'ajustement habituel et l'explique dans `changes[]`.

### 10.1 `careVisits` (option « Consultations professionnelles »)
- `textFieldsIncluded` : `true` seulement si « Données médicales sensibles » est coché.
- `visits[]` : consultations **réalisées** dans la semaine — `id`, `date`, `proType` (`physio`, `chiro`, `massotherapy`, `osteo`, `medicine`, `kinesiology`, `other`), `proLabel`, `status` (`done`), `regionIds[]` (référentiel §9), `episodeIds[]`, `reason`, `observations`, `treatments`, `recommendations`, `notes`, `proName` (textes et nom : `null` sans données sensibles), `nextVisitDate`, `recoveryLogId` (`null` sans l'option « Activités de récupération »), `prescriptionIds[]`, `restrictionIds[]` (vides si les options correspondantes sont décochées).
- `upcoming[]` : rendez-vous planifiés dans la semaine analysée ou les 28 jours suivants, minimal (`id`, `date`, `proType`, `proLabel`, `status: "planned"`, `regionIds`, `episodeIds`). Une consultation à venir n'est jamais comptée comme réalisée.

### 10.2 `rehab` (option « Réhabilitation »)
- `prescriptions[]` : prescriptions actives, en pause, ou concernées par la semaine — `id`, `name`, `status` (`active`, `paused`, `ended`, `archived`), `version`, `startDate`, `endDate`, `frequency` (voir ci-dessous), `frequencyLabel`, `prescribed` (`sets`, `reps`, `durationSec`, `load` en texte libre, `restSec`, `tempo`), `instructions`, `comment`, `regionIds`, `careVisitId`, `episodeIds`, `proName`, `modifiedThisWeek`, `versionsThisWeek[]` (`version`, `effectiveFrom`, `params`, `careVisitId`), `week` (`plannedOccurrences`, `weeklyTarget` pour « X fois par semaine », `done`, `partial`, `notDone`, `notRecorded`).
- `frequency.kind` : `daily` · `multi_daily` (`times`) · `weekdays` (`days`, 1 = lundi … 7 = dimanche) · `per_week` (`times`, `days` = jours proposés, modifiables, non obligatoires) · `training_days` · `rest_days` · `as_needed` (jamais une obligation, jamais compté comme prévu).
- `completions[]` : `id`, `prescriptionId`, `version`, `date`, `slot`, `status` (`done`, `partial`, `not_done`), `prescribed` (paramètres de la version en vigueur **au moment de la réalisation**), `actual` (`sets`, `reps`, `durationSec`, `load`), `comment` (`null` sans l'option « Commentaires »).
- **`notRecorded` ≠ `notDone`** : une occurrence sans saisie n'est pas un échec. Ces exercices sont exclus du volume, du 1RM et des statistiques HYROX.

### 10.3 `restrictions` (option « Restrictions »)
- `activeIds`, `newIds`, `modifiedIds`, `liftedIds` (pour la semaine analysée).
- `restrictions[]` : `id`, `description`, `status` (`active`, `lifted`, `archived`), `startDate`, `endDate` (`null` = jusqu'à levée), `liftedDate`, `activityTypes[]` (`run`, `jump`, `erg`, `hyrox`, `olympic`, `gymnastics`, `strength`, `conditioning`, `core`, `mobility`), `exerciseKeywords[]`, `adaptations`, `regionIds`, `careVisitId`, `episodeIds`, `proName`, `changesThisWeek[]` (`date`, `change`).
- `disclaimer` : la programmation n'est jamais modifiée automatiquement ; l'absence d'avertissement n'est pas une confirmation médicale.

### 10.4 Règles d'exclusion (appliquées partout, y compris résumés et références croisées)
| Option décochée | Effet |
|---|---|
| Consultations professionnelles | pas de bloc `careVisits` ; `careVisitId` = `null` dans `rehab`, `restrictions` et `recoveryActivities` ; aucun identifiant de consultation dans le fichier |
| Réhabilitation | pas de bloc `rehab` ; `prescriptionIds` vides dans `careVisits` |
| Restrictions | pas de bloc `restrictions` ; `restrictionIds` vides dans `careVisits` |
| Carte corporelle | `episodeIds` vides dans les trois blocs |
| Données médicales sensibles | textes des consultations et noms des professionnels à `null` (descriptions et adaptations des restrictions restent incluses, car elles servent à adapter l'entraînement) |
| Commentaires | commentaires des réalisations à `null` |

---

## 11. Readiness, résumés et données croisées (bilan 1.5)

Méthode complète : `docs/READINESS.md`. Chaque valeur porte sa nature : `observed` (saisie), `computed` (calculée par l'application) ou `estimated` (phase du cycle estimée par le calendrier).

### 11.1 `readiness` (options « Readiness… » ET « Check-ins quotidiens »)
- `algorithmVersion` : version actuelle de l'algorithme (`readiness-1.1` depuis l'application 1.1.5-rc.3 ; `readiness-1.0` pour les scores plus anciens, conservés tels quels). Le changement de version ne modifie pas le contrat : chaque jour porte sa propre version.
- `method` : dimensions et poids, couverture minimale, catégories.
- `days[]` : un élément par jour de la semaine, jusqu'à aujourd'hui.
  - Champs : `date`, `algorithmVersion` (version **qui a produit ce score** ; peut différer de la version actuelle pour un score ancien conservé), `score` (0-100 ou `null` = non calculable), `category` (`good`, `moderate`, `recover`, `low`, `na`), `confidence` (`high`, `medium`, `low`, `none`), `coverage` (%), `recomputedWithoutBodyMap`, `signals` (règles de vigilance ; vides sans l'option « Indicateurs de récupération »).
  - `components[]` : `id`, `weight`, `subScore` (`null` = dimension indisponible, jamais 0) et `inputs[]` (`key`, `value`, `date`, `nature`).
- `references` : `hrv`, `restingHR`, `sleepHours`.
  - Champs : `baseline` (moyenne des 28 jours précédents, `null` si moins de 7 mesures), `baselineObservations`, `baselineWindow`, `trend7`, `trend7Observations`, `valueOnDate`, `status` (`available`, `building`, `none`).
- Les activités de récupération, la phase du cycle et les restrictions n'entrent pas dans le score. Les restrictions restent dans le bloc `restrictions`.

### 11.2 `summaries` (option « Readiness… »)
- `asOf`, `last7` et `last28` (`from`, `to`, `metrics`).
- Chaque métrique : `{ mean, n }`, plus `sum` pour `trainingLoad`, `runKm` et `recoveryActivities`.
- `n` = nombre de jours renseignés. Seules les métriques dont la source est autorisée apparaissent.

### 11.3 `crossAnalysis` (option « Données quotidiennes pour analyses croisées »)
- `from`, `to` (28 jours se terminant à la fin de la semaine, ou aujourd'hui), `daily[]`, `dataNature`, `note`.
- Champs quotidiens présents **seulement si leur source est autorisée** :

| Source (option) | Champs |
|---|---|
| Check-ins quotidiens | `hrv`, `restingHR`, `sleepHours`, `sleepQuality`, `wakeEnergy`, `fatigueMorning`, `muscleFatigue`, `wakePain`, `physicalEnergy`, `stress`, `mentalLoad`, `mood`, `fatigueEvening` |
| Carte corporelle | `bodyMapPainMax`, `symptomObservations` |
| Résultats réels | `sessionsRealized`, `trainingLoad` (durée × RPE ; `null` si une séance du jour n'a pas l'un des deux, ou avant la première séance enregistrée ; `0` = aucune séance), `runKm`, `sessionRPE[]` |
| Readiness + Check-ins | `readiness`, `readinessConfidence` |
| Cycle menstruel | `cyclePhase`, `cyclePhaseSource` (`manual` ou `estimated`) |
| Activités de récupération | `recoveryActivities` (nombre) |
| Réhabilitation | `rehabDone`, `rehabPartial`, `rehabNotDone` |

Seules les valeurs réalisées sont exportées, jamais les valeurs prévues.

### 11.4 Règles d'exclusion (1.5)
| Option décochée | Effet |
|---|---|
| Check-ins quotidiens | pas de `readiness` ; aucune valeur Wellness dans `summaries` ni dans `crossAnalysis` ; note dans `exclusionNotes` |
| Carte corporelle | scores recalculés sans la carte (`recomputedWithoutBodyMap: true`) ; ni `bodyMapPainMax` ni `symptomObservations` |
| Résultats réels | ni `trainingLoad`, ni `runKm`, ni `sessionRPE` |
| Cycle menstruel (décoché par défaut) | ni `cyclePhase`, ni `cyclePhaseSource` |
| Readiness… | ni `readiness`, ni `summaries` |
| Données quotidiennes… | pas de `crossAnalysis` |

Le coach ne renvoie rien de ces blocs : les contrats programme et ajustement sont inchangés.

---

## 12. Entraînements supplémentaires (bilan 1.6)

Un entraînement supplémentaire est ajouté spontanément par l'utilisatrice, hors de toute séance prescrite : saisie rapide, séance détaillée ou copie d'une séance. Il n'est **jamais** dans `results[]` (séances prévues) ni dans `plannedSessions`.

### 12.1 `additionalSessions[]` (avec l'option « Résultats réels »)

Entraînements dont la **date réelle** tombe dans la semaine du bilan (lundi → dimanche).

| Champ | Sens |
|---|---|
| `sessionId` | Identifiant unique `extra-…`, jamais présent dans un programme. **Ne pas le réutiliser dans un ajustement.** |
| `kind` | Toujours `"extra"`. |
| `name`, `activityType`, `activityLabel` | Nom saisi et type : `crossfit`, `hyrox`, `run`, `strength`, `olympic`, `gymnastics`, `bike`, `row`, `ski`, `swim`, `walk`, `other`. |
| `date`, `status` | Date réelle ; `completed` ou `in_progress`. |
| `entryMode` | `quick` (saisie rapide), `detailed` (carnet), `duplicate` (copie). |
| `duplicatedFrom` | Pour une copie : séance ou réalisation d'origine (`sessionId`, `logId`, `programId`, `name`). Informatif. |
| `context` | Programme actif à cette date (`programId`, `programVersion`, `weekNumber`), ou `null`. Analyse seulement. |
| `load` | Durée réelle × RPE réel, ou `null` si l'un des deux manque (jamais estimé). |
| `checkin`, `post`, `exercises[]`, `blockScores[]` | Même forme que dans `results[]`. |
| `plannedDefinition` | Contenu saisi (blocs, exercices) ; `null` en saisie rapide. |

### 12.2 `summary.additional` et `summary.totals`

Les champs historiques de `summary` gardent leur sens : **séances programmées uniquement**. Sont concernés `planned`, `completed`, `modified`, `skipped`, `missed`, `inProgress`, `upcoming`, `tonnageKg`, `setsDone`, `runKm`, `ergKm`, `totalDurationMin`, `durationKnownSessions`, `finishedSessions` et les RPE.

`summary.additional` (supplémentaires de la semaine) :
- `count` : réalisés ;
- `inProgress` ;
- `durationMin` et `durationKnownSessions` ;
- `load` et `loadKnownSessions` ;
- `tonnageKg`, `setsDone`, `runKm`.

`summary.totals` (toutes les séances, **sans double comptage**) :

| Champ | Sens |
|---|---|
| `realizedProgrammed`, `realizedAdditional`, `realizedTotal` | Séances programmées réalisées, supplémentaires réalisés, total. |
| `adherencePct` | (complétées + modifiées) / prévues × 100, **séances programmées uniquement**. Les supplémentaires ne sont ni au numérateur ni au dénominateur. |
| `durationMin`, `durationKnownSessions`, `finishedSessions` | Durées réellement saisies uniquement. |
| `load`, `loadKnownSessions` | Charge réelle totale (durée × RPE) des séances où les deux sont saisis. |
| `tonnageKg`, `setsDone`, `runKm`, `ergKm` | Volumes toutes séances. |

Dans le bilan, `progression` (meilleures charges, allure) et `crossAnalysis` incluent déjà les supplémentaires : ces calculs portent sur les dates réelles.

Le Markdown du bilan porte la ligne « Bilan réel : x/y séance(s) programmée(s) réalisée(s) · +n séance(s) supplémentaire(s) · t entraînement(s) réalisé(s) au total · adhérence … ». Il contient aussi une section « Entraînements supplémentaires ».

### 12.3 Ce que le coach en fait

- Tenir compte des supplémentaires dans la **charge** et la **récupération** de la semaine suivante.
- Ne pas les traiter comme des séances manquées ou à reprogrammer, et ne pas les compter dans l'adhérence.
- Ne jamais les renvoyer dans un ajustement : l'ajustement 1.0 ne porte que sur des séances du programme.

Quand la semaine contient des supplémentaires, `coachInstruction` se termine par une phrase qui le rappelle.

### 12.4 Compatibilité

- **Un bilan 1.5 est valide avec le schéma 1.6** (vérifié automatiquement). Le schéma 1.5 reste disponible, figé, dans `schemas/historique/weekly-report-1.5.schema.json`.
- Un outil qui ne connaît que 1.5 peut ignorer `additionalSessions`, `summary.additional`, `summary.totals` et `comparison[].additional`.
- Les contrats programme 1.0 et ajustement 1.0 sont inchangés.



## 13. Menu hebdomadaire (`hybrid2027.nutritionPlan` 1.1) — `nutrition-plan.schema.json`

Importé dans **Coaching › Importer mon menu de la semaine**. Exemples complets, fictifs : `examples/exemple-menu-meal-prep.json` (1.1, avec préparations) et `examples/exemple-menu-7-jours.json` (1.0, toujours valide). Architecture : `docs/NUTRITION-ARCHITECTURE.md`.

### 13.1 Structure
```
{ format: "hybrid2027.nutritionPlan", schemaVersion: "1.0", createdAt?,
  plan: { id, name, version?, startDate, endDate, goals[], notes?, valuesSource?, sportContext?{programId, summary},
          household?{ members[{id, label, isUser?}] },
          targets?{ source: coach|manual, daily?, weekly?, byProfile?{ rest|endurance|strength|crossfit|hyrox|competition|custom: target } },
          recipes[{ id, name, description?, servings, totalQuantity?{amount, unit}, prepMin?, cookMin?, ingredients[{name, quantity?, unit?, note?}], instructions[], perServing, total?, storage?, tags? }],
          days[{ date, profile?, profileLabel?, training?, notes?, meals[{ id, category, time?, name, description?, recipeId?, personalServings?, items?[{name, quantity?, unit?, values}], values?, household?{servingsServed?, portions?[{memberId, servings}], leftoverServings?, leftoverFor?[]}, leftoverFrom?, notes? }] }] } }
```
Valeurs (`values`, `perServing`, `total`) : `{ kcal, proteinG, carbsG, fatG, fiberG?, source }`, avec `source` ∈ `ai_estimate`, `product_label`, `manual`, `recipe_calculated`, `external`, `unknown`. Pas de micronutriments.

### 13.2 Règles
- **Dates locales** `AAAA-MM-JJ` ; période de 31 jours au plus ; chaque journée dans la période, une seule fois. Un menu peut être importé avant sa date de début.
- **Identifiants stables** : `plan.id`, `recipes[].id` et `meals[].id` (uniques dans le menu). Un `plan.id` déjà connu avec un autre contenu crée une nouvelle version ; l'ancienne reste dans l'historique.
- **Inconnu = `null`**, jamais 0 ; `0` = valeur réellement nulle. Ne jamais inventer une valeur.
- **Valeurs personnelles** : `values` d'un repas = repas complet pour la portion personnelle (prioritaire) ; sinon `recipe.perServing × personalServings` + `items`. La recette entière n'est jamais comptée dans les apports.
- **Portions** : `personalServings` (défaut 1, fractions acceptées) ; `household.portions` pour les autres membres (jamais supposées identiques) ; `leftoverServings` / `leftoverFor` / `leftoverFrom` relient les restants.
- **Catégories** : `breakfast` Déjeuner, `snack_am` Collation AM, `lunch` Dîner, `snack_pm` Collation PM, `dinner` Souper, `snack_evening` Collation soirée, `pre_workout`, `during_workout`, `post_workout`, `other`. Aucun nombre fixe ; plusieurs repas par catégorie possibles ; heure facultative.
- **Objectifs** : fournis par le coach (ou manuels), affichés comme repères ; l'application ne calcule jamais de besoins.

### 13.3 Tolérances de l'application
Bloc ```json collé, guillemets typographiques ; catégories et profils en français (« souper », « collation AM », « repos », « force »…) ; provenance « ChatGPT » → `ai_estimate` ; nombres en texte (`"420 kcal"`) ; heure « 7h30 » ; `id` de repas absent → généré (signalé). Refus : format d'un autre contrat, `schemaVersion` 2.x, `plan.id` absent, dates invalides, période > 31 jours, journée hors période ou en double, identifiants en double, recette référencée absente, valeur négative ou non numérique.

### 13.3 bis Utilisation familiale (application 1.2.4)
Le contrat 1.0 ne change pas. L'application lit `recipes[].servings` (rendement), `ingredients[]` (quantité et unité, facultatives), `storage`, `household.servingsServed`, `portions`, `leftoverServings`, `leftoverFor` et `leftoverFrom` pour la préparation familiale et la liste d'épicerie. Pour une épicerie juste, le coach indique les quantités d'ingrédients **pour le rendement de la recette**, avec des unités simples (g, kg, ml, l, unités ; sinon tasse, c. à soupe…), et relie les restants (`leftoverFrom`) à leur repas d'origine. Les rayons sont déduits du nom de l'ingrédient.

### 13.3 ter Préparations culinaires (`plan.mealPrep`, contrat 1.1, application 1.2.11)
Section **facultative**. Sans elle, le menu s'importe exactement comme en 1.0. Schéma 1.0 figé : `schemas/historique/nutrition-plan-1.0.schema.json`.
```
mealPrep: { blocks: [{ id, date, title?, kind?: main|daily, totalMinutes?, notes?,
  tasks: [{ id, name, type?, quantity?, unit?, minutes?, recipeId?, mealIds?[], forDates?[], instructions?[], storage?, optional? }] }] }
storage: { refrigeration?, freezing?, thawing?, duration?, notes? }   (ou un simple texte)
```
- `type` : `recipe` recette complète, `portion` portion individuelle, `family_batch` lot familial, `ingredients` ingrédients à préparer, `leftovers` restants à portionner, `thaw` décongélation, `other`.
- **Dates** : de 7 jours avant `startDate` jusqu'à `endDate`. Deux blocs peuvent partager une journée.
- **Identifiants** : `blocks[].id` uniques ; `tasks[].id` uniques dans tout le menu, et **stables d'une version à l'autre**.
- **Références** : `recipeId` et `mealIds` doivent exister dans le même menu. Ne pas recopier la recette dans la préparation.
- **Refus du fichier entier** : identifiant absent ou en double, date invalide ou hors période, quantité ou durée nulle ou négative, recette ou repas introuvable, nom absent.
- **Avertissement seulement** : préparation après le repas concerné, quantité ou durée absente, aucun repas associé, type inconnu.
- **Épicerie** : calculée sur les repas (portions personnelles, familiales et restants), jamais sur les préparations. La quantité préparée doit donc correspondre aux portions des repas liés.
- **Conservation** : seulement ce qui est connu. L'application ne calcule et n'invente aucune durée.
- `totalMinutes` : durée réelle du bloc quand des étapes se chevauchent ; sinon l'application additionne les `minutes`. Une durée absente n'est jamais comptée zéro.
- **Nouvelle version** : les préparations terminées, manuelles ou modifiées sont conservées, sans doublon ; les autres sont remplacées. Section absente = préparations en place conservées ; `"blocks": []` = le menu n'en prévoit plus. Règles complètes : `DECISIONS-FONCTIONNELLES.md` § 3 quindecies.

### 13.4 Import
Vérification → aperçu (période, journées, repas et collations, recettes, repas familiaux et restants, données manquantes, chevauchements) → confirmation explicite. **Atomique** (une transaction) ; un fichier invalide ne crée rien ; un réimport identique ne crée aucun doublon. Chevauchement avec un autre menu : « le nouveau s'applique » ou « garder l'ancien » sur les jours communs ; rien n'est écrasé et les jours cédés sont rendus si le menu prioritaire est supprimé. Tous les repas importés sont **prévus** : aucune consommation n'est créée.

### 13.5 Contrats Nutrition futurs (non implémentés)
`hybrid2027.nutritionAdjustment` (coach → app, V1.2.2), `hybrid2027.foodAnalysisRequest` (app → coach) et `hybrid2027.foodAnalysisResult` (coach → app). Ils citeront `mealId` + `mealRevision` pour qu'une analyse ne s'applique jamais à un repas modifié depuis. Les photos seront référencées par identifiant, jamais en Base64 obligatoire. Le bilan `hybrid2027.weeklyReport` reste en 1.6 ; une section `nutrition` facultative (1.7) viendra avec le journal (V1.2.1). Détails : `NUTRITION-ARCHITECTURE.md` § 6.

## 14. Nutrition dans le bilan (bilan 1.7)

Bloc `nutrition`, présent seulement si l'option « Nutrition (objectifs, repas prévus et consommés) » est cochée **et** si la semaine du bilan a un menu ou des repas documentés. Source : `src/logic/nutritionReport.ts`. Valeurs macro : `{ "value": nombre|null, "unknownItems": n }` — `value` = somme des valeurs connues, `unknownItems` = nombre d'éléments sans valeur (**jamais comptés comme 0**).

- `menus[]` : menus appliqués (identifiant, version, période, objectifs déclarés, origine des objectifs).
- `summary` : jours avec menu, jours documentés, repas prévus, documentés, mangés comme prévu, modifiés, remplacés, non mangés, **non renseignés**, hors menu, à analyser, `completenessPct` (repas documentés / repas prévus jusqu'à aujourd'hui).
- `days[]` : date, menu, profil de journée, séance prévue, objectif (`targetBasis` : profil ou quotidien, jamais calculé par l'app), `planned`, `consumed`, compteurs (`upcoming` = repas à venir, non comptés comme manqués), complétude.
- `meals[]` : chaque repas documenté (`eaten_as_planned`, `eaten_modified`, `replaced`, `not_eaten`, `eaten` = hors menu) et chaque repas passé **non renseigné** (`not_logged`) ; portion, ajouts, `pendingAnalysis` (« à analyser », V1.2.2), repas prévu remplacé (`replacedMeal`).

Règles : un repas non renseigné n'est pas un repas manqué ; « pas mangé » = 0 réel ; aucune donnée de photo, aucune analyse avancée. La consigne du coach (`coachInstruction`) rappelle de ne proposer ni restriction ni compensation calorique. Un bilan 1.6 ou 1.5 reste valide avec le schéma 1.7 ; le schéma 1.6 est figé dans `schemas/historique/`.

**1.8 (application 1.2.2).** Ajouts facultatifs : `summary.analysis` (`eatenEntries`, `withValues` = repas mangés aux calories entièrement connues, `analyzed`, `pending` = `toAnalyze` + `awaiting` + `needsInfo`, `estimated` = valeurs de source `ai_estimate`, `withPhotos`, `coveragePct` = `withValues` / `eatenEntries`) et, pour chaque repas, `quantities` et `analysis` (`status` : `to_analyze`, `awaiting`, `analyzed`, `needs_info` ou `none` ; nombre de photos, incertitude, hypothèses, questions ouvertes, provenance, `resultId`). Aucune photo, aucune image. Un bilan 1.7 reste valide avec le schéma 1.8 ; le schéma 1.7 est figé dans `schemas/historique/weekly-report-1.7.schema.json`.

## 14 bis. Bilan 1.9 : un seul bilan consolidé, avec ou sans programme (application 1.2.3-rc.4, décision DEC-01)

Training, Wellness et Nutrition sont trois modules autonomes, réunis dans **un seul** contrat `hybrid2027.weeklyReport`. Le bilan se génère pour toute semaine : sans aucune donnée, Wellness seul, Nutrition seule (avec ou sans menu), entraînements spontanés seuls, programme actif, ou toute combinaison.

**Sans programme actif** (`week.basis` = `"calendar"`, semaine civile **lundi → dimanche**, Coaching › « Semaine du … ») :
- `program` = **null** ; `week.number`, `week.id`, `week.phase`, `week.isDeload` = null. **Aucun programme fictif.**
- `summary` : tous les champs des séances programmées (`planned`, `completed`, `modified`, `skipped`, `missed`, `inProgress`, `upcoming`, `tonnageKg`, `setsDone`, `runKm`, `ergKm`, `totalDurationMin`, `durationKnownSessions`, `finishedSessions`, RPE) = null ; `summary.totals.realizedProgrammed` et `summary.totals.adherencePct` = null (**aucune adhérence artificielle**). `summary.additional` et le reste de `summary.totals` portent sur les entraînements spontanés (0 = zéro réel).
- `modifications` et `expectedResponse` = null ; `plannedSessions`, `results` et `nextWeek` absents ; les options d'export « Programmation prévue », « Programmation semaine suivante » et « Format de réponse attendu » ne sont pas proposées (`included` les met à false).
- `comparison[]` : semaines civiles précédentes (`start`, `weekNumber` = null, `done` et `planned` = null).
- Consigne du coach adaptée : pas d'ajustement possible ; un programme se propose au format `hybrid2027.program`, un menu au format `hybrid2027.nutritionPlan`.

**Nouveaux champs (toujours présents en 1.9)** :
- `modules` : `training` (`status`, `program` = `active` | `none`, `programmedSessions`, `programmedLogged`, `spontaneousSessions`), `wellness` (`status`, `daysLogged`, `sessionCheckins`, `recoveryActivities`, `careVisits`), `nutrition` (`status`, `menu`, `mealsLogged`). `status` : `data` (au moins une donnée), `noData` (rien d'enregistré cette semaine), `excluded` (non coché à l'export).
- `notApplicable` : chemins JSON **sans objet** cette semaine (vide avec un programme).
- `week.basis` : `program` ou `calendar` (absent avant 1.9 = `program`).

**Quatre cas distincts** (`nullMeans`) : **absent** = module `noData` ; **non applicable** = chemin listé dans `notApplicable` (null) ; **inconnu** = null hors `notApplicable` (non renseigné) ; **zéro** = 0, valeur réellement nulle.

**Avec un programme** : document inchangé (semaine du programme, séances, adhérence, ajustement attendu) ; s'ajoutent `week.basis` = `program`, `modules` et `notApplicable` = []. Les entraînements spontanés, le Wellness et la Nutrition y figurent comme avant.

**Compatibilité** : les bilans 1.5 à 1.8 restent valides avec le schéma 1.9 ; un bilan 1.9 **avec** programme reste valide selon le schéma 1.8 figé (`schemas/historique/weekly-report-1.8.schema.json`). Exemple : `examples/exemple-bilan-v1.9-sans-programme.json` (+ `.md`), fictif. Aucun changement de base de données : un bilan sans programme est enregistré dans `reviews` avec l'identifiant `calendar:<lundi>`.

## 14 ter. Bilan 1.10 : hydratation et suppléments (application 1.2.6)

Deux sections **facultatives**, absentes si la semaine n'a aucune donnée ou si l'utilisatrice les exclut.

- `hydration` : `note`, `unit` (`ml`), `summary` (`daysDocumented`, `averageMlDocumentedDays`), `days[]` (`date`, `documented`, `totalMl`, `inProgress` pour la journée de l'export). **`totalMl` null = aucune saisie ; 0 = zéro réellement noté.** La moyenne ne porte que sur les journées documentées.
- `supplements` : `note`, `days[]` (`date`, `confirmed[]` avec `supplementId`, `name`, `quantity`, `unit`, tels qu'au moment de la confirmation ; `null` = non précisé). **Une prise absente est « non confirmée », pas « non prise ».**
- `modules.nutrition.hydration.status` et `modules.nutrition.supplements.status` : `data`, `noData` ou `excluded`. `modules.nutrition.status` garde son sens (menus et repas).
- `included.hydration` et `included.supplements` : sections choisies.

Aucune cible, aucun score d'adhérence. Le coach ne prescrit aucun dosage à partir de ces données.

**Compatibilité** : les bilans 1.5 à 1.9 restent valides avec le schéma 1.10 ; un bilan 1.10 reste valide selon le schéma 1.9 figé. Comparer les versions par le nombre après le point, jamais comme un décimal. Exemple fictif : `examples/exemple-bilan-v1.10-hydratation.json` (+ `.md`).

## 14 quater. Bilan 1.11 : poids hebdomadaire (application 1.2.7)

Section **facultative** `weeklyWeight`, présente seulement si l'utilisatrice coche « Poids hebdomadaire » pour cet export (décoché par défaut) et s'il existe au moins une pesée.

- `weeklyWeight` : `note`, `unit` (`kg`), `period` (`start`, `end` : 12 semaines, semaine du bilan comprise), `entries[]` (`date`, `weightKg`, `weightLb`, du plus ancien au plus récent). Une semaine sans pesée est absente, **jamais 0**.
- `modules.wellness.weeklyWeight.status` : `data`, `noData` ou `excluded`. `modules.wellness.status` n'en tient pas compte.
- `included.weeklyWeight` : section choisie.
- `bodyComposition` : **données historiques** seulement (anciennes mesures détaillées et imports CSV, 90 jours), par l'option distincte « Données corporelles historiques », décochée par défaut (`included.bodyComp`). Les pesées hebdomadaires n'y figurent pas.
- Consigne ajoutée à `coachInstruction` et au Markdown dès qu'un poids est exporté : « Le poids hebdomadaire est un indicateur contextuel facultatif. Il ne constitue pas un objectif de performance et ne doit jamais, à lui seul, déclencher une recommandation de restriction calorique ou de modification nutritionnelle. »

Le poids n'entre ni dans la Readiness, ni dans l'adhérence, ni dans un calcul de besoins énergétiques.

**Compatibilité** : les bilans 1.5 à 1.10 restent valides avec le schéma 1.11 ; un bilan 1.11 reste valide selon le schéma 1.10 figé. Exemple fictif : `examples/exemple-bilan-v1.11-poids.json` (+ `.md`).

## 14 quinquies. Bilan 1.12 : Sport, Wellness et Nutrition par jour (application 1.2.8)

Ajouts **facultatifs**, soumis aux mêmes options d'export que leurs sections : `included.nutrition` pour les repas, `included.hydration` pour l'eau, `included.results` pour les séances. Source décochée = champ absent. Code : `src/logic/crossReport.ts`.

**`crossAnalysis.daily[]`** (28 dates locales) :

| Champ | Sens |
|---|---|
| `inProgress` | `true` pour la journée de l'export, peut-être incomplète ; absent sinon |
| `dayType` | `training` : au moins une séance réalisée · `plannedRest` : repos prévu au programme en vigueur ce jour-là, sans séance enregistrée · `undetermined` : activité non renseignée ou indéterminée. Présent avec `included.results` |
| `nutritionStatus` | `complete` : tous les repas prévus documentés · `partial` : une partie · `noReference` : repas notés sans menu ce jour-là, exhaustivité inconnue · `notLogged` : aucune saisie (**ni jeûne, ni zéro**) |
| `mealsPlanned`, `mealsDocumented`, `mealsOffMenu` | Repas prévus, prévus et documentés, hors menu |
| `mealsPendingAnalysis`, `mealsUnknownValues`, `mealsEstimated` | Repas en attente d'analyse, aux valeurs incomplètes, aux valeurs estimées par le coach |
| `consumedKcal`, `consumedProteinG`, `consumedCarbsG`, `consumedFatG` | Somme des valeurs connues des repas **confirmés** ; `null` = inconnu |
| `consumedComplete` | `true` : journée complète, terminée, valeurs toutes connues. `false` : les totaux sont un **minimum** |
| `waterMl` | `null` = non noté ; 0 = zéro réellement noté |

**`crossAnalysis.dayTypes`** : `training` et `rest` (`days`, `metrics` → `mean`, `n`), `undetermined` (`days`), `minObservations` (3). `mean` = null si `n` est inférieur. `rest` = **repos prévu** ; une absence de séance ne suffit jamais. Les journées `undetermined` sont exclues des deux moyennes. Règle complète : `DECISIONS-FONCTIONNELLES.md` § 3 undecies, IN-06. Descriptif, jamais causal.

`sessionsRealized` et `trainingLoad` restent à 0 quand rien n'est enregistré (convention depuis 1.5) ; un jour `undetermined`, ce 0 ne prouve pas un repos. Un bilan 1.12 de la `1.2.8-rc.1`, sans `dayType` ni `undetermined`, reste valide.

**Moyennes** (`summaries`, `dayTypes`, `comparison`) : apports des journées `consumedComplete` seulement ; eau des journées notées. La journée en cours est exclue de `summaries` et `dayTypes` ; pour l'eau, `comparison[].hydration` reprend la moyenne de la section `hydration`, qui l'inclut.

**Autres ajouts**
- `comparison[].nutrition` : `daysWithEntries`, `completeDays`, `avgKcal`, `avgProteinG`, `avgCarbsG`, `avgFatG` ; `comparison[].hydration` : `daysDocumented`, `avgMl`.
- `programChanges[]` : versions du programme créées pendant la semaine (`version`, `date` locale, `source`, `summary`, `changes[]` avec `target`, `change`, `reason`). `modifications` est conservé. Absent sans programme.
- `nutrition.menus[].importedAt`, `replacesVersion` ; `nutrition.upcomingMenus[]` (trois au plus).
- `expectedResponse.nutrition` : format du menu, réponse facultative et distincte.
- `coachInstruction` : consigne d'analyse conjointe, dans tous les bilans.

Le poids n'entre pas dans ces données. **Compatibilité** : les bilans 1.5 à 1.11 restent valides avec le schéma 1.12 ; un bilan 1.12 reste valide selon le schéma 1.11 figé. Exemple fictif : `examples/exemple-bilan-v1.12-consolide.json` (+ `.md`).

## 15. Analyse alimentaire (`hybrid2027.foodAnalysisRequest` et `hybrid2027.foodAnalysisResult` 1.0)

Échange **manuel** (V1.2.2) : l'application prépare une demande, l'utilisatrice la colle (ou la joint) dans sa conversation avec le coach IA, avec les photos ; le coach répond par un résultat que l'utilisatrice importe dans Nutrition › Journal › Analyses des repas. Aucune connexion directe à une API, aucun envoi automatique. Code : `src/logic/foodAnalysis.ts`, `src/logic/photos.ts`. Schémas : `food-analysis-request.schema.json`, `food-analysis-result.schema.json`. Exemples : `exemple-demande-analyse.json`, `exemple-resultat-analyse.json`.

### 15.1 Demande (application → coach)
- `requestId` : identifiant stable de la demande. `instruction` : consigne au coach. `responseFormat` : format attendu en retour.
- `meals[]` : un ou plusieurs repas **réellement mangés** (remplacés ou hors menu) dont les valeurs sont à estimer : `mealRef` (identifiant stable du repas dans le journal), `revision` (révision du repas au moment de la demande), `date` réelle (locale) et heure, catégorie, contexte (`replaced` avec le repas du menu remplacé, ou `spontaneous`), nom, description, `quantities` (texte libre), `knownValues` (souvent `null`), ajouts, `photos[]` (`ref` = nom du fichier joint, `kind` = `meal` ou `label` pour une étiquette nutritionnelle), et, après « À préciser », `previousQuestions` et `clarification`.
- **Photos** : jamais dans le JSON. L'application les réduit (1280 px au plus, JPEG) et les garde sur l'appareil ; l'utilisatrice les partage ou les télécharge séparément, chaque fichier portant le nom `ref`.

### 15.2 Résultat (coach → application)
- `resultId` (obligatoire, unique : anti-doublon), `requestId`, `createdAt`, `analyst` (`name`, `model` : provenance).
- `results[]` : `mealRef` et `revision` **repris tels quels**, `status` (`analyzed` = au moins une valeur estimée ; `needs_info` = informations insuffisantes, au moins une question), `values` (kcal, protéines, glucides, lipides, fibres ; `null` = impossible à estimer, jamais 0 par défaut), `items[]` (détail facultatif), `assumptions[]`, `uncertainty` (`low`, `medium`, `high`), `questions[]`, `basis[]` (`description`, `quantities`, `photo`, `label`, `library`, `plan`, `other`), `name` (indicatif).

### 15.3 Import du résultat
Validation complète (format, identifiants, statuts, nombres positifs et vraisemblables, questions obligatoires pour `needs_info`, repas en double) → **aperçu** ligne par ligne → application des seules lignes cochées, **en une transaction**. États d'une ligne :
- **Prêt** : appliqué par défaut.
- **Obsolète** : la révision du repas a changé depuis la demande (repas modifié). Décoché ; appliqué seulement sur choix explicite. Un résultat ancien n'écrase jamais un repas modifié en silence.
- **Déjà analysé** : le repas a déjà une estimation ; décoché (remplacement sur choix explicite).
- **Déjà appliqué** (même `resultId`), **introuvable**, **rien à estimer** : non applicables.

Une ligne appliquée remplace les valeurs du repas (source `ai_estimate`), conserve le résultat (hypothèses, incertitude, questions, provenance, révision analysée) et incrémente la révision du repas. `needs_info` : le repas reste « À préciser », valeurs inconnues ; les précisions saisies accompagnent la demande suivante.

### 15.4 États d'analyse d'un repas
`to_analyze` (À analyser) → `awaiting` (En attente de résultat, dès que la demande est copiée, téléchargée ou partagée) → `analyzed` (Analysé) ou `needs_info` (À préciser). Un repas en attente reste une consommation réelle ; ses valeurs inconnues ne sont jamais comptées comme zéro. Un ancien « À analyser » de la 1.2.1 devient `to_analyze`.

## 16. Bibliothèque alimentaire personnelle (`hybrid2027.foodLibrary` 1.0)

Schéma : `schemas/food-library.schema.json`. Exemple valide (fictif) : `examples/exemple-bibliotheque.json`. Sens : coach → application (le coach peut aussi le produire à partir d'étiquettes ou de recettes fournies par l'utilisatrice).

### 16.1 Structure
`{ format, schemaVersion: "1.0", libraryId?, source?, createdAt?, entries: [ … ] }`. Chaque entrée :
- `id` **stable** (lettres, chiffres, `- _ . : @`), `version` (entier ≥ 1, défaut 1), `type` : `food` (aliment générique), `product` (produit commercial, `brand`), `recipe` (recette personnelle), `meal` (repas habituel) ;
- `name`, `brand?`, `category?`, `tags?` ;
- `reference { quantity, unit, label? }` : quantité à laquelle se rapportent les valeurs (obligatoire pour `food` et `product` ; défaut 1 `portion` pour une recette, 1 `repas` pour un repas habituel) ;
- `portions[] { label, quantity }` : portions usuelles **dans l'unité de référence** ;
- `values { kcal, proteinG, carbsG, fatG, fiberG?, source?, precision? }` : `null` = inconnu (jamais 0) ; `source` = provenance (`product_label` étiquette, `ai_estimate` estimation IA, `recipe_calculated` calcul de recette, `manual` saisie manuelle, `external`, `unknown`) ; `precision` = `exact`, `approximate` ou `rough` ;
- `recipe` (type `recipe`) : même modèle que les recettes d'un menu (§ 13) — `servings`, `personalServings?`, `totalQuantity?`, `ingredients[] { name, quantity?, unit?, ref?, note? }`, `instructions[]`, `prepMin?`, `cookMin?`, `storage?`, `freezer?`, `freezerNote?`, `leftovers?`, `variants[]?`, `total?` (recette entière ; `values` = 1 portion) ;
- `components[] { ref, quantity, unit? }` (type `meal`) : autres entrées (du fichier ou déjà dans la bibliothèque), quantités dans **leur** unité de référence ;
- `notes?`, `favorite?`.

Unités reconnues : g, kg, ml, l, oz, lb, unité, portion, repas, tasse, c. à soupe, c. à thé, tranche, barre, sachet, boîte, bouteille, canette, pot, œuf, poignée, pincée (quelques alias anglais et pluriels sont acceptés). **Aucune conversion** n'est faite entre unités.

### 16.2 Import
1. Validation complète : format, version, identifiants (uniques dans le fichier), unités, quantités positives, valeurs positives ou `null`, références (`components[].ref`, `ingredients[].ref`) présentes dans le fichier ou la bibliothèque, unités compatibles. **Une seule erreur refuse tout le fichier** ; rien n'est écrit.
2. Valeurs calculées si absentes : repas habituel = somme des composants ; recette dont tous les ingrédients sont référencés = somme ÷ portions. Un composant inconnu rend le total inconnu.
3. Aperçu ligne par ligne : **Nouvelle** (cochée) ; **Mise à jour** (même `id`, `version` plus élevée, cochée) ; **Identique** (rien à faire) ; **Version plus ancienne** (décochée) ; **Doublon probable** (même type, nom et marque, autre `id` ; décochée) ; **Modifiée sur l'appareil** (l'utilisatrice l'a changée depuis le dernier import ; décochée). Une entrée cochée qui utilise une autre entrée du fichier coche aussi celle-ci.
4. Application des lignes choisies en **une transaction**. Une mise à jour garde l'`id`, les favoris et l'archivage, incrémente la version locale et note `importedVersion` et l'historique.

### 16.2 bis Sous-recettes et liste d'épicerie (application 1.2.4)
Un ingrédient de recette peut renvoyer à **une autre recette** de la bibliothèque (`ref` + `unit: "portion"`, ex. 2 portions d'une pâte à crêpes de 8 portions). L'écran de recette l'affiche tel quel ; la liste d'épicerie le remplace par les ingrédients de la sous-recette, à l'échelle (2/8 de la pâte). Pour des courses lisibles, le coach exprime de préférence les aliments achetés à l'unité **en unités** (œufs : `"unit": "unité"`) plutôt qu'en grammes. Le champ `category` d'une recette (Déjeuner, Souper, Collation…) sert de filtre dans Nutrition › Menus › Recettes. Contrat 1.0 inchangé.

### 16.3 Utilisation et historique
Utiliser une entrée dans le journal copie un **instantané** (`MealConsumptionRecord.library` : entrée, version, quantité, unité, valeurs de référence) et les valeurs mises à l'échelle. Modifier, réimporter ou archiver l'entrée ne modifie jamais une consommation passée. Les entrées ne sont jamais supprimées, seulement archivées.

### 16.4 Sauvegarde
Depuis la sauvegarde **1.4** : section facultative `foodLibrary` (absente = bibliothèque vide). Les sauvegardes 1.0 à 1.3 restent acceptées. Le bilan hebdomadaire reste en **1.8** : une consommation tirée de la bibliothèque y figure comme tout repas hors menu, avec ses valeurs et leur provenance.
