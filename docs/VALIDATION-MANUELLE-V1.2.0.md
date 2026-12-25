# Validations manuelles

## 25. Copier pour Walmart `1.2.12-rc.2`, environ 4 minutes

> **Résultat : conforme** (« les tests fonctionnent »), utilisatrice, 2026-12-25, `1.2.12-rc.2`. Constat précédent sur la `1.2.12-rc.1` (2026-12-25) : Walmart ne propose que les 15 premiers aliments ; corrigé en `1.2.12-rc.2`.

Dans l'**aperçu**, sur l'iPhone, avec des données fictives.

- [ ] ⚙︎ : la version est **1.2.12-rc.2**.
- [ ] Nutrition › charger le menu de démonstration, puis Menus › Épicerie › Créer la liste d'épicerie.
- [ ] Cocher trois aliments, puis « Copier pour Walmart · 1 de 4 » : le message annonce « Partie 1 de 4 : 15 aliments copiés ».
- [ ] Coller dans « Add grocery items fast » (panier Walmart) : les aliments cochés sont absents, aucune quantité, **15 articles proposés**. Fermer (X) pour ne rien ajouter.
- [ ] Revenir dans l'aperçu : « 2 de 4 » est proposé. Coller la partie 2 : ce sont d'autres aliments.
- [ ] « Copier » et « PDF » fonctionnent comme avant.

## 24. Meal Prep `1.2.11-rc.1`, environ 8 minutes

> **Résultat : conforme**, validations fonctionnelles et visuelles de l'utilisatrice sur iPhone le 2026-12-24. La version stable `1.2.11` est la même application, au numéro près.

Dans l'**aperçu**, sur l'iPhone, avec des données fictives. Votre vraie application (1.2.10) n'est pas touchée.

- [ ] ⚙︎ : la version est **1.2.11-rc.1**. Supprimer les données fictives déjà présentes, s'il y en a.
- [ ] Nutrition › Menus › **Planification**, avant tout menu : ajouter une préparation pour aujourd'hui (nom, quantité, date).
- [ ] Nutrition › **Charger un menu de démonstration (fictif)**, puis Planification : préparations par journée et par bloc, durées et quantités lisibles, quatre pastilles sans coupure.
- [ ] Déplacer un bloc vers aujourd'hui, puis une seule préparation vers demain.
- [ ] **Aujourd'hui** : la carte « Préparations culinaires » montre celles du jour. En cocher une ; Planification montre le même état. Annuler, puis cocher de nouveau.
- [ ] Ouvrir une préparation : recette, conservation, changer la quantité.
- [ ] Nutrition › Menu : ouvrir un repas à venir lié à une préparation, « Modifier la planification », le retirer. Dans Planification, la préparation indique « À vérifier » : essayer Garder ou Retirer.
- [ ] Épicerie et total des macros : inchangés après avoir coché des préparations.
- [ ] Fermer complètement l'aperçu, le rouvrir : tout est conservé.
- [ ] Programme, Wellness et Coaching ont leur apparence habituelle.

## 23. Correctif d'affichage `1.2.10-rc.1` (BUG-UI-002), environ 3 minutes

> **Résultat : conforme**, validé par l'utilisatrice sur iPhone le 2026-12-24. La version stable `1.2.10` est la même application, au numéro près.

Dans l'**aperçu**, sur l'iPhone, avec des données fictives.

- [ ] ⚙︎ : la version est **1.2.10-rc.1**.
- [ ] Programme › Mes programmes › créer un programme. Dans « Objectifs », écrire une longue phrase sans virgule, une virgule, puis un mot court.
- [ ] Programme › Planification : la phrase est entière, sur plusieurs lignes, dans la carte ; la page n'est pas dézoomée et ne glisse pas de gauche à droite.
- [ ] Aujourd'hui, Nutrition, Wellness et Coaching ont leur apparence habituelle.

# Parcours final unique — V1.2.9 (`1.2.9-rc.2`)

## 22. Validation avant publication, environ 15 à 20 minutes

> **Résultat : validé par l'utilisatrice sur iPhone le 2026-12-23** (`1.2.9-rc.2`), annulation du démarrage comprise. La version stable `1.2.9` est la même application, au numéro près. **Reste, sans bloquer la publication** : le rappel de pesée, à vérifier en conditions réelles le **dimanche 27 décembre 2026** (partie D).

**Ce parcours suffit.** Il regroupe les validations encore ouvertes ; les sections suivantes sont l'historique détaillé. À faire dans l'**aperçu** sur l'iPhone, avec des **données fictives**. Votre vraie application n'est pas touchée. Idéalement du **mercredi au dimanche** (dans la démo, les séances de lundi et mardi sont alors réalisées et celle de jeudi reste à faire).

**Préparation (2 min)**
- [ ] ⚙︎ : la version affichée est **1.2.9-rc.2**. Si des données fictives sont déjà là, « Supprimer » les données fictives. Puis **Charger la démo (fictive)**.
- [ ] Onglet Nutrition › **Charger un menu de démonstration (fictif)** : la démo générale ne contient pas de menu.
- [ ] Copier le contenu de `examples/exemple-ajustement-demo.json` (fictif) pour la partie C.

**A. Nutrition quotidienne, V1.2.0 et V1.2.1 (4 min)**
- [ ] Nutrition › **Menus** : la semaine s'affiche ; ouvrir un repas, puis revenir en arrière.
- [ ] Nutrition › **Journal** : cocher un repas ; il est confirmé. Le toucher de nouveau : annulé.
- [ ] Ouvrir un autre repas › autre portion (½) : le consommé suit, le prévu ne change pas.
- [ ] Saisir une valeur avec une **virgule** (par exemple 12,5) : elle est acceptée.
- [ ] Passer par les cinq onglets et revenir : rien n'est perdu.

**B. Organisation familiale, V1.2.4 (2 min)**
- [ ] Un repas non coché › Modifier la planification › **Remplacer** : pastilles lisibles sur deux colonnes, aucune icône géante ; en choisir une.
- [ ] Même chemin › **Interchanger** : les deux repas sont échangés.

**C0. Démarrage accidentel, `1.2.9-rc.2` (2 min)**
- [ ] Programme › semaine 3 › séance de **jeudi** › Commencer (« Saisir après coup » si jeudi est passé) › « Passer », puis **Quitter sans rien saisir** : la fiche est « En cours », avec « **Annuler le démarrage** » et « Reprendre ».
- [ ] Annuler le démarrage › « Annuler » : rien ne change. Recommencer et confirmer : la séance retrouve son état d'avant.
- [ ] Fermer complètement, rouvrir : la séance n'est plus « En cours ».

**C. Coaching, V1.2.8 (6 min)**
- [ ] Programme › semaine 3 › séance de **jeudi** › Commencer (« Saisir après coup » si jeudi est passé) › « Passer » le check-in, puis **Quitter sans rien saisir**.
- [ ] Coaching › **Importer ma programmation ajustée** › coller l'exemple › **Analyser**. **Lundi** et **mardi** sont protégées (déjà réalisées) ; **jeudi** aussi, avec « **Annuler le démarrage** ».
- [ ] Toucher « Annuler le démarrage » et confirmer : jeudi redevient modifiable, lundi et mardi restent protégées, et le bouton **Accepter** devient actif.
- [ ] **Accepter** : une version 2 est créée ; jeudi devient « Récupération active (ajustement fictif) », lundi et mardi n'ont pas changé.
- [ ] Ouvrir la nouvelle séance de jeudi, valider la série, quitter, puis coller le même exemple › Analyser : aucun « Annuler le démarrage » n'est offert, car la séance contient une saisie. Le bouton gris est normal : l'ajustement est déjà appliqué.
- [ ] Fermer complètement, rouvrir : la version 2 et la série validée sont toujours là.

**D. Pesée, V1.2.7 (2 min)**
- [ ] Wellness › Corps & Soins › Poids : noter un poids avec une virgule, fermer, rouvrir : il est là. Le supprimer.
- [ ] **Un vrai dimanche seulement** : la carte de rappel apparaît sur Aujourd'hui ; « Ignorer » la masque, même après réouverture. **À vérifier le dimanche 27 décembre 2026**, non réalisé avant. Ne pas changer la date de l'iPhone. Non bloquant.

**E. Coup d'œil général (2 min)**
- [ ] Aujourd'hui, Programme, Nutrition, Wellness, Coaching, ⚙︎ : textes lisibles, rien ne dépasse à droite, le retour ramène où l'on était.

**Résultat** : ☐ tout est conforme ☐ écart (étape + capture d'écran). *Le mode avion et la mise à jour se vérifient seulement dans l'app installée, après la publication (`PUBLICATION-GITHUB.md` § 5 quater, étape 6).*

---

# Validation manuelle — bloc « Nutrition quotidienne » (V1.2.0 + V1.2.1, `1.2.1-rc.1`)

Une seule validation pour le bloc (DEV-07) : d'abord sur l'**aperçu**, puis sur l'**iPhone** (app installée sur l'écran d'accueil). Durée : 20 à 30 minutes.

> **Avant tout, sur l'iPhone : faire une sauvegarde complète** (⚙︎ › Sauvegarde complète) et la garder dans Fichiers. Cette version migre la base en v7 ; revenir à la 1.1.5 demande de restaurer cette sauvegarde (menus et journal ne sont pas repris par la 1.1.5).

*Ancienne procédure de la V1.2.0 seule (`1.2.0-rc.1`) : historique git de ce fichier.*

## 1. Mise à jour et navigation
- [ ] ⚙︎ affiche **1.2.1-rc.1**. Programme, séances, check-ins, Readiness, entraînements supplémentaires : **tout est présent et identique**.
- [ ] 5 onglets : **Aujourd'hui · Programme · Nutrition · Wellness · Coaching**.
- [ ] Programme s'ouvre sur **Planification** ; **Historique** (séances) ; **Performances** avec les pastilles Force · Course · HYROX · Références (VO2 max, tests, compétitions).
- [ ] Wellness › Corps & Soins › **Références santé** (physio, santé ; « sensible » coché d'office). Wellness › Tendances › **Sport & Wellness**.
- [ ] Nutrition › **Composition** : historique et import CSV identiques à l'ancienne Progression. *(Retirée en `1.2.7-rc.1` : voir § 19.)*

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

---

# Validation manuelle — bloc « Nutrition intelligente » (V1.2.2 + V1.2.3, `1.2.3-rc.1`)

Même principe (DEV-07) : aperçu, puis iPhone. Durée : 20 à 30 minutes. Ce bloc s'ajoute au précédent : on peut valider les deux à la suite.

> **Avant tout, sur l'iPhone : sauvegarde complète.** Cette version migre la base en **v9** (photos de repas, bibliothèque). Une 1.2.1 ne peut plus l'ouvrir : revenir en arrière demande de restaurer la sauvegarde faite avant.

## 6. Repas sans macros et photos (V1.2.2)
- [ ] Journal › **Ajouter un repas hors menu** : un choix rapide s'ouvre (Ma bibliothèque · Repas récent · Description libre · Photo).
- [ ] **Photo** : prendre une photo du repas (appareil photo) puis une photo d'étiquette ; enregistrer **sans aucune valeur**. Le repas s'affiche « À analyser », avec le nombre de photos ; le total du jour affiche « + ? » (jamais 0).
- [ ] Ouvrir le repas : retirer une photo, ajouter des quantités approximatives, enregistrer.
- [ ] Remplacer un repas du menu par « Sandwich du café » avec une photo, sans valeurs.

## 7. Échange avec le coach IA (V1.2.2)
- [ ] Journal › carte **Analyses des repas** : les repas en attente sont listés et cochés. **Préparer la demande**, puis **Copier** (ou Télécharger) et **Partager les photos** (feuille de partage iOS) : les photos portent le nom cité dans la demande ; le JSON ne contient aucune image.
- [ ] Les repas passent « En attente de résultat ».
- [ ] Coller la réponse du coach (`hybrid2027.foodAnalysisResult`) : aperçu ligne par ligne, rien n'est modifié avant **Appliquer** ; ensuite, valeurs « Estimation du coach IA », hypothèses et incertitude visibles dans la fiche du repas.
- [ ] Réimporter la même réponse : « Déjà appliqué », rien ne change.
- [ ] Modifier un repas déjà envoyé, puis importer une réponse pour l'ancienne version : ligne « Obsolète », décochée.
- [ ] Un repas « À préciser » affiche les questions du coach ; écrire une précision et préparer une nouvelle demande.
- [ ] Noms longs : affichés sur deux lignes (Journal, Menus, Analyses), jamais coupés en une ligne.

## 8. Bibliothèque personnelle (V1.2.3)
- [ ] Nutrition › icône **livre** (en-tête) : la bibliothèque s'ouvre ; le Journal reste l'écran par défaut de l'onglet.
- [ ] **Nouvelle entrée** : un aliment (100 g, deux portions usuelles, valeurs de l'étiquette) ; puis une **recette** (portions préparées, ingrédients, congélation).
- [ ] Journal › Ajouter un repas › **Ma bibliothèque** : choisir l'aliment, une portion usuelle ; les valeurs notées correspondent à la portion.
- [ ] **Repas récent** : reprendre un repas d'un autre jour.
- [ ] Importer `examples/exemple-bibliotheque.json` (icône d'import de la bibliothèque) : aperçu (nouvelles, doublon probable), import ; le « Déjeuner habituel » calcule ses valeurs à partir de ses composants.
- [ ] Recherche (« chili », une marque), favoris (étoile), filtres par type.
- [ ] Modifier une entrée déjà utilisée : les repas passés ne changent pas. **Archiver** : l'entrée disparaît des recherches, reste dans « Archivés ».
- [ ] Un repas analysé propose **Enregistrer dans ma bibliothèque** (jamais automatiquement) ; Menus › une recette › **Ajouter à ma bibliothèque**.

## 9. Données du bloc
- [ ] Sauvegarde complète puis restauration : photos, bibliothèque, journal identiques. **Sauvegarde sans photos** : fichier plus léger, repas conservés, photos signalées comme absentes.
- [ ] Fermer et rouvrir ; Mode Avion : tout fonctionne. Training et Wellness inchangés.
- [ ] Le dimanche, la carte « Bilan hebdomadaire prêt » d'Aujourd'hui a une petite icône et ne recouvre plus les onglets.

## 10. Correctif `1.2.3-rc.2` : enregistrements (BUG-NUT-001) et accès aux analyses (GAP-NUT-001)
Dans l'aperçu, puis dans l'app installée. À chaque étape : un message de confirmation, **aucun** message « connection is closing ».
- [ ] Nutrition : ajouter un repas par **Photo** (prendre la photo avec l'appareil), puis un repas par **Description** ; confirmer un repas prévu ; changer une portion ; créer un aliment et une recette dans la bibliothèque.
- [ ] Quitter l'app 1 minute (autre app, écran verrouillé), revenir, puis enregistrer encore un repas : ça fonctionne sans recharger.
- [ ] Wellness : check-in du matin ; Corps & Soins › Soins & Réhab › Consultation. Programme ou Aujourd'hui : ajouter un entraînement. Nutrition › Composition › Saisie d'une mesure.
- [ ] **Fermer complètement l'app** (ou recharger l'aperçu), la rouvrir : tout ce qui a été confirmé est encore là.
- [ ] Journal › carte **« Analyses des repas avec mon coach IA »** (visible même sans repas en attente) : les repas photo et description y sont ; Préparer la demande › Copier. Coaching › bilan de la semaine › la case « Nutrition » est cochée ; Copier le JSON.
- [ ] Si un message « Enregistrement impossible » apparaît : la fenêtre reste ouverte avec ce qui a été saisi ; toucher de nouveau « Enregistrer ». Noter quand c'est arrivé.

## 11. Validation fonctionnelle Nutrition (`1.2.3-rc.3`, après la V1.1.6), environ 15 minutes
Dans l'aperçu Nutrition. Faire d'abord **⚙︎ › Sauvegarde complète** si l'aperçu contient des données à garder. À chaque étape : un message de confirmation, **aucun** « connection is closing ».
- [ ] Journal : **confirmer** un repas planifié ; **changer la portion** d'un autre (½).
- [ ] **+ Ajouter** un repas hors menu : par **Description** (sans aucune valeur), puis par **Photo**, puis depuis **Ma bibliothèque**.
- [ ] Bibliothèque (icône livre) : **créer** un aliment, puis le **modifier** ; créer une recette.
- [ ] Nutrition › Composition › **Saisie d'une mesure**.
- [ ] Nutrition › icône d'import : **importer un menu JSON** (`examples/exemple-menu-7-jours.json` ou un menu du coach).
- [ ] Journal › « Analyses des repas avec mon coach IA » : cocher les repas décrits ou photographiés › Préparer la demande › **Copier** ; coller la réponse du coach (`foodAnalysisResult`) › Appliquer : les valeurs apparaissent sans aucun calcul.
- [ ] Quitter l'app 1 minute, revenir, enregistrer encore un repas. Puis **fermer complètement** l'app (ou recharger l'aperçu) et la rouvrir : tout est là.
- [ ] Sans programme d'entraînement (aperçu vierge, ou après « Effacer toutes les données » **seulement avec une sauvegarde**) : import du menu, bibliothèque et analyses restent accessibles depuis Nutrition. Le journal de la semaine ne s'exporte pas sans programme (P-NI-22, à décider).

## 12. Bilan hebdomadaire 1.9 (`1.2.3-rc.4`), environ 10 minutes
Dans l'aperçu consolidé. Faire d'abord une sauvegarde si l'aperçu contient des données à garder.
- [ ] **Sans programme** (aperçu vierge) : Coaching affiche « Semaine du … » (lundi → dimanche) et « Ma semaine » (entraînements, jours Wellness, repas notés), puis « Exporter mon bilan ». Copier le rapport : il dit « aucun programme actif » et ne parle d'aucune adhérence.
- [ ] Ajouter un entraînement libre (Aujourd'hui › Ajouter), un check-in Wellness et un repas décrit : ils apparaissent dans « Ma semaine » et dans le rapport.
- [ ] Nutrition › Journal › « **Envoyer ma semaine au coach IA** » : ouvre le bilan de Coaching.
- [ ] Flèche « Semaine précédente » : semaine sans données, bilan quand même exportable (« aucune donnée »).
- [ ] **Avec un programme** (⚙︎ › Charger la démo) : Coaching est comme avant (semaine du programme, séances, adhérence, import de la programmation ajustée) ; le rapport contient toujours la Nutrition et le Wellness.
- [ ] Coller le JSON dans ChatGPT : il reconnaît le bilan sans programme et ne propose pas d'ajustement de programme.

## 21. Programmation ajustée (`1.2.8-rc.3`, BUG-ADJUST-001), environ 5 minutes
> **Validé par l'utilisatrice le 2026-12-23** : importation et application sur son iPhone, protection des séances enregistrées, AJ-01 à AJ-05. **Non validé manuellement** : « Annuler le démarrage » ; couvert par les tests automatisés et à revérifier en V1.2.9, avec la persistance après réouverture.

Dans l'aperçu, avec la démo. Reprenez la réponse de ChatGPT qui était bloquée.
- [ ] **Coaching › Importer ma programmation ajustée** : collez la réponse. Si le bouton est gris, le message au-dessus nomme la cause et la séance de jeudi apparaît dans « Séances protégées ». **Notez l'état affiché** (« commencée, sans aucune saisie » ou « marquée sautée ») : il confirme la cause.
- [ ] Si « Annuler le démarrage » est offert : touchez-le et confirmez. Le bouton « Accepter et créer la version 2 » devient actif.
- [ ] Acceptez : la version 2 est créée. Fermez et rouvrez : jeudi est la récupération active de 30 min, lundi et mardi n'ont pas changé.
- [ ] Importez de nouveau la même réponse : « identique à la version actuelle ».
- [ ] Choix AJ-01 à AJ-05 relus (`DECISIONS-FONCTIONNELLES.md` § 3 duodecies).

## 20. Bilan consolidé (`1.2.8-rc.2`), environ 8 minutes
> **IN-01 à IN-12 approuvés par l'utilisatrice le 2026-12-23**, V1.2.8 clôturée.

Dans l'aperçu, avec la démo (⚙︎ › Charger la démo) : l'aperçu ne partage pas les données de votre app.
- [ ] **Nutrition › Journal** : confirmez tous les repas d'une journée passée, puis un seul repas d'une autre. Ajoutez de l'eau à l'une des deux.
- [ ] **Coaching** : un seul bouton pour exporter, un pour la programmation, un pour le menu. Rien de nouveau à remplir.
- [ ] **Exporter mon bilan › Copier le rapport**, puis collez-le dans ChatGPT. Le tableau « Données croisées par jour » montre la première journée « complet », l'autre « partiel » avec « ≥ », et les jours sans saisie avec « — ».
- [ ] Colonne « Type de jour » : « entraînement », « repos prévu » (jours sans séance au programme) et « indéterminé » (avant le début du programme, séance prévue sans saisie, aujourd'hui). Sous le tableau, les journées indéterminées sont comptées et exclues.
- [ ] La réponse de ChatGPT relie entraînement, récupération et nutrition, signale les données insuffisantes, ne présente pas une association comme une cause et ne parle pas de perte de poids.
- [ ] Demandez-lui un ajustement du programme **et** un menu : il donne deux blocs JSON.
- [ ] Collez le menu dans « Importer ma programmation ajustée » : l'app refuse et indique le bon bouton.
- [ ] Importez chaque bloc au bon endroit : aperçu d'abord, rien ne change avant votre confirmation.
- [ ] Exportez de nouveau : les changements du programme et leurs raisons figurent dans « Modifications déjà effectuées ».
- [ ] Décochez Nutrition dans l'export : repas et apports disparaissent du tableau.
- [ ] Choix IN-01 à IN-12 relus, dont IN-06 ajusté (`DECISIONS-FONCTIONNELLES.md` § 3 undecies).

## 19. Suivi corporel simplifié (`1.2.7-rc.1`), environ 8 minutes
> **Validé par l'utilisatrice le 2026-12-23.** Reste seulement, sans bloquer la suite : la carte du dimanche sur un vrai iPhone.

Dans l'aperçu, avec des **valeurs fictives** : l'aperçu ne partage pas les données de votre app. La carte du dimanche ne se voit qu'un **dimanche** ; les autres points se vérifient n'importe quel jour.
- [ ] **Nutrition** : deux pastilles seulement, Journal et Menus.
- [ ] **Wellness › Corps & Soins › Poids** : « Ajouter une pesée », saisissez un poids en livres (essayez la virgule du clavier). Il apparaît tel quel dans la liste.
- [ ] « Ajouter une pesée » › **Dimanche dernier** : la pesée se range à sa date.
- [ ] Ajoutez une pesée à une date déjà utilisée : l'app l'annonce et propose « Remplacer ». Fermez sans remplacer : rien ne change.
- [ ] Crayon : corrigez un poids, puis une date. Corbeille : une confirmation est demandée.
- [ ] **Données historiques** : ⚙︎ › Charger la démo pour y voir de vieilles mesures fictives ; importez un CSV de balance si vous le souhaitez. Vos pesées ne changent pas.
- [ ] **Coaching › Exporter mon bilan** : « Poids hebdomadaire » est décoché. Cochez-le : l'aperçu Markdown montre les dates et les poids. Quittez l'écran et revenez : il est de nouveau décoché.
- [ ] **Un dimanche**, dans Aujourd'hui : carte « Pesée hebdomadaire ». « Ignorer », puis « Annuler », puis « Ignorer » ; fermez et rouvrez : elle ne revient pas. Rien le lundi. Retour le dimanche suivant.
- [ ] Rien d'insistant ni de culpabilisant ; textes et boutons lisibles sur votre iPhone.
- [ ] Le reste comme avant : check-ins, Readiness, séance, Journal, eau et suppléments.
- [ ] Choix SC-01 à SC-11 relus (`DECISIONS-FONCTIONNELLES.md` § 3 decies).

## 18. Hydratation et suppléments (`1.2.6-rc.2`), environ 10 minutes
Dans l'aperçu, avec des données fictives. L'aperçu ne sert pas de sauvegarde.
- [ ] Aujourd'hui : le plan de match et les check-ins sont à leur place ; la carte Hydratation affiche « Non renseigné ».
- [ ] Touchez 250, 500, puis 750 ml : le total suit aussitôt. « Annuler » retire le dernier ajout.
- [ ] Touchez le total : corrigez une saisie, supprimez-en une, ajoutez une quantité libre.
- [ ] Nutrition › Journal : même total en bas de l'écran ; reculez d'un jour et ajoutez de l'eau à cette journée.
- [ ] ⚙︎ › Hydratation : changez les trois quantités ; elles changent aux deux endroits.
- [ ] ⚙︎ › Suppléments : créez deux suppléments, changez leur ordre. Cochez-en un dans Aujourd'hui, puis touchez-le de nouveau pour annuler.
- [ ] Cochez un supplément, changez sa quantité dans ⚙︎ : la prise déjà cochée garde l'ancienne quantité. Archivez-le : il reste visible aujourd'hui, mais plus les jours où il n'a pas été pris.
- [ ] Fermez complètement l'app, rouvrez : tout est là. Le lendemain, le compteur repart à « Non renseigné ».
- [ ] Coaching › exporter mon bilan : options Hydratation et Suppléments ; décochez-en une, elle disparaît du bilan.
- [ ] Séances, Wellness, menus et « J'ai faim » : comme avant.
- [x] P-HS-1 à P-HS-6 et HS-04 à HS-12 : **approuvés le 2026-12-23** (`DECISIONS-FONCTIONNELLES.md` § 3 nonies).

## 17. Importations (`1.2.5-rc.2`, BUG-IMPORT-001), environ 10 minutes

> Dans l'**aperçu** seulement, avec des données de test. L'essai de restauration remplace les données présentes.

- [ ] Importer un menu depuis Fichiers : l'aperçu s'affiche à chaque essai. Recommencer cinq fois de suite, sans confirmer.
- [ ] Ouvrir le sélecteur de fichiers, puis annuler : rien ne change.
- [ ] Choisir un fichier qui n'est pas un menu (une photo renommée ou un autre JSON) : refus expliqué, l'aperçu précédent disparaît.
- [ ] Choisir ensuite le bon fichier : l'aperçu revient. Confirmer, fermer, rouvrir : le menu est là.
- [ ] Si un message « Impossible de lire… » apparaît avec un fichier normal : noter l'emplacement du fichier (iCloud, sur l'iPhone, autre app) et l'heure.
- [ ] Mêmes essais avec un programme, un ajustement, la bibliothèque, une réponse d'analyse et une sauvegarde.

## 16. « J'ai faim » (`1.2.5-rc.1` et suivantes), environ 10 minutes

> **Validée sur iPhone par l’utilisatrice le 2026-12-22** (`1.2.5-rc.2`), confirmation globale. Liste conservée pour référence.

- [ ] Aujourd'hui : la pastille « J'ai faim » est lisible et le plan de match reste facile à lire.
- [ ] **JF-10** : depuis Aujourd'hui, trouvez votre journal alimentaire sans aide. La carte Nutrition (« 1/4 repas confirmé › ») l'ouvre en un toucher. Est-ce évident, ou faut-il y écrire « Journal » ?
- [ ] Nutrition › Journal : la même pastille ouvre la même feuille ; elle est absente des autres jours.
- [ ] Les suggestions (trois au plus) conviennent au moment de la journée ; le temps n'est affiché que s'il est connu.
- [ ] Avec un menu actif : le prochain repas prévu est affiché.
- [ ] « Voir d'autres suggestions » et la recherche donnent accès au reste de la bibliothèque.
- [ ] Ouvrir une suggestion, puis fermer : rien n'est ajouté au Journal.
- [ ] Ajuster la portion et confirmer : une seule consommation, avec la bonne portion.
- [ ] Choisir un repas prévu et le confirmer : il est confirmé une seule fois et le menu ne change pas.
- [ ] En mode avion (application installée seulement, pas l'aperçu) : les suggestions fonctionnent.
- [ ] Choix JF-01 à JF-12 relus (`DECISIONS-FONCTIONNELLES.md` § 3 septies).

## 15. Validation visuelle finale de la V1.2.4 (`1.2.4-rc.3`), environ 3 minutes
- [ ] Nutrition › Menus › un repas à venir › Modifier la planification › **Remplacer** : pastilles sur deux colonnes, noms lisibles, portions et kcal, aucune grande icône ; toucher une pastille n'importe où remplace le repas.
- [ ] Même chemin › **Interchanger** : chaque pastille montre le repas, sa date, son moment et ses kcal ; en toucher une échange les deux repas.
- [ ] Recettes › une recette déjà dans votre bibliothèque : « Déjà dans ma bibliothèque » avec une petite coche et « Voir ».

## 14. Stabilisation de la V1.2.4 (`1.2.4-rc.2`), environ 15 minutes
Retour de validation du 2026-12-21. **Faites d'abord une sauvegarde complète** (⚙︎ › Sauvegarde complète). Les étapes A et B se font de préférence dans l'**app installée** et dans **Safari** sur l'iPhone ; l'aperçu Claude ne garantit pas la conservation des données (voir DECISIONS, analyse BUG-OF-002).

**A. PDF de l'épicerie (BUG-OF-001)**
- [ ] Nutrition › Menus › Épicerie › « PDF » : la feuille de partage s'ouvre avec un fichier « epicerie-….pdf » ; « Enregistrer dans Fichiers », puis ouvrez-le depuis Fichiers : rayons, quantités, cases cochées et accents lisibles.
- [ ] Depuis la même feuille : « Imprimer » ou AirDrop/Mail fonctionnent ; « Annuler » ne fait rien d'autre.
- [ ] Dans l'aperçu Claude : « PDF » demande la confirmation d'enregistrement du fichier (ou ne fait rien si l'aperçu ne le permet pas) ; « Copier » fonctionne toujours. Le lien « Imprimer avec le navigateur » n'y apparaît pas.

**B. Menu après fermeture complète (BUG-OF-002)**
- [ ] Chargez le menu de démonstration (ou importez votre menu), fermez complètement l'app (balayer vers le haut), rouvrez : Menu et Journal du jour montrent tous les repas.
- [ ] Réimportez le même fichier de menu : « déjà importé à l'identique », aucun deuxième menu.
- [ ] Si un bandeau « … repas sont introuvables sur cet appareil » apparaît : « Rétablir les repas » les fait revenir ; vos repas modifiés et votre journal restent tels quels. Notez dans quel environnement c'est arrivé (aperçu, Safari, app installée).

**C. Bibliothèque personnelle (OF-16)**
- [ ] Nutrition › bibliothèque › Importer › votre fichier complet : toutes les entrées en une seule opération ; elles apparaissent dans la bibliothèque et dans Menus › Recettes.
- [ ] Réimportez le même fichier : toutes les lignes « inchangées », rien n'est ajouté.
- [ ] Une recette du menu qui existe dans votre bibliothèque (même nom) : la fiche affiche « Déjà dans ma bibliothèque » et « Voir ». Une autre : « Ajouter à ma bibliothèque », puis l'état change ; aucun doublon dans la bibliothèque.
- [ ] Planifiez une recette de votre bibliothèque dans le menu ; elle apparaît dans la liste d'épicerie.

## 13. Organisation familiale (`1.2.4-rc.1`), environ 15 minutes
Dans l'aperçu (⚙︎ › Charger la démo, puis Nutrition › Menus, ou votre propre menu importé).
- [ ] Nutrition s'ouvre sur le **Journal** ; Menus affiche les pastilles **Menu · Recettes · Épicerie**.
- [ ] Menu › un souper familial : « Préparation familiale » montre portions préparées, servies et réservées ; changez-les : « Valeurs prévues pour ma portion » ne bouge pas.
- [ ] Un dîner « Restants » : il indique le repas d'origine ; « Préparer plutôt ce repas », puis « Utiliser des restants » pour revenir.
- [ ] Réservez 0 portion sur un souper dont les restants sont prévus : un avertissement apparaît, rien n'est bloqué.
- [ ] Recettes › une recette : − / + recalculent les ingrédients ; « par portion » ne change pas, « recette complète » oui ; conservation et congélation affichées.
- [ ] Remplacer un repas futur par une autre recette ; un repas déjà confirmé ne peut pas être remplacé.
- [ ] Épicerie › « Créer la liste » : rayons, quantités lisibles, rien en double pour les restants ; cochez 3 articles, fermez et rouvrez l'app : ils restent cochés.
- [ ] Modifiez une portion dans le menu : la liste signale qu'elle est peut-être désuète ; « Actualiser » garde cochés les articles inchangés.
- [ ] « Imprimer · PDF » sur l'iPhone (dans l'app installée et dans Safari) : la feuille d'impression ne montre que la liste. Si l'impression ne s'ouvre pas, « Copier » fonctionne. *(Dans l'aperçu Claude, l'impression peut être bloquée.)* *Remplacé en `1.2.4-rc.2` : voir § 14.*
- [ ] Avec **votre propre bibliothèque** (import depuis Nutrition › bibliothèque › importer) : l'import prend quelques secondes au plus ; Recettes › recherche « poulet », puis catégorie « Souper » ; planifiez une recette qui en utilise une autre : l’épicerie liste les ingrédients de la sous-recette, jamais « N portions ».
- [ ] Journal, Wellness, entraînement : comme avant.

