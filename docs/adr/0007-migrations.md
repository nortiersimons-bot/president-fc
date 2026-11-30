# 0007. Migrations de sauvegardes

## Décision
- `CAREER_SCHEMA_VERSION` passe de 3 à 4.
- La migration 3 vers 4 :
  - fixe `mode = 'president'` ;
  - ne crée aucun patrimoine ;
  - marque toute la comptabilité comme de l'EUR (`currency: 'EUR'`).
- Une version inconnue, ou une sauvegarde plus récente que le jeu, est refusée avec un message clair. Une sauvegarde endommagée reprend au dernier point de restauration, comme aujourd'hui.

Sauvegardes témoins testées :
- 0.31 ;
- 0.35 ;
- 0.39, nouvelle ;
- une partie propriétaire 0.40.

Chacune doit pouvoir être lue, migrée, rejouée deux mois, exportée puis réimportée.
