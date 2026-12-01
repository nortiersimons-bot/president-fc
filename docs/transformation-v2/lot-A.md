# Lot A · Tranche fiable (0.77.0)

Rapport du lot A du cahier « Audit 0.76 et transformation complète ». Ce qui est écrit ici a été vérifié dans un
navigateur (Chromium, Playwright) aux largeurs indiquées. **Rien n'a été testé sur un vrai téléphone** : ce sera fait
par Simon à la fin des lots (choix du 1/12, « j'enchaîne, vous testez à la fin »).

## Ce qui change pour le joueur

| Avant (0.76) | Maintenant (0.77) |
| --- | --- |
| Sur téléphone, le campus faisait 620 px de large : il fallait le faire défiler de côté | Le campus entier tient dans l'écran, de 320 à 1440 px ; boutons **+**, **−** et « Vue d'ensemble », glisser pour se déplacer quand on a zoomé |
| Personnes serrées : à 320 et 390 px, toucher le directeur général ouvrait parfois le directeur financier | Zones tactiles de 44 px au moins, écartées tant qu'elles se recouvrent |
| À 360 px, la personne debout devant la boutique la cachait entièrement | Chaque bâtiment garde une zone libre qui l'ouvre (contrôlé à chaque largeur) |
| Campus dessiné en SVG | Campus peint (première image de Simon), même géométrie de jeu ; le dessin SVG reste en secours si une image manque ou est incomplète |
| Fiche d'un lieu : texte seul | Fiche d'un lieu : l'illustration du bâtiment dans son état réel (chantier, usure, sinon le niveau livré le plus proche) quand elle existe |
| « Attend : … » répété pour chaque personne d'un même dossier | Le sujet est écrit une fois ; les autres personnes affichent « Même dossier que … » |
| Captures avec le bandeau « Partie importée » | Les parcours rechargent la page après l'import (ce qui teste aussi la reprise) et vérifient qu'aucun bandeau n'est à l'écran |

## Preuves

Parcours (tous verts le 1/12) :

- `e2e/tr-campus.cjs` à 320, 360, 390, 430, 768, 1024 et 1440 px. Il vérifie : six bâtiments touchables, campus
  entier dans le cadre (0 élément hors cadre, aucun défilement), zones de personnes ≥ 44 px sans recouvrement, chaque
  bâtiment avec une zone libre, zoom ×2, déplacement puis vue d'ensemble, conversation, dossier à trois choix, choix
  exécuté, scène qui change, « Pourquoi ? » au journal, rendez-vous, fiche du stade avec son image chargée.
- `e2e/tr-jeune.cjs` aux mêmes sept largeurs (le jeune qui réclame du temps de jeu).
- `e2e/tr-images.cjs` à 360 et 1280 px : sans manifeste → SVG ; entrée incomplète → SVG ; entrée complète → image,
  format portrait ou paysage selon l'écran, bâtiments touchables, 44 px, rien hors cadre. L'image y est un gabarit
  servi par interception réseau : le test ne dépend pas des images livrées.
- Recette, tranche verticale, reconstruction lot A et parcours complet sur téléphone : verts (aucune régression).
- Moteur : 369 tests verts.
- CI : `tr-campus` (320, 390, 1280), `tr-jeune` (390) et `tr-images` (360, 1280) ajoutés au socle de chaque push.
  La CI n'est pas une preuve à elle seule : elle rejoue ces parcours, elle ne remplace pas un essai humain.

Captures : `apps/web/e2e/captures-transformation/` (`*-01-campus`, `*-02-campus-zoom`, `*-08-lieu-stade`,
`*-images-gabarit`).

## Banc de la scène corrigé

`e2e/bench-scene.cjs` comptait des octets en double et faisait défiler un conteneur qui n'existe plus. Il compte
maintenant chaque fichier JavaScript une fois, cache désactivé, et se déplace dans la scène par zoom et glisser.
Pixel 7 émulé, processeur ralenti 4 fois, deux passages :

| | SVG | Phaser |
| --- | --- | --- |
| JavaScript chargé | 1 358 Kio (2 fichiers) | 2 697 Kio (4 fichiers) |
| Chargement | 436 ms | 1 546 ms |
| Images/s au repos et en déplacement | 60 / 60 | 60 / 60 |
| Toucher → conversation | 103 ms | 149 ms |

L'écart de l'ADR (1 368 contre 2 688 Kio) est donc confirmé et expliqué : 2 688 Kio est le total de la page Phaser,
1 368 Kio ce que Phaser ajoute. La décision SVG/DOM tient.

## Images : chaîne de chargement

- `public/art/manifest.json` déclare chaque image et, pour un lieu, sa géométrie en pixels de l'image (zones des
  bâtiments, alertes, postes des personnes, bord du terrain, taille d'une personne).
- `src/scene/geometry.ts` ramène ces pixels aux unités du jeu : la scène ne sait pas si elle affiche un dessin ou
  une image. Une entrée incomplète est ignorée.
- Les images ne sont pas dans le précache de l'application (premier lancement inchangé, 1,58 Mo). Elles sont
  chargées à la demande et gardées ensuite pour le jeu hors ligne (Workbox, 90 jours, 80 images).

## Limites connues

- Le campus peint ne montre pas le niveau, l'usure ni les chantiers sur les bâtiments eux-mêmes : ces états restent
  signalés par les pastilles (chantier en %, usure, dossier) et par la fiche du lieu, qui montre l'image du bâtiment
  dans son état. Le dessin SVG les montrait directement ; c'est le prix de l'illustration unique.
- Le soir, faute d'image du soir au même cadrage, la même image est assombrie.
- Sur téléphone, l'image paysage est utilisée (pas encore de version portrait) : le campus est petit, le zoom aide.
- Les personnes sur le campus restent dessinées (SVG) : une silhouette peinte unique pour cinq dirigeants les
  rendrait identiques.
- P2-3 (vide à droite du bandeau du Bureau à 1440 px) est reporté au lot C : l'écran d'arrivée devient le bureau
  présidentiel.
