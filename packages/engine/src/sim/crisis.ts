/**
 * Reconstruction · Lot D : crise financière et redressement.
 *
 * La crise naît de l'état des comptes : des dettes échues (découvert au-delà de ce que la banque tolère) ou une
 * licence refusée en première instance. Le dossier suit le calendrier réel de la Commission des licences
 * (licence.ts : contrôle du 2 mars, décision du 24 avril, recours jusqu'au 22 mai). Chaque issue passe par des
 * écritures : augmentation de capital ou prêt d'actionnaire (patrimoine du propriétaire et comptes du club),
 * vente forcée d'un joueur, cession des créances de transferts (affacturage), plan d'économies.
 * La sortie de crise est constatée quand les dettes échues sont soldées, et reliée à ses causes.
 */
import type { Career } from '../career.ts';
import { react } from '../agents.ts';
import { boardOf, fundingLeft, requestFunding, seasonGap, softConfidence } from '../board.ts';
import { applyImage } from '../finance/image.ts';
import { balanceSheet, overdueDebts, record, type ClubFinance } from '../finance/ledger.ts';
import { playerWageBill } from '../finance/setup.ts';
import { imageOf } from '../imagePresident.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { capitalIncrease, isOwnerMode, lendToClub, ownerState, sellAsset, wealth } from '../owner.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL, type StaffRole } from '../staff/staff.ts';
import { executeTransfer, isWindowOpen, valueOf } from '../transfer/market.ts';
import { depthRank } from '../transfer/market.ts';
import { setTransferListed } from '../transfer/president.ts';
import { roundTo } from '../world/context.ts';
import type { Player } from '../world/types.ts';
import { financeKey, journalRecord, schedule, simAddDays, simOf, type DossierActor, type DossierOption, type EffectNote } from './core.ts';
import type { Detector } from './detectors.ts';

const pname = (p: Player) => `${p.firstName} ${p.lastName}`;
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

/** Décote de la cession des créances de transferts à un organisme financier (règle du jeu). */
export const FACTORING_DISCOUNT = 0.12;
/** Décote d'une vente forcée en cours de mercato : l'acheteur sait que le club doit vendre (règle du jeu). */
export const DISTRESS_DISCOUNT = 0.25;

function actor(c: Career, role: StaffRole, optionId: string, argument: string, confidence: number): DossierActor | null {
  const s = staffOf(c, role);
  if (!s) return null;
  const agent = role === 'DS' || role === 'DAF' || role === 'COACH' ? role : undefined;
  return { who: `${s.firstName} ${s.lastName}`, role: ROLE_LABEL[role], optionId, argument, confidence: Math.round(clamp(confidence)), ...(agent ? { agent } : {}) };
}

/** Étape du calendrier de la licence, pour dire ce qui est en jeu maintenant. */
function stakeNow(c: Career): { label: string; deadline: string } {
  const md = c.world.currentDate.slice(5);
  const y = c.world.currentDate.slice(0, 4);
  const lic = c.season.licences?.[c.clubId];
  if (lic?.outcome === 'refused' && lic.appealUntil) return { label: `Licence refusée en première instance. Recours possible jusqu’au 22 mai : sans dettes réglées d’ici là, le club quitte le football professionnel.`, deadline: lic.appealUntil };
  if (md >= '01-01' && md < '03-02') return { label: `Contrôle de la Commission des licences le 2 mars : des dettes échues encore ouvertes coûtent 3 points.`, deadline: `${y}-03-01` };
  if (md >= '03-02' && md < '04-24') return { label: `Décision de licence le 24 avril : des dettes échues encore ouvertes, et la licence est refusée.`, deadline: `${y}-04-23` };
  return { label: `Salaires, cotisations et fournisseurs en retard : la banque et les créanciers s’impatientent, et la prochaine licence se prépare dès maintenant.`, deadline: simAddDays(c.world.currentDate, 21) };
}

function receivablesTotal(f: ClubFinance): Cents {
  return cents(f.receivables.reduce((s, i) => s + i.amount, 0));
}

/** Joueur à vendre en urgence : le plus coté hors gardien titulaire. */
function distressCandidate(c: Career): Player | null {
  const club = c.world.clubs[c.clubId]!;
  const ps = club.playerIds.map((id) => c.world.players[id]!).filter((p) => p && !p.left && !(p.position === 'GK' && depthRank(c.world, p) === 1));
  ps.sort((a, b) => valueOf(c.world, b) - valueOf(c.world, a) || a.id.localeCompare(b.id));
  return ps[0] ?? null;
}

/** Le propriétaire réunit des liquidités : il vend d'abord ses placements liquides (écritures à son patrimoine). */
function raiseOwnerCash(c: Career, minor: number): number {
  const o = ownerState(c);
  for (const a of [...o.assets].sort((x, y) => x.value - y.value)) {
    if (o.cash >= minor) break;
    if (!['monetaire', 'obligations', 'actions'].includes(a.kind)) continue;
    const need = (minor - o.cash) / 100;
    try { sellAsset(c, a.id, a.value / 100 > need ? { euros: Math.ceil(need) } : {}); } catch { /* actif indisponible */ }
  }
  return o.cash;
}

/** Plan d'économies : recrutement gelé, budget salarial −10 %, les deux plus gros salaires hors titulaires en vente. */
function savingsPlan(c: Career): EffectNote {
  const f = c.world.finance[c.clubId]!;
  const club = c.world.clubs[c.clubId]!;
  f.budget = { ...f.budget, transfers: f.transferSpent, wagesMonthly: cents(Math.round(f.budget.wagesMonthly * 0.9)) };
  const big = club.playerIds.map((id) => c.world.players[id]!).filter((p) => p.contract && !p.transferListed && depthRank(c.world, p) > 1)
    .sort((a, b) => b.contract!.wageMonthly - a.contract!.wageMonthly).slice(0, 2);
  for (const p of big) setTransferListed(c, p.id, true);
  react(c, 'DS', -4, 'Plan d’économies : recrutement gelé', 'spend');
  react(c, 'DAF', 3, 'Plan d’économies adopté');
  return { system: 'finances', label: `Plan d’économies : recrutement gelé, budget salarial −10 %, ${big.map(pname).join(' et ') || 'aucun joueur'} en vente` };
}

/** Joueurs à mettre en vente pour combler un trou : les plus cotés (hors gardien titulaire), 3 au plus. */
function saleCandidates(c: Career, gap: number): Player[] {
  const club = c.world.clubs[c.clubId]!;
  const ps = club.playerIds.map((id) => c.world.players[id]!).filter((p) => p && !p.left && !p.loan && !p.transferListed && !(p.position === 'GK' && depthRank(c.world, p) === 1));
  ps.sort((a, b) => valueOf(c.world, b) - valueOf(c.world, a) || a.id.localeCompare(b.id));
  const out: Player[] = [];
  let sum = 0;
  for (const p of ps) {
    if (out.length >= 3 || sum >= gap) break;
    out.push(p);
    sum += valueOf(c.world, p) * 0.9;
  }
  return out;
}

/** Le mercato est ouvert, ou s'ouvre dans le mois (été : août ; hiver : décembre et janvier). */
function beforeOrDuringWindow(md: string): boolean {
  return (md >= '07-20' && md <= '08-25') || md >= '12-01' || md <= '01-25';
}

/**
 * Lot H : le trou de la saison, vu avant qu'il ne devienne une dette échue. Avant chaque mercato, le directeur
 * financier chiffre ce qui manquera au 30 juin (seasonGap) et met le président devant le choix réel des clubs
 * belges : vendre, appeler l'enveloppe prévue de l'actionnaire, économiser, ou attendre.
 */
const seasonGapDossier: Detector = {
  kind: 'trou-budget',
  cooldownDays: 75,
  detect(c) {
    const f = c.world.finance[c.clubId]!;
    const md = c.world.currentDate.slice(5);
    if (!beforeOrDuringWindow(md) || overdueDebts(f) > 0 || simOf(c).crisis) return [];
    if (!staffOf(c, 'DAF')) return [];
    const gap = seasonGap(c);
    // Sous un mois de salaires, le DAF gère seul (calendrier des recettes).
    if (gap < playerWageBill(c.world, c.world.clubs[c.clubId]!)) return [];
    const owner = isOwnerMode(c);
    const left = owner ? 0 : fundingLeft(c) * 100;
    const envelopeCovers = !owner && left >= gap;
    const sale = saleCandidates(c, gap);
    const saleValue = sale.reduce((a, p) => a + valueOf(c.world, p), 0);
    const options: DossierOption[] = [];
    if (sale.length) options.push({ id: 'vendre', label: `Mettre en vente ${sale.map(pname).join(', ')}`, summary: `Leur valeur réunie : ${formatEuros(cents(saleValue))}. Les acheteurs sont prévenus pendant le mercato ; vous gardez la main sur chaque offre.`, cost: 0,
      gains: ['Trésorerie', 'Licence'], losers: ['Entraîneur', 'Niveau de l’effectif'], risk: 'Un vendeur déclaré négocie en position de faiblesse : les offres seront sous la valeur.', later: [], actions: [{ kind: 'list', players: sale.map((p) => p.id).join(',') }] });
    if (!owner && left > 0) options.push({ id: 'apport', label: 'Appeler l’enveloppe prévue de l’actionnaire', summary: `Il reste ${formatEuros(cents(left))} dans l’enveloppe votée en début de saison. ${envelopeCovers ? 'Elle couvre le trou.' : 'Elle n’en couvre qu’une partie.'}`, cost: 0,
      gains: ['Trésorerie'], losers: ['Confiance de l’actionnaire (un peu : c’était prévu)'], risk: envelopeCovers ? 'Plus de marge si la saison tourne mal.' : 'Le reste devra venir des ventes ou des économies.', later: [], actions: [{ kind: 'funding', amount: Math.min(gap, left) }] });
    options.push({ id: 'plan', label: 'Plan d’économies', summary: 'Recrutement gelé, budget salarial réduit de 10 %, les deux plus gros salaires hors titulaires mis en vente.', cost: 0,
      gains: ['Trésorerie (dans quelques mois)'], losers: ['Directeur sportif', 'Entraîneur'], risk: 'Lent : couvre rarement tout le trou d’ici juin.', later: [], actions: [{ kind: 'plan' }] });
    options.push({ id: 'attendre', label: 'Attendre', summary: 'Le club compte sur une meilleure fin de saison (coupe, Europe, billetterie).', cost: 0,
      gains: [], losers: ['Directeur financier'], risk: 'Sans rentrée nouvelle, les dettes échues arrivent avant le contrôle de licence du 2 mars.', later: [], actions: [{ kind: 'wait' }] });
    const dafPick = envelopeCovers ? 'apport' : sale.length ? 'vendre' : 'plan';
    const actors = [
      actor(c, 'DAF', dafPick, envelopeCovers ? 'C’est exactement pour ça que l’actionnaire a voté une enveloppe.' : 'Ici, on boucle la saison en vendant. Mieux vaut maintenant qu’en mars avec un couteau sous la gorge.', 70),
      actor(c, 'DS', left > 0 ? 'apport' : 'plan', 'Vendre en plein mercato, c’est vendre sous la valeur.', 60),
      actor(c, 'COACH', left > 0 ? 'apport' : 'plan', 'Ne touchez pas à mes titulaires.', 55),
    ].filter((x): x is DossierActor => x !== null);
    return [{
      kind: 'trou-budget', key: financeKey(c.clubId), deadline: simAddDays(c.world.currentDate, 14), owner: 'DAF',
      title: `Trésorerie : il manquera ${formatEuros(gap)} d’ici au 30 juin`,
      situation: `Le directeur financier a refait le calcul : au rythme actuel des recettes et des charges, la trésorerie passera sous le découvert toléré avant la fin de la saison, de ${formatEuros(gap)}, sans vente de joueur${owner ? '' : ' ni apport de l’actionnaire'}.`,
      stakes: ['finances', 'licence', 'effectif'],
      actors,
      known: [`Trésorerie : ${formatEuros(f.cash)}`, `Trou prévu au 30 juin : ${formatEuros(gap)}`, ...(owner ? [] : [`Enveloppe restante de l’actionnaire : ${formatEuros(cents(left))}`])],
      uncertain: ['Les primes de coupe et d’Europe à venir', 'Le prix que paieront vraiment les acheteurs'],
      options, pressure: 70,
      data: { gap },
      causeTitle: `Prévision de trésorerie : ${formatEuros(gap)} de trou au 30 juin`, causeActors: ['Directeur financier'], causeBy: 'monde',
    }];
  },
  apply(c, _d, o) {
    const notes: EffectNote[] = [];
    switch (o.id) {
      case 'vendre': {
        const ids = String(o.actions.find((a) => a.kind === 'list')?.players ?? '').split(',').filter(Boolean);
        const listed: string[] = [];
        for (const id of ids) { const p = c.world.players[id]; if (p && p.clubId === c.clubId) { setTransferListed(c, id, true); listed.push(pname(p)); } }
        react(c, 'COACH', -3, 'Joueurs mis en vente', 'sell');
        react(c, 'DAF', 3, 'Ventes lancées pour boucler la saison');
        notes.push({ system: 'mercato', label: `${listed.join(', ') || 'Aucun joueur'} mis en vente` });
        break;
      }
      case 'apport': {
        const amount = Number(o.actions.find((a) => a.kind === 'funding')?.amount ?? 0);
        const r = requestFunding(c, 'saison', Math.ceil(amount / 100 / 10_000) * 10_000);
        notes.push({ system: 'conseil', label: r.answer, delta: r.granted * 100 });
        break;
      }
      case 'plan':
        notes.push(savingsPlan(c));
        break;
      default:
        react(c, 'DAF', -2, 'Trou de trésorerie : rien n’est décidé');
        notes.push({ system: 'finances', label: 'Rien n’est décidé : le club compte sur les rentrées' });
    }
    return notes;
  },
};

const crisis: Detector = {
  kind: 'crise-financiere',
  cooldownDays: 21,
  initiative(c) {
    // Sortie de crise : les dettes échues sont soldées depuis l'ouverture de la crise.
    const s = simOf(c);
    const f = c.world.finance[c.clubId]!;
    if (s.crisis && overdueDebts(f) <= 0) {
      const days = Math.max(1, Math.round((Date.parse(c.world.currentDate) - Date.parse(s.crisis.since)) / 86_400_000));
      journalRecord(c, {
        kind: 'sortie-crise', title: `Sortie de crise : les dettes échues sont réglées (${days} jours de crise)`,
        detail: `Au plus fort, ${formatEuros(cents(s.crisis.peak))} de dettes échues. Fonds propres aujourd’hui : ${formatEuros(balanceSheet(f).equity)}.`,
        actors: ['Directeur financier'], causes: s.crisis.causes, systems: ['finances', 'licence', 'conseil'],
        effects: [{ system: 'image', label: 'Confiance des partenaires', delta: 2 }], certainty: 'fait', major: true, by: 'monde',
      });
      applyImage(imageOf(c), c.world.currentDate, 'Sortie de crise financière', { sponsors: 2 });
      if (!isOwnerMode(c)) softConfidence(c, 3);
      delete s.crisis;
    }
  },
  detect(c) {
    const f = c.world.finance[c.clubId]!;
    const od = overdueDebts(f);
    const lic = c.season.licences?.[c.clubId];
    const appeal = lic?.outcome === 'refused' && !!lic.appealUntil;
    if (od <= 0 && !appeal) return [];
    const today = c.world.currentDate;
    const s = simOf(c);
    const stake = stakeNow(c);
    const bill = playerWageBill(c.world, c.world.clubs[c.clubId]!);
    // Ce qu'il faut trouver : les dettes échues et un mois de salaires de marge.
    const need = cents(roundTo(Math.max(od, 0) + bill, 10_000));
    const owner = isOwnerMode(c);
    const w = owner ? wealth(c) : null;
    const ownerCan = w ? w.cash + w.liquid : 0;
    const board = !owner ? boardOf(c) : null;
    const best = isWindowOpen(today) ? distressCandidate(c) : null;
    const rec = receivablesTotal(f);
    const options: DossierOption[] = [];
    if (owner) {
      options.push({ id: 'apport', label: 'Augmenter le capital (votre patrimoine)', summary: `Vous apportez ${formatEuros(need)} au capital. Vos liquidités et placements vendables : ${formatEuros(cents(ownerCan))}. Les fonds propres du club remontent d’autant, ce que regarde la licence.`, cost: need,
        gains: ['Licence', 'Fonds propres', 'Joueurs et personnel payés'], losers: ['Votre patrimoine'], risk: ownerCan < need ? 'Vos liquidités ne suffisent pas : l’apport sera partiel.' : 'L’argent apporté ne revient que par des dividendes ou la revente du club.', later: ['Dans 30 jours : point sur les dettes échues.'], actions: [{ kind: 'capital', amount: need }] });
      options.push({ id: 'pret', label: 'Prêter au club (prêt d’actionnaire)', summary: `${formatEuros(need)} prêtés sur 5 ans. Le club vous rembourse avec intérêts, mais ses fonds propres ne s’améliorent pas.`, cost: need,
        gains: ['Trésorerie du club', 'Votre patrimoine (récupérable)'], losers: ['Fonds propres du club'], risk: 'La dette du club augmente : la licence regarde aussi les fonds propres.', later: ['Remboursements mensuels du club.'], actions: [{ kind: 'loan', amount: need }] });
    } else {
      options.push({ id: 'apport', label: 'Demander un apport à l’actionnaire', summary: `Demande de ${formatEuros(need)} pour régler les dettes échues. Confiance actuelle de l’actionnaire : ${board!.confidence}/100 ; il peut refuser ou donner moins.`, cost: 0,
        gains: ['Licence'], losers: ['Confiance de l’actionnaire'], risk: 'Chaque appel à l’actionnaire use sa patience.', later: ['Dans 30 jours : point sur les dettes échues.'], actions: [{ kind: 'funding', amount: need }] });
    }
    if (best) {
      const fee = cents(roundTo(valueOf(c.world, best) * (1 - DISTRESS_DISCOUNT), 10_000));
      options.push({ id: 'vente', label: `Vendre ${pname(best)} tout de suite`, summary: `Un club étranger le prend à ${formatEuros(fee)} (${Math.round(DISTRESS_DISCOUNT * 100)} % sous sa valeur : tout le monde sait que le club doit vendre). Moitié à la signature, solde dans un an.`, cost: 0,
        gains: ['Trésorerie'], losers: ['Entraîneur', 'Niveau de l’effectif', 'Supporters'], risk: 'La moitié seulement arrive tout de suite ; l’équipe s’affaiblit en pleine saison.', later: [], actions: [{ kind: 'distress-sale', playerId: best.id, fee }] });
    }
    if (rec > 0) {
      const cost = cents(Math.round(rec * FACTORING_DISCOUNT));
      options.push({ id: 'creances', label: 'Céder les créances de transferts', summary: `Un organisme financier rachète ${formatEuros(rec)} de paiements de transferts à venir et verse ${formatEuros(cents(rec - cost))} maintenant (décote ${Math.round(FACTORING_DISCOUNT * 100)} %).`, cost,
        gains: ['Trésorerie immédiate'], losers: ['Résultat de l’exercice (la décote est une perte)'], risk: 'L’argent des ventes futures est consommé d’avance.', later: [], actions: [{ kind: 'factoring' }] });
    }
    options.push({ id: 'plan', label: 'Plan d’économies', summary: 'Recrutement gelé, budget salarial réduit de 10 %, les deux plus gros salaires hors titulaires mis en vente.', cost: 0,
      gains: ['Trésorerie (dans quelques mois)'], losers: ['Directeur sportif', 'Entraîneur', 'Joueurs concernés'], risk: 'Lent : ne règle pas les dettes échues avant les échéances de la licence.', later: ['Dans 30 jours : point sur les dettes échues.'], actions: [{ kind: 'plan' }] });
    options.push({ id: 'rien', label: 'Attendre des rentrées', summary: 'Billetterie, droits TV et primes à venir : le DAF compte sur le calendrier des recettes.', cost: 0,
      gains: [], losers: ['Directeur financier', 'Licence'], risk: stake.label, later: [], actions: [{ kind: 'wait' }] });
    const actors = [
      actor(c, 'DAF', owner || board!.confidence >= 40 ? 'apport' : rec > 0 ? 'creances' : 'plan', owner ? 'Il faut de l’argent frais : des fonds propres, pas une dette de plus.' : 'L’actionnaire doit savoir maintenant, pas le 24 avril.', 75),
      actor(c, 'DS', rec > 0 ? 'creances' : 'plan', 'Ne bradez pas les joueurs : c’est notre seule richesse.', 60),
      actor(c, 'COACH', owner ? 'apport' : 'apport', 'Si vous vendez maintenant, la saison est finie.', 55),
    ].filter((x): x is DossierActor => x !== null);
    s.crisis ??= { since: today, causes: [], peak: 0 };
    s.crisis.peak = Math.max(s.crisis.peak, od);
    return [{
      kind: 'crise-financiere', key: `crise:${c.clubId}`, deadline: stake.deadline < today ? simAddDays(today, 3) : stake.deadline > simAddDays(today, 10) ? simAddDays(today, 10) : stake.deadline, owner: 'DAF',
      title: appeal ? 'Licence refusée : trouver l’argent avant le recours' : `Dettes échues : ${formatEuros(od)} impayés`,
      situation: `Le découvert dépasse de ${formatEuros(od)} ce que la banque tolère : des salaires, cotisations ou factures ne sont plus payés à temps. ${stake.label}`,
      stakes: ['finances', 'licence', 'conseil', 'effectif'],
      actors,
      known: [`Trésorerie : ${formatEuros(f.cash)}`, `Dettes échues : ${formatEuros(od)}`, `Fonds propres : ${formatEuros(balanceSheet(f).equity)}`, ...(owner ? [`Vos liquidités et placements vendables : ${formatEuros(cents(ownerCan))}`] : [`Confiance de l’actionnaire : ${board!.confidence}/100`])],
      uncertain: ['Les recettes de billetterie et les primes d’ici l’échéance', 'Le prix qu’un acheteur paierait vraiment'],
      options, pressure: 92,
      data: { need, od },
      causeTitle: `Dettes échues : ${formatEuros(od)} au-delà du découvert toléré`, causeActors: ['Directeur financier'], causeBy: 'monde',
    }];
  },
  apply(c, d, o, outcome) {
    const notes: EffectNote[] = [];
    const f = c.world.finance[c.clubId]!;
    const s = simOf(c);
    if (s.crisis && !s.crisis.causes.includes(outcome)) s.crisis.causes.push(outcome);
    const need = Number(d.data.need);
    const euros = Math.ceil(need / 100 / 10_000) * 10_000;
    try {
      switch (o.id) {
        case 'apport': {
          if (isOwnerMode(c)) {
            const have = raiseOwnerCash(c, euros * 100);
            const put = Math.min(euros, Math.floor(have / 100 / 10_000) * 10_000);
            if (put <= 0) { notes.push({ system: 'finances', label: 'Apport impossible : vos liquidités sont épuisées' }); break; }
            notes.push({ system: 'finances', label: capitalIncrease(c, put), delta: put * 100 });
          } else {
            const r = requestFunding(c, 'dettes', euros);
            react(c, 'shareholder', r.granted ? -3 : -6, 'Appel de fonds pour régler les dettes échues', 'spend');
            notes.push({ system: 'conseil', label: r.answer, delta: r.granted * 100 });
          }
          break;
        }
        case 'pret': {
          const have = raiseOwnerCash(c, euros * 100);
          const put = Math.min(euros, Math.floor(have / 100 / 10_000) * 10_000);
          if (put <= 0) { notes.push({ system: 'finances', label: 'Prêt impossible : vos liquidités sont épuisées' }); break; }
          notes.push({ system: 'finances', label: lendToClub(c, put), delta: put * 100 });
          break;
        }
        case 'vente': {
          const a = o.actions.find((x) => x.kind === 'distress-sale')!;
          const p = c.world.players[String(a.playerId)];
          if (!p || p.clubId !== c.clubId || !isWindowOpen(c.world.currentDate)) { notes.push({ system: 'mercato', label: 'Vente impossible : le mercato est fermé ou le joueur est parti' }); break; }
          executeTransfer(c.world, { playerId: p.id, toClubId: null, fee: cents(Number(a.fee)), wageMonthly: cents(0), years: 0, abroadBuyer: 'un club étranger' });
          react(c, 'COACH', -6, `${pname(p)} vendu en urgence`, 'sell');
          applyImage(imageOf(c), c.world.currentDate, `Vente forcée de ${pname(p)}`, { ultras: -4, public: -2 });
          notes.push({ system: 'mercato', label: `${pname(p)} vendu ${formatEuros(cents(Number(a.fee)))} (vente forcée)`, delta: Number(a.fee) });
          break;
        }
        case 'creances': {
          const rec = receivablesTotal(f);
          const cost = cents(Math.round(rec * FACTORING_DISCOUNT));
          f.receivables = [];
          record(c.world, c.clubId, { date: c.world.currentDate, category: 'transfer-installment-received', cash: rec, pnl: cents(0), label: 'Cession des créances de transferts à un organisme financier' });
          record(c.world, c.clubId, { date: c.world.currentDate, category: 'interest', cash: cents(-cost), pnl: cents(-cost), label: `Décote de la cession des créances (${Math.round(FACTORING_DISCOUNT * 100)} %)` });
          notes.push({ system: 'finances', label: `${formatEuros(cents(rec - cost))} encaissés, ${formatEuros(cost)} de décote`, delta: rec - cost });
          break;
        }
        case 'plan': {
          notes.push(savingsPlan(c));
          break;
        }
        default: {
          react(c, 'DAF', -3, 'Crise financière : rien n’est décidé');
          notes.push({ system: 'finances', label: 'Rien n’est décidé : le club compte sur les rentrées' });
        }
      }
    } catch (e) {
      notes.push({ system: 'finances', label: `Impossible : ${(e as Error).message}` });
    }
    schedule(c, outcome, 30, { kind: 'check', check: 'crise-financiere', ref: 'suivi' }, 0, 'Point sur les dettes échues');
    return notes;
  },
  check(c, fx) {
    const f = c.world.finance[c.clubId]!;
    const od = overdueDebts(f);
    if (od > 0) {
      journalRecord(c, { kind: 'crise-continue', title: `La crise continue : ${formatEuros(od)} de dettes échues`, actors: ['Directeur financier'], causes: [fx.cause], systems: ['finances', 'licence'], effects: [], certainty: 'fait', major: true, by: 'monde' });
      if (!isOwnerMode(c)) softConfidence(c, -3);
    }
  },
};

export const LOT_D_DETECTORS: Detector[] = [crisis, seasonGapDossier];
