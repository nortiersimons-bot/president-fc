# Carte de l'expérience cible

## Promesse

Vous êtes propriétaire et président. Vous ne choisissez ni l'onze ni la tactique. Vous possédez le club, le
dirigez, nommez les responsables, arbitrez entre eux et répondez de vos choix devant les supporters, la commune, la
licence et votre patrimoine. Le club est un lieu : on y entre, on y croise des gens, on y voit les travaux et
l'ambiance changer.

## Les trois niveaux de lecture

1. **Lieu** (vue immersive). Une scène illustrée : bâtiments, personnes présentes, signes d'activité (chantier,
   lumière, foule, alerte). Toucher un bâtiment ou une personne mène au niveau 2.
2. **Action**. Une fenêtre React : conversation, dossier, visite, chantier. Elle présente les options, leurs coûts
   et leurs suites, puis exécute une commande du moteur.
3. **Fond**. Les écrans de gestion actuels (finances, effectif, contrats, journal, patrimoine), accessibles depuis
   chaque lieu par « Dossiers et chiffres ».

## Lieux

Chaque lieu répond à quatre questions : où suis-je, qui est là, que puis-je faire, pourquoi cela compte.

| Lieu | Qui est là (d'après le moteur) | Ce qu'on y fait | Ce qui change à vue |
| --- | --- | --- | --- |
| Campus (accueil) | Les responsables dans leur bâtiment ; les personnes qui attendent une réponse | Se déplacer, voir les alertes, entrer dans un bâtiment | Usure, chantiers, lumière du jour, activité |
| Bureau présidentiel | DG, assistant, visiteur du jour | Briefing, courrier, agenda, dossiers urgents, délégation | Pile de dossiers, visiteur présent |
| Salle du conseil | Actionnaires, DAF, DG | Réunions, apports, gouvernance, assemblée | Sièges occupés, tension (positions divergentes) |
| Centre d'entraînement | Entraîneur, DS, joueurs qui demandent | Temps de jeu, contrats, moral, staff | Séance en cours, infirmerie |
| Académie | Directeur de formation, jeunes en vue | Prêts, promotions, investissements | Niveau des installations |
| Stade | Directeur commercial, groupes de supporters | Tribunes, affluence, travaux, hospitalités, jour de match | Remplissage, chantier par secteur, ambiance |
| Vie associative | Responsables des groupes | Rencontrer, consulter, financer, arbitrer | Banderoles, assemblée |
| Presse | Journalistes | Interviews, gazette | Une du lundi |
| Finances et patrimoine | DAF, banquier, conseiller | Trésorerie, dette, apports, fortune | — (écran de gestion) |
| Monde | — | Classements, rivaux, marché | — (écran de gestion) |

## Boucles

| Cadence | Ce que vit le joueur | D'où ça vient dans le moteur |
| --- | --- | --- |
| Jour | Une à trois personnes attendent dans les lieux ; un imprévu ; un rendez-vous | Détecteurs, ambitions, agenda, imprévus |
| Semaine | Briefing du lundi, match, gazette, réactions | `briefing.ts`, saison, `gazette.ts`, `postMatch.ts` |
| Mois | Bilan, conseil, finances, chantiers qui avancent | `monthly.ts`, `boardroom.ts`, `campus.ts` |
| Mercato | Offres, rivaux, ventes qui échouent | `transfer/*`, `sim/rivals.ts` |
| Saison | Objectif, licence, budget, maillots, assemblées | `board.ts`, `licence.ts`, `kits.ts`, association |
| Plusieurs saisons | Patrimoine, rivaux qui changent, carrières, héritage | `owner.ts`, `worldLife.ts`, `careers.ts` |

## Tranche verticale (premier livrable)

1. Le campus, en scène 2D : bureau présidentiel, centre d'entraînement, académie et stade. Leur usure et leurs
   chantiers sont visibles.
2. Trois personnes reconnaissables (entraîneur, DS, DAF), présentes à leur poste. Une pastille signale qu'elles
   attendent une réponse.
3. Toucher une personne ouvre une conversation tirée de son objectif réel (ambition, dossier en cours) ou de son
   humeur.
4. Une situation née de l'état réel, choisie parmi deux selon le moteur :
   - un bâtiment usé que le staff veut rénover ;
   - un jeune qui réclame du temps de jeu.
   Elle offre au moins trois choix aux effets distincts.
5. Le choix passe par `runCommand`. Le moteur applique ses effets, écrit le journal et programme les suites.
6. La scène reflète le résultat : échafaudage sur le bâtiment, humeur de la personne, entrée « Pourquoi ? » dans
   le journal.

Critère : sur un téléphone de 390 px, en moins de deux minutes, on comprend où on est, qui attend, et ce qu'un choix
a changé.
