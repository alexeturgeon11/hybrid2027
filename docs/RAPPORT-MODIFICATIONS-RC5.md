# Rapport de stabilisation — V1.1 Training & Wellness RC5 (`1.1.5-rc.5`)

> Rapport de version du 2026-12-19. Branche `correctif/v1.1.5-sauna`, créée à partir de `main` (= `1.1.5-rc.4` en ligne, commit `6c3d512`).
> **Statut :** développement terminé ✓ · validation technique ✓ · **aperçu validé sur l'iPhone par l'utilisatrice le 2026-12-19, sans anomalie** ✓ · publication non autorisée (rien n'est fusionné dans `main`). Suite : `RAPPORT-INTEGRATION-V1.1.5.md`.
> Décisions appliquées : DEV-02 (correctif sur une branche indépendante), DEV-04 (la V1.1.5 stable avant la Nutrition), DEV-06 (WebKit et contrôles automatisés). Voir `DECISIONS-FONCTIONNELLES.md`.

## 1. Changement dans l'application (un seul)

**Défaut corrigé :** dans la feuille de détails d'une activité de récupération (« ⋯ » sur une pastille), la durée était perdue si l'on tapait la température moins d'une demi-seconde après.
- **Présent depuis :** la 1.1.1, donc aussi dans la RC4 en ligne.
- **Effet :** le bilan affichait une durée vide.

- **Cause.** Chaque champ s'enregistre automatiquement 450 ms après la frappe. Les deux enregistrements lisaient la même fiche, encore sans durée, et le second écrivait par-dessus le premier.
- **Correction.** Dans `updateOccurrence` (`src/logic/wellness.ts`), les enregistrements d'une même occurrence passent en file d'attente, un à la fois. Chacun part de la version la plus récente en mémoire. L'écran (`OccEditor`, `src/screens/Wellness.tsx`) n'a plus à lire l'état lui-même.
- **Effet secondaire corrigé.** Une occurrence supprimée pendant une saisie n'est plus recréée par l'enregistrement en attente.
- **Inchangé :** l'enregistrement en un toucher sur la pastille, les écrans, les formats JSON, la base IndexedDB (v5) et la sauvegarde (1.0).

## 2. Contrats et données

| Élément | Changement |
|---|---|
| `hybrid2027.program`, `.adjustment`, `.weeklyReport` (1.6), `.backup` (1.0) | **Aucun** |
| IndexedDB (`hybrid2027`, v5) | **Aucun** : pas de migration |
| Données existantes | Aucune n'est modifiée. Les occurrences déjà enregistrées sans durée restent telles quelles. |

## 3. Qualité : tests et contrôles

| Environnement | Résultat |
|---|---|
| Chromium, `npm test` | **15/15 étapes, 204/204 vérifications** (dont les tests 5 et 12 de `e2e-v111`, et la nouvelle étape sauna) |
| WebKit, `npm run test:webkit` (nouveau) | **15/15 étapes, 204/204 vérifications** |
| CI GitHub Actions (nouveau) | Exécution `50537440234` sur `7453b46` : **succès** |
| `npm run typecheck` | OK |
| Vrai iPhone | **À faire** : `VALIDATION-MANUELLE.md`, parties A0 et A′ |

- **Test de régression** `scripts/e2e-v115-sauna.mjs` (7 tests). Il couvre la saisie rapide, la correction rapide, la fermeture immédiate, la relecture après rechargement, la suppression pendant une saisie, puis vérifie qu'il n'y a ni erreur ni requête externe. Lancé sur la **RC4** : 4 échecs sur 7 (défaut reproduit). Sur la **RC5** : 7/7 avec les deux moteurs.
- **Parcours critiques couverts** sous Chromium et WebKit, par les suites existantes :
  - import JSON (programme, ajustement) ;
  - persistance IndexedDB ;
  - migrations depuis les versions publiées 1.0.0 à 1.1.4 ;
  - sauvegarde et restauration, y compris d'une sauvegarde 1.0 ;
  - reprise d'une séance ;
  - check-ins Wellness ;
  - entraînements supplémentaires ;
  - navigation mobile sur 3 tailles d'iPhone ;
  - hors ligne, mise à jour et cache du service worker (RC1, sous `/hybrid2027/`).
- **WebKit, premier passage : 8 étapes sur 15.** Tous les écarts venaient des scripts de test et sont corrigés sans retirer ni assouplir de vérification. Détail dans `RAPPORT-TESTS.md` § 0.
  - **Délais fixes trop courts pour Safari.** Restauration : 2 705 ms sous WebKit contre 283 ms sous Chromium. Le chargement de la démo est lui aussi plus lent.
  - **API propres à Chromium** : permission presse-papiers, molette de souris.
- **CI** : `.github/workflows/tests.yml` lance le typecheck et `npm test` sur les branches de travail et les pull requests. Elle ne tourne jamais sur `main` et ne publie rien. Gratuite pour un dépôt public.

## 4. Limites connues

- **Aucune validation sur un vrai iPhone pour l'instant.** WebKit sous Playwright (Windows) approche Safari, mais ne remplace pas iOS (DEV-06).
- **Presse-papiers :** la copie du rapport (« Copier le rapport ») n'est pas vérifiable automatiquement sous WebKit. Elle est à vérifier à la main (A′ 6).
- **Safari est plus lent** pour une restauration et pour le chargement de la démo (quelques secondes). L'app affiche « Données restaurées » ou « Démo chargée » à la fin. Un indicateur de progression pourrait être ajouté plus tard : c'est une proposition, non validée.
- **Aperçu (artefact Claude) :** il ne permet ni téléchargement (donc pas d'export de sauvegarde), ni service worker, ni installation sur l'écran d'accueil. Ces points sont vérifiés à la partie B, dans la vraie application.

## 5. Branches et préservation de la Nutrition

- `amelioration/nutrition-v1.2.0` (1.2.0-rc.1) n'est **pas touchée** par ce correctif. Elle garde, jusqu'à l'intégration, les 2 échecs connus de `e2e-v111` (sauna).
- **Après la publication de la V1.1.5 stable**, il faudra intégrer dans la branche Nutrition :
  - le correctif ;
  - `_engine.mjs`, les attentes WebKit et la CI ;
  - puis relancer `npm test` et `npm run test:webkit` sur la branche Nutrition, dont les tests V1.2.0.
- Ces branches restent séparées : `documentation/consolidation-2026-12`, `correctif/v1.1.5-sauna`, `amelioration/nutrition-v1.2.0`. Leur stratégie de fusion sera décidée après la revue avec ChatGPT.

## 6. Prochaines étapes (chacune sur autorisation)

1. L'utilisatrice valide la RC5 dans l'aperçu (A0, A′).
2. Décision sur la stratégie de fusion (documentation, RC5).
3. Passage à `1.1.5`, fusion dans `main`, vérification sur l'iPhone (partie B), étiquette `v1.1.5`.
4. Intégration du correctif et des outils de test dans la branche Nutrition, puis tests de régression.
