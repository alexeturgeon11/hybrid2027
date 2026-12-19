# Correction `readiness-1.1` : charge d'entraînement quand l'historique fait moins de 28 jours

> **Statut : VALIDÉE (décision D01) et APPLIQUÉE dans l'application `1.1.5-rc.3`** (`READINESS_VERSION = 'readiness-1.1'`, `src/logic/readiness.ts › loadStat`). Paramètres retenus :
> - D0 = première séance réalisée et enregistrée ;
> - 14 jours minimum, 4 séances calculables minimum, 75 % des séances calculables ;
> - référence partielle de 14 à 27 jours, complète à 28 jours ;
> - poids de la charge maintenu à 10 % ; scores historiques conservés avec leur version.
>
> Couverture par `scripts/test-readiness.ts` (19 vérifications). Ce document reste la description de référence de la correction.

## 1. Comportement actuel (`readiness-1.0`)

Pour le jour évalué J (`src/logic/readiness.ts`, fonction `loadStat`) :

- **Charge de séance** = durée réelle (min) × RPE de séance, pour chaque séance réalisée.
- **Charge aiguë** = somme des charges de J-7 à J-1.
- **Charge chronique hebdomadaire** = somme des charges de J-28 à J-1, **divisée par 4**.
- **Rapport** = aiguë ÷ chronique, puis sous-score : rapport ≤ 1 → 100 ; 1,5 → 50 ; ≥ 2 → 0 (linéaire entre ces points).
- La dimension n'est disponible qu'avec **au moins 4 séances** chargées sur 28 jours, représentant au moins 75 % des séances réalisées.

## 2. Problème identifié

La division par 4 suppose 28 jours d'historique. Tant que l'application est utilisée depuis moins de 28 jours, les jours **antérieurs au début de l'utilisation** sont comptés comme des jours sans charge, c'est-à-dire comme du repos. La moyenne de référence est alors sous-estimée et le rapport surestimé : un entraînement parfaitement régulier apparaît comme une **forte hausse de charge**. Le sous-score charge chute, ce qui abaisse le Readiness pendant les 2 à 4 premières semaines.

## 3. Formule proposée (`readiness-1.1`)

- **Début d'utilisation** (D0) = date de la **première séance réalisée** enregistrée.
- **Jours observés** = jours de la fenêtre J-28 à J-1 **postérieurs ou égaux à D0**, soit `n = min(28, J − D0)`.
- **Charge aiguë** = somme des charges de J-7 à J-1 (inchangé).
- **Charge chronique hebdomadaire** = somme des charges des jours observés × 7 ÷ n.
  - Avec 28 jours observés, c'est exactement la formule 1.0 (somme ÷ 4).
- **Rapport et sous-score** : inchangés.
- **Conditions de disponibilité** :
  - **au moins 14 jours observés** (deux semaines complètes, pour que la fenêtre aiguë ne représente pas plus de la moitié de la référence) ;
  - au moins 4 séances chargées, représentant au moins 75 % des séances réalisées sur les jours observés (inchangé).
- **Affichage** : entre 14 et 27 jours, le détail indique « référence de charge partielle (n jours) ».

### Règles de comparaison des fenêtres

| Règle | 1.0 | 1.1 proposée |
|---|---|---|
| Fenêtre aiguë | J-7 à J-1 (jour J exclu) | identique |
| Fenêtre chronique | J-28 à J-1, toujours divisée par 4 | J-28 à J-1, limitée aux jours depuis D0, ramenée à 7 jours (× 7 ÷ n) |
| Chevauchement | la fenêtre aiguë est incluse dans la chronique | identique (rapport « couplé » conservé) |
| Jours antérieurs à D0 | comptés comme 0 (repos implicite) | **exclus**, jamais comptés comme du repos |

### Jours sans entraînement et jours non renseignés

- **Jour sans séance après D0** : charge 0. C'est un vrai jour de repos, ou une séance non enregistrée, ce que l'application ne peut pas distinguer (limite déjà présente en 1.0).
- **Séance sautée** : charge 0.
- **Séance réalisée sans durée ou sans RPE** : charge **inconnue**. Elle est exclue des sommes et compte dans la règle des 75 %. Si trop de séances sont incomplètes, la dimension est indisponible.
- **Avant D0** : hors calcul.

## 4. Exemples

Entraînement **régulier** : 3 séances par semaine de 60 min à RPE 7 (420 u.a. chacune, 1 260 u.a. par semaine). « Historique » = nombre de jours entre la première séance et le jour évalué.

| Historique | Séances sur 28 j | Aiguë (7 j) | Somme | 1.0 : chronique (÷ 4) → rapport → sous-score | 1.1 : chronique (× 7 ÷ n) → rapport → sous-score |
|---|---|---|---|---|---|
| 3 jours | 2 | 840 | 840 | indisponible (< 4 séances) | indisponible (3 / 14 jours) |
| 7 jours | 3 | 1 260 | 1 260 | indisponible (< 4 séances) | indisponible (7 / 14 jours) |
| 14 jours | 6 | 1 260 | 2 520 | 630 → **2,0 → 0** | 1 260 → **1,0 → 100** |
| 21 jours | 9 | 1 260 | 3 780 | 945 → **1,33 → 67** | 1 260 → **1,0 → 100** |
| 28 jours | 12 | 1 260 | 5 040 | 1 260 → 1,0 → 100 | 1 260 → 1,0 → 100 (identique) |

La correction ne masque pas une **vraie hausse** de charge :

| Situation | 1.0 | 1.1 |
|---|---|---|
| 21 jours : 900, 900, puis 1 800 u.a. la 3ᵉ semaine | 3 600 ÷ 4 = 900 → 2,0 → **0** | 3 600 × 7 ÷ 21 = 1 200 → 1,5 → **50** |
| 28 jours : 900, 900, 900, puis 1 800 u.a. | 4 500 ÷ 4 = 1 125 → 1,6 → **40** | identique → **40** |

**Effet sur le score global** (exemple : les 6 autres dimensions donnent 70/100, avec 90 % de couverture) :
- 14 jours : 1.0 donne (70 × 90 + 0 × 10) ÷ 100 = **63** ; 1.1 donne (70 × 90 + 100 × 10) ÷ 100 = **73** ;
- 21 jours : 1.0 donne **70** ; 1.1 donne **73** ;
- 28 jours et plus : identique.

## 5. Conséquences

- **Nombre minimal de jours** : 14 jours observés depuis la première séance, en plus des 4 séances chargées.
- **Couverture du score** :
  - entre le 8ᵉ et le 13ᵉ jour environ (dès que 4 séances existent ; au rythme de 3 séances par semaine), la dimension charge devient **indisponible**, alors qu'elle était disponible mais biaisée : couverture − 10 points, et le poids est redistribué comme pour toute donnée manquante ;
  - de 14 à 27 jours : disponible et non biaisée ;
  - au-delà de 28 jours : aucun changement.
- **Scores historiques** :
  - nouvelle version `readiness-1.1` ;
  - les scores déjà conservés en `readiness-1.0` ne sont **jamais réécrits** : ils restent affichés avec leur version, et le calcul 1.1 apparaît à côté ;
  - les nouveaux jours sont calculés en 1.1 ;
  - **Cas particulier** : votre iPhone utilise aujourd'hui la version 1.1.0, qui n'a aucun score Readiness. Si la correction est validée **avant** la publication de la version stable, tous vos scores seront calculés directement en 1.1, sans coexistence de versions.
- **Contrat JSON** : aucun changement. Le bilan 1.5 transporte déjà `algorithmVersion` par jour.

## 6. Décision demandée

- **Valider** : la correction est appliquée dans la version stable `1.1.5`, avec tests (exemples ci-dessus reproduits automatiquement) et documentation mise à jour.
- **Refuser** : `readiness-1.0` est conservé. La limite reste documentée (`READINESS.md`, §10).
- **Variante possible** : définir D0 comme le premier jour d'utilisation de l'application (premier check-in ou première séance), plutôt que la première séance réalisée.
