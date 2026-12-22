# Président FC

Jeu de gestion où vous êtes **président d'un club de football belge**, du village à la Pro League. Vous gérez la caisse,
la buvette, les bénévoles, les sponsors, le comité, la commune et les supporters. L'entraîneur s'occupe du terrain, sauf si
vous choisissez la gestion totale.

- Les vrais clubs et les vraies séries belges de la saison 2026-27, de la P4 à la Jupiler Pro League. Les joueurs sont inventés.
- Le bouton **Continuer** avance jusqu'au prochain rendez-vous ; le double chevron avance plus vite.
- Les matchs se suivent en direct ou en résultat immédiat.
- Un bac à sable, sans souci d'argent, et un mode réalisme total.
- Les dettes comptent : on peut emprunter, étaler ou faire appel aux membres, mais un club qui reste dans le rouge finit par
  perdre des points, et son président.

## Jouer sur votre téléphone Android

1. Ouvrez **https://nortiersimons-bot.github.io/president-fc/** dans Chrome.
2. Menu ⋮ puis **Ajouter à l'écran d'accueil** (ou **Installer l'application**).
3. Lancez le jeu depuis l'icône, comme une application. Il fonctionne aussi hors ligne.

Les parties (cinq emplacements) sont enregistrées sur l'appareil. Effacer les données de Chrome les efface aussi : exportez-les
de temps en temps (Président › Réglages › Exporter).

## Vérifier le jeu

- `npm run typecheck` : types.
- `npm test` : tests du moteur.
- `npm run build && node apps/web/e2e/v2-pyramide.cjs` : une partie complète jouée dans Chromium (`W`, `H` et `DARK=1` règlent
  l'écran).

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
  - `src/v2` : l'interface du jeu.
  - `classique.html` et le reste de `src` : archive de l'ancienne interface, page à part sans lien depuis le jeu.
- `packages/engine/src/partie` : la partie en cours (caisse, dettes, comité, mercato, stade…) ; `src/pyramid` : la pyramide belge.
