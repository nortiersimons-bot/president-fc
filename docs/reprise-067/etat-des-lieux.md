# Reprise 0.67 · État des lieux

Relevé le 30/11/2026 au soir, avant toute modification.

**Base**
- HEAD `775ed5b`, moteur 0.67.0, schéma de sauvegarde 5.
- CI du commit : Tests, Parcours dans le navigateur et Publication sur GitHub Pages sont verts.
- Volume :
  - moteur : environ 25 000 lignes TypeScript, 74 fichiers de tests, 313 tests ;
  - interface : 5 800 lignes dans `apps/web/src`, plus les lieux de la nouvelle interface dans `apps/web/src/p5`.

**Méthode.** Pour chaque sujet du cahier, on a lu le code qui s'exécute, pas seulement la documentation. Chaque
sujet reçoit un statut :
- **Fonctionnel** : branché au moteur, testé ;
- **Partiel** : existe, mais incomplet ou peu relié ;
- **Affichage** : se voit, sans effet moteur propre ;
- **Absent**.

La matrice détaillée (exigence → fichier → test → capture) est dans `matrice-preuves.md` ; elle est complétée lot
après lot.

## 1. Création de partie et difficulté (priorité A)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Choix du club, pays et implication | Fonctionnel | `NewGame.tsx`, `career.ts` | Assistant par étapes, Belgique de référence ; les autres pays sont signalés « en test ». |
| Scénario de club déduit du réel | Partiel | `scenario.ts` | Cinq étiquettes (premier plan, D1, historique, en développement, endetté), calculées depuis la division, le rang attendu et les comptes publiés. Elles décrivent le club mais ne changent ni les règles ni les objectifs. |
| Mode propriétaire | Fonctionnel | `owner.ts` | Quatre profils de fortune (entrepreneur, héritier, financier, famille industrielle) composés d'actifs inégalement liquides, avec un salaire éventuel. Trois routes : rachat à crédit, consortium à 51 %, héritage à 80 %. Holding, fiscalité selon la résidence. |
| Difficulté | Partiel | `owner.ts` `DIFFICULTIES` | Trois niveaux (serré, confortable, très aisé). Ils multiplient la fortune (×0,6, ×1,5, ×4) et la part financée à crédit. C'est exactement le multiplicateur que le cahier critique. Le mode président n'a pas de difficulté. |
| Injection explicite de fonds | Fonctionnel | `owner.ts`, `board.ts` | Augmentation de capital, prêt d'actionnaire, garantie, vente d'actifs. En mode président, les apports passent par l'enveloppe de l'actionnaire. Pas d'argent gratuit. |
| Aperçu de difficulté | Absent | | Le récapitulatif montre les chiffres du plan d'acquisition, pas ce qui rendra la partie exigeante. |
| Banc par scénario | Absent | | Le banc de reconstruction compare cinq clubs, pas des scénarios. |

## 2. Personnages et carrières des joueurs (priorité B)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Caractère des joueurs | Partiel | `sim/people.ts` | Six traits (ambition, patience, loyauté, argent, pression, attache), qui évoluent avec l'âge et les promesses rompues. Pas d'agent nommé, pas de préférence de pays ou de rôle, pas de statut dans le vestiaire. |
| Minutes et progression | Fonctionnel | `world/progression.ts`, `sim/careers.ts` | La part de minutes jouées pèse sur la progression des moins de 24 ans. Le parcours saison par saison est gardé dans `sim.careers`. |
| Demandes des joueurs | Partiel | `sim/detectors.ts` | Temps de jeu, jeune qui veut partir, prolonger ou vendre. Ce sont des dossiers déclenchés par des seuils, pas des décisions de carrière du joueur lui-même (refus de prolonger, choix entre deux clubs). |
| Prêts et offres concurrentes | Fonctionnel | `sim/careers.ts` | Prêts avec part de salaire, minutes chez l'emprunteur et retour au 30 juin. Enchères entre acheteurs. |
| Initiatives du staff | Partiel | `sim/initiatives.ts`, `agents.ts` | Le DAF gèle une enveloppe, l'entraîneur parle à la presse, une rumeur sort. Elles se déclenchent sur des seuils et la personnalité des responsables, mais aucun acteur ne poursuit un objectif sur plusieurs mois. |
| Délégation et désaveu | Partiel | `staff/delegation.ts`, `sim/engine.ts` | Mandats par domaine. Au-delà du budget d'attention, le responsable tranche et le journal le garde. Le président ne peut pas revenir sur la décision dans un délai défini. |
| Portraits | Affichage | `p5/Avatar.tsx` | Silhouettes sans visage aux couleurs du club, choix de Simon du 30/11. Le cahier demande des portraits illustrés (question posée). |

## 3. Association, supporters, communauté (priorité C)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Groupes de supporters | Partiel | `finance/image.ts`, `sim/community.ts` | Trois groupes (ultras, clubs officiels, abonnés), chacun réduit à une jauge de 0 à 100 avec un historique d'événements. Pas de responsables, de membres, de ressources ni de vie interne. |
| Colère des tribunes, incidents | Fonctionnel | `sim/community.ts` | Les griefs viennent de faits de la partie. Les amendes suivent le barème réel et la commission de discipline statue 14 jours plus tard. |
| Territoire | Partiel | `territory.ts` | Acteurs (commune, police, voisins…) avec des relations chiffrées et des demandes. Pas d'organisation associative. |
| Assemblées, élections, cotisations, bénévolat | Absent | | |
| Relations entre groupes | Absent | | |

## 4. Campus, stade, identité (priorité D)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Plan du club sur le bureau | Affichage | `p5/places.tsx`, `stadiumPlan.tsx` | Vue isométrique de cinq bâtiments (sport, recrutement, stade, direction, finances) avec un indicateur d'état. Toucher un bâtiment ouvre un espace existant. Les bâtiments n'ont ni niveau, ni coûts, ni chantier propres. |
| Stade | Fonctionnel | `finance/stadium.ts`, `stadiumLife.ts`, `stadiumPresident.ts` | Projets réels (rénovation, extension, loges, nom du stade), affluences calées sur le réel, liste d'attente, catégories de billets. Représentation en tableaux et en schéma simple, sans tribunes visibles. |
| Centre d'entraînement, académie, médical | Partiel | `academy.ts` | Académie classée selon les licences de la Pro League, avec un effet sur les jeunes. Pas de bâtiment ni de chantier. |
| Maillots | Absent | `world/partnersData.ts` | L'équipementier et le sponsor maillot réels sont connus (données de partenariat), mais il n'y a aucun objet maillot. |
| Gazette | Partiel | `press.ts` | Revue de presse générée à partir des faits de la partie, avec des médias génériques. Pas de gazette du club (couverture, manchettes, archives). |

## 5. Monde autonome et économie (priorité E)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Rachats de clubs rivaux | Fonctionnel | `sim/worldLife.ts` | Environ deux par an, avec trois profils de repreneur, une enveloppe et une ambition qui changent le recrutement. |
| Entraîneurs et staff rivaux | Fonctionnel | `staff/life.ts` | Licenciement de l'entraîneur selon les résultats, indemnités, remplacement. |
| Stratégie de long terme des rivaux | Absent | | Pas de modèle (formateur, vendeur, acheteur) ni d'historique de gouvernance par club. |
| Transferts | Partiel | `transfer/market.ts`, `transfer/negotiation.ts` | Demande étrangère avec un plafond par fenêtre, ventes des clubs en difficulté, négociation par paliers, pourcentage à la revente, échéancier. Les ventes font environ 75 % du réel, avec de grands écarts par club (Antwerp, OHL, Genk, Cercle). Pas de bonus conditionnels ni de clauses. |
| Comptes face au réel | Fonctionnel | `scripts/comptes-reels.ts` | Les charges et recettes courantes collent aux comptes publiés à environ 4 M€ près en moyenne. |

## 6. Gouvernance et saison de grâce (priorité F)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Saison de grâce | Partiel | `board.ts` `inGrace` | Livrée en 0.67.0 : pas de renvoi avant la fin de la 2e saison, sauf relégation ou licence perdue. La première saison est celle de la création du conseil, ce qui compte une prise de fonction en cours de saison comme une saison entière. Une sauvegarde d'avant 0.67 n'a pas de grâce. Rien n'est prévu pour un changement de propriétaire. Testée sur deux cas seulement. |
| Rachat par un nouvel actionnaire | Fonctionnel | `shareholding.ts` | Le nouveau propriétaire juge le bilan et peut nommer son président. Ce cas n'est pas encore articulé avec la grâce. |

## 7. Rythme, dossiers, conséquences (priorité G)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Format unique des dossiers | Fonctionnel | `sim/core.ts`, `sim/detectors.ts` | Pourquoi maintenant, faits connus, incertitudes, acteurs et leur position, options avec gagnants, perdants, risques et suites. |
| Budget d'attention | Fonctionnel | `sim/core.ts` | Un seul budget pour les dossiers, les dilemmes et les imprévus (10, 5 ou 2 par mois). Un dossier critique arrive toujours. Mesuré au banc : 7,9, 4,5 et 2,0. |
| Répétition | Partiel | `dilemmas.ts`, `surprises.ts` | Délai avant réapparition et refus des trois derniers titres. Les textes des anciens dilemmes restent des modèles fixes. |
| Effets différés | Fonctionnel | `sim/core.ts` `schedule` | Vérification des promesses et suivi des crises. |
| Journal causal | Partiel | `sim/core.ts` | Les certitudes (fait, estimation, rumeur…) sont typées. Seuls 44 à 52 % des faits sont reliés à une cause. |

## 8. Interface (priorité H)

| Élément | Statut | Où | Constat |
|---|---|---|---|
| Nouvelle interface par défaut | Fonctionnel | `p5/` | Sept lieux et seize espaces, parcours testé à 390 et 360 px. L'ancienne interface reste disponible dans le menu. |
| Lieux en lecture seule | Partiel | `briefingScreens.tsx`, `p5/RaceView.tsx`, `p5/StadiumLife.tsx`, `p5/FinanceDesk.tsx` | Le bilan, le briefing, la course au classement, la vie du stade et le bureau du DAF servent surtout à lire. |
| Tablette et ordinateur | Partiel | `.github/workflows/e2e.yml` | La matrice de nuit capture sept tailles d'écran. Seul le parcours complet est vérifié, et seulement sur téléphone. |
| Accessibilité | Partiel | | Le thème a assez de contraste et les cibles tactiles ont la bonne taille. La navigation au clavier, la réduction des animations et les libellés accessibles ne sont pas audités. |

## 9. Sauvegardes

- Le schéma est versionné : 5 migrations successives dans `career.ts`.
- Codec testé : `apps/web/src/saveCodec.test.ts`.
- Rechargement testé dans le navigateur : `rc-parcours.cjs`.
- Export et import de fichiers : présents dans `SavesMenu.tsx`, mais aucun parcours navigateur ne les vérifie.

## Ce qu'il faut retenir

Les fondations décrites par le cahier sont bien là et branchées au moteur. Les manques réels sont :
1. des scénarios de départ qui changent vraiment la partie ;
2. des personnages qui poursuivent des objectifs ;
3. une communauté organisée ;
4. un campus et des objets du club (maillots, gazette) incarnés ;
5. une stratégie propre à chaque club rival et des ventes calibrées club par club ;
6. la saison de grâce, encore à rendre exacte ;
7. la fenêtre de désaveu après une délégation ;
8. la traçabilité complète du journal.
