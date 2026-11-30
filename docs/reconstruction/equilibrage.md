# Équilibrage · banc de la reconstruction (lot H)

Banc : `packages/engine/scripts/banc-reconstruction.ts`. Plusieurs graines, plusieurs saisons, cinq clubs de profils
différents (Standard, Genk, Westerlo, Malines, Cercle Bruges). Un président automatique suit l'avis du responsable
concerné dans chaque dossier, accepte les propositions de son staff, prend la première option des dilemmes et des
imprévus. Avec `BOT=prudent`, il refuse les dépenses et prend l'option la plus sobre.

```
cd packages/engine
node --experimental-strip-types --no-warnings scripts/banc-reconstruction.ts 10 3 seuils sortie.json
```

Mesures : décisions difficiles par mois (dossiers présentés, dilemmes, propositions chiffrées, imprévus), survie du
président, écart à l'objectif, jours de dettes échues, licences refusées, rachats, progression des jeunes rapportée à
leur marge, part des dossiers tranchés par le staff, part des faits du journal reliés à une cause.

## Ce qui a été réglé

- **Un seul budget d'attention** par mois (`ATTENTION_BUDGET`, `sim/core.ts`) pour les dossiers, les dilemmes et les
  imprévus : 10 au quotidien, 5 aux seuils, 2 en stratège. Avant, seuls les dossiers étaient comptés, et un
  stratège voyait 3,6 décisions par mois au lieu de 2.
- **Un dossier critique (pression 90 et plus) arrive toujours** chez le président, même budget épuisé. Les autres
  sont tranchés par le responsable concerné, et le journal le garde.
- **Fréquence selon l'implication** (`COOLDOWN_FACTOR`) : un même sujet revient 2,5 fois plus vite au quotidien et
  1,5 fois plus lentement en stratège. Au quotidien, un imprévu tous les 4 jours en moyenne et 4 dilemmes par semaine
  au plus.
- **Patience de l'actionnaire** (`board.ts`) :
  - un apport dans l'enveloppe votée en début de saison coûte 4 points pour l'enveloppe entière (10 avant). Ce qui
    dépasse l'enveloppe coûte toujours 10 points par enveloppe ;
  - un découvert dans ce que la banque tolère ne coûte plus de confiance. Les dettes échues coûtent toujours 3 points
    par mois.

## Résultats (10 graines × 3 saisons, après réglage)

| Implication | Décisions par mois | Cible | Part tranchée par le staff | Survie sur 3 saisons |
|---|---|---|---|---|
| Quotidien | 8,2 | environ 10 | 1 % | 5/10 |
| Seuils | 4,4 | environ 5 | 12 % | 5/10 |
| Stratège | 2,1 | environ 2 | 39 % | 6/10 |
| Seuils, président prudent | 6,2 | | 15 % | 2/10 |

Avant réglage (seuils) : 5,2 décisions par mois, survie 4/10 sur 5 saisons. Avant réglage (stratège) : 3,6.

- **Écart à l'objectif** : entre −1,9 et −2,5 places en moyenne (on finit un peu mieux que l'objectif fixé).
- **Jours de dettes échues** : 48 à 76 par carrière.
- **Licences refusées** : 1 sur 30 carrières.
- **Rachats de clubs** : environ 2 par saison dans le pays.
- **Journal** : 44 à 52 % des faits sont reliés à une cause.
- **Jeunes** : avec les minutes, la marge est mieux comblée aux seuils (0,19 contre 0,10 au banc). Au quotidien,
  l'écart est faible (0,09 contre 0,07).

## Ce qui reste ouvert

- **Le quotidien reste sous la cible** (8,2 pour environ 10). Il manque des situations, pas du budget : le staff n'a
  presque rien eu à trancher (1 %). Il faudra de nouveaux détecteurs plutôt qu'augmenter encore la fréquence des
  mêmes sujets.
- **La survie du président est basse** : environ un sur deux est démis en trois saisons. Le Cercle et Malines le
  sont souvent dès la fin de la première saison. Le président prudent survit encore moins.
  - Causes relevées au banc : trésorerie déficitaire dès l'automne chez les petits clubs, dettes échues (3 points
    par mois), 3 points retirés par la Commission des licences (15 points de confiance), saison ratée (jusqu'à
    −22 en fin de saison).
  - C'est à trancher par Simon : à quel point l'actionnaire doit-il être patient ?
- **Le président automatique n'est pas un joueur.** Il ne vend pas pour assainir et ne réduit pas les coûts. La
  survie mesurée est une borne basse, pas la difficulté ressentie.

## Suite (0.67.0) : saison de grâce et trou de la saison

Choix de Simon (30/11 au soir) : saison de grâce, puis revoir les finances.

- **Saison de grâce** : un nouveau président n'est pas démis avant la fin de sa deuxième saison, sauf relégation
  ou licence perdue. Seule, elle déplace le problème : les présidents restent, mais leurs clubs perdent la licence.
- **Comparaison aux vrais comptes** (`CLUB=… scripts/comptes-reels.ts`) :
  - les charges et recettes courantes du jeu collent aux comptes publiés. Par exemple, le résultat hors transferts
    du Cercle est de −19,9 M€ dans le jeu pour −20 M€ réels ;
  - ce qui manque, ce sont les ventes de joueurs : le Cercle réel boucle sa saison avec environ 19,8 M€ de
    transferts. Dans le jeu, un club géré par le président ne vendait presque rien (Standard : 1,1 M€ contre
    10,6 M€), parce que personne ne mettait de joueurs en vente avant la crise.
- **Correction : le trou de la saison** (`trou-budget`, `sim/crisis.ts` ; `seasonGap`, `board.ts`).
  - Avant chaque mercato, le directeur financier chiffre ce qui manquera au 30 juin. Son calcul part de la
    trésorerie, du rythme des recettes et des charges, des échéances de transferts et du découvert toléré.
  - Il ouvre un dossier avec quatre options : mettre en vente les joueurs les plus cotés, appeler l'enveloppe
    prévue de l'actionnaire, un plan d'économies, ou attendre.
  - Un apport dans l'enveloppe votée coûte peu de confiance, puisqu'il était prévu.

Banc 10 graines × 3 saisons, avant → après :

| Implication | Jours de dettes échues | Survie |
|---|---|---|
| Quotidien | 80 → 26 | 5/10 → 6/10 |
| Seuils | 96 → 29 | 6/10 → 7/10 |
| Stratège | 117 → 65 | 6/10 → 7/10 |

Les décisions par mois ne bougent presque pas : 7,9, 4,5 et 2,0.

**Reste ouvert** : sur une saison, les ventes simulées des clubs belges font environ 75 % du montant réel
(392 M€ contre 522 M€). Le montant réel compte aussi d'autres produits. L'écart se concentre à l'Antwerp, à
OHL, à Genk et au Cercle. Le Cercle, qui vit de ses ventes, tombe encore dans 2 parties sur 10. Prochaine piste :
recaler la demande étrangère club par club.
