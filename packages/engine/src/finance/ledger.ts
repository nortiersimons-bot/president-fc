/**
 * Grand livre minimal : chaque mouvement d'argent est une écriture datée, en centimes.
 * Au jalon 3, seules les dépenses de staff (salaires, indemnités) y sont inscrites ;
 * les recettes, la trésorerie et les transferts arrivent au jalon 4.
 */
import { cents, type Cents } from '../money.ts';
import type { IsoDate, World } from '../world/types.ts';

export type TransactionCategory = 'staff-wages' | 'staff-compensation' | 'staff-compensation-received';

export interface Transaction {
  date: IsoDate;
  category: TransactionCategory;
  /** Positif : recette ; négatif : dépense. */
  amount: Cents;
  label: string;
}

export function record(world: World, clubId: string, t: Transaction): void {
  (world.ledger[clubId] ??= []).push(t);
}

export function totalBy(world: World, clubId: string, filter: (t: Transaction) => boolean = () => true): Cents {
  let s = 0;
  for (const t of world.ledger[clubId] ?? []) if (filter(t)) s += t.amount;
  return cents(s);
}
