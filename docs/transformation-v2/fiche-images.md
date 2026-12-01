# Fiche des images à générer

Choix de Simon (1/12) : vous générez les images avec l'outil de votre choix, je les intègre. Tant qu'une image
manque, le jeu garde le dessin SVG actuel à sa place : rien ne casse, et vous pouvez livrer par petits lots.

Commencez par le **lot 1** (bureau, campus, portraits). Il suffit à transformer l'écran d'arrivée.

## 1. Comment me les envoyer

- Déposez les fichiers dans le fil (ou dans le dossier du projet). Nommez-les exactement comme dans les tableaux.
  Si le nom manque, je retrouverai l'image à sa description.
- Formats acceptés : PNG ou WebP. Je les recompresse et je les charge à la demande, lieu par lieu.
- « Fond transparent » veut dire PNG avec transparence. Si votre outil ne sait pas faire, générez sur un fond
  uni vert vif (#00FF00) et je détourerai.
- Une image ratée ou incohérente avec les autres ne sert à rien : mieux vaut la régénérer que la livrer.

## 2. Style commun (à coller au début de chaque demande)

> Illustration de jeu vidéo de gestion, style semi-réaliste peint numériquement, propre et lumineux, comme une
> maquette d'architecte vivante. Lumière douce de fin de matinée venant de la gauche, ombres portées légères.
> Couleurs naturelles et légèrement désaturées. Détails crédibles d'un club de football professionnel belge de taille
> moyenne : briques, béton, verre, pelouses entretenues, mobilier de bureau sobre. Aucun texte lisible, aucun logo,
> aucune marque, aucune personne réelle. Pas de photo, pas de 3D plastique, pas de style dessin animé.

Règles qui valent pour toutes les images :

- **Pas de couleurs de club** : sièges, maillots, drapeaux et panneaux en **gris clair neutre**. Le jeu y pose
  lui-même les couleurs du club du joueur (bleu pour Genk, mauve pour Anderlecht, etc.).
- **Pas de texte ni de logo** dans l'image : le jeu ajoute les noms, les sponsors et les panneaux.
- **Pas de personnes dans les décors** : les personnes sont des images séparées, que le jeu place selon leur
  planning. Une foule lointaine est la seule exception (stade).
- Même cadrage pour toutes les variantes d'un même lieu, pour que le jeu puisse passer de l'une à l'autre.

## 3. Lot 1 · Bureau, campus, portraits

### Bureau présidentiel (écran d'arrivée)

Cadrage : vue intérieure de face, légèrement plongeante, comme si l'on entrait dans la pièce.
Deux formats par image : **portrait 1080 × 1920** (téléphone) et **paysage 1920 × 1080** (tablette, ordinateur).

| Fichier | Contenu | Variantes |
| --- | --- | --- |
| `bureau-matin` | Bureau du président : grand bureau en bois sombre au centre, fauteuil, deux chaises visiteurs devant, pile de dossiers, téléphone, lampe, grande fenêtre derrière avec vue sur un terrain d'entraînement, étagère avec trophées sans inscription, écran mural éteint, porte à droite | `-matin` (lumière douce), `-journee`, `-soir` (lampe allumée, fenêtre bleu nuit, projecteurs au loin) |
| `bureau-pile` | Uniquement la pile de dossiers vue de face, fond transparent, 800 × 600 | 3 hauteurs : `-1` (2 dossiers), `-2` (5), `-3` (10 et plus) |

### Campus (vue d'ensemble)

Cadrage : vue aérienne isométrique en 3/4 (angle de 30°), tout le campus visible, marge autour.
Formats : **portrait 1080 × 1620** et **paysage 1920 × 1200**.

| Fichier | Contenu |
| --- | --- |
| `campus-journee` | Stade de 10 000 à 15 000 places au fond à gauche (tribunes couvertes, sièges gris clair), centre d'entraînement à droite (deux terrains, un pavillon bas avec vestiaires), bâtiment de bureaux de 3 étages devant à gauche, académie en briques avec un petit terrain au centre, petit centre médical et boutique en bas à droite, parking, allées, arbres |
| `campus-soir` | Même cadrage, soir de match : projecteurs allumés, fenêtres éclairées, ciel bleu nuit |
| `campus-matin` | Même cadrage, lumière dorée rasante, rosée sur les pelouses |

Bâtiments isolés, même angle, fond transparent, 1024 × 1024 chacun : le jeu les superpose pour montrer niveau,
usure et chantier.

| Fichier | Variantes |
| --- | --- |
| `bat-stade` | `-n1` petit stade (une tribune couverte), `-n3` (quatre tribunes, deux couvertes), `-n5` (stade fermé moderne) |
| `bat-entrainement` | `-n1` (un terrain, préfabriqué), `-n3` (deux terrains, pavillon), `-n5` (quatre terrains, centre moderne vitré) |
| `bat-bureaux` | `-n1` (2 étages), `-n3` (3 étages), `-n5` (5 étages vitrés) |
| `bat-academie` | `-n1`, `-n3`, `-n5` |
| `bat-medical`, `bat-boutique` | `-n1`, `-n3` |
| Pour chacun ci-dessus | **`-use`** : même bâtiment, façades ternies, fissures, taches d'humidité ; **`-chantier`** : même bâtiment sous échafaudage orange, bâches, barrières de chantier |

### Portraits (personnes du club)

Les noms et les postes sont inventés par le jeu ; il faut donc une **banque de visages** que le jeu attribue de façon
stable (une personne garde toujours le même visage). Aucune ressemblance avec une personne réelle.

Format : buste de face, épaules incluses, fond transparent, **1024 × 1024**. Même éclairage, même cadrage, même
taille de tête pour tous.

| Fichier | Qui | Nombre |
| --- | --- | --- |
| `visage-h-01` à `visage-h-16` | Hommes de 30 à 65 ans, origines variées (Europe de l'Ouest, Afrique centrale et de l'Ouest, Maghreb, Europe de l'Est, Méditerranée), coiffures, barbes et lunettes variées | 16 |
| `visage-f-01` à `visage-f-08` | Femmes de 30 à 60 ans, même diversité | 8 |
| `visage-j-01` à `visage-j-12` | Jeunes joueurs de 17 à 24 ans, même diversité | 12 |

Tenue : **neutre, sans couleur de club** (chemise blanche et veste gris anthracite pour les dirigeants, polo gris
pour le staff sportif, t-shirt d'entraînement gris clair pour les joueurs). Le jeu ajoute un liseré, une
écharpe ou un écusson aux couleurs du club.

Expressions, **si votre outil sait garder le même visage** : pour chaque portrait, `-content`, `-inquiet` et
`-fache` en plus du neutre. Si l'outil change le visage, ne le faites pas : le jeu montrera l'humeur autrement.

### Silhouettes en pied (pour les placer dans les lieux)

Même personnes que les portraits si possible, sinon génériques. Debout, de trois quarts, fond transparent,
**512 × 1024**.

| Fichier | Contenu | Nombre |
| --- | --- | --- |
| `pied-dirigeant-01` à `-06` | Costume sombre, posture droite ; une tient un dossier, une une tablette | 6 |
| `pied-coach-01` à `-03` | Survêtement gris, sifflet, casquette | 3 |
| `pied-joueur-01` à `-06` | Tenue d'entraînement gris clair | 6 |

## 4. Lot 2 · Stade et jour de match (après le lot 1)

| Fichier | Contenu | Format |
| --- | --- | --- |
| `stade-exterieur-journee` / `-soir` | Façade du stade, parvis, entrée des supporters, guichets | 1080 × 1920 et 1920 × 1080 |
| `stade-interieur-vide` | Vue depuis la tribune présidentielle : pelouse, trois tribunes vides aux sièges gris clair | idem |
| `stade-interieur-foule-25`, `-50`, `-75`, `-100` | Même cadrage, tribunes remplies à 25, 50, 75 et 100 %, foule lointaine aux vêtements gris et neutres | idem |
| `stade-interieur-soir` | Même cadrage, projecteurs allumés, tribunes à 75 % | idem |
| `loge` | Intérieur d'une loge VIP avec baie vitrée sur le terrain | idem |

## 5. Lot 3 · Salle du conseil, presse, vie associative

| Fichier | Contenu | Format |
| --- | --- | --- |
| `conseil` | Salle du conseil : grande table ovale, 8 sièges vides, écran au mur, dossiers posés, verres d'eau | 1080 × 1920 et 1920 × 1080 |
| `presse` | Salle de conférence de presse : estrade avec table et deux micros, panneau de fond neutre, rangées de chaises, caméras au fond | idem |
| `vestiaire` | Vestiaire : bancs, casiers, maillots gris accrochés, tableau tactique effacé | idem |
| `association` | Local de supporters : murs couverts d'écharpes grises, comptoir, tables, tambour, drapeaux roulés | idem |
| `academie-interieur` | Salle de l'académie : bureau de l'éducateur, vue sur un terrain de jeunes | idem |

## 6. Ce que le jeu fera avec ces images

- **Couleurs du club** : il teinte les zones neutres (sièges, drapeaux, liserés), et il ajoute les écussons, les
  banderoles et les panneaux de sponsors.
- **Placement des personnes** : il pose les silhouettes selon le planning du jour (qui est là, à quel moment).
- **Zones tactiles** : il ajoute par-dessus des zones invisibles, accessibles au clavier et aux lecteurs d'écran.
- **États** : il passe d'une variante à l'autre selon le moteur (niveau, usure, chantier, moment de la journée,
  affluence réelle).
