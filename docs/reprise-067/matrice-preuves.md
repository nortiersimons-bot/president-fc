# Reprise 0.67 · Matrice des preuves

Chaque exigence du cahier y est reliée à un fichier, un test, une capture et un résultat. La matrice est complétée
à chaque lot. « — » signifie que la preuve n'existe pas encore.

| Exigence (cahier) | Fichier | Test | Capture | Résultat |
|---|---|---|---|---|
| État des lieux vérifié sur HEAD | `docs/reprise-067/etat-des-lieux.md` | — | — | Fait (775ed5b, CI verte) |
| Démonstrateur de 90 jours | `packages/engine/src/sim/demo.ts`, `scripts/demonstrateur.ts` | — (lot 6) | — | 0/5 partie remplit toutes les exigences (`demonstrateur-90-jours.md`) |
| A · Scénarios de départ distincts | `packages/engine/src/startScenarios.ts`, `apps/web/src/NewGame.tsx`, `scripts/banc-scenarios.ts` | `test/scenarios.test.ts` (6 cas), `e2e/recette.cjs` (scénario, 8 vérifications) | `apps/web/e2e/captures-reprise/scenarios-390.png`, `scenario-apercu-390.png` | Fait en 0.68.0 : 8 archétypes, aperçu, banc 8 × 10 × 3 distinct (`lot1-scenarios.md`) ; reconstruction trop dure pour le président automatique |
| B · Personnages à objectifs | `packages/engine/src/sim/ambitions.ts`, `sim/careerProfile.ts`, `apps/web/src/p5/PersonCareer.tsx` | `test/ambitions.test.ts` (8 cas), `rc-parcours.cjs` 3 bis | `23-fiche-joueur.png`, `24-fiche-personnage.png` | Fait en 0.69.0 (`lot2-personnes.md`) ; DS et actionnaire sans objectif propre |
| B · Portraits illustrés | `packages/engine/src/portrait.ts`, `apps/web/src/p5/Avatar.tsx` | `test/ambitions.test.ts` (portraits : déterminisme, variété, âge) | `23-fiche-joueur.png` | Fait en 0.69.0 |
| C · Association vivante | `packages/engine/src/sim/association.ts`, `apps/web/src/p5/AssociationPanel.tsx` | `test/association.test.ts` (9 cas), `rc-parcours.cjs` 3 ter | `25-supporters.png` | Fait en 0.70.0 (`lot3-association.md`) ; pas encore de manifestation ni de boycott organisés |
| D · Campus interactif, maillots, gazette | `packages/engine/src/campus.ts`, `kits.ts`, `gazette.ts`, `stadiumLife.ts` (secteurs), `apps/web/src/p5/Campus.tsx`, `Gazette.tsx` | `test/campus.test.ts` (9 cas), `rc-parcours.cjs` 3 quater | `26-batiment.png`, `27-campus.png`, `28-gazette.png` | Fait en 0.71.0 (`lot4-campus.md`) ; pas de fiche visuelle détaillée du stade en 3D, pas de couverture illustrée |
| E · Rivaux acteurs, ventes par club | `packages/engine/src/clubModels.ts`, `sim/rivals.ts`, `transfer/market.ts` (`foreignInterestWeight`, rythme de la demande, bonus), `transfer/president.ts` (échec), `apps/web/src/p5/ClubModels.tsx` | `test/rivals.test.ts` (6 cas), `scripts/ventes-par-club.ts`, `rc-parcours.cjs` 3 quinquies | `capture clubs` | Fait en 0.72.0 (`lot5-monde.md`) ; Cercle à la moitié du réel, OHL au-dessus |
| F · Saison de grâce exacte | `packages/engine/src/board.ts` (`firstFullSeason`, `graceUntil`), `shareholding.ts`, migration dans `career.ts` | `test/board.test.ts` (2 cas), `test/coherence.test.ts` (4 cas) | — | Fait (0.73.0) |
| G · Délégation désavouable, journal relié | `sim/core.ts` (`journalNature`, `priorFacts`, `journalLinkage`, `financeKey`), `sim/engine.ts` (`decisionTitle`), `staff/president.ts` (`disavowAct`), `apps/web/src/p5/Journal.tsx` | `test/coherence.test.ts` (6 cas), `test/simLotB.test.ts` | 30-journal-nature | Fait (0.73.0) ; 80 % atteint sur les faits du club, pas sur l'ensemble du journal (voir lot6-coherence.md) |
| H · Accessibilité, tablette, desktop | `apps/web/src/a11y.ts` (Échap, focus, Tab), libellés du journal, mouvement réduit existant | `rc-parcours.cjs` étape 3 sexies | — | Clavier et mouvement réduit faits ; tablette et desktop non revus dans ce lot |
| Banc 10 graines × 5 saisons | — | — | — | À faire (étape 4) |
