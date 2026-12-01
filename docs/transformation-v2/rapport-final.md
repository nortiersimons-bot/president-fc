# Rapport final · « Audit 0.76 et transformation complète » (0.76.0 → 0.84.0)

Les huit lots du cahier (A à H) sont livrés dans l'ordre. Chacun a une démonstration jouable, des tests, des captures
et un rapport. Ce rapport dit ce qui est prouvé, comment, et ce qui ne l'est pas.

**Ce qui n'a pas été fait** :

- aucun test sur un vrai téléphone ;
- aucune personne n'a joué à cette version ;
- aucune nouvelle image depuis le lot A (choix de Simon).

Tout ce qui est « vérifié » l'a été dans Chromium (Playwright) et par les tests du moteur.

## Les lots

| Lot | Version | Ce que le joueur gagne | Rapport |
| --- | --- | --- | --- |
| A · Tranche fiable | 0.77.0 | Campus entier sur téléphone, zoom, cibles de 44 px, images des lieux | `lot-A.md` |
| B · Boucle quotidienne | 0.78.0 | Journée en trois moments, présences, rendez-vous, promesses suivies | `lot-B.md` |
| C · Bureau et conseil | 0.79.0 | Arrivée dans le bureau illustré, visiteurs, salle du conseil | `lot-C.md` |
| D · Stade et jour de match | 0.80.0 | Avant, pendant et après un match à domicile ; stade rempli selon les vrais billets | `lot-D.md` |
| E · Lieux habités | 0.81.0 | Entraînement, académie, local des supporters, salle de presse | `lot-E.md` |
| F · Finances et licence | 0.82.0 | Plan de licence : trésorerie et fonds propres séparés, options datées, moyens du propriétaire | `lot-F.md` |
| G · Monde et carrières | 0.83.0 | Salle des rivaux, histoire de la division, anciens joueurs suivis | `lot-G.md` |
| H · Finition | 0.84.0 | Premiers pas, presse séparée, contrastes et focus, sauvegardes vérifiées | `lot-H.md` |

## Les livrables demandés

| # | Livrable | Où | État |
| --- | --- | --- | --- |
| 1 | Audit | `audit-actuel.md`, `ecarts.md`, `risques.md` | fait (début du mandat) |
| 2 | Carte de navigation et de l'expérience | `carte-navigation.md` | fait |
| 3 | Règles graphiques et avant/après | `regles-graphiques.md`, `avant-apres/` | fait |
| 4 | Lots | `lot-A.md` à `lot-H.md` | fait |
| 5 | E2E couvrant chaque lieu | `apps/web/e2e/tr-*.cjs`, `audit-h.cjs` ; liste dans `guide-reprise.md` | fait |
| 6 | Rapport de simulation sur plusieurs saisons | `banc-20x5.txt` (0.76), `banc-20x5-lotF.txt`, `banc-20x5-lotG.txt` ; analyse dans `lot-F.md` et `lot-G.md` | fait |
| 7 | Performance, accessibilité, Android | `accessibilite-performance.md` ; `checklist-android.md` | rapport fait ; **Android non testé**, checklist fournie |
| 8 | Protocole de test humain | `protocole-test-humain.md` | fourni ; **non exécuté** |
| 9 | Reprise, migrations, sauvegardes, problèmes restants | `guide-reprise.md` | fait |
| — | Matrice des preuves | `matrice-preuves.md` (tableau « Fin du mandat ») | à jour |

## Les chiffres

**Moteur** : 408 tests verts, contre 369 à 0.76.0. Le typecheck et le build passent.

**Banc 20 graines × 5 saisons**, avec un président automatique :

| | 0.76.0 (fortune versée d'office) | lot F | lot G (actuel) |
| --- | --- | --- | --- |
| Parties menées au bout | 18 sur 20 | 17 sur 20 | **19 sur 20** |
| Propriétaires insolvables | 0 (masqué par le versement d'office) | 2 | **0** |
| Licences refusées dans le monde | non mesuré | 34 en 92 saisons | **28 en 96** |
| Jours de crise de trésorerie | 165 | 171 | **120** |

À 0.76.0, la fortune du président était versée au club sans décision : le bon chiffre cachait le problème (lot F).

Le monde a produit 10 champions différents en 96 saisons. Par partie, en moyenne : 7,7 rachats, 31,6 changements
d'entraîneur et 13,4 changements de modèle économique.

**Accessibilité** (19 espaces, axe-core WCAG 2.1 AA) :

- avant le lot H : 7 écrans en défaut ;
- après : 0, à 390, 430, en paysage, en thème sombre et à 1440 px.

**Performance**, processeur ralenti 4 fois :

- reprise d'une partie : 0,6 à 1,2 s ;
- moment suivant : 0,4 à 0,6 s ;
- mémoire : 18 Mo.

## Ce qui reste, par ordre d'importance

1. **Faire jouer de vraies personnes** (`protocole-test-humain.md`). C'est la seule façon de savoir si le jeu est
   compris et s'il plaît.
2. **Passer la checklist sur le téléphone Android** de Simon (`checklist-android.md`).
3. **Recaler les ventes de joueurs** après ce test, comme Simon l'a décidé le 30/11.
4. **Revoir le reste technique** : découpage du script par lieu, geste retour d'Android, lecture des graphiques au
   clavier. Voir la liste complète dans `guide-reprise.md` § 6.
