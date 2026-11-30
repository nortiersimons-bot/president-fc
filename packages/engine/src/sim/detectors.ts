/**
 * Reconstruction · Détecteurs de situations (lot A).
 *
 * Un détecteur lit l'état du jeu et propose un dossier quand une tension réelle existe : un jeune qui joue peu alors
 * qu'il en a le niveau, un entraîneur qui manque d'un profil, une trésorerie qui ne tiendra pas, un cadre mis de côté.
 * Aucun tirage sans cause : à état identique, mêmes dossiers. Les positions des personnes viennent de leurs traits
 * (staff : personnalité 1-20) et de leur fonction ; ce sont des règles du jeu, pas des faits réels.
 */
import type { Career } from '../career.ts';
import { myLeaguePosition } from '../career.ts';
import { agentsOf, react, type AgentKind } from '../agents.ts';
import { recentRole } from '../saleDossier.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL, type StaffMember, type StaffRole } from '../staff/staff.ts';
import { ageAt } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player, Position } from '../world/types.ts';
import { askingFee, isWindowOpen, valueOf, wageDemand, weakestNeed } from '../transfer/market.ts';
import { applyPlayerRenewal, POSITION_LABEL, setTransferListed, wageRoom } from '../transfer/president.ts';
import { cashForecast } from '../dafDesk.ts';
import { objectiveFor, requestFunding, softConfidence } from '../board.ts';
import { isOwnerMode, capitalIncrease } from '../owner.ts';
import { bumpMorale } from '../morale.ts';
import { applyImage } from '../finance/image.ts';
import { imageOf } from '../imagePresident.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { LOT_B_DETECTORS } from './initiatives.ts';
import { LOT_D_DETECTORS } from './crisis.ts';
import { LOT_E_DETECTORS } from './worldLife.ts';
import { LOT_F_DETECTORS } from './community.ts';
import { associationDetector } from './association.ts';
import { campusDetector } from '../campus.ts';
import { LOT5_DETECTORS } from './rivals.ts';
import { findBorrower, LOT_C_DETECTORS, loanOut, minutesSince } from './careers.ts';
import { personaOf, shiftLoyalty } from './people.ts';
import { ambitionDetector } from './ambitions.ts';
import {
  simAddDays, journalRecord, schedule, simOf,
  type Dossier, type DossierActor, type DossierOption, type EffectNote, type JournalEntry, type ScheduledEffect, type SystemTag,
} from './core.ts';

export type Draft = Omit<Dossier, 'id' | 'opened' | 'status' | 'cause'> & {
  causeTitle: string;
  causeDetail?: string;
  causeActors?: string[];
  causeBy?: JournalEntry['by'];
  causeId?: number;
};

export interface Detector {
  kind: string;
  /** Délai minimal entre deux dossiers de même clé. */
  cooldownDays: number;
  detect(c: Career): Draft[];
  /** Exécute l'option retenue ; programme les suites ; renvoie les effets pour le journal. */
  apply(c: Career, d: Dossier, o: DossierOption, outcome: number): EffectNote[];
  /** Vérifie une promesse ou un engagement arrivé à échéance. */
  check?(c: Career, fx: ScheduledEffect): void;
  /** Lot B : initiative prise chaque lundi par une personne, avant la détection (change l'état, écrit au journal). */
  initiative?(c: Career): void;
}

const pname = (p: Player) => `${p.firstName} ${p.lastName}`;
const sname = (s: StaffMember) => `${s.firstName} ${s.lastName}`;
const t = (v: number) => (v - 10.5) / 9.5; // trait 1-20 → -1..+1
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const squad = (c: Career) => c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!).filter((p) => p && !p.left);
const fr = (d: string) => d.split('-').reverse().join('/');

function staffActor(c: Career, role: StaffRole, optionId: string, argument: string, confidence: number, agent?: AgentKind): DossierActor | null {
  const s = staffOf(c, role);
  if (!s) return null;
  return { who: sname(s), role: ROLE_LABEL[role], optionId, argument, confidence: Math.round(clamp(confidence)), ...(agent ? { agent } : {}) };
}

function compact<T>(xs: (T | null)[]): T[] {
  return xs.filter((x): x is T => x !== null);
}

/** Titulaires habituels par poste (ordre de grandeur des schémas 4-4-2 / 4-3-3 de l'entraîneur IA). */
const STARTERS: Record<Position, number> = { GK: 1, CB: 2, FB: 2, DM: 1, CM: 2, W: 2, AM: 1, ST: 2 };

/** Niveau du dernier titulaire habituel au poste, sans compter le joueur lui-même. */
function starterAbility(c: Career, pos: Position, exceptId: string): number {
  const xs = squad(c).filter((p) => p.position === pos && p.id !== exceptId).map((p) => playerAbility(p)).sort((a, b) => b - a);
  return xs[Math.min(xs.length, STARTERS[pos]) - 1] ?? 0;
}

function imageNote(c: Career, label: string, changes: Parameters<typeof applyImage>[3]): EffectNote[] {
  applyImage(imageOf(c), c.world.currentDate, label, changes);
  return Object.entries(changes).map(([k, v]) => ({ system: (['ultras', 'official', 'subscribers'].includes(k) ? 'supporters' : 'image') as SystemTag, label: `${label} (${k})`, delta: v }));
}

/* ------------------------------------------------------------------ */
/* 1. Le jeune qui veut jouer (scénario S1)                           */
/* ------------------------------------------------------------------ */

function youthCandidates(c: Career): { p: Player; share: number; gap: number }[] {
  const today = c.world.currentDate;
  const out: { p: Player; share: number; gap: number }[] = [];
  for (const p of squad(c)) {
    if (ageAt(p.birthDate, today) > 21 || p.injuryDays > 0) continue;
    const ab = playerAbility(p);
    if (p.potential < ab + 2) continue;
    const gap = starterAbility(c, p.position, p.id) - ab;
    if (gap > 1.5) continue;
    const r = recentRole(c, p);
    if (r.possible < 270) continue;
    const share = r.minutes / r.possible;
    // Un joueur patient et peu ambitieux attend son tour sans rien réclamer (lot B : caractère).
    const pr = personaOf(c, p);
    if (share >= 0.35 || (pr.patience > 0.65 && pr.ambition < 0.5)) continue;
    out.push({ p, share, gap });
  }
  return out.sort((a, b) => b.p.potential - a.p.potential || a.p.id.localeCompare(b.p.id));
}

const youth: Detector = {
  kind: 'jeune-temps-de-jeu',
  cooldownDays: 75,
  detect(c) {
    const cand = youthCandidates(c)[0];
    if (!cand) return [];
    const { p, share } = cand;
    const today = c.world.currentDate;
    const coach = staffOf(c, 'COACH');
    const age = ageAt(p.birthDate, today);
    const patient = coach ? coach.personality.patience >= 11 : false;
    const room = wageRoom(c);
    const raise = cents(Math.round((p.contract?.wageMonthly ?? 0) * 0.3));
    const monthsLeft = p.contract ? Math.round((Date.parse(p.contract.end) - Date.parse(today)) / 2.63e9) : 0;
    const value = valueOf(c.world, p);
    const cast = agentsOf(c).agents;
    const isProspect = cast.prospect?.refId === p.id;
    // Lot C : un prêt n'est possible que mercato ouvert, vers un club plus modeste où il serait titulaire.
    const loan = isWindowOpen(today) ? findBorrower(c, p) : null;
    const loanTo = loan ? c.world.clubs[loan.clubId]! : null;
    const actors = compact([
      staffActor(c, 'COACH', patient ? 'role' : 'statu', patient
        ? `Il a le niveau. Je peux l'intégrer si on m'en laisse le temps.`
        : `Je joue avec les plus fiables. Il apprendra en regardant ; un jeune qu'on lance trop tôt, on le brûle.`, 55 + (coach ? Math.abs(t(coach.personality.patience)) * 30 : 0), 'COACH'),
      staffActor(c, 'DS', monthsLeft <= 18 ? 'prolonger' : loanTo && share < 0.15 ? 'preter' : 'statu', monthsLeft <= 18
        ? `Son contrat se termine dans ${monthsLeft} mois. S'il ne joue pas, il partira libre : il faut le prolonger maintenant.`
        : loanTo && share < 0.15 ? `À ${age} ans, il lui faut des matchs. ${loanTo.name} le ferait jouer chaque semaine ; il reviendra plus fort.`
          : `Sa valeur monte. Ne bougeons pas, mais restons attentifs aux clubs étrangers qui le suivent.`, 60, 'DS'),
      staffActor(c, 'DAF', room < raise ? 'vendre' : 'statu', room < raise
        ? `La masse salariale est au plafond. Une offre sérieuse sécuriserait la trésorerie.`
        : `Pas de dépense nouvelle tant que rien ne presse.`, 50, 'DAF'),
    ]);
    const options: DossierOption[] = [
      { id: 'role', label: 'Demander à l’entraîneur de lui donner sa chance', summary: 'Vous le recevez et vous en parlez à l’entraîneur. C’est lui qui compose l’équipe : il peut suivre, ou non.', cost: 0,
        gains: [pname(p), 'Supporters attachés à la formation'], losers: coach && !patient ? [`${sname(coach)} (son autorité)`] : [], risk: 'Une promesse non tenue se paie plus cher qu’un refus.',
        later: ['Dans 60 jours : on vérifie ses minutes. Promesse tenue ou rompue.'], actions: [{ kind: 'slot' }, { kind: 'promise-role' }] },
      { id: 'prolonger', label: 'Le prolonger avec une hausse', summary: `+30 % de salaire (${formatEuros(raise)} par mois) et deux saisons de plus, sans promesse de temps de jeu.`, cost: raise * 12,
        gains: [pname(p), 'Valeur protégée'], losers: ['Masse salariale'], risk: 'Il est sécurisé, pas satisfait : s’il ne joue toujours pas, il le dira.',
        later: ['Dans 90 jours : son moral dépend de ses minutes.'], actions: [{ kind: 'renew', raise }] },
      { id: 'vendre', label: 'Le placer sur la liste des transferts', summary: `Valeur estimée ${formatEuros(value)}. Les clubs étrangers seront prévenus.`, cost: 0,
        gains: ['Trésorerie (si une offre arrive)'], losers: [pname(p), 'Académie', 'Supporters'], risk: 'Un jeune formé au club vendu tôt : les tribunes s’en souviennent.',
        later: ['Les offres arrivent au rythme du marché.'], actions: [{ kind: 'list' }] },
      ...(loan && loanTo ? [{ id: 'preter', label: `Le prêter à ${loanTo.name}`, summary: `Jusqu’au 30 juin. ${loanTo.name} prend ${Math.round(loan.wageShare * 100)} % de son salaire et dispose d’une option d’achat à ${formatEuros(cents(loan.option))}.`, cost: Math.round((p.contract?.wageMonthly ?? 0) * (1 - loan.wageShare)) * 6,
        gains: [pname(p), 'Sa progression (des minutes)'], losers: coach ? [`${sname(coach)} (une solution de moins)`] : [], risk: 'S’il brille, le club d’accueil peut lever l’option ; s’il ne joue pas là-bas non plus, le prêt ne sert à rien.',
        later: ['Dans 60 jours : point sur ses minutes au club d’accueil.', 'Le 30 juin : retour, ou option levée.'], actions: [{ kind: 'loan', clubId: loan.clubId, wageShare: loan.wageShare, option: loan.option }] } satisfies DossierOption] : []),
      { id: 'statu', label: 'Laisser faire l’entraîneur', summary: 'Rien ne change. Le joueur l’apprendra par le banc.', cost: 0,
        gains: coach ? [`${sname(coach)}`] : [], losers: [pname(p)], risk: 'Son entourage écoute les autres clubs.',
        later: ['Dans 45 jours : s’il joue toujours aussi peu, son agent se manifeste.'], actions: [{ kind: 'wait' }] },
    ];
    return [{
      kind: 'jeune-temps-de-jeu', key: `jeune:${p.id}`, deadline: simAddDays(today, 10), owner: 'COACH',
      title: `${pname(p)} veut du temps de jeu`,
      situation: `${pname(p)}, ${age} ans, ${POSITION_LABEL[p.position].toLowerCase()}, a joué ${Math.round(share * 100)} % des minutes des cinq derniers matchs alors que son niveau approche celui du titulaire.`,
      stakes: ['effectif', 'formation', 'staff', 'supporters'],
      actors,
      known: [`Minutes récentes : ${Math.round(share * 100)} %`, `Contrat jusqu’au ${p.contract ? fr(p.contract.end) : '—'}`, `Moral : ${Math.round(p.morale)}/100`],
      uncertain: ['Son vrai plafond (le potentiel n’est qu’une estimation du staff)', 'L’intérêt réel des clubs étrangers'],
      options, pressure: 55 + Math.round((p.potential - playerAbility(p)) * 4) + (isProspect ? 10 : 0),
      data: { playerId: p.id },
      causeTitle: `${pname(p)} ne joue que ${Math.round(share * 100)} % des minutes`, causeActors: [pname(p)],
    }];
  },
  apply(c, d, o, outcome) {
    const p = c.world.players[String(d.data.playerId)];
    if (!p || p.clubId !== c.clubId) return [{ system: 'effectif', label: 'Le joueur n’est plus au club' }];
    const notes: EffectNote[] = [];
    const coach = staffOf(c, 'COACH');
    const cast = agentsOf(c).agents;
    const isProspect = cast.prospect?.refId === p.id;
    const playerFeels = (delta: number, text: string) => {
      if (isProspect) react(c, 'prospect', delta, text, 'youth');
      else p.morale = bumpMorale(p.morale, delta * 0.6);
      notes.push({ system: 'effectif', label: `${pname(p)} : ${text}`, delta });
    };
    switch (o.id) {
      case 'role': {
        // L'entraîneur décide. Il suit plus volontiers s'il est patient et en confiance avec le président.
        const willing = coach ? coach.relation / 100 * 0.6 + (coach.personality.patience / 20) * 0.6 : 0.5;
        const follows = willing >= 0.55;
        if (follows) {
          const club = c.world.clubs[c.clubId]!;
          club.favours = { ...(club.favours ?? {}), [p.id]: 1.2 };
          schedule(c, outcome, 60, { kind: 'end-favour', clubId: c.clubId, playerId: p.id }, 0, 'Fin de la période d’essai');
          notes.push({ system: 'sport', label: `${coach ? sname(coach) : 'L’entraîneur'} accepte de lui donner sa chance` });
        } else {
          if (coach) coach.relation = clamp(coach.relation - 5);
          notes.push({ system: 'staff', label: `${coach ? sname(coach) : 'L’entraîneur'} écoute mais ne promet rien`, delta: -5 });
        }
        playerFeels(10, 'le président lui a promis sa chance');
        schedule(c, outcome, 60, { kind: 'check', check: 'jeune-temps-de-jeu', ref: `promesse:${p.id}` }, 0, `Promesse à ${pname(p)} : vérification des minutes`);
        break;
      }
      case 'prolonger': {
        const raise = Number(o.actions.find((a) => a.kind === 'renew')?.raise ?? 0);
        applyPlayerRenewal(c, p, { wageMonthly: cents((p.contract?.wageMonthly ?? 0) + raise), years: 2 });
        notes.push({ system: 'finances', label: `Masse salariale +${formatEuros(cents(raise))} par mois`, delta: -raise });
        playerFeels(5, 'prolongé avec une hausse, sans garantie de jouer');
        schedule(c, outcome, 90, { kind: 'check', check: 'jeune-temps-de-jeu', ref: `prolonge:${p.id}` }, 0, `${pname(p)} : point sur son temps de jeu après la prolongation`);
        break;
      }
      case 'preter': {
        const a = o.actions.find((x) => x.kind === 'loan')!;
        if (!isWindowOpen(c.world.currentDate)) { notes.push({ system: 'mercato', label: 'Mercato fermé : le prêt attendra' }); break; }
        loanOut(c, p, { clubId: String(a.clubId), wageShare: Number(a.wageShare), option: Number(a.option) }, outcome);
        playerFeels(6, 'prêté pour jouer');
        schedule(c, outcome, 60, { kind: 'check', check: 'jeune-temps-de-jeu', ref: `pret:${p.id}` }, 0, `${pname(p)} : point sur son prêt`);
        break;
      }
      case 'vendre': {
        setTransferListed(c, p.id, true);
        playerFeels(-12, 'placé sur la liste des transferts');
        notes.push(...imageNote(c, `Un jeune du club mis en vente (${pname(p)})`, { ultras: -3, official: -2 }));
        break;
      }
      default: {
        playerFeels(-4, 'rien ne change pour lui');
        schedule(c, outcome, 45, { kind: 'check', check: 'jeune-temps-de-jeu', ref: `attente:${p.id}` }, 0, `${pname(p)} : son entourage s’impatiente`);
      }
    }
    return notes;
  },
  check(c, fx) {
    if (fx.target.kind !== 'check') return;
    const [stage, id] = fx.target.ref.split(':');
    const p = c.world.players[id!];
    if (stage === 'pret') {
      if (!p?.loan || !p.clubId) return;
      const m = minutesSince(c, p, p.loan.start);
      const sh = m.possible ? m.minutes / m.possible : 0;
      journalRecord(c, {
        kind: 'suivi-pret', title: `Prêt de ${pname(p)} : ${Math.round(sh * 100)} % des minutes à ${c.world.clubs[p.clubId]!.name}`,
        actors: [pname(p)], causes: [fx.cause], systems: ['formation'], effects: [], certainty: 'fait', major: false, by: 'monde',
      });
      return;
    }
    if (!p || p.clubId !== c.clubId) return;
    const r = recentRole(c, p);
    const share = r.possible ? r.minutes / r.possible : 0;
    const cast = agentsOf(c).agents;
    const isProspect = cast.prospect?.refId === p.id;
    const feel = (delta: number, text: string) => { if (isProspect) react(c, 'prospect', delta, text, 'youth'); else p.morale = bumpMorale(p.morale, delta * 0.6); };
    if (stage === 'promesse') {
      const kept = share >= 0.35;
      feel(kept ? 8 : -18, kept ? 'la promesse du président a été tenue' : 'la promesse du président n’a pas été tenue');
      if (kept) applyImage(imageOf(c), c.world.currentDate, `${pname(p)} s’impose`, { subscribers: 2, official: 1 });
      journalRecord(c, {
        kind: kept ? 'promesse-tenue' : 'promesse-rompue', title: kept ? `Promesse tenue : ${pname(p)} joue (${Math.round(share * 100)} % des minutes)` : `Promesse rompue : ${pname(p)} ne joue toujours pas (${Math.round(share * 100)} %)`,
        actors: [pname(p)], causes: [fx.cause], systems: ['effectif', 'formation'], effects: [{ system: 'effectif', label: 'Confiance du joueur', delta: kept ? 8 : -18 }], certainty: 'fait', major: true, by: 'monde',
      });
      shiftLoyalty(c, p.id, kept ? 0.08 : -0.12);
      if (!kept) agentMove(c, p, fx.cause);
    } else if (share < 0.35) {
      feel(stage === 'prolonge' ? -6 : -10, 'toujours sur le banc');
      agentMove(c, p, fx.cause);
    }
  },
};

/** L'agent du joueur prend l'initiative : il fait savoir que son client veut partir. Ouvre la suite du dossier. */
function agentMove(c: Career, p: Player, cause: number): void {
  // Un joueur très attaché au club encaisse sans pousser son agent (lot B : caractère).
  if (personaOf(c, p).loyalty >= 0.75) {
    journalRecord(c, { kind: 'patience', title: `${pname(p)} encaisse sans rien dire publiquement`, actors: [pname(p)], causes: [cause], systems: ['effectif'], effects: [], certainty: 'fait', by: 'initiative' });
    return;
  }
  const id = journalRecord(c, {
    kind: 'initiative', title: `L’agent de ${pname(p)} fait savoir que son client veut partir`, detail: 'Des clubs étrangers ont été informés. L’information circule dans la presse.',
    actors: [`Agent de ${pname(p)}`], causes: [cause], systems: ['mercato', 'presse'], effects: [], certainty: 'rumeur', major: true, by: 'initiative',
  });
  simOf(c).pendingFollowUps = [...(simOf(c).pendingFollowUps ?? []), { kind: 'jeune-veut-partir', ref: p.id, cause: id }];
}

/* ------------------------------------------------------------------ */
/* 1 bis. Le jeune veut partir (suite de S1, ouverte par l'agent)     */
/* ------------------------------------------------------------------ */

const youthLeaving: Detector = {
  kind: 'jeune-veut-partir',
  cooldownDays: 120,
  detect(c) {
    const s = simOf(c);
    const fu = (s.pendingFollowUps ?? []).filter((f) => f.kind === 'jeune-veut-partir');
    const out: Draft[] = [];
    for (const f of fu) {
      const p = c.world.players[f.ref];
      s.pendingFollowUps = (s.pendingFollowUps ?? []).filter((x) => x !== f);
      if (!p || p.clubId !== c.clubId) continue;
      const today = c.world.currentDate;
      const value = valueOf(c.world, p);
      const big = cents(Math.round((p.contract?.wageMonthly ?? 0) * 0.6));
      out.push({
        kind: 'jeune-veut-partir', key: `jeune-part:${p.id}`, deadline: simAddDays(today, 7), owner: 'DS',
        title: `${pname(p)} demande à partir`,
        situation: `Son agent a prévenu le club : ${pname(p)} veut un club où il jouera. Plusieurs clubs étrangers sont informés.`,
        stakes: ['mercato', 'effectif', 'formation', 'supporters'],
        actors: compact([
          staffActor(c, 'DS', 'vendre', `Vendons-le au meilleur prix tant qu’il a de la valeur (${formatEuros(value)} estimés).`, 70, 'DS'),
          staffActor(c, 'COACH', 'refuser', `Il est sous contrat. Qu’il travaille.`, 55, 'COACH'),
          staffActor(c, 'DAF', 'vendre', `Une vente bien faite finance la saison.`, 60, 'DAF'),
        ]),
        known: [`Valeur estimée : ${formatEuros(value)}`, `Contrat jusqu’au ${p.contract ? fr(p.contract.end) : '—'}`],
        uncertain: ['Le montant des offres à venir', 'Ce que l’agent a déjà promis ailleurs'],
        options: [
          { id: 'vendre', label: 'Accepter de le vendre', summary: 'Il est placé sur la liste des transferts ; vous choisirez l’offre.', cost: 0, gains: ['Trésorerie', pname(p)], losers: ['Académie', 'Supporters'], risk: 'Prix plus bas : tout le monde sait qu’il veut partir.', later: ['Les offres arrivent au rythme du marché.'], actions: [{ kind: 'list' }] },
          { id: 'retenir', label: 'Le retenir avec un gros effort', summary: `+60 % de salaire (${formatEuros(big)} par mois) et la promesse d’un rôle.`, cost: big * 12, gains: [pname(p)], losers: ['Masse salariale', 'Vestiaire (équité)'], risk: 'Les autres joueurs regardent qui est récompensé, et pourquoi.', later: ['Dans 60 jours : promesse vérifiée.'], actions: [{ kind: 'renew', raise: big }, { kind: 'promise-role' }] },
          { id: 'refuser', label: 'Refuser : il est sous contrat', summary: 'Le club garde la main. Le joueur aussi a des moyens de pression.', cost: 0, gains: ['Autorité du club'], losers: [pname(p)], risk: 'Moral en chute, rendement en baisse, et l’affaire peut sortir dans la presse.', later: ['Moral du joueur durablement entamé.'], actions: [{ kind: 'wait' }] },
        ],
        pressure: 75, data: { playerId: p.id }, causeTitle: '', causeId: f.cause,
      });
    }
    return out;
  },
  apply(c, d, o, outcome) {
    const p = c.world.players[String(d.data.playerId)];
    if (!p || p.clubId !== c.clubId) return [];
    const notes: EffectNote[] = [];
    if (o.id === 'vendre') {
      setTransferListed(c, p.id, true);
      notes.push(...imageNote(c, `${pname(p)} va quitter le club`, { ultras: -2, subscribers: -1 }));
    } else if (o.id === 'retenir') {
      const raise = Number(o.actions.find((a) => a.kind === 'renew')?.raise ?? 0);
      applyPlayerRenewal(c, p, { wageMonthly: cents((p.contract?.wageMonthly ?? 0) + raise), years: 2 });
      const club = c.world.clubs[c.clubId]!;
      club.favours = { ...(club.favours ?? {}), [p.id]: 1.2 };
      schedule(c, outcome, 60, { kind: 'end-favour', clubId: c.clubId, playerId: p.id }, 0, 'Fin de la période d’essai');
      schedule(c, outcome, 60, { kind: 'check', check: 'jeune-temps-de-jeu', ref: `promesse:${p.id}` }, 0, `Promesse à ${pname(p)} : vérification des minutes`);
      schedule(c, outcome, 14, { kind: 'squad-morale' }, -1, 'Le vestiaire commente la hausse accordée');
      notes.push({ system: 'finances', label: 'Hausse de salaire', delta: -raise });
    } else {
      p.morale = bumpMorale(p.morale, -15);
      schedule(c, outcome, 30, { kind: 'player-morale', playerId: p.id }, -6, `${pname(p)} rumine son départ refusé`);
      schedule(c, outcome, 20, { kind: 'image', key: 'media' }, -2, `La presse raconte le bras de fer avec ${pname(p)}`);
      notes.push({ system: 'effectif', label: `${pname(p)} : départ refusé`, delta: -15 });
    }
    return notes;
  },
};

/* ------------------------------------------------------------------ */
/* 2. L'entraîneur réclame un renfort                                  */
/* ------------------------------------------------------------------ */

const reinforcement: Detector = {
  kind: 'renfort',
  cooldownDays: 60,
  detect(c) {
    const today = c.world.currentDate;
    const soon = simAddDays(today, 21);
    if (!isWindowOpen(today) && !isWindowOpen(soon)) return [];
    const coach = staffOf(c, 'COACH');
    if (!coach) return [];
    const club = c.world.clubs[c.clubId]!;
    const need = weakestNeed(c.world, club, coach.personality.ambition >= 13 ? 0.5 : 0);
    if (!need) return [];
    const pos = myLeaguePosition(c);
    const obj = objectiveFor(c).position;
    const played = c.season.fixtures.filter((f) => f.result && (f.homeId === c.clubId || f.awayId === c.clubId)).length;
    const behind = played >= 3 && pos > obj + 1;
    if (!behind && coach.personality.ambition < 13) return [];
    // Ordre de grandeur réel du marché : le moins cher des profils qui répondent au besoin.
    const pool = Object.values(c.world.players).filter((p) => !p.left && p.position === need.position && p.clubId !== c.clubId && playerAbility(p) >= need.minAbility);
    const fees = pool.map((p) => ({ p, fee: askingFee(c.world, p) })).filter((x) => x.fee > 0).sort((a, b) => a.fee - b.fee || a.p.id.localeCompare(b.p.id));
    const target = fees[Math.min(fees.length - 1, 2)];
    if (!target) return [];
    const fee = target.fee;
    const wage = wageDemand(c.world, target.p, club);
    const cheap = cents(Math.round(fee * 0.45));
    const room = wageRoom(c);
    const daf = staffOf(c, 'DAF');
    const dafPrudent = daf ? daf.personality.prudence >= 11 || room < wage : true;
    const posLabel = POSITION_LABEL[need.position].toLowerCase();
    return [{
      kind: 'renfort', key: `renfort:${c.clubId}`, deadline: simAddDays(today, 7), owner: 'DS',
      title: `L’entraîneur réclame un ${posLabel}`,
      situation: `${sname(coach)} estime qu’il manque un ${posLabel} pour ${behind ? `remonter au classement (${pos}e, objectif ${obj}e)` : 'viser plus haut'}. Le profil qu’il demande coûte environ ${formatEuros(fee)} d’indemnité et ${formatEuros(wage)} par mois.`,
      stakes: ['sport', 'mercato', 'finances', 'staff'],
      actors: compact([
        staffActor(c, 'COACH', 'recruter', `Avec ce joueur, je vous garantis plus de points. Sans lui, on bricole.`, 60 + t(coach.personality.ambition) * 25, 'COACH'),
        staffActor(c, 'DS', 'profil-ds', `J’ai un profil moins cher (${formatEuros(cheap)}), moins sûr mais revendable.`, 60, 'DS'),
        staffActor(c, 'DAF', dafPrudent ? 'refuser' : 'profil-ds', dafPrudent ? `La marge salariale est de ${formatEuros(room)} par mois. Je ne peux pas couvrir ça sans vendre.` : `Le profil du DS passe dans le budget.`, 55, 'DAF'),
      ]),
      known: [`Classement : ${pos}e (objectif ${obj}e)`, `Marge salariale : ${formatEuros(room)} par mois`],
      uncertain: ['Le rendement réel d’une recrue (adaptation)', 'Les clubs concurrents sur le même profil'],
      options: [
        { id: 'recruter', label: 'Ouvrir l’enveloppe demandée', summary: `Budget de transferts +${formatEuros(fee)}, masse salariale +${formatEuros(wage)} par mois. Le DS cherche le profil de l’entraîneur.`, cost: 0,
          gains: [sname(coach), 'Niveau de l’effectif'], losers: ['Trésorerie', 'Directeur financier'], risk: 'L’argent engagé ne revient que si le joueur réussit.', later: ['Dans 60 jours : l’enveloppe a-t-elle servi ?'], actions: [{ kind: 'budget', transfers: fee, wages: wage }] },
        { id: 'profil-ds', label: 'Prendre le profil du DS', summary: `Budget de transferts +${formatEuros(cheap)}, masse salariale +${formatEuros(cents(Math.round(wage * 0.6)))} par mois.`, cost: 0,
          gains: ['Directeur sportif', 'Équilibre financier'], losers: [sname(coach)], risk: 'L’entraîneur jugera la recrue sur le terrain, et vous avec.', later: ['Dans 60 jours : point sur la recrue.'], actions: [{ kind: 'budget', transfers: cheap, wages: cents(Math.round(wage * 0.6)) }] },
        { id: 'refuser', label: 'Refuser : faire avec l’effectif', summary: 'Pas d’argent nouveau. L’entraîneur doit trouver des solutions.', cost: 0,
          gains: ['Trésorerie', 'Directeur financier'], losers: [sname(coach)], risk: 'Si les résultats ne suivent pas, l’entraîneur le dira publiquement.', later: ['Dans 30 jours : si le classement ne s’améliore pas, l’entraîneur parle à la presse.'], actions: [{ kind: 'wait' }] },
      ],
      pressure: 50 + (behind ? 20 : 0) + Math.round(t(coach.personality.ambition) * 10),
      data: { position: need.position, fee, wage },
      causeTitle: behind ? `${club.name} ${pos}e, sous son objectif (${obj}e)` : `L’entraîneur veut viser plus haut`, causeActors: [sname(coach)], causeBy: 'initiative',
    }];
  },
  apply(c, d, o, outcome) {
    const f = c.world.finance[c.clubId]!;
    const a = o.actions.find((x) => x.kind === 'budget');
    const notes: EffectNote[] = [];
    if (a) {
      const tr = Number(a.transfers), wg = Number(a.wages);
      f.budget = { transfers: cents(f.budget.transfers + tr), wagesMonthly: cents(f.budget.wagesMonthly + wg) };
      notes.push({ system: 'finances', label: `Budget de transferts +${formatEuros(cents(tr))}`, delta: tr }, { system: 'finances', label: `Masse salariale +${formatEuros(cents(wg))} par mois`, delta: wg });
      if (o.id === 'recruter') softConfidence(c, -1);
      schedule(c, outcome, 60, { kind: 'check', check: 'renfort', ref: `${o.id}:${String(d.data.position)}:${c.world.currentDate}` }, 0, 'Point sur le renfort promis');
    } else {
      schedule(c, outcome, 30, { kind: 'check', check: 'renfort', ref: `refus:${String(d.data.position)}:${c.world.currentDate}:${myLeaguePosition(c)}` }, 0, 'L’entraîneur fait le point après le refus');
    }
    return notes;
  },
  check(c, fx) {
    if (fx.target.kind !== 'check') return;
    const [stage, pos, since, before] = fx.target.ref.split(':');
    const coach = staffOf(c, 'COACH');
    if (stage === 'refus') {
      const now = myLeaguePosition(c);
      if (now >= Number(before) && now > objectiveFor(c).position) {
        if (coach) react(c, 'COACH', -6, 'Il a dû faire sans renfort et le dit', 'spend');
        applyImage(imageOf(c), c.world.currentDate, 'L’entraîneur regrette publiquement le manque de moyens', { media: -3, public: -2 });
        journalRecord(c, { kind: 'initiative', title: `${coach ? sname(coach) : 'L’entraîneur'} regrette en conférence de presse le manque de renfort`, actors: coach ? [sname(coach)] : [], causes: [fx.cause], systems: ['presse', 'staff'], effects: [{ system: 'image', label: 'Image médiatique', delta: -3 }], certainty: 'fait', major: true, by: 'initiative' });
      }
      return;
    }
    const regs = c.world.finance[c.clubId]!.registrations;
    const signed = c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!).some((p) => p.position === pos && (regs[p.id]?.startDate ?? '') >= since!);
    if (coach) react(c, 'COACH', signed ? 4 : -5, signed ? 'Le renfort est arrivé' : 'L’enveloppe promise n’a rien donné', 'spend');
    journalRecord(c, { kind: signed ? 'engagement-tenu' : 'engagement-rate', title: signed ? 'Le renfort demandé par l’entraîneur est arrivé' : 'L’enveloppe du renfort n’a débouché sur aucune recrue', actors: coach ? [sname(coach)] : [], causes: [fx.cause], systems: ['mercato', 'staff'], effects: [], certainty: 'fait', by: 'monde' });
  },
};

/* ------------------------------------------------------------------ */
/* 3. La trésorerie ne tiendra pas (base du scénario S4)              */
/* ------------------------------------------------------------------ */

const treasury: Detector = {
  kind: 'tresorerie',
  cooldownDays: 60,
  detect(c) {
    // Crise déjà ouverte (dettes échues) : c'est le dossier de crise qui porte le sujet (lot D).
    if (simOf(c).crisis) return [];
    const frozen = simOf(c).lastOpened[`daf-gel:${c.clubId}`];
    if (frozen && c.world.currentDate < simAddDays(frozen, 45)) return [];
    const fc = cashForecast(c, 4);
    const low = fc.months.slice(0, 3).find((m) => m.end < -fc.tolerance);
    if (!low) return [];
    const today = c.world.currentDate;
    const short = cents(-low.end - fc.tolerance);
    const club = c.world.clubs[c.clubId]!;
    const best = squad(c).filter((p) => !p.transferListed).sort((a, b) => valueOf(c.world, b) - valueOf(c.world, a) || a.id.localeCompare(b.id))[0];
    const owner = isOwnerMode(c);
    const options: DossierOption[] = [
      { id: 'geler', label: 'Geler le recrutement', summary: 'Le budget de transferts restant est retiré. Les salaires ne bougent pas.', cost: 0, gains: ['Trésorerie', 'Directeur financier'], losers: ['Entraîneur', 'Directeur sportif'], risk: 'Le manque ne disparaît pas : il ralentit.', later: ['Dans 60 jours : point de trésorerie.'], actions: [{ kind: 'freeze' }] },
      ...(best ? [{ id: 'vendre', label: `Mettre ${pname(best)} en vente`, summary: `Le joueur le plus coté (${formatEuros(valueOf(c.world, best))} estimés) est proposé aux clubs.`, cost: 0, gains: ['Trésorerie (si une offre arrive à temps)'], losers: ['Entraîneur', 'Niveau de l’effectif', 'Supporters'], risk: 'Vendeur pressé, prix bas.', later: ['Les offres arrivent au rythme du marché.'], actions: [{ kind: 'list', playerId: best.id }] } satisfies DossierOption] : []),
      { id: 'apport', label: owner ? 'Augmenter le capital (votre argent)' : 'Demander un apport à l’actionnaire', summary: owner ? `Vous apportez ${formatEuros(short)} de votre patrimoine au club, contre des actions.` : `Demande de ${formatEuros(short)} pour couvrir les dettes ; l’actionnaire peut refuser.`, cost: 0, gains: ['Trésorerie', 'Licence'], losers: owner ? ['Votre patrimoine'] : ['Confiance de l’actionnaire'], risk: owner ? 'L’argent apporté ne revient pas (sauf dividendes ou revente).' : 'Chaque apport use la patience de l’actionnaire.', later: [], actions: [{ kind: 'funding', amount: short }] },
      { id: 'attendre', label: 'Surveiller sans agir', summary: 'Le DAF suit la situation semaine après semaine.', cost: 0, gains: [], losers: ['Directeur financier'], risk: 'Des dettes échues menacent la licence.', later: ['Dans 45 jours : si le découvert dépasse la tolérance, le conseil s’en mêle.'], actions: [{ kind: 'wait' }] },
    ];
    return [{
      kind: 'tresorerie', key: `treso:${club.id}`, deadline: simAddDays(today, 7), owner: 'DAF',
      title: 'La trésorerie ne tiendra pas',
      situation: `Le directeur financier prévoit un découvert de ${formatEuros(cents(-low.end))} fin ${low.label}, au-delà de ce que la banque tolère (${formatEuros(fc.tolerance)}).`,
      stakes: ['finances', 'conseil', 'mercato'],
      actors: compact([
        staffActor(c, 'DAF', 'geler', 'On coupe d’abord ce qui n’est pas engagé.', 65, 'DAF'),
        staffActor(c, 'DS', best ? 'vendre' : 'geler', best ? `${pname(best)} est notre meilleure monnaie d’échange.` : 'Rien à vendre sans affaiblir l’équipe.', 50, 'DS'),
        staffActor(c, 'COACH', 'apport', 'Ne touchez pas à l’équipe en pleine saison.', 60, 'COACH'),
      ]),
      known: [`Trésorerie actuelle : ${formatEuros(fc.start)}`, `Manque prévu : ${formatEuros(short)}`],
      uncertain: ['Primes de coupe et d’Europe non encore acquises', 'Transferts non signés'],
      options, pressure: 70 + Math.min(25, Math.round(short / Math.max(1, fc.tolerance) * 10)),
      data: { short },
      causeTitle: `Prévision du DAF : découvert en ${low.label}`, causeActors: ['Directeur financier'], causeBy: 'initiative',
    }];
  },
  apply(c, d, o, outcome) {
    const notes: EffectNote[] = [];
    const f = c.world.finance[c.clubId]!;
    if (o.id === 'geler') {
      const freed = f.budget.transfers - f.transferSpent;
      f.budget = { ...f.budget, transfers: f.transferSpent };
      notes.push({ system: 'mercato', label: `Recrutement gelé (${formatEuros(cents(Math.max(0, freed)))} retirés)` });
      schedule(c, outcome, 60, { kind: 'check', check: 'tresorerie', ref: 'point' }, 0, 'Point de trésorerie après le gel');
    } else if (o.id === 'vendre') {
      const id = String(o.actions.find((a) => a.kind === 'list')?.playerId ?? '');
      if (id) setTransferListed(c, id, true);
      notes.push(...imageNote(c, 'Un cadre mis en vente pour boucler le budget', { ultras: -3, public: -2 }));
    } else if (o.id === 'apport') {
      const euros = Math.ceil(Number(d.data.short) / 100 / 10_000) * 10_000;
      try {
        const msg = isOwnerMode(c) ? capitalIncrease(c, euros) : requestFunding(c, 'dettes', euros).answer;
        notes.push({ system: 'finances', label: msg });
      } catch (e) {
        notes.push({ system: 'finances', label: `Apport impossible : ${(e as Error).message}` });
      }
    } else {
      schedule(c, outcome, 45, { kind: 'check', check: 'tresorerie', ref: 'attente' }, 0, 'Le conseil regarde la trésorerie');
    }
    return notes;
  },
  check(c, fx) {
    if (fx.target.kind !== 'check') return;
    const f = c.world.finance[c.clubId]!;
    const fc = cashForecast(c, 3);
    const bad = f.cash < -fc.tolerance || fc.months.some((m) => m.end < -fc.tolerance);
    if (bad) softConfidence(c, -2);
    journalRecord(c, { kind: bad ? 'alerte' : 'apaisement', title: bad ? 'La trésorerie reste sous tension' : 'La trésorerie est repassée dans les clous', actors: ['Directeur financier'], causes: [fx.cause], systems: ['finances', 'conseil'], effects: bad ? [{ system: 'conseil', label: 'Confiance du conseil', delta: -2 }] : [], certainty: 'fait', by: 'monde' });
  },
};

/* ------------------------------------------------------------------ */
/* 4. Le cadre mis de côté                                             */
/* ------------------------------------------------------------------ */

const veteran: Detector = {
  kind: 'cadre-en-retrait',
  cooldownDays: 90,
  detect(c) {
    const cast = agentsOf(c).agents;
    const ref = cast.veteran?.refId;
    const p = ref ? c.world.players[ref] : undefined;
    if (!p || p.clubId !== c.clubId || p.injuryDays > 0) return [];
    const r = recentRole(c, p);
    if (r.possible < 270 || r.minutes / r.possible >= 0.3 || p.morale >= 60) return [];
    const today = c.world.currentDate;
    const age = ageAt(p.birthDate, today);
    return [{
      kind: 'cadre-en-retrait', key: `cadre:${p.id}`, deadline: simAddDays(today, 10), owner: 'COACH',
      title: `${pname(p)}, cadre du vestiaire, est sur le banc`,
      situation: `${pname(p)}, ${age} ans, joue ${Math.round((r.minutes / r.possible) * 100)} % des minutes. Son moral baisse (${Math.round(p.morale)}/100) et il pèse sur l’ambiance.`,
      stakes: ['effectif', 'staff'],
      actors: compact([
        staffActor(c, 'COACH', 'statu', 'Je fais jouer les meilleurs du moment. Il doit l’accepter.', 60, 'COACH'),
        staffActor(c, 'DS', 'vendre', 'À son âge, chaque mois lui fait perdre de la valeur.', 55, 'DS'),
      ]),
      known: [`Contrat jusqu’au ${p.contract ? fr(p.contract.end) : '—'}`],
      uncertain: ['Son influence réelle sur le vestiaire'],
      options: [
        { id: 'parler', label: 'Le recevoir et lui confier un rôle de relais', summary: 'Un rendez-vous : il reste sur le banc, mais devient le relais du staff auprès des jeunes.', cost: 0, gains: [pname(p), 'Ambiance'], losers: [], risk: 'Un rôle sans contenu finit par se voir.', later: ['Dans 30 jours : ambiance du vestiaire.'], actions: [{ kind: 'slot' }] },
        { id: 'vendre', label: 'Le placer sur la liste des transferts', summary: 'Il pourra choisir un club où il jouera.', cost: 0, gains: ['Masse salariale (si départ)'], losers: [pname(p), 'Supporters attachés aux anciens'], risk: 'Un ancien mal traité, le vestiaire le voit.', later: [], actions: [{ kind: 'list', playerId: p.id }] },
        { id: 'statu', label: 'Ne rien changer', summary: 'L’entraîneur garde la main.', cost: 0, gains: ['Autorité de l’entraîneur'], losers: [pname(p)], risk: 'L’ambiance peut se dégrader.', later: ['Dans 30 jours : le vestiaire réagit.'], actions: [{ kind: 'wait' }] },
      ],
      pressure: 45 + Math.round((60 - p.morale) / 2), data: { playerId: p.id },
      causeTitle: `${pname(p)} ne joue plus`, causeActors: [pname(p)],
    }];
  },
  apply(c, d, o, outcome) {
    const p = c.world.players[String(d.data.playerId)];
    if (!p || p.clubId !== c.clubId) return [];
    if (o.id === 'parler') {
      react(c, 'veteran', 8, 'Le président lui a confié un rôle de relais');
      schedule(c, outcome, 30, { kind: 'squad-morale' }, 2, `${pname(p)} encadre les jeunes`);
      return [{ system: 'effectif', label: `${pname(p)} : rôle de relais`, delta: 8 }];
    }
    if (o.id === 'vendre') {
      setTransferListed(c, p.id, true);
      react(c, 'veteran', -6, 'Placé sur la liste des transferts');
      return imageNote(c, `${pname(p)} poussé vers la sortie`, { official: -2 });
    }
    react(c, 'veteran', -4, 'Le président laisse faire l’entraîneur');
    schedule(c, outcome, 30, { kind: 'squad-morale' }, -2, `Le malaise de ${pname(p)} gagne le vestiaire`);
    return [{ system: 'effectif', label: 'Ambiance du vestiaire', delta: -2 }];
  },
};

export const DETECTORS: Detector[] = [youth, youthLeaving, reinforcement, treasury, veteran, ...LOT_B_DETECTORS, ...LOT_C_DETECTORS, ...LOT_D_DETECTORS, ...LOT_E_DETECTORS, ...LOT_F_DETECTORS, ambitionDetector, associationDetector, campusDetector, ...LOT5_DETECTORS];

/** Les anciens dilemmes que les dossiers remplacent (même situation, deux mécaniques : doublon retiré). */
export const REPLACED_DILEMMAS = ['jeune', 'tresorerie', 'ultras'] as const;

export type { Cents };
