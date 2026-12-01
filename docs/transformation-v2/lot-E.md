# Lot E · Sport, académie, supporters et presse dans les lieux (0.81.0)

Vérifié dans un navigateur (Chromium) et par le moteur ; **rien n'a été testé sur un vrai téléphone**. Aucune
nouvelle image (choix de Simon du 1/12) : les quatre lieux sont dessinés en code, chacun avec son propre décor
(pas de gabarit de cartes commun).

## Ce qui change pour le joueur

- **Centre d'entraînement** (Sport > Effectif, en haut) : la pelouse vue d'en haut. Quand l'entraîneur est au centre
  d'après son planning, la séance du moment s'y tient : gardiens aux arrêts, défenseurs en rondo, milieux en
  conservation, attaquants à la finition. Chaque joueur disponible est à l'exercice, aux couleurs du club ; un point
  rouge signale un moral bas. Les blessés sont à l'infirmerie (jours d'absence), les suspendus à part. Le soir, un
  jour de repos ou en déplacement, le terrain est vide et dit pourquoi (« l'entraîneur est rentré chez lui »).
  Toucher un joueur ouvre sa fiche ; un joueur qui attend une réponse du président porte un « ! » et vient lui parler
  (même conversation que depuis le campus). Le président ne dirige pas la séance.
- **Académie** (Sport > Effectif, avant la formation) : le tableau en liège du recruteur jeunes, une fiche épinglée
  par jeune de 19 ans ou moins sous contrat, rangés par âge : poste, niveau estimé par le staff comparé au onze
  habituel, minutes avec l'équipe première, « meilleur espoir selon le recruteur ». **Jamais le potentiel**, que le
  président ne connaît pas. Une approche étrangère en cours s'affiche sur la fiche du jeune concerné, avec les deux
  réponses (proposer le contrat, le laisser partir) ; elle n'est plus répétée dans la carte Formation.
- **Local des supporters** (Stade > Supporters et presse, en haut) : une bâche par organisation sous la poutre, aux
  couleurs du club (plus sombre pour les ultras, plus claire pour les familles), avec ses membres, sa confiance et
  son sens (▲ ▼ =, somme des faits retenus sur 60 jours). Sous chaque bâche, son responsable (nouveau responsable
  signalé après une assemblée), ce que l'organisation a retenu en dernier, ses revendications, des tensions internes
  fortes. Les relations marquées entre organisations (coopération, rivalité, défiance) sont dites en tête. Toucher une
  bâche mène à la fiche de l'organisation, où se trouvent les gestes existants (rencontrer, consulter, financer,
  refuser, arbitrer). Une rencontre se voit aussitôt sur la bâche.
- **Salle de presse** (même section) : le mur des partenaires (le club et ses partenaires sous contrat dont le nom
  est connu), la table de conférence, un micro par média qui attend une réponse. La question s'affiche avec ses
  réponses et leurs effets ; sans question, la dernière réponse donnée. « Convoquer la presse » propose les quatre
  sujets d'interview libre (une toutes les trois semaines, un créneau de l'agenda). La revue de presse devient des
  coupures de journaux. Le climat médiatique (jauge médias) est affiché sur la scène. Cette scène remplace la carte
  Presse dans l'interface par lieux (la carte reste dans l'interface classique).

## Ce qui vient du moteur

`packages/engine/src/grounds.ts` : `trainingView`, `academyView`, `pressRoomView`, `supportersLocalView`. Elles
lisent le planning des responsables (`presenceOf`), l'état des joueurs (blessure, suspension, moral, minutes des cinq
derniers matchs), le niveau estimé par le staff (`perceivedAbility`), les approches étrangères, les interviews et la
revue de presse, les organisations de supporters (mémoire, confiance, responsables, relations). Aucun nouvel effet :
chaque geste appelle une action existante.

## Preuves

- Moteur : 395 tests verts, dont 7 nouveaux (`test/grounds.test.ts`) : chaque joueur est au groupe, à l'infirmerie ou
  suspendu selon son état ; pas de séance le soir ; l'académie ne montre que les jeunes du club et aucun potentiel ;
  une approche en attente apparaît sur le bon jeune ; une interview demandée a ses réponses puis devient la dernière
  réponse ; une rencontre laisse une trace et le sens de la confiance suit la mémoire ; les organisations évoluent
  en 40 jours.
- Parcours `apps/web/e2e/tr-lieux.cjs` aux 7 largeurs (320 à 1 440 px) : séance et nombre de joueurs à l'exercice
  égal au groupe disponible, infirmerie, toucher un joueur ouvre sa fiche (ou la conversation s'il attend) ; tableau
  de l'académie sans potentiel ; une bâche par organisation, la rencontre se voit sur la bâche, la bâche mène à la
  fiche ; salle de presse : répondre ou donner une interview ajoute une coupure et bloque la suivante trois semaines ;
  pas de défilement horizontal ; aucune erreur JavaScript. Ajouté à la CI (320 et 1 280 px).
- Parcours existants verts après le lot : recette, p5-tranche, rc-lotA, rc-parcours, tr-bureau, tr-stade, tr-campus,
  tr-journee, tr-jeune, tr-images. tr-lieux a échoué une fois à 320 px (délai dépassé au premier lancement), puis est
  passé vert trois fois de suite à cette largeur.
- Captures : `captures-lotE/`.

## Limites connues

- La démo utilisée par le parcours n'a pas d'interview en attente ni de jeune approché : ces deux cas sont prouvés
  par les tests du moteur, pas par une capture.
- Au début d'une partie, aucune organisation n'a encore rien retenu : les bâches disent « rien de marquant » et la
  confiance est stable. Elles se remplissent au fil des faits.
- Les pastilles de joueurs sur la pelouse sont petites sur un téléphone (environ 16 px, zone de toucher d'environ 23 px) ; les joueurs qui attendent
  une réponse ont aussi un grand bouton à côté du terrain, et l'effectif complet reste en dessous.
- Les lieux sont dessinés en code, les mêmes pour tous les clubs (couleurs, partenaires et gens changent).
