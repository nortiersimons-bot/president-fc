# Lot B · Boucle quotidienne (0.78.0)

Choix de Simon (1/12) : avancer jour par jour, chaque jour en trois moments (matin, après-midi, soir), présence par
moment, un rendez-vous occupe un moment. Vérifié dans un navigateur (Chromium) et par le moteur ; **rien n'a été
testé sur un vrai téléphone**.

## Ce qui change pour le joueur

- **La journée a une identité**, tirée du calendrier réel : jour de match à domicile, déplacement, veille de match,
  lendemain de match, rendez-vous du jour, échéance, week-end sans match, ou « journée calme » assumée. Rien n'est
  ajouté pour remplir.
- **Trois moments** : un bandeau « Aujourd'hui » montre matin, après-midi et soir, ce qui occupe chacun (match,
  rendez-vous) et combien de responsables sont au club. « Passer à l'après-midi », « Passer à la soirée », puis
  « Terminer la journée » (le monde avance d'un jour, on reprend au matin). Les boutons Jour, Semaine et
  « Jusqu'au match » restent pour aller vite.
- **Présence selon le planning** : l'entraîneur au centre en semaine (décrassage le lendemain d'un match, repos
  l'après-midi), parti avec le directeur sportif les jours de déplacement ; le DAF aux bureaux en semaine ; le DG
  parfois en réunion à la Pro League ; le directeur commercial chez un partenaire deux après-midi par semaine ; le
  responsable du recrutement à un match de jeunes le mercredi ; tout le monde rentré le soir, sauf les soirs de match
  à domicile (au stade). Le campus ne montre que les présents ; la liste dit où sont les autres.
- **Rencontres sans bonus automatique** : le +3 de relation à chaque entretien est supprimé. Écouter quelqu'un qui
  avait quelque chose à dire améliore son humeur (et la relation de 1 au plus si l'on ne s'est pas vus depuis une
  semaine) ; un entretien sans sujet ne change pas la relation ; un deuxième entretien rapproché sans sujet l'agace.
  Un entretien occupe le moment en cours.
- **On ne reçoit pas un absent** : on lui propose un rendez-vous au prochain moment où il sera au club ; le
  rendez-vous a lieu à ce moment et entre au journal.
- **Humeur, relation, confiance** sont trois chiffres distincts dans la conversation. L'humeur est le moral du
  moment, la relation est durable, la confiance mesure le crédit accordé à votre parole.
- **Promesses** : sur un dossier ouvert, on peut promettre une décision rapide (5 jours au plus, jamais après
  l'échéance). Tenue (dossier tranché ou délégué à temps) : confiance +6, relation +2. Rompue (échéance passée ou
  dossier laissé expirer) : confiance −12, relation −4, humeur −5. La personne s'en souvient dans la conversation.

## Preuves

- Moteur : 377 tests verts, dont 8 nouveaux (`test/daily.test.ts`) : trois moments puis le lendemain au matin,
  identité des jours sur 40 jours (match, veille, lendemain, calme), présence (séance, déplacement, soir, dimanche),
  absent → rendez-vous tenu le lendemain, entretien sans sujet sans effet sur la relation, deuxième entretien qui
  agace, écoute d'une personne qui attend, promesse tenue, promesse rompue.
- Banc `scripts/rythme-quotidien.ts`, 90 jours, 6 clubs (Westerlo, Genk, OHL, Standard, Dender, Bruges) : aucun
  jour sans identité ; 2,5 à 4,3 occasions d'interaction par semaine en moyenne ; 2 dossiers au plus par semaine ;
  0 à 2 semaines sans occasion (septembre, après le mercato). Sur 90 jours : environ 48 journées calmes, 10 à 14 de
  week-end sans match, 9 veilles, 9 lendemains, 8 à 9 jours de match.
- Navigateur : `tr-journee.cjs` (nouveau), `tr-campus.cjs` et `tr-jeune.cjs` verts à 320, 360, 390, 430, 768, 1024
  et 1440 px ; `tr-images.cjs` vert à 360 et 1280 ; recette, tranche, reconstruction lot A et parcours téléphone
  verts. `rc-parcours.cjs` a échoué une fois sur trois (gazette sans article : partie nouvelle tirée au hasard, peu
  d'événements la première semaine), vert les deux fois suivantes : instabilité du test, pas une régression.
- CI : `tr-journee` ajouté au socle (360 et 1280 px).

## Limites

- Les plannings sont des règles de métier fixes (avec quelques déplacements tirés de façon stable). Ils ne viennent
  pas encore d'un agenda propre à chaque personne ni des événements du moteur (blessure, crise) : prévu avec les
  lieux (lots C à E).
- Les joueurs qui attendent une réponse sont au centre le matin et l'après-midi, rentrés le soir.
- La confiance ne bouge aujourd'hui qu'avec les promesses ; elle n'influence pas encore les réactions des
  responsables.
