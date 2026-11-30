# Feuille de route de la transformation

État au 1er décembre 2026, après la nuit du 30/11. Un lot à la fois, chacun testé dans le navigateur et capturé.

## Fait

| Étape | Livrable | Preuve |
| --- | --- | --- |
| 0. Audit | `audit.md`, `carte-systemes.md`, `risques.md` | banc de 5 saisons (`banc-5-saisons.txt`) |
| 1. Expérience cible | `experience.md` (lieux, boucles, tranche verticale) | — |
| 2. Direction artistique | `art-bible.md`, trois planches | `planches/` |
| 3. Choix technique | `adr-scene.md` : SVG dans le DOM, pas de Phaser | `bench-scene.txt`, `planches/adr-*.png` |
| 4. Commandes typées | `scene.ts` (vue des lieux, conversations), `commands.ts` (`runCommand`) | `test/scene.test.ts` |
| 5. Tranche verticale | campus en scène, 6 personnes à leur poste, conversations, dossier d'usure à 3 choix, conséquences visibles | `e2e/tr-campus.cjs` vert à 320, 360, 390, 430, 768, 1024 et 1440 px |

## Prochains lots, dans l'ordre

1. **Deuxième situation de la tranche : un jeune qui réclame du temps de jeu.** Les joueurs concernés apparaissent
   au centre d'entraînement. On parle avec le jeune et avec l'entraîneur, puis on choisit entre trois options :
   le prêter, demander à l'entraîneur de le faire jouer, ou lui promettre du temps de jeu. Les effets passent par
   les ambitions et les engagements existants.
2. **Le bureau présidentiel en scène** (niveau 1) : la pile de dossiers, le visiteur du jour, le briefing du lundi.
   Il remplace la liste « Sur votre bureau ».
3. **Le stade en scène** : remplissage d'après l'affluence réelle du dernier match, chantiers par tribune, groupes
   de supporters et leur humeur.
4. **Salle du conseil** : actionnaires assis, positions divergentes, réunion en cours.
5. **Rythme quotidien** : une à trois personnes qui attendent chaque jour, et l'avance « Jour » mise en avant.
6. **Équilibrage** : sauvetage de la licence par apport en fonds propres (constaté au banc de 5 saisons), puis
   fréquence des dossiers.

## Hors du périmètre de cette nuit

- Test sur un vrai téléphone Android, et test humain « comprendre en moins de deux minutes ». Le critère a été
  vérifié par un parcours automatisé et des captures, pas par une personne.
- Les autres lieux restent les écrans de gestion actuels, accessibles comme avant.
