# Reprise 0.67 · Lot 4 · Campus, tribunes, maillots, gazette (0.71.0)

## Campus (`packages/engine/src/campus.ts`, écran `apps/web/src/p5/Campus.tsx`)

Le campus compte six bâtiments : stade, centre d'entraînement, académie, centre médical, bureaux et boutique.
Chacun a :
- un **niveau** de 1 à 5 ;
- un **état** de 0 à 100, qui s'use chaque mois (le stade plus vite) ;
- une **capacité** lisible (places, terrains, jeunes, postes de soins, postes de travail, m²) ;
- un **responsable** du staff (DG, entraîneur, responsable formation, DAF, directeur commercial) ;
- éventuellement un **chantier**.

**Niveau de départ.** Il est déduit de l'état réel du club :
- le stade, de sa capacité ;
- l'académie, du classement des centres de formation (même source que le module formation) ;
- le reste, de la réputation du club.

Les comptes de départ incluent déjà le fonctionnement de ces bâtiments. Les effets ne portent donc que sur l'écart
au niveau de départ, qu'il vienne de vos travaux ou de l'usure que vous laissez faire.

### Gestes

| Geste | Coût | Ce qui se passe |
|---|---|---|
| Commander une étude | 1 créneau, 2 % du devis (au moins 5 000 €) au grand livre | Devis précis, durée, risque de retard par mois, valable six mois |
| Financer les travaux | Paiements mensuels (investissement) | Chantier daté ; à la fin : niveau +1 (agrandissement) ou état 100 (rénovation) |
| Visiter le chantier | 1 créneau, une fois par mois | Risque de retard du mois ramené à 4 % |

**Retards.** Un mois de retard coûte 4 % de surcoût et décale la fin prévue. Le retard est inscrit au journal.

**Fonctionnement.** Chaque niveau ajouté coûte aussi en fonctionnement, chaque mois, au grand livre.

**Dossier.** Un bâtiment dont l'état passe sous 38 devient un dossier, porté par son responsable : commander une
étude de rénovation, ou reporter.

**Stade.** Pour l'agrandir, on passe par les projets de stade existants (permis, recours, travaux). Le campus
n'en gère que l'état.

### Effets moteur (écart au niveau de départ)

- **Centre médical.** Chaque niveau ajouté donne 12 % de chances par jour de gagner un jour de guérison par
  blessé. Un centre usé ralentit la guérison.
- **Centre d'entraînement.**
  - Chaque niveau ajouté donne 5 % de chances par mois et par joueur de 23 ans ou moins de gagner un point dans
    une qualité clé.
  - Sous 40 d'état, le moral de l'effectif perd 1 point par mois.
- **Académie.** Chaque niveau ajouté donne +1 de qualité du centre de formation, donc des jeunes promus
  meilleurs. Sous 40 d'état : −0,5.
- **Bureaux.** Un niveau ajouté donne un rendez-vous de plus par semaine dans l'agenda.
- **Boutique.** Chaque niveau ajouté donne +6 % de ventes les jours de match. Sous 40 d'état : −5 %.
- **Stade.** Sous 50 d'état, l'affluence baisse (jusqu'à −5 %).

### Le dessin

Le plan du campus change avec le jeu :
- la surface bâtie grandit avec le niveau ;
- les terrains d'entraînement se multiplient ;
- la couleur du toit suit l'état ;
- un chantier est entouré d'un pointillé.

Toucher un bâtiment ouvre sa fiche.

## Tribunes par secteur (`stadiumSectors`, onglet Stade)

Le dernier match à domicile est montré tribune par tribune : principale, opposée, virage et parcage visiteurs.
- **Remplissage.** Les abonnés et les familles sont en principale. Le virage se remplit selon l'humeur des ultras.
  Les visiteurs sont plus ou moins nombreux selon la réputation de l'adversaire.
- **Ambiance.** Elle vient des organisations de supporters du lot 3 et des jauges d'image.
- **Incidents.** Ceux de la saison, tirés du journal, sont attribués au virage.

Les rendez-vous du président le jour du match (rencontrer les supporters, recevoir les partenaires) restent sur le
même écran.

## Tenues (`packages/engine/src/kits.ts`)

**Une collection par saison.** Domicile, extérieur et troisième tenue, aux couleurs du club. L'équipementier et le
sponsor maillot sont ceux sous contrat ce jour-là (module partenariats). Les collections passées restent
consultables.

**Le choix du président** pour la saison suivante se fait de janvier à juin :
- **Tradition.** Le motif historique du club est gardé. Les ultras gagnent +2.
- **Nouveau dessin.** La boutique vend 4 % de plus les jours de match pendant la saison. Les ultras perdent 3, le
  public gagne 1.

Sans choix, l'équipementier reconduit la tradition. La sortie de la collection est inscrite au journal.

## Gazette (`packages/engine/src/gazette.ts`, écran `apps/web/src/p5/Gazette.tsx`)

Chaque lundi paraît un numéro tiré du journal de la semaine :
- **une couverture** : le fait le plus important (décision du président, fait majeur) ;
- **des articles par rubrique**, avec leurs conséquences et leur « pourquoi » (les causes inscrites au journal) ;
- **les résultats et le classement** ;
- **les rumeurs**, avec leur source : l'entourage de la personne qui agit, une source au club, ou les bruits de
  couloir.

Rien n'est inventé : chaque article renvoie à une entrée du journal. Les 60 derniers numéros sont archivés.

## Preuves

- **Tests.** `packages/engine/test/campus.test.ts` (9 cas) couvre :
  - niveaux de départ ;
  - étude, chantier, paiements, niveau gagné, surcoût de fonctionnement ;
  - retard et visite ;
  - effets des bureaux, de la boutique, du stade et de l'entraînement ;
  - guérison plus rapide ;
  - dossier d'usure ;
  - tribunes ;
  - collections et choix du président ;
  - gazette reliée au journal.
- **Parcours e2e.** `apps/web/e2e/rc-parcours.cjs`, étape 3 quater :
  - 4 tribunes ;
  - 6 bâtiments ;
  - fiche d'un bâtiment, avec étude et devis ;
  - 3 tenues ;
  - gazette parue ;
  - pas de défilement horizontal.

  Captures : `26-batiment.png`, `27-campus.png`, `28-gazette.png`.
- **Démonstration sur 330 jours** (Antwerp, OHL, Genk, Cercle, Dender), sans geste du président :
  - 39 à 45 numéros de la gazette ;
  - un dossier d'usure du stade à OHL et à Genk ;
  - des campus distincts selon les clubs.

## Limites connues

- Les coûts et durées des chantiers sont des règles du jeu, à l'ordre de grandeur des centres belges, sans devis
  réel club par club.
- La gazette n'a pas d'illustration de couverture. Une semaine sans fait marquant ne donne qu'une page de
  résultats.
- Le stade reste un plan schématique, sans vue détaillée.
