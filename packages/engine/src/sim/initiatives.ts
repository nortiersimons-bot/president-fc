/**
 * Reconstruction · Lot B : les responsables agissent d'eux-mêmes, dans leur domaine, et se contredisent.
 *
 * Une initiative change d'abord l'état du club (le DAF gèle une enveloppe, l'entraîneur parle à la presse, une rumeur
 * sort), puis ouvre un dossier si elle crée un conflit que le président doit arbitrer. Les déclencheurs sont des
 * seuils sur l'état réel (masse salariale, prévision de trésorerie, série de résultats, liens entre personnes) et sur
 * la personnalité (1-20) des responsables. Aucun tirage sans cause.
 */
import type { Career } from '../career.ts';
import { myFixtures, myLeaguePosition } from '../career.ts';
import { agentsOf, react, shiftTie, tieOf } from '../agents.ts';
import { objectiveFor, softConfidence } from '../board.ts';
import { cashForecast } from '../dafDesk.ts';
import { applyImage } from '../finance/image.ts';
import { playerWageBill } from '../finance/setup.ts';
import { imageOf } from '../imagePresident.ts';
import { cents, formatEuros } from '../money.ts';
import { bumpMorale } from '../morale.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { staffOf } from '../staff/president.ts';
import type { StaffMember } from '../staff/staff.ts';
import { applyPlayerRenewal, renewalTerms, setTransferListed, wageRoom } from '../transfer/president.ts';
import { valueOf } from '../transfer/market.ts';
import { ageAt } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player } from '../world/types.ts';
import { financeKey, journalRecord, schedule, simAddDays, simOf, type DossierActor, type EffectNote } from './core.ts';
import type { Detector, Draft } from './detectors.ts';
import { personaOf, shiftLoyalty } from './people.ts';

const sname = (s: StaffMember) => `${s.firstName} ${s.lastName}`;
const pname = (p: Player) => `${p.firstName} ${p.lastName}`;
const fr = (d: string) => d.split('-').reverse().join('/');
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

function followUps(c: Career, kind: string) {
  const s = simOf(c);
  const mine = (s.pendingFollowUps ?? []).filter((f) => f.kind === kind);
  s.pendingFollowUps = (s.pendingFollowUps ?? []).filter((f) => f.kind !== kind);
  return mine;
}
function pushFollowUp(c: Career, kind: string, ref: string, cause: number) {
  const s = simOf(c);
  s.pendingFollowUps = [...(s.pendingFollowUps ?? []), { kind, ref, cause }];
}
function actor(s: StaffMember | null, role: string, agent: DossierActor['agent'] | undefined, optionId: string, argument: string, confidence: number): DossierActor | null {
  return s ? { who: sname(s), role, optionId, argument, confidence: Math.round(clamp(confidence)), ...(agent ? { agent } : {}) } : null;
}
const compact = <T,>(xs: (T | null)[]) => xs.filter((x): x is T => x !== null);

/* ------------------------------------------------------------------ */
/* 1. Le DAF gèle le recrutement, le DS conteste                      */
/* ------------------------------------------------------------------ */

export const dafFreeze: Detector & { initiative(c: Career): void } = {
  kind: 'daf-gel',
  cooldownDays: 75,
  initiative(c) {
    const daf = staffOf(c, 'DAF');
    const ds = staffOf(c, 'DS');
    if (!daf || !ds || c.phase !== 'season') return;
    const s = simOf(c);
    const last = s.lastOpened[financeKey(c.clubId)];
    if (last && c.world.currentDate < simAddDays(last, 75)) return;
    const f = c.world.finance[c.clubId]!;
    const left = f.budget.transfers - f.transferSpent;
    if (left <= 0) return;
    const bill = playerWageBill(c.world, c.world.clubs[c.clubId]!);
    const over = bill > f.budget.wagesMonthly * 1.03;
    const fc = cashForecast(c, 3);
    const tight = fc.months.slice(0, 2).some((m) => m.end < 0);
    // Un DAF prudent agit dès le premier signal ; un DAF audacieux attend que les deux s'allument.
    const acts = daf.personality.prudence >= 13 ? over || tight : over && tight;
    if (!acts) return;
    f.budget = { ...f.budget, transfers: f.transferSpent };
    const id = journalRecord(c, {
      kind: 'initiative', title: `${sname(daf)} (DAF) gèle l’enveloppe de recrutement`, detail: over ? 'La masse salariale dépasse le budget voté.' : 'La prévision de trésorerie passe sous zéro.',
      actors: [sname(daf)], causes: [], systems: ['finances', 'mercato'], effects: [{ system: 'mercato', label: `${formatEuros(cents(left))} retirés du budget de transferts`, delta: -left }], certainty: 'fait', major: true, by: 'initiative',
    });
    react(c, 'DS', -4, 'Son enveloppe de recrutement a été gelée par le DAF', 'spend');
    shiftTie(c, 'DS', 'DAF', -10);
    pushFollowUp(c, 'daf-gel', String(left), id);
  },
  detect(c) {
    const out: Draft[] = [];
    for (const fu of followUps(c, 'daf-gel')) {
      const daf = staffOf(c, 'DAF'), ds = staffOf(c, 'DS');
      if (!daf || !ds) continue;
      const left = Number(fu.ref);
      out.push({
        kind: 'daf-gel', key: financeKey(c.clubId), deadline: simAddDays(c.world.currentDate, 7), owner: 'DAF',
        title: 'Trésorerie : le DAF a gelé le recrutement, le DS conteste',
        situation: `${sname(daf)} a retiré de lui-même les ${formatEuros(cents(left))} qui restaient au budget de transferts. ${sname(ds)} estime que l’équipe en a besoin et vous demande d’arbitrer.`,
        stakes: ['finances', 'mercato', 'staff'],
        actors: compact([
          actor(daf, 'Directeur financier', 'DAF', 'soutenir', 'Je protège le club : on ne recrute pas avec de l’argent qu’on n’a pas.', 70),
          actor(ds, 'Directeur sportif', 'DS', 'rouvrir', 'Geler maintenant, c’est perdre les profils que je suis depuis des mois.', 65),
          actor(staffOf(c, 'COACH'), 'Entraîneur', 'COACH', 'rouvrir', 'J’ai besoin de solutions, pas d’un tableau Excel.', 50),
        ]),
        known: [`Montant gelé : ${formatEuros(cents(left))}`, `Marge salariale : ${formatEuros(wageRoom(c))} par mois`],
        uncertain: ['Les primes et recettes encore à venir', 'La disponibilité des profils suivis par le DS'],
        options: [
          { id: 'soutenir', label: 'Soutenir le DAF', summary: 'Le gel est maintenu jusqu’à nouvel ordre.', cost: 0, gains: ['Trésorerie', sname(daf)], losers: [sname(ds)], risk: 'Le DS peut se sentir désavoué deux fois.', later: [], actions: [] },
          { id: 'rouvrir', label: 'Rouvrir l’enveloppe', summary: `Les ${formatEuros(cents(left))} sont rendus au DS.`, cost: 0, gains: [sname(ds)], losers: [sname(daf), 'Trésorerie'], risk: 'Le DAF a été désavoué sur son domaine ; il s’en souviendra.', later: [], actions: [{ kind: 'restore', share: 1 }] },
          { id: 'compromis', label: 'Les réunir pour un compromis', summary: 'Un rendez-vous à trois : la moitié de l’enveloppe est rendue, sous condition de vendre avant d’acheter.', cost: 0, gains: ['Relation entre le DS et le DAF'], losers: [], risk: 'Personne n’a tout à fait gagné.', later: ['Leur relation se répare un peu.'], actions: [{ kind: 'slot' }, { kind: 'restore', share: 0.5 }] },
        ],
        pressure: 70, data: { left }, causeTitle: '', causeId: fu.cause,
      });
    }
    return out;
  },
  apply(c, d, o) {
    const f = c.world.finance[c.clubId]!;
    const restore = o.actions.find((a) => a.kind === 'restore');
    const notes: EffectNote[] = [];
    if (restore) {
      const amt = Math.round(Number(d.data.left) * Number(restore.share));
      f.budget = { ...f.budget, transfers: cents(f.budget.transfers + amt) };
      notes.push({ system: 'mercato', label: `${formatEuros(cents(amt))} rendus au budget de transferts`, delta: amt });
    }
    if (o.id === 'compromis') {
      shiftTie(c, 'DS', 'DAF', 15);
      notes.push({ system: 'staff', label: 'Le DS et le DAF se reparlent', delta: 15 });
    }
    return notes;
  },
};

/* ------------------------------------------------------------------ */
/* 2. L'entraîneur met la pression publiquement                        */
/* ------------------------------------------------------------------ */

function lastLeaguePoints(c: Career, n: number): { pts: number; played: number } {
  const last = myFixtures(c).filter((f) => f.result && c.season.competitions.find((x) => x.id === f.competitionId)?.kind === 'league').sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
  let pts = 0;
  for (const f of last) {
    const home = f.homeId === c.clubId;
    const gf = home ? f.result!.homeGoals : f.result!.awayGoals, ga = home ? f.result!.awayGoals : f.result!.homeGoals;
    pts += gf > ga ? 3 : gf === ga ? 1 : 0;
  }
  return { pts, played: last.length };
}

export const coachPressure: Detector & { initiative(c: Career): void } = {
  kind: 'entraineur-presse',
  cooldownDays: 60,
  initiative(c) {
    const coach = staffOf(c, 'COACH');
    if (!coach || c.phase !== 'season') return;
    const s = simOf(c);
    const last = s.lastOpened[`entraineur-presse:${c.clubId}`];
    if (last && c.world.currentDate < simAddDays(last, 60)) return;
    const { pts, played } = lastLeaguePoints(c, 4);
    if (played < 4 || pts > 2) return;
    // Il parle s'il se sent menacé (relation basse) ou si son ego le pousse (ambition élevée, peu de prudence).
    const ego = coach.personality.ambition - coach.personality.prudence;
    if (coach.relation >= 55 && ego < 5) return;
    applyImage(imageOf(c), c.world.currentDate, 'L’entraîneur pointe le manque de moyens', { media: -3 });
    const id = journalRecord(c, {
      kind: 'initiative', title: `${sname(coach)} (entraîneur) : « Avec cet effectif, on ne peut pas faire de miracles »`, detail: `${pts} point(s) sur les 4 derniers matchs.`,
      actors: [sname(coach)], causes: [], systems: ['presse', 'staff', 'sport'], effects: [{ system: 'image', label: 'Image médiatique', delta: -3 }], certainty: 'fait', major: true, by: 'initiative',
    });
    pushFollowUp(c, 'entraineur-presse', String(pts), id);
  },
  detect(c) {
    const out: Draft[] = [];
    for (const fu of followUps(c, 'entraineur-presse')) {
      const coach = staffOf(c, 'COACH');
      if (!coach) continue;
      const pos = myLeaguePosition(c), obj = objectiveFor(c).position;
      out.push({
        kind: 'entraineur-presse', key: `entraineur-presse:${c.clubId}`, deadline: simAddDays(c.world.currentDate, 5), owner: 'DG',
        title: 'L’entraîneur vous met sous pression dans la presse',
        situation: `Après ${fu.ref} point(s) en quatre matchs, ${sname(coach)} a laissé entendre que l’effectif n’était pas à la hauteur. Le club est ${pos}e (objectif ${obj}e). Les journalistes attendent votre réaction.`,
        stakes: ['presse', 'staff', 'conseil', 'sport'],
        actors: compact([
          actor(staffOf(c, 'DS'), 'Directeur sportif', 'DS', 'recadrer-prive', 'C’est mon effectif qu’il critique. Il faut qu’il l’entende, mais pas devant les caméras.', 60),
          actor(staffOf(c, 'DG'), 'Directeur général', undefined, 'soutien', 'Un président qui lâche son entraîneur en pleine série ouvre une crise.', 55),
          actor(staffOf(c, 'COM'), 'Directeur commercial', undefined, 'soutien', 'Les partenaires détestent l’instabilité.', 45),
        ]),
        known: [`${fu.ref} point(s) sur les 4 derniers matchs`, `Classement : ${pos}e, objectif ${obj}e`],
        uncertain: ['Ce que pense vraiment le vestiaire', 'Si l’entraîneur prépare déjà sa sortie'],
        options: [
          { id: 'soutien', label: 'Le soutenir publiquement', summary: '« L’entraîneur a toute notre confiance. »', cost: 0, gains: [sname(coach), 'Stabilité'], losers: ['Directeur sportif'], risk: 'Si la série continue, vous serez lié à son échec.', later: ['Le conseil juge votre soutien sur les résultats.'], actions: [] },
          { id: 'recadrer-prive', label: 'Le recadrer en privé', summary: 'Un rendez-vous : vous lui rappelez la ligne du club. Rien ne sort.', cost: 0, gains: ['Autorité du président', 'Directeur sportif'], losers: [sname(coach)], risk: 'S’il se sent menacé, il peut parler encore.', later: [], actions: [{ kind: 'slot' }] },
          { id: 'recadrer-public', label: 'Le recadrer publiquement', summary: '« Chacun doit assumer ses responsabilités. »', cost: 0, gains: ['Supporters exigeants'], losers: [sname(coach), 'Vestiaire'], risk: 'Un entraîneur désavoué en public perd le vestiaire.', later: ['Sa relation avec vous s’effondre.'], actions: [] },
        ],
        pressure: 65, data: { pos }, causeTitle: '', causeId: fu.cause,
      });
    }
    return out;
  },
  apply(c, _d, o, outcome) {
    const coach = staffOf(c, 'COACH');
    const notes: EffectNote[] = [];
    if (o.id === 'soutien') {
      if (coach) react(c, 'COACH', 8, 'Le président l’a soutenu publiquement');
      applyImage(imageOf(c), c.world.currentDate, 'Le président soutient son entraîneur', { media: 2 });
      schedule(c, outcome, 30, { kind: 'check', check: 'entraineur-presse', ref: `soutien:${myLeaguePosition(c)}` }, 0, 'Le conseil juge le soutien à l’entraîneur');
      notes.push({ system: 'staff', label: 'Entraîneur soutenu', delta: 8 }, { system: 'image', label: 'Image médiatique', delta: 2 });
    } else if (o.id === 'recadrer-prive') {
      if (coach) react(c, 'COACH', -4, 'Recadré en privé par le président');
      react(c, 'DS', 3, 'Le président a défendu son effectif');
      notes.push({ system: 'staff', label: 'Entraîneur recadré en privé', delta: -4 });
    } else {
      if (coach) react(c, 'COACH', -14, 'Recadré publiquement par le président');
      applyImage(imageOf(c), c.world.currentDate, 'Le président recadre son entraîneur', { media: -2, ultras: 2 });
      schedule(c, outcome, 10, { kind: 'squad-morale' }, -3, 'Le vestiaire prend parti dans la crise');
      notes.push({ system: 'staff', label: 'Entraîneur désavoué en public', delta: -14 });
    }
    return notes;
  },
  check(c, fx) {
    if (fx.target.kind !== 'check') return;
    const before = Number(fx.target.ref.split(':')[1]);
    const now = myLeaguePosition(c);
    const better = now < before;
    if (!better) softConfidence(c, -2);
    journalRecord(c, { kind: better ? 'apaisement' : 'alerte', title: better ? 'La série s’est arrêtée : votre soutien à l’entraîneur a payé' : 'Malgré votre soutien, le club n’a pas remonté : le conseil s’interroge', actors: [], causes: [fx.cause], systems: ['conseil', 'sport'], effects: better ? [] : [{ system: 'conseil', label: 'Confiance du conseil', delta: -2 }], certainty: 'fait', by: 'monde' });
  },
};

/* ------------------------------------------------------------------ */
/* 3. Tensions entre le DS et l'entraîneur (rumeur)                    */
/* ------------------------------------------------------------------ */

export const staffRift: Detector & { initiative(c: Career): void } = {
  kind: 'tensions-staff',
  cooldownDays: 90,
  initiative(c) {
    const ds = staffOf(c, 'DS'), coach = staffOf(c, 'COACH');
    if (!ds || !coach || c.phase !== 'season') return;
    agentsOf(c);
    if (tieOf(c, 'DS', 'COACH') >= 35) return;
    const s = simOf(c);
    const last = s.lastOpened[`tensions:${c.clubId}`];
    if (last && c.world.currentDate < simAddDays(last, 90)) return;
    if ((s.pendingFollowUps ?? []).some((f) => f.kind === 'tensions-staff')) return;
    const id = journalRecord(c, {
      kind: 'rumeur', title: `La presse évoque des tensions entre ${sname(ds)} et ${sname(coach)}`, detail: 'Une source proche du vestiaire parle de désaccords sur le recrutement.',
      actors: [sname(ds), sname(coach)], causes: [], systems: ['presse', 'staff'], effects: [], certainty: 'rumeur', major: true, by: 'initiative',
    });
    pushFollowUp(c, 'tensions-staff', '', id);
  },
  detect(c) {
    const out: Draft[] = [];
    for (const fu of followUps(c, 'tensions-staff')) {
      const ds = staffOf(c, 'DS'), coach = staffOf(c, 'COACH');
      if (!ds || !coach) continue;
      out.push({
        kind: 'tensions-staff', key: `tensions:${c.clubId}`, deadline: simAddDays(c.world.currentDate, 10), owner: 'DG',
        title: `Le DS et l’entraîneur ne se parlent plus`,
        situation: `${sname(ds)} et ${sname(coach)} s’opposent depuis plusieurs semaines. L’information est sortie dans la presse, sans qu’on sache qui l’a fait fuiter.`,
        stakes: ['staff', 'presse', 'mercato'],
        actors: compact([
          actor(ds, 'Directeur sportif', 'DS', 'ds', 'Je construis l’effectif pour trois ans, pas pour le prochain match.', 60),
          actor(coach, 'Entraîneur', 'COACH', 'coach', 'Je dois gagner samedi avec ce qu’on me donne.', 60),
        ]),
        known: [`Relation entre eux : ${tieOf(c, 'DS', 'COACH')}/100`],
        uncertain: ['Qui a parlé à la presse', 'Si l’un des deux cherche déjà ailleurs'],
        options: [
          { id: 'reunir', label: 'Les réunir et fixer les règles', summary: 'Un rendez-vous à trois : qui décide de quoi, noir sur blanc.', cost: 0, gains: ['Fonctionnement du club'], losers: [], risk: 'Rien ne garantit que l’accord tienne.', later: ['Leur relation remonte.'], actions: [{ kind: 'slot' }] },
          { id: 'ds', label: 'Donner raison au DS', summary: 'Le recrutement reste son domaine exclusif.', cost: 0, gains: [sname(ds)], losers: [sname(coach)], risk: 'L’entraîneur peut le prendre comme un désaveu.', later: [], actions: [] },
          { id: 'coach', label: 'Donner raison à l’entraîneur', summary: 'Ses demandes passent en priorité.', cost: 0, gains: [sname(coach)], losers: [sname(ds)], risk: 'Le DS peut démissionner s’il se sent dépossédé.', later: [], actions: [] },
        ],
        pressure: 55, data: {}, causeTitle: '', causeId: fu.cause,
      });
    }
    return out;
  },
  apply(c, _d, o) {
    if (o.id === 'reunir') { shiftTie(c, 'DS', 'COACH', 20); return [{ system: 'staff', label: 'Relation DS-entraîneur', delta: 20 }]; }
    shiftTie(c, 'DS', 'COACH', -5);
    applyImage(imageOf(c), c.world.currentDate, 'Le conflit interne se confirme', { media: -1 });
    return [{ system: 'staff', label: 'Le perdant de l’arbitrage s’en souviendra' }];
  },
};

/* ------------------------------------------------------------------ */
/* 4. Prolonger un joueur clé : le DS et le DAF divergent              */
/* ------------------------------------------------------------------ */

function keyExpiring(c: Career): Player | undefined {
  const end = `${c.season.year + 1}-06-30`;
  const sq = c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!).filter((p) => !p.left);
  const top = [...sq].sort((a, b) => playerAbility(b) - playerAbility(a) || a.id.localeCompare(b.id)).slice(0, 8);
  return top.filter((p) => p.contract?.end === end && ageAt(p.birthDate, c.world.currentDate) <= 32)[0];
}

/** Chance que le joueur accepte : son caractère compte autant que l'argent. */
export function renewalChance(c: Career, p: Player, raisePct: number, years: number): number {
  const pr = personaOf(c, p);
  const age = ageAt(p.birthDate, c.world.currentDate);
  let x = 0.45 + pr.loyalty * 0.3 + pr.roots * 0.1 - pr.ambition * 0.2 + (raisePct - 0.15) * (0.6 + pr.money);
  if (years === 1 && age < 28) x -= 0.2 * pr.ambition + 0.1;
  if (p.morale < 45) x -= 0.15;
  return Math.max(0.05, Math.min(0.95, x));
}

export const keyRenewal: Detector = {
  kind: 'prolongation-cle',
  cooldownDays: 120,
  detect(c) {
    const m = Number(c.world.currentDate.slice(5, 7));
    if (!(m >= 10 || m <= 3)) return [];
    const p = keyExpiring(c);
    if (!p) return [];
    const ds = staffOf(c, 'DS'), daf = staffOf(c, 'DAF');
    const terms = renewalTerms(c, p);
    const cur = p.contract?.wageMonthly ?? 0;
    const raise = cur ? Math.max(0.05, terms.wageMonthly / cur - 1) : 0.2;
    const pr = personaOf(c, p);
    const age = ageAt(p.birthDate, c.world.currentDate);
    const value = valueOf(c.world, p);
    const room = wageRoom(c);
    const dafSells = room < terms.wageMonthly - cur || age >= 29;
    const long = renewalChance(c, p, raise, Math.max(2, terms.years));
    const short = renewalChance(c, p, 0.1, 1);
    const traits = [pr.money >= 0.65 ? 'attentif au salaire' : '', pr.loyalty >= 0.65 ? 'attaché au club' : pr.loyalty <= 0.3 ? 'peu attaché au club' : '', pr.ambition >= 0.7 ? 'ambitieux' : ''].filter(Boolean);
    return [{
      kind: 'prolongation-cle', key: `prolong:${p.id}`, deadline: simAddDays(c.world.currentDate, 10), owner: 'DS',
      title: `${pname(p)} : prolonger ou vendre avant l’été ?`,
      situation: `${pname(p)}, ${age} ans, l’un des meilleurs joueurs de l’effectif, est en fin de contrat le ${fr(p.contract!.end)}. Sans accord, il partira libre et le club ne touchera rien.`,
      stakes: ['effectif', 'mercato', 'finances'],
      actors: compact([
        actor(ds, 'Directeur sportif', 'DS', 'long', `Il faut le verrouiller : ${Math.round(raise * 100)} % de hausse, ${Math.max(2, terms.years)} saisons.`, 65),
        actor(daf, 'Directeur financier', 'DAF', dafSells ? 'vendre' : 'court', dafSells ? `Sa valeur (${formatEuros(value)}) ne sera jamais aussi haute. Vendons cet hiver.` : 'Un an de plus, pas davantage : on garde de la marge.', 60),
        actor(staffOf(c, 'COACH'), 'Entraîneur', 'COACH', 'long', 'Je ne veux pas perdre un titulaire en pleine saison.', 55),
      ]),
      known: [`Salaire actuel : ${formatEuros(cents(cur))} par mois`, `Demande estimée : ${formatEuros(terms.wageMonthly)} par mois`, ...(traits.length ? [`Son entourage le dit ${traits.join(', ')}`] : [])],
      uncertain: ['Ce qu’il a déjà entendu d’autres clubs', `Chance d’accord estimée par le DS : ${Math.round(long * 100)} % (long), ${Math.round(short * 100)} % (court)`],
      options: [
        { id: 'long', label: 'Proposer un long contrat', summary: `${formatEuros(terms.wageMonthly)} par mois, ${Math.max(2, terms.years)} saisons.`, cost: (terms.wageMonthly - cur) * 12, gains: ['Stabilité', 'Valeur protégée'], losers: ['Masse salariale'], risk: `Il peut refuser (accord estimé à ${Math.round(long * 100)} %).`, later: [], actions: [{ kind: 'renew', raise, years: Math.max(2, terms.years) }] },
        { id: 'court', label: 'Proposer un an de plus', summary: `+10 % (${formatEuros(cents(Math.round(cur * 1.1)))} par mois), une saison.`, cost: Math.round(cur * 0.1) * 12, gains: ['Masse salariale maîtrisée'], losers: [], risk: `Un joueur ambitieux le vit comme un manque de considération (accord estimé à ${Math.round(short * 100)} %).`, later: [], actions: [{ kind: 'renew', raise: 0.1, years: 1 }] },
        { id: 'vendre', label: 'Le vendre cet hiver', summary: 'Il est placé sur la liste des transferts pour le mercato d’hiver.', cost: 0, gains: ['Trésorerie'], losers: ['Entraîneur', 'Niveau de l’effectif'], risk: 'Tout le monde sait qu’il est en fin de contrat : les offres seront basses.', later: [], actions: [{ kind: 'list' }] },
        { id: 'attendre', label: 'Attendre la fin de saison', summary: 'On en reparlera au printemps.', cost: 0, gains: [], losers: [], risk: 'Il peut s’engager ailleurs dès janvier (pré-contrat).', later: [], actions: [] },
      ],
      pressure: 60 + Math.round(playerAbility(p)), data: { playerId: p.id },
      causeTitle: `${pname(p)} entre dans ses huit derniers mois de contrat`, causeActors: [pname(p)],
    }];
  },
  apply(c, d, o, outcome) {
    const p = c.world.players[String(d.data.playerId)];
    if (!p || p.clubId !== c.clubId) return [];
    const renew = o.actions.find((a) => a.kind === 'renew');
    if (renew) {
      const raise = Number(renew.raise), years = Number(renew.years);
      const chance = renewalChance(c, p, raise, years);
      const ok = Rng.fromSeed(deriveSeed(c.world.seed, 'renew-key', p.id, c.world.currentDate)).next() < chance;
      if (ok) {
        applyPlayerRenewal(c, p, { wageMonthly: cents(Math.round((p.contract?.wageMonthly ?? 0) * (1 + raise))), years });
        shiftLoyalty(c, p.id, 0.05);
        return [{ system: 'effectif', label: `${pname(p)} prolonge (${years} saison${years > 1 ? 's' : ''})` }];
      }
      p.morale = bumpMorale(p.morale, -5);
      shiftLoyalty(c, p.id, -0.05);
      journalRecord(c, { kind: 'refus', title: `${pname(p)} refuse l’offre de prolongation`, actors: [pname(p)], causes: [outcome], systems: ['effectif', 'mercato'], effects: [], certainty: 'fait', major: true, by: 'initiative' });
      return [{ system: 'effectif', label: `${pname(p)} refuse (accord estimé à ${Math.round(chance * 100)} %)` }];
    }
    if (o.id === 'vendre') {
      setTransferListed(c, p.id, true);
      react(c, 'COACH', -3, `${pname(p)} mis en vente en pleine saison`);
      return [{ system: 'mercato', label: `${pname(p)} placé sur la liste des transferts` }];
    }
    return [{ system: 'effectif', label: 'Décision reportée' }];
  },
};

export const LOT_B_DETECTORS: Detector[] = [dafFreeze, coachPressure, staffRift, keyRenewal];
export const INITIATIVES: { initiative(c: Career): void }[] = [dafFreeze, coachPressure, staffRift];
