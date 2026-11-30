# ADR · Moteur de rendu de la scène du club

Date : 30 novembre 2026. Statut : décidé.

## Question

La stratégie de transformation propose React pour les fenêtres et Phaser pour les lieux, « à prototyper et décider
par la mesure ». Faut-il ajouter Phaser, ou dessiner les lieux en SVG dans le DOM, avec React ?

## Ce qui a été construit pour décider

Deux versions du même campus, sur la même partie (sauvegarde `e2e/demo/bel-campus.json`), avec les mêmes dessins
(chaînes SVG de `apps/web/src/scene/art.ts`) et les mêmes gestes : toucher un bâtiment ou une personne ouvre les
mêmes fenêtres React, qui passent par `runCommand`.

- **SVG** : `scene/CampusScene.tsx`. Bâtiments, personnes, alertes et zones tactiles sont des éléments SVG du DOM.
- **Phaser 4.2.1** : `scene/PhaserCampus.tsx`, chargé à la demande avec `?scene=phaser`. Les dessins deviennent des
  textures (rendues à la densité de l'écran), les zones tactiles sont des polygones Phaser, on glisse pour se déplacer.

## Mesures

Script `e2e/bench-scene.cjs` : Pixel 7 émulé (412 px, écran tactile), processeur ralenti 4 fois, trois
chargements à froid de la page, valeurs médianes. Résultats bruts : `bench-scene.txt`.

| | SVG (DOM) | Phaser |
| --- | --- | --- |
| JavaScript ajouté | 0 (déjà dans le paquet principal, quelques ko) | 1 368 ko (357 ko compressés) |
| Page prête, scène affichée | 334 ms | 1 850 ms |
| Images par seconde au repos / en se déplaçant | 60 / 60 | 60 / 60 |
| Images de plus de 50 ms pendant le déplacement | 0 | 0 |
| Mémoire JavaScript | 16,7 Mo | 22,5 Mo |
| Toucher une personne → conversation ouverte | 141 ms | 353 ms |
| Netteté | vectorielle à tout zoom | textures floues si la densité change, à refaire à chaque changement d'état |
| Accessibilité | rôles, libellés, Tab et Entrée natifs | à doubler par une couche DOM invisible |
| Tests de bout en bout | sélecteurs sur les bâtiments et les personnes | coordonnées dans un canevas |

Captures : `planches/adr-svg.png`, `planches/adr-phaser.png`.

## Décision

**SVG dans le DOM, avec React.** Phaser n'est pas retenu pour les lieux.

Raisons, dans l'ordre :

1. Le campus est une scène presque immobile : quelques dizaines d'objets, des états qui changent quand le moteur
   avance, pas une boucle de jeu. Phaser n'apporte rien que la mesure voie (60 images par seconde des deux côtés).
2. Phaser coûte 1,4 Mo de JavaScript et ralentit l'arrivée de la scène de 1,5 seconde sur un téléphone moyen.
3. Le SVG reste net, accessible au clavier et aux lecteurs d'écran, et testable par sélecteurs. Avec Phaser, il
   faudrait reconstruire ces trois points.
4. Les dessins sont des chaînes SVG pures : si un lieu demande un jour beaucoup d'animation (jour de match, foule),
   ils pourront devenir des textures sans être redessinés. Le prototype reste dans le dépôt, hors du cache
   hors-ligne, pour refaire la mesure à ce moment-là.

## Limites de la mesure

- Navigateur sans tête sur un serveur, pas un vrai téléphone : le ralentissement du processeur imite un appareil
  moyen, mais ni le processeur graphique ni la batterie ne sont mesurés.
- La fréquence d'images est plafonnée à 60 : les deux versions l'atteignent, l'écart réel n'est pas visible.
- Le prototype Phaser est minimal (pas d'animation de chantier, pas de mise à jour sans recréer la scène). Une
  version aboutie serait plus lourde, pas plus légère.

## Conséquences

- Les lieux suivants (bureau, salle du conseil, stade) seront dessinés de la même façon : `art.ts` pour le dessin,
  un composant React par lieu, des zones tactiles SVG, les fenêtres du niveau 2 en React.
- Les animations restent en CSS et respectent « réduire les animations ».
