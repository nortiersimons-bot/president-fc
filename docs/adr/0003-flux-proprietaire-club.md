# 0003. Relations financières entre propriétaire et club

## Règle
Aucun euro ne passe entre le propriétaire et le club sans une opération explicite. Chaque opération est enregistrée des deux côtés : dans le journal personnel et dans le grand livre du club.

| Opération | Propriétaire | Club | Conditions |
|---|---|---|---|
| Augmentation de capital | trésorerie en baisse, actions en hausse | `capital` : trésorerie et fonds propres en hausse | Les nouvelles actions sont émises à la valeur par action. Les associés suivent s'ils en ont les moyens ; sinon ils sont dilués. |
| Prêt d'actionnaire | trésorerie en baisse, créance sur le club | `loan` : trésorerie et dette en hausse (prêteur : le propriétaire) | Intérêts mensuels payés par le club, soumis au précompte de 30 % pour le propriétaire |
| Remboursement anticipé | trésorerie en hausse, créance en baisse | `loan-repayment` | Seulement si la trésorerie du club le permet |
| Garantie personnelle d'un prêt bancaire | aucun cash ; engagement conditionnel | `loan` bancaire | La banque prête au plus la moitié des actifs personnels hors club. Elle appelle la garantie si le club accumule des dettes échues. Le propriétaire paie alors le solde et devient créancier du club (subrogation). |
| Dividende | trésorerie en hausse, nette de précompte | `dividend` : trésorerie et fonds propres en baisse, hors résultat | Bénéfice distribuable (fonds propres au-delà du capital), trésorerie positive après paiement, aucune dette échue, fonds propres de licence respectés. Les minoritaires reçoivent leur part. |
| Vente d'actions | prix encaissé, impôt sur la plus-value | rien | Le prix va au vendeur, jamais au club |
| Achat d'actions aux minoritaires | trésorerie en baisse | rien | Prime de contrôle de 10 % (règle du jeu) |

## Conséquences
- La catégorie `dividend` réduit les réserves sans passer par le résultat. `record()` la traite à part, ce qui garde l'identité du bilan vérifiée par `balanceSheet().check`.
- Les intérêts d'un prêt d'actionnaire restent une charge du club. Le propriétaire les reçoit le même jour : `payLoans` les dépose dans `world.ownerReceipts`, que `ownerDaily` lit.

## Tests requis
- Une injection de capital n'est pas un prêt.
- La vente d'actions ne crédite pas le club.
- Une garantie ne crée pas de cash.
- Pas de dividende sans bénéfice distribuable ni solvabilité.
- Le bilan reste équilibré.
