# 0006. Simulation détaillée contre agrégée

## Décision
Quatre niveaux, comme dans le cahier :
- A : répertoire ;
- B : ligues chargées, avec matchs simulés ;
- C : ligues agrégées, où les résultats de saison sont tirés à partir de la force des clubs ;
- D : effectifs détaillés.

Seuls les clubs de la ligue du joueur, les adversaires continentaux et les cibles de marché ont des joueurs matérialisés. Les autres effectifs sont générés à la demande, de façon déterministe : graine = club + saison.

Il faut mesurer :
- la durée d'une journée ;
- la durée d'une saison ;
- la taille de la sauvegarde.

Seuils : moins de 1 Mo compressé après 3 saisons, et moins de 50 ms par journée sur un téléphone moyen.

## Statut
À livrer en 3C-3D.
