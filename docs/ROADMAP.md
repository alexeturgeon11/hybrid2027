# HYBRID 2027 — Feuille de route officielle

> **Document actif.** Validée par l'utilisatrice et ChatGPT le 2026-12-19.
> L'ordre et le périmètre des incréments ne changent pas sans une validation fonctionnelle de l'utilisatrice, consignée dans [`DECISIONS-FONCTIONNELLES.md`](DECISIONS-FONCTIONNELLES.md).

## Incréments

| Version | Périmètre | État au 2026-12-19 |
|---|---|---|
| **V1.1.5** | Stabilisation Training & Wellness | `1.1.5-rc.4` en ligne. RC5 en préparation (correctif du sauna, branche `correctif/v1.1.5-sauna`). Stable à publier après validation sur l'iPhone. |
| **V1.2.0** | Fondation et planification Nutrition | `1.2.0-rc.1` sur la branche `amelioration/nutrition-v1.2.0`. **Pas en production.** En attente de validation. |
| V1.2.1 | Journal alimentaire et intégration de la Nutrition au bilan hebdomadaire | Non commencé. Démarre seulement après l'approbation de la V1.2.0. |
| V1.2.2 | AI Food Exchange : descriptions, photos et échanges JSON | Non commencé |
| V1.2.3 | Personal Food Library (bibliothèque d'aliments personnelle) | Non commencé |
| V1.2.4 | Planification familiale, recettes, épicerie et restants | Non commencé |
| V1.2.5 | « J'ai faim » | Non commencé |
| V1.2.6 | Hydratation et suppléments | Non commencé |
| V1.2.7 | Composition corporelle | Non commencé |
| V1.2.8 | Intelligence nutritionnelle | Non commencé |
| V1.2.9 | Consolidation Nutrition | Non commencé |
| V1.3.x | Connectivité : Apple Health, Renpho, évolution des échanges de données (incluant éventuellement le CSV) | Non commencé |

**Le CSV est explicitement reporté** à la V1.3.x : aucun nouvel import ni export CSV n'est prévu avant (par exemple pour la Nutrition). L'import CSV de composition corporelle déjà en production (en-têtes RENPHO, écran Progression) reste tel quel.

## Règles de séquencement

1. **La V1.1.5 stable passe avant toute Nutrition en production** (décision DEV-04).
2. Une version Nutrition n'est fusionnée dans `main` qu'après la stabilisation de Training & Wellness et la validation explicite de l'utilisatrice.
3. Une fonctionnalité n'est pas développée avant son incrément, même si elle est déjà décidée (voir les décisions NUT-01 à NUT-08).
4. Chaque incrément suit le protocole décrit dans [`CLAUDE.md`](../CLAUDE.md) (section « Protocole à chaque incrément »).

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
