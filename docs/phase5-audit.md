# Phase 5 · Audit initial (version 0.50)

Date : 30 novembre 2026. Point de départ : `main` à 48927fd (0.50), 226 tests moteur et 4 tests web au vert.
Méthode : lecture du moteur (`packages/engine/src`, ~18 500 lignes) et de l'interface (`apps/web/src`, ~5 600 lignes),
parcours des sauvegardes de démonstration (`apps/web/e2e/demo`), captures « avant » à 360 et 1 280 px.

Question posée pour chaque système : **que peut faire le joueur, que simule le moteur, que reste-t-il après ?**
Le nombre d'écrans ne compte pas.

## 1. Classement des systèmes

Légende : **F** réellement fonctionnel · **S** fonctionnel mais superficiel · **R** présent mais mal relié ·
**D** surtout décoratif · **A** absent ou reporté.

| Système | Ce que le moteur simule | Ce que fait le joueur | État |
|---|---|---|---|
| Finances du club (`finance/ledger`, `daily`, `calibrate`) | Comptabilité caisse/résultat au centime, calée sur les comptes BNB, devises | Lire, voter un budget, injecter du capital | **F** côté moteur, **S** côté jeu : aucune projection ni scénario à comparer |
| Patrimoine, holding, fiscalité (`owner`, `ownerTax`, `ownerFamily`) | Fortune séparée, flux explicites, impôts réels de 7 pays, succession | Apports, prêts, dividendes, vente du club | **F** |
| Actionnariat (`shareholding`) | Valorisation, offres d'investisseurs, AG annuelle | Accepter/refuser une offre, conseiller | **S** : une AG par an, sans débat ni vote visible |
| Réunion de direction | — | — | **A** : aucune réunion des responsables, aucun ordre du jour |
| Staff dirigeant (`staff/staff`, `life`) | 5 responsables, compétences, 7 traits de personnalité, relation au président, marché des libres | Recruter, prolonger, licencier | **S** : la personnalité ne joue que sur l'ambition et la loyauté ; aucune relation entre responsables |
| Recrutement d'un responsable (`staff/president`) | Liste de 3 candidats notée par l'instructeur, avec bruit d'analyse, probabilité d'accord | Choisir une ligne de texte, ou faire une offre salaire/durée | **S** : pas de profil recherché, pas de comparaison côte à côte, pas d'entretien, mandat fixé ailleurs |
| Mandats et délégation (`staff/delegation`) | Autonomie, plafonds, propositions hors mandat bloquées, journal | Régler les plafonds | **F** mais **R** : le mandat n'est jamais négocié au recrutement et ne crée pas de tension |
| Directeur sportif (`transfer/president` : `dsPhilosophy`, `dsScore`) | 4 profils qui trient les cibles différemment, recommandations ★ | Accepter ou refuser ses propositions | **S** : aucun désaccord possible avec l'entraîneur, pas de compte à rendre |
| Mercato et négociation (`transfer/market`, `negotiation`) | Deux tables (club puis agent), humeur, contre-offres, clauses (bonus, revente, commission) | Curseurs sur 3 tours | **F** ; présentation en formulaire, pas de dossier de cible ni de concurrence visible |
| Scouting | Bruit de perception selon le DS (`perceivedAbility`) | Rechercher dans une liste | **S** : pas de shortlist, pas de rapport, pas de comparateur |
| Effectif et moral (`morale`) | Moral à rendement décroissant, blessures, forme | Lire, mettre sur la liste des transferts | **S** : les joueurs ne réclament rien (pas de demande de départ ni de statut) |
| Match (`match/engine`) | Buts minutés avec xG, cartons, blessures, remplacements, statistiques, affluence | Regarder les temps forts depuis la tribune, réagir après | **F** côté moteur ; **S** côté expérience : pas d'affiche, d'enjeu, de chronologie vécue ni de réactions des acteurs |
| Réaction d'après-match (`postMatch`) | Amende réelle en cas de critique d'arbitrage, récidive | 5 réactions | **F** |
| Dilemmes (`dilemmas`) | 9 situations nées de la partie, effets immédiats et rappel | Choisir une option | **S** : choix d'une phrase, effets sur des jauges |
| Imprévus (`surprises`) | 6 situations | Choisir une option | **S** (même limite) |
| Agenda (`agenda`) | 21 créneaux par semaine, demandes plus nombreuses que les créneaux, refus coûteux | Accepter, refuser, ignorer | **F** ; le temps n'est pas encore consommé par les négociations ou les réunions |
| Engagements (`commitments`) | Promesses vérifiées à l'échéance | Indirect | **F** |
| Image et supporters (`finance/image`, `imagePresident`) | 3 jauges, 3 groupes de supporters, sanctions réelles | Indirect, dilemmes | **R** : peu de leviers directs (billetterie mise à part) |
| Partenaires (`finance/partners`, `staff/commercial`) | Contrats, clauses, directeur commercial | Négocier en 3 tours | **F** ; le sponsor ne réagit pas encore à une mauvaise saison en cours de contrat |
| Stade (`finance/stadium`, `stadiumPresident`) | Projets, permis, recours, travaux, financement | Lancer ou abandonner, plan SVG | **F** ; financement non comparable en scénarios |
| Territoire (`territory`) | 7 acteurs, mémoire, projets | Lancer des projets | **F** |
| Presse (`press`) | Revue de presse, interviews, relations entre présidents | Répondre aux interviews | **S** |
| Formation, licence, solaire, personnel | Règles réelles | Budgets, décisions ponctuelles | **F** |
| Compétitions, monde (7 pays) | Formats réels, coupes, Europe ; 3F en cours dans un autre fil | Lire | **F** côté moteur, **D** côté monde : pas de carte, pas de concurrents vivants |
| Briefing, bilan mensuel, bilan de présidence | Synthèses | Lire | **S** : de la lecture |

## 2. Expérience réelle (captures « avant » à 360 et 1 280 px)

- **Accueil** : propre depuis la phase 4, mais c'est une colonne de cartes d'information de même poids. Il n'y a ni scène du club ni sensation d'un « maintenant ».
- **Navigation** : 5 onglets en bas plus un Club en 4 familles et 12 sous-onglets. On a l'impression d'explorer des menus plutôt que des lieux.
- **Décisions** : presque toutes prennent la même forme, un titre, un paragraphe et 2 à 4 boutons de texte. Seules la négociation et les curseurs de budget demandent de régler quelque chose.
- **Personnages** : des noms et des notes. Aucun ne poursuit un but visible, aucun ne s'oppose à un autre.
- **Match** : une ligne de calendrier, puis la tribune et ses temps forts. Rien ne précède le match, et peu de choses le suivent.
- **Rythme** : on avance le temps, on lit, on clique. Les dilemmes et les imprévus interrompent le temps, mais ne demandent pas d'analyse.

## 3. Ce qu'on garde (ne pas jeter)

- Les jetons de couleur clair/sombre, l'accessibilité (44 px, focus, mouvement réduit) et la recette à 11 tailles de la phase 4.
- Tout le moteur : la phase 5 approfondit et relie, elle ne réécrit pas.
- Les sauvegardes : chaque nouvel état passe par une migration testée, avec la sauvegarde témoin `fin-de-saison.json.gz`.

## 4. Priorités qui en découlent

1. Donner au club une **scène** (accueil-centre de commandement) et des **lieux** au lieu de menus.
2. Transformer 4 décisions plates en **mécaniques** : recrutement d'un responsable (profil, comparaison, entretien, mandat), négociation de transfert (dossier, concurrence), réunion de direction (nouvelle), matchday (avant, pendant, après).
3. Faire vivre un **noyau de 6 à 8 personnages** : objectifs, opinions, désaccords entre eux, mémoire.
4. Faire consommer du **temps d'agenda** aux mécaniques lourdes (entretien, négociation, réunion).
5. Relier les conséquences : chaque mécanique écrit dans les systèmes existants (finances, moral, image, confiance, relations) et se relit dans la sauvegarde.
