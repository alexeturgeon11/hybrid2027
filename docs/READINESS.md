# Readiness — documentation de l'algorithme `readiness-1.1`

Code : `src/logic/readiness.ts` · Affichage : Wellness › Insights › Readiness, carte compacte sur Aujourd'hui · Export : bilan 1.5, bloc `readiness`.

> **Statut (1.1.5-rc.3)** : pondérations validées par l'utilisatrice. Version **`readiness-1.1`** : seule la référence de la dimension charge change, avec la correction validée (`READINESS-CORRECTION-1.1.md`). Les autres dimensions et toutes les pondérations sont identiques à `readiness-1.0`. Historique des versions : `readiness-1.0` (app 1.1.4 à 1.1.5-rc.2) ; `readiness-1.1` (app 1.1.5-rc.3 et suivantes).

> Outil personnel d'aide à la décision. Ce n'est ni un diagnostic, ni une autorisation médicale à s'entraîner. **Les pondérations et les seuils ci-dessous sont des hypothèses de conception à valider**, et non des seuils médicaux établis.

## 1. Point de départ : l'indicateur existant

Jusqu'à la v1.1.3, l'application affichait un **indicateur de récupération** vert / jaune / rouge, basé sur des règles configurables : douleur ≥ seuil, douleur en aggravation, symptôme inhabituel, RPE réel supérieur au RPE prévu, moyennes basses (énergie, sommeil, récupération musculaire), stress élevé, et HRV / FC au repos sur 7 jours comparées aux semaines précédentes.

Ces règles ne sont pas supprimées. Elles deviennent les **signaux de vigilance** affichés avec le score : mêmes règles, mêmes réglages (⚙︎ › Règles). Un signal rouge garde son message « consultez un professionnel ».

L'application n'affiche plus qu'**un seul indicateur**, le Readiness. Le bloc `recovery.indicator` reste dans le bilan pour la compatibilité.

## 2. Dimensions et pondérations

Chaque dimension n'est comptée qu'une fois. Les mesures qui décrivent la même chose sont moyennées entre elles, jamais additionnées.

| Dimension | Poids | Données utilisées (jour évalué J) |
|---|---|---|
| HRV et FC au repos | 25 % | HRV et FC au repos du matin J, comparées à la référence personnelle. Dans la moyenne, l'HRV compte double et la FC simple. |
| Sommeil | 15 % | Durée et qualité de la nuit précédant J (moyenne des deux) |
| Énergie et fatigue générale | 15 % | Énergie au réveil et fatigue générale du matin (moyenne des deux : même dimension) |
| Fatigue musculaire | 10 % | Fatigue musculaire du matin. À défaut, « récupération musculaire » (champ v1.0). |
| Douleurs | 15 % | Douleur la plus élevée renseignée : au réveil (J), ou observation « Douleur » de la carte corporelle à J ou J-1 |
| Stress et charge mentale | 10 % | Check-in du soir J-1 (moyenne des deux) |
| Charge d'entraînement récente | 10 % | Charge des 7 jours précédant J ÷ moyenne hebdomadaire des **jours observés** depuis la première séance réalisée (D0), dans la limite des 28 jours précédant J |

Les données suivantes **n'entrent jamais dans le score** :

- **Activités de récupération réalisées** : faire un sauna n'augmente pas le score.
- **Phase du cycle menstruel** : aucun effet, ni à la hausse ni à la baisse.
- **Restrictions professionnelles** : affichées séparément, au-dessus du score, et prioritaires.
- **Humeur, motivation et tensions** : redondantes avec d'autres dimensions ou trop indirectes.
- **Énergie générale et fatigue du soir** : elles décrivent la veille, déjà couverte par le stress et la charge.

## 3. Normalisation (sous-score de 0 à 100)

| Mesure | Règle |
|---|---|
| Échelles 1-5 « 5 = favorable » (qualité du sommeil, énergie) | (v − 1) / 4 × 100 |
| Échelles 1-5 « 5 = défavorable » (fatigue, stress, charge mentale) | (5 − v) / 4 × 100 |
| HRV | 75 + 250 × écart relatif à la référence, borné à 0-100 (référence = 75 ; +10 % = 100 ; −10 % = 50 ; −30 % = 0) |
| FC au repos | 75 − 6,25 × écart en bpm, borné à 0-100 (+4 bpm = 50 ; +12 bpm = 0 ; −4 bpm = 100) |
| Durée du sommeil | interpolation linéaire : 4 h = 0 ; 5 h = 30 ; 6 h = 55 ; 7 h = 80 ; ≥ 8 h = 100 |
| Douleur (0-10) | 100 − 10 × intensité |
| Charge (rapport aigu / chronique) | ≤ 1,0 = 100 ; 1,5 = 50 ; ≥ 2,0 = 0. Une charge plus basse que d'habitude n'est pas pénalisée. |

**Charge de séance** = durée réelle (min) × RPE de séance (méthode « session-RPE »). Seules les séances réalisées comptent : complétées, modifiées, ou commencées avec un bilan. La charge prévue n'est jamais utilisée.

## 4. Références personnelles

- **Référence** : moyenne des **28 jours précédant** le jour évalué. Le jour lui-même est exclu.
- La référence n'existe qu'à partir de **7 mesures** sur ces 28 jours. Avant, son statut est « en construction » (n / 7) et aucune valeur n'est inventée.
- **Tendance récente** : moyenne des 7 derniers jours, jour évalué compris, à partir de 3 mesures.
- Références calculées pour l'HRV, la FC au repos et la durée du sommeil. Les deux premières entrent dans le score ; la durée du sommeil est normalisée de façon absolue (§3) et sa référence est seulement affichée.
- Le score évolue à mesure que l'historique s'accumule : une dimension devient disponible dès que sa référence l'est.

## 5. Données manquantes et confiance

- Une donnée manquante n'est **jamais comptée comme zéro**. Une dimension sans donnée est exclue du calcul et les poids restants sont renormalisés (score = Σ poids × sous-score / Σ poids disponibles).
- **Couverture** = somme des poids des dimensions disponibles (0-100 %).
- Le score n'est calculé que si la couverture est d'au moins **40 %** et qu'au moins **2 dimensions** sont disponibles. Sinon : « Non calculable ».
- **Douleur** : une douleur de 0/10 est une vraie donnée (sous-score 100). L'absence de saisie rend la dimension indisponible. Un symptôme actif sans observation récente est signalé, mais n'est pas traité comme une absence de douleur.
- **Charge** (`readiness-1.1`) : disponible seulement si :
  - **14 jours au moins** se sont écoulés depuis la première séance réalisée (D0) ; les jours antérieurs à D0 ne sont **jamais** comptés comme du repos ;
  - **4 séances au moins** ont une charge calculable (durée et RPE) ;
  - ces séances représentent **au moins 75 %** des séances réalisées depuis D0 (28 jours au plus) ;
  - la référence n'est **pas nulle**.

  La moyenne hebdomadaire est la somme des charges × 7 ÷ nombre de jours observés. Entre 14 et 27 jours, le détail indique « référence partielle (n jours) » ; à 28 jours, la référence est complète. Avant 14 jours, la dimension est exclue et son poids redistribué.
- Un jour sans séance enregistrée après D0 compte comme un jour sans charge : l'application **ne peut pas distinguer** un repos réel d'un entraînement non enregistré.
- Une charge stable n'est **ni une preuve de récupération physiologique, ni une autorisation de s'entraîner**.

| Confiance | Couverture | Précision affichée |
|---|---|---|
| Élevée | ≥ 75 % | au point près |
| Moyenne | 55-74 % | arrondi à 5 |
| Faible | 40-54 % | arrondi à 5, affiché avec « ≈ » |
| Données insuffisantes | < 40 % ou < 2 dimensions | non calculable |

## 6. Seuils d'interprétation (indicatifs)

| Score | Catégorie |
|---|---|
| 80-100 | Bonne disponibilité |
| 60-79 | Disponibilité modérée |
| 40-59 | Récupération à privilégier |
| 0-39 | Disponibilité faible |
| — | Non calculable |

L'écran Readiness détaille le calcul :

- **Facteurs favorables** : dimensions dont le sous-score est ≥ 75.
- **Points de vigilance** : dimensions dont le sous-score est < 50.
- **Données manquantes**, avec leur raison.
- **Valeurs observées et calculées** de chaque dimension, avec leur date.

## 7. Versionnement et historique

- Chaque score est conservé dans le store IndexedDB `readiness`, sous forme d'instantané : date, version de l'algorithme, score, catégorie, couverture, confiance, sous-scores et entrées.
- Un score déjà conservé avec une **autre version** n'est **jamais recalculé**. L'écran l'affiche avec sa version d'origine, à côté du calcul actuel.
- Un score de la **même version** est mis à jour si les données du jour changent, par exemple lors d'une saisie tardive.
- Toute modification des poids ou des règles change `READINESS_VERSION`. Le passage à `readiness-1.1` (référence de charge) n'a réécrit aucun score `readiness-1.0` conservé.
- Restaurer une sauvegarde restaure les scores avec leurs versions. Une sauvegarde antérieure à la v1.1.4 ne contient aucun score : ils sont calculés avec la version courante, à partir de la première ouverture.

## 8. Export (bilan 1.5)

- Le bloc `readiness.days[]` contient le score de chaque jour avec sa version, ses composantes et leurs entrées, chacune marquée `observed` ou `computed`.
- Le bloc `readiness.references` contient les références personnelles.
- Si « Carte corporelle » est décochée, le score est recalculé sans elle (`recomputedWithoutBodyMap: true`).
- Si « Check-ins quotidiens » est décoché, le bloc est omis (le score en dérive) et une entrée est ajoutée dans `exclusionNotes`.

## 9. Limites méthodologiques

- Les poids et les courbes de normalisation sont des **choix de conception**, sans validation scientifique ou clinique.
- Les données sont en grande partie **subjectives** (échelles 1-5) et dépendent de la régularité de la saisie.
- Une seule mesure d'HRV le matin est sensible aux conditions de mesure : appareil, position, heure, alcool, maladie.
- La charge dépend de la saisie de la durée et du RPE. Les séances non enregistrées dans l'application sont invisibles.
- La moyenne sur 28 jours est un repère individuel, pas une norme. Elle se décale avec un entraînement durable, une maladie ou un changement d'appareil.
- La courbe de sommeil est absolue et ne tient pas compte des besoins individuels.
- Le score n'intègre ni la nutrition, ni l'hydratation, ni la maladie, ni le contexte de vie, au-delà du stress déclaré.
- Il ne remplace ni le ressenti, ni l'avis d'un professionnel, ni les restrictions prescrites.

## 10. Vérifications de la consolidation (RC1)

Chaque point a été relu dans le code (`src/logic/readiness.ts`) et couvert par un test automatisé, sauf mention contraire.

| Point | Comportement vérifié |
|---|---|
| Normalisation | Formules du §3, bornées à 0-100. Test : sous-score 100/100 pour une douleur de 0/10. |
| Observations minimales | Référence à partir de 7 mesures sur 28 jours ; tendance à partir de 3 mesures sur 7 ; charge à partir de 4 séances avec durée et RPE (≥ 75 % des séances). Test V1.1.4 n° 4. |
| Références personnelles | Moyenne des 28 jours précédents, jour évalué exclu. Le test recalcule la moyenne et la compare à l'écran. |
| Redistribution des poids | Une dimension absente est retirée ; score = Σ poids × sous-score / Σ poids disponibles. Les poids ne sont jamais modifiés. |
| Couverture réelle avant redistribution | `coverage` = somme des poids **disponibles** avant redistribution. Elle est affichée et exportée. Test : retirer la douleur fait passer la couverture de 90 % à 75 %. |
| Conditions empêchant le calcul | Couverture < 40 % **ou** moins de 2 dimensions → « Non calculable », jamais un score. |
| Score peu fiable | Confiance faible (40-54 %) : score arrondi à 5, précédé de « ≈ », avec la mention « Fiabilité limitée » ou « Score peu fiable ». Confiance moyenne : arrondi à 5. |
| Manquant ≠ zéro | Une douleur absente est une dimension indisponible ; une douleur à 0 compte comme 100/100. Une dimension absente n'est jamais comptée comme 0. |
| Observations anciennes | Seules des données récentes sont utilisées : HRV, FC, sommeil, énergie et fatigue du matin J ; douleur à J ou J-1 ; stress de J-1 au soir. Une mesure plus ancienne n'est jamais reportée sur un jour sans donnée. |
| Semaines de repos et deload | Une charge des 7 derniers jours plus basse que d'habitude (rapport ≤ 1) donne 100 : une semaine allégée n'est pas pénalisée. Au retour, le rapport peut dépasser 1 et réduire ce sous-score de façon limitée (10 % du poids). |
| Fenêtres de 7 et 28 jours | La fenêtre aiguë (J-7 à J-1) est **incluse** dans la fenêtre chronique. **`readiness-1.1`** : la fenêtre chronique est limitée aux jours observés depuis D0 (14 à 28 jours) et ramenée à 7 jours (× 7 ÷ n). Le biais de début d'historique de la version 1.0 est corrigé. Tests : `scripts/test-readiness.ts` (historique de 3, 7, 14, 21 et 28 jours ; hausse ; baisse ; séances incomplètes ; référence nulle). |
| Modifications de l'historique | Une saisie tardive ou une correction recalcule l'instantané du jour **de la même version** lors de la synchronisation (120 derniers jours). Un score d'une **autre version** n'est jamais réécrit. Au-delà de 120 jours, l'instantané reste tel quel ; l'écran recalcule à l'affichage. |
| Douleurs importantes et restrictions | Les signaux de vigilance (douleur ≥ seuil, aggravation, symptôme inhabituel) apparaissent sur la carte compacte et dans le détail, **même si le score est élevé ou non calculable**. Les restrictions sont affichées au-dessus, séparément. Test V1.1.4 n° 13. |
| Aucune autorisation médicale | La mention « Outil personnel d'aide à la décision, pas une autorisation médicale » figure sur la carte compacte, le détail et l'export. |
| Programmation | Aucun calcul ne modifie la programmation. Test V1.1.4 n° 19. |

## 11. Questions encore ouvertes (après utilisation réelle)

La correction de la charge (`readiness-1.1`) est appliquée. Aucune autre modification n'est prévue avant d'avoir recueilli des données réelles (gel fonctionnel).

1. **Fatigue musculaire** : faut-il la fusionner avec « Énergie et fatigue générale », ou est-elle bien distincte pour l'entraînement ?
2. **Fenêtre de la douleur** (J et J-1) et pénalité linéaire : faut-il une pénalité plus forte au-delà de 6/10 ?
3. **Seuil de calcul** : la couverture minimale de 40 % est-elle adaptée ?
4. **Charge** : la courbe aiguë / chronique (1,5 → 50) est-elle pertinente ?
