# Lot G · Monde du football et carrières sur plusieurs saisons (0.83.0)

Vérifié dans un navigateur (Chromium) et par le moteur ; **rien n'a été testé sur un vrai téléphone**. Aucune
nouvelle image : le lieu est dessiné en code.

Le monde vivait déjà dans le moteur : rachats, changements d'entraîneur, modèles économiques, montées et descentes,
départs de joueurs. Mais le joueur n'en voyait presque rien (défaut **P1-12** : pas de vue des rivaux ni des
carrières). Ce lot le rend visible dans le lieu « Monde du football ». Il suit aussi les joueurs après leur départ, et
il corrige trois anomalies trouvées par le banc en cherchant leurs causes, pas seulement en comptant.

## Ce qui change pour le joueur

Le lieu **Monde** a maintenant cinq espaces : Classements, **Rivaux**, Calendrier, **Anciens joueurs** et
**Histoire**.

### Rivaux : la salle des rivaux

Chaque club de la division a un fanion à ses couleurs, rangé dans l'ordre du classement. Un symbole signale :

- un rachat récent (€) ;
- un entraîneur arrivé depuis moins de six mois (↻) ;
- un derby (⚔).

Toucher un fanion ouvre la fiche du club :

- **Propriétaire** : décrit par son type (particulier, fonds, groupe multiclub, association…) et, s'il est étranger,
  son pays, jamais par son nom. Un repreneur récent est signalé.
- **Entraîneur** et date d'arrivée.
- **Modèle économique** (formateur, vendeur, acheteur, stable), prise de risque, et ce qui a changé le modèle, avec
  la date.
- **Moyens**, en rang dans la division : masse salariale et force de l'effectif. Aucun montant.
- **Joueurs clés**.
- **Trajectoire** saison par saison. Les deux divisions sont sur la même échelle.
- **Ce qui a bougé** : les faits du monde inscrits au journal (rachat, changement d'entraîneur, départ d'un
  titulaire, enchère perdue face à vous…).

### Histoire

- **Un graphique** des places de chaque club de la division, saison après saison. Votre club est en gras. Sur
  téléphone, seuls sont nommés votre club, le premier et vos rivaux historiques.
- **Le récit de chaque saison terminée** : champion, coupe, votre place, parcours européen, montés et descendus. La
  raison est dite quand ce n'est pas le classement : « licence refusée », ou « suit son club » pour une équipe réserve.
- **« Ce que le jeu simule »**, en bas :
  - le pays et ses divisions jouées match par match ;
  - la division présente seulement pour les montées ;
  - ce qui est agrégé : les championnats étrangers achètent et vendent sans être joués, les adversaires européens
    sont joués d'après leur niveau, un joueur parti à l'étranger n'est plus simulé ;
  - les autres pays jouables ;
  - les 204 associations qui ne sont qu'un répertoire.

  C'est la distinction honnête que demande l'étape 12.

### Anciens joueurs

Les anciens joueurs sont ceux qui ont quitté le club depuis votre arrivée. Pour chacun, la vue donne :

- la date et la destination du départ ;
- sa situation aujourd'hui ;
- tant qu'il joue dans un championnat simulé : ses matchs et minutes de la saison, puis une ligne par saison
  terminée, au club puis ailleurs.

Un départ à l'étranger, une fin de carrière ou un joueur sans club sont dits comme tels : « plus suivi en détail ». La
trajectoire d'un joueur ne s'arrête donc plus à son départ, dans les limites de ce qui est simulé.

## Ce qui vient du moteur

**`packages/engine/src/worldView.ts`**

- `rivalBoard` et `trajectoryOf` : la salle des rivaux et les trajectoires.
- `trackDepartures` (chaque jour) et `alumniSeasonClose` (fin de saison) : le suivi des anciens joueurs.
- `alumniView`, `divisionHistory` et `worldScope`.

**Données ajoutées**

- `SimState.squadSeen` et `SimState.alumni`, deux champs optionnels. Une partie existante commence le suivi au jour du
  chargement, sans inventer de départs passés.
- `SeasonSummary.licenceRefused`, champ optionnel.

## Anomalies du banc 20 × 5, par cause

Le banc enregistre maintenant :

- par partie : ce que le monde a fait (rachats, entraîneurs changés, modèles changés, montées, descentes, champions,
  licences refusées, trajectoire du club, anciens joueurs) ;
- pour un propriétaire : ses flux personnels par poste.

Sortie complète : `banc-20x5-lotG.txt`.

### 1. Un club de l'ordinateur perdait sa licence presque chaque saison, Cercle surtout

C'était 34 licences refusées en 92 saisons. Cercle était refusé dès la première saison dans 7 parties sur 20.

**Cause** (trace mois par mois) : Cercle a des fonds propres positifs, de 7 à 19 M€, mais un déficit courant
d'environ 1 M€ par mois. L'enveloppe de son actionnaire (1 M€) est épuisée en novembre. Le club du joueur peut
ouvrir une ligne de crédit de trésorerie auprès de sa banque ; les clubs de l'ordinateur ne le pouvaient pas.

**Correction : la même règle pour tous.** Un club de l'ordinateur peut ouvrir une ligne de crédit sur 24 mois :

- au plus une fois par trimestre ;
- quand son découvert dépasse la moitié de ce que la banque tolère ;
- seulement si ses fonds propres sont positifs ;
- jusqu'à la moitié de ses fonds propres, tous crédits de trésorerie confondus.

**Résultat** : 28 refus en 96 saisons. Cercle est refusé la première saison dans 2 parties sur 20 au lieu de 7. Il
décline désormais sur plusieurs saisons au lieu de tomber d'un coup. Un refus par saison environ, sur les deux
divisions, reste proche de ce qu'a connu le football belge ces dernières années.

### 2. Deux propriétaires insolvables au lot F

**Lommel** (reconstruction, terme « serré »). Le DAF recommandait un apport qui entamait la réserve personnelle dès
que la licence était menacée.

**Correction** : le DAF recommande d'abord ce qui ne touche pas à la réserve (garantie, crédit). Il ne recommande
jamais une option qui laisserait au propriétaire moins de six mois de train de vie et d'échéances. Le joueur peut
toujours la choisir, avec un avertissement explicite.

**Résultat** : plus d'insolvabilité. Lommel perd en revanche sa licence en 2027 : son club finit la saison à
−7,5 M€ de fonds propres alors que la fortune du propriétaire, en terme « serré », n'atteint pas ce montant. C'est
le prix de ce départ difficile. Un joueur peut l'éviter en vendant des joueurs et en coupant les salaires ; le
président automatique du banc suit l'avis du staff et ne le fait pas.

**Westerlo** (formateur, terme « serré »). Le crédit d'acquisition coûte 0,2 M€ par mois sans revenu en face. Le
briefing avertit déjà le joueur sous six mois de liquidités ; le président automatique du banc l'ignorait.

**Correction** : le banc réagit maintenant comme un joueur. Il verse d'abord un dividende si le club le peut, puis,
sous trois mois, il met le club en vente et accepte une offre de rachat (jamais à 0 €). Il n'emprunte toujours pas à
titre personnel.

**Résultat** : la partie va au bout des cinq saisons.

### 3. Pas de vue du monde

C'est le défaut P1-12, corrigé ci-dessus.

### Comparaison avec le lot F

| | lot F | lot G |
|---|---|---|
| saisons en place (sur 100) | 98 | 96 |
| parties menées au bout des cinq saisons | 17 sur 20 | **19 sur 20** |
| propriétaires insolvables | 2 | **0** |
| licences perdues par le club du joueur | 0 | 1 (Lommel « serré ») |
| président démis (Brugge minoritaire) | 1 | 0 |
| jours de crise de trésorerie | 171 | **120** |
| apports du propriétaire | 69,9 M€ | 37,2 M€ |
| licences refusées dans le monde | 34 en 92 saisons | **28 en 96 saisons** |

Les histoires diffèrent d'une graine à l'autre par leurs causes, pas seulement par le hasard :

- 10 champions différents sur 96 saisons (Anderlecht 32, Club Brugge 30, Gent 11, Union SG 8, Genk 4, Standard 4…) ;
- en moyenne par partie : 7,7 rachats, 31,6 clubs qui changent d'entraîneur, 13,4 changements de modèle économique,
  31,6 anciens joueurs suivis.

## Preuves

**Tests moteur**

- `test/worldView.test.ts`, 4 tests :
  - la division entière, dans l'ordre, avec des rangs et pas de montants ;
  - un rachat et un nouvel entraîneur visibles sur la fiche ;
  - un ancien suivi dans un club du pays, un départ à l'étranger dit comme non suivi, et rien d'inventé pour une
    partie existante ;
  - la portée du monde.
- Un test ajouté à `licencePlan.test.ts` : pas de recommandation qui laisse le propriétaire à moins de six mois.

**Suite complète** : 405 tests verts ; typecheck et build OK.

**Parcours navigateur** `e2e/tr-monde.cjs` (port 4208), sur une partie réelle préparée par
`scripts/demo-monde.ts` : président de Westerlo, deux saisons jouées, octobre 2028. Il vérifie :

1. 18 fanions dans l'ordre du classement, le club du joueur repéré ;
2. la fiche d'un rival : propriétaire, entraîneur, moyens sans montant, trajectoire, ce qui a bougé ;
3. deux saisons racontées, le graphique de toute la division, « Ce que le jeu simule » ;
4. les anciens joueurs : un suivi dans son nouveau club, un départ à l'étranger dit comme non suivi.

Il est vert à 320, 360, 390, 768, 1024, 1280 et 1440 px. Captures dans `captures-lotG/`.

**Régressions** à 390 px : tr-licence, tr-lieux, tr-bureau, tr-stade, tr-campus, tr-journee, tr-jeune, tr-images,
p5-tranche, rc-lotA, rc-parcours, recette.

**CI** : tr-monde ajouté (320 et 1280) ; délai de l'étape porté à 25 minutes.

## Limites

- **Un seul pays est joué par partie.** Les autres championnats sont agrégés (achats, ventes, niveau européen) ; un
  joueur parti à l'étranger n'est plus suivi. La vue le dit.
- **Un départ survenu pendant l'intersaison** (entre la fin de la saison et le 30 juin) peut perdre sa destination
  exacte : le joueur est retiré du monde avant d'être vu. Il apparaît alors comme « fin de carrière » (32 ans et plus)
  ou « hors des championnats suivis ».
- **Le propriétaire d'un rival est décrit par son type**, comme les repreneurs, pour ne pas afficher de vraies
  personnes.
- **Le président automatique du banc reste simple.** Il ne restructure pas un club en crise (ventes, salaires) et ne
  négocie pas d'entrée d'un investisseur minoritaire. Les fins de partie du banc mesurent donc les règles, pas ce
  qu'un joueur ferait.
- **Cercle, Oud-Heverlee Louvain et Beerschot restent les clubs les plus souvent refusés.** Leurs comptes de départ
  ont un déficit courant que l'enveloppe de leur actionnaire ne couvre pas. Les données publiées de ces clubs
  devraient être revues au lot H si l'équilibre doit changer.
- Aucun test sur un vrai téléphone.
