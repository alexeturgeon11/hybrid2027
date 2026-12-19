# Rapport de modifications final — V1.1 Training & Wellness (RC3 `1.1.5-rc.3`)

Version candidate finale avant la version stable `1.1.5`. Gel fonctionnel : aucune nouvelle fonctionnalité. Les décisions D01 à D04 sont appliquées.

## 1. Récapitulatif depuis la V1.1.4

| Étape | Contenu |
|---|---|
| RC1 (`1.1.5-rc.1`) | Consolidation : Aujourd'hui comme centre de contrôle, Wellness en 4 espaces, analyses croisées dans Progression, intégrité (historique des statuts de prescription, cycle sans phase inventée, contrôle des sauvegardes, démonstration isolée), publication GitHub, `npm test` (`RAPPORT-CONSOLIDATION.md`) |
| RC2 (`1.1.5-rc.2`) | Aujourd'hui en « plan de match » : séance, semaine, check-ins visibles dès l'ouverture (`RAPPORT-MODIFICATIONS-RC2.md`) |
| **RC3 (`1.1.5-rc.3`)** | Décisions finales D01 à D04 (ci-dessous) |

## 2. Décisions appliquées en RC3

### D01 — Readiness `readiness-1.1` (validée)

- Fichier : `src/logic/readiness.ts`, fonction `loadStat` et dimension « charge ». `READINESS_VERSION = 'readiness-1.1'`.
- D0 = première séance réalisée et enregistrée ; jours observés = jours de J-28 à J-1 postérieurs ou égaux à D0.
- Moyenne hebdomadaire de référence = somme des charges × 7 ÷ jours observés.
- Conditions :
  - 14 jours observés minimum ;
  - 4 séances avec charge calculable minimum ;
  - au moins 75 % des séances réalisées avec charge calculable ;
  - référence non nulle.
- Référence partielle de 14 à 27 jours (affichée « référence partielle (n jours) »), complète à 28 jours. Avant 14 jours : dimension exclue, poids redistribué selon les règles existantes.
- **Inchangés** : poids de la charge (10 %), courbe du sous-score, autres dimensions et pondérations, seuils d'interprétation.
- Les scores `readiness-1.0` déjà conservés ne sont pas réécrits (test HIST). En pratique, l'iPhone utilise la version 1.1.0, qui n'a aucun score : ses scores seront tous calculés en 1.1.
- Limite documentée : un jour sans séance enregistrée compte comme un repos. Le texte de la méthode précise qu'une charge stable n'est ni une preuve de récupération ni une autorisation de s'entraîner.
- Documentation : `READINESS.md` (version 1.1), `READINESS-CORRECTION-1.1.md` (statut : appliquée), `SPECIFICATION-FORMATS.md` (champ `algorithmVersion`).

### D02 — Jour de repos

- « Jour de repos » est le titre de la carte.
- Dessous : « Prochaine séance : nom, prévue le … » et l'action secondaire **Commencer plus tôt** (bouton discret).
- Le modèle existant conserve `plannedDate` (date prévue) et enregistre `date` (date réelle) séparément (test T15 : prévue le 17, réalisée le 16).
- Aucune autre séance n'est déplacée : versions du programme identiques (T15).
- La pastille de restriction reste visible.

### D03 — Programme à venir ou terminé

- Avant le début :
  - l'aperçu affiche la semaine 1, marquée « Semaine 1/N · à venir, début le … » ;
  - la carte indique « Programme à venir » et « Le programme débute le … » ;
  - aucun jour n'est marqué comme aujourd'hui, et aucune séance comme manquée (T16).
- Après la fin : « Semaine N/N · terminée (historique) » et « Programme terminé » (T17).

### D04 — Ergonomie d'Aujourd'hui

- Ordre et présentation de la RC2 conservés, sans nouvelle refonte.
- Séance, semaine et check-ins visibles dès l'ouverture sur iPhone SE, 13/14 et Pro Max (T1, Chromium, zones de sécurité simulées).
- Libellé du compteur ajusté : « x/y réalisées ».

## 3. Fichiers modifiés en RC3

- `src/logic/readiness.ts` (D01) ;
- `src/screens/Insights.tsx` (texte de méthode) ;
- `src/screens/Today.tsx` (D02, D03, compteur) ;
- `package.json` (`1.1.5-rc.3`).
- Tests :
  - nouveau : `scripts/test-readiness.ts` (19 vérifications) ;
  - `scripts/e2e-rc2.mjs` : T15 à T17 ajoutés ;
  - `scripts/test-all.mjs` (13 étapes) ;
  - adaptations de libellés sans retrait d'assertion : `e2e.mjs`, `e2e-v11.mjs` et `verify-ui.mjs` (« Commencer plus tôt » avant le début du programme) ; `e2e-v114.mjs` (version d'algorithme non figée à 1.0).
- Documentation : `CHANGELOG.md`, `README.md`, `GUIDE.md`, `FONCTIONNALITES.md`, `READINESS.md`, `READINESS-CORRECTION-1.1.md`, `SPECIFICATION-FORMATS.md`, `MIGRATIONS.md`, `PUBLICATION-GITHUB.md` (procédure par branche), `VALIDATION-MANUELLE.md`, `RAPPORT-TESTS.md`.
- Nouveaux documents : `INVENTAIRE-FICHIERS.md` et ce rapport.
- Exemple régénéré : `examples/exemple-bilan-complet-v1.5.json` / `.md` (`readiness-1.1`, contrat 1.5 inchangé).

**Non modifiés** : modèle de données (base v5), migrations, contrats JSON, identité visuelle, confidentialité, autres modules.

## 4. Tests

Voir `RAPPORT-TESTS.md`. Exécution sur Chromium uniquement. **WebKit et Safari sur un vrai iPhone ne sont pas testés** : la validation sur iPhone est la vôtre (`VALIDATION-MANUELLE.md`).

## 5. Suite

1. Votre validation de la RC3 dans l'aperçu (partie A).
2. Préparation de la version stable `1.1.5` : uniquement le numéro de version et la date du journal, aucune modification fonctionnelle.
3. Publication par branche temporaire et fusion unique (`PUBLICATION-GITHUB.md`), vérification sur l'iPhone (partie B), étiquette `v1.1.5`.
4. Utilisation réelle et collecte de données avant toute nouvelle évolution (nutrition, Apple Health, automatisation, nouvelles analyses : reportés).
