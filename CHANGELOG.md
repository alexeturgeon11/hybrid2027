# Journal des versions

## 1.2.12 — Version stable : copier l'épicerie pour Walmart
**Validée par l'utilisatrice le 2026-12-25** (`1.2.12-rc.2`, copie en parties essayée dans l'app Walmart). **Publiée le 2026-12-25 (`main`, commit `0b76017`, étiquette `v1.2.12`)**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde complète confirmée.
- Application **identique à la `1.2.12-rc.2` validée** : seuls le numéro de version et l'identifiant de build changent.
- Par rapport à la 1.2.11 : bouton « Copier pour Walmart » (WAL-01), en parties de 15 aliments (WAL-02). Base v11, sauvegarde 1.6 et contrats JSON inchangés.

## 1.2.12-rc.2 — Copie pour Walmart en parties de 15
Essai de l'utilisatrice du 2026-12-25 : Walmart ne propose que les **15 premiers** aliments collés et ignore les autres sans avertir (WAL-02). **Candidate, non publiée.**
- La liste est divisée en parties de 15 aliments au plus : « Copier pour Walmart · 1 de 4 », puis 2 de 4… Une liste de 15 aliments ou moins garde un seul bouton.
- La progression est retenue sur l'appareil, même si l'iPhone recharge l'app pendant le passage dans Walmart. Cocher un aliment entre deux parties n'en fait perdre aucun autre.
- « Recopier la partie… », « Reprendre au début » et « Recommencer la copie Walmart ».
- Aucun changement de données, de contrat JSON, de base (v11) ni de sauvegarde (1.6).

## 1.2.12-rc.1 — Copier l'épicerie pour Walmart
Demande de l'utilisatrice du 2026-12-24 (WAL-01). **Candidate, non publiée.**
- **Nutrition › Menus › Épicerie** : bouton **« Copier pour Walmart »**. Il copie seulement les aliments **non cochés**, **sans quantités**, séparés par des virgules, pour les coller dans « Add grocery items fast » du panier Walmart.
- « Copier », « PDF » et l'impression ne changent pas.
- Aucun changement de données, de contrat JSON, de base (v11) ni de sauvegarde (1.6). L'app n'envoie rien : c'est un copier-coller.

## 1.2.11 — Version stable : Meal Prep et organisation familiale
**Validée par l'utilisatrice sur iPhone le 2026-12-24** (`1.2.11-rc.1`, fonctionnel et visuel). **Publiée le 2026-12-24 (`main`, commit `ad97295`, étiquette `v1.2.11`)**, avec l'autorisation explicite de l'utilisatrice et sa sauvegarde complète confirmée.
- Application **identique à la `1.2.11-rc.1` validée** : seuls le numéro de version et l'identifiant de build changent. Aucune fonctionnalité ajoutée.
- Par rapport à la 1.2.10 : base v10 → **v11**, sauvegarde 1.5 → **1.6**, menu `nutritionPlan` 1.0 → **1.1**. Anciens menus et anciennes sauvegardes toujours acceptés. Retour arrière : `docs/PUBLICATION-GITHUB.md` § 5 sexies.

## 1.2.11-rc.1 — Meal Prep et organisation familiale
Mandat du 2026-12-24 (MP-01 à MP-04, MP-A1 à MP-A6). Candidate, validée sur iPhone le 2026-12-24.
- **Nutrition › Menus › Planification** (nouvelle pastille) : préparations de la semaine par journée et par bloc, avec durée, quantité, repas concernés, recette et conservation si le menu la fournit.
- Cocher, annuler, déplacer une préparation ou un bloc, changer une quantité, retirer, rétablir, ajouter à la main (même sans menu).
- **Aujourd'hui** : carte « Préparations culinaires », seulement s'il y en a ce jour-là. Une préparation non cochée reste à sa date, sans alerte ni report automatique.
- **Menu modifié** : les préparations touchées sont étiquetées « À vérifier ». Rien ne change sans votre choix ; les préparations terminées ne bougent jamais.
- **Contrat** `hybrid2027.nutritionPlan` **1.1** : section facultative `mealPrep`. Les menus 1.0 s'importent comme avant. Nouvel exemple `examples/exemple-menu-meal-prep.json`, aussi utilisé par la démo.
- **Données** : base v10 → **v11** (famille `mealPreps`, simple ajout), sauvegarde 1.5 → **1.6** (1.0 à 1.5 acceptées).
- Aucun effet sur l'épicerie, les macros, le journal, le bilan, l'adhérence ou la Readiness.
- Limite : une préparation ajoutée à la main n'ajoute rien à l'épicerie (AF-05).

## 1.2.10 — Version stable : correctif d'affichage BUG-UI-002
**Validée par l'utilisatrice sur iPhone le 2026-12-24** (`1.2.10-rc.1`). **Publiée le 2026-12-24 (`main`, commit `554f4f4`, étiquette `v1.2.10`), avec son autorisation explicite.**
- Application **identique à la `1.2.10-rc.1` validée** : seuls le numéro de version et l'identifiant de build changent.
- Aucun changement de données, de contrat JSON, de base (v10) ni de sauvegarde (1.5) par rapport à la 1.2.9.

## 1.2.10-rc.1 — Textes longs du programme : fin du débordement et du dézoom (BUG-UI-002)
Signalé par l'utilisatrice en production le 2026-12-24 (sous le nom BUG-UI-001, déjà attribué à un défaut de la V1.2.4). **Candidate, non publiée.** Correctif visuel seulement : aucun changement de données, de contrat JSON, de base (v10) ni de sauvegarde (1.5).
- **Programme › Planification** : les objectifs longs reviennent à la ligne dans leur pastille, en entier. La page garde la largeur de l'écran et n'est plus dézoomée. Les objectifs courts ne changent pas.
- **Cause** : toutes les pastilles interdisaient le retour à la ligne. Celles qui affichent un texte libre ont maintenant leur propre style ; les statuts courts restent sur une ligne.
- **Composants similaires corrigés** : profil de journée du menu (Nutrition), pastille « restriction active » (Aujourd'hui, 3 px à 320 px), onglets de Programme (320 px avec une police large).
- Nouveau test `e2e-affichage.mjs` : 7 largeurs de 320 à 430 px, Chromium et WebKit.

## 1.2.9 — Version stable Nutrition et coaching intégré (V1.2)
**Publiée le 2026-12-23 (`main`, commit `4532540`, étiquette `v1.2.9`), avec l'autorisation explicite de l'utilisatrice.** Validée fonctionnellement par l'utilisatrice sur iPhone le 2026-12-23 (`1.2.9-rc.2`).
- Application **identique à la `1.2.9-rc.2` validée** : seuls le numéro de version et l'identifiant de build changent.
- Par rapport à la 1.1.7 en production : menus et recettes, journal alimentaire, échanges d'analyse avec le coach IA, bibliothèque personnelle, organisation familiale, « J'ai faim », hydratation et suppléments, pesée hebdomadaire facultative, bilan consolidé 1.12 et ajustements fiabilisés. Détail dans les entrées 1.2.x ci-dessous.
- Base v5 → **v10** (aucune donnée réécrite), sauvegarde 1.0 → **1.5** (1.0 à 1.4 toujours acceptées), bilan 1.6 → **1.12**. Programme et ajustement restent en 1.0.
- `package-lock.json` : numéro de version aligné (il indiquait encore `1.1.5-rc.4`), sans changement de dépendance.
- Vérification prévue en conditions réelles, non bloquante : rappel de pesée le dimanche 27 décembre 2026.

## 1.2.9-rc.2 — Annuler un démarrage accidentel depuis la fiche de la séance (V1.2.9)
Demande de l'utilisatrice pendant la validation sur iPhone, le 2026-12-23. **Candidate, non publiée.** Aucun changement de format, de base (v10) ni de sauvegarde (1.5).
- **Fiche d'une séance « En cours » sans aucune saisie** : action secondaire « Annuler le démarrage », avec confirmation. « Reprendre » reste l'action principale.
- Même règle que dans l'import d'un ajustement (AJ-02), qui garde aussi son bouton. Dès qu'une saisie existe, l'action n'est pas offerte.
- La séance retrouve son état d'avant : aucune réalisation créée, statistiques inchangées. Si elle avait déjà été réalisée (« Refaire »), la réalisation précédente reste intacte.
- Le message « Séance enregistrée : elle est verrouillée… » ne s'affiche plus pour une séance ouverte sans saisie.
- Tests : `e2e-ajustement.mjs` A15 à A19, Chromium et WebKit.

## 1.2.9-rc.1 — Consolidation finale et préparation à la publication (V1.2.9)
Mandat du 2026-12-23. **Candidate, non publiée.** Aucune nouvelle fonctionnalité, aucun changement de format, de base (v10) ni de sauvegarde (1.5). Constats et choix CF-01 à CF-08 : `docs/DECISIONS-FONCTIONNELLES.md` § 3 terdecies.
- **Ajustement du coach** : si le coach envoie une semaine sans sa liste de séances (par exemple une note seulement), les séances de cette semaine sont conservées. Avant, l'app proposait de les retirer.
- **Menu et bibliothèque** : certains fichiers mal formés arrêtaient la lecture sans message utile. Ils sont maintenant refusés avec l'endroit de l'erreur. Une portion d'un membre du foyer non précisée est signalée.
- **Ouverture de l'app** : une page d'erreur passagère du serveur (404, 503) n'est plus enregistrée à la place de l'app ; la dernière version enregistrée s'ouvre.
- **Petits iPhone (320 px)** : les feuilles de consultation, de prescription et de restriction ne débordent plus.
- **Accessibilité** : les boutons « corbeille » sans texte ont un nom pour VoiceOver.
- **Migration** depuis la 1.1.7 réellement publiée vérifiée enregistrement par enregistrement, avec interruption, retour arrière et version de secours.
- Tests : `e2e-migration.mjs`, `test-contrats.ts` ; `e2e-ajustement.mjs` A14. Exemple fictif `examples/exemple-ajustement-demo.json` pour la validation manuelle.
- Exemples publics : le programme de 12 semaines et son ajustement sont remplacés par des exemples explicitement fictifs (CF-09). L'application elle-même ne change pas.

## 1.2.8-rc.3 — Ajustement du coach impossible à appliquer (BUG-ADJUST-001)
Signalé par l'utilisatrice sur iPhone le 2026-12-23. **Validé par l'utilisatrice le 2026-12-23, V1.2.8 clôturée ; non publié.** Cause et choix AJ-01 à AJ-05 **approuvés** : `docs/DECISIONS-FONCTIONNELLES.md` § 3 duodecies.
- **Cause** : toucher « Commencer » ou « Commencer plus tôt » enregistre aussitôt la séance, même si rien n'y est saisi. Elle était alors protégée ; l'ajustement était ignoré et le bouton restait gris, sans explication.
- **Explication au-dessus du bouton** quand il n'y a rien à appliquer, et liste des séances protégées avec leur état (réalisée, sautée, commencée).
- **« Annuler le démarrage »** : pour une séance ouverte sans aucune saisie seulement, après confirmation, elle redevient « à venir ». Une séance réalisée, sautée ou contenant la moindre saisie reste protégée.
- **Raisons du coach** : celles qui s'appliquent sont séparées de celles qui sont ignorées ou sans effet. Le bilan suivant ne présente plus comme faite une modification ignorée.
- **Semaine** : un changement de titre, de note ou de semaine allégée seulement est maintenant détecté, affiché et applicable. Si le coach omet ces champs, ils sont conservés. Changement des semaines de récupération du programme aussi détecté.
- **Texte collé** : des guillemets « “ ” » dans une phrase du coach ne rendent plus la réponse illisible.
- **Contrats** : aucun changement (ajustement 1.0, bilan 1.12). Base et sauvegarde inchangées.
- Tests : `test-ajustement.ts` (22 vérifications), `e2e-ajustement.mjs` (13).

## 1.2.8-rc.2 — Entraînement, repos prévu ou activité indéterminée (IN-06)
Revue favorable de ChatGPT le 2026-12-23, avec un ajustement demandé à IN-06. **Non publié.** Aucun écran ni saisie ajoutés.
- **Un jour sans séance enregistrée n'est plus considéré comme un repos.** Le bilan distingue l'entraînement enregistré, le **repos prévu** au programme et l'activité **indéterminée**. Seuls les deux premiers sont comparés ; les journées indéterminées sont comptées à part.
- Le repos est établi d'après le programme **tel qu'il existait ce jour-là** : un programme importé ou modifié après coup ne transforme pas le passé.
- Rapport à copier : colonne « Type de jour » ; séances et charge d'une journée indéterminée affichées « — » au lieu de 0. Consigne au coach précisée.
- **Contrat** : bilan toujours **1.12** (non publié), ajouts facultatifs `daily[].dayType` et `dayTypes.undetermined` ; les bilans de la `rc.1` restent valides. Base et sauvegarde inchangées.
- Démo : le programme fictif est daté de son premier jour, pour que ses repos prévus soient reconnus.
- Feuille de route : statuts de validation des versions précédentes vérifiés.
- Tests : `test-croise.ts` (34 vérifications), `e2e-v128.mjs` (15).

## 1.2.8-rc.1 — Intelligence nutritionnelle et coaching intégré (V1.2.8)
Mandat du 2026-12-23. Audit et choix IN-01 à IN-12, **approuvés le 2026-12-23** (`docs/DECISIONS-FONCTIONNELLES.md` § 3 undecies). **Non publié.** Aucun nouvel écran, onglet, score ni saisie.
- **Données croisées par jour** : le tableau de 28 jours du bilan réunit maintenant séances, charge, sommeil, énergie, repas notés, énergie et macronutriments consommés, eau. Chaque journée est complète, partielle, sans menu ou non renseignée ; un total partiel est présenté comme un minimum et n'entre dans aucune moyenne.
- **Rapport copié autonome** : ce tableau est aussi dans « Copier le rapport ». Avant, il n'existait que dans le fichier JSON.
- **Jours d'entraînement et de repos** : moyennes côte à côte, avec le nombre de jours ; rien n'est affiché sous 3 observations.
- **Tendances** : apports et eau ajoutés aux résumés 7 et 28 jours et à la comparaison des semaines, toujours avec leur couverture.
- **Consigne au coach** : analyse conjointe, couverture des données, association sans causalité, énergie et performance avant le poids, propositions seulement. Le menu ajusté se donne dans un bloc JSON distinct.
- **Suivi des recommandations** : le bilan rappelle les changements proposés par le coach et leurs raisons, la date d'importation du menu et la version remplacée.
- **Importations** : un menu collé dans l'import sportif (ou l'inverse) est refusé avec l'indication du bon endroit.
- **Correction** : les versions du programme créées en soirée étaient datées du lendemain dans le bilan (heure universelle au lieu de l'heure locale).
- **Contrats** : bilan **1.12**, ajouts facultatifs ; schéma 1.11 figé. Base (v10) et sauvegarde (1.5) **inchangées**, aucune migration.
- Tests : `test-croise.ts` (24 vérifications de logique), `e2e-v128.mjs` (14 vérifications d'interface).

## 1.2.7-rc.1 — Simplification du suivi corporel (V1.2.7)
Mandat du 2026-12-23 (CORP-01 à CORP-08 confirmées, P-CORP-A à P-CORP-D approuvées). Choix SC-01 à SC-11 **approuvés le 2026-12-23** (`docs/DECISIONS-FONCTIONNELLES.md` § 3 decies). **Bloc clôturé, non publié.**
- **Nutrition** : la pastille Composition est retirée ; il reste Journal et Menus.
- **Wellness › Corps & Soins › Poids** : « Poids hebdomadaire ». Saisie et affichage en livres, conservation en kilogrammes, historique simple, correction, saisie rétroactive, suppression avec confirmation. Une seule pesée par date : un doublon est annoncé avant d'être remplacé. Ni graphique, ni objectif, ni commentaire.
- **Aujourd'hui** : le dimanche seulement, carte « Pesée hebdomadaire » avec « Enregistrer mon poids » et « Ignorer ». Elle ne revient que le dimanche suivant ; ignorer ne crée aucune mesure.
- **Données historiques** (lien au bas de l'écran Poids) : toutes les anciennes mesures détaillées et leur source, plus l'import CSV. Aucune donnée supprimée. Les graphiques, les moyennes mensuelles et la saisie détaillée de la composition corporelle sont retirés.
- **Coaching** : option « Poids hebdomadaire », décochée à chaque export ; l'ancien export détaillé devient une option distincte, décochée elle aussi, et visible seulement s'il existe des données historiques. Consigne au coach ajoutée.
- **Wellness à 320 px** : les quatre onglets tiennent sur deux rangées au lieu de dépasser la marge de droite.
- **Contrats** : bilan **1.11**, section facultative `weeklyWeight` ; schéma 1.10 figé. Base (v10) et sauvegarde (1.5) **inchangées**, aucune migration.
- Tests : `test-poids.ts` (25 vérifications de logique), `e2e-v127.mjs` (23 vérifications d'interface) ; anciens parcours de composition adaptés à leur nouvel emplacement.

## 1.2.6-rc.2 — intégration de la V1.1.7 stable
Autorisée par l'utilisatrice le 2026-12-22, après la publication de la V1.1.7. **Non publiée** : publication de Nutrition toujours prévue après la V1.2.9, avec l'autorisation finale de l'utilisatrice.
- Les corrections de BUG-IMPORT-001 étaient déjà sur la branche (`1.2.5-rc.2`). **Seul changement visible** : le message « Restauration impossible » reste maintenant à l'écran, avec son détail, au lieu de disparaître après quelques secondes.
- Tests : `e2e-v117.mjs` de la production ajouté aux étapes de la branche Nutrition.
- Contrats JSON (bilan 1.10), sauvegarde (1.5), base (v10) et migrations **inchangés** depuis la `1.2.6-rc.1`.

## 1.2.6-rc.1 — Hydratation et suppléments (V1.2.6)
Mandat du 2026-12-22 (HS-01 à HS-03) ; propositions P-HS-1 à P-HS-6 et choix HS-04 à HS-12 approuvés le 2026-12-23. **Non publié.**
- **Hydratation** : carte dans Aujourd'hui et au bas du Journal. Un toucher sur 250, 500 ou 750 ml enregistre l'ajout ; quantité libre, « Annuler » du dernier ajout, correction et suppression de chaque saisie. Les trois quantités se changent dans ⚙︎.
- **Suppléments** : routine configurée une fois dans ⚙︎ (nom, quantité et unité facultatives), une case par supplément chaque jour. Ajouter, modifier, réordonner, archiver : les prises déjà confirmées ne changent jamais.
- **Journées passées** consultables et modifiables dans Nutrition › Journal. Aucune saisie = « non renseigné » ; 0 ml = zéro réellement noté ; case non cochée = prise non confirmée.
- **Enregistrement immédiat et fiable** : en cas d'échec, rien ne change à l'écran, la saisie est gardée et « Réessayer » l'enregistre sans doublon.
- **Coaching** : une ligne de résumé de la semaine ; dans le bilan, deux options cochées par défaut, à exclure séparément.
- L'app restée ouverte passe d'elle-même à la nouvelle journée (Aujourd'hui et Journal).
- Aucune cible, aucun rappel, aucun conseil de dosage, aucun score d'adhérence. Aucune routine personnelle dans le code ni dans le dépôt.
- **Contrats** : bilan **1.10** (texte : 1.10 vient après 1.9), sections facultatives `hydration` et `supplements` ; schéma 1.9 figé. Sauvegarde **1.5** ; 1.0 à 1.4 toujours acceptées, avec un avertissement si leur restauration effaçait l'eau ou les suppléments déjà notés. Base **v10** : trois stores ajoutés, aucune donnée existante modifiée.
- Tests : `test-hydratation.ts` (28 vérifications de logique), `e2e-v126.mjs` (20 vérifications d'interface).

## 1.2.5-rc.2 — fiabilité des importations (BUG-IMPORT-001)
Mandat de stabilisation du 2026-12-22. **Validée sur iPhone par l’utilisatrice le 2026-12-22, non publiée.** Analyse complète : `docs/DECISIONS-FONCTIONNELLES.md` § 3 octies.
- **Import d'un fichier illisible** : l'app ne disait rien, gardait l'aperçu du fichier précédent à l'écran et pouvait ignorer un nouveau choix du même fichier. Elle affiche maintenant un message, retire l'ancien aperçu et accepte de nouveau le fichier. Corrigé une seule fois, dans `FilePick` (programme, ajustement, menu, bibliothèque, analyses, restauration, CSV).
- **Deux fichiers choisis coup sur coup** : seul le dernier compte. Avant, une lecture lente du premier pouvait remplacer le second.
- **Restauration d'une sauvegarde abîmée** : un enregistrement refusé par la base (identifiant invalide) laissait valider une **restauration partielle** : les sections déjà traitées étaient remplacées, celle de l'enregistrement refusé était vidée, le reste gardait les anciennes données. L'écriture est maintenant annulée en entier et un message l'indique (`src/db.ts`).
- Photo de repas illisible : message en français.
- **Échec intermittent des tests WebKit** : défaut de WebKit pour Windows avec les fichiers datés d'une seconde pile ; date des fichiers de test ajustée (`scripts/_engine.mjs`), sans délai ni nouvelle tentative.
- Tests : nouvelle étape `e2e-import.mjs` (10 vérifications).
- Contrats JSON, base (v9), sauvegarde (1.4) et migrations **inchangés**.

## 1.2.5-rc.1 — « J'ai faim » (V1.2.5)
Mandat du 2026-12-21 ; choix JF-01 à JF-12. **Non publié.**
- **Pastille « J'ai faim »** dans Aujourd'hui (en-tête Nutrition) et dans Nutrition › Journal (jour courant). Les deux ouvrent la même feuille ; les cinq onglets ne changent pas.
- **Jusqu'à trois suggestions**, tirées du menu du jour et de la bibliothèque, selon l'heure locale, la catégorie, le repas prévu, les favoris et le temps de préparation connu. Le prochain repas prévu est affiché pour information ; « Voir d'autres suggestions » et la recherche donnent accès au reste. Ce sont des priorités, jamais des restrictions.
- **Rien n'est inventé ni enregistré sans confirmation** : consulter ne crée rien ; une entrée de la bibliothèque passe par l'ajout rapide (portion ajustable, instantané), un repas prévu par sa confirmation habituelle, sans doublon. Le menu n'est jamais modifié.
- Aucun seuil calorique, aucun message culpabilisant, aucune donnée de faim conservée ; calcul local et déterministe (`src/logic/hungry.ts`), hors ligne.
- Tests : `test-faim.ts` (29 vérifications de logique), `e2e-v125.mjs` (12 vérifications d'interface).
- Contrats JSON, base (v9), sauvegarde (1.4) et migrations **inchangés**.

## 1.2.4-rc.3 — finalisation de la V1.2.4 (BUG-UI-001)
Retour du 2026-12-21 : validation manuelle sur iPhone globalement concluante, une correction visuelle demandée. **Non publié.**
- **BUG-UI-001** : dans « Modifier la planification », « Remplacer » et « Interchanger » affichaient des icônes géantes qui écrasaient le texte. Les deux utilisent maintenant les **pastilles de recettes** (composant commun `RecipeTile`, aussi utilisé par Recettes) : nom, portions et kcal par portion pour le remplacement ; date, moment et kcal pour l'interchange. Toute la pastille est sélectionnable. Logique métier inchangée.
- **Même défaut trouvé et corrigé** sur la fiche d'une recette, carte « Déjà dans ma bibliothèque » (introduit en `1.2.4-rc.2`). Cause commune : une icône sans taille s'étirait à la largeur disponible ; le composant `Icon` a maintenant une taille par défaut de 20 px, que les règles existantes remplacent.
- Tests : `e2e-v124-stabilisation.mjs` passe à 10 vérifications (pastilles à 390 et 320 px ; recherche d'icônes disproportionnées sur les autres écrans et sélecteurs).
- Contrats JSON, base (v9), sauvegarde (1.4) et migrations **inchangés**.

## 1.2.4-rc.2 — stabilisation de la V1.2.4 (retour de validation manuelle)
Retour du 2026-12-21 ; choix OF-16 à OF-18. **Non publié.**
- **BUG-OF-001** : le bouton d'impression ne faisait rien sur l'iPhone (l'aperçu Claude refuse `window.print`). Nouveau bouton **« PDF »** : vrai fichier PDF écrit par l'app, sans dépendance ni réseau (`src/logic/pdf.ts`), remis par la feuille de partage iOS (Safari, app installée), en téléchargement ailleurs, ou par la capacité « téléchargements » dans l'aperçu Claude (`src/logic/fileSave.ts`). « Copier » est conservé ; l'impression du navigateur devient un lien secondaire.
- **BUG-OF-002** : repas du menu de démonstration introuvables après réouverture, menu « En cours ». Non reproduit dans l'app (menu et repas écrits dans une seule transaction, conservés après fermeture complète dans Chromium et WebKit) ; cause la plus probable : le stockage non garanti de l'aperçu Claude. Correctifs : bannière « repas introuvables » (Menu, Journal) et **« Rétablir les repas »**, non destructif (seuls les repas absents sont recréés depuis le menu original) ; un réimport identique rétablit de même au lieu de ne rien faire ; « Charger la démo pour cette semaine » quand la démo date d'une autre semaine.
- **OF-16** : fiche d'une recette du menu → « Déjà dans ma bibliothèque » (même source, identifiant ou nom), aucun doublon ; parcours d'import global de la bibliothèque personnelle confirmé (fichier personnel, hors dépôt).
- Tests : nouvelle étape `e2e-v124-stabilisation.mjs` (8 vérifications) ; **tests dépendants de la date corrigés** : `e2e-v114` n° 13 (restriction fictive couvrant le premier jour sans saisie) et `e2e-v112` n° 14 (observations attendues seulement dans la semaine du bilan). Correctifs de tests seulement, l'application n'était pas en cause.
- Contrats JSON, base (v9), sauvegarde (1.4) et migrations **inchangés**.

## 1.2.4-rc.1 — Organisation familiale (V1.2.4)
Mandat du 2026-12-21 ; choix OF-01 à OF-13. **Non publié.**
- **Nutrition › Menus : pastilles Menu · Recettes · Épicerie** (NUT-04). Le Journal reste l'écran par défaut.
- **Préparation familiale** dans la fiche d'un repas : portions préparées (rendement), servies et réservées, distinctes de ma portion ; mes valeurs ne changent jamais avec les portions de la famille.
- **Restants** : repas « restants » reliés à leur repas d'origine, utilisation modifiable, incohérences signalées sans blocage.
- **Remplacer** un repas par une recette du menu ou de ma bibliothèque ; ajouter au menu une recette de ma bibliothèque (sans copie).
- **Recettes** : ingrédients recalculés selon les portions à préparer, instructions, temps, conservation et congélation, valeurs par portion et pour la recette complète.
- **Liste d'épicerie** (NUT-05 à NUT-08) : tous les repas et collations, quantités familiales, restants comptés une fois, ingrédients consolidés (unités compatibles), regroupés par rayon, cases « déjà disponible ou acheté », liste conservée jusqu'à une actualisation manuelle (signalée désuète si le menu change ; cases conservées si la quantité ne change pas), impression ou PDF, copie en texte. Aucun inventaire permanent.
- Données : champs facultatifs `preparedServings` et `libraryRecipe` (`nutritionMeals`), `grocery` (`nutritionPlans`) ; base v9 et sauvegarde 1.4 inchangées ; **aucun contrat JSON modifié**.
- **Validation avec la bibliothèque personnelle réelle** de l'utilisatrice (fichier conservé hors dépôt) : sous-recettes développées dans la liste d'épicerie (OF-14) ; recherche et filtre par catégorie des recettes de ma bibliothèque (OF-15) ; rayons mieux reconnus (pluriels et invariables : noix, maïs, petits pois, houmous ; beurre d'arachide et nouilles aux œufs en épicerie sèche ; fromages, sauces, café) ; quantités de 2 à 20 g ou ml arrondies au gramme ; « 1 portion » au singulier.
- Documentation : principe directeur PD-01 ; décisions CORP-01 à CORP-08 (suivi corporel simplifié, V1.2.7) et analyse d'impacts ; feuille de route révisée.
- Tests : `test-famille.ts` (35 vérifications de logique), `e2e-v124.mjs` (16 vérifications d'interface, dont le passage depuis la 1.2.3-rc.4 : fixture `tests/fixtures/build-1.2.3-rc.4.zip`) ; `e2e-v120` et `e2e-v123` : les recettes s'ouvrent depuis la pastille Recettes.

## 1.2.3-rc.4 — bilan hebdomadaire 1.9, avec ou sans programme (finalisation du bloc « Nutrition intelligente »)
Décisions DEC-01 à DEC-04 du 2026-12-20 (P-NI-22, option A). **Non publié.**
- **Coaching sans programme** : bilan de la **semaine civile** (lundi → dimanche, semaines précédentes accessibles) avec entraînements libres, Wellness et Nutrition, questions de la semaine, contraintes, puis « Exporter mon bilan ». Avec un programme, Coaching ne change pas.
- **Bilan 1.9** : un seul contrat consolidé. Sans programme : `program` = null, aucune adhérence ni séance prescrite (null, listés dans `notApplicable`), jamais de programme fictif ; `modules` donne l'état de Training, Wellness et Nutrition (`data`, `noData`, `excluded`). Avec un programme : document inchangé, plus `modules`, `notApplicable` = [] et `week.basis`. Schéma 1.8 figé dans `schemas/historique/` ; bilans 1.5 à 1.8 toujours valides. Spécification : `SPECIFICATION-FORMATS.md` § 14 bis ; exemple `exemple-bilan-v1.9-sans-programme`.
- **Nutrition** : raccourci « Envoyer ma semaine au coach IA » (Journal, sous la carte des analyses), vers le bilan de Coaching.
- Données : aucune migration (base v9) ; un bilan sans programme est enregistré dans `reviews` (`calendar:<lundi>`). Sauvegarde 1.4 inchangée.
- Tests : nouvelle étape `e2e-bilan19.mjs` (9 vérifications : semaine vide, Wellness seul, entraînement spontané seul, Nutrition seule sans menu et accès depuis Nutrition, combiné, semaine sans données, programme actif, compatibilité 1.5 à 1.8, aucun envoi extérieur) ; `verify-formats` : exemple 1.9, schéma 1.8 figé ; `e2e-v122` K12 accepte 1.8 ou 1.9.

## 1.2.3-rc.3 — intégration de la V1.1.6 stable et audit des échanges nutritionnels
Mandat du 2026-12-20, après la publication de la V1.1.6. **Non publié** : publication Nutrition seulement sur autorisation explicite de l'utilisatrice.
- **Intégration de la V1.1.6** (étiquette `v1.1.6`) : le correctif de persistance était déjà identique sur la branche (`1.2.3-rc.2`) ; conflits seulement dans la documentation, les numéros de version et les tests (on garde `e2e-persistance` Nutrition, 19 vérifications, qui couvre aussi les enregistrements Training et Wellness). Aucune fonctionnalité Nutrition modifiée.
- **Audit des échanges avec le coach IA** (`NUTRITION-ARCHITECTURE.md` § 4 quinquies) : import des menus et recettes, import de la bibliothèque, export des repas à analyser, import des résultats et bilan hebdomadaire fonctionnent selon leurs contrats, sans calcul manuel des macros. **Un manque** : sans programme d'entraînement, le bilan hebdomadaire (qui porte le journal alimentaire de la semaine) n'existe pas, car le contrat `weeklyReport` exige un programme. Rien n'est développé : proposition P-NI-22 avec analyse d'impacts, à valider (`DECISIONS-FONCTIONNELLES.md` § 3 quater).
- Tests : nouvelle étape `e2e-echanges.mjs` (8 vérifications, application neuve **sans programme** : accès, import du menu et de la bibliothèque, export de la demande d'analyse, import du résultat avec valeurs totalisées automatiquement, contrats validés par les schémas, persistance, aucun envoi extérieur).
- Contrats, base (v9), sauvegarde (1.4) et migrations inchangés.

## 1.2.3-rc.2 — correctif de persistance (BUG-NUT-001) et accès aux analyses (GAP-NUT-001)
Retours de la validation sur iPhone du 2026-12-20. **Non publié.**
- **BUG-NUT-001 (bloquant)** : « Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing » à chaque enregistrement (Nutrition, Coaching…), rien n'était enregistré. Cause : la connexion IndexedDB, ouverte une seule fois au démarrage, n'était jamais rouverte après sa fermeture par le navigateur (iOS : arrière-plan, sélecteur de photos, visionneuse Claude ; autre page qui met la base à niveau). Défaut présent dans toutes les versions précédentes, y compris la production 1.1.5 ; plus visible avec la Nutrition (photos, changements d'app). Correctif dans `src/db.ts` : connexion surveillée (`close`, `versionchange`), vérifiée au retour au premier plan, rouverte à la demande ; transaction rejouée si la connexion était fermée (sans risque : elle n'avait rien écrit) ; message clair et saisie conservée en cas d'échec définitif ; erreurs d'enregistrement automatique désormais affichées. Aucune donnée supprimée, aucun contrat ni migration modifiés.
- **GAP-NUT-001** : la carte « Analyses des repas avec mon coach IA » du Journal est toujours visible (envoi des repas à analyser, import d'un résultat), même sans repas en attente (NI-21). Audit des quatre flux : `NUTRITION-ARCHITECTURE.md` § 4 quater.
- Tests : nouvelle étape `e2e-persistance.mjs` (19 vérifications : 12 types de données enregistrés après fermeture forcée de la connexion et relus après rechargement, échec puis nouvelle tentative sans doublon, arrière-plan, navigations répétées, deux pages ouvertes). Elle échoue sur la build 1.2.3-rc.1 et passe sur la 1.2.3-rc.2.

## 1.2.3-rc.1 — V1.2.3 Personal Food Library (bloc « Nutrition intelligente », incrément 2/2)
Développé selon le mandat du 2026-12-20 (DEV-07). **Non publié** ; la V1.2.4 attend la validation du bloc.
- **Bibliothèque personnelle** (Nutrition › icône livre) : aliments, produits commerciaux (marque), recettes personnelles et repas habituels. Valeurs pour une quantité de référence, portions usuelles, fibres, provenance (étiquette, estimation IA, calcul de recette, saisie manuelle), précision, date de mise à jour. Recherche (sans accents, marque), filtres, favoris, modification versionnée, **archivage sans perte**, historique.
- **Recettes** compatibles avec la V1.2.4 : même modèle que les recettes de menu, plus portion personnelle, congélation, restants, variantes ; valeurs par portion et totales. Une recette d'un menu importé s'ajoute à la bibliothèque sans doublon.
- **Repas habituels** composés d'autres entrées : valeurs calculées, inconnues si un composant l'est.
- **Ajout rapide** d'un repas hors menu : Ma bibliothèque · Repas récent · Description libre · Photo. Portions usuelles ou quantité libre ; **instantané figé** dans le journal (modifier ou archiver une entrée ne change jamais le passé).
- Repas analysé : « Enregistrer dans ma bibliothèque » **proposé** (après l'application d'une analyse et dans la fiche du repas), jamais automatique.
- **Import groupé** `hybrid2027.foodLibrary` 1.0 : validation complète (unités, quantités, références), aperçu (nouvelle, mise à jour, identique, plus ancienne, doublon probable, modifiée sur l'appareil), application en une fois. Nouveaux fichiers : `schemas/food-library.schema.json`, `examples/exemple-bibliotheque.json` (fictif).
- Données : base IndexedDB **v9** (store `foodLibrary`), migration additive ; sauvegarde **1.4** (bibliothèque comprise ; 1.0 à 1.3 acceptées). Bilan inchangé (1.8).
- Tests : `e2e-v123.mjs` (19 tests d'acceptation, dont la migration depuis la 1.2.2-rc.1 : `tests/fixtures/build-1.2.2-rc.1.zip`), 21 tests de logique ; suites précédentes adaptées à l'ajout rapide.
- Choix à valider : `DECISIONS-FONCTIONNELLES.md` § 3 quater (NI-11 à NI-20). Contrat : `SPECIFICATION-FORMATS.md` § 16.

## 1.2.2-rc.1 — V1.2.2 AI Food Exchange (bloc « Nutrition intelligente », incrément 1/2)
Mandat du 2026-12-20, développé selon DEV-07. **Non publié** (publication Nutrition reportée après les fêtes).
- **Saisie sans macros** : un repas hors menu ou remplacé s'enregistre avec une description libre, des **quantités approximatives** et des **photos** (repas ou étiquette nutritionnelle), sans aucun champ nutritionnel obligatoire ; le nom devient facultatif.
- **Photos** locales : réduites (1280 px au plus), 6 par repas au plus, supprimables, supprimées avec le repas ; suppression groupée des photos des repas déjà analysés. Jamais envoyées automatiquement.
- **Statuts d'analyse** : À analyser, En attente de résultat, Analysé, À préciser. Un repas en attente reste une consommation réelle ; ses valeurs inconnues ne sont jamais comptées comme zéro.
- **Nutrition › Journal › Analyses des repas** : demande **individuelle** (depuis la fiche d'un repas) ou **groupée** (`hybrid2027.foodAnalysisRequest` 1.0) à copier ou télécharger ; photos partagées ou téléchargées **séparément**, nommées selon leur référence ; import du **résultat** (`hybrid2027.foodAnalysisResult` 1.0) avec aperçu ligne par ligne, validation, application atomique, anti-doublon (`resultId`) et protection contre les **résultats obsolètes** (révision du repas). Questions du coach et précisions de l'utilisatrice jointes à la demande suivante.
- **Noms de repas sur deux lignes** (Journal, Menus, Analyses) au lieu d'être tronqués.
- **Bilan 1.8** : `nutrition.summary.analysis` (repas aux valeurs connues, analysés, en attente, estimés, couverture) et `meals[].analysis` ; schéma 1.7 figé dans `schemas/historique/`.
- **Correctif** (aussi présent en production) : le dimanche, l'icône de la carte « Bilan hebdomadaire prêt » d'Aujourd'hui s'affichait en très grand et recouvrait la barre d'onglets.
- Données : base IndexedDB **v8** (store `foodPhotos`), migration additive ; sauvegarde **1.3** (photos comprises, ou « sans photos » plus légère) ; les sauvegardes 1.0 à 1.2 se restaurent.
- Nouveaux fichiers : `schemas/food-analysis-request.schema.json`, `schemas/food-analysis-result.schema.json`, `examples/exemple-demande-analyse.json`, `examples/exemple-resultat-analyse.json`, `scripts/e2e-v122.mjs` (18 tests d'acceptation, Chromium et WebKit, dont la migration depuis la 1.2.1-rc.1 : `tests/fixtures/build-1.2.1-rc.1.zip`).
- Choix à valider : `DECISIONS-FONCTIONNELLES.md` § 3 quater (NI-01 à NI-10). Contrats : `SPECIFICATION-FORMATS.md` § 14 et § 15.

## 1.2.1-rc.1 — bloc « Nutrition quotidienne » (V1.2.0 + V1.2.1), version candidate
Mandat fonctionnel du 2026-12-19, développé selon DEV-07 (une validation fonctionnelle en fin de bloc). **Non publié.**
- **Nouvelle navigation** (NAV-01 à NAV-07, P-NAV-A à E) : Aujourd'hui · Programme · **Nutrition** · Wellness · Coaching. Progression n'est plus un onglet : Programme › Planification (par défaut) / Historique / Performances (Force · Course · HYROX · Références sportives) ; Nutrition › Composition (composition corporelle et import CSV, inchangés) ; Wellness › Corps & Soins › Références santé ; Wellness › Tendances › Sport & Wellness. Mêmes données, rien de supprimé.
- **Journal alimentaire** (NUT-01 à NUT-03) : Nutrition › Journal (par défaut). Confirmation en un toucher, « Tout mangé comme prévu » (sans écraser ni dupliquer), confirmation rétroactive, annulation (« Rétablir »), portion mangée, remplacement avec description libre, ajouts d'aliments ou de compléments, « Pas mangé », repas hors menu, statut « À analyser » (valeurs inconnues). Résumé consommé / prévu / objectif ; inconnu ≠ 0 ; « pas mangé » = 0 réel.
- Les consommations gardent un **instantané** du repas prévu : modifier, réimporter ou supprimer un menu ne change jamais le passé. Un repas documenté n'est plus replanifiable tant que la confirmation n'est pas annulée.
- **Menus** : liste « Tous les menus » compacte, catégories de repas sur une ligne dédiée (plus de troncature), tableau des portions (moi, foyer, restants, recette), macros compactes sur une ligne, planification regroupée dans « Modifier la planification ».
- **Aujourd'hui** : ligne Nutrition compacte (repas confirmés, consommé, prochain repas) ouvrant le journal ; le bouton bol de l'en-tête est retiré (l'onglet existe).
- **Bilan 1.7** : section facultative `nutrition` (objectifs, prévu et consommé par jour, confirmés, modifiés, remplacés, non mangés, non renseignés, hors menu, à analyser, complétude), option d'export « Nutrition » cochée par défaut. Les bilans 1.5 et 1.6 restent valides ; schéma 1.6 figé dans `schemas/historique/`.
- Données : base IndexedDB **v7** (store `nutritionLogs`), migration additive depuis la v5 (1.1.5 stable) ou la v6 ; sauvegarde **1.2** (les sauvegardes 1.0 et 1.1 se restaurent).
- Tests : `scripts/e2e-v121.mjs` (23 tests d'acceptation, Chromium et WebKit, dont migration depuis la V1.1.5 stable publiée — `tests/fixtures/build-1.1.5.zip` — et fuseau horaire), journal dans `scripts/test-nutrition.ts`, suites précédentes adaptées à la navigation.
- Choix d'implémentation à valider : `DECISIONS-FONCTIONNELLES.md` § 3 ter (NQ-01 à NQ-11). Procédure : `VALIDATION-MANUELLE-V1.2.0.md`.

## 1.2.0-rc.2 — V1.2.0 Nutrition, intégration de la V1.1.5 stable
Aucune nouvelle fonctionnalité Nutrition. La branche intègre la V1.1.5 publiée (étiquette `v1.1.5`).
- **Correctif « sauna »** (RC5) : la durée saisie dans la feuille de détails d'une activité de récupération n'est plus perdue. Les tests 5 et 12 de `e2e-v111` passent de nouveau sur cette branche.
- **Outils de test** : `scripts/_engine.mjs`, `npm run test:webkit`, attentes des messages « Démo chargée » et « Données restaurées », CI GitHub (`.github/workflows/tests.yml`).
- **Documentation** consolidée : feuille de route, décisions DEV, NUT et NAV, développement par blocs fonctionnels (DEV-07). Cette branche est la base du bloc « Nutrition quotidienne » (V1.2.0 + V1.2.1).
- Contrats et données inchangés par rapport à la 1.2.0-rc.1 : base v6, sauvegarde 1.1, `nutritionPlan` 1.0, bilan 1.6.

## 1.2.0-rc.1 — V1.2.0 Nutrition Foundation & Meal Planning (version candidate 1)
Premier module Nutrition, centré sur la **planification** : aucun journal de consommation (V1.2.1), aucune analyse de photo (V1.2.3). Training et Wellness inchangés.
*Note du 2026-12-19 : selon la feuille de route officielle (`docs/ROADMAP.md`), les photos et les échanges avec l’IA relèvent de la V1.2.2 (AI Food Exchange).*
- *Ajouté sur la branche après la livraison (2026-12-19, commits `546fcad` et `006219a`) :* les recettes du menu et « Tous les menus » s’affichent en pastilles (grille de 2), avec des icônes Repas / Collation et le temps total. Le test N7a vérifie les pastilles.
- **Import du menu de la semaine** (`hybrid2027.nutritionPlan` 1.0) : Coaching › « Importer mon menu de la semaine ». Fichier ou texte collé, vérification, aperçu (journées, repas, collations, recettes, repas familiaux, restants, données manquantes), confirmation explicite, écriture atomique. Doublon détecté, nouvelle version d'un même menu conservée dans l'historique, chevauchement résolu sans rien écraser. Menu futur importable d'avance.
- **Nutrition › Journée** : apports prévus (énergie, protéines, glucides, lipides, fibres), objectif du jour s'il est fourni par le coach, profil de journée, prochain repas, liste des repas et collations. Accès par l'icône bol d'Aujourd'hui et une ligne discrète « Nutrition prévue ».
- **Nutrition › Menu de la semaine** : 7 jours, totaux par jour, recettes, historique des menus (en cours, à venir, passés), suppression explicite d'un menu.
- **Recettes** : portions préparées, quantités, temps, ingrédients, étapes, valeurs par portion, conservation.
- **Portions** : portion personnelle (fractions ¼ ½ ¾ ⅓ ⅔ 1½…), portions des autres membres du foyer, restants ; seule la portion personnelle compte dans les apports.
- **Modifier un repas prévu** : changer la portion, déplacer à une autre date du menu, reporter au lendemain, interchanger deux repas, ajouter, retirer et rétablir. Historique des modifications ; le contenu importé reste intact.
- **Inconnu ≠ 0** : une valeur absente reste « non renseignée » et un total partiel s'affiche « + ? ».
- Affichage neutre, sans couleur de réussite ou d'échec, sans calcul de besoins.
- Données : base IndexedDB **v6** (stores `nutritionPlans`, `nutritionMeals`), migration additive depuis v5 ; sauvegarde **1.1** (les sauvegardes 1.0 se restaurent). Menu de démonstration fictif supprimé avec les autres données fictives.
- Nouveaux fichiers : `schemas/nutrition-plan.schema.json`, `examples/exemple-menu-7-jours.json`, `docs/NUTRITION-ARCHITECTURE.md`, `docs/VALIDATION-MANUELLE-V1.2.0.md`, `docs/RAPPORT-V1.2.0.md`.
- Tests : `scripts/test-nutrition.ts` (logique), `scripts/e2e-v120.mjs` (24 tests d'acceptation, dont la migration depuis la RC4 publiée), ajoutés à `npm test`.
## 1.1.7 — correctif des importations et de la restauration, version stable (publication autorisée le 2026-12-22)
Version stable = la `1.1.7-rc.1` **sans aucun changement fonctionnel**. Seuls le numéro de version (donc la constante `CACHE` du service worker) et la documentation changent.
- Aperçu `1.1.7-rc.1` validé par l'utilisatrice sur son iPhone le 2026-12-22 (`VALIDATION-MANUELLE.md` partie D). **BUG-IMPORT-001 clos.**
- Contenu : restauration annulée en entier en cas d'erreur, fichiers illisibles signalés, dernier fichier choisi retenu. Voir l'entrée `1.1.7-rc.1` ci-dessous.
- Contrats inchangés : programme 1.0, ajustement 1.0, bilan 1.6, sauvegarde 1.0. Base IndexedDB inchangée (v5).

## 1.1.7-rc.1 — correctif des importations et de la restauration (BUG-IMPORT-001)
Mandat du 2026-12-22. Branche `correctif/v1.1.7-importations`, créée à partir de `main` (1.1.6). **Non publiée** : publication seulement sur autorisation de l'utilisatrice. Aucune fonctionnalité Nutrition.
- **Défaut corrigé (perte de données possible, cas rare)** : restaurer une sauvegarde dont un enregistrement a un identifiant invalide validait une **restauration partielle**, sans message. Les sections déjà traitées étaient remplacées, celle de l'enregistrement refusé était vidée, le reste gardait les anciennes données. La transaction est maintenant annulée en entier (`src/db.ts`, toutes les écritures en profitent) et un message reste à l'écran : « Restauration impossible. Vos données actuelles sont inchangées. » On peut réessayer ou choisir une autre sauvegarde.
- **Fichier illisible** (déplacé, modifié, pas encore téléchargé) : l'app ne disait rien et gardait l'aperçu du fichier précédent, encore confirmable. Elle affiche un message, retire cet aperçu et accepte de nouveau le même fichier.
- **Deux fichiers choisis coup sur coup** : seul le dernier compte. Avant, une lecture lente du premier pouvait remplacer le second.
- Les trois corrections de lecture sont faites une seule fois, dans `FilePick` (`src/ui/kit.tsx`), utilisé par le programme, l'ajustement, la restauration et le CSV de composition.
- Tests : nouvelle étape `e2e-v117.mjs` (10 vérifications) ; dates des fichiers de test ajustées pour WebKit sous Windows (`scripts/_engine.mjs`).
- Contrats JSON (programme 1.0, ajustement 1.0, bilan 1.6, sauvegarde 1.0), base IndexedDB (v5) et migrations **inchangés**.

## 1.1.6 — correctif de persistance IndexedDB, version stable (publiée le 2026-12-20, étiquette `v1.1.6`)
Version stable = la `1.1.6-rc.1` **sans aucun changement fonctionnel**. Seuls le numéro de version (donc la constante `CACHE` du service worker) et la documentation changent.
- Aperçu `1.1.6-rc.1` validé par l'utilisatrice sur son iPhone le 2026-12-20 (`VALIDATION-MANUELLE.md` partie C) : tout fonctionne. Sauvegarde complète faite par l'utilisatrice avant la publication.
- Contenu : correctif BUG-NUT-001 (« The database connection is closing », enregistrements perdus) et icône du dimanche. Voir l'entrée `1.1.6-rc.1` ci-dessous.
- Contrats inchangés : programme 1.0, ajustement 1.0, bilan 1.6, sauvegarde 1.0. Base IndexedDB inchangée (v5).

## 1.1.6-rc.1 — correctif de persistance IndexedDB (BUG-NUT-001) et icône du dimanche
Branche `correctif/v1.1.6-persistance`, créée à partir de `main` (1.1.5). **Non publiée** : publication seulement sur autorisation de l'utilisatrice.
- **Défaut corrigé (bloquant)** : « Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing », puis plus aucun enregistrement jusqu'au rechargement. Trouvé lors de la validation iPhone de la branche Nutrition ; présent dans toutes les versions, y compris la production 1.1.5. Cause : la connexion IndexedDB, ouverte une fois au démarrage, n'était jamais rouverte après sa fermeture par le navigateur (iOS : arrière-plan, autre app ; autre page qui met la base à niveau). Correctif dans `src/db.ts` (identique à la branche Nutrition `1.2.3-rc.2`) : connexion surveillée (`close`, `versionchange`), vérifiée au retour au premier plan, rouverte à la demande ; transaction rejouée (2 fois au plus) si la connexion était fermée (sans risque : elle n'avait rien écrit) ; message clair et saisie conservée en cas d'échec définitif. `main.tsx` : les échecs d'enregistrement non interceptés (check-in automatique, mesure) sont affichés.
- **Défaut corrigé** : le dimanche, l'icône de la carte « Bilan hebdomadaire prêt » d'Aujourd'hui s'affichait en très grand et recouvrait la barre d'onglets (taille manquante, `Today.tsx`). Même correctif que la branche Nutrition `1.2.2-rc.1`.
- Aucun changement de format, de contrat, de migration ni de base (v5). Aucune donnée supprimée.
- Tests : nouvelle étape `e2e-persistance.mjs` (10 vérifications : connexion fermée avant chaque enregistrement pour le programme, un entraînement, un check-in, une consultation, une mesure ; échec puis nouvelle tentative sans doublon ; arrière-plan et navigations répétées ; deux pages ouvertes ; relecture après rechargement). Elle échoue sur la build 1.1.5 publiée et passe sur la 1.1.6-rc.1. `e2e-v112` et `e2e-v113` cliquent directement sur les onglets, car les anciennes versions qu'ils migrent gardent le défaut du dimanche.

## 1.1.5 — V1.1 Training & Wellness, version stable (publiée le 2026-12-19, étiquette `v1.1.5`)
Version stable = la RC5 (`1.1.5-rc.5`) **sans aucun changement fonctionnel**. Seuls le numéro de version (donc la constante `CACHE` du service worker) et la documentation changent.
- Aperçu RC5 validé par l’utilisatrice sur son iPhone le 2026-12-19, sans anomalie. Après publication, l’application publiée a été validée sur l’iPhone (partie B) : tout fonctionne.
- Regroupe la consolidation documentaire (feuille de route, décisions DEV, NUT et NAV, procédure de publication) et le correctif « sauna ».
- Contrats inchangés : programme 1.0, ajustement 1.0, bilan 1.6 (relit la 1.5), sauvegarde 1.0. Base IndexedDB inchangée (v5).
- Tests sur la branche d'intégration : voir `docs/RAPPORT-INTEGRATION-V1.1.5.md`.

## 1.1.5-rc.5 — V1.1 Training & Wellness, version candidate 5 (correctif « sauna »)
Correction d'un seul défaut, sur une branche indépendante de la Nutrition (décision DEV-02). Aucun changement de format, de base de données ni d'écran.
- **Défaut corrigé** (présent depuis la 1.1.1, donc aussi dans la RC4 en ligne) : dans la feuille de détails d'une activité de récupération (« ⋯ » sur une pastille, par exemple Sauna), la durée était perdue si l'on saisissait la température moins d'une demi-seconde après. Les deux enregistrements automatiques partaient de la même fiche, et le second effaçait le premier. Le bilan affichait alors une durée vide.
  - Les enregistrements d'une même occurrence passent maintenant en file, un à la fois, à partir de la version la plus récente (`updateOccurrence`, `src/logic/wellness.ts`).
  - Effet secondaire corrigé : une occurrence supprimée pendant une saisie en cours n'est plus recréée.
  - L'enregistrement en un toucher sur la pastille ne change pas.
- **Tests** : nouveau `scripts/e2e-v115-sauna.mjs` (7 tests). Il reproduit le défaut sur la RC4 (4 échecs) et passe sur la RC5. Les tests 5 et 12 de `e2e-v111` passent de nouveau.
- **WebKit** : `npm run test:webkit` lance les mêmes parcours sous WebKit (Playwright), avec un rapport séparé. Le moteur se choisit avec `scripts/_engine.mjs` (`PW_ENGINE`). WebKit ne remplace pas la validation sur un vrai iPhone. Résultat : **15/15 étapes, 204/204 vérifications**, comme sous Chromium. Les écarts du premier passage venaient tous des scripts de test : délais fixes trop courts pour Safari, qui met environ 2,7 s pour une restauration contre 0,3 s, et API propres à Chromium. Ils sont analysés dans `docs/RAPPORT-TESTS.md` § 0. Les scripts attendent maintenant les messages « Démo chargée » et « Données restaurées ».
- **Intégration continue** : `.github/workflows/tests.yml` lance le typecheck et `npm test` (Chromium) sur les branches de travail et les pull requests, jamais sur `main`. Ce workflow ne publie rien. Première exécution (commit `7453b46`) : succès.

## 1.1.5-rc.4 — V1.1 Training & Wellness, version candidate cumulative RC4 (entraînements supplémentaires)
Correction fonctionnelle intégrée à la RC3. Tout le reste est conservé : Readiness 1.1, Aujourd'hui « plan de match », décisions D01 à D04. Pas de module Nutrition.
- **Défaut corrigé** (constaté dans la version publiée 1.1.0) : impossible d'ajouter un entraînement indépendant.
  - Le contournement par « Modifier » remplaçait la séance prescrite et la laissait rangée dans sa semaine d'origine. Elle était absente de la semaine en cours dans Programme et dans son bilan, sans perte de données.
  - Détail : `docs/DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`.
- **Entraînements supplémentaires**, ajoutés depuis :
  - Aujourd'hui (« + Ajouter », y compris jour de repos et sans programme) ;
  - une semaine du Programme, ou le détail d'une séance ;
  - Progression › Séances.
- **Trois modes** :
  - saisie rapide : nom, date, type, durée réelle, RPE réel, commentaire ; les valeurs manquantes restent manquantes ;
  - séance détaillée : carnet existant, check-ins, sans chronomètre imposé ;
  - duplication : nouveaux identifiants, aucun résultat copié, original intact.
- 12 types d'activité rattachés aux catégories existantes.
- Gestion : plusieurs par jour, saisie rétroactive, modification, reprise, suppression avec confirmation ; restrictions actives visibles.
- Affichage avec l'étiquette discrète « Supplémentaire » :
  - Aujourd'hui (pastille compacte) et aperçu de la semaine (« x/y réalisées · +n suppl. ») ;
  - Programme (semaine de la date réelle) et Coaching ;
  - nouvel onglet **Progression › Séances** : historique complet et statistiques par type.
- Statistiques :
  - inclus dans la charge (durée × RPE), la Readiness, les volumes, la progression, les tendances et les analyses croisées ;
  - **exclus de l'adhérence** (numérateur et dénominateur) ;
  - aucun double comptage.
- **Bilan 1.6** (ajouts rétrocompatibles, un bilan 1.5 reste valide) :
  - `additionalSessions[]`, `summary.additional`, `summary.totals` (dont l'adhérence et la charge réelle totale), `comparison[].additional` ;
  - schéma 1.5 figé dans `schemas/historique/`.
- Éditeur de séance :
  - rappel que « Modifier » remplace la séance prescrite ;
  - confirmation si la date sort de la semaine ;
  - le panneau d'un exercice ne se referme plus pendant la saisie de son nom.
- Programme : mention « Datée hors de la semaine n ».
- Aujourd'hui : le choix des séances d'un jour ne réapparaît plus au retour sur l'écran.
- Jour de repos : note raccourcie à côté de « Commencer plus tôt ». Sur iPhone SE, les check-ins restent ainsi dans le premier écran (défaut présent depuis la RC3).
- Données : champs facultatifs de `SessionLog` uniquement. Base IndexedDB v5 inchangée, aucune migration. Migration directe 1.1.0 → RC4 testée, y compris avec une séance redatée par l'ancien contournement.
- Tests :
  - nouvelle suite `e2e-rc4.mjs` (18 tests d'acceptation, reproduction du défaut, migration directe, absence de requêtes externes) ;
  - `e2e-v11`, `e2e-v113` et `e2e-rc2` ne dépendent plus du jour de la semaine ;
  - nouveau test `e2e-rc2` T1b : premier écran d'un jour de repos ;
  - `e2e-v114` accepte le bilan 1.6 ;
  - `verify-formats` valide 1.6 et la rétrocompatibilité 1.5.

## 1.1.5-rc.3 — V1.1 Training & Wellness, version candidate finale (RC3)
Décisions D01 à D04 appliquées. Gel fonctionnel : aucune nouvelle fonctionnalité. Modèle de données, migrations, contrats programme 1.0, ajustement 1.0 et bilan 1.5 inchangés.
- **D01 — Readiness `readiness-1.1`** :
  - la référence de charge est calculée sur les jours observés depuis la première séance réalisée (D0), avec au minimum 14 jours, 4 séances calculables et 75 % de séances calculables ;
  - référence partielle de 14 à 27 jours, complète à 28 jours ;
  - avant 14 jours, la dimension est exclue et son poids redistribué ;
  - poids de la charge (10 %) et autres dimensions inchangés ;
  - les scores `readiness-1.0` conservés ne sont jamais réécrits ;
  - nouvelle suite `scripts/test-readiness.ts` (19 vérifications).
- **D02 — Jour de repos** : « Jour de repos » reste l'information principale ; dessous, la prochaine séance, sa date prévue et l'action secondaire **Commencer plus tôt**. La date prévue est conservée, la date réelle enregistrée séparément, et la programmation n'est pas déplacée. La restriction reste visible.
- **D03 — Programme à venir ou terminé** : l'aperçu affiche la semaine 1 avec « à venir, début le … », et la carte « Programme à venir ». Après la fin, la dernière semaine porte « terminée (historique) » et la carte « Programme terminé ».
- **D04** : ordre et présentation de la RC2 conservés ; compteur « x/y réalisées ».
- Publication : procédure par **branche temporaire et fusion unique** (`docs/PUBLICATION-GITHUB.md`), inventaire des fichiers par catégorie (`docs/INVENTAIRE-FICHIERS.md`), fichiers obsolètes du dépôt identifiés.
- Tests : `e2e-rc2.mjs` porté à 17 vérifications (jour de repos, commencer plus tôt, programme à venir et terminé) ; exécuteur à 13 étapes.

## 1.1.5-rc.2 — V1.1 Training & Wellness, version candidate RC2 (ergonomie de l'écran Aujourd'hui)
Aucune nouvelle fonctionnalité, aucun changement de données ni de contrat JSON (bilan 1.5 conservé). Algorithme Readiness inchangé (`readiness-1.0`).
- **Aujourd'hui** devient un plan de match orienté action.
  - Ordre : séance à faire → aperçu de la semaine → check-ins → restrictions → réhabilitation → symptômes → favoris → Readiness → signaux de vigilance.
  - **Premier écran sans défilement** (séance, Commencer, semaine, check-ins) sur iPhone SE, 13/14 et Pro Max, avec les zones de sécurité iOS.
- **Carte de séance** compacte : nom, durée, RPE cible, statut, Commencer, Détail.
  - Pastille de restriction compacte qui ouvre le détail de la séance (la restriction y reste affichée).
  - Plusieurs séances le même jour : une ligne par séance.
  - Sans séance : carte « Jour de repos » avec la prochaine séance.
- **Aperçu de la semaine** sur 7 jours : jour actuel, repos, statuts, réalisées / prévues ; un toucher ouvre la séance, ou propose un choix quand il y a plusieurs séances.
- **Check-ins** : deux cartes compactes, statut réel (non renseigné, partiel x/y, complété) et ouverture directe du formulaire.
- **Restrictions** : section compacte, seulement si une restriction est active ; « Détails › » ouvre Corps & Soins.
- **Réhabilitation** : résumé « x/y aujourd'hui ».
- **Readiness** : ligne compacte en bas (score ou « Non calculable », interprétation, confiance, Détail). Les signaux de vigilance sont dans une section distincte, sans répétition.
- Bandeau de démonstration réduit à une ligne.
- Correction : décalage vertical de la deuxième carte dans les grilles de deux ou trois colonnes (`.card + .card`).
- Tests : nouvelle suite `e2e-rc2.mjs` (14 vérifications : 3 tailles d'iPhone, zones tactiles, jour de repos, séances multiples, installation sans programme…). Les suites existantes ont été adaptées au nouvel aperçu de semaine, sans retrait d'assertion.
- Proposition documentée et **non appliquée** : `readiness-1.1` (historique de moins de 28 jours), voir `docs/READINESS-CORRECTION-1.1.md`.

## 1.1.5-rc.1 — V1.1 Training & Wellness, version candidate RC1 (consolidation)
Aucune nouvelle fonctionnalité analytique, aucun module Nutrition. Toutes les fonctions de la V1.0 à la V1.1.4 sont conservées.

**Expérience**
- **Aujourd'hui** devient le centre de contrôle quotidien :
  - restrictions actives en tête, puis séance prévue, Readiness, réhabilitation du jour, check-ins Matin / Soir (ouverture directe de la bonne partie), symptômes à suivre, favoris et aperçu de la semaine ;
  - les sections vides sont masquées.
- **Wellness** passe en 4 espaces sans défilement horizontal :
  - Aujourd'hui ; Récupération (Activités · Journal) ; Corps & Soins (Carte corporelle · Soins & Réhab) ; Tendances (Aperçu, Readiness, Indicateurs, Récupération, Symptômes, Réhab, présentés en grille) ;
  - les anciens liens internes (`care`, `history`, `insights`) sont redirigés.
- **Progression › Sport & Wellness** : les 9 analyses croisées existantes, avec le même moteur de calcul. Elles n'apparaissent plus dans Wellness.
- Readiness :
  - un score à confiance faible est signalé « peu fiable » ;
  - jusqu'à 2 signaux de vigilance (douleurs importantes) restent visibles, quel que soit le score ;
  - les pondérations sont validées, l'algorithme est inchangé (`readiness-1.0`).
- Terminologie : « Récupération » = activités volontaires ; la semaine de décharge devient « semaine allégée (deload) » ; « Signaux de vigilance » remplace « Indicateur de récupération » ; « Wellness de la semaine » dans Coaching.

**Intégrité des données**
- Prescriptions : historique daté des statuts (`statusHistory`). Une pause, une fin ou un archivage ne réécrit plus les occurrences passées.
- Cycle : aucune phase ni aucun jour estimés quand le dernier début saisi dépasse la durée habituelle + 7 jours. Une phase calculée est toujours marquée « estimée ».
- Restauration : contrôle d'intégrité.
  - Enregistrements sans identifiant écartés.
  - Doublons ramenés à la version la plus récente.
  - Références manquantes signalées et conservées.
  - Le résumé détaille tous les types de données.
- Démonstration :
  - complétée par des consultations, une réhabilitation, une restriction, le cycle et 100 jours de check-ins ;
  - n'écrase jamais un check-in personnel ; une saisie personnelle sur un jour fictif remplace la journée fictive ;
  - sa suppression couvre tous les types de données, en laissant intactes les données personnelles.
- La distance de course suit une règle unique (`review.runStats`) pour le bilan et les analyses croisées.

**Nettoyage technique**
- Supprimés :
  - `screens/Recovery.tsx` (ancien indicateur et vue de tendances en double) ;
  - la route obsolète `dailyCheckin` ;
  - le texte `LEVEL_TEXT`.
- L'onglet Croisées n'est plus dans Wellness.
- Les indicateurs secondaires de l'ancienne vue de tendances sont conservés dans Tendances › Indicateurs › « Autres indicateurs ».

**Publication et tests**
- `npm run deploy:root` (racine du dépôt = site), `.nojekyll`, icônes dans `icons/` (corrige l'absence d'icône et de mode hors ligne de la version en ligne).
- `.gitignore` exclut les sauvegardes et les bilans personnels.
- `npm test` exécute toutes les suites et produit un rapport.
- Nouvelle suite `e2e-rc1.mjs` (15 vérifications) :
  - migration depuis la version réellement publiée (1.1.0, base v1 → v5) ;
  - chemin `/hybrid2027/`, hors ligne, mise à jour, fermeture et réouverture ;
  - écran Aujourd'hui, navigation, sauvegardes invalides, démonstration isolée, pause de prescription, cycle, barre fixe, retour arrière.
- Anciennes versions archivées dans `tests/fixtures/builds.zip`.
- Bilan **1.5 figé comme contrat stable** ; exemple de bilan complet `examples/exemple-bilan-complet-v1.5.json`.
- Nouvelle documentation : modèle de données, migrations, sauvegarde et restauration, publication GitHub, rapport de tests, rapport de consolidation, validation manuelle.

## 1.1.4 — Wellness Intelligence : Readiness et Insights
- **Readiness 0-100** (`readiness-1.0`) : évolution de l'indicateur de récupération, qui reste le seul indicateur affiché. Les règles vert/jaune/rouge deviennent des signaux de vigilance.
  - 7 dimensions pondérées, chacune comptée une seule fois.
  - Références personnelles sur les 28 jours précédents (jour exclu, minimum 7 mesures).
  - Couverture des données et niveau de confiance ; score non calculable sous 40 % de couverture.
  - Facteurs favorables, points de vigilance et données manquantes ; détail de chaque dimension.
  - Restrictions affichées à part, prioritaires.
  - Documentation : `docs/READINESS.md`.
- Carte compacte sur Aujourd'hui et Wellness › Aujourd'hui ; Readiness affiché aussi dans la revue Coaching.
- **Wellness › Insights** (7 vues) :
  - Vue d'ensemble : observations descriptives, chacune avec ses données justificatives.
  - Readiness : détail, références, historique sur 28 jours, méthode.
  - Tendances sur 7, 28, 90 jours ou une période choisie, avec moyennes, nombre d'observations, référence et comparaison avec la période précédente.
  - Récupération : occurrences, jours, durées renseignées, fréquence, catégories, évolution ; filtres.
  - Symptômes : carte historique par fréquence ; épisodes actifs, nouveaux et résolus ; régions récurrentes ; intensités.
  - Réhabilitation : prévu, réalisé, partiel, non réalisé, sans saisie, au besoin ; suivi hebdomadaire des fréquences flexibles ; versions.
  - Analyses croisées (9) : superpositions temporelles et statistiques descriptives ; association de Spearman seulement à partir de 14 jours ou 8 semaines comparables ; aucune interprétation causale.
- **Historique versionné** : store IndexedDB `readiness` (base version 5). Un score d'une autre version n'est jamais réécrit.
- **Bilan 1.5** :
  - Options « Readiness, références personnelles et résumés » et « Données quotidiennes pour analyses croisées ».
  - Blocs `readiness`, `summaries`, `crossAnalysis` et `exclusionNotes`.
  - Données sources sur 28 jours, marquées observées, calculées ou estimées.
  - Exclusions appliquées aux scores, aux résumés et aux données croisées.
- Démo : 100 jours de check-ins.
- Aucune nouvelle saisie, aucune intégration externe, aucune modification de la programmation.

## 1.1.3 — Soins professionnels et réhabilitation dynamique
- Wellness › **Soins & Réhab** : trois vues — Consultations, Réhabilitation, Restrictions.
- **Consultations** : physiothérapie, chiropratique, massothérapie, ostéopathie, médecine, kinésiologie, autre (libellé libre). Seuls la date et le type sont obligatoires ; le reste (nom, motif, régions, symptômes, observations, traitements, recommandations, exercices prescrits, restrictions, prochain rendez-vous, notes) est facultatif. Filtres : professionnel, région, période.
- **Lien avec les activités de récupération** : une pastille « Physiothérapie » (ou autre soin) peut être complétée en consultation détaillée ; une consultation réalisée crée ou réutilise une seule activité liée (identifiants stables `recoveryLogId` ↔ `appointmentId`) ; une consultation future n'est jamais comptée.
- Consultation ↔ Carte corporelle : plusieurs régions (sélecteur de silhouette réutilisé, face et dos) et plusieurs épisodes actifs ou historiques associés ; aucun épisode créé, résolu ou modifié automatiquement.
- **Prescriptions de réhabilitation** indépendantes du programme : paramètres (séries, répétitions, durée, charge, repos, tempo, consignes, commentaire), dates, statuts Active / En pause / Terminée / Archivée, 7 fréquences (tous les jours, plusieurs fois par jour, jours précis, X fois par semaine avec jours proposés modifiables, jours d'entraînement, jours de repos, au besoin).
- **Versions** : une modification crée une nouvelle version applicable à partir d'une date choisie ; les réalisations passées gardent les paramètres prescrits au moment de la réalisation.
- **Réalisation** en un toucher (case), ou Réalisé / Partiel / Non réalisé avec séries, répétitions, durée, charge et commentaire facultatifs. L'absence de saisie n'est jamais « non réalisé ».
- **Intégration dynamique** : section « Réhabilitation » dans Aujourd'hui (même sans séance ou sans programme), dans le détail des séances et dans la vue hebdomadaire du programme, visuellement distincte (bordure pointillée). Rien n'est copié dans le JSON du programme ; aucune donnée de réhabilitation dans le volume, le 1RM ou les statistiques HYROX.
- **Restrictions d'entraînement** : description, origine, régions, symptômes, dates (sans fin = active jusqu'à levée), exercices et types d'activité concernés, adaptations ; actions activer, modifier, prolonger, lever, archiver, réactiver ; historique des changements. Affichées dans Aujourd'hui, le détail des séances, le carnet de séance et Soins & Réhab. Avertissement sur un exercice uniquement en cas de correspondance explicite ; le programme n'est jamais modifié.
- **Carte corporelle** : section « Symptômes à suivre » repliable (préférence mémorisée), mise à jour groupée de plusieurs symptômes actifs, zoom Haut / Bas (régions environ 2 × plus grandes), libellés Droite / Gauche déplacés hors de la silhouette.
- Activités : ajout de « Médecine », « Kinésiologie » et « Autre soin » au catalogue.
- Bilan hebdomadaire **1.4** : options « Consultations professionnelles », « Réhabilitation », « Restrictions » ; blocs `careVisits`, `rehab`, `restrictions` ; `recoveryActivities.occurrences[].careVisitId`. Exclusions appliquées aussi aux références croisées.
- Données : IndexedDB version 4 (stores `careVisits`, `rehabPrescriptions`, `rehabVersions`, `rehabCompletions`, `restrictions`). Aucune donnée existante transformée ; les anciennes sauvegardes se restaurent (nouveaux stores vides).

## 1.1.2 — Body Map et suivi musculosquelettique
- Wellness › **Carte corporelle** : silhouette SVG locale de face et de dos, 68 régions (gauche et droite anatomiques distinctes), sélection multiple conservée entre les vues, retrait par nouveau toucher, « Tout effacer », pastilles de sélection, recherche dans une liste.
- Saisie groupée (type, intensité 0–10, moment, déclencheur possible, commentaire) et individualisée par région ; seule la région est obligatoire. Lien facultatif vers une séance ou une activité de récupération du jour.
- **Épisodes et observations** : statuts actif / résolu / archivé ; récidive = nouvel épisode (jamais de fusion automatique) ; modification et suppression d'observations ; suppression d'un épisode en cascade.
- Check-in › **Symptômes à suivre** : dernière intensité et sa date, mise à jour en un toucher (une observation par jour, corrigeable), « Résolu ». Rien n'est enregistré sans action.
- Vue Épisodes : filtres par statut, type, région et période ; intensité initiale et dernière ; tendance simple.
- États de la carte (sélection / symptôme actif / historique) avec légende, couleurs neutres.
- Activités de récupération : régions choisies sur la silhouette (`regionIds`) ; l'ancien texte est conservé.
- Douleurs anciennes : conservées et listées ; conversion en épisode à la demande, avec une région proposée seulement si le texte est explicite (région et côté).
- Check-in : « Récupération musculaire » retirée du formulaire quotidien (redondante avec « Fatigue musculaire ») ; les valeurs passées restent visibles et exportées ; le check-in avant séance la conserve.
- Indicateur de récupération : prend en compte les douleurs de la carte ; les raisons citent la source et la date (jamais la région).
- Bilan hebdomadaire 1.3 : bloc `bodyMap`, option « Carte corporelle » ; exclusion sans fuite indirecte.
- Données : IndexedDB version 3 (stores `symptomEpisodes` et `symptomObservations` ajoutés) ; champs facultatifs `regionIds` (activités) et `convertedEpisodeId` (douleurs anciennes). Aucune donnée existante transformée.

## 1.1.1 — Wellness : check-ins quotidiens et activités de récupération
- L'onglet « Récupération » devient « Wellness », avec trois vues : Aujourd'hui, Récupération, Historique (navigation extensible pour Body Map, Care & Rehab, Insights ; aucune section vide).
- Check-in du matin (sommeil en heures et minutes, qualité, énergie au réveil, fatigue générale et musculaire, douleurs au réveil, motivation, HRV, FC au repos) et du soir (énergie générale, stress, charge mentale, humeur, tensions, fatigue générale, commentaire) : pastilles, sauvegarde automatique, saisie partielle, navigation par date.
- Cycle enrichi : début des menstruations, jour du cycle (estimé ou saisi), phase estimée et modifiable (présentée comme une estimation calendaire), flux, symptômes, autres symptômes.
- Catalogue de 22 activités de récupération en 8 catégories + activités personnalisées (créer, renommer, changer de catégorie, archiver sans perte d'historique ; les intégrées peuvent aussi être archivées).
- Pastilles : un toucher = une occurrence, compteur, annulation rapide, détails facultatifs (appui long ou ≡), réutilisation des derniers paramètres sur demande.
- Favoris ordonnables, affichés dans Wellness › Aujourd'hui et sur l'écran d'accueil (mêmes données, aucun doublon).
- Historique hebdomadaire : check-ins, occurrences, compte par activité, durées renseignées, filtres, modification et suppression avec annulation ; les tendances 7/30/90 j y sont déplacées.
- Bilan hebdomadaire 1.2 : options « Check-ins quotidiens » et « Activités de récupération » ; nouvelles moyennes (humeur, fatigues, douleurs au réveil) ; cycle seulement si autorisé ; notes de soins professionnels seulement avec les données médicales sensibles.
- Indicateur de récupération : prend aussi en compte les douleurs au réveil.
- Correctif : taille du chevron dans la carte Récupération de l'écran d'accueil.
- Données : IndexedDB version 2 (ajout des stores recoveryDefs et recoveryLogs, aucun store existant modifié) ; champs facultatifs ajoutés à l'entrée quotidienne ; préférences dans les réglages. Sauvegardes antérieures restaurables.

## 1.1.0 — carnet d’entraînement sans chronomètre
- Retrait du chronomètre global de séance et du minuteur de repos automatique ; aucune mesure de temps n’est nécessaire ni déclenchée.
- Cocher / décocher un exercice entier ; passer un exercice ; rangée de navigation entre exercices.
- Bouton « Terminer l’entraînement » toujours visible, confirmation non bloquante si séance partielle, ouverture directe du bilan.
- Bilan de séance : durée réelle saisie manuellement (vide = non renseignée), plaisir 1–5, localisation de la douleur, date de réalisation, bouton « Enregistrer et terminer ».
- Saisie rétroactive (« Saisir après coup ») ; « Rouvrir et corriger » conserve le statut.
- Statut « Non réalisé » pour les séances passées sans enregistrement.
- Bilan hebdomadaire : durée totale calculée uniquement sur les durées saisies, nombre de séances avec durée (`durationKnownSessions` / `finishedSessions`), plaisir moyen.
- Export `hybrid2027.weeklyReport` 1.1 : ajouts facultatifs uniquement (rétrocompatible 1.0). Formats `program` et `adjustment` inchangés (1.0).
- Données : aucune migration requise. Le champ `stopwatch` des séances v1.0 est conservé mais ignoré.
- Tests : `scripts/e2e-v11.mjs <ancien-dist>` (mise à niveau 1.0 → 1.1 sur la même base IndexedDB + 10 critères), `scripts/e2e.mjs` (16 critères initiaux).

## 1.0.0 — version initiale
