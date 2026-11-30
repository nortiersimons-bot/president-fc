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
