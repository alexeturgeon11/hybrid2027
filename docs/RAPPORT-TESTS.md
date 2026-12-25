# Rapport de tests consolidé — V1.1 Training & Wellness RC4 (`1.1.5-rc.4`), complété pour la RC5, le bloc Nutrition quotidienne (`1.2.1-rc.1`) et le bloc Nutrition intelligente (`1.2.3-rc.4`)

## 0000000000000000000000000000. Version stable `1.2.12` (2026-12-25)

Build `1.2.12-my30ln7w`. `index.html` identique à la `1.2.12-rc.2` validée, au numéro près (comparaison directe). Suites complètes, sans relance : **Chromium 44/44 étapes, 852/852 vérifications** ; **WebKit 44/44, 851/851**. TypeScript OK. CI GitHub (Chromium) du commit `24114c6` : **réussie** ([exécution](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51792231267)).

## 000000000000000000000000000. Copie pour Walmart en parties de 15 (`1.2.12-rc.2`, 2026-12-25)

Build `1.2.12-rc.2-my2zpcvb`. Suites complètes, sans relance : **Chromium 44/44 étapes, 852/852 vérifications** ; **WebKit 44/44, 851/851**. TypeScript OK. La CI GitHub (Chromium) se consulte sur la branche.

Six vérifications ajoutées : parties de 15 au plus, « épinards et feta » compté pour deux, aucun aliment perdu ni répété (y compris après une case cochée ou un rechargement de l'app), copie refusée sans avancer, recommencer. Pendant la mise au point, trois vérifications nouvelles ont échoué à cause du test lui-même (noms fictifs fusionnés par la règle du singulier, comparaison d'une case absente et d'une case décochée) : tests corrigés, application inchangée.

Constat dans l'app Walmart par l'utilisatrice : 20 et 25 aliments acceptés, 15 proposés. Non testé automatiquement : l'app Walmart elle-même.

## 00000000000000000000000000. Copier pour Walmart (`1.2.12-rc.1`, 2026-12-24)

Build `1.2.12-rc.1-my23nzvs`. Suites complètes, sans relance : **Chromium 44/44 étapes, 846/846 vérifications** ; **WebKit 44/44, 845/845**. TypeScript OK. CI GitHub (Chromium) du commit `85dc2ac` : **réussie** ([exécution](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51673860848)).

Huit vérifications ajoutées : `test-famille.ts` (non coché seulement, aucune quantité, virgules et parenthèses, doublons, tout coché, aucune donnée modifiée) et `e2e-v124.mjs` F11b à F11d (copie réelle, suivi des cases, échec de copie annoncé, 320 à 430 px).

Non testé automatiquement : l’app Walmart elle-même, dont la longueur maximale acceptée. La liste du menu exemple compte environ 50 aliments (environ 700 caractères).

## 0000000000000000000000000. Version stable `1.2.11` (2026-12-24)

Build publié : `1.2.11-my1xv9fe`. Code source, schémas et exemples identiques à la `1.2.11-rc.1` validée sur iPhone ; seul le numéro de version change.

| Contrôle | Résultat |
|---|---|
| Suite complète Chromium (locale) | **44/44 étapes, 838/838 vérifications**, sans relance |
| Suite complète WebKit (locale) | **44/44 étapes, 837/837 vérifications**, sans relance |
| TypeScript, contrats JSON (schémas et validation par l'application) | conformes (étapes `typecheck`, `formats`, `v1.2.9-contrats`) |
| Anciens menus 1.0 | acceptés, sans champ ajouté ; menu 1.0 déjà en place complété sans déplacer les repas (`test-mealprep.ts`) |
| Sauvegardes 1.0 à 1.5 | acceptées ; 1.5 de la vraie 1.2.10 restaurée (`e2e-v1211.mjs` P18) ; 1.6 restaurée à l'identique |
| Mise à niveau depuis la 1.2.10 publiée, et récupération | conformes (P1, P19) |
| CI GitHub (Chromium) | commit `6b06940` : **réussie** ([exécution 51651781797](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51651781797)) |

Limite : WebKit ne remplace pas un vrai iPhone ; l'app installée est à vérifier par l'utilisatrice après la publication.

## 000000000000000000000000. Meal Prep (`1.2.11-rc.1`, 2026-12-24)

Suites complètes, sans relance, sur le build `1.2.11-rc.1-my1tpo81` : **Chromium 44/44 étapes, 838/838 vérifications** ; **WebKit 44/44, 837/837**. TypeScript OK.

Le build livré (`my1u2anu`) ajoute ensuite trois retouches visuelles de la fiche d'une préparation (alignement de deux champs, double point, hauteur d'un bouton). Relancés sur ce build, dans les deux moteurs : Meal Prep (23/23) et affichage (9/9). Puis, sur ce même build livré : suite **WebKit complète 44/44, 837/837** en local, et suite **Chromium complète** par la CI GitHub du commit `97a24ab` : **réussie** ([exécution 51634518070](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51634518070) ; la CI ne lance que Chromium).

- **`test-mealprep.ts`** (logique) : contrat 1.1 et 12 refus, menus 1.0, fusion sans doublon, protection des réalisées, suppression, sauvegardes 1.5 et 1.6. A révélé deux défauts, corrigés avant livraison : réimporter le même menu sans section `mealPrep` effaçait les préparations, et l'avertissement manquait à la restauration d'une sauvegarde 1.5.
- **`e2e-v1211.mjs`** (parcours, P1 à P22) :

| Test du mandat | Vérification |
|---|---|
| 1 ancien menu ; 2 plusieurs blocs ; 3 bonnes dates | P2, P3 |
| 4 à 6 confirmation des deux côtés, synchronisation | P4 (P5 : place de la carte) |
| 7, 8 déplacement d'une préparation, d'un bloc | P6 |
| 9 ajout manuel ; 10 quantités | P7, P21 (sans menu) ; P8 |
| 11 persistance | P11 |
| 12 menu modifié ; 13 réalisées protégées | P12, P13, P16, P17 |
| 14 épicerie ; 15 macros et journal | P14, P15 |
| 16 sauvegarde et restauration | P18 |
| 17 migration depuis la stable, récupération | P1 (vraie 1.2.10 publiée), P19 |
| 18 aucun débordement, 320 à 430 px | P20 (40 vues, police large, textes longs) |
| 19 non-régression | suites 1.0 à 1.2.10 |

- **Tests existants adaptés** : numéros attendus seulement (base 11, sauvegarde 1.6, quatre pastilles). Aucune vérification retirée.
- **Limite** : WebKit ne remplace pas un vrai iPhone (DEV-06).

## 00000000000000000000000. Version stable `1.2.10` (2026-12-24)

Suites complètes sur le **build à publier** (`1.2.10-my1o3gm7`), sans relance : **Chromium 41/41 étapes, 759/759 vérifications** ; **WebKit 41/41 étapes, 758/758 vérifications**. TypeScript et compilation OK. CI GitHub du commit `d8fdd37` : **réussie** ([exécution 51608081876](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51608081876)).

**Après la publication (2026-12-24)** : fichiers en ligne identiques, octet pour octet, au commit `554f4f4`. Site réel ouvert dans Chromium et WebKit avec des profils vides : 1.2.10, base v10, objectif long sur plusieurs lignes sans débordement, relance hors ligne, aucune erreur ni requête externe.

- **Identique à la `1.2.10-rc.1` validée sur iPhone par l'utilisatrice le 2026-12-24**, une fois le numéro neutralisé (`index.html` et `sw.js`).
- Par rapport à la 1.2.9 en production : aucun changement dans `schemas/`, `src/db.ts`, `src/logic/` ni `src/types.ts`.
- `main` (`4532540`) entièrement contenue dans la branche.

## 0000000000000000000000. Correctif d'affichage BUG-UI-002 (`1.2.10-rc.1`, 2026-12-24)

Suites complètes sur le **build livré exact** (`1.2.10-rc.1-my1n38pm`), sans relance : **Chromium 41/41 étapes, 759/759 vérifications** ; **WebKit 41/41, 758/758**. TypeScript OK. CI GitHub du commit `86c7a33` : **réussie** ([exécution 51603666417](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51603666417)).

- **Reproduit en 1.2.9** : à 390 px, avec des objectifs longs, la page mesure 884 px et le navigateur la dézoome.
- **`e2e-affichage.mjs` (9)** : objectifs importés par l'interface, 7 largeurs de 320 à 430 px, police large comprise ; texte intégral, dans la carte ; objectifs courts inchangés ; aucun débordement masqué ; données identiques après réouverture ; profil de journée ; tous les onglets avec 609 textes allongés à 320 et 390 px. U5 remet l'ancien style et vérifie que le test détecte bien le défaut.
- **Pourquoi les anciens tests ne le voyaient pas** : objectifs courts dans la démo ; de plus, certains comparaient la page à `innerWidth`, qui grandit avec elle quand le téléphone dézoome. Le nouveau test compare à la largeur demandée.
- **Audit complémentaire** (hors suite, WebKit, 320 px, 625 textes allongés, 236 états) : aucun débordement après correction.
- **Limite** : UI-04 (`DECISIONS-FONCTIONNELLES.md` § 3 quaterdecies). WebKit ne remplace pas un vrai iPhone (DEV-06).

## 000000000000000000000. Version stable `1.2.9` : validation technique finale (2026-12-23)

Suites complètes exécutées sur le **build à publier** (`1.2.9-my0s2xzv`), **sans aucune relance**. Comparé à la `1.2.9-rc.2` validée sur iPhone, ce build est identique une fois le numéro de version neutralisé (`index.html` et `sw.js`).

| Contrôle | Résultat |
|---|---|
| **Chromium** | **40/40 étapes, 750/750 vérifications** |
| **WebKit** | **40/40 étapes, 749/749 vérifications** (une de moins : presse-papiers non accessible) |
| TypeScript, compilation | OK ; racine identique à `dist/` |
| Contrats JSON | OK : schémas, exemples et validateurs (`verify-formats`, 33), fichiers abîmés (`test-contrats`, 15) |
| Migration depuis la 1.1.7 en production, conservation des données | OK : `e2e-migration`, départ du fichier identique à celui en ligne (SHA-256 `a71918a4…`, revérifié le jour même) |
| Sauvegarde et restauration | OK : 1.0 à 1.5, fichier abîmé refusé en entier (`e2e-migration` M9, `e2e-v117`, `e2e-import`) |
| Hors ligne, mise à jour du service worker | OK : ancien cache remplacé, serveur en erreur (`e2e-migration` M5, et tests hors ligne par version) |
| Non-régression Training, Wellness, Nutrition, Coaching | OK : étapes 1.0 à 1.2.9 |
| Synchronisation avec `main` | `c8e5a56` entièrement contenue dans la branche, fusion sans conflit |
| CI GitHub, commit `b33133c` | **Réussie** ([exécution 51467515520](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51467515520)) |
| Vrai iPhone | **Validé par l'utilisatrice le 2026-12-23** (`1.2.9-rc.2`) |

**Après la publication (2026-12-23)** : `index.html`, `sw.js`, manifeste et icônes en ligne identiques, octet pour octet, au commit `4532540`. Site réel ouvert dans Chromium et WebKit avec des profils vides : 1.2.9, base v10, service worker actif, relance hors ligne, aucune erreur ni requête externe.

**Reste à voir en conditions réelles** : rappel de pesée le dimanche 27 décembre 2026 (non bloquant) ; mise à jour de l'app installée, seulement possible après la publication (`PUBLICATION-GITHUB.md` § 5 quater, C).

## 00000000000000000000. Annuler un démarrage accidentel (`1.2.9-rc.2`, 2026-12-23)

Suites complètes sur le **build livré exact** (`1.2.9-rc.2-my0qgvd8`), sans relance : **Chromium 40/40 étapes, 750/750 vérifications** ; **WebKit 40/40, 749/749**. Typecheck OK. CI GitHub du commit précédent `f1c210d` (exemples fictifs) : [réussie](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51456245111). CI de la `1.2.9-rc.2` (`0e279a8`) : [réussie](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51460314186).

`e2e-ajustement.mjs`, nouveaux points : A15 action visible et lisible de 320 à 430 px, police large comprise ; A16 confirmation, refus et échec d'enregistrement ; A17 état initial, données et statistiques identiques, aussi après réouverture ; A18 absente dès qu'une série est cochée ; A19 « Refaire » par erreur, réalisation précédente intacte. L'action dans l'import reste couverte par A2, A3 et A12.

Pendant le développement, A15 a révélé un bouton « Reprendre » trop étroit à 320 px ; l'action a été déplacée sous le message, avant la livraison. **Vrai iPhone : validé par l'utilisatrice le 2026-12-23** (`VALIDATION-MANUELLE-V1.2.0.md` § 22, C0).

## 0000000000000000000. Consolidation finale (`1.2.9-rc.1`, 2026-12-23)

Suites exécutées sur le **build livré exact** (`1.2.9-rc.1-my0nr7uz`), étapes en parallèle, **sans aucune relance**.

| Environnement | Résultat |
|---|---|
| **Chromium** | **40/40 étapes, 745/745 vérifications** |
| **WebKit** | **40/40 étapes, 744/744 vérifications** (une de moins : presse-papiers non accessible) |
| `npm run typecheck`, contrats JSON (schémas, exemples, validateurs) | OK |
| CI GitHub (Chromium), commit `6ce856f` | **Réussie** ([exécution 51446745099](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51446745099)) |
| Vrai iPhone | **Non fait** : parcours unique `VALIDATION-MANUELLE-V1.2.0.md` § 22 |

**Nouvelles étapes**
- `e2e-migration.mjs` (13 vérifications dans deux étapes) : départ de la 1.1.7 **identique au fichier servi en ligne**, 251 enregistrements fictifs dans les 17 familles ; mise à niveau, interruption, réouverture, cache, hors ligne, serveur en erreur, retour arrière, version de secours, sauvegardes croisées, deux pages ouvertes, six versions Nutrition intermédiaires. Détail : `MIGRATIONS.md`.
- `test-contrats.ts` (15) : environ 15 000 fichiers abîmés sur les six formats importables ; aucun plantage, aucune donnée modifiée à la lecture ; absence ≠ zéro ; ajustement partiel.
- `e2e-ajustement.mjs` A14 : feuille de restriction à 320 px et boutons nommés.

**Exploration automatique des écrans** (hors suites, démo et application vide) : environ 1 700 touchers en Chromium à 320 px et 400 en WebKit à 390 px. Recherche de débordements, textes « undefined / NaN », boutons ou champs sans nom, icônes géantes, erreurs JavaScript et écrans sans retour. Les anomalies trouvées sont corrigées (CF-05, CF-06). L'exploration est limitée en temps : elle ne parcourt pas toutes les combinaisons.

**Régressions demandées par le mandat** : « Annuler le démarrage » et protection (`e2e-ajustement` A2, A3, A12), ajustement partiel (A9), persistance (A5) ; Remplacer et Interchanger (`e2e-v124-stabilisation` S9) ; rappel de pesée (`e2e-v127` W3 à W8, horloge simulée).

**Après le remplacement des exemples publics (CF-09)** : application inchangée. Relancés et réussis : contrats JSON (33), contrats abîmés (15), bilan consolidé (34), nutrition (66), export du bilan, et dans les deux moteurs `e2e-v128`, `e2e-import`, `e2e-v117`. La partie C du parcours § 22 a été jouée automatiquement avec l'exemple fourni, du jeudi au dimanche (horloge simulée) : conforme. Les suites complètes seront relancées sur le commit stable.

**Limite du banc d'essai trouvée** : sous Windows, WebKit n'active aucun service worker si le chemin du profil de test est trop long. C'est systématique, pas intermittent, et sans rapport avec l'application. Le nouveau test utilise un chemin court et exige que le service worker contrôle la page. Les anciens tests hors ligne utilisent des chemins sous la limite mesurée.

**Non testé** : vrai iPhone, rappel un vrai dimanche, voix de VoiceOver, base réelle de l'utilisatrice (jamais demandée).

## 000000000000000000. Ajustement du coach, BUG-ADJUST-001 (`1.2.8-rc.3`, 2026-12-23)

| Environnement | Résultat |
|---|---|
| **Chromium** | **37/37 étapes, 715/715 vérifications** |
| **WebKit** | **37/37 étapes, 714/714 vérifications** |
| `npm run typecheck`, contrats JSON | OK |
| CI GitHub (Chromium), commit `a696ee3` | **Réussie** ([exécution 51432505934](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51432505934)) |
| Vrai iPhone | **Réussi pour l'importation et l'application des ajustements** (utilisatrice, 2026-12-23). « Annuler le démarrage » **non essayé** : `VALIDATION-MANUELLE-V1.2.0.md` § 21 |

- `test-ajustement.ts` (22) : séance future, semaine commencée, séances verrouillées, mixtes ou seules, ajustement identique, métadonnées de semaine, séance ouverte sans saisie contre 7 types de saisie et un symptôme relié, séance sautée, nouvelle version, historique intact, texte collé.
- `e2e-ajustement.mjs` (13) : parcours réel avec la démo `demo-hybrid-4s`, de l'export du bilan S2 à la consultation du programme ajusté après réouverture. A2 reproduit le blocage. Le collage passe par le vrai presse-papiers en Chromium ; en WebKit, le texte est inséré dans le champ.
- **Non testé** : l'état exact de la séance sur l'iPhone de l'utilisatrice (cause déduite, non observée).

## 00000000000000000. Type de jour, IN-06 (`1.2.8-rc.2`, 2026-12-23)

| Environnement | Résultat |
|---|---|
| **Chromium** | **35/35 étapes, 680/680 vérifications** |
| **WebKit** | **35/35 étapes, 679/679 vérifications** |
| `npm run typecheck`, contrats JSON | OK |
| CI GitHub (Chromium), commit `e7fb974` | **Réussie** ([exécution 51420790748](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51420790748)) |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 20 |

- `test-croise.ts` (34) : repos prévu, séance prévue sans saisie, sautée ou commencée, journée en cours, absence de programme, programme importé après coup, séance déplacée (heure locale), deux programmes en désaccord, semaine vide, séance sans jour ; journées indéterminées absentes des moyennes ; bilans de la `rc.1` toujours valides.
- `e2e-v128.mjs` (15 ; 14 en WebKit, sans presse-papiers) : C15 vérifie les trois types de jour dans le bilan exporté depuis l'interface.
- Contenu du bilan 1.11 toujours conservé ; base et sauvegarde inchangées.

## 0000000000000000. Bilan consolidé et coaching intégré (`1.2.8-rc.1`, 2026-12-23)

| Environnement | Résultat |
|---|---|
| **Chromium** | **35/35 étapes, 669/669 vérifications** (aucun échec) |
| **WebKit** | **35/35 étapes, 668/668 vérifications**, dont une étape relancée (voir plus bas) |
| `npm run typecheck`, contrats JSON | OK |
| CI GitHub (Chromium), commit `aed627b` | **Réussie** ([exécution 51387859856](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51387859856)) |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 20 |

- **Nouvelles étapes** : `test-croise.ts` (24 vérifications : données complètes, partielles, absentes, en attente et contradictoires ; avec et sans programme ou menu ; options d'export) et `e2e-v128.mjs` (14 vérifications ; 13 en WebKit, qui ne donne pas accès au presse-papiers dans les tests).
- **Compatibilité** : tout le contenu du bilan 1.11 est retrouvé à l'identique dans le 1.12, sur les mêmes données de démo ; base et sauvegarde inchangées.
- **Étape relancée** : au premier passage WebKit, `e2e-v124.mjs` s'est arrêté avant sa dernière vérification, parce que Windows verrouillait un dossier temporaire. Le nettoyage du script est maintenant tolérant ; l'étape complète passe (16/16) dans les deux moteurs. L'application n'était pas en cause.
- **Non testé** : la qualité des réponses de ChatGPT à la nouvelle consigne, à juger en situation réelle.

## 000000000000000. Simplification du suivi corporel (`1.2.7-rc.1`, 2026-12-23)

| Environnement | Résultat |
|---|---|
| **Chromium** | **33/33 étapes, 628/628 vérifications** (aucun échec) |
| **WebKit** | **33/33 étapes, 628/628 vérifications** (aucun échec) |
| `npm run typecheck` | OK |
| CI GitHub (Chromium), commit `a94e7e0` | **Échec** : 1 vérification (W18), corrigée ensuite ([exécution 51367045878](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51367045878)) |
| CI GitHub (Chromium), commit `7780272` | **Réussie** ([exécution 51373411965](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51373411965)) |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 19 |

- Suites exécutées sur le build livré, compilé avant ce passage, étapes lancées en parallèle.
- **Nouvelles étapes** : `test-poids.ts` (25 vérifications de logique) et `e2e-v127.mjs` (23 vérifications couvrant les 18 critères du mandat, plus la panne d'enregistrement, le hors-ligne et le passage depuis la 1.2.6-rc.2 et la 1.1.5).
- **Rappel** testé avec une horloge simulée : deux dimanches et chaque jour entre les deux, à minuit et à 23 h, avec fermeture complète.
- **Readiness** : scores identiques avant et après une pesée volontairement très différente.
- **Anciens tests adaptés sans perte de couverture** : import CSV (`e2e-import`, `e2e-v117`), enregistrement après fermeture de la base (`e2e-persistance`, maintenant sur une pesée), navigation (`e2e-v121`, `e2e-v124`, `e2e-v124-stabilisation`), version du bilan (`e2e-bilan19`, `e2e-v126`). Les graphiques et la saisie détaillée de composition, retirés de l'app, ne sont plus testés.
- **Rendu** contrôlé à 320, 375, 390 et 430 px, puis relu sur captures à 320 et 390 px. Corrigé : bouton du rappel sur deux lignes et onglets Wellness hors marge à 320 px.
- **Échec de la CI au premier commit** : la correction des onglets à 320 px dépendait de la largeur de la police, plus large sur le serveur. Les onglets passent maintenant sur deux rangées à 350 px et moins, et les boutons du rappel peuvent passer à la ligne. Vérification ajoutée avec une police large (W18b) ; les deux suites complètes ont été relancées sur le nouveau build.
- Données fictives seulement. WebKit pour Windows n'est pas Safari sur iPhone ; la saisie avec la virgule du clavier de l'iPhone reste à vérifier sur l'appareil.

## 00000000000000. Intégration de la V1.1.7 et clôture de la V1.2.6 (`1.2.6-rc.2`, 2026-12-23)

| Environnement | Résultat |
|---|---|
| **Chromium** | **31/31 étapes, 577/577 vérifications** (aucun échec) |
| **WebKit** | **31/31 étapes, 577/577 vérifications** (aucun échec) |
| `npm run typecheck` | OK |
| CI GitHub (Chromium), commit `0c711a1` | **Réussie** ([exécution 51359762994](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51359762994)) |

- Suites exécutées sur le build livré, dans deux copies temporaires du dépôt, en trois lots parallèles par moteur. Ensuite, seule la documentation a changé.
- **Migration depuis la V1.1.7 de production** (fichier de `main`, commit `c8e5a56`) : base v5 → v10, données identiques, eau utilisable, dans les deux moteurs. Contrôle ponctuel : `e2e-v126.mjs` H19 lancé avec cette build à la place de la 1.1.5 (même base v5).
- Nouvelle étape de la production : `e2e-v117.mjs` (10 vérifications), en plus de `e2e-import.mjs`.
- Données fictives seulement. WebKit pour Windows n'est pas Safari sur iPhone.

## 0000000000000. Hydratation et suppléments (`1.2.6-rc.1`, 2026-12-22)

| Environnement | Résultat |
|---|---|
| **Chromium** | 29/30 étapes, **566/567 vérifications** au passage complet ; l'étape en échec, corrigée, passe 19/19 |
| **WebKit** | 29/30 étapes, **566/567 vérifications** au passage complet ; l'étape en échec, corrigée, passe 19/19 |
| `npm run typecheck` | OK |
| CI GitHub (Chromium), commit `240cf2b` | **Réussie** ([exécution 51238157829](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51238157829)) |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 18 |

- Suites exécutées dans deux copies temporaires du dépôt, en trois lots parallèles par moteur, sur le build officiel.
- **L'échec** (`e2e-v112` n° 14) venait du test : il comparait les versions du bilan comme du texte, et « 1.10 » passe avant « 1.3 ». Il compare maintenant le nombre après le point ; seule cette étape a été relancée ensuite. L'application ne compare pas les versions de bilan.
- **Nouvelles étapes** : `test-hydratation.ts` (28 vérifications de logique) et `e2e-v126.mjs` (20 vérifications : les 14 critères du mandat, plus minuit et changement d'heure, panne d'enregistrement et reprise, migrations depuis la 1.2.5-rc.2 et la 1.1.5).
- **Assertions adaptées** à la base v10, au bilan 1.10 et à la sauvegarde 1.5, sans en retirer.
- **Délai mesuré** entre le toucher et le nouveau total : 2 à 19 ms. Exception, une fois : au premier démarrage après un chargement de la démo ou une migration depuis une version sans Readiness, le total peut s'afficher après environ 1 s, le temps du premier calcul des journées de Readiness ; l'ajout est déjà enregistré.

## 000000000000. Fiabilité des importations : BUG-IMPORT-001 (`1.2.5-rc.2`, 2026-12-22)

| Environnement | Résultat |
|---|---|
| **Chromium** | **28/28 étapes, 516/516 vérifications** (aucun échec) |
| **WebKit** | **28/28 étapes, 516/516 vérifications** (aucun échec) |
| `npm run typecheck` | OK |
| CI GitHub (Chromium), commit `8bc8ab6` | **Réussie** ([exécution 51129653123](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51129653123)) |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 16 et § 17 |

- Suites exécutées dans une copie temporaire du dépôt, en trois lots parallèles par moteur. Seul un texte de diagnostic de `e2e-import.mjs` a changé ensuite ; l'application est restée la même.
- **Stabilité, exécutions indépendantes** : `e2e-import` 6/6 (WebKit) et 3/3 (Chromium) sur le build officiel ; `e2e-v120` 4/4 et `e2e-v125` 5/5 (WebKit, copie temporaire). Avant : `e2e-v120` échouait 2 fois sur 3, `e2e-v125` aussi.
- **Nouvelle étape `e2e-import.mjs`** (10 vérifications) : pour le programme, l'ajustement, le menu, la bibliothèque, les résultats d'analyse et la restauration : fichier valide, annulation, fichier tronqué, réimport, choix rapprochés, lecture impossible puis reprise, six imports successifs, aucune écriture avant confirmation ; confirmation après fermeture forcée des connexions IndexedDB (sauf analyses et restauration) ; fermeture complète et réouverture ; restauration refusée par la base ; CSV et photo ; 320 px. Pannes et lenteurs de lecture simulées. **La build `1.2.5-rc.1` échoue à 9 vérifications sur 10** (Chromium).
- **Cause de l'intermittence** : date des fichiers de test et WebKit pour Windows ; mesures et pistes écartées dans `DECISIONS-FONCTIONNELLES.md` § 3 octies.
- **Production 1.1.6** (build publiée, en local, données fictives) : restauration partielle reproduite avec une sauvegarde abîmée, sous Chromium et WebKit.
- **V1.1.1** : l'arrêt pendant la restauration d'un fichier du dépôt correspond à la même cause. L'échec isolé du critère 1 (check-in) **n'a pas été reproduit** en 8 passages WebKit sous charge ; cause non établie.

## 00000000000. « J'ai faim » (`1.2.5-rc.1`, 2026-12-21)

| Environnement | Résultat |
|---|---|
| **Chromium** | **27/27 étapes, 506/506 vérifications** (aucun échec) |
| **WebKit** | **24/27 étapes** ; 497 vérifications réussies sur 498 exécutées. Trois étapes en échec : voir plus bas |
| `npm run typecheck` | OK |
| CI GitHub (Chromium), commit `8cdd2f8` | **Réussie** ([exécution 51122861328](https://github.com/alexeturgeon11/hybrid2027/actions/runs/51122861328)) |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 16 |

- Suites exécutées dans une copie temporaire du dépôt, en trois lots parallèles par moteur (six à la fois), avant un ajustement d'un pixel de la marge de la pastille. Relancé ensuite sur le **build officiel** : `e2e-v125` 12/12 (Chromium et WebKit), `e2e-v121` 23/23 et `e2e-v124` 16/16 (Chromium).
- Nouvelles étapes : `test-faim.ts` (29/29 ; 123 entrées fictives : 0,4 ms par calcul) et `e2e-v125.mjs` (12 vérifications).
- **Échecs WebKit** :
  - **V1.2.0 (N3) et V1.2.5 (J8)** : l'import d'un fichier échoue par intermittence (`NotFoundError: The object can not be found here.` dans la console de V1.2.0, ou aperçu d'import jamais affiché). **Préexistant** : `e2e-v120`, relancé trois fois par version, échoue 2 fois sur 3 sur la `1.2.4-rc.3` comme sur la `1.2.5-rc.1`. `e2e-v125` : 12/12 une fois sur trois, arrêt à J8 les deux autres fois (J1 à J7 réussis) ; 12/12 aussi lors d'un passage antérieur. Cause établie depuis : section `1.2.5-rc.2` ci-dessus.
  - **V1.1.1** : arrêt après 15 vérifications réussies (attente expirée), pendant les lots parallèles. Relancé trois fois ensuite : 18/18 chaque fois. Un autre essai, pendant les lots, avait échoué au critère 1 (check-in). Cause non établie.

## 0000000000. Finalisation de la V1.2.4 : BUG-UI-001 (`1.2.4-rc.3`, 2026-12-21)

| Environnement | Résultat |
|---|---|
| **Chromium** | **26/26 étapes, 465/465 vérifications** (aucun échec) |
| **WebKit** | **26/26 étapes, 465/465 vérifications** (aucun échec) |
| `npm run typecheck` | OK |
| CI GitHub (Chromium), commit `254ff50` | **Réussie** (toutes les étapes, aucun échec) |
| Vrai iPhone | Validation manuelle de la V1.2.4 globalement concluante (utilisatrice, 2026-12-21) ; **rendu de la rc.3 à valider** : `VALIDATION-MANUELLE-V1.2.0.md` § 15 |

- Étapes de `test-all.mjs` exécutées une fois par moteur, plusieurs à la fois (compilation faite une seule fois pour les deux moteurs).
- `e2e-v124-stabilisation.mjs` (**10/10**) : S9 Remplacer et Interchanger à 390 et 320 px (pastilles de même largeur, 157 px de haut au plus, texte non coupé, aucun débordement, kcal, date et moment présents, toucher le coin d'une pastille interchange bien les deux repas) ; S10 aucune icône de plus de 48 px sur 12 écrans et sélecteurs. **Les deux échouent sur la `1.2.4-rc.2`** (icônes de 306 px ; carte « Déjà dans ma bibliothèque »).
- Recherche dans tout le code des icônes sans taille ni règle CSS : trois endroits (Remplacer, Interchanger, « Déjà dans ma bibliothèque »), tous corrigés.

## 000000000. Stabilisation de la V1.2.4 (`1.2.4-rc.2`, 2026-12-21)

Retour de validation manuelle : BUG-OF-001, BUG-OF-002, OF-16 et les deux tests dépendants de la date.

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **26/26 étapes, 463/463 vérifications** (aucun échec) |
| **WebKit**, `npm run test:webkit` | **26/26 étapes, 463/463 vérifications** (aucun échec) |
| `npm run typecheck` | OK |
| CI GitHub (Chromium), commit `5fca59b` | **Réussie** (toutes les étapes, aucun échec) |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 14 |

- Nouvelle étape `e2e-v124-stabilisation.mjs` (**8/8** sous Chromium et WebKit, iPhone émulé, profils persistants) : S1 menu de démonstration après **fermeture complète et réouverture** (34 repas en base, dans le Menu et dans le Journal du jour) ; S2 démo **incomplète** (6 repas retirés de la base) → bannière dans le Menu et le Journal, « Rétablir » recrée seulement ces repas, un repas modifié et le journal restent inchangés ; S3 menu réel importé, fermeture et réouverture ; S4 **réimport identique** : reconnu, aucun second menu, repas manquants rétablis ; S5 **bibliothèque personnelle fictive** : import global en une opération, réimport sans doublon, complément et mise à jour par version ; S6 recette du menu déjà présente (même nom) → « Déjà dans ma bibliothèque », autre recette ajoutée une seule fois ; S7 **PDF de l'épicerie** : feuille de partage simulée (nom, type `application/pdf`, en-tête et fin valides) puis téléchargement (table xref exacte, accents encodés, fichier ASCII, bouton de 40 px, aucun débordement) ; S8 aucune erreur, aucune requête externe.
- **Tests dépendants de la date corrigés** (tests seulement) : `e2e-v114` n° 13 cherchait le premier jour sans saisie (J-31 le 2026-12-21), avant le début de la restriction fictive (J-30) : la restriction couvre désormais J-120. `e2e-v112` n° 14 attendait dans le bilan des observations de J-2 et J-1, hors de la semaine du bilan le lundi et le mardi : les observations attendues sont celles de la semaine du bilan.
- PDF vérifié visuellement (lecteur PDF d'Edge) : titres, rayons, cases cochées grisées, lignes longues coupées, ½, œ, tirets, pagination « page n / N ».
- Limite : la feuille de partage iOS et la capacité « téléchargements » de l'aperçu Claude ne s'exécutent pas dans Playwright ; la feuille de partage est simulée. Validation sur iPhone requise.

## 00000000. Organisation familiale (`1.2.4-rc.1`, 2026-12-21)

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **22/24 étapes, 451/453 vérifications** au commit `2686a7f`, **453/455** après la validation avec la bibliothèque réelle : toutes les étapes Nutrition et familiales réussies ; 2 échecs **préexistants, liés à la date** (V1.1.2 n° 14, V1.1.4 n° 13), reproduits à l’identique avec la `1.2.3-rc.4` le 2026-12-21 (lundi) alors qu’ils passaient le 2026-12-20 : les données de démonstration tirées selon la date placent le « jour sans saisie » avant la restriction fictive. Aucun lien avec la V1.2.4 ; correctif de test proposé à part |
| **WebKit**, `npm run test:webkit` | **22/24 étapes, 451/453 vérifications**, puis **453/455** après la validation avec la bibliothèque réelle : mêmes 2 échecs préexistants liés à la date ; toutes les autres étapes réussies, dont `famille-logic` 35/35 et `v1.2.4` 16/16 |
| CI GitHub (Chromium), commit `2686a7f` | **Échec limité aux 2 mêmes tests préexistants** (annotations « Échec — v1.1.2 » n° 14 et « Échec — v1.1.4 » n° 13) ; toutes les autres étapes réussies |
| `npm run typecheck` | OK |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 13 |

- `test-famille.ts` (**33/33**, logique, données en mémoire) : rendement et portions familiales (ma portion et sa révision inchangées), quantités recalculées (règle de trois, quantité inconnue conservée), valeurs par portion et recette complète, restants comptés une fois (4 repas de restants, recette en lot), incohérences signalées sans blocage (restants > réservés, servies + réservées > préparées, restants avant la préparation, origine retirée), utilisation des restants modifiable, consolidation (g/kg, ml/l, pluriels, parenthèses), **unités incompatibles** séparées et signalées, quantité non précisée ≠ 0, arrondis, rayons, liste enregistrée et désuète, **actualisation avec cases conservées**, ingrédients retirés, remplacement refusé sur un repas confirmé (consommation intacte), recettes de la bibliothèque, **sauvegarde et restauration**.
- `e2e-v124.mjs` (**16/16**, interface, iPhone émulé) : F1 navigation (Journal par défaut, pastilles) ; F2 recettes (ingrédients, instructions, temps, conservation, congélation, portions ajustables, par portion ≠ complète) ; F3 portions familiales et rendement depuis un repas ; F4 restants (préparé ↔ restants) ; F5 incohérence non bloquante ; F6 remplacement, repas confirmé protégé ; F7 épicerie (rayons, consolidation, restants, aucun débordement horizontal) ; F8 cases cochées après rechargement ; F9 liste désuète, actualisation, cases conservées ; F10 **impression** (feuille d'impression seule, rayons, cases ; PDF sous Chromium) ; F11 copie texte ; F12 recettes de la bibliothèque planifiées sans doublon ; F13 sauvegarde 1.4 et restauration à l'identique ; F14 non-régression entraînement, Wellness, Journal ; F15 **passage depuis la 1.2.3-rc.4** (base v9, données identiques) ; F16 aucun envoi extérieur, aucune erreur.
- `test-famille.ts` complété (**35/35**) : sous-recette développée dans l'épicerie (aucune ligne « portions ») ; rayons des noms au pluriel ou invariables ; arrondi des petites quantités.

### Validation avec la bibliothèque personnelle réelle (2026-12-21, fichier hors dépôt)

Fichier `hybrid2027.foodLibrary` 1.0 préparé par le coach : **123 entrées** (72 aliments, 7 produits, 44 recettes ; 264 ingrédients de recette). Le fichier et les captures restent sur le laptop, **jamais dans le dépôt** ; les scripts de cette validation lisent le fichier en argument et ne sont pas versionnés. Aucune donnée nutritionnelle n'a été modifiée.

| Vérification | Résultat |
|---|---|
| Schéma officiel `food-library.schema.json` | **Valide** ; 123 identifiants uniques, aucune référence manquante, aucun nom en double |
| Cohérence interne | Totaux des 44 recettes = somme des ingrédients ; valeurs par portion = total ÷ rendement (aucun écart) |
| Analyse par l'application | 123 lignes « nouvelle », 0 erreur, 0 avertissement (7 ms) |
| Import (logique et écran, Chromium et WebKit) | 123 ajoutées en une opération ; **valeurs identiques au fichier** (kcal, macros, rendements, ingrédients) ; aperçu 40 à 130 ms, application 0,1 s (Chromium) à **2,4 s (WebKit)** |
| Doublons | Réimport du même fichier : 123 « Identique », rien à importer ; mêmes aliments sous d'autres identifiants : « doublon probable », décochés |
| Persistance | Bibliothèque identique après rechargement et après fermeture complète ; sauvegarde 1.4 (172 Ko) et restauration conformes |
| Familial (semaine de 24 repas réels : déjeuners, collations, soupers de 5 portions, dîners et soupers en restants) | Rendement 5 ≠ portions préparées ; rendement doublé : ingrédients ×2, valeurs personnelles inchangées ; 6 repas de restants **comptés une fois** ; aucune incohérence signalée à tort |
| Liste d'épicerie | 43 lignes (24 repas) ou 70 (avec le menu exemple), en 4 à 140 ms ; **aucune unité mixte**, aucune quantité inconnue ; actualisation avec cases conservées |
| Ergonomie mobile (390 et 320 px, Chromium et WebKit) | Aucun débordement horizontal ; bibliothèque 123 entrées : ouverture 0,4 s, filtre 0,1 s, recherche 0,1 s ; pastille Recettes (53 tuiles) 0,3 s ; aucune erreur, aucun envoi extérieur |

**Défauts trouvés grâce à ces données, corrigés en `1.2.4-rc.1`** : (1) une recette utilisant une autre recette (« 2 portions » d'une pâte) donnait une ligne « 2 portions » dans l'épicerie au lieu de ses ingrédients (OF-14) ; (2) rayons : 9 lignes sur 43 en « Autres » et 2 mal classées (« beurre d'arachide » en produits laitiers, « nouilles aux œufs » en viandes) → 0 en « Autres » ; (3) fausse précision (« 16,2 g ») ; (4) 53 tuiles de recettes sans recherche (OF-15) ; (5) « Recette complète (1 portions) » et « 657.5 kcal » sur les tuiles.

**Observations sur le fichier (signalées, non corrigées : données de l'utilisatrice)** :
- Aucune recette n'a de texte de **conservation** (`storage`) : seule la congélation (19 recettes) et les restants (25) s'affichent.
- **Œufs en grammes** (« Œuf entier » 200 g) : l'épicerie affiche des grammes d'œufs ; à exprimer en unités si souhaité (aucune conversion g ↔ unités).
- **Macros incohérentes avec les calories** (règle 4-4-9) pour 3 aliments : « Cacao non sucré » (228 kcal pour des macros qui en donnent environ 438), « Poudre à pâte » (53 contre environ 112), « Jus citron » (22 contre environ 31). Les légumes (écarts de 20 à 29 %) s'expliquent par les fibres. Impact négligeable aux quantités utilisées ; à faire vérifier par le coach.
- Valeurs toutes « approximatives » (estimations du coach ou étiquettes) : cohérent avec le contrat.

- Ajustements de tests existants (navigation seulement, couverture inchangée) : `e2e-v120` N7 et `e2e-v123` ouvrent les recettes depuis la pastille Recettes.

## 0000000. Bilan hebdomadaire 1.9 avec ou sans programme (`1.2.3-rc.4`, 2026-12-20)

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **22/22 étapes, 404/404 vérifications** |
| **WebKit**, `npm run test:webkit` | **22/22 étapes, 404/404 vérifications** |
| CI GitHub (Chromium), commit `37e1c87` | **Succès** |
| `npm run typecheck` | OK |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 12 |

- Nouvelle étape `e2e-bilan19.mjs` (**9/9**), chaque scénario dans une application neuve : B1 semaine sans aucune donnée (bilan généré, `program` = null, aucune adhérence, modules « noData ») ; B2 Wellness seul ; B3 entraînement spontané seul (compté, jamais dans une adhérence) ; B4 Nutrition seule **sans menu**, valeurs inconnues à null, accès par le raccourci de Nutrition ; B5 combiné sans programme (trois modules, menu, contraintes, Markdown) ; B6 semaine précédente sans données (zéro réel ≠ inconnu) ; B7 **programme actif** : séances, adhérence et ajustement comme avant ; B8 compatibilité : bilans 1.5 à 1.8 valides avec le schéma 1.9 et leur schéma figé, bilan 1.9 avec programme valide selon le schéma 1.8 ; B9 aucun envoi extérieur, aucune erreur.
- Couverture de DEC-03 : export sans programme (B1-B6), sans menu (B4), avec entraînements spontanés (B3, B5), Wellness seul (B2), Nutrition seule (B4), combiné (B5, B7), semaine sans données (B1, B6), compatibilité des contrats (B8, `verify-formats` : exemple 1.9, schéma 1.8 figé), non-régression des bilans existants (toutes les suites, dont `e2e-v121`, `e2e-v122` K12, `e2e-rc4` E13, `e2e-v114`).
- **DEC-02** : correctif de fuseau horaire publié sur `main` (`2aeff67`, seul `scripts/test-all.mjs`) ; CI de la branche `correctif/ci-fuseau-horaire` (arbre identique à `main`) **verte** le 2026-12-21 à 03 h 14 UTC, soit 22 h 14 à Toronto, dans la fenêtre qui échouait.

## 000000. Intégration de la V1.1.6 et audit des échanges nutritionnels (`1.2.3-rc.3`, 2026-12-20)

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **22/22 étapes, 393/393 vérifications** |
| **WebKit**, `npm run test:webkit` | **22/22 étapes, 393/393 vérifications** |
| CI GitHub (Chromium), commit `2edba6d` | **Succès** |
| `npm run typecheck` | OK |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 11 |

- Intégration de la V1.1.6 (étiquette `v1.1.6`) : toutes les suites Training, Wellness et Nutrition passent, dont les migrations (depuis la 1.0.0, la 1.1.x, la V1.1.5 stable, la 1.2.1-rc.1 et la 1.2.2-rc.1), les contrats JSON (`verify-formats`), la sauvegarde et la restauration, et `e2e-persistance` (19/19).
- Nouvelle étape `e2e-echanges.mjs` (**8/8**) : application neuve **sans programme** ; E1-E2 accès (Nutrition, Coaching) ; E3 import d'un menu avec recettes ; E4 import de la bibliothèque (aliments, produits, recettes, repas habituels) ; E5 repas décrit sans macros puis export `foodAnalysisRequest` validé par son schéma ; E6 import `foodAnalysisResult` : valeurs appliquées et totalisées sans calcul manuel ; E7 persistance après réouverture ; E8 aucun envoi extérieur ni erreur.
- Couverture du § 3 du mandat (validation fonctionnelle) : confirmation des repas planifiés (`e2e-v121` J3, `e2e-persistance` P4), portions (J5, P5), repas hors menu (`e2e-v123` L3, P6), description ou photo (`e2e-v122` K1-K2, P6-P7), aliments créés et modifiés (L2, L9, P8-P9), mesures corporelles (P10), import des menus (`e2e-v120`, P2, E3), persistance après fermeture (L15, K15, P17, E7), reprise après fermeture de la connexion (P1-P16).
- Manque constaté (pas un défaut de code) : sans programme, pas d'export hebdomadaire du journal (P-NI-22, à décider).

## 00000. Correctif `1.2.3-rc.2` : persistance (BUG-NUT-001) et accès aux analyses (GAP-NUT-001), 2026-12-20

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **20/20 étapes précédentes, 366/366 vérifications** ; nouvelle étape `e2e-persistance` **19/19** |
| **WebKit**, `npm run test:webkit` | **20/20 étapes précédentes, 366/366 vérifications** ; `e2e-persistance` **19/19** |
| Vrai iPhone | **Non fait** : `VALIDATION-MANUELLE-V1.2.0.md` § 10 |

- **Reproduction** : en fermant réellement les connexions IndexedDB de la page (comme iOS), la build `1.2.3-rc.1` lève exactement « Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing » et ne garde rien après rechargement ; `e2e-persistance` échoue sur cette build dès P1, en WebKit.
- `e2e-persistance.mjs` (19 vérifications) : P0 carte d'analyses visible sans repas en attente ; P1-P13 connexion fermée avant chaque enregistrement, pour les entraînements, l'import d'un menu, un repas planifié, la confirmation d'un repas, une portion, un repas spontané, une photo (connexion fermée pendant le choix), un aliment, une recette, une mesure corporelle, une saisie rapide d'entraînement, un check-in Wellness (enregistrement automatique) et une consultation ; P14 panne persistante : message clair, saisie conservée, nouvelle tentative sans doublon ; P15 retours d'arrière-plan et 12 changements d'onglet ; P16 deux pages ouvertes ; P17 tout est relu après rechargement (12 types de données) ; P18 aucune erreur inattendue.
- Premier passage complet : l'étape de persistance a échoué pour une raison propre au test (après P0, l'écran Nutrition restait affiché et le bouton « Réglages et données » était introuvable). Corrigé dans le test ; étape relancée seule, 19/19 en Chromium et WebKit. Les 20 autres étapes n'ont pas été modifiées.

## 0000. Bloc « Nutrition intelligente », incrément V1.2.3 (`1.2.3-rc.1`, 2026-12-20)

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **20/20 étapes, 366/366 vérifications** |
| **WebKit**, `npm run test:webkit` | **20/20 étapes, 366/366 vérifications** (après correction de deux attentes de test sensibles au rythme de WebKit : aperçu d'import L6, mise en page J19 ; aucun défaut de l'application) |
| Vrai iPhone | **Non fait** : validation fonctionnelle de fin de bloc (`VALIDATION-MANUELLE-V1.2.0.md` § 6 à 9) |

Couverture du § 8 du mandat (V1.2.2 : voir la section suivante) :
- `e2e-v123.mjs` (**19/19**) : L1 accès (Journal par défaut, bibliothèque à un toucher) ; L2 **création d'un aliment** ; L3 **réutilisation** dans le journal par l'ajout rapide, portion usuelle, instantané ; L4 **création et réutilisation d'une recette** (1 ½ portion) ; L5 **import groupé** (aperçu, doublon probable, dépendances, une transaction) ; L6 doublons, versions, fichier invalide refusé ; L7 recherche, filtres, favoris ; L8 **calcul des portions** (repas habituel composé, demi-barre, inconnu ≠ 0), recalculé indépendamment ; L9 **données historiques** (modification et archivage sans effet sur le passé) ; L10 repas récent ; L11 repas analysé → bibliothèque, sur proposition ; L12 recette de menu → bibliothèque sans doublon ; L13 noms sur deux lignes ; L14 **sauvegarde 1.4** et restauration ; L15 persistance ; L16 **Training & Wellness** intacts ; L17 **ergonomie iPhone** 3 tailles ; L18 **migration depuis la 1.2.2-rc.1** (v8 → v9, `tests/fixtures/build-1.2.2-rc.1.zip`) ; L19 aucune requête externe.
- `test-nutrition.ts` : 66/66 (21 vérifications de la bibliothèque : import, versions, doublons, unités, références, atomicité, instantanés, archivage, recherche, recettes de menu, sauvegarde 1.4). `verify-formats.ts` : schéma et exemple `hybrid2027.foodLibrary`, validés aussi par l'application.
- Non-régression : toutes les suites précédentes (Training, Wellness, Nutrition quotidienne, V1.2.2) passent ; `e2e-v121` et `e2e-v122` passent par le nouvel ajout rapide (« Description libre »).
- Défauts trouvés et corrigés pendant les tests : la détection de doublon ne rapprochait pas « d’ » et « d' » (apostrophes typographique et droite) ; un import par défaut échouait quand un repas habituel utilisait une entrée décochée du même fichier (elle est maintenant cochée avec lui).

## 000. Bloc « Nutrition intelligente », incrément V1.2.2 (`1.2.2-rc.1`, 2026-12-20)

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **19/19 étapes, 325/325 vérifications** |
| **WebKit**, `npm run test:webkit` | **19/19 étapes, 325/325 vérifications** |
| Vrai iPhone | **Non fait** : validation fonctionnelle de fin de bloc |

- `e2e-v122.mjs` (**18/18** sur les deux moteurs, photos fictives générées) : K1 saisie sans macros avec description, quantités et photos ; K2 repas du menu remplacé et photographié ; K3 suppression d'une photo ; K4 demande individuelle ; K5 demande groupée, photos séparées du JSON ; K6 aperçu puis application d'un résultat ; K7 doublon (même `resultId`) ; K8 « À préciser », questions et précisions ; K9 résultat obsolète ; K10 résultat invalide refusé sans modification ; K11 statuts et noms sur deux lignes ; K12 bilan 1.8 ; K13 sauvegarde 1.3 avec et sans photos ; K14 gestion de l'espace ; K15 persistance ; K16 3 tailles d'iPhone ; K17 **migration depuis la 1.2.1-rc.1** (v7 → v8, `tests/fixtures/build-1.2.1-rc.1.zip`) ; K18 aucune requête externe.
- `test-nutrition.ts` : 46/46 (14 vérifications d'analyse ajoutées). `verify-formats.ts` : 19/19 (schémas de demande et de résultat, exemples, bilan 1.8, schéma 1.7 figé).
- Suites précédentes : tolérances de version (bilan 1.5 à 1.8, sauvegarde 1.2 et plus, base v7 et plus), **couverture inchangée**.
- **Défaut trouvé et corrigé** (présent aussi en production 1.1.5) : le **dimanche**, l'icône de la carte « Bilan hebdomadaire prêt » d'Aujourd'hui s'affichait en très grand et recouvrait la barre d'onglets (taille d'icône manquante). Visible uniquement le dimanche : les tests d'un jour de semaine ne le voyaient pas. `e2e-v112` et `e2e-v113` ouvrent les onglets par un clic direct, car les anciennes versions qu'ils migrent gardent ce défaut.

## 00. Bloc « Nutrition quotidienne » (`1.2.1-rc.1`, branche `amelioration/nutrition-v1.2.0`, 2026-12-19)

Les sections 0 à 6 ci-dessous décrivent les versions précédentes et ne sont pas réécrites.

| Environnement | Résultat |
|---|---|
| **Chromium** (Playwright, émulation iPhone), `npm test` | **18/18 étapes, 287/287 vérifications** |
| **WebKit** (Playwright 1.66, WebKit 27.2), `npm run test:webkit` | **18/18 étapes, 287/287 vérifications** |
| Vrai iPhone | **Non fait** : validation fonctionnelle de fin de bloc (`VALIDATION-MANUELLE-V1.2.0.md`) |

Nouvelles étapes et couverture du § 11 du mandat :
- `e2e-v121.mjs` (**23/23** sur les deux moteurs) : J1 navigation à 5 onglets et fonctionnalités déplacées ; J2 import et journal ; J3 confirmation en un toucher ; J4 annulation ; J5 portion ; J6 confirmation groupée sans écrasement ni doublon ; J7 rétroactif et jour futur ; J8 « pas mangé » ; J9 remplacement, « À analyser », inconnu ≠ 0 ; J10 ajout d'aliment ; J11 correction avec historique ; J12 repas spontané ; J13 calcul des macros recalculé indépendamment ; J14 historique intact après nouvelle version puis suppression du menu ; J15 persistance après fermeture ; J16 bilan JSON 1.7 valide et option d'export ; J17 sauvegarde 1.2 et sauvegarde 1.1 ; J18 Aujourd'hui ; J19 ergonomie des menus ; J20 fuseau horaire (23 h 30 à Toronto) ; J21 3 tailles d'iPhone sans débordement ; J22 **migration depuis la V1.1.5 stable publiée** (v5 → v7, 16 magasins identiques) ; J23 aucune requête externe.
- `test-nutrition.ts` : 31/31 (8 vérifications du journal ajoutées). `verify-formats.ts` : 14/14 (bilan 1.7, schéma 1.6 figé).
- Suites précédentes adaptées à la navigation, **couverture inchangée** : `e2e.mjs` (critère 9 → Programme › Performances), `e2e-rc1` (R7 : 7 vues de Tendances ; R8 → Tendances › Sport & Wellness), `e2e-rc2`, `e2e-rc4` (Programme › Historique et Performances ; E13 accepte 1.7), `e2e-v113`, `e2e-v114` (bilan 1.5 à 1.7), `e2e-v120` (journal et « Modifier la planification » ; N17 : aucune consommation sans confirmation ; N19 sauvegarde 1.2 ; N22 bilan 1.7 ; N24 v5 → v7), `screens-rc1`.
- Défaut trouvé et corrigé pendant les tests : « Pas mangé » était compté comme « sans valeur » au lieu d'un zéro réel.

## 00 bis. Production : correctif `1.1.6-rc.1` puis `1.1.6` stable (branche `correctif/v1.1.6-persistance`, publiée le 2026-12-20)
## 000. Correctif `1.1.7-rc.1` : importations et restauration (BUG-IMPORT-001) (2026-12-22)

| Environnement | Résultat |
|---|---|
| TypeScript (`npm run typecheck`) | OK |
| **Chromium**, étapes de `npm test` | **17/17 étapes, 224/224 vérifications** |
| **WebKit**, étapes de `npm run test:webkit` | **17/17 étapes, 224/224 vérifications** |
| CI GitHub Actions | Voir l'exécution du dernier commit de la branche |
| Vrai iPhone | **Fait** sur l'aperçu, concluant (utilisatrice, 2026-12-22 ; `VALIDATION-MANUELLE.md` partie D) |
| Version stable `1.1.7` (même code, numéro changé), 2026-12-22 | Chromium **17/17 étapes, 224/224** ; WebKit **17/17, 224/224** (compilation faite une fois, étapes lancées en parallèle) ; `index.html` identique à la `1.1.7-rc.1`, hors numéro de version |

- **Exécution** : étapes réparties en lots parallèles dans des copies temporaires, sur la build livrée. L'étape V1.1.2 a d'abord échoué sur sa vérification 14 (18/19) dans les deux moteurs ; elle a été relancée seule, avec V1.1.4, après la correction du test décrite plus bas : 19/19 et 22/22.
- **Nouveau test `e2e-v117.mjs`** (10 vérifications) : les quatre écrans d'importation (valide, annulé, tronqué, illisible, réimporté, choix rapprochés, 5 sélections successives, rien d'écrit avant la confirmation) ; aller-retour d'une sauvegarde à l'identique ; **identifiant invalide dans chacune des 17 sections**, avec comparaison complète de la base avant, après et après rechargement ; transaction interrompue par le navigateur, puis reprise ; fichiers vides, binaires, coupés ou d'un autre format ; ancienne sauvegarde 1.0 ; fermeture complète et réouverture ; messages à 320 px. Répété 3 fois de plus sous WebKit : 3/3.
- **Reproduction sur la 1.1.6 publiée** (données fictives) : **3/10**. Restauration partielle confirmée, sans message ; fichier illisible non signalé ; choix rapprochés dans le mauvais ordre. Une transaction interrompue par le navigateur n'y modifiait déjà rien, mais aucun message ne restait à l'écran.
- **Cohérence avec la Nutrition** : le même test passe **10/10** sur la build `1.2.5-rc.2`.
- **Test V1.1.2 n° 14** : il échouait le lundi et le mardi, y compris avec la 1.1.6 publiée, car il cherchait dans le bilan des observations de la semaine précédente. Correction de test reprise de la branche Nutrition (nombre exact d'observations attendu dans la semaine), comme pour V1.1.4 n° 13. L'application n'est pas en cause.
- **Limites** : lectures refusées ou lentes et transactions interrompues sont simulées. WebKit pour Windows n'est pas Safari sur iPhone.

## 00. Correctif `1.1.6-rc.1` : persistance IndexedDB (BUG-NUT-001) et icône du dimanche (2026-12-20)

| Environnement | Résultat |
|---|---|
| **Chromium**, `npm test` | **16/16 étapes, 214/214 vérifications** |
| **WebKit**, `npm run test:webkit` | **16/16 étapes, 214/214 vérifications** |
| Vrai iPhone | **Fait le 2026-12-20** sur l'aperçu : fonctionnel (`VALIDATION-MANUELLE.md` partie C) |
| Version stable `1.1.6` (même code, numéro changé), 2026-12-20 | Chromium **16/16 étapes, 214/214** ; WebKit **16/16, 214/214** |

- **Reproduction** : `e2e-persistance.mjs` ferme réellement les connexions IndexedDB de la page avant chaque enregistrement, comme iOS. Sur la build **1.1.5 publiée**, il échoue dès P1 en WebKit (« The database connection is closing », rien n'est conservé) ; sur la 1.1.6-rc.1, il passe **10/10** en Chromium et WebKit.
- Couverture : programme (démo), entraînement en saisie rapide, check-in Wellness (enregistrement automatique), consultation, mesure corporelle ; panne persistante : message clair, saisie conservée, nouvelle tentative sans doublon ; retours d'arrière-plan et 12 changements d'onglet ; deux pages ouvertes ; relecture après rechargement ; aucune erreur inattendue.
- Exécuté un dimanche : `e2e-v112` et `e2e-v113` passent grâce au correctif de l'icône (les versions anciennes qu'ils migrent gardent le défaut : clic direct sur les onglets).
- Exécution avec `TZ=America/Toronto` (même fuseau que les navigateurs).
- **CI GitHub du commit `07cb7c9` (1.1.6 stable) en échec, sans défaut de l'application** : exécutée le 2026-12-20 à 20 h 30 (Toronto), soit lundi en UTC. `main` n'a pas encore le réglage `TZ=America/Toronto` de `scripts/test-all.mjs` (présent sur la branche Nutrition depuis `9395c0d`) : Node calcule « aujourd'hui » un jour trop tard. Reproduit en local avec `TZ=UTC` : 6 suites date-dépendantes échouent (V1.0, V1.1.1 à V1.1.4, RC1), la persistance passe ; avec `TZ=America/Toronto`, 16/16. Le réglage arrivera sur `main` avec la fusion Nutrition, ou plus tôt sur autorisation.

## 0. RC5 (`1.1.5-rc.5`) : correctif « sauna » et WebKit (2026-12-19)

Les sections 1 à 6 ci-dessous décrivent la RC4 et ne sont pas réécrites.

### Où chaque test a été exécuté

| Environnement | Exécuté ? | Résultat |
|---|---|---|
| **Chromium** (Playwright, émulation iPhone), `npm test` | Oui | **15/15 étapes, toutes les vérifications réussies**, y compris les tests 5 et 12 de `e2e-v111` (sauna), qui échouaient de façon intermittente dans la RC4, et la nouvelle étape « régression sauna » (7/7) |
| **WebKit** (Playwright 1.66, WebKit 27.2, émulation iPhone), `npm run test:webkit` | Oui, pour la première fois | **15/15 étapes, 204/204 vérifications** (exécution finale du 2026-12-19, 16 h 09). Premier passage : 8/15 ; les écarts venaient tous des scripts de test (analyse plus bas). |
| **CI GitHub Actions** (Ubuntu, Chromium) | Oui | Exécution `50537440234` sur le commit `7453b46` : **succès** (typecheck + `npm test`) |
| **Branche d’intégration `integration/v1.1.5`** (version `1.1.5`) | Oui, 2026-12-19 | Chromium **15/15, 204/204** (18 h 30) ; WebKit **15/15, 204/204** (18 h 39) ; typecheck OK. CI exécution `50554954444` sur `61ab9f4` : **succès**. |
| **Vrai iPhone** (Safari / PWA installée) | **Oui** (2026-12-19) | Aperçu RC5 (A0, A′) puis application publiée 1.1.5 (B) validés par l’utilisatrice, aucune anomalie. WebKit ne remplace pas cette validation (DEV-06). |

### Correctif « sauna »

- `scripts/e2e-v115-sauna.mjs` : 7 tests. Pastille en un toucher ; durée et température coup sur coup ; correction rapide ; fermeture immédiate de la feuille ; relecture après rechargement ; suppression pendant une saisie ; aucune erreur ni requête externe.
- **Défaut reproduit sur la RC4** (`HYBRID_DIST=<build RC4>`) : 4 échecs sur 7 (durée perdue, résurrection d'une occurrence supprimée). Sur la RC5 : 7/7 sous Chromium et sous WebKit.

### Adaptations des scripts de test pour WebKit (couverture inchangée)

- `scripts/_engine.mjs` choisit le moteur (`PW_ENGINE`). Aucune vérification n'a été retirée ni assouplie.
- Après « Charger la démo », les scripts attendent le message « Démo chargée » au lieu d'un délai fixe de 0,8 à 1,5 s. WebKit est plus lent : la démo n'était pas finie quand les tests comptaient, d'où les faux échecs T5, T15 et R10.
- `e2e.mjs` : la permission presse-papiers n'est demandée que sous Chromium, car WebKit ne la connaît pas. Défilement par `scrollBy` (la molette n'existe pas en WebKit mobile).

- Restauration : les scripts attendent le message « Données restaurées » (et, avant une deuxième restauration, que le message précédent ait disparu) au lieu d'un délai fixe de 0,5 à 0,8 s.
- `e2e.mjs` critère 12 : sous WebKit, le texte du rapport est vérifié sur le Markdown **téléchargé** (même contrôle de contenu), parce que Playwright ne peut pas relire le presse-papiers de WebKit. La copie réelle sur iPhone reste à vérifier à la main (`VALIDATION-MANUELLE.md` A′ 6).
- `e2e-v112.mjs` critère 15 : le message affiche maintenant chaque compte (avant, fichier, après), pour faciliter le diagnostic.

### Analyse des écarts WebKit (tous résolus, aucun défaut de l'application)

| Étape (1ᵉʳ passage) | Symptôme | Cause établie | Correction (test seulement) |
|---|---|---|---|
| RC2 T5, T15 ; RC1 R10 | Pas de pastille de restriction ; démo « incomplète » | Le chargement de la démo dure plusieurs secondes sous WebKit. Une sonde séparée montre une démo complète (restriction, soins, réhabilitation), sans erreur. | Attendre « Démo chargée » |
| V1.0 (début) | `Unknown permission: clipboard-write` | Permission propre à Chromium | Permission demandée seulement sous Chromium |
| V1.1 | `Mouse wheel is not supported in mobile WebKit` | API de test absente en WebKit mobile | `scrollBy` |
| V1.0 critère 12 | Rapport copié : 0 caractère | Lecture du presse-papiers impossible pour Playwright sous WebKit | Vérification sur le Markdown téléchargé |
| V1.0 fin ; V1.1.3 ; V1.1.4 | Délai dépassé juste après une restauration | **Restauration complète mesurée à 2 705 ms sous WebKit, contre 283 ms sous Chromium.** Le test rechargeait la page après 0,5 s, ce qui interrompait l'écriture. En attendant la fin, les données sont complètes dans les deux moteurs. | Attendre « Données restaurées » |
| V1.1.2 critère 15 | Après la 2ᵉ restauration : 0 épisode | Le message de la 1ʳᵉ restauration était encore affiché, et le test a cru la 2ᵉ terminée | Attendre que le message précédent disparaisse |

**Observation pour l'iPhone (pas un défaut) :** sur Safari, la restauration et le chargement de la démo prennent quelques secondes. L'app affiche « Données restaurées » ou « Démo chargée » quand c'est fini. La procédure iPhone le rappelle. Un indicateur « Restauration en cours… » pourrait être proposé plus tard (proposition, non validée).

## 1. Résumé

| | Résultat |
|---|---|
| Commande | `npm test` (`scripts/test-all.mjs`) : compilation, types, contrats JSON, tests de l’algorithme Readiness 1.1, export, 9 suites de bout en bout |
| Étapes | **14/14 réussies** (compilation comprise) |
| Vérifications automatisées | **197/197** (dont 21 pour la RC4 : 18 tests d’acceptation, D1, M1, E0) |
| Erreurs dans la console | aucune |
| Requêtes externes | 0, comptées dans chaque suite |
| Environnement | Chromium (Playwright 1.63), émulation iPhone (375 × 667, 390 × 844, 430 × 932), écran ×2, tactile, `fr-CA`, fuseau America/Toronto ; zones de sécurité iOS simulées dans les suites RC2 et RC4 |
| Date | 18 décembre 2026 (exécution finale, sur la version RC4 livrée ; un vendredi, jour de repos dans la démo) |

Toutes les suites des versions précédentes sont conservées et exécutées : la consolidation ne réduit pas la couverture. Quand la navigation a changé, les anciens noms d'onglets sont traduits vers le nouveau chemin et les assertions restent inchangées. Les suites restent séparées, parce que chacune part d'une ancienne version différente pour tester sa migration. Un exécuteur unique les enchaîne et produit le rapport.

## 2. Où chaque test a été exécuté

| Environnement | Statut |
|---|---|
| **Chrome / Chromium** (émulation iPhone) | ✅ **exécuté** : 197/197 vérifications (dont 19 tests de l’algorithme Readiness, exécutés sous Node.js sans navigateur) |
| **WebKit** (moteur de Safari, Playwright) | ❌ **non exécuté** : non disponible dans l'environnement de développement (aucun téléchargement possible). Commande prévue : installer `npx playwright install webkit`, puis relancer les suites avec WebKit |
| **Vrai iPhone avec Safari** | ❌ **non exécuté** : à faire par l'utilisatrice (`VALIDATION-MANUELLE.md`). **Aucune validation Safari réelle n'est déclarée.** |

## 2 bis. Automatisé ou manuel

- **Automatisé et exécuté** : tout ce qui figure en annexe, avec le résultat réel.
- **Non automatisable ici, à valider manuellement** (`VALIDATION-MANUELLE.md`) : Safari et WebKit sur un vrai iPhone, ajout à l'écran d'accueil et icône, conservation des données par iOS, publication réelle sur GitHub Pages (HTTPS, délai de déploiement), feuille de partage iOS, ergonomie au doigt et lisibilité en plein soleil. **Ces points n'ont pas été exécutés** : ils ne sont pas déclarés testés.
- **Limites des tests automatisés** :
  - Chromium remplace Safari (WebKit n'est pas disponible dans cet environnement) ;
  - le service worker est testé en HTTP local par un drapeau réservé aux tests (`__FORCE_SW__`) ; en production, il ne s'active qu'en HTTPS ;
  - la migration depuis la production utilise le fichier exact publié (build `1.1.0-mxmd7sup`), mais pas les données réelles de l'utilisatrice.

## 3. Matrice de traçabilité par domaine

| Domaine | Tests (suite › n°) |
|---|---|
| Entraînement | V1.0 › 2, 3 ; V1.1 › 1, 2, 2b, 5 ; RC1 › R5 |
| Importation de programmes | V1.0 › 1 ; Formats › programme (schéma + application) ; Export UI |
| Importation d'ajustements | V1.0 › 13, 14, 15 ; Formats › ajustement |
| Carnet d'entraînement | V1.0 › 4, 5, 6, 7 ; V1.1 › 3, 4, 6, 7, 7b, 8, 8b |
| Progression | V1.0 › 9 ; V1.1.3 › 18 (statistiques sportives non faussées) ; RC1 › R8 ; RC4 › E10 |
| Check-ins | V1.1.1 › 1, 9, 11, M2 ; V1.1.2 › R ; RC1 › R6, R7 |
| Cycle | V1.1.4 › 14b (export uniquement si coché) ; RC1 › R12 |
| Activités de récupération | V1.1.1 › 2, 3, 4, 4b, 5, 8, 12 ; V1.1.4 › 6 ; RC1 › R6 |
| Favoris | V1.1.1 › 6, 7 ; RC1 › R5, R6 |
| Body Map | V1.1.2 › 1 à 6, 5b, 13 ; V1.1.3 › BM |
| Symptômes | V1.1.2 › 7 à 12 ; V1.1.4 › 7, 8 ; RC1 › R6 |
| Consultations | V1.1.3 › 1 à 6 |
| Réhabilitation | V1.1.3 › 7 à 13, 18 ; V1.1.4 › 9, 10 ; RC1 › R6, R11 |
| Restrictions | V1.1.3 › 14 à 17 ; V1.1.4 › 13 ; RC1 › R5 |
| Readiness | V1.1.4 › 1 à 4, V, 13, 17 ; RC4 › E11 ; **Readiness 1.1** › 0, H3, H7, H14, H21, H28, UP, UP28, DOWN, MISS1, MISS2, FEW, NONE, ZERO, D0, COV, HIST, EXP, PRIV ; RC2 › T10 |
| Tendances | V1.1.4 › 5 à 12 ; RC1 › R7, R8 |
| Exports JSON | V1.0 › 10, 11, 12 ; V1.1 › 9, 9b ; V1.1.1 › 12 ; V1.1.2 › 14 ; V1.1.3 › 19, 20 ; V1.1.4 › 14, 14b ; RC4 › E13 ; Formats (10 validations, dont bilan 1.6 et rétrocompatibilité 1.5) |
| Confidentialité | V1.1.1 › 15 ; V1.1.2 › 14, 18 ; V1.1.3 › 20, 24 ; V1.1.4 › 14b, 18 ; RC1 › R14 |
| Sauvegarde et restauration | V1.0 › 16 ; V1.1.1 › B ; V1.1.2 › 15 ; V1.1.3 › 21 ; V1.1.4 › 15 ; RC1 › R9 ; RC4 › E14 |
| Migrations | V1.1 › 10, 10b ; V1.1.1 › M1 ; V1.1.2 › M1 ; V1.1.3 › M1 ; V1.1.4 › M1 ; RC1 › R1, R15 ; RC4 › M1 (directe 1.1.0 → RC4, avec séance redatée par l’ancien contournement) |
| Navigation | V1.1 › 7b ; V1.1.4 › 20 ; RC1 › R7, R13 ; RC2 › T5, T7, T8, T10 |
| Écran Aujourd’hui (RC2/RC3) | RC2 › T1, **T1b** (jour de repos, 3 tailles), T2 à T17 (dont T15 « Commencer plus tôt », T16 programme à venir, T17 programme terminé) ; avant : T1 à T13 (premier écran, ordre, séance, semaine, check-ins, réhabilitation, Readiness, plusieurs séances, jour de repos, sans programme) ; RC1 › R5, R6 |
| Installation (GitHub Pages, hors ligne, mise à jour) | RC1 › R2, R3, R4 (+ validation manuelle sur iPhone) |
| Utilisation mobile | toutes les suites (écran iPhone émulé) ; V1.1.4 › 20 ; RC1 › R13 ; RC2 › T1, T2, T3 (3 tailles, zones de sécurité, zones tactiles, débordements) (+ validation manuelle) |
| Démonstration | RC1 › R10 |
| Intégrité (doublons, références, fichiers invalides) | RC1 › R9 |
| **Entraînements supplémentaires (RC4)** | RC4 › D1, M1, E1 à E18, E0 (détail § 3 ter) |

## 3 bis. Décisions finales (RC3)

| Décision | Tests |
|---|---|
| D01 — Readiness 1.1 : historiques de 3, 7, 14, 21 et 28 jours ; charge régulière, en hausse, en baisse ; séances sans durée ou RPE ; historique insuffisant ; référence nulle ; jours antérieurs à D0 ; couverture et redistribution ; conservation des scores historiques ; version exportée ; autorisations | `scripts/test-readiness.ts` : H3, H7, H14, H21, H28, UP, UP28, DOWN, MISS1, MISS2, FEW, NONE, ZERO, D0, COV, HIST, EXP, PRIV ; V1.1.4 › V, 14, 14b |
| D02 — Jour de repos, « Commencer plus tôt », dates prévue et réelle, programme non déplacé, restriction visible | RC2 › T12, T15 |
| D03 — Programme à venir (semaine 1, date de début) ou terminé (historique) | RC2 › T16, T17 ; V1.0 › 2, 3 |
| D04 — Ordre et premier écran conservés | RC2 › T1, T4 |

## 3 ter. Tests d’acceptation RC4 — entraînements supplémentaires

Suite `scripts/e2e-rc4.mjs`, servie sous `/hybrid2027/` comme GitHub Pages. Horloge fixée au vendredi 18 décembre 2026, jour de repos dans la démo.

| N° | Test demandé | Résultat | Ce qui est vérifié |
|---|---|---|---|
| D1 | (diagnostic) | ✅ | Le défaut est reproduit sur la production 1.1.0 : séance redatée restée dans la semaine 4, absente de la semaine en cours, séance prescrite remplacée. |
| M1 | Migration directe | ✅ | 1.1.0 → RC4, IndexedDB v1 → v5 : programmes, versions, réalisations, suivis et bilans identiques. La séance redatée est signalée. Un supplémentaire peut être ajouté immédiatement. |
| E1 | Séance rapide un jour de repos | ✅ | Le jour reste « Jour de repos ». Une pastille et une marque « + » apparaissent. Les données enregistrées : `kind: extra`, `programId` vide, durée 45, RPE 6. |
| E2 | Séance détaillée un jour d’entraînement | ✅ | Ajout depuis la séance du jeudi : carnet, check-in, 2 séries validées, bilan. La séance programmée du jour n’est pas modifiée. |
| E3 | Deux supplémentaires le même jour | ✅ | 2 supplémentaires listés. Sans durée ni RPE, les champs sont absents (jamais 0). |
| E4 | Saisie rétroactive | ✅ | Le 9 décembre est rattaché à la semaine 2 pour l’analyse. Une date future est refusée. |
| E5 | Sans programme actif | ✅ | Saisie rapide affichée dans Aujourd’hui ; modes détaillé et duplication accessibles ; aucun programme créé. |
| E6 | Duplication sans modifier l’original | ✅ | 20 identifiants nouveaux, aucun résultat copié. Les versions du programme sont identiques octet pour octet. |
| E7 | Modifier un supplémentaire terminé | ✅ | Même identifiant, durée modifiée, RPE conservé. Suppression après confirmation. |
| E8 | Fermer et rouvrir sans perte | ✅ | Le navigateur est fermé complètement. La copie commencée est reprise depuis « Séance en cours » et terminée. |
| E9 | Historique et bonne semaine | ✅ | Progression › Séances liste tout. Programme : semaines 2 et 3 correctes, semaine 4 vide. |
| E10 | Statistiques et progression | ✅ | Statistiques par type ; back squat dans Force et dans la progression du bilan. |
| E11 | Readiness | ✅ | Charge aiguë +210 (30 min × RPE 7) ; données croisées du 17 et du 18 décembre exactes. |
| E12 | Adhérence | ✅ | Compteurs programmés et adhérence identiques avant et après ; +3 supplémentaires. |
| E13 | Export JSON conforme | ✅ | Bilan 1.6 valide ; l’exemple 1.5 reste valide avec le schéma 1.6 ; section Markdown dédiée. |
| E14 | Sauvegarde et restauration | ✅ | 4 supplémentaires sauvegardés. Une ancienne sauvegarde 1.0 est restaurée, puis la nouvelle : les 4 sont identiques. |
| E15 | Restrictions actives | ✅ | Visibles au choix du mode, dans la saisie rapide et dans le carnet en cours. |
| E16 | Aucun double comptage | ✅ | Réalisations uniques = programmées + supplémentaires. Durée totale = somme des enregistrements. |
| E17 | Ergonomie mobile | ✅ | iPhone SE et Pro Max avec zones de sécurité simulées : semaine et check-ins dans le premier écran, zones tactiles ≥ 34 px, aucun débordement. |
| E18 | Toutes les régressions | ✅ | La suite complète passe (14/14 étapes, 197/197). Dans la suite RC4 : ordre d’Aujourd’hui, « Commencer plus tôt » et compteur conservés. |
| E0 | (transversal) | ✅ | Aucune requête externe, aucune erreur dans la console. |

**Stabilité.** Le 18 décembre, trois anciennes suites échouaient aussi avec la RC3 : `e2e-v11` 9b, `e2e-v113` 13 et `e2e-rc2` T1/T5. Elles dépendaient du jour d’exécution et ont été rendues indépendantes de la date, sans retirer ni assouplir aucune vérification. L’exécution du jour de repos a aussi révélé un vrai défaut de la RC3 : sur iPhone SE, les check-ins dépassaient de 13 px un jour de repos. Il est corrigé, et le test T1b le couvre désormais (`RAPPORT-MODIFICATIONS-RC4.md` § 5 bis).

## 4. Critères d'acceptation des versions précédentes

| Version | Critères | Couverture |
|---|---|---|
| V1.0 (16) | 1 à 16 | suite V1.0, un test par critère |
| V1.1 (10) | 1 à 10 | suite V1.1, plus 2b, 7b, 8b, 9b, 10b |
| V1.1.1 (15) | 1 à 12, 14, 15 ; 13 (« fonctions précédentes opérationnelles ») | suite V1.1.1 ; critère 13 = exécution des suites V1.0 et V1.1 |
| V1.1.2 (18) | 1 à 15, 18 ; 16 et 17 (« Wellness et entraînement toujours opérationnels ») | suite V1.1.2 ; 16 et 17 = suites V1.0, V1.1, V1.1.1 |
| V1.1.3 (24) | 1 à 21, 24 ; 22 et 23 (« Wellness, Body Map et entraînement opérationnels ») | suite V1.1.3 ; 22 et 23 = suites précédentes |
| V1.1.4 (20) | 1 à 15, 17 à 20 ; 16 (« versions précédentes opérationnelles ») | suite V1.1.4 ; 16 = suites précédentes |
| RC2 (§8 du mandat) | navigation depuis Aujourd’hui, entraînement, check-ins, restrictions, réhabilitation, favoris, symptômes, Readiness détaillé, jours sans entraînement, plusieurs séances, installation sans programme, 3 tailles d’écran | RC2 › T1 à T14 ; RC1 › R6 (favoris, symptômes) ; sauvegardes et exports : suites précédentes |
| Consolidation RC1 | §11 parcours, §12 réhabilitation, §13 cycle, §15 démonstration, §16 persistance, §18 confidentialité, §20 GitHub | suite RC1 (R1 à R15) ; documentation |

## 5. Parcours d'intégration (§11 du mandat)

| Parcours | Couverture automatisée |
|---|---|
| Consultation → régions → symptômes → prescription → réhabilitation dans Programme → réalisation → bilan | V1.1.3 › 1 à 7, 9, 11, 19 (chaîne complète dans une même suite) |
| Pastille → occurrence → historique → tendances → bilan | V1.1.1 › 2, 9, 12 ; V1.1.4 › 6 ; RC1 › R6 |
| Body Map → épisode → observations → check-in → historique → tendances → bilan | V1.1.2 › 1 à 11, 14 ; V1.1.4 › 7, 8 |
| Restriction : saisie → active → avertissement dans Programme → modification ou levée → historique | V1.1.3 › 14 à 17 |
| Import du programme → séance → réalisation → progression → analyse Wellness → bilan | V1.0 › 1 à 12 ; V1.1.4 › 11, 14 ; RC1 › R8 |
| Absence de double comptage | V1.1.1 › 7 ; V1.1.3 › 3, 4 ; RC1 › R6 (même enregistrement partout) |

## 6. Limitations connues des tests

- Pas de test sur un appareil iOS réel, ni dans WebKit.
- Les dates du jour influencent la démonstration : les suites gèrent les cas du dimanche et du milieu de semaine. Un passage d'heure ou de minuit pendant une exécution n'est pas couvert.
- La suite V1.1.3 dure environ 3 minutes (interface parcourue en entier).
- Les zones de sécurité iOS sont simulées par les variables CSS de l’application (Chromium n’a pas d’encoche) ; le rendu réel de l’encoche et de la barre d’accueil reste à vérifier sur iPhone.
- Le jour de repos est testé en fixant l’horloge du navigateur (mercredi 16 décembre 2026).
- La fiabilité de la vérification hors ligne (R2) a été renforcée après une erreur intermittente du test lui-même. Ce n'était pas un défaut de l'application : le test lisait l'écran sans attendre. La suite RC1 a ensuite été exécutée 4 fois de suite sans échec.

## Annexe — sortie brute de `npm test`

Exécution : 2026-12-18 15 h 56 min 15 s · 14/14 étapes réussies · 197/197 vérifications

### ✅ Compilation

`node scripts/build.mjs` · 0 s



### ✅ Vérification des types (TypeScript)

`npx tsc --noEmit -p .` · 3 s



### ✅ Contrats JSON : schémas + validation par l’application

`npx tsx scripts/verify-formats.ts` · 1 s

- ✅ schéma  exemple-programme-1-semaine.json → program.schema.json
- ✅ schéma  exemple-ajustement-semaine-2.json → adjustment.schema.json
- ✅ schéma  program-12-semaines.json → program.schema.json
- ✅ schéma  adjustment-semaine-2.json → adjustment.schema.json
- ✅ schéma  weekly-report-exemple.json → weekly-report.schema.json
- ✅ schéma  exemple-bilan-v1.6-supplementaires.json → weekly-report.schema.json
- ✅ schéma  historique/exemple-bilan-complet-v1.5.json → weekly-report.schema.json
- ✅ schéma  historique/exemple-bilan-complet-v1.5.json → weekly-report-1.5
- ✅ app     programme : 0 erreur(s), 0 avertissement(s) [] []
- ✅ app     ajustement : 0 erreur(s) [] [ 'Semaine 2 ajoutée au programme (phase « Fondations »).' ]


### ✅ Readiness 1.1 — tests de l’algorithme (historique, charge, couverture, versions, export)

`npx tsx scripts/test-readiness.ts` · 1 s

- ✅ 0. Version de l’algorithme (readiness-1.1 ; charge 10 % ; total 100 %)
- ✅ H3. Historique de 3 jours, charge régulière (3 j observés ; exclue : historique de charge insuffisant (3/14 jours depuis la première séance))
- ✅ H7. Historique de 7 jours, charge régulière (7 j observés ; exclue : historique de charge insuffisant (7/14 jours depuis la première séance))
- ✅ H14. Historique de 14 jours, charge régulière (14 j observés ; rapport 1.00 → 100/100, référence partielle)
- ✅ H21. Historique de 21 jours, charge régulière (21 j observés ; rapport 1.00 → 100/100, référence partielle)
- ✅ H28. Historique de 28 jours, charge régulière (28 j observés ; rapport 1.00 → 100/100)
- ✅ UP. Hausse réelle de charge détectée (rapport 1.50 → 50/100 ; la version 1.0 aurait donné 2,0 → 0)
- ✅ UP28. Hausse à 28 jours : identique à la version 1.0 (rapport 1,60 → 40/100)
- ✅ DOWN. Diminution de charge non pénalisée (rapport 0.57 → 100/100)
- ✅ MISS1. Trop de séances sans durée ou RPE : dimension exclue (8/12 calculables < 75 %)
- ✅ MISS2. Quelques séances sans durée : exclues des sommes, dimension disponible (10/12 ≥ 75 % ; charges inconnues jamais comptées comme 0)
- ✅ FEW. Moins de 4 séances avec charge : dimension exclue (moins de 4 séances avec durée et RPE (3/3))
- ✅ NONE. Aucune séance : dimension exclue
- ✅ ZERO. Référence de charge nulle : dimension exclue (pas de division par zéro) (référence de charge nulle)
- ✅ D0. Jours antérieurs à la première séance exclus (D0 = 2026-12-04)
- ✅ COV. Couverture avant redistribution et poids redistribués (7 j : charge exclue, couverture 65 %, score 100 ; 14 j : couverture 75 %, charge 50/100 → score 93 = (100×65 + 50×10) ÷ 75)
- ✅ HIST. Scores historiques conservés avec leur version (score 1.0 du 2026-12-15 intact ; nouveaux jours en 1.1)
- ✅ EXP. Bilan : version d’algorithme exportée par jour (jour courant : readiness-1.1 ; 2026-12-15 : readiness-1.0)
- ✅ PRIV. Bilan : autorisations respectées (sans check-ins : pas de Readiness ; sans carte corporelle : recalcul 1.1 sans elle)


### ✅ Export du bilan depuis l’interface

`node scripts/verify-ui.mjs` · 7 s



### ✅ V1.0 — 16 critères (entraînement, import, carnet, progression, export, sauvegarde)

`node scripts/e2e.mjs` · 18 s

- ✅ 1. Importer un programme de 12 semaines (aperçu : 12 / 36 / 228)
- ✅ 2. Visualiser mes trois séances de la semaine (3 cartes)
- ✅ 3. Commencer un entraînement
- ✅ 4. Effectuer mon check-in
- ✅ 5. Cocher mes séries et enregistrer mes charges (2 séries cochées)
- ✅ 6. Quitter et reprendre une séance (séries 2, valeur 5200)
- ✅ 7. Enregistrer mon RPE et mon énergie après
- ✅ 8. Retrouver mes données après fermeture (1 séance(s) enregistrée(s))
- ✅ 9. Consulter ma progression
- ✅ 10. Générer mon bilan hebdomadaire
- ✅ 11. Répondre à quatre questions adaptatives maximum (3 questions)
- ✅ 12. Exporter mon rapport pour ChatGPT (MD 18130 car., JSON hybrid2027.weeklyReport)
- ✅ 13. Importer une programmation ajustée
- ✅ 14. Vérifier les modifications avant de les accepter
- ✅ 15. Conserver mon historique (2 versions)
- ✅ 16. Sauvegarder et restaurer l’ensemble de mes données (9 → 9 séances)


### ✅ V1.1 — carnet sans chronomètre (migration depuis 1.0.0)

`node scripts/e2e-v11.mjs "<fixtures>/builds/1.0.0"` · 51 s

- ✅ 10. Retrouver toutes mes données historiques après la mise à jour ({"programs":2,"versions":2,"logs":9,"recovery":30,"bodycomp":12,"references":1,"reviews":1})
- ✅ 10b. Reprendre une séance commencée en v1.0, sans chronomètre
- ✅ 1. Ouvrir un entraînement sans démarrer de chronomètre
- ✅ 2. Cocher directement mes séries et mes exercices (2/2 séries cochées d’un geste, aucun minuteur de repos déclenché)
- ✅ 2b. Passer un exercice et naviguer librement
- ✅ 3. Modifier mes résultats à tout moment
- ✅ 4. Fermer l’application et reprendre ma séance (3 séries cochées conservées)
- ✅ 5. Terminer une séance partiellement réalisée (confirmation non bloquante)
- ✅ 6. Accéder directement au questionnaire post-entraînement (durée vide par défaut)
- ✅ 7. Enregistrer ma séance sans renseigner de durée (statut modified, durée undefined, plaisir 5)
- ✅ 7b. Retour à la page principale après enregistrement
- ✅ 8. Enregistrer rétroactivement un entraînement déjà effectué (date de réalisation modifiée : prévue 2026-12-22, réalisée 2026-12-16)
- ✅ 8b. Rouvrir une séance terminée et corriger ses données (statut conservé : completed)
- ✅ 9. Générer un bilan hebdomadaire fidèle aux données saisies (S2 : durée 135 min sur 2/2 séances, volume 4637 kg)
- ✅ 9b. Durée manquante traitée comme manquante (ni 0, ni prescrite) (S4 : durée 52 = somme des seules durées saisies, 1/2 renseignées)


### ✅ V1.1.1 — Wellness (migration depuis 1.1.0)

`node scripts/e2e-v111.mjs "<fixtures>/builds/1.1.0" "tests/fixtures/sauvegarde-v1.0-demo.json"` · 30 s

- ✅ M1. Migration non destructive 1.1 → 1.1.1 (IndexedDB v1 → v2) (base v5, {"programs":1,"versions":1,"logs":8,"recovery":28,"bodycomp":12,"references":1,"reviews":1})
- ✅ M2. Check-in saisi en 1.1 relu dans Wellness (même enregistrement, sans doublon) (énergie « Énergie générale 4/5 », sommeil 7 h 30)
- ✅ 1. Check-in du matin ou du soir en moins de 60 secondes (matin 11 gestes, soir 8 gestes, tout en pastilles ; enregistré sans bouton « valider »)
- ✅ 2. Enregistrer une séance de sauna en un seul clic (aucune fenêtre, aucun formulaire ; occurrence sans détail)
- ✅ 3. Plusieurs activités dans une même journée
- ✅ 4. Plusieurs occurrences d’une même activité (compteur « ×2 »)
- ✅ 4b. Annuler rapidement un enregistrement accidentel
- ✅ 5. Ajouter des détails facultatifs après l’enregistrement (derniers paramètres proposés, appliqués seulement sur demande)
- ✅ 6. Sélectionner et réorganiser mes favoris (après ajout + « monter » : sauna, foam-roller, mobility, cold-bath, compression-boots ; après retrait : sauna, foam-roller, cold-bath, compression-boots)
- ✅ 7. Favoris directement accessibles depuis Aujourd’hui (sans double enregistrement)
- ✅ 8. Créer une activité personnalisée (renommer, catégorie, archiver sans perdre l’historique)
- ✅ 9. Consulter et modifier les journées précédentes (hier : stress 5/5, sieste enregistrée, suppression puis annulation)
- ✅ 10. Données persistantes après fermeture et réouverture (7 occurrences, 1 activité perso)
- ✅ 11. Données manquantes jamais interprétées comme des zéros (humeur effacée → absente ; foam roller sans durée → null ; humeur moyenne null)
- ✅ 12. Activités de récupération incluses dans le bilan lorsque sélectionnées (sauna ×2, 40 min ; option décochée → absente)
- ✅ B. Sauvegarde/restauration incluant Wellness ; anciennes sauvegardes v1.0 compatibles (sauvegarde v1.0 : ok)
- ✅ 14. Aucun champ d’effet ressenti
- ✅ 15. Aucune intégration externe (aucune requête hors de l’app) (0 requête(s) externe(s))


### ✅ V1.1.2 — Body Map (migration depuis 1.1.1)

`node scripts/e2e-v112.mjs "<fixtures>/builds/1.1.1" "tests/fixtures/sauvegarde-v1.0-demo.json"` · 27 s

- ✅ M1. Migration non destructive 1.1.1 → 1.1.2 (IndexedDB v2 → v3) (base v5 ; douleur « Genou » et région texte « mollets » intactes ; aucun épisode inventé)
- ✅ R. Check-in : un seul indicateur musculaire (Fatigue musculaire), historique conservé
- ✅ 1. Sélectionner plusieurs régions simultanément (Quadriceps droit, Genou gauche, Lombaires, Mollet gauche, Mollet droit, Trapèze droit)
- ✅ 2. Sélectionner des régions de face et de dos dans une même saisie
- ✅ 3. Distinguer la gauche et la droite
- ✅ 4. Enregistrer plusieurs régions avec les mêmes caractéristiques (4 régions : douleur 3/10, après l’entraînement, déclencheur course)
- ✅ 5. Modifier individuellement leurs caractéristiques (lombaires : raideur 5/10 ; mollet gauche : nouvel épisode → 1 épisode)
- ✅ 6. Enregistrer une région sans formulaire long (recherche + 2 touches) (intensité absente = non renseignée, pas 0)
- ✅ 5b. Modifier une région après l’enregistrement
- ✅ 7. Suivre un symptôme pendant plusieurs jours (12-16 → 3/10, 12-17 → 4/10, 12-18 → 1/10)
- ✅ 8. Mettre à jour son intensité depuis le check-in quotidien (rappel de la dernière intensité, une observation par jour, corrigeable)
- ✅ 9. Les observations précédentes sont conservées (aucune observation créée automatiquement pour les symptômes non mis à jour)
- ✅ 10. Marquer un épisode comme résolu
- ✅ 11. Consulter les épisodes résolus (et créer une récidive sans fusion)
- ✅ 12. Les anciennes douleurs demeurent accessibles (« Genou » sans côté : aucune correspondance imposée ; conversion choisie → épisode, saisie d’origine conservée)
- ✅ 13. Les activités de récupération référencent les régions corporelles (3 régions choisies sur la silhouette ; ancien texte conservé)
- ✅ 14. Données incluses ou exclues du bilan selon les autorisations (inclus : 9 épisodes ; sans commentaires : commentaires nuls ; exclu : aucune trace)
- ✅ 15. Anciennes sauvegardes compatibles ; sauvegarde 1.1.2 complète (sauvegarde v1.0 : ok ; 9 épisodes / 11 observations restaurés)
- ✅ 18. Aucune intégration externe (0 requête(s))


### ✅ V1.1.3 — Soins & réhabilitation (migration depuis 1.1.2)

`node scripts/e2e-v113.mjs "<fixtures>/builds/1.1.2" "tests/fixtures/sauvegarde-v1.0-demo.json"` · 200 s

- ✅ M1. Migration non destructive 1.1.2 → 1.1.3 (IndexedDB v3 → v4) (base v5, {"logs":8,"rec":9,"eps":1})
- ✅ 2. Compléter une activité professionnelle déjà enregistrée (même activité, liée par identifiants stables)
- ✅ 1. Créer une consultation professionnelle rapidement (3 touches, 2.2 s automatisées)
- ✅ 3. Une consultation réalisée n’est comptabilisée qu’une seule fois (ré-enregistrée : toujours une seule activité « Ostéopathie »)
- ✅ 4. Une consultation future n’est pas comptabilisée comme réalisée
- ✅ 5. Associer plusieurs régions corporelles à une consultation (calf-l, calf-r, knee-l — face et dos)
- ✅ 6. Associer plusieurs symptômes existants (2 épisodes liés ; aucun épisode créé, résolu ni modifié)
- ✅ 7. Créer des prescriptions de réhabilitation (depuis une consultation et depuis Réhabilitation ; version 1 enregistrée)
- ✅ 8. Définir différentes fréquences de réalisation (7 types disponibles ; 3×/sem. → lun, mer, ven proposés et modifiables)
- ✅ 9. Les exercices apparaissent automatiquement dans la programmation (jour d’entraînement 2026-12-17 : 3 exercices ; « Au besoin » jamais dû)
- ✅ 10. Les exercices apparaissent aussi les jours de repos (jour de repos 2026-12-16 : 4 exercices, dont l’isométrie « jours de repos »)
- ✅ 11. Confirmer la réalisation en un clic (paramètres prescrits figés dans la réalisation)
- ✅ 12. Une modification de prescription adapte les exercices futurs (v2 « 3 × 12 » dès aujourd’hui)
- ✅ 13. Les réalisations historiques restent intactes (réalisation du 2026-12-16 : prescrit 3 × 8, version 1)
- ✅ 14. Créer, prolonger et lever une restriction (course limitée prolongée de 25 jours ; restriction wall balls levée)
- ✅ 15. Les restrictions actives sont visibles dans Entraînement (Aujourd’hui, détail de séance, vue hebdomadaire ; la restriction levée n’apparaît plus)
- ✅ 16. Avertissement sur les exercices concernés (correspondance explicite) (« Endurance & Stability » 2026-12-21 : avertissement sur la course uniquement)
- ✅ 17. La programmation sportive n’est pas modifiée automatiquement (programmes et versions identiques, aucune prescription copiée)
- ✅ 18. Les données de réhabilitation ne faussent pas les statistiques sportives (volume, 1RM et listes d’exercices calculés uniquement sur les séances)
- ✅ 19. Les nouvelles données sont exportables dans le bilan hebdomadaire (bilan 1.4 : 2 consultations, 6 prescriptions, 2 réalisations, 2 restrictions)
- ✅ 20. Les autorisations d’exportation sont respectées (sans « sensibles » : aucun texte de consultation ; sans consultations : aucun identifiant de consultation ; sans carte : aucun épisode ; sans réhab/restrictions : aucune référence croisée)
- ✅ BM. Body Map : section repliable, mise à jour groupée, zoom des petites régions (2 symptômes mis à jour d’un geste ; face interne du tibia : 10 px → 19 px de large, 68 → 135 px de haut)
- ✅ 21. Les anciennes sauvegardes demeurent compatibles (sauvegarde v1.0 : ok ; 1.1.3 restaurée : {"careVisits":3,"rehabPrescriptions":6,"rehabVersions":7,"rehabCompletions":2,"restrictions":2})
- ✅ 24. Aucune intégration externe (0 requête(s))


### ✅ V1.1.4 — Readiness & tendances (migration depuis 1.1.3)

`node scripts/e2e-v114.mjs "<fixtures>/builds/1.1.3" "tests/fixtures/sauvegarde-v1.0-demo.json"` · 30 s

- ✅ M1. Migration non destructive 1.1.3 → 1.1.4 (IndexedDB v4 → v5) (base v5, 59 enregistrements conservés)
- ✅ 1. Readiness explicable consultable (score 52/100, 7 dimensions pondérées, méthode documentée, carte compacte sur Aujourd’hui)
- ✅ 3. Facteurs qui influencent le score compréhensibles (favorables, vigilance, manquantes ; chaque entrée observée ou calculée est affichée)
- ✅ 2. Le score distingue données manquantes et valeurs nulles (douleur 0/10 → 100/100 et couverture 90 % ; douleur absente → dimension exclue, couverture 75 % ; 2026-12-14 sans saisie → non calculable)
- ✅ 13. Restrictions visibles indépendamment du Readiness (affichées même quand le score est non calculable ; mention séparée sur Aujourd’hui)
- ✅ 4. Références physiologiques personnelles consultables (HRV : 57.6 ms sur 16 mesures des 28 jours précédents, jour évalué exclu ; FC repos et sommeil aussi)
- ✅ V. Scores historiques conservés avec leur version d’algorithme (40 scores conservés ; le score « readiness-0.9 » du 2026-11-28 n’est pas réécrit)
- ✅ 5. Tendances sur 7, 28 et 90 jours (15 indicateurs, référence personnelle tracée, sans interpolation ; bascule 28→90 j en 39 ms)
- ✅ 6. Activités de récupération par période (7 j : 6 ; 90 j : 8 ; filtre Thermothérapie : 3 ; durées renseignées distinguées)
- ✅ 7. Historique des symptômes visualisable (carte historique colorée par fréquence ; mollet gauche : 2 épisodes, durée et intensités initiale/dernière)
- ✅ 8. Régions fréquemment signalées identifiables (mollet gauche marqué « récurrente » : 2 épisodes distincts)
- ✅ 9. Réalisations de réhabilitation consultables (quotidien : prévu 11, réalisé 1, non réalisé 1 ; « au besoin » séparé ; « 3 fois/semaine » suivi à la semaine ; versions listées)
- ✅ 10. Réalisations partielles et non renseignées distinguées (partiel 1 ≠ sans saisie 8 ≠ non réalisé 1)
- ✅ 11. Comparaison temporelle sport / Wellness (9 analyses ; charge J / HRV J+1 : 9 jours appariés)
- ✅ 12. Aucune causalité non démontrée présentée (association descriptive seulement à partir de 14 jours comparables ; mention explicite « pas de causalité »)
- ✅ 19. Aucune modification automatique de programmation (programmes et versions identiques après calculs et synchronisation)
- ✅ 17. Aucune nouvelle saisie quotidienne obligatoire (sans check-in : « Non calculable », rien n’est bloqué ; consulter les Insights n’écrit aucune donnée Wellness)
- ✅ 20. Application utilisable sur iPhone (390 × 844) (aucun débordement horizontal sur les 7 vues ; onglets 36 px de haut ; 90 jours rendus en 39 ms)
- ✅ 14. Le bilan contient les nouvelles informations autorisées (bilan 1.6 : 7 jours de Readiness avec version, références, résumés 7/28 j, 28 jours de données sources)
- ✅ 14b. Exclusions respectées dans scores, résumés et données croisées (sans check-ins : ni Readiness ni valeurs Wellness OK ; sans carte : score recalculé sans elle OK ; sans résultats : pas de charge OK ; cycle seulement si coché OK)
- ✅ 15. Les anciennes sauvegardes demeurent compatibles (sauvegarde v1.0 : ok ; sauvegarde 1.1.4 restaurée avec 40 scores versionnés)
- ✅ 18. Aucune intégration externe (0 requête(s))


### ✅ RC2/RC3 — Aujourd’hui « plan de match » (3 tailles d’iPhone, repos, commencer plus tôt, programme à venir ou terminé, séances multiples, sans programme)

`node scripts/e2e-rc2.mjs` · 33 s

- ✅ T1. Premier écran sans défilement : séance, bouton Commencer, semaine, check-ins (iPhone SE (375 × 667) : tout visible (bas des check-ins 589 px, barre 602 px) ; iPhone 13/14 (390 × 844) : tout visible (bas des check-ins 616 px, barre 745 px) ; iPhone Pro Max (430 × 932) : tout visible (bas des check-ins 628 px, barre 833 px) ; avec le bandeau « Démo fictive »)
- ✅ T1b. Premier écran sans défilement un jour de repos : carte de repos, semaine, check-ins (iPhone SE (375 × 667) : tout visible ; iPhone 13/14 (390 × 844) : tout visible ; iPhone Pro Max (430 × 932) : tout visible ; avec le bandeau « Démo fictive »)
- ✅ T2. Zones de sécurité iOS respectées (haut et barre du bas) (variables safe-area appliquées : haut décalé, barre du bas rehaussée de l’encoche)
- ✅ T3. Zones tactiles ≥ 34 px de haut et ≥ 40 px de large, aucun débordement horizontal (3 tailles × 5 espaces)
- ✅ T4. Ordre : séance → semaine → check-ins → restrictions → réhab → symptômes → favoris → Readiness → signaux (plan → week → checkins → restrictions → rehab → readiness → signals)
- ✅ T5. Carte « À faire aujourd’hui » complète, restriction signalée et visible dans le détail (À faire aujourd’hui · À venir · Ajouter · Hybrid CrossFit)
- ✅ T6. Commencer l’entraînement en un toucher depuis Aujourd’hui (check-in avant séance affiché ; carte « Séance en cours » pour reprendre)
- ✅ T7. Aperçu de la semaine : 7 jours, jour actuel, repos, statuts, réalisées / prévues, accès à la séance (2/3 réalisées ; 14:completed 15:modified 16:repos 17:in_progress 18:repos 19:repos 20:repos)
- ✅ T8. Check-ins Matin / Soir : non renseigné, partiel ou complété ; ouverture directe (partial:Matin Partiel · 3/9 | done:Soir Complété)
- ✅ T9. Réhabilitation : résumé de progression du jour mis à jour en un toucher (· 0/1 aujourd’hui → · 1/1 aujourd’hui)
- ✅ T10. Readiness compact en bas, signaux à part, détail complet dans Wellness (60 · Disponibilité modérée ; signaux séparés : oui)
- ✅ T11. Journée comprenant plusieurs séances (carte : 2 séances ; jour 17 : 2 pastilles ; choix de la séance au toucher)
- ✅ T12. Jour sans entraînement : carte compacte « Jour de repos » (À faire aujourd’hui · Ajouter · Jour de repos · Prochaine séance : Hybrid CrossFit, prévue le Jeu 17 déc. › · Commencer plus tôt · Date prévue conservée ; date réelle notée à part. · 1 restriction active ›)
- ✅ T13. Installation sans programme : accueil, check-ins et Readiness disponibles (checkins → readiness)
- ✅ T15. Jour de repos : information principale, « Commencer plus tôt » secondaire, dates distinctes (séance prévue le 2026-12-17, réalisée le 2026-12-16 ; programme inchangé ; restriction visible)
- ✅ T16. Programme à venir : première semaine marquée « à venir » avec sa date de début (SEMAINE 1/12 · à venir, début le 21 déc. 0/3 réalisées ; À faire aujourd’hui · Programme à venir)
- ✅ T17. Programme terminé : dernière semaine identifiée comme historique (SEMAINE 4/4 · terminée (historique) 0/3 réalisées)
- ✅ T14. Aucune requête externe (0)


### ✅ RC1 — consolidation (production 1.1.0, GitHub Pages, hors ligne, mise à jour, intégrité)

`node scripts/e2e-rc1.mjs "<fixtures>/builds/1.1.0"` · 32 s

- ✅ R1. Migration depuis la version publiée sur GitHub Pages (production 1.1.0-mxmd7sup · IndexedDB v1 → v5 · 51 enregistrements identiques)
- ✅ R2. Fonctionnement sous le chemin GitHub Pages /hybrid2027/ et hors ligne (service worker actif, portée http://localhost:5310/hybrid2027/ ; icônes et manifeste présents ; rechargement hors ligne : OK)
- ✅ R3. Mise à jour : nouvelle version chargée, données conservées (HYBRID 2027 · v1.1.5-rc.4+next · schéma de données 1.0)
- ✅ R4. Fermeture et réouverture de l’application (navigateur fermé puis relancé sur le même profil)
- ✅ R5. Aujourd’hui : plan de match dans l’ordre demandé (plan → week → checkins → restrictions → rehab → readiness → signals)
- ✅ R6. Une action faite depuis Aujourd’hui est reflétée dans le module concerné (activité en un toucher 423 ms ; réhabilitation confirmée en un toucher ; symptôme mis à jour ; mêmes enregistrements dans Wellness)
- ✅ R7. Wellness : 4 espaces, accès conservé à toutes les fonctions (Aujourd’hui · Récupération · Corps & Soins · Tendances ; Tendances : 6 vues en grille ; lien « Tout › » de la réhabilitation → Corps & Soins › Soins & Réhab ; check-in du matin ouvert directement)
- ✅ R8. Analyses croisées accessibles dans Progression (9 analyses existantes, aucune nouvelle ; un seul emplacement)
- ✅ R9. Fichiers invalides, doublons et références manquantes gérés (JSON illisible, autre format, section invalide refusés ; doublon → version la plus récente ; références manquantes signalées et conservées ; application stable)
- ✅ R10. Démo complète, isolée et supprimable sans toucher aux données personnelles (démo : programs 1, logs 8, recovery 71, recoveryLogs 9, symptomEpisodes 1, careVisits 2, rehabPrescriptions 3, rehabCompletions 6, restrictions 1 ; check-in personnel du 2026-12-15 jamais écrasé ; tout le fictif supprimé, le personnel intact)
- ✅ R11. Pause d’une prescription : occurrences passées conservées, futures suspendues (prévu 11 → 10 : seul le jour de la pause et la suite sont retirés ; historique des statuts daté)
- ✅ R12. Cycle : pas de phase inventée quand les données sont insuffisantes (dernier début il y a 50 jours : ni jour ni phase estimés)
- ✅ R13. La barre fixe ne masque ni contenu ni bouton (dernier élément visible au-dessus de la barre sur les 5 espaces)
- ✅ R14. Aucune requête externe ; terminologie harmonisée (0 requête externe ; URL externes présentes dans le code : aucune hors espaces de noms)
- ✅ R15. Retour à une ancienne version : base récente non modifiée (la version 1.1.0 démarre en mode mémoire avec un avertissement ; aucune écriture ; retour à la RC1 sans perte)


### ✅ RC4 — entraînements supplémentaires (18 tests d’acceptation + défaut reproduit et migration directe depuis la production 1.1.0)

`node scripts/e2e-rc4.mjs "<fixtures>/builds/1.1.0"` · 43 s

- ✅ D1. Défaut reproduit sur la production 1.1.0 (cause documentée) (séance « Strength & Power » de la semaine 4 redatée du 2026-12-18 : elle reste rattachée à la semaine 4, n’apparaît pas dans la semaine 3 en cours de l’écran Programme, et remplace la séance prescrite dans la version 2 — la version 1 la conserve)
- ✅ M1. Migration directe 1.1.0 → RC4 sans version intermédiaire, données intactes (IndexedDB v1 → v5 ; programmes, versions, réalisations, suivis et bilans identiques ; séance déplacée signalée « Datée hors de la semaine 4 » ; ajout d’un supplémentaire possible immédiatement)
- ✅ E1. Séance rapide un jour de repos (carte « Jour de repos » conservée + pastille « 1 suppl. » (« Vélo du soir » pour les lecteurs d’écran ; nom affiché sans restriction active) ; jour 2026-12-18 marqué « + » dans l’aperçu ; résumé étiqueté « Supplémentaire »)
- ✅ E3. Deux séances supplémentaires le même jour (2 supplémentaires le 2026-12-18 ; « Mobilité » sans durée ni RPE : champs absents, jamais 0 ; choix des deux séances depuis la pastille compacte)
- ✅ E2. Séance détaillée un jour d’entraînement (ajout depuis la séance du jeudi 17 « Hybrid CrossFit » : carnet réutilisé — check-in, 2 séries de back squat à 80 kg validées, bilan RPE 7 / 30 min ; séance programmée du jour inchangée)
- ✅ E4. Saisie rétroactive (entraînement du 9 déc. saisi le 18 ; rattaché pour analyse à la semaine 2 du programme actif sans la modifier ; date future refusée : max = 2026-12-18)
- ✅ E6. Duplication sans modifier l’original (copie de « Endurance & Stability » (semaine 4) : 20 identifiants tous nouveaux, aucune série réalisée, aucun bilan copié ; versions du programme strictement identiques ; aucune réalisation créée pour l’original)
- ✅ E7. Modifier une séance supplémentaire terminée (et la supprimer avec confirmation) (même identifiant, durée 45 → 50 min, RPE conservé ; suppression de « Mobilité » après confirmation)
- ✅ E8. Fermer et rouvrir l’application sans perte (4 supplémentaires après fermeture complète du navigateur ; copie commencée reprise depuis « Séance en cours » puis terminée)
- ✅ E9. Retrouvée dans l’historique et dans la bonne semaine (Progression › Séances : 11 séances dont 4 « Supplémentaire » ; Programme : semaine 2 → 1 (9 déc.), semaine 3 → 3 (17 et 18 déc.), semaine 4 → 0)
- ✅ E10. Statistiques et progression (28 j par type : programmed, run, strength, bike ; Vélo 50 min ; Back squat présent dans Force et dans la progression du bilan : 1RM estimé 93.3 kg)
- ✅ E11. Intégration dans la Readiness (charge du 17 : 0 → 210 (+30 min × RPE 7) ; du 18 : 0 → 475 (+50×6 +35×5) ; Readiness : charge aiguë (J-7 → J-1) 1075 → 1285, soit +210 ; les séances du jour n’entrent pas dans la charge aiguë du jour)
- ✅ E12. Adhérence au programme non modifiée par les supplémentaires (prévues 3, réalisées 2, adhérence 67 % avant et après ; +3 supplémentaires ; « 2/3 séance(s) programmée(s) réalisée(s) · +3 séance(s) supplémentaire(s) · 5 entraînement(s) réalisé(s) au tot… »)
- ✅ E13. Export JSON valide contre le schéma (1.6, rétrocompatible 1.5) (bilan 1.6 : 3 additionalSessions, summary.additional + summary.totals ; l’exemple 1.5 reste valide avec le schéma 1.6 ; Markdown avec section dédiée)
- ✅ E14. Sauvegarde et restauration (4 supplémentaires dans la sauvegarde ; restauration d’une ancienne sauvegarde 1.0 (sans supplémentaires) puis de la nouvelle : 4 retrouvés à l’identique)
- ✅ E15. Restrictions actives visibles pendant la création et l’exécution (restriction de course de la démo affichée au choix du mode, dans la saisie rapide et dans le carnet en cours)
- ✅ E16. Aucun double comptage (semaine 3 : 5 réalisations uniques = 2 programmées + 3 supplémentaires ; durée totale 239 min = somme des enregistrements ; 2 séances le 2026-12-18 dans les données croisées)
- ✅ E17. Ergonomie mobile (iPhone SE, zones de sécurité simulées : semaine visible, check-ins visibles ; zones tactiles ≥ 34 px ; aucun débordement ; Pro Max : premier écran complet)
- ✅ E18. Écran Aujourd’hui RC2/RC3 préservé avec des supplémentaires (ordre : plan → week → checkins → restrictions → rehab → readiness → signals ; « Commencer plus tôt » conservé ; compteur « 2/3 réalisées · +3 suppl. »)
- ✅ E5. Sans programme actif (aucun programme : « Natation 30 min » enregistrée et affichée dans Aujourd’hui ; séance détaillée et duplication accessibles ; aucun programme créé)
- ✅ E0. Aucune requête externe, aucune erreur console (0 requête(s) externe(s), 0 erreur(s))
