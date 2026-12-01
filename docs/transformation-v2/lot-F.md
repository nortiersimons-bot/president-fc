# Lot F · Finances, licence et gouvernance (0.82.0)

Vérifié dans un navigateur (Chromium) et par le moteur ; **rien n'a été testé sur un vrai téléphone**. Aucune
nouvelle image.

## Le problème de départ (étape 9 du cahier)

Le banc 20 graines × 5 saisons sauvait la licence par une règle cachée : dès qu'un club propriétaire manquait
d'argent, la fortune du président était versée d'office au club. Cela posait trois problèmes :

- la fortune personnelle était traitée comme automatique ;
- trésorerie et fonds propres étaient confondus. Un apport « pour les dettes » ne disait pas ce qu'il réglait au
  30 juin ;
- quand l'argent manquait en liquide (fortune placée), rien ne se passait : Lommel perdait sa licence en 2030 sans que
  le joueur ait jamais vu le montant ni la date.

La correction n'ajoute aucune règle de licence : celles du lot précédent (contrôle intermédiaire du 2 mars, décision du
24 avril, recours jusqu'au 22 mai, fonds propres au 30 juin, période de grâce de deux saisons) restent exactement
les mêmes. Ce qui change, c'est ce que le président voit et décide.

## Ce qui change pour le joueur

- **Plan de licence** (Club > Finances, sous le bureau du DAF, dès qu'une saison de licence est en cours) :
  - **Deux colonnes qu'on ne confond plus.**
    - *Trésorerie* : en caisse, découvert toléré par la banque, dettes échues aujourd'hui, dettes prévues au prochain
      contrôle.
    - *Fonds propres* : aujourd'hui, exigés au 30 juin (trajectoire ou « positifs »), estimés au 30 juin si rien ne
      change.
    - Chaque colonne donne **le montant à trouver et la date**.
    - Une phrase rappelle qu'un prêt ou une ligne de crédit remplit la caisse mais pas les fonds propres.
  - **Le calendrier** de la saison de licence, avec la prochaine échéance mise en avant et ce qu'elle coûte.
  - **Les options**, seulement celles qui ont un sens dans la situation. Selon le cas :
    - apport en capital ;
    - prêt d'actionnaire ;
    - garantie bancaire personnelle ;
    - demande à l'actionnaire (président salarié) ;
    - ligne de crédit ;
    - vente de joueurs ;
    - gel des dépenses.

    Pour chacune :
    - ce qu'elle règle (✓/✗ trésorerie, ✓/✗ fonds propres) ;
    - ce qu'elle fait **côté club** et **côté propriétaire** ;
    - sa conséquence ;
    - pourquoi elle n'est pas possible, le cas échéant.

    Le montant est modifiable. **Rien ne se fait sans cliquer « Décider »** ; chaque décision est passée des deux côtés
    (bilan du club, patrimoine du président) et notée au journal.
  - **Les moyens du propriétaire, séparés de ceux du club** :
    - liquidités ;
    - placements vendables vite ;
    - capacité d'emprunt ;
    - plafond de garantie ;
    - **réserve personnelle conseillée** (24 mois de train de vie et de remboursements, nets du salaire).

    Le DAF ne propose d'y toucher que si la licence elle-même est en jeu.
  - **Le scénario du DAF** : il recommande une option et dit ses hypothèses.
    - Un DAF peu compétent se trompe : sa prévision des recettes de billetterie est biaisée, dans un sens qui dépend de
      lui et de la saison.
    - Le joueur peut **demander une seconde analyse à un réviseur**. Elle prend un créneau de l'agenda, et le DAF le
      prend un peu mal. Elle refait la prévision sans biais et dit si elle arrive aux mêmes montants.
    - Ignorer la recommandation du DAF lui coûte un peu de confiance.
- **Briefing du bureau** : une ligne « Licence » (urgente si la licence est en danger) avec le verdict, le montant et
  la date, qui mène aux finances.

## Ce qui vient du moteur

`packages/engine/src/licencePlan.ts` :

- `licencePlan(c)` lit le grand livre (caisse, tolérance bancaire, dettes échues, échéancier des dettes), le bilan
  (fonds propres), la trajectoire exigée, la prévision de trésorerie du DAF (`cashForecast`, avec son biais) et le
  patrimoine du propriétaire.
- `applyLicenceOption` appelle les outils existants (`capitalIncrease`, `lendToClub`, `guaranteeBankLoan`,
  `requestFunding`, leviers du DAF) : pas de nouvel effet caché.
- `requestSecondOpinion` fournit la seconde analyse.
- `personalReserve` dans `owner.ts`.
- Correction d'un facteur 100 dans deux montants du propriétaire (`owner.ts`).

## Preuves

- **Tests moteur** (`test/licencePlan.test.ts`, les quatre scénarios du cahier) :
  1. *Trésorerie positive mais fonds propres insuffisants* : le plan ne parle pas de dettes. Il chiffre l'apport en
     fonds propres, risque « points », sans prêt ni garantie proposés.
  2. *Trésorerie négative* (dans la tolérance) avec une échéance de 5 M€ le 10 avril : la prévision voit les dettes
     échues **au 24 avril avant qu'elles n'existent**, risque « refus ». Le prêt est marqué ✗ fonds propres.
  3. *Dette échue* : sans décision, la licence est refusée le 24 avril **et la fortune n'est pas touchée**. Avec un
     prêt d'actionnaire décidé, elle est accordée.
  4. *Fonds propres négatifs, président salarié* : l'option est la demande à l'actionnaire, pas un apport personnel.
     Le contrôle est au 30 juin.
  5. *Biais du DAF et seconde analyse.*
- **Suite complète** : 400 tests verts ; typecheck et build OK.
- **Parcours navigateur** `e2e/tr-licence.cjs` (port 4206), sur une partie réelle préparée par
  `scripts/demo-licence.ts`. Westerlo propriétaire, au 19 avril 2027, avec une échéance de 6 M€ le 18 avril : il faut
  1,8 M€ avant le 24 avril. Le propriétaire n'a presque rien en liquide mais 117 M€ placés, et le DAF recommande la
  garantie bancaire. Le parcours vérifie :
  - la ligne de briefing ;
  - le verdict (montant et date) ;
  - les deux colonnes et la trajectoire exigée ;
  - au moins trois options ;
  - le prêt marqué ✗ fonds propres ;
  - la ligne des moyens du propriétaire ;
  - une seule option recommandée ;
  - la décision fait baisser le risque sous « refus » ;
  - la seconde analyse.

  Il est vert à 320, 360, 390, 768, 1024, 1280 et 1440 px. Captures dans `captures-lotF/`.
- **Régressions** : tr-lieux, tr-bureau, tr-stade, tr-campus, tr-journee, tr-jeune, tr-images, p5-tranche, rc-lotA,
  rc-parcours, recette : vertes à 390 px. tr-stade a expiré une fois (délai d'attente du navigateur), puis il est passé au
  second lancement sans modification.
- **CI** : tr-licence ajouté (320 et 1280).

## Banc 20 graines × 5 saisons

Le bot du banc n'injecte plus la fortune d'office. Il lit le plan et :

- **quand la licence est en jeu**, il vend des placements liquides du propriétaire à hauteur du besoin plus la réserve
  personnelle, sans jamais emprunter personnellement ;
- **puis** il applique l'option recommandée par le DAF.

Sortie complète : `banc-20x5-lotF.txt`.

| | ancien sauvetage automatique | plan de licence |
|---|---|---|
| saisons jouées (sur 100) | 97 | 98 |
| licences perdues | 1 (Lommel 2030) | **0** |
| jours de crise de trésorerie | 165 | 171 |
| apports du propriétaire | 39,9 M€ | 69,9 M€ |
| saisons avec fonds propres négatifs | 9 | 7 |

## Limites, dites franchement

- **Deux propriétaires deviennent insolvables** dans le banc avec le plan :
  - Lommel, en septembre 2028 : un propriétaire de « reconstruction » qui démarre avec 0,7 M€ de liquide et apporte
    aussi dans le dossier de crise ;
  - Westerlo « formateur », en février 2031 : un emprunt d'acquisition à 0,22 M€ par mois sans revenu en face.

  La licence n'est pas en cause : c'est la fortune personnelle qui ne suit pas. Le plan l'affiche (réserve
  conseillée, moyens séparés), mais le bot du banc ne sait pas renoncer ou vendre le club à temps. Un joueur le
  pourrait. À reprendre au lot G (monde) : équilibrer les profils de départ trop justes.
- **Fonds propres estimés au 30 juin** : la projection reprend le résultat récurrent du mois en cours. C'est
  l'estimation du DAF, pas une certitude. Une vente de joueur ou une prime de fin de saison la change.
- Le biais du DAF ne porte que sur la billetterie. Les autres erreurs possibles (salaires, transferts) ne sont pas
  modélisées.
- Brugge minoritaire : le président est toujours démis en 2030 (confiance de l'actionnaire). C'est une question de
  gouvernance, sans rapport avec la licence, et elle est inchangée.
- Aucun test sur un vrai téléphone.
