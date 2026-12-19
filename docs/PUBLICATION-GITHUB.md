# Publication sur GitHub Pages

> **Document actif**, mis à jour le 2026-12-19. Depuis le 2026-12-18, Claude Code fait les commits et les pushes avec git. L'ancienne procédure de téléversement par le navigateur est dans l'historique git de ce fichier, au commit `6c3d512`.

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

**À confirmer :** `examples/program-12-semaines.json` (« Hiver, 12 semaines », début le 2027-01-04) pourrait être la vraie programmation de l'utilisatrice. Il ne contient aucune donnée d'identité.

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
2. `git revert` du commit de fusion sur `main`, avec autorisation. Pages republie alors l'ancienne version.
3. **Précaution IndexedDB.** Si la nouvelle version a fait monter la base, par exemple de v5 à v6 avec la Nutrition, l'ancienne app ne peut plus l'ouvrir. Elle démarre en « mode mémoire » avec un bandeau rouge et **n'efface rien** (test RC1 n° R15). Pour retrouver ses données dans l'ancienne version, il faut effacer les données du site, puis restaurer une sauvegarde faite **avant** la mise à jour, et les saisies faites depuis seraient perdues. Sauf défaut bloquant, il vaut mieux garder la nouvelle version et corriger.

## 6. Points de vigilance

- **Icône de l'écran d'accueil :** ne jamais la supprimer sans sauvegarde. La supprimer peut effacer les données associées.
- **Ne jamais commiter** de sauvegarde, de bilan réel, de photo de repas, d'export de données ni d'archive de livraison. Le `.gitignore` les exclut (voir ses commentaires).
- L'app n'envoie aucune requête vers l'extérieur. Il n'y a ni télémétrie, ni clé d'API, ni compte.
