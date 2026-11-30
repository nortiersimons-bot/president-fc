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
