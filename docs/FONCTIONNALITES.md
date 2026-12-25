# Fonctionnalités — état réel (V1.2.11 stable, en production depuis le 2026-12-24)

### Copier pour Walmart (`1.2.12`, validé, non publié)
- Épicerie : copie des aliments non cochés, sans quantités, à coller dans l'ajout rapide du panier Walmart, en parties de 15 aliments (limite de Walmart), avec progression retenue.

### Meal Prep (`1.2.11` stable)
- Nutrition › Menus › **Planification** : blocs et préparations quotidiennes proposés par le menu, ajout manuel, déplacement, quantité, retrait et rétablissement.
- Carte dans **Aujourd'hui** les jours de préparation seulement ; même état que dans Planification.
- Changement au menu : « À vérifier », puis Mettre à jour, Garder ou Retirer. Préparations terminées protégées.
- **Limites** : une préparation manuelle n'alimente pas l'épicerie ; aucune durée de conservation calculée ; pas de rappel ni de notification.

### Correctif d'affichage (`1.2.10`)
- Objectifs longs du programme et profil de journée du menu : texte intégral sur plusieurs lignes, sans élargir la page.

### Consolidation finale (`1.2.9` stable, validée le 2026-12-23)
- Séance ouverte par erreur, sans saisie : « Annuler le démarrage » sur sa fiche, avec confirmation (`1.2.9-rc.2`).
- Aucune nouvelle fonctionnalité. Fichiers mal formés refusés avec un message, séances conservées si le coach les omet, app protégée d'une page d'erreur du serveur, feuilles de soins ajustées aux petits iPhone.
- Mise à niveau depuis la 1.1.7 publiée vérifiée sans perte (`MIGRATIONS.md`).

### Bilan consolidé et coaching intégré (`1.2.8-rc.3`, même branche, validé le 2026-12-23, non publié)
- Bilan **1.12** : tableau de 28 jours qui relie séances, charge, sommeil, énergie, repas notés, apports et eau, dans le JSON **et** dans le rapport à copier.
- Journées complètes, partielles, sans menu, non renseignées ou en cours distinguées ; moyennes sur les journées complètes seulement, avec leur nombre.
- Jours d'entraînement et repos **prévus** comparés à partir de 3 observations ; une journée sans séance ni repos prévu est « indéterminée » et exclue ; apports et eau dans la comparaison des semaines.
- Consigne au coach pour une analyse conjointe et prudente ; ajustement du programme et menu dans deux blocs JSON distincts.
- Le bilan rappelle les changements proposés par le coach et leurs raisons. Aucune application sans confirmation.
- Pas de nouvel écran, de score nutritionnel ni de nouvelle saisie. Base v10 et sauvegarde 1.5 inchangées.

### Suivi corporel simplifié (`1.2.7-rc.1`, même branche, non publié)
- **Wellness › Corps & Soins › Poids** : pesée hebdomadaire facultative, en livres ; historique, correction, saisie rétroactive, suppression confirmée, une seule pesée par date.
- **Aujourd'hui** : carte de rappel le dimanche seulement (« Enregistrer mon poids », « Ignorer »), sans relance ni notification.
- **Données historiques** : anciennes mesures détaillées et import CSV (en-têtes RENPHO et français), hors du parcours quotidien.
- Bilan **1.11** : « Poids hebdomadaire » décoché par défaut ; export historique distinct. Base v10 et sauvegarde 1.5 inchangées.
- Pas de graphique, d'objectif, de commentaire sur les variations, ni d'effet sur la Readiness.

### Hydratation et suppléments (`1.2.6-rc.1`, même branche, non publié)
- **Eau** : ajout en un toucher (trois quantités personnalisables), quantité libre, annulation, correction, suppression ; Aujourd'hui et Journal, journées passées comprises.
- **Suppléments** : routine (nom, quantité et unité facultatives, ordre, archivage) et cases du jour ; les prises confirmées gardent leur nom et leur quantité d'origine.
- « Non renseigné », zéro réel et prise non confirmée restent distincts, à l'écran comme dans le bilan.
- Échec d'enregistrement : saisie gardée et « Réessayer » sans doublon.
- Bilan **1.10** (deux options d'export), base **v10**, sauvegarde **1.5**.
- Pas de cible, de rappel, d'inventaire ni de conseil de dosage.

### Bloc « Nutrition intelligente » (`1.2.3-rc.1`, même branche, non publié)
- **Ajout rapide d'un repas hors menu** : Ma bibliothèque · Repas récent · Description libre · Photo.
- **Repas sans macros** (V1.2.2) : description, quantités approximatives, photos du repas ou de l'étiquette (réduites, 6 par repas, stockées sur l'appareil, supprimables). Statuts **À analyser**, **En attente de résultat**, **Analysé**, **À préciser** ; une valeur inconnue n'est jamais comptée comme zéro.
- **Nutrition › Journal › Analyses des repas** : demande individuelle ou groupée (`hybrid2027.foodAnalysisRequest`), photos transmises séparément (partage iOS ou téléchargement) ; réponse du coach (`hybrid2027.foodAnalysisResult`) vérifiée, présentée ligne par ligne, appliquée en une fois ; doublons et résultats obsolètes détectés ; questions du coach et précisions ; suppression groupée des photos des repas analysés.
- **Bibliothèque personnelle** (V1.2.3, icône livre de l'en-tête Nutrition) : aliments, produits (marque), recettes (portions, ingrédients, préparation, temps, conservation, congélation, restants, variantes) et repas habituels (composés d'autres entrées). Valeurs pour une quantité de référence, portions usuelles, provenance, précision, date. Recherche, filtres, favoris, modification (versionnée), archivage sans perte, historique. Import groupé `hybrid2027.foodLibrary` avec aperçu (nouvelles, mises à jour, identiques, doublons probables, modifiées sur l'appareil).
- Réutilisation dans le journal avec **instantané figé** : modifier ou archiver une entrée ne change jamais un repas passé. Un repas analysé ou une recette de menu peut être **enregistré dans la bibliothèque, sur proposition** (jamais automatiquement).
- Noms de repas sur **deux lignes** (Journal, Menus, Analyses).
- Bilan **1.8** (couverture des données, analyses), base **v9**, sauvegarde **1.4** (avec ou sans photos).
- `1.2.3-rc.2` : enregistrements fiables même après une fermeture de la base par iOS (arrière-plan, photos) ; carte « Analyses des repas avec mon coach IA » toujours visible dans le Journal.
- Détail : `NUTRITION-ARCHITECTURE.md`, `SPECIFICATION-FORMATS.md` § 15-16.

### Bloc « Nutrition quotidienne » (`1.2.1-rc.1`, branche `amelioration/nutrition-v1.2.0`, non publié)
- **Navigation à 5 onglets** : Aujourd'hui · Programme · Nutrition · Wellness · Coaching. Progression n'est plus un onglet ; ses fonctionnalités sont redistribuées :
  - Programme › **Planification** (par défaut), **Historique** (séances), **Performances** (Force · Course · HYROX · Références sportives : VO2 max, compétitions, tests) ;
  - Nutrition › **Composition** (composition corporelle et import CSV, inchangés) ; *retirée en `1.2.7-rc.1`, voir plus haut* ;
  - Wellness › Corps & Soins › **Références santé** (physio, santé) ; Wellness › Tendances › **Sport & Wellness** (analyses croisées).
- **Nutrition › Journal** : repas du jour à cocher (confirmation en un toucher de la portion prévue), « Tout mangé comme prévu » (sans écraser ni dupliquer), confirmation rétroactive, annulation avec « Rétablir », portion mangée, remplacement (description libre, « À analyser » si valeurs inconnues), ajouts (aliment, complément), « Pas mangé », repas hors menu. Résumé consommé / prévu / objectif ; une valeur inconnue n'est jamais comptée comme 0.
- **Nutrition › Menus** : menus importés (V1.2.0), liste compacte de tous les menus, tableau des portions (moi, foyer, restants, recette), planification dans « Modifier la planification » (verrouillée pour un repas déjà documenté).
- Aujourd'hui : ligne Nutrition compacte (confirmations, consommé, prochain repas), accès direct au journal.
- Bilan **1.7** : section Nutrition facultative (option d'export). Base **v7**, sauvegarde **1.2**.
- Détail : `NUTRITION-ARCHITECTURE.md`, `SPECIFICATION-FORMATS.md` § 13-14.

Toutes les fonctionnalités listées comme opérationnelles sont branchées sur les données réelles (IndexedDB). Elles sont vérifiées par les étapes de `npm test` (détail et nombre exact de vérifications dans `RAPPORT-TESTS.md`), sur des écrans iPhone émulés dans Chromium, sans erreur dans la console. Aucun bouton n’est simulé.

### RC4 — entraînements supplémentaires
- Ajout d'un entraînement indépendant du programme. Trois modes :
  - **saisie rapide** (nom, date, type, durée, RPE, commentaire) ;
  - **séance détaillée** (carnet existant, check-ins, sans chronomètre) ;
  - **duplication** d'une séance du programme ou de l'historique (nouveaux identifiants, aucun résultat copié).
- Accès :
  - depuis Aujourd'hui, y compris un jour de repos ou sans programme ;
  - depuis une semaine du Programme, et le détail d'une séance ;
  - depuis Progression › Séances.
- Plusieurs par jour, saisie rétroactive, modification, reprise, suppression avec confirmation ; restrictions actives affichées.
- Étiquette « Supplémentaire » dans :
  - Aujourd'hui, l'aperçu de la semaine et le Programme (semaine de la date réelle) ;
  - le nouvel onglet Progression › **Séances** (historique complet et statistiques par type) ;
  - Coaching et le bilan.
- Comptés dans la charge, la Readiness, les volumes, la progression et les tendances ; **exclus de l'adhérence**. Bilan **1.6** rétrocompatible.
- Éditeur de séance : rappel que « Modifier » remplace la séance prescrite, et confirmation si la date sort de la semaine. Programme : mention « Datée hors de la semaine n ».

### RC3 — finalisation
- Readiness `readiness-1.1` : référence de charge calculée sur les jours observés depuis la première séance (14 jours minimum) ; scores antérieurs conservés.
- Jour de repos : « Commencer plus tôt » en action secondaire (date prévue conservée, date réelle enregistrée).
- Programme à venir ou terminé : semaine identifiée comme « à venir » (avec sa date de début) ou « terminée (historique) ».

### RC2 — écran Aujourd’hui « plan de match »
- Ordre : séance à faire → aperçu des 7 jours → check-ins → restrictions → réhabilitation → symptômes → favoris → Readiness → signaux de vigilance.
- Premier écran sans défilement (séance, Commencer, semaine, check-ins) sur iPhone SE, 13/14 et Pro Max (Chromium, zones de sécurité simulées).
- Carte de séance compacte avec pastille de restriction ; « Jour de repos » ; plusieurs séances par jour ; statuts des check-ins (non renseigné, partiel, complété) ; progression quotidienne de la réhabilitation ; Readiness compact en bas, signaux de vigilance à part.

### Consolidation RC1
- Aujourd’hui devient le centre de contrôle quotidien (restrictions, séance, Readiness, réhabilitation, check-ins, symptômes, favoris, semaine).
- Wellness passe à 4 espaces (Aujourd’hui, Récupération, Corps & Soins, Tendances) ; les analyses croisées sont dans Progression › Sport & Wellness.
- Intégrité :
  - historique daté des statuts de prescription ;
  - aucune phase de cycle inventée ;
  - contrôle des sauvegardes (doublons, références manquantes) ;
  - démonstration complète et isolée des données personnelles.
- Hors ligne et icônes fonctionnels sous `/hybrid2027/` ; publication documentée.

## ✅ Opérationnel

**Données et intégrité**
- Stockage persistant IndexedDB, transactions multi-stores, demande de stockage persistant au navigateur
- Copie figée du plan dans chaque séance réalisée ; verrouillage des séances enregistrées contre toute nouvelle version
- Versions de programme (import, ajustement du coach, modification manuelle, restauration) avec date, source, motif et raisons
- Sauvegarde complète JSON, restauration avec aperçu et confirmation (tout ou rien : refusée, elle ne change aucune donnée, 1.1.7), suppression totale (double confirmation)
- Données de démonstration fictives (4 semaines), signalées comme telles et supprimables en un geste
- Mode dégradé « mémoire » signalé si IndexedDB est indisponible

**Programmation**
- Import JSON (coller ou fichier) : validation, aperçu (semaines, dates, séances), champs manquants, correction de la date de début, confirmation
- Exemple de programme de 12 semaines intégré (bouton « Exemple 12 semaines »)
- Programmes de durée libre ; plusieurs programmes, programme actif, suppression
- Création d’un programme vide (4, 8, 12 semaines ou durée personnalisée ; lundi, mardi, jeudi)
- Édition d’une séance : métadonnées, échauffement, retour au calme, blocs (14 formats), exercices, séries détaillées
- Export JSON d’une version ; historique des versions avec restauration

**Mode entraînement**
- Check-in avant séance (5 échelles + douleur : localisation, intensité de 0 à 10, commentaire) ; possibilité de le passer
- Séries interactives (charge, répétitions, distance, durée selon l’exercice), préremplissage (prescription, sinon dernière séance comparable) et rappel « Dernière fois… »
- v1.1 : aucun chronomètre de séance ni minuteur de repos automatique ; cocher un exercice entier, passer un exercice, navigation libre entre exercices
- Minuteurs EMOM, AMRAP, For Time (cap), intervalles — facultatifs, jamais nécessaires
- Remplacement d’exercice (alternative en un geste, raison), séries ajoutées ou retirées, RPE et FC par exercice, notes, score de bloc
- Sauvegarde automatique continue ; quitter et reprendre sans perte
- « Terminer l’entraînement » toujours accessible (confirmation non bloquante si séance partielle) ; bilan après séance (date de réalisation, RPE, énergie, plaisir, douleur et localisation, sensations, durée réelle saisie manuellement et facultative, FC moyenne et maximale, commentaire, statut suggéré)
- Saisie rétroactive d’une séance passée ; réouverture d’une séance terminée pour correction (statut conservé)
- Sauter une séance avec une raison ; supprimer un enregistrement

**Wellness (v1.1.1)**
- Check-ins matin / soir indépendants et facultatifs, en pastilles, sauvegarde automatique, saisie partielle, navigation et modification des jours passés
- Cycle : début des menstruations, jour estimé ou saisi, phase estimée (calendaire) et modifiable, flux, symptômes
- Catalogue de 22 activités de récupération (8 catégories) + activités personnalisées, archivage sans perte d’historique
- Pastilles : enregistrement en un toucher, occurrences multiples, compteur, annulation, détails facultatifs après coup, réutilisation des derniers paramètres sur demande
- Favoris ordonnables sur Wellness › Aujourd’hui et sur l’écran d’accueil
- Historique hebdomadaire filtrable, modification et suppression individuelle ; tendances 7 / 30 / 90 jours ; indicateur vert / jaune / rouge configurable
- Aucun champ d’effet ressenti, aucun score de récupération, aucune récompense (par choix)

**Carte corporelle (v1.1.2)**
- Silhouette face / dos, 68 régions, gauche et droite distinctes, sélection multiple entre les vues, liste de recherche
- Saisie groupée et individualisée ; région seule suffisante ; lien facultatif vers une séance ou une activité de récupération
- Épisodes (actif / résolu / archivé), observations datées, récidive sans fusion, filtres, tendance simple
- Symptômes à suivre dans le check-in quotidien, mise à jour en un toucher
- Régions sur les activités de récupération ; douleurs anciennes conservées et convertibles
- Export bilan 1.3 contrôlé par l’option « Carte corporelle »

**Progression** *(V1.1.5 ; dans le bloc Nutrition, réparti entre Programme › Performances, et Wellness, voir plus haut)*
- Force : 1RM estimé (Epley, ≤ 12 répétitions), charge maximale, historique avec RPE, exercices personnalisés détectés automatiquement ; exercices au poids du corps suivis en répétitions
- Course : km par semaine (12 semaines), allure, allure à FC comparable (plage réglable), historique
- HYROX : 8 stations reconnues par leur nom, historique
- Composition corporelle *(production ; remplacée par le poids hebdomadaire en `1.2.7-rc.1`)* : saisie manuelle, import CSV (en-têtes RENPHO et français reconnus), moyennes mensuelles, avertissement sur les estimations par impédancemétrie
- Références : VO2 max, compétitions, tests, physio, santé, marquage « sensible »

**Nutrition › Menus : organisation familiale** (branche Nutrition, `1.2.4-rc.1`)
- Pastilles **Menu · Recettes · Épicerie** ; le Journal reste l’écran par défaut
- Fiche d’un repas : **préparation familiale** (portions préparées, servies, réservées) distincte de ma portion ; **restants** reliés au repas d’origine, utilisation modifiable ; incohérences signalées sans blocage ; **remplacer** par une recette du menu ou de ma bibliothèque
- Recettes : ingrédients recalculés selon les portions à préparer, instructions, temps, conservation, congélation, valeurs par portion et recette complète ; recettes de ma bibliothèque planifiables, avec recherche et catégories ; une recette qui en utilise une autre est développée en ingrédients dans l’épicerie
- **Liste d’épicerie** : tous les repas et collations, quantités familiales, restants comptés une fois, consolidation, rayons, cases « déjà disponible ou acheté », liste conservée jusqu’à une actualisation manuelle, impression ou PDF, copie en texte ; aucun inventaire
- Remplacer ou interchanger un repas : pastilles de recettes compactes, entièrement sélectionnables (`1.2.4-rc.3`)
- **PDF de l’épicerie** généré sur l’appareil, sans dépendance ni réseau (`1.2.4-rc.2`) : feuille de partage iOS ou téléchargement ; « Copier » et l’impression du navigateur conservés
- **Menu incomplet** (`1.2.4-rc.2`) : repas importés introuvables signalés (Menu, Journal) et rétablis depuis le menu original, sans doublon ni perte ; réimport identique = même récupération
- Fiche d’une recette du menu : « Déjà dans ma bibliothèque » quand elle y est (même nom compris), sinon « Ajouter à ma bibliothèque », jamais de doublon

**Coaching**
- Bilan hebdomadaire complet (séances, volume, durée, RPE prévu vs réel, énergie, sommeil, stress, charge mentale, récupération musculaire, douleurs, charges, course, HRV et FC au repos par rapport à votre référence, comparaison avec les 3 semaines précédentes, commentaires)
- Génération automatique à l’ouverture de l’app à partir du dimanche (bilan provisoire en cours de semaine)
- Jusqu’à 4 questions adaptatives par règles transparentes (déclencheur affiché), réponses à choix + précision, contraintes de la semaine suivante
- Export Markdown + JSON versionné, choix des sections, sections sensibles désactivées par défaut, Copier / Télécharger MD / Télécharger JSON / Partager (feuille de partage iOS)
- Instruction au coach intégrée + format de réponse attendu
- **Sans programme d’entraînement** (branche Nutrition, bilan 1.9) : bilan de la semaine civile (lundi → dimanche) avec entraînements libres, Wellness et Nutrition ; aucune adhérence ni séance prescrite ; état de chaque module (données présentes, aucune donnée, exclu). Raccourci depuis Nutrition › Journal « Envoyer ma semaine au coach IA ».
- Import d’ajustement : validation, comparatif actuel / proposé, ajouts, suppressions, charges, volumes, raisons, protection des séances réalisées, confirmation obligatoire. *Branche Nutrition (`1.2.8-rc.3`)* : raisons appliquées et ignorées séparées, séances protégées nommées avec leur état, explication quand rien n'est applicable, « Annuler le démarrage » d'une séance ouverte sans saisie, changements de titre, de note et de semaine allégée détectés

**PWA**
- Installable depuis Safari (manifeste, icônes, plein écran), hors ligne via service worker (en HTTPS)

**Importations de fichiers** (branche Nutrition, `1.2.5-rc.2`) : fichier illisible signalé et réessayable, dernier fichier choisi retenu, restauration refusée sans perte des données actuelles

**« J'ai faim »** (branche Nutrition, `1.2.5-rc.1`)
- Pastille dans Aujourd'hui et dans le Journal du jour : jusqu'à trois suggestions selon l'heure, le menu du jour, la bibliothèque, les favoris et le temps de préparation connu ; prochain repas prévu affiché
- Autres suggestions et recherche dans la bibliothèque ; consulter n'enregistre rien, la portion se confirme explicitement, un repas prévu n'est jamais compté deux fois
- Calcul local, hors ligne ; aucune donnée de faim conservée

### Soins & Réhabilitation (v1.1.3)
- Consultations (7 types, saisie rapide ou détaillée, à venir / réalisées, filtres), liées à une seule activité de récupération.
- Prescriptions versionnées, 7 fréquences, statuts, réalisation en un toucher ou détaillée ; affichage dans Aujourd'hui, le détail des séances et la semaine du programme ; exclues des statistiques sportives.
- Restrictions (prolonger, lever, archiver, historique) ; avertissements sur correspondance explicite uniquement.
- Bilan 1.4 : blocs `careVisits`, `rehab`, `restrictions`, avec exclusions.

### Insights et Readiness (v1.1.4)
- Readiness 0-100 explicable, versionné et conservé par jour ; références personnelles ; confiance et couverture des données ; signaux de vigilance configurables ; restrictions affichées à part.
- Tendances, suivi de la récupération, historique des symptômes avec carte de fréquence, suivi de la réhabilitation, 9 analyses croisées descriptives, observations automatiques avec leurs données.
- Bilan 1.5 : `readiness`, `summaries`, `crossAnalysis`, avec exclusions.

## ⚠️ Limites connues
- Carte corporelle : silhouette simplifiée (pas de détail musculaire fin) ; les plus petites zones (poignets, adducteurs, face interne du tibia) sont plus faciles à choisir avec la liste.
- **Pas de notification** le dimanche : le bilan est généré à l’ouverture de l’app (aucun serveur n’existe pour envoyer une notification).
- **Pas de synchronisation** entre appareils ; sauvegarde manuelle par fichier.
- Les durées enregistrées en v1.0 provenaient du chronomètre (modifiables). Elles sont conservées telles quelles : corrigez-les via « Rouvrir et corriger » si besoin.
- Readiness, dimension charge : un jour sans séance enregistrée compte comme un repos (l’application ne peut pas distinguer un repos réel d’une séance non enregistrée) ; la dimension n’est disponible qu’après 14 jours d’historique.
- Une prescription mise en pause **avant** la RC1 n’a pas d’historique de statut : son statut actuel s’applique à toutes les dates, comme en v1.1.3.
- Les tests automatisés ne remplacent pas une validation sur un iPhone réel (Safari, écran d’accueil, mode hors ligne) : voir `VALIDATION-MANUELLE.md`.
- Le signal sonore des minuteurs dépend du mode silencieux de l’iPhone. La vibration n’est pas disponible sur iOS dans Safari. Si l’écran se verrouille, le minuteur reprend le bon temps au retour (calcul par horodatage), mais aucun signal n’est émis pendant le verrouillage.
- L’import Markdown ou texte libre n’est pas encore pris en charge (JSON uniquement, comme prévu pour le MVP).
- L’édition d’une séance agit sur une séance à la fois ; pour des modifications massives, passez par un import JSON (nouvelle version). Elle **remplace** la séance prescrite : pour ajouter une séance, utilisez « Ajouter un entraînement ».
- Un entraînement supplémentaire en saisie rapide n'a pas d'exercices : il compte dans la charge, la durée et la Readiness, mais pas dans la progression par exercice. Utilisez la séance détaillée pour suivre des charges.
- L’allure n’est calculée que si distance **et** durée sont saisies.
- Sans `@types/react` (build hors ligne), le typage React repose sur `src/shims.d.ts`.
- Nutrition (branche) : les photos sont stockées en JPEG réduit dans la base locale et dans la sauvegarde complète (qui peut devenir lourde : « Sauvegarde sans photos » disponible). La bibliothèque ne convertit pas les unités (g ↔ tasse) : une portion s'exprime dans l'unité de référence de l'entrée. Les ingrédients d'une recette saisie à la main sont du texte (quantité, unité, nom) : ses valeurs sont celles saisies, pas recalculées.

## 🔜 Fonctionnalités futures (non implémentées, prévues par l’architecture)
- Synchronisation infonuagique et authentification (brancher un adaptateur sur `db.ts`)
- Base de données distante et accès multi-appareils
- Intégration Apple Health (nécessite une app native ou un raccourci iOS exportant un fichier ; impossible depuis une PWA seule)
- Import RENPHO automatique (aujourd’hui : export CSV depuis l’app RENPHO, puis import)
- Connexion directe à un coach IA par API (clé fournie par l’utilisatrice, avec consentement explicite à chaque envoi)
- Notifications hebdomadaires (Web Push, possible sur iOS 16.4 et plus pour une PWA installée, mais nécessite un serveur)
- Module Nutrition : planification familiale, épicerie et restants (V1.2.4)… voir `ROADMAP.md`
- Import Markdown ou texte structuré
- Bibliothèque d’exercices avec vidéos, modèles de séances réutilisables
- Mode sombre, widgets
