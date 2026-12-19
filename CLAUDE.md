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
| `src/` | **Code source** React 19 + TypeScript : `screens/` (écrans), `logic/` (calculs, import/export, Readiness…), `ui/kit.tsx` (composants), `db.ts` (IndexedDB), `types.ts`. |
| `index.html`, `sw.js`, `manifest.webmanifest`, `icons/`, `.nojekyll` | **App compilée publiée** par GitHub Pages. C'est ce que l'iPhone charge. Ces fichiers sont générés par le build et ne se modifient pas à la main. |
| `scripts/` | Build (`build.mjs`), copie à la racine (`deploy-root.mjs`) et tests (`test-all.mjs`, `e2e-*.mjs`…). |
| `schemas/`, `examples/` | Schémas JSON et exemples des formats échangés avec le coach IA. |
| `docs/` | Documentation détaillée : fonctionnalités, formats, modèle de données, migrations, Readiness, publication, rapports de tests. |
| `tests/fixtures/` | Anciennes versions compilées et sauvegarde de démo, pour tester les migrations. |
| `README.md`, `CHANGELOG.md` | Présentation et historique des versions. |

**Hébergement :** GitHub Pages, à partir de la racine de la branche `main`. Le dépôt est privé.

### Côté technique

- Version actuelle : **1.1.5-rc.4** (`package.json`). L'app est écrite en **React 19 + TypeScript**, puis compilée par esbuild dans un seul `index.html`.
- **Build :** il faut Node.js. Lancer `npm install`, puis `npm run build` (sortie dans `dist/`), puis `npm run deploy:root` (copie à la racine du dépôt). `npm run dev` fait le build et sert l'app sur http://localhost:5173. Les tests se lancent avec `npm test` et `npm run typecheck`.
- Les données sont stockées dans **IndexedDB** (base `hybrid2027`). Voir `docs/MODELE-DONNEES.md` et `docs/MIGRATIONS.md`.
- Le service worker ne s'active qu'en HTTPS. En local (http), l'app marche, mais pas le mode hors ligne.
- L'interface est en **français**, avec une palette douce : fond crème `#F4F2ED`, vert sauge, encre gris foncé.

## Règles générales pour les améliorations

1. **Ne jamais perdre les données de l'utilisateur.** Tout changement de structure des données (stores IndexedDB, formats JSON) doit rester compatible avec l'existant ou prévoir une migration. On ne renomme ni ne supprime un champ sans plan de migration.
2. **Préserver le local-first et le hors-ligne.** Pas de serveur, pas de compte, pas de dépendance réseau obligatoire, pas d'envoi de données vers l'extérieur.
3. **Petits changements, un à la fois.** Une seule personne code sur ce projet. Les retouches sans effet sur l'app (doc) peuvent aller directement sur `main`. Tout ce qui touche l'app passe par une branche, se teste, puis est fusionné dans `main`, puisque `main` est ce qui est en ligne sur l'iPhone.
4. **Modifier le code source, pas le compilé.** Les changements se font dans `src/`, puis on rebuild. On n'édite jamais `index.html` ou `sw.js` à la main.
5. **Changer la version à chaque mise en ligne.** On augmente `version` dans `package.json`. Le build génère alors une nouvelle constante `CACHE` dans `sw.js`, sans quoi les téléphones gardent l'ancienne version. On ajoute aussi une entrée dans `CHANGELOG.md`.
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

- **Node.js n'est pas installé sur le laptop.** Il faut l'installer pour pouvoir rebuild et lancer les tests.
- **Version stable 1.1.5 :** la RC4 est en ligne. Une fois validée sur l'iPhone, passer `package.json` à `1.1.5`, rebuild, publier, puis créer l'étiquette `v1.1.5`.
- **Tester sur le téléphone avant `main` :** il faudrait un hébergement de prévisualisation sur une **autre adresse** que `alexeturgeon11.github.io` (Cloudflare Pages, par exemple), pour que les tests n'utilisent pas la même base de données que la vraie app.
- **GitHub Pages et dépôt privé :** avec un compte gratuit, GitHub Pages ne fonctionne pas sur un dépôt privé. Vérifier que le site reste accessible.
