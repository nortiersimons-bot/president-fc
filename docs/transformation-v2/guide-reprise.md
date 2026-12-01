# Guide de reprise : code, sauvegardes, migrations et problèmes restants (0.84.0)

Pour reprendre le projet sans contexte : une personne ou une autre session.

## 1. Démarrer

```bash
npm ci
npm run typecheck                       # types du moteur et de l'interface
npm test -w @president-fc/engine        # 408 tests du moteur (vitest), environ 90 s
npm run build -w @president-fc/web      # construit apps/web/dist (PWA)
npm run dev -w @president-fc/web        # serveur de développement
```

- **Moteur** : `packages/engine`. TypeScript pur, déterministe (graine), sans interface. La version est dans
  `src/version.ts`.
- **Interface** : `apps/web`. React 19, Vite et PWA.
  - L'interface par lieux est dans `src/p5/` et `src/scene/`.
  - L'ancienne interface est accessible avec `?ui=classic`.
- **Scripts du moteur** :
  - lancement : `node --experimental-strip-types --no-warnings scripts/X.ts` ;
  - un script ad hoc doit importer depuis `src/index.ts`, sinon on tombe sur une dépendance circulaire
    (`detectors.ts`).
- **Publication** : la branche `main` est publiée sur GitHub Pages
  (`https://nortiersimons-bot.github.io/president-fc/`).

## 2. Parcours navigateur (e2e)

Ce sont des scripts Playwright (`apps/web/e2e/*.cjs`). Chacun lance `vite preview` sur son propre port. On les lance
après un build, **l'un après l'autre** : deux serveurs `vite preview` du même projet se bloquent mutuellement.

| Script | Port | Ce qu'il couvre |
| --- | --- | --- |
| `tr-sauvegardes.cjs` | 4211 | Nouvelle partie, premiers pas, reprise, export/import, anciennes sauvegardes 0.39 et 0.42 |
| `tr-monde.cjs` | 4208 | Rivaux, histoire, anciens joueurs |
| `tr-licence.cjs` | 4206 | Plan de licence |
| `tr-lieux.cjs` | — | Entraînement, académie, supporters, presse |
| `tr-bureau.cjs` | — | Bureau illustré, salle du conseil |
| `tr-stade.cjs` | — | Jour de match à domicile |
| `tr-campus.cjs`, `tr-jeune.cjs` | — | Campus, conversations, situations nées du moteur |
| `tr-journee.cjs` | 4197 | Trois moments de la journée, rendez-vous |
| `tr-images.cjs` | — | Chaîne des illustrations |
| `p5-tranche.cjs`, `rc-lotA.cjs`, `rc-parcours.cjs` | — | Tranche verticale ; parcours complet depuis une nouvelle partie |
| `recette.cjs` | 4179 | Ancienne interface ; sauvegardes, hors ligne, sauvegarde endommagée |
| `audit-h.cjs` | 4210 | Accessibilité et performance de chaque espace (voir `accessibilite-performance.md`) |

Variables :

- `W` et `H` : taille de la fenêtre ;
- `OUT` : dossier des captures ;
- pour l'audit : `DARK=1` et `RM=1`.

La CI (`.github/workflows/e2e.yml`) lance une sélection de ces parcours à 320 et 1280 px.

## 3. Sauvegardes

- **Où** : IndexedDB `president-fc` (version 2) du navigateur, dans plusieurs emplacements (parties côte à côte).
  Chaque emplacement a sa partie courante et ses points de restauration.
- **Format** : JSON compressé (`.json.gz`), via `apps/web/src/saveCodec.ts`. L'import accepte aussi le JSON brut.
- **Export** : Menu › Exporter (fichier). **Import** : Menu › Importer, ou l'écran d'accueil sans partie.
- **Sauvegarde endommagée** : la partie reprend au dernier point de restauration valide, avec un message
  (vérifié par `recette.cjs`).

## 4. Migrations

`validateCareer()` (`packages/engine/src/career.ts`) est le seul point d'entrée d'une sauvegarde. Le schéma de
carrière est en **version 5**.

| Passage | Ce qui est fait |
| --- | --- |
| 1 → 2, 2 → 3 | `migrateV1toV2`, `migrateV2toV3` (monde et saison) |
| 3 → 4 | Mode de carrière : une ancienne partie reste « président mandaté », sans patrimoine inventé |
| 4 → 5 | Pays et devise de chaque club écrits explicitement (EUR, BEL), taux de change de départ |
| Sans changement de version | Directeurs commerciaux, partenaires, projets de stade, image, saison de grâce : créés s'ils manquent |

**Règle depuis la phase 5 : tout nouveau champ est optionnel.** Une ancienne partie ne reçoit rien d'inventé.

| Champ | Lot | Ancienne partie |
| --- | --- | --- |
| `SimState.squadSeen`, `SimState.alumni` | G | Le suivi des anciens commence au jour du chargement ; aucun départ passé n'est inventé |
| `SeasonSummary.licenceRefused` | G | Absent pour les saisons déjà jouées : le récit ne donne pas de raison inventée |
| `Career.firstSteps` | H | Absent : pas de carte « Premiers pas » |
| Champs du plan de licence, du DAF, de la journée | B à F | Valeurs par défaut au premier usage |

**Pour ajouter un champ** :

1. Le déclarer optionnel (`?`) dans le type.
2. Écrire le code qui le lit avec une valeur par défaut, ou qui ne montre rien s'il manque.
3. Si une conversion est vraiment nécessaire, l'ajouter dans `validateCareer` et monter `CAREER_SCHEMA_VERSION`.
4. Tester une ancienne sauvegarde : `apps/web/e2e/demo/v039-president.json` (0.39.0, schéma 3),
   `bel-proprietaire.json` (0.42.0, schéma 5), et une partie récente. `tr-sauvegardes.cjs` le fait déjà dans le
   navigateur.

**Parties de démonstration** : elles sont produites par les scripts `demo-*.ts`, par exemple
`scripts/demo-monde.ts` et `scripts/demo-licence.ts`. Il faut les régénérer si le schéma change.

## 5. Bancs de simulation

- `scripts/banc-5-saisons.ts` : 20 graines × 5 saisons, avec un président automatique. La variable `ONLY` limite
  le banc à une graine.
- Sorties archivées : `banc-20x5.txt` (0.76), `banc-20x5-lotF.txt`, `banc-20x5-lotG.txt`.
- Le président automatique est simple. Il ne restructure pas un club en crise. Ses fins de partie mesurent les
  règles, pas un joueur.

## 6. Problèmes restants, par priorité

### À faire d'abord (dépend de Simon)

1. **Test sur un vrai téléphone Android** : `checklist-android.md`, jamais exécutée.
2. **Test humain** : `protocole-test-humain.md`, jamais exécuté. Rien ne prouve encore que le jeu est compris ni
   qu'il plaît.
3. **Équilibrage des ventes de joueurs** : laissé en l'état, à recaler après le test téléphone (décision de Simon
   du 30/11).

### Technique

4. **Script principal lourd** : 467 Ko compressés. Un découpage par lieu (`lazy()`) accélérerait le premier
   lancement.
5. **Départs pendant l'intersaison** : la destination exacte peut se perdre. L'ancien joueur apparaît alors en
   « fin de carrière » ou « hors des championnats suivis » (lot G).
6. **Geste retour d'Android** : il n'est pas branché sur la fermeture des fiches. À vérifier sur téléphone (ligne 2.4
   de la checklist).
7. **Graphiques** : ils ne se lisent pas point par point au clavier ni au lecteur d'écran (seulement un résumé).

### Monde et économie

8. **Licences refusées** : Cercle, OH Louvain et Beerschot sont les plus souvent refusés. Leurs comptes de départ
   ont un déficit courant que leur actionnaire ne couvre pas. Il faut revoir leurs données publiées si l'équilibre
   doit changer.
9. **Un seul pays joué par partie.** Les autres sont agrégés. C'est dit dans « Ce que le jeu simule ».
10. **Le biais du DAF ne porte que sur la billetterie.**

### Contenu

11. **Pas de nouvelles illustrations depuis le lot A.** Les lieux plus récents sont dessinés en code. La fiche
    `fiche-images.md` dit quoi générer si on reprend.
