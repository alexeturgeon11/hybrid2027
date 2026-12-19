# Validation manuelle — V1.2.0 Nutrition (`1.2.0-rc.1`)

À faire sur l'iPhone, **avec l'app installée sur l'écran d'accueil**, avant toute fusion dans `main`. Durée : 20 à 30 minutes.

> **Avant tout : faire une sauvegarde** (⚙︎ › Sauvegarde) et la garder dans Fichiers. La 1.2.0 migre la base en v6 ; revenir à la RC4 demande de restaurer cette sauvegarde (les menus ne seront pas repris).

Idéalement, tester d'abord sur une **autre adresse** que l'app réelle (prévisualisation), pour ne pas toucher la vraie base. Sinon, la sauvegarde ci-dessus suffit.

## 1. Mise à jour et données existantes
- [ ] Après mise à jour (fermer/rouvrir l'app, attendre ~10 min si besoin), ⚙︎ affiche **1.2.0-rc.1**.
- [ ] Programme, séances notées, check-ins, Readiness, Progression et entraînements supplémentaires sont **tous présents et identiques**.
- [ ] Aujourd'hui : une icône **bol** apparaît à côté de ⚙︎. Aucune ligne Nutrition tant qu'aucun menu ne couvre la journée.

## 2. Démonstration (facultatif)
- [ ] Nutrition (icône bol) › « Charger le menu de démonstration » : un menu fictif de 7 jours s'affiche pour la semaine courante.
- [ ] ⚙︎ › Supprimer les données fictives : le menu de démonstration disparaît, rien d'autre.

## 3. Import d'un vrai menu
1. Demander le menu à ChatGPT avec la consigne de `docs/FORMATS.md` (« Consigne pour faire générer le menu de la semaine »).
2. Coaching › **Importer mon menu de la semaine** › coller la réponse (bloc ```json accepté) › Vérifier.
- [ ] L'aperçu indique la période, le nombre de journées, de repas et collations, de recettes, les repas familiaux/restants et les données manquantes.
- [ ] **Annuler** : rien n'est créé.
- [ ] Confirmer : la vue Menu de la semaine s'ouvre.
- [ ] Réimporter le même texte : « déjà importé à l'identique », pas de doublon.
- [ ] Coller un texte invalide (ex. un programme d'entraînement) : message d'erreur clair, rien de créé.

## 4. Journée
- [ ] Aujourd'hui affiche « Nutrition prévue » (énergie et protéines prévues, prochain repas) ; un toucher ouvre Nutrition.
- [ ] Nutrition › Journée : totaux prévus, objectif du profil (« objectif … », sans couleur de réussite/échec), prochain repas, liste par heure.
- [ ] Flèches de date : jours précédents et suivants du menu.
- [ ] Un repas sans valeurs affiche « ? » et le total du jour « + ? ».

## 5. Repas, recettes, portions
- [ ] Toucher un repas : détail, ma portion, portions des autres membres, restants, recette.
- [ ] « Voir la recette » : ingrédients, étapes, portions préparées, conservation.
- [ ] Portion : passer à ½ puis 1½ ; les valeurs suivent ; le changement figure dans l'historique du repas.
- [ ] Déplacer un repas à un autre jour ; **reporter à demain** ; interchanger deux repas.
- [ ] Ajouter un repas libre (valeurs inconnues), le retirer, le rétablir.

## 6. Menu de la semaine et historique
- [ ] 7 jours avec totaux, recettes listées, menus regroupés (en cours / à venir / passés).
- [ ] Importer un menu de la semaine suivante : il apparaît « à venir », sans toucher au menu courant.
- [ ] Supprimer un menu (confirmation demandée) : seuls ce menu et ses repas disparaissent.

## 7. Sauvegarde, hors ligne, affichage
- [ ] Sauvegarde puis restauration : menus, repas modifiés et historique reviennent à l'identique.
- [ ] Mode Avion : Nutrition s'ouvre et fonctionne.
- [ ] Portrait, texte lisible, aucun débordement ; zoom texte iOS agrandi acceptable.

Noter tout écart (capture d'écran + étape) avant d'approuver la fusion.
