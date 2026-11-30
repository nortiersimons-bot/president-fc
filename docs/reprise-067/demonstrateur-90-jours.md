# Reprise 0.67 · Partie de démonstration de 90 jours (étape 2)

**Comment c'est joué**
- Outil : `packages/engine/src/sim/demo.ts`.
- Compte rendu : `node --experimental-strip-types --no-warnings scripts/demonstrateur.ts [club] [graine] [jours] [implication]`.
- Le président suit l'avis du responsable de chaque dossier. Il prend l'option la plus sobre pour les dilemmes et
  les imprévus, et accepte les propositions de son staff.
- Cinq clubs, cinq graines, implication « seuils », du 1er juillet au 29 septembre 2026, avant toute modification
  de la reprise.

## Ce que le cahier exige en 90 jours, et ce qu'on obtient

| Club | Dossiers (sujets) | Dilemmes / imprévus / propositions | Délégués | Initiatives | Effets différés | Actions de rivaux |
|---|---|---|---|---|---|---|
| Standard | 4 (3) | 3 / 6 / 1 | 0 | 1 | 1 | 5 |
| Westerlo | 6 (5) | 2 / 5 / 2 | 2 | 4 | 0 | 13 |
| Genk | 4 (2) | 3 / 6 / 7 | 0 | 0 | 0 | 8 |
| Cercle | 4 (2) | 5 / 3 / 4 | 2 | 1 | 0 | 5 |
| Malines | 3 (2) | 3 / 3 / 6 | 2 | 1 | 1 | 11 |

Les exigences sont : au moins 3 sujets de dossiers, 1 initiative, 1 décision déléguée, 1 effet différé et 1 action
de rival.

**Verdict : aucune des cinq parties ne remplit toutes les exigences.** Le volume de décisions est correct, entre
12 et 18 en trois mois. C'est la variété et les suites qui manquent.

## Ce qui est intéressant

- **Les offres concurrentes.** Deux clubs veulent le même joueur, chacun avec un argument ; on peut faire monter
  les enchères, et elles tournent parfois court.
- **Le conflit DAF contre DS (Westerlo).**
  - Le DAF gèle l'enveloppe de recrutement de sa propre initiative ;
  - le DS conteste ;
  - le président tranche ;
  - un mois plus tard, l'entraîneur se plaint dans la presse.
  
  C'est la seule partie où plusieurs personnages agissent les uns sur les autres.

## Ce qui est répétitif

- En été, deux sujets dominent : « X et Y veulent votre joueur » et « un jeune veut du temps de jeu ». Ce dernier
  revient deux fois en trois mois dans quatre parties sur cinq, avec la même formulation et la même réponse
  conseillée.
- Les actions des rivaux se résument à « X quitte tel club pour l'étranger ». Ce sont des lignes de journal, pas des
  rivaux qui agissent.

## Ce qui est confus

- Dans le journal, le titre d'une décision colle le titre du dossier et l'option choisie, par exemple « un club
  portugais et Club Brugge veulent Gauthier Fontaine : Faire monter les enchères ». Ça se lit mal.
- À Westerlo, il y a des dettes échues dès septembre de la première saison. Le dossier « trou de la saison » ne
  s'est pas ouvert parce qu'un dossier de trésorerie plus ancien couvrait le sujet. Le joueur voit deux noms pour
  un même problème.

## Ce qui reste sans conséquence

- Presque aucun choix ne programme de suite : 0 ou 1 effet différé en 90 jours. Demander à l'entraîneur de faire
  jouer un jeune ne se vérifie pas.
- Sans dépassement du budget d'attention, rien n'est délégué dans les grands clubs. La délégation n'est pas encore
  une vraie option choisie.

## Limite de ce compte rendu

C'est une partie jouée par le moteur, pas par un humain. Les écrans de la même période ont été parcourus à 390 et
360 px par `rc-parcours.cjs`, et les captures sont relues. Seul le test de Simon dira si la partie donne envie.

## Ce que ça change pour les lots

- **Lot 2 (personnages).** Les personnes poursuivent un objectif sur plusieurs semaines. Les demandes de joueurs
  sont générées depuis leur situation réelle, avec mémoire des précédentes. Chaque promesse a une vérification
  datée.
- **Lot 5 (monde).** Des rivaux qui agissent en acteurs : un rival qui vise votre joueur ou votre entraîneur, qui
  change de modèle, qui recrute contre vous.
- **Lot 6 (cohérence).**
  - Fusionner « trésorerie » et « trou de la saison » ;
  - écrire des titres de décision lisibles ;
  - mesurer à nouveau ce démonstrateur, qui devient un test.
