# Validation manuelle — bloc « Nutrition quotidienne » (V1.2.0 + V1.2.1, `1.2.1-rc.1`)

Une seule validation pour le bloc (DEV-07) : d'abord sur l'**aperçu**, puis sur l'**iPhone** (app installée sur l'écran d'accueil). Durée : 20 à 30 minutes.

> **Avant tout, sur l'iPhone : faire une sauvegarde complète** (⚙︎ › Sauvegarde complète) et la garder dans Fichiers. Cette version migre la base en v7 ; revenir à la 1.1.5 demande de restaurer cette sauvegarde (menus et journal ne sont pas repris par la 1.1.5).

*Ancienne procédure de la V1.2.0 seule (`1.2.0-rc.1`) : historique git de ce fichier.*

## 1. Mise à jour et navigation
- [ ] ⚙︎ affiche **1.2.1-rc.1**. Programme, séances, check-ins, Readiness, entraînements supplémentaires : **tout est présent et identique**.
- [ ] 5 onglets : **Aujourd'hui · Programme · Nutrition · Wellness · Coaching**.
- [ ] Programme s'ouvre sur **Planification** ; **Historique** (séances) ; **Performances** avec les pastilles Force · Course · HYROX · Références (VO2 max, tests, compétitions).
- [ ] Wellness › Corps & Soins › **Références santé** (physio, santé ; « sensible » coché d'office). Wellness › Tendances › **Sport & Wellness**.
- [ ] Nutrition › **Composition** : historique et import CSV identiques à l'ancienne Progression.

## 2. Menus
- [ ] Coaching › Importer mon menu de la semaine (ou Nutrition › icône d'import) : aperçu, confirmation, l'onglet Nutrition › **Menus** s'ouvre.
- [ ] « Tous les menus » : liste compacte, petit chevron. Catégories de repas lisibles (pas de « Collation s… »).
- [ ] Toucher un repas : macros sur une ligne ; tableau des portions (moi, autres membres, restants, recette).

## 3. Journal (Nutrition › Journal)
- [ ] Ordre : date, repas, « **Tout mangé comme prévu** », résumé (consommé / prévu / objectif).
- [ ] Toucher la case d'un repas : confirmé tout de suite, sans formulaire. Toucher de nouveau : annulé (« Rétablir » proposé).
- [ ] Toucher un repas › « J'ai mangé une autre portion » : ½ ; le consommé suit, la portion prévue reste.
- [ ] « Tout mangé comme prévu » : les autres repas sont confirmés ; la portion corrigée n'est pas écrasée.
- [ ] Remplacer un repas par une description libre sans valeurs : pastille **« À analyser »**, total « + ? » (jamais 0).
- [ ] Ajouter un aliment ou un complément à un repas ; marquer un repas « **Pas mangé** ».
- [ ] « Noter un repas hors menu », avec puis sans valeurs.
- [ ] Jour précédent : confirmation possible. Jour suivant : cases désactivées.
- [ ] Rien ne parle de « calories restantes », aucune couleur de réussite ou d'échec.

## 4. Aujourd'hui et Coaching
- [ ] Aujourd'hui : ligne Nutrition compacte (« x/y repas confirmés », consommé, prochain repas) ; un toucher ouvre le journal du jour.
- [ ] Coaching › Exporter mon bilan : option « Nutrition » cochée ; le Markdown contient une section **Nutrition** (prévu, consommé, non renseignés, à analyser). Décocher l'option : la section disparaît.

## 5. Données
- [ ] Fermer puis rouvrir l'app : journal intact.
- [ ] Sauvegarde puis restauration : menus et journal reviennent à l'identique.
- [ ] Mode Avion : Nutrition fonctionne.
- [ ] Portrait, aucun débordement horizontal ; zoom texte iOS agrandi acceptable.

Noter tout écart (capture d'écran + étape) avant d'approuver la publication.
