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

## 3. Décisions V1.2.0 en attente de validation

Elles sont présentées dans `RAPPORT-V1.2.0.md` § 6 (branche Nutrition) : D-N1 (navigation sans 6ᵉ onglet), catégories Déjeuner / Dîner / Souper, sauvegarde 1.1, version `1.2.0-rc.1`, menu de démonstration, gestion des chevauchements.

Autre point ouvert : les catégories « Avant l'entraînement » et « Pendant l'entraînement » sont affichées comme des **collations** sur les pastilles de recettes (icône pomme). C'est une **proposition** à confirmer.

## 4. Historique

| Date | Décision | Statut |
|---|---|---|
| 2026-12-19 | Bug du sauna : garder la pastille seule, ne pas corriger. | **Remplacée** par DEV-02 (même jour). |
