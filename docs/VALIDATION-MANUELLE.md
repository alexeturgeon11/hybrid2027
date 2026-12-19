# Validation manuelle unique — RC4, puis version stable 1.1.5

Il n'y a **qu'une seule validation**. La RC4 contient tout le travail depuis la version publiée 1.1.0 : V1.1.1 à V1.1.4, consolidation RC1, Aujourd'hui « plan de match » (RC2), décisions RC3 et entraînements supplémentaires. Vous n'avez pas à valider les RC précédentes séparément.

Durée : 25 à 30 minutes. Le but est de vérifier sur **votre** iPhone, dans **Safari**, ce que les tests automatisés ne peuvent pas vérifier. Ces tests tournent sur Chromium avec des tailles d'iPhone et des zones de sécurité simulées, pas sur WebKit ni sur un vrai iPhone.

## A0. RC5 (`1.1.5-rc.5`) : correctif « sauna », 2 minutes

La RC5 = la RC4 + un seul correctif. Si la partie A a déjà été faite sur la RC4, ces points suffisent.

1. □ Wellness › Récupération › Activités : touchez la pastille **Sauna**. Elle s'enregistre en un toucher, et le compteur affiche ×1.
2. □ Touchez **⋯** sur Sauna. Tapez vite une **durée** (20), puis une **température** (80), et touchez **Terminé**.
3. □ Rouvrez **⋯** : les deux valeurs sont là. Dans la RC4, la durée disparaissait.
4. □ Supprimez l'occurrence (corbeille) : elle disparaît et ne revient pas.

## A. Dans l'aperçu (sans toucher à la version en ligne)

1. Ouvrez l'aperçu de la RC4 (lien de l'artefact) sur l'iPhone. Il utilise des données séparées de votre application.
2. ⚙︎ › **Charger la démo**.

**Aujourd'hui**

3. **Premier écran**, sans faire défiler :
   - □ la carte « À faire aujourd'hui » (séance ou « Jour de repos ») ;
   - □ l'aperçu des 7 jours et les cartes **Matin** / **Soir** ;
   - □ rien n'est caché sous l'encoche ni sous la barre du bas.
4. □ La pastille « restriction active » s'ouvre au toucher.
5. □ Aperçu de la semaine : le jour actuel est encadré, les jours de repos sont grisés, les séances réalisées portent un ✓. Touchez un jour de séance, puis un jour de repos.
6. □ Carte **Matin** : le formulaire s'ouvre. Remplissez quelques champs et revenez : « Partiel · x/9 ».
7. □ Réhabilitation : cochez un exercice, le compteur « x/y aujourd'hui » augmente. □ Symptômes : touchez une intensité. □ Favoris : touchez Sauna.
8. □ En bas : **Readiness** compact. « Détail › » ouvre Wellness › Tendances › Readiness, où la dimension « Charge d'entraînement » indique une référence (partielle ou non) et la méthode mentionne `readiness-1.1`. Les signaux de vigilance sont dans leur propre section.
9. □ Selon le jour :
   - **jour de repos** : « Jour de repos » est le titre, la prochaine séance est dessous, et « Commencer plus tôt » est une action secondaire ;
   - **jour de séance** : **Commencer** affiche le check-in avant séance, et la carte « Séance en cours » permet de reprendre.

**Entraînements supplémentaires (nouveau)**

10. □ Touchez **+ Ajouter** en haut de la carte « À faire aujourd'hui ». La date est celle du jour, les restrictions actives sont rappelées et trois modes sont proposés.
11. □ **Saisie rapide** :
    - « Vélo », type **Vélo**, 45 min, RPE 6 › Enregistrer ;
    - le résumé porte l'étiquette « Supplémentaire » ;
    - de retour sur Aujourd'hui, une pastille « + … » apparaît dans la carte et le jour porte un « + » dans l'aperçu ;
    - le premier écran montre toujours les check-ins.
12. □ Deuxième saisie rapide le même jour, **sans** durée ni RPE :
    - la pastille indique 2 suppl. et propose les deux ;
    - ouvrez la seconde : durée et RPE « non renseignés » (pas 0).
13. □ **Séance détaillée** :
    - + Ajouter › date d'hier › Séance détaillée › type Musculation ;
    - **+ Exercice** « Back squat », 5 reps, 60 kg, **+ Série** ;
    - le panneau de l'exercice ne se referme pas pendant la saisie ;
    - **Ouvrir le carnet** › check-in › validez les séries › Terminer › RPE et durée › Enregistrer ;
    - le bilan n'affiche pas « Complété / Modifié », inutile pour un supplémentaire.
14. □ **Dupliquer** :
    - + Ajouter › Dupliquer une séance › Programme › une séance de la semaine prochaine ;
    - le bandeau « nouveaux identifiants » s'affiche ;
    - Ouvrir le carnet › Passer › quittez avec ← ;
    - « Séance en cours » permet de reprendre ;
    - la séance d'origine dans Programme est toujours « À venir ».
15. □ **Modifier et supprimer** :
    - ouvrez « Vélo » › Modifier nom, date… › 50 min › Enregistrer ;
    - puis supprimez la seconde saisie : une confirmation est demandée.
16. □ **Programme** :
    - les supplémentaires sont listés dans la semaine de leur date, avec l'étiquette ;
    - le compteur de la semaine affiche « x/y · +n » ;
    - le détail d'une séance propose « Ajouter un entraînement » et « Dupliquer en supplémentaire » ;
    - ✎ Modifier rappelle que la modification remplace la séance prescrite.
17. □ **Progression › Séances** :
    - toutes vos séances, avec le filtre Supplémentaires ;
    - le tableau par type (Vélo, Musculation…).
    - □ **Force** : le back squat de l'étape 13 apparaît.
18. □ **Coaching** (semaine en cours avec ‹ ›) :
    - « x/y séances programmées réalisées · +n séances supplémentaires · t entraînements réalisés au total » ;
    - l'adhérence est inchangée par les supplémentaires ;
    - la charge totale est affichée.
19. □ **EXPORTER MON BILAN** :
    - le cycle et les données sensibles sont **décochés** par défaut ;
    - l'aperçu Markdown contient « Bilan réel : … » et une section « Entraînements supplémentaires ».
20. □ Fermez complètement Safari (balayage), rouvrez l'aperçu : les supplémentaires sont toujours là.
21. □ ⚙︎ › **Supprimer les données de démonstration**.
    - Vos supplémentaires saisis pendant la démo sont des données personnelles et restent : supprimez-les si vous le souhaitez.
    - Sans programme, Aujourd'hui affiche « À faire aujourd'hui » avec **+ Ajouter** au-dessus de l'accueil. Faites une saisie rapide : elle s'affiche.
22. □ (Facultatif) Importer « Exemple 12 semaines » : l'aperçu indique « Semaine 1/12 · à venir, début le … ».

Notez tout ce qui vous gêne : libellé, ordre, bouton difficile à toucher.

## B. Publication de la version stable 1.1.5 et vérification (vraie application)

Après votre validation de la partie A, je prépare la version stable `1.1.5`. Seuls le numéro de version et la date du journal changent. Suivez ensuite `PUBLICATION-GITHUB.md` **dans l'ordre** : branche temporaire, puis une seule fusion. En résumé :

1. □ Dans l'application actuelle (1.1.0, depuis l'icône) : ⚙︎ › **Sauvegarde complète**, enregistrée dans Fichiers.
2. □ GitHub : Code › **Download ZIP** (point de retour).
3. □ Branche `preparation-v1.1.5` : trois envois, suppression des fichiers obsolètes, pull request, puis **une seule fusion**. L'onglet Actions doit être vert ✓.
4. □ iPhone : ouvrez l'application **depuis l'icône**. Si besoin, fermez-la et rouvrez-la. La mise à jour passe directement de 1.1.0 à 1.1.5, sans version intermédiaire.
5. □ ⚙︎ affiche **v1.1.5**.
6. □ Vos programmes, séances et check-ins sont présents. Comparez avec ce que vous connaissez : séances de la semaine, dernier check-in.
   - Si vous aviez « ajouté » une séance en en modifiant une autre, elle est toujours là. Dans Programme, elle porte « Datée hors de la semaine n ». Rien n'a été déplacé ni supprimé (`DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`, § 3).
7. □ Ajoutez un vrai entraînement supplémentaire (saisie rapide), faites un check-in et cochez une série : tout est enregistré.
8. □ Mode Avion, puis fermez et rouvrez l'application : elle s'ouvre et vos données sont là. Désactivez ensuite le mode Avion.
9. □ ⚙︎ › nouvelle **Sauvegarde complète**.

Cette validation est la **seule** faite sur un vrai iPhone avec Safari. Tant que vous ne l'avez pas faite, aucune validation Safari réelle n'est déclarée.

## C. Décision

- Partie A ✓ : je prépare la version stable `1.1.5`, sans modification fonctionnelle.
- Partie B ✓ : créez l'étiquette `v1.1.5` (`PUBLICATION-GITHUB.md`, étape 17) et commencez l'utilisation réelle.
- Défaut **bloquant** : ne saisissez plus rien et signalez-le. Vos données restent dans la sauvegarde de l'étape B1.
- Défaut mineur : notez-le, il sera corrigé avant la version stable.
- Point de décision : le bilan passe en **1.6**, un ajout rétrocompatible (`RAPPORT-MODIFICATIONS-RC4.md` § 4). Si vous préférez garder 1.5, dites-le avant la version stable.
