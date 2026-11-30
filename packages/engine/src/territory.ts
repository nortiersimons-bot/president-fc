/**
 * Réseau d'acteurs locaux et projets territoriaux. Le président ne gère pas seulement un vestiaire :
 * la commune, les riverains, les commerçants, la zone de police, le club amateur voisin, les écoles
 * et le média local ont chacun leurs attentes et se souviennent de la façon dont on les a traités.
 *
 * Les projets demandent des relations suffisantes, coûtent au club, prennent du temps et produisent
 * leurs effets à la livraison. Calibrage du terrain synthétique sur les prix plafonds Infrasports 2025
 * (gazon synthétique remplissage liège 68 €/m² HTVA, terrain de 60 × 100 m) et sur le taux de subside
 * wallon de 50 % à 70 % (60 % retenu), dossier porté par la commune. Rien de ces sources n'est affiché.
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

export const ACTORS: Record<ActorId, { label: string; wants: string }> = {
  commune: { label: 'La commune', wants: 'un club qui rapporte de l’image à la ville sans lui coûter' },
  riverains: { label: 'Les riverains', wants: 'moins de voitures, de bruit et de déchets les jours de match' },
  commercants: { label: 'Les commerçants du quartier', wants: 'des supporters qui consomment chez eux' },
  police: { label: 'La zone de police', wants: 'des matchs calmes et un plan de mobilité qui tient' },
  amateur: { label: 'Le club amateur voisin', wants: 'des terrains, des entraîneurs formés et un pont vers le club pro' },
  ecole: { label: 'Les écoles', wants: 'des animations sportives et des places pour les élèves' },
  media: { label: 'Le média local', wants: 'de l’accès, des histoires de quartier et un président qui répond' },
};

export interface ActorMemory { date: IsoDate; text: string; delta: number }

export interface ProjectRun {
  id: ProjectId;
  startedOn: IsoDate;
  doneOn: IsoDate;
  /** Retard déjà subi (jours). */
  delayed: number;
  status: 'running' | 'done';
}

export interface TerritoryState {
  relations: Record<ActorId, number>;
  memory: Record<ActorId, ActorMemory[]>;
  projects: ProjectRun[];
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
  days: number;
  needs: Partial<Record<ActorId, number>>;
  /** Acteur qui peut freiner le chantier s'il est fâché. */
  opposedBy?: ActorId;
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
    total: 60_000, thirdShare: 0.3, thirdLabel: 'commune', days: 45, needs: { commune: 45, police: 40 },
    effects: { actors: { riverains: 10, police: 6, commune: 4 }, attendance: 0.02 }, effectText: 'Affluence +2 %, riverains et police rassurés.',
  },
  {
    id: 'ecoles', label: 'Programme écoles', pitch: 'Animations dans les écoles et places offertes aux élèves pour un match par mois.',
    total: 25_000, thirdShare: 0, days: 30, needs: { ecole: 35 },
    effects: { actors: { ecole: 12, commune: 3 }, image: { subscribers: 2, public: 1 }, academy: 0.5 }, effectText: 'Formation un peu meilleure, futurs abonnés, écoles conquises.',
  },
  {
    id: 'synthetique', label: 'Terrain synthétique partagé avec le club amateur', pitch: 'Un terrain de 60 × 100 m pour vos jeunes et le club voisin. La commune porte le dossier de subside.',
    total: 408_000, thirdShare: 0.6, thirdLabel: 'subside régional via la commune', days: 300, needs: { commune: 55, amateur: 45 }, opposedBy: 'riverains',
    effects: { actors: { amateur: 18, commune: 6, ecole: 4 }, academy: 1.5 }, effectText: 'Formation nettement meilleure, club amateur allié.',
  },
  {
    id: 'espace', label: 'Espace supporters au stade', pitch: 'Un local ouvert avant et après les matchs, géré avec les clubs de supporters.',
    total: 120_000, thirdShare: 0, days: 120, needs: { police: 45 }, opposedBy: 'riverains',
    effects: { actors: { commercants: -3 }, image: { official: 4, ultras: 3 }, extras: 0.05 }, effectText: 'Buvettes +5 %, supporters satisfaits ; les cafés du quartier perdent des clients.',
  },
  {
    id: 'inclusion', label: 'Programme foot et inclusion', pitch: 'Football adapté et séances dans les quartiers, avec le CPAS et les associations.',
    total: 30_000, thirdShare: 0.2, thirdLabel: 'commune', days: 60, needs: { commune: 40 },
    effects: { actors: { commune: 8, media: 6 }, image: { media: 2, sponsors: 1 } }, effectText: 'Image plus forte auprès des médias et des sponsors.',
  },
  {
    id: 'commerces', label: 'Carte supporters chez les commerçants', pitch: 'Réductions chez les commerçants du quartier sur présentation du billet ou de l’abonnement.',
    total: 15_000, thirdShare: 0, days: 30, needs: { commercants: 45 },
    effects: { actors: { commercants: 12, riverains: 2 }, extras: 0.02, image: { subscribers: 1 } }, effectText: 'Buvettes et boutique +2 %, quartier plus accueillant.',
  },
];

const IDS = Object.keys(ACTORS) as ActorId[];
const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function territoryOf(c: Career): TerritoryState {
  c.territory ??= {
    relations: Object.fromEntries(IDS.map((k) => [k, 50])) as Record<ActorId, number>,
    memory: Object.fromEntries(IDS.map((k) => [k, []])) as unknown as Record<ActorId, ActorMemory[]>,
    projects: [],
  };
  return c.territory;
}

/** Variation amortie : plus une relation est extrême, moins elle bouge dans le même sens. */
export function changeActor(c: Career, id: ActorId, delta: number, text: string): void {
  if (!delta) return;
  const t = territoryOf(c);
  const v = t.relations[id];
  const room = delta > 0 ? (100 - v) / 50 : v / 50;
  const eff = delta * Math.max(0.1, Math.min(1, room));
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

export function territoryProjects(c: Career): ProjectView[] {
  const t = territoryOf(c);
  return PROJECTS.map((p) => {
    const blockers = Object.entries(p.needs).filter(([k, min]) => t.relations[k as ActorId] < min!).map(([k, min]) => `${ACTORS[k as ActorId].label} : relation ${Math.round(t.relations[k as ActorId])}/${min} requise`);
    const opp = p.opposedBy ? t.relations[p.opposedBy] : 100;
    const delayRisk = opp < 40 ? Math.round((40 - opp) * 1.5 + 20) : 0;
    const thirdCost = Math.round(p.total * p.thirdShare);
    return { ...p, clubCost: p.total - thirdCost, thirdCost, run: t.projects.find((r) => r.id === p.id), blockers, delayRisk };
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
  territoryOf(c).projects.push({ id, startedOn: d, doneOn: addDays(d, p.days), delayed: 0, status: 'running' });
  for (const k of Object.keys(p.needs) as ActorId[]) changeActor(c, k, 2, `Projet lancé : ${p.label.toLowerCase()}`);
  return `${p.label} lancé. Part du club : ${eur(p.clubCost)}${p.thirdCost ? `, ${p.thirdLabel} : ${eur(p.thirdCost)}` : ''}. Livraison prévue dans ${p.days} jours.`;
}

/** Tour quotidien : livraisons, retards, humeur des acteurs. */
export function territoryDaily(c: Career): void {
  if (c.phase === 'ended') return;
  const t = territoryOf(c);
  const d = c.world.currentDate;
  const f = c.world.finance[c.clubId];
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
        postMessage(c, { kind: 'info', title: `Retard : ${p.label}`, body: `${ACTORS[p.opposedBy!].label} contestent le chantier. Livraison repoussée de ${extra} jours.` });
        continue;
      }
    }
    run.status = 'done';
    for (const [k, v] of Object.entries(p.effects.actors)) changeActor(c, k as ActorId, v!, `Projet livré : ${p.label.toLowerCase()}`);
    if (p.effects.image) applyImage(imageOf(c), d, `Projet local : ${p.label}`, p.effects.image);
    if (f && p.effects.attendance) f.territoryAttendance = (f.territoryAttendance ?? 1) + p.effects.attendance;
    if (f && p.effects.extras) f.territoryExtras = (f.territoryExtras ?? 1) + p.effects.extras;
    if (p.effects.academy) {
      const club = c.world.clubs[c.clubId]!;
      const aid = club.reserveOf ?? club.id;
      c.world.academyBonus ??= {};
      c.world.academyBonus[aid] = Math.min(6, (c.world.academyBonus[aid] ?? 0) + p.effects.academy);
    }
    postMessage(c, { kind: 'info', title: `Projet livré : ${p.label}`, body: p.effectText });
  }
  // Le 1er du mois : les relations reviennent doucement vers 50, et un acteur fâché se manifeste.
  if (d.slice(8) !== '01') return;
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
