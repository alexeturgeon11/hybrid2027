# HYBRID 2027 — Bilan semaine 1/2
Période : 4 janv. → 10 janv. · Généré le 2026-12-23 17 h 42 min 03 s · Format hybrid2027.weeklyReport v1.12

## Instruction pour le coach IA

> Analyse les résultats de cette semaine en tenant compte des objectifs du programme, de la récupération, des douleurs, des performances et des tendances historiques. Identifie les éléments à maintenir, augmenter, réduire ou remplacer. Pose uniquement les questions réellement nécessaires. Propose ensuite une programmation ajustée pour la semaine suivante dans le format JSON compatible avec HYBRID 2027. Explique brièvement les raisons de chaque modification. Analyse ensemble l’entraînement, la récupération et la nutrition lorsque ces données sont présentes et suffisantes, en les reliant par date. Décris des faits et des tendances : une association n’est jamais une preuve de cause. Tiens compte de la couverture : une journée non renseignée, partielle ou en attente d’analyse n’est ni un jeûne ni un oubli, et un total partiel est un minimum. Un jour sans séance enregistrée n’est un repos que s’il était prévu ; sinon, l’activité est indéterminée. Si les données ne suffisent pas, dis-le au lieu de conclure. Priorités : performance, énergie, récupération, santé et plaisir, jamais le poids. Propose peu d’ajustements, réalistes, chacun relié à une observation du bilan, sans recommandation médicale. Ce sont des propositions : l’utilisatrice décide.

## 1. Contexte et objectifs du programme

- Programme : **EXEMPLE FICTIF — Hybrid 1 semaine** (`hybrid2027-exemple-1s`, version 2)
- Dates : 2027-01-04 → 2027-01-10 · 2 semaines · Phase actuelle : Fondations
- Objectifs : Force générale ; Endurance aérobie ; Maintien HYROX ; Stabilité du tronc
- Instructions générales : Exemple fictif. 3 séances par semaine. Priorité à la qualité technique. Si douleur > 3/10 : réduire la charge ou utiliser l'alternative.
- Critères de progression : +2,5 kg si toutes les séries sont réussies à RPE ≤ cible ; Maintenir si RPE réel = cible ; -5 % si RPE réel > cible + 1 ou douleur
- Profil : athlète hybride (CrossFit, HYROX), 3 séances structurées/semaine. Objectif : condition physique polyvalente et bonne énergie quotidienne, pas l’intensité maximale ni la perte de poids.

## 2. Semaine analysée : 1

- Séances prévues : 3 · complétées : 0 · modifiées : 1 · sautées : 0 · non réalisées : 0 · en cours : 0 · à venir : 2
- Bilan réel : 1/3 séance(s) programmée(s) réalisée(s) · +0 séance(s) supplémentaire(s) · 1 entraînement(s) réalisé(s) au total · adhérence au programme 33 % (supplémentaires exclues)
- Totaux toutes séances : durée non renseigné (renseignée 0/1) · charge réelle (durée × RPE) non renseigné (calculable 0/1) · volume 0 kg · course 5 km
- Volume (séances programmées) : 0 kg soulevés (charge × reps), 1 séries réalisées, course 5 km, ergomètres non renseigné
- Durée totale : non renseigné (durée réelle renseignée pour 0/1 séance(s) terminée(s) ; les durées non renseignées ne sont pas estimées) · RPE moyen prévu 6 vs réel 6 (écart 0)

## 3. Programmation prévue

#### 4 janv. — Endurance & Stability (Endurance & Stability)  `id: w1-mon`
Objectif : Base aérobie et stabilité du tronc · Durée : 60 min · RPE cible : 6
- Échauffement : 5 min de marche rapide ; Leg swings et ankle rocks, 2 min
- **Course Zone 2** (Zone 2) — Allure conversationnelle.
  - Run Zone 2 `w1-mon-run` : 1 × 5000 m, 1950 s, allure 6:15-6:45/km, FC Z2 (135-150)
- **Circuit tronc** (Rounds, 3 rounds) — 30 s de transition entre les exercices.
  - Dead bug `w1-mon-deadbug` : 3 × 10 reps, tempo lent — Bas du dos plaqué au sol
  - Side plank `w1-mon-sideplank` : 3 × 30 s — Chaque côté
  - Pallof press `w1-mon-pallof` : 3 × 12 reps, Élastique moyen
- **Mobilité** (Mobilité)
  - Mobilité hanches & thoracique `w1-mon-mob` : 1 × 480 s
- Retour au calme : Respiration 4-6, 2 min

#### 5 janv. — Strength & Power (Strength & Power)  `id: w1-tue`
Objectif : Force générale, haut du corps et puissance · Durée : 70 min · RPE cible : 8
- Échauffement : Rameur 5 min progressif ; Barbell complex à vide, 2 tours
- **Puissance** (Olympic lifting)
  - Power clean `w1-tue-clean` : 5 × 3 reps, 40 kg, RPE 7, repos 90 s
- **Force bas du corps** (Strength)
  - Back squat `w1-tue-squat` : S1 5 reps, 55 kg, RPE 6, repos 150 s | S2 5 reps, 60 kg, RPE 7, repos 150 s | S3 5 reps, 60 kg, RPE 8, repos 150 s | S4 5 reps, 60 kg, RPE 8, repos 150 s, tempo 30X1
- **Haut du corps (superset)** (Strength) — Alterner A1 et A2.
  - Strict press `w1-tue-press` : 4 × 6 reps, 30 kg, RPE 8, repos 60 s
  - Pull-ups `w1-tue-pullup` : 4 × 5-6 reps, repos 90 s
- Retour au calme : Étirements dorsaux et ischios, 5 min

#### 7 janv. — Hybrid CrossFit (Hybrid CrossFit)  `id: w1-thu`
Objectif : Gymnastique, conditioning et maintien HYROX · Durée : 65 min · RPE cible : 8
- Échauffement : SkiErg 4 min facile
- **Gymnastique** (EMOM, 10 min) — Minutes impaires : T2B ; minutes paires : hollow hold.
  - Toes-to-bar `w1-thu-t2b` : 5 × 6 reps
  - Hollow hold `w1-thu-hollow` : 5 × 30 s
- **Metcon** (AMRAP, 16 min)
  - Wall balls `w1-thu-wb` : 1 × 15 reps, 6 kg
  - Row `w1-thu-row` : 1 × 250 m
  - Burpee broad jumps `w1-thu-bbj` : 1 × 8 reps
- **Intervalles SkiErg** (Intervalles, 6 rounds)
  - SkiErg `w1-thu-ski` : 6 × 40 s, RPE 8
- **Sled** (HYROX)
  - Sled push `w1-thu-sled` : 4 × 80 kg, 20 m, repos 90 s
- Retour au calme : Marche 3 min ; Étirements quadriceps et mollets


## 4. Résultats réels

#### 4 janv. — Endurance & Stability : **Modifié**
- Check-in : non renseigné
- Run Zone 2 : 1/1 séries [5000m 32:30]
- Dead bug : 0/3 séries [✗ | ✗ | ✗]
- Side plank : 0/3 séries [✗ | ✗ | ✗]
- Pallof press : 0/3 séries [✗ | ✗ | ✗]
- Mobilité hanches & thoracique : 0/1 séries [✗]
- Après (réalisée le 2026-12-23) : RPE 6/10 (prévu 6), énergie —/5, plaisir —/5, douleur —/10, durée non renseignée
#### 5 janv. — Strength & Power : **À venir**
#### 7 janv. — Hybrid CrossFit : **À venir**

## 5. Indicateurs Wellness de la semaine

- Indicateur (règles indicatives, non médicales) : **Vert** — Aucun signal d'alerte sur 1 relevé(s) des 7 derniers jours.
- Énergie avant séance non renseigné · après non renseigné · motivation non renseigné · plaisir à l’entraînement non renseigné
- Sommeil : qualité non renseigné, durée non renseigné · Stress non renseigné · Charge mentale non renseigné · Récupération musculaire non renseigné
- Humeur non renseigné · fatigue générale matin non renseigné / soir non renseigné · fatigue musculaire non renseigné · douleurs au réveil non renseigné
- FC repos non renseigné (référence non renseigné) · HRV non renseigné (référence non renseigné)
- Jours de suivi renseignés : 0/7 · check-ins avant séance : 0
- Douleurs : aucune enregistrée

## Check-ins quotidiens (Wellness)

Aucun check-in quotidien cette semaine.

_Valeurs absentes = non renseignées (jamais 0). Échelles : fatigue, stress, charge mentale, tensions 5 = élevé ; énergie, humeur, sommeil, motivation 5 = excellent._

## Activités de récupération

Aucune activité de récupération enregistrée.

## Carte corporelle (suivi personnel, non diagnostique)

Aucun symptôme localisé suivi cette semaine.

## Consultations professionnelles

Aucune consultation réalisée cette semaine.

## Réhabilitation (hors volume sportif)

Aucune prescription active.

## Restrictions d’entraînement

Aucune restriction cette semaine.

_La programmation n’a pas été modifiée automatiquement. Merci de tenir compte de ces restrictions dans l’ajustement._

## Readiness (readiness-1.1, indicatif)


Références personnelles (28 jours précédents, ≥ 7 mesures) :
- HRV : en construction (0 mesure(s)) · tendance 7 j —
- FC au repos : en construction (0 mesure(s)) · tendance 7 j —
- Sommeil : en construction (0 mesure(s)) · tendance 7 j —

_Pondérations = hypothèses de conception. Ni diagnostic, ni autorisation médicale. Restrictions affichées à part, prioritaires._

## Résumés 7 et 28 jours

- readiness : 7 j — (n=0) · 28 j — (n=0)
- hrv : 7 j — (n=0) · 28 j — (n=0)
- restingHR : 7 j — (n=0) · 28 j — (n=0)
- sleepHours : 7 j — (n=0) · 28 j — (n=0)
- sleepQuality : 7 j — (n=0) · 28 j — (n=0)
- wakeEnergy : 7 j — (n=0) · 28 j — (n=0)
- fatigueMorning : 7 j — (n=0) · 28 j — (n=0)
- muscleFatigue : 7 j — (n=0) · 28 j — (n=0)
- wakePain : 7 j — (n=0) · 28 j — (n=0)
- stress : 7 j — (n=0) · 28 j — (n=0)
- mentalLoad : 7 j — (n=0) · 28 j — (n=0)
- mood : 7 j — (n=0) · 28 j — (n=0)
- bodyMapPainMax : 7 j — (n=0) · 28 j — (n=0)
- trainingLoad : 7 j — (n=0) · 28 j — (n=0)
- runKm : 7 j 5 (n=1) · 28 j 5 (n=1)
- recoveryActivities : 7 j 0 (n=7) · 28 j 0 (n=28)
- consumedKcal : 7 j — (n=0) · 28 j — (n=0)
- consumedProteinG : 7 j — (n=0) · 28 j — (n=0)
- consumedCarbsG : 7 j — (n=0) · 28 j — (n=0)
- consumedFatG : 7 j — (n=0) · 28 j — (n=0)
- waterMl : 7 j — (n=0) · 28 j — (n=0)

## Données croisées par jour (28 jours)

2026-11-26 → 2026-12-23 · 1 jour(s) avec une séance ou une saisie sur 28. « — » = non renseigné (jamais 0) ; « ≥ » = total partiel, donc un minimum. Un jour ou une colonne absents n’ont aucune valeur. Une association entre deux colonnes ne prouve pas une cause.

| Jour | Type de jour | Séances |
|---|---|---|
| 2026-12-23 (en cours) | entraînement | 1 |

Jours d’entraînement et repos prévus (moyenne si n ≥ 3 ; apports des journées complètes seulement). 27 journée(s) indéterminée(s), sans séance enregistrée ni repos prévu confirmé, exclue(s) de cette comparaison :

| Mesure | Entraînement (1 j) | Repos prévu (0 j) |
|---|---|---|

## 6. Progression

- Charges : aucune série chargée enregistrée cette semaine
- Course : 5 km, allure moyenne 6:30/km (4 semaines précédentes : 6:30/km)

## 8. Questions adaptatives et réponses

1. Peu de données Wellness cette semaine. Comment te sentais-tu globalement ?  
   _Déclencheur : Aucun check-in ni suivi quotidien cette semaine._  
   **Réponse :** sans réponse
2. As-tu des contraintes particulières la semaine prochaine ?  
   _Déclencheur : Question systématique si moins de 4 questions._  
   **Réponse :** sans réponse

## 10. Modifications déjà effectuées

- Aucune

## 11. Contraintes de la semaine prochaine

Aucune contrainte signalée.

## 12. Programmation actuellement prévue pour la semaine suivante (S2, id `w2`)

#### 11 janv. — Endurance & Stability (Endurance & Stability)  `id: w2-mon`
Objectif : Base aérobie et stabilité du tronc · Durée : 60 min · RPE cible : 6
- Échauffement : 5 min de marche rapide
- **Course Zone 2** (Zone 2)
  - Run Zone 2 `w2-mon-run` : 1 × 5400 m, 2100 s, allure 6:15-6:45/km, FC Z2 (135-150)
- **Circuit tronc** (Rounds, 3 rounds)
  - Dead bug `w2-mon-deadbug` : 3 × 12 reps
  - Side plank `w2-mon-sideplank` : 3 × 35 s

#### 12 janv. — Strength & Power (Strength & Power)  `id: w2-tue`
Objectif : Force générale et puissance · Durée : 70 min · RPE cible : 8
- **Puissance** (Olympic lifting)
  - Power clean `w2-tue-clean` : 5 × 3 reps, 42.5 kg, RPE 7, repos 90 s
- **Force** (Strength)
  - Back squat `w2-tue-squat` : 4 × 5 reps, 62.5 kg, RPE 8, repos 150 s, tempo 30X1
  - Landmine press `w2-tue-landmine` : 4 × 8 reps, 15 kg, repos 60 s — Par bras

#### 14 janv. — Hybrid CrossFit (Hybrid CrossFit)  `id: w2-thu`
Objectif : Conditioning et maintien HYROX · Durée : 60 min · RPE cible : 8
- **For Time** (For Time, cap 14 min) — 21-15-9
  - Wall balls `w2-thu-wb` : S1 21 reps, 6 kg | S2 15 reps, 6 kg | S3 9 reps, 6 kg
  - Chest-to-bar pull-ups `w2-thu-c2b` : 3 × 21-15-9 reps
- **Sled** (HYROX)
  - Sled push `w2-thu-sled` : 4 × 85 kg, 20 m, repos 90 s


## Format de réponse attendu

Réponds avec un bloc de code JSON unique au format suivant (les « id » existants doivent être conservés ; crée des id nouveaux et uniques pour les nouveaux éléments) :

```json
{
  "format": "hybrid2027.adjustment",
  "schemaVersion": "1.0",
  "programId": "hybrid2027-exemple-1s",
  "basedOnVersion": 2,
  "summary": "Résumé en une ou deux phrases",
  "changes": [
    { "target": "<id séance ou exercice>", "change": "Back squat 4×5 @ 62,5 kg (au lieu de 60)", "reason": "RPE réel 7 pour 8 prévu" }
  ],
  "weeks": [
    {
      "number": 2,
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