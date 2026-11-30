/**
 * Le directeur commercial du club du président : il négocie les contrats de partenariat et apporte
 * les offres au président, qui valide (ou le laisse conclure dans les limites de son mandat).
 *
 * Calendrier : les offres arrivent environ quatre mois avant l'échéance d'un contrat (le 1er mars pour
 * un contrat qui finit le 30 juin). Un emplacement vacant (maillot, équipementier) est relancé chaque mois.
 * Les partenaires proposés sont des entreprises anonymes décrites par leur secteur : le jeu ne prête
 * pas de contrat inventé à une vraie marque.
 */
import { roundTo, step as moneyStep, u } from '../world/context.ts';
import { frDate } from '../world/context.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { sponsorshipEuros } from '../finance/economy.ts';
import { divisionLevel } from '../finance/setup.ts';
import {
  BONUS_PCT,
  PARTNER_KIND_LABEL,
  RELEGATION_CUT_PCT,
  marketAnnual,
  signPartner,
  type PartnerContract,
  type PartnerKind,
} from '../finance/partners.ts';
import { GAMBLING_BAN_PRO_CLUBS, GAMBLING_BAN_SOURCE, REAL_PARTNERS_2026 } from '../world/partnersData.ts';
import { addDays } from '../world/dates.ts';
import type { Club, IsoDate } from '../world/types.ts';
import { postMessage } from '../inbox.ts';
import { SENSITIVE_REACTION, applyImage, namingReaction } from '../finance/image.ts';
import type { Career } from '../career.ts';
import { checkSale, isMandateInForce, sponsorshipMandate, type Proposal, type ProposalOption } from './delegation.ts';
import { audit, close, isCooling, mandateFor, newProposal, pendingProposals, rngFor, staffOf, type DecisionInput } from './president.ts';
import { staffRating } from './staff.ts';

type SlotKind = Exclude<PartnerKind, 'local'>;

/** Secteurs des entreprises qui se présentent (anonymes, sans nom de marque). */
const SECTORS: Record<SlotKind, string[]> = {
  shirt: ['Banque belge', 'Assureur belge', 'Brasseur belge', 'Groupe de distribution', 'Entreprise de construction', 'Fournisseur d’énergie', 'Opérateur télécom', 'Société informatique'],
  kit: ['Équipementier international', 'Équipementier européen', 'Équipementier belge'],
  naming: ['Groupe immobilier', 'Société informatique', 'Banque belge', 'Fournisseur d’énergie', 'Groupe de distribution'],
};

function club(c: Career): Club {
  return c.world.clubs[c.clubId]!;
}

/** Total commercial du modèle cette saison (calé sur les comptes publiés), en centimes. */
export function commercialModel(c: Career): Cents {
  const cl = club(c);
  const f = c.world.finance[cl.id]!;
  return cents(Math.round(sponsorshipEuros(divisionLevel(c.world, cl), cl.reputation) * (f.calibration?.sponsorMultiplier ?? 1) * 100));
}

const seasonEnd = (year: number): IsoDate => `${year + 1}-06-30`;
const fr = (d: IsoDate) => frDate(d);

interface Offer {
  id: string;
  partner: string | null;
  sector: string;
  annual: Cents;
  years: number;
  /** Secteur sensible : plus d'argent, mais l'image du club en pâtit. */
  sensitive?: boolean;
}

/** Secteurs sensibles proposés pour le maillot (règle du jeu : +30 % d'argent, réaction du public et des médias). */
const SENSITIVE_SECTORS = ['Plateforme de cryptomonnaies', 'Fonds d’investissement d’un État étranger'];

function buildOffers(c: Career, kind: SlotKind, current: PartnerContract | undefined, startOn: IsoDate): Offer[] {
  const cl = club(c);
  const rng = rngFor(c, 'sponsor', kind, startOn);
  const market = marketAnnual(c.world, cl, kind, commercialModel(c));
  const round = (v: number) => cents(roundTo(v, 100_000));
  const offers: Offer[] = [];
  const renewable = current?.partner && !current.gamblingLinked;
  if (renewable) {
    // Le partenaire en place tient compte de son contrat actuel et du marché.
    const base = Math.max(market * 0.9, current!.annual * 0.92) * (0.97 + rng.next() * 0.1);
    offers.push({ id: 'renew', partner: current!.partner, sector: current!.sector, annual: round(base), years: 3 });
  }
  const n = renewable ? 2 : 3;
  const sectors = [...SECTORS[kind]];
  for (let i = 0; i < n && sectors.length; i++) {
    const sector = sectors.splice(rng.int(0, sectors.length - 1), 1)[0]!;
    const annual = round(market * (0.85 + rng.next() * 0.3));
    offers.push({ id: `new-${i}`, partner: null, sector, annual, years: rng.weighted([2, 3, 4], [3, 4, 2]) });
  }
  if (kind === 'shirt' && rng.chance(0.5)) {
    offers.push({ id: 'sensitive', partner: null, sector: rng.pick(SENSITIVE_SECTORS), annual: round(market * (1.25 + rng.next() * 0.1)), years: 3, sensitive: true });
  }
  offers.sort((a, b) => b.annual - a.annual);
  return offers;
}

function offerLabel(o: Offer): string {
  return `${o.partner ?? o.sector} : ${formatEuros(o.annual)} par saison pendant ${o.years} saison${o.years > 1 ? 's' : ''}`;
}

/** Ouvre un dossier de partenariat (renouvellement, emplacement vacant, nom du stade). */
function proposeSponsor(c: Career, kind: SlotKind, current: PartnerContract | undefined, startOn: IsoDate, note: string): Proposal | null {
  const cl = club(c);
  const com = staffOf(c, 'COM');
  const offers = buildOffers(c, kind, current, startOn);
  if (!offers.length) return null;
  const real = REAL_PARTNERS_2026[cl.id];
  const historic = real?.stadium.historic ?? true;
  const reserved = kind === 'naming';
  const reference = current?.annual ?? marketAnnual(c.world, cl, kind, commercialModel(c));
  const best = offers.find((o) => !o.sensitive) ?? offers[0]!;
  const options: ProposalOption[] = offers.map((o) => ({ id: o.id, label: offerLabel(o), detail: o.sensitive ? 'Secteur sensible : réaction attendue du public et des médias' : o.partner ? 'Partenaire actuel' : 'Nouveau partenaire (entreprise anonyme)' }));
  options.push({ id: 'wait', label: kind === 'naming' ? 'Garder le nom actuel du stade' : 'Refuser et chercher encore', detail: kind === 'naming' ? 'Pas de vente du nom.' : 'Le directeur commercial revient dans un mois.' });
  const mandate = mandateFor(c, 'COM', 'sponsorship');
  const breaches = reserved ? ['Nom du stade : décision réservée au président'] : checkSale(mandate, c.world.currentDate, best.annual, reference, false);
  if (!reserved && mandate && best.years > mandate.limits.maxContractYears) breaches.push(`Contrat de ${best.years} saisons (plafond : ${mandate.limits.maxContractYears})`);
  const data: Record<string, string | number> = { kind, startOn, reference };
  for (const o of offers) data[o.id] = JSON.stringify(o);
  const p = newProposal(c, {
    kind: 'sponsor-offer',
    fromRole: com ? 'COM' : null,
    fromStaffId: com?.id ?? null,
    subjectStaffId: null,
    subjectRole: 'COM',
    title: kind === 'naming' ? `Vendre le nom du stade (${cl.stadiumName ?? 'stade du club'})` : `${PARTNER_KIND_LABEL[kind]} à partir du ${fr(startOn)}`,
    reasoning:
      `${note}${com ? `${com.firstName} ${com.lastName}, directeur commercial (${staffRating(com, 'COM').toFixed(1)}/20 en négociation)` : 'Le conseil d’administration (poste de directeur commercial vacant)'} ` +
      `a reçu ${offers.length} offre${offers.length > 1 ? 's' : ''}. Montants estimés d’après les recettes commerciales publiées du club ; ` +
      `clauses types : prime de ${BONUS_PCT} % pour un titre et pour une phase de ligue européenne, baisse de ${RELEGATION_CUT_PCT} % en cas de descente.`,
    alternatives: [kind === 'naming' ? 'Ne pas vendre le nom : aucune recette, aucune réaction des supporters.' : 'Attendre une meilleure offre : l’emplacement reste vide en attendant.'],
    costs: current ? `Contrat actuel : ${formatEuros(current.annual)} par saison.` : 'Aucun contrat en cours pour cet emplacement.',
    risks: kind === 'naming'
      ? historic ? 'Stade historique : les supporters réagiront mal à un changement de nom (effet sur l’image du club à venir avec les jauges d’image).' : 'Stade récent : réaction modérée attendue des supporters.'
      : 'Une entreprise peut se retirer en cours de contrat en cas de faillite, de scandale ou de changement de loi.',
    options,
    terms: null,
    withinMandate: breaches.length === 0,
    breaches,
    reserved,
    data,
  });
  return p;
}

/** Signe une offre retenue. */
function signOffer(c: Career, p: Proposal, o: Offer): PartnerContract {
  const cl = club(c);
  const f = c.world.finance[cl.id]!;
  const kind = String(p.data.kind) as SlotKind;
  const startOn = String(p.data.startOn) as IsoDate;
  const today = c.world.currentDate;
  const start = startOn > today ? startOn : today;
  const startSeason = Number(start.slice(0, 4)) - (start.slice(5) < '07-01' ? 1 : 0);
  const contract = signPartner(c.world, cl, f, {
    kind,
    partner: o.partner,
    sector: o.sector,
    annual: o.annual,
    start,
    end: seasonEnd(startSeason + o.years - 1),
    estimated: true,
    endEstimated: false,
    source: 'Contrat signé en jeu (montant négocié)',
    relegationCutPct: RELEGATION_CUT_PCT,
    gamblingLinked: false,
    ...(kind === 'naming' ? { stadiumName: `Stade (${o.sector.toLowerCase()})` } : {}),
  });
  // Emplacement vacant repris en cours de saison : les trimestres restants sont versés.
  if (start <= today) f.sponsorAnnual = cents(f.sponsorAnnual + o.annual);
  return contract;
}

export function decideSponsor(c: Career, p: Proposal, input: DecisionInput): string {
  if (input.action !== 'option') throw new Error('Choisissez une offre');
  const kind = String(p.data.kind) as SlotKind;
  if (input.optionId === 'wait') {
    close(c, p, 'refused', 'Offres écartées');
    c.cooldowns[`sponsor-${kind}`] = addDays(c.world.currentDate, 30);
    audit(c, 'Président', 'Offres de partenariat écartées', p.title);
    return kind === 'naming' ? 'Le stade garde son nom.' : 'Le directeur commercial reprend ses recherches et reviendra dans un mois.';
  }
  const raw = p.data[input.optionId];
  if (typeof raw !== 'string') throw new Error('Offre introuvable');
  const o = JSON.parse(raw) as Offer;
  const contract = signOffer(c, p, o);
  close(c, p, 'accepted', `Signé : ${offerLabel(o)}`);
  const img = c.world.finance[c.clubId]!.image;
  if (img && kind === 'naming') applyImage(img, c.world.currentDate, 'Vente du nom du stade', namingReaction(REAL_PARTNERS_2026[c.clubId]?.stadium.historic ?? true));
  if (img && o.sensitive) applyImage(img, c.world.currentDate, `Sponsor sensible (${o.sector.toLowerCase()})`, SENSITIVE_REACTION);
  audit(c, 'Président', 'Partenariat signé', `${PARTNER_KIND_LABEL[kind]} : ${offerLabel(o)}`);
  return `Contrat signé avec ${o.partner ?? `une entreprise (${o.sector.toLowerCase()})`} : ${formatEuros(o.annual)} par saison du ${fr(contract.start)} au ${fr(contract.end)}.`;
}

/** Ce que ferait le directeur commercial : la meilleure offre, s'il y en a une. */
export function sponsorRecommendation(p: Proposal): DecisionInput | null {
  const first = p.options.find((o) => o.id !== 'wait' && o.id !== 'sensitive');
  return first ? { action: 'option', optionId: first.id } : null;
}

/** Routine quotidienne du directeur commercial pour le club du président. */
export function commercialDaily(c: Career): void {
  if (c.phase !== 'season') return;
  const cl = club(c);
  const f = c.world.finance[cl.id];
  if (!f?.partners) return;
  const today = c.world.currentDate;
  if (!c.mandates.some((m) => m.domain === 'sponsorship')) c.mandates.push(sponsorshipMandate(today, c.involvement === 'quotidien' ? 'propose' : 'execute', c.involvement === 'stratege' ? 90 : 95));

  // Ruptures annoncées aujourd'hui (loi sur les jeux de hasard).
  for (const e of f.partnersEnded ?? []) {
    if (e.date === today && e.reason !== 'Fin de contrat') {
      postMessage(c, { kind: 'info', title: `Fin du contrat ${PARTNER_KIND_LABEL[e.kind].toLowerCase()} : ${e.partner ?? 'partenaire'}`, body: `${e.reason} (${GAMBLING_BAN_SOURCE}). Les versements restants de la saison sont perdus.` });
    }
  }

  const pending = pendingProposals(c).filter((p) => p.kind === 'sponsor-offer');
  const has = (kind: SlotKind) => pending.some((p) => p.data.kind === kind);
  const active = f.partners.filter((x) => x.kind !== 'local');
  for (const kind of ['shirt', 'kit', 'naming'] as SlotKind[]) {
    if (has(kind) || isCooling(c, `sponsor-${kind}`)) continue;
    const mine = active.filter((x) => x.kind === kind).sort((a, b) => b.end.localeCompare(a.end));
    const latest = mine[0];
    if (latest) {
      // Offres quatre mois avant l'échéance (1er mars pour le 30 juin).
      if (addDays(latest.end, -121) !== today) continue;
      const law = latest.gamblingLinked ? `Le contrat de ${latest.partner} s’arrête le ${fr(latest.end)} : la loi interdit les sponsors de jeux de hasard aux clubs professionnels dès le ${fr(GAMBLING_BAN_PRO_CLUBS)}. ` : '';
      const p = proposeSponsor(c, kind, latest, addDays(latest.end, 1), `${law}Le contrat ${PARTNER_KIND_LABEL[kind].toLowerCase()} arrive à échéance le ${fr(latest.end)}. `);
      if (p) route(c, p);
      continue;
    }
    if (kind === 'naming') {
      // Une offre de nom de stade de temps en temps, au 1er mars.
      if (today.slice(5) !== '03-01' || !rngFor(c, 'naming-offer').chance(0.35)) continue;
      const p = proposeSponsor(c, kind, undefined, `${c.season.year + 1}-07-01`, 'Une entreprise souhaite donner son nom au stade. ');
      if (p) route(c, p);
      continue;
    }
    // Emplacement vacant : relance le 1er du mois.
    if (today.slice(8) !== '01') continue;
    const p = proposeSponsor(c, kind, undefined, today, `Emplacement ${PARTNER_KIND_LABEL[kind].toLowerCase()} libre. `);
    if (p) route(c, p);
  }
}

/** Dans son mandat, le directeur commercial signe seul ; sinon le dossier remonte au président. */
function route(c: Career, p: Proposal): void {
  const m = mandateFor(c, 'COM', 'sponsorship');
  const com = staffOf(c, 'COM');
  if (!p.reserved && p.withinMandate && m && isMandateInForce(m, c.world.currentDate) && m.autonomy === 'execute' && com) {
    const choice = sponsorRecommendation(p);
    if (choice) {
      const msg = decideSponsor(c, p, choice);
      p.status = 'auto-executed';
      p.decision = `Conclu par le directeur commercial : ${p.decision ?? ''}`;
      audit(c, `${com.firstName} ${com.lastName}`, 'Partenariat conclu dans le mandat', msg, m);
      postMessage(c, { kind: 'staff', title: `${com.firstName} ${com.lastName} a signé un partenariat`, body: `${msg} Conclu dans les limites de son mandat.` });
      return;
    }
  }
  postMessage(c, { kind: 'decision', title: `À décider : ${p.title}`, body: p.reasoning, proposalId: p.id, blocking: true });
}

/* ------------------------------------------------------------------ */
/* Négociation d'une offre de partenariat                              */
/* ------------------------------------------------------------------ */

export interface SponsorTalk {
  round: number;
  mood: number;
  /** Montant annuel actuellement proposé par l'entreprise (euros). */
  current: number;
  lines: { who: 'vous' | 'sponsor'; text: string }[];
  broken?: boolean;
}

/** État de la discussion sur une offre (créé au premier appel). */
export function sponsorTalk(p: Proposal, optionId: string): SponsorTalk | null {
  const raw = p.data[`talk-${optionId}`];
  if (typeof raw === 'string') return JSON.parse(raw) as SponsorTalk;
  const o = p.data[optionId];
  if (typeof o !== 'string') return null;
  const offer = JSON.parse(o) as Offer;
  return { round: 0, mood: 75, current: Math.round(offer.annual / 100), lines: [] };
}

/**
 * Demande un montant plus élevé à l'entreprise. Plafond caché : 3 à 15 % au-dessus de l'offre, un peu
 * plus avec une bonne jauge sponsors et un bon directeur commercial (règle du jeu). Trois tours au plus.
 */
export function counterSponsor(c: Career, proposalId: string, optionId: string, askedEuros: number): string {
  const p = c.proposals.find((x) => x.id === proposalId);
  if (!p || p.status !== 'pending' || p.kind !== 'sponsor-offer') throw new Error('Dossier introuvable');
  const raw = p.data[optionId];
  if (typeof raw !== 'string') throw new Error('Offre introuvable');
  const offer = JSON.parse(raw) as Offer;
  const t = sponsorTalk(p, optionId)!;
  if (t.broken) return 'Cette entreprise a quitté la discussion.';
  const rng = rngFor(c, 'sponsor-talk', p.id, optionId);
  const com = staffOf(c, 'COM');
  const img = c.world.finance[c.clubId]!.image;
  const base = Math.round(offer.annual / 100);
  const firstOffer = Number(p.data[`first-${optionId}`] ?? base);
  p.data[`first-${optionId}`] = firstOffer;
  // Le sponsor lâche toujours au moins 2 % sur sa première offre ; une mauvaise image ou un commercial faible ne réduisent que sa marge au-delà.
  const ceiling = Math.round(firstOffer * Math.max(1.02, 1.03 + rng.next() * 0.12 + ((img?.sponsors ?? 60) - 60) * 0.001 + ((com ? staffRating(com, 'COM') : 8) - 10) * 0.004));
  // Arrondi à 1 000 € pour les petits contrats (sinon +2 % sur 59 000 € devenait 60 000 €), à 10 000 € au-delà de 200 000 €.
  const step = moneyStep(askedEuros < u(200_000) ? 1_000 : 10_000);
  const ask = Math.round(askedEuros / step) * step;
  t.round++;
  const who = offer.partner ?? `L’entreprise (${offer.sector.toLowerCase()})`;
  t.lines.push({ who: 'vous', text: `${formatEuros(cents(ask * 100))} par saison.` });
  if (ask <= Math.max(ceiling, t.current)) {
    offer.annual = cents(ask * 100);
    p.data[optionId] = JSON.stringify(offer);
    t.current = ask;
    t.lines.push({ who: 'sponsor', text: `${who} : « D’accord pour ${formatEuros(cents(ask * 100))}. »` });
    p.data[`talk-${optionId}`] = JSON.stringify(t);
    const opt = p.options.find((x) => x.id === optionId);
    if (opt) opt.label = offerLabel(offer);
    return `${who} accepte ${formatEuros(cents(ask * 100))} par saison. Il ne reste qu’à signer.`;
  }
  const ratio = ask / ceiling;
  t.mood -= ratio > 1.4 ? 40 : ratio > 1.15 ? 25 : 12;
  if (t.mood <= 0 || t.round >= 3) {
    t.broken = true;
    t.lines.push({ who: 'sponsor', text: `${who} : « Nous en resterons là. »` });
    p.data[`talk-${optionId}`] = JSON.stringify(t);
    p.options = p.options.filter((x) => x.id !== optionId);
    audit(c, 'Président', 'Négociation de partenariat rompue', `${who} : demande de ${formatEuros(cents(ask * 100))}`);
    return `${who} se retire.`;
  }
  t.current = Math.min(ceiling, Math.round((t.current + (Math.min(ask, ceiling) - t.current) * (ratio > 1.4 ? 0.2 : 0.5)) / step) * step);
  offer.annual = cents(t.current * 100);
  p.data[optionId] = JSON.stringify(offer);
  const opt = p.options.find((x) => x.id === optionId);
  if (opt) opt.label = offerLabel(offer);
  t.lines.push({ who: 'sponsor', text: `${who} : « ${ratio > 1.4 ? 'Vous rêvez. ' : ''}Nous pouvons monter à ${formatEuros(cents(t.current * 100))}${t.round === 2 ? ', pas plus' : ''}. »` });
  p.data[`talk-${optionId}`] = JSON.stringify(t);
  return `${who} propose ${formatEuros(cents(t.current * 100))}.`;
}
