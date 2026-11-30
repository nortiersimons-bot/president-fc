# Reprise 0.67 · Lot 1 · Scénarios de départ (0.68.0)

## Ce qui est livré

- **Huit archétypes** (`packages/engine/src/startScenarios.ts`), chacun avec un rôle, un financement et ce qui le
  rend dur. Choix de Simon : la difficulté vient du scénario seul (aucun curseur), le rôle découle du scénario.
- **Clubs proposés** : déduits des données réelles du jeu (comptes publiés, valeur de l'effectif, réputation,
  classement des licences jeunes, actionnariat). Un « petit » club doit l'être par son effectif et par son nom ;
  un « grand » aussi. Exemples sur la graine 1 : formateur → OHL, Westerlo, Cercle, Malines ; riche sous pression →
  Club Brugge, Genk ; reconstruction → Lommel, Dender, Beerschot, Westerlo, Standard, Seraing.
- **Rôles** : président nommé (grâce jusqu'à la fin de la 2e saison complète), propriétaire majoritaire (jamais
  renvoyé), associé à 51 % (augmentations de capital à négocier), actionnaire minoritaire à 25 % (le majoritaire
  peut lui retirer la présidence après la grâce).
- **Exigence sans multiplicateur** : l'actionnaire d'un club historique, d'un club endetté ambitieux ou d'un favori
  fixe un objectif au-dessus de ce que vaut l'effectif (`BoardState.ambition`). Un favori doit gagner le titre.
- **Aperçu de ce qui sera dur** (`difficultyPreview`) : attentes, trésorerie de la saison, ventes, dette, licence,
  salaires, argent mobilisable, pouvoir. Tout vient de l'état du club au départ ; aucun événement n'est dévoilé.
  En début de partie, la trésorerie part du dernier exercice publié (avant ventes de joueurs).
- **Écran** : l'étape 2 de la nouvelle partie devient « Scénario » (8 archétypes et une partie libre), l'étape Club
  ne montre que les clubs du scénario, le récapitulatif montre l'aperçu. Le sélecteur « Moyens » a disparu.

## Banc : 8 scénarios × 10 graines × 3 saisons

`node --experimental-strip-types --no-warnings packages/engine/scripts/banc-scenarios.ts 10 3`. Même président
automatique partout : il suit le responsable du dossier, prend l'option la plus sobre aux dilemmes et imprévus,
accepte les propositions du staff, et **n'injecte jamais sa propre fortune** (limite du banc pour les propriétaires).

| Scénario | En place à 12 / 24 / 36 mois | Trésorerie à 36 mois | Fonds propres à 36 mois | Écart à l'objectif (36 mois) | Jours de dettes échues | Fins de partie |
|---|---|---|---|---|---|---|
| Club historique en déclin | 10 / 8 / 5 | 1,8 M€ | 3,6 M€ | +0,5 | 40 | 4 renvois, 1 relégation |
| Petit club formateur | 10 / 10 / 6 | 7,9 M€ | 11,6 M€ | +0,4 | 65 | 4 renvois |
| Club ambitieux endetté | 10 / 9 / 7 | 30,4 M€ | 42,6 M€ | +1,8 | 37 | 2 renvois, 1 licence refusée |
| Club stable à faire grandir | 10 / 10 / 10 | 35,2 M€ | 43,1 M€ | −0,9 | 0 | aucune |
| Club riche sous pression | 10 / 9 / 4 | 34,5 M€ | 191 M€ | +3,4 | 1 | 6 renvois (résultats) |
| Club à reconstruire | 8 / 5 / 2 | 1,4 M€ | −4,6 M€ | +2,4 | 106 | 7 cessions forcées, 1 relégation |
| Consortium familial | 10 / 10 / 9 | 8,6 M€ | 11,0 M€ | +0,3 | 43 | 1 cession forcée |
| Investisseur minoritaire | 10 / 10 / 8 | 41,7 M€ | 109 M€ | −0,2 | 4 | 2 retraits de la présidence |

Écart à l'objectif : place finale moins place exigée (positif = en dessous de l'objectif).

**Lecture.** Les scénarios restent nettement différents à 12, 24 et 36 mois, et pour des raisons différentes :
- la reconstruction tombe sur l'argent ;
- le riche sous pression tombe sur les résultats, avec une trésorerie saine ;
- le formateur vit en tension de trésorerie mais tient ;
- le club stable ne connaît aucune crise.

Le volume de décisions reste entre 4,1 et 5,1 par mois au niveau « seuils ».

**Limites honnêtes.**
- La reconstruction (2/10 à 36 mois) est trop dure pour ce banc, parce que le président automatique ne met jamais
  sa fortune dans le club alors que sa fortune nette progresse. Un humain le ferait. Le banc de l'étape 4 aura un
  propriétaire qui recapitalise.
- Le club riche finit en moyenne 3,4 places sous l'objectif « gagner le titre ». C'est voulu, mais le seuil sera à
  revoir après le test de Simon.
- Ce banc mesure la tenue des scénarios, pas le plaisir de jeu.
