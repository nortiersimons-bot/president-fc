/**
 * Ce que l'actionnaire d'un club accepte de remettre chaque saison. Même règle pour tous les clubs,
 * celui du joueur comme ceux de l'ordinateur : la plus lourde perte des deux derniers exercices publiés
 * (que l'actionnaire a dû couvrir), majorée de 10 %, ou 10 % du chiffre d'affaires si le club gagnait de l'argent ; au
 * moins 1 M€. Un apport publié plus élevé sert de référence (fiches de world/owners.ts).
 *
 * Repère réel : les propriétaires de D1 et D2 ont apporté 200 M€ en 2025 pour une perte nette de
 * −70,6 M€ (Sporza, 11/02/2026). Au-delà de l'enveloppe, un club doit vendre, ou il accumule des dettes
 * échues et risque la licence, comme le RWDM en 2026.
 */
import { step, u } from '../world/context.ts';
import { cents, formatEuros } from '../money.ts';
import { ownerOf } from '../world/owners.ts';
import { record } from './ledger.ts';
import type { Club, IsoDate, World } from '../world/types.ts';

export const MIN_ENVELOPE_EUROS = 1_000_000;

export function envelopeFor(club: Club): { euros: number; basis: string } {
  const a = club.accounts;
  const owner = ownerOf(club.id, club.reserveOf);
  let euros = u(MIN_ENVELOPE_EUROS);
  let basis = `Montant minimal retenu par le jeu (${formatEuros(cents(euros * 100))}) : pas de comptes publiés exploitables.`;
  if (a) {
    // La plus lourde perte des deux derniers exercices publiés : c'est ce que l'actionnaire a déjà couvert.
    const worst = a.previous && a.previous.netResult < a.netResult ? { loss: a.previous.netResult, end: a.previous.periodEnd } : { loss: a.netResult, end: a.periodEnd };
    if (worst.loss < 0) {
      euros = Math.max(euros, Math.round((-worst.loss * 1.1) / 100_000) * 100_000);
      basis = `Perte publiée de ${formatEuros(cents(-worst.loss * 100))} au ${worst.end.split('-').reverse().join('/')} (plus lourde des deux derniers exercices), majorée de 10 % (estimation du jeu).`;
    } else {
      const turnover = a.turnover ?? a.grossMargin ?? 0;
      euros = Math.max(euros, Math.round((turnover * 0.1) / 100_000) * 100_000);
      basis = `Club bénéficiaire au ${a.periodEnd.split('-').reverse().join('/')} : 10 % du chiffre d’affaires publié (estimation du jeu).`;
    }
  }
  const published = Math.max(0, ...(owner?.injections ?? []).map((i) => i.euros));
  if (published > euros) {
    euros = published;
    basis = `Apport publié le plus élevé de l’actionnaire : ${formatEuros(cents(published * 100))} (${owner!.injections!.find((i) => i.euros === published)!.source}).`;
  }
  return { euros, basis };
}

/** Saison sportive d'une date : du 1er juillet au 30 juin. */
export function seasonOf(date: IsoDate): number {
  const y = Number(date.slice(0, 4));
  return date.slice(5) >= '07-01' ? y : y - 1;
}

/** Part de l'enveloppe encore disponible cette saison pour un club géré par l'ordinateur (en euros). */
export function aiEnvelopeLeft(world: World, clubId: string): number {
  const club = world.clubs[clubId]!;
  const used = world.ownerFunding?.[clubId];
  const season = seasonOf(world.currentDate);
  const spent = used && used.season === season ? used.euros : 0;
  // Lot E : un repreneur récent apporte ses propres moyens (plus élevés ou plus prudents que l'ancien actionnaire).
  const t = (world.takeovers ?? []).filter((x) => x.clubId === clubId && x.until >= world.currentDate).at(-1);
  return Math.max(0, (t ? Math.max(t.envelopeEuros, envelopeFor(club).euros) : envelopeFor(club).euros) - spent);
}

/**
 * Apport de l'actionnaire d'un club géré par l'ordinateur, plafonné par ce qui reste de l'enveloppe.
 * Renvoie le montant réellement apporté (en euros).
 */
export function aiOwnerFunds(world: World, clubId: string, wantedEuros: number, label: string): number {
  const s = step(100_000);
  const euros = Math.min(Math.ceil(wantedEuros / s) * s, Math.floor(aiEnvelopeLeft(world, clubId) / s) * s);
  if (euros <= 0) return 0;
  const season = seasonOf(world.currentDate);
  world.ownerFunding ??= {};
  const prev = world.ownerFunding[clubId];
  world.ownerFunding[clubId] = { season, euros: (prev && prev.season === season ? prev.euros : 0) + euros };
  record(world, clubId, { date: world.currentDate, category: 'capital', cash: cents(euros * 100), pnl: cents(0), label });
  return euros;
}

const NON_RECURRING = new Set(['capital', 'uefa-prize', 'continental-prize', 'loan', 'loan-repayment', 'transfer-purchase', 'transfer-sale', 'transfer-installment-paid', 'transfer-installment-received', 'investment', 'depreciation', 'amortization', 'agent-fees', 'staff-compensation', 'staff-compensation-received', 'player-compensation']);

/**
 * Prévision de trésorerie au 30 juin d'un club de l'ordinateur, hors transferts : trésorerie actuelle,
 * plus ce que l'actionnaire peut encore apporter, plus les mois restants au rythme des 90 derniers jours
 * (recettes et charges courantes). Négative : le club devra vendre pour tenir sans dettes échues.
 * Au début de saison (moins de 90 jours d'écritures), on prend les comptes de la saison passée.
 */
export function aiCashForecast(world: World, clubId: string): number {
  const f = world.finance[clubId]!;
  const today = world.currentDate;
  const season = seasonOf(today);
  const end = new Date(`${season + 1}-06-30T00:00:00Z`).getTime();
  const months = Math.max(0, (end - new Date(`${today}T00:00:00Z`).getTime()) / (30.4 * 86_400_000));
  const from = new Date(new Date(`${today}T00:00:00Z`).getTime() - 90 * 86_400_000).toISOString().slice(0, 10);
  const ledger = world.ledger[clubId] ?? [];
  let net = 0, days = 0;
  if (ledger.length && ledger[0]!.date <= from) {
    for (const t of ledger) if (t.date > from && !NON_RECURRING.has(t.category)) net += t.cash;
    days = 90;
  } else {
    const last = f.history.at(-1);
    if (last) {
      for (const [k, v] of Object.entries(last.cashByCategory)) if (!NON_RECURRING.has(k)) net += v as number;
      days = 365;
    }
  }
  const monthly = days ? (net / days) * 30.4 : 0;
  return f.cash + aiEnvelopeLeft(world, clubId) * 100 + monthly * months;
}
