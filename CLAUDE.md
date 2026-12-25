# HYBRID 2027

> **Point d'entrée permanent du projet**, pour Claude Code, ChatGPT et l'utilisatrice. Mis à jour le 2026-12-23.
> **GitHub est la source de vérité** (décision DEV-05) : ce qui n'est pas dans le dépôt n'est pas une référence.

> **Principe directeur de conception (PD-01, validé le 2026-12-21)** : *une donnée ne mérite d'être suivie que si elle contribue à une meilleure décision.* On privilégie systématiquement la réduction de la charge mentale, la simplicité de saisie, la valeur réelle des données, l'autonomie de l'utilisatrice, l'absence de culpabilisation et la réutilisation des informations déjà disponibles.

## C'est quoi l'application

HYBRID 2027 est une **application web de suivi d'entraînement hybride** (force, haltérophilie, gymnastique, course, intervalles, HYROX…). Elle suit aussi la **récupération** (Wellness) et propose un **coaching adaptatif** semaine après semaine. La **Nutrition** est en développement (V1.2.x).

Elle est **local-first** : pas de serveur ni de compte. Toutes les données restent dans le navigateur de l'appareil. Elle s'installe comme une app sur téléphone (PWA) et fonctionne hors ligne.

### Grandes sections (en production)

- **Aujourd'hui** : la séance du jour à réaliser et à noter, les check-ins, les favoris.
- **Programme** : le programme par semaines, séances, blocs et exercices, modifiable.
- **Progression** : historique, composition corporelle, références et records. *(Branche Nutrition : répartie entre Programme et Wellness ; la composition corporelle détaillée n'est plus suivie depuis la V1.2.7, seul le poids hebdomadaire facultatif reste.)*
- **Wellness** : check-ins (sommeil, énergie, stress, HRV, FC au repos, douleurs, cycle…), récupération, corps et soins, tendances.
- **Coaching** : bilan de semaine et ajustement du programme.

### La boucle de coaching

L'app n'appelle aucune IA directement. Le coaching passe par des copier-coller avec un assistant IA externe :

1. On **importe un programme** en JSON (`hybrid2027.program`).
2. On s'entraîne et on note ses séances et sa récupération dans l'app.
3. En fin de semaine, l'app génère un **bilan** (`hybrid2027.weeklyReport`, en JSON et en Markdown) à coller dans l'IA.
4. L'IA répond avec un **ajustement** en JSON (`hybrid2027.adjustment`), qu'on importe. L'app crée alors une nouvelle version du programme.
5. Les **sauvegardes et restaurations** complètes se font en JSON (`hybrid2027.backup`).
6. Sur la depuis la V1.2 : le **menu de la semaine** (`hybrid2027.nutritionPlan`).

### Contrats JSON en vigueur

| Format | `schemaVersion` | Schéma | Remarque |
|---|---|---|---|
| `hybrid2027.program` | 1.0 | `schemas/program.schema.json` | |
| `hybrid2027.adjustment` | 1.0 | `schemas/adjustment.schema.json` | |
| `hybrid2027.weeklyReport` | 1.6 (production) · 1.12 (V1.2 : section `nutrition`, suivi des analyses, bilan avec ou sans programme, `modules`, `notApplicable`, `hydration`, `supplements`, `weeklyWeight`, données croisées par jour ; 1.10 à 1.12 viennent après 1.9) | `schemas/weekly-report.schema.json` | schémas 1.5 à 1.11 figés dans `schemas/historique/` |
| `hybrid2027.backup` | 1.0 (production) · 1.5 (V1.2, journal, photos, bibliothèque, eau, suppléments) · 1.6 (V1.2.11, préparations) | aucun schéma, structure des stores | les versions précédentes restent acceptées |
| `hybrid2027.nutritionPlan` | 1.1 (V1.2.11 : préparations `mealPrep`, facultatives ; 1.0 toujours acceptée) | `schemas/nutrition-plan.schema.json` | depuis la V1.2 |
| `hybrid2027.foodAnalysisRequest` / `foodAnalysisResult` | 1.0 | `schemas/food-analysis-request.schema.json`, `food-analysis-result.schema.json` | depuis la V1.2 (V1.2.2) |
| `hybrid2027.foodLibrary` | 1.0 | `schemas/food-library.schema.json` | depuis la V1.2 (V1.2.3) |

Ces formats sont un **contrat** avec l'IA et avec les anciennes sauvegardes. Les spécifications (`docs/SPECIFICATION-FORMATS.md`, `docs/FORMATS.md`), les schémas (`schemas/`) et les exemples (`examples/`) sont les **références officielles**.

## Documents de référence

**Documents actifs** (tenus à jour) :

| Document | Contenu |
|---|---|
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | **Feuille de route officielle** et état de chaque version |
| [`docs/DECISIONS-FONCTIONNELLES.md`](docs/DECISIONS-FONCTIONNELLES.md) | **Registre des décisions validées** (DEV-xx, NUT-xx) et propositions en attente |
| [`docs/PUBLICATION-GITHUB.md`](docs/PUBLICATION-GITHUB.md) | Branches, contrôles avant publication, visibilité du dépôt, retour arrière |
| `README.md`, `CHANGELOG.md` | Présentation, historique des versions |
| `docs/FONCTIONNALITES.md`, `docs/GUIDE.md` | État réel des fonctionnalités, mode d'emploi |
| `docs/SPECIFICATION-FORMATS.md`, `docs/FORMATS.md` | Formats d'échange et consigne pour le coach IA |
| `docs/MODELE-DONNEES.md`, `docs/MIGRATIONS.md` | Stores IndexedDB, migrations |
| `docs/READINESS.md` | Calcul de la Readiness |
| `docs/SAUVEGARDE-RESTAURATION.md` | Sauvegarder et restaurer |
| `docs/VALIDATION-MANUELLE.md` | Liste de validation sur iPhone |
| `docs/RAPPORT-TESTS.md` | Résultats cumulés des tests automatisés |
| `docs/NUTRITION-ARCHITECTURE.md`, `docs/VALIDATION-MANUELLE-V1.2.0.md` | Nutrition (sur la branche `amelioration/nutrition-v1.2.0` tant qu'elle n'est pas fusionnée) |

**Documents historiques** (constats d'une version passée, à ne pas réécrire) : `docs/RAPPORT-CONSOLIDATION.md`, `docs/RAPPORT-MODIFICATIONS-FINAL.md`, `docs/RAPPORT-MODIFICATIONS-RC2.md`, `docs/RAPPORT-MODIFICATIONS-RC4.md`, `docs/READINESS-CORRECTION-1.1.md`, `docs/DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`, `docs/INVENTAIRE-FICHIERS.md` (instantané RC4), `docs/RAPPORT-V1.2.0.md` (branche Nutrition), `examples/historique/`, `schemas/historique/`. On peut seulement y **ajouter** une note datée de correction.

## Rôles

| Qui | Responsabilités |
|---|---|
| **L'utilisatrice** | Décide du fonctionnel et des priorités. Valide chaque version (aperçu, iPhone). **Seule à autoriser** une fusion ou une publication sur `main`, un changement de visibilité du dépôt, d'hébergement, de coûts, ou le démarrage d'un incrément. |
| **ChatGPT** | Conception fonctionnelle et coaching. Rédige les cahiers des charges et les mandats. Consulte la feuille de route, les décisions et les rapports **dans GitHub**. |
| **Claude Code** | Analyse, développement, tests, documentation, commits et pushes sur les branches de travail. Consigne les décisions validées. Rédige le rapport de fin d'incrément. Ne fusionne ni ne publie sur `main` sans autorisation explicite. |

## Protocole à chaque incrément

1. Consulter `docs/ROADMAP.md` et `docs/DECISIONS-FONCTIONNELLES.md`.
2. Consigner les nouvelles exigences fonctionnelles validées dans la documentation **existante**. Pas de dossier parallèle « pour ChatGPT ».
3. Développer sur la branche appropriée (voir plus bas).
4. Exécuter les tests et contrôles de régression.
5. Mettre à jour les documents concernés (CHANGELOG, FONCTIONNALITES, RAPPORT-TESTS, formats…).
6. Faire les commits et les pushes autorisés.
7. Donner un **rapport synthétique dans la conversation**, avec :
   - la version et la branche ;
   - l'identifiant complet du commit ;
   - les changements réalisés ;
   - les résultats des tests ;
   - les limitations connues ;
   - les contrats JSON modifiés ;
   - les décisions à valider ;
   - des liens GitHub figés au commit (`https://github.com/alexeturgeon11/hybrid2027/blob/<commit>/<chemin>`) ;
   - le statut de validation et de publication.

Plus de ZIP documentaire systématique : seulement en dépannage, si ChatGPT ne peut pas lire GitHub.

### Développement par blocs fonctionnels (DEV-07, 2026-12-19)

- Les incréments techniques **restent** : une version et des commits par incrément, et tous les tests automatiques à chaque étape (`npm test`, `npm run test:webkit`, typecheck, CI).
- Les validations **fonctionnelles et manuelles** de l'utilisatrice sont **regroupées par bloc** : une seule validation sur l'aperçu puis sur l'iPhone, à la fin du bloc, puis une publication.
- Un bloc commence par un **mandat fonctionnel consolidé** (ChatGPT, validé par l'utilisatrice). Rapports intermédiaires synthétiques ; rapport complet en fin de bloc.
- Blocs : **Nutrition quotidienne** (V1.2.0 + V1.2.1) et **Nutrition intelligente** (V1.2.2 + V1.2.3, validé sur iPhone le 2026-12-21) ; **Organisation familiale** (V1.2.4) développée en `1.2.4-rc.1`, stabilisée en `1.2.4-rc.2` puis `1.2.4-rc.3` (BUG-UI-001) ; **clôturée le 2026-12-23** ; **« J'ai faim »** (V1.2.5) développé en `1.2.5-rc.1`, stabilisé en `1.2.5-rc.2` (BUG-IMPORT-001), **validé sur iPhone et clôturé le 2026-12-22** (JF-01 à JF-12 approuvés) ; **Hydratation et suppléments** (V1.2.6), mandat du 2026-12-22, développé en `1.2.6-rc.1`, V1.1.7 intégrée en `1.2.6-rc.2`, **approuvé et clôturé le 2026-12-23** (P-HS-1 à P-HS-6, HS-04 à HS-12). **Simplification du suivi corporel** (V1.2.7, CORP-01 à 08), mandat du 2026-12-23, développée en `1.2.7-rc.1`, **approuvée et clôturée le 2026-12-23** (SC-01 à SC-11 ; rappel du dimanche à vérifier sur un vrai iPhone, non bloquant). **Intelligence nutritionnelle et coaching intégré** (V1.2.8), mandat du 2026-12-23, développée en `1.2.8-rc.1`, revue de ChatGPT favorable, IN-06 ajusté en `1.2.8-rc.2`, BUG-ADJUST-001 corrigé en `1.2.8-rc.3`, **approuvée et clôturée le 2026-12-23** (IN-01 à IN-12, AJ-01 à AJ-05 ; « Annuler le démarrage » validé sur iPhone le 2026-12-23). **Consolidation finale** (V1.2.9), mandat du 2026-12-23, développée en `1.2.9-rc.1`, démarrage accidentel annulable en `1.2.9-rc.2` (CF-01 à CF-10) , **validée sur iPhone le 2026-12-23**, version stable **`1.2.9`** publiée le même jour ; plan de publication et de récupération `docs/PUBLICATION-GITHUB.md` § 5 quater. **Ne pas commencer la V1.3.x sans mandat.** Détail : `docs/ROADMAP.md`.

### Les quatre états d'une version

**Développement terminé** (code commité) → **Validation technique** (tests passés, échecs documentés) → **Validation utilisatrice** (approuvée par l'utilisatrice) → **Publication** (fusionnée dans `main`, après autorisation). Un rapport dit toujours dans quel état se trouve la version. Voir `docs/ROADMAP.md`.

## Branches et publication

- `main` = **production**, publiée par GitHub Pages (racine de `main`) sur `https://alexeturgeon11.github.io/hybrid2027/`. Tout push sur `main` arrive sur l'iPhone.
- `correctif/…` pour Training & Wellness, créée à partir de `main`. `amelioration/…` pour un incrément. `documentation/…` pour la doc seule.
- **Aucune fusion, aucun push sur `main` et aucune étiquette sans l'autorisation explicite de l'utilisatrice**, donnée dans la conversation pour cette opération précise. La documentation seule n'y fait pas exception.
- Une branche Nutrition n'est fusionnée qu'après la V1.1.5 stable et la validation explicite de l'utilisatrice (DEV-04).
- **Contrôles avant publication** (détail dans `docs/PUBLICATION-GITHUB.md` § 3) :
  - nouvelle version dans `package.json` et entrée dans `CHANGELOG.md` ;
  - `npm run typecheck` et `npm test`, échecs documentés et jamais masqués ;
  - build et `deploy:root`, nouvelle constante `CACHE` dans `sw.js` ;
  - aperçu, puis validation par l'utilisatrice ;
  - sauvegarde sur l'iPhone avant la publication.

## Règles générales

1. **Ne jamais perdre les données de l'utilisatrice.** Tout changement de structure (stores IndexedDB, formats JSON) reste compatible ou prévoit une migration. On ne renomme ni ne supprime un champ sans plan de migration.
2. **Préserver le local-first et le hors-ligne.** Pas de serveur, pas de compte, pas de dépendance réseau obligatoire, aucun envoi de données vers l'extérieur.
3. **Petits changements, un à la fois**, chacun sur sa branche, testé avant `main`.
4. **Modifier le code source, pas le compilé.** On change `src/`, puis on rebuild. On n'édite jamais `index.html` ou `sw.js` à la main.
5. **Changer la version à chaque mise en ligne**, sinon les téléphones gardent l'ancienne version en cache.
6. **Faire évoluer les formats avec soin** : augmenter `schemaVersion` et continuer d'accepter l'ancienne version.
7. **Garder le style existant** : interface en français, ton bienveillant, fond crème `#F4F2ED`, vert sauge, encre gris foncé, pensée d'abord pour le téléphone en portrait.
8. **Tester avant de publier.** WebKit (Playwright) ne remplace pas une validation sur un vrai iPhone (DEV-06).
9. **Consigner chaque décision validée** dans `docs/DECISIONS-FONCTIONNELLES.md`, dans le même commit que le travail qui l'applique.
10. **Ne pas développer en avance** sur l'incrément prévu par la feuille de route.

## Confidentialité

- **Jamais de données personnelles réelles dans GitHub** : sauvegardes, bilans, journaux, photos de repas, exports, mesures de santé. Les exemples et fixtures sont fictifs, et marqués comme tels.
- Le `.gitignore` exclut les exports de l'app et les secrets. On ne le contourne pas (`git add -f`).
- Le dépôt est **public** au 2026-12-19 (options d'une mise en privé : `docs/PUBLICATION-GITHUB.md` § 4). On ne change pas sa visibilité sans autorisation.
- Aucune clé d'API, aucun jeton, aucune télémétrie.

## Côté technique

- Version en production : **1.2.12** (stable, publiée le 2026-12-25 (`main`, commit `0b76017`, étiquette `v1.2.12`) : Copier pour Walmart, base v11). Version précédente : 1.2.11 (`ad97295`, `v1.2.11`, même base v11 : retour simple, § 5 septies). Avant : 1.2.10 (`main`, commit `554f4f4`, étiquette `v1.2.10`, base v10 : jamais par `git revert` seul, voir `docs/PUBLICATION-GITHUB.md` § 5 sexies). Retour à la 1.1.7 : jamais par `git revert` seul, voir `docs/PUBLICATION-GITHUB.md` § 5 quater, D. Voir `package.json` de chaque branche.
- **React 19 + TypeScript**, compilé par esbuild en un seul `index.html`.
- **Build** (Node.js v26 installé sur le laptop) : `npm install`, `npm run build` (vers `dist/`), `npm run deploy:root` (copie à la racine). `npm run dev` sert l'app sur http://localhost:5173. Tests : `npm test` et `npm run typecheck`.
- Dans le shell bash de Claude Code, `node` n'est pas dans le PATH : passer par PowerShell après avoir rechargé le PATH.
- **IndexedDB**, base `hybrid2027` : v5 en production, v10 depuis la V1.2, v11 depuis la V1.2.11 (préparations `mealPreps`) (journal `nutritionLogs`, photos `foodPhotos`, bibliothèque `foodLibrary`, eau `hydrationLogs`, suppléments `supplements` et `supplementLogs`). Voir `docs/MODELE-DONNEES.md` et `docs/MIGRATIONS.md`.
- Le service worker ne s'active qu'en HTTPS. En local (http), l'app marche, mais pas le mode hors ligne.
- **Aperçu** pour l'utilisatrice : artefact Claude (DEV-03). Pas de téléchargement, pas de service worker.

## Points ouverts

- **V1.2.12 Copier pour Walmart** (WAL-01) : branche `amelioration/v1.2.12-copier-walmart`, développée en `1.2.12-rc.1`, copie en parties de 15 en `1.2.12-rc.2` (WAL-02), **validée par l'utilisatrice le 2026-12-25**, stable `1.2.12` publiée le même jour (`0b76017`, `v1.2.12`) ; vérification de l'app installée en attente (`docs/DECISIONS-FONCTIONNELLES.md` § 3 sexdecies).
- **V1.2.11 Meal Prep** : mandat du 2026-12-24, branche `amelioration/v1.2.11-meal-prep`. MP-A1 à MP-A6 approuvés le 2026-12-24 ; développée en `1.2.11-rc.1`, **validée sur iPhone le 2026-12-24**, version stable `1.2.11` publiée le même jour (`ad97295`, `v1.2.11`) ; vérification de l'app installée en attente. **Priorité : l'utilisation quotidienne en conditions réelles ; aucun développement sans mandat** (`docs/DECISIONS-FONCTIONNELLES.md` § 3 quindecies ; récupération : `docs/PUBLICATION-GITHUB.md` § 5 sexies).
- **V1.2.10 stable** : correctif visuel BUG-UI-002, branche `correctif/v1.2.10-affichage`, validé par l'utilisatrice sur iPhone le 2026-12-24, publiée le 2026-12-24 (`main`, commit `554f4f4`, étiquette `v1.2.10`). Application installée **validée par l'utilisatrice le 2026-12-24**. **BUG-UI-002 clos.**
- **V1.2.9 stable** : publiée le 2026-12-23 (`main`, commit `4532540`, étiquette `v1.2.9`). Application installée **validée par l'utilisatrice le 2026-12-24** avec ses données réelles, sauf BUG-UI-002 (affichage). Rappel de pesée à voir le dimanche 27 décembre 2026.
- **V1.1.7 stable** : publiée le 2026-12-22 (commit `c8e5a56`, branche `correctif/v1.1.7-importations`) : restauration atomique, lectures de fichiers fiables (**BUG-IMPORT-001, clos**). Aperçu validé par l'utilisatrice sur son iPhone. Étiquette `v1.1.7` créée le 2026-12-23. Intégrée à la branche Nutrition en `1.2.6-rc.2`.
- **V1.1.6 stable** : publiée le 2026-12-20 (étiquette `v1.1.6`, branche `correctif/v1.1.6-persistance`) : persistance IndexedDB (BUG-NUT-001 : « The database connection is closing ») et icône du dimanche. Aperçu validé par l'utilisatrice sur son iPhone.
- **V1.1.5 stable** : publiée le 2026-12-19 (commit `a3efc9a`, étiquette `v1.1.5`), validée par l'utilisatrice dans l'application publiée sur son iPhone. Correctif sauna inclus (DEV-02).
- **Bloc Nutrition quotidienne** : mandat reçu le 2026-12-19, développé en `1.2.1-rc.1` (tests 18/18 Chromium et WebKit). Validé avec la `1.2.9-rc.2` le 2026-12-23 ; aucune publication sans autorisation.
- **Bloc Nutrition intelligente** : mandat reçu le 2026-12-20, développé en `1.2.2-rc.1` puis `1.2.3-rc.1` ; bloc approuvé pour poursuivre par l'utilisatrice le 2026-12-21. Publication Nutrition prévue après la consolidation de la V1.2.9 (décision du 2026-12-21). Défaut trouvé : le dimanche, l'icône de la carte « Bilan hebdomadaire prêt » recouvre la barre d'onglets ; **corrigé** sur la branche Nutrition et en production depuis la 1.1.6.
- **BUG-NUT-001** (validation iPhone du 2026-12-20) : enregistrements perdus, « The database connection is closing ». Connexion IndexedDB jamais rouverte après sa fermeture par iOS ; **corrigé en `1.2.3-rc.2`** sur la branche Nutrition (`src/db.ts`, test `e2e-persistance`). Même correctif publié en **production 1.1.6** le 2026-12-20, puis intégré à la branche Nutrition en `1.2.3-rc.3`.
- **WebKit** : installé sur le laptop (Playwright 1.66, WebKit 27.2). `npm run test:webkit` : 15/15 étapes, 204/204 vérifications en 1.1.5 ; 18/18 étapes, 287/287 sur la branche Nutrition `1.2.1-rc.1` (DEV-06). Analyse des écarts du premier passage : `docs/RAPPORT-TESTS.md` § 0.
- **Intégration continue** : `.github/workflows/tests.yml` lance les tests sur les branches de travail et les pull requests, jamais sur `main`.
- **Visibilité du dépôt** : décision à prendre (DEV-01).
