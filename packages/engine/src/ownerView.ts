/**
 * Phase 5 · Lieu Propriété : bilan du propriétaire, en lecture.
 * Les actifs sont séparés des risques : une garantie donnée à la banque n'est pas de l'argent sorti, c'est une
 * exposition conditionnelle. Elle est donc montrée à part, jamais additionnée aux actifs.
 */
import type { Career } from './career.ts';
import { ownerState, wealth } from './owner.ts';

export interface OwnerBalance {
  parts: { liquid: number; illiquid: number; stake: number; loans: number };
  /** Actifs bruts (sans les dettes ni les garanties). */
  gross: number;
  debts: number;
  net: number;
  /** Actions (valeur estimée) et prêts au club. */
  invested: number;
  /** Part des actifs bruts placée dans le club (0 à 1). */
  share: number;
  guarantees: number;
  /** Garanties rapportées au patrimoine net (null si le patrimoine net est nul ou négatif). */
  riskShare: number | null;
  /** Argent versé au club et reçu de lui (écritures du propriétaire dont la contrepartie est le club). */
  putIn: number;
  gotBack: number;
}

export function ownerBalance(c: Career): OwnerBalance {
  const o = ownerState(c);
  const w = wealth(c);
  const parts = { liquid: Math.max(0, w.cash) + w.liquid + w.holding, illiquid: w.illiquid, stake: w.clubStake, loans: w.clubLoans };
  const gross = parts.liquid + parts.illiquid + parts.stake + parts.loans;
  const invested = parts.stake + parts.loans;
  const club = o.tx.filter((t) => t.counterparty === 'club');
  return {
    parts, gross, debts: w.debts + Math.max(0, -w.cash), net: w.net, invested,
    share: gross > 0 ? invested / gross : 0,
    guarantees: w.guarantees,
    riskShare: w.net > 0 ? w.guarantees / w.net : null,
    putIn: -club.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0),
    gotBack: club.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0),
  };
}
