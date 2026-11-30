# 0004. Devises et taux de change

## Décision
- Les montants sont des entiers en unités mineures, accompagnés d'un code ISO 4217 : `Money { minor: number; currency: CurrencyCode }`.
- La comptabilité d'un club se tient dans sa devise fonctionnelle. Toutes les données existantes (`Cents`) sont de l'EUR, et la migration l'écrit explicitement.
- Additionner ou comparer deux devises différentes lève une erreur. Pour passer d'une devise à l'autre, `convert(money, to, date)` utilise un taux daté, et ce taux est enregistré avec l'opération.
- Le nombre de décimales vient de la table ISO : 0 pour JPY, 2 pour EUR, USD, ARS, MXN, MAD, NZD.
- Taux de départ : les taux réels de la date de début. Ils varient ensuite chaque mois par un pas log-normal déterministe, calibré sur la volatilité historique de chaque devise (choix de Simon, 30/11).
- Le patrimoine du propriétaire est consolidé dans sa devise de référence. Les gains et pertes de change sont calculés et journalisés.

## Statut
À livrer en 3B. En 0.40, tout est en EUR : chaque opération du journal personnel porte déjà `currency: 'EUR'`.

## Livré en 0.41
- `packages/engine/src/currency.ts` : `Money`, décimales ISO, arrondi « demi loin de zéro », garde contre les devises mélangées, `convert` daté, `fxMonthly`.
- Taux de départ réels : BCE 19/11/2026, Bank Al-Maghrib 11/11/2026 (panier 60 % euro, 40 % dollar), EUR/ARS 30/11/2026, parités fixes et ancrages officiels.
- Volatilités et dérives : estimations du jeu, signalées comme telles dans le code.
- Une devise sans taux réel n'a pas de taux : la conversion lève une erreur.
- Migration 4 → 5 : clubs `country: 'BEL'`, `currency: 'EUR'` ; état des taux créé à la date de la partie.

## Livré en 0.46 (phase 3D) : comptes en devise locale
- Une nouvelle partie hors zone euro tient ses comptes dans la devise du pays : ARS (Argentine), MXN (Mexique), MAD (Maroc), JPY (Japon), NZD (Nouvelle-Zélande). La Belgique et la France restent en EUR. `World.currency` porte la devise ; chaque club a `currency`.
- **Unité de compte** : les barèmes du moteur restent écrits en euros du modèle. `World.economy.unit` (unités de la devise pour 1 € du modèle) vaut le taux réel du début de partie (BCE, Bank Al-Maghrib, cotation ARS). `world/context.ts` expose `unit()`, `u(x)` (barème en devise locale), `step(x)` et `roundTo(x, pas)` (pas ronds dans la devise : 10 000 € → 2 000 000 ¥). Tous les seuils, plafonds, coûts et arrondis du moteur actif hors Belgique passent par ces fonctions.
- **Centièmes** : la comptabilité du jeu compte en centièmes de l'unité, y compris pour le yen (le type `Cents` désigne des centièmes de la devise des comptes). Les conversions `Money` (unités mineures ISO) se font par unités majeures (`fromMajor(minor / 100, devise)`), à l'affichage et entre devises.
- **Inflation** : au 1er juillet, `indexMoneyUnit` multiplie l'unité par la dérive estimée de la devise (peso argentin : +25 % par an, estimation). Les nouveaux salaires, droits TV et prix suivent ; les contrats en cours et la trésorerie restent nominaux. Les devises sans dérive ne bougent pas.
- **Propriétaire** : la résidence fiscale est le pays du club (choix de Simon) ; son patrimoine est tenu dans la même devise. `clubToOwner` convertit si les devises diffèrent (anciennes parties).
- **Affichage** : `formatEuros` et `formatCompact` utilisent la devise du monde actif (« 12,4 M ARS », « 850 k¥ »). Les champs de saisie indiquent la devise.
- **Linéarité vérifiée** : `test/currencyUnit.test.ts` joue la même saison avec une unité de 1 et de 1 000 ; trésorerie, budgets, emprunts et patrimoine doivent être exactement 1 000 fois plus grands, avec les mêmes résultats et les mêmes transferts. Un barème oublié casse ce test.
- **Anciennes sauvegardes** : sans `currency` ni `unit`, une partie reste en euros (aucun montant historique n'est réinterprété).

## Limites
- Les barèmes fiscaux personnels restent belges (convertis) jusqu'à la 3E.
- Les seuils réels belges (amendes, coûts de stade, indemnités FIFA en euros) sont convertis au taux de départ, faute de barème local.
