/**
 * Réseau d'acteurs locaux et projets territoriaux. Le président ne gère pas seulement un vestiaire :
 * la commune, les riverains, les commerçants, la zone de police, le club amateur voisin, les écoles
 * et le média local ont chacun leurs attentes, un interlocuteur avec son tempérament, et se souviennent
 * de la façon dont on les a traités.
 *
 * Les relations bougent sur des actes observables : rendez-vous reçus ou refusés, jours de match (foule,
 * stationnement, retombées), projets lancés, retardés, livrés ou laissés sans entretien.
 *
 * Les projets demandent des relations suffisantes, mobilisent leurs partenaires (un acteur ne porte qu'un
 * dossier à la fois), coûtent au club, prennent du temps, puis coûtent un entretien annuel. Sans entretien,
 * leur état se dégrade et leurs effets s'érodent. Calibrage du terrain synthétique sur les prix plafonds
 * Infrasports 2025 (gazon synthétique remplissage liège 68 €/m² HTVA, terrain de 60 × 100 m) et sur le taux
 * de subside wallon de 50 % à 70 % (60 % retenu), dossier porté par la commune. Les autres montants et tous
 * les coûts d'entretien sont des estimations prudentes du jeu. Les interlocuteurs sont des personnages fictifs.
 */
import { cents, formatEuros } from './money.ts';
import { record } from './finance/ledger.ts';
import { applyImage, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { postMessage } from './inbox.ts';
import { Rng, deriveSeed } from './rng.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export type ActorId = 'commune' | 'riverains' | 'commercants' | 'police' | 'amateur' | 'ecole' | 'media';

export const ACTORS: Record<ActorId, { label: string; wants: string; role: string; influence: 1 | 2 | 3 }> = {
  commune: { label: 'La commune', role: 'Bourgmestre', influence: 3, wants: 'de la visibilité pour la ville, sans dépense publique qui dérape' },
  riverains: { label: 'Les riverains', role: 'Président du comité de quartier', influence: 2, wants: 'moins de voitures, de bruit et de déchets les jours de match' },
  commercants: { label: 'Les commerçants du quartier', role: 'Présidente de l’association des commerçants', influence: 1, wants: 'des supporters qui consomment chez eux, pas seulement au stade' },
  police: { label: 'La zone de police', role: 'Chef de corps', influence: 3, wants: 'des matchs calmes et un plan de mobilité réaliste' },
  amateur: { label: 'Le club amateur voisin', role: 'Président du club', influence: 1, wants: 'des terrains, des entraîneurs formés et un pont vers le club pro' },
  ecole: { label: 'Les écoles', role: 'Directrice d’école', influence: 1, wants: 'des animations sportives et des places pour les élèves' },
  media: { label: 'Le média local', role: 'Journaliste de la rédaction locale', influence: 2, wants: 'de l’accès, des histoires de quartier et un président qui répond' },
};

export type Temperament = 'conciliant' | 'exigeant' | 'méfiant' | 'pragmatique';
/** Le tempérament change la façon dont un geste est reçu : multiplicateurs des hausses et des baisses. */
export const TEMPERAMENT: Record<Temperament, { up: number; down: number; text: string }> = {
  conciliant: { up: 1.2, down: 0.7, text: 'pardonne vite, s’enthousiasme facilement' },
  exigeant: { up: 0.7, down: 1.2, text: 'juge sur les actes, ne se contente pas de promesses' },
  méfiant: { up: 0.8, down: 1.3, text: 'se souvient surtout des faux pas' },
  pragmatique: { up: 1, down: 1, text: 'regarde ce que le club apporte concrètement' },
};

export interface Contact { name: string; temperament: Temperament; since: IsoDate }

export interface ActorMemory { date: IsoDate; text: string; delta: number }

export interface ProjectRun {
  id: ProjectId;
  startedOn: IsoDate;
  doneOn: IsoDate;
  /** Retard déjà subi (jours). */
  delayed: number;
  status: 'running' | 'done';
  /** État de l'installation ou du programme (0 à 100) ; ses effets s'y proportionnent. */
  condition?: number;
  /** Entretien payé chaque mois (true par défaut). */
  maintained?: boolean;
}

export interface TerritoryState {
  relations: Record<ActorId, number>;
  memory: Record<ActorId, ActorMemory[]>;
  projects: ProjectRun[];
  contacts?: Record<ActorId, Contact>;
}

export type ProjectId = 'mobilite' | 'ecoles' | 'synthetique' | 'espace' | 'inclusion' | 'commerces';

export interface ProjectDef {
  id: ProjectId;
  label: string;
  pitch: string;
  /** Coût total en euros. */
  total: number;
  /** Part prise par un tiers (subside, commune), 0 à 1. */
  thirdShare: number;
  thirdLabel?: string;
  /** Entretien ou fonctionnement annuel à charge du club, en euros. */
  upkeep: number;
  days: number;
  needs: Partial<Record<ActorId, number>>;
  /** Acteur qui peut freiner le chantier s'il est fâché. */
  opposedBy?: ActorId;
  /** Réaction immédiate au lancement (intérêts contradictoires). */
  onStart?: Partial<Record<ActorId, number>>;
  effects: {
    actors: Partial<Record<ActorId, number>>;
    image?: ImageEvent['changes'];
    attendance?: number;
    extras?: number;
    academy?: number;
  };
  effectText: string;
}

export const PROJECTS: ProjectDef[] = [
  {
    id: 'mobilite', label: 'Navettes et parking-relais les jours de match', pitch: 'Des bus depuis la gare et un parking en périphérie, avec la commune et la police.',
    total: 60_000, thirdShare: 0.3, thirdLabel: 'commune', upkeep: 20_000, days: 45, needs: { commune: 45, police: 40 },
    onStart: { commercants: -2 },
    effects: { actors: { riverains: 10, police: 6, commune: 4 }, attendance: 0.02 }, effectText: 'Affluence +2 %, riverains et police rassurés ; les jours de match pleins ne fâchent plus le quartier.',
  },
  {
    id: 'ecoles', label: 'Programme écoles', pitch: 'Animations dans les écoles et places offertes aux élèves pour un match par mois.',
    total: 25_000, thirdShare: 0, upkeep: 10_000, days: 30, needs: { ecole: 35 },
    effects: { actors: { ecole: 12, commune: 3 }, image: { subscribers: 2, public: 1 }, academy: 0.5 }, effectText: 'Formation un peu meilleure, futurs abonnés, écoles conquises.',
  },
  {
    id: 'synthetique', label: 'Terrain synthétique partagé avec le club amateur', pitch: 'Un terrain de 60 × 100 m pour vos jeunes et le club voisin. La commune porte le dossier de subside.',
    total: 408_000, thirdShare: 0.6, thirdLabel: 'subside régional via la commune', upkeep: 10_000, days: 300, needs: { commune: 55, amateur: 45 }, opposedBy: 'riverains',
    onStart: { riverains: -3 },
    effects: { actors: { amateur: 18, commune: 6, ecole: 4 }, academy: 1.5 }, effectText: 'Formation nettement meilleure, club amateur allié.',
  },
  {
    id: 'espace', label: 'Espace supporters au stade', pitch: 'Un local ouvert avant et après les matchs, géré avec les clubs de supporters.',
    total: 120_000, thirdShare: 0, upkeep: 15_000, days: 120, needs: { police: 45 }, opposedBy: 'riverains',
    onStart: { commercants: -3 },
    effects: { actors: { commercants: -3 }, image: { official: 4, ultras: 3 }, extras: 0.05 }, effectText: 'Buvettes +5 %, supporters satisfaits ; les cafés du quartier perdent des clients.',
  },
  {
    id: 'inclusion', label: 'Programme foot et inclusion', pitch: 'Football adapté et séances dans les quartiers, avec le CPAS et les associations.',
    total: 30_000, thirdShare: 0.2, thirdLabel: 'commune', upkeep: 20_000, days: 60, needs: { commune: 40 },
    effects: { actors: { commune: 8, media: 6 }, image: { media: 2, sponsors: 1 } }, effectText: 'Image plus forte auprès des médias et des sponsors.',
  },
  {
    id: 'commerces', label: 'Carte supporters chez les commerçants', pitch: 'Réductions chez les commerçants du quartier sur présentation du billet ou de l’abonnement.',
    total: 15_000, thirdShare: 0, upkeep: 3_000, days: 30, needs: { commercants: 45 },
    effects: { actors: { commercants: 12, riverains: 2 }, extras: 0.02, image: { subscribers: 1 } }, effectText: 'Buvettes et boutique +2 %, quartier plus accueillant.',
  },
];

/** Perte d'état par mois sans entretien, et récupération par mois quand l'entretien reprend. */
export const DECAY_PER_MONTH = 8;
export const RECOVERY_PER_MONTH = 4;

const IDS = Object.keys(ACTORS) as ActorId[];
const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

const FIRST = ['Marc', 'Sophie', 'Luc', 'Nathalie', 'Pierre', 'Isabelle', 'Jan', 'Els', 'Karim', 'Fatima', 'Thomas', 'Julie', 'Bart', 'An', 'Didier', 'Sarah', 'Koen', 'Mélanie', 'Youssef', 'Véronique'];
const LAST = ['Dubois', 'Lambert', 'Peeters', 'Janssens', 'Maes', 'Claes', 'Renard', 'Lejeune', 'Wouters', 'Mertens', 'Leclercq', 'Goossens', 'Hermans', 'Lemaire', 'Dupont', 'Willems', 'Collard', 'Simons', 'Michiels', 'Bosmans'];
const TEMPS: Temperament[] = ['conciliant', 'exigeant', 'méfiant', 'pragmatique'];

function newContact(c: Career, id: ActorId, salt: string): Contact {
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'contact', `${c.clubId}-${id}-${salt}`));
  return { name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, temperament: rng.pick(TEMPS), since: c.world.currentDate };
}

export function territoryOf(c: Career): TerritoryState {
  c.territory ??= {
    relations: Object.fromEntries(IDS.map((k) => [k, 50])) as Record<ActorId, number>,
    memory: Object.fromEntries(IDS.map((k) => [k, []])) as unknown as Record<ActorId, ActorMemory[]>,
    projects: [],
  };
  const t = c.territory;
  t.contacts ??= Object.fromEntries(IDS.map((k) => [k, newContact(c, k, 'initial')])) as Record<ActorId, Contact>;
  // Parties 0.34-0.37 : un projet livré avait ajouté son bonus de formation une fois pour toutes. On le retire
  // pour le recalculer selon l'état de l'installation (évite de le compter deux fois).
  for (const r of t.projects) {
    if (r.condition !== undefined) continue;
    r.condition = r.status === 'done' ? 100 : 0;
    r.maintained = true;
    const p = PROJECTS.find((x) => x.id === r.id);
    if (r.status === 'done' && p?.effects.academy) {
      const club = c.world.clubs[c.clubId]!;
      const aid = club.reserveOf ?? club.id;
      if (c.world.academyBonus?.[aid]) c.world.academyBonus[aid] = Math.max(0, c.world.academyBonus[aid]! - p.effects.academy);
    }
  }
  return t;
}

/** Variation amortie et filtrée par le tempérament de l'interlocuteur. */
export function changeActor(c: Career, id: ActorId, delta: number, text: string): void {
  if (!delta) return;
  const t = territoryOf(c);
  const temp = TEMPERAMENT[t.contacts![id].temperament];
  const d = delta * (delta > 0 ? temp.up : temp.down);
  const v = t.relations[id];
  const room = d > 0 ? (100 - v) / 50 : v / 50;
  const eff = d * Math.max(0.1, Math.min(1, room));
  t.relations[id] = Math.max(0, Math.min(100, Math.round((v + eff) * 10) / 10));
  const mem = t.memory[id];
  mem.unshift({ date: c.world.currentDate, text, delta: Math.round(eff * 10) / 10 });
  if (mem.length > 8) mem.length = 8;
}

/** Ce que l'acteur retient : rancune après un vrai refus récent (moins de 90 jours), pas pour un simple oubli. */
export function grudge(c: Career, id: ActorId): ActorMemory | undefined {
  const d = c.world.currentDate;
  return territoryOf(c).memory[id].find((m) => m.delta <= -3 && addDays(m.date, 90) >= d);
}

/** Effet d'une réponse de l'agenda sur le réseau local. */
const REQUEST_ACTORS: Partial<Record<string, ActorId[]>> = { bourgmestre: ['commune'], pme: ['commercants'], formation: ['ecole'], riverains: ['riverains'], amateur: ['amateur'], police: ['police'], presse: ['media'] };
export function territoryFromRequest(c: Career, kind: string, accepted: boolean, factor: number, title: string): void {
  for (const id of REQUEST_ACTORS[kind] ?? []) changeActor(c, id, (accepted ? 4 : -5) * factor, `${accepted ? 'Reçu' : 'Pas reçu'} : ${title.toLowerCase()}`);
}

export interface ProjectView extends ProjectDef {
  clubCost: number;
  thirdCost: number;
  run?: ProjectRun | undefined;
  blockers: string[];
  delayRisk: number;
}

/** Acteurs déjà mobilisés par un chantier en cours : ils ne portent pas un second dossier en même temps. */
function busyActors(t: TerritoryState): Map<ActorId, ProjectDef> {
  const out = new Map<ActorId, ProjectDef>();
  for (const r of t.projects) {
    if (r.status !== 'running') continue;
    const p = PROJECTS.find((x) => x.id === r.id)!;
    for (const k of Object.keys(p.needs) as ActorId[]) out.set(k, p);
  }
  return out;
}

export function territoryProjects(c: Career): ProjectView[] {
  const t = territoryOf(c);
  const busy = busyActors(t);
  return PROJECTS.map((p) => {
    const run = t.projects.find((r) => r.id === p.id);
    const blockers = Object.entries(p.needs).filter(([k, min]) => t.relations[k as ActorId] < min!).map(([k, min]) => `${ACTORS[k as ActorId].label} : relation ${Math.round(t.relations[k as ActorId])}/${min} requise`);
    if (!run) for (const k of Object.keys(p.needs) as ActorId[]) {
      const other = busy.get(k);
      if (other) blockers.push(`${ACTORS[k].label} porte déjà un dossier (${other.label.toLowerCase()})`);
    }
    const opp = p.opposedBy ? t.relations[p.opposedBy] : 100;
    const delayRisk = opp < 40 ? Math.round((40 - opp) * 1.5 + 20) : 0;
    const thirdCost = Math.round(p.total * p.thirdShare);
    return { ...p, clubCost: p.total - thirdCost, thirdCost, run, blockers, delayRisk };
  });
}

export function startProject(c: Career, id: ProjectId): string {
  const p = territoryProjects(c).find((x) => x.id === id);
  if (!p) throw new Error('Projet inconnu');
  if (p.run) throw new Error('Projet déjà lancé');
  if (p.blockers.length) throw new Error(`Pas encore possible. ${p.blockers.join(' ; ')}.`);
  const f = c.world.finance[c.clubId]!;
  if (f.cash / 100 < p.clubCost) throw new Error(`Trésorerie insuffisante : il faut ${eur(p.clubCost)}.`);
  const d = c.world.currentDate;
  const asset = p.id === 'synthetique' || p.id === 'espace';
  record(c.world, c.clubId, { date: d, category: asset ? 'investment' : 'operations', cash: cents(-p.clubCost * 100), pnl: cents(asset ? 0 : -p.clubCost * 100), label: `Projet local : ${p.label}` });
  territoryOf(c).projects.push({ id, startedOn: d, doneOn: addDays(d, p.days), delayed: 0, status: 'running', condition: 0, maintained: true });
  for (const k of Object.keys(p.needs) as ActorId[]) changeActor(c, k, 2, `Projet lancé : ${p.label.toLowerCase()}`);
  for (const [k, v] of Object.entries(p.onStart ?? {})) changeActor(c, k as ActorId, v!, `Inquiet du projet : ${p.label.toLowerCase()}`);
  return `${p.label} lancé. Part du club : ${eur(p.clubCost)}${p.thirdCost ? `, ${p.thirdLabel} : ${eur(p.thirdCost)}` : ''}. Livraison prévue dans ${p.days} jours, puis ${eur(p.upkeep)} d’entretien par an.`;
}

/** Suspendre ou reprendre l'entretien d'un projet livré : économie immédiate, mais l'effet s'érode. */
export function setProjectUpkeep(c: Career, id: ProjectId, maintained: boolean): string {
  const r = territoryOf(c).projects.find((x) => x.id === id);
  if (!r || r.status !== 'done') throw new Error('Projet non livré');
  r.maintained = maintained;
  const p = PROJECTS.find((x) => x.id === id)!;
  if (!maintained) {
    for (const k of Object.keys(p.effects.actors) as ActorId[]) if ((p.effects.actors[k] ?? 0) > 0) changeActor(c, k, -3, `Entretien suspendu : ${p.label.toLowerCase()}`);
    return `Entretien suspendu : ${eur(p.upkeep)} économisés par an, mais l’état se dégradera de ${DECAY_PER_MONTH} points par mois.`;
  }
  return `Entretien repris : ${eur(p.upkeep)} par an. L’état remontera de ${RECOVERY_PER_MONTH} points par mois.`;
}

/** Effets durables recalculés selon l'état de chaque projet livré (affluence, buvettes, formation). */
export function applyTerritoryEffects(c: Career): void {
  const t = territoryOf(c);
  const f = c.world.finance[c.clubId];
  let att = 0, ext = 0, acad = 0;
  for (const r of t.projects) {
    if (r.status !== 'done') continue;
    const p = PROJECTS.find((x) => x.id === r.id)!;
    const k = (r.condition ?? 100) / 100;
    att += (p.effects.attendance ?? 0) * k;
    ext += (p.effects.extras ?? 0) * k;
    acad += (p.effects.academy ?? 0) * k;
  }
  if (f) {
    f.territoryAttendance = 1 + att;
    f.territoryExtras = 1 + ext;
  }
  const club = c.world.clubs[c.clubId]!;
  const aid = club.reserveOf ?? club.id;
  c.world.academyTerritoryBonus ??= {};
  c.world.academyTerritoryBonus[aid] = Math.round(acad * 100) / 100;
}

/** Jour de match à domicile : la foule a des conséquences concrètes sur le quartier. */
function matchdayEffects(c: Career): void {
  const d = c.world.currentDate;
  const fx = c.season.fixtures.find((f) => f.date === d && f.homeId === c.clubId && f.result && f.attendance);
  if (!fx) return;
  const cap = c.world.clubs[c.clubId]!.stadiumCapacity;
  const fill = fx.attendance! / Math.max(1, cap);
  if (fill < 0.8) return;
  const t = territoryOf(c);
  const shuttles = t.projects.find((r) => r.id === 'mobilite' && r.status === 'done' && (r.condition ?? 100) >= 50);
  changeActor(c, 'commercants', 0.6, 'Jour de match plein : le quartier a tourné');
  if (shuttles) changeActor(c, 'riverains', 0.3, 'Stade plein, navettes efficaces');
  else changeActor(c, 'riverains', -1, 'Stade plein : stationnement sauvage dans le quartier');
}

/** Tour quotidien : livraisons, retards, matchs, entretien, humeur et changements d'interlocuteurs. */
export function territoryDaily(c: Career): void {
  if (c.phase === 'ended') return;
  const t = territoryOf(c);
  const d = c.world.currentDate;
  let changed = false;
  for (const run of t.projects) {
    if (run.status !== 'running' || run.doneOn > d) continue;
    const p = PROJECTS.find((x) => x.id === run.id)!;
    // Un acteur opposé peut faire traîner (recours, réunions de quartier) une seule fois.
    const opp = p.opposedBy ? t.relations[p.opposedBy] : 100;
    if (!run.delayed && opp < 40) {
      const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'territory', `${run.id}-${d}`));
      if (rng.next() * 100 < (40 - opp) * 1.5 + 20) {
        const extra = p.days >= 200 ? 90 : 30;
        run.delayed = extra;
        run.doneOn = addDays(d, extra);
        changeActor(c, p.opposedBy!, -2, `Opposition au projet : ${p.label.toLowerCase()}`);
        for (const k of Object.keys(p.needs) as ActorId[]) changeActor(c, k, -1, `Projet retardé : ${p.label.toLowerCase()}`);
        postMessage(c, { kind: 'info', title: `Retard : ${p.label}`, body: `${ACTORS[p.opposedBy!].label} contestent le chantier. Livraison repoussée de ${extra} jours.` });
        continue;
      }
    }
    run.status = 'done';
    run.condition = 100;
    run.maintained = true;
    changed = true;
    for (const [k, v] of Object.entries(p.effects.actors)) changeActor(c, k as ActorId, v!, `Projet livré : ${p.label.toLowerCase()}`);
    if (p.effects.image) applyImage(imageOf(c), d, `Projet local : ${p.label}`, p.effects.image);
    postMessage(c, { kind: 'info', title: `Projet livré : ${p.label}`, body: `${p.effectText} Entretien : ${eur(p.upkeep)} par an.` });
  }
  if (changed) applyTerritoryEffects(c);
  matchdayEffects(c);

  if (d.slice(8) !== '01') return;
  // Le 1er du mois : entretien payé (ou état qui se dégrade), effets recalculés.
  let upkeep = 0;
  for (const r of t.projects) {
    if (r.status !== 'done') continue;
    const p = PROJECTS.find((x) => x.id === r.id)!;
    const before = r.condition ?? 100;
    if (r.maintained !== false) { upkeep += p.upkeep / 12; r.condition = Math.min(100, before + RECOVERY_PER_MONTH); }
    else {
      r.condition = Math.max(0, before - DECAY_PER_MONTH);
      if (before >= 50 && r.condition < 50) postMessage(c, { kind: 'info', title: `Sans entretien : ${p.label}`, body: `L’état est passé sous 50 %. Les effets du projet ont diminué de moitié et continueront de baisser.` });
    }
  }
  if (upkeep > 0) record(c.world, c.clubId, { date: d, category: 'operations', cash: cents(-Math.round(upkeep) * 100), pnl: cents(-Math.round(upkeep) * 100), label: 'Entretien des projets locaux' });
  if (t.projects.some((r) => r.status === 'done')) applyTerritoryEffects(c);

  // Au 1er juillet, un interlocuteur peut changer (départ, nouvelle fonction) ; la commune change après les
  // élections communales d'octobre 2030 (cycle réel de six ans). L'institution garde sa mémoire, mais le
  // nouveau venu ne doit rien au président : la relation se rapproche de 50.
  const replace = (k: ActorId, why: string) => {
    const old = t.contacts![k];
    t.contacts![k] = newContact(c, k, d);
    t.relations[k] = Math.round((t.relations[k] * 0.6 + 50 * 0.4) * 10) / 10;
    t.memory[k].unshift({ date: d, text: `${why} : ${t.contacts![k].name} remplace ${old.name}`, delta: 0 });
    if (t.memory[k].length > 8) t.memory[k].length = 8;
    postMessage(c, { kind: 'info', title: `Nouvel interlocuteur : ${ACTORS[k].label.toLowerCase()}`, body: `${t.contacts![k].name} (${ACTORS[k].role.toLowerCase()}, plutôt ${t.contacts![k].temperament}) remplace ${old.name}. Votre relation repart en partie de zéro.` });
  };
  if (d === '2030-11-01') replace('commune', 'Après les élections communales');
  if (d.slice(5) === '07-01') {
    const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'contacts', `${c.clubId}-${d}`));
    for (const k of IDS) if (k !== 'commune' && rng.chance(0.12)) replace(k, 'Changement de fonction');
  }

  // Les relations reviennent doucement vers 50, et un acteur fâché se manifeste.
  for (const k of IDS) {
    const v = t.relations[k];
    if (v > 51) t.relations[k] = v - 1;
    else if (v < 49) t.relations[k] = Math.min(50, v + 2);
  }
  const angry = IDS.filter((k) => t.relations[k] < 30).sort((a, b) => t.relations[a] - t.relations[b])[0];
  if (!angry) return;
  if (angry === 'police') {
    const extra = 6_000;
    record(c.world, c.clubId, { date: d, category: 'operations', cash: cents(-extra * 100), pnl: cents(-extra * 100), label: 'Renfort de stewards exigé par la police' });
    postMessage(c, { kind: 'finance', title: 'La police exige plus de stewards', body: `Faute de confiance, la zone de police impose un renfort de stewards ce mois-ci : ${eur(extra)}.` });
  } else if (angry === 'riverains') {
    changeActor(c, 'commune', -3, 'Plaintes des riverains relayées au conseil communal');
    postMessage(c, { kind: 'info', title: 'Pétition des riverains', body: 'Une pétition contre le stationnement et le bruit circule. La commune vous en tient responsable.' });
  } else if (angry === 'commune') {
    applyImage(imageOf(c), d, 'Froid avec la commune', { media: -1, sponsors: -1 });
    postMessage(c, { kind: 'info', title: 'Froid avec la commune', body: 'Le collège communal ne répond plus à vos courriers. Les partenaires locaux l’ont remarqué.' });
  } else if (angry === 'media') {
    applyImage(imageOf(c), d, 'Le média local vous boude', { media: -2 });
  } else {
    applyImage(imageOf(c), d, `${ACTORS[angry].label} prennent leurs distances`, { public: -1 });
  }
}
