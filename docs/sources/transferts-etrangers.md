# Ventes de joueurs aux clubs étrangers, par championnat (relevé du 30/11/2026)

Utilisé par `FOREIGN_DEMAND_BY_COUNTRY` (transfer/market.ts) : plafond des ventes à l'étranger par fenêtre.
Conversion au taux BCE du 19/11/2026 (1 € = 1,0992 USD ; 175,84 JPY).

| Pays | Chiffre réel | Valeur du jeu | Sources |
|---|---|---|---|
| Belgique | voir l'en-tête de market.ts | 420 M€ par an | Pro League, Voetbalkrant, Sporza |
| France | 1,71 Md USD reçus en 2025 (transferts internationaux, toute la FFF) ; hiver 2026 : plus de 215 M USD | 1,4 Md€ (90 % pour la L1, estimation), 87 % l'été | FIFA Global Transfer Report 2025, p. 26 (janv. 2026) ; El Litoral (05/02/2026) |
| Argentine | 220 M USD de ventes et prêts vers l'étranger en 2025 (toute l'AFA) | 200 M€, 75 % en milieu d'année (estimation) | FIFA GTR 2025 via NewsDigitales (29/01/2026) |
| Mexique | 73,75 M€ de ventes à l'été 2025 (Transfermarkt), exportations vers l'Europe en recul | 60 M€ par an (moitié vers l'étranger, hiver estimé) | ClaroSports (04/09/2025) ; FM105 (30/12/2025) |
| Japon | 8 096 M¥ d'indemnités de transfert reçues par 18 clubs de J1, exercice 2025 | 27,6 M€ (60 % vers l'étranger, estimation) | J.League, クラブ経営情報開示資料 2025 (26/05/2026) |
| Maroc | environ 18 M USD de ventes en 2025 | 16,4 M€ | Hespress English (07/04/2026) |
| Nouvelle-Zélande | non publié | 0,5 M€ (estimation) | — |

## Équilibrage sur plusieurs saisons (0.55)

Simulation de 6 saisons (trésorerie moyenne des 18 premiers clubs rapportée à leurs produits annuels) :

| Pack | Avant (0.51) | Après (0.55) |
|---|---|---|
| Argentine | trésorerie multipliée par 3,5 en 5 saisons, marge de 14 à 33 % | trésorerie stable, entre 0,6 et 0,7 an de produits ; marge de 5 à 19 % |
| France | stable | stable (0,6 à 0,76) |
| Mexique | pertes croissantes, trésorerie négative en saison 4 | stable (0,23 à 0,30), pertes de 0 à 9 % |
| Japon | stabilisé | stable (0,26 à 0,33) |

Règles du jeu (hors Belgique, clubs sans comptes publiés calés) :
- la masse salariale visée reprend tout ce que le club a encaissé la saison passée (billetterie, primes, ventes de joueurs), moins ses autres charges, avec 3 % de marge ;
- en devise à forte inflation (peso argentin), les clubs de l'IA renégocient chaque été l'inflation de l'année, en plus des 20 % de revalorisation possibles. Les contrats du club du joueur restent nominaux : c'est au président de les renégocier.

Première saison (0.56) : sans comptes de la saison précédente, le budget salarial compte aussi sur la part des ventes attendues à l'étranger (volume réel du pays, réparti selon le carré de la réputation, divisions inférieures quatre fois moins : estimation), 75 % des produits attendus vont aux salaires, les contrats de départ peuvent être relevés de 60 % et la moitié des ventes attendues va aux recrues. Résultat comptable de la première saison : France 41 → 30 %, Argentine 33 → 22 %, Mexique −3 %, Japon +1 %. L'excédent restant en France et en Argentine vient des plus-values de cession (les achats sont amortis sur la durée des contrats) ; la trésorerie, elle, ne s'accumule pas (0,48 an de produits en France après la première saison, contre 0,7 ensuite).
