# Rapport final — branche d'intégration V1.1.5 stable

> Rapport du 2026-12-19, pour la dernière revue avec ChatGPT.
> **Branche :** `integration/v1.1.5`, créée à partir de `main` (`6c3d512`, = `1.1.5-rc.4` en ligne).
> **Version :** `1.1.5`. Constante du service worker : `hybrid2027-1.1.5-mxv1kgdy`.
> **Statut :** développement terminé ✓ · validation technique ✓ · aperçu RC5 validé sur l'iPhone ✓ · **publication en attente de l'autorisation explicite de l'utilisatrice**. Rien n'est fusionné dans `main`, et la V1.2.1 n'est pas commencée.

## 1. Contenu de la branche

| Étape | Commit | Contenu |
|---|---|---|
| Fusion 1 | `48491fd` | `documentation/consolidation-2026-12` (`6fe9100`) : feuille de route, décisions DEV, NUT et NAV, analyse d'impacts, `CLAUDE.md`, procédure de publication, `.gitignore` |
| Fusion 2 | `f42bc1f` | `correctif/v1.1.5-sauna` (`37013c3`) : correctif « sauna » (RC5), tests WebKit, CI, rapports |
| Version stable | `61ab9f4` | `1.1.5`, rebuild, documentation de publication (voir § 5) |

- **Conflits de fusion : aucun.** Les deux branches modifient des fichiers différents. Fusions faites avec `--no-ff`, pour garder la trace de chaque branche.
- **Code de l'application changé par rapport à la production :** `src/logic/wellness.ts` et `src/screens/Wellness.tsx` (correctif sauna), plus le numéro de version. Rien d'autre.
- **Navigation :** aucun changement (NAV-07). Les décisions NAV-01 à NAV-07 et P-NAV-A à E sont consignées, cohérentes entre `ROADMAP.md`, `DECISIONS-FONCTIONNELLES.md` et `CLAUDE.md`. Elles sont à implémenter en V1.2.1 seulement.
- **Contrats et données :** programme 1.0, ajustement 1.0, bilan 1.6 (relit la 1.5), sauvegarde 1.0 ; IndexedDB v5. **Aucun changement, aucune migration.**
- La branche Nutrition (`amelioration/nutrition-v1.2.0`) n'est pas touchée.

## 2. Résultats des tests

| Environnement | Où | Résultat |
|---|---|---|
| Chromium, `npm test` | RC5 (`37013c3`) | 15/15 étapes, 204/204 vérifications |
| WebKit, `npm run test:webkit` | RC5 (`37013c3`) | 15/15 étapes, 204/204 vérifications |
| CI GitHub Actions | RC5 : `7453b46` (exécution `50537440234`), `37013c3` (exécution `50540928526`) | Succès, succès |
| Chromium, `npm test` | **Branche combinée, version 1.1.5** | **15/15 étapes, 204/204 vérifications** (18 h 30) |
| WebKit, `npm run test:webkit` | **Branche combinée, version 1.1.5** | **15/15 étapes, 204/204 vérifications** (18 h 39) |
| `npm run typecheck` | Branche combinée | OK |
| CI GitHub Actions | **Branche combinée, version 1.1.5** (`61ab9f4`, exécution `50554954444`) | **Succès** |
| Vrai iPhone | Aperçu RC5 | **Validé par l'utilisatrice le 2026-12-19, aucune anomalie** (A0 et A′) |

Les 15 étapes de non-régression : compilation ; types ; contrats JSON ; algorithme Readiness ; export du bilan ; V1.0 (16 critères) ; V1.1 (migration depuis 1.0.0) ; V1.1.1 à V1.1.4 (migrations successives) ; Aujourd'hui sur 3 tailles d'iPhone ; RC1 (production 1.1.0, GitHub Pages, hors ligne, mise à jour) ; RC4 (entraînements supplémentaires) ; régression « sauna ».

Écarts WebKit du premier passage (8/15) : tous venaient des scripts de test, aucun défaut de l'application. Analyse dans `RAPPORT-TESTS.md` § 0.

## 3. Limites

- La 1.1.5 n'a pas encore tourné dans la **vraie** application installée sur l'iPhone. C'est la partie B de `VALIDATION-MANUELLE.md`, après publication.
- Sauvegarde, service worker et mode hors ligne ne sont pas vérifiables dans l'aperçu. Ils sont couverts par les tests automatisés et par la partie B.
- Sur Safari, une restauration prend environ 3 s sans indicateur. Ce n'est pas un défaut. Consigné comme amélioration future **AF-01** (« Restauration en cours… »), non implémentée.

## 4. Documentation mise à jour sur cette branche

- `VALIDATION-MANUELLE.md`, `RAPPORT-TESTS.md`, `RAPPORT-MODIFICATIONS-RC5.md`, `DECISIONS-FONCTIONNELLES.md` § 4 : validation iPhone de l'aperçu RC5 consignée.
- `DECISIONS-FONCTIONNELLES.md` § 3 bis : AF-01 ; § 4 : stratégie d'intégration validée.
- `PUBLICATION-GITHUB.md` § 5 bis : **procédure de sauvegarde, de publication et de retour arrière** de la V1.1.5.
- `ROADMAP.md`, `CLAUDE.md`, `README.md`, `CHANGELOG.md` (entrée 1.1.5) : état à jour.

## 5. Publication (après autorisation seulement)

Résumé de `PUBLICATION-GITHUB.md` § 5 bis :
1. **Utilisatrice :** sauvegarde complète dans l'app actuelle (RC4), enregistrée dans Fichiers.
2. **Claude :** vérifier que `main` est toujours à `6c3d512`, `git merge --no-ff integration/v1.1.5`, push, vérifier que le `sw.js` en ligne porte `hybrid2027-1.1.5-`.
3. **Utilisatrice :** partie B sur l'iPhone, après environ 10 minutes, sans jamais supprimer l'icône.
4. **Claude, avec accord :** étiquette `v1.1.5`.
5. **Retour arrière** si défaut bloquant : `git revert -m 1` du commit de fusion. Sans risque pour les données, puisque la base et les formats n'ont pas changé.

## 6. Décisions ouvertes

| Sujet | Qui | Quand |
|---|---|---|
| **Autorisation de publier la V1.1.5 dans `main`** | Utilisatrice | Après la revue de ChatGPT |
| Bilan hebdomadaire en 1.6 (rétrocompatible, déjà dans la RC4) : le garder | Utilisatrice | Avant la publication (aucune objection reçue jusqu'ici) |
| DEV-01 : visibilité du dépôt (options A à D) | Utilisatrice | Indépendant de la publication |
| `examples/program-12-semaines.json` : programmation réelle ou fictive ? | Utilisatrice | Indépendant de la publication |
| Intégration de la 1.1.5 dans la branche Nutrition, puis tests | Utilisatrice et ChatGPT | Après la publication |
| 6 décisions V1.2.0 et collation « avant / pendant » | Utilisatrice et ChatGPT | Avant la V1.2.0 |
