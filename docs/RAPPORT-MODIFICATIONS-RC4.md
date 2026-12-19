# Rapport des modifications — RC4 (`1.1.5-rc.4`)

Version candidate **cumulative** : RC3 + correction « Entraînements supplémentaires ».
Tout ce qui a été décidé avant est conservé :
- Readiness `readiness-1.1` (D01) ;
- écran Aujourd'hui « plan de match » (RC2) ;
- jour de repos et « Commencer plus tôt » (D02) ;
- programme à venir ou terminé (D03) ;
- présentation RC2 (D04).

Aucune décision de la RC3 n'était en attente : toutes sont appliquées et toujours testées (`e2e-rc2.mjs`, `test-readiness.ts`). Pas de module Nutrition.

Cause du défaut : `DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`.

## 1. Modèle de données

Ajout de **champs facultatifs** à l'enregistrement de réalisation (`SessionLog`). Il n'y a **pas de nouveau store** ni de changement de version IndexedDB (toujours v5), donc **aucune migration**.

| Champ | Sens |
|---|---|
| `kind: 'extra'` | Entraînement supplémentaire. Absent = séance programmée, comme avant. |
| `activityType` | `crossfit`, `hyrox`, `run`, `strength`, `olympic`, `gymnastics`, `bike`, `row`, `ski`, `swim`, `walk`, `other`. Chaque type renvoie à une catégorie d'exercice existante, sans en créer de nouvelle. |
| `entryMode` | `quick`, `detailed`, `duplicate`. |
| `duplicatedFrom` | Source d'une copie : séance ou réalisation, et son nom. Informatif seulement. |
| `context` | Programme actif à la date (identifiant, version, semaine). Sert à l'analyse ; jamais à l'adhérence. |

Pour un supplémentaire, les champs existants ont les valeurs suivantes :
- `sessionId` = `extra-…`, unique et jamais présent dans un programme ;
- `programId` = `''` ;
- `programVersion` = 0 et `weekNumber` = 0 ;
- `plannedDate` est absent ;
- `plannedSnapshot` contient la définition saisie, vide en saisie rapide.

Conséquences :
- un supplémentaire n'est **jamais supprimé avec un programme** ;
- il n'est **jamais pris pour une séance prescrite** ;
- une version antérieure de l'application qui relirait ces données l'ignore dans le programme et le compte dans ses calculs par date.

## 2. Interface

- **« + Ajouter »** dans la carte « À faire aujourd'hui ».
  - Présent un jour de séance, un jour de repos, avec plusieurs séances, et **sans programme actif** (carte « À faire aujourd'hui » au-dessus de l'accueil).
  - Il n'ajoute aucune hauteur à l'écran.
- Programme :
  - **« Ajouter un entraînement »** dans chaque semaine dépliée ;
  - dans le détail d'une séance, **« Ajouter un entraînement »** (à sa date) et **« Dupliquer en supplémentaire »**.
- **Choix du mode** : date de réalisation (aujourd'hui ou passée), restrictions actives, puis trois modes.
  - **Saisie rapide** : nom, date, type, durée réelle, RPE réel, commentaire. Une valeur vide reste « non renseignée », jamais 0 ni estimée. Tout se complète plus tard.
  - **Séance détaillée** : même éditeur que les séances du programme (blocs, exercices, séries, charges, distances, durées). Il ouvre ensuite **le carnet existant** : check-in avant séance, séries, minuteur facultatif, bilan de fin. Aucun chronomètre n'est imposé.
  - **Duplication** : séance du programme ou de l'historique, copiée avec **de nouveaux identifiants**. Aucun résultat, série réalisée, check-in ni donnée physiologique n'est copié, et l'original n'est pas modifié.
- **Gestion** :
  - plusieurs supplémentaires par jour ;
  - saisie rétroactive ;
  - modification après enregistrement (champs rapides, ou contenu en conservant les résultats déjà saisis) ;
  - reprise d'une séance commencée (carte « Séance en cours ») ;
  - suppression avec confirmation ;
  - restrictions actives affichées à la création et pendant le carnet.
- **Affichage** avec une étiquette discrète « Supplémentaire » (contour pointillé). Ces entraînements ne sont jamais présentés comme prescrits.
  - **Aujourd'hui** : pastille compacte « + n suppl. », placée sur la même ligne que la pastille de restriction pour préserver le premier écran.
  - **Aperçu de la semaine** : marque « + » sur le jour et compteur « x/y réalisées · +n suppl. ».
  - **Programme** : supplémentaires listés dans la semaine correspondant à leur date, et compteur « x/y · +n ».
  - **Progression › Séances** (nouvel onglet) : historique de toutes les séances (filtre toutes / programmées / supplémentaires) et statistiques par type sur 28 jours.
  - **Coaching** : texte « x/y séances programmées réalisées · +n séances supplémentaires · t entraînements réalisés au total », adhérence, liste des supplémentaires, totaux de charge et de durée.
  - **Résumé** de séance : type, étiquette, mention « non prescrit, hors adhérence », et source d'une copie.

## 3. Statistiques et Readiness

Ce qui **compte les supplémentaires** sans rien modifier, parce que ces calculs travaillent déjà par date réelle :
- Readiness (charge aiguë et chronique : durée réelle × RPE réel, règles 1.1 inchangées) ;
- analyses croisées Sport & Wellness ;
- tendances ;
- progression par exercice (Force, Course, HYROX) ;
- indicateurs de vigilance.

Bilan hebdomadaire (`weekMetrics`) :
- **progression** (meilleure charge, allure) : supplémentaires inclus ;
- **`totals`** : toutes les séances, sans double comptage ;
- **`extra`** : détail des supplémentaires.

Les champs historiques du résumé (prévues, complétées, modifiées, sautées, non réalisées, volume, durée) gardent **leur sens d'origine : séances programmées uniquement**.

**Adhérence** = (complétées + modifiées) / prévues, séances programmées seulement. Les supplémentaires ne sont ni au numérateur ni au dénominateur.

**Valeurs manquantes** : une durée ou un RPE non saisis ne sont jamais estimés. La charge d'un entraînement n'est calculée que si les deux sont présents. Les compteurs « calculable n/m » le signalent.

**Pas de confusion** avec les activités de récupération (Wellness) ni avec la réhabilitation : stores différents, non modifiés.

## 4. Contrat JSON du bilan : 1.5 → 1.6 (rétrocompatible)

Le bilan 1.5 ne pouvait pas représenter un entraînement **sans séance prescrite** :
- `results[]` décrit les séances prévues ;
- `summary` ne distingue pas la charge totale.

La RC4 propose donc une évolution **1.6 additive**, documentée dans `SPECIFICATION-FORMATS.md` § 7.6 :
- `additionalSessions[]` : entraînements ajoutés spontanément, avec `kind: "extra"`, type, date, mode, source d'une copie, contexte, charge, check-in, bilan, exercices et scores ;
- `summary.additional` : nombre de supplémentaires, durée, charge, volume ;
- `summary.totals` :
  - séances programmées réalisées, supplémentaires réalisées et total ;
  - **adhérence** ;
  - durée, **charge réelle totale**, volume et course ;
- `comparison[].additional`.

Rien n'est retiré ni renommé : **un bilan 1.5 reste valide avec le schéma 1.6** (vérifié par `verify-formats.ts` et par E13). Le schéma 1.5 est figé dans `schemas/historique/weekly-report-1.5.schema.json`. Les contrats programme 1.0 et ajustement 1.0 sont inchangés.

L'instruction au coach ajoute une phrase sur les supplémentaires **seulement s'il y en a** dans la semaine.

Le changement est mis en œuvre dans la RC4 pour que vous puissiez le valider en même temps que le reste. Si vous préférez rester en 1.5, il suffit de ne pas valider ce point : le retour à 1.5 se fait en retirant ces champs.

## 5. Corrections associées

- L'éditeur de séance signale que « Modifier » remplace la séance prescrite et propose « Ajouter un entraînement ». Il demande confirmation si la date choisie sort de la semaine de la séance.
- Programme : mention « Datée hors de la semaine n » pour les séances concernées, y compris celles créées par l'ancien contournement.
- Éditeur : le panneau d'un exercice ne se referme plus pendant la saisie de son nom.
- Aujourd'hui : le sélecteur de séances d'un jour ne réapparaît plus au retour sur l'écran.
- Aujourd'hui, jour de repos : la note à côté de « Commencer plus tôt » devient « Date prévue conservée ; date réelle notée à part. ». La phrase complète reste au survol et le comportement D02 est inchangé.
  - Raison : un jour de repos, sur iPhone SE et avec le bandeau de démo, les check-ins dépassaient de 13 px sous la barre du bas.
  - Ce défaut existait déjà dans la RC3. Il n'était pas détecté parce que le test du premier écran tournait les jours de séance.

## 5 bis. Stabilité des tests

L'exécution du 18 décembre, un vendredi (jour de repos dans la démo), a révélé que trois anciennes suites dépendaient du jour d'exécution. La RC3 échoue de la même façon ce jour-là ; il ne s'agit donc pas d'une régression de la RC4.

| Suite | Problème | Correction |
|---|---|---|
| `e2e-v11` 9b | Le bilan exporté n'était pas celui de la semaine de la séance enregistrée. Un jour de repos, « Commencer plus tôt » démarre la séance de la semaine suivante. | Le test se place sur la semaine qui contient la séance. |
| `e2e-v113` 13 | Le « jour de repos passé » pouvait être aujourd'hui, donc concerné par une modification « à partir d'aujourd'hui ». | Choix d'un jour strictement passé. |
| `e2e-rc2` T1 et T5 | Les tests supposaient un jour de séance. | Dates fixées : jeudi pour la séance, vendredi pour le repos. Nouveau test **T1b** : premier écran d'un jour de repos sur les trois tailles d'iPhone. |

Aucune vérification n'a été retirée ni assouplie.

## 6. Intégrité

- Aucune migration : un supplémentaire n'utilise que des champs facultatifs ajoutés au store `logs` existant.
- Sauvegarde et restauration : les supplémentaires sont dans `logs`, donc sauvegardés et restaurés comme le reste (test E14). Les anciennes sauvegardes, y compris celles de la 1.0, se restaurent toujours.
- Migration **directe depuis la version publiée 1.1.0** (IndexedDB v1 → v5), sans version intermédiaire, testée avec des données ayant subi le contournement (test M1). Toutes les données sont identiques et l'ajout d'un supplémentaire est possible immédiatement.
- Aucune association automatique d'une réalisation à une séance prescrite d'après la date.
- Données de démonstration : inchangées. Un supplémentaire saisi pendant la démo est une donnée personnelle et n'est pas supprimé avec la démo.

## 7. Fichiers

**Nouveaux** :
- `src/logic/extra.ts`, `src/screens/Extra.tsx` ;
- `scripts/e2e-rc4.mjs` ;
- `schemas/historique/weekly-report-1.5.schema.json` ;
- `examples/exemple-bilan-v1.6-supplementaires.json` / `.md` (bilan réellement exporté par le test E13, données fictives) ;
- `docs/DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`, `docs/RAPPORT-MODIFICATIONS-RC4.md`.

**Modifiés** :
- `src/types.ts`, `src/nav.ts`, `src/App.tsx` ;
- `src/logic/review.ts`, `src/logic/export.ts` ;
- `src/screens/Today.tsx`, `Program.tsx`, `Workout.tsx`, `Coaching.tsx`, `Progress.tsx`, `src/styles.css` ;
- `package.json` (version `1.1.5-rc.4`) ;
- `schemas/weekly-report.schema.json` ;
- `scripts/test-all.mjs`, `scripts/verify-formats.ts` ;
- `scripts/e2e-v114.mjs` (version de bilan attendue : 1.6) ;
- `scripts/e2e-v11.mjs`, `scripts/e2e-v113.mjs`, `scripts/e2e-rc2.mjs` (indépendance vis-à-vis de la date ; T1b) ;
- la documentation.

L'exemple `exemple-bilan-complet-v1.5.*` est déplacé dans `examples/historique/`.
