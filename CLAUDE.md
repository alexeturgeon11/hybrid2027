# HYBRID 2027

> Document de référence du projet. Volontairement général pour l'instant : on l'étoffera au fur et à mesure.

## C'est quoi l'application

HYBRID 2027 est une **application web de suivi d'entraînement hybride** (force, haltérophilie, gymnastique, course, intervalles, HYROX…), avec suivi de la **récupération** et un **coaching adaptatif** semaine après semaine.

Elle est **local-first** : pas de serveur ni de compte. Toutes les données restent dans le navigateur de l'appareil. Elle s'installe comme une app sur téléphone (PWA) et fonctionne hors ligne.

### Grandes sections

- **Aujourd'hui** : la séance du jour à réaliser et à noter (charges, RPE, durée, FC, commentaires).
- **Programme** : le programme d'entraînement par semaines, séances, blocs et exercices, modifiable.
- **Récupération** : check-in quotidien (sommeil, énergie, stress, HRV, FC au repos, douleurs, cycle…).
- **Progression** : historique, composition corporelle, références et records.
- **Coaching** : bilan de semaine et ajustement du programme.

### La boucle de coaching

L'app n'appelle aucune IA directement. Le coaching passe par des copier-coller avec un assistant IA externe (ChatGPT, Claude…) :

1. On **importe un programme** en JSON (format `hybrid2027.program`).
2. On s'entraîne et on note ses séances et sa récupération dans l'app.
3. En fin de semaine, l'app génère un **rapport** (`hybrid2027.weekly`, en Markdown) à coller dans l'IA.
4. L'IA répond avec un **ajustement** en JSON (`hybrid2027.adjustment`), qu'on importe. L'app crée alors une nouvelle version du programme.
5. Les **sauvegardes et restaurations** complètes se font en JSON (`hybrid2027.backup`).

Ces formats ont chacun un champ `schemaVersion`. Ils font partie du « contrat » avec l'IA et avec les anciennes sauvegardes : il faut les faire évoluer avec soin.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | **Toute l'application** : HTML, CSS et JavaScript dans un seul fichier. |
| `sw.js` | Service worker : cache hors ligne. Réseau d'abord pour la page, cache en secours. |
| `manifest.webmanifest` | Déclaration PWA : nom, couleurs, icônes. |
| `icon*.png`, `icon.svg`, `apple-touch-icon.png` | Icônes de l'app. |
| `hybrid2027-v1.1-mise-a-jour.zip` | Archive de la mise à jour 1.1 (`index.html` + `sw.js`). |

**Hébergement :** GitHub Pages, à partir de la branche `main`. Le dépôt est privé.

### Côté technique

- L'app est écrite en **React 19**, puis **compilée et minifiée** dans `index.html`. Le **code source d'origine** (composants séparés, outil de build) **n'est pas dans ce dépôt**.
- Les données sont stockées dans **IndexedDB**, base `hybrid2027`, version 1. Elle contient les stores `programs`, `versions`, `logs`, `recovery`, `bodycomp`, `references`, `reviews` et `kv`. Un réglage d'export est aussi gardé dans `localStorage` (`h27-export-opts`).
- L'interface est en **français**, avec une palette douce : fond crème `#F4F2ED`, vert sauge, encre gris foncé.

## Règles générales pour les améliorations

1. **Ne jamais perdre les données de l'utilisateur.** Tout changement de structure des données (stores IndexedDB, formats JSON) doit rester compatible avec l'existant ou prévoir une migration. On ne renomme ni ne supprime un champ sans plan de migration.
2. **Préserver le local-first et le hors-ligne.** Pas de serveur, pas de compte, pas de dépendance réseau obligatoire, pas d'envoi de données vers l'extérieur.
3. **Petits changements, un à la fois.** Chaque amélioration se fait sur sa propre branche Git, se teste, puis est fusionnée dans `main`. Ne pas pousser directement sur `main` sans test, puisque `main` est ce qui est en ligne.
4. **Bien choisir où modifier.** Tant que le code source React n'est pas disponible, une modification se fait directement dans le `index.html` minifié. Ça marche pour de petites retouches (textes, couleurs, CSS), mais c'est fragile pour de vraies fonctionnalités. Pour un gros chantier, il faut d'abord retrouver le code source ou en reconstruire un.
5. **Changer la version du cache à chaque mise en ligne.** Dans `sw.js`, la constante `CACHE` (ex. `hybrid2027-1.1.0-…`) doit changer à chaque nouvelle version, sinon les téléphones gardent l'ancienne.
6. **Faire évoluer les formats avec soin.** Quand on change `hybrid2027.program`, `.weekly`, `.adjustment` ou `.backup`, on augmente `schemaVersion`, et l'app doit continuer d'accepter l'ancienne version.
7. **Garder le style existant.** Interface en français, ton bienveillant, mêmes couleurs et composants, pensée d'abord pour le téléphone (portrait).
8. **Tester avant de publier.** Ouvrir l'app en local, vérifier les écrans touchés, faire une sauvegarde et une restauration, et vérifier le mode hors ligne si `sw.js` ou les fichiers ont changé.

## Workflow Git

```powershell
git pull                          # récupérer la dernière version
git switch -c amelioration/xyz    # une branche par amélioration
# ... modifications + tests ...
git add -A
git commit -m "Décrire le changement"
git push -u origin amelioration/xyz
```

Ensuite, fusionner dans `main` (pull request sur GitHub, ou `git merge` en local). Le site se met à jour tout seul.

## Points à surveiller / à faire

- **Chemin des icônes :** `index.html`, `manifest.webmanifest` et `sw.js` cherchent les icônes dans un dossier `icons/`, mais elles sont à la racine du dépôt. Résultat possible : icônes manquantes et cache hors ligne qui ne s'installe pas. À corriger en déplaçant les icônes dans `icons/`.
- **Code source :** retrouver ou reconstruire le code source React pour que les améliorations ne se fassent plus dans du code minifié.
- **GitHub Pages et dépôt privé :** avec un compte gratuit, GitHub Pages ne fonctionne pas sur un dépôt privé. Vérifier que le site reste accessible.
