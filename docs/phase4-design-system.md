# Phase 4 · Système visuel de Président FC

`apps/web/src/styles.css` est la source unique : ce document décrit ce qu'elle contient, il ne la remplace pas. Toute nouvelle couleur passe par un jeton de la section 1 du fichier ; aucune couleur en dur dans le TSX (seules exceptions : le blanc des pastilles de poste et les couleurs propres à chaque club, qui sont des données).

## 1. Thèmes

Deux palettes complètes, choix de Simon (30/11/2026) :

- **Sombre** (`:root`) : fond `#0b1118`, ambiance « tableau de bord » de match en soirée ;
- **Clair** (`:root[data-theme='light']`) : fond `#eef2f6`, lisible en plein jour sur Android.

Réglage dans le menu, rubrique Affichage : **Auto** (suit le téléphone, `prefers-color-scheme`), **Sombre**, **Clair**. Le choix est gardé sur l'appareil (`localStorage`, clé `pfc-theme`), appliqué par `theme.ts` sur `<html data-theme>`, et la couleur de la barre du système (`meta theme-color`) suit. Le choix n'entre pas dans la sauvegarde de partie.

## 2. Jetons de couleur

| Jeton | Rôle | Sombre | Clair |
|---|---|---|---|
| `--bg` | fond de page | #0b1118 | #eef2f6 |
| `--surface` | cartes | #121b25 | #ffffff |
| `--surface-2` / `--surface-3` | éléments posés sur une carte, état actif | #182330 / #213040 | #f6f8fa / #e6ecf2 |
| `--sunken` | zones en creux (segmentés, listes) | #0d151d | #f1f4f8 |
| `--line` / `--line-strong` | séparateurs, bordures de contrôle | #243344 / #36495e | #d3dce6 / #aebccb |
| `--text` / `--text-2` / `--text-3` | texte principal, secondaire, discret | #e9eef3 / #a9b6c4 / #8392a3 | #121a23 / #475466 / #5f6e80 |
| `--brand` / `--brand-text` / `--on-brand` | or de Président FC : action principale, titres | #e8b931 / #f0c445 / #1a1406 | #e8b931 / #855b00 / #1a1406 |
| `--ok`, `--warn`, `--danger`, `--info` (+ `-text`, `-bg`) | états | voir fichier | voir fichier |
| `--neutral` | nul, inactif | #6e7b8b | #6e7781 |
| `--link`, `--focus` | liens, contour de focus | info-text | info-text |
| `--club` | couleur du club, écrite par l'application (`clubAccent`) | — | — |
| `--club-text`, `--club-soft`, `--club-line` | dérivées par `color-mix` : texte lisible, fond doux, trait | 50 % club | 50 % club |

**Règle des états** : une couleur d'état n'est jamais seule. Elle accompagne un mot (« urgent », « bloque le temps »), un pictogramme ou une forme (hachures des charges, trait latéral des zones de classement).

### Contrastes vérifiés (WCAG 2.1, calcul sur les valeurs des jetons)

Tous les couples texte/fond utilisés passent AA (4,5:1) dans les deux thèmes. Extrait :

| Couple | Sombre | Clair |
|---|---:|---:|
| text / surface | 14,9 | 17,5 |
| text-2 / surface | 8,4 | 7,7 |
| text-3 / sunken | 5,8 | 4,7 |
| brand-text / surface | 10,5 | 6,0 |
| on-brand / brand (bouton principal) | 10,0 | 10,0 |
| ok-text / ok-bg | 8,0 | 5,4 |
| warn-text / warn-bg | 8,2 | 5,4 |
| danger-text / danger-bg | 6,8 | 5,7 |
| info-text / info-bg | 7,4 | 5,2 |

Couleur du club : `--club-text` mélange 50 % de la couleur du club et 50 % du texte. Sur les 7 championnats jouables, le pire cas mesuré est 5,3:1 en sombre (Paris FC, bleu nuit) et 6,0:1 en clair (Le Havre AC, bleu ciel).

## 3. Typographie

Pile système (`system-ui`, Roboto sur Android) : rapide, sans téléchargement, chiffres nets. Chiffres tabulaires (`font-variant-numeric: tabular-nums`) sur tous les montants, scores, classements et tableaux.

| Jeton | Taille | Usage |
|---|---|---|
| `--fs-xs` | 12 px | légendes, étiquettes ; jamais une information essentielle seule |
| `--fs-sm` | 13 px | aide, données secondaires, tableaux |
| `--fs-md` | 15 px | corps |
| `--fs-lg` | 17 px | titre de carte |
| `--fs-xl` | 21 px | titre d'écran |
| `--fs-2xl` | 27 px | chiffre clé |

Plancher : 12 px pour tout texte lisible. Exceptions mesurées à part (`tinyContent` dans les mesures) : initiales décoratives des pastilles de club (le nom est toujours à côté) et textes d'axes des graphiques SVG, mis à l'échelle avec le graphique.

## 4. Espaces, rayons, cibles

- Espaces : 4, 8, 12, 16, 24, 32 px (`--sp-1` à `--sp-6`).
- Rayons : 6, 10, 14 px.
- **Cible tactile minimale : 44 px** (`--tap`), appliquée aux boutons, segmentés, sous-onglets, en-têtes de tri, liens d'action, cases à cocher et champs.
- Focus : contour de 2 px `--focus`, décalé de 2 px, sur tout élément focalisable au clavier (`:focus-visible`). Les lignes de l'effectif s'ouvrent aussi à la touche Entrée.

## 5. Composants

| Composant | Classe | Règle |
|---|---|---|
| Bouton principal | `.primary` | une seule action principale par zone (« Jusqu'au prochain match », « Présider… ») |
| Bouton secondaire | `.secondary` | actions courantes |
| Bouton discret, danger, lien | `.ghost`, `.danger`, `.link` | — |
| Carte | `.card`, `.panel` (avec `.panel-head`) | un sujet par carte |
| Encadré | `.callout.warn/.danger/.ok` | message d'état, toujours avec un texte |
| Étiquette | `.tag`, `.pill.ok/.warn/.danger/.info`, `.todo-tag` | statut court |
| Côté de l'argent | `.side-tag.private` (« Argent personnel ») / `.side-tag.club` | sépare patrimoine et comptes du club |
| Segmenté | `.segmented` (`.wrap` pour retour à la ligne) | vues d'un même écran (Finances, Messages, Calendrier) |
| Familles et sous-onglets | `.club-nav`, `.club-families`, `.subtabs` | navigation du Club |
| Fil d'actualités | `.ticker` (bouton) + feuille `.ticker-list` | fixe : dernière nouvelle, un appui ouvre la liste |
| Feuille | `.sheet-backdrop` > `.sheet` | fenêtres (fiche joueur, dossier, menu) ; bas d'écran sur téléphone, centrée dès 768 px |
| Graphique | `.chart`, `ChartRead` (`.chart-read`, `.chart-meta`) | **titre, période, unité et lecture en une ligne**, obligatoires |
| Légendes | `.zone-legend`, `.cal-legend` | toute couleur porteuse de sens est expliquée à l'écran |
| Vide | `.empty` | une phrase quand une liste filtrée est vide |
| Assistant | `.wizard`, `.steps`, `.recap`, `.country-list`, `.wizard-nav` | nouvelle partie |

## 6. Navigation

- **5 onglets** conservés : Accueil, Messages (compteur de non lus), Calendrier, Classements, Club.
- **Club** : 4 familles puis sous-onglets (choix de Simon), seules les destinations disponibles pour ce pays et ce rôle :
  - Sport : Effectif, Mercato, Staff, Mandats ;
  - Gestion : Finances, Stade, Image et presse, Territoire (Belgique) ;
  - Propriété (propriétaire : Propriété, Mon patrimoine) ou Actionnaire (président mandaté) ;
  - Historique.
  Chaque sous-onglet porte son chiffre clé ; un point orange signale une alerte, sur la famille comme sur le sous-onglet.
- **Accueil** : décisions bloquantes → avancer le temps → alertes du briefing (sans répéter les décisions ni le prochain match) → agenda de la semaine → prochain match → indicateurs → matchs suivants et classement → dernier résultat → messages.

## 7. Responsive

| Largeur | Mise en page |
|---|---|
| < 768 px | barre d'onglets en bas, une colonne |
| ≥ 768 px | rail de navigation à gauche (88 px, icônes et libellés dessous), contenu jusqu'à 1 180 px, feuilles centrées |
| ≥ 1 024 px | accueil en deux colonnes (décisions à gauche, match et indicateurs à droite) |
| ≥ 1 280 px | rail de 200 px avec libellés à côté des icônes et nom du jeu |
| paysage, hauteur ≤ 520 px | rail compact de 76 px pour garder la hauteur utile |
| ≥ 700 px | colonnes supplémentaires de l'effectif (fin de contrat, salaire, moral) |

## 8. Mouvement

Seules les animations qui expliquent un événement restent (entrée d'une décision prise, but en direct). En `prefers-reduced-motion: reduce`, tout s'arrête : animations et transitions CSS, chiffres animés (`Count` affiche directement la valeur finale). Le fil d'actualités ne défile plus dans aucun mode.

## 9. Ce qui est interdit

- Logos ou photos inventés : les clubs sont des pastilles à leurs couleurs avec leurs initiales.
- Sources, médias ou chiffres de référence à l'écran : le réel calibre le jeu, il ne s'affiche pas. Les captures vérifient l'absence de « Source : », d'adresses web et de références « (Média, jj/mm/aaaa) ».
- Couleur seule pour porter un sens.
- Modules belges (Territoire, panneaux solaires, licence, coupe nationale, Europe) dans un autre pays.
