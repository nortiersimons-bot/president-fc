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
- Formats (réglé en 0.47, sauf la phase nationale néo-zélandaise).
- ~~Argentine en aller simple sur 29 journées~~ (format 2027 en 0.47).
- ~~Les fenêtres de transferts suivent encore les dates belges~~ (réglé en 0.47).
- Une relégation en division non simulée termine la partie, comme en Belgique ; le message dit que la division n'est pas encore jouable.
- Pas de coupes nationales ni continentales hors Belgique.

## Conséquences
- Une sauvegarde sans `world.country` reste belge : aucune migration nécessaire, le schéma reste en version 5.
- Le contexte est un état de module : une seule partie active à la fois. L'application le relie avant chaque affichage de la partie.

## Statut
Acceptée, livrée en 0.42.

## Livré en 0.47 (phase 3D) : formats réels et mercatos
- `competition/formats.ts` décrit le format de chaque pack. Argentine 2027 : 30 clubs, Apertura et Clausura de 15 journées (la journée des clásicos est la 23e), phase finale des 16 premiers de chaque phase (match unique, demi-finales et finale sur terrain neutre), tableau annuel (son premier est champion), deux relégués : le dernier annuel et le dernier des moyennes sur trois saisons. Liga MX : Apertura et Clausura de 17 journées, Liguilla des 8 premiers en aller-retour (le mieux classé passe à égalité, sauf en finale), appariements refaits, pas de relégation. Ligue 1 : barrage du 16e. Botola : barrages du 13e et du 14e (buts à l'extérieur, puis tirs au but). J1 : trois relégués et trois promus.
- Le moteur de match accepte les tirs au but sans prolongation et la règle des buts à l'extérieur ; une confrontation peut être tranchée par le classement (`Fixture.seedFavorite`).
- La saison garde ses phases (`SeasonState.halves`), ses phases finales (`knockouts`) et ses barrages (`barrages`). Une saison sauvegardée avant 0.47 se termine avec l'ancien format ; la suivante prend le nouveau.
- Les périodes de transferts suivent le pays (dates réelles 2026-27 quand elles sont publiées ; Argentine et Nouvelle-Zélande en partie estimées). Hors Belgique, le directeur sportif fait le point le 2e jour de la fenêtre puis toutes les deux semaines.

### Limites restantes
- La division inférieure n'est pas simulée : son classement (promus, adversaires des barrages) suit la réputation des clubs avec une part de hasard.
- Les moyennes argentines commencent avec la première saison jouée ; la date de reprise de la seconde phase est projetée.
- Nouvelle-Zélande : la seule Northern League, sans phase nationale.

## Livré en 0.48 (phase 3D) : coupes nationales et deuxièmes divisions réelles
- `competition/nationalCups.ts` : Coupe de France, Copa Argentina, Coupe du Trône, Coupe de l'Empereur et Chatham Cup, avec leurs tours, leurs dates réelles (ou projetées quand elles ne sont pas publiées) et leurs règles (terrain neutre en Argentine, tirs au but directs en France jusqu'aux demi-finales et en Argentine à tous les tours). Pas de coupe au Mexique.
- Choix de Simon (carte du 30/11, option recommandée appliquée en attendant sa réponse) : les clubs de l'élite affrontent les vrais clubs de deuxième division (Ligue 2, Primera Nacional, Botola 2, J2, NRFL), ajoutés au réservoir de chaque pack. Les places des clubs amateurs deviennent des exemptions : le tableau commence au tour que les clubs connus remplissent.
- Les tours se jouent le mercredi le plus proche de la vraie date, la finale à sa vraie date. Un match de championnat trop proche d'un match de coupe ou de phase finale est reporté au premier jour libre.
- Les primes de coupe se comptent depuis la finale.

### Limites
- Stades, capacités et couleurs de la Botola 2 et de la NRFL en grande partie estimés.
- Qualifications continentales des vainqueurs : en 0.50.

## Mise à jour 0.52 : compétitions continentales

- `competition/continental.ts` et `world/continentalData.ts` : Copa Libertadores (Argentine), Coupe des champions de la Concacaf (Mexique), Ligue des champions de l'AFC Élite (Japon), de la CAF (Maroc) et de l'OFC (Nouvelle-Zélande). Formats réels, places gagnées en championnat et en coupe, primes réelles en dollars converties dans la devise des comptes ; sources et estimations dans `docs/sources/competitions-continentales.md`.
- L'état vit dans `SeasonState.continental` (champ facultatif : pas de changement de schéma, les anciennes sauvegardes l'obtiennent à la saison suivante). Toutes les éditions se jouent entre le 1er juillet et le 30 juin du calendrier interne.
- Un match de championnat à moins de deux jours d'un match continental du même club est reporté au premier jour libre.
- 0.53 : Coupe intercontinentale dans `competition/intercontinental.ts`, état dans `World.intercontinental` (champ facultatif) car elle chevauche deux saisons du jeu ; créée quand un club du pack gagne sa compétition continentale.
- 0.54 : coupes d'Europe des clubs français (europe.ts : frenchEntries2026, frenchEntries).
- Restent : coupes secondaires (Sudamericana, ACL Two, Coupe de la confédération), coefficients UEFA évolutifs.
