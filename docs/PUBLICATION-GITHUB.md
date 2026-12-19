# Publication sur GitHub Pages — procédure sécurisée

Dépôt : `alexeturgeon11/hybrid2027` · adresse de l'application : `https://alexeturgeon11.github.io/hybrid2027/`

> **Rien n'est publié automatiquement.**
>
> Ordre prévu :
> 1. Vous validez la **RC4** dans l'aperçu (`VALIDATION-MANUELLE.md`, partie A). C'est l'unique validation fonctionnelle : la RC4 contient tout (RC1, RC2, RC3 et entraînements supplémentaires).
> 2. Je prépare la **version stable 1.1.5**. Seuls le numéro de version et la date du journal changent : aucune modification fonctionnelle.
> 3. Vous la publiez avec la procédure ci-dessous.
> 4. Vous faites la vérification finale sur l'iPhone (partie B).
> 5. Vous créez l'étiquette `v1.1.5`.

## 1. Principes

- **Même dépôt, même adresse, même chemin** `/hybrid2027/` : vos données (IndexedDB) sont liées à cette adresse exacte. Ne renommez pas le dépôt et ne changez pas le réglage Pages (« Deploy from a branch », `main`, `/ (root)`).
- **Une seule mise en production.** Les envois se font d'abord sur une **branche temporaire**, que GitHub Pages ne publie pas. Une seule **fusion** vers `main` met tout en ligne d'un coup. Aucune version à moitié mise à jour n'est donc jamais publiée, même avec plusieurs envois.
- Tous les chemins de l'application sont relatifs. Elle fonctionne sous `/hybrid2027/` (test RC1 n° R2), hors ligne compris.

## 2. Les fichiers, par catégorie

La liste exacte est dans `INVENTAIRE-FICHIERS.md`.

| Catégorie | Contenu | Rôle | Dans le dépôt ? |
|---|---|---|---|
| **A. Application (GitHub Pages)** | `index.html`, `sw.js`, `manifest.webmanifest`, `.nojekyll`, dossier `icons/` (5 fichiers) | **seuls fichiers nécessaires** au fonctionnement en ligne | oui (racine) |
| **B. Sources** | `package.json`, `tsconfig.json`, `.gitignore`, `src/`, `public/`, `scripts/build.mjs`, `scripts/deploy-root.mjs`, `scripts/examples.ts` | recompiler l'application | oui |
| **C. Tests** | `scripts/test-all.mjs`, `scripts/test-readiness.ts`, `scripts/e2e*.mjs`, `scripts/verify-*.{ts,mjs}`, `scripts/screens-rc1.mjs`, `tests/fixtures/` (anciennes versions compressées, sauvegarde fictive) | vérifier l'application | oui |
| **D. Documentation et contrats** | `README.md`, `CHANGELOG.md`, `docs/`, `schemas/`, `examples/` | référence, contrats JSON pour le coach IA | oui |
| **E. Archives de livraison** | `hybrid2027-v1.1-training-wellness-*.zip`, `hybrid2027-*-documentation.zip`, `formats-hybrid2027.zip` | transport jusqu'à vous | **non** : à ne jamais envoyer dans le dépôt |

**Fichiers obsolètes à supprimer du dépôt** (présents aujourd'hui, inutiles ou trompeurs) :
- `hybrid2027-v1.1-mise-a-jour.zip` (ancienne archive) ;
- `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `icon.svg` **à la racine** (les icônes vont dans le dossier `icons/`).

`index.html`, `sw.js` et `manifest.webmanifest` sont **remplacés**, pas supprimés.

## 3. Procédure (navigateur, sans ligne de commande)

**Préparation**
1. **Sauvegarde des données** sur l'iPhone (et sur l'ordinateur si utilisé) : ⚙︎ › Sauvegarde complète, enregistrée dans Fichiers.
2. **Point de retour** : page du dépôt › **Code › Download ZIP**. Gardez ce fichier.
3. Décompressez l'archive de la version à publier. Sur Mac, appuyez sur **Cmd + Maj + .** dans le Finder pour afficher `.nojekyll` et `.gitignore`.

**Branche temporaire**

4. Sur la page du dépôt, menu des branches (bouton **main**) › tapez `preparation-v1.1.5` › **Create branch: preparation-v1.1.5 from main**.
5. Vérifiez que le bouton de branche affiche bien **preparation-v1.1.5** avant chaque envoi.

**Envois sur la branche** (chacun : **Add file › Upload files**, puis en bas : « Commit directly to the `preparation-v1.1.5` branch » › **Commit changes**)

6. Envoi 1, **A. Application** : `index.html`, `sw.js`, `manifest.webmanifest`, `.nojekyll` et le **dossier** `icons` (glissez le dossier, pas seulement son contenu).
7. Envoi 2, **B. Sources** : `package.json`, `tsconfig.json`, `.gitignore`, dossiers `src`, `public`, `scripts`.
8. Envoi 3, **C et D** : dossiers `tests`, `docs`, `schemas`, `examples`, plus `README.md` et `CHANGELOG.md`.
   - Chaque envoi reste sous la limite de 100 fichiers. Le nombre exact par envoi est indiqué dans `INVENTAIRE-FICHIERS.md`.
9. **Suppressions** (toujours sur la branche) : pour chaque fichier obsolète de la section 2, ouvrez-le › menu ⋯ › **Delete file** › Commit directly to `preparation-v1.1.5`. Si `examples/exemple-bilan-complet-v1.5.json` et `.md` existent à la racine de `examples/`, supprimez-les aussi : ils sont maintenant dans `examples/historique/`.
10. **Contrôle de la branche** :
    - la racine contient `index.html`, `sw.js`, `manifest.webmanifest`, `.nojekyll` et les dossiers `icons`, `src`, `docs`… ;
    - plus d'icônes ni de `.zip` à la racine ;
    - `icons/` contient 5 fichiers.

**Mise en production (une seule fois)**

11. Bandeau « preparation-v1.1.5 had recent pushes » › **Compare & pull request**. Sinon : onglet **Pull requests › New pull request**, base `main` ← compare `preparation-v1.1.5`.
12. Titre `V1.1 Training & Wellness 1.1.5`. Onglet **Files changed** : vérifiez les ajouts, les remplacements et les suppressions.
13. **Create pull request** › **Merge pull request** › **Confirm merge**. C'est la seule mise en ligne. Vous pouvez ensuite supprimer la branche (**Delete branch**).
14. Onglet **Actions** : « pages build and deployment » doit être vert ✓ (1 à 2 minutes).

**Vérification**

15. Sur ordinateur :
    - `https://alexeturgeon11.github.io/hybrid2027/` s'ouvre, et ⚙︎ affiche la nouvelle version ;
    - `…/hybrid2027/icons/icon-192.png` affiche l'icône.
16. Sur iPhone : suivez `VALIDATION-MANUELLE.md`, partie B. Ouvrez l'application **depuis l'icône**, sans la supprimer, puis vérifiez la version et vos données.

**Étiquette (après validation finale)**

17. **Releases › Draft a new release** › **Choose a tag** : `v1.1.5` › Create new tag on publish › Target `main` › titre « V1.1 Training & Wellness 1.1.5 » › **Publish release**.
    - Vérifié le 17 décembre 2026 : le dépôt n'a **aucune étiquette**, donc aucun conflit. (Nouvelle vérification le 18 décembre impossible : GitHub répondait « 503 ». Avant l'étape 4, vérifiez sur la page du dépôt que `main` est toujours au commit `48f88e2` ou expliquez-moi ce qui a changé.)
    - Les versions candidates n'ont pas besoin d'étiquette.

## 4. Retour arrière

**Avant la fusion** (étape 13) : rien n'est en ligne. Supprimez simplement la branche `preparation-v1.1.5`.

**Après la fusion** :
1. Faites une sauvegarde complète dans la version en ligne.
2. Page de la pull request fusionnée › bouton **Revert** › **Create pull request** › **Merge pull request**. GitHub recrée l'état précédent, et Pages republie l'ancienne version.
   - À défaut : téléversez le contenu du ZIP de l'étape 2 sur une nouvelle branche, puis fusionnez-la de la même façon.
3. **Précaution IndexedDB** : la nouvelle version a fait passer votre base de la version 1 à la version 5 (`MIGRATIONS.md`).
   - L'ancienne application 1.1.0 **ne peut pas lire** cette base : elle démarre en « mode mémoire » avec un bandeau rouge et n'efface rien (test RC1 n° R15).
   - Pour la réutiliser avec vos données, il faut effacer les données du site, puis restaurer une **sauvegarde faite avec l'ancienne version avant la mise à jour**. Les saisies faites depuis seraient perdues dans l'ancienne version.
   - Sauf défaut bloquant, il vaut donc mieux garder la nouvelle version et signaler le problème (`SAUVEGARDE-RESTAURATION.md`).

## 5. Mise à jour par ligne de commande (facultatif)

```bash
npm install && npx playwright install chromium
npm test                     # 14 étapes de tests, compilation comprise
npm run build && npm run deploy:root
git checkout -b preparation-v1.1.5 && git add -A && git commit -m "V1.1 Training & Wellness 1.1.5"
git push -u origin preparation-v1.1.5   # puis pull request et fusion, comme aux étapes 11 à 14
```

## 6. Points de vigilance

- **Icône de l'écran d'accueil** : iOS garde l'ancienne icône tant que le raccourci n'est pas recréé. Ne le supprimez **qu'après une sauvegarde** : le supprimer peut effacer les données associées.
- **Ne publiez jamais** de sauvegarde (`hybrid2027-sauvegarde-*.json`), de bilan réel (`hybrid2027-bilan-*`) ni d'archive de livraison. Le `.gitignore` les exclut pour la ligne de commande ; avec l'envoi par le navigateur, c'est à vous de ne pas les glisser.
- L'application n'envoie aucune requête vers l'extérieur. Il n'y a ni télémétrie, ni clé d'API, ni compte.
