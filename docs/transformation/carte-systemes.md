# Carte des systèmes

## Flux d'une journée

```
advance(career)            (career.ts : boucle jour par jour, s'arrête sur match, décision, fin de saison)
 ├─ finances du jour        (finance/daily.ts : recettes, salaires, échéances, bonus de vente)
 ├─ marché                  (transfer/market.ts : offres, ventes à l'étranger, rythme de la fenêtre)
 ├─ matchs du jour          (competition/season.ts → match/engine.ts)
 ├─ conseil, licence        (board.ts, licence.ts, shareholding.ts)
 ├─ propriétaire            (owner.ts, ownerFamily.ts, ownerTax.ts)
 └─ simDaily               (sim/engine.ts)
     ├─ careersDaily, worldLifeDaily, communityDaily, ambitionsDaily
     ├─ associationDaily, campusDaily, kitsDaily, gazetteDaily, rivalsDaily
     ├─ effets différés dus  (ScheduledEffect → relations, moral, image, conseil, vérifications)
     └─ détecteurs (lundi)   → Draft → Dossier (ou délégué au staff si le budget d'attention est épuisé)
```

## Sources de vérité

| Donnée | Où | Écrit par |
| --- | --- | --- |
| Monde (clubs, joueurs, staff, divisions, date) | `career.world` | moteur seulement |
| Finances du club, grand livre | `world.finance[club]`, `world.ledger[club]` | `record()` / `recordFlow()` |
| Patrimoine du propriétaire | `career.owner` | `owner.ts` (`pay()` des deux côtés) |
| Saison, matchs, classements | `career.season` | `competition/*` |
| Simulation sociale (dossiers, journal, personnes, association, campus, maillots, rivaux) | `career.sim` | `sim/*`, `campus.ts`, `kits.ts`, `gazette.ts` |
| Délégation, propositions, audit | `career.mandates`, `career.proposals`, `career.audit` | `staff/*` |
| Préférences d'affichage | `localStorage` (`pfc-ui`, thème) | interface, jamais dans la sauvegarde |

## Interface

| Lieu (navigation actuelle) | Sections | Composants principaux |
| --- | --- | --- |
| Bureau | Centre de commandement, Messages, Agenda | `CommandCenter.tsx` (carte isométrique SVG), `Journal.tsx`, `SimDossier.tsx`, `agendaScreens.tsx` |
| Sport | Effectif, Staff, Mandats | `SportSquad.tsx`, `staffScreens.tsx`, `PersonCareer.tsx`, `AgentSheet.tsx` |
| Mercato | Mercato | `RecruitDossier.tsx`, `SaleDossier.tsx`, `negotiationScreens.tsx` |
| Monde | Classements, Calendrier | `RaceView.tsx`, `ClubModels.tsx`, `screens.tsx` |
| Finances | Finances | `FinanceDesk.tsx`, `financeScreens.tsx` |
| Stade et vie du club | Stade, Campus et maillots, Supporters et presse, Gazette, Territoire | `StadiumLife.tsx`, `Campus.tsx`, `AssociationPanel.tsx`, `Gazette.tsx`, `territoryScreens.tsx` |
| Propriété | Gouvernance, Patrimoine, Historique | `OwnerDesk.tsx`, `Boardroom.tsx`, `ownerScreens.tsx` |

Fenêtres transverses : jour de match (`Matchday.tsx`), dossier, fiche personne, fiche bâtiment, bilan du mois. Le
clavier y est géré par `a11y.ts`.

## Persistance

- La partie entière (`Career`) est sérialisée en JSON, compressée en gzip, avec une somme de contrôle, dans
  IndexedDB (`storage.ts`) : 3 emplacements, sauvegarde après chaque action, export et import d'un fichier.
- Le schéma est versionné : `CAREER_SCHEMA_VERSION = 5`, avec des migrations 1 à 5 dans `validateCareer`.
- Les modules ajoutés depuis s'initialisent quand ils manquent (`??=`). Aucun champ historique n'est supprimé.

## Où brancher la transformation

- **Lecture.** Les scènes lisent des vues calculées par le moteur (bâtiments, personnes présentes, alertes), sans
  rien recalculer.
- **Commandes.** Les gestes passent par une fonction unique, `runCommand(career, cmd)`. Elle valide, appelle la
  fonction du moteur existante, puis renvoie un résultat et les nouvelles entrées du journal (les événements).
- **Événements.** Ce sont les entrées du journal créées par la commande, déjà datées et reliées à leur cause.
- **Rendu.** React garde la gestion et les fenêtres ; la scène 2D (si le prototype la valide) garde les lieux.
