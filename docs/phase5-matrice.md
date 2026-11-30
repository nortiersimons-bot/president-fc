# Phase 5 · Matrice des écarts (audit du 30/11, commit e71a9dc)

Lecture du code et des tests, sans exécution nouvelle. État : **OK** (fonctionne et testé), **Incomplet** (fonctionne, mais un cas ou un test manque), **Absent**, **Cassé** (résultat faux).

| Zone | Élément | État | Constat |
|---|---|---|---|
| CI | typecheck, tests moteur, build | OK | `.github/workflows/ci.yml` |
| CI | recette, tranche, captures (Playwright) | Absent | lancés à la main seulement |
| E2E | négociation de la tranche | Incomplet | les curseurs sont poussés au maximum : une seule issue est testée |
| E2E | captures avant/après | Incomplet | en mode classic, seul l'accueil est capturé |
| Sport | rôle selon les minutes, repli avant le 1er match | OK (non testé) | aucun test sur blessé, suspendu, effectif court ni sur le filtre |
| Sport | niveau des lignes | Incomplet | moyenne des meilleurs × 5 affichée comme une note précise, sans marge d'erreur |
| Mercato | dossier de vente, 4 voix, entretien | OK | `saleDossier.test.ts` : décomposition, entretien, délégation, refus |
| Mercato | contre-offre acceptée ou refusée, envie de partir ou de rester | Incomplet | branches non testées ; aucun test qui vérifie qu'un joueur n'est pas transféré deux fois |
| Finances | prévision à 6 mois | Incomplet | extrapolation linéaire sur 90 jours, sans saison (été, abonnements, TV) ; non signalée à l'écran |
| Finances | leviers mensuels | OK (partiel) | une seule utilisation par mois ; le crédit n'est pas compté deux fois (la mensualité est prévue, intérêts et remboursements sont exclus du rythme). Tests présents pour crédit et rallonge ; absents pour gel, mise en vente, remboursement, prix |
| Finances | intérêts du découvert | Incomplet | exclus du rythme : prévision un peu optimiste quand la caisse est négative |
| Stade | lecture des affluences et recettes | Incomplet | aucun `stadiumLife.test.ts` |
| Propriété | « engagé dans le club » | **Cassé** | actions + prêts + garanties rapportés à l'actif brut : une garantie n'est qu'un risque, le ratio peut dépasser 100 % |
| Monde | courbe des points | **Cassé** (cas reportés) | l'axe compte les matchs joués de chaque club, pas la date : un match reporté décale la comparaison |
| Monde | formats à phases | Incomplet | seul le classement annuel est suivi |
| Interface | option nouvelle interface | OK | désactivée par défaut, `?ui=b` (`flag.ts`) |
| Lot C | étude demandée, sujets externes, suivi, relations croisées, départ avec préavis, absents et primes, réglage stratège | Absent | reporté dans `phase5-bilan.md` |

## Après la stabilisation (lots A à D, 30/11 soir)

| Élément | Avant | Après | Où |
|---|---|---|---|
| CI navigateur | Absent | OK : socle à chaque push, matrice la nuit | `.github/workflows/e2e.yml` |
| Négociation de la tranche | Incomplet | OK : paliers (signée) et montants par défaut (refusée) | `p5-tranche.cjs`, `NEGO` |
| Captures avant/après | Incomplet | OK : classic sur les 11 mêmes écrans, `captures.csv` | `p5-captures.cjs` |
| Sport | Incomplet | OK : rôle testé (blessé, suspendu, filtre), niveaux affichés « ≈ » comme estimations | `sportRole.test.ts` |
| Mercato, ventes | Incomplet | OK : contre-offre, envie entendue ou non, pas de double transfert | `saleDossier.test.ts` |
| Finances, prévision | Incomplet | OK : calendrier de la partie, détail par mois, hypothèses visibles | `dafDesk.ts`, `dafDesk.test.ts` |
| Finances, leviers | OK partiel | OK : gel, vente, remboursement, crédit ; une fois par mois ; une écriture | `dafDesk.test.ts` |
| Stade | Incomplet | OK : tests de lecture | `stadiumLife.test.ts` |
| Propriété | **Cassé** | OK : actions et prêts rapportés à l'actif brut ; garanties à part | `ownerView.ts`, `ownerView.test.ts` |
| Monde | **Cassé** | OK : axe des dates réelles | `race.ts`, `race.test.ts` |
| Lot C | Absent | OK : sept éléments, règle, effet, test, écran | `boardroom.ts`, `matchEve.ts`, `boardroomPlus.test.ts` |
| Accessibilité fine | Absent | Absent : focus, cibles tactiles et libellés non contrôlés | limites dans `phase5-bilan.md` |
