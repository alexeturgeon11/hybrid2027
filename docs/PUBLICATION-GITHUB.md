# Publication sur GitHub Pages

> **Document actif**, mis à jour le 2026-12-23. Depuis le 2026-12-18, Claude Code fait les commits et les pushes avec git. L'ancienne procédure de téléversement par le navigateur est dans l'historique git de ce fichier, au commit `6c3d512`.

Dépôt : `alexeturgeon11/hybrid2027`. Adresse de l'application : `https://alexeturgeon11.github.io/hybrid2027/`.

## 1. Principes

- **Même dépôt, même adresse, même chemin** `/hybrid2027/`. Les données (IndexedDB) sont liées à cette adresse exacte. On ne renomme pas le dépôt et on ne change pas le réglage Pages (« Deploy from a branch », `main`, `/ (root)`).
- **`main` = production.** Tout ce qui est poussé sur `main` arrive sur l'iPhone (cache de 10 minutes environ). Les autres branches ne sont pas publiées.
- **Aucune fusion ni aucun push sur `main` sans l'autorisation explicite de l'utilisatrice**, donnée dans la conversation pour cette publication précise.
- Tous les chemins de l'application sont relatifs : elle fonctionne sous `/hybrid2027/`, hors ligne compris (test RC1 n° R2).

## 2. Branches

| Branche | Rôle |
|---|---|
| `main` | Production (GitHub Pages) |
| `correctif/…` | Correction de Training & Wellness, créée à partir de `main` |
| `amelioration/…` | Nouvel incrément (par exemple `amelioration/nutrition-v1.2.0`) |
| `documentation/…` | Retouches de documentation seules, sans effet sur l'app |

Une branche par sujet. On ne réécrit pas l'historique d'une branche poussée. Une branche n'est supprimée qu'après sa fusion, ou sur demande.

## 3. Contrôles avant publication

À faire sur la branche, **avant** de demander l'autorisation de fusionner :

1. `package.json` → nouvelle `version`, et nouvelle entrée dans `CHANGELOG.md`.
2. `npm run typecheck`, puis `npm test` (compilation, validation des contrats JSON, migrations depuis les anciennes versions, sauvegarde et restauration, parcours e2e). Les échecs restants sont **documentés**, jamais masqués.
3. `npm run build`, puis `npm run deploy:root`. On vérifie que `sw.js` contient une nouvelle constante `CACHE`.
4. Aperçu pour l'utilisatrice : un artefact Claude (décision DEV-03), ou `npm run dev` en local.
5. **Validation par l'utilisatrice** (aperçu, puis iPhone après publication : [`VALIDATION-MANUELLE.md`](VALIDATION-MANUELLE.md), partie B).
6. Sauvegarde complète sur l'iPhone **avant** la publication : ⚙︎ › Sauvegarde complète, enregistrée dans Fichiers.
7. Fusion dans `main`, push, puis étiquette (`v1.1.5`, …) pour une version stable. Les versions candidates n'ont pas besoin d'étiquette.

## 4. Visibilité du dépôt (décision DEV-01 : évaluation)

**Constat du 2026-12-19 :** le dépôt est **public**. L'API GitHub répond sans connexion.

Pour l'historique git complet, toutes branches confondues, la vérification n'a trouvé :
- aucune sauvegarde réelle (seule `tests/fixtures/sauvegarde-v1.0-demo.json`, marquée `isDemo`) ;
- aucun bilan réel : les exemples de bilan portent la mention « fictif » ou viennent de la démo ;
- aucune clé, aucun jeton, aucun mot de passe et aucune adresse courriel ;
- dans les archives `tests/fixtures/*.zip` et l'ancienne `hybrid2027-v1.1-mise-a-jour.zip`, seulement du code compilé de l'app.

**Réglé le 2026-12-23 sur la branche Nutrition** : `examples/program-12-semaines.json` (« Hiver, 12 semaines ») est remplacé, par précaution, par un exemple explicitement fictif au contenu différent, ainsi que son ajustement et le bilan 1.12 qui en dérivent. L'ancien fichier venait du générateur de démonstration ; il ne contient aucune donnée d'identité. Il reste visible sur `main` jusqu'à la publication, et dans l'historique Git, qui n'a pas été modifié.

| Option | Prérequis | Coût | Impact |
|---|---|---|---|
| **A. Rester public** (situation actuelle) | Aucun | 0 $ | Le code, les docs et les exemples sont lisibles par tous. Les données de l'app ne sont **jamais** dans le dépôt : elles restent sur l'iPhone. |
| **B. Privé + GitHub Pro** | Abonnement Pro sur le compte | Environ 4 $ US/mois (à vérifier sur github.com/pricing) | Même adresse, même PWA, mêmes données IndexedDB, mises à jour inchangées. Le **site** reste public (seul le code devient privé). ChatGPT devra lire GitHub par son connecteur GitHub autorisé (une lecture par simple lien ne marchera plus). |
| **C. Privé + hébergement ailleurs** (par exemple Cloudflare Pages, gratuit, relié au dépôt privé) | Compte Cloudflare, configuration | 0 $ | **Nouvelle adresse = nouvelle origine** : l'iPhone ne voit plus ses données. Il faut sauvegarder dans l'ancienne app, installer la nouvelle et restaurer. Risque réel de confusion entre deux icônes. |
| **D. Deux dépôts** (sources privées + dépôt public contenant seulement l'app compilée) | Réorganisation, publication en deux temps | 0 $ | L'adresse peut rester la même si le dépôt public garde le nom `hybrid2027`. Mais l'historique actuel (docs, sources) resterait public, à moins de recréer le dépôt. C'est l'option la plus complexe. |

Recommandation : **A** tant que rien de personnel n'entre dans le dépôt, ou **B** si la confidentialité du code et des docs compte. C et D touchent l'adresse de production ou l'organisation du dépôt : à décider explicitement. **Rien n'est modifié sans autorisation.**

## 5. Retour arrière

**Avant la fusion :** rien n'est en ligne. On abandonne ou on corrige la branche.

**Après la fusion :**
1. Faire une sauvegarde complète dans la version en ligne.
2. `git revert` du commit de fusion sur `main`, avec autorisation. Pages republie alors l'ancienne version. **Pas pour la V1.2 : voir § 5 quater, étape 7.**
3. **Précaution IndexedDB.** Si la nouvelle version a fait monter la base, par exemple de v5 à v6 avec la Nutrition, l'ancienne app ne peut plus l'ouvrir. Elle démarre en « mode mémoire » avec un bandeau rouge et **n'efface rien** (test RC1 n° R15). Pour retrouver ses données dans l'ancienne version, il faut effacer les données du site, puis restaurer une sauvegarde faite **avant** la mise à jour, et les saisies faites depuis seraient perdues. Sauf défaut bloquant, il vaut mieux garder la nouvelle version et corriger.

## 5 bis. Procédure de publication de la V1.1.5 stable

Branche à publier : `integration/v1.1.5`. Elle regroupe `documentation/consolidation-2026-12` et `correctif/v1.1.5-sauna`, sans conflit, avec la version `1.1.5`. **Rien n'est fait sur `main` avant l'autorisation explicite de l'utilisatrice.**

**Avant (déjà fait, voir `RAPPORT-INTEGRATION-V1.1.5.md`) :** fusions sans conflit ; `npm run typecheck`, `npm test` (Chromium) et `npm run test:webkit` sur la branche combinée ; CI GitHub réussie sur le dernier commit de la branche ; `sw.js` porte une nouvelle constante `CACHE` (`hybrid2027-1.1.5-…`).

**1. Sauvegarde (utilisatrice, juste avant)**
- Dans l'application actuelle (RC4), ouverte depuis l'icône : ⚙︎ › **Sauvegarde complète**, enregistrée dans Fichiers. Gardez ce fichier jusqu'à la fin de la partie B.

**2. Publication (Claude, après le « oui » de l'utilisatrice)**
1. `git fetch` : vérifier que `main` n'a pas bougé depuis `6c3d512`. Sinon, s'arrêter et en parler.
2. `git switch main`, puis `git merge --no-ff integration/v1.1.5`. Un seul commit de fusion, facile à annuler.
3. `git push origin main`. GitHub Pages republie en 1 à 2 minutes.
4. Vérifier en ligne que `https://alexeturgeon11.github.io/hybrid2027/sw.js` contient bien `hybrid2027-1.1.5-`.
5. Après la partie B réussie, et avec l'accord de l'utilisatrice : étiquette `v1.1.5` sur le commit de fusion, puis `git push origin v1.1.5`.

**3. Vérification (utilisatrice)** : `VALIDATION-MANUELLE.md`, partie B (10 minutes, attendre le cache d'environ 10 minutes, ne jamais supprimer l'icône).

**4. Retour arrière, si un défaut bloquant apparaît**
- Ne plus rien saisir et le signaler.
- Claude, avec autorisation : `git revert -m 1 <commit de fusion>` sur `main`, puis push. Pages republie la RC4. Sa constante `CACHE` est différente, donc les téléphones repassent à la RC4 au prochain chargement.
- **Aucun risque pour les données :** la 1.1.5 ne change ni la base IndexedDB (v5) ni les formats. La RC4 relit donc les données saisies avec la 1.1.5, sans perte. La sauvegarde de l'étape 1 n'est qu'une précaution.
- Ensuite, on corrige sur une nouvelle branche et on republie avec une nouvelle version.

**5. Après la publication** (chacune sur demande) : supprimer les branches fusionnées (`documentation/consolidation-2026-12`, `correctif/v1.1.5-sauna`, `integration/v1.1.5`) ; intégrer `main` dans la branche Nutrition et relancer ses tests. La V1.2.1 ne commence pas sans autorisation.

## 5 ter. Plan de publication de la V1.1.7 stable

Branche : `correctif/v1.1.7-importations`, créée à partir de `main` (`2aeff67`, application 1.1.6). **Rien n'est fait sur `main` avant l'autorisation explicite de l'utilisatrice.** Autorisation donnée le 2026-12-22 (étapes 1 et 7 comprises) ; l'étiquette reste à autoriser.

1. **Validation** de l'aperçu `1.1.7-rc.1` par l'utilisatrice (`VALIDATION-MANUELLE.md`, partie D) et revue de ChatGPT.
2. **Version stable** (Claude, sur la branche) : version `1.1.7` sans autre changement de code, build, `deploy:root`, suites Chromium et WebKit, typecheck, CI.
3. **Sauvegarde complète** par l'utilisatrice dans l'application actuelle, enregistrée dans Fichiers.
4. **Publication, après le « oui »** : vérifier que `main` est toujours à `2aeff67` ; `git merge --no-ff` ; push ; vérifier que le `sw.js` en ligne contient `hybrid2027-1.1.7-`.
5. **Vérification sur l'iPhone** (environ 10 minutes de cache, ne jamais supprimer l'icône), puis étiquette `v1.1.7` avec l'accord de l'utilisatrice.
6. **Retour arrière**, avec autorisation : `git revert -m 1 <commit de fusion>` et push. Sans risque pour les données : base v5 et formats inchangés, la 1.1.6 relit tout ce que la 1.1.7 a écrit.
7. **Intégration dans la branche Nutrition**, sur demande : fusionner `main`. Les mêmes corrections y sont déjà (`1.2.5-rc.2`). Conflits attendus : `package.json`, `scripts/test-all.mjs` (garder les deux listes d'étapes), `Settings.tsx` (garder « Sauvegarde sans photos » de Nutrition et le message persistant de la 1.1.7), la documentation, et `index.html` / `sw.js` (à reconstruire). Relancer ensuite toutes les suites.

## 5 quater. Plan de déploiement de la `1.2.9` stable (Nutrition)

**Exécuté le 2026-12-23**, avec l'autorisation explicite de l'utilisatrice, sa sauvegarde vérifiée et la revue finale favorable de ChatGPT. Étapes A et B faites : fusion `4532540` (contenu identique au commit validé `aac9ed9`), fichiers en ligne identiques à ceux du commit, étiquette `v1.2.9` envoyée. **Étape C : validée par l'utilisatrice le 2026-12-24** sur son iPhone, avec ses données réelles ; un seul défaut, visuel (BUG-UI-002, corrigé en `1.2.10-rc.1`). L'étape D reste la référence en cas de problème.

- À publier : version stable **`1.2.9`** (CF-08), branche `amelioration/nutrition-v1.2.0`. Même application que la `1.2.9-rc.2` validée sur iPhone le 2026-12-23, au numéro près.
- `main` au 2026-12-23 : `c8e5a56` (1.1.7, étiquette `v1.1.7`), entièrement contenue dans la branche : fusion sans conflit.
- **Conditions** : validation iPhone (✅), revue documentaire de ChatGPT (✅ favorable), contrôles techniques finaux (`RAPPORT-TESTS.md`), confirmation finale de ChatGPT, **autorisation explicite de l'utilisatrice**. Le rappel de pesée du 27 décembre ne bloque pas.

### A. Sauvegarder vos vraies données (utilisatrice, 3 minutes, juste avant)
1. Ouvrir HYBRID 2027 depuis **l'icône de l'écran d'accueil** (pas l'aperçu, ni Safari). ⚙︎ affiche 1.1.7.
2. ⚙︎ › **Sauvegarde complète (JSON)** › « Enregistrer dans Fichiers ».
3. Dans Fichiers, vérifier que `hybrid2027-sauvegarde-<date>.json` est là et n'est pas vide. Le garder au moins un mois. Ne pas l'envoyer à une IA ni sur GitHub.
4. Noter deux repères : la dernière séance réalisée et le dernier check-in.
5. Écrire à Claude : sauvegarde faite, publication autorisée.

### B. Mettre en production (Claude, environ 5 minutes)
1. `git fetch` : `main` toujours à `c8e5a56`, CI réussie sur le commit à publier. Sinon, s'arrêter.
2. `git merge --no-ff` dans `main`, puis push. En ligne en 1 à 2 minutes.
3. Vérifier en ligne : `sw.js` contient `hybrid2027-1.2.9-` ; `index.html` identique, octet pour octet, à celui du commit.
4. Créer l'étiquette annotée **`v1.2.9`** sur le commit de fusion et l'envoyer. L'autorisation de publier doit la mentionner.

### C. Vérifier sur l'iPhone (utilisatrice, 5 minutes, au moins 10 minutes après la publication)
**Ne jamais supprimer l'icône.** Fermer complètement l'app, la rouvrir depuis l'icône ; recommencer une fois si l'ancienne version s'affiche.
1. ⚙︎ affiche **1.2.9**, sans bandeau rouge.
2. Les deux repères sont là, ainsi que le programme, les check-ins et l'historique.
3. Nutrition s'ouvre. Ajouter de l'eau, fermer, rouvrir : elle est conservée.
4. Mode avion, rouvrir : l'app fonctionne.
5. Faire une **nouvelle sauvegarde** (elle contient maintenant Nutrition).
6. **Dimanche 27 décembre** : la carte de rappel de pesée apparaît sur Aujourd'hui (non bloquant).

### D. En cas de problème : ne rien effacer, ne pas supprimer l'icône, prévenir Claude

| Situation | Réponse |
|---|---|
| L'ancienne version s'affiche encore | Fermer l'app, attendre 10 minutes, rouvrir. |
| Bandeau « Stockage persistant indisponible » | Ne rien saisir (ce serait perdu à la fermeture). Fermer et rouvrir l'app. Les données enregistrées sont intactes. |
| Défaut limité | Garder la 1.2.9 et publier un correctif `1.2.10`. **Réponse normale.** |
| App inutilisable | **Version de secours** : à partir de `v1.1.7`, changer seulement `DB_VERSION` de 5 à 10 dans `src/db.ts` et la version (`1.2.11-secours`), rebuild, tests, publication avec autorisation. Training & Wellness reviennent avec toutes les données, y compris celles saisies en 1.2.9 ; Nutrition est masquée mais conservée. Scénario testé (`e2e-migration.mjs` M7 et M8). |
| Données absentes ou abîmées | ⚙︎ › Restaurer une sauvegarde › fichier de l'étape A ou C. |

**À ne pas faire :** un `git revert` seul. Il remettrait en ligne la 1.1.7 d'origine, incapable de lire la base v10 : écran vide et bandeau rouge. Rien ne serait effacé, mais une saisie faite dans cet état serait perdue.

**Limites du retour arrière** : la base ne redescend jamais de v10 à v5. Dans la version de secours, Nutrition n'est pas visible et ses données ne figurent pas dans les sauvegardes faites depuis cette version.

### 5 quinquies. Publier le correctif `1.2.10`

**Exécuté le 2026-12-24**, avec l'autorisation explicite de l'utilisatrice : fusion `554f4f4` (contenu identique au commit validé `d8fdd37`), fichiers en ligne identiques, étiquette `v1.2.10` envoyée. **Étape 3 : validée par l'utilisatrice le 2026-12-24**, tout est conforme dans son application installée.

1. **Utilisatrice** : sauvegarde complète depuis l'app installée (étape A, version affichée 1.2.9).
2. **Claude** : étape B, avec `main` attendu à `4532540`, branche `correctif/v1.2.10-affichage`, cache `hybrid2027-1.2.10-` et étiquette **`v1.2.10`** sur le commit de fusion.
3. **Utilisatrice, 10 minutes après** : ⚙︎ affiche **1.2.10** ; données présentes ; Programme › Planification affiche vos objectifs en entier, sans dézoom.
4. **Retour arrière** : republier la 1.2.9 suffit et ne présente pas de risque pour les données (même base v10, mêmes formats). Le tableau D reste valable pour les autres cas.

**Étiquettes** : `v1.2.9` à l'étape B4, pas avant. `v1.1.7` : créée et envoyée le 2026-12-23 sur `c8e5a56`, avec l'accord de l'utilisatrice. Les versions candidates n'ont pas d'étiquette.

## 5 sexies. Publier la V1.2.11 et récupérer en cas de problème

**Exécuté le 2026-12-24**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde confirmée : fusion `ad97295` (contenu identique au commit `c44bdb8`), fichiers en ligne identiques, étiquette `v1.2.11` envoyée. **Étape 3 : en attente de l'utilisatrice.** Candidate validée sur iPhone le même jour. Version stable testée : `RAPPORT-TESTS.md`.

1. **Utilisatrice** : sauvegarde complète depuis l'app installée (étape A du § 5 quater, version affichée 1.2.10), gardée au moins un mois.
2. **Claude** : étape B du § 5 quater, avec `main` attendu à `554f4f4`, cache `hybrid2027-1.2.11-` et étiquette `v1.2.11`.
3. **Utilisatrice, 10 minutes après** : ⚙︎ affiche 1.2.11, sans bandeau rouge ; données présentes ; faire une nouvelle sauvegarde (1.6).

**La base passe de v10 à v11 : republier la 1.2.10 telle quelle ne suffit pas.** Elle afficherait un écran vide et un bandeau rouge, sans rien effacer.

| Situation | Réponse |
|---|---|
| Défaut limité | Garder la 1.2.11 et publier un correctif. **Réponse normale.** |
| App inutilisable | **Version de secours** : à partir de `v1.2.10`, changer seulement `DB_VERSION` de 10 à 11 dans `src/db.ts` et la version (numéro supérieur, suffixe `-secours`), rebuild, tests, publication avec autorisation. Training, Wellness, Nutrition et Coaching reviennent avec toutes les données ; les préparations sont masquées mais conservées. |
| Après correction | Publier la nouvelle version : les préparations réapparaissent. |
| Données absentes ou abîmées | ⚙︎ › Restaurer la sauvegarde de l'étape 1 ou 3. |

Scénario testé avec la vraie 1.2.10 publiée (`e2e-v1211.mjs` P19).

**Limites de la version de secours** : ses sauvegardes sont au format 1.5, sans les préparations ; y **restaurer** une sauvegarde ne touche pas aux préparations déjà enregistrées. Un menu importé pendant ce temps n'aura pas ses préparations tant qu'il n'est pas réimporté dans la 1.2.11.

## 5 septies. Publier la V1.2.12

Mêmes étapes que le § 5 sexies, avec `main` attendu à `ad97295`, cache `hybrid2027-1.2.12-` et étiquette `v1.2.12`. **Exécuté le 2026-12-25**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde confirmée : fusion `0b76017` (contenu identique au commit `24114c6`), fichiers en ligne identiques, étiquette `v1.2.12` envoyée. Vérification de l'app installée : en attente de l'utilisatrice. Base v11 et formats inchangés : le retour à la 1.2.11 (`git revert -m 1` de la fusion) est sans risque pour les données.

## 6. Points de vigilance

- **Icône de l'écran d'accueil :** ne jamais la supprimer sans sauvegarde. La supprimer peut effacer les données associées.
- **Ne jamais commiter** de sauvegarde, de bilan réel, de photo de repas, d'export de données ni d'archive de livraison. Le `.gitignore` les exclut (voir ses commentaires).
- L'app n'envoie aucune requête vers l'extérieur. Il n'y a ni télémétrie, ni clé d'API, ni compte.
