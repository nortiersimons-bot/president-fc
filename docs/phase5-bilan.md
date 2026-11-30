# Phase 5 · Bilan de la tranche verticale, limites et feuille de route

État au 30/11/2026. Tout est sur `main`, derrière l'option **Menu › Affichage › Interface › Nouvelle**, qui est désactivée
par défaut. L'adresse `?ui=b` l'active aussi. L'interface actuelle n'a pas changé : la recette complète passe.

## Les 11 étapes de la porte n° 1

| # | Étape | Où | Ce qui est réel (moteur) |
|---|---|---|---|
| 1 | Démarrer ou charger une partie | écran d'accueil, import | sauvegardes existantes, aucune migration nécessaire (champs facultatifs) |
| 2 | Centre de commandement | `p5/CommandCenter.tsx` | signaux calculés (classement, trésorerie, vestiaire, supporters, partenaires, gouvernance) |
| 3 | Événements | bureau du centre | propositions, dilemmes, demandes de rendez-vous, réunion de direction |
| 4 | Dossier de recrutement à plusieurs candidats, avec la recommandation du staff | `recruitment.ts`, `p5/RecruitDossier.tsx` | liste du DS (jusqu'à 3 profils), avis de l'entraîneur selon sa personnalité, niveau perçu avec marge d'erreur, rapport approfondi (1 créneau) |
| 5 | Arbitrage avec le DS, qui touche son mandat | `arbitrate()` | désavouer le DS ou l'entraîneur baisse sa relation et s'inscrit dans sa mémoire ; « confier au DS » élargit son mandat d'achat |
| 6 | Négociation | table existante à deux tables | ouverte depuis le dossier, au prix d'1 créneau d'agenda ; un club concurrent peut conclure à l'échéance (10 jours) |
| 7 | Jour de match visuel | `p5/Matchday.tsx` | affiche avec les enjeux calculés hors de ce match ; direct accéléré sur les vrais événements du moteur (tirs à la minute, pression par tranche de 5 minutes, sans changer le tirage) |
| 8 | Conséquences | rapport du match | recette du grand livre, affluence, classement avant et après, meilleur joueur, infirmerie, discipline, réactions de l'entourage selon leur confiance |
| 9 | Réunion de direction | `boardroom.ts`, `p5/Boardroom.tsx` | 1er lundi du mois, ordre du jour tiré de l'état du club (8 sujets possibles), positions chiffrées, trancher / déléguer / reporter, engagements vérifiables |
| 10 | Semaines simulées | avance par jour, semaine ou jusqu'au match | recrues suivies, bilan à six mois, réunion tenue par le DG en cas d'absence |
| 11 | Sauvegarde et reprise | sauvegarde automatique | rechargement : même date, mêmes personnages, même mémoire |

Vérifications :
- `packages/engine/test/` : 251 tests, dont `agents`, `recruitment`, `boardroom` et `matchDetail` pour la phase 5 ;
- `apps/web/e2e/recette.cjs` : interface actuelle, toutes les vérifications passent ;
- `apps/web/e2e/p5-tranche.cjs` : parcours des 11 étapes dans le navigateur ;
- `apps/web/e2e/p5-captures.cjs` : captures sans débordement horizontal, de 320 à 1440 px de large, en clair et en sombre.

## Personnages reliés aux décisions

Le noyau compte 6 à 8 personnages : DS, entraîneur, DAF, actionnaire (en mode président), star, cadre et jeune. Les
décisions suivantes les font réagir :
- l'arbitrage du dossier de recrutement ;
- le bilan d'une recrue à six mois ;
- les points de la réunion de direction ;
- le budget adopté ;
- une vente acceptée, ou une grosse offre refusée ;
- les réactions d'après-match ;
- les dilemmes qui touchent un joueur du noyau, ou qui coûtent de l'argent.

Deux désaveux sur le même sujet en 60 jours créent un front commun.

## Limites connues (honnêtes)

- **Pas d'auto-certification** : la tranche n'a été jouée que par des scripts. Elle doit être jouée par Simon sur son
  téléphone avant d'être déclarée bonne.
- **Réunion de direction** :
  - les effets sont volontairement modestes (relations, budget, objectif, prolongation, prix des places) ;
  - « demander une étude » est faite depuis le lot C (voir « Stabilisation » plus bas) ;
  - un club en bonne santé peut ne pas avoir de réunion certains mois, faute de sujet.
- **Dossier de recrutement** :
  - le DS ne propose que les profils qui rentrent dans le budget, donc parfois un ou deux seulement ;
  - l'avis de l'entraîneur est une règle de jeu (niveau, âge, rôle, patience), pas un modèle tactique ;
  - le club concurrent est tiré au sort parmi ceux qui ont le même besoin et les moyens.
- **Jour de match** :
  - les tirs et la pression ne sont enregistrés que pour les matchs joués après la mise à jour ;
  - les anciens matchs gardent le rapport simple ;
  - la tribune de l'interface actuelle n'utilise les vrais tirs que lorsqu'ils existent.
- **Autres lieux** : repensés le 30/11 au soir (voir plus bas). Chaque lieu garde en dessous l'écran détaillé
  existant, pour ne rien perdre.
- **Avatars** : silhouettes sans visage, conformément au choix du 29/11. Aucun portrait.
- **Seuil de difficulté** : l'absence répétée aux réunions touche la relation avec le DG. Elle ne touche pas la
  confiance de l'actionnaire, pour ne pas rendre la partie trop dure à qui avance vite. Ce réglage est à valider en jeu.

## Lieux repensés (30/11, soir)

| Lieu | Ce qui change | Moteur | Interface |
|---|---|---|---|
| Sport | effectif en cartes par ligne : rôle réel (minutes des 5 derniers matchs), niveau perçu, moral, contrat, alertes du vestiaire, niveau de chaque ligne ; bascule « Cartes / Tableau » | lecture | `p5/SportSquad.tsx` |
| Mercato | dossier de vente sur le modèle du recrutement : offre décomposée (paiement en deux fois, part reversée au recrutement, salaire économisé), effectif après la vente, quatre voix (DS, entraîneur, DAF, joueur), entretien avec le joueur (1 créneau : son envie devient certaine), « confier au DS » ; retenir un joueur qui veut partir pèse sur son moral | `saleDossier.ts` | `p5/SaleDossier.tsx` |
| Finances | bureau du DAF : prévision de trésorerie sur six mois (rythme des 90 derniers jours + échéances connues), seuil de la banque, note du mois, leviers mensuels (ligne de crédit, gel du recrutement, mise en vente, rallonge, remboursement anticipé, prix des places) | `dafDesk.ts` | `p5/FinanceDesk.tsx` |
| Stade et vie du club | tribunes du dernier match (abonnés, billets, places vides), affluences et recettes des matchs à domicile, supporters refoulés, humeur des groupes, deux rendez-vous du président (1 créneau) | `stadiumLife.ts` (lecture) | `p5/StadiumLife.tsx` |
| Propriété | bilan du propriétaire : patrimoine net et composition, part de la fortune engagée dans le club (actions, prêts, garanties), actionnaires et niveau de contrôle, argent versé au club et reçu | lecture | `p5/OwnerDesk.tsx` |
| Monde | course au classement : points cumulés du club, du leader, de la place de l'objectif, des voisins ; écarts avec l'objectif et la relégation ; prochaine journée des rivaux | `race.ts` (lecture) | `p5/RaceView.tsx` |

Vérifications : 264 tests du moteur, recette de l'interface actuelle, parcours `p5-tranche.cjs`, captures sans
débordement de 320 à 1440 px en clair et en sombre (`SCREENS=effectif,vente,finances,stade,gouvernance,classements`).
Démo du dossier de vente : `e2e/demo/bel-vente.json` (généré par `e2e/demo-vente.ts`).

Limites (au 30/11, 18 h) : la prévision du DAF ne connaissait pas la saisonnalité, corrigé au lot B ; l'envie du joueur est une
règle de jeu (club acheteur, temps de jeu, moral, salaire), pas un modèle psychologique ; la course au classement ne
trace pas les formats à phases (play-offs, Apertura/Clausura) au-delà du classement annuel.

## Stabilisation (audit final du 30/11, lots A à D)

Mission : stabiliser, pas ajouter. Matrice des écarts avant/après : `docs/phase5-matrice.md`.

### Commits

| Commit | Lot | Contenu |
|---|---|---|
| `dfdbb1a` | A | parcours navigateur dans la CI (`.github/workflows/e2e.yml`) : socle à chaque push et pull request, matrice complète la nuit ; artefacts gardés 14 jours ; négociation testée aux paliers et aux montants par défaut |
| `8422f9d` | B | prévision du DAF au calendrier de la partie ; bilan du propriétaire (`ownerView.ts`) ; courbe Monde par date réelle ; niveaux affichés comme estimations ; pays « en test » ; deux débordements à 320 px corrigés |
| `6e8a404` | C, D | réunion de direction enrichie, affiche de match, réglage stratège ; captures classic sur les mêmes écrans, liste `captures.csv` ; serveur de prévisualisation libéré entre deux scripts |

### Règles ajoutées (lot C)

| Élément | Règle du moteur | Effet qui dure | Test |
|---|---|---|---|
| Demander une étude | sujets chiffrables seulement (budget, trésorerie, objectif, contrat, partenaire, investisseur) ; coût de 3 000 à 12 000 € du modèle selon le sujet (estimations du jeu, à l'échelle du pays), inscrit au grand livre ; le sujet revient à la réunion suivante avec une note calculée ce jour-là et une recommandation ; une seule étude par sujet ; pas d'étude si l'actionnaire décide avant la note | trancher selon la note réduit la vexation des opposants (−1 au lieu de −3) ; sans président, le DG suit la note | `boardroomPlus.test.ts` |
| Sujets extérieurs | partenaire hors paris dont le contrat finit dans 150 jours ; commune quand la relation tombe sous 45 ; offre d'investisseur en attente de l'avis du président | prolongation d'un an du contrat ; relation avec la commune (rendez-vous, action locale payée, silence) ; avis transmis à l'actionnaire | idem |
| Suivi des décisions | à chaque décision, le chiffre du sujet est relevé (trésorerie, entente, classement, relation, image, confiance du jeune, commune, contrat) ; la réunion suivante l'affiche avec sa valeur du jour | lecture | idem |
| Relations croisées | un responsable (DS, entraîneur, DAF) sans position propre se range derrière son allié (entente ≥ 70) ou prend le contre-pied d'un rival (≤ 25) | sa position compte dans les réactions comme les autres | idem |
| Départ d'un cadre | trois désaveux en réunion en six mois et une relation sous 45 : démission ; préavis du travailleur selon le statut unique (1 à 13 semaines selon l'ancienneté) ; départ à la fin du préavis, poste vacant | le poste se libère, la liste de candidats suit | idem |
| Affiche de match | absents relevés juste avant le coup d'envoi (blessés, suspendus dans cette compétition) ; prime de victoire promise ou refusée pour ce match, avec son montant | lecture | idem |
| Réglage stratège | le direct n'est proposé que pour un match à enjeu (derby, coupe, choc du haut de tableau, match pour le maintien, cinq derniers matchs, prime promise) ; sinon le rapport s'ouvre directement | lecture | idem |

### Vérifications réellement lancées

- Moteur : `tsc` puis `vitest` : 291 tests passés (67 fichiers) au commit `6e8a404`.
- Interface : `tsc` et `vite build` passés.
- Navigateur, en local (Chromium 1.63, police Inter) : `recette.cjs` « Toutes les vérifications sont passées » ;
  `p5-tranche.cjs` aux paliers : 11 étapes passées, dossier signé ; `NEGO=low` : offre refusée, parcours passé ;
  `p5-captures.cjs` b et classic à 360 px, réunion comprise : 0 problème.
- CI GitHub : la recette et les deux tranches passent depuis `8422f9d` ; les captures échouaient faute de serveur
  (le serveur du script précédent restait ouvert et Vite refusait d'en lancer un second). Corrigé dans `6e8a404`.
  Sur `6e8a404`, la recette a échoué une fois sur la courbe du classement (l'avance s'arrêtait avant deux matchs) ;
  le script tente désormais jusqu'à huit semaines. Sur `3617302`, la CI « Parcours dans le navigateur » est verte :
  recette, deux tranches et quatre séries de captures, 0 problème (run 46478706346, artefact
  `socle-3617302…`, gardé 14 jours).

### Captures

Chaque exécution écrit `captures.csv` (écran ; sauvegarde ; interface ; taille ; thème) à côté des images.
Socle CI : interface b et classic, sauvegarde `bel-reunion`, 360 × 760 et 1280 × 800, sombre ; plus dossier de vente,
dossier de recrutement et réunion. Matrice de nuit : 320, 360, 390, 768, 1024, 1440 en portrait et 844 × 390 en paysage,
clair et sombre. Écrans comparés avant (classic) et après (b) : accueil, messages, agenda, effectif, staff, mercato,
classements, calendrier, finances, stade, gouvernance. Jour de match, réunion, ventes et recrutement : nouvelle
interface seulement (ils n'existent pas dans l'interface actuelle).

### Limites qui restent

- **Rien n'est validé par les scripts seuls** : l'ergonomie doit être jugée par Simon sur son téléphone.
- **Accessibilité** : les scripts vérifient le débordement, la console et le mouvement réduit ; ils ne vérifient ni
  l'ordre du focus au clavier, ni la taille de chaque cible tactile, ni les libellés de chaque bouton.
- **Étude** : les coûts et le délai d'un mois sont des estimations du jeu ; la note de partenaire est une règle
  (résultats et image), pas une vraie étude de marché.
- **Démission** : le préavis du statut unique est appliqué à tous les cadres, même sous contrat à durée déterminée
  (en réalité, une rupture anticipée d'un CDD se négocie avec indemnité). Le président ne peut pas encore retenir le
  démissionnaire.
- **Affiche** : absents et prime ne s'affichent que pour les matchs joués après cette mise à jour.
- **Stratège** : un match sans enjeu n'a plus de direct proposé, même si le joueur voulait le voir ; le rapport reste
  ouvrable depuis le calendrier.
- **Monde** : les formats à phases ne sont suivis qu'au classement annuel.

### À tester à la main sur le téléphone

1. Nouvelle partie avec `?ui=b` : les pays autres que la Belgique portent « En test » et la liste de ce qui est simplifié.
2. Finances : survoler ou toucher un mois de la prévision ; les lignes (TV, sponsors, matchs, salaires) doivent avoir du sens.
3. Propriété (mode propriétaire) : « Placé dans le club » ne dépasse jamais 100 % ; les garanties sont à part.
4. Monde : la courbe suit les dates ; un match reporté apparaît à sa date.
5. Réunion de direction : demander une étude, avancer d'un mois, lire la note et le suivi des décisions.
6. Désavouer trois fois le même responsable : sa démission arrive avec une date de départ.
7. Réglage stratège : un match ordinaire s'ouvre sur le rapport, un derby ou un match de coupe sur l'affiche.
8. Interface actuelle (sans `?ui=b`) : rien ne doit avoir changé, sauf les deux débordements corrigés à 320 px.

## Feuille de route proposée

1. **Simon joue la tranche** (téléphone, mode propriétaire en Belgique) et note ce qui ne fait pas « président ».
2. ~~Lieux repensés un par un~~ : fait le 30/11 au soir (voir plus haut). Reste à les jouer.
3. ~~Réunion de direction plus riche, personnages, jour de match~~ : faits au lot C (voir « Stabilisation »).
4. **Accessibilité** : contrôle du focus clavier, des cibles tactiles et des libellés dans les scripts.
5. **Retenir un cadre démissionnaire** : entretien, contre-proposition salariale.
6. **Retrait de l'interface actuelle** quand la nouvelle couvrira tous les lieux et que Simon l'aura validée.
