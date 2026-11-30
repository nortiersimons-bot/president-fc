# Phase 5 · Game design

Document de conception de la phase 5 (30/11/2026). Il découle de l'audit (`phase5-audit.md`) et des choix de Simon
(cartes du 30/11, 15 h 37-15 h 39) : avatars stylisés sans visage, travail en parallèle de la 3F, option
« nouvelle interface », tranche en Belgique (propriétaire), deux directions artistiques à comparer sur le vrai accueil,
navigation en lieux, match en direct accéléré passable, temps = créneaux d'agenda, noyau de 6 à 8 personnages vivants,
documents dans `docs/phase5-*`, extension enchaînée après la tranche.

## 1. Promesse

> Vous possédez un club. Vous ne touchez jamais au ballon, mais tout ce qui arrive sur le terrain dépend des gens que
> vous choisissez, de l'argent que vous engagez et des arbitrages que vous rendez.

## 2. Piliers

1. **Diriger des gens, pas des jauges.** Les responsables, l'actionnaire, le sponsor et les cadres du vestiaire veulent des choses, se souviennent et s'opposent entre eux.
2. **Chaque décision se construit.** On règle, on compare, on négocie, on délègue. Il n'y a presque plus de choix réduit à une phrase.
3. **Le temps du président est rare.** Un entretien, une négociation ou une réunion prend un créneau de l'agenda. Ce qu'on ne traite pas a des suites.
4. **Le match est un événement.** On l'attend (enjeux), on le vit (direct), on en subit les suites (rapport, réactions).
5. **Tout est relié et persiste.** Chaque mécanique écrit dans les systèmes existants (comptes, moral, image, confiance, mandats) et se retrouve après rechargement.

Le jeu reste un jeu de président. Le joueur ne choisit jamais le onze, la tactique ni les remplacements.

## 3. Boucle de jeu

| Échelle | Ce qui arrive | Ce que fait le président | Système porteur |
|---|---|---|---|
| Jour | Demandes, imprévus, offres, matchs | Trier, décider, déléguer | agenda, surprises, transfer/president |
| Semaine | Briefing du lundi, dossiers du staff | Fixer les priorités, arbitrer entre responsables | briefing, **agents** |
| Match | Affiche, direct, rapport | Vivre, puis réagir | match, postMatch, **matchday** |
| Mois | **Réunion de direction**, bilan mensuel | Trancher l'ordre du jour, consigner les engagements | **boardroom**, monthly |
| Saison | Mercato, objectifs, évaluation des responsables | Recruter, prolonger, remplacer | staff, mercato, presidency |
| Plusieurs saisons | Stade, propriété, succession | Investir, transmettre | stadium, owner, ownerFamily |

## 4. Architecture de l'expérience : les lieux du club

La navigation se fait par lieux. Chaque écran existant y est rangé et n'est jamais supprimé.

| Lieu | Contenu | Action principale |
|---|---|---|
| **Bureau** (centre de commandement) | Scène du club, situation du jour, décisions en attente, prochain match, agenda, messages | Traiter ce qui attend le président, avancer le temps |
| **Sport** | Effectif (roster visuel), fiches joueurs, staff sportif (organigramme), formation | Comprendre l'état du vestiaire et des responsables |
| **Mercato** | Besoins, shortlist, dossiers de cibles, comparateur, négociations en cours | Ouvrir un dossier, négocier |
| **Finances** | Trésorerie, projections, budget, comptes, personnel administratif | Ajuster le budget, comparer des scénarios |
| **Stade et vie du club** | Plan du stade, projets, billetterie, supporters, partenaires, presse, territoire, solaire | Lancer un projet, régler la billetterie |
| **Propriété** | Gouvernance (réunion de direction, AG, actionnaires), patrimoine, holding, famille | Tenir la réunion, gérer le capital |
| **Monde** | Classements, calendrier, compétitions, autres clubs | Suivre la concurrence |

Sur téléphone, la barre basse montre les 5 lieux les plus fréquents (Bureau, Sport, Mercato, Monde, Club) ; « Club »
ouvre les 3 autres (Finances, Stade et vie du club, Propriété). Sur tablette et ordinateur, un rail latéral montre
les 7 lieux, et les écrans utilisent 2 ou 3 zones.

## 5. Mécaniques de la tranche verticale

Chaque fiche suit le gabarit du cahier (§ 8.2).

### M1 · Personnages vivants (`engine/src/agents.ts`, nouveau)

- **Qui** : le directeur sportif, l'entraîneur, le directeur financier, l'actionnaire de référence (ou les minoritaires en mode propriétaire), le sponsor principal, et 2 ou 3 cadres du vestiaire (capitaine, meilleur joueur, jeune à fort potentiel). Ils sont choisis à partir de l'état réel de la partie.
- **Entrées** : personnalité existante (7 traits du staff), rôle, compétences, résultats, finances, contrat, moral.
- **État persistant** : pour chacun, des **positions** sur 5 sujets (dépenses de transfert, place des jeunes, ventes de joueurs, investissements lourds, prudence financière), dérivées des traits et du rôle ; la **confiance envers le président** (0-100, à partir de la relation existante) ; les **relations entre personnages** (DS-entraîneur, DS-directeur financier, entraîneur-capitaine…) ; une **mémoire** des 10 derniers faits qui les concernent (« m'a désavoué le 12/09 »).
- **Comportements** : ils prennent position sur chaque dossier (pour/contre, avec un motif chiffré) ; ils réagissent aux décisions (un désaveu coûte de la confiance, un soutien en rapporte) ; ils forment un **front commun** lorsque deux d'entre eux sont désavoués sur le même sujet en moins de 60 jours ; leurs demandes naissent de leur état (cadre qui veut un nouveau contrat après une bonne série, ou qui veut partir si son ambition dépasse le club et qu'une offre existe ; sponsor qui veut renégocier après une série noire).
- **Conséquences** : la confiance agit sur des variables existantes (moral du staff, probabilité de départ du responsable, qualité des recommandations du DS, humeur de négociation du sponsor). Rien n'est caché : la fiche du personnage montre ce qui a fait bouger sa confiance.
- **Tests** : déterminisme (même graine, mêmes positions), un désaveu baisse la confiance et l'écrit en mémoire, front commun déclenché, rechargement.

### M2 · Dossier de recrutement (mercato)

- **Entrées** : besoin réel du poste (âge, niveau et contrats de l'effectif à ce poste), budget restant, profil du DS (`dsPhilosophy`), avis de l'entraîneur (style et poste), perception bruitée existante (`perceivedAbility`).
- **Actions** : ouvrir un dossier de besoin (poste, âge, plafond d'indemnité et de salaire), recevoir 3 à 5 candidats préparés par la cellule, les **comparer côte à côte** (niveau perçu, potentiel, âge, valeur, salaire demandé, fin de contrat, concurrence), lire la **recommandation du DS** et **l'avis de l'entraîneur**, demander un **rapport approfondi** (1 créneau d'agenda : réduit l'incertitude sur un candidat).
- **Arbitrage DS** (étape 5 du cahier) : lorsque le DS et l'entraîneur ne recommandent pas le même candidat, le président tranche. Il peut suivre le DS, suivre l'entraîneur, imposer son propre choix, ou **confier le dossier au DS** en élargissant son mandat (plafond relevé, autonomie accrue). Chaque voie a un coût : confiance de celui qu'on désavoue, plafond financier engagé, ou perte de contrôle.
- **Négociation** : la négociation existante à deux tables (club, puis agent) part du dossier. On y ajoute la **concurrence** (un club IA intéressé quand il existe une offre réelle du marché) et un **coût en temps** (1 créneau par table).
- **Conséquences différées** : temps de jeu réel de la recrue, et « bon ou mauvais recrutement » jugé à 6 mois (minutes jouées, notes de match). Ce jugement touche la confiance envers celui dont on a suivi l'avis.

### M3 · Matchday

- **Avant** : affiche (couleurs des deux clubs), compétition, enjeux calculés (points d'écart avec l'objectif, recette attendue d'après l'affluence prévue, prime prévue si un dilemme l'a fixée, derby), forme des deux équipes, absents connus.
- **Pendant** : direct accéléré d'environ une minute, que l'on peut passer. Le moteur enregistre désormais chaque tir à sa minute (sans changer le tirage aléatoire, donc sans changer les résultats) ainsi que la pression par tranche de 5 minutes. La scène montre le chrono, le score, les buts, les cartons, les remplacements et une courbe de pression. Le président ne fait rien pendant le match.
- **Après** : rapport qui chiffre les conséquences lues dans les systèmes (recette du jour, classement, moral, image, confiance des personnages), réactions de l'entraîneur, du DS, des supporters et du sponsor (déterminées par leur état), puis la réaction du président (existante).
- **Implication** : au réglage « stratège », seuls les matchs à enjeu sont proposés en direct.

### M4 · Réunion de direction (`engine/src/boardroom.ts`, nouveau)

- **Quand** : le premier lundi de chaque mois de saison. Elle prend 1 créneau de l'agenda. Si elle n'est pas tenue avant le jeudi, le DG la tient seul : les points sont tranchés par défaut et la confiance s'en ressent.
- **Ordre du jour** : de 2 à 4 sujets tirés de l'état réel. Par exemple : écart au budget, désaccord DS-entraîneur, contrat d'un cadre, projet de stade, demande du sponsor, recommandation du directeur financier, offre d'investisseur.
- **Par sujet** : la position de chaque responsable concerné, avec son motif chiffré. Le président peut trancher pour une option, reporter (le sujet revient avec un coût), demander une étude (14 jours, puis le sujet revient avec moins d'incertitude), déléguer au responsable (son mandat est modifié) ou imposer (confiance de l'opposant en baisse).
- **Trace** : chaque décision est consignée dans le registre des engagements existant, avec un responsable et une échéance vérifiée.

### M5 · Le temps comme ressource

Les créneaux d'agenda existants (21 par semaine) sont consommés par les rapports approfondis, les tables de
négociation et la réunion de direction. Quand il ne reste plus de créneau, l'action est refusée et le jeu propose de
déléguer. Une demande non traitée garde ses suites actuelles.

## 6. Direction artistique (résumé, détail dans `phase5-direction-artistique.md`)

Deux directions seront codées sur le vrai centre de commandement, derrière l'option « nouvelle interface », et
Simon choisira entre les deux :

- **A · « Soir de match »** : codes de la diffusion TV. Bandeaux, score et chiffres géants en police condensée, couleurs du club en aplats diagonaux, scène du stade en fond.
- **B · « Salle du conseil »** : codes d'un jeu de stratégie haut de gamme. Dossiers à onglets, plan du club en vue isométrique, matières sobres, filets fins, accent métallique tiré des couleurs du club.

Les deux gardent les jetons clair/sombre, l'accessibilité et les tailles de la phase 4.

## 7. Données et réalisme

- Les noms des personnages restent générés, comme aujourd'hui. Les avatars sont des silhouettes originales en SVG (maillot aux couleurs du club, numéro, initiales), jamais réalistes.
- Les positions et la confiance sont des modèles de jeu, pas des faits. L'écran ne montre jamais de précision artificielle : une note perçue est affichée comme une fourchette.
- Aucune source ni donnée réelle brute n'est affichée (règle du projet).

## 8. Protection de l'existant

- Schéma de sauvegarde : un nouveau numéro, avec une migration qui crée les personnages et la réunion à partir de l'état existant. Elle est testée sur la sauvegarde témoin et sur les démos des 7 pays.
- L'ancienne interface reste la valeur par défaut jusqu'à la validation de Simon. L'option est stockée sur l'appareil, pas dans la sauvegarde.
- Le fil 3F garde la main sur `finance/setup`, `ledger`, `transfer/market`, `competition/` et les écrans de compétition. La phase 5 n'y touche qu'en dernier recours, après un rebase.

## 9. Ordre de réalisation

1. Option « nouvelle interface », coquille des lieux, deux directions sur le centre de commandement (pause : choix de Simon).
2. Moteur : agents (M1) + migration ; tirs et pression dans le match (M3, moteur).
3. Matchday complet (M3).
4. Dossier de recrutement, arbitrage et négociation reliés (M2, M5).
5. Réunion de direction (M4).
6. Recette de la tranche (partie suivie de plusieurs semaines, sauvegarde, reprise), puis extension lieu par lieu : Sport, Finances, Stade et vie du club, Propriété, Monde.

État au 30/11 : les étapes 1 à 5 sont livrées (lots 1 à 6 sur `main`). Le bilan, les limites et la feuille de route sont dans `phase5-bilan.md`.
