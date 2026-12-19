# Rapport des modifications — RC2 (`1.1.5-rc.2`)

Base : RC1 `1.1.5-rc.1`, acceptée dans son orientation générale. Objectif : faire de l'écran Aujourd'hui un **plan de match** orienté action, sans nouvelle fonctionnalité et sans changement de données ni de contrat.

## 1. Écran Aujourd'hui

| Ordre | Section | Changement |
|---|---|---|
| 1 | **À faire aujourd'hui** | Carte compacte : nom, durée, RPE cible, statut, **Commencer** et **Détail** côte à côte. Pastille jaune « n restriction(s) active(s) · n exercice(s) concerné(s) » (≥ 36 px de haut), qui ouvre le détail de la séance où la restriction reste affichée. Plusieurs séances le même jour : une ligne et un bouton par séance. Sans séance : carte « Jour de repos » avec la prochaine séance (lien et Commencer, comportement existant conservé). |
| 2 | **Aperçu de la semaine** | Remplace les grandes cartes : 7 jours (lettre + date), jour actuel encadré, jours de repos grisés, une pastille de statut par séance (✓ réalisée, ✓ violet modifiée, ✕ sautée, ! non réalisée, … en cours, cercle vide à venir), compteur « réalisées / prévues ». Un toucher ouvre la séance ; avec plusieurs séances, une feuille propose le choix ; un jour de repos affiche « jour de repos ». Avant le début ou après la fin du programme, c'est la première ou la dernière semaine du programme qui est affichée. La progression détaillée (phase, semaine n/total) reste dans Programme. |
| 3 | **Check-ins** | Deux cartes Matin / Soir côte à côte, avec statut réel : non renseigné, « Partiel · x/y », complété (mêmes champs qu'avant : 9 le matin, 7 le soir). Un toucher ouvre directement le bon formulaire, enregistré automatiquement. |
| 4 | **Restrictions actives** | Section compacte affichée seulement si une restriction est active ; « Détails › » ouvre Corps & Soins › Soins & Réhab › Restrictions. Jamais masquée par le Readiness. |
| 5 | **Réhabilitation** | Inchangée (case à cocher, occurrences multiples, ✎), avec en plus le résumé « x/y aujourd'hui ». Aucune règle de prescription modifiée. |
| 6 | **Symptômes à suivre** | Inchangée : pastilles d'intensité, Nouveau, Résolu, section repliable. |
| 7 | **Activités favorites** | Inchangée : un toucher par activité. |
| 8 | **Readiness** | Ligne compacte : jauge, score ou « Non calculable », interprétation, confiance et couverture (« peu fiable » si faible), « Détail › » vers Wellness › Tendances › Readiness, où restent explications, données manquantes, références et calcul. |
| 9 | **Signaux de vigilance** | Section distincte, seulement s'il y en a (3 au maximum, et la recommandation de consulter si nécessaire). Ils n'apparaissent plus dans la carte Readiness d'Aujourd'hui : plus de répétition. |

Autres ajustements :
- bandeau de démonstration réduit à une ligne ;
- marges verticales réduites sur Aujourd'hui (taille des caractères et des zones tactiles conservée) ;
- correction d'un décalage vertical de la deuxième carte dans les grilles (aussi visible dans Tendances › Aperçu).

## 2. Premier écran sans défilement (mesuré)

Mesure faite avec le bandeau « Démo fictive » et les zones de sécurité iOS simulées (encoche en haut, barre d'accueil en bas). « Bas des check-ins » = position du bas des cartes Matin et Soir ; « Barre » = haut de la barre d'onglets.

| Appareil (Chromium, émulation) | Bas des check-ins | Barre d'onglets | Résultat |
|---|---|---|---|
| iPhone SE (375 × 667) | 589 px | 602 px | séance, Commencer, semaine et check-ins visibles |
| iPhone 13/14 (390 × 844) | 616 px | 745 px | visibles, avec de la marge |
| iPhone Pro Max (430 × 932) | 628 px | 833 px | visibles, avec de la marge |

Sans le bandeau de démonstration, il reste environ 50 px de plus. Une séance en cours ajoute une carte de reprise au-dessus : sur iPhone SE, les check-ins passent alors sous le pli.

## 3. Fichiers modifiés

- `src/screens/Today.tsx` : nouvelles sections `PlanCard`, `WeekPreview`, `DayChooser`, `CheckinCards`, `TodayRestrictions`, `ReadinessBottom` ; `RehabSection` avec résumé.
- `src/screens/Care.tsx` : `RestrictionsBanner` accepte `compact`.
- `src/styles.css` : styles RC2 (`.week7`, `.d7`, `.ci`, `.demo-line`, espacements d'Aujourd'hui, correction des grilles).
- `package.json` : `1.1.5-rc.2`.
- Tests :
  - `scripts/e2e-rc2.mjs` : nouvelle suite, 14 vérifications ;
  - `scripts/test-all.mjs` : intègre la suite RC2 ;
  - adaptations sans retrait d'assertion : `e2e.mjs` (aperçu 7 jours au lieu des cartes), `e2e-v11.mjs` (séance non réalisée via l'aperçu 7 jours), `e2e-v114.mjs` (Readiness compact en bas), `e2e-rc1.mjs` (nouvel ordre, version lue dans `package.json`).
- Documentation : `CHANGELOG.md`, `README.md`, `docs/GUIDE.md`, `docs/FONCTIONNALITES.md`, `docs/VALIDATION-MANUELLE.md`, `docs/RAPPORT-TESTS.md`, `docs/PUBLICATION-GITHUB.md`, `docs/MIGRATIONS.md`, `docs/SPECIFICATION-FORMATS.md` (mention RC2), `docs/READINESS.md` (renvoi) ; nouveaux : `docs/READINESS-CORRECTION-1.1.md` et ce rapport.

**Inchangés** : modèle de données (base v5), migrations, contrats JSON (programme 1.0, ajustement 1.0, bilan 1.5), algorithme et pondérations du Readiness (`readiness-1.0`), règles de réhabilitation, Wellness, Programme, Progression, Coaching.

## 4. Tests

`npm test` : **11/11 étapes, 151/151 vérifications**, aucune erreur dans la console, aucune requête externe (Chromium). WebKit et Safari réel : **non exécutés** (voir `RAPPORT-TESTS.md`).

Pendant la RC2, les tests ont détecté une **régression**, corrigée avant livraison. Avant le début du programme, la première version de la RC2 n'affichait plus la première semaine du programme ni le bouton Commencer de la prochaine séance. Ce comportement existant est rétabli et vérifié (V1.0 › 2, 3, 7, 8).

## 5. Versions et étiquettes

- Version candidate `1.1.5-rc.2` ; version stable prévue `1.1.5` ; étiquette `v1.1.5`.
- Vérifié sur le dépôt `alexeturgeon11/hybrid2027` : **aucune étiquette existante**, donc aucun conflit.
- Contrat `weeklyReport` 1.5 conservé à l'identique.

## 6. Décisions à valider

1. **Jour de repos** : la carte garde un accès à la prochaine séance, avec un bouton Commencer (comportement existant). Une carte réduite au seul message « Jour de repos » le supprimerait.
2. **Avant le début du programme** : l'aperçu montre la semaine 1 du programme (« du … »), plutôt que la semaine civile, qui serait vide.
3. **Correction `readiness-1.1`** : voir `READINESS-CORRECTION-1.1.md`. Non appliquée ; à décider avant la version stable.
