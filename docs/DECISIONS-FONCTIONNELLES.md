# HYBRID 2027 — Décisions validées

> **Document actif.** Registre des décisions validées par l'utilisatrice, qui servent de référence pour Claude Code et ChatGPT.
> **Règle :** toute nouvelle décision validée est ajoutée ici, avec sa date et son statut, dans le même commit que le travail qui l'applique. Une décision n'est jamais effacée. Si elle change, on la marque « remplacée par … ».
> Les choix techniques internes de la Nutrition (D-N1 à D-N10) sont consignés dans `NUTRITION-ARCHITECTURE.md` § 8 (branche Nutrition).

Statuts : **Validée** · **Proposition** (pas encore validée par l'utilisatrice) · **Remplacée**.

## 1. Développement et collaboration (validées le 2026-12-19)

| N° | Décision | Statut | Suivi |
|---|---|---|---|
| DEV-01 | Évaluer la possibilité de rendre le dépôt GitHub privé. | Validée (évaluation) | Options présentées le 2026-12-19 dans [`PUBLICATION-GITHUB.md`](PUBLICATION-GITHUB.md) § 4. **Aucun changement de visibilité sans autorisation.** |
| DEV-02 | Corriger le bug du sauna sur une branche indépendante. | Validée | Remplace le choix du 2026-12-19 au matin (« garder la pastille seule, ne pas corriger »). Branche `correctif/v1.1.5-sauna`. |
| DEV-03 | Conserver les aperçus Claude (artefacts) comme environnement de prévisualisation pour le moment. | Validée | Limites : pas de téléchargement (donc pas d'export de sauvegarde), pas de service worker, pas de vraie installation sur l'écran d'accueil. |
| DEV-04 | Finaliser la V1.1.5 stable avant toute publication Nutrition en production. | Validée | Voir [`ROADMAP.md`](ROADMAP.md). |
| DEV-05 | GitHub est la source de vérité unique du projet. | Validée | Les documents de référence vivent dans le dépôt. Plus de paquet ZIP documentaire systématique : seulement en dépannage, si ChatGPT ne peut pas lire GitHub. |
| DEV-06 | Prévoir des tests WebKit et des contrôles automatisés avant publication. | Validée | WebKit ne remplace pas la validation sur un vrai iPhone. État réel dans [`RAPPORT-TESTS.md`](RAPPORT-TESTS.md). |

## 2. Nutrition (validées, à réaliser dans leur incrément)

À ne pas développer avant l'incrément indiqué. Le détail d'implémentation n'est **pas** encore décidé, sauf mention contraire.

| N° | Décision | Incrément prévu |
|---|---|---|
| NUT-01 | L'écran Nutrition quotidien présente le journal alimentaire, avec les repas à cocher, **avant** le résumé des macros. | V1.2.1 |
| NUT-02 | Cocher une case confirme immédiatement la consommation de la portion prévue. La consommation reste modifiable ensuite. | V1.2.1 |
| NUT-03 | Un repas non documenté reste « non renseigné ». Une confirmation rétroactive et une action explicite « Tout mangé comme prévu » sont disponibles. | V1.2.1 |
| NUT-04 | Le menu hebdomadaire comporte trois sous-sections, accessibles par des pastilles : Menu, Recettes et Épicerie. | V1.2.4 |
| NUT-05 | La liste d'épicerie regroupe tous les repas et collations de la semaine, selon les quantités réellement nécessaires à la préparation familiale, sans compter deux fois les restants. | V1.2.4 |
| NUT-06 | On peut cocher les articles déjà disponibles. Aucun inventaire permanent du garde-manger n'est requis. | V1.2.4 |
| NUT-07 | La liste d'épicerie sauvegardée ne change pas quand le menu est modifié. Son actualisation est manuelle. | V1.2.4 |
| NUT-08 | La liste d'épicerie doit pouvoir s'imprimer ou s'exporter en PDF. | V1.2.4 |

### Propositions non validées (à confirmer avant leur incrément)

- **P-NUT-A.** L'incrément de NUT-04 est déduit de la feuille de route (« épicerie » = V1.2.4). Si l'onglet « Recettes » doit arriver plus tôt, il faut le décider.
- **P-NUT-B.** Le PDF de NUT-08 serait produit par l'impression du navigateur (« Imprimer › Enregistrer en PDF »), sans bibliothèque ni serveur, pour rester local-first.
- **P-NUT-C.** Une confirmation rétroactive (NUT-03) serait possible sur les 7 derniers jours. La limite exacte est à décider.

## 2 bis. Navigation (orientation validée le 2026-12-19, implémentation en attente)

Validées par l'utilisatrice et ChatGPT comme **orientation**. **Rien n'est implémenté** : le développement attend la validation de l'analyse d'impacts (§ 2 ter) par ChatGPT et l'utilisatrice.

| N° | Décision | Incrément prévu |
|---|---|---|
| NAV-01 | Les 5 onglets principaux deviennent **Aujourd'hui · Programme · Nutrition · Wellness · Coaching**. Progression n'est plus un onglet principal, et ses fonctionnalités sont redistribuées. | V1.2.1 |
| NAV-02 | **Aujourd'hui** : actions quotidiennes, entraînement prévu, check-ins, Readiness, Nutrition quotidienne, rappels et restrictions. | V1.2.1 |
| NAV-03 | **Programme** : planification, historique des séances (programmées et supplémentaires), performances sportives (Force, Course, HYROX), références sportives, tests et compétitions. Organisation cible proposée : trois sous-sections, **Planification · Historique · Performances**. | V1.2.1 |
| NAV-04 | **Nutrition** : journal alimentaire, menus, recettes, épicerie, et toutes les fonctionnalités de la feuille de route Nutrition. La **composition corporelle** y entre à partir de la V1.2.7, en réutilisant l'existant (écran, calculs, import CSV). | V1.2.1, puis V1.2.7 |
| NAV-05 | **Wellness** : fonctionnalités actuelles, analyses croisées Sport & Wellness dans **Tendances**, et références de santé et de physiothérapie, selon ce que le modèle existant permet. | V1.2.1 |
| NAV-06 | **Coaching** : bilans hebdomadaires, analyses globales, objectifs et ajustements, échanges avec le coach IA. | V1.2.1 |
| NAV-07 | **Séquencement et garde-fous.** V1.1.5 : aucun changement de navigation. V1.2.0 : suite de la validation. V1.2.1 : nouvelle navigation et journal, sous réserve de l'analyse d'impacts. V1.2.7 : composition corporelle dans Nutrition. V1.2.8 : analyses croisées Sport, Wellness et Nutrition. **Aucune fonctionnalité ne devient inaccessible.** On ne supprime aucune donnée historique et on ne redéveloppe aucun moteur de calcul. L'import CSV existant est conservé. Pas de migration de données pour la seule navigation, sauf nécessité démontrée. Les bilans, l'analyse et les règles de confidentialité sont préservés. Le périmètre des autres incréments Nutrition ne change pas. | — |

NAV-01 remplacera, à la V1.2.1, la décision technique D-N1 de la V1.2.0 (« pas de 6ᵉ onglet, Nutrition ouverte depuis Aujourd'hui et Coaching »). Les deux gardent cinq onglets.

## 2 ter. Analyse d'impacts de la navigation (2026-12-19, sur `main` = 1.1.5-rc.4)

### Dépendances de Progression (`src/screens/Progress.tsx`, 321 lignes)

| Sous-vue actuelle | Composant | Destination cible | Travail |
|---|---|---|---|
| Force | `Strength` | Programme › Performances | Déplacer l'appel du composant, sans toucher au calcul |
| Course | `Running` | Programme › Performances | Idem |
| HYROX | `Hyrox` | Programme › Performances | Idem |
| Composition | `Body` + `BodyCompSheet` + import CSV (`parseBodyCompCSV`) | Nutrition (V1.2.7) ; **avant, voir P-NAV-A** | Idem |
| Références | `References` (store `references`, types `vo2max`, `competition`, `test`, `physio`, `health`) | Sport (vo2max, compétition, test) → Programme › Performances ; santé (physio, health) → Wellness | Deux vues filtrées sur **le même store**. Aucune migration. |
| Sport & Wellness | `CrossTab` (déjà dans `Insights.tsx`, moteur `logic/insights.ts`) | Wellness › Tendances | Le rebranchement `registerCrossOpener` pointe aujourd'hui vers l'onglet Progression |
| Séances | `SessionsHistory` (`Extra.tsx`) | Programme › Historique | Déplacer l'appel du composant |

### Routes, liens et points d'entrée

- `src/nav.ts` : le type `Tab` contient `'progress'`. On le remplace par `'nutrition'`. L'onglet actif **n'est pas enregistré** (ni localStorage, ni IndexedDB), donc rien à migrer.
- `src/App.tsx` : tableau `TABS` (libellé, icône) et `case 'progress'`.
- `Progress.tsx` l. 39 : `registerCrossOpener(...)`, utilisé par les liens « analyses croisées » de Tendances.
- Branche Nutrition : les points d'entrée actuels (bouton bol d'Aujourd'hui, carte Coaching) deviennent des raccourcis vers l'onglet Nutrition.
- Textes : « Progression » reste le nom de la section 6 du bilan (`export.ts`, progression des charges), de la carte Coaching « Progression des charges » et d'une question adaptative. Ce sont des **titres de contenu**, pas des liens : aucun changement requis.

### Données, sauvegardes, contrats JSON

**Aucun impact.** Les stores (`bodycomp`, `references`, `logs`…), la sauvegarde `hybrid2027.backup`, le bilan `hybrid2027.weeklyReport` et ses options d'export (`bodyComp`, `references`, `sensitiveReferences`, `cycle`) ne dépendent pas de l'écran. Pas de nouveau `schemaVersion`, pas de migration IndexedDB.

**Références sensibles :** le drapeau `sensitive` par entrée (coché d'office pour physio et santé) et l'exclusion par défaut des exports (`sensitiveReferences: false`) restent inchangés. Les deux vues filtrées doivent garder la case « sensible » et la mention d'exclusion.

### Tests touchés (ajustement de navigation, couverture inchangée)

`e2e.mjs` (critère 9), `e2e-rc1.mjs` (R8, et la boucle des 5 onglets), `e2e-rc2.mjs` (boucle des onglets), `e2e-rc4.mjs` (Progression › Séances, 3 endroits), `e2e-v113.mjs`, `e2e-v114.mjs` (aide « Croisées »), `screens-rc1.mjs` et, sur la branche Nutrition, `e2e-v120.mjs` (N20 et N21). Méthode proposée : une table de correspondance « ancien chemin → nouveau chemin », comme celle déjà utilisée pour Wellness (`WMAP` dans `e2e-v111`). Ainsi, les tests de migration qui commencent sur une ancienne version publiée continuent de fonctionner.

### Risques

1. **Surcharge de Programme.** Avec 3 sous-sections, et des onglets internes dans Performances (Force · Course · HYROX · Références), on aurait deux niveaux d'onglets. Atténuation : Planification reste l'écran actuel, inchangé et ouvert par défaut.
2. **Composition corporelle entre la V1.2.1 et la V1.2.7** : elle ne doit pas devenir inaccessible (P-NAV-A).
3. **Habitudes** : l'utilisatrice cherchera Progression. Atténuation : un message ou un raccourci la première fois (P-NAV-E).
4. **Tests** : beaucoup de scripts naviguent par le libellé « Progression ». On les adapte sans réduire la couverture.

### Stratégie de transition minimale proposée (V1.2.1)

On déplace les composants existants sous les nouveaux onglets. On ne les réécrit pas, on ne touche à aucun calcul, à aucun store ni à aucun format. On supprime ensuite `ProgressScreen`, qui ne sert plus que de conteneur.

### Décisions supplémentaires à valider (propositions)

- **P-NAV-A.** Composition corporelle de la V1.2.1 à la V1.2.7 : (a) **Programme › Performances › Composition**, temporairement (recommandé : zéro développement, accès conservé) ; (b) Wellness ; (c) Nutrition dès la V1.2.1, telle quelle. L'option (c) avancerait la V1.2.7.
- **P-NAV-B.** Références : séparer par type, sport dans Programme et santé dans Wellness, en gardant un seul store. Les VO2 max vont côté sport.
- **P-NAV-C.** Programme › Performances : sous-onglets Force · Course · HYROX · Références.
- **P-NAV-D.** Programme s'ouvre sur Planification (l'écran actuel).
- **P-NAV-E.** Un rappel unique « Progression a déménagé » après la mise à jour. Il ne serait pas enregistré dans les données exportées.

## 3. Décisions V1.2.0 en attente de validation

Elles sont présentées dans `RAPPORT-V1.2.0.md` § 6 (branche Nutrition) : D-N1 (navigation sans 6ᵉ onglet), catégories Déjeuner / Dîner / Souper, sauvegarde 1.1, version `1.2.0-rc.1`, menu de démonstration, gestion des chevauchements.

Autre point ouvert : les catégories « Avant l'entraînement » et « Pendant l'entraînement » sont affichées comme des **collations** sur les pastilles de recettes (icône pomme). C'est une **proposition** à confirmer.

## 4. Historique

| Date | Décision | Statut |
|---|---|---|
| 2026-12-19 | Bug du sauna : garder la pastille seule, ne pas corriger. | **Remplacée** par DEV-02 (même jour). |
