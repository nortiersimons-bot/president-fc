# Lot 6 · Cohérence (moteur 0.73.0)

## Saison de grâce exacte

- La première saison complète est celle qui commence au premier 1er juillet passé en fonction. Une nouvelle partie
  commence le 1er juillet : elle compte. Un président arrivé en novembre n'est pas jugé sur la saison entamée.
- Le président est jugé à la fin de sa deuxième saison complète. Avant cela, la confiance ne descend pas sous le
  seuil de renvoi, sauf relégation ou licence perdue (règle inchangée).
- Un rachat qui confirme le président relance la grâce à partir de la date du rachat. Le message le dit avec la
  saison exacte.
- Une sauvegarde d'avant la grâce reçoit au chargement la première saison de sa carrière (saison en cours moins
  le nombre de saisons jouées). Aucune perte.

## Un seul sujet « trésorerie »

Le trou de la saison, le découvert à trois mois et le gel décidé par le DAF partagent une même clé de dossier. Un
seul est ouvert à la fois, avec un seul délai avant le suivant. Leurs titres commencent tous par « Trésorerie : ».
Conséquence assumée : un DAF ne gèle pas de lui-même le recrutement dans les semaines qui suivent un dossier de
trésorerie déjà présenté.

## Titres de décision lisibles

« Vous retenez : geler le recrutement » ou « Marc Dupont retient : DS et entraîneur ensemble ». Le titre du
dossier passe dans le détail, affiché en italique sous la décision dans le journal.

## Journal

- Chaque entrée a une nature dérivée de ce qu'elle porte (jamais saisie à la main) : fait, hypothèse
  (estimation, projection), rumeur, décision, action autonome (initiative d'une personne), conséquence (fait relié
  à une cause). Le journal l'affiche sur chaque ligne.
- Liens ajoutés quand ils existent vraiment :
  - la situation qui ouvre un dossier se rattache aux faits récents (180 jours) sur les mêmes personnes ;
  - une initiative ou un geste sans cause déclarée, pareil ;
  - le départ d'un joueur ou d'un entraîneur ailleurs se rattache au rachat de ce club ou à sa réaction budgétaire
    de l'année.
  Les noms de clubs et les fonctions ne suffisent pas à relier deux faits : seules les personnes nommées comptent.
- **Mesure, sans arrondi favorable** (4 clubs, de juillet à février) :
  - faits du club, hors points de départ : 85 à 91 % reliés. Les points de départ sont les nouvelles des autres
    clubs, les situations qui ouvrent un dossier et les assemblées annuelles ;
  - en comptant les situations : 71 à 79 % ;
  - journal entier, nouvelles des autres clubs comprises : 53 à 58 %.
  L'objectif de 80 % est tenu sur les faits du club, pas sur le journal entier. Les transferts entre autres clubs
  restent sans cause tant que le marché ne journalise pas la raison de chaque vente.
- Le démonstrateur 90 jours est devenu un test (`test/coherence.test.ts`) : toutes les décisions sont reliées, les
  titres sont lisibles, il y a des initiatives, au moins trois sujets, et 80 % des faits du club sont reliés.

## Désaveu

- Les dossiers tranchés par le staff étaient déjà désavouables pendant 7 jours.
- Nouveau : les actes conclus seuls dans un mandat (prolongations du staff et des joueurs, ventes, partenariats) le sont aussi. Ils
  apparaissent dans « Pendant ce temps ». L'acte reste conclu, car un contrat signé ne se défait pas. Le
  responsable perd 8 points de relation, et le mandat repasse en « il propose, vous validez ».

## Accessibilité

- Toutes les fenêtres du jeu (25 feuilles) :
  - Échap ferme la feuille du dessus ;
  - le focus entre dans la feuille à l'ouverture et revient à l'élément d'origine à la fermeture ;
  - Tab reste dans la feuille ;
  - une feuille sans rôle reçoit `role="dialog"` et `aria-modal`.
- Libellés accessibles sur « Pourquoi ? » et « Désavouer ».
- Le mouvement réduit était déjà respecté partout (règle globale).
- Vérifié par `rc-parcours.cjs`, étape 3 sexies : ouverture au clavier, Échap, retour du focus.
- Pas revu dans ce lot : tablette et desktop.

## Sauvegardes

Testé dans `test/coherence.test.ts` :
- une partie exportée puis réimportée continue exactement comme l'originale : même date, même trésorerie, même
  journal, mêmes résultats ;
- une sauvegarde sans les modules récents (association, campus, maillots, gazette, rivaux, modèles de clubs,
  grâce) se charge et continue.

Le format du fichier (compression, somme de contrôle) est testé côté web (`saveCodec.test.ts`).
