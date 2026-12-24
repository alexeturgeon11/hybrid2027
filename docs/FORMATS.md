# Formats d’échange JSON — résumé et consigne pour le coach IA

> Référence complète et à jour (bilan 1.6 en production ; 1.12 depuis la V1.2, rétrocompatible 1.5 à 1.11) : `SPECIFICATION-FORMATS.md`. Ce document résume les règles et fournit le texte de consigne à donner au coach IA.

| Format | Sens | Schéma | Exemple |
|---|---|---|---|
| `hybrid2027.program` | Coach → app (programme initial ou complet) | `schemas/program.schema.json` | `examples/program-12-semaines.json` |
| `hybrid2027.weeklyReport` | App → coach (bilan) | `schemas/weekly-report.schema.json` | `examples/exemple-bilan-v1.6-supplementaires.json` (+ `.md`), bilan 1.6 actuel |
| `hybrid2027.adjustment` | Coach → app (ajustement) | `schemas/adjustment.schema.json` | `examples/exemple-ajustement-demo.json` (suit la démo de l'app) ; `examples/adjustment-semaine-2.json` (suit `program-12-semaines.json`) ; `examples/exemple-ajustement-semaine-2.json` (suit `exemple-programme-1-semaine.json`) |
| `hybrid2027.nutritionPlan` | Coach → app (menu de la semaine ; **1.1** depuis la V1.2.11, 1.0 toujours acceptée) | `schemas/nutrition-plan.schema.json` | `examples/exemple-menu-meal-prep.json` (1.1, avec préparations) ; `examples/exemple-menu-7-jours.json` (1.0) |
| `hybrid2027.backup` | Sauvegarde complète (schéma 1.6 depuis la V1.2.11) | interne (structure des stores) | produit par ⚙︎ → Sauvegarde |

Les schémas suivent JSON Schema 2020-12. Les exemples sont validés par `npm test` (étape « Contrats JSON »). Exemples de bilan : `examples/exemple-bilan-v1.6-supplementaires.json` (1.6, avec entraînements supplémentaires) et `examples/historique/exemple-bilan-complet-v1.5.json` (1.5 complet).

> Précision du 2026-12-19 : `examples/weekly-report-exemple.json` (+ `.md`) est un bilan **1.0**, conservé comme exemple de rétrocompatibilité. Ce n’est pas le modèle actuel. Les exemples d’ajustement sont volontaires : chacun accompagne un programme différent.

## Règles communes
- Unités : **kg**, **mètres**, **secondes** (durées des blocs AMRAP/EMOM/cap : minutes, champs suffixés `Min`).
- `day` : 1 = lundi … 7 = dimanche. `date` (AAAA-MM-JJ) est prioritaire si fournie.
- **Identifiants stables** : chaque programme, phase, semaine, séance, bloc, exercice (et série) a un `id` unique. Un ajustement doit **réutiliser** les `id` existants ; un nouvel élément reçoit un nouvel `id`.
- Tout champ non pertinent peut être omis.
- L’importateur est tolérant : il accepte un bloc ```json collé depuis ChatGPT, les guillemets typographiques, `sets: 4` + `reps: 5` (séries identiques) ou `sets: [ {…}, {…} ]` (séries détaillées), `load: "60kg"`, `duration: "5:00"`, et des alias de format (`fortime`, `z2`, `intervalles`…).

## Programme (`hybrid2027.program`)
```json
{
  "format": "hybrid2027.program", "schemaVersion": "1.0",
  "program": {
    "id": "exemple-fictif-12s", "name": "EXEMPLE FICTIF", "startDate": "2027-01-04",
    "goals": ["Force", "Endurance", "Maintien HYROX"],
    "generalInstructions": "…", "progressionCriteria": ["…"], "deloadWeeks": [4, 8, 12],
    "phases": [{ "id": "ph1", "name": "Fondations", "goal": "…", "weeks": [{
      "id": "w1", "number": 1, "label": "Semaine 1",
      "sessions": [{
        "id": "w1-tue", "day": 2, "name": "Strength & Power", "type": "Strength & Power",
        "objective": "…", "estimatedDurationMin": 70, "targetRPE": 8,
        "warmup": ["Rameur 5 min"],
        "blocks": [{ "id": "w1-tue-b2", "name": "Force", "format": "strength", "exercises": [
          { "id": "w1-tue-squat", "name": "Back squat", "category": "strength", "sets": 4, "reps": 5, "load": 60, "restSec": 150, "targetRPE": 8, "tempo": "30X1" }
        ]}],
        "cooldown": ["Étirements 5 min"], "technicalNotes": "…"
      }]
    }]}]
  }
}
```
Formats de bloc : `strength`, `olympic`, `gymnastics`, `emom`, `amrap`, `for_time`, `rounds`, `intervals`, `zone2`, `tempo`, `continuous_run`, `hyrox`, `mobility`, `recovery` (+ `warmup`, `cooldown`, `other`).
Catégories d’exercice : `strength`, `olympic`, `gymnastics`, `run`, `erg`, `hyrox`, `conditioning`, `core`, `mobility`, `accessory`, `other`. La catégorie sert à choisir les champs de saisie (charge et répétitions, distance et temps…) et à alimenter la progression.

Réimporter un programme dont l’`id` existe déjà crée une **nouvelle version** de ce programme (avec comparatif et protection des séances réalisées).

## Bilan (`hybrid2027.weeklyReport`)
Contient : contexte et objectifs, semaine analysée, résumé chiffré, programmation prévue, résultats réels (check-in, séries, scores, bilan après séance), récupération (moyennes, douleurs, indicateur avec raisons, relevés quotidiens), progression, comparaison avec les 3 semaines précédentes, questions et réponses, commentaires, modifications déjà effectuées, contraintes, programmation prévue pour la semaine suivante, format de réponse attendu. L’objet `included` indique les sections choisies. **`null` = non renseigné ; `0` = zéro réel.** Statut `missed` = séance passée sans enregistrement.

**Bilan sans programme (1.9, depuis la V1.2).** Sans programme d'entraînement actif, le bilan porte sur la semaine civile (lundi → dimanche) : `program` = null, aucune adhérence (champs listés dans `notApplicable`), et `modules` indique si Training, Wellness et Nutrition ont des données. Détails : `SPECIFICATION-FORMATS.md` § 14 bis.

**Hydratation et suppléments (1.10, depuis la V1.2).** Sections facultatives `hydration` et `supplements`. `totalMl` null = non renseigné, 0 = zéro réel ; une prise absente est « non confirmée ». Ni cible ni score d'adhérence. Détails : `SPECIFICATION-FORMATS.md` § 14 ter.

**Données croisées (1.12, depuis la V1.2).** `crossAnalysis.daily` relie Sport, Wellness, repas et eau par date ; `nutritionStatus` et `consumedComplete` donnent la couverture ; `dayType` distingue entraînement, repos prévu et activité indéterminée ; `dayTypes` compare les deux premiers seulement. La consigne d'analyse conjointe est déjà incluse dans chaque bilan : rien à ajouter dans ChatGPT. Un menu ajusté se demande au format `hybrid2027.nutritionPlan`, dans un bloc distinct de l'ajustement. Détails : `SPECIFICATION-FORMATS.md` § 14 quinquies.

**Poids hebdomadaire (1.11, depuis la V1.2).** Section facultative `weeklyWeight` (dates et poids), décochée par défaut. Détails : `SPECIFICATION-FORMATS.md` § 14 quater. Consigne au coach, déjà incluse dans tout bilan qui contient un poids :

```
Le poids hebdomadaire est un indicateur contextuel facultatif. Il ne constitue pas un objectif de performance et ne doit jamais, à lui seul, déclencher une recommandation de restriction calorique ou de modification nutritionnelle.
```

**Entraînements supplémentaires (bilan 1.6).** Ce sont des séances ajoutées spontanément, hors programme. On les trouve dans `additionalSessions[]`, jamais dans `results[]`.
- `summary.totals` donne les totaux réels (séances programmées + supplémentaires) et l'**adhérence**, qui porte sur les séances programmées seulement.
- Le coach en tient compte pour la charge et la récupération, sans les considérer comme manquées ni les renvoyer dans un ajustement.
- Détails : `SPECIFICATION-FORMATS.md` § 12.

Phrase à ajouter, si vous le souhaitez, à vos consignes habituelles au coach :

```
Dans mes bilans HYBRID 2027 (format 1.6), « additionalSessions » liste les entraînements que j'ai ajoutés moi-même en plus du programme. Compte-les dans ma charge et ma récupération (summary.totals), mais pas dans l'adhérence, et ne les intègre jamais dans l'ajustement : celui-ci ne modifie que les séances du programme.
```

## Ajustement (`hybrid2027.adjustment`)
```json
{
  "format": "hybrid2027.adjustment", "schemaVersion": "1.0",
  "programId": "exemple-fictif-12s", "basedOnVersion": 1,
  "summary": "…",
  "changes": [{ "target": "w2-tue-squat", "change": "Back squat 4 × 5 à 65 kg", "reason": "RPE 7 pour 8 prévu" }],
  "weeks": [ { "id": "w2", "number": 2, "sessions": [ … semaine complète … ] } ],
  "programUpdates": { "progressionCriteria": ["…"] }
}
```
- Chaque semaine fournie **remplace entièrement** la semaine de même `number` (ou est ajoutée si elle n’existe pas ; `phaseId` facultatif pour la placer).
- Avant l’application, l’app affiche : programmation actuelle et programmation proposée côte à côte, exercices ajoutés et supprimés, charges et volumes modifiés, raisons (`changes`), avertissements (version de base différente, `programId` différent, identifiants manquants).
- Les séances déjà enregistrées sont protégées et ne sont jamais modifiées ; l’app les nomme et sépare les raisons ignorées. Une séance de remplacement doit avoir un nouvel `id`.
- Un programme complet (`hybrid2027.program`) est aussi accepté comme ajustement.

---

## Consigne pour faire générer le programme initial par le coach IA

Copiez ce texte dans ChatGPT (ou un autre assistant), en complétant la partie entre crochets :

```
Tu es mon coach en entraînement hybride (CrossFit / HYROX). Crée une programmation de [12] semaines débutant le lundi [2027-01-04], à raison de 3 séances par semaine :
- Lundi : Endurance & Stability
- Mardi : Strength & Power
- Jeudi : Hybrid CrossFit
Objectifs : force générale et du haut du corps, développement musculaire, haltérophilie, puissance, gymnastique CrossFit, course à pied et endurance, maintien des acquis HYROX, stabilité du tronc, mobilité, prévention des blessures. L’objectif n’est pas l’intensité maximale ni la perte de poids, mais une condition physique polyvalente avec une bonne énergie au quotidien. Prévois des semaines de récupération.
[Mes repères actuels : back squat …, strict press …, 5 km en …, matériel disponible …, contraintes …]

Réponds UNIQUEMENT avec un bloc de code JSON au format « hybrid2027.program » version 1.0 :
- enveloppe : { "format": "hybrid2027.program", "schemaVersion": "1.0", "program": { … } }
- program : id, name, startDate, goals[], generalInstructions, progressionCriteria[], deloadWeeks[], phases[]
- phase : id, name, goal, weeks[] ; semaine : id, number, label, isDeload, sessions[]
- séance : id, day (1 = lundi … 7 = dimanche), name, type, objective, estimatedDurationMin, targetRPE, warmup[], blocks[], cooldown[], technicalNotes
- bloc : id, name, format (strength|olympic|gymnastics|emom|amrap|for_time|rounds|intervals|zone2|tempo|continuous_run|hyrox|mobility|recovery), durationMin, rounds, intervalSec, restIntervalSec, timeCapMin, instructions, exercises[]
- exercice : id, name (en anglais), category (strength|olympic|gymnastics|run|erg|hyrox|conditioning|core|mobility|accessory), sets (nombre), reps, load (kg), loadText, distanceM, durationSec, pace, targetHR, targetRPE, restSec, tempo, notes, alternative
Identifiants uniques et stables, par exemple w3-tue-squat. Unités : kg, mètres, secondes. Omets les champs non pertinents.
```

Si la réponse est trop longue pour un seul message, demandez au coach de produire les semaines par phase, importez la première phase comme programme, puis ajoutez les suivantes avec des ajustements (`weeks` + `phaseId`).

---

## Consigne pour faire générer le menu de la semaine (V1.2.0)

Copiez ce texte dans ChatGPT, en complétant les crochets. Référence complète : `SPECIFICATION-FORMATS.md` § 13.

```
Tu es mon coach en nutrition sportive. Prépare mon menu du lundi [2027-01-04] au dimanche [2027-01-10].
Priorités : énergie au quotidien, santé, récupération. Pas de restriction calorique ni d'objectif de perte de poids : une alimentation suffisante et flexible, adaptée à ma charge d'entraînement.
Mes séances de la semaine : [lundi 18 h Endurance & Stability, mardi 17 h 30 Strength & Power, jeudi 6 h 30 Hybrid CrossFit, samedi course longue].
Foyer : [moi + partenaire + enfant]. Préférences : [repas simples, ≤ 30 min, méditerranéen, riches en protéines et légumes]. À éviter : [...].
Prévois des recettes de plusieurs portions et des restants pour les dîners.
Planifie aussi mes préparations culinaires : [2 ou 3] blocs dans la semaine, idéalement [dimanche et mercredi], de [60] minutes au plus, et de petites préparations la veille au besoin (smoothie, overnight oats, portionner les restants, décongeler). Je pourrai les déplacer.

Réponds UNIQUEMENT avec un bloc de code JSON au format « hybrid2027.nutritionPlan » version 1.1 :
- enveloppe : { "format": "hybrid2027.nutritionPlan", "schemaVersion": "1.1", "createdAt": "…", "plan": { … } }
- plan : id (stable, ex. menu-2027-s01), name, version, startDate, endDate, goals[], notes, valuesSource ("ai_estimate"), household { members [{ id, label, isUser }] }, targets { source: "coach", daily, byProfile { rest, endurance, strength, crossfit, hyrox } }, recipes[], days[]
- recette : id, name, servings (portions préparées), prepMin, cookMin, ingredients [{ name, quantity, unit }], instructions[], perServing { kcal, proteinG, carbsG, fatG, fiberG, source }, storage
- journée : date, profile (rest|endurance|strength|crossfit|hyrox|competition|custom), training, meals[]
- repas : id unique, category (breakfast = déjeuner, snack_am, lunch = dîner, snack_pm, dinner = souper, snack_evening, pre_workout, during_workout, post_workout, other), time "HH:MM", name, recipeId + personalServings (MA portion, fractions permises) OU items [{ name, quantity, unit, values }] OU values ; household { servingsServed, portions [{ memberId, servings }], leftoverServings, leftoverFor [ids] } ; leftoverFrom (id du repas d'origine)
- plan.mealPrep { blocks [{ id, date, title, kind (main = bloc principal, daily = petite préparation), totalMinutes, notes, tasks [{ id, name, type (recipe|portion|family_batch|ingredients|leftovers|thaw|other), quantity, unit, minutes, recipeId, mealIds [ids des repas concernés], instructions[], storage { refrigeration, freezing, thawing, duration }, optional }] }] }
Préparations : date entre 7 jours avant startDate et endDate, et avant le repas concerné ; ids uniques dans tout le menu, à garder identiques si tu renvoies une version modifiée ; recipeId et mealIds doivent exister dans ce menu ; relie toujours une préparation à ses repas, car l'épicerie se calcule sur les repas ; la quantité préparée correspond aux portions de ces repas ; conservation : seulement ce que tu sais, sinon omets le champ.
Les valeurs d'un repas concernent MA portion seulement, jamais la recette entière. Une valeur inconnue = null, jamais 0. N'invente aucune valeur.
```
