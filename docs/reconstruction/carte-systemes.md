# Reconstruction · Carte des systèmes (état au moteur 0.58.0)

Légende de l'état : **A** actif et relié · **P** partiel (calcule mais agit peu sur les autres) · **V** surtout visuel ·
**R** redondant avec un autre système.

| Système | Fichiers | Entrées | Sorties / effets | Persisté | État |
|---|---|---|---|---|---|
| Calendrier et compétitions | `competition/*` | monde, règles réelles | matchs, classements, montées/descentes, primes | `season`, `history` | A |
| Match | `match/*` | effectifs, entraîneur, fatigue, moral | score, tirs, cartons, blessures | résultat dans `fixtures` | A |
| Comptabilité | `finance/ledger.ts`, `daily.ts`, `setup.ts` | toutes les opérations | trésorerie, résultat, bilan | `world.ledger`, `world.finance` | A |
| Calage réel | `finance/calibrate.ts`, `world/accounts.ts` | comptes BNB | budgets, masse salariale | à la création | A |
| Marché des transferts | `transfer/market.ts` | besoins par poste, budget, trésorerie | transferts IA, offres reçues | `world.players` | A (sans stratégie de club) |
| Négociation | `transfer/negotiation.ts` | offre, agent | contrat, indemnité | `negotiation` | A |
| Délégation | `staff/delegation.ts`, `staff/president.ts` | mandats | propositions, décisions automatiques | `mandates`, `proposals`, `audit` | A / R (format de décision) |
| Staff | `staff/staff.ts`, `life.ts` | compétences, personnalité | qualité des dossiers, compositions, formation | `world.staff` | A |
| Personnages | `agents.ts` | décisions du président | confiance, mémoire, fronts communs | `agents` | P (aucune initiative) |
| Joueurs (personnes) | `world/types.ts` | — | moral, forme | `world.players` | P (pas de caractère, d'ambition ni d'agent) |
| Actionnaire / conseil | `board.ts`, `shareholding.ts` | résultats, objectifs | confiance, apports, fin de mandat | `board`, `shareholding` | A |
| Propriétaire | `owner*.ts` | patrimoine, holding | apports, prêts, garanties, fiscalité | `owner` | A |
| Licence | `licence.ts` | fonds propres, dettes | décisions, recours, fin de partie | `season.licenceEvents` | A |
| Formation | `academy.ts` | budget, classement réel | qualité des jeunes, départs FIFA | `academy` | A |
| Stade | `finance/stadium.ts`, `stadiumPresident.ts` | projets réels | permis, recours, travaux, capacité | `world.stadiumProjects` | A |
| Partenariats | `finance/partners.ts`, `staff/commercial.ts` | contrats réels | recettes, offres de renouvellement | `world.partners` | A |
| Image et supporters | `finance/image.ts`, `imagePresident.ts` | résultats, prix, décisions | 3 jauges + humeur de 3 groupes | `world.image` | P (jauges) |
| Territoire | `territory.ts` | projets locaux | relations avec 7 acteurs | `territory` | P |
| Presse | `press.ts` | faits de la partie | revue de presse, interviews, relations présidents | `press` | P / V |
| Agenda | `agenda.ts` | demandes de rendez-vous | créneaux, effets des rencontres | `agenda` | A / R |
| Dilemmes | `dilemmas.ts` | situations détectées | effet immédiat | `dilemmas` | P / R |
| Imprévus | `surprises.ts` | tirage | effet immédiat | `surprises` | P / R |
| Après-match | `postMatch.ts` | résultat | moral, image | `postMatch` | P / R |
| Engagements | `commitments.ts` | promesses | petit bonus/malus | `commitments` | P |
| Réunion de direction | `boardroom.ts` | état du club | décisions, études, démissions | `boardroom` | A / R |
| Recrutement / vente | `recruitment.ts`, `saleDossier.ts` | listes du DS, offres | arbitrage, mémoire | `recruit`, `sale` | A / R |
| Bureau du DAF | `dafDesk.ts` | grand livre | prévision, leviers | `daf` | A |
| Bilans | `monthly.ts`, `briefing.ts`, `presidency.ts` | état | lectures, livre d'histoire | `monthly`, `presidency` | V / R |
| Clubs rivaux | `market.ts`, `staff/life.ts` | résultats, trésorerie | transferts, entraîneurs | `world` | P (pas de stratégie ni de propriétaire qui change) |
| Sauvegardes | `career.ts` (`validateCareer`), `apps/web/src/storage.ts` | JSON | migrations 1→5 | IndexedDB, export gzip | A |

## Liens manquants (les plus importants)

1. **Personnes → initiatives** : aucun personnage n'agit seul (contacter, menacer, fuiter, proposer).
2. **Décision → effets différés tracés** : les effets sont immédiats, rarement à 3, 12 ou 36 mois, jamais reliés à leur
   cause dans un journal.
3. **Rivaux → stratégie → marché** : la politique d'un club ne change pas ses achats, son entraîneur ou ses ambitions.
4. **Joueurs → carrière voulue** : un joueur ne réclame rien, ne pousse pas son agent, ne refuse pas une
   prolongation pour son temps de jeu.
5. **Implication → rythme** : le niveau d'implication ne règle pas le volume de décisions.
