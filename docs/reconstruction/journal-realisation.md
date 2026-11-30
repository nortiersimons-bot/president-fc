# Reconstruction · Journal de réalisation

Chaque lot : ce qui a changé, fichiers, commandes réellement lancées, résultats, limites. Rien n'est déclaré validé
sans le test de Simon sur téléphone.

## Lot A · Fondations (moteur 0.59.0)

**Ce qui est fait**
- Noyau `packages/engine/src/sim/` :
  - `core.ts` : journal causal borné (300 entrées mineures, les majeures gardées), effets différés sérialisables,
    format unique « dossier », budget d'attention (10 / 5 / 2 dossiers par mois selon l'implication) ;
  - `engine.ts` : cycle de vie (ouverture, échéance, décision du président, délégation, contrôle a posteriori
    pendant 7 jours, désaveu), effets différés appliqués à leur date et reliés à leur cause ;
  - `detectors.ts` : 5 situations nées de l'état du jeu :
    - jeune qui veut jouer (S1) ;
    - jeune qui veut partir, ouvert par l'initiative de son agent quand une promesse n'est pas tenue ;
    - renfort réclamé par l'entraîneur, avec divergence entre DS et DAF ;
    - trésorerie qui ne tiendra pas (prévision du DAF) ;
    - cadre mis de côté.
- La promesse de temps de jeu passe par l'entraîneur, qui reste maître de la composition. S'il accepte (selon sa
  relation au président et sa patience), il donne un bonus de sélection pendant 60 jours (`Club.favours`,
  `match/lineup.ts`). Sinon, la promesse a de fortes chances d'être rompue.
- **Doublons retirés** : les dilemmes « jeune » et « trésorerie » (`dilemmas.ts`) ne sont plus proposés ; les dossiers
  équivalents les remplacent.
- Interface :
  - **la nouvelle interface est celle par défaut** (`p5/flag.ts`) ; « classic » reste dans le menu et se mémorise ;
  - dossiers en tête du bureau (`p5/SimDossier.tsx`) : situation, « Pourquoi maintenant ? », positions des
    responsables, connu / incertain, options avec coût, gagnants, perdants, risque et suites, confier au responsable ;
  - « Pendant ce temps » (`p5/Journal.tsx`) : qui a fait quoi (vous, délégué, initiative, monde), « Pourquoi ? » qui
    remonte la chaîne des causes, « Ce qui vient » (suites programmées), désaveu des choix du staff ;
  - l'avance rapide s'arrête le jour où un dossier arrive.
- Sauvegardes : `career.sim` est facultatif et créé à la première utilisation. Aucune migration n'est nécessaire et le
  schéma reste en version 5 : les anciennes sauvegardes se chargent sans changement.

**Commandes lancées (30/11/2026, conteneur cloud)**
- `npm run typecheck` : OK.
- `npm test` (moteur) : 68 fichiers, 296 tests, tous verts (dont `test/simLotA.test.ts`, 5 tests).
- `npm run build` : OK.
- `node apps/web/e2e/rc-lotA.cjs` : 11 vérifications vertes.
- `node apps/web/e2e/p5-tranche.cjs` : 16 vérifications vertes.
- `node apps/web/e2e/recette.cjs` (interface classic, désormais via `?ui=classic`) : voir le commit.
- `node scripts/mesure-boucle.ts <club> 150 mesure-1 <implication>` : voir ci-dessous.

**Mesure (150 jours, président automatique)**
- Standard : renfort, jeune (promesse), départ demandé par l'agent, nouveau jeune.
- Genk : deux jeunes, un départ demandé.
- Westerlo : deux alertes de trésorerie.
- Soit environ un dossier par mois. Toutes les décisions sont reliées à leur cause. Les suites tombent à leur date.

**Limites honnêtes**
- **Volume encore trop bas** (≈ 1 dossier par mois, quel que soit le niveau d'implication). Le budget d'attention
  fonctionne (testé), mais il faut davantage de situations pour l'atteindre. Elles viennent avec les lots B à F :
  initiatives des personnes, carrières, crise financière, rivaux, communauté.
- Les anciennes propositions du staff (offres reçues, prolongations, budget, listes du DS), les rendez-vous, les
  imprévus et la réunion de direction gardent leur format. Leur bascule dans le format « dossier » est prévue au fil
  des lots, quand l'équivalent existe.
- Le choix d'un responsable délégué suit sa position dans le dossier. Il n'est pas encore modulé par sa compétence
  ou sa fiabilité (lot B).
