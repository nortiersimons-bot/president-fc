# Lot H · Finition : navigation, accessibilité, sauvegardes, premiers pas (0.84.0)

Vérifié dans un navigateur (Chromium) et par le moteur ; **rien n'a été testé sur un vrai téléphone, et aucune
personne n'a joué à cette version**. Aucune nouvelle image.

Critère du cahier : « Recette complète et rapport transparent ».

## Ce qui change pour le joueur

### Premiers pas

Une nouvelle partie affiche sur le bureau une carte « Premiers pas » avec cinq gestes :

1. faire avancer la journée ;
2. parler à un responsable ;
3. prendre un rendez-vous ;
4. trancher une décision ;
5. vivre un jour de match.

Chaque geste se coche quand **le moteur l'a enregistré** : date ou moment changé, entretien noté, rendez-vous dans
l'agenda, décision au journal, match joué. Ouvrir un écran ne coche rien. « Y aller » mène au bon lieu. « Masquer
ces conseils » retire la carte pour de bon. Une partie d'avant 0.84.0 n'en a pas, et rien n'est inventé.

### Moins de panneaux empilés

- **« Supporters et presse »** est coupé en deux espaces : **Supporters** (6,6 écrans de téléphone au lieu de 10)
  et **Presse et relations** (salle de presse, relations entre présidents, engagements). Le briefing qui parle de
  presse mène directement au nouvel espace.
- **Historique** : 15 lignes, puis « Afficher les N suivants ». On passe de 14,9 à 4,2 écrans.
- **Bureau** : le journal montre les 4 dernières entrées. Le journal complet reste accessible.

### Lisible par tous

- **Contrastes** corrigés (WCAG AA) dans l'effectif, le calendrier, les anciens joueurs, le stade, les supporters et
  le bureau.
  - Les textes « passés » ne sont plus atténués par opacité.
  - Un texte posé sur la couleur d'un club passe par un calcul de contraste.
- **Thème sombre** : le texte secondaire des rendez-vous du stade était trop pâle (3,57:1). C'est corrigé.
- **Lecteur d'écran** :
  - les avatars décoratifs sont masqués ;
  - la carte du territoire n'imbrique plus de contrôles ;
  - les premiers pas disent « fait » ou « à faire ».
- **Toucher** : cases à cocher et curseurs d'au moins 24 px.
- **Clavier** : les zones du bureau illustré gardent un contour de focus visible, même avec « réduire les
  animations ».

## Ce qui vient du moteur

- `packages/engine/src/firstSteps.ts` :
  - `firstSteps(c)` lit l'état réel : date, moment, `lastMet`, journal de l'agenda, journal causal, propositions,
    matchs joués ;
  - `dismissFirstSteps(c)` masque la carte.
- Le champ optionnel `Career.firstSteps` (`{ start, dismissed? }`) est posé par `newCareer` seulement.
- `briefing.ts` : la presse mène à `club:press`.

## Preuves

**Tests moteur**

- `test/firstSteps.test.ts`, 3 tests :
  - une nouvelle partie démarre à 0 sur 5 ;
  - chaque geste se coche par l'action réelle ;
  - une partie sans le champ n'a pas de premiers pas.
- **Suite complète** : 408 tests verts. Le typecheck et le build passent.

**Parcours navigateur `e2e/tr-sauvegardes.cjs`** (port 4211). Il vérifie dans l'interface par lieux :

1. une nouvelle partie : la carte est là, à 0 sur 5, avec cinq gestes et cinq « Y aller » ;
2. « Moment suivant » coche le premier geste ; « Y aller » ouvre l'agenda ;
3. après fermeture et réouverture du navigateur : même date, même moment, même progression ;
4. un export puis un import dans un navigateur vierge : même date, même progression ;
5. « Masquer » retire la carte, qui ne revient pas après rechargement ;
6. les sauvegardes **0.39.0** (schéma 3), **0.42.0** (schéma 5) et **0.83.0** :
   - elles s'ouvrent dans le bureau, sans message d'erreur ni premiers pas inventés ;
   - on peut continuer à jouer sans erreur JavaScript.

**Audit d'accessibilité et de performance `e2e/audit-h.cjs`** (port 4210). Il passe par chaque espace de chaque
lieu, soit 19 écrans. Il vérifie :

- axe-core, règles WCAG 2.1 A et AA ;
- les contrôles sans nom, les cibles de moins de 24 px, le défilement horizontal ;
- le focus clavier ;
- la performance avec le processeur ralenti 4 fois.

Il échoue maintenant s'il trouve un défaut. Résultats dans `accessibilite-performance.md`, JSON dans `audit-lotH/`.

| Taille | Défauts | Focus clavier |
| --- | --- | --- |
| 390 × 844 | 0 | 24/24 |
| 390 × 844 sombre, animations réduites | 0 | 24/24 |
| 430 × 932 | 0 | 24/24 |
| 844 × 390 (paysage) | 0 | 24/24 |
| 1440 × 900 | 0 | 24/24 |

**Recette** : tous les parcours de la transformation (tr-sauvegardes, tr-monde, tr-licence, tr-lieux, tr-bureau,
tr-stade, tr-campus, tr-journee, tr-jeune, tr-images) ont été passés à **390 × 844**, **430 × 932** et en **paysage
844 × 390**. p5-tranche, rc-lotA, rc-parcours et recette ont été passés à 390 px. Les résultats sont dans la section
« Recette » plus bas.

**CI** : une étape « Finition » lance tr-sauvegardes (320 et 1280) et l'audit (390, clair, puis sombre avec
animations réduites).

## Recette

Les parcours ont été lancés l'un après l'autre sur le build 0.84.0.

| Parcours | 390 × 844 | 430 × 932 | Paysage 844 × 390 |
| --- | --- | --- | --- |
| tr-sauvegardes | vert (voir plus bas) | vert | vert |
| tr-monde, tr-lieux, tr-bureau, tr-stade, tr-campus, tr-journee, tr-jeune | vert | vert | vert |
| tr-licence | vert | vert | vert (voir plus bas) |
| tr-images | vert | vert | **échec, puis corrigé**, puis vert |
| p5-tranche, rc-lotA, rc-parcours | vert | — | — |
| recette (ancienne interface, ses propres largeurs) | vert | — | — |

tr-sauvegardes est aussi vert à 320 et 1280 px. Trois incidents, dits tels quels :

1. **tr-images en paysage : vrai défaut, corrigé.** Les zones tactiles des personnes du campus tombaient à 27 px.
   - Cause : en paysage, l'illustration est limitée par la hauteur (68 % de l'écran), mais l'échelle était calculée
     sur la largeur.
   - Correction : l'échelle prend maintenant la plus petite des deux.
   - Vérification : tr-images, tr-campus et tr-jeune sont verts en paysage (44 px), à 320 et à 390 px.
2. **tr-sauvegardes à 320 et 390 px dans l'enchaînement : délai dépassé à l'ouverture.** Le parcours est vert à 320,
   390 et 1280 px quand on le relance seul, sans modification. Cause probable : un second serveur de prévisualisation
   que j'avais lancé en parallèle pour les captures avant/après. Vite refuse deux serveurs du même projet. Ce n'est
   pas prouvé pour le premier lancement à 390 px.
3. **tr-licence en paysage : délai dépassé.** Même cause probable que le point 2. Le parcours est vert en paysage
   quand on le relance seul.

Captures dans `captures-lotH/`, dont le dossier `paysage/`.

## Limites

- **Aucun vrai téléphone.** Checklist exacte : `checklist-android.md`.
- **Aucun test humain.** Protocole : `protocole-test-humain.md`.
- **axe-core ne voit qu'une partie des problèmes.** TalkBack et VoiceOver n'ont pas été essayés.
- **Le script principal pèse 467 Ko compressés.** Il n'est pas découpé par lieu.
- **Le geste retour d'Android ne ferme pas les fiches.** Il n'est pas branché sur l'historique du navigateur.
- **Les premiers pas sont une aide, pas un tutoriel.** Ils ne montrent pas l'écran du doigt et ne bloquent rien.
  Qu'ils suffisent à un nouveau joueur, seul le test humain le dira.
