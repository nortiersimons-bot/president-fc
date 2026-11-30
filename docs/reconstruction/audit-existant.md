# Reconstruction · Étape 0 — Audit de l'existant

Base auditée : `main` au commit `4618048`, moteur `0.58.0`, 30/11/2026.
Ce document est factuel : il dit ce qui tourne, ce qui est seulement affiché et ce qui manque. Il ne juge pas le plaisir
de jeu : seul un humain qui joue peut le faire.

## 1. Vérifications réellement lancées (30/11/2026, conteneur cloud, Node 22)

| Commande | Résultat |
|---|---|
| `npm ci` | OK |
| `npm run typecheck` (moteur + web) | OK, aucune erreur |
| `npm test` (vitest, moteur) | 67 fichiers, **291 tests passés** sur 291 |
| `npm run build` (Vite + PWA) | OK, 14 entrées précachées (1,3 Mo) |
| `node scripts/mesure-boucle.ts westerlo 120` | voir § 4 (nouveau script de mesure) |
| `node scripts/mesure-boucle.ts standard 120` | voir § 4 |

Les parcours navigateur (`recette.cjs`, `p5-tranche.cjs`, `p5-captures.cjs`) tournent dans la CI GitHub
(`.github/workflows/e2e.yml`) à chaque push ; leur dernier passage vert est noté dans `docs/phase5-bilan.md`.

## 2. Architecture constatée

- **Moteur** `packages/engine/src` : ~19 000 lignes TypeScript, déterministe (générateur `sfc32`, graines dérivées par
  date et par sujet), sérialisable en JSON. Montants en centimes entiers, grand livre par club.
- **Web** `apps/web/src` : React 19 + Vite, PWA. Deux interfaces : « classic » (onglets) et « nouvelle » (`p5/`, sept
  lieux, option `?ui=b`, désactivée par défaut).
- **Boucle** : `advance()` appelle `stepDay()` qui exécute, dans un ordre fixe, la journée sportive
  (`advanceOneDay`) puis **27 fonctions quotidiennes indépendantes** (`boardMonthly`, `financeDirectorRequests`,
  `shareholdingDaily`, `academyDaily`, `staffDailyForPresident`, `imageDaily`, `pressDaily`, `agendaDaily`,
  `adminDaily`, `solarDaily`, `dilemmasDaily`, `surprisesDaily`, `postMatchDaily`, `territoryDaily`,
  `commitmentsDaily`, `presidencyDaily`, `fxMonthly`, `ownerDaily`, `monthlyDaily`, `transferDailyForPresident`,
  `commercialDaily`, `stadiumDailyForPresident`, `delegateDaily`, `agentsDaily`, `recruitDaily`, `boardroomDaily`…).
- **État de la partie** (`Career`) : un objet avec **22 sous-états facultatifs** ajoutés au fil des versions
  (`board`, `shareholding`, `academy`, `press`, `agenda`, `admin`, `solar`, `dilemmas`, `monthly`, `surprises`,
  `postMatch`, `territory`, `commitments`, `presidency`, `agents`, `recruit`, `boardroom`, `sale`, `daf`…).
  Chacun est créé à la première utilisation. Schéma de sauvegarde : version 5, migrations 1→5 testées
  (`legacySave.test.ts`, fixtures 0.31, 0.35, 0.39).

**Constat principal.** Les modules sont nombreux et souvent bien sourcés, mais ils **ne se parlent presque pas**. Chaque
fonction quotidienne lit l'état global, décide seule s'il se passe quelque chose, et écrit un message ou modifie une
jauge. Il n'existe :
- ni **journal causal** commun (le `audit` de la délégation et les `log` de chaque module sont séparés et ne
  référencent pas leurs causes) ;
- ni **file d'effets différés** commune (chaque module gère ses propres échéances, quand il en a) ;
- ni **notion de dossier** unique : une décision peut être une `Proposal` (délégation), un `Dilemma`, une `Surprise`,
  une demande d'agenda, un point de réunion, un dossier de recrutement ou de vente, un message bloquant. Sept formats
  pour la même chose ;
- ni **budget d'attention** : le nombre de décisions dépend de la somme des modules, pas du niveau d'implication.

## 3. Systèmes : actifs, partiels, visuels, redondants

Détail par système (entrées, règles, sorties, persistance, consommateurs) : `carte-systemes.md`.

### Actifs et reliés (le socle à garder)
- Calendrier, championnats, coupes, barrages, Europe et compétitions continentales des packs : formats réels, testés.
- Moteur de match par tranches de 5 minutes, compositions par l'entraîneur IA (le président n'y touche pas).
- Grand livre par club, bilan, trésorerie, amortissements, échéanciers de transferts ; calage sur comptes BNB.
- Marché des transferts : besoins réels par poste (`weakestNeed`), budget, masse salariale, acceptation du vendeur et
  du joueur, ventes forcées si la trésorerie ne tient pas, demande étrangère plafonnée par fenêtre (montants réels).
- Négociation à deux tables (club puis agent), mandats et délégation (`staff/delegation.ts`).
- Licence, actionnaire de référence, mode propriétaire (patrimoine séparé, holding, fiscalité, famille).
- Staff : 5 rôles, compétences, personnalité (1-20), relation, contrats, licenciements de l'IA.

### Partiellement actifs
- **Personnages** (`agents.ts`) : 6-8 personnages avec positions sur 5 sujets, mémoire de 10 faits, liens, fronts
  communs. Mais ils **ne prennent aucune initiative** : ils réagissent aux décisions du président. Les positions sont
  calculées, pas poursuivies.
- **Joueurs** : niveau, potentiel, moral, forme, contrat. **Aucun caractère, aucune ambition, aucun agent propre,
  aucun historique de minutes** (le rôle est recalculé sur les 5 derniers matchs). Ils ne décident rien d'eux-mêmes
  hors acceptation d'un contrat.
- **Clubs rivaux** : achètent selon leurs besoins, vendent quand la caisse manque, licencient un entraîneur sous
  conditions (30 % de chance par semaine si 5 places sous l'attendu). **Pas de stratégie, pas de propriétaire qui
  change, pas d'histoire.** Leur réputation n'évolue que par les résultats.
- **Territoire, presse, supporters** : acteurs nommés avec attentes, mais l'effet final passe surtout par trois jauges
  d'image et l'humeur de trois groupes.
- **Réunion de direction** : ordre du jour tiré de l'état réel ; effets « volontairement modestes » (bilan phase 5).

### Surtout visuels ou narratifs
- Bilan mensuel, briefing, course au classement, vie du stade, bureau du DAF : **lectures** de l'état, utiles mais
  sans décision.
- Revue de presse : générée à partir des faits, sans ligne éditoriale ni source plus ou moins fiable.
- Engagements (`commitments.ts`) : vérification objective, mais effet final = petit bonus/malus.

### Redondants (à fusionner)
- **Sept formats de décision** (voir § 2) → un seul format « dossier ».
- **Deux interfaces** complètes (classic et nouvelle) : chaque mécanique doit être branchée deux fois.
- **Messagerie + briefing + bilan mensuel + journal des décisions (`audit`)** : quatre façons de raconter ce qui s'est
  passé, sans lien de cause à effet entre elles.
- **Dilemmes + imprévus** : même mécanique (situation → choix → effet immédiat), deux modules.

## 4. Mesure de la boucle actuelle (nouveau script `scripts/mesure-boucle.ts`)

Président automatique qui accepte la première option, 120 jours depuis le 1er juillet 2026, graine `mesure-1`.

| Mesure | Westerlo | Standard |
|---|---|---|
| Messages reçus | 61 | 66 |
| dont résultats / rapports / infos | 42 | 45 |
| Décisions bloquantes (propositions du staff) | 2 (budget, offre) | 2 (budget, offre) |
| Dilemmes proposés | 8 (dont **4 « jeune »**) | 8 (dont **3 « jeune »**, 2 « affluence ») |
| Imprévus | 7 | 8 |
| Demandes de rendez-vous | 23 | 22 |
| Réunions de direction | 3 | 3 |
| Joueurs qui ont changé de club (monde) | 40 | 39 |
| Clubs qui ont changé d'entraîneur (monde) | 1 | 1 |

Lecture :
- **La boucle produit beaucoup d'informations et peu de vraies décisions.** Deux décisions bloquantes en quatre mois ;
  le reste est facultatif (dilemmes, imprévus, rendez-vous) et peut être ignoré sans conséquence durable.
- **Répétition** : le même dilemme « jeune » revient 3 à 4 fois en 4 mois, avec le même texte et les mêmes options.
- **Le monde bouge peu** : un seul changement d'entraîneur en D1+D2 en quatre mois ; aucun changement de
  propriétaire, de stratégie ou de dirigeant hors entraîneur n'est simulé.
- Le niveau d'implication change les propositions du staff, pas le nombre de dilemmes, imprévus ou rendez-vous.

## 5. Valeurs codées en dur et probabilités opaques (exemples)

- Licenciement d'entraîneur IA : 30 % par semaine si 5 places sous l'attendu après 8 matchs (`staff/life.ts`).
- Intérêt étranger : `0.025 + 0.03 (jeune à potentiel) + …` (`transfer/market.ts`), calé sur des totaux réels par
  fenêtre, mais l'acheteur est tiré dans une liste (`FOREIGN_BUYERS`).
- Achats IA : chaque club a 20 % de chances par jour de chercher (`rng.chance(0.2)`), indépendamment de sa stratégie.
- Dilemmes : délai de 35 jours entre deux dilemmes du même type, puis retour à l'identique.
- Effets des dilemmes, imprévus, réactions d'après-match : bonus/malus immédiats de moral, d'image ou de confiance,
  **non différés et non tracés vers leur cause**.

## 6. Ce que l'audit ne permet pas d'affirmer

- Que le jeu est agréable : la tranche phase 5 n'a été jouée que par des scripts.
- Que les dix saisons sont variées : `multiseason.test.ts` vérifie la stabilité (finances, effectifs), pas la variété des
  histoires.

## 7. Décisions de Simon pour la reconstruction (cartes du 30/11, 18 h 25)

- Enchaîner les lots A à H sans pause ; validation par Simon à la fin.
- La nouvelle interface devient **celle par défaut dès le lot A** ; classic reste dans le menu.
- Événements émergents autorisés s'ils sont calés sur des règles et fréquences réelles.
- Rythme des décisions difficiles selon l'implication : ~10 / ~5 / ~2 par mois (quotidien / seuils / stratège).
- Pays hors Belgique : même moteur, moins de détail, étiquette « en test ».
- Suppression des doublons autorisée après l'audit, avec liste, migration et copie de sécurité.
