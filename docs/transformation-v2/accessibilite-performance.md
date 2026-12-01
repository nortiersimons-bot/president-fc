# Rapport d'accessibilité et de performance (0.84.0)

Mesuré dans Chromium (Playwright) par `apps/web/e2e/audit-h.cjs`, sur la partie de démonstration `bel-monde.json`
(Westerlo, deux saisons jouées). **Rien n'a été mesuré sur un vrai téléphone** : voir `checklist-android.md`.

## Méthode

Le script visite chaque espace de chaque lieu, soit 19 écrans. Pour chacun, il mesure :

- **axe-core 4.10.3**, règles WCAG 2.1 A et AA (contrastes, noms, rôles, structure) ;
- le **défilement horizontal** ;
- les **contrôles sans nom** (bouton, lien ou champ qu'un lecteur d'écran ne peut pas annoncer) ;
- les **cibles tactiles de moins de 24 px** (critère WCAG 2.2 « taille de cible minimale ») ;
- le **nombre de panneaux** et la **hauteur en écrans**, pour suivre la règle « ne pas noyer le joueur ».

Ensuite, il fait 24 tabulations depuis le bureau et vérifie que chaque arrêt a un focus visible (contour, ombre ou
bordure pleine d'au moins 2 px). Enfin, il mesure la **performance avec le processeur ralenti 4 fois** (proche d'un
téléphone d'entrée de gamme) : reprise d'une partie, passage au moment suivant, mémoire JavaScript, nombre de nœuds.

Relancer : `npm run build -w @president-fc/web && W=390 OUT=dossier node apps/web/e2e/audit-h.cjs`. Options :
`H=…` pour la hauteur, `DARK=1` pour le thème sombre, `RM=1` pour « réduire les animations ».

## Résultats

### Avant et après les corrections du lot H (390 × 844)

| Mesure | Avant | Après |
| --- | --- | --- |
| Écrans avec un défaut axe | 7 sur 19 | **0 sur 19** |
| Défauts de contraste (axe) | effectif, calendrier, anciens joueurs, stade, supporters, bureau | **aucun** |
| Images SVG sans nom (avatars) | oui | **non** (décoratifs masqués, les autres nommés) |
| Contrôles imbriqués (carte du territoire) | oui | **non** |
| Cibles < 24 px | cases à cocher dans 4 écrans | **aucune** |
| Focus visible au clavier | 24/24 | 24/24 |
| Écran le plus long | Historique : 14,9 écrans | Historique : **4,2** (15 lignes, puis « Afficher les suivants ») |
| Supporters | 10 écrans | **6,6** (la presse a son propre espace : 3,7) |
| Bureau, accueil | 5,3 écrans | **4,7** (journal limité à 4 entrées sur l'accueil) |

### Toutes les tailles (après corrections)

| Taille | Défauts axe | Sans nom | Cibles < 24 px | Défilement horizontal | Focus clavier |
| --- | --- | --- | --- | --- | --- |
| 390 × 844 (clair) | 0 | 0 | 0 | aucun | 24/24 |
| 390 × 844 (sombre, animations réduites) | 0 après correction (2 avant, voir plus bas) | 0 | 0 | aucun | 24/24 |
| 430 × 932 | 0 | 0 | 0 | aucun | 24/24 après correction |
| 844 × 390 (téléphone en paysage) | 0 | 0 | 0 | aucun | 24/24 après correction |
| 1440 × 900 | 0 | 0 | 0 | aucun | 24/24 |

Deux défauts n'apparaissaient qu'avec ces réglages, et ils sont corrigés :

- **Thème sombre** : le texte secondaire des boutons « Recevoir les supporters » et « Recevoir les partenaires »,
  atténué par une opacité de 80 %, tombait à un contraste de 3,57:1. Pour ce texte, l'opacité a été retirée partout
  (stade, rendez-vous, conversations).
- **Animations réduites** : les zones du bureau illustré (campus, bureau, salle du conseil, prochain match) perdaient
  leur contour de focus. Elles ont maintenant un contour plein de 3 px.

Les largeurs 320, 360, 768, 1024 et 1280 px sont couvertes par les parcours de chaque lot (voir `lot-A.md` à
`lot-G.md`).

### Performance (processeur ÷ 4)

| Mesure | 390 px | 1440 px |
| --- | --- | --- |
| Reprise d'une partie (chargement, décodage, premier affichage du bureau) | 0,6 à 1,2 s selon le lancement | 0,7 s |
| Moment suivant (matin → après-midi) | 0,4 à 0,6 s | 0,4 s |
| Mémoire JavaScript | 18 Mo | 19 Mo |
| Nœuds du document, bureau | 510 | 510 |

Les durées varient d'un lancement à l'autre sur la même machine (de 591 à 1 216 ms pour la reprise à 390 px). Ce sont
des ordres de grandeur, pas des garanties.

**Poids téléchargé** :

- script principal : 1,48 Mo, soit 467 Ko compressé ;
- styles : 153 Ko, soit 28 Ko compressé ;
- polices : environ 130 Ko.

Le prototype Phaser (1,4 Mo) n'est jamais chargé en jeu. Il ne sert qu'avec `?scene=phaser`, et il est exclu du cache
hors ligne. Les illustrations du lot A ne sont chargées que dans le lieu qui les montre.

## Ce qui est en place

- **Clavier** : tout se fait à la tabulation. Les fiches gardent le focus, se ferment par Échap et rendent le focus au
  bouton d'origine. Les onglets des espaces sont des `tablist`.
- **Lecteur d'écran** :
  - les signaux du bureau disent « bon », « à surveiller » ou « alerte » en plus de la couleur ;
  - les premiers pas disent « fait » ou « à faire » ;
  - les fanions et les personnes ont un nom ;
  - les badges de la barre disent « N en attente ».
- **Animations réduites** : le campus, les fanions et les bulles s'arrêtent avec `prefers-reduced-motion`.
- **Contrastes** :
  - les couleurs de club écrites sur un fond de club passent par un calcul de contraste WCAG ;
  - les textes « passés » ne sont plus atténués par opacité.
- **Toucher** :
  - les cibles principales font 44 px ;
  - les cases et curseurs font au moins 24 px.

## Limites

- **Pas de vrai téléphone, pas de vrai lecteur d'écran.** axe-core détecte environ un tiers des problèmes
  d'accessibilité. TalkBack et VoiceOver n'ont pas été essayés.
- **Le script principal est gros** (467 Ko compressé). Un découpage par lieu le réduirait. Ce n'est pas fait.
- **Graphiques** : les graphiques (histoire de la division, courbes) ont un titre et un résumé, mais ne se lisent pas
  point par point au clavier.
- **Rapports conservés** : les JSON de cet audit sont dans `audit-lotH/`.
