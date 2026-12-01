# Règles graphiques et captures avant/après (0.76.0 → 0.84.0)

Les règles de dessin des scènes (projection, lumière, palette, échelle) sont dans `docs/transformation/art-bible.md`.
Elles restent valables. Ce document ajoute les règles d'interface fixées pendant la transformation, et montre le
même jeu avant et après.

## 1. Règles

### Ce que montre un lieu

1. **Le lieu d'abord, les chiffres ensuite.** Un lieu s'ouvre sur une scène ou un résumé (bureau illustré, campus,
   stade, fanions des rivaux). Les tableaux et les montants sont un niveau plus bas, dans une fiche.
2. **Tout ce qui est dessiné vient du moteur.** Une personne est sur le campus parce que l'agenda l'y met. Un siège
   est vide parce que le billet ne s'est pas vendu. Un fanion porte « € » parce que le club a été racheté. Rien n'est
   posé pour décorer.
3. **Pas de visages réalistes, pas de vraies personnes.** Les silhouettes et avatars sont génériques. Les
   propriétaires des rivaux sont décrits par leur type, jamais par leur nom. Les groupes de supporters ont des noms
   génériques.
4. **Les sources du monde réel ne sont jamais montrées au joueur.** Elles servent à construire le jeu, pas à
   l'affichage.

### Couleurs

5. **Couleurs du club à leur place réelle** : bandeau, sièges, maillots, fanions. Un texte posé sur une couleur de
   club passe par le calcul de contraste WCAG (`ink()`), qui choisit l'encre claire ou foncée.
6. **Rouge = alerte, orange = à surveiller, vert = bon.** La couleur n'est jamais seule : un mot (« alerte ») ou un
   symbole l'accompagne.
7. **Pas d'atténuation par opacité pour le texte.** Un élément « passé » ou secondaire prend `--text-2` ou une
   désaturation, pas `opacity`. L'opacité faisait tomber le contraste sous 4,5:1, surtout en thème sombre.
8. **Deux thèmes, clair et sombre**, avec les mêmes jetons (`--text`, `--text-2`, `--warn-text`, `--surface`…).

### Mise en page

9. **Téléphone d'abord** : une colonne de 320 à 767 px, sans défilement horizontal. Deux colonnes en paysage et sur
   tablette, trois sur grand écran.
10. **Cibles** : 44 px pour les actions principales, 24 px au minimum pour tout ce qui se touche.
11. **Longueur** : un espace ne doit pas dépasser environ 7 écrans de téléphone. Au-delà, on le coupe en deux espaces
    (Supporters et Presse au lot H) ou on pagine (Historique : 15 lignes, puis « Afficher les suivants »).
12. **Le focus se voit** : contour de 2 px au moins, couleur `--focus`, partout, scènes comprises.
13. **Mouvement** : tout s'arrête avec « réduire les animations ».

### Typographie

14. Titres en Barlow Condensed (capitales espacées pour les en-têtes de panneau). Texte courant dans la police
    système. Montants en chiffres tabulaires.

## 2. Avant / après

Même partie de démonstration (Oud-Heverlee Louvain, 31 juillet 2026), même téléphone simulé (390 × 844). À gauche
0.76.0, le point de départ du cahier ; à droite 0.84.0. Images dans `avant-apres/`.

| Lieu | Image | Ce qui a changé |
| --- | --- | --- |
| Bureau | `1-bureau-comparaison.png` | 0.76 ouvrait sur le campus et une liste de personnes. 0.84 ouvre sur la journée : ce qu'elle est (veille de match), les trois moments, qui est au club à chaque moment, les rendez-vous possibles et leur effet, puis « Passer à l'après-midi ». |
| Campus | `2-campus-comparaison.png` | Campus entier dans l'écran du téléphone, chaque bâtiment touchable (lot A). |
| Stade | `3-stade-comparaison.png` | Le stade est une scène : tribunes remplies selon les vrais billets vendus, vue du stade (lot D). « Supporters » et « Presse » sont deux espaces. |
| Monde | `4-monde-comparaison.png` | Deux espaces de plus visibles dès l'ouverture : Rivaux et Anciens joueurs (puis Histoire, lot G). |
| Finances | `5-finances-comparaison.png` | Bureau du DAF ; plan de licence quand une saison de licence est en cours (lot F). |

Les captures de chaque lot, à toutes les largeurs, sont dans `captures-lotE/` à `captures-lotH/` et dans
`apps/web/e2e/captures-transformation/`.

## 3. Ce qui n'a pas été fait

- **Aucune nouvelle image générée** depuis le lot A (choix de Simon : avancer avec les images actuelles). Le bureau,
  la salle du conseil, la presse et le monde sont dessinés en code.
- **Personne d'autre que les parcours automatiques n'a regardé les captures** : aucun regard extérieur sur le style.
