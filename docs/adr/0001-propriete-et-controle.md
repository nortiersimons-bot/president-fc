# 0001. Propriété et contrôle effectif du club

## Contexte
Jusqu'en 0.39, le joueur est un président nommé par un actionnaire extérieur (`board.ts`). Cet actionnaire fixe l'objectif, décide des apports et peut révoquer le président. La phase 3 fait du joueur le propriétaire.

## Options
1. Réécrire `board.ts` pour que le joueur soit l'actionnaire.
2. Ajouter un mode de carrière, `Career.mode` (`'owner'` ou `'president'`), avec un état propriétaire distinct (`Career.owner`) et une table de capitalisation du club. `board.ts` reste intact pour le mode Président mandaté.

## Décision
L'option 2 est retenue.
- `Career.mode` vaut `'owner'` pour une nouvelle partie propriétaire. Une valeur absente vaut `'president'` : c'est le cas de toutes les sauvegardes antérieures.
- La table de capitalisation (`OwnerState.club`) compte des actions. Chaque porteur a son nombre d'actions : le propriétaire, ses associés, les minoritaires, les supporters.
- Droits de vote : une action, une voix, sauf pacte. Le contrôle se lit en seuils :
  - plus de 50 % des voix : décisions ordinaires (comptes, dividendes, nominations) ;
  - au moins 75 % : modification des statuts, y compris une augmentation de capital (Code des sociétés et des associations, majorité des trois quarts).
- En mode propriétaire :
  - l'actionnaire extérieur n'existe plus, donc pas de révocation par la confiance ;
  - l'objectif sportif reste calculé (`objectiveFor`), mais c'est un repère, plus une menace ;
  - le directeur financier ne puise jamais dans la fortune du propriétaire : il l'alerte, et le propriétaire décide.
- La partie se termine si :
  - la licence est perdue ;
  - le club quitte le football professionnel ;
  - le propriétaire vend toutes ses actions ;
  - le propriétaire perd le contrôle et ses créanciers le forcent à vendre (insolvabilité personnelle).

## Conséquences
- Le bureau, le briefing, le staff, le territoire et le livre du club fonctionnent à l'identique dans les deux modes.
- Les offres d'investisseurs (`shareholding.ts`) s'adressent au propriétaire, qui décide lui-même :
  - un rachat paie le prix au vendeur des titres ;
  - une entrée minoritaire est une augmentation de capital qui dilue.

## Limites
- Pas encore de pacte d'actionnaires détaillé ni de multipropriété. Holding, vente et rachat d'un autre club : 0.49 (ADR 0002).
- La présidence opérationnelle déléguée passe par les niveaux d'implication existants.

## Tests requis
`owner.test.ts` : contrôle et dilution, vente des titres, fin de partie.
