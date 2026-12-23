# Validation manuelle — RC5, puis version stable 1.1.5

> Mise à jour le 2026-12-19 pour la RC5. La RC4 (`1.1.5-rc.4`) est la version en ligne. La RC5 = la RC4 + le correctif « sauna ». Le contexte complet est dans `RAPPORT-MODIFICATIONS-RC5.md`.

Le but est de vérifier sur **votre** iPhone, dans **Safari** et dans l'app installée, ce que les tests automatisés ne peuvent pas vérifier. Ces tests tournent sous Chromium et WebKit (le moteur de Safari), avec des tailles d'iPhone simulées, mais **jamais sur un vrai iPhone**.

> **Résultats consignés le 2026-12-19 :** aperçu RC5 validé sur l’iPhone (parties A0 et A′), aucune anomalie. **V1.1.5 publiée, puis partie B validée par l’utilisatrice dans l’application publiée sur son iPhone : tout fonctionne.** Validation de la V1.1.5 terminée.

## D. Correctif `1.1.7-rc.1` : importations et restauration (BUG-IMPORT-001), environ 8 minutes

> **Résultat consigné le 2026-12-22 :** validation manuelle sur iPhone concluante (utilisatrice). Publication de la V1.1.7 stable autorisée. Il reste la vérification rapide dans l'application installée, à la fin de cette partie.

**Dans l'aperçu seulement**, avec la démo : la restauration remplace tout. Ne testez pas la restauration dans votre vraie application.
- [ ] Enregistrez dans Fichiers la sauvegarde **fictive** `tests/fixtures/sauvegarde-v1.0-demo.json` (transmise avec l'aperçu, qui ne permet pas de télécharger une sauvegarde). **Ne la restaurez jamais dans votre vraie application.** Supprimez-la après la validation.
- [ ] ⚙︎ › **Charger la démo** : « Démo chargée ».
- [ ] ⚙︎ › **Restaurer une sauvegarde** › ouvrez le sélecteur, puis **annulez** : rien ne change.
- [ ] Choisissez un fichier JSON qui n'est pas une sauvegarde (par exemple un programme) : message d'erreur, aucun bouton « Restaurer ».
- [ ] Choisissez ensuite la sauvegarde fictive : le message disparaît, l'aperçu s'affiche. **Restaurer** › confirmer › « Données restaurées ».
- [ ] Programme › Importer : choisissez un fichier, puis **le même** une deuxième fois : l'aperçu s'affiche à chaque fois.
- [ ] Coaching : la programmation ajustée s'importe comme avant.
- [ ] Si « Impossible de lire… » apparaît (par exemple un fichier iCloud pas encore téléchargé) : choisissez de nouveau le fichier, puis notez ce qui s'est passé.
- [ ] Aujourd'hui, Wellness et Progression fonctionnent comme avant.

La restauration d'une sauvegarde abîmée est vérifiée automatiquement. Aucun fichier abîmé n'est fourni : ouvert par erreur dans la 1.1.6, il pourrait effacer des données.

**Après une publication autorisée, dans l'application installée :** faire la sauvegarde complète **avant** ; ouvrir depuis l'icône ; ⚙︎ affiche v1.1.7 ; séances, check-ins et programme présents ; enregistrer un check-in, fermer complètement, rouvrir : il est là. **Ne pas** restaurer pour tester.

## C. Correctif `1.1.6-rc.1` : enregistrements (BUG-NUT-001), environ 5 minutes

> **Résultat consigné le 2026-12-20 :** aperçu `1.1.6-rc.1` validé par l'utilisatrice sur son iPhone, tests manuels fonctionnels. Sauvegarde complète faite avant la publication. **V1.1.6 publiée le 2026-12-20** ; refaire rapidement la partie C dans l'application installée après sa mise à jour.

Dans l'aperçu, puis, après une publication autorisée, dans l'app installée. À chaque étape : un message de confirmation et **aucun** message « connection is closing ».
- [ ] Faire une **sauvegarde complète** avant d'installer la nouvelle version.
- [ ] Aujourd'hui : ajouter un entraînement (saisie rapide). Wellness : check-in du matin. Corps & Soins › Soins & Réhab › Consultation. Progression › Composition › Saisie d'une mesure.
- [ ] Quitter l'app 1 minute (autre app, écran verrouillé), revenir, puis enregistrer encore un check-in ou une mesure : ça fonctionne sans recharger.
- [ ] Fermer complètement l'app, la rouvrir : tout ce qui a été confirmé est encore là.
- [ ] Un dimanche : la carte « Bilan hebdomadaire prêt » d'Aujourd'hui a une petite icône et la barre d'onglets répond normalement.
- [ ] Si « Enregistrement impossible » apparaît : la fenêtre reste ouverte avec la saisie ; toucher de nouveau « Enregistrer » et noter quand c'est arrivé.

**Dans quel ordre :**
- **A0** + **A′** dans l'aperçu : environ 10 minutes. C'est la validation de la RC5. ✓ Faite le 2026-12-19.
- **A** (facultatif) : 25 minutes, si la RC4 n'a pas déjà été parcourue en entier.
- **B** après la publication autorisée : environ 10 minutes, dans la vraie application. ✓ Faite le 2026-12-19.

## A0. RC5 (`1.1.5-rc.5`) : correctif « sauna », 2 minutes

1. □ Wellness › Récupération › Activités : touchez la pastille **Sauna**. Elle s'enregistre en un toucher, et le compteur affiche ×1.
2. □ Touchez **⋯** sur Sauna. Tapez vite une **durée** (20), puis une **température** (80), et touchez **Terminé**.
3. □ Rouvrez **⋯** : les deux valeurs sont là. Dans la RC4, la durée disparaissait.
4. □ Supprimez l'occurrence (corbeille) : elle disparaît et ne revient pas.

## A′. Points que seul un vrai iPhone peut confirmer (aperçu, environ 8 minutes)

Les tests WebKit ont montré deux comportements propres à Safari. Ce ne sont pas des défauts, mais ils doivent être vérifiés à la main.

5. □ ⚙︎ › **Charger la démo** : attendez le message « Démo chargée ». Sur Safari, le chargement est plus lent (quelques secondes). Aujourd'hui affiche ensuite la séance, les check-ins et la pastille de restriction.
6. □ Coaching › **EXPORTER MON BILAN** › **Copier le rapport** : le message « Rapport copié » apparaît. Collez dans Notes : le texte commence par le bilan. Les tests automatisés ne peuvent pas vérifier le presse-papiers de Safari.
7. □ Rotation : tournez le téléphone en paysage, puis revenez en portrait. Rien ne reste décalé.
8. □ Clavier : dans la feuille du sauna, le clavier numérique ne cache pas le champ en cours.

L'export et la restauration de sauvegarde **ne fonctionnent pas dans l'aperçu**, qui ne permet pas les téléchargements. Ils sont vérifiés à la partie B, dans la vraie application.

## A. Parcours complet (facultatif si la RC4 a déjà été validée)

1. Ouvrez l'aperçu de la RC5 (lien de l'artefact) sur l'iPhone. Il utilise des données séparées de votre application.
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

Après votre validation des parties A0 et A′, et seulement avec votre **autorisation explicite**, je publie la version stable `1.1.5`, déjà préparée sur la branche `integration/v1.1.5` : par rapport à la RC5 validée, seuls le numéro de version et la documentation changent. La publication se fait par git (`PUBLICATION-GITHUB.md` § 5 bis). Vous ne faites plus de téléversement à la main.

1. □ **Avant la publication**, dans l'application actuelle (RC4, depuis l'icône) : ⚙︎ › **Sauvegarde complète**, enregistrée dans Fichiers. Gardez ce fichier.
2. □ Je fusionne dans `main` après votre « oui », je pousse, puis je vérifie que GitHub Pages sert la 1.1.5.
3. □ Attendez environ 10 minutes (cache de GitHub Pages). Puis ouvrez l'application **depuis l'icône**, fermez-la complètement et rouvrez-la. **Ne supprimez jamais l'icône** : elle contient vos données.
4. □ ⚙︎ affiche **v1.1.5**. Si c'est encore la RC4, fermez et rouvrez l'app une seconde fois.
5. □ Vos programmes, séances et check-ins sont présents. Comparez avec ce que vous connaissez : séances de la semaine, dernier check-in.
   - Si vous aviez « ajouté » une séance en en modifiant une autre, elle est toujours là. Dans Programme, elle porte « Datée hors de la semaine n ». Rien n'a été déplacé ni supprimé (`DIAGNOSTIC-ENTRAINEMENTS-SUPPLEMENTAIRES.md`, § 3).
6. □ Ajoutez un vrai entraînement supplémentaire (saisie rapide), faites un check-in et cochez une série : tout est enregistré.
7. □ Touchez la pastille **Sauna** (un toucher), puis vérifiez avec ⋯ que durée et température tiennent, comme en A0.
8. □ Mode Avion, puis fermez et rouvrez l'application : elle s'ouvre et vos données sont là. Désactivez ensuite le mode Avion.
9. □ ⚙︎ › nouvelle **Sauvegarde complète** : le fichier s'enregistre dans Fichiers.
10. □ Ne restaurez **pas** sur votre vraie application pour tester. La restauration remplace tout. Elle est vérifiée automatiquement sous Chromium et WebKit. Si un jour vous restaurez : attendez le message **« Données restaurées »** avant de fermer l'app. Sur Safari, la restauration prend quelques secondes (environ 3 s mesurées sous WebKit, contre 0,3 s sous Chromium).

Cette validation est la **seule** faite sur un vrai iPhone avec Safari. Tant que vous ne l'avez pas faite, aucune validation Safari réelle n'est déclarée.

## C. Décision

- Parties A0 et A′ ✓ : avec votre autorisation, je prépare et publie la version stable `1.1.5`, sans modification fonctionnelle.
- Partie B ✓ : je crée l'étiquette `v1.1.5`, avec votre accord, et vous commencez l'utilisation réelle.
- Défaut **bloquant** : ne saisissez plus rien et signalez-le. Vos données restent dans la sauvegarde de l'étape B1.
- Défaut mineur : notez-le, il sera corrigé avant la version stable.
- Bilan hebdomadaire : **1.6 conservé** (décision DEV-08 du 2026-12-19).
