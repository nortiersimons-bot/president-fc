/**
 * Niveau d'implication du président. Trois façons réelles de présider un club belge :
 * - « Au quotidien » : le président valide lui-même chaque dossier (prolongations, achats, ventes, apports) ;
 * - « Avec seuils » : le staff conclut seul dans des limites fixées, le reste remonte au président ;
 * - « Stratège » : le président fixe le cap et laisse décider son DG et son directeur sportif, comme un
 *   président de conseil d'administration qui s'appuie sur un CEO (Bart Verhaeghe et Bob Madou au Club
 *   Brugge). Il garde le contrat du DG, les licenciements et la relation avec l'actionnaire.
 *
 * Choisir un niveau règle d'un coup les mandats ; chaque mandat reste ensuite modifiable un par un.
 */
import { roundTo, u } from './world/context.ts';
import { defaultMandates, type Mandate, type Proposal } from './staff/delegation.ts';
import { audit, decide, pendingProposals, type DecisionInput } from './staff/president.ts';
import { staffRating } from './staff/staff.ts';
import { sponsorRecommendation } from './staff/commercial.ts';
import { valueOf } from './transfer/market.ts';
import { postMessage } from './inbox.ts';
import type { Career } from './career.ts';
import type { Cents } from './money.ts';

export type Involvement = 'quotidien' | 'seuils' | 'stratege';

export const INVOLVEMENT_LABEL: Record<Involvement, { label: string; detail: string }> = {
  quotidien: {
    label: 'Au quotidien',
    detail: 'Vous validez chaque prolongation, achat, vente et demande d’apport. Le staff prépare les dossiers, il ne conclut rien seul.',
  },
  seuils: {
    label: 'Avec seuils',
    detail: 'Le staff conclut seul dans les limites de ses mandats ; ce qui les dépasse, les postes vacants et le budget remontent à vous.',
  },
  stratege: {
    label: 'Stratège',
    detail: 'Votre DG et votre directeur sportif décident selon leur recommandation, vous êtes informé. Vous gardez le contrat du DG, les licenciements et la relation avec l’actionnaire.',
  },
};

export function involvementOf(c: Career): Involvement {
  return c.involvement ?? 'seuils';
}

function mandatesFor(level: Involvement, today: string, budgetTransfers: Cents): Mandate[] {
  const base = defaultMandates(today);
  if (level === 'seuils') return base;
  if (level === 'quotidien') return base.map((m) => ({ ...m, autonomy: 'propose' as const, updatedOn: today }));
  // Stratège : mandats larges, plafonnés par le budget de la saison.
  return base.map((m) => {
    const limits = { ...m.limits };
    if (m.domain === 'staff-renewal') Object.assign(limits, { maxWageRisePct: 20, maxContractYears: 3 });
    if (m.domain === 'player-renewal') Object.assign(limits, { maxWageRisePct: 30, maxContractYears: 4 });
    if (m.domain === 'player-purchase') Object.assign(limits, { maxContractYears: 4, maxFee: Math.max(limits.maxFee ?? 0, budgetTransfers) as Cents, maxWageMonthly: Math.max(limits.maxWageMonthly ?? 0, roundTo(u(5_000_000), 1_000)) as Cents });
    if (m.domain === 'player-sale') Object.assign(limits, { minFeePctOfValue: 100 });
    if (m.domain === 'sponsorship') Object.assign(limits, { minFeePctOfValue: 90 });
    return { ...m, autonomy: 'execute' as const, limits, updatedOn: today };
  });
}

/** Change le niveau d'implication : les mandats sont remis au réglage du niveau choisi. */
export function setInvolvement(c: Career, level: Involvement): string {
  const today = c.world.currentDate;
  c.involvement = level;
  c.mandates = mandatesFor(level, today, c.world.finance[c.clubId]!.budget.transfers);
  c.autoFunding = level !== 'quotidien';
  audit(c, 'Président', 'Niveau d’implication', INVOLVEMENT_LABEL[level].label);
  return `Implication : ${INVOLVEMENT_LABEL[level].label}. ${INVOLVEMENT_LABEL[level].detail}`;
}

/**
 * Recommandation du staff sur un dossier : ce qu'il ferait si le président le laissait décider.
 * Renvoie null pour un dossier réservé au président.
 */
export function staffRecommendation(c: Career, p: Proposal): DecisionInput | null {
  if (p.reserved) return null;
  switch (p.kind) {
    case 'budget':
      return { action: 'option', optionId: 'equilibre' };
    case 'staff-shortlist':
    case 'player-shortlist':
      // Premier profil de la liste : le mieux évalué par le staff.
      return p.options.length ? { action: 'option', optionId: p.options[0]!.id } : null;
    case 'sponsor-offer':
      return sponsorRecommendation(p);
    case 'staff-poach': {
      const s = p.subjectStaffId ? c.world.staff[p.subjectStaffId] : undefined;
      // Un bon responsable, on tente de le garder ; sinon on encaisse l'indemnité.
      return { action: 'option', optionId: s && staffRating(s) >= 12 ? 'raise' : 'let-go' };
    }
    case 'player-offer': {
      const player = c.world.players[String(p.data.playerId)];
      const fee = Number(p.data.fee);
      if (!player) return { action: 'option', optionId: 'refuse' };
      return { action: 'option', optionId: fee >= valueOf(c.world, player) ? 'accept' : 'counter' };
    }
    case 'staff-renewal':
    case 'player-renewal':
      return { action: 'accept' };
    default:
      return null;
  }
}

/** En mode Stratège, le staff tranche chaque jour les dossiers qui ne sont pas réservés au président. */
export function delegateDaily(c: Career): void {
  if (involvementOf(c) !== 'stratege' || c.phase !== 'season') return;
  for (const p of pendingProposals(c)) {
    const input = staffRecommendation(c, p);
    if (!input) continue;
    const who = p.fromRole ? { DG: 'Le DG', DS: 'Le directeur sportif', DAF: 'Le directeur financier', COACH: 'L’entraîneur', SCOUT: 'Le recruteur', COM: 'Le directeur commercial' }[p.fromRole] ?? 'Le staff' : 'Le conseil d’administration';
    let result: string;
    try {
      result = decide(c, p.id, input);
    } catch {
      continue;
    }
    audit(c, who, 'Décision déléguée', `${p.title} : ${result}`);
    postMessage(c, { kind: 'staff', title: `Décidé par le staff : ${p.title}`, body: `${who} a tranché, comme vous le lui avez délégué. ${result}` });
  }
}
