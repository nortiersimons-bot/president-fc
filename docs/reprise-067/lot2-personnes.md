# Reprise 0.67 · Lot 2 · Personnes, carrières, portraits (0.69.0)

## Objectifs poursuivis par étapes (`packages/engine/src/sim/ambitions.ts`)

Une personne importante (meilleur joueur, jeune, cadre, entraîneur, directeur financier) poursuit un objectif :
- obtenir du temps de jeu ;
- retrouver sa place ;
- obtenir un renfort ;
- être revalorisée ;
- partir plus haut ;
- faire des économies.

Tant qu'elle n'a pas obtenu satisfaction, elle avance par étapes datées : elle **demande**, **insiste**, **cherche un
allié**, **parle à la presse** (le DAF alerte plutôt le conseil), puis **prépare son départ** (demande de transfert,
ou un membre du staff qui prospecte ailleurs). Chaque étape est un acte inscrit au journal par la personne
elle-même, relié à l'étape précédente, avec un effet moteur :
- l'insistance coûte en moral ou en relation ;
- l'allié perd confiance, et un leader du vestiaire entraîne les autres ;
- la presse coûte en image ;
- le départ place le joueur sur la liste des transferts.

- **Délais.** Un agent influent et un caractère impatient raccourcissent les délais ; un joueur fidèle patiente
  davantage.
- **Ce que voit le président.** Ce que la personne veut, ce qu'elle sait (minutes, contrat, liste des transferts)
  et ce qu'elle suppose (son agent lui trouvera un club, le président ne tient pas à elle…).
- **Motif caché.** Le meilleur joueur ambitieux et peu attaché demande une hausse, mais veut en réalité partir. La
  hausse ne l'arrête pas, et le vrai motif apparaît quand il parle à la presse.
- **Promesses.** Une promesse a une date annoncée et une vérification. Une promesse rompue entame la loyauté et
  fait passer la personne directement aux actes.
- **Anti-répétition.** Les dossiers existants qui portent une demande personnelle sont l'étape « demande » d'une
  ambition : jeune qui veut jouer, cadre en retrait, renfort réclamé par l'entraîneur, gel du DAF. Tant qu'elle court,
  le même dossier ne se rouvre pas à l'identique : la personne insiste à la place. Quand l'agent annonce que le
  joueur veut partir, c'est l'étape « départ », pas un nouveau sujet.

## Carrière des joueurs (`sim/careerProfile.ts`)

- **Agent** : un intermédiaire générique parmi 24 par partie, avec un nom inventé, une commission de 5 à 10 % et
  une influence. Les meilleurs joueurs ont les agents les plus influents. La commission est payée quand le club
  revalorise un contrat à la demande du joueur.
- **Préférences** :
  - rôle voulu (titulaire ou rotation) ;
  - pays préféré (rester au pays ou jouer dans un grand championnat), qui pèse sur son choix entre deux offres ;
  - statut dans le vestiaire (leader, cadre, titulaire, rotation, espoir).
- **Historique** : matchs, titularisations (nouvelle donnée des feuilles de match) et minutes, saison en cours et
  saisons passées.

## Portraits illustrés (`portrait.ts`, `apps/web/src/p5/Avatar.tsx`)

Ils sont générés à partir de l'identifiant, de l'âge et de la fonction : peau, coiffure, couleur et
grisonnement avec l'âge, barbe, lunettes pour les dirigeants, expression selon le moral. Le style est unique (aplats,
traits simples), et aucun nom ni aucune image réelle n'entre dans le calcul.

## Preuves

- **Tests** : `test/ambitions.test.ts` (8 cas). Ils couvrent les étapes et leurs causes, le motif caché, l'objectif
  atteint, la promesse rompue, l'anti-répétition, les actes en saison, ainsi que l'agent, les préférences, le statut
  et l'historique.
- **E2E** : `rc-parcours.cjs` 3 bis (fiche joueur avec carrière et portrait, fiche personnage). Captures
  `21-fiche-joueur.png` et `22-fiche-personnage.png`.
- **Démonstrateur 90 jours (graine 1)** : chaque partie a maintenant des initiatives de personnes sur plusieurs
  semaines. Par exemple, le jeune insiste, cherche un allié, parle à la presse, puis son agent annonce son départ.

## Limites

- Le DAF, l'entraîneur et les joueurs ont des objectifs. Le DS et l'actionnaire n'en ont pas encore en propre : ils
  réagissent aux dossiers.
- Les trois sujets de trésorerie (trésorerie, trou de la saison, gel du DAF) peuvent encore coexister. La fusion est
  prévue au lot 6.
