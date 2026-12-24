# Sauvegarde et restauration

## Où sont vos données ?

Uniquement **dans le navigateur de l'appareil**, dans la base IndexedDB, liée à l'adresse exacte de l'application : `https://alexeturgeon11.github.io/hybrid2027/`. Elles ne sont ni sur GitHub, ni dans un nuage, ni partagées entre l'iPhone et l'ordinateur.

Les données peuvent être **perdues** dans ces cas :
- suppression des données de Safari (Réglages › Safari › Effacer historique et données de sites), ou suppression de l'icône sur l'écran d'accueil ;
- sur iPhone, Safari peut effacer les données d'un site **non installé** sur l'écran d'accueil après 7 jours d'utilisation sans visite ; l'application installée n'est pas concernée, et l'application installée et l'onglet Safari ont des stockages séparés (ouvrez toujours l'application depuis son icône) ;
- **changement d'adresse** : nouveau nom de dépôt, autre compte GitHub, domaine personnalisé, ou passage de `http` à `https`. Une nouvelle adresse = une base vide. Les données **ne suivent pas automatiquement** ;
- appareil perdu, réinitialisé ou remplacé.

La seule protection est la **sauvegarde complète**, à télécharger régulièrement (au moins une fois par semaine, par exemple avec le bilan du dimanche).

## Faire une sauvegarde

1. Aujourd'hui › ⚙︎ (Réglages et données) › **Sauvegarde complète (JSON)**.
2. Le fichier `hybrid2027-sauvegarde-AAAA-MM-JJ.json` est téléchargé. Sur iPhone, choisissez « Enregistrer dans Fichiers » (iCloud Drive par exemple).
3. Gardez plusieurs sauvegardes datées. Ce fichier contient des **données de santé** : ne le publiez jamais sur GitHub et ne l'envoyez pas au coach IA (le dépôt ignore ces fichiers via `.gitignore`).
4. **Depuis la V1.2** (sauvegarde 1.5) : le fichier contient aussi menus, journal alimentaire, **photos de repas** (JPEG réduits), **bibliothèque**, **eau** et **suppléments**. Les pesées, les anciennes mesures corporelles et le rappel ignoré en font partie. Une sauvegarde plus ancienne ne contient ni eau ni suppléments : l'app avertit avant de remplacer ceux déjà notés. Les photos peuvent l'alourdir : « Sauvegarde sans photos (plus légère) » garde tout le reste ; restaurée, elle conserve les repas et signale les photos absentes. Gardez au moins une sauvegarde complète avec photos.

   Depuis la V1.2.11 (sauvegarde 1.6), il contient aussi vos **préparations culinaires**. Une sauvegarde plus ancienne se restaure toujours ; l'app avertit si elle effacerait des préparations.

## Avant une mise à jour (obligatoire)

1. Ouvrez l'application **actuelle** depuis son icône.
2. Faites une **sauvegarde complète** et vérifiez que le fichier est bien dans Fichiers.
3. Publiez la mise à jour (`PUBLICATION-GITHUB.md`).
4. **Ne supprimez pas** l'icône de l'écran d'accueil : la mise à jour se fait sur place et les données restent.

## Après installation : vérifier, et restaurer si nécessaire

1. Ouvrez l'application depuis son icône. Si l'ancienne version s'affiche encore, fermez-la complètement (glisser vers le haut) puis rouvrez-la.
2. ⚙︎ : le bas de l'écran doit indiquer la nouvelle version.
3. Vérifiez que vos séances, check-ins et programmes sont présents.
4. Si des données manquent :
   - ⚙︎ › **Restaurer une sauvegarde** › choisissez le fichier ;
   - l'application affiche le contenu et un éventuel **contrôle d'intégrité** (doublons, références manquantes) ;
   - **Restaurer (remplace les données actuelles)** › confirmer.
   - « **Restauration impossible** » (dès la 1.1.7) : rien n'a été modifié. Réessayez, ou choisissez une autre sauvegarde. **Dans la 1.1.6 et avant**, une sauvegarde abîmée pouvait être restaurée en partie sans message : faites toujours une sauvegarde complète juste avant de restaurer.

## Changer d'appareil ou d'adresse

Sauvegarde sur l'ancien appareil ou à l'ancienne adresse → ouverture de l'application sur le nouvel appareil ou à la nouvelle adresse → **Restaurer une sauvegarde**.

## Revenir à la version précédente (retour arrière)

> **De la V1.2 vers la 1.1.7** : n'effacez rien. Claude peut publier une **version de secours** de la 1.1.7 qui lit la base actuelle : vos séances et votre Wellness s'ouvrent normalement, et Nutrition reste conservée pour plus tard (`PUBLICATION-GITHUB.md` § 5 quater). Les étapes 2 et 3 ci-dessous sont le dernier recours. **Si l'app affiche « Stockage persistant indisponible », n'y saisissez rien** : vos données sont intactes, mais une nouvelle saisie serait perdue.

> **De la V1.2.11 vers la 1.2.10** : même principe. Une version de secours de la 1.2.10 lit toutes vos données, et les préparations restent conservées sans être affichées (`PUBLICATION-GITHUB.md` § 5 sexies).

1. Faites une sauvegarde dans la version actuelle. Elle reste restaurable par la nouvelle version, pas forcément par l'ancienne.
2. Republiez l'ancienne version (`PUBLICATION-GITHUB.md` › Retour arrière).
3. Une ancienne version **ne peut pas ouvrir** une base mise à niveau par une version plus récente : elle démarre alors en mode mémoire, sans rien effacer. Pour retrouver vos données dans l'ancienne version, il faut supprimer les données du site, puis restaurer **une sauvegarde faite avec l'ancienne version, avant la mise à jour**. Les données saisies depuis la mise à jour seront perdues dans ce cas.
4. Il est donc plus simple de garder la nouvelle version et de signaler le problème, sauf défaut bloquant.
