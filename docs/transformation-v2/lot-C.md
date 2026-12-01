# Lot C · Bureau présidentiel et salle du conseil (0.79.0)

Choix de Simon (1/12) : « Bureau présidentiel d'abord » ; images : « avancer avec les images actuelles » (pas de
nouvelle génération). Vérifié dans un navigateur (Chromium) et par le moteur ; **rien n'a été testé sur un vrai
téléphone**.

## Ce qui change pour le joueur

- **On arrive dans le bureau.** L'écran d'accueil montre le bureau du président peint (matin, journée, soir), en
  paysage sur ordinateur et tablette, en portrait sur téléphone. Le campus n'est plus l'écran d'arrivée : on y va par
  la fenêtre du bureau, ou par l'onglet « Campus » juste au-dessus.
- **La pile de dossiers** posée sur le bureau a la hauteur des décisions qui vous attendent vraiment (dossiers,
  propositions du staff, dilemmes, réunion de direction, demandes de rendez-vous) : rien, 1 ou 2, 3 à 5, 6 et plus.
  La toucher amène à la liste « Sur votre bureau ».
- **Le visiteur à la porte** est une personne présente au club à ce moment (planning du lot B) qui attend votre
  réponse sur un dossier ouvert, ou le directeur général quand la réunion de direction est convoquée. Personne ne
  vient pour la forme : sans sujet, la porte reste fermée. Un même dossier n'amène qu'une personne ; les autres sont
  listées (« Attendent aussi »). Le soir, tout le monde est rentré. Il se tient derrière les fauteuils, à la porte ;
  le toucher ouvre la conversation (ou l'ordre du jour pour le DG).
- **Le briefing du jour**, à côté de la scène : l'identité de la journée, les rendez-vous du jour, les échéances à
  trois jours (rouge la veille et le jour même), les promesses en cours, et les points du briefing de la semaine qui
  demandent de l'attention. Chaque ligne qui a une suite y mène (dossier, classement, finances…).
- **L'écran mural** annonce le prochain match réel (« Demain · Contre La Louvière ») ; il ouvre le calendrier.
- **La salle du conseil** (par la porte du bureau, le lien « Salle du conseil » ou la réunion dans la pile) : autour
  de la table, vous en bout, le directeur général en face (il tient le procès-verbal), et chaque personne qui a un
  avis sur l'ordre du jour. Pour le sujet choisi, chacun montre l'option qu'il défend, en couleur et en toutes
  lettres ; les sujets où les avis divergent sont marqués « désaccord ». Les notes d'étude sont posées sur la table.
  Trancher, déléguer, reporter ou demander une étude se fait comme avant, juste en dessous. Les engagements pris en
  séance (objectif relevé, ultimatum) s'affichent sous la table.
- **Bandeau de la journée** sur toute la largeur : le vide à droite du bandeau à 1 440 px (P2-3 du lot A) disparaît.

## Ce qui vient du moteur

`packages/engine/src/office.ts` : `officeView` (pile, visiteur, autres personnes qui attendent, briefing, écran)
et `boardroomScene` (sièges, avis par sujet, désaccords, notes, engagements). L'interface ne calcule rien.

## Preuves

- Moteur : 384 tests verts, dont 7 nouveaux (`test/office.test.ts`) : hauteur de la pile, visiteur présent avec un
  dossier et un seul par dossier, personne le soir, porte fermée sans sujet, briefing (journée d'abord, échéance du
  jour en rouge), écran = vrai prochain match, DG qui vient annoncer la réunion, sièges et avis de la salle du
  conseil, désaccord repéré, engagement pris en séance.
- Parcours `apps/web/e2e/tr-bureau.cjs`, vert aux 7 largeurs (320, 360, 390, 430, 768, 1 024, 1 440 px), 23
  vérifications chacune : bureau illustré au bon format, pas de défilement horizontal, scène dans la largeur, pile
  de la bonne hauteur, cibles d'au moins 44 px, visiteur reçu (conversation), briefing, fenêtre → campus, onglet →
  bureau, réunion convoquée → salle du conseil avec 6 personnes, avis affichés, sujet tranché, aucune erreur
  JavaScript. Ajouté à la CI (320 et 1 280 px).
- Anciens parcours verts après le changement d'accueil : tr-campus (320, 1 280), tr-jeune (390), tr-journee (360,
  1 280), tr-images (360, 1 280), recette (302 vérifications), p5-tranche, rc-lotA, rc-parcours (390, 360).
- Captures : `captures-lotC/` (bureau à 320, 768, 1 440 ; visiteur ; salle du conseil à 390 et 1 280).

## Limites connues

- Les silhouettes des cadres (DG, DS, DAF, directeur commercial, recrutement) reprennent les trois silhouettes en
  costume livrées pour le président ; l'entraîneur a la sienne, les joueurs les deux en tenue. Pas de nouvelle image
  (choix de Simon).
- La salle du conseil est dessinée en code (table et sièges), sans illustration peinte.
- Le visiteur est placé à la porte sur les deux cadrages du bureau ; les fauteuils du premier plan sont redessinés
  devant lui. Une image du bureau avec un autre cadrage demanderait de relever de nouveaux emplacements.
- Le format portrait du bureau n'existe qu'en journée : le matin on prend la journée, le soir la journée assombrie.
