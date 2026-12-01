# Carte de navigation et de l'expérience du joueur (0.84.0)

Règle de l'étape 13 : **le lieu donne le contexte, l'action fait décider, l'écran de détail donne les chiffres.** Un
lieu ouvre d'abord une scène ou un résumé. Les tableaux et les montants sont un niveau plus bas.

## 1. Les sept lieux

Sur téléphone, la barre du bas montre Bureau, Sport, Mercato et Monde. Le bouton « Club » ouvre les trois autres
lieux : Finances, Stade et Propriété. Sur tablette et ordinateur, les sept lieux sont dans la barre.

| Lieu | Espaces | Ce que le lieu montre d'abord | Où sont les chiffres |
| --- | --- | --- | --- |
| **Bureau du président** | Centre de commandement · Messages · Agenda | Le bureau illustré : qui attend, la journée (matin, après-midi, soir), les dossiers sur le bureau, le campus par la fenêtre | Fiches des dossiers, agenda de la semaine |
| **Pôle sportif** | Effectif · Staff · Mandats | Les cartes des joueurs et du staff, les alertes (blessures, contrats) | Fiche joueur, contrats, mandats délégués |
| **Cellule de recrutement** | Mercato | Cibles, offres reçues, dossiers de vente | Négociation, clauses, montants |
| **Monde du football** | Classements · Rivaux · Calendrier · Anciens joueurs · Histoire | La salle des rivaux (fanions), le graphique des places | Fiche d'un rival, récit d'une saison, « Ce que le jeu simule » |
| **Direction financière** | Finances | Le bureau du DAF, le plan de licence quand une saison de licence est en cours | Trésorerie, fonds propres, options datées |
| **Stade et vie du club** | Stade · Campus et maillots · Supporters · Presse et relations · Gazette · Territoire | Le stade en scène, le campus, le local des supporters, la salle de presse | Affluences, billets, sanctions, engagements |
| **Propriété et gouvernance** | Gouvernance · Patrimoine · Historique | Le conseil, l'actionnaire, la fortune du propriétaire | Bilan, historique paginé (15 lignes, puis « Afficher les suivants ») |

Le lot H a séparé **« Supporters »** et **« Presse et relations »**. Avant, un seul espace empilait image,
supporters, presse, relations et engagements, soit 10 écrans de haut sur téléphone. La presse (salle de presse,
relations entre présidents, engagements) a maintenant son espace. Le briefing du bureau y mène directement.

## 2. Les scènes et les fiches

| Scène | Où on la trouve | Ce qu'on y fait |
| --- | --- | --- |
| Bureau illustré | Bureau, à l'arrivée | Toucher une personne présente, ouvrir un dossier, aller au conseil, regarder par la fenêtre |
| Campus | Fenêtre du bureau, ou Stade › Campus | Voir qui est où, ouvrir un bâtiment, parler à quelqu'un |
| Conversation | Toucher une personne | Répondre ; chaque réponse change un état du moteur |
| Salle du conseil | Bureau › Salle du conseil | Points à l'ordre du jour, votes |
| Jour de match | Stade, le jour d'un match à domicile | Avant, mi-temps et après le match |
| Fiche de dossier | Bureau › Sur votre bureau | Positions, connu ou incertain, options chiffrées, décision |
| Fiche d'un rival | Monde › Rivaux | Propriétaire (par type), entraîneur, moyens en rang, trajectoire |

Une fiche se ferme toujours par « ✕ » ou en touchant le fond. Au clavier, le focus entre dans la fiche et revient au
bouton qui l'a ouverte.

## 3. La boucle d'une journée

1. **Matin** : le briefing du bureau dit ce qui presse (licence, match, rendez-vous).
2. On **parle** aux personnes présentes, on **tranche** les dossiers, on **prend des rendez-vous** dans l'agenda.
3. **Après-midi** puis **soir** : la scène suit le moment, et les présents changent.
4. **« Terminer la journée »** : le moteur simule la nuit. Les rendez-vous ont lieu, le journal note ce qui s'est passé.
5. **Jour de match** : avant le match, la mi-temps et l'après-match.

## 4. Premiers pas (nouveau au lot H)

Une nouvelle partie affiche sur le bureau une carte « Premiers pas » avec cinq gestes. Chaque geste se coche quand le
moteur a enregistré l'action, jamais parce qu'un écran a été ouvert :

| Geste | Coché quand |
| --- | --- |
| Faire avancer la journée | la date ou le moment de la journée a changé |
| Parler à un responsable | un entretien est noté depuis le début de la partie |
| Prendre un rendez-vous | l'agenda contient un rendez-vous pris depuis le début |
| Trancher une décision | le journal contient une décision du président, ou une proposition a été acceptée ou refusée |
| Vivre un jour de match | le club a joué un match |

« Y aller » mène au bon lieu. « Masquer ces conseils » retire la carte pour de bon. Une partie créée avant 0.84.0 n'a
pas de premiers pas. Rien n'est inventé.

## 5. Raccourcis

- **Les signaux** du bureau (trésorerie, moral, licence…) mènent chacun au lieu qui les explique.
- **Le briefing** mène à la cible exacte : finances, presse, agenda, stade.
- **Le bandeau de la journée** : « Moment suivant » ; « Jour » et « Semaine » pour avancer plus vite ; « Choisir une
  date… ».
- **Le menu** (☰, en haut à droite) : sauvegardes, export, import, points de restauration, bilan de saison.
