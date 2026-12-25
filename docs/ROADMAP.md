# HYBRID 2027 — Feuille de route officielle

> **Document actif.** Validée par l'utilisatrice et ChatGPT le 2026-12-19.
> **Révisée le 2026-12-21** (mandat V1.2.4) : V1.2.7 = simplification du suivi corporel et pesée hebdomadaire (CORP-01 à CORP-08), Renpho prioritaire en V1.3.x.
>
> **Principe directeur de conception (PD-01, validé le 2026-12-21)** : *une donnée ne mérite d'être suivie que si elle contribue à une meilleure décision.* On privilégie systématiquement la réduction de la charge mentale, la simplicité de saisie, la valeur réelle des données, l'autonomie de l'utilisatrice, l'absence de culpabilisation et la réutilisation des informations déjà disponibles.
>
> L'ordre et le périmètre des incréments ne changent pas sans une validation fonctionnelle de l'utilisatrice, consignée dans [`DECISIONS-FONCTIONNELLES.md`](DECISIONS-FONCTIONNELLES.md).

> **Priorité depuis le 2026-12-24 (utilisatrice)** : **l'utilisation quotidienne en conditions réelles**. Les améliorations futures (AF-01 à AF-05, V1.3.x) restent au backlog ; aucune n'est amorcée sans mandat. Un défaut constaté à l'usage peut faire l'objet d'un correctif.

## Incréments

| Version | Périmètre | État au 2026-12-24 |
|---|---|---|
| **V1.1.5** | Stabilisation Training & Wellness. **Aucun changement de navigation** (NAV-07) | ✅ **Publiée le 2026-12-19** (`main`, commit `a3efc9a`, étiquette `v1.1.5`). Validée par l’utilisatrice dans l’application publiée sur son iPhone. |
| **V1.1.6** | Correctif de persistance IndexedDB (BUG-NUT-001) et icône du dimanche. Aucun changement de format ni de base | ✅ **Publiée le 2026-12-20** (`main`, étiquette `v1.1.6`). Aperçu validé par l'utilisatrice sur son iPhone. |
| **V1.1.7** | Correctif des importations et de la restauration (BUG-IMPORT-001) : restauration annulée en entier en cas d'erreur, fichiers illisibles signalés, dernier fichier choisi retenu. Aucun changement de format ni de base, aucune fonctionnalité Nutrition | ✅ **Publiée sur `main` le 2026-12-22** (commit `c8e5a56`), validée par l'utilisatrice sur son iPhone ; **BUG-IMPORT-001 clos**. Étiquette `v1.1.7` à autoriser. Intégrée à la branche Nutrition en `1.2.6-rc.2`. |
| **V1.2.0** | Fondation et planification Nutrition — **bloc « Nutrition quotidienne »** | Développement terminé, validation technique faite (`1.2.1-rc.1`, branche `amelioration/nutrition-v1.2.0`, qui intègre la 1.1.5). **Pas en production.** Validation regroupée avec la V1.2.1 (DEV-07). **Validé par l'utilisatrice sur iPhone le 2026-12-23** avec la `1.2.9-rc.2`. |
| V1.2.1 | Journal alimentaire et intégration de la Nutrition au bilan hebdomadaire. **Nouvelle navigation** : Nutrition remplace Progression comme onglet (NAV-01 à NAV-07, P-NAV-A à P-NAV-E). La composition corporelle existante est déplacée telle quelle dans Nutrition, import CSV compris | **Développement terminé, validation technique faite** (`1.2.1-rc.1`, mandat du 2026-12-19). Non publiée. **Validé par l'utilisatrice sur iPhone le 2026-12-23** avec la `1.2.9-rc.2`. Choix d'implémentation : `DECISIONS-FONCTIONNELLES.md` § 3 ter. |
| V1.2.2 | AI Food Exchange : descriptions, photos et échanges JSON — **bloc « Nutrition intelligente »** | **Développement terminé, validation technique faite** (`1.2.2-rc.1`, mandat du 2026-12-20). **Bloc approuvé pour poursuivre par l'utilisatrice le 2026-12-21**, avec la V1.2.3 ; non publié. Choix : `DECISIONS-FONCTIONNELLES.md` § 3 quater (NI-01 à NI-10). |
| V1.2.3 | Personal Food Library (bibliothèque d'aliments personnelle) — **bloc « Nutrition intelligente »** | **Développement terminé, validation technique faite** (`1.2.3-rc.1`, puis `1.2.3-rc.3` : correctif de persistance et intégration de la V1.1.6 ; `1.2.3-rc.4` : **bilan 1.9** avec ou sans programme, DEC-01 et DEC-03). **Validée fonctionnellement par l'utilisatrice sur iPhone le 2026-12-21** (bloc approuvé pour poursuivre ; non publié). Choix : NI-11 à NI-20. |
| V1.2.4 | **Organisation familiale** : pastilles Menu · Recettes · Épicerie, portions familiales et rendement, recettes, restants, liste d'épicerie (NUT-04 à NUT-08) | **Développement terminé, validation technique faite** (`1.2.4-rc.1`, mandat du 2026-12-21 ; stabilisation `1.2.4-rc.2`, puis `1.2.4-rc.3` : BUG-UI-001). Validation manuelle sur iPhone **globalement concluante** le 2026-12-21 ; clôturé : **Validé par l'utilisatrice sur iPhone le 2026-12-23** avec la `1.2.9-rc.2`, correction visuelle comprise. Choix : OF-01 à OF-19. |
| V1.2.5 | **« J'ai faim »** : jusqu'à trois suggestions selon l'heure, le menu du jour, la bibliothèque, les favoris et le temps de préparation connu | **Incrément clôturé** (`1.2.5-rc.2`, commit `8bc8ab6`) : validation technique réussie, revue de ChatGPT concluante, **validation manuelle sur iPhone confirmée par l’utilisatrice le 2026-12-22**, JF-01 à JF-12 approuvés. Non publié (publication après la V1.2.9). |
| V1.2.6 | **Hydratation et suppléments** : eau en un toucher, routine de suppléments à cocher, bilan 1.10 (HS-01 à HS-12) | **Incrément clôturé** (`1.2.6-rc.2`, qui intègre la V1.1.7) : validation technique (`RAPPORT-TESTS.md`), revue de ChatGPT, **approbation de l'utilisatrice le 2026-12-23**, P-HS-1 à 6 et HS-04 à 12 approuvés. Non publié (publication après la V1.2.9). |
| V1.2.7 | **Simplification du suivi corporel et pesée hebdomadaire** (CORP-01 à CORP-07) : poids du dimanche matin dans Wellness, carte de rappel le dimanche, retrait de Composition de Nutrition, anciennes données conservées. *Remplace l'ancien périmètre « enrichissement de la composition corporelle ».* Analyse d'impacts : `DECISIONS-FONCTIONNELLES.md` § 3 quinquies ; choix SC-01 à SC-11 : § 3 decies | **Incrément clôturé** (`1.2.7-rc.1`) : validation technique (`RAPPORT-TESTS.md`), revue favorable de ChatGPT, **validation de l'utilisatrice le 2026-12-23**, SC-01 à SC-11 approuvés. Vérification en conditions réelles **le dimanche 27 décembre 2026**, non bloquante : rappel de pesée. Non publié (publication après la V1.2.9). |
| V1.2.8 | **Intelligence nutritionnelle et coaching intégré** : bilan consolidé Sport, Wellness et Nutrition par jour, couverture des données, consignes au coach (NAV-07). Audit et choix IN-01 à IN-12 : `DECISIONS-FONCTIONNELLES.md` § 3 undecies | **Incrément clôturé** (`1.2.8-rc.3`, commit `a696ee3`, mandat du 2026-12-23) : validation technique (`RAPPORT-TESTS.md`). Revue de ChatGPT favorable le 2026-12-23, IN-06 ajusté. **BUG-ADJUST-001** (ajustement impossible à appliquer), trouvé sur iPhone, corrigé en `1.2.8-rc.3`. **Validation de l'utilisatrice le 2026-12-23** : importation et application des ajustements vérifiées sur son iPhone, IN-01 à IN-12 et AJ-01 à AJ-05 approuvés. « Annuler le démarrage » essayé et validé sur iPhone le 2026-12-23. Non publié (publication après la V1.2.9). |
| V1.2.9 | **Consolidation finale**, puis **publication stable de Nutrition** sur `main` (après autorisation explicite). Aucune nouvelle fonctionnalité. Constats CF-01 à CF-11 : `DECISIONS-FONCTIONNELLES.md` § 3 terdecies | **Validée par l'utilisatrice sur iPhone le 2026-12-23** (`1.2.9-rc.2`). Validation technique finale faite (`RAPPORT-TESTS.md`), revue finale de ChatGPT favorable. ✅ **Publiée le 2026-12-23 (`main`, commit `4532540`, étiquette `v1.2.9`)**. Reste : vérification de l'app installée par l'utilisatrice, puis rappel de pesée le 27 décembre. Plan : `PUBLICATION-GITHUB.md` § 5 quater. |
| **V1.2.10** | **Correctif visuel** BUG-UI-002 : objectifs longs du programme qui débordaient et dézoomaient la page. Aucun changement de données, de contrat JSON ni de base | Mandat du 2026-12-24. Développée en `1.2.10-rc.1` (branche `correctif/v1.2.10-affichage`, créée depuis `main`), validation technique faite (`RAPPORT-TESTS.md`). **Validée par l'utilisatrice sur iPhone le 2026-12-24.** Version stable **`1.2.10`** préparée, identique au numéro près. ✅ **Publiée le 2026-12-24 (`main`, commit `554f4f4`, étiquette `v1.2.10`)**. Application installée validée par l'utilisatrice le même jour ; **BUG-UI-002 clos**. |
| **V1.2.11** | **Meal Prep et organisation familiale** (MP-01 à MP-04) : pastille Planification, blocs et préparations quotidiennes, carte dans Aujourd'hui, menu `nutritionPlan` 1.1 | Mandat du 2026-12-24, branche `amelioration/v1.2.11-meal-prep` créée depuis la V1.2.10. Audit et analyse faits (`DECISIONS-FONCTIONNELLES.md` § 3 quindecies). Arbitrages MP-A1 à MP-A6 approuvés le 2026-12-24. Développée en `1.2.11-rc.1`, **validée par l'utilisatrice sur iPhone le 2026-12-24**. Version stable **`1.2.11`** préparée, identique au numéro près. ✅ **Publiée le 2026-12-24 (`main`, commit `ad97295`, étiquette `v1.2.11`)**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde complète confirmée. Reste : vérification de l'app installée par l'utilisatrice. |
| **V1.2.12** | **Copier l'épicerie pour Walmart** (WAL-01) : aliments non cochés, sans quantités, en parties de 15 (WAL-02). Aucun changement de données, de contrat JSON ni de base | Demande du 2026-12-24, développée en `1.2.12-rc.1`, puis `1.2.12-rc.2` (branche `amelioration/v1.2.12-copier-walmart`). **Validée par l'utilisatrice le 2026-12-25** ; ✅ **Publiée le 2026-12-25 (`main`, commit `0b76017`, étiquette `v1.2.12`)**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde complète confirmée. |
| V1.3.x | **Connectivité et automatisation** : **Renpho en priorité** (CORP-08), Apple Health, évolution des échanges de données (incluant éventuellement le CSV) | Non commencé |

**Le CSV est explicitement reporté** à la V1.3.x : aucun nouvel import ni export CSV n'est prévu avant (par exemple pour la Nutrition). L'import CSV de composition corporelle déjà en production (en-têtes RENPHO, écran Progression, puis Nutrition dès la V1.2.1) reste tel quel.

## Règles de séquencement

1. **La V1.1.5 stable passe avant toute Nutrition en production** (décision DEV-04).
2. Une version Nutrition n'est fusionnée dans `main` qu'après la stabilisation de Training & Wellness et la validation explicite de l'utilisatrice.
3. Une fonctionnalité n'est pas développée avant son incrément, même si elle est déjà décidée (voir les décisions NUT-01 à NUT-08).
4. **Navigation** : orientation NAV-01 à NAV-07 et décisions P-NAV-A à P-NAV-E validées le 2026-12-19, analyse d’impacts approuvée. Implémentée en **V1.2.1** (`1.2.1-rc.1`) (`DECISIONS-FONCTIONNELLES.md` § 2 bis et 2 ter).
5. Chaque incrément suit le protocole décrit dans [`CLAUDE.md`](../CLAUDE.md) (section « Protocole à chaque incrément »).
6. **Blocs fonctionnels** (DEV-07) : voir la section suivante.

## Développement par blocs fonctionnels (DEV-07, validé le 2026-12-19)

Les versions de la feuille de route sont regroupées en **blocs fonctionnels**.

- **On conserve, à chaque incrément technique :** sa branche ou ses commits, sa version (`package.json`, `CHANGELOG.md`), et tous les tests automatiques (Chromium, WebKit, CI, contrats, migrations, sauvegarde et restauration). Aucun incrément n'avance avec des tests en échec non documentés.
- **On regroupe, par bloc :** la validation fonctionnelle et la validation manuelle par l'utilisatrice (aperçu, puis iPhone). Une seule session de validation à la fin du bloc, au lieu d'une par version.
- **Un bloc commence par un mandat fonctionnel consolidé** (fourni par ChatGPT et validé par l'utilisatrice), et se publie en une fois, après validation et autorisation explicite.
- Les rapports intermédiaires restent synthétiques. Un rapport complet est produit à la fin du bloc.

| Bloc | Versions | État |
|---|---|---|
| Stabilisation Training & Wellness | V1.1.5 | ✅ Publié le 2026-12-19 |
| Correctif de persistance | V1.1.6 | ✅ Publié le 2026-12-20 |
| Correctif des importations et de la restauration | V1.1.7 | ✅ Publié le 2026-12-22 |
| **Nutrition quotidienne** | V1.2.0 + V1.2.1, nouvelle navigation comprise (NAV-01 à 07, P-NAV-A à E) | Mandat reçu le 2026-12-19. Développé en `1.2.1-rc.1`. **Validé par l'utilisatrice sur iPhone le 2026-12-23** avec la `1.2.9-rc.2` : bloc clôturé. |
| **Nutrition intelligente** | V1.2.2 + V1.2.3 | Développé jusqu'en `1.2.3-rc.4` (bilan 1.9). **Validé par l'utilisatrice sur iPhone le 2026-12-21**, approuvé pour poursuivre ; non publié. |
| **Organisation familiale** | V1.2.4 | Mandat reçu le 2026-12-21. Développé en `1.2.4-rc.1`, stabilisé en `1.2.4-rc.2` (BUG-OF-001, BUG-OF-002, OF-16) puis `1.2.4-rc.3` (BUG-UI-001). Validation manuelle globalement concluante le 2026-12-21 ; **Validé par l'utilisatrice sur iPhone le 2026-12-23** avec la `1.2.9-rc.2` : bloc clôturé. **Pas de publication de Nutrition sur `main` avant la fin de la V1.2.9.** |
| **« J'ai faim »** | V1.2.5 | Mandat reçu le 2026-12-21. Développé en `1.2.5-rc.1`, stabilisé en `1.2.5-rc.2` (BUG-IMPORT-001). Revue de ChatGPT concluante le 2026-12-22 ; **validé sur iPhone par l’utilisatrice le 2026-12-22 : bloc clôturé.** |
| **Hydratation et suppléments** | V1.2.6 | Mandat reçu le 2026-12-22. Développé en `1.2.6-rc.1`, V1.1.7 intégrée en `1.2.6-rc.2` ; **approuvé par l'utilisatrice le 2026-12-23 : bloc clôturé.** |
| **Suivi corporel simplifié** | V1.2.7 | Mandat reçu le 2026-12-23. Développé en `1.2.7-rc.1` ; **approuvé par l'utilisatrice le 2026-12-23 : bloc clôturé.** |
| **Coaching intégré** | V1.2.8 | Mandat reçu le 2026-12-23. Développé en `1.2.8-rc.1` ; revue de ChatGPT favorable, IN-06 ajusté en `1.2.8-rc.2`, BUG-ADJUST-001 corrigé en `1.2.8-rc.3`. **Bloc clôturé** : validé par l'utilisatrice le 2026-12-23. |
| **Consolidation finale** | V1.2.9 | Mandat reçu le 2026-12-23. Développé en `1.2.9-rc.1` et `1.2.9-rc.2`. **Validé par l'utilisatrice sur iPhone le 2026-12-23** avec la `1.2.9-rc.2`. ✅ Publiée le 2026-12-23 (`main`, commit `4532540`, étiquette `v1.2.9`), avec tous les blocs Nutrition. |
| Bloc suivant | V1.3.x connectivité | À définir ; ne pas commencer sans mandat |

## États d'une version

Une version passe par quatre états distincts, qu'on ne confond pas :

| État | Signification | Qui le déclare |
|---|---|---|
| **Développement terminé** | Le code est écrit et commité sur sa branche. | Claude Code |
| **Validation technique** | `npm test`, `npm run typecheck`, les contrats JSON, les migrations et la sauvegarde/restauration sont vérifiés. Les échecs restants sont documentés. | Claude Code |
| **Validation utilisatrice** | L'utilisatrice a essayé la version (aperçu ou iPhone) et l'a approuvée. | L'utilisatrice |
| **Publication** | La branche est fusionnée dans `main` (donc en ligne sur l'iPhone) et l'étiquette de version est créée. | Claude Code, **seulement après autorisation explicite** |

## Documents de référence par incrément

- V1.1.x : [`FONCTIONNALITES.md`](FONCTIONNALITES.md), [`READINESS.md`](READINESS.md), [`RAPPORT-MODIFICATIONS-RC4.md`](RAPPORT-MODIFICATIONS-RC4.md), [`VALIDATION-MANUELLE.md`](VALIDATION-MANUELLE.md).
- V1.2.x : `NUTRITION-ARCHITECTURE.md`, `RAPPORT-V1.2.0.md` et `VALIDATION-MANUELLE-V1.2.0.md`. Ces documents existent sur la branche `amelioration/nutrition-v1.2.0`, et pas encore sur `main`.
