# Rapport de consolidation — V1.1 Training & Wellness RC1

Version candidate `1.1.5-rc.1` · 17 décembre 2026 · base de départ : V1.1.4 (build `1.1.4-mxs7m4s6`)

## 1. Audit initial

| Point | Constat |
|---|---|
| Dernière version cumulative | Code source V1.1.4 (session de développement). Point de restauration : archive complète du code et de la compilation 1.1.4, faite avant toute modification. |
| Commit Git de référence | Dépôt `alexeturgeon11/hybrid2027`, commit **`48f88e2`** (13 décembre 2026, « Add files via upload »). Aucune étiquette. |
| **Version réellement en ligne** | **1.1.0** (build `1.1.0-mxmd7sup`, base de données v1). Les versions 1.1.1 à 1.1.4 n'ont **jamais été publiées**. La mise à jour fera passer la base de v1 à v5 en une fois ; ce chemin est testé avec le fichier exact publié. |
| Défaut de la publication actuelle | Les icônes sont à la racine du dépôt, alors que l'application les cherche dans `icons/`. Résultat : pas d'icône d'écran d'accueil, et le service worker ne peut pas s'installer, donc **pas de mode hors ligne**. Le dépôt contient aussi un ZIP superflu. Corrigé par la structure RC1 (dossier `icons/`, `.nojekyll`) ; procédure documentée. |
| Fonctionnalités | Toutes présentes (V1.0 à V1.1.4) ; vérifié par les 6 suites existantes avant modification. |
| Persistance | IndexedDB `hybrid2027` v5, 18 stores, cache mémoire, écritures transactionnelles, sauvegarde JSON `hybrid2027.backup` 1.0. |
| Contrats JSON | `program` 1.0, `adjustment` 1.0, `weeklyReport` 1.5. |
| Doublons identifiés | Ancien indicateur (`IndicatorCard`) et vue de tendances (`TrendsSection`) devenus redondants avec Readiness et Tendances ; route `dailyCheckin` inutilisée ; analyses croisées appelées à aller dans Progression ; trois calculs de distance de course. |
| Risques de régression | Navigation Wellness (sélecteurs des tests), statut des prescriptions (historique), démonstration qui écrase des check-ins personnels, migration v1 → v5 en une fois. |

## 2. Fonctionnalités préservées

Toutes les fonctionnalités de la V1.0 à la V1.1.4 sont conservées : programmes, versions, carnet, progression, coaching JSON, Wellness, carte corporelle, soins, réhabilitation, restrictions, Readiness, tendances. Aucun champ historique n'est supprimé. Les indicateurs secondaires de l'ancienne vue de tendances sont regroupés dans Tendances › Indicateurs › « Autres indicateurs ». Les 114 vérifications des suites des versions précédentes passent toujours.

## 3. Améliorations ergonomiques

- **Aujourd'hui = centre de contrôle** :
  - restrictions en tête, séance prévue, Readiness, réhabilitation, check-ins Matin / Soir (ouverture directe), symptômes à suivre, favoris, aperçu de la semaine ;
  - sections vides masquées, symptômes repliables.
- **Wellness en 4 espaces** sans défilement horizontal : Aujourd'hui · Récupération (Activités / Journal) · Corps & Soins (Carte corporelle / Soins & Réhab) · Tendances (6 vues en grille). Profondeur maximale : 3 niveaux.
- **Progression › Sport & Wellness** : les 9 analyses croisées existantes ; Progression passe aussi en grille.
- **Readiness** : mention « peu fiable » en confiance faible ; deux signaux de vigilance visibles, quel que soit le score.
- **Terminologie** :
  - Récupération = activités ;
  - Readiness = indicateur ;
  - Réhabilitation = exercices prescrits ;
  - Symptômes = observations ;
  - Soins = consultations ;
  - Restrictions = limitations ;
  - la semaine de décharge devient « semaine allégée (deload) » (elle portait le nom « Récupération ») ;
  - « Signaux de vigilance » remplace « Indicateur de récupération ».
- Objectifs vérifiés par les tests :
  - activité en un toucher (R6) ;
  - réhabilitation en un toucher (V1.1.3 › 11, R6) ;
  - symptôme en un toucher (R6) ;
  - plusieurs régions en une action (V1.1.2 › 1-4) ;
  - check-in en moins de 60 s (V1.1.1 › 1) ;
  - séance accessible directement depuis Aujourd'hui (V1.0 › 3).

## 4. Modifications techniques

| Domaine | Modification |
|---|---|
| Réhabilitation | `statusHistory` daté : une pause, une fin ou un archivage ne réécrit pas les occurrences passées (`care.statusOn`). |
| Cycle | Aucune phase ni aucun jour estimés au-delà de la durée habituelle + 7 jours ; une phase calculée est toujours « estimée ». |
| Sauvegardes | `backup.sanitize` : écarte les enregistrements sans identifiant, réduit les doublons à la version la plus récente, signale les références manquantes ; résumé détaillé avant restauration. |
| Démonstration | Couvre tous les modules. N'écrase jamais un check-in personnel. Une saisie personnelle sur un jour fictif remplace ce jour. Suppression complète du fictif, scores Readiness recalculés sur les seules données personnelles. |
| Calculs | Distance de course : une seule règle (`review.runStats`) pour le bilan et les analyses croisées. Moteur d'analyse unique (`logic/insights.ts`) pour Wellness et Progression. |
| Navigation | Espaces Wellness ; anciennes routes internes redirigées (`care`, `history`, `insights`) ; route `dailyCheckin` supprimée. |
| Service worker | Activable en test local (`__FORCE_SW__`) ; inchangé en production (HTTPS uniquement). |
| Publication | `scripts/deploy-root.mjs`, `.nojekyll`, `.gitignore` protégeant les sauvegardes et les bilans. |
| Tests | `scripts/test-all.mjs` (exécuteur et rapport), `scripts/e2e-rc1.mjs` (15 vérifications), anciennes versions archivées dans `tests/fixtures/builds.zip`. |

## 5. Doublons éliminés

- `src/screens/Recovery.tsx` : ancien `IndicatorCard` (non affiché depuis la v1.1.4) et `TrendsSection` (doublon de Tendances).
- `LEVEL_TEXT` (textes de l'ancien indicateur) et route `dailyCheckin` avec son composant de redirection.
- Onglet Croisées de Wellness : déplacé dans Progression, même composant et même moteur.
- Deux règles de distance de course réduites à une : `review.runStats`. La vue Course de Progression garde sa liste détaillée par sortie.
- Conservé volontairement :
  - `recovery.computeIndicator`, qui fournit les signaux de vigilance et le bloc `recovery.indicator` du bilan (compatibilité) ;
  - `LineChart` (graphiques de Progression), distinct de `TimeChart` (références et superpositions) : les fusionner n'apportait rien à la stabilité.

## 6. Migrations

Aucune transformation de données. Base v5 inchangée ; nouveaux champs facultatifs uniquement (`statusHistory`, `isDemo`). Chemins testés : 1.0.0, 1.1.0 (production), 1.1.1, 1.1.2 et 1.1.3 vers la RC1, ainsi que la restauration d'une sauvegarde 1.0. Détail : `MIGRATIONS.md`.

## 7. Résultats des tests

`npm test` : **11/11 étapes, 137/137 vérifications**, aucune erreur dans la console, aucune requête externe. Détail, matrice de traçabilité et limites : `RAPPORT-TESTS.md`.

## 8. Risques résiduels

1. **Migration de vos données réelles** : testée avec le fichier exact publié et des données fictives, pas avec vos données. La sauvegarde avant publication est indispensable.
2. **Safari / WebKit** : les tests automatiques tournent sur Chromium. Le comportement iOS (stockage, service worker, écran d'accueil) doit être vérifié à la main (`VALIDATION-MANUELLE.md`).
3. **Envoi par le navigateur GitHub** : un dossier `icons/` ou un fichier `.nojekyll` oublié donne une application sans icône ni mode hors ligne, sans perte de données. La procédure le signale.
4. **Icône de l'écran d'accueil** : iOS garde l'ancienne icône tant que le raccourci n'est pas recréé. Ne le recréez qu'après une sauvegarde.
5. **Readiness au démarrage** : la dimension charge peut être sous-estimée pendant les 28 premiers jours d'historique.

## 9. Limitations connues

- Pas de synchronisation entre appareils (local par conception) ; sauvegarde manuelle par fichier.
- Prescription mise en pause **avant** la RC1 : sans historique de statut, son statut actuel s'applique à toutes les dates (comportement v1.1.3).
- Les instantanés Readiness ne sont resynchronisés que sur 120 jours ; au-delà, le calcul se fait à l'affichage.
- Pas de notification hebdomadaire (pas de serveur).

## 10. Décisions nécessitant votre validation

1. **Numéro de version** : candidate `1.1.5-rc.1`, stable `1.1.5`, étiquette Git `v1.1.5` (aucun conflit : le dépôt n'a aucune étiquette).
2. **Structure du dépôt** : la racine contient à la fois le site compilé et le code source. L'adresse ne change pas, donc vos données sont conservées. Alternative : site seul à la racine et code dans un autre dépôt.
3. **Organisation Wellness** : 4 espaces ; « Journal » (check-ins et activités) placé dans Récupération ; « Corps & Soins » en deux sous-onglets.
4. **Analyses croisées** : uniquement dans Progression › Sport & Wellness, plus dans Wellness.
5. **Ordre d'Aujourd'hui** : restrictions → séance → Readiness → réhabilitation → check-ins → symptômes → favoris → semaine.
6. **Démonstration** : une saisie personnelle sur un jour fictif remplace ce jour (aucun mélange).
7. **Readiness `readiness-1.1`** (non appliquée) : n'activer la dimension charge qu'avec 28 jours d'historique de séances.
8. **Bilan 1.5** figé comme contrat stable.
