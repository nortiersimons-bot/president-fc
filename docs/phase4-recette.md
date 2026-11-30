# Phase 4 · Recette et bilan avant/après

Date : 30/11/2026. Version recettée : **0.44.0** (commit `62165ac`). Audit : `phase4-audit.md`. Système visuel : `phase4-design-system.md`. Agenda : `adr/0009-agenda-en-jours.md`.

## 1. Ce qui a été livré, par lot

| Lot | Commit | Contenu |
|---|---|---|
| Lot 1 | `b154426` | Jetons sombre et clair, réglage Auto/Sombre/Clair dans le menu ; Club en 4 familles puis sous-onglets ; fil d'actualités fixe qui s'ouvre en liste ; accueil réordonné (décisions → avancer → alertes → match), deux colonnes dès 1 024 px ; assistant de nouvelle partie en 4 étapes avec récapitulatif ; effectif filtrable par ligne, fin de contrat, tri par colonne, colonnes larges ; finances en 4 vues ; cibles tactiles de 44 px ; rail de navigation dès 768 px. |
| Lot 2 (0.43.0) | `561247d` | Messages par catégorie (non lus, à traiter, sport, club, actualités) ; légendes visibles du calendrier (fenêtre de transferts hachurée) et des zones de classement ; argent personnel / comptes du club étiquetés ; graphiques avec titre, période, unité et lecture ; mercato paginé ; toutes les couleurs en jetons ; dernier texte de source visible retiré. |
| Agenda (0.44.0) | `62165ac` | Agenda refait à la demande de Simon : 7 jours × matin, après-midi, soirée ; le match bloque ses moments ; demandes liées aux événements, avec moment proposé et date limite ; recevoir, autre moment, confier au staff (moitié de l'effet) ou décliner ; sans réponse, le staff reçoit si le rôle le permet. Bandeau sur l'accueil, agenda complet dans Calendrier. Seul changement moteur de la phase, autorisé par Simon. |

## 2. Recette automatique

| Contrôle | Commande | Résultat |
|---|---|---|
| Types | `npm run typecheck` | OK |
| Moteur | `npx vitest run --root packages/engine` | 201 tests OK (dont 8 nouveaux pour l'agenda) |
| Build | `npm run build` | OK |
| Parcours complet | `npm run e2e -w @president-fc/web` sur 11 tailles | **1 266 vérifications, 0 échec** |

Tailles : 320×720, 360, 390×844, 412×915, 430×932, 768×1024, 834×1194, 1024×768, 1280×800, 1440×900 et paysage 800×360.

Scénarios : nouvelle partie Belgique propriétaire et président mandaté, Argentine ; reprise d'une sauvegarde faite en 0.39 (thème clair), sauvegarde belge propriétaire (thème sombre), Nouvelle-Zélande (thème clair). Pour chaque scénario : thème appliqué, navigation Club, avancée du temps, aucun débordement horizontal, aucune erreur console. Agenda : 7 jours, grille, une réponse ou une initiative réserve bien un moment.

## 3. Mesures avant / après

Mesures automatiques des captures (`apps/web/e2e/captures.cjs`), mêmes écrans, mêmes tailles, thème sombre.

| Mesure | Avant | Après |
|---|---:|---:|
| Cibles tactiles < 44 px | 2 964 / 12 401 | 726 / 12 272 |
| Textes < 12 px | 17 873 | 2 892, dont 955 de contenu (le reste : initiales décoratives, axes de graphiques) |
| Débordements horizontaux | 0 | 0 |
| Sources ou références à l'écran | non mesuré | 0 |

| Écran | Largeur | Hauteur avant | Hauteur après |
|---|---|---:|---:|
| Finances | 360 | 5 928 | 1 335 |
| Nouvelle partie | 360 | 4 692 | 992 (cibles trop petites : 24 → 1) |
| Mercato | 360 | 3 981 | 1 993 |
| Accueil | 1 280 | 2 963 | 1 768 |
| Accueil | 360 | 3 609 | 3 621 |
| Image et presse | toutes | — | cibles trop petites : 17 → 0 |

### Ce qui n'a pas progressé (dit franchement)

- **Accueil sur téléphone** : réordonné, mais pas plus court (3 621 px contre 3 609), parce que le bandeau d'agenda s'est ajouté.
- **Effectif** : cibles trop petites passées de 1 à 6, à cause des en-têtes de tri étroits (44 px de haut, moins en largeur).
- **Messages** : légèrement plus haut, à cause de la barre de catégories.
- **Territoire** : 7 cibles encore sous 44 px.
- **Fiche joueur** : nouveaux jetons et thèmes, mais structure presque inchangée.
- 955 textes de contenu restent sous 12 px (petites mentions des tableaux denses).
- Le PDF demandait des maquettes de référence : ce sont les captures avant / après-sombre / après-clair qui en tiennent lieu (dossier `phase4/reference`, 40 images).

## 4. Fichiers

- Captures : `/mnt/project-files/president-fc/phase4/` (`avant`, `apres`, `reference`, `agenda`).
- Copie du dépôt : `/mnt/project-files/president-fc/president-fc.bundle`.
