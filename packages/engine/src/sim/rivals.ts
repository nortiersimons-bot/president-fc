/**
 * Reprise 0.67 · lot 5 : les rivaux agissent.
 *
 * - Débauchage : un club de la division mieux classé ou plus riche approche votre directeur sportif ou votre
 *   entraîneur quand votre club réussit. Dossier : le retenir (revalorisation), refuser sans contrepartie (il le
 *   prend mal ; à la deuxième fois, il prépare son départ : objectif « partir plus haut » du lot 2), ou le laisser
 *   partir (indemnité reçue, poste à pourvoir).
 * - Réaction à vos succès : un rival qui attendait de finir devant vous et se retrouve loin derrière renforce son
 *   budget de recrutement (s'il en a les moyens) et devient acheteur ; ses dirigeants le disent.
 * Les fréquences et montants sont des règles du jeu.
 */
import type { Career } from '../career.ts';
import { myLeagueCompetitionId } from '../career.ts';
import { react } from '../agents.ts';
import { setClubModel, clubModelOf } from '../clubModels.ts';
import { standingsFor } from '../competition/season.ts';
import { record } from '../finance/ledger.ts';
import { aiCashForecast } from '../finance/ownerFunding.ts';
import { isSimulatedClub } from '../finance/setup.ts';
import { cents, formatEuros } from '../money.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL, assignStaff, contractEndFor, releaseStaff } from '../staff/staff.ts';
import type { Club } from '../world/types.ts';
import { startAmbition } from './ambitions.ts';
import { journalRecord, simAddDays, simOf, type DossierOption } from './core.ts';
import type { Detector, Draft } from './detectors.ts';

type Role = 'DS' | 'COACH';

function table(c: Career): { id: string; pos: number }[] {
  return standingsFor(c.season, myLeagueCompetitionId(c)).map((r, i) => ({ id: r.clubId, pos: i + 1 }));
}

/** Un club de la division, mieux armé que vous, qui aurait les moyens d'offrir mieux. */
function poacher(c: Career): Club | null {
  const me = c.world.clubs[c.clubId]!;
  const rows = table(c);
  const myPos = rows.find((r) => r.id === c.clubId)?.pos ?? 99;
  const cands = rows
    .map((r) => c.world.clubs[r.id]!)
    .filter((cl) => cl.id !== c.clubId && isSimulatedClub(c.world, cl) && !cl.reserveOf && cl.reputation >= me.reputation + 3 && (rows.find((r) => r.id === cl.id)!.pos > myPos || clubModelOf(c.world, cl.id).model === 'acheteur'));
  return cands.sort((a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id))[0] ?? null;
}

const poaching: Detector = {
  kind: 'debauchage',
  cooldownDays: 150,
  detect(c) {
    const rows = table(c);
    const played = c.season.fixtures.filter((f) => f.result && (f.homeId === c.clubId || f.awayId === c.clubId)).length;
    if (played < 8) return [];
    const myPos = rows.find((r) => r.id === c.clubId)?.pos ?? 99;
    if (myPos > Math.ceil(rows.length / 3)) return [];
    // Une approche par saison au plus.
    if (simOf(c).rivalApproachSeason === c.season.year) return [];
    const rival = poacher(c);
    if (!rival) return [];
    const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'debauchage', c.clubId, c.world.currentDate));
    if (!rng.chance(0.25)) return [];
    const role: Role = rng.next() < 0.5 ? 'DS' : 'COACH';
    const s = staffOf(c, role);
    if (!s) return [];
    const name = `${s.firstName} ${s.lastName}`;
    const raise = cents(Math.round(s.wageMonthly * 0.2));
    const comp = cents(Math.round(s.wageMonthly * 6));
    const refused = (simOf(c).rivalApproaches ?? {})[s.id] ?? 0;
    const dg = staffOf(c, 'DG');
    const options: DossierOption[] = [
      { id: 'retenir', label: `Le retenir : +20 % (${formatEuros(raise)} par mois)`, summary: 'Il reste, satisfait d’avoir été reconnu.', cost: raise * 12, gains: [name], losers: ['Masse salariale'], risk: 'D’autres cadres peuvent demander la même chose.', later: [], actions: [] },
      { id: 'refuser', label: 'Refuser sans contrepartie', summary: 'Vous bloquez la discussion.', cost: 0, gains: [], losers: [name], risk: refused ? 'C’est la deuxième fois : il risque de chercher ailleurs.' : 'Il le prendra mal.', later: [], actions: [] },
      { id: 'laisser', label: `Le laisser partir (indemnité de ${formatEuros(comp)})`, summary: `${rival.name} paie six mois de salaire. Le poste sera à pourvoir.`, cost: 0, gains: ['Trésorerie', rival.name], losers: ['Continuité du projet'], risk: 'Vous renforcez un concurrent direct.', later: ['Recruter un remplaçant (onglet Staff).'], actions: [] },
    ];
    const draft: Draft = {
      kind: 'debauchage', key: `debauchage:${s.id}`, deadline: simAddDays(c.world.currentDate, 7), owner: 'DG',
      title: `${rival.name} veut votre ${ROLE_LABEL[role].toLowerCase()}`,
      situation: `Vos résultats se remarquent : ${rival.name} a approché ${name} et lui propose davantage. Il attend votre réponse avant de répondre.`,
      stakes: ['staff', 'sport'],
      actors: dg ? [{ who: `${dg.firstName} ${dg.lastName}`, role: ROLE_LABEL.DG, optionId: 'retenir', argument: 'On ne laisse pas partir un cadre en pleine saison. Une revalorisation coûte moins qu’un remplaçant.', confidence: 60 }] : [],
      known: [`Salaire actuel : ${formatEuros(s.wageMonthly)} par mois`, `Approches déjà refusées : ${refused}`],
      uncertain: ['Ce que ferait un remplaçant', 'Si d’autres clubs suivront'],
      options, pressure: 60,
      data: { staffId: s.id, role, rivalId: rival.id, raise, comp },
      causeTitle: `${rival.name} approche ${name}`, causeActors: [rival.name, name], causeBy: 'monde',
    };
    return [draft];
  },
  apply(c, d, o) {
    simOf(c).rivalApproachSeason = c.season.year;
    const s = c.world.staff[String(d.data.staffId)];
    const role = String(d.data.role) as Role;
    const rival = c.world.clubs[String(d.data.rivalId)]!;
    if (!s || s.clubId !== c.clubId) return [{ system: 'staff', label: 'Il n’est plus au club' }];
    const name = `${s.firstName} ${s.lastName}`;
    if (o.id === 'retenir') {
      s.wageMonthly = cents(s.wageMonthly + Number(d.data.raise));
      react(c, role, 8, `${name} a été retenu et revalorisé`);
      return [{ system: 'staff', label: `${name} : revalorisé`, delta: 8 }, { system: 'finances', label: 'Masse salariale', delta: -Number(d.data.raise) * 12 }];
    }
    if (o.id === 'laisser') {
      const comp = Number(d.data.comp);
      record(c.world, c.clubId, { date: c.world.currentDate, category: 'staff-compensation-received', cash: cents(comp), pnl: cents(comp), label: `Indemnité de ${rival.name} pour ${name}` });
      releaseStaff(c.world, c.world.clubs[c.clubId]!, role);
      releaseStaff(c.world, rival, role);
      assignStaff(c.world, rival, s, cents(Math.round(s.wageMonthly * 1.2)), contractEndFor(c.season.year, 3));
      return [{ system: 'staff', label: `${name} part chez ${rival.name}` }, { system: 'finances', label: 'Indemnité', delta: comp }];
    }
    const st = simOf(c);
    const n = ((st.rivalApproaches ??= {})[s.id] = (st.rivalApproaches[s.id] ?? 0) + 1);
    react(c, role, -12, `${name} n’a pas pu discuter avec ${rival.name}`);
    if (n >= 2) {
      const last = st.journal.at(-1)?.id ?? 0;
      startAmbition(c, { personId: s.id, personKind: 'staff', name, role: ROLE_LABEL[role], goal: 'partir-plus-haut', data: { rivalId: rival.id }, lastJournal: last });
      return [{ system: 'staff', label: `${name} : relation`, delta: -12 }, { system: 'staff', label: `${name} prépare son départ` }];
    }
    return [{ system: 'staff', label: `${name} : relation`, delta: -12 }];
  },
};

/** Chaque mois : un rival distancé alors qu'il attendait de finir devant vous réagit (une fois par saison). */
export function rivalsDaily(c: Career): void {
  if (!c.world.currentDate.endsWith('-15')) return;
  const st = simOf(c);
  const year = c.season.year;
  const rows = table(c);
  const played = c.season.fixtures.filter((f) => f.result && (f.homeId === c.clubId || f.awayId === c.clubId)).length;
  if (played < 10) return;
  const me = c.world.clubs[c.clubId]!;
  const myPos = rows.find((r) => r.id === c.clubId)?.pos ?? 99;
  for (const r of rows) {
    const cl = c.world.clubs[r.id]!;
    if (cl.id === c.clubId || !isSimulatedClub(c.world, cl) || cl.reserveOf) continue;
    if ((st.rivalReactions ?? {})[cl.id] === year) continue;
    if (cl.reputation < me.reputation || r.pos < myPos + 4) continue;
    const f = c.world.finance[cl.id]!;
    if (aiCashForecast(c.world, cl.id) < f.budget.transfers * 0.15) continue;
    const add = cents(Math.round(Math.max(f.budget.transfers * 0.15, 50_000_000)));
    f.budget.transfers = cents(f.budget.transfers + add);
    setClubModel(c.world, cl.id, 'acheteur', `réaction aux succès de ${me.name}`);
    (st.rivalReactions ??= {})[cl.id] = year;
    journalRecord(c, {
      kind: 'rival-reaction', title: `${cl.name}, distancé par ${me.shortName ?? me.name}, débloque ${formatEuros(add)} pour recruter`,
      detail: `Ses dirigeants ne supportent pas de vous voir ${r.pos - myPos} places devant. Ils chercheront des renforts au prochain mercato, peut-être chez vous.`,
      actors: [cl.name], causes: [], systems: ['monde', 'mercato'], effects: [{ system: 'mercato', label: `${cl.name} : budget de recrutement`, delta: add }], certainty: 'fait', major: true, by: 'monde',
    });
    break;
  }
}

export const LOT5_DETECTORS: Detector[] = [poaching];
