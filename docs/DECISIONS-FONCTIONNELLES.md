# HYBRID 2027 — Décisions validées

> **Document actif.** Registre des décisions validées par l'utilisatrice, qui servent de référence pour Claude Code et ChatGPT.
> **Règle :** toute nouvelle décision validée est ajoutée ici, avec sa date et son statut, dans le même commit que le travail qui l'applique. Une décision n'est jamais effacée. Si elle change, on la marque « remplacée par … ».
> Les choix techniques internes de la Nutrition (D-N1 à D-N10) sont consignés dans `NUTRITION-ARCHITECTURE.md` § 8 (branche Nutrition).

Statuts : **Validée** · **Proposition** (pas encore validée par l'utilisatrice) · **Remplacée**.

> **Principe directeur de conception (PD-01, validé le 2026-12-21)** : *une donnée ne mérite d'être suivie que si elle contribue à une meilleure décision.* On privilégie systématiquement la réduction de la charge mentale, la simplicité de saisie, la valeur réelle des données, l'autonomie de l'utilisatrice, l'absence de culpabilisation et la réutilisation des informations déjà disponibles.

## 1. Développement et collaboration (validées le 2026-12-19)

| N° | Décision | Statut | Suivi |
|---|---|---|---|
| DEV-01 | Évaluer la possibilité de rendre le dépôt GitHub privé. | Validée (évaluation) | Options présentées le 2026-12-19 dans [`PUBLICATION-GITHUB.md`](PUBLICATION-GITHUB.md) § 4. **Aucun changement de visibilité sans autorisation.** |
| DEV-02 | Corriger le bug du sauna sur une branche indépendante. | Validée | Remplace le choix du 2026-12-19 au matin (« garder la pastille seule, ne pas corriger »). Branche `correctif/v1.1.5-sauna`. |
| DEV-03 | Conserver les aperçus Claude (artefacts) comme environnement de prévisualisation pour le moment. | Validée | Limites : pas de téléchargement (donc pas d'export de sauvegarde), pas de service worker, pas de vraie installation sur l'écran d'accueil. |
| DEV-04 | Finaliser la V1.1.5 stable avant toute publication Nutrition en production. | Validée | Voir [`ROADMAP.md`](ROADMAP.md). |
| DEV-05 | GitHub est la source de vérité unique du projet. | Validée | Les documents de référence vivent dans le dépôt. Plus de paquet ZIP documentaire systématique : seulement en dépannage, si ChatGPT ne peut pas lire GitHub. |
| DEV-06 | Prévoir des tests WebKit et des contrôles automatisés avant publication. | Validée | Mis en place en 1.1.5-rc.5 : `npm run test:webkit` et une CI GitHub Actions légère. WebKit ne remplace pas la validation sur un vrai iPhone. État réel dans [`RAPPORT-TESTS.md`](RAPPORT-TESTS.md) § 0. |
| DEV-07 | **Développement par blocs fonctionnels.** On garde les incréments techniques et les tests automatiques à chaque étape, mais les validations manuelles sont regroupées par bloc. | Validée le 2026-12-19 (utilisatrice et ChatGPT) | Prochain bloc prioritaire : **Nutrition quotidienne** = V1.2.0 + V1.2.1, nouvelle navigation comprise. **Pas de développement avant le mandat consolidé**, attendu après la confirmation de la publication de la V1.1.5. |
| DEV-08 | Le bilan hebdomadaire reste en **1.6** (rétrocompatible, relit la 1.5) dans la V1.1.5 stable. | Validée le 2026-12-19 | Point de décision de la RC4 (`RAPPORT-MODIFICATIONS-RC4.md` § 4) clos. |

## 2. Nutrition (validées, à réaliser dans leur incrément)

À ne pas développer avant l'incrément indiqué. Le détail d'implémentation n'est **pas** encore décidé, sauf mention contraire.

**NUT-04 à NUT-08 sont implémentées** dans la V1.2.4 (`1.2.4-rc.1`, bloc « Organisation familiale »), en attente de validation ; choix d'implémentation : § 3 sexies. **NUT-01 à NUT-03 sont implémentées** dans le bloc « Nutrition quotidienne » (`1.2.1-rc.1`, branche `amelioration/nutrition-v1.2.0`), en attente de la validation fonctionnelle de l'utilisatrice. Choix d'implémentation : § 3 ter.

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
- **P-NUT-B** (appliquée en `1.2.4-rc.1`, à confirmer avec le bloc). Le PDF de NUT-08 serait produit par l'impression du navigateur (« Imprimer › Enregistrer en PDF »), sans bibliothèque ni serveur, pour rester local-first.
- **P-NUT-C.** Une confirmation rétroactive (NUT-03) serait possible sur les 7 derniers jours. La limite exacte est à décider.

## 2 bis. Navigation (orientation validée le 2026-12-19, implémentée dans `1.2.1-rc.1`)

Orientation validée par l'utilisatrice et ChatGPT le 2026-12-19. **Analyse d'impacts (§ 2 ter) approuvée le même jour**, sur le plan fonctionnel par ChatGPT (au commit `bcffb88`) et pour les décisions P-NAV-A à P-NAV-E par l'utilisatrice. **Implémentée dans le bloc « Nutrition quotidienne » (`1.2.1-rc.1`)**, en attente de la validation fonctionnelle de l'utilisatrice. NAV-01 remplace D-N1.

| N° | Décision | Incrément prévu |
|---|---|---|
| NAV-01 | Les 5 onglets principaux deviennent **Aujourd'hui · Programme · Nutrition · Wellness · Coaching**. Progression n'est plus un onglet principal, et ses fonctionnalités sont redistribuées. | V1.2.1 |
| NAV-02 | **Aujourd'hui** : actions quotidiennes, entraînement prévu, check-ins, Readiness, Nutrition quotidienne, rappels et restrictions. | V1.2.1 |
| NAV-03 | **Programme** : planification, historique des séances (programmées et supplémentaires), performances sportives (Force, Course, HYROX), références sportives, tests et compétitions. Organisation retenue : trois sous-sections, **Planification · Historique · Performances**. | V1.2.1 |
| NAV-04 | **Nutrition** : journal alimentaire, menus, recettes, épicerie, et toutes les fonctionnalités de la feuille de route Nutrition. La **composition corporelle** y est **déplacée dès la V1.2.1**, telle quelle (écran, calculs, import CSV), selon P-NAV-A. La V1.2.7 reste consacrée à son **enrichissement**. | V1.2.1 (déplacement), V1.2.7 (enrichissement) |
| NAV-05 | **Wellness** : fonctionnalités actuelles, analyses croisées Sport & Wellness dans **Tendances**, et références de santé et de physiothérapie, selon ce que le modèle existant permet. | V1.2.1 |
| NAV-06 | **Coaching** : bilans hebdomadaires, analyses globales, objectifs et ajustements, échanges avec le coach IA. | V1.2.1 |
| NAV-07 | **Séquencement et garde-fous.** V1.1.5 : aucun changement de navigation. V1.2.0 : suite de la validation. V1.2.1 : nouvelle navigation, journal et déplacement de la composition corporelle dans Nutrition (analyse d'impacts approuvée). V1.2.7 : enrichissement de la composition corporelle. V1.2.8 : analyses croisées Sport, Wellness et Nutrition. **Aucune fonctionnalité ne devient inaccessible.** On ne supprime aucune donnée historique et on ne redéveloppe aucun moteur de calcul. L'import CSV existant est conservé. Pas de migration de données pour la seule navigation, sauf nécessité démontrée. Les bilans, l'analyse et les règles de confidentialité sont préservés. Le périmètre des autres incréments Nutrition ne change pas. | — |

NAV-01 remplacera, à la V1.2.1, la décision technique D-N1 de la V1.2.0 (« pas de 6ᵉ onglet, Nutrition ouverte depuis Aujourd'hui et Coaching »). Les deux gardent cinq onglets.

## 2 ter. Analyse d'impacts de la navigation (2026-12-19, sur `main` = 1.1.5-rc.4)

### Dépendances de Progression (`src/screens/Progress.tsx`, 321 lignes)

| Sous-vue actuelle | Composant | Destination cible | Travail |
|---|---|---|---|
| Force | `Strength` | Programme › Performances | Déplacer l'appel du composant, sans toucher au calcul |
| Course | `Running` | Programme › Performances | Idem |
| HYROX | `Hyrox` | Programme › Performances | Idem |
| Composition | `Body` + `BodyCompSheet` + import CSV (`parseBodyCompCSV`) | Nutrition **dès la V1.2.1** (P-NAV-A validée) | Idem |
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
2. **Composition corporelle** : elle reste accessible sans interruption, puisqu'elle passe directement de Progression à Nutrition en V1.2.1 (P-NAV-A validée).
3. **Habitudes** : l'utilisatrice cherchera Progression. Aucun message de transition ne sera ajouté (P-NAV-E validée).
4. **Tests** : beaucoup de scripts naviguent par le libellé « Progression ». On les adapte sans réduire la couverture.

### Stratégie de transition minimale (V1.2.1, approuvée)

On déplace les composants existants sous les nouveaux onglets. On ne les réécrit pas, on ne touche à aucun calcul, à aucun store ni à aucun format. On supprime ensuite `ProgressScreen`, qui ne sert plus que de conteneur.

### Décisions complémentaires (validées par l'utilisatrice le 2026-12-19)

| N° | Décision | Statut |
|---|---|---|
| P-NAV-A | La composition corporelle est déplacée **dans Nutrition dès la V1.2.1**, en réutilisant intégralement l'existant, import CSV compris. Aucun enrichissement fonctionnel avant la V1.2.7, qui reste consacrée à cet enrichissement. | Validée |
| P-NAV-B | Les références sont séparées par espace : sport (VO2 max, compétitions, tests) dans Programme › Performances, santé (physiothérapie, santé) dans Wellness. Le store `references` reste commun, et les règles de confidentialité existantes (drapeau `sensitive`, exclusion des exports par défaut) ne changent pas. | Validée |
| P-NAV-C | Programme › Performances : pastilles **Force · Course · HYROX · Références**. | Validée |
| P-NAV-D | Programme s'ouvre par défaut sur **Planification** (l'écran actuel). | Validée |
| P-NAV-E | **Aucun message de transition**, et aucun mécanisme de notification associé. | Validée |

Tous les garde-fous de NAV-07 et de cette analyse restent en vigueur.

## 3. Décisions V1.2.0 en attente de validation

Elles sont présentées dans `RAPPORT-V1.2.0.md` § 6 (branche Nutrition) : D-N1 (navigation sans 6ᵉ onglet), catégories Déjeuner / Dîner / Souper, sauvegarde 1.1, version `1.2.0-rc.1`, menu de démonstration, gestion des chevauchements.

Autre point ouvert : les catégories « Avant l'entraînement » et « Pendant l'entraînement » sont affichées comme des **collations** sur les pastilles de recettes (icône pomme). C'est une **proposition** à confirmer.

## 3 ter. Choix d'implémentation du bloc « Nutrition quotidienne » (`1.2.1-rc.1`, confirmation à consigner)

Pris de façon autonome (DEV-07 : décisions techniques mineures), à confirmer lors de la validation de fin de bloc.

| N° | Choix | Raison |
|---|---|---|
| NQ-01 | Le journal est un **nouveau store** `nutritionLogs` (base IndexedDB **v7**, sauvegarde **1.2**). Le menu importé et la planification ne sont jamais modifiés par une confirmation. | Séparation stricte menu / planification / consommation (§ 9 du mandat) ; migration additive. |
| NQ-02 | Une confirmation fige un **instantané** du repas prévu (nom, recette, valeurs, portion). Changer ou supprimer le menu ne modifie jamais une consommation passée. | Historique fiable. |
| NQ-03 | Identifiant stable `eat:<repas prévu>` ; une nouvelle version du même menu retrouve les repas déjà documentés (même repas, même date) : aucun doublon. | Pas de doublon, réimport sûr. |
| NQ-04 | Confirmation possible pour **aujourd'hui et le passé**, sans limite de durée ; un jour à venir ne se confirme pas. | P-NUT-C reste ouverte : aucune limite n'a été imposée. |
| NQ-05 | Un repas documenté ne peut plus être déplacé, interchangé ou retiré : il faut d'abord annuler la confirmation. | Éviter qu'une consommation pointe vers un repas déplacé. |
| NQ-06 | Toucher la case d'un repas « mangé comme prévu » **annule** la confirmation (avec « Rétablir ») ; pour un repas modifié, remplacé ou non mangé, le toucher ouvre la correction. | Un seul geste, réversible, sans perdre une saisie détaillée. |
| NQ-07 | « Pas mangé » compte un **zéro réel** ; un repas non renseigné ou des valeurs absentes restent **inconnus** (« + ? »), jamais zéro. | Inconnu ≠ 0. |
| NQ-08 | Un repas remplacé ou hors menu sans valeurs est marqué **« À analyser »** (indicateur distinct du statut), pour la V1.2.2. | Préparer l'échange avec l'IA sans analyse maintenant. |
| NQ-09 | Le bouton Nutrition de l'en-tête d'Aujourd'hui est retiré (l'onglet existe) ; Aujourd'hui garde une ligne compacte (confirmations, consommé, prochain repas). La vue « Journée » prévue est remplacée par le journal, qui affiche aussi le prévu. | Pas de doublon d'accès ; ordre NUT-01. |
| NQ-10 | Toucher l'onglet Programme ou Nutrition ramène à Planification ou au Journal du jour. | P-NAV-D. |
| NQ-11 | Bilan **1.7** : section `nutrition` facultative (option d'export « Nutrition », cochée par défaut), présente seulement si la semaine a un menu ou des repas documentés. | Rétrocompatible ; autorisation d'export. |

## 3 quater. Choix d'implémentation du bloc « Nutrition intelligente » (V1.2.2 + V1.2.3, bloc approuvé le 2026-12-21)

Mandat du 2026-12-20 (ChatGPT, validé par l'utilisatrice). Choix pris de façon autonome (DEV-07), à confirmer lors de la validation de fin de bloc. Publication reportée après les fêtes (cible d’alors : fin du bloc Organisation familiale, V1.2.4 ; **remplacée le 2026-12-21 : après la consolidation de la V1.2.9**).

| N° | Choix | Raison |
|---|---|---|
| NI-01 | Le suivi d'analyse vit **sur la consommation** (`analysis` dans `nutritionLogs`) : À analyser → En attente de résultat → Analysé ou À préciser. Un ancien « À analyser » (1.2.1) devient « À analyser » sans migration de données. | Pas de nouveau store pour un état ; compatibilité directe. |
| NI-02 | Seuls les repas **remplacés** ou **hors menu** s'analysent (valeurs propres). Un repas du menu mangé (même modifié) garde les valeurs du menu. | Le menu fournit déjà les valeurs ; un ajout inconnu se note comme repas hors menu. |
| NI-03 | Un repas passe « En attente de résultat » quand la demande est **copiée, téléchargée ou partagée**, pas quand elle est seulement affichée. | Refléter un envoi réel. |
| NI-04 | Protection contre les résultats obsolètes par la **révision** du repas : toute correction (description, quantités, photos, valeurs) l'incrémente ; un résultat d'une révision antérieure est présenté « Obsolète », décoché, et ne s'applique que sur choix explicite. | Jamais d'écrasement silencieux (§ 3 du mandat). |
| NI-05 | Anti-doublon par `resultId` mémorisé sur chaque repas ; un repas déjà analysé n'est remplacé que sur choix explicite. Application atomique des lignes cochées. | Imports idempotents. |
| NI-06 | Photos **réduites** (1280 px au plus, JPEG 0,72), **6 au plus par repas**, store `foodPhotos` (base **v8**), en data URL. Supprimées avec le repas ; suppression groupée des photos des repas analysés. | Taille raisonnable sur iPhone ; sauvegarde JSON possible. |
| NI-07 | Sauvegarde **1.3** : photos **incluses par défaut** ; bouton « Sauvegarde sans photos (plus légère) ». Restaurée sans photos, une sauvegarde garde les repas et signale les photos absentes. | Ne rien perdre par défaut, mais permettre un fichier léger. |
| NI-08 | Photos transmises **séparément** : partage natif (feuille de partage iOS) ou téléchargement, chaque fichier nommé selon sa référence (`hyb-<id>.jpg`) citée dans la demande. | Jamais d'image dans les JSON (§ 3 du mandat). |
| NI-09 | Bilan **1.8** : `summary.analysis` (renseignés, analysés, en attente, estimés, couverture) et `meals[].analysis`, facultatifs ; 1.7 figé. | Évolution rétrocompatible demandée (§ 7 du mandat). |
| NI-10 | Les noms de repas s'affichent sur **deux lignes** au plus dans le Journal, les Menus et les Analyses. | § 6 du mandat. |
| NI-11 | Bibliothèque = **nouveau store** `foodLibrary` (base **v9**, sauvegarde **1.4**), une entrée par aliment, produit, recette ou repas habituel ; on **archive**, on ne supprime pas. | Migration additive ; archivage sans perte (§ 4 du mandat). |
| NI-12 | Les valeurs portent sur une **quantité de référence** (100 g, 1 barre, 1 portion de recette, 1 repas) ; les portions usuelles s'expriment dans la même unité ; **aucune conversion** d'unités (g ↔ tasse). | Pas de valeur inventée ; une conversion exigerait des densités par aliment. |
| NI-13 | Utiliser une entrée copie un **instantané** (entrée, version, quantité, valeurs) dans la consommation. Modifier, réimporter ou archiver l'entrée ne change jamais le passé. | Données historiques conservées (§ 4 du mandat). |
| NI-14 | Une recette de la bibliothèque reprend le **modèle des recettes de menu** (`Recipe`) et y ajoute portion personnelle, congélation, restants et variantes ; une recette de menu s'ajoute avec un identifiant stable (`menu:<planId>:<recipeId>`), sans doublon. | Réutilisable par la V1.2.4 sans dupliquer les modèles. |
| NI-15 | Un repas habituel est **composé d'autres entrées** (références et quantités) ; ses valeurs sont la somme, inconnues si un composant l'est. | Repas récurrent sans ressaisie ; inconnu ≠ 0. |
| NI-16 | Import `hybrid2027.foodLibrary` : un même `id` est la même entrée ; version plus élevée = **mise à jour cochée** ; même nom, type et marque avec un autre `id` = **doublon probable, décoché** ; une entrée **modifiée sur l'appareil** n'est jamais remplacée sans choix explicite. Une entrée cochée qui en utilise une autre du fichier coche celle-ci. | Mises à jour contrôlées, pas de doublon silencieux. |
| NI-17 | Ajout rapide d'un repas hors menu : **Ma bibliothèque · Repas récent · Description libre · Photo** (feuille à 4 choix). Repas récents = repas hors menu ou remplacés des 60 derniers jours, un par nom ; les photos ne sont pas recopiées. | § 6 du mandat ; une photo appartient à un repas. |
| NI-18 | Accès à la bibliothèque : **icône livre de l'en-tête Nutrition** (à côté de l'import) et choix « Ma bibliothèque » de l'ajout rapide. Pas de 4ᵉ sous-onglet. | Le Journal reste l'écran par défaut ; accès simple sans alourdir la navigation. |
| NI-19 | « Enregistrer dans ma bibliothèque » est **proposé** (après l'application d'une analyse et dans la fiche d'un repas aux valeurs connues), avec un formulaire prérempli à vérifier ; jamais automatique. | § 3 du mandat. |
| NI-20 | Le bilan reste en **1.8** : un repas tiré de la bibliothèque y figure comme un repas hors menu, avec ses valeurs et leur provenance. | Pas de changement de contrat sans besoin du coach. |
| NI-21 | (1.2.3-rc.2, GAP-NUT-001) La carte **« Analyses des repas avec mon coach IA »** du Journal est **toujours visible** (avant : seulement si des repas attendaient une analyse). Elle donne accès à l'envoi des repas à analyser et à l'import d'un résultat. Aucun nouveau contrat ni nouvelle fonction. | L'utilisatrice ne trouvait pas comment transmettre ses repas au coach : la carte n'apparaissait jamais, puisque les enregistrements échouaient (BUG-NUT-001). |

### Décisions du 2026-12-20 après la revue de ChatGPT (validées par l'utilisatrice)

| N° | Décision | Application |
|---|---|---|
| **DEC-01** | **Bilan hebdomadaire 1.9** (option A de P-NI-22). Training, Nutrition et Wellness sont trois modules autonomes intégrés dans **un seul** bilan consolidé, générable pour toute semaine (Nutrition seule, Wellness seul, entraînements spontanés seuls, programme actif, combinaison). Sans programme : aucun programme fictif, aucune adhérence artificielle. Distinguer données **absentes**, **non applicables**, **inconnues** et **zéros réels**. Compatibilité préservée, schéma 1.8 figé. | `1.2.3-rc.4` ; `SPECIFICATION-FORMATS.md` § 14 bis |
| **DEC-02** | Correctif de fuseau horaire des tests publié seul sur `main` (scripts et configuration des tests uniquement, aucune fonctionnalité Nutrition). | Publié sur `main` le 2026-12-21 (`2aeff67`, seul `scripts/test-all.mjs` change) ; CI de la branche verte à 22 h 14 (Toronto), dans la fenêtre qui échouait |
| **DEC-03** | Bilan 1.9 intégré au bloc « Nutrition intelligente » **avant** la V1.2.4, avec ses tests automatisés. | `e2e-bilan19.mjs` |
| **DEC-04** | Documentation, nouvel aperçu consolidé ; **ni V1.2.4 ni publication Nutrition** avant la prochaine autorisation de l'utilisatrice. | — |

Choix d'implémentation à valider avec le bloc : semaine **civile lundi → dimanche** sans programme (avec un programme, la semaine du programme, comme avant) ; semaine proposée par défaut = la courante le dimanche, sinon la précédente si elle contient des données ; options d'export propres au programme masquées sans programme ; un programme présent mais d'une autre période reste « programme actif » (comportement inchangé).

### Proposition P-NI-22 (validée le 2026-12-20, option A → DEC-01) : exporter le journal alimentaire de la semaine sans programme d'entraînement

Constat (audit du 2026-12-20, `NUTRITION-ARCHITECTURE.md` § 4 quinquies) : sans programme actif, Coaching n'affiche que l'accueil et l'import du menu ; le bilan hebdomadaire, seul export du journal de la semaine, n'existe pas. Les quatre autres échanges fonctionnent sans programme.

| Option | Ce qui change | Contrats | Données et migrations | Risques |
|---|---|---|---|---|
| **A. Bilan 1.9 sans programme** (recommandée) | Coaching sans programme propose « Bilan de la semaine » (lundi → dimanche) avec la seule section `nutrition` (et Wellness si coché) ; raccourci « Envoyer ma semaine au coach » dans Nutrition | `weeklyReport` **1.9** : `program`, `week.number` et `summary` peuvent valoir `null` quand il n'y a pas de programme ; 1.5 à 1.8 restent acceptées ; consigne du coach complétée | Aucun store, aucune migration ; sauvegarde inchangée | Le coach doit gérer un bilan sans séances (consigne et exemple à fournir) ; schéma 1.8 figé dans `schemas/historique/` |
| B. Nouveau contrat `hybrid2027.nutritionJournal` 1.0 | Export depuis Nutrition, indépendant du bilan | Nouveau format, schéma, exemple, consigne | Aucune | Contredit l'orientation validée (pas de rapport nutritionnel indépendant) ; deux exports qui se recoupent |
| C. Statu quo | Rien ; il faut un programme (même minimal) pour exporter le journal | Aucun | Aucune | Le besoin « sans programme » reste non couvert |

Estimation de A : une version candidate, tests (`e2e-echanges`, `verify-formats`, bilans 1.5 à 1.9). **À valider par l'utilisatrice et ChatGPT avant tout développement.**

## 3 quinquies. Suivi corporel simplifié (CORP-01 à CORP-08, validées le 2026-12-21, confirmées le 2026-12-23, réalisées en `1.2.7-rc.1`)

L'utilisatrice simplifie le suivi corporel pour réduire sa charge mentale et recentrer l'application sur l'énergie, la santé, la récupération et la performance (principe PD-01). Développé en `1.2.7-rc.1` sur le mandat du 2026-12-23 : choix d'implémentation au § 3 decies.

| N° | Décision | Incrément |
|---|---|---|
| CORP-01 | **Abandon du suivi détaillé.** La composition corporelle détaillée (pourcentage de gras, masse musculaire, masse osseuse, graisse viscérale, autres mesures) n'est plus une donnée à saisir régulièrement. | V1.2.7 |
| CORP-02 | **Poids hebdomadaire** seulement, comme indicateur contextuel. Aucun objectif de poids obligatoire, aucune notation de réussite ou d'échec, aucune recommandation nutritionnelle automatique fondée uniquement sur le poids. | V1.2.7 |
| CORP-03 | Moment de référence : le **dimanche matin, au réveil**. | V1.2.7 |
| CORP-04 | Saisie et historique dans **Wellness**, section discrète « **Poids hebdomadaire** ». | V1.2.7 |
| CORP-05 | **Carte de rappel dans Aujourd'hui le dimanche**, tant que la pesée n'est ni enregistrée ni ignorée. Actions : « Enregistrer mon poids », « Ignorer ». Aucune sollicitation quotidienne, aucune relance obligatoire, aucune notification push (rappel interne). | V1.2.7 |
| CORP-06 | **Retirer Composition** de la navigation principale de Nutrition lors de la mise en œuvre du nouveau suivi. | V1.2.7 |
| CORP-07 | **Préservation des données** : aucune donnée historique supprimée ; sauvegarde, restauration et lecture des anciennes données préservées ; pas de suppression prématurée des fonctions techniques existantes. | V1.2.7 et suivantes |
| CORP-08 | **Connectivité** : l'intégration Renpho devient une priorité de la V1.3.x ; Apple Health reste une piste pertinente. | V1.3.x |

### Analyse d'impacts (2026-12-21, sur la branche Nutrition `1.2.4-rc.1`)

**État actuel.** Store `bodycomp` (`BodyCompEntry` : `date`, `weightKg`, `muscleMassKg`, `leanMassKg`, `bodyFatPct`, `bodyWaterPct`, `skeletalMusclePct`, `source` manuel ou CSV) ; écran Nutrition › Composition (`BodyCompView`, ex-Progression, P-NAV-A) avec saisie manuelle, import CSV (en-têtes RENPHO) et suppression ; démo fictive (`demo.ts`) ; option de bilan « Composition corporelle » (décochée par défaut) qui exporte `bodyComposition.entries` des 90 derniers jours (Markdown : première et dernière mesure). La Readiness, les tendances et la Nutrition ne lisent pas ces données.

| Domaine | Impact | Proposition (P-CORP-A à D **approuvées le 2026-12-23**) |
|---|---|---|
| **Navigation** | Nutrition passe de 3 sous-onglets (Journal · Menus · Composition) à 2 (Journal · Menus). Wellness gagne une section discrète « Poids hebdomadaire » ; Aujourd'hui gagne une carte le dimanche. | P-CORP-A : « Poids hebdomadaire » en bas de **Wellness › Corps & Soins** (4ᵉ pastille ou section repliée), pas de nouvel onglet. La carte du dimanche suit le modèle de la carte « Bilan hebdomadaire prêt ». |
| **Données** | Aucune donnée supprimée (CORP-07). Une pesée hebdomadaire = une `BodyCompEntry` avec `weightKg` seul (champs détaillés déjà facultatifs). L'état « ignorée » d'un dimanche doit être conservé. | P-CORP-B : pesée dans `bodycomp` (aucun nouveau store) ; « Ignorer » mémorisé **dans `settings`**, jamais comme une mesure *(corrigé le 2026-12-22 : une clé `kv` séparée ne serait pas sauvegardée, seul `settings` l'est)*. Les mesures détaillées restent lisibles dans un historique « Données historiques » (lecture seule, suppression possible comme aujourd'hui). |
| **Bilans** | L'option « Composition corporelle » exporte aujourd'hui toutes les mesures. | P-CORP-C : renommer l'option « Poids hebdomadaire » et n'exporter que le poids des pesées (tendance sur 4 à 12 semaines), sans jugement ; évolution **additive** du bilan (`weeklyWeight`, bilan **1.11** : la 1.10 est prise par la V1.2.6), `bodyComposition` conservé tant qu'on choisit d'exporter l'historique détaillé. Option toujours décochée par défaut (donnée sensible). |
| **Contrats** | `weeklyReport` : voir ci-dessus. `program`, `adjustment`, `nutritionPlan`, `foodAnalysis*`, `foodLibrary` : aucun impact. | Le coach IA reçoit la consigne : poids = contexte, jamais base d'une recommandation nutritionnelle à lui seul (CORP-02). |
| **Migrations** | Aucune migration IndexedDB nécessaire (base v10 inchangée) si P-CORP-B est retenue. | — |
| **Sauvegardes** | `bodycomp` reste dans la sauvegarde ; les sauvegardes 1.0 à 1.5 restent acceptées ; restaurer d'anciennes mesures détaillées reste possible (CORP-07). Le rappel ignoré est sauvegardé s'il est dans `settings`. | Sauvegarde inchangée (1.5), ou 1.6 seulement si un champ nouveau l'exige. |
| **Import CSV RENPHO** | En production (Progression puis Nutrition › Composition). CORP-07 interdit une suppression prématurée ; CORP-08 reporte Renpho à la V1.3.x. | P-CORP-D : garder l'import CSV accessible depuis l'historique (« Importer des mesures »), en ne retenant que la date et le poids pour la pesée hebdomadaire ; les autres colonnes restent stockées comme aujourd'hui. |
| **Démo** | La démo crée des mesures détaillées fictives. | Limiter la démo au poids (données fictives). |
| **Tests** | `e2e-v121` (sous-onglet Composition), `e2e-persistance` (étape Composition), `screens-rc1` (libellé de l'option de bilan), `e2e-rc1`/`e2e-v11` (import CSV) seront adaptés ; nouvelle couverture : carte du dimanche (enregistrer, ignorer, aucune relance), historique, bilan, restauration d'anciennes mesures. | — |
| **Risques** | Perte d'accès perçue aux anciennes mesures ; carte du dimanche vécue comme une pression. | Historique en lecture seule toujours accessible ; carte neutre, une seule fois, sans rappel ultérieur ni notification. |

## 3 sexies. Choix d'implémentation de la V1.2.4 « Organisation familiale » (`1.2.4-rc.1` à `1.2.4-rc.3`)

Mandat du 2026-12-21. Choix pris de façon autonome (DEV-07), à confirmer lors de la validation du bloc.

| N° | Choix | Raison |
|---|---|---|
| OF-01 | Nutrition › Menus a trois pastilles **Menu · Recettes · Épicerie** ; le Journal reste l'écran par défaut de Nutrition ; revenir sur Menus depuis un autre espace rouvre la pastille Menu. Composition reste en place jusqu'à la V1.2.7 (CORP-06). | NUT-04, mandat A. |
| OF-02 | **Portions préparées** d'un repas = rendement choisi pour ce repas (`preparedServings`), sinon **portions servies + portions réservées**. Les portions servies sont celles du menu (`household.servingsServed`), sinon ma portion + celles des autres membres. Rien n'est demandé pour les autres membres. | Quantités réellement nécessaires, sans saisie obligatoire (mandat B, F). |
| OF-03 | **Ma portion et mes valeurs ne dépendent jamais** du rendement ni des portions familiales ; modifier le rendement ou les restants ne change pas la révision du repas. Ces réglages restent possibles sur un repas déjà confirmé : la consommation (instantané) n'est jamais touchée. Remplacer un repas confirmé reste refusé. | Mandat B : macros et consommations confirmées préservées. |
| OF-04 | **Restants** : un repas qui utilise des restants n'ajoute aucun ingrédient (ils sont comptés dans le repas d'origine). Son origine est modifiable (« Préparer plutôt ce repas », « Utiliser des restants »). Si le repas d'origine est retiré du menu, les ingrédients sont comptés pour le repas qui reste, avec un avertissement. | Mandat D : pas de double comptabilisation, utilisation modifiable. |
| OF-05 | **Incohérences signalées, jamais bloquantes** : servies + réservées > préparées ; restants prévus > réservés ; restants utilisés avant la préparation ; restants d'une autre recette ; origine retirée. Icône discrète sur la ligne du menu. | Mandat D. |
| OF-06 | **Remplacer** un repas par une recette du menu ou de **ma bibliothèque** (référence `libraryRecipe`, sans copie) ; ajouter au menu une recette de ma bibliothèque. Pastille Recettes : recettes du menu puis recettes de ma bibliothèque. | Réutilisation sans duplication (mandat C). |
| OF-07 | Écran de recette : ingrédients recalculés selon les **portions à préparer**, instructions, temps, conservation, **congélation** (bibliothèque ; sinon « congél » dans le texte de conservation), valeurs **par portion** et **recette complète**. Depuis un repas, « Enregistrer N portions pour ce repas ». | Mandat C. |
| OF-08 | Épicerie : tous les repas et collations **actifs** du menu (y compris passés et déjà confirmés) ; recettes × portions préparées ÷ rendement ; aliments d'un repas × portions servies ÷ portion d'origine ; repas sans ingrédients listés à part (« À prévoir vous-même »). | NUT-05. |
| OF-09 | Consolidation : même nom normalisé (minuscules, sans accents ni parenthèses, singulier) **et** unités compatibles (g/kg/mg, ml/l/cl/dl, unités ; autres unités identiques). Unités incompatibles : **lignes séparées, signalées**, jamais additionnées (aucune conversion tasse ↔ g, NI-12). Quantité non précisée : « à préciser », jamais 0. | Mandat E. |
| OF-10 | Rayons déduits du nom par **mots-clés** (Fruits et légumes, Viandes poissons et œufs, Produits laitiers, Boulangerie, Épicerie sèche et conserves, Épices et condiments, Surgelés, Autres). Arrondis pour les courses : 5 g ou 5 ml, kg et l au-delà de 1 000, unités arrondies au supérieur, fractions simples. | Lisibilité ; aucun nouveau champ de contrat. |
| OF-11 | Liste **enregistrée avec le menu** (`grocery` dans `nutritionPlans`), une liste par menu ; **aucun inventaire permanent**. Désuète = besoins recalculés différents de ceux de la liste : bandeau, liste conservée. Actualisation manuelle : case conservée si même ingrédient et même quantité arrondie ; sinon décochée et marquée « modifié » ou « nouveau » ; ingrédients retirés listés. | NUT-06, NUT-07, mandat E. |
| OF-12 | **Impression** : « Imprimer · PDF » ouvre l'impression du navigateur (Enregistrer en PDF), version imprimable sur deux colonnes par rayon ; « Copier » donne la liste en texte. | NUT-08, P-NUT-B ; local-first. | *Remplacé en `1.2.4-rc.2` par OF-17 (BUG-OF-001).*
| OF-14 | **Sous-recette** : un ingrédient de recette qui renvoie à une autre recette de ma bibliothèque (`ref`, unité « portion ») est développé dans la liste d'épicerie en ses propres ingrédients, à l'échelle ; l'écran de recette l'affiche tel quel (« 2 portions … »). | Constat sur la bibliothèque réelle de l'utilisatrice (2026-12-21) : sans cela, l'épicerie affichait « 2 portions » d'une pâte au lieu de la farine, des œufs et du lait. |
| OF-15 | **Recettes de ma bibliothèque** (pastille Recettes) : recherche (nom, catégorie, ingrédients) et filtre par catégorie (`category` du fichier) dès 9 recettes ; conservés en revenant d'une recette. | Ergonomie avec 44 recettes réelles : 53 tuiles à faire défiler sans recherche. |
| OF-13 | **Aucun contrat JSON modifié** : `nutritionPlan` 1.0, `weeklyReport` 1.9, sauvegarde 1.4 inchangés ; nouveaux champs **facultatifs** dans les stores existants (`preparedServings`, `libraryRecipe` dans `nutritionMeals`, `grocery` dans `nutritionPlans`) ; base v9 inchangée, aucune migration. | Pas de nouveau contrat sans analyse d'impacts. |
| OF-16 | **Bibliothèque personnelle complète** (retour de validation du 2026-12-21) : elle reste un **fichier personnel importable** (`hybrid2027.foodLibrary` 1.0), jamais intégré au code, à la démo ni au dépôt. Import global en une opération depuis l'iPhone (Nutrition › Ma bibliothèque › Importer) ; réimport sans doublon (lignes « inchangées ») ; compléments et mises à jour selon la version des entrées. Fiche d'une recette du menu : **« Déjà dans ma bibliothèque »** (avec « Voir ») quand la recette y est déjà (même source, même identifiant ou **même nom**, accents et majuscules ignorés), sans bouton d'ajout ; sinon « Ajouter à ma bibliothèque », qui ne crée jamais de doublon. | Demande explicite ; même nom = même recette pour l'utilisatrice (sa bibliothèque contient ses versions des recettes) |
| OF-17 | **PDF de l'épicerie généré sur l'appareil** (BUG-OF-001) : bouton « PDF » ; vrai fichier PDF (A4, rayons, cases cochées, accents français) écrit par l'app, **sans dépendance externe ni réseau** (`src/logic/pdf.ts`, environ 14 Ko pour 50 lignes). Remise : feuille de partage iOS (Enregistrer dans Fichiers, AirDrop, Mail, Imprimer) dans Safari et l'app installée ; téléchargement ailleurs ; dans l'aperçu Claude, capacité « téléchargements » de la page. « Copier » est conservé ; « Imprimer avec le navigateur » devient un lien secondaire, masqué dans l'aperçu Claude où l'impression est refusée. | Analyse d'impacts ci-dessous ; une bibliothèque PDF (jsPDF, ~350 Ko) aurait triplé la taille de l'app pour un document texte |
| OF-18 | **Repas d'un menu introuvables** (BUG-OF-002) : quand des repas importés manquent sur l'appareil alors que le menu est là, une bannière l'indique (Menu et Journal du jour) avec **« Rétablir les repas »** : seuls les repas absents sont recréés à partir du **contenu original du menu** (immuable), avec une ligne dans l'historique. Les repas présents, modifiés, déplacés ou retirés et le journal ne sont jamais touchés ; aucune suppression, aucune réinitialisation. Un **réimport à l’identique** propose la même récupération (et le rechargement de la démo la même semaine l’applique). Un menu de démonstration d’une autre semaine offre « Charger la démo pour cette semaine ». | Demande explicite : récupération non destructive |
| OF-19 | **Pastilles de sélection** (BUG-UI-001, `1.2.4-rc.3`) : choisir une recette ou un repas (Remplacer, Interchanger) utilise les mêmes pastilles que l'écran Recettes (`RecipeTile`) : nom, valeurs secondaires, date et moment pour l'interchange, aucune grande icône, toute la pastille sélectionnable. | Demande explicite de l'utilisatrice ; un seul modèle visuel à maintenir |

### Analyse BUG-OF-001 : impression et PDF sur iPhone (2026-12-21)

| Contexte | `window.print()` | Fichier généré par l'app |
|---|---|---|
| Aperçu Claude (cadre isolé de l'artefact) | **Refusé** par le cadre : rien ne s'ouvre. C'est l'environnement de la validation signalée. | Téléchargement direct refusé ; possible par la capacité « téléchargements » déclarée par la page (confirmation de l'utilisatrice, feuille de partage dans l'app Claude iOS). |
| Safari sur iPhone | Ouvre la feuille d'impression, d'où « Enregistrer dans Fichiers » en PDF : fonctionne, mais en plusieurs gestes, et le rendu dépend du navigateur. | Feuille de partage avec le fichier (`navigator.share` avec fichiers, iOS 15+) ; sinon ouverture du PDF. |
| App installée (écran d'accueil) | Fiabilité variable selon les versions d'iOS (impression parfois sans effet en mode autonome). | Feuille de partage : même comportement que Safari. |

Conclusion : un PDF écrit par l'app est le seul moyen fiable dans les trois contextes. Il est fait sans dépendance : texte et traits seulement, polices standard Helvetica (encodage WinAnsi : accents, œ, guillemets français), pagination. Limite : les caractères hors de cet encodage (ex. emoji) sont remplacés par leur lettre de base ou « ? ». La version imprimable par le navigateur est conservée.

### Analyse BUG-OF-002 : repas disparus du menu de démonstration (2026-12-21)

- **Reproduction** : non reproduit dans l'app compilée (Chromium et WebKit, profils persistants) : menu de démonstration chargé, fermeture complète et réouverture, après la liste d'épicerie, le lendemain et la semaine suivante → les 34 repas sont dans la base et affichés. Sans IndexedDB (mode mémoire), menu et repas disparaissent **ensemble** à la réouverture.
- **Code** : le menu et ses repas sont écrits dans **une seule transaction** ; aucun chemin ne supprime des repas en gardant le menu (seule « Supprimer la démo » retire les deux à la fois). Les repas ne sont donc ni supprimés par l'app ni non enregistrés par elle.
- **Cause la plus probable** : la validation a eu lieu dans l'**aperçu Claude**, dont le stockage n'est pas garanti (IndexedDB peut y être indisponible, partiel ou effacé par l'environnement) : les repas ne sont alors plus présents sur l'appareil. Ce n'est pas l'environnement de production.
- **Défauts réels corrigés** même sans reproduction : (1) aucun moyen de récupérer un menu incomplet ; (2) un réimport identique était reconnu comme doublon **sans rien rétablir** ; (3) « Charger un menu de démonstration » n'était offert que sans aucun menu. D'où OF-18.
- **Menu réel importé** : même comportement vérifié (fermeture et réouverture, réimport identique, récupération) : `e2e-v124-stabilisation.mjs`.

## 3 septies. Choix d'implémentation de la V1.2.5 « J'ai faim » (`1.2.5-rc.1`, approuvés le 2026-12-22)

Le mandat du 2026-12-21 fixe les exigences. **JF-01 à JF-12 approuvés définitivement le 2026-12-22** : revue de ChatGPT, puis validation manuelle sur iPhone confirmée par l’utilisatrice. Incrément clôturé.

**JF-10 (accès au journal depuis Aujourd'hui) : conservé tel quel**, approuvé avec les autres choix après l’essai sur iPhone. Constat du 2026-12-22 : la carte Nutrition ouvre le journal du jour en un toucher, sur toute sa largeur (test J18 de `e2e-v121`). Depuis JF-10, le mot « journal » n'y figure plus quand un menu est actif : la carte affiche « 1/4 repas confirmé » et une flèche. Sans menu ni repas noté, seul l'onglet Nutrition mène au journal. Aucun changement demandé.

| N° | Choix |
|---|---|
| JF-01 | **Plages horaires** du mandat, début inclus et fin exclue (10 h 00 = collation). Entre 19 h 30 et 5 h, aucun moment n'est priorisé : repas et collations sont proposés ensemble. |
| JF-02 | **Ordre explicable par points** : moment correspondant, repas prévu, favori, temps de préparation connu (15 min, puis 30 min) ; une entrée déjà notée aujourd'hui recule. Rien n'est exclu à cause de l'heure. |
| JF-03 | **Moment d'une entrée** déduit de sa catégorie et de ses étiquettes. Moment inconnu : l'entrée reste proposée, avec une priorité plus basse. |
| JF-04 | **À égalité**, l'ordre varie d'un jour à l'autre, mais reste identique dans une même journée. |
| JF-05 | Aliments, produits et préparations de base : suggérés seulement s'ils sont **favoris, déjà utilisés ou classés** dans un moment. Toujours accessibles par la recherche. |
| JF-06 | Un plat prévu aujourd'hui et présent dans la bibliothèque **apparaît une seule fois** et ouvre le repas prévu, aussi depuis la recherche lancée par « J'ai faim ». |
| JF-07 | Seul le **menu d'aujourd'hui** compte. |
| JF-08 | Pastilles communes (`RecipeTile`) : nom et temps de préparation s'il est connu, **sans kcal** ; les valeurs restent dans la fiche. |
| JF-09 | Sélection : ajout rapide existant (portion, catégorie, accès à la fiche), confirmation explicite ; « Annuler » revient aux suggestions. |
| JF-10 | Dans Aujourd'hui, la pastille **remplace le lien « journal du jour »** de l'en-tête Nutrition. Elle est affichée seule si seule la bibliothèque a des entrées, et absente si la Nutrition n'est pas utilisée. |
| JF-11 | Dans le Journal, la pastille n'apparaît que pour le **jour courant**. |
| JF-12 | Aucun magasin, champ, contrat JSON ni migration ajouté. |

## 3 octies. Analyse BUG-IMPORT-001 : importations intermittentes sous WebKit (2026-12-22, corrigé en `1.2.5-rc.2` et en production 1.1.7, **clos le 2026-12-22**)

**Symptôme** : sous WebKit, l'aperçu d'un import n'apparaissait parfois jamais (`NotFoundError: The object can not be found here.`).

**Cause de l'intermittence : WebKit pour Windows, avec certains fichiers de test.** Avant chaque lecture, WebKit vérifie que la date du fichier n'a pas changé. Sous Windows, cette date est arrondie de façon instable quand elle tombe sur une seconde pile : la même date est lue tantôt …000, tantôt …999, et la lecture est refusée. Les copies du dépôt faites par `tar` ou `git archive` ont toutes des secondes pile.

| Preuve (page nue, sans l'application) | Lectures échouées |
|---|---|
| WebKit, même fichier daté de …,000 s | 841 sur 2 120 (40 %) ; deux dates différentes rapportées pour le même fichier |
| WebKit, daté de …,250, …,500 ou …,999 s | 0 sur 2 120 dans chaque cas |
| Chromium, daté de …,000 s | 0 sur 27 840 |

L'explication interne à WebKit est déduite de ces mesures ; son code n'a pas été examiné.

| Piste du mandat | Conclusion |
|---|---|
| Scénario de test | **En cause** : la date des fichiers de test déclenche le défaut de WebKit pour Windows. |
| Sélecteur de fichiers | Pas à l'origine de l'intermittence, mais **défaut réel** : après un échec, le champ n'était pas vidé. |
| Lecture asynchrone | **Défaut réel** : l'échec de lecture n'était pas traité (aucun message, aperçu précédent encore affiché et confirmable). |
| Connexions IndexedDB | Hors de cause : l'échec se produit sans base. Import confirmé avec succès après fermeture forcée des connexions. |
| Concurrence | **Défaut réel**, distinct : deux choix rapprochés, le premier pouvait remplacer le second. |
| Logique d'importation | Hors de cause pour l'intermittence. **Défaut réel découvert** dans la restauration : un enregistrement refusé par la base laissait valider une restauration **partielle** (sections déjà traitées remplacées, section refusée vidée, reste inchangé), sans message. |

**Corrections** : `FilePick` (`src/ui/kit.tsx`), passage unique des imports de fichiers texte ; `txOnce` (`src/db.ts`), annulation explicite de la transaction ; message de restauration (`Settings.tsx`) ; message des photos (`photos.ts`). Aucun délai allongé, aucune nouvelle tentative automatique.

**Limites** : WebKit pour Windows n'est pas Safari sur iPhone ; le défaut de date n'a pas été observé sur un iPhone et ne peut pas y être exclu depuis ce poste. S'il s'y produisait, l'app l'indiquerait et permettrait de reprendre. Les pannes et lenteurs de lecture sont simulées dans `e2e-import.mjs`. **La production 1.1.6 contient le même code.** La restauration partielle y a été reproduite (build publiée, données fictives, Chromium et WebKit) ; les défauts de lecture y sont constatés dans le code. Cas rare : il faut une sauvegarde dont un identifiant est présent mais invalide (les identifiants absents sont déjà écartés). Correctif de production **décidé le 2026-12-22** : `1.1.7-rc.1`, branche `correctif/v1.1.7-importations`, non publiée. Son test `e2e-v117` passe aussi sur la build `1.2.5-rc.2` (10/10).

## 3 nonies. Hydratation et suppléments (V1.2.6, mandat du 2026-12-22)

### Exigences validées par l'utilisatrice

| N° | Exigence |
|---|---|
| HS-01 | Accès depuis **Aujourd'hui** et **Nutrition › Journal** : mêmes composants, mêmes données. Aucun nouvel onglet, hiérarchie d'Aujourd'hui conservée. |
| HS-02 | **Quantités d'eau rapides** (250, 500 et 750 ml au départ), personnalisables, enregistrées en un toucher. |
| HS-03 | Intégration au **bilan hebdomadaire consolidé** : aucun rapport séparé, aucun score d'adhérence. |

Principes du mandat : enregistrement immédiat, correction possible, journées passées modifiables, absence ≠ zéro, historique jamais modifié par un changement de routine. Hors périmètre : cible ou calcul des besoins, notifications, inventaire, effets ressentis, conseil de dosage, Apple Health et Renpho ; analyses croisées en V1.2.8. **Aucune routine personnelle dans le code ni dans le dépôt.**

### Propositions appliquées depuis la `1.2.6-rc.1`, **approuvées le 2026-12-23**

| N° | Proposition |
|---|---|
| P-HS-1 | Bilan **1.10** pour la V1.2.6 ; la V1.2.7 prendra la **1.11**. |
| P-HS-2 | **Deux options d'export séparées**, cochées par défaut ; le choix est mémorisé. |
| P-HS-3 | Sans routine, **aucune carte Suppléments dans Aujourd'hui** ; un lien discret dans le Journal. |
| P-HS-4 | Une saisie de **0 ml** documente la journée ; supprimer toutes les saisies la remet à « non renseigné ». |
| P-HS-5 | Pour un supplément, **seul le nom est obligatoire**. |
| P-HS-6 | **Archivage seulement**, sans suppression définitive d'un supplément. |

### Choix d'implémentation, **approuvés le 2026-12-23**

| N° | Choix |
|---|---|
| HS-04 | Dans Aujourd'hui, les deux cartes suivent les check-ins et la ligne Nutrition ; dans le Journal, elles sont au bas de l'écran. Elles n'apparaissent pas pour un jour à venir. |
| HS-05 | Quantité libre : nombre entier de 0 à 5 000 ml par ajout. |
| HS-06 | L'heure n'est notée que pour un ajout du jour même ; jamais inventée pour une journée passée. |
| HS-07 | Une prise confirmée garde une **copie** du nom, de la quantité et de l'unité. Annuler une prise propose de rétablir la copie d'origine. |
| HS-08 | Un supplément archivé reste visible les jours où il a été pris. |
| HS-09 | En cas d'échec d'enregistrement, les saisies en attente restent affichées sur la carte tant que l'écran est ouvert. |
| HS-10 | La moyenne porte sur les journées documentées, y compris la journée en cours, signalée `inProgress` dans le bilan. |
| HS-11 | `modules.nutrition.status` ne porte toujours que sur les menus et repas ; l'eau et les suppléments ont leur propre état. |
| HS-12 | Restaurer une sauvegarde sans hydratation ni suppléments alors que l'app en contient affiche un avertissement avant la confirmation. |

## 3 decies. Simplification du suivi corporel (V1.2.7, mandat du 2026-12-23)

Le mandat confirme CORP-01 à CORP-08 et approuve P-CORP-A à P-CORP-D, avec ces précisions : saisie en **livres**, conservation en kilogrammes ; option de bilan **décochée par défaut** ; import CSV accessible seulement depuis l'historique ; aucun effet du poids sur la Readiness, un score d'adhérence ou les besoins énergétiques.

### Choix d'implémentation (`1.2.7-rc.1`, **approuvés le 2026-12-23**)

| N° | Choix |
|---|---|
| SC-01 | Le poids est une 4ᵉ pastille de **Wellness › Corps & Soins**, « Poids », avec le titre « Poids hebdomadaire ». La barre de date de l'écran y est masquée. |
| SC-02 | Une pesée est une `BodyCompEntry` avec le poids seul et la marque `weekly: true`. **Toutes** les mesures sans cette marque sont des données historiques, même celles qui ne contiennent qu'un poids. |
| SC-03 | Une seule pesée par date. Un doublon est annoncé avec la valeur existante ; « Remplacer » est explicite. |
| SC-04 | Saisie au dixième de livre, de 44 à 660 lb (20 à 300 kg environ). Le kilogramme est gardé à deux décimales : la valeur saisie est toujours rendue à l'identique. |
| SC-05 | Date proposée : aujourd'hui. Un autre jour que le dimanche, un raccourci « Dimanche dernier » est offert. Aucune date à venir. |
| SC-06 | La carte s'affiche toute la journée du dimanche, de minuit à minuit, sous les check-ins. « Ignorer » offre « Annuler » quelques secondes. |
| SC-07 | Un poids importé par CSV ce dimanche-là fait aussi disparaître la carte, mais il reste une donnée historique : il n'entre ni dans l'historique des pesées, ni dans l'option « Poids hebdomadaire » du bilan. |
| SC-08 | **Données historiques** : lecture, suppression avec confirmation et import CSV. Graphiques, moyennes mensuelles et saisie détaillée retirés ; aucune donnée supprimée. |
| SC-09 | Bilan : douze semaines de pesées au plus, dates et poids (kg et lb). |
| SC-10 | Les options « Poids hebdomadaire » et « Données corporelles historiques » se décochent à chaque export, comme les autres données sensibles. Un ancien choix « Composition corporelle » mémorisé n'active rien. |
| SC-11 | La consigne au coach accompagne tout bilan qui contient un poids ; sans poids exporté, elle est omise. |

## 3 undecies. Intelligence nutritionnelle et coaching intégré (V1.2.8, mandat du 2026-12-23)

Principe directeur : **l'application collecte et structure ; ChatGPT analyse et recommande ; l'utilisatrice décide.** Pas d'objectif de poids, de score nutritionnel, de besoin énergétique calculé, de recommandation médicale, de saisie obligatoire ni d'API d'IA.

### Audit préalable (sur la `1.2.7-rc.1`)

| Domaine | Déjà disponible | Écart constaté | Suite |
|---|---|---|---|
| Bilan hebdomadaire | Sport, Wellness, Nutrition, eau, suppléments, analyses en attente, poids facultatif, avec ou sans programme | Aucune information demandée ne manque ; les sections sont juxtaposées, pas reliées | IN-01 à IN-05 |
| Analyses croisées | 28 jours Sport et Wellness (`crossAnalysis.daily`) ; 9 analyses descriptives dans Wellness › Tendances | **Ni repas ni eau dans les données par jour** ; données absentes du rapport copié, réservées au JSON | IN-01, IN-02 |
| Tendances | Résumés 7 et 28 jours, comparaison de 4 semaines | Nutrition et eau absentes | IN-04, IN-05 |
| Échanges avec ChatGPT | Copier, télécharger, partager ; consignes par module | Consigne centrée sur le sport ; « un bloc JSON unique » empêchait de proposer aussi un menu | IN-07, IN-08 |
| Ajustement sportif | Aperçu, comparatif, confirmation, séances réalisées protégées, versions | Aucun ; message peu clair si on y colle un menu | IN-10 |
| Ajustement du menu | Import avec aperçu, versions, journal conservé | Aucun ; même remarque dans l'autre sens | IN-10 |
| Traçabilité | Raisons du coach conservées dans l'historique du programme | Le bilan suivant ne citait que le résumé, pas les raisons | IN-09 |
| Espace Coaching | Un export, un import sportif, un import de menu, dans cet ordre, sur un seul écran | Aucun doublon ni détour | Aucun changement (IN-11) |

### Choix d'implémentation (`1.2.8-rc.1`, IN-06 ajusté en `1.2.8-rc.2`)

Revue de ChatGPT du 2026-12-23, transmise par l'utilisatrice : **favorable** ; approbation recommandée de IN-01 à IN-05 et de IN-07 à IN-12, **ajustement de IN-06**. **IN-01 à IN-12 approuvés par l'utilisatrice le 2026-12-23.**

| N° | Choix |
|---|---|
| IN-01 | Repas et eau sont ajoutés aux **données par jour existantes**, selon la date locale. Seule la consommation confirmée y figure ; le menu prévu reste dans la section Nutrition. |
| IN-02 | Le tableau par jour est aussi dans le **rapport à copier**. Les jours et les colonnes sans aucune valeur sont omis. |
| IN-03 | Quatre états : **complète** (tous les repas prévus sont documentés), **partielle**, **sans menu** (on ne peut pas savoir si tout est noté), **non renseignée**. Un total incomplet est un **minimum** (« ≥ ») ; un « pas mangé » isolé donne un apport inconnu, pas zéro. |
| IN-04 | Les moyennes d'apports ne retiennent que les journées **complètes, aux valeurs connues et terminées**. Conséquence : sans menu, les apports sont transmis jour par jour, mais sans moyenne. |
| IN-05 | Chaque moyenne est accompagnée du **nombre de jours**. La journée en cours est exclue des moyennes par jour. |
| IN-06 | Jours d'entraînement et de repos : moyennes côte à côte, **à partir de 3 observations**, sans interprétation. *Règle de la `rc.1`, remplacée : un jour sans séance enregistrée comptait comme repos.* **Depuis la `rc.2`, trois situations** : entraînement enregistré ; repos **prévu**, sans entraînement enregistré ; activité non renseignée ou **indéterminée**, exclue de la comparaison. Aucune saisie demandée. |
| IN-07 | Consigne au coach : analyse conjointe, association sans causalité, couverture prise en compte, dire quand les données ne suffisent pas, peu d'ajustements, jamais le poids en priorité, l'utilisatrice décide. |
| IN-08 | Deux réponses possibles, **deux blocs JSON distincts** : ajustement du programme et, si utile, menu. Chacun garde son format, son aperçu et sa confirmation. |
| IN-09 | Traçabilité : le bilan rappelle les changements du programme proposés dans la semaine et leurs raisons, la date d'importation des menus, la version remplacée et les menus déjà prévus pour la suite. |
| IN-10 | Un fichier importé au mauvais endroit est refusé avec l'indication du bon endroit. Pas d'import unique : il ajouterait un écran sans retirer d'étape. |
| IN-11 | **Navigation inchangée.** Pas de nouvel écran d'analyse nutritionnelle dans l'application : l'analyse revient au coach. |
| IN-12 | Le poids n'entre jamais dans les données croisées, même coché. Les suppléments restent dans leur section, sans croisement. |

### IN-06 : règle et analyse d'impacts (`1.2.8-rc.2`)

| Situation | Type de jour |
|---|---|
| Au moins une séance réalisée, prévue ou libre | Entraînement |
| Le programme en vigueur ce jour-là couvre la semaine et ne prévoit aucune séance ; rien d'enregistré | Repos prévu |
| Séance prévue sans saisie, sautée, déplacée ou commencée sans être terminée ; journée en cours ; aucun programme ; date antérieure à l'importation du programme ; semaine sans séance définie ; séance sans jour ; deux programmes en désaccord | Indéterminé |

- **Source** : séances enregistrées et historique des versions du programme, déjà conservés. En cas de doute, indéterminé. Le profil « repos » d'un menu et l'activité Wellness « Repos volontaire » ne sont pas utilisés : ils ne disent pas que le programme prévoyait un repos.
- **Bilan 1.12** : même version, car elle n'est pas publiée et les ajouts sont facultatifs. `dayTypes.rest` garde son nom et désigne maintenant le repos prévu.
- **Conséquence** : sans programme, il n'y a pas de comparaison entre entraînement et repos, seulement la moyenne des jours d'entraînement. C'est voulu.
- **Inchangés** : `sessionsRealized` et `trainingLoad` valent toujours 0 quand rien n'est enregistré, comme depuis le bilan 1.5 ; la note du bilan précise que ce n'est pas une preuve de repos. La charge récente de la Readiness, les cumuls et les Tendances additionnent les séances enregistrées et suivent cette même convention (`READINESS-CORRECTION-1.1.md`). La fréquence de réhabilitation « Jours de repos » se fonde sur le programme : elle planifie, elle ne compare pas.

## 3 duodecies. BUG-ADJUST-001 : programmation ajustée impossible à appliquer (`1.2.8-rc.3`)

Mandat du 2026-12-23, après la validation manuelle de la `1.2.8-rc.2` sur iPhone.

**Cause racine.** `startWorkout` (`Today.tsx`) enregistre une séance « en cours » dès que l'on touche « Commencer » ou « Commencer plus tôt ». `protectLocked` (`program.ts`) protège toute séance qui a un enregistrement, même vide. La proposition pour `w3-thu` était donc remplacée par la séance actuelle, le comparatif ne trouvait plus de différence et le bouton était désactivé, alors que toutes les raisons du coach restaient affichées.

| Piste | Constat |
|---|---|
| JSON du coach | Hors de cause : accepté et applicable quand `w3-thu` n'a aucun enregistrement |
| Comparaison | Correcte pour les séances ; **second défaut** : titre, note et semaine allégée n'étaient pas comparés |
| Statut de la séance | **Déclencheur** : une séance seulement ouverte compte comme commencée |
| Protection | Conforme à sa règle, mais **silencieuse** et sans issue |

La cause est **déduite** : le blocage est reproduit à l'identique avec les données fictives, mais l'état exact de la séance sur l'iPhone n'a pas été observé. Une séance marquée « sautée » produit le même symptôme ; l'écran indique maintenant lequel des deux cas s'applique.

**AJ-01 à AJ-05 approuvés par l'utilisatrice le 2026-12-23**, après essai sur son iPhone : l'importation et l'application des ajustements fonctionnent. Elle valide aussi la protection des séances déjà enregistrées, **même lorsqu'elles sont associées à une date future**. Aucune modification supplémentaire demandée sur ce comportement.

| N° | Choix | Statut |
|---|---|---|
| AJ-01 | La règle de protection ne change pas : toute séance avec un enregistrement est protégée, y compris une séance ouverte sans saisie, tant que l'utilisatrice ne décide pas autrement. | Approuvé |
| AJ-02 | « Annuler le démarrage » : offert seulement pour une séance ouverte **sans aucune saisie**, avec confirmation. Vérifié de nouveau au moment d'écrire. Au moindre doute, la séance reste protégée. | Approuvé |
| AJ-03 | Une séance **sautée** reste protégée. Pour prévoir autre chose ce jour-là, le coach propose une séance avec un nouvel identifiant. | Approuvé |
| AJ-04 | Raisons classées : appliquées, autres remarques, ignorées, sans changement. Seules les raisons appliquées et les remarques non reliées à une séance sont conservées avec la version ; le motif de la version compte les séances protégées ignorées. | Approuvé |
| AJ-05 | Titre, note ou semaine allégée absents de la réponse : valeur actuelle conservée. Pour effacer : `null`, `""` ou `false`. | Approuvé |

**À conserver dans les tests de régression de la V1.2.9** (demande de l'utilisatrice) :

| Scénario | Validation manuelle | Tests automatisés |
|---|---|---|
| « Annuler le démarrage » d'une séance ouverte sans saisie | **Non faite** | `test-ajustement.ts` (séance sans saisie, 7 types de saisie, symptôme relié, séance réalisée) ; `e2e-ajustement.mjs` A2, A3 et A12 |
| Persistance des ajustements après fermeture et réouverture | Non précisée par l'utilisatrice | `e2e-ajustement.mjs` A4 à A6 |

Les deux scripts sont des étapes permanentes de `scripts/test-all.mjs` (`ajustement-logic` et `ajustement`), dans Chromium et WebKit.

**Limites.** Le classement des raisons dépend de `changes[].target` : une cible absente ou inconnue va dans « Autres remarques ». Si une raison vise une séance partiellement changée, elle est dite appliquée même si le coach y décrit un détail qu'il n'a pas mis dans le JSON. Une séance ouverte sans saisie peut rester protégée si une autre séance a, depuis, changé les valeurs proposées par défaut : prudence voulue.

## 3 terdecies. Consolidation finale (V1.2.9, mandat du 2026-12-23)

Mandat : stabiliser, protéger les données et préparer la publication, sans nouvelle fonctionnalité. **Aucune publication sur `main` autorisée à ce stade.**

### Audit préalable (sur `30f1b76`, avant toute modification)

- `main` = `c8e5a56` (1.1.7), inchangée. Elle est **entièrement contenue** dans la branche Nutrition : la V1.1.6 et la V1.1.7 sont intégrées et la fusion est sans conflit.
- La 1.1.7 servie par GitHub Pages est identique, octet pour octet, au fichier de `main`. C'est elle qui sert aux tests de migration.
- **Anomalie bloquante : aucune.** Les anomalies mineures trouvées sont corrigées ci-dessous.
- Aucune donnée personnelle, aucun courriel et aucun secret dans les fichiers suivis (recherche automatique ; exemples et fixtures fictifs).

### Constats et choix techniques

| N° | Constat ou choix | Gravité | Suite |
|---|---|---|---|
| CF-01 | Ajustement contenant une semaine **sans** `sessions` : l'app proposait de retirer toutes ses séances non commencées (visible dans la comparaison, jamais automatique). | Mineure | Corrigé : séances conservées et avertissement. Une liste vide explicite (`[]`) vide toujours la semaine. Même principe que AJ-05. |
| CF-02 | Menu ou bibliothèque mal formés (valeurs en nombre au lieu d'un objet, repas `null`, libellé de portion non textuel) : la lecture s'arrêtait sur une erreur interne. Rien n'était écrit. | Mineure | Corrigé : refus avec message. |
| CF-03 | Portion d'un membre du foyer absente du menu : lue comme 0 sans le dire. | Mineure | Avertissement à l'import. Aucun effet sur les valeurs personnelles. |
| CF-04 | Service worker : une page d'erreur du serveur pouvait remplacer l'app en cache. Présent aussi en 1.1.7. | Mineure | Corrigé. |
| CF-05 | À 320 px, un champ de date élargissait de 54 px les feuilles de soins. Présent aussi en 1.1.7. | Mineure | Corrigé. |
| CF-06 | Quatre boutons « corbeille » sans nom accessible. | Mineure | Corrigé. |
| CF-07 | **Un `git revert` après la publication est un mauvais secours** : la 1.1.7 ne lit pas la base v10 et démarre avec un écran vide, où une nouvelle saisie serait perdue à la fermeture. | Plan | Secours retenu : la 1.1.7 avec le numéro de base porté à 10 (`PUBLICATION-GITHUB.md` § 5 quater), testée sans perte. |
| CF-08 | Version stable proposée : **`1.2.9`**, sans autre changement de code que le numéro. | Décision | **Approuvé** le 2026-12-23. |
| CF-09 | Exemple « Hiver, 12 semaines » du dépôt public : utiliser par précaution un exemple explicitement fictif. | Décision | **Fait** : contenu inventé et différent ; ajustement et bilan 1.12 dérivés régénérés ; exemples « 1 semaine » étiquetés fictifs. Historique Git non modifié. |
| CF-10 | « Annuler le démarrage » n'existait que dans l'import d'un ajustement ; une séance ouverte par erreur n'offrait que « Reprendre » (retour de l'utilisatrice sur iPhone). | Ergonomie | Corrigé en `1.2.9-rc.2` : action secondaire sur la fiche de la séance, avec confirmation. Mêmes règles AJ-01 à AJ-05, même code. **Validé sur iPhone le 2026-12-23.** |
| CF-11 | Valeurs réalistes de la démo (poids, masse grasse, résultat HYROX) : à conserver ou à remplacer ? | Décision | **Conservées comme exemples**, approuvées par l'utilisatrice le 2026-12-23. |

### Validations résiduelles

**Closes le 2026-12-23** : l'utilisatrice a terminé ses validations sur iPhone (`VALIDATION-MANUELLE-V1.2.0.md` § 22) et validé la `1.2.9-rc.2` sur le plan fonctionnel. Une seule vérification reste, **en conditions réelles le dimanche 27 décembre 2026, sans bloquer la publication** : le rappel de pesée. Le rappel de pesée un **vrai dimanche** reste **non réalisé** tant qu'il n'a pas été vu ; on ne change pas la date de l'iPhone pour le contourner.

## 3 quaterdecies. BUG-UI-002 : débordement des objectifs du programme (V1.2.10, mandat du 2026-12-24)

Numéro : l'utilisatrice l'a signalé comme BUG-UI-001, déjà utilisé en V1.2.4 (OF-19). Consigné sous **BUG-UI-002** pour éviter la confusion.

| N° | Choix technique (DEV-07) | Raison |
|---|---|---|
| UI-01 | Style `.chip.free` pour les pastilles à **texte libre**, au lieu de changer toutes les pastilles. | Les statuts courts (« À venir », « Complété ») ne doivent pas se couper à côté d'un long titre. |
| UI-02 | Aucun `overflow: hidden` ajouté ; un test le vérifie. | Corriger la cause, sans cacher de texte. |
| UI-03 | Audit de toute l'app avec 625 textes fictifs allongés : avant correction, seules les pastilles d'objectifs élargissaient la page. Corrigés aussi : profil de journée, pastille de restriction, onglets de Programme à 320 px. | Demande de vérifier les composants similaires. |
| UI-04 | Un mot de plus de 60 lettres **sans espace** dans un nom de séance, d'exercice ou de menu peut encore dépasser à 320 px. Non corrigé. | Cas artificiel ; le corriger toucherait tous les écrans déjà validés. |

## 3 quindecies. Meal Prep et organisation familiale (V1.2.11, mandat du 2026-12-24)

**État : validé par l'utilisatrice sur iPhone le 2026-12-24** (`1.2.11-rc.1`), version stable `1.2.11` identique au numéro près. Arbitrages MP-A1 à MP-A6 approuvés le même jour. **Publiée le 2026-12-24 (`main`, commit `ad97295`, étiquette `v1.2.11`)**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde complète confirmée.

### Décisions validées par l'utilisatrice

| N° | Décision |
|---|---|
| MP-01 | **Planification flexible.** ChatGPT propose les journées de préparation avec le menu. L'utilisatrice déplace une préparation ou un bloc complet. Deux ou trois blocs par semaine en général, sans journée imposée. |
| MP-02 | **Préparations quotidiennes** incluses : smoothie du lendemain, overnight oats, portionnement des restants, ingrédients du souper, décongélation. |
| MP-03 | **Carte dans Aujourd'hui**, seulement si une préparation est prévue ce jour ; on peut y consulter et y cocher les préparations. |
| MP-04 | **Ajout manuel** hors plan : au minimum un nom, une quantité et une date. |

Cadre du mandat : pastilles Menu · Planification · Recettes · Épicerie ; une préparation cochée n'est jamais une consommation ; aucun indicateur d'adhérence ; aucun double compte dans l'épicerie ; anciens menus toujours importables. Hors périmètre : inventaire, dates de péremption, notifications, connexion à ChatGPT, génération de menus.

### Audit (V1.2.10)

| Constat | Conséquence |
|---|---|
| Menu en trois couches : importé (`nutritionPlans`, immuable), planifié (`nutritionMeals`), consommé (`nutritionLogs`). | Une préparation est une quatrième notion : elle référence les repas et n'écrit dans aucune des trois couches. |
| L'import accepte toute version 1.x et ignore les champs inconnus. Vérifié : un menu enrichi s'importe en 1.2.10 sans erreur, préparations simplement absentes, et l'empreinte d'un ancien menu ne change pas. | `nutritionPlan` **1.1**, champ facultatif : compatible dans les deux sens. |
| L'épicerie calcule les besoins depuis les repas et leurs portions préparées ; les restants ne comptent pas deux fois. | L'épicerie reste calculée **sur les repas seulement** : une préparation liée au menu n'y ajoute rien, donc aucun double compte possible. |
| Réimporter un menu modifié crée une nouvelle version : les repas repartent de l'import et les déplacements manuels sont perdus. | Règle MP-T6, sinon l'ajout de préparations à un menu en cours effacerait ces déplacements. |
| Les recettes d'un menu importé sont figées ; seules celles de la bibliothèque changent. | « Recette modifiée » ne concerne que les repas liés à la bibliothèque (numéro de version comparé). |
| L'espace Menus affiche un écran vide sans menu. | Planification doit rester accessible sans menu, pour l'ajout manuel. |
| La grille de pastilles actuelle a trois libellés ; « Planification » est le plus long. | À vérifier à 320 px avec une police large (BUG-UI-002). |

### Choix techniques proposés (DEV-07)

| N° | Choix | Raison |
|---|---|---|
| MP-T1 | Contrat : section facultative `plan.mealPrep.blocks[]` (id, date, titre, type principal ou quotidien, durée totale facultative), chaque bloc contenant ses `tasks[]` (id, nom, type, quantité, unité, minutes, recette, repas concernés, instructions, conservation, facultatif). | Un seul fichier ; tâches dans leur bloc : aucune référence orpheline possible entre les deux. |
| MP-T2 | Types : recette complète, portion individuelle, lot familial, ingrédients, portionnement des restants, décongélation, autre tâche. | Distinctions demandées au § 8 du mandat. |
| MP-T3 | Refus du fichier entier si : identifiant en double, date invalide ou hors période, quantité négative, recette ou repas introuvable. Avertissement si : préparation prévue après le repas concerné, durée ou quantité absente. | Import atomique, comme aujourd'hui. |
| MP-T4 | Date de préparation acceptée de **7 jours avant** le début du menu jusqu'à sa fin. | Préparer le dimanche un menu qui commence le lundi. |
| MP-T5 | Durée d'un bloc : celle du coach si fournie et si le bloc n'a pas changé (des cuissons se chevauchent) ; sinon la somme des tâches. Une durée inconnue n'est jamais comptée zéro (« 35 min + ? »). | Pas de fausse précision. |
| MP-T6 | Réimport où **seules les préparations changent** : elles sont mises à jour dans le menu en place, sans nouvelle version ni effet sur les repas. | Protéger les déplacements et modifications de repas. |
| MP-T7 | Déplacer un bloc : seules les préparations non réalisées suivent ; les réalisées restent à leur date. | Mandat § 9. |
| MP-T8 | Changement au menu détecté en comparant chaque préparation à une copie des repas concernés (date, recette, portions, retrait, restants), prise à l'import ou à la dernière confirmation. | Détection fiable sans modifier les repas. |
| MP-T9 | Compteur « 0/3 » : toutes les préparations du jour, les facultatives étant étiquetées. Conservation : texte fourni par le menu, jamais déduit. | Exemple du mandat ; aucune durée inventée. |
| MP-T10 | Carte placée après la programmation, les check-ins et Nutrition. | Priorités de l'accueil conservées. |

### Arbitrages (recommandations toutes approuvées le 2026-12-24)

Précisions données avec l'approbation : préserver les préparations réalisées et les modifications manuelles, aucun changement silencieux (A1) ; approche non punitive, aucune accumulation de tâches non réalisées sur l'accueil (A2) ; aucun doublon à la réimportation (A3) ; ajout explicite à l'épicerie consigné comme amélioration future, AF-05 (A4) ; conséquences affichées avant la suppression d'un menu, historique conservé (A5) ; procédure de récupération compatible avec la nouvelle base (A6 : `PUBLICATION-GITHUB.md` § 5 sexies).

| N° | Question | Recommandation | Autre possibilité |
|---|---|---|---|
| MP-A1 | Un changement au menu touche une préparation non réalisée. | **Toujours demander** : étiquette « À vérifier » avec Mettre à jour, Garder ou Retirer. Une préparation réalisée reçoit seulement une note. | Ajuster seul les préparations jamais modifiées. |
| MP-A2 | Une préparation d'hier n'est pas cochée. | **Elle reste à sa date dans Planification**, sans alerte, avec « Reporter à aujourd'hui ». La carte d'accueil ne montre que le jour même. | La reporter seule, ou la rappeler sur l'accueil. |
| MP-A3 | Nouvelle version du menu importée en cours de semaine. | **Conserver** les préparations réalisées, manuelles ou modifiées ; remplacer seulement celles restées intactes. | Tout remplacer. |
| MP-A4 | Préparation manuelle avec des ingrédients hors menu. | **Limite affichée en V1.2.11** : « Non ajouté à l'épicerie ». | Bouton explicite « Ajouter à l'épicerie » pour une recette liée. |
| MP-A5 | Suppression d'un menu. | Supprimer ses préparations à faire, **garder les réalisées et les manuelles**. La confirmation l'indique. | Tout supprimer. |
| MP-A6 | Où enregistrer les préparations ? | **Nouvelle famille `mealPreps`** : base v10 → **v11** par simple ajout, sauvegarde 1.5 → **1.6**. Contrepartie : revenir à la 1.2.10 après publication exigerait une version de secours, comme pour la 1.2.9. | Les ranger dans le menu, sans changer la base : retour arrière simple, mais aucune préparation possible sans menu (contraire à MP-04). |

### Impacts

| Élément | Impact |
|---|---|
| Contrats | `nutritionPlan` 1.0 → 1.1 (1.0 accepté). `backup` 1.5 → 1.6 (1.0 à 1.5 acceptées). `weeklyReport`, `program`, `adjustment`, `foodLibrary`, `foodAnalysis*` : **aucun**. |
| Migration | Ajout d'une famille vide ; aucune donnée existante lue ni réécrite. |
| Épicerie, journal, macros, bilan, adhérence, Readiness | **Aucun changement**, vérifié par des tests avant et après confirmation. |
| Navigation | Une pastille de plus dans Nutrition › Menus ; navigation principale inchangée. |

### Règles de synchronisation menu ↔ préparations (`1.2.11-rc.1`)

| Situation | Ce que fait l'application |
|---|---|
| Repas déplacé, remplacé, retiré, portions ou restants modifiés | La préparation à faire est étiquetée « À vérifier », avec la raison. Rien ne change avant le choix : Mettre à jour (quantité et date proposées, modifiables), Garder ou Retirer. Sans repas restant : Garder ou Retirer. |
| La même chose, préparation terminée | Simple note dans sa fiche. Elle n'est ni déplacée, ni modifiée, ni retirée. |
| Nouvelle version du menu | Réalisées, manuelles, déplacées, retirées ou modifiées : conservées. Intactes : remplacées par celles du nouveau menu. L'aperçu d'import donne les nombres avant confirmation. |
| Doublons à la réimportation | Reconnus par identifiant, puis par nom avec la même journée ou un même repas. Une préparation conservée n'est pas recréée. |
| Même menu, préparations différentes | Mise à jour sur place : aucune nouvelle version, les repas déplacés restent déplacés. |
| Même menu ou nouvelle version **sans** section `mealPrep` | Préparations en place conservées. Pour les enlever, le menu doit fournir une section vide (`"blocks": []`). |
| Suppression d'un menu | Confirmation avec le nombre de préparations supprimées et conservées. Les réalisées et les manuelles restent. |
| Autre menu prioritaire les mêmes jours | Les préparations de l'ancien menu quittent l'accueil, mais restent consultables dans Planification. |

### Choix d'implémentation (DEV-07)

| N° | Choix |
|---|---|
| MP-I1 | Une préparation déplacée vers une journée qui a déjà un bloc du même menu le rejoint ; sinon elle s'affiche sous « Autres préparations ». |
| MP-I2 | Déplacer, modifier ou retirer une préparation terminée est refusé : il faut d'abord annuler la confirmation. |
| MP-I3 | Une préparation retirée peut être rétablie depuis Planification. |
| MP-I4 | La démo utilise maintenant le nouveau menu fictif avec préparations. |

## 3 sexdecies. Copier l'épicerie pour Walmart (V1.2.12, demande du 2026-12-24)

**État : développé en `1.2.12-rc.1`, copie en parties en `1.2.12-rc.2`, validé par l'utilisatrice le 2026-12-25 ; version stable `1.2.12`.** **Publiée le 2026-12-25 (`main`, commit `0b76017`, étiquette `v1.2.12`)**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde complète confirmée.

| N° | Décision | Origine |
|---|---|---|
| WAL-01 | L'épicerie offre une copie pour l'ajout rapide de Walmart : **seulement ce qui manque** (lignes non cochées), **sans les quantités**. L'utilisatrice valide ensuite les produits dans Walmart. | Utilisatrice, après un essai concluant de 6 aliments en français dans l'app Walmart |
| WAL-02 | La copie se fait en **parties de 15 aliments au plus**. Walmart accepte 20 ou 25 aliments collés, mais ne propose que les 15 premiers, sans avertir. | Constat de l'utilisatrice dans l'app Walmart, 2026-12-25 |

Choix techniques : une seule case par aliment, « pas besoin de l'acheter » (aucun inventaire) ; parenthèses retirées ; « Poivron, épinards » donne deux aliments, « Thon, en conserve » un seul ; même aliment en deux unités copié une fois ; lecture seule, aucun envoi réseau ; « épinards et feta » compte pour deux dans une partie ; progression retenue dans `localStorage` (`h27-walmart`), hors base et hors sauvegarde.
Limites : les quantités sont à vérifier dans Walmart ; la limite de 15 est constatée et non documentée par Walmart, qui peut la changer (constante `WALMART_MAX`, `src/logic/grocery.ts`) ; les repas sans ingrédients connus ne sont pas copiés.

## 3 bis. Améliorations futures (consignées, non planifiées)

Elles ne sont rattachées à aucun incrément. Chacune demande une validation de l'utilisatrice avant tout développement.

| N° | Amélioration | Origine | Statut |
|---|---|---|---|
| AF-01 | Indicateur **« Restauration en cours… »** pendant une restauration (et éventuellement pendant le chargement de la démo). Sur Safari, une restauration complète prend environ 3 s sans indication à l'écran ; l'app affiche « Données restaurées » seulement à la fin. | Tests WebKit de la RC5 (`RAPPORT-TESTS.md` § 0) | Consignée le 2026-12-19. **Ne pas implémenter maintenant.** |
| AF-02 | Agrandir le petit bouton « Détails » des activités favorites (26 px ; l'appui long fait déjà la même chose). | Audit V1.2.9 | Consignée le 2026-12-23. Non bloquant. |
| AF-03 | Réimporter un ancien menu déjà remplacé : l'app répond « déjà importé » sans proposer de le réactiver. | Audit V1.2.9 | Consignée le 2026-12-23. Contournement : donner un nouvel identifiant au menu. |
| AF-04 | Bloquer la saisie quand l'app est en mode mémoire (page plus ancienne que les données), au lieu d'un simple bandeau. | Audit V1.2.9 (CF-07) | Consignée le 2026-12-23. |
| AF-05 | **Ajouter explicitement à l'épicerie** les ingrédients d'une préparation manuelle liée à une recette. En V1.2.11, l'app affiche « Non ajouté à l'épicerie ». | V1.2.11 (MP-A4) | Consignée le 2026-12-24. **Ne pas implémenter maintenant.** |

## 4. Historique

| Date | Décision | Statut |
|---|---|---|
| 2026-12-19 | Bug du sauna : garder la pastille seule, ne pas corriger. | **Remplacée** par DEV-02 (même jour). |
| 2026-12-19 | Aperçu RC5 (`1.1.5-rc.5`) validé par l'utilisatrice sur son iPhone (parties A0 et A′) : aucune anomalie. | Consigné |
| 2026-12-19 | Publication coordonnée de la V1.1.5 stable : la consolidation documentaire et la RC5 sont regroupées dans une branche d'intégration `integration/v1.1.5`. Fusion dans `main` seulement après l'autorisation explicite de l'utilisatrice. | Validée (utilisatrice et ChatGPT) |
| 2026-12-19 | Validation finale de l’intégration approuvée par ChatGPT ; sauvegarde complète faite par l’utilisatrice ; **publication de la V1.1.5 stable autorisée** (fusion de `integration/v1.1.5` dans `main`). | Validée |
| 2026-12-19 | **V1.1.5 publiée** (`main` `a3efc9a`) et validée par l’utilisatrice dans l’application publiée sur son iPhone (partie B). Étiquette `v1.1.5` autorisée ; intégration de la 1.1.5 dans la branche Nutrition autorisée. | Validée |
| 2026-12-19 | Mandat « Nutrition quotidienne » (V1.2.0 + V1.2.1) reçu ; bloc développé en `1.2.1-rc.1` (NAV-01 à NAV-07, P-NAV-A à E, NUT-01 à NUT-03 ; choix NQ-01 à NQ-11). D-N1 remplacée par NAV-01. | Développé, validation fonctionnelle en attente |
| 2026-12-20 | Mandat « Nutrition intelligente » (V1.2.2 AI Food Exchange + V1.2.3 Personal Food Library) reçu. Publication Nutrition reportée après les fêtes (cible : fin du bloc Organisation familiale, V1.2.4). V1.2.2 développée en `1.2.2-rc.1` (choix NI-01 à NI-10), V1.2.3 en `1.2.3-rc.1` (choix NI-11 à NI-20). Validation iPhone : BUG-NUT-001 (persistance) et GAP-NUT-001 (exportations introuvables), corrigés en `1.2.3-rc.2` (NI-21). | Développé, validation fonctionnelle en attente |
| 2026-12-21 | Validation fonctionnelle de la `1.2.3-rc.4` sur iPhone par l'utilisatrice : fonctionnelle ; **bloc « Nutrition intelligente » approuvé pour poursuivre le développement** (pas de publication Nutrition sur `main`). Mandat **V1.2.4 « Organisation familiale »** reçu (choix OF-01 à OF-13, § 3 sexies). Décisions **CORP-01 à CORP-08** (§ 3 quinquies, V1.2.7), **principe directeur PD-01**, **feuille de route révisée** (V1.2.7 = simplification du suivi corporel et pesée hebdomadaire, remplace l'enrichissement de la composition corporelle). | Validée |
| 2026-12-20 | Revue de ChatGPT : **DEC-01** (bilan 1.9, option A de P-NI-22), **DEC-02** (correctif de fuseau horaire des tests sur `main`), **DEC-03** (bilan 1.9 dans le bloc avant la V1.2.4), **DEC-04** (documentation, aperçu ; pas de V1.2.4 ni de publication Nutrition sans autorisation). | Validée |
| 2026-12-20 | V1.1.6 intégrée à la branche Nutrition (`1.2.3-rc.3`). Audit des échanges nutritionnels : un manque (journal de la semaine sans programme), proposition **P-NI-22** soumise avec son analyse d'impacts, non développée. | En attente |
| 2026-12-20 | Correctif `1.1.6-rc.1` (BUG-NUT-001, icône du dimanche) validé par l'utilisatrice sur son iPhone ; sauvegarde complète faite ; **publication de la V1.1.6 stable autorisée** (fusion dans `main`, étiquette `v1.1.6`), puis intégration de la 1.1.6 dans la branche Nutrition. | Validée |
| 2026-12-21 | Retour de validation manuelle de la V1.2.4 : BUG-OF-001 (PDF sur iPhone), BUG-OF-002 (repas du menu de démonstration disparus), OF-16 (bibliothèque personnelle globale). Corrigés en `1.2.4-rc.2` (OF-16 à OF-18), avec les deux tests dépendants de la date. | À valider sur iPhone |
| 2026-12-21 | Validation manuelle de la V1.2.4 sur iPhone par l'utilisatrice : **globalement concluante**. Dernière correction visuelle demandée (BUG-UI-001, OF-19), faite en `1.2.4-rc.3`. | Validation visuelle en attente |
| 2026-12-21 | **Stratégie confirmée** : feuille de route initiale maintenue (V1.2.5 J'ai faim, V1.2.6 Hydratation et suppléments, V1.2.7 Pesée hebdomadaire simplifiée, V1.2.8 Intelligence nutritionnelle, V1.2.9 Consolidation générale). **Publication stable de Nutrition après la consolidation de la V1.2.9**, pas avant ; la V1.2.5 attend le prochain mandat fonctionnel. | Validée |
| 2026-12-21 | Mandat **V1.2.5 « J'ai faim »** reçu ; développé en `1.2.5-rc.1` (choix JF-01 à JF-12). | Développé, validation fonctionnelle en attente |
| 2026-12-22 | Mandat de stabilisation de la V1.2.5 : documentation, ajustement de la pastille, commit, push et CI autorisés sur la branche Nutrition ; enquête **BUG-IMPORT-001** (§ 3 octies). Corrigé en `1.2.5-rc.2`. Pas de V1.2.6 avant la revue de ChatGPT et la validation de l'utilisatrice ; publication maintenue après la V1.2.9. | Revue et validation en attente |
| 2026-12-22 | Revue de ChatGPT de la `1.2.5-rc.2` **concluante** : tests, CI et enquête BUG-IMPORT-001 satisfaisants ; **JF-01 à JF-12 approuvés** sous réserve de la validation manuelle sur iPhone (JF-10 : vérifier l'accès au journal). | Validée ; validation iPhone en attente |
| 2026-12-22 | **Correctif de production V1.1.7** (BUG-IMPORT-001) préparé maintenant, sans attendre la V1.2.9, sur une branche indépendante créée à partir de la 1.1.6 publiée, sans fonctionnalité Nutrition. **Aucune publication dans `main` sans autorisation explicite.** Après sa publication : intégration dans la branche Nutrition et contrôle de cohérence. | Validée ; `1.1.7-rc.1` à valider |
| 2026-12-22 | **V1.2.6 Hydratation et suppléments** : commence après la validation manuelle de la `1.2.5-rc.2` **et** la réception de son mandat. Publication stable de Nutrition toujours prévue après la V1.2.9. | Validée |
| 2026-12-22 | **V1.2.5 clôturée** : validation manuelle sur iPhone de « J’ai faim » (`1.2.5-rc.2`) confirmée par l’utilisatrice ; JF-01 à JF-12 approuvés. **Démarrage de la V1.2.6 autorisé** sur la branche Nutrition. La validation du correctif de production V1.1.7 reste indépendante. Aucune publication de Nutrition sur `main` avant la consolidation V1.2.9 et l’autorisation finale. | Validée |
| 2026-12-22 | Aperçu `1.1.7-rc.1` validé par l'utilisatrice sur son iPhone ; **publication de la V1.1.7 stable autorisée** (fusion dans `main`), après vérification de la sauvegarde (complète, confirmée par l'utilisatrice), de la compatibilité et de la CI. **BUG-IMPORT-001 clos.** Intégration de la 1.1.7 dans la branche Nutrition autorisée, avec résolution des conflits et tests de non-régression. Publication de Nutrition toujours prévue après la V1.2.9, avec l'autorisation finale de l'utilisatrice. | Validée |
| 2026-12-23 | **V1.2.6 approuvée** : l'expérience correspond aux attentes de l'utilisatrice ; **P-HS-1 à P-HS-6 et HS-04 à HS-12 approuvés**, à la suite de la revue fonctionnelle de ChatGPT. Clôture demandée après l'intégration de la V1.1.7 et les tests complets (`1.2.6-rc.2`). La V1.2.7 attend son mandat ; publication stable de Nutrition toujours après la V1.2.9. | Validée |
| 2026-12-23 | Mandat **V1.2.7 « Simplification du suivi corporel »** : CORP-01 à CORP-08 confirmées, P-CORP-A à P-CORP-D approuvées avec précisions (§ 3 decies). Développé en `1.2.7-rc.1`. La V1.2.8 attend la revue de ChatGPT, la validation de l'utilisatrice et son mandat ; publication stable de Nutrition toujours après la V1.2.9. | Validée ; `1.2.7-rc.1` et SC-01 à SC-11 à valider |
| 2026-12-23 | **V1.2.7 approuvée et clôturée** : validations fonctionnelles de l'utilisatrice terminées, tout fonctionne ; revue de ChatGPT favorable, **SC-01 à SC-11 approuvés**. Le rappel du dimanche sur un véritable iPhone reste une validation résiduelle, qui ne bloque pas la V1.2.8. | Validée |
| 2026-12-23 | Mandat **V1.2.8 « Intelligence nutritionnelle et coaching intégré »** (§ 3 undecies). Développé en `1.2.8-rc.1`. La V1.2.9 attend la revue de ChatGPT et la validation de l'utilisatrice ; Renpho, Apple Health et l'automatisation des échanges restent en V1.3.x ; aucune publication sur `main`. | Validée ; IN-01 à IN-12 approuvés le 2026-12-23 |
| 2026-12-23 | Revue de ChatGPT de la `1.2.8-rc.1` **favorable** : approbation recommandée de IN-01 à IN-05 et IN-07 à IN-12 ; **IN-06 ajusté** à la demande de l'utilisatrice (entraînement, repos prévu, activité indéterminée), développé en `1.2.8-rc.2`. Statuts des versions précédentes vérifiés dans la feuille de route. Pas de V1.2.9 ni de publication sur `main` avant la validation fonctionnelle finale de la V1.2.8. | Validée ; IN-01 à IN-12 approuvés le 2026-12-23 |
| 2026-12-23 | **BUG-ADJUST-001** signalé par l'utilisatrice sur iPhone (programmation ajustée impossible à appliquer) ; corrigé en `1.2.8-rc.3` (§ 3 duodecies, AJ-01 à AJ-05). Aucune V1.2.9 ni publication sur `main` avant sa validation. | Validée ; correction approuvée le 2026-12-23 |
| 2026-12-23 | **V1.2.8 approuvée et clôturée** : importation et application des ajustements vérifiées par l'utilisatrice sur son iPhone ; **IN-01 à IN-12 et AJ-01 à AJ-05 approuvés** ; protection des séances enregistrées validée, même à une date future. « Annuler le démarrage » non validé manuellement : à garder dans les régressions de la V1.2.9, avec la persistance des ajustements. **La V1.2.9 attend le mandat de consolidation finale de ChatGPT.** Aucune publication sur `main` pour le moment. | Validée |
| 2026-12-23 | Mandat **V1.2.9 « Consolidation finale et préparation à la publication »** (§ 3 terdecies). Développé en `1.2.9-rc.1`. Aucune fusion ni publication autorisée ; étiquette `v1.1.7` toujours en attente d'autorisation ; V1.3.x non commencée. | Validée ; `1.2.9-rc.1` à valider |
| 2026-12-23 | Revue documentaire de la V1.2.9 par ChatGPT **favorable**, sous réserve de la validation finale sur iPhone. **CF-08** (version stable `1.2.9`) et **CF-09** (exemple fictif) approuvés ; étiquette **`v1.1.7`** autorisée, créée sur `c8e5a56` et envoyée. Après la validation iPhone : commit stable, puis suites complètes. Aucune publication sur `main` autorisée. | Validée |
| 2026-12-23 | **CF-10** demandé par l'utilisatrice pendant la validation finale : annuler un démarrage accidentel depuis la fiche de la séance. Correctif ergonomique de la V1.2.9, sans élargissement du périmètre. Développé en `1.2.9-rc.2`. Aucune publication sur `main`. | Validée |
| 2026-12-23 | **`1.2.9-rc.2` validée sur le plan fonctionnel** par l'utilisatrice, validations iPhone terminées, annulation du démarrage comprise ; données de démonstration approuvées (CF-11). Préparation de la version stable `1.2.9` demandée. Rappel de pesée : vérification réelle le 27 décembre, non bloquante. L'étiquette `v1.2.9` sera créée au moment de la publication autorisée. **Aucune publication sur `main` sans autorisation explicite** ; V1.3.x et améliorations futures non commencées. | Validée |
| 2026-12-23 | **Publication de la V1.2.9 autorisée** par l'utilisatrice (fusion dans `main`, GitHub Pages, étiquette `v1.2.9`), après la revue finale favorable de ChatGPT sur `aac9ed9` et une sauvegarde complète vérifiée. Publiée le même jour (`4532540`). V1.3.x et améliorations futures non commencées. | Validée et exécutée |
| 2026-12-24 | **V1.2.9 validée en production** par l'utilisatrice, sur son iPhone et avec ses données réelles, sauf un défaut d'affichage. Mandat V1.2.10 limité à ce correctif visuel (BUG-UI-002) ; aperçu à valider avant publication. | Validée ; correctif en cours |
| 2026-12-24 | **Correctif BUG-UI-002 validé** par l'utilisatrice sur iPhone (`1.2.10-rc.1`). Version stable `1.2.10` à préparer ; publication soumise à son autorisation finale. V1.3.x et améliorations futures non commencées. | Validée |
| 2026-12-24 | **Publication de la V1.2.10 autorisée** par l'utilisatrice (fusion dans `main`, GitHub Pages, étiquette `v1.2.10`). Publiée le même jour (`554f4f4`). | Validée et exécutée |
| 2026-12-24 | **V1.2.10 validée en production** par l'utilisatrice dans son application installée. BUG-UI-002 clos. | Validée |
| 2026-12-24 | Mandat **V1.2.11 « Meal Prep et organisation familiale »** (§ 3 quindecies) : MP-01 à MP-04 validées. Audit et analyse d'impacts faits ; arbitrages MP-A1 à MP-A6 soumis avant tout développement. | Analyse faite, arbitrages en attente |
| 2026-12-24 | **MP-A1 à MP-A6 approuvés** par l'utilisatrice, avec précisions. Développement de la V1.2.11 autorisé ; aucune publication avant la revue de ChatGPT, la validation sur iPhone et son autorisation explicite. Développée en `1.2.11-rc.1`. AF-05 consignée. | Validée |
| 2026-12-24 | **V1.2.11-rc.1 validée sur iPhone** par l'utilisatrice (fonctionnel et visuel). **Publication de la V1.2.11 stable sur `main` autorisée**, après confirmation de sa sauvegarde complète. Aucune nouvelle fonctionnalité. | Validée |
| 2026-12-24 | Sauvegarde complète confirmée par l'utilisatrice, **V1.2.11 publiée** (`ad97295`) et étiquette `v1.2.11` créée avec son accord. | Validée et exécutée |
| 2026-12-24 | **WAL-01** : « Copier pour Walmart » demandé et développement en V1.2.12 autorisé par l'utilisatrice (§ 3 sexdecies). | Validée ; candidate à valider |
| 2026-12-25 | **WAL-02** : limite de 15 aliments par collage constatée par l'utilisatrice ; copie en parties de 15 (§ 3 sexdecies). **WAL-01 et WAL-02 validées** le même jour. | Validée |
| 2026-12-25 | Sauvegarde complète confirmée par l'utilisatrice, **V1.2.12 publiée** (`0b76017`) et étiquette `v1.2.12` créée avec son accord. | Validée et exécutée |
| 2026-12-24 | **Priorité à l'utilisation quotidienne en conditions réelles.** Les améliorations futures restent au backlog (AF-01 à AF-05, V1.3.x), sans amorcer leur développement. | Validée |
