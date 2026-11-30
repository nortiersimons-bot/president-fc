# 0002. Bilan patrimonial individuel

## Contexte
La fortune du propriétaire doit peser concrètement sur le jeu, sans devenir une trésorerie cachée du club.

## Décision
`OwnerState` est une entité séparée de `ClubFinance`, sauvegardée dans la carrière. Elle contient :
- `cash` : les comptes courants ;
- `assets` : les actifs ;
- `loans` : les crédits personnels ;
- `guarantees` : les garanties données ;
- `tx` : un journal personnel daté, où chaque opération a un montant, une devise, un libellé et une contrepartie.

Le journal enregistre les opérations stratégiques, pas chaque dépense : train de vie mensuel, revenus, impôts, opérations avec le club, achats et ventes.

Chaque classe d'actifs a un rendement attendu, une volatilité, un revenu, un délai de vente et une décote de vente forcée :

| Classe | Liquidité |
|---|---|
| Placements monétaires | immédiate |
| Actions cotées, obligations | 3 jours |
| Immobilier | environ 4 mois |
| Entreprise | environ 6 mois |
| Créance sur le club | non cessible |

La revalorisation mensuelle est un pas log-normal tiré d'une graine dérivée, donc déterministe. Toutes ces valeurs sont des estimations du jeu, documentées dans `owner.ts`.

La valeur nette est égale aux actifs, plus la part du club valorisée, moins les dettes. Elle est toujours affichée à part des liquidités disponibles. Une décision qui demande de l'argent se paie avec `cash` seulement. Un actif illiquide doit d'abord être vendu, ou servir de garantie à un emprunt.

## Fiscalité
Le propriétaire réside fiscalement dans le pays de son club (choix de Simon, 30/11). Règles belges en vigueur en 2026 :
- précompte mobilier de 30 % sur dividendes et intérêts, avec une exonération de 833 € de dividendes par an (Wikifin, mis à jour le 27/01/2026) ;
- taxe sur les plus-values d'actifs financiers depuis le 01/01/2026 : 10 % au-delà d'une exonération de 10 000 € par an (KPMG, loi votée le 03/04/2026) ;
- participation substantielle (au moins 20 %) : 0 % jusqu'à 1 M€ par période de 5 ans, puis 1,25 % jusqu'à 2,5 M€, 2,5 % jusqu'à 5 M€, 5 % jusqu'à 10 M€ et 10 % au-delà (RSM, 29/05/2026). Le jeu applique les tranches par paliers successifs, ce qui est une interprétation.

Estimations du jeu, en l'absence de taux simple vérifiable :
- immeuble bâti revendu dans les 5 ans : 16,5 % sur la plus-value ;
- revenus locatifs : 25 % d'impôt, faute de modéliser le revenu cadastral.

## Reporté
La holding personnelle (régime RDT, prêts de holding) est reportée en 3E : elle change la fiscalité et le pouvoir de financement, et mérite un modèle complet.

## Tests requis
Valeur nette, liquidités, intérêts, revalorisation, impôts, ventes forcées, insolvabilité sur plusieurs saisons.

## Livré en 0.49 (3E, partie 1)

- **Fiscalité du pays de résidence** (toujours le pays du club, choix de Simon) : `ownerTax.ts` regroupe pour les 7 pays l'impôt sur dividendes et intérêts, les plus-values (portefeuille, participation importante par tranches, immobilier revendu dans les 5 ans), les loyers, la rémunération, l'impôt annuel sur le patrimoine, les droits de succession et le régime des holdings. Sources dans `docs/sources/fiscalite-proprietaire.md` ; les valeurs sans source 2026 sont marquées « estimation ».
- **Impôt annuel sur le patrimoine**, payé en janvier sur la base du 1er janvier : IFI en France (immobilier, seuil 1,3 M€), taxe sur les comptes-titres en Belgique (0,15 % au-delà d'1 M€), Bienes Personales en Argentine (patrimoine hors actions de sociétés argentines, dettes déduites). Simplification : la contribution de 0,5 % que la société argentine paie pour ses actionnaires n'est pas modélisée.
- **Holding personnelle** (`OwnerState.holding`) : créée au lancement de la partie ou plus tard par apport des actions du club (neutre fiscalement, valeur d'origine reprise). Elle a sa propre trésorerie et ses écritures (`tx.holding`). Les opérations d'actionnaire (capital, rachat d'actions, dividende) passent par l'entité qui détient les actions ; un prêt au club peut venir de vous ou de la holding (`Loan.viaHolding`). Dividendes du club : impôt des sociétés sur la part non exonérée (RDT 100 % en Belgique, quote-part de 5 % en France…) ; intérêts : impôt des sociétés ; plus-value de cession : taux effectif du pays (0 en Belgique, 3 % en France…). Vers le propriétaire : remboursement du compte courant (sans impôt) ou dividende (impôt personnel). Une holding à découvert est renflouée en compte courant. Frais de création et de tenue : estimations.
- **Vente du club** : le propriétaire majoritaire peut mettre le club en vente (une offre de rachat arrive en quelques mois, estimation). À la vente, l'acheteur rembourse les prêts d'actionnaire et refinance les prêts garantis (garanties levées). Le propriétaire garde sa fortune et peut **racheter un autre club du pays** (`buyAnotherClub`) : prix des actions et frais, crédit d'acquisition possible en direct ; tout ce qui est propre au club précédent repart de zéro, le monde continue.

## Livré en 0.50 (3E, partie 2) : âge, famille et passage de relais

- `ownerFamily.ts` : le propriétaire a un âge (estimation par profil) et un à trois enfants, tirés de façon reproductible (y compris pour les anciennes sauvegardes). Pas de décès (choix de Simon).
- **Passage de relais** : donation du club (ou de la holding) et d'une part de la fortune à un enfant majeur ; la partie continue avec l'enfant, ce que garde le parent sort du jeu. Droits de donation du pays : barème et abattement en ligne directe, régime d'entreprise (Bruxelles 0 % pour l'entreprise familiale, pacte Dutreil 75 % si les actions sont détenues depuis 2 ans, sursis japonais jusqu'au 31/12/2027 puis régime général estimé), réduction de 50 % en France pour un donateur de moins de 70 ans (estimation), pas de droits au Mexique ni en Nouvelle-Zélande, environ 1,5 % au Maroc (estimation). Le parent règle les droits sur ce qu'il garde, l'enfant le reste ; l'enfant doit pouvoir vivre un an sur les liquidités reçues.
- **Engagement de conservation** : vendre le club avant la fin (3 ans à Bruxelles, 6 ans en France, 5 ans au Japon, estimation) fait reprendre l'impôt évité.
- Le 1er janvier des âges clés (60, 65, 70…), un message rappelle les conditions de transmission du pays.
- Simplifications : garanties personnelles et crédits transmis au prorata de la part donnée ; les petits-enfants ne sont pas générés.
