# Reconstruction · Journal de réalisation

Chaque lot : ce qui a changé, fichiers, commandes réellement lancées, résultats, limites. Rien n'est déclaré validé
sans le test de Simon sur téléphone.

## Lot A · Fondations (moteur 0.59.0)

**Ce qui est fait**
- Noyau `packages/engine/src/sim/` :
  - `core.ts` : journal causal borné (300 entrées mineures, les majeures gardées), effets différés sérialisables,
    format unique « dossier », budget d'attention (10 / 5 / 2 dossiers par mois selon l'implication) ;
  - `engine.ts` : cycle de vie (ouverture, échéance, décision du président, délégation, contrôle a posteriori
    pendant 7 jours, désaveu), effets différés appliqués à leur date et reliés à leur cause ;
  - `detectors.ts` : 5 situations nées de l'état du jeu :
    - jeune qui veut jouer (S1) ;
    - jeune qui veut partir, ouvert par l'initiative de son agent quand une promesse n'est pas tenue ;
    - renfort réclamé par l'entraîneur, avec divergence entre DS et DAF ;
    - trésorerie qui ne tiendra pas (prévision du DAF) ;
    - cadre mis de côté.
- La promesse de temps de jeu passe par l'entraîneur, qui reste maître de la composition. S'il accepte (selon sa
  relation au président et sa patience), il donne un bonus de sélection pendant 60 jours (`Club.favours`,
  `match/lineup.ts`). Sinon, la promesse a de fortes chances d'être rompue.
- **Doublons retirés** : les dilemmes « jeune » et « trésorerie » (`dilemmas.ts`) ne sont plus proposés ; les dossiers
  équivalents les remplacent.
- Interface :
  - **la nouvelle interface est celle par défaut** (`p5/flag.ts`) ; « classic » reste dans le menu et se mémorise ;
  - dossiers en tête du bureau (`p5/SimDossier.tsx`) : situation, « Pourquoi maintenant ? », positions des
    responsables, connu / incertain, options avec coût, gagnants, perdants, risque et suites, confier au responsable ;
  - « Pendant ce temps » (`p5/Journal.tsx`) : qui a fait quoi (vous, délégué, initiative, monde), « Pourquoi ? » qui
    remonte la chaîne des causes, « Ce qui vient » (suites programmées), désaveu des choix du staff ;
  - l'avance rapide s'arrête le jour où un dossier arrive.
- Sauvegardes : `career.sim` est facultatif et créé à la première utilisation. Aucune migration n'est nécessaire et le
  schéma reste en version 5 : les anciennes sauvegardes se chargent sans changement.

**Commandes lancées (30/11/2026, conteneur cloud)**
- `npm run typecheck` : OK.
- `npm test` (moteur) : 68 fichiers, 296 tests, tous verts (dont `test/simLotA.test.ts`, 5 tests).
- `npm run build` : OK.
- `node apps/web/e2e/rc-lotA.cjs` : 11 vérifications vertes.
- `node apps/web/e2e/p5-tranche.cjs` : 16 vérifications vertes.
- `node apps/web/e2e/recette.cjs` (interface classic, désormais via `?ui=classic`) : voir le commit.
- `node scripts/mesure-boucle.ts <club> 150 mesure-1 <implication>` : voir ci-dessous.

**Mesure (150 jours, président automatique)**
- Standard : renfort, jeune (promesse), départ demandé par l'agent, nouveau jeune.
- Genk : deux jeunes, un départ demandé.
- Westerlo : deux alertes de trésorerie.
- Soit environ un dossier par mois. Toutes les décisions sont reliées à leur cause. Les suites tombent à leur date.

**Limites honnêtes**
- **Volume encore trop bas** (≈ 1 dossier par mois, quel que soit le niveau d'implication). Le budget d'attention
  fonctionne (testé), mais il faut davantage de situations pour l'atteindre. Elles viennent avec les lots B à F :
  initiatives des personnes, carrières, crise financière, rivaux, communauté.
- Les anciennes propositions du staff (offres reçues, prolongations, budget, listes du DS), les rendez-vous, les
  imprévus et la réunion de direction gardent leur format. Leur bascule dans le format « dossier » est prévue au fil
  des lots, quand l'équivalent existe.
- Le choix d'un responsable délégué suit sa position dans le dossier. Il n'est pas encore modulé par sa compétence
  ou sa fiabilité (lot B).

## Lot B · Personnes autonomes (moteur 0.60.0)

**Ce qui est fait**
- `sim/people.ts` : caractère de chaque joueur (ambition, patience, loyauté, sensibilité au salaire, fragilité sous
  pression, attache régionale). Il est déterministe (graine + joueur) et évolue avec l'âge et les faits : une promesse
  rompue entame la loyauté, une promesse tenue la renforce. Les joueurs sont générés : aucun trait ne vise une
  personne réelle.
- Le caractère pèse sur les décisions :
  - un joueur patient et peu ambitieux ne réclame rien ;
  - un joueur très fidèle encaisse une promesse rompue sans lancer son agent ;
  - la chance d'accepter une prolongation dépend de la loyauté, de l'attache, de l'ambition et de l'argent.
- `sim/initiatives.ts` : les responsables agissent d'eux-mêmes chaque lundi, puis le conflit arrive sur le bureau :
  - **le DAF gèle l'enveloppe de recrutement** si la masse salariale dépasse le budget ou si la trésorerie plonge
    (un DAF prudent agit au premier signal, un DAF audacieux attend les deux). Le DS le vit mal (lien DS-DAF -10).
    Le dossier propose de soutenir le DAF, de rouvrir l'enveloppe, ou de les réunir pour un compromis (moitié
    rendue, lien réparé) ;
  - **l'entraîneur parle à la presse** après 2 points ou moins en 4 matchs, s'il se sent menacé ou par ego. Image
    médiatique -3. Dossier : le soutenir publiquement (jugé par le conseil 30 jours plus tard), le recadrer en privé
    ou en public ;
  - **une rumeur de tensions entre le DS et l'entraîneur** sort quand leur lien tombe sous 35 ;
  - **prolonger un joueur clé** (d'octobre à mars, fin de contrat en juin) : le DS veut verrouiller, le DAF veut
    vendre ou faire court. Le joueur accepte ou refuse selon son caractère.
- Les arbitrages créent des camps : à chaque dossier, ceux qui défendaient la même option se rapprochent, et les
  camps opposés s'éloignent quand l'un gagne.
- Interface : caractère visible sur la fiche du joueur et sur la fiche des personnages joueurs.

**Commandes lancées** : typecheck OK ; 69 fichiers, 300 tests verts (dont `simLotB.test.ts`, 4 tests) ; build OK ;
`rc-lotA.cjs` et `p5-tranche.cjs` verts.

**Mesure (240 jours, 5 clubs, implication « seuils »)** : 5 à 10 dossiers par club, soit environ 1 à 1,3 par mois ;
3 à 6 initiatives au journal.

**Limites** : le volume reste sous la cible (~5 par mois « avec seuils »). Les agents des joueurs n'ont pas encore de
portefeuille propre (lot C). Les tensions DS-entraîneur dépendent des liens, qui bougent lentement : la rumeur sort
rarement.

## Lot C · Sport, carrières et mercato connecté (moteur 0.61.0)

**Ce qui est fait**
- **Prêts de joueurs** (`sim/careers.ts`, `Player.loan`) :
  - le joueur part jouer dans un club plus modeste (même division plus bas au classement de réputation, ou division
    inférieure) où il serait titulaire ;
  - son contrat et son enregistrement restent au club ; chaque 1er du mois, le club rembourse sa part du salaire,
    avec une écriture dans chacun des deux clubs ;
  - retour à la clôture de la saison. L'emprunteur peut lever l'option d'achat s'il l'a fait jouer (60 % des minutes
    ou plus) et s'il en a les moyens ;
  - les clubs de l'ordinateur ne peuvent ni vendre, ni acheter, ni libérer un joueur prêté ;
  - le dossier « jeune qui veut du temps de jeu » propose le prêt quand le mercato est ouvert et qu'un club d'accueil
    existe. Le DS le défend si le joueur ne joue presque pas ;
  - un point sur ses minutes est fait 60 jours plus tard ; retour et option sont notés au journal.
- **Offres concurrentes** :
  - quand un club fait une offre pour un joueur, un autre club du pays qui a le besoin et les moyens peut se placer ;
  - le dossier propose de faire monter les enchères (le prix monte, ou les deux clubs se retirent), d'accepter la
    première offre, de traiter avec le second (attention si c'est un concurrent direct) ou de garder et prolonger
    le joueur ;
  - le joueur a une préférence, qui vient de son caractère (ambition, argent, attache, loyauté) ;
  - l'offre initiale ne bloque plus à part : elle se tranche dans le dossier ;
  - ces situations sont examinées chaque jour, pas seulement le lundi.
- **Parcours** : à chaque clôture de saison, niveau, minutes, club et prêt éventuel de chaque joueur suivi sont arrêtés
  (`sim.careers`). C'est la base des mesures du lot H.
- Interface : section « Joueurs prêtés » sur l'écran du club (club d'accueil, part des minutes, date de retour).

**Commandes lancées** :
- typecheck OK ;
- 70 fichiers, 303 tests, tous verts (dont `simLotC.test.ts`, 3 tests : prêt avec écritures, enchères, deux saisons) ;
- `currencyUnit.test.ts` vert : les arrondis suivent la devise ;
- build OK ;
- `rc-lotA.cjs` et `p5-tranche.cjs` verts.

**Mesure (330 jours, implication « seuils »)** : Standard 12 dossiers, Genk 17, Westerlo 12, soit environ 1,1 à 1,5
par mois. Des dossiers d'offres concurrentes apparaissent naturellement (Genk 5, Westerlo 2).

**Limites** :
- le président automatique des mesures ne choisit jamais le prêt, donc les prêts ne sont vérifiés que par le test ;
- le club du joueur ne peut pas encore emprunter ;
- le volume reste sous la cible.

## Lot D · Crise financière et redressement (moteur 0.62.0)

**Ce qui est fait**
- **Dossier de crise financière** (`sim/crisis.ts`) :
  - il s'ouvre quand des dettes échues existent (découvert au-delà de ce que la banque tolère), ou quand la licence est
    refusée en première instance ;
  - le texte suit le calendrier réel de la Commission des licences, déjà modélisé dans `licence.ts` : contrôle du
    2 mars (3 points), décision du 24 avril, recours jusqu'au 22 mai ;
  - chaque option passe par des écritures :
    - augmentation de capital : le propriétaire vend d'abord ses placements liquides, chaque vente étant inscrite à
      son patrimoine ; les fonds propres du club remontent ;
    - prêt d'actionnaire : la trésorerie est sauvée, mais pas les fonds propres ;
    - vente forcée d'un joueur pendant le mercato, à 25 % sous sa valeur ;
    - cession des créances de transferts à 12 % de décote, la décote étant inscrite en perte ;
    - plan d'économies : recrutement gelé, budget salarial −10 %, deux gros salaires mis en vente ;
    - attendre ;
  - un point est fait 30 jours plus tard. Si la crise continue, c'est inscrit au journal et le conseil perd confiance ;
  - la **sortie de crise** est constatée quand les dettes sont soldées, reliée à ses causes (décisions, apports),
    avec durée et pic de la crise ;
  - pendant une crise, l'ancienne alerte « la trésorerie ne tiendra pas » n'est pas reproposée.
- **L'appel de fonds automatique du DAF** (président mandaté, le 25 de chaque mois) est désormais une initiative
  visible au journal (accordé ou refusé), rattachée à la crise. Avant, l'argent arrivait sans explication.
- **Vérification des comptes** (test) : sur une saison de crise d'un club en mode propriétaire, chaque jour :
  - trésorerie du club = trésorerie de la veille + somme des écritures du jour ;
  - bilan équilibré ;
  - liquidités du propriétaire = celles de la veille + somme de ses mouvements.
  Aucun écart.

**Commandes lancées** :
- typecheck OK ;
- 71 fichiers, 306 tests, tous verts (dont `simLotD.test.ts`, 3 tests) ;
- build OK ;
- `rc-lotA.cjs` et `p5-tranche.cjs` verts.

Les 3 tests de `simLotD.test.ts` :
- **S4** : crise survenue d'elle-même à Westerlo, augmentation de capital, sortie de crise, licence accordée ;
- **sans réaction** : appels de fonds coupés, 3 points le 2 mars, licence refusée le 24 avril ;
- **comptes vérifiés jour par jour**.

**Constat** : en mode propriétaire avec les choix par défaut, Westerlo entre en crise dès la fin août et y revient
chaque mois. Les pertes du club sont structurelles : c'est conforme à ses comptes publiés, mais c'est à surveiller
au lot H.

**Limites** :
- pas encore de procédure de réorganisation judiciaire (PRJ) ni de faillite. Une licence perdue met fin à la partie,
  comme avant ;
- le choc du test « sans réaction » est provoqué par une écriture explicite, signalée comme telle.

## Lot E · Un monde qui vit sans le président (moteur 0.63.0)

**Ce qui est fait** (`sim/worldLife.ts`)
- **Rachats de clubs de l'ordinateur** :
  - fréquence calée sur le réel : une dizaine d'opérations en cinq ans dans le football professionnel belge, soit
    environ deux par an. Le tirage est mensuel ;
  - les clubs en difficulté (fonds propres négatifs ou trésorerie qui ne tiendra pas) sont trois fois plus souvent
    repris ;
  - trois types de repreneurs, jamais nommés : ambitieux (fonds américain, investisseur du Golfe), groupe multiclub,
    entrepreneur ou consortium local ;
  - effets inscrits aux comptes du club repris :
    - augmentation de capital ;
    - budget de recrutement multiplié pendant trois saisons (×3, ×1,6 ou ×1,15) et réappliqué à chaque saison ;
    - enveloppe d'apports de l'actionnaire remplacée par celle du repreneur.
- **Un rival direct racheté par un repreneur ambitieux** (même division, réputation proche, ou derby) ouvre un dossier.
  Options :
  - se renforcer (budget, ou demande à l'actionnaire) ;
  - défendre le modèle du club (formation, stabilité) ;
  - garder le cap en silence.
  120 jours plus tard, la comparaison au classement est inscrite au journal et pèse sur les tribunes.
- **La division au journal** : changements d'entraîneur et départs des deux meilleurs joueurs de chaque club de la
  division, notés chaque lundi.

**Commandes lancées** :
- typecheck OK ;
- 72 fichiers, 307 tests, tous verts (dont `simLotE.test.ts` : cinq saisons) ;
- build OK ;
- e2e verts.

**Mesure (graine mesure-2, cinq saisons, Standard)** :
- 10 rachats : 5 prudents, 3 ambitieux, 2 multiclub ;
- 15 changements d'entraîneur et 61 départs de joueurs clés dans la division, au journal ;
- 2 dossiers « rival qui change de dimension », dont 2 rivaux passés devant 120 jours plus tard ;
- 74 dossiers en cinq saisons, soit environ 1,2 par mois.

**Changement d'un ancien test** : `career.test.ts` (« bloque en fin de saison… puis lance la saison 2 »).
- Le monde change désormais les résultats de cette graine : le président pressé finit 17e et l'actionnaire le
  renvoie.
- Le test vérifie l'enchaînement des saisons, pas ce jugement. L'actionnaire y est maintenu patient, avec un
  commentaire qui l'explique.

**Limites** :
- le club repris par un groupe multiclub ne fait pas encore circuler ses joueurs dans le groupe ;
- aucune vente du club du président à l'initiative du monde en mode président mandaté (elle existe en mode
  propriétaire : offres d'investisseurs) ;
- hors Belgique, pas de rachats (fréquences non calées).

## Lot F · Communauté et institutions (moteur 0.64.0)

**Ce qui est fait** (`sim/community.ts`)
- **Colère des tribunes contre la direction** :
  - le dossier s'ouvre quand l'humeur des ultras est basse, avec des causes connues : classement sous l'objectif, ou
    griefs récents tirés des événements d'image (vente d'un cadre, prix…) ;
  - chaque option fait réagir les groupes **différemment** :
    - recevoir les supporters : clubs officiels +6, abonnés +3, ultras +3 ;
    - geste commercial : il coûte, et il est inscrit aux comptes ; abonnés +5, ultras +1 seulement ;
    - fermeté : ultras −8, mais sponsors, médias, zone de police et commune en hausse ; le risque d'incident monte ;
    - silence : tout le monde baisse un peu ; le risque d'incident monte aussi ;
  - un point sur l'humeur est fait plus tard. L'ancien dilemme « ultras », en doublon, est retiré.
- **Incidents au stade** :
  - après un match à domicile, un incident est possible si les ultras sont à bout ;
  - le barème suit l'ordre de grandeur des décisions réelles du comité disciplinaire : engins pyrotechniques
    environ 3 500 €, match arrêté environ 10 000 € plus des déplacements sans supporters ;
  - la sanction tombe environ deux semaines plus tard, inscrite aux comptes et reliée à l'incident ;
  - la zone de police, la commune et les riverains se refroidissent ;
  - un dossier de réponse suit, avec trois options : interdictions de stade, médiation avec les groupes, ou appel
    (chance de réduction, frais de procédure inscrits aux comptes).

**Commandes lancées** :
- typecheck OK ;
- 73 fichiers, 309 tests, tous verts (dont `simLotF.test.ts`, 2 tests) ;
- build OK ;
- e2e verts.

**Mesure (330 jours, « seuils »)** : Standard 17 dossiers, Westerlo 19, Genk 17, soit environ 1,5 à 1,7 par mois.
Le volume monte lot après lot, mais reste sous la cible de 5 (à régler au lot H).

**Limites** :
- les déplacements sans supporters sont annoncés, pas encore appliqués ;
- l'incident ne touche que le club du président, pas les clubs de l'ordinateur.

## Lot G · Parcours complet sur téléphone (0.65.0)

**Ce qui est fait**
- Nouveau parcours de bout en bout dans un vrai navigateur, au format téléphone (`apps/web/e2e/rc-parcours.cjs`),
  interface par défaut :
  - nouvelle partie depuis zéro (assistant, choix du club, démarrage) ;
  - visite de **chaque lieu et de chaque espace** (16 espaces). Sur chacun : du contenu, la barre de navigation
    visible, pas de défilement horizontal ;
  - plusieurs semaines jouées, en gérant ce qui bloque (imprévus, offres, bilans) ;
  - un dossier ouvert puis tranché, avec ses options accessibles au pouce ;
  - « Pendant ce temps » qui se remplit ;
  - rechargement de la page, et la partie reprend au même jour ;
  - aucune erreur JavaScript.
- Lancé à **390 × 844** et à **360 × 740** (petit Android). Ajouté à la CI navigateur (`.github/workflows/e2e.yml`).
- **Défaut trouvé et corrigé** : sur le bureau, la réaction d'après-match apparaissait deux fois, en tête et dans
  le bloc des décisions. Elle n'apparaît plus qu'une fois, et le parcours le vérifie.

**Commandes lancées** :
- typecheck OK ;
- build OK ;
- `rc-parcours.cjs` vert à 390 et à 360 px ;
- `rc-lotA.cjs` et `p5-tranche.cjs` verts.

**Limites** :
- le parcours vérifie qu'aucun écran n'est vide ou cassé, pas que chaque écran est agréable : seul le test de Simon
  sur son téléphone le dira ;
- les écrans de l'ancienne interface (« classic ») restent couverts par `recette.cjs`.

## Lot H · Équilibrage (0.66.0)

**Ce qui est fait**
- Banc d'équilibrage (`packages/engine/scripts/banc-reconstruction.ts`) : graines, saisons et niveau d'implication
  choisis à l'appel. Il mesure :
  - les décisions difficiles par mois ;
  - la survie du président ;
  - l'écart à l'objectif ;
  - les crises, les licences et les rachats ;
  - la progression des jeunes ;
  - la part tranchée par le staff ;
  - les causes du journal.
- **Budget d'attention unique** pour les dossiers, les dilemmes et les imprévus (10, 5 et 2 par mois selon
  l'implication). Un dossier critique arrive toujours.
- La fréquence des sujets suit l'implication.
- L'actionnaire est plus patient pour un apport prévu dans son enveloppe et pour un découvert toléré par la banque.
- Garde-fou `simLotH.test.ts` (3 tests) :
  - l'ordre quotidien > seuils > stratège ;
  - aucun mois au-delà du budget, sauf dossier critique ;
  - la délégation au staff au-delà du budget.
- Rapport complet : `docs/reconstruction/equilibrage.md`.

**Résultats (10 graines × 3 saisons)** :
- 8,2 / 4,4 / 2,1 décisions par mois (cibles : environ 10, 5 et 2) ;
- survie du président : 5/10, 5/10 et 6/10.

**Commandes lancées** :
- typecheck OK ;
- 74 fichiers, 312 tests, tous verts ;
- build OK ;
- `rc-parcours.cjs` vert.

**Limites** :
- le quotidien manque de situations nouvelles (8,2 au lieu de 10) ;
- la survie du président est basse, surtout pour le Cercle et Malines dès la première saison. C'est un réglage de
  la patience de l'actionnaire à décider avec Simon ;
- le président automatique ne gère pas activement ses finances : la survie mesurée est une borne basse.

## Suite du lot H · Saison de grâce et trou de la saison (0.67.0)

**Ce qui est fait**
- Saison de grâce de l'actionnaire, choix de Simon : pas de renvoi avant la fin de la deuxième saison, sauf
  relégation ou licence perdue.
- Les comptes du jeu sont comparés aux comptes publiés, avec le club du président au choix
  (`CLUB=… scripts/comptes-reels.ts`). Le trou venait des ventes de joueurs, pas des charges.
- Nouveau dossier « Il manquera X d'ici au 30 juin » avant chaque mercato : vendre, appeler l'enveloppe prévue,
  économiser, ou attendre.
  - Nouvelle forme d'apport, « déficit prévu de la saison », limitée à l'enveloppe votée.
  - Le banc a un profil de président prudent (`BOT=prudent`).

**Commandes lancées** :
- typecheck OK ;
- 74 fichiers, 313 tests, tous verts ;
- build OK.

**Résultats (banc 10 × 3)** :
- jours de dettes échues divisés par 2 à 3 ;
- survie 6/10, 7/10 et 7/10.

Détail dans `equilibrage.md`.

**Limites** : les ventes simulées restent sous le réel pour certains clubs (Cercle, Antwerp, OHL, Genk).
