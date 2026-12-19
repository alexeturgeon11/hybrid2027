# HYBRID 2027 — Bilan semaine 3/4
Période : 14 déc. → 20 déc. · Généré le 2026-12-18 10 h 00 min 00 s · Format hybrid2027.weeklyReport v1.6

## Instruction pour le coach IA

> Analyse les résultats de cette semaine en tenant compte des objectifs du programme, de la récupération, des douleurs, des performances et des tendances historiques. Identifie les éléments à maintenir, augmenter, réduire ou remplacer. Pose uniquement les questions réellement nécessaires. Propose ensuite une programmation ajustée pour la semaine suivante dans le format JSON compatible avec HYBRID 2027. Explique brièvement les raisons de chaque modification. Les entraînements supplémentaires (additionalSessions) ont été ajoutés spontanément, hors prescription : ils comptent dans la charge, les volumes et la récupération, mais pas dans l’adhérence au programme.

## 1. Contexte et objectifs du programme

- Programme : **Démo — Hybrid 4 semaines** (`demo-hybrid-4s`, version 1)
- Dates : 2026-11-30 → 2026-12-27 · 4 semaines · Phase actuelle : Démonstration
- Objectifs : Force générale et du haut du corps ; Puissance (haltérophilie) ; Gymnastique CrossFit ; Endurance aérobie et course ; Maintien des acquis HYROX ; Stabilité du tronc et prévention des blessures
- Instructions générales : DONNÉES FICTIVES DE DÉMONSTRATION. 3 séances par semaine. Prioriser la qualité technique. En cas de douleur > 3/10, réduire la charge ou remplacer l’exercice.
- Critères de progression : Augmenter de 2,5 kg si toutes les séries sont réalisées à RPE ≤ cible ; Maintenir si RPE réel = cible ; Réduire de 5 % si RPE réel > cible + 1 ou douleur
- Profil : athlète hybride (CrossFit, HYROX), 3 séances structurées/semaine. Objectif : condition physique polyvalente et bonne énergie quotidienne, pas l’intensité maximale ni la perte de poids.

## 2. Semaine analysée : 3

- Séances prévues : 3 · complétées : 1 · modifiées : 1 · sautées : 0 · non réalisées : 1 · en cours : 0 · à venir : 0
- Bilan réel : 2/3 séance(s) programmée(s) réalisée(s) · +3 séance(s) supplémentaire(s) · 5 entraînement(s) réalisé(s) au total · adhérence au programme 67 % (supplémentaires exclues)
- Entraînements supplémentaires (ajoutés spontanément, non prescrits) : 3 réalisé(s) · durée 115 min (renseignée pour 3/3) · charge 685 (calculable pour 3/3)
- Totaux toutes séances : durée 239 min (renseignée 5/5) · charge réelle (durée × RPE) 1760 (calculable 5/5) · volume 5372 kg · course 8.80 km
- Volume (séances programmées) : 4572 kg soulevés (charge × reps), 35 séries réalisées, course 5.60 km, ergomètres non renseigné
- Durée totale : 124 min (durée réelle renseignée pour 2/2 séance(s) terminée(s) ; les durées non renseignées ne sont pas estimées) · RPE moyen prévu 7 vs réel 8.5 (écart 1.5)

## 3. Programmation prévue

#### 14 déc. — Endurance & Stability (Endurance & Stability)  `id: w3-mon`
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

#### 15 déc. — Strength & Power (Strength & Power)  `id: w3-tue`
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

#### 17 déc. — Hybrid CrossFit (Hybrid CrossFit)  `id: w3-thu`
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

#### 14 déc. — Endurance & Stability : **Complété**
- Check-in : énergie physique 3/5, mentale 2/5, sommeil 2/5, récup. musculaire 3/5, motivation 4/5, douleur : non
- Run Zone 2 : 1/1 séries [5600m 35:52]
- Dead bug : 3/3 séries [9 | 10 | 9]
- Side plank : 3/3 séries [0:40 | 0:41 | 0:40]
- Pallof press : 3/3 séries [12 | 12 | 12]
- Copenhagen plank : 3/3 séries [0:20 | 0:20 | 0:19]
- Mobilité hanches & thoracique : 1/1 séries [7:46]
- Après (réalisée le 2026-12-14) : RPE 7/10 (prévu 6), énergie 3/5, plaisir 3/5, douleur 0/10, durée 55 min, FC moy 142, sensations : Courbatures légères
#### 15 déc. — Strength & Power : **Modifié**
- Check-in : énergie physique 3/5, mentale 2/5, sommeil 2/5, récup. musculaire 3/5, motivation 4/5, douleur : oui (Épaule droite 3/10 — Gêne en haut du strict press (fictif))
- Power clean : 5/5 séries [3 @42.5kg | 3 @42.5kg | 3 @42.5kg | 3 @42.5kg | 3 @42.5kg]
- Back squat : 4/4 séries [5 @65kg | 5 @65kg | 5 @65kg | 5 @65kg]
- Strict press : 3/4 séries [✗ | 5 @32.5kg | 5 @32.5kg | 6 @32.5kg]
- Pull-ups : 3/4 séries [6 | ✗ | 7 | 7]
- Romanian deadlift : 3/3 séries [10 @55kg | 10 @55kg | 10 @55kg]
- DB row : 3/3 séries [10 @16kg | 10 @16kg | 9 @16kg]
- Après (réalisée le 2026-12-15) : RPE 10/10 (prévu 8), énergie 3/5, plaisir 3/5, douleur 3/10, durée 69 min, sensations : Courbatures légères
  - Commentaire : Séance plus difficile que prévu, semaine stressante (fictif).
#### 17 déc. — Hybrid CrossFit : **Non réalisée**

### Entraînements supplémentaires (non prescrits, hors adhérence)

#### 17 déc. — Force bonus (Musculation) : **supplémentaire**
- Check-in : énergie physique 4/5, mentale —/5, sommeil —/5, récup. musculaire —/5, motivation —/5, douleur : non
- Back squat : 2/2 séries [5 @80kg | 5 @80kg]
- Après (réalisée le 2026-12-17) : RPE 7/10, énergie —/5, plaisir —/5, douleur —/10, durée 30 min
#### 18 déc. — Vélo du soir (modifié) (Vélo) : **supplémentaire**
- Check-in : non renseigné
- Après (réalisée le 2026-12-18) : RPE 6/10, énergie —/5, plaisir —/5, douleur —/10, durée 50 min
#### 18 déc. — Endurance & Stability (Course) : **supplémentaire**
- Check-in : non renseigné
- Run Zone 2 : 1/1 séries [3200m 20:00]
- Dead bug : 0/2 séries [✗ | ✗]
- Side plank : 0/2 séries [✗ | ✗]
- Pallof press : 0/2 séries [✗ | ✗]
- Copenhagen plank : 0/2 séries [✗ | ✗]
- Mobilité hanches & thoracique : 0/1 séries [✗]
- Après (réalisée le 2026-12-18) : RPE 5/10, énergie —/5, plaisir —/5, douleur —/10, durée 35 min

## 5. Indicateurs Wellness de la semaine

- Indicateur (règles indicatives, non médicales) : **Jaune** — Qualité de sommeil moyenne basse (2.2/5). Stress perçu élevé (4.0/5).
- Énergie avant séance 3.3/5 · après 3/5 · motivation 4/5 · plaisir à l’entraînement 3/5
- Sommeil : qualité 2/5, durée 6.5 h · Stress 4/5 · Charge mentale 4/5 · Récupération musculaire 3/5
- Humeur 3/5 · fatigue générale matin 3/5 / soir non renseigné · fatigue musculaire 3/5 · douleurs au réveil non renseigné
- FC repos 59 bpm (référence 55 bpm) · HRV 53 ms (référence 59 ms)
- Jours de suivi renseignés : 2/7 · check-ins avant séance : 3
- Douleurs :
  - 2026-12-14 · Carte corporelle : Mollet gauche 3/10
  - 2026-12-15 · Check-in · Strength & Power : Épaule droite 3/10 — Gêne en haut du strict press (fictif)
  - 2026-12-15 · Après séance · Strength & Power : 3/10 — Séance plus difficile que prévu, semaine stressante (fictif).
  - 2026-12-16 · Carte corporelle : Mollet gauche 2/10

## Check-ins quotidiens (Wellness)

- 2026-12-15 : sommeil 6 h 36 · qualité sommeil 2/5 · énergie réveil 3/5 · fatigue matin 3/5 · fatigue musculaire 3/5 · motivation 4/5 · HRV 54 ms · FC repos 59 · énergie 3/5 · stress 4/5 · charge mentale 4/5 · humeur 3/5
- 2026-12-17 : sommeil 6 h 30 · qualité sommeil 2/5 · énergie réveil 3/5 · fatigue matin 3/5 · fatigue musculaire 3/5 · motivation 4/5 · HRV 51 ms · FC repos 58 · énergie 3/5 · stress 4/5 · charge mentale 4/5 · humeur 3/5

_Valeurs absentes = non renseignées (jamais 0). Échelles : fatigue, stress, charge mentale, tensions 5 = élevé ; énergie, humeur, sommeil, motivation 5 = excellent._

## Activités de récupération

- Bottes de compression (Compression) : 1 fois sur 1 jour(s) · 30 min (durée renseignée 1/1)
- Foam roller (Relâchement musculaire) : 1 fois sur 1 jour(s) · 10 min (durée renseignée 1/1)
- Sauna (Thermothérapie) : 1 fois sur 1 jour(s) · 20 min (durée renseignée 1/1)
- Mobilité (Récupération active) : 1 fois sur 1 jour(s) · 15 min (durée renseignée 1/1)

## Carte corporelle (suivi personnel, non diagnostique)

- Mollet gauche · douleur · actif depuis le 2026-12-12 — intensité initiale 4, dernière 2 · déclencheur possible : course
  - Observations de la semaine : 2026-12-14 3/10 (au réveil) ; 2026-12-16 2/10 (au repos)

## Consultations professionnelles

Aucune consultation réalisée cette semaine.
- À venir : 2026-12-25 Physiothérapie

## Réhabilitation (hors volume sportif)

- Calf raises excentriques (fictif) (v1) · 3 fois par semaine (lun, mer, ven) · prescrit : 3 × 15 · poids du corps
  - Semaine : 3 prévue(s) (objectif 3/sem.) · réalisées 1 · partielles 0 · non réalisées 0 · sans saisie 3
- Tibialis raises (fictif) (v1) · Tous les jours · prescrit : 3 × 12
  - Semaine : 7 prévue(s) · réalisées 3 · partielles 1 · non réalisées 0 · sans saisie 3
- Mobilité cheville (fictif) (v1) · Au besoin · prescrit : 5 min
  - Semaine : 0 prévue(s) · réalisées 1 · partielles 0 · non réalisées 0 · sans saisie 0

## Restrictions d’entraînement

- Limiter temporairement la course (fictif) (nouvelle) · du 2026-12-13 au 2026-12-27 · types : Course · adaptation : Remplacer par du vélo ou du rameur

_La programmation n’a pas été modifiée automatiquement. Merci de tenir compte de ces restrictions dans l’ajustement._

## Readiness (readiness-1.1, indicatif)

- 2026-12-14 : non calculable · couverture 35 % · Données insuffisantes
- 2026-12-15 : 56/100 (Récupération à privilégier) · couverture 90 % · Confiance élevée
- 2026-12-16 : non calculable · couverture 35 % · Données insuffisantes
- 2026-12-17 : 57/100 (Récupération à privilégier) · couverture 90 % · Confiance élevée
- 2026-12-18 : non calculable · couverture 20 % · Données insuffisantes

Références personnelles (28 jours précédents, ≥ 7 mesures) :
- HRV : 57,6 ms (18 mesures) · tendance 7 j 52,8
- FC au repos : 55,9 bpm (18 mesures) · tendance 7 j 58
- Sommeil : 7 h (18 mesures) · tendance 7 j 6,3

_Pondérations = hypothèses de conception. Ni diagnostic, ni autorisation médicale. Restrictions affichées à part, prioritaires._

## Résumés 7 et 28 jours

- readiness : 7 j 53 (n=4) · 28 j 68.2 (n=17)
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
- trainingLoad : 7 j 251.4 (n=7) · 28 j 202.4 (n=18)
- runKm : 7 j 1.3 (n=7) · 28 j 0.5 (n=19)
- recoveryActivities : 7 j 1 (n=7) · 28 j 0.3 (n=28)

## Données pour analyses croisées

28 jours de données sources (2026-11-21 → 2026-12-18) dans le fichier JSON (`crossAnalysis.daily`).

## 6. Progression

- Back squat : meilleure série 5 × 80 kg → 1RM estimé 93.3 kg (précédent 72.9 kg, +20.4 kg)
- Romanian deadlift : meilleure série 10 × 55 kg → 1RM estimé 73.3 kg (précédent 70 kg, +3.3 kg)
- Power clean : meilleure série 3 × 42.5 kg → 1RM estimé 46.8 kg (précédent 46.8 kg, +0 kg)
- Strict press : meilleure série 6 × 32.5 kg → 1RM estimé 39 kg (précédent 39 kg, +0 kg)
- DB row : meilleure série 10 × 16 kg → 1RM estimé 21.3 kg (précédent 21.3 kg, +0 kg)
- Course : 5.60 km, allure moyenne 6:21/km (4 semaines précédentes : non renseignée)

## 7. Comparaison avec les semaines précédentes

| Semaine | Réalisées | Suppl. | Volume (kg) | Course (km) | RPE réel | Énergie avant | Sommeil |
|---|---|---|---|---|---|---|---|
| S3 | 2/3 | +3 | 4572 | 5.6 | 8.5 | 3.33 | 2 |
| S2 | 2/3 | +1 | 4728 | — | 7 | 4 | 3.38 |
| S1 | 3/3 | 0 | 4280 | — | 6.67 | 4 | 4 |

## 8. Questions adaptatives et réponses

1. Une douleur a été enregistrée (Mollet gauche). Est-elle toujours présente ?  
   _Déclencheur : 4 douleur(s) enregistrée(s) cette semaine (max 3/10, Mollet gauche)._  
   **Réponse :** sans réponse
2. Le RPE réel est régulièrement supérieur au RPE prévu. Quelle pourrait en être la raison ?  
   _Déclencheur : RPE réel supérieur au prévu sur 2 séance(s) (écart moyen 1.5)._  
   **Réponse :** sans réponse
3. L’énergie a diminué. As-tu remarqué un changement dans ton sommeil ou ton stress ?  
   _Déclencheur : Énergie avant séance : 4.0 → 3.0 / 5._  
   **Réponse :** sans réponse
4. Une ou plusieurs séances n’ont pas été réalisées. Qu’est-ce qui a empêché de les faire ?  
   _Déclencheur : 0 séance(s) sautée(s), 1 non réalisée(s)._  
   **Réponse :** sans réponse

## 9. Commentaires importants

- Strength & Power : Séance plus difficile que prévu, semaine stressante (fictif).

## 10. Modifications déjà effectuées

- Aucune

## 11. Contraintes de la semaine prochaine

Aucune contrainte signalée.

## 12. Programmation actuellement prévue pour la semaine suivante (S4, id `w4`)

#### 21 déc. — Endurance & Stability (Endurance & Stability)  `id: w4-mon`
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

#### 22 déc. — Strength & Power (Strength & Power)  `id: w4-tue`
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

#### 24 déc. — Hybrid CrossFit (Hybrid CrossFit)  `id: w4-thu`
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