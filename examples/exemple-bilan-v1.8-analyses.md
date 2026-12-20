# HYBRID 2027 — Bilan semaine 3/4
Période : 4 janv. → 10 janv. · Généré le 2027-01-06 12 h 30 min 00 s · Format hybrid2027.weeklyReport v1.8

## Instruction pour le coach IA

> Analyse les résultats de cette semaine en tenant compte des objectifs du programme, de la récupération, des douleurs, des performances et des tendances historiques. Identifie les éléments à maintenir, augmenter, réduire ou remplacer. Pose uniquement les questions réellement nécessaires. Propose ensuite une programmation ajustée pour la semaine suivante dans le format JSON compatible avec HYBRID 2027. Explique brièvement les raisons de chaque modification. La section nutrition décrit le menu prévu et les repas réellement documentés (contexte d’énergie et de récupération) ; un repas non renseigné n’est pas un repas manqué. Ne propose pas de restriction ni de compensation calorique ; un nouveau menu se transmet au format hybrid2027.nutritionPlan, séparément du programme. Les repas en attente d’analyse ont des valeurs inconnues (null, jamais 0) : leur estimation passe par une demande hybrid2027.foodAnalysisRequest et une réponse hybrid2027.foodAnalysisResult, jamais par le bilan.

## 1. Contexte et objectifs du programme

- Programme : **Démo — Hybrid 4 semaines** (`demo-hybrid-4s`, version 1)
- Dates : 2026-12-21 → 2027-01-17 · 4 semaines · Phase actuelle : Démonstration
- Objectifs : Force générale et du haut du corps ; Puissance (haltérophilie) ; Gymnastique CrossFit ; Endurance aérobie et course ; Maintien des acquis HYROX ; Stabilité du tronc et prévention des blessures
- Instructions générales : DONNÉES FICTIVES DE DÉMONSTRATION. 3 séances par semaine. Prioriser la qualité technique. En cas de douleur > 3/10, réduire la charge ou remplacer l’exercice.
- Critères de progression : Augmenter de 2,5 kg si toutes les séries sont réalisées à RPE ≤ cible ; Maintenir si RPE réel = cible ; Réduire de 5 % si RPE réel > cible + 1 ou douleur
- Profil : athlète hybride (CrossFit, HYROX), 3 séances structurées/semaine. Objectif : condition physique polyvalente et bonne énergie quotidienne, pas l’intensité maximale ni la perte de poids.

## 2. Semaine analysée : 3

- Séances prévues : 3 · complétées : 1 · modifiées : 1 · sautées : 0 · non réalisées : 0 · en cours : 0 · à venir : 1
- Bilan réel : 2/3 séance(s) programmée(s) réalisée(s) · +0 séance(s) supplémentaire(s) · 2 entraînement(s) réalisé(s) au total · adhérence au programme 67 % (supplémentaires exclues)
- Totaux toutes séances : durée 124 min (renseignée 2/2) · charge réelle (durée × RPE) 1075 (calculable 2/2) · volume 4572 kg · course 5.60 km
- Volume (séances programmées) : 4572 kg soulevés (charge × reps), 35 séries réalisées, course 5.60 km, ergomètres non renseigné
- Durée totale : 124 min (durée réelle renseignée pour 2/2 séance(s) terminée(s) ; les durées non renseignées ne sont pas estimées) · RPE moyen prévu 7 vs réel 8.5 (écart 1.5)

## 3. Programmation prévue

#### 4 janv. — Endurance & Stability (Endurance & Stability)  `id: w3-mon`
Objectif : Développer la base aérobie et la stabilité du tronc · Durée : 60 min · RPE cible : 6
- Échauffement : 5 min marche rapide ou course très facile ; Leg swings, hip openers, ankle rocks — 2 min
- **Course Zone 2** (Zone 2) — Allure conversationnelle, respiration nasale si possible.
  - Run Zone 2 `w3-mon-run` : 1 × 5600 m, 2100 s, allure 6:15-6:45/km, FC Z2 (135-150)
- **Circuit tronc** (Rounds, 3 rounds) — Contrôle, qualité de mouvement, 30 s de transition.
  - Dead bug `w3-mon-deadbug` : 3 × 10 reps, tempo lent — Bas du dos plaqué au sol
  - Side plank `w3-mon-sideplank` : 3 × 40 s — Chaque côté
  - Pallof press `w3-mon-pallof` : 3 × 12 reps, Élastique moyen
  - Copenhagen plank `w3-mon-copenhagen` : 3 × 20 s
- **Mobilité** (Mobilité)
  - Mobilité hanches & thoracique `w3-mon-mob` : 1 × 480 s — 90/90, couch stretch, open books
- Retour au calme : Respiration 4-6 : 2 min

#### 5 janv. — Strength & Power (Strength & Power)  `id: w3-tue`
Objectif : Force générale, haut du corps et puissance · Durée : 70 min · RPE cible : 8
- Échauffement : Rameur 5 min progressif ; Barbell complex à vide : 2 tours
- **Puissance** (Olympic lifting) — Vitesse avant la charge.
  - Power clean `w3-tue-clean` : 5 × 3 reps, 42.5 kg, RPE 7, repos 90 s
- **Force bas du corps** (Strength)
  - Back squat `w3-tue-squat` : 4 × 5 reps, 65 kg, RPE 8, repos 150 s, tempo 30X1
- **Force haut du corps (superset)** (Strength) — Alterner A1 et A2.
  - Strict press `w3-tue-press` : 4 × 6 reps, 32.5 kg, RPE 8, repos 60 s
  - Pull-ups `w3-tue-pullup` : 4 × 7 reps, repos 90 s — Strict
- **Accessoires** (Strength)
  - Romanian deadlift `w3-tue-rdl` : 3 × 10 reps, 55 kg, RPE 7, repos 90 s
  - DB row `w3-tue-dbrow` : 3 × 10 reps, 16 kg, repos 60 s
- Retour au calme : Étirements dorsaux et ischios 5 min

#### 7 janv. — Hybrid CrossFit (Hybrid CrossFit)  `id: w3-thu`
Objectif : Gymnastique, conditioning et maintien HYROX · Durée : 65 min · RPE cible : 8
- Échauffement : SkiErg 4 min facile ; Kip swings, scap pull-ups, air squats : 2 tours
- **Gymnastique** (EMOM, 10 min) — EMOM : minutes impaires T2B, minutes paires hollow hold.
  - Toes-to-bar `w3-thu-t2b` : 5 × 8 reps
  - Hollow hold `w3-thu-hollow` : 5 × 30 s
- **Metcon hybride** (AMRAP, 16 min) — Allure soutenable, transitions rapides.
  - Wall balls `w3-thu-wb` : 1 × 15 reps, 6 kg
  - Row `w3-thu-row` : 1 × 250 m
  - Burpee broad jumps `w3-thu-bbj` : 1 × 8 reps
  - Farmer carry `w3-thu-farmer` : 1 × 24 kg, 50 m
- **Sled** (HYROX) — Poussée basse, pas courts.
  - Sled push `w3-thu-sled` : 4 × 90 kg, 20 m, repos 90 s
- Retour au calme : Marche 3 min ; Étirements quadriceps et mollets


## 4. Résultats réels

#### 4 janv. — Endurance & Stability : **Complété**
- Check-in : énergie physique 3/5, mentale 2/5, sommeil 2/5, récup. musculaire 3/5, motivation 4/5, douleur : non
- Run Zone 2 : 1/1 séries [5600m 35:52]
- Dead bug : 3/3 séries [9 | 10 | 9]
- Side plank : 3/3 séries [0:40 | 0:41 | 0:40]
- Pallof press : 3/3 séries [12 | 12 | 12]
- Copenhagen plank : 3/3 séries [0:20 | 0:20 | 0:19]
- Mobilité hanches & thoracique : 1/1 séries [7:46]
- Après (réalisée le 2027-01-04) : RPE 7/10 (prévu 6), énergie 3/5, plaisir 3/5, douleur 0/10, durée 55 min, FC moy 142, sensations : Courbatures légères
#### 5 janv. — Strength & Power : **Modifié**
- Check-in : énergie physique 3/5, mentale 2/5, sommeil 2/5, récup. musculaire 3/5, motivation 4/5, douleur : oui (Épaule droite 3/10 — Gêne en haut du strict press (fictif))
- Power clean : 5/5 séries [3 @42.5kg | 3 @42.5kg | 3 @42.5kg | 3 @42.5kg | 3 @42.5kg]
- Back squat : 4/4 séries [5 @65kg | 5 @65kg | 5 @65kg | 5 @65kg]
- Strict press : 3/4 séries [✗ | 5 @32.5kg | 5 @32.5kg | 6 @32.5kg]
- Pull-ups : 3/4 séries [6 | ✗ | 7 | 7]
- Romanian deadlift : 3/3 séries [10 @55kg | 10 @55kg | 10 @55kg]
- DB row : 3/3 séries [10 @16kg | 10 @16kg | 9 @16kg]
- Après (réalisée le 2027-01-05) : RPE 10/10 (prévu 8), énergie 3/5, plaisir 3/5, douleur 3/10, durée 69 min, sensations : Courbatures légères
  - Commentaire : Séance plus difficile que prévu, semaine stressante (fictif).
#### 7 janv. — Hybrid CrossFit : **À venir**

## 5. Indicateurs Wellness de la semaine

- Indicateur (règles indicatives, non médicales) : **Jaune** — Douleur de 3/10 (avant séance, 5 janv.) ces 3 derniers jours (seuil jaune : 3). Qualité de sommeil moyenne basse (2.4/5). Stress perçu élevé (4.0/5).
- Énergie avant séance 3/5 · après 3/5 · motivation 4/5 · plaisir à l’entraînement 3/5
- Sommeil : qualité 2/5, durée 6.5 h · Stress 4/5 · Charge mentale 4/5 · Récupération musculaire 3/5
- Humeur 3/5 · fatigue générale matin 3/5 / soir non renseigné · fatigue musculaire 3/5 · douleurs au réveil non renseigné
- FC repos 58 bpm (référence 56 bpm) · HRV 51 ms (référence 59 ms)
- Jours de suivi renseignés : 1/7 · check-ins avant séance : 2
- Douleurs :
  - 2027-01-04 · Carte corporelle : Mollet gauche 2/10
  - 2027-01-05 · Check-in · Strength & Power : Épaule droite 3/10 — Gêne en haut du strict press (fictif)
  - 2027-01-05 · Après séance · Strength & Power : 3/10 — Séance plus difficile que prévu, semaine stressante (fictif).

## Check-ins quotidiens (Wellness)

- 2027-01-05 : sommeil 6 h 30 · qualité sommeil 2/5 · énergie réveil 3/5 · fatigue matin 3/5 · fatigue musculaire 3/5 · motivation 4/5 · HRV 51 ms · FC repos 58 · énergie 3/5 · stress 4/5 · charge mentale 4/5 · humeur 3/5

_Valeurs absentes = non renseignées (jamais 0). Échelles : fatigue, stress, charge mentale, tensions 5 = élevé ; énergie, humeur, sommeil, motivation 5 = excellent._

## Activités de récupération

- Sauna (Thermothérapie) : 1 fois sur 1 jour(s) · 20 min (durée renseignée 1/1)
- Mobilité (Récupération active) : 1 fois sur 1 jour(s) · 15 min (durée renseignée 1/1)

## Carte corporelle (suivi personnel, non diagnostique)

- Mollet gauche · douleur · actif depuis le 2026-12-31 — intensité initiale 4, dernière 2 · déclencheur possible : course
  - Observations de la semaine : 2027-01-04 2/10 (au repos)

## Consultations professionnelles

Aucune consultation réalisée cette semaine.
- À venir : 2027-01-13 Physiothérapie

## Réhabilitation (hors volume sportif)

- Tibialis raises (fictif) (v1) · Tous les jours · prescrit : 3 × 12
  - Semaine : 7 prévue(s) · réalisées 1 · partielles 1 · non réalisées 0 · sans saisie 5
- Calf raises excentriques (fictif) (v1) · 3 fois par semaine (lun, mer, ven) · prescrit : 3 × 15 · poids du corps
  - Semaine : 3 prévue(s) (objectif 3/sem.) · réalisées 0 · partielles 0 · non réalisées 0 · sans saisie 3
- Mobilité cheville (fictif) (v1) · Au besoin · prescrit : 5 min
  - Semaine : 0 prévue(s) · réalisées 1 · partielles 0 · non réalisées 0 · sans saisie 0

## Restrictions d’entraînement

- Limiter temporairement la course (fictif) (nouvelle) · du 2027-01-01 au 2027-01-15 · types : Course · adaptation : Remplacer par du vélo ou du rameur

_La programmation n’a pas été modifiée automatiquement. Merci de tenir compte de ces restrictions dans l’ajustement._

## Readiness (readiness-1.1, indicatif)

- 2027-01-04 : non calculable · couverture 35 % · Données insuffisantes
- 2027-01-05 : 57/100 (Récupération à privilégier) · couverture 90 % · Confiance élevée
- 2027-01-06 : non calculable · couverture 20 % · Données insuffisantes

Références personnelles (28 jours précédents, ≥ 7 mesures) :
- HRV : 57,6 ms (18 mesures) · tendance 7 j 52,8
- FC au repos : 55,9 bpm (18 mesures) · tendance 7 j 58
- Sommeil : 7 h (18 mesures) · tendance 7 j 6,3

_Pondérations = hypothèses de conception. Ni diagnostic, ni autorisation médicale. Restrictions affichées à part, prioritaires._

## Résumés 7 et 28 jours

- readiness : 7 j 52.5 (n=4) · 28 j 68.1 (n=17)
- hrv : 7 j 52.8 (n=4) · 28 j 57.6 (n=17)
- restingHR : 7 j 58 (n=4) · 28 j 56 (n=17)
- sleepHours : 7 j 6.3 (n=4) · 28 j 7 (n=17)
- sleepQuality : 7 j 2.3 (n=4) · 28 j 3.5 (n=17)
- wakeEnergy : 7 j 3 (n=4) · 28 j 3.6 (n=17)
- fatigueMorning : 7 j 3 (n=4) · 28 j 2.4 (n=17)
- muscleFatigue : 7 j 3 (n=4) · 28 j 2.4 (n=17)
- wakePain : 7 j — (n=0) · 28 j — (n=0)
- stress : 7 j 4 (n=4) · 28 j 2.7 (n=17)
- mentalLoad : 7 j 4 (n=4) · 28 j 2.7 (n=17)
- mood : 7 j 3 (n=4) · 28 j 3.6 (n=17)
- bodyMapPainMax : 7 j 3 (n=3) · 28 j 3 (n=3)
- trainingLoad : 7 j 215.6 (n=7) · 28 j 174.9 (n=16)
- runKm : 7 j 0.8 (n=7) · 28 j 0.3 (n=17)
- recoveryActivities : 7 j 1 (n=7) · 28 j 0.3 (n=28)

## Données pour analyses croisées

28 jours de données sources (2026-12-10 → 2027-01-06) dans le fichier JSON (`crossAnalysis.daily`).

## 6. Progression

- Back squat : meilleure série 5 × 65 kg → 1RM estimé 75.8 kg (précédent 72.9 kg, +2.9 kg)
- Romanian deadlift : meilleure série 10 × 55 kg → 1RM estimé 73.3 kg (précédent 70 kg, +3.3 kg)
- Power clean : meilleure série 3 × 42.5 kg → 1RM estimé 46.8 kg (précédent 46.8 kg, +0 kg)
- Strict press : meilleure série 6 × 32.5 kg → 1RM estimé 39 kg (précédent 39 kg, +0 kg)
- DB row : meilleure série 10 × 16 kg → 1RM estimé 21.3 kg (précédent 21.3 kg, +0 kg)
- Course : 5.60 km, allure moyenne 6:24/km (4 semaines précédentes : non renseignée)

## 7. Comparaison avec les semaines précédentes

| Semaine | Réalisées | Suppl. | Volume (kg) | Course (km) | RPE réel | Énergie avant | Sommeil |
|---|---|---|---|---|---|---|---|
| S3 | 2/3 | 0 | 4572 | 5.6 | 8.5 | 3 | 2 |
| S2 | 2/3 | 0 | 4728 | — | 7 | 4 | 3 |
| S1 | 3/3 | 0 | 4280 | — | 6.67 | 4 | 4 |

## 8. Questions adaptatives et réponses

1. Une douleur a été enregistrée (Épaule droite). Est-elle toujours présente ?  
   _Déclencheur : 3 douleur(s) enregistrée(s) cette semaine (max 3/10, Épaule droite)._  
   **Réponse :** sans réponse
2. Le RPE réel est régulièrement supérieur au RPE prévu. Quelle pourrait en être la raison ?  
   _Déclencheur : RPE réel supérieur au prévu sur 2 séance(s) (écart moyen 1.5)._  
   **Réponse :** sans réponse
3. L’énergie a diminué. As-tu remarqué un changement dans ton sommeil ou ton stress ?  
   _Déclencheur : Énergie avant séance : 4.0 → 3.0 / 5._  
   **Réponse :** sans réponse
4. As-tu des contraintes particulières la semaine prochaine ?  
   _Déclencheur : Question systématique si moins de 4 questions._  
   **Réponse :** sans réponse

## 9. Commentaires importants

- Strength & Power : Séance plus difficile que prévu, semaine stressante (fictif).

## 10. Modifications déjà effectuées

- Aucune

## 11. Contraintes de la semaine prochaine

Aucune contrainte signalée.

## Nutrition

> Nutrition : planned = menu prévu (portions personnelles actuelles) ; consumed = repas réellement documentés seulement. Un repas non renseigné n’est jamais compté comme consommé. null = inconnu (jamais 0) ; unknownItems = nombre d’éléments aux valeurs inconnues dans le total. Les objectifs viennent du coach et ne sont jamais recalculés par l’application. analysis : renseignés = valeurs connues ; analysés = estimés par le coach à partir d’une demande d’analyse ; en attente = à analyser, demande transmise ou précisions demandées (valeurs inconnues, jamais 0) ; estimés = valeurs de source ai_estimate ; coveragePct = part des repas mangés dont les calories sont entièrement connues.

Menus : « Menu exemple — semaine du 4 janvier (fictif) » (v1, 2027-01-04 → 2027-01-10)
Repas prévus : 14 · documentés : 2 (14 %) · comme prévu 1, modifiés 0, remplacés 1, pas mangés 0, non renseignés 12 · hors menu 3 · à analyser 1
Données nutritionnelles : 4/5 repas mangés aux calories connues (80 %) · analysés par le coach 3 · en attente 1 (à analyser 1, demande transmise 0, à préciser 0) · valeurs estimées 3

| Jour | Profil | Objectif kcal | Prévu kcal | Consommé kcal | Prot. prévu / consommé (g) | Gluc. | Lip. | Documentés |
|---|---|---|---|---|---|---|---|---|
| 2027-01-04 | endurance | 2500 | 1905 | — | 123 / — | 214 / — | 61 / — | 0/5 |
| 2027-01-05 | strength | 2400 | 2040 | — | 144 / — | 184 / — | 76 / — | 0/5 |
| 2027-01-06 | rest | 2100 | 1620 | 2470 + ? | 102 / 133 + ? | 159 / 298 + ? | 59 / 76 + ? | 2/4 + 3 hors menu |
| 2027-01-07 | crossfit | 2500 | 2090 | — | 132 / — | 262 / — | 55 / — | à venir |
| 2027-01-08 | rest | 2100 | 1805 | — | 109 / — | 184 / — | 68 / — | à venir |
| 2027-01-09 | endurance | 2500 | 1195 + ? | — | 67 + ? / — | 157 + ? / — | 34 + ? / — | à venir |
| 2027-01-10 | rest | 2100 | 1740 | — | 117 / — | 130 / — | 78 / — | à venir |

Repas à signaler :
- 2027-01-04 07:00 · Déjeuner · Gruau protéiné aux petits fruits — non renseigné
- 2027-01-04 10:00 · Collation AM · Yogourt grec et pomme — non renseigné
- 2027-01-04 12:00 · Dîner · Muffins aux œufs et pita — non renseigné
- 2027-01-04 16:30 · Avant entraînement · Banane et beurre d’arachide — non renseigné
- 2027-01-04 19:00 · Souper · Poulet citron-origan et orzo — non renseigné
- 2027-01-05 07:00 · Déjeuner · Omelette épinards et feta — non renseigné
- 2027-01-05 12:00 · Dîner · Restants de poulet citron-origan — non renseigné
- 2027-01-05 15:30 · Collation PM · Cottage et petits fruits — non renseigné
- 2027-01-05 19:00 · Après entraînement · Lait au chocolat — non renseigné
- 2027-01-05 19:30 · Souper · Saumon, quinoa et brocoli — non renseigné
- 2027-01-06 12:00 · Dîner · Sandwich au poulet du café — remplacé (au lieu de « Restants de saumon en bol ») · analysé (incertitude medium)
- 2027-01-06 15:30 · Collation PM · Hummus et crudités — non renseigné
- 2027-01-06 18:00 · Souper · Chili de lentilles et dinde — non renseigné
- 2027-01-06 · Collation PM · Bol de riz, poulet teriyaki et brocoli — hors menu · analysé (incertitude medium) — « Bol de riz, poulet teriyaki et brocoli »
- 2027-01-06 · Collation PM · Pâtes chez des amis — hors menu · analysé (incertitude medium) — « Pâtes sauce rosée, saucisse italienne »
- 2027-01-06 · Collation PM · Salade de quinoa, pois chiches et feta au citron — hors menu · À ANALYSER

## 12. Programmation actuellement prévue pour la semaine suivante (S4, id `w4`)

#### 11 janv. — Endurance & Stability (Endurance & Stability)  `id: w4-mon`
Objectif : Développer la base aérobie et la stabilité du tronc · Durée : 60 min · RPE cible : 5
- Échauffement : 5 min marche rapide ou course très facile ; Leg swings, hip openers, ankle rocks — 2 min
- **Course Zone 2** (Zone 2) — Allure conversationnelle, respiration nasale si possible.
  - Run Zone 2 `w4-mon-run` : 1 × 3200 m, 1200 s, allure 6:15-6:45/km, FC Z2 (135-150)
- **Circuit tronc** (Rounds, 2 rounds) — Contrôle, qualité de mouvement, 30 s de transition.
  - Dead bug `w4-mon-deadbug` : 2 × 10 reps, tempo lent — Bas du dos plaqué au sol
  - Side plank `w4-mon-sideplank` : 2 × 30 s — Chaque côté
  - Pallof press `w4-mon-pallof` : 2 × 12 reps, Élastique moyen
  - Copenhagen plank `w4-mon-copenhagen` : 2 × 20 s
- **Mobilité** (Mobilité)
  - Mobilité hanches & thoracique `w4-mon-mob` : 1 × 480 s — 90/90, couch stretch, open books
- Retour au calme : Respiration 4-6 : 2 min

#### 12 janv. — Strength & Power (Strength & Power)  `id: w4-tue`
Objectif : Force générale, haut du corps et puissance · Durée : 70 min · RPE cible : 6
- Échauffement : Rameur 5 min progressif ; Barbell complex à vide : 2 tours
- **Puissance** (Olympic lifting) — Vitesse avant la charge.
  - Power clean `w4-tue-clean` : 4 × 3 reps, 35 kg, RPE 7, repos 90 s
- **Force bas du corps** (Strength)
  - Back squat `w4-tue-squat` : 3 × 5 reps, 50 kg, RPE 6, repos 150 s, tempo 30X1
- **Force haut du corps (superset)** (Strength) — Alterner A1 et A2.
  - Strict press `w4-tue-press` : 4 × 6 reps, 25 kg, RPE 8, repos 60 s
  - Pull-ups `w4-tue-pullup` : 4 × 4 reps, repos 90 s — Strict
- **Accessoires** (Strength)
  - Romanian deadlift `w4-tue-rdl` : 3 × 10 reps, 42.5 kg, RPE 7, repos 90 s
  - DB row `w4-tue-dbrow` : 3 × 10 reps, 16 kg, repos 60 s
- Retour au calme : Étirements dorsaux et ischios 5 min

#### 14 janv. — Hybrid CrossFit (Hybrid CrossFit)  `id: w4-thu`
Objectif : Gymnastique, conditioning et maintien HYROX · Durée : 65 min · RPE cible : 6
- Échauffement : SkiErg 4 min facile ; Kip swings, scap pull-ups, air squats : 2 tours
- **Gymnastique** (EMOM, 8 min) — EMOM : minutes impaires T2B, minutes paires hollow hold.
  - Toes-to-bar `w4-thu-t2b` : 4 × 6 reps
  - Hollow hold `w4-thu-hollow` : 4 × 30 s
- **Metcon hybride** (AMRAP, 12 min) — Allure soutenable, transitions rapides.
  - Wall balls `w4-thu-wb` : 1 × 15 reps, 6 kg
  - Row `w4-thu-row` : 1 × 250 m
  - Burpee broad jumps `w4-thu-bbj` : 1 × 8 reps
  - Farmer carry `w4-thu-farmer` : 1 × 24 kg, 50 m
- **Sled** (HYROX) — Poussée basse, pas courts.
  - Sled push `w4-thu-sled` : 3 × 80 kg, 20 m, repos 90 s
- Retour au calme : Marche 3 min ; Étirements quadriceps et mollets


## Format de réponse attendu

Réponds avec un bloc de code JSON unique au format suivant (les « id » existants doivent être conservés ; crée des id nouveaux et uniques pour les nouveaux éléments) :

```json
{
  "format": "hybrid2027.adjustment",
  "schemaVersion": "1.0",
  "programId": "demo-hybrid-4s",
  "basedOnVersion": 1,
  "summary": "Résumé en une ou deux phrases",
  "changes": [
    { "target": "<id séance ou exercice>", "change": "Back squat 4×5 @ 62,5 kg (au lieu de 60)", "reason": "RPE réel 7 pour 8 prévu" }
  ],
  "weeks": [
    {
      "number": 4,
      "id": "<id de semaine existant>",
      "label": "…",
      "sessions": [
        {
          "id": "<id séance>", "day": 1, "name": "Endurance & Stability", "type": "Endurance & Stability",
          "objective": "…", "estimatedDurationMin": 60, "targetRPE": 6,
          "warmup": ["…"],
          "blocks": [
            { "id": "<id bloc>", "name": "…", "format": "strength|olympic|gymnastics|emom|amrap|for_time|rounds|intervals|zone2|tempo|continuous_run|hyrox|mobility|recovery",
              "durationMin": 12, "rounds": 4, "timeCapMin": 15, "instructions": "…",
              "exercises": [
                { "id": "<id exercice>", "name": "Back squat", "category": "strength", "sets": 4, "reps": 5, "load": 62.5, "restSec": 150, "targetRPE": 8, "tempo": "30X1", "notes": "…", "alternative": "…" },
                { "id": "<id exercice>", "name": "Run", "category": "run", "sets": 1, "distanceM": 5000, "pace": "6:00/km", "targetHR": "Z2" }
              ] }
          ],
          "cooldown": ["…"], "technicalNotes": "…"
        }
      ]
    }
  ]
}
```
Champs facultatifs lorsqu'ils ne sont pas pertinents. « day » : 1 = lundi … 7 = dimanche. Charges en kg, distances en mètres, durées en secondes. Les séances déjà réalisées ne seront jamais modifiées.