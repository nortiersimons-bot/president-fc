# Reconstruction · Architecture

## Principe

Le moteur existant reste la source de vérité pour le sport, la comptabilité, le marché et les règles réelles. La
reconstruction ajoute un **noyau de simulation systémique** (`packages/engine/src/sim/`) qui relie les modules
au lieu de les remplacer d'un coup. Les anciens formats de décision sont migrés vers ce noyau un par un, avec tests.

```
            ┌──────────── détecteurs (lisent l'état) ────────────┐
 état du    │ minutes, trésorerie prévue, besoins, affluence,     │      dossiers ouverts
 monde  ──► │ offres, résultats, initiatives des personnes        │ ──►  (pacing selon implication)
            └─────────────────────────────────────────────────────┘           │
                                                                     président │ ou responsable délégué
                                                                               ▼
   journal causal ◄── résolution : écritures, effets immédiats, mémoire, effets différés programmés
         ▲                                                                     │
         └──────────────── effets différés appliqués à l'échéance ◄───────────┘
```

## Modules du noyau

| Fichier | Rôle | Persisté dans |
|---|---|---|
| `sim/state.ts` | état du noyau, création paresseuse, migration | `career.sim` |
| `sim/journal.ts` | journal causal borné : entrée = date, type, titre, acteurs, causes (ids), systèmes touchés, effets, certitude | `sim.journal` |
| `sim/effects.ts` | effets différés sérialisables (données, pas de fonctions) appliqués à l'échéance, chacun relié à sa cause | `sim.effects` |
| `sim/dossiers.ts` | format unique de décision, cycle de vie, résolution, délégation, contrôle a posteriori | `sim.dossiers` |
| `sim/pacing.ts` | budget mensuel d'attention selon l'implication | `sim.pacing` |
| `sim/detectors/*.ts` | une situation = un détecteur pur (état → dossier candidat avec pression) | — |
| `sim/people.ts` (lot B) | traits, objectifs, initiatives des personnes | `sim.people` |
| `sim/rivals.ts` (lot E) | stratégies et propriétaires des clubs IA | `world.rivals` |

## Déterminisme

Chaque tirage du noyau utilise `Rng.fromSeed(deriveSeed(world.seed, sujet, date, id))`. Aucun hasard ne dépend de
l'affichage. Les détecteurs sont des fonctions pures de l'état ; à état identique, mêmes dossiers.

## Persistance et migrations

- `CAREER_SCHEMA_VERSION` passe de 5 à 6 au lot A : `sim` est créé vide pour les anciennes sauvegardes
  (aucune donnée perdue). Les fixtures 0.31, 0.35, 0.39 continuent d'être chargées en test.
- Avant toute migration, l'application garde une copie de sécurité (points de restauration existants de
  `apps/web/src/storage.ts`).
- Le journal est borné (entrées majeures gardées, entrées mineures limitées) pour que la sauvegarde reste légère.

## Interface

La nouvelle interface (`apps/web/src/p5/`) devient celle par défaut dès le lot A (choix de Simon) ; « classic » reste
accessible dans le menu. Le centre de commandement est organisé autour des trois questions du game design : dossiers,
journal (« pendant ce temps »), suites à venir.

## Tests

- Unitaires par détecteur et par résolution (effets immédiats, différés, mémoire, journal).
- Invariants : pas d'effet appliqué deux fois, pas de dossier résolu deux fois, budget d'attention respecté, journal
  borné, sauvegarde/rechargement identiques.
- Scénarios longs (`scripts/mesure-boucle.ts`, tests de simulation) : volume de décisions par mois selon l'implication,
  variété, traçabilité.
