# Phase 5 · Direction artistique

Deux directions sont codées dans le jeu, derrière l'option « Interface » du menu (Actuelle, Nouvelle A, Nouvelle B).
Simon choisit la direction retenue ; l'autre sera retirée. Elles partagent la structure (lieux, centre de commandement,
composants) et diffèrent par le langage visuel et le héros de l'accueil.

## Fondations gardées de la phase 4

Jetons de couleur clair/sombre (`styles.css` § 1), cibles de 44 px, focus visible, mouvement réduit, chiffres tabulaires,
couleurs du club écrites par l'application (`--club`, et en phase 5 `--club-a`, `--club-b`).

## A · « Soir de match »

- **Références** : habillage des diffusions de football (bandeaux, plaques de score, chiffres géants). Aucune copie d'une chaîne existante.
- **Typographie** : Barlow Condensed (OFL, intégrée hors ligne) en capitales pour les titres, les chiffres-clés et les boutons d'action ; police système pour le texte.
- **Formes** : angles vifs (rayon 4 px), filets de couleur du club en haut des tuiles, bandeau diagonal aux deux couleurs du club pour le classement.
- **Héros** : scène du stade en silhouette (tribunes, pylônes, faisceaux), affiche du prochain match en plaque de diffusion. Toujours sombre, même en thème clair, comme une image de télévision.

## B · « Salle du conseil »

- **Références** : jeux de stratégie et de gestion haut de gamme, dossiers de conseil d'administration.
- **Typographie** : police système en graisse forte pour les titres ; Barlow Condensed seulement pour les chiffres-clés.
- **Formes** : rayons doux (12 px), onglets en pilule, dossiers en pile (ombre en épaisseur), liseré vertical aux couleurs du club.
- **Héros** : plan isométrique du club. Chaque bâtiment est un lieu (Stade, Sport, Recrutement, Finances, Direction), porte une pastille d'état tirée des signaux réels (vert, orange, rouge) et sert de navigation.

## Composants communs

| Composant | Rôle |
|---|---|
| Barre des lieux (`p5/places.tsx`) | 4 lieux et « Club » sur téléphone ; rail des 7 lieux à partir de 768 px et en paysage |
| En-tête de lieu | Titre du lieu et onglets de ses espaces |
| Dossiers | Ce qui attend une décision : type, titre, interlocuteur, échéance (J-n) |
| Tuiles de décision | Options d'un dilemme côte à côte (défilement horizontal sur téléphone) |
| Signaux | 6 indicateurs avec niveau (bon, à surveiller, alerte), chacun ouvre son lieu |
| Avatars (`p5/Avatar.tsx`) | Silhouettes sans visage : maillot du club (joueur), costume et cravate du club (dirigeant), costume neutre (actionnaire, partenaire). L'anneau suit l'humeur ou la relation |
| Chronologie | Les 14 prochains jours : matchs, rendez-vous pris, échéances |

## Animation

Seules les animations qui expliquent quelque chose : pastille d'alerte qui pulse sur le plan B, barres qui se
remplissent. Tout s'arrête en mouvement réduit. Le direct du match (lot suivant) suivra la même règle.

## Captures

`apps/web/e2e/p5-captures.cjs` produit les captures des deux directions (tailles, thèmes, sauvegardes de démonstration)
et vérifie l'absence de débordement horizontal et d'erreur console.
