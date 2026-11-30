# Audit de l'existant (transformation immersive, étape 0)

Base auditée : moteur 0.73.0, commit `e142ee2` (30/11/2026). Audit fait sur le code, des mesures et les captures du
parcours automatique. Il ne s'appuie pas sur les messages de commit.

## Ce qui a été réellement exécuté

| Commande | Résultat |
| --- | --- |
| `npx vitest run` (moteur) | 80 fichiers, 362 tests, tous verts |
| `npm run typecheck` (moteur et web) | aucune erreur |
| `npm run build` (web) | JS 1,34 Mo (421 Ko compressé), CSS 120 Ko, total 1,7 Mo |
| `node apps/web/e2e/rc-parcours.cjs` | parcours complet à 390 px, toutes les vérifications vertes, 30 captures |
| `scripts/banc-5-saisons.ts 10 5` | 10 carrières de 5 saisons, résultats dans `banc-5-saisons.txt` |

Ce que ces résultats ne prouvent pas :
- aucun test sur un vrai téléphone Android ;
- aucune capture à 320, 430, 768, 1024 ou 1440 px ;
- aucune recette humaine.

## Taille et forme du code

- Moteur : 116 fichiers TypeScript, environ 27 700 lignes, sans dépendance au navigateur. C'est la source de vérité.
- Web : React 19 et Vite 8, en PWA. L'état est sauvegardé dans IndexedDB : 3 emplacements, compression, somme de
  contrôle et export dans un fichier.
- Deux interfaces coexistent :
  - « b », l'interface par défaut, avec 7 lieux et 18 sections ;
  - « classic », l'ancienne interface, accessible par `?ui=classic`.
  Les deux partagent les mêmes écrans dans `App.tsx`.

## Comment l'interface parle au moteur

- L'interface appelle directement les fonctions du moteur, qui modifient l'objet `Career` sur place. Exemples :
  `disavowDossier(career, id)` ou `chooseNextKit(c, style)`. React se met à jour par un rappel `onAct`, puis la
  partie est sauvegardée.
- Il n'y a ni commande typée ni bus d'événements. Le journal causal (`sim/core.ts`) sert de flux d'événements :
  chaque entrée a une date, des acteurs, des causes, des systèmes et des effets.
- Aucune règle métier n'est recalculée dans l'interface (vérifié par sondage des écrans p5). Les montants affichés
  viennent du moteur.
- Il n'y a pas de protection contre la double soumission. Elle n'est pas nécessaire aujourd'hui, car tout est
  synchrone. Elle le deviendra avec une scène animée.

## Inventaire fonctionnel

Légende :
- **opérationnelle** : règle moteur, effet persistant, accessible au joueur, testée ;
- **partiellement reliée** : le moteur existe mais l'expérience est incomplète ;
- **affichage seulement** : visible, sans effet propre ;
- **prototype** ;
- **absente**.

### Gestion et simulation

| Fonction | État | Preuve et remarque |
| --- | --- | --- |
| Saison belge (D1, D2 avec U23, coupe, barrages), matchs simulés | Opérationnelle | `competition/*`, `match/engine.ts`, tests |
| Coupes d'Europe et autres pays (ARG, MEX, JPN) | Opérationnelle, partielle hors Europe | `competition/europe.ts`, `continental.ts` ; monde global limité aux packs |
| Finances du club, grand livre, licence, découvert, crise | Opérationnelle | `finance/*`, `licence.ts`, `sim/crisis.ts` |
| Propriétaire : patrimoine, holding, impôts, apports, prêts, garanties | Opérationnelle | `owner.ts` (1 030 lignes), `ownerTax.ts` ; flux enregistrés des deux côtés |
| Actionnariat, rachat, assemblée générale | Opérationnelle | `shareholding.ts` |
| Rôle du joueur | **À changer** | 4 scénarios sur 8 font du joueur un président nommé ; choix du 30/11 : propriétaire-président partout |
| Grâce de deux saisons complètes | Opérationnelle | `board.ts`, `test/coherence.test.ts` |
| Marché des transferts, négociation, ventes à l'étranger, bonus, échecs | Opérationnelle | `transfer/*`, calibré club par club (lot 5) |
| Staff, mandats, délégation, désaveu | Opérationnelle | `staff/*`, `sim/engine.ts` |
| Dossiers nés de l'état (détecteurs), options chiffrées, suites datées | Opérationnelle | `sim/detectors.ts`, `initiatives.ts`, `crisis.ts`, `rivals.ts` |
| Personnages à objectifs (ambitions), mémoire, relations | Opérationnelle | `sim/ambitions.ts`, `agents.ts` |
| Carrières de joueurs (agent, préférences, statut) | Opérationnelle | `sim/careerProfile.ts`, `sim/careers.ts` |
| Organisations de supporters | Opérationnelle | `sim/association.ts` |
| Campus (6 bâtiments, usure, études, chantiers) | Opérationnelle côté moteur | `campus.ts` : effets réels sur l'académie, l'affluence, la boutique et les créneaux |
| Maillots, gazette | Opérationnelle | `kits.ts`, `gazette.ts` |
| Presse, interviews, relations entre présidents | Opérationnelle | `press.ts` |
| Partenariats, stade (projets), panneaux solaires | Opérationnelle | `finance/partners.ts`, `finance/stadium.ts`, `solar.ts` |
| Territoire (commune, riverains, police) | Opérationnelle | `territory.ts` |
| Rivaux acteurs, modèles économiques, rachats ailleurs | Opérationnelle | `sim/rivals.ts`, `clubModels.ts`, `sim/worldLife.ts` |
| Journal causal (nature, causes) | Opérationnelle | 97 à 99 % des faits du club reliés sur 5 saisons ; 63 à 75 % du journal entier |
| Sauvegardes : export, import, migration, reprise | Opérationnelle | schéma 5, tests moteur et web |

### Expérience et représentation

| Fonction | État | Preuve et remarque |
| --- | --- | --- |
| Navigation par lieux | Partiellement reliée | 7 « lieux » qui sont en fait des onglets de sections, sans décor ni présence |
| Carte isométrique du bureau (5 bâtiments) | Affichage et navigation | SVG statique ; les pastilles d'alerte viennent du moteur, un toucher ouvre un onglet |
| Campus | Partiellement relié | `Campus.tsx` : plan schématique plus une liste ; aucun personnage, aucune activité ; les travaux se voient seulement par un niveau et un chiffre |
| Stade visuel | Partiellement relié | 4 tribunes en barres de remplissage ; aucune vue du stade ; chantier invisible |
| Salle du conseil | Partiellement reliée | `Boardroom.tsx` est une feuille de réunion en texte, sans lieu |
| Centre sportif, académie | Partiellement reliés | sections Effectif, Staff et Formation en listes ; pas de lieu |
| Portraits | Partiellement reliés | `portrait.ts` et `Avatar.tsx` : visages SVG persistants (graine par personne) ; style simple, sans expression ni contexte |
| Conversations | Absentes | « Rencontrer » prend un créneau et change une relation, sans échange |
| Personnages présents dans les lieux | Absents | — |
| Art bible, planches, inventaire d'assets | Absents | les couleurs du club et les jetons CSS existent (`p5.css`) |
| Moteur de scènes 2D (Phaser ou autre) | Absent | — |
| Couche commandes et événements typés | Absente | appels directs (voir plus haut) |
| Accessibilité | Partielle | clavier dans les fenêtres, focus visible, mouvement réduit ; pas d'audit de contraste ; tablette et desktop non revus |
| Captures à plusieurs largeurs | Partielles | 390 et 360 px seulement |
| Mesures de performance sur téléphone | Absentes | — |

## Ce que dit le banc de 5 saisons (10 graines)

Données dans `banc-5-saisons.txt`. Le président automatique suit l'avis de ses responsables et recapitalise s'il
est propriétaire.

- **Fins de mandat** : 4 sur 10.
  - Trois présidents nommés sont démis, dont deux à Club Brugge quand l'objectif est la 2e ou la 3e place.
  - Lommel perd sa licence en saison 4 : 71 jours de dettes échues et des fonds propres négatifs. Le président
    automatique avait pourtant 14 à 50 M€ de fortune. Il ne recapitalise que sur la trésorerie, pas sur les fonds
    propres exigés par la licence. C'est une faiblesse du président automatique, et un risque d'incompréhension
    pour un joueur.
- **Rythme** : 15 à 25 dossiers par saison, soit 1,5 à 2 par mois. C'est trop peu pour une cadence quotidienne.
  Les dilemmes, imprévus et propositions s'y ajoutent, mais pas assez pour que chaque semaine compte.
- **Répétition** : de 0 à 6 titres de dossier répétés par saison.
- **Monde** :
  - sur 5 saisons, 3 à 14 rachats ;
  - 19 à 26 changements d'entraîneur dans la division ;
  - 6 à 18 clubs changent de modèle économique ;
  - 0 à 5 tentatives de débauchage.
  Le monde bouge. Mais il n'est perçu que par des lignes de journal, jamais dans un lieu.
- **Économie** :
  - les ventes restent dans l'ordre de grandeur réel (OHL 22 à 27 M€ par saison) ;
  - pics à Westerlo (58 M€ en 2028) et à Club Brugge (136 M€ en 2027), à surveiller.

## Conclusion de l'audit

Le moteur est riche, cohérent et testé : il faut le garder tel quel. Ce qui manque au jeu, c'est la
représentation :
- aucun lieu n'est un lieu ;
- aucun personnage n'est présent ;
- aucune conversation n'existe ;
- les changements du moteur (chantiers, ambiance, usure, décisions des rivaux) ne se voient presque jamais
  ailleurs que dans des listes.

La transformation porte donc d'abord sur l'interface et sur une couche d'intégration, pas sur la simulation.
Exceptions :
- le rôle du joueur, à faire passer en propriétaire-président partout ;
- la cadence des situations, trop rare pour une boucle quotidienne ;
- la recapitalisation pour la licence, à rendre compréhensible.
