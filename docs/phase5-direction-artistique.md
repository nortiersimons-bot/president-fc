# Phase 5 · Direction artistique

**Direction retenue (Simon, 30/11, 15 h 55) : B « Salle du conseil » avec des touches de A « Soir de match ».**
L'option « Interface » du menu propose désormais deux choix : Actuelle et Nouvelle. L'ancienne valeur « A » mène à la
nouvelle. Les sections A et B ci-dessous restent comme trace des deux pistes présentées.

## Direction retenue

- **Structure et formes de B** : rayons doux, plan isométrique du club comme héros et navigation, dossiers en pile,
  liseré aux couleurs du club.
- **Touches de A** : Barlow Condensed en capitales pour les chiffres-clés, les titres de dossiers et les actions
  principales ; plaques de score de diffusion (fond sombre, filet aux couleurs du club) pour le prochain match, le direct
  et le rapport ; l'affiche d'avant-match reprend la scène du stade en silhouette.
- **Toujours sombres, même en thème clair** : affiche, plaque de score, courbe de pression (codes de la télévision).
- **Couleurs des équipes** : une couleur trop foncée pour un fond sombre est remplacée par la seconde couleur du club.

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

## Écrans de la tranche

| Écran | Fichier | Éléments |
|---|---|---|
| Centre de commandement | `p5/CommandCenter.tsx` | plan du club, maintenant, bureau, signaux, prochain match, personnages, 14 jours |
| Jour de match | `p5/Matchday.tsx` | affiche (enjeux sans ce match), direct ×1 / ×2 / résultat, courbe de pression, rapport des conséquences |
| Dossier de recrutement | `p5/RecruitDossier.tsx` | avis du DS et de l'entraîneur, candidats côte à côte (niveau et marge d'erreur), concurrence, négociation |
| Réunion de direction | `p5/Boardroom.tsx` | ordre du jour, positions chiffrées, trancher / déléguer / reporter |
| Fiche personnage | `p5/AgentSheet.tsx` | confiance, positions sur 5 sujets, mémoire, liens |
| Autres lieux | écrans existants | habillage commun (chiffres condensés, filets), noms lisibles sur téléphone |

## Animation

Seules les animations qui expliquent quelque chose : pastille d'alerte qui pulse sur le plan, barres qui se
remplissent, bandeau « BUT » pendant le direct, barres de pression qui montent. Tout s'arrête en mouvement réduit
(le bandeau « BUT » n'apparaît pas).

## Captures

`apps/web/e2e/p5-captures.cjs` produit les captures (tailles, thèmes, sauvegardes de démonstration, écrans `match`,
`dossier`, `reunion`) et vérifie l'absence de débordement horizontal et d'erreur console. `apps/web/e2e/p5-tranche.cjs`
parcourt les 11 étapes de la tranche dans le navigateur.
