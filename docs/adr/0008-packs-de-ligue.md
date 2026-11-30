# 0008. Packs de ligue réels hors Belgique

## Contexte
La phase 3C ouvre un vrai championnat jouable par confédération. Choix de Simon (30/11) : « réel d'abord, généré plus tard » et « les plus connus » : France (Ligue 1), Argentine (Liga Profesional), Mexique (Liga MX), Maroc (Botola Pro), Japon (J1 League), Nouvelle-Zélande (Northern League). La résidence fiscale suit toujours le pays du club.

## Décision
1. **Pack de ligue** (`world/packs.ts`) : vrais clubs, villes, stades et capacités, nombre de relégués, date de la première journée. La force de chaque club vient d'un indicateur réel propre à la ligue (points, rang final, valeur des effectifs), ramené entre le plus faible et le plus fort club. Les bornes de niveau et de réputation de chaque ligue sont des estimations du jeu. Une capacité ou un indicateur sans source est marqué `estimated`. Les sources restent dans le code ; elles ne s'affichent pas dans le jeu.
2. **Contexte du monde** (`world/context.ts`) : pays, échelle économique et décalage du calendrier. Il est lié à la création du monde, au chargement d'une sauvegarde, à chaque avance du temps et à l'affichage de la partie. Les barèmes de `finance/economy.ts`, les salaires des responsables et le marché étranger s'y multiplient.
3. **Échelle économique** : les produits moyens modélisés des clubs de la ligue visent les produits réels moyens par club (Ligue 1 et Botola publiés ; Argentine, Mexique, Japon et Nouvelle-Zélande estimés). Les prix des places suivent une échelle par pays (estimation). Les salaires des joueurs visent 70 % des produits, comme le modèle belge du jeu (estimation).
4. **Calendrier sur l'année civile** (Argentine, Nouvelle-Zélande) : le moteur garde une saison interne de juillet à juin. Les dates internes sont décalées de 182 jours (26 semaines, même jour de la semaine). L'affichage ajoute le décalage, et la saison s'appelle par son année civile (« 2027 »).
5. **Comptes en euros en 3C**. La devise du pays est connue (`Club.currency` reste EUR pour les comptes). Les comptes en devise locale viendront en 3D, avec une mise à jour de l'ADR 0004.
6. **Modules belges** désactivés hors Belgique, faute de données réelles : coupe nationale, coupes d'Europe, procédure de licence, territoire (communes et subsides belges), panneaux solaires (cas belges).

## Simplifications assumées (reportées)
- Formats : Apertura et Clausura argentines et mexicaines (zones, Liguilla, play-in), barrages de relégation et de promotion, phase nationale néo-zélandaise. Chaque pack les liste dans `simplified`.
- Argentine en aller simple sur 29 journées : la saison se termine en septembre au lieu de décembre.
- Les fenêtres de transferts suivent encore les dates belges (en date interne).
- Une relégation en division non simulée termine la partie, comme en Belgique ; le message dit que la division n'est pas encore jouable.
- Pas de coupes nationales ni continentales hors Belgique.

## Conséquences
- Une sauvegarde sans `world.country` reste belge : aucune migration nécessaire, le schéma reste en version 5.
- Le contexte est un état de module : une seule partie active à la fois. L'application le relie avant chaque affichage de la partie.

## Statut
Acceptée, livrée en 0.42.
