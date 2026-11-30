# Reprise 0.67 · Lot 3 · Association et communauté (0.70.0)

Les supporters ne sont plus trois jauges. Ce sont des **organisations** aux noms génériques (choix de Simon) :
- la fédération des clubs de supporters ;
- le groupe ultra de la tribune ;
- l'association des abonnés ;
- le collectif des familles ;
- l'amicale des anciens joueurs ;
- les bénévoles du club ;
- et, après une scission, un collectif dissident.

Le moteur est dans `packages/engine/src/sim/association.ts`, l'écran dans `apps/web/src/p5/AssociationPanel.tsx`
(Stade et vie du club › Supporters et presse).

## Ce qu'est une organisation

- Un **responsable** : une personne générée, avec un portrait illustré (blouson et écharpe aux couleurs du club), un
  âge, une ligne (dure, modérée, conciliante) et une date d'élection.
- Des **membres**. Leur nombre est proportionnel au public habituel du club. Il suit l'humeur du groupe et baisse
  quand les tensions internes sont fortes.
- Une **caisse**. Elle est alimentée par les cotisations et vidée par les déplacements des groupes de tribune.
- Des **revendications**, nées des faits du club :
  - prix des places au-dessus du prix de référence ;
  - ventes de joueurs ;
  - classement sous l'objectif ;
  - incidents au stade ;
  - tribune familiale en septembre ;
  - mémoire du club en novembre ;
  - reconnaissance des bénévoles ;
  - aide aux déplacements quand la caisse des ultras est vide.
- Une **mémoire** des 12 derniers faits qui les concernent, visible par le président.
- Une **confiance** envers le président, des **tensions internes**, une **dépendance** à l'argent du club et un
  **soupçon de récupération**.
- Des **relations** avec les autres organisations. Elles vont de la coopération à la défiance : une revendication
  commune les rapproche, un incident causé par les ultras les éloigne des familles, et l'argent donné à un groupe
  rend les autres jaloux.

## Vie autonome (chaque mois, sans le président)

- **Cotisations et déplacements.** Les cotisations entrent et les déplacements coûtent. La caisse des ultras peut
  se vider et faire naître une demande.
- **Revendications sans réponse.** Après 45 jours, elles font baisser la confiance et monter la tension.
- **Assemblée annuelle.** Au-delà d'un seuil de tension ou de soupçon, le responsable peut être battu. Le nouveau
  responsable apporte une nouvelle ligne : dure si la base soupçonne une récupération ou se méfie du président.
- **Scission.** Un groupe ultra très divisé, d'au moins 150 membres, perd 30 % de ses membres, qui fondent un
  collectif dissident de ligne dure.
- **Dossier.** Une revendication restée trois semaines sans réponse, avec une confiance sous 50, devient un
  dossier : recevoir et consulter, financer un projet, ou refuser. Le responsable communication donne son avis.

## Effets moteur

- **Affluence.** La confiance de la fédération, des abonnés, des familles et des ultras multiplie la demande de
  places : `communityAttendance`, au plus ±4 %.
- **Sécurité.**
  - Une ligne ultra dure multiplie le risque d'incident par 1,3, une ligne conciliante par 0,75.
  - Un collectif dissident le multiplie encore par 1,35.
- **Bénévoles.** Le lendemain d'un match à domicile, les bénévoles manquants sont remplacés par des stewards
  payés. C'est une écriture au grand livre.
- **Sponsors et commune.** Familles et fédération apaisées : +1 sponsors et +1 commune. Tribunes agitées : −1.
- **Jauges d'humeur publiques.** Chaque geste fait aussi bouger la jauge du groupe concerné, de la moitié de
  l'effet sur la confiance.

## Gestes du président

| Geste | Coût | Effet |
|---|---|---|
| Rencontrer le responsable | 1 créneau d'agenda, 1 fois par mois | Confiance +5 (+3 si ligne dure), tension −4 |
| Consulter sur une revendication | 1 créneau | Sujet clos 3 mois, confiance +7 ; les groupes qui portaient le même sujet +3 |
| Financer un projet (500 à 50 000 €) | Écriture « opérations » | Gratitude +6 (+3 la 2e fois), dépendance ; un groupe de tribune financé : soupçon +20 et tension +8 ; les autres groupes s'éloignent |
| Refuser une revendication | — | Sujet clos 2 mois, confiance −6, tension +5 |
| Arbitrer entre deux groupes en conflit | — | Le gagnant +6, le perdant −8, la relation se répare (+12) |

Chaque geste est inscrit au journal (`association-geste`, par le président).

## Preuves

- **Tests.** `packages/engine/test/association.test.ts` (9 cas) couvre :
  - création déterministe et tailles ;
  - revendications nées des faits, puis érosion de la confiance ;
  - affluence bornée ;
  - financement (grand livre, soupçon, jalousie) ;
  - élection puis scission, et risque d'incident ;
  - consultation, refus, arbitrage, rencontre ;
  - dossier et décision ;
  - stewards payés ;
  - 120 jours de vie autonome.
- **Parcours e2e.** `apps/web/e2e/rc-parcours.cjs`, étape 3 ter : 6 organisations, 6 portraits, une rencontre qui
  laisse une trace, pas de défilement horizontal sur téléphone. Capture : `23-supporters.png`.
- **Démonstration sur 330 jours** (Antwerp, OHL, Genk, Cercle), sans geste du président :
  - 5 à 7 entrées de journal par club ;
  - 1 à 4 dossiers ;
  - revendications vivantes (aide aux déplacements des ultras, résultats, tribune familiale) ;
  - confiance des groupes ignorés en baisse lente.

## Limites connues

- Pas encore de manifestation ni de boycott organisés : la protestation reste celle du module image existant.
- Les bénévoles ne manquent que si leur confiance chute. Dans les parties de démonstration, aucun steward n'a été
  payé.
- La taille des organisations est une règle du jeu proportionnelle au public, sans recensement club par club.
