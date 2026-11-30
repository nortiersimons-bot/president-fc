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
