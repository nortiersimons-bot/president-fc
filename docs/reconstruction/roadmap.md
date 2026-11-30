# Reconstruction · Feuille de route

Choix de Simon (30/11) : enchaîner A → H sans pause, validation par Simon à la fin. Chaque lot n'est poussé sur `main`
que si typecheck, tests et build passent.

| Lot | Contenu | Preuve (test ou script) | Dépend de |
|---|---|---|---|
| A. Fondations | noyau `sim/` (journal, effets différés, dossiers, pacing), premiers détecteurs, nouvelle interface par défaut, centre de commandement autour des dossiers et du journal | partie de 90 jours : décisions, délégation, conséquences persistées, historique explicable | — |
| B. Personnes | traits et objectifs des joueurs et du staff, initiatives (DS, entraîneur, DAF, agents), divergences entre responsables, mémoire reliée au journal | scénario : deux responsables divergent, agissent, négocient, changent l'état du club | A |
| C. Sport et carrières | ambitions des joueurs, temps de jeu, demandes, agents, mercato concurrentiel relié aux dossiers | scénario sur deux saisons : progression, conflit de temps de jeu, transfert concurrentiel | B |
| D. Économie | prévision à trois scénarios, crise de trésorerie en dossier, options de financement distinctes | scénario de crise et redressement, écritures vérifiées | A |
| E. Monde | stratégies et propriétaires des clubs IA, rachats calés sur le réel, changements de cap | 5 saisons : rivaux qui évoluent, rivalités, trajectoires crédibles | A |
| F. Communauté | groupes avec moyens d'action, sponsors avec clauses, stade en dossier par étapes | crise où plusieurs groupes réagissent différemment | B |
| G. Expérience | lieux centrés sur les activités, explication des indicateurs, onboarding, mobile | parcours mobile sans écran mort | A-F |
| H. Équilibrage | 10 graines × 5 saisons, rythme, stratégies dominantes, sauvegardes, CI | rapport de simulation, matrice de tests | A-G |

## Risques

- **Volume** : huit lots en une traite. Mitigation : chaque lot livre une boucle jouable et testée, poussée sur main.
- **Doublons** : les anciens dilemmes et imprévus coexistent un temps avec les dossiers ; ils sont retirés quand le
  dossier équivalent existe (liste dans le journal de réalisation).
- **Sauvegardes** : migration 5 → 6 testée sur les fixtures existantes.
- **Pas d'auto-certification** : les tests prouvent des comportements du monde, pas le plaisir de jeu. Seul le test de
  Simon sur téléphone valide.
