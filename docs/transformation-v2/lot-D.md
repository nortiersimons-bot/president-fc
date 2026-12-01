# Lot D · Stade et jour de match (0.80.0)

Vérifié dans un navigateur (Chromium) et par le moteur ; **rien n'a été testé sur un vrai téléphone**. Aucune
nouvelle image (choix de Simon du 1/12) : le stade vu de l'intérieur est dessiné en code, l'extérieur reprend les
illustrations déjà livrées.

## Ce qui change pour le joueur

- **Avant le match** : dans les trois jours qui précèdent un match pas encore joué, le bandeau de la journée
  propose « Avant le match · demain, contre La Louvière » avec les rendez-vous qui relèvent du président : passer au
  vestiaire (moral des joueurs), rencontrer un club de supporters, recevoir des partenaires en loge. Ce sont les
  rendez-vous de l'agenda existants (1 créneau, effets inchangés) ; ils se désactivent avec leur raison (déjà fait
  cette semaine, agenda plein). Rien n'est proposé une fois le match joué.
- **L'affiche d'un match à domicile** montre le stade : tribune opposée en face, virage à gauche, parcage visiteurs
  à droite, premiers rangs de la tribune principale. Chaque tribune est remplie d'après l'affluence réelle du match
  (couleurs du club, celles de l'adversaire dans le parcage), avec son pourcentage. Les panneaux autour de la pelouse
  portent les partenaires sous contrat dont le nom est connu ; sans nom connu, pas de panneau. Les fumigènes
  n'apparaissent que si un incident a été noté ce jour-là au journal. Un chantier du stade en cours affiche les places
  fermées.
- **Pendant le match** : le direct reste fait des seuls événements du moteur. À la mi-temps d'un match à domicile, le
  président, en tribune présidentielle, peut recevoir les partenaires en loge (rendez-vous de l'agenda, sponsors +2).
  Il ne touche ni au onze ni à la tactique.
- **Après le match** : le rapport a une section « Dans les tribunes » (le stade du match, l'ambiance) et liste les
  incidents notés ce jour-là, tels qu'au journal.
- **Le lieu Stade** montre le stade du dernier match à domicile et son extérieur peint selon son état (niveau, usure,
  chantier), au-dessus des chiffres existants (affluence, abonnés, prix, tribune par tribune).
- **Répartition par tribune corrigée** : la tribune principale ne se remplissait plus avant l'opposée ; à 55 %, la
  tribune d'en face restait vide. Désormais les deux tribunes latérales se partagent le public (la principale un peu
  plus remplie), et chaque spectateur a une place même quand le stade est plein (avant, une partie du public pouvait
  disparaître du décompte quand le virage était plafonné).

## Ce qui vient du moteur

`packages/engine/src/stadiumScene.ts` : `stadiumScene(c, fixtureId?)` (match montré, tribunes, ambiance, panneaux,
nom commercial, chantier, incidents, état du bâtiment). `stadiumSectors` accepte un match précis.

## Preuves

- Moteur : 388 tests verts, dont 4 nouveaux (`test/stadiumScene.test.ts`) : pas d'affluence avant le premier match
  à domicile, tribunes qui additionnées font l'affluence réelle sans dépasser leur capacité, panneaux = partenaires
  connus sous contrat, incidents = ceux du jour, stade plein ou presque sans spectateur perdu.
- Parcours `apps/web/e2e/tr-stade.cjs`, vert aux 7 largeurs (320 à 1 440 px), 14 vérifications chacune : la veille,
  « Avant le match » et le vestiaire qui se désactive une fois fait ; l'affiche montre le stade, son remplissage est
  celui du match et la somme des tribunes égale l'affluence affichée ; à la mi-temps, partenaires reçus en loge ; le
  rapport montre les tribunes ; le lieu Stade montre le stade et son extérieur ; pas de défilement horizontal ; aucune
  erreur JavaScript. Ajouté à la CI (360 et 1 280 px).
- Parcours existants verts : recette (302), p5-tranche, rc-lotA, rc-parcours, tr-bureau, tr-campus, tr-journee.
- Captures : `captures-lotD/`.

## Limites connues

- Le match est calculé au début de sa journée (comme avant) : le matin d'un jour de match, il est déjà joué. Les
  gestes d'avant-match se font donc la veille ou avant ; c'est ce que le bandeau propose.
- Pas de rencontre avec des élus ou des journalistes propre au jour de match : les demandes de rendez-vous de
  l'agenda (bourgmestre, presse, police…) restent celles du moteur, sur leurs propres dates.
- L'intérieur du stade est un dessin en code, le même pour tous les clubs (seuls la capacité, les couleurs, les
  partenaires et le remplissage changent).
