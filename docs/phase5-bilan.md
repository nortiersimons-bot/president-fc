# Phase 5 · Bilan de la tranche verticale, limites et feuille de route

État au 30/11/2026. Tout est sur `main`, derrière l'option **Menu › Affichage › Interface › Nouvelle**, qui est désactivée
par défaut. L'adresse `?ui=b` l'active aussi. L'interface actuelle n'a pas changé : la recette complète passe.

## Les 11 étapes de la porte n° 1

| # | Étape | Où | Ce qui est réel (moteur) |
|---|---|---|---|
| 1 | Démarrer ou charger une partie | écran d'accueil, import | sauvegardes existantes, aucune migration nécessaire (champs facultatifs) |
| 2 | Centre de commandement | `p5/CommandCenter.tsx` | signaux calculés (classement, trésorerie, vestiaire, supporters, partenaires, gouvernance) |
| 3 | Événements | bureau du centre | propositions, dilemmes, demandes de rendez-vous, réunion de direction |
| 4 | Dossier de recrutement à plusieurs candidats, avec la recommandation du staff | `recruitment.ts`, `p5/RecruitDossier.tsx` | liste du DS (jusqu'à 3 profils), avis de l'entraîneur selon sa personnalité, niveau perçu avec marge d'erreur, rapport approfondi (1 créneau) |
| 5 | Arbitrage avec le DS, qui touche son mandat | `arbitrate()` | désavouer le DS ou l'entraîneur baisse sa relation et s'inscrit dans sa mémoire ; « confier au DS » élargit son mandat d'achat |
| 6 | Négociation | table existante à deux tables | ouverte depuis le dossier, au prix d'1 créneau d'agenda ; un club concurrent peut conclure à l'échéance (10 jours) |
| 7 | Jour de match visuel | `p5/Matchday.tsx` | affiche avec les enjeux calculés hors de ce match ; direct accéléré sur les vrais événements du moteur (tirs à la minute, pression par tranche de 5 minutes, sans changer le tirage) |
| 8 | Conséquences | rapport du match | recette du grand livre, affluence, classement avant et après, meilleur joueur, infirmerie, discipline, réactions de l'entourage selon leur confiance |
| 9 | Réunion de direction | `boardroom.ts`, `p5/Boardroom.tsx` | 1er lundi du mois, ordre du jour tiré de l'état du club (8 sujets possibles), positions chiffrées, trancher / déléguer / reporter, engagements vérifiables |
| 10 | Semaines simulées | avance par jour, semaine ou jusqu'au match | recrues suivies, bilan à six mois, réunion tenue par le DG en cas d'absence |
| 11 | Sauvegarde et reprise | sauvegarde automatique | rechargement : même date, mêmes personnages, même mémoire |

Vérifications :
- `packages/engine/test/` : 251 tests, dont `agents`, `recruitment`, `boardroom` et `matchDetail` pour la phase 5 ;
- `apps/web/e2e/recette.cjs` : interface actuelle, toutes les vérifications passent ;
- `apps/web/e2e/p5-tranche.cjs` : parcours des 11 étapes dans le navigateur ;
- `apps/web/e2e/p5-captures.cjs` : captures sans débordement horizontal, de 320 à 1440 px de large, en clair et en sombre.

## Personnages reliés aux décisions

Le noyau compte 6 à 8 personnages : DS, entraîneur, DAF, actionnaire (en mode président), star, cadre et jeune. Les
décisions suivantes les font réagir :
- l'arbitrage du dossier de recrutement ;
- le bilan d'une recrue à six mois ;
- les points de la réunion de direction ;
- le budget adopté ;
- une vente acceptée, ou une grosse offre refusée ;
- les réactions d'après-match ;
- les dilemmes qui touchent un joueur du noyau, ou qui coûtent de l'argent.

Deux désaveux sur le même sujet en 60 jours créent un front commun.

## Limites connues (honnêtes)

- **Pas d'auto-certification** : la tranche n'a été jouée que par des scripts. Elle doit être jouée par Simon sur son
  téléphone avant d'être déclarée bonne.
- **Réunion de direction** :
  - les effets sont volontairement modestes (relations, budget, objectif, prolongation, prix des places) ;
  - l'option « demander une étude » du game design n'est pas faite, c'est le report qui la remplace ;
  - un club en bonne santé peut ne pas avoir de réunion certains mois, faute de sujet.
- **Dossier de recrutement** :
  - le DS ne propose que les profils qui rentrent dans le budget, donc parfois un ou deux seulement ;
  - l'avis de l'entraîneur est une règle de jeu (niveau, âge, rôle, patience), pas un modèle tactique ;
  - le club concurrent est tiré au sort parmi ceux qui ont le même besoin et les moyens.
- **Jour de match** :
  - les tirs et la pression ne sont enregistrés que pour les matchs joués après la mise à jour ;
  - les anciens matchs gardent le rapport simple ;
  - la tribune de l'interface actuelle n'utilise les vrais tirs que lorsqu'ils existent.
- **Autres lieux** : repensés le 30/11 au soir (voir plus bas). Chaque lieu garde en dessous l'écran détaillé
  existant, pour ne rien perdre.
- **Avatars** : silhouettes sans visage, conformément au choix du 29/11. Aucun portrait.
- **Seuil de difficulté** : l'absence répétée aux réunions touche la relation avec le DG. Elle ne touche pas la
  confiance de l'actionnaire, pour ne pas rendre la partie trop dure à qui avance vite. Ce réglage est à valider en jeu.

## Lieux repensés (30/11, soir)

| Lieu | Ce qui change | Moteur | Interface |
|---|---|---|---|
| Sport | effectif en cartes par ligne : rôle réel (minutes des 5 derniers matchs), niveau perçu, moral, contrat, alertes du vestiaire, niveau de chaque ligne ; bascule « Cartes / Tableau » | lecture | `p5/SportSquad.tsx` |
| Mercato | dossier de vente sur le modèle du recrutement : offre décomposée (paiement en deux fois, part reversée au recrutement, salaire économisé), effectif après la vente, quatre voix (DS, entraîneur, DAF, joueur), entretien avec le joueur (1 créneau : son envie devient certaine), « confier au DS » ; retenir un joueur qui veut partir pèse sur son moral | `saleDossier.ts` | `p5/SaleDossier.tsx` |
| Finances | bureau du DAF : prévision de trésorerie sur six mois (rythme des 90 derniers jours + échéances connues), seuil de la banque, note du mois, leviers mensuels (ligne de crédit, gel du recrutement, mise en vente, rallonge, remboursement anticipé, prix des places) | `dafDesk.ts` | `p5/FinanceDesk.tsx` |
| Stade et vie du club | tribunes du dernier match (abonnés, billets, places vides), affluences et recettes des matchs à domicile, supporters refoulés, humeur des groupes, deux rendez-vous du président (1 créneau) | `stadiumLife.ts` (lecture) | `p5/StadiumLife.tsx` |
| Propriété | bilan du propriétaire : patrimoine net et composition, part de la fortune engagée dans le club (actions, prêts, garanties), actionnaires et niveau de contrôle, argent versé au club et reçu | lecture | `p5/OwnerDesk.tsx` |
| Monde | course au classement : points cumulés du club, du leader, de la place de l'objectif, des voisins ; écarts avec l'objectif et la relégation ; prochaine journée des rivaux | `race.ts` (lecture) | `p5/RaceView.tsx` |

Vérifications : 264 tests du moteur, recette de l'interface actuelle, parcours `p5-tranche.cjs`, captures sans
débordement de 320 à 1440 px en clair et en sombre (`SCREENS=effectif,vente,finances,stade,gouvernance,classements`).
Démo du dossier de vente : `e2e/demo/bel-vente.json` (généré par `e2e/demo-vente.ts`).

Limites : la prévision du DAF ne connaît pas la saisonnalité (été sans match, abonnements) ; l'envie du joueur est une
règle de jeu (club acheteur, temps de jeu, moral, salaire), pas un modèle psychologique ; la course au classement ne
trace pas les formats à phases (play-offs, Apertura/Clausura) au-delà du classement annuel.

## Feuille de route proposée

1. **Simon joue la tranche** (téléphone, mode propriétaire en Belgique) et note ce qui ne fait pas « président ».
2. ~~Lieux repensés un par un~~ : fait le 30/11 au soir (voir plus haut). Reste à les jouer.
3. **Réunion de direction plus riche** :
   - « demander une étude » (14 jours, moins d'incertitude) ;
   - sujets venus des sponsors, de la commune et des investisseurs ;
   - suivi des décisions au mois suivant.
4. **Personnages** :
   - les liens entre personnages pèsent sur leurs propositions ;
   - départ d'un cadre après plusieurs désaveux, avec un préavis.
5. **Jour de match** :
   - au réglage « stratège », seuls les matchs à enjeu passent en direct ;
   - absents connus et prime prévue sur l'affiche.
6. **Retrait de l'interface actuelle** quand la nouvelle couvrira tous les lieux et que Simon l'aura validée.
