/**
 * Reconstruction · Lot F : communauté et institutions.
 *
 * Une même crise ne touche pas tout le monde de la même façon. Les groupes ultras, les clubs de supporters officiels,
 * les abonnés, les sponsors, les médias, la commune et la zone de police réagissent chacun selon ce qu'ils attendent.
 *
 * - Colère des tribunes contre la direction (cas réels : contestations de propriétaires et de dirigeants en Belgique,
 *   2024-2026). Elle naît de l'humeur des ultras et de ses causes connues (résultats, ventes, prix).
 * - Incidents au stade quand les ultras sont à bout, sanctionnés selon l'ordre de grandeur des décisions réelles du
 *   comité disciplinaire : engins pyrotechniques sans arrêt du jeu, environ 3 500 € ; match arrêté, environ
 *   10 000 € et des déplacements sans supporters, dont une partie avec sursis. Décision environ deux semaines après.
 *   Les cas réels calibrent les montants ; ils ne sont pas affichés.
 * Les probabilités d'incident sont des règles du jeu.
 */
import type { Career } from '../career.ts';
import { react } from '../agents.ts';
import { softConfidence } from '../board.ts';
import { applyImage, type ImageGauge, type SupporterGroup } from '../finance/image.ts';
import { record } from '../finance/ledger.ts';
import { imageOf } from '../imagePresident.ts';
import { associationIncidentFactor } from './association.ts';
import { cents, formatEuros } from '../money.ts';
import { isOwnerMode } from '../owner.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL, type StaffRole } from '../staff/staff.ts';
import { changeActor, type ActorId } from '../territory.ts';
import { u } from '../world/context.ts';
import { leagueSituation } from '../competition/season.ts';
import { journalRecord, schedule, simAddDays, simOf, type DossierActor, type EffectNote } from './core.ts';
import type { Detector, Draft } from './detectors.ts';

/** Amendes (euros, avant conversion de devise) calées sur les décisions réelles du comité disciplinaire belge. */
export const INCIDENT_FINES = { pyro: 3_500, arret: 10_000 } as const;
export const DISCIPLINE_DELAY = 14;

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

function actor(c: Career, role: StaffRole, optionId: string, argument: string, confidence: number): DossierActor | null {
  const s = staffOf(c, role);
  if (!s) return null;
  const agent = role === 'DS' || role === 'DAF' || role === 'COACH' ? role : undefined;
  return { who: `${s.firstName} ${s.lastName}`, role: ROLE_LABEL[role], optionId, argument, confidence: Math.round(clamp(confidence)), ...(agent ? { agent } : {}) };
}

type Reaction = Partial<Record<ImageGauge | SupporterGroup, number>> & { police?: number; commune?: number; riverains?: number };

/** Applique une réaction différenciée : chaque groupe bouge à sa façon, et chacun est noté au journal. */
function reactAll(c: Career, label: string, r: Reaction): EffectNote[] {
  const { police, commune, riverains, ...img } = r;
  applyImage(imageOf(c), c.world.currentDate, label, img);
  const notes: EffectNote[] = Object.entries(img).map(([k, v]) => ({ system: (['ultras', 'official', 'subscribers'].includes(k) ? 'supporters' : 'image') as EffectNote['system'], label: `${GROUP_NAME[k] ?? k}`, delta: v }));
  const local: [ActorId, number | undefined][] = [['police', police], ['commune', commune], ['riverains', riverains]];
  for (const [id, d] of local) if (d) { changeActor(c, id, d, label); notes.push({ system: 'ville', label: GROUP_NAME[id] ?? id, delta: d }); }
  return notes;
}

const GROUP_NAME: Record<string, string> = {
  ultras: 'Groupes ultras', official: 'Clubs de supporters officiels', subscribers: 'Abonnés', public: 'Public', sponsors: 'Sponsors', media: 'Médias',
  police: 'Zone de police', commune: 'Commune', riverains: 'Riverains',
};

/** Ce qui a fâché les tribunes récemment (événements d'image négatifs pour les ultras). */
function grievances(c: Career): string[] {
  const since = simAddDays(c.world.currentDate, -60);
  return imageOf(c).events.filter((e) => e.date >= since && (e.changes.ultras ?? 0) < 0).map((e) => e.reason).slice(0, 3);
}

/* ------------------------------------------------------------------ */
/* Colère des tribunes contre la direction                             */
/* ------------------------------------------------------------------ */

const anger: Detector = {
  kind: 'colere-tribunes',
  cooldownDays: 90,
  detect(c) {
    const img = imageOf(c);
    if (img.groups.ultras >= 38) return [];
    const sit = leagueSituation(c.world, c.season).get(c.clubId);
    const why = grievances(c);
    const under = sit && sit.played >= 6 ? sit.position - sit.expected : 0;
    if (under < 3 && why.length === 0) return [];
    const today = c.world.currentDate;
    const owner = isOwnerMode(c);
    const target = owner ? 'le propriétaire' : 'la direction';
    const gesture = cents(Math.round(u(40_000) * 100));
    const causes = [...(under >= 3 ? [`${sit!.position}e alors que le club visait la ${sit!.expected}e place`] : []), ...why];
    const draft: Draft = {
      kind: 'colere-tribunes', key: `colere:${c.clubId}`, deadline: simAddDays(today, 7), owner: staffOf(c, 'COM') ? 'COM' : 'DG',
      title: `Les tribunes se retournent contre ${target}`,
      situation: `Banderoles hostiles au dernier match à domicile et appel à arriver en retard au prochain. Les groupes ultras visent ${target} ; les clubs de supporters officiels demandent un rendez-vous ; les abonnés hésitent à se réabonner.`,
      stakes: ['supporters', 'image', 'ville'],
      actors: [
        actor(c, 'COM', 'dialogue', 'Recevez-les avant que ça déborde : une rencontre se raconte mieux qu’un communiqué.', 65),
        actor(c, 'DG', 'fermete', 'On ne négocie pas sous la menace. Les sponsors regardent.', 55),
        actor(c, 'DAF', 'silence', 'Un geste commercial coûte, et ne change pas les résultats.', 45),
        actor(c, 'COACH', 'dialogue', 'L’équipe a besoin du stade derrière elle.', 50),
      ].filter((x): x is DossierActor => x !== null),
      known: [`Humeur : ultras ${Math.round(img.groups.ultras)}, clubs officiels ${Math.round(img.groups.official)}, abonnés ${Math.round(img.groups.subscribers)} (sur 100)`, ...causes.map((x) => `Grief : ${x}`)],
      uncertain: ['Ce que feront les groupes au prochain match', 'La réaction de la zone de police si l’ambiance dégénère'],
      options: [
        { id: 'dialogue', label: 'Recevoir les supporters', summary: 'Vous recevez les clubs officiels et les représentants des groupes, et vous expliquez vos choix.', cost: 0,
          gains: ['Clubs de supporters officiels', 'Abonnés', 'Ultras (un peu)'], losers: [], risk: 'Si rien ne suit, la rencontre se retourne contre vous.', later: ['Dans 45 jours : humeur des tribunes.'], actions: [{ kind: 'slot' }] },
        { id: 'geste', label: 'Un geste pour le prochain match', summary: `Places à prix réduit et déplacement offert au prochain match : environ ${formatEuros(gesture)}.`, cost: gesture,
          gains: ['Abonnés', 'Clubs de supporters officiels'], losers: ['Trésorerie'], risk: 'Les ultras y voient de la communication, pas une réponse.', later: [], actions: [{ kind: 'gesture', amount: gesture }] },
        { id: 'fermete', label: 'Condamner publiquement les débordements', summary: 'Communiqué ferme, appel aux interdictions de stade en cas d’incident, soutien affiché aux stewards et à la police.', cost: 0,
          gains: ['Sponsors', 'Médias', 'Zone de police', 'Commune'], losers: ['Ultras'], risk: 'Les groupes peuvent durcir le ton au stade.', later: ['Risque d’incident accru aux prochains matchs à domicile.'], actions: [{ kind: 'firm' }] },
        { id: 'silence', label: 'Laisser passer', summary: 'Pas de réaction : la colère retombera avec les résultats.', cost: 0,
          gains: [], losers: ['Clubs de supporters officiels', 'Abonnés'], risk: 'Le silence est lu comme du mépris.', later: ['Dans 30 jours : humeur des tribunes.'], actions: [{ kind: 'wait' }] },
      ],
      pressure: 65 + Math.round((38 - img.groups.ultras) * 1.5), data: {},
      causeTitle: causes.length ? `Griefs des tribunes : ${causes.join(' ; ')}` : 'Humeur des tribunes au plus bas', causeActors: ['Groupes ultras'], causeBy: 'initiative',
    };
    return [draft];
  },
  apply(c, d, o, outcome) {
    const s = simOf(c);
    let notes: EffectNote[] = [];
    switch (o.id) {
      case 'dialogue':
        notes = reactAll(c, 'Le président reçoit les supporters', { official: 6, subscribers: 3, ultras: 3, media: 1 });
        schedule(c, outcome, 45, { kind: 'check', check: 'colere-tribunes', ref: 'dialogue' }, 0, 'Humeur des tribunes après la rencontre');
        break;
      case 'geste': {
        const amount = Number(o.actions.find((a) => a.kind === 'gesture')?.amount ?? 0);
        record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-amount), pnl: cents(-amount), label: 'Geste aux supporters (places à prix réduit, déplacement offert)' });
        notes = reactAll(c, 'Geste du club envers ses supporters', { subscribers: 5, official: 4, ultras: 1, public: 2 });
        notes.push({ system: 'finances', label: 'Coût du geste', delta: -amount });
        break;
      }
      case 'fermete':
        notes = reactAll(c, 'Le président condamne les débordements', { ultras: -8, official: -1, sponsors: 3, media: 2, police: 6, commune: 3 });
        s.incidentRisk = { until: simAddDays(c.world.currentDate, 60), factor: 1.6, cause: outcome };
        break;
      default:
        notes = reactAll(c, 'Silence de la direction face aux tribunes', { official: -3, subscribers: -2, ultras: -2 });
        s.incidentRisk = { until: simAddDays(c.world.currentDate, 45), factor: 1.3, cause: outcome };
        schedule(c, outcome, 30, { kind: 'check', check: 'colere-tribunes', ref: 'silence' }, 0, 'Humeur des tribunes');
    }
    return notes;
  },
  check(c, fx) {
    const g = imageOf(c).groups;
    const calm = g.ultras >= 40;
    journalRecord(c, {
      kind: calm ? 'tribunes-apaisees' : 'tribunes-fachees', title: calm ? 'Les tribunes se sont apaisées' : 'La colère des tribunes ne retombe pas',
      detail: `Ultras ${Math.round(g.ultras)}, clubs officiels ${Math.round(g.official)}, abonnés ${Math.round(g.subscribers)}.`,
      actors: ['Supporters'], causes: [fx.cause], systems: ['supporters'], effects: [], certainty: 'fait', major: !calm, by: 'monde',
    });
    if (!calm && !isOwnerMode(c)) softConfidence(c, -2);
  },
};

/* ------------------------------------------------------------------ */
/* Incidents au stade                                                  */
/* ------------------------------------------------------------------ */

/** Après un match à domicile : incident possible si les ultras sont à bout. Sanction environ deux semaines plus tard. */
function matchdayIncidents(c: Career): void {
  const s = simOf(c);
  const today = c.world.currentDate;
  // Sanctions arrivées à échéance.
  for (const p of (s.pendingFines ?? []).filter((x) => x.due <= today)) {
    record(c.world, c.clubId, { date: today, category: 'operations', cash: cents(-p.amount), pnl: cents(-p.amount), label: p.label });
    const id = journalRecord(c, {
      kind: 'sanction', title: `Comité disciplinaire : ${p.label.toLowerCase()} (${formatEuros(cents(p.amount))})`, detail: p.detail,
      actors: ['Comité disciplinaire'], causes: [p.cause], systems: ['supporters', 'finances', 'ville'], effects: [{ system: 'finances', label: 'Amende', delta: -p.amount }], certainty: 'fait', major: true, by: 'monde',
    });
    s.pendingFollowUps = [...(s.pendingFollowUps ?? []), { kind: 'incident-stade', ref: p.kind, cause: id }];
  }
  s.pendingFines = (s.pendingFines ?? []).filter((x) => x.due > today);
  const home = c.season.fixtures.find((f) => f.date === today && f.homeId === c.clubId && f.result && !f.neutral);
  if (!home) return;
  const g = imageOf(c).groups;
  if (g.ultras >= 32) return;
  const risk = s.incidentRisk && s.incidentRisk.until >= today ? s.incidentRisk : undefined;
  const p = Math.min(0.6, (32 - g.ultras) / 32 * 0.45 * (risk?.factor ?? 1) * associationIncidentFactor(c));
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'incident', c.clubId, today));
  if (!rng.chance(p)) return;
  const stopped = rng.chance(0.3);
  const kind = stopped ? 'arret' : 'pyro';
  const euros = INCIDENT_FINES[kind];
  const amount = Math.round(u(euros) * 100);
  const opp = c.world.clubs[home.awayId]?.name ?? 'l’adversaire';
  const id = journalRecord(c, {
    kind: 'incident', title: stopped ? `Match arrêté contre ${opp} : engins pyrotechniques sur la pelouse` : `Engins pyrotechniques en tribune contre ${opp}`,
    detail: 'Le délégué du match l’a noté dans son rapport. Le comité disciplinaire tranchera dans une quinzaine de jours.',
    actors: ['Groupes ultras'], causes: risk ? [risk.cause] : [], systems: ['supporters', 'ville', 'image'], effects: [], certainty: 'fait', major: true, by: 'initiative',
  });
  reactAll(c, stopped ? 'Match arrêté à cause des tribunes' : 'Engins pyrotechniques en tribune', stopped
    ? { sponsors: -4, media: -4, subscribers: -2, police: -8, commune: -5, riverains: -3 }
    : { sponsors: -1, media: -2, police: -3, commune: -1 });
  (s.pendingFines ??= []).push({
    due: simAddDays(today, DISCIPLINE_DELAY), amount, kind, cause: id,
    label: stopped ? 'Amende pour match arrêté' : 'Amende pour engins pyrotechniques',
    detail: stopped ? 'Le club devra aussi jouer des déplacements sans ses supporters, dont une partie avec sursis.' : 'Première sanction : amende seule.',
  });
}

const incidentFollowUp: Detector = {
  kind: 'incident-stade',
  cooldownDays: 30,
  detect(c) {
    const s = simOf(c);
    const out: Draft[] = [];
    for (const fu of (s.pendingFollowUps ?? []).filter((x) => x.kind === 'incident-stade')) {
      s.pendingFollowUps = (s.pendingFollowUps ?? []).filter((x) => x !== fu);
      const stopped = fu.ref === 'arret';
      out.push({
        kind: 'incident-stade', key: `incident:${c.clubId}`, deadline: simAddDays(c.world.currentDate, 5), owner: staffOf(c, 'COM') ? 'COM' : 'DG',
        title: stopped ? 'Après le match arrêté : quelle réponse du club ?' : 'Après les engins pyrotechniques : quelle réponse du club ?',
        situation: `La sanction est tombée. La zone de police demande des mesures, la commune s’inquiète pour les prochains matchs, les groupes ultras attendent de voir si le club les lâche.`,
        stakes: ['supporters', 'ville', 'image'],
        actors: [
          actor(c, 'DG', 'interdictions', 'Identifions les auteurs et appliquons les interdictions de stade. C’est ce que la loi prévoit.', 65),
          actor(c, 'COM', 'mediation', 'Travaillons avec les groupes : ils peuvent s’autoréguler si on les respecte.', 55),
          actor(c, 'DAF', 'appel', 'Faisons appel : l’amende est lourde pour nos comptes.', 40),
        ].filter((x): x is DossierActor => x !== null),
        known: ['Sanction prononcée par le comité disciplinaire', 'Rapport du délégué du match'],
        uncertain: ['L’identification réelle des auteurs', 'L’issue d’un appel'],
        options: [
          { id: 'interdictions', label: 'Identifier les auteurs et les interdire de stade', summary: 'Images des caméras transmises à la police, abonnements bloqués.', cost: 0,
            gains: ['Zone de police', 'Commune', 'Sponsors'], losers: ['Ultras'], risk: 'Les groupes peuvent boycotter ou durcir le ton.', later: [], actions: [{ kind: 'bans' }] },
          { id: 'mediation', label: 'Médiation avec les groupes', summary: 'Le responsable supporters (SLO) réunit les groupes pour fixer des règles communes.', cost: 0,
            gains: ['Ultras', 'Clubs de supporters officiels'], losers: ['Zone de police (méfiante)'], risk: 'Un nouvel incident vous serait reproché.', later: [], actions: [{ kind: 'mediation' }] },
          { id: 'appel', label: 'Faire appel de la sanction', summary: 'Le club conteste devant l’instance d’appel. Frais de procédure ; chance raisonnable de réduction.', cost: Math.round(u(2_000) * 100),
            gains: ['Ultras (le club les défend)'], losers: ['Médias', 'Commune'], risk: 'Un appel perdu se paie en image.', later: [], actions: [{ kind: 'appeal' }] },
        ],
        pressure: stopped ? 80 : 60, data: { stopped }, causeTitle: '', causeId: fu.cause,
      });
    }
    return out;
  },
  apply(c, d, o) {
    if (o.id === 'interdictions') return reactAll(c, 'Interdictions de stade après l’incident', { ultras: -6, police: 6, commune: 4, riverains: 2, sponsors: 2 });
    if (o.id === 'mediation') return reactAll(c, 'Médiation avec les groupes de supporters', { ultras: 5, official: 2, police: -2 });
    const cost = Math.round(u(2_000) * 100);
    record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-cost), pnl: cents(-cost), label: 'Frais d’appel devant l’instance disciplinaire' });
    const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'appel-incident', c.world.currentDate));
    const won = rng.chance(0.4);
    const notes = reactAll(c, won ? 'Appel gagné : sanction réduite' : 'Appel perdu', won ? { ultras: 4 } : { ultras: 2, media: -2, commune: -2 });
    if (won) {
      const refund = Math.round(u(Boolean(d.data.stopped) ? INCIDENT_FINES.arret : INCIDENT_FINES.pyro) * 100 * 0.5);
      record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(refund), pnl: cents(refund), label: 'Réduction de l’amende en appel' });
      notes.push({ system: 'finances', label: 'Amende réduite de moitié', delta: refund });
    }
    react(c, 'DAF', won ? 2 : -1, won ? 'Appel gagné' : 'Appel perdu');
    return notes;
  },
};

export function communityDaily(c: Career): void {
  matchdayIncidents(c);
}

export const LOT_F_DETECTORS: Detector[] = [anger, incidentFollowUp];
