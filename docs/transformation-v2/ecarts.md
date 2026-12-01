# Écarts avec le cahier « Audit 0.76 » et défauts classés

P0 : bloque le critère d'acceptation ou fausse la preuve. P1 : dégrade nettement l'expérience. P2 : finition.

## P0

| # | Défaut | Preuve | Lot |
| --- | --- | --- | --- |
| P0-1 | Campus tronqué de 320 à 430 px, défilement horizontal imposé | `scene.css` : `.cs-svg { min-width: 620px }`, `.cs-scroll { overflow-x: auto }` | A |
| P0-2 | Captures de preuve masquées par le toast « Sauvegarde importée » | `captures-transformation/390-01-campus.png` | A |
| P0-3 | Une rencontre donne +3 de relation quel que soit l'échange | `commands.ts` `meet` | A puis B |
| P0-4 | Un propriétaire riche perd sa licence faute d'apport en fonds propres | banc 20 × 5 à 0.76.0 : Lommel (reconstruction), licence refusée le 1/7/2030 | F |
| P0-5 | Fonds propres exigés par la licence jamais montrés au joueur | `requiredEquity` absent de `apps/web` | F |
| P0-6 | Parcours de la scène hors CI | `.github/workflows` n'appelle ni `tr-campus` ni `tr-jeune` | A |

## P1

| # | Défaut | Lot |
| --- | --- | --- |
| P1-1 | Personnes figées à leur poste, sans planning ni absence | B |
| P1-2 | Humeur = relation ; `trust` (agents) et `relation` (staff) sans règle commune | B |
| P1-3 | Conversations sans question, réponse, promesse ni mémoire de l'échange | B |
| P1-4 | Pas de briefing quotidien ; journée sans identité (séance, travaux, réunion, jour calme) | B |
| P1-5 | Bureau présidentiel : liste « Sur votre bureau », pas de lieu | C |
| P1-6 | Conseil d'administration : fenêtre, pas de salle ni de sièges | C |
| P1-7 | Stade : plan schématique ; affluence réelle non représentée par une foule | D |
| P1-8 | Jour de match : direct en texte et courbe, sans stade | D |
| P1-9 | Supporters : six groupes en cartes et jauges | E |
| P1-10 | Dessins géométriques : personnages de 30 unités, aucun mobilier, aucune matière | A puis chaque lieu |
| P1-11 | Joueurs présents limités à deux types de dossiers, deux au plus | B |
| P1-12 | Pas de vue des rivaux ni des carrières (`careersOf`, rivaux absents du web) | G |

## P2

| # | Défaut | Lot |
| --- | --- | --- |
| P2-1 | Lumière déduite du jour de la semaine | B |
| P2-2 | Écart de chiffres ADR / banc (expliqué dans `audit-actuel.md` §4, script à corriger) | A |
| P2-3 | Hero du Bureau laisse un vide à 1440 px | A |
| P2-4 | Libellé « Attend : … » répété pour chaque acteur d'un même dossier | A |

## Banc 20 graines × 5 saisons à 0.76.0

Voir `banc-20x5.txt`. Résumé ci-dessous, complété à la fin du banc.

- **18 carrières sur 20** vont au bout des cinq saisons, sur les huit scénarios (97 saisons jouées).
- **Lommel (reconstruction), licence refusée le 1/7/2030** alors que le propriétaire a encore 14 M€ de fortune.
  Les fonds propres du club sont à −5,9 M€ ; un apport d'environ 6 M€ aurait suffi. Le banc automatique n'apporte
  de l'argent que sur dette échue ou découvert, et le joueur n'a nulle part le montant de fonds propres exigé
  sous les yeux. C'est le défaut **P0-4** et **P0-5**, corrigé au lot F.
- **Club Brugge (minoritaire)** : président démis le 1/7/2029, à la fin de sa grâce, avec un club 8e pour un
  objectif de 3e. Le cas est conforme à la règle.
- **Rythme** : 18,9 dossiers par saison, soit environ 1,6 par mois, et 2,3 titres répétés par saison. Les dossiers
  restent rares, comme le veut le cahier. Le cahier attend 2 à 4 occasions par semaine : elles devront venir de la
  boucle quotidienne (lot B), pas de dossiers en plus.
