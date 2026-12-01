# Audit du code réel · HEAD f5fd10e (0.76.0)

Date : 1er décembre 2026. Base : le code au dernier commit de `main`, pas les documents antérieurs. Les statuts de
`docs/transformation/feuille-de-route.md` sont traités comme un historique.

Classement utilisé : **opérationnel** (moteur et écran reliés, testé), **partiel** (relié, mais incomplet ou peu
visible), **affichage seul** (montré, sans effet ou sans décision possible), **prototype** (démonstration isolée),
**absent**, **non vérifié** (rien ne prouve que ça marche dans une vraie partie).

## 1. Ce qui est solide

Le moteur (`packages/engine`, 83 fichiers de test, 369 tests) est riche et déterministe :

- monde belge réel, compétitions, coupes d'Europe ;
- grand livre et licence ;
- propriétaire et patrimoine ;
- conseil d'administration ;
- staff et mandats ;
- dossiers (détecteurs, options chiffrées, effets différés) ;
- ambitions et engagements ;
- vie associative, communauté et image ;
- rivaux et monde autonome ;
- journal causal.

Le défaut principal est la **représentation** : beaucoup de ces systèmes ne s'expriment encore que par des
panneaux, des listes et des jauges.

## 2. Couche « scène » (transformation 0.74-0.76)

| Élément | Fichier | Statut | Constat |
| --- | --- | --- | --- |
| Vue des lieux | `engine/src/scene.ts` | partiel | 6 rôles fixes (`SCENE_ROLES`) à un poste fixe (`POST_OF`), aucun planning ; joueurs limités à 2 types de dossiers et 2 personnes |
| Humeur | `scene.ts` | affichage seul | `mood` = relation avec le président, pas une humeur du moment |
| Lumière | `scene.ts` `lightOf` | partiel | Déduite du lundi et des jours de match ; aucune heure simulée |
| Conversations | `conversationOf`, `playerConversationOf` | prototype | Phrases assemblées ; pas de question, de réponse ni de promesse ; aucun état de conversation |
| Commandes | `engine/src/commands.ts` | partiel | 5 familles (meet, study, fund, visit, decide) ; `meet` donne +3 automatique |
| Campus | `web/src/scene/CampusScene.tsx` | partiel | Lisible, touchable, accessible au clavier ; panneau dans la page Bureau |
| Mobile | `web/src/scene/scene.css` | **défaut** | `.cs-svg { min-width: 620px }` + `overflow-x: auto` : à 320-430 px, campus tronqué, défilement horizontal imposé |
| Dessins | `web/src/scene/art.ts` | prototype | Volumes géométriques, silhouettes de 30 unités ; pas de matières, de mobilier, de foule |
| Prototype Phaser | `PhaserCampus.tsx` | prototype | Gardé derrière `?scene=phaser`, hors cache hors ligne |
| Parcours `tr-campus`, `tr-jeune` | `web/e2e` | partiel | Verts en local ; **pas dans la CI** ; captures polluées par le toast « Sauvegarde importée » |

## 3. Systèmes du jeu et leur exposition

| Système | Moteur | Exposition au joueur | Statut |
| --- | --- | --- | --- |
| Briefing | `briefing.ts` (hebdomadaire) | Message du lundi | partiel : pas de briefing quotidien |
| Agenda | `agenda.ts` (7 jours × 3 moments, demandes, activités) | Écran Agenda, bandeau | opérationnel, mais séparé des lieux |
| Présence des personnes | — | Postes fixes | absent |
| Dossiers | `sim/detectors.ts`, `engine.ts` | Bureau, fiche dossier | opérationnel |
| Ambitions, engagements | `sim/ambitions.ts`, `commitments.ts` | Entourage, Journal | partiel |
| Mémoire des agents | `agents.ts` (`trust`, `memory`) | Fiche agent | partiel : `trust` (agents) et `relation` (staff) coexistent sans règle claire |
| Conseil d'administration | `boardroom.ts` | `Boardroom.tsx` (fenêtre) | opérationnel, sans lieu |
| Stade | `stadiumLife.ts` (secteurs, affluence) | `StadiumLife.tsx`, `stadiumPlan.tsx` | partiel : plan, pas de scène |
| Jour de match | `matchEve.ts`, `match/*`, `postMatch.ts` | `Matchday.tsx` (affiche, direct accéléré à partir des événements réels, rapport) | opérationnel, présentation textuelle |
| Supporters, association | `sim/association.ts`, `sim/community.ts` | `AssociationPanel.tsx` | partiel : groupes génériques, cartes et jauges |
| Presse, gazette | `press.ts`, `gazette.ts` | `pressScreens.tsx`, `Gazette.tsx` | opérationnel, sans lieu |
| Académie | `academy.ts` | `academyScreens.tsx` | opérationnel, sans lieu |
| Finances, licence | `finance/*`, `licence.ts`, `sim/crisis.ts` | `FinanceDesk.tsx`, dossier trésorerie | partiel : fonds propres requis jamais affichés (`requiredEquity` absent du web) |
| Propriétaire, patrimoine | `owner.ts`, `ownerFamily.ts`, `ownerTax.ts` | `OwnerDesk.tsx`, `ownerScreens.tsx` | opérationnel |
| Rivaux, monde | `sim/rivals.ts`, `sim/worldLife.ts` | Journal, classements | partiel : pas de vue des rivaux |
| Carrières | `sim/careers.ts` | Fiche joueur | partiel |
| Sauvegardes | `saveCodec.ts`, `storage.ts`, `validateCareer` | Menu, export/import, points de restauration | opérationnel (schéma 5) |

## 4. Mesures existantes à corriger

- **Écart ADR / `bench-scene.txt`** (1 368 ko contre 2 688 ko). L'ADR donne le JavaScript *ajouté* par Phaser :
  le fichier `phaser.esm-*.js` construit, soit 1 367 674 octets. Le fichier brut compte *tout* le JavaScript
  téléchargé au chargement de la page Phaser : paquet principal (1 375 296), Phaser (1 367 674), composant
  (3 705) et workbox (5 653), soit 2 752 328 octets, donc 2 688 Kio. Les deux chiffres sont exacts, mais ils ne
  mesurent pas la même chose. La ligne SVG affiche 0, ce qui est faux : les fichiers venaient du cache et le
  script ne les comptait pas. Le script sera corrigé (compter par fichier, cache vidé) et la mesure refaite au lot A.
- **Banc de cinq saisons** : relancé sur 20 graines à 0.76.0 (résultat dans `banc-20x5.txt` et `ecarts.md`).

## 5. Ce qui n'a jamais été vérifié

- Aucun test sur un vrai téléphone Android.
- Aucun test par une personne qui ne connaît pas le jeu.
- Aucune partie de 90 jours jouée dans le navigateur avec la scène.
- Installation PWA, mise en veille et reprise : jamais testées.
