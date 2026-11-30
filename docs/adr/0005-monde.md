# 0005. Modèle mondial

## Décision
Données statiques versionnées, embarquées dans l'application pour rester hors ligne :
- `Confederation` : UEFA, CONMEBOL, CONCACAF, CAF, AFC, OFC ;
- `Country` : code, nom, confédération, devise, saison (`aug-may`, `jul-jun`, `feb-dec`…), profil économique ;
- `LeagueDef` : pays, niveau, nombre de clubs, format (aller-retour, ou ouverture et clôture), promotions et relégations, barrages, règles de classement, source et date ;
- `ClubSeed` : nom réel, ville, stade, capacité, force estimée, source.

Les identifiants belges actuels deviennent un pack de pays parmi d'autres. La génération reste déterministe à partir d'une graine.

Priorités (choix de Simon, 30/11) : réel d'abord, généré plus tard. Ligues réelles prévues :
- Argentine ;
- Mexique (Liga MX) ;
- Maroc (Botola Pro) ;
- Japon (J1) ;
- Nouvelle-Zélande ;
- France (Ligue 1) ;
- Belgique (existante).

Les pays sans données vérifiées figurent au répertoire, mais ne sont pas jouables tant qu'ils ne sont pas générés et signalés comme tels.

## Statut
À livrer en 3B (modèle) et 3C (ligues).

## Livré en 0.41
`packages/engine/src/world/geo.ts` : les 6 confédérations et les 211 associations de la FIFA (code FIFA, nom, devise ISO 4217). Belgique jouable ; Argentine, Mexique, Maroc, Japon, Nouvelle-Zélande et France prévues avec leur calendrier réel ; les autres pays sont au répertoire seulement.

## Livré en 0.42
Les six ligues prévues sont jouables (`world/packs.ts`, ADR 0008). Nouvelle partie : confédération, pays, puis club.
