# Phase 4 · Audit de l'interface (avant refonte)

Version auditée : 0.42.0 (commit 4f77887). Date : 30/11/2026.

## 1. Méthode

- **Parties de démonstration reproductibles** : `apps/web/e2e/demo-saves.ts` écrit 8 sauvegardes dans `apps/web/e2e/demo/`.
  - Belgique, propriétaire : KV Mechelen en consortium, au 20/10/2026.
  - Belgique, président mandaté : Standard, au 01/11/2026, avec un dossier en attente.
  - Un club propriétaire dans chacun des 6 pays étrangers jouables : Argentine, France, Japon, Mexique, Maroc et Nouvelle-Zélande.
- **Captures automatiques** : `apps/web/e2e/captures.cjs` importe chaque sauvegarde dans l'application construite. Il photographie :
  - les 5 onglets ;
  - chaque section du Club ;
  - la fiche joueur, le rapport de match et le menu des sauvegardes ;
  - la nouvelle partie.
- **Largeurs** :
  - 320, 360, 390, 412, 430, 768, 834, 1024, 1280 et 1440 px, plus 800 × 360 (téléphone en paysage) ;
  - toutes les largeurs pour la partie belge propriétaire ;
  - 360, 412 et 1280 px pour la partie du président mandaté ;
  - 360 et 1280 px pour les pays étrangers.
- **Mesures prises à chaque capture** :
  - débordement horizontal ;
  - hauteur de page ;
  - nombre de cibles tactiles de moins de 44 px ;
  - nombre de textes de moins de 12 px ;
  - nombre de cartes.
- **Où se trouve le dossier « avant »** : 397 captures et `mesures-avant.json`, dans le dossier du projet `president-fc/phase4/avant/`. Elles ne sont pas versionnées dans le dépôt, à cause de leur poids (121 Mo).
- **Revue manuelle** : lecture des captures clés, plus une lecture du code des écrans (`App.tsx`, `screens.tsx`, `clubTiles.tsx`, `ui.tsx`, `styles.css`).

## 2. Inventaire

### Navigation principale (barre basse, 5 onglets)

| Onglet | Contenu |
|---|---|
| Accueil | 1. bureau du président (dossiers, dilemmes, réaction d'après-match, suites des décisions)<br>2. briefing de la semaine<br>3. agenda de la semaine (demandes de rendez-vous, initiatives)<br>4. 4 tuiles d'indicateurs<br>5. prochain match<br>6. « Faire avancer le temps »<br>7. agenda des matchs et mini-classement<br>8. dernier résultat<br>9. 5 derniers messages |
| Messages | boîte de réception (liste dépliable) |
| Calendrier | grille mensuelle ou liste, amicaux réels |
| Classements | championnat, coupe, barrages, Europe, courbe du classement |
| Club | 11 tuiles de même poids : Effectif, Mercato, Finances, Stade, Image et presse, Mon patrimoine ou Actionnaire, Propriété, Territoire, Staff, Mandats, Historique |

### Écrans du Club

| Section | Contenu |
|---|---|
| Effectif | fiche du club, tableau de l'effectif, formation |
| Mercato | cibles, offres, prêts, liste des transferts |
| Finances | 9 cartes empilées : trésorerie, compte de résultat, bilan, comptes publiés, budget, partenaires, billetterie, capital, écritures |
| Stade | plan, remplissage, liste d'attente, projets, panneaux solaires (Belgique) |
| Image et presse | 3 jauges, interviews, relations entre présidents, promesses |
| Propriété | actions, apports, prêts, dividendes, investisseurs |
| Mon patrimoine | actifs, crédits, journal, devises |
| Actionnaire | président mandaté : confiance, demandes d'apport, offres |
| Territoire | Belgique uniquement |
| Staff | staff technique et personnel du club |
| Mandats | délégations et implication |
| Historique | livre du club et audit |

### Fenêtres

- PlayerSheet (fiche joueur), TargetSheet (joueur visé), StaffSheet, MarketSheet (marché du staff) ;
- ProposalSheet (dossier), SurpriseSheet, MonthlyRecapSheet ;
- MatchReport (rapport et match en direct, tribune) ;
- SavesMenu (menu, sauvegardes, restauration) ;
- fenêtre de négociation (financeScreens).

### États particuliers

- chargement ;
- erreur (`role=alert`) ;
- partie terminée (CareerEndedScreen) ;
- bilan de saison (SeasonEndScreen, ReviewCard) ;
- fin de saison en attente ;
- temps bloqué par un dossier ;
- aucune partie, et reprise d'une partie existante.

### Nouvelle partie

Une seule page de 4 700 à 5 700 px, qui enchaîne :

1. le nom ;
2. le pays ;
3. le rôle ;
4. le CSV des effectifs ;
5. l'implication ;
6. la division ;
7. 18 clubs ;
8. l'opération d'acquisition.

## 3. Mesures « avant » (partie belge propriétaire, 360 px)

| Écran | Hauteur (px) | Cibles < 44 px | Textes < 12 px |
|---|---:|---:|---:|
| Accueil | 3 609 | 16 / 40 | 66 |
| Messages | 4 724 | 1 / 62 | 10 |
| Calendrier | 854 | 9 / 20 | 63 |
| Classements | 1 070 | 5 / 11 | 129 |
| Club · Effectif | 1 960 | 1 / 19 | 56 |
| Club · Finances | **5 928** | 0 / 23 | 35 |
| Club · Mercato | 3 981 | 1 / 61 | 23 |
| Club · Image et presse | 3 612 | 17 / 36 | 21 |
| Club · Mandats | 3 469 | 10 / 46 | 21 |
| Club · Mon patrimoine | 3 457 | 9 / 31 | 24 |
| Club · Territoire | 3 113 | 7 / 37 | 50 |
| Nouvelle partie | 4 692 | 24 / 46 | 0 |

**Sur l'ensemble des 397 captures :**

- 2 964 cibles tactiles sur 12 401 font moins de 44 px ;
- 17 873 éléments de texte font moins de 12 px (pastilles et textes de graphiques compris) ;
- aucun débordement horizontal ;
- l'accueil fait 2 963 px de haut aussi bien à 1 024 qu'à 1 440 px. La mise en page ne profite pas de la largeur : c'est la colonne du téléphone, centrée.

## 4. Problèmes constatés

**Priorités** : P0 empêche ou ralentit une décision fréquente ; P1 gêne souvent ou touche l'accessibilité ; P2 est un défaut de finition.

### P0 · L'action principale de l'accueil est enfouie

- **Où** : accueil, toutes largeurs (capture `accueil__bel-proprietaire__360x760.png`).
- **Constat** : le bouton « Jusqu'au prochain match » se trouve à environ 2 300 px sur 3 609 à 360 px. Avant lui viennent le bureau, le briefing, l'agenda, les indicateurs et le prochain match.
- **Impact** : à chaque tour de jeu, il faut faire défiler l'écran 3 à 4 fois.

### P0 · Doublons sur l'accueil

- **Constats** :
  - le briefing répète « 2 décisions attendent au bureau », juste sous le bureau qui les affiche ;
  - il répète aussi le prochain match, que le bloc dédié montre plus bas ;
  - le premier match de l'« Agenda » répète le bloc « Prochain match » ;
  - le bandeau défilant (Ticker) reprend des faits de la messagerie.
- **Impact** : le lecteur trie lui-même ce qui est nouveau.

### P0 · L'onglet Club est une grille de 11 tuiles de même poids

- **Où** : capture `club__*`.
- **Constat** : aucune hiérarchie, et à 360 px la grille occupe tout le premier écran. Les modules belges (Territoire) et propres au rôle (Propriété ou Actionnaire) sont mélangés aux modules sportifs.
- **Impact** : il faut chercher, et on ne voit pas où se trouve une alerte.

### P0 · La nouvelle partie tient sur une seule page de 5 000 px

- **Constat** :
  - le choix du club vient après 6 blocs, et le bouton de démarrage n'apparaît qu'en bas ;
  - à 320 px, 24 cibles sur 46 font moins de 44 px ;
  - il n'y a pas de récapitulatif avant de s'engager. Pour un propriétaire, l'opération d'acquisition est pourtant irréversible.

### P1 · Les Finances empilent 9 cartes sur 5 928 px

- **Constat** : la trésorerie, les comptes, les recettes et les écritures sont au même niveau. Les graphiques n'ont ni période, ni unité, ni lecture.

### P1 · Effectif sans filtre ni tri

- **Constat** : le tableau est fixe (poste puis note). Il n'affiche ni fin de contrat, ni salaire, ni moral, même à 1 440 px. Les lignes ne sont pas accessibles au clavier.

### P1 · Pas de mise en page tablette ni ordinateur

- **Constat** : de 768 à 1 440 px, on retrouve la colonne du téléphone (max. 860 px) et la barre basse. Les deux tiers de l'écran restent vides à 1 440 px.

### P1 · Accessibilité

- **Constats** :
  - cibles de 28 à 40 px : boutons segmentés, en-têtes de tri, liens, boutons de l'agenda ;
  - textes de 9 à 11 px : jours du calendrier, forme, pastilles de poste, graphiques ;
  - pas de contour de focus cohérent ;
  - le bandeau défilant ne s'arrête pas en « mouvement réduit », et les chiffres animés (Count) non plus.
- **Impact** : une partie des boutons échoue au critère de cibles de 44 px demandé par le cahier des charges. Le contraste AA n'était pas vérifié faute de jetons.

### P1 · Couleurs codées en dur

- **Constat** : environ 80 couleurs distinctes, réparties dans la feuille de style et le TSX (plan du stade, table de capitalisation). Il n'y avait qu'un thème sombre. Des variables héritées (`--loss`, `--win`, `--accent`) n'étaient plus définies.

### P2 · Une source encore visible à l'écran (règle du projet)

- **Constat** : un seul texte visible cite un média, le modèle du Lierse avec VRT NWS, dans l'actionnariat des supporters.
- **Autres mentions** : Jubel.be, LexGO, rbfa.be, Sporza, footballtransfers.com, Wikipedia, L'Avenir, circulaires FIFA et UEFA, « Source : ». Elles se trouvent toutes dans des encarts `Fine` et `InfoTip`, qui ne s'affichent plus depuis le choix de Simon du 30/11.
- **Vérification** : le texte complet de la page, contenu masqué compris, est analysé sur toutes les captures.
- **Impact** : la règle « le réel construit le jeu, il ne s'affiche pas » n'est pas respectée sur ce texte.

### P1 · Messages

- **Constat** : la liste est unique et ne se filtre pas. Rien ne distingue un message non lu, à part la graisse. Ce qui bloque le temps est signalé par un émoji « ⚠️ ».

### P2 · Calendrier et classements sans légende

- **Constat** : les couleurs des cases et des zones (montée, barrages, relégation) ne sont expliquées nulle part de façon visible. Les fenêtres de transfert n'apparaissent pas.

### P2 · Patrimoine et club se confondent

- **Constat** : dans Propriété et Mon patrimoine, rien ne signale visuellement ce qui relève de l'argent personnel et ce qui relève des comptes du club.

### P2 · Police déclarée mais non utilisée

- **Constat** : Barlow Condensed est importée, mais la pile système l'emporte presque partout. La typographie n'a pas d'échelle.

## 5. Décisions de refonte

**Choix de Simon (30/11/2026)** :

- deux thèmes, sombre et clair ;
- Club en 4 onglets, puis des sous-onglets ;
- fil d'actualités fixe, sans défilement ;
- les points 3D à 3F sont reportés après la phase 4.

| Problème | Décision | Lot |
|---|---|---|
| Action enfouie, doublons | Accueil dans l'ordre suivant : décisions, avancer le temps, alertes (briefing sans doublon), agenda, puis match, indicateurs, résultats, messages. Deux colonnes à partir de 1 024 px. | 1 |
| Club en 11 tuiles | 4 familles (Sport, Gestion, Propriété ou Actionnaire, Historique), puis des sous-onglets avec leur chiffre clé et un point d'alerte. Seules les sections disponibles dans ce pays et pour ce rôle sont affichées. | 1 |
| Nouvelle partie | Assistant en 4 étapes (Monde, Rôle, Club, Démarrage), récapitulatif, pays jouables et pays au répertoire. | 1 |
| Finances | 4 vues : ensemble, comptes, recettes, écritures. Chaque graphique a une période, une unité et une lecture. | 1 |
| Effectif | Filtres par ligne et par fin de contrat, tri par colonne, colonnes contrat, salaire et moral à partir de 700 px, accès au clavier. | 1 |
| Tablette et ordinateur | Rail de navigation à gauche à partir de 768 px, avec ses libellés à partir de 1 280 px, contenu jusqu'à 1 180 px. | 1 |
| Accessibilité | Jetons vérifiés AA, cibles de 44 px, focus visible, mouvement réduit (Count et fil compris), chiffres tabulaires. | 1-2 |
| Couleurs | Jetons uniques dans `styles.css`, thèmes sombre et clair, couleur du club dérivée et lisible. | 1-2 |
| Source visible | Texte du Lierse reformulé sans média. Les encarts masqués sont nettoyés eux aussi, pour qu'un réaffichage futur ne les ressorte pas. Contrôle automatique dans les captures. | 1-2 |
| Messages | Catégories (non lus, à traiter, sport, club, actualités), compteurs, étiquettes « nouveau » et « bloque le temps ». | 2 |
| Calendrier et classements | Légendes visibles, fenêtres de transfert hachurées. | 2 |
| Patrimoine | Étiquettes « Argent personnel » et « Club ». | 2 |

**Contraintes respectées** :

- aucune modification du moteur, des règles, de l'équilibrage ou du schéma de sauvegarde ;
- aucune action retirée ;
- aucun logo ni aucune photo inventés ;
- aucun nouveau framework.
