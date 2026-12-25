# HYBRID 2027 — Guide d’utilisation (V1.1 Training & Wellness, V1.2 Nutrition)

## Le cycle de la semaine

1. **Dimanche** : onglet **Coaching** → lisez le bilan, répondez aux questions (4 au maximum), notez vos contraintes → **EXPORTER MON BILAN POUR MON COACH IA** → **Copier le rapport** → collez-le dans ChatGPT.
2. ChatGPT répond avec un bloc JSON → copiez-le → **IMPORTER MA PROGRAMMATION AJUSTÉE** → collez → **Analyser** → vérifiez le comparatif → **Accepter**.
   *Bouton « Accepter » gris (depuis la V1.2)* : le message juste au-dessus dit pourquoi. Une séance réalisée, sautée ou commencée n'est jamais modifiée. Si vous avez seulement ouvert la séance sans rien y saisir, touchez **Annuler le démarrage** : elle redevient à venir et peut être ajustée.
   *Branche Nutrition (`1.2.8-rc.2`)* : le rapport copié relie déjà vos séances, votre récupération, vos repas et votre eau, jour par jour. ChatGPT peut aussi proposer un menu ajusté, dans un **second bloc JSON** : copiez-le à part → **IMPORTER MON MENU DE LA SEMAINE**. Si vous vous trompez de bouton, l'app vous indique le bon et n'enregistre rien. Une journée peu notée n'est pas un problème : elle est transmise comme « partielle » ou « non renseignée », jamais comme zéro.
3. **Lundi, mardi, jeudi** : **Aujourd’hui** → **Commencer l’entraînement**.
4. Dimanche : faites aussi la **sauvegarde** (⚙︎ → Sauvegarde complète).

*Sans programme d’entraînement (depuis la V1.2)* : Coaching propose le bilan de la **semaine du lundi au dimanche** (flèches pour les semaines précédentes), avec vos entraînements libres, votre Wellness et votre Nutrition. Exportez-le de la même façon ; il n’y a pas de programmation ajustée à importer. Depuis Nutrition › Journal, « Envoyer ma semaine au coach IA » y mène directement.

## Premier lancement
- **Importer mon programme** : collez le JSON du coach ou choisissez un fichier. L’app valide le format, affiche un aperçu (semaines, dates, séances), signale les champs manquants, permet de corriger la date de début, puis demande confirmation.
- **Charger la démo** : un programme fictif de 4 semaines avec des résultats inventés, signalé partout par un bandeau jaune. Bouton **Supprimer** dans le bandeau ou dans les réglages.
- Pour faire générer votre premier programme par le coach IA, utilisez le texte de consigne fourni dans `FORMATS.md`.

## L’écran Aujourd’hui : votre plan de match
Les actions du jour d’abord, l’analyse ensuite. Dans l’ordre :
1. **À faire aujourd’hui** :
   - séance prévue (durée, RPE cible, statut), **Commencer** et **Détail** ;
   - une pastille jaune signale une restriction active ; elle ouvre le détail de la séance ;
   - plusieurs séances le même jour : une ligne et un bouton par séance ;
   - sans séance : « Jour de repos », la prochaine séance et sa date prévue, avec l’action secondaire **Commencer plus tôt** (la date prévue est conservée, la date réelle est enregistrée ; le reste du programme ne bouge pas).
2. **Aperçu de la semaine** :
   - les 7 jours, le jour actuel encadré, les jours de repos grisés, le statut de chaque séance (✓ réalisée, ✕ sautée, ! non réalisée, cercle vide = à venir) et le nombre de séances réalisées sur prévues ;
   - touchez un jour pour sa programmation ; s’il compte plusieurs séances, vous choisissez laquelle ;
   - avant le début du programme : sa semaine 1, marquée « à venir » avec la date de début ; après la fin : la dernière semaine, marquée « terminée (historique) ».
3. **Check-ins Matin et Soir** : statut (non renseigné, partiel, complété). Un toucher ouvre directement le bon formulaire, enregistré automatiquement.
4. **Restrictions actives** (seulement s’il y en a) : toujours affichées, quel que soit le Readiness.
5. **Réhabilitation** du jour : case à cocher, occurrences multiples, ✎ pour les détails, progression « x/y aujourd’hui ».
6. **Symptômes à suivre** : intensité du jour en un toucher, Nouveau, Résolu. Section repliable.
7. **Activités favorites** : un toucher enregistre l’activité.
8. **Readiness** compact (score ou « Non calculable », confiance) ; « Détail › » ouvre Wellness › Tendances › Readiness.
9. **Signaux de vigilance** (douleurs importantes, symptômes inhabituels…), s’il y en a.

## Pendant une séance (v1.1 : carnet, sans chronomètre)
- **Check-in** (≈ 30 s) : 5 échelles de 1 à 5 et douleur oui/non (localisation, intensité, commentaire). Tout est facultatif ; **Passer** l’ignore. La séance s’affiche ensuite directement.
- **Aucun chronomètre** : rien ne démarre, rien n’est mesuré. Les durées et temps de repos prescrits restent affichés à titre indicatif.
- **Séries** : préremplies (prescription du coach, sinon votre dernière séance comparable, rappelée par « Dernière fois… »). Modifiez si besoin, touchez ✓ ; touchez à nouveau pour décocher.
- **Exercice terminé** coche toutes les séries de l’exercice d’un geste (**Tout décocher** pour annuler). **Passer** met un exercice de côté (**Reprendre cet exercice** pour revenir dessus).
- **Navigation libre** : la rangée de noms en haut permet de sauter à n’importe quel exercice, dans l’ordre que vous voulez.
- **✎ sur un exercice** : remplacer (alternative en un geste), ajouter/retirer une série, RPE de l’exercice, FC moyenne (course, ergo), commentaire.
- **Score du bloc** (facultatif) : rounds AMRAP, temps For Time, etc. Un **minuteur facultatif** reste disponible pour les blocs EMOM, AMRAP, For Time et intervalles, si vous en avez envie.
- **Quitter** : la flèche ← sauvegarde tout. La carte « Séance en cours » sur Aujourd’hui permet de reprendre plus tard.
- **Séance ouverte par erreur** : tant que rien n’est saisi, sa fiche (onglet Programme) propose **Annuler le démarrage**. Elle retrouve son état d’avant.
- **Terminer l’entraînement** (bouton toujours visible en bas) : si des séries ne sont pas cochées, une confirmation propose **Revenir à la séance** ou **Terminer tel quel**.
- **Bilan de la séance** : date de réalisation, RPE global, énergie après, plaisir (1-5), douleur et localisation, sensations, durée réelle (à saisir vous-même, facultative), FC moyenne et maximale, commentaire, statut (Complété / Modifié, suggéré). **Enregistrer et terminer** ramène à l’accueil.
- **Saisir après coup** : sur une séance passée non réalisée, le bouton enregistre une séance déjà faite ; la date de réalisation proposée est la date prévue.
- **Corriger** : Résumé d’une séance → **Rouvrir et corriger**. Le statut est conservé ; terminez à nouveau pour modifier le bilan.

## Ajouter un entraînement supplémentaire (RC4)
Pour une séance en plus du programme (vélo le soir, course libre, séance de force bonus), n'utilisez pas « Modifier » : il remplace la séance prescrite.
- **Où** :
  - **+ Ajouter** en haut de la carte « À faire aujourd'hui », même un jour de repos ou sans programme ;
  - **Ajouter un entraînement** dans une semaine du Programme ;
  - **Ajouter un entraînement** ou **Dupliquer en supplémentaire** dans le détail d'une séance ;
  - Progression › Séances.
- **Date** : aujourd'hui par défaut, ou une date passée pour une saisie après coup. Les restrictions actives sont rappelées.
- **Saisie rapide** : nom, type (CrossFit, HYROX, Course, Musculation, Haltérophilie, Gymnastique, Vélo, Rameur, SkiErg, Natation, Marche sportive, Autre), durée réelle, RPE réel, commentaire. Laissez vide ce que vous ne savez pas : rien n'est estimé.
- **Séance détaillée** : créez vos blocs, exercices et séries, puis **Ouvrir le carnet**. C'est le même carnet que pour une séance du programme : check-in facultatif, séries, bilan, sans chronomètre. Pendant la séance, **Ajouter ou modifier des exercices** reste possible.
- **Dupliquer** : choisissez une séance du programme ou de votre historique. La copie est indépendante : aucun résultat n'est repris et l'original n'est jamais modifié.
- **Ensuite** :
  - le résumé de l'entraînement permet de modifier nom, date, type, durée et RPE, ou le contenu ;
  - **Supprimer** demande une confirmation.
- **Où le retrouver** :
  - étiquette discrète « Supplémentaire » ;
  - pastille « + n suppl. » sur Aujourd'hui et marque « + » dans l'aperçu de la semaine ;
  - semaine correspondante dans Programme, et Progression › Séances ;
  - Coaching : « 3/3 séances programmées réalisées · +2 séances supplémentaires · 5 entraînements réalisés au total ».
- **Ce qui est compté** :
  - un supplémentaire compte dans la charge (durée × RPE), la Readiness, les volumes, la progression et les tendances ;
  - il ne compte **pas** dans l'adhérence au programme.

## Statuts des séances
À venir · En cours · Complété · Modifié (séries manquantes, ajoutées ou exercice remplacé) · Sauté (via « Sauter » sur le détail de la séance, avec une raison facultative). Une séance passée sans aucun enregistrement apparaît comme « Non réalisé ». Le statut ne dépend jamais d’une durée.

## Wellness : quatre espaces
Les échelles gardent le même sens partout :
- énergie, humeur, qualité du sommeil, motivation : 5 = excellent ;
- fatigue, stress, charge mentale, tensions : 5 = élevé ;
- douleurs : de 0 à 10.

Une valeur touchée est enregistrée immédiatement ; touchez-la à nouveau pour l’effacer. Rien n’est obligatoire.

### Aujourd’hui
- **Date** : ‹ › pour changer de jour.
- **Check-in** : Matin, Soir, Cycle ou Autres.
- **Symptômes à suivre** et **favoris**.
- **Cycle** (sensible, exclu des exports par défaut) : indiquez le début des menstruations. Le jour du cycle et la phase sont **estimés** par calcul calendaire (signalés comme estimation) et restent modifiables. Si le dernier début saisi est trop ancien, aucune phase n’est estimée.

### Récupération
- **Activités** :
  - touchez une pastille pour enregistrer une occurrence ; un nouveau toucher en ajoute une deuxième ; « Annuler » dans le message corrige ;
  - ≡ ou appui long : détails facultatifs (durée, température, intensité, programme, régions, note) ;
  - **Créer** une activité personnalisée ; **Gérer** : favoris, ordre, archivage.
- **Journal** : semaine par semaine, check-ins et activités ; filtres ; **Modifier** une journée ; corbeille avec annulation.

### Corps & Soins
- **Carte corporelle** :
  - touchez des régions (Face, puis Dos ; Haut ⤢ / Bas ⤢ pour agrandir), puis **Enregistrer** : plusieurs régions en une seule action ;
  - **Épisodes** : actifs, résolus, archivés ; observations successives, récidive, conversion des douleurs anciennes ;
  - face : votre droite est à gauche de l’écran.
- **Soins & Réhab** :
  - **Consultations** : date et professionnel suffisent, le reste est facultatif. Une pastille Physiothérapie peut être complétée en consultation, sans doublon. Un rendez-vous futur n’est pas compté.
  - **Réhabilitation** : 7 fréquences, statuts Active, En pause, Terminée ou Archivée. Une modification crée une version applicable à partir d’une date ; une pause ou une fin ne réécrit pas l’historique.
  - **Restrictions** : créer, prolonger, lever, archiver. Avertissement seulement sur une correspondance explicite ; le programme n’est jamais modifié.

### Tendances
- **Aperçu** : observations de la semaine, chacune avec « Voir les données ».
- **Readiness** :
  - score avec confiance et couverture des données ; facteurs favorables, points de vigilance, données manquantes, détail de chaque dimension, références personnelles, historique ;
  - un score à confiance faible est marqué « peu fiable » ;
  - c’est une aide à la décision, **pas une autorisation médicale** (méthode : `READINESS.md`).
- **Indicateurs** : 7, 28 ou 90 jours, ou une période choisie. Référence personnelle en pointillé, comparaison avec la période précédente. « Autres indicateurs » regroupe les mesures secondaires.
- **Récupération**, **Symptômes** (carte de fréquence : touchez une région) et **Réhab** (prévu, réalisé, partiel, non réalisé, sans saisie ; les fréquences hebdomadaires sont suivies à la semaine).

## Progression
> **Branche Nutrition (`1.2.1-rc.1`)** : Progression n'est plus un onglet. **Séances** → Programme › Historique ; **Force, Course, HYROX, Références sportives** → Programme › Performances ; **Composition corporelle** → remplacée depuis la `1.2.7-rc.1` par le **poids hebdomadaire** (Wellness › Corps & Soins › Poids), anciennes mesures dans « Données historiques » ; **Références santé** → Wellness › Corps & Soins ; **Sport & Wellness** → Wellness › Tendances.

**Sport & Wellness** : 9 analyses croisées descriptives (charge et HRV, sommeil et énergie, course et symptômes, cycle et séances…). Une association n’est affichée qu’avec assez de données comparables, et n’indique jamais une cause.

**Séances** (RC4) : toutes les séances réalisées, programmées ou supplémentaires (filtre), et statistiques par type d'activité sur 28 jours (nombre, durée réelle renseignée).

Force (1RM estimé par la formule d’Epley et charge maximale par séance, historique avec RPE), Course (km par semaine, allure, **allure à FC comparable** selon une plage de FC réglable), HYROX (8 stations), Composition corporelle (moyennes mensuelles, saisie manuelle ou **CSV RENPHO**), Références (VO2 max, compétitions, tests, physio, santé ; marquage « sensible »).

## Programme
Phases → semaines → séances. Touchez une séance pour son détail, ✎ pour la modifier (date, consignes, blocs, exercices, séries). **Modifier remplace la séance prescrite** : pour ajouter une séance, utilisez « Ajouter un entraînement ». Une séance datée hors de sa semaine porte la mention « Datée hors de la semaine n ». Chaque semaine liste aussi les entraînements supplémentaires réalisés à ses dates. Toute modification crée une version ; **Historique des versions** permet de consulter, télécharger ou restaurer une version. Les séances déjà réalisées ne sont plus modifiables.

## Poids hebdomadaire (depuis la V1.2)
Facultatif. **Le dimanche**, une carte dans Aujourd'hui propose « Enregistrer mon poids » ou « Ignorer » ; elle ne revient que le dimanche suivant. Pour ajouter une pesée un autre jour, la corriger ou la supprimer : **Wellness › Corps & Soins › Poids**. Vous saisissez en livres. S'il existe déjà une pesée à cette date, l'app vous le dit avant de la remplacer.
**Données historiques** (au bas du même écran) : vos anciennes mesures détaillées et l'import d'un fichier CSV de balance.

## Nutrition (depuis la V1.2)
- **Hydratation** (Aujourd'hui et bas du Journal) : touchez une quantité pour l'ajouter. « Autre quantité » accepte de 0 à 5 000 ml ; « Annuler » retire le dernier ajout ; touchez le total pour corriger ou supprimer une saisie. Pour une autre journée, passez par le Journal. Sans saisie, la journée reste « non renseignée ».
- **Suppléments** : créez votre routine dans ⚙︎ › Suppléments, puis cochez chaque jour ce que vous avez pris ; touchez de nouveau pour annuler. Changer ou archiver un supplément ne modifie pas les jours passés.
- **« J'ai faim »** (Aujourd'hui et Journal du jour) : jusqu'à trois idées selon l'heure, votre menu du jour et votre bibliothèque. Touchez une idée pour voir sa fiche, ajuster la portion et confirmer. Tant que vous ne confirmez pas, rien n'est noté. L'app ne sait pas ce que vous avez à la maison : ce sont des idées, pas des consignes.
- **Journal** (par défaut) : les repas prévus du jour. Touchez la case d'un repas pour confirmer que vous l'avez mangé comme prévu ; touchez-la de nouveau pour annuler. « Tout mangé comme prévu » confirme d'un coup les repas restants, sans toucher à ceux que vous avez corrigés. Touchez le nom d'un repas pour indiquer une autre portion, un remplacement, un ajout ou « Pas mangé ». « Ajouter un repas hors menu » propose quatre choix : **Ma bibliothèque**, **Repas récent**, **Description libre**, **Photo**. Une description ou une photo suffit : sans valeurs connues, le repas est marqué « À analyser » ; il n'est jamais compté comme 0.
- **Menus** : quatre pastilles (Planification depuis la V1.2.11).
  - **Menu** : la semaine et l'historique des menus. Touchez un repas : « Préparation familiale » règle les portions préparées, servies et réservées (vos propres valeurs ne changent pas) ; un repas de restants indique d'où ils viennent (« Préparer plutôt ce repas » ou « Utiliser des restants » pour changer). « Remplacer » propose une recette du menu ou de votre bibliothèque.
  - **Planification** : les préparations culinaires de la semaine, par journée. Cochez ce qui est fait (touchez de nouveau pour annuler) ; « Déplacer » change la journée d'un bloc ; touchez une préparation pour voir sa recette, changer sa date ou sa quantité, ou la retirer. « Ajouter une préparation » fonctionne même sans menu, mais n'ajoute rien à l'épicerie. « À vérifier » signale que le menu a changé : vous choisissez de mettre à jour, de garder ou de retirer. Les jours de préparation, une carte apparaît aussi dans Aujourd'hui. Cocher une préparation ne note aucun repas dans votre journal.
  - **Recettes** : les recettes du menu, puis celles de votre bibliothèque (recherche et catégories : Déjeuner, Souper…). Les boutons − et + changent le nombre de portions à préparer : les quantités se recalculent. Depuis un repas, « Enregistrer N portions pour ce repas ».
  - **Épicerie** : « Créer la liste d'épicerie », puis cochez ce que vous avez déjà ou ce que vous avez acheté. Si le menu change, un bandeau l'indique : la liste reste telle quelle jusqu'à « Actualiser la liste » (les cases restent cochées si la quantité n'a pas changé). « PDF » crée un vrai fichier PDF sur l'appareil : sur l'iPhone, la feuille de partage s'ouvre (Enregistrer dans Fichiers, AirDrop, Mail, Imprimer) ; ailleurs, il est téléchargé. « Copier » donne la liste en texte ; **« Copier pour Walmart »** (depuis la V1.2.12) copie seulement ce qui n'est pas coché, sans les quantités, à coller dans « Add grocery items fast » du panier Walmart (vérifiez-y les produits et les quantités). Walmart ne garde que 15 aliments à la fois : si la liste est plus longue, le bouton la donne en parties (« 1 de 4 », « 2 de 4 »…), à coller et à ajouter au panier l'une après l'autre ; « Imprimer avec le navigateur » reste offert.
  - **Repas introuvables** : si des repas d'un menu importé manquent sur l'appareil, un bandeau l'indique dans le Menu et le Journal ; « Rétablir les repas » les recrée tels qu'ils étaient prévus, sans toucher à vos repas modifiés ni à votre journal. Réimporter le même fichier fait de même.
  - « Modifier la planification » (portion prévue, déplacer, interchanger, remplacer, reporter, retirer) n'est possible que pour un repas pas encore documenté.
- **Analyses des repas avec mon coach IA** (carte du Journal, toujours visible) : cochez les repas, préparez la demande, copiez-la ou téléchargez-la, partagez les photos (elles portent le nom cité dans la demande), puis collez la réponse de votre coach IA. Rien ne change avant « Appliquer ». Une réponse ancienne (repas modifié depuis) est signalée « Obsolète » ; une réponse déjà appliquée ne s'applique pas deux fois. « À préciser » : répondez aux questions, puis préparez une nouvelle demande.
- **Ma bibliothèque** (icône livre de l'en-tête) : vos aliments, produits, recettes et repas habituels. Les valeurs portent sur une quantité de référence (ex. 100 g) ; les portions usuelles s'expriment dans la même unité. Touchez l'étoile pour un favori ; « Archiver » retire une entrée des recherches sans rien supprimer. Importer : fichier `hybrid2027.foodLibrary` de votre coach, avec aperçu. Une entrée utilisée dans le journal y est copiée : la modifier ensuite ne change pas le passé.

## Export : ce qui part, et où
L’écran d’export liste les sections incluses (cochables). Le cycle menstruel, les données médicales sensibles et, depuis la `1.2.7-rc.1`, le poids et les données corporelles historiques sont **toujours décochés par défaut**. Rien n’est envoyé par l’app : vous copiez, téléchargez (Markdown / JSON) ou partagez via la feuille de partage de l’iPhone.

## Sauvegarde
⚙︎ → **Sauvegarde complète (JSON)** : toutes les données (entraînement, Wellness, symptômes, soins, réhabilitation, restrictions, scores Readiness, réglages ; depuis la V1.2 : menus, journal, photos de repas, bibliothèque, eau, suppléments). « Sauvegarde sans photos » donne un fichier plus léger. Voir `SAUVEGARDE-RESTAURATION.md`. **Restaurer** remplace les données de l’appareil après aperçu, contrôle d’intégrité et confirmation. Faites une sauvegarde avant toute restauration. Si la restauration est refusée, un message l’indique et vos données restent inchangées (1.1.7). Si un fichier ne peut pas être lu, l’app le dit : choisissez-le de nouveau.
