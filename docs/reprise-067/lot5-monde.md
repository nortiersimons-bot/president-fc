# Reprise 0.67 · Lot 5 · Monde autonome, rivaux acteurs, ventes club par club (0.72.0)

## Modèle économique de chaque club (`packages/engine/src/clubModels.ts`)

Chaque club a un modèle tiré de ses comptes publiés et du classement des centres de formation.

| Modèle | Règle de départ | Clubs (exemples) |
|---|---|---|
| Formateur | Centre de formation dans les 4 premiers, ventes ≥ 30 % des recettes | Genk, Club Brugge, Standard |
| Vendeur | Ventes ≥ 90 % des recettes | Union, Antwerp, Gent, OHL, Cercle, Westerlo, Courtrai |
| Acheteur | Rémunérations ≥ recettes, ventes < 30 % | Dender |
| Stable | Le reste | Anderlecht, Saint-Trond, Malines, Charleroi |

- **Tolérance au risque** (0 à 1). Elle vient du poids des rémunérations dans les recettes et du signe des fonds
  propres.
- **Le modèle change.**
  - Un rachat le modifie : un repreneur ambitieux rend le club acheteur, un groupe multiclub le rend vendeur, un
    repreneur prudent le rend stable.
  - Une crise de trésorerie rend le club vendeur.
  - Un rival distancé devient acheteur.
- **Historique.** Chaque changement est gardé dans l'historique de gouvernance du club.
- **Effets sur le marché.**
  - Vendeurs et formateurs acceptent une offre étrangère dès 80 % du prix demandé, au lieu de 95 %.
  - Chaque été, ils proposent leur meilleur élément de moins de 26 ans.
  - Les acheteurs étrangers prospectent plus bas dans leur effectif.
  - Un acheteur ne vend qu'au-dessus du prix demandé et cherche des renforts plus souvent.
- **Écran.** Monde › Classements : les clubs de la division, leur modèle, leur prudence et le dernier changement.

## Les rivaux agissent (`packages/engine/src/sim/rivals.ts`)

### Débauchage

Quand votre club est dans le premier tiers, un club mieux armé peut approcher votre directeur sportif ou votre
entraîneur. Le dossier offre trois réponses :
- **Le retenir.** Revalorisation de 20 %.
- **Refuser sans contrepartie.** La relation baisse de 12. À la deuxième fois, il se met à chercher un club plus
  huppé, avec les étapes datées du lot 2.
- **Le laisser partir.** Le rival paie six mois de salaire. Il signe chez lui, et le poste est à pourvoir.

### Réaction à vos succès

Un rival qui attendait de finir devant vous, et se retrouve à au moins quatre places derrière, réagit une fois par
saison :
- s'il en a les moyens, il relève son budget de recrutement de 15 % ;
- il devient acheteur ;
- l'annonce est inscrite au journal.

Ces actions s'ajoutent à celles qui existaient déjà : offres concurrentes pour vos joueurs, rachats de clubs.

## Ventes : bonus et échecs

- **Bonus conditionnels.** Une vente à l'étranger d'au moins 1 M€ comporte un bonus de 10 à 25 % du montant. Il
  est payé un an plus tard, une fois sur deux (condition atteinte ou non), et enregistré au grand livre.
- **Échec de la vente.** Une vente que vous acceptez échoue avant la signature dans 6 % des cas (visite médicale,
  financement). Le joueur reste au club, déçu.
- **Pourcentage à la revente.** Il existait déjà et reste inchangé.

## Ventes calibrées club par club : les causes de l'écart

**Mesure.** `scripts/ventes-par-club.ts`, une saison (avant : 2 graines ; après : 3 graines). On compare la plus-value des ventes simulées aux
produits de transferts publiés (codes 74 et non récurrents).

**Les causes trouvées**, sans multiplicateur global :

1. **La demande étrangère d'été était épuisée le 16 juillet.** 345 M€ sur 350 M€ partaient en deux lundis. Les
   clubs dont les joueurs étaient sollicités plus tard (souvent Antwerp, OHL, Cercle) ne trouvaient plus
   d'acheteur, et votre club ne recevait plus d'offre après la mi-juillet.

   Correction : la demande s'ouvre progressivement, 30 % à l'ouverture puis le reste au fil de la fenêtre.
2. **L'intérêt des acheteurs comptait deux fois la taille du club.** Le poids venait des ventes en valeur
   absolue, puis il s'appliquait à chaque joueur coté. Un grand club cumulait un poids élevé et beaucoup de joueurs
   cotés ; un petit club qui vit de ses ventes cumulait l'inverse.

   Correction : le poids est le taux de rotation réel de l'effectif, c'est-à-dire les ventes publiées rapportées à
   la valeur de l'effectif au départ, divisé par la moyenne des clubs. Il est calculé une fois, au premier
   mercato.
3. **Les produits non récurrents étaient ignorés.** Ils sont importants pour OHL (13,6 M€) et l'Union (56,8 M€).

   Correction : ils sont désormais comptés.
4. **Un club aux comptes publiés sans aucune vente recevait l'intérêt moyen.** La Louvière : 24,4 M€ simulés pour
   0 M€ réel.

   Correction : il reçoit l'intérêt minimal.
5. **Les clubs vendeurs ne proposaient personne avant une crise.**

   Correction : le modèle « vendeur » ou « formateur » met son meilleur élément de moins de 26 ans en vente chaque
   été.

Part de chaque club dans les ventes de la division (réel → avant → après) :

| Club | Réel (M€) | Avant (M€) | Après (M€) | Part réelle | Part simulée après |
|---|---|---|---|---|---|
| Club Brugge | 115,6 | 117,0 | 80,5 | 22,7 % | 18,0 % |
| Union | 103,7 | 69,8 | 100,5 | 20,3 % | 22,4 % |
| Genk | 56,0 | 44,2 | 42,5 | 11,0 % | 9,5 % |
| Antwerp | 46,5 | 31,5 | 37,0 | 9,1 % | 8,2 % |
| Gent | 43,7 | 47,9 | 41,2 | 8,6 % | 9,2 % |
| OHL | 22,5 | 13,7 | 31,7 | 4,4 % | 7,1 % |
| Cercle | 19,8 | 10,4 | 10,7 | 3,9 % | 2,4 % |
| Anderlecht | 19,7 | 8,0 | 17,3 | 3,9 % | 3,9 % |
| Saint-Trond | 16,0 | 28,9 | 10,9 | 3,1 % | 2,4 % |
| La Louvière | 0,0 | 24,4 | 6,1 | 0 % | 1,4 % |

**Total.** 448 M€ simulés contre 510 M€ réels. Le plafond de la demande étrangère (montants réels publiés) borne le
total. Une partie du réel vient d'autres produits et des ventes entre clubs belges. Les bonus versés l'année
suivante s'ajouteront à partir de la deuxième saison.

**Reste.**
- Le Cercle reste à la moitié du réel : ses joueurs valent peu dans le jeu, donc les montants sont petits.
- OHL dépasse désormais son réel (+9 M€).
- Club Brugge baisse (−35 M€) : son poids était plafonné à 3 et passe à 2,3.

Sur la part de chaque club dans les ventes de la division, l'écart moyen passe de 1,9 à 1,1 point. L'écart
maximal passe de 5,6 à 4,7 points (Club Brugge).

## Preuves

- **Tests.** `packages/engine/test/rivals.test.ts` (6 cas) couvre :
  - modèles de départ et risque ;
  - changement de modèle et historique ;
  - intérêt minimal sans ventes ;
  - débauchage (refus, deuxième refus et objectif de départ, départ avec indemnité) ;
  - réaction d'un rival une fois par saison ;
  - bonus d'une vente.
- **Parcours e2e.** `apps/web/e2e/rc-parcours.cjs`, étape 3 quinquies : le modèle de chaque club de la division
  est affiché.
