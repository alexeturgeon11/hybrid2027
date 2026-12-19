# Diagnostic — ajout d'un entraînement supplémentaire (version publiée 1.1.0)

Version analysée : **1.1.0** (build `1.1.0-mxmd7sup`, celle de GitHub Pages ; copie identique dans `tests/fixtures/builds.zip`).
Le code concerné est le même dans les versions 1.1.1 à 1.1.5-rc.3.
Reproduction automatisée : `scripts/e2e-rc4.mjs`, vérification **D1** (navigateur Chromium, chemin `/hybrid2027/`).

## 1. Constat

Une fois un programme importé, l'application ne permettait pas d'ajouter un entraînement indépendant. Le seul moyen était de **modifier une séance existante** (Programme › séance › ✎ Modifier), par exemple en changeant son nom et sa date. L'entraînement ainsi « ajouté » n'apparaissait pas où on l'attendait.

## 2. Cause réelle

Il n'y avait **pas de perte de données**. L'éditeur de séance ne crée pas de séance : il **remplace** une séance prescrite dans une nouvelle version du programme. Trois mécanismes se combinent.

1. **La séance reste dans sa semaine d'origine.** L'éditeur change la date (`session.date`) et le jour (`day`), mais pas la semaine qui contient la séance (`week.sessions`). Une séance de la semaine 4 redatée du vendredi de la semaine 3 reste rangée dans la semaine 4.
2. **L'écran Programme affiche par semaine du programme, pas par date.** La semaine en cours (3) est ouverte par défaut et ne la montre pas. Elle n'apparaît qu'en dépliant la semaine 4, avec une date qui ne correspond pas à cette semaine. Le bilan de la semaine 3 ne la contient pas non plus : `weekMetrics` lit les séances de la semaine du programme. Elle est comptée dans le bilan de la semaine 4.
   L'écran Aujourd'hui, lui, travaille par date (`sessionsByDay`) : il l'affiche le jour choisi. D'où l'impression d'une séance qui apparaît à un endroit et pas à l'autre.
3. **La séance prescrite d'origine disparaît de la version active.** Elle est remplacée, pas complétée. La version précédente la conserve dans l'historique (Programme › Versions), mais l'adhérence de la semaine 4 compte alors une séance « prévue » qui n'a jamais été prescrite.
   Les modifications manuelles du même jour sont regroupées dans une seule version (`coalesceManual`). Plusieurs essais successifs ne laissent donc qu'une version.

Contrôles effectués :

| Point vérifié | Résultat |
|---|---|
| Persistance réelle | ✅ La version modifiée est bien enregistrée (store `versions`), le programme pointe vers elle. |
| Filtres d'affichage par programme / semaine | ❌ Cause n° 2 : affichage et bilan par numéro de semaine, sans contrôle de la date. |
| Identifiants de séance | ✅ L'identifiant est conservé. La séance modifiée garde l'identité de la séance prescrite, d'où le remplacement (cause n° 3). |
| Association prescription ↔ réalisation | ✅ Cohérente : une réalisation reste liée à `sessionId` + `programId`. Une séance commencée est verrouillée et ne peut plus être modifiée. |
| Date prévue / date réelle | ✅ `plannedDate` et `date` restent distincts. La date réelle peut être corrigée au bilan de fin de séance. |
| Données orphelines | Aucune créée par ce contournement. Les réalisations dont la séance ou le programme n'existent plus restaient invisibles hors de Progression. Elles sont maintenant toutes listées dans **Progression › Séances**. |
| Récupération des séances masquées | Aucune action nécessaire : rien n'est perdu. Dans la RC4, une séance datée hors de sa semaine porte la mention « Datée hors de la semaine n » dans Programme. L'ancienne version du programme reste consultable dans Programme › Versions. |

## 3. Données existantes après mise à jour

La correction ne modifie **aucune donnée** et **n'associe jamais automatiquement** une réalisation à une séance prescrite d'après la date.

Si vous avez utilisé ce contournement, la séance reste telle que vous l'avez enregistrée :
- dans Aujourd'hui, à sa date ;
- dans Programme, dans sa semaine d'origine, avec la mention « Datée hors de la semaine n » ;
- sa réalisation éventuelle, dans Progression › Séances.

La séance prescrite d'origine est dans la version précédente du programme. Vous pouvez la réimporter ou la recréer si vous le souhaitez ; rien n'est fait automatiquement.

## 4. Correction apportée (RC4)

- **Entraînements supplémentaires** indépendants du programme, avec trois modes : saisie rapide, séance détaillée, duplication.
  - Un enregistrement de réalisation porte `kind: 'extra'`, un identifiant unique `extra-…` et aucun lien de prescription.
  - Ils sont comptés dans la charge, les volumes, la progression et la Readiness, et exclus de l'adhérence.
  - Voir `RAPPORT-MODIFICATIONS-RC4.md`.
- **Éditeur de séance** :
  - un rappel indique que « Modifier » remplace la séance prescrite, avec un lien vers « Ajouter un entraînement » ;
  - une confirmation est demandée si la date choisie sort de la semaine de la séance.
- **Programme** : mention « Datée hors de la semaine n » pour toute séance concernée (données existantes incluses).
- **Historique complet** : Progression › Séances liste toutes les réalisations, programmées ou non, quel que soit le programme.
- Deux défauts d'interface trouvés pendant l'analyse ont aussi été corrigés :
  - le panneau d'un exercice se refermait dès qu'on tapait son nom dans l'éditeur ;
  - le sélecteur de séances d'un jour (aperçu de la semaine) pouvait réapparaître au retour sur Aujourd'hui.
