# Président FC

Jeu mobile de gestion d'un club de football, du point de vue du **président** :
vous recrutez et dirigez le staff, fixez les budgets et validez les grandes
décisions. Vous ne jouez jamais les matchs : ils sont simulés automatiquement.

Univers fictif inspiré du football belge (D1 de 18 clubs sans play-offs,
D2 de 16 clubs, coupe nationale).

## Jouer sur votre téléphone Android

1. Ouvrez **https://nortiersimons-bot.github.io/president-fc/** dans Chrome.
2. Menu ⋮ puis **Ajouter à l'écran d'accueil** (ou **Installer l'application**).
3. Lancez le jeu depuis l'icône, comme une application.

Les parties sont enregistrées sur le téléphone. Effacer les données de Chrome
efface aussi les parties : pensez à exporter votre carrière (bientôt disponible).

## État d'avancement

| Jalon | Contenu | État |
| --- | --- | --- |
| J0 | Fondations : projet, tests, hasard reproductible, publication | Terminé |
| J1 | Monde et moteur de match, calibré sur la D1 belge | Terminé |
| J2 | Saison jouable : choix du club, calendrier, coupe nationale, bilan, saison suivante, sauvegarde sur l’appareil | Terminé |
| J3 | Staff et délégation : 5 responsables, mandats et seuils, dossiers à valider, licenciements, marché, historique | Terminé |
| J4 | Finances et transferts, vrais clubs belges 2026-27 (joueurs générés), barrages de montée | Terminé |
| J5 | Interface mobile et sauvegarde : plusieurs parties, points de restauration, export compressé, installation Android | Terminé |
| J6 | Recette de la V1 | À venir |

## Pour les développeurs

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm test          # tests du moteur
npm run typecheck # vérification des types
npm run dev       # application en local
npm run build     # version de production (apps/web/dist)
```

Organisation :

- `packages/engine` : moteur de jeu en TypeScript pur, sans dépendance au navigateur.
- `apps/web` : application React + Vite, installable (PWA).
