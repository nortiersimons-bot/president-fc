# Art bible · Président FC

Choix de Simon (30/11) : illustrations dessinées en code (SVG). Source unique : `apps/web/src/scene/art.ts`.
Planches générées par `node --experimental-strip-types apps/web/scripts/planches.ts` dans `planches/`.

## 1. Intention

Un club qu'on reconnaît d'un coup d'œil, dessiné comme une maquette d'architecte : lisible, calme et précis.
Le style est semi-réaliste : proportions justes, pas de caricature, pas de photo. Ce qui est dessiné vient de l'état
du moteur. Un détail sans cause dans le jeu ne se dessine pas.

## 2. Règles de dessin

- **Projection** : isométrique 2:1 (`iso(x, y, z)`). Toutes les emprises au sol sont dans `LOTS`.
- **Lumière** : elle vient du haut à gauche. Le dessus est clair, la face gauche moyenne, la face droite sombre (`shade`).
- **Palette** : `PAL`. Les verts sont pour les pelouses, les gris chauds pour les façades, l'orange pour les
  chantiers, le rouge pour les alertes. Les couleurs du club n'apparaissent qu'à leur place réelle : sièges du stade,
  bandeau des bureaux, toit de la boutique, tenues.
- **Trait** : pas de contour noir, les volumes se lisent par les valeurs. Les traits fins (lignes du terrain,
  échafaudage) font de 0,6 à 1,2 unité.
- **Échelle** : un personnage mesure environ 30 unités, un étage de bureau 11.

## 3. États dessinés (tous issus du moteur)

| État du moteur | Ce qui change à l'écran |
| --- | --- |
| Niveau d'un bâtiment (1 à 5) | Étages des bureaux, hauteur et toit des tribunes, nombre de terrains d'entraînement, taille de l'académie |
| État (0 à 100) | Couleurs ternies (`weather`), coulures (`grime`) sous 70, de plus en plus nombreuses à mesure que l’état baisse |
| Chantier (rénovation ou extension, avancement) | Échafaudage, bâche qui recule avec l'avancement, plots et ruban, pastille « x % » |
| Dossier ouvert sur un bâtiment | Épingle rouge « ! » au-dessus du toit |
| Usure avancée sans dossier | Épingle orange |
| Lumière du jour (`sceneView.light`) | Ciel du matin (lundi des briefings), de journée, soir de match : voile bleu, fenêtres et projecteurs allumés |
| Humeur d'un responsable (relation) | Sourcils et bouche, pastille de couleur : content ≥ 68, neutre ≥ 45, inquiet ≥ 30, contrarié en dessous |
| Personne qui attend une réponse | Bulle « … » qui pulse au-dessus d'elle, carte bordée de rouge dans « Qui est là » |
| Ce qui vient de changer | Contour doré qui pulse quatre fois, phrase « Ce qui vient de changer » |

## 4. Personnages

- Visage tiré de la même graine que les portraits existants (`portraitOf`) : teint, coiffure, barbe, lunettes et âge
  restent les mêmes d'un écran à l'autre.
- Tenue selon le rôle : survêtement aux couleurs du club et casquette pour l'entraîneur, costume sombre pour le DG,
  dossier sous le bras pour le DAF, tablette pour le DS. Le joueur porte le maillot, le supporter l'écharpe.
- Quatre humeurs lisibles à 40 px de haut. Sous cette taille, la pastille de couleur prend le relais.

## 5. Mouvement

Les animations sont rares et ont toujours une raison : une bulle qui pulse quand quelqu'un attend, un contour qui
pulse quand quelque chose vient de changer. Avec « réduire les animations », tout reste immobile et seul le contour
signale le changement.

## 6. Planches

- `planche-1-campus.png` : le campus le matin, en journée, un soir de match, et fatigué avec un chantier.
- `planche-2-batiments.png` : chaque bâtiment aux niveaux 1, 3 et 5, usé, en chantier à 10 % puis à 80 %, et le soir.
- `planche-3-personnages.png` : huit rôles, quatre humeurs, trois visages différents par rôle.

## 7. À faire

- Intérieurs : bureau présidentiel et salle du conseil, même projection, mêmes personnages.
- Foule et banderoles au stade, à partir de l'affluence réelle et de l'image auprès des supporters.
- Joueurs qui demandent du temps de jeu, présents au centre d'entraînement (deuxième situation de la tranche).
