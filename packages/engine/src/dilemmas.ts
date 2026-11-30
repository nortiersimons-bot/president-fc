/**
 * Dilemmes de la semaine : des décisions à enjeu qui naissent de ce qui arrive dans la partie (gros match,
 * joueur au moral en berne, ultras fâchés, stade à moitié vide, belle série, trésorerie dans le rouge,
 * blessure longue). Aucun cas réel inventé : ce sont des situations de la partie, et leurs effets sont des
 * règles du jeu affichées avant de choisir.
 *
 * Nombre par semaine selon l'implication : 3 au quotidien, 2 avec seuils, 1 en stratège.
 * Chaque choix a un effet immédiat, puis un rappel plus tard (« votre décision du … a donné ceci »).
 * Sans réponse sous 7 jours, la dernière option (ne rien faire) s'applique.
 */
import { agentsOf, react } from './agents.ts';
import { frDate, roundTo, u } from './world/context.ts';
import { bumpMorale } from './morale.ts';
import { cents, formatEuros } from './money.ts';
import { record } from './finance/ledger.ts';
import { applyImage, GAUGE_LABEL, GROUP_LABEL, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { boardOf, requestFunding, softConfidence } from './board.ts';
import { isDerby } from './press.ts';
import { takeSlot, mondayOf } from './agenda.ts';
import { standingsFor } from './competition/season.ts';
import { playerAbility } from './world/positions.ts';
import { postMessage } from './inbox.ts';
import { attentionLeft, COOLDOWN_FACTOR, spendAttention } from './sim/core.ts';
import type { Career } from './career.ts';
import type { Fixture } from './competition/types.ts';
import type { IsoDate, Player } from './world/types.ts';

export const DILEMMAS_PER_WEEK = { quotidien: 4, seuils: 2, stratege: 1 } as const;
export const DILEMMA_METHOD = 'Situations tirées de votre partie ; effets et coûts : règles du jeu, affichés avant de choisir. Sans réponse sous 7 jours, la dernière option s’applique.';

export type DilemmaKind = 'prime' | 'moral' | 'ultras' | 'affluence' | 'serie' | 'tresorerie' | 'blessure' | 'jeune' | 'raclee';

export interface DilemmaEffect {
  image?: ImageEvent['changes'];
  /** Moral de tout l'effectif. */
  morale?: number;
  /** Moral du joueur concerné. */
  playerMorale?: number;
  /** Coût immédiat en euros. */
  cost?: number;
  confidence?: number;
  /** Prend un créneau de l'agenda. */
  slot?: boolean;
}

export interface DilemmaOption {
  id: string;
  label: string;
  /** Effets annoncés, en clair. */
  effect: string;
  fx: DilemmaEffect;
}

export interface Dilemma {
  id: string;
  kind: DilemmaKind;
  date: IsoDate;
  expires: IsoDate;
  title: string;
  situation: string;
  options: DilemmaOption[];
  /** Joueur ou match concerné. */
  playerId?: string;
  fixtureId?: string;
  /** Valeur de référence au moment du choix (jauge, moral, trésorerie, points…). */
  before?: number;
}

export interface DilemmaOutcome {
  id: string;
  kind: DilemmaKind;
  title: string;
  date: IsoDate;
  choice: string;
  immediate: string;
  /** Rappel plus tard. */
  due: IsoDate;
  later?: string;
  playerId?: string;
  fixtureId?: string;
  before?: number;
  optionId: string;
}

export interface DilemmaState {
  pending: Dilemma[];
  log: DilemmaOutcome[];
  week: IsoDate;
  thisWeek: number;
  last: Partial<Record<DilemmaKind, IsoDate>>;
  nextId: number;
}

const COOLDOWN_DAYS = 35;
export const PRIME_PER_PLAYER = 3_000;

function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
const fr = (d: IsoDate) => frDate(d);
const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
const pname = (p: Player) => `${p.firstName} ${p.lastName}`.trim();

export function dilemmasOf(c: Career): DilemmaState {
  const week = mondayOf(c.world.currentDate);
  c.dilemmas ??= { pending: [], log: [], week, thisWeek: 0, last: {}, nextId: 1 };
  if (c.dilemmas.week !== week) Object.assign(c.dilemmas, { week, thisWeek: 0 });
  return c.dilemmas;
}

export function weeklyDilemmas(c: Career): number {
  return DILEMMAS_PER_WEEK[c.involvement ?? 'seuils'];
}

function myFixtures(c: Career): Fixture[] {
  return c.season.fixtures.filter((f) => f.homeId === c.clubId || f.awayId === c.clubId);
}
function outcome(c: Career, f: Fixture): 'W' | 'D' | 'L' | null {
  if (!f.result) return null;
  const home = f.homeId === c.clubId;
  const mine = home ? f.result.homeGoals : f.result.awayGoals;
  const theirs = home ? f.result.awayGoals : f.result.homeGoals;
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'D';
}
function lastOutcomes(c: Career, n: number): ('W' | 'D' | 'L')[] {
  return myFixtures(c).filter((f) => f.result).slice(-n).map((f) => outcome(c, f)!);
}
function leagueTable(c: Career) {
  const divId = c.world.clubs[c.clubId]!.divisionId;
  const comp = c.season.competitions.find((x) => x.kind === 'league' && x.divisionId === divId);
  return comp ? standingsFor(c.season, comp.id) : [];
}
function starters(c: Career): Player[] {
  return c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!).sort((a, b) => playerAbility(b) - playerAbility(a)).slice(0, 11);
}
function fxText(fx: DilemmaEffect): string {
  const parts: string[] = [];
  if (fx.cost) parts.push(`coût ${eur(fx.cost)}`);
  if (fx.morale) parts.push(`moral de l’effectif ${fx.morale > 0 ? '+' : ''}${fx.morale}`);
  if (fx.playerMorale) parts.push(`moral du joueur ${fx.playerMorale > 0 ? '+' : ''}${fx.playerMorale}`);
  if (fx.confidence) parts.push(`confiance de l’actionnaire ${fx.confidence > 0 ? '+' : ''}${fx.confidence}`);
  for (const [k, v] of Object.entries(fx.image ?? {})) {
    const label = (GAUGE_LABEL as Record<string, string>)[k] ?? (GROUP_LABEL as Record<string, string>)[k] ?? k;
    parts.push(`${label.toLowerCase()} ${v! > 0 ? '+' : ''}${v}`);
  }
  if (fx.slot) parts.push('un créneau de l’agenda');
  return parts.length ? parts.join(', ') : 'aucun effet immédiat';
}
function opt(id: string, label: string, fx0: DilemmaEffect, extra = ''): DilemmaOption {
  // Coûts du modèle en euros, exprimés dans la devise des comptes (3D).
  const fx = fx0.cost ? { ...fx0, cost: roundTo(u(fx0.cost), 10) } : fx0;
  const base = fxText(fx);
  return { id, label, fx, effect: extra ? `${base[0]!.toUpperCase()}${base.slice(1)}. ${extra}` : `${base[0]!.toUpperCase()}${base.slice(1)}.` };
}

/* ------------------------------------------------------------------ */
/* Détection des situations                                            */
/* ------------------------------------------------------------------ */

type Draft = Omit<Dilemma, 'id' | 'date' | 'expires'>;

function detect(c: Career): Draft[] {
  const out: Draft[] = [];
  const w = c.world;
  const d = w.currentDate;
  const club = w.clubs[c.clubId]!;
  const img = imageOf(c);
  const f = w.finance[c.clubId]!;
  const fixtures = myFixtures(c);
  const squad = club.playerIds.length;

  // Gros match dans les 4 jours : derby, adversaire du top 4 ou match de coupe.
  const next = fixtures.find((x) => !x.result && x.date > d && x.date <= addDays(d, 4));
  if (next) {
    const oppId = next.homeId === c.clubId ? next.awayId : next.homeId;
    const opp = w.clubs[oppId];
    const table = leagueTable(c);
    const rank = table.findIndex((r) => r.clubId === oppId) + 1;
    const comp = c.season.competitions.find((x) => x.id === next.competitionId);
    const why = isDerby(c.clubId, oppId) ? 'un derby' : comp && comp.kind !== 'league' ? 'un match de coupe' : rank > 0 && rank <= 4 && table.some((r) => r.played > 0) ? `un choc contre le ${rank}e` : null;
    if (opp && why) {
      const cost = roundTo(u(PRIME_PER_PLAYER), 10) * squad;
      out.push({
        kind: 'prime', fixtureId: next.id,
        title: `Prime de victoire contre ${opp.name} ?`,
        situation: `Le ${fr(next.date)}, c’est ${why}. Le capitaine demande si une prime exceptionnelle est prévue en cas de victoire.`,
        options: [
          opt('prime', 'Promettre une prime de victoire', { morale: 4 }, `Payée seulement en cas de victoire : ${eur(cost)} (${eur(PRIME_PER_PLAYER)} par joueur).`),
          opt('rien', 'Pas de prime : c’est leur métier', { morale: -1 }),
        ],
      });
    }
  }

  // Titulaire au moral en berne.
  const sad = starters(c).filter((p) => p.injuryDays <= 0 && p.morale < 40 && !p.transferListed).sort((a, b) => a.morale - b.morale)[0];
  if (sad) {
    out.push({
      kind: 'moral', playerId: sad.id, before: sad.morale,
      title: `${pname(sad)} n’a plus le moral`,
      situation: `L’entraîneur vous signale que ${pname(sad)}, un des onze meilleurs joueurs du club, traîne les pieds à l’entraînement (moral ${Math.round(sad.morale)}/100).`,
      options: [
        opt('bureau', 'Le recevoir dans votre bureau', { playerMorale: 15, slot: true }),
        opt('vente', 'Le placer sur la liste des transferts', { playerMorale: -10, morale: 1 }, 'Le directeur sportif écoutera les offres.'),
        opt('coach', 'Laisser l’entraîneur gérer', {}),
      ],
    });
  }

  // Ultras fâchés.
  if (img.groups.ultras < 40) {
    out.push({
      kind: 'ultras', before: img.groups.ultras,
      title: 'Les groupes ultras haussent le ton',
      situation: `Banderoles hostiles au dernier match : l’humeur des ultras est tombée à ${Math.round(img.groups.ultras)}/100.`,
      options: [
        opt('recevoir', 'Recevoir leurs représentants', { image: { ultras: 6, media: -2 }, slot: true }),
        opt('ferme', 'Communiqué ferme sur le respect du club', { image: { ultras: -4, media: 3, sponsors: 1 } }),
        opt('rien', 'Ne pas réagir', { image: { ultras: -1 } }),
      ],
    });
  }

  // Stade à moitié vide au dernier match à domicile.
  const lastHome = [...fixtures].reverse().find((x) => x.result && x.homeId === c.clubId && x.attendance);
  const nextHome = fixtures.find((x) => !x.result && x.homeId === c.clubId && x.date > d && x.date <= addDays(d, 10));
  if (lastHome && nextHome && lastHome.attendance! / club.stadiumCapacity < 0.55) {
    const fill = Math.round((lastHome.attendance! / club.stadiumCapacity) * 100);
    out.push({
      kind: 'affluence', fixtureId: nextHome.id, before: lastHome.attendance!,
      title: 'Des tribunes à moitié vides',
      situation: `${lastHome.attendance!.toLocaleString('fr-BE')} spectateurs au dernier match à domicile, soit ${fill} % du stade. Le prochain a lieu le ${fr(nextHome.date)}.`,
      options: [
        opt('ecoles', 'Places à prix réduit pour les écoles', { image: { public: 3, subscribers: -1 }, cost: 10_000 }, 'Coût : manque à gagner estimé sur la billetterie.'),
        opt('affiches', 'Campagne d’affichage en ville', { image: { public: 2, sponsors: 1 }, cost: 15_000 }),
        opt('rien', 'Ne rien changer', {}),
      ],
    });
  }

  // Belle série : 3 victoires de suite.
  const last3 = lastOutcomes(c, 3);
  if (last3.length === 3 && last3.every((x) => x === 'W')) {
    const b = boardOf(c);
    const table = leagueTable(c);
    out.push({
      kind: 'serie', before: table.find((r) => r.clubId === c.clubId)?.points ?? 0,
      title: 'Trois victoires de suite',
      situation: `Le groupe est en confiance et la presse parle d’une équipe qui monte. L’actionnaire attend toujours une ${b.objective.position}e place au plus.`,
      options: [
        opt('repas', 'Offrir un repas d’équipe', { morale: 3, cost: 8_000 }),
        opt('objectif', 'Relever l’objectif avec l’actionnaire', { confidence: 4 }, `Objectif relevé d’une place (${Math.max(1, b.objective.position - 1)}e au plus).`),
        opt('discret', 'Rester discret', {}),
      ],
    });
  }

  // Trésorerie dans le rouge.
  if (f.cash < 0) {
    const need = roundTo(-f.cash / 100, 10_000) || roundTo(u(10_000), 10_000);
    out.push({
      kind: 'tresorerie', before: f.cash / 100,
      title: 'La trésorerie est dans le rouge',
      situation: `Le directeur financier annonce ${eur(f.cash / 100)} en caisse. La banque facture le découvert.`,
      options: [
        opt('apport', `Demander ${eur(need)} à l’actionnaire`, { confidence: -3 }, 'L’actionnaire décide selon sa confiance et son enveloppe.'),
        opt('vente', 'Mettre le joueur le plus cher en vente', { morale: -2 }, 'Le directeur sportif écoutera les offres.'),
        opt('attendre', 'Attendre les prochaines recettes', { confidence: -2 }),
      ],
    });
  }

  // Lourde défaite au dernier match.
  const lastPlayed = [...fixtures].reverse().find((x) => x.result);
  if (lastPlayed && lastPlayed.date >= addDays(d, -3)) {
    const home = lastPlayed.homeId === c.clubId;
    const gap = (home ? lastPlayed.result!.awayGoals - lastPlayed.result!.homeGoals : lastPlayed.result!.homeGoals - lastPlayed.result!.awayGoals);
    if (gap >= 3) {
      const opp = w.clubs[home ? lastPlayed.awayId : lastPlayed.homeId]!;
      out.push({
        kind: 'raclee', before: img.groups.official,
        title: `Lourde défaite contre ${opp.name}`,
        situation: `${lastPlayed.result!.homeGoals}-${lastPlayed.result!.awayGoals}. Les supporters ${home ? 'ont quitté le stade avant la fin' : 'qui avaient fait le déplacement sont furieux'}.`,
        options: [
          opt('vestiaire', 'Exiger des explications aux joueurs', { morale: -2, image: { ultras: 3, media: 1 } }),
          opt('rembourser', home ? 'Offrir une boisson aux abonnés au prochain match' : 'Rembourser le déplacement des supporters', { cost: 15_000, image: { official: 4, subscribers: 2, media: 1 } }),
          opt('rien', 'Ne rien dire', { image: { ultras: -2, official: -1 } }),
        ],
      });
    }
  }

  // Jeune talent qui piaffe.
  const age = (p: Player) => Number(d.slice(0, 4)) - Number(p.birthDate.slice(0, 4));
  const kid = club.playerIds.map((id) => w.players[id]!).filter((p) => age(p) <= 20 && p.morale < 70 && p.potential >= playerAbility(p) + 3 && !starters(c).includes(p)).sort((a, b) => b.potential - a.potential)[0];
  if (kid) {
    out.push({
      kind: 'jeune', playerId: kid.id, before: kid.morale,
      title: `${pname(kid)} veut jouer`,
      situation: `${pname(kid)}, ${age(kid)} ans, issu du groupe des jeunes, estime mériter plus de temps de jeu. Son entourage écoute les clubs étrangers.`,
      options: [
        opt('soutien', 'Le soutenir publiquement', { playerMorale: 10, image: { media: 1, official: 1 } }),
        opt('rdv', 'Le rencontrer avec l’entraîneur', { playerMorale: 6, morale: 1, slot: true }),
        opt('rien', 'Laisser faire l’entraîneur', { playerMorale: -5 }),
      ],
    });
  }

  // Titulaire blessé longtemps.
  const hurt = starters(c).filter((p) => p.injuryDays > 45).sort((a, b) => b.injuryDays - a.injuryDays)[0];
  if (hurt) {
    out.push({
      kind: 'blessure', playerId: hurt.id, before: hurt.injuryDays,
      title: `${pname(hurt)} absent ${Math.round(hurt.injuryDays / 7)} semaines`,
      situation: `Le médecin du club prévoit ${hurt.injuryDays} jours d’absence pour ${pname(hurt)}. Un centre de rééducation spécialisé pourrait raccourcir le délai.`,
      options: [
        opt('centre', 'Payer un centre spécialisé', { cost: 20_000, playerMorale: 5 }, 'Absence réduite d’un quart (règle du jeu).'),
        opt('groupe', 'Faire confiance au groupe', { morale: 2 }),
      ],
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Tour quotidien, choix, rappels                                      */
/* ------------------------------------------------------------------ */

export function dilemmasDaily(c: Career): void {
  if (c.phase !== 'season') return;
  const s = dilemmasOf(c);
  const d = c.world.currentDate;
  // Délai dépassé : la dernière option s'applique.
  for (const x of [...s.pending]) if (d >= x.expires) chooseDilemma(c, x.id, x.options.at(-1)!.id, true);
  // Rappels.
  for (const o of s.log) if (!o.later && d >= o.due) followUp(c, o);
  // Nouvelles situations.
  if (s.thisWeek >= weeklyDilemmas(c) || attentionLeft(c) <= 0) return;
  for (const draft of detect(c)) {
    if (s.thisWeek >= weeklyDilemmas(c) || attentionLeft(c) <= 0) break;
    // Reconstruction (lots A et F) : ces situations sont désormais des dossiers (sim/detectors.ts, REPLACED_DILEMMAS).
    if (draft.kind === 'jeune' || draft.kind === 'tresorerie' || draft.kind === 'ultras') continue;
    const last = s.last[draft.kind];
    if (last && d < addDays(last, Math.round(COOLDOWN_DAYS * COOLDOWN_FACTOR[c.involvement ?? 'seuils']))) continue;
    if (s.pending.some((x) => x.kind === draft.kind)) continue;
    const fx = draft.fixtureId ? c.season.fixtures.find((x) => x.id === draft.fixtureId) : undefined;
    const dl: Dilemma = { ...draft, id: `D${s.nextId++}`, date: d, expires: fx && fx.date <= addDays(d, 7) ? addDays(fx.date, -1) : addDays(d, 7) };
    s.pending.push(dl);
    // Un dilemme qui touche un match à venir arrête l'avance rapide : il faut trancher avant le coup d'envoi.
    if (fx) postMessage(c, { kind: 'decision', title: `À décider avant le match : ${dl.title}`, body: dl.situation, dilemmaId: dl.id });
    s.last[draft.kind] = d;
    s.thisWeek++;
    spendAttention(c);
  }
}

export function chooseDilemma(c: Career, id: string, optionId: string, auto = false): string {
  const s = dilemmasOf(c);
  const dl = s.pending.find((x) => x.id === id);
  if (!dl) throw new Error('Dilemme introuvable');
  const o = dl.options.find((x) => x.id === optionId);
  if (!o) throw new Error('Option inconnue');
  const w = c.world;
  const d = w.currentDate;
  if (o.fx.slot && !auto) {
    const err = takeSlot(c, o.label);
    if (err) return err;
  }
  s.pending = s.pending.filter((x) => x !== dl);
  for (const m of c.inbox) if (m.dilemmaId === dl.id) { m.blocking = false; m.read = true; }
  const club = w.clubs[c.clubId]!;
  const notes: string[] = [];
  if (o.fx.morale) for (const pid of club.playerIds) { const p = w.players[pid]!; p.morale = bumpMorale(p.morale, o.fx.morale); }
  const player = dl.playerId ? w.players[dl.playerId] : undefined;
  if (player && o.fx.playerMorale) player.morale = bumpMorale(player.morale, o.fx.playerMorale);
  if (o.fx.image) applyImage(imageOf(c), d, dl.title, o.fx.image);
  if (o.fx.cost) record(w, c.clubId, { date: d, category: 'operations', cash: cents(-o.fx.cost * 100), pnl: cents(-o.fx.cost * 100), label: `${dl.title} : ${o.label.toLowerCase()}` });
  if (o.fx.confidence && !auto) softConfidence(c, o.fx.confidence);
  // Phase 5 : le joueur concerné, s'il fait partie du noyau, et le directeur financier, si l'option coûte, s'en souviennent.
  if (!auto) {
    const ag = player ? Object.values(agentsOf(c).agents).find((a) => a.refId === player.id) : undefined;
    if (ag && o.fx.playerMorale) react(c, ag.id, Math.sign(o.fx.playerMorale) * Math.min(4, Math.abs(o.fx.playerMorale)), `${dl.title} : « ${o.label} ».`);
    if (o.fx.cost && o.fx.cost > 0) react(c, 'DAF', -1, `${dl.title} : « ${o.label} » (dépense).`, 'spend');
  }
  let due = addDays(d, 28);
  // Effets propres à chaque situation.
  if (dl.kind === 'prime' || dl.kind === 'affluence') {
    const fx = dl.fixtureId ? c.season.fixtures.find((x) => x.id === dl.fixtureId) : undefined;
    if (fx) due = addDays(fx.date, 1);
  }
  if (dl.kind === 'serie') due = addDays(d, 21);
  if (dl.kind === 'moral' || dl.kind === 'jeune' || dl.kind === 'raclee') due = addDays(d, 21);
  if (dl.kind === 'moral' && o.id === 'vente' && player) player.transferListed = true;
  if (dl.kind === 'serie' && o.id === 'objectif') { const b = boardOf(c); b.objective = { ...b.objective, position: Math.max(1, b.objective.position - 1) }; }
  if (dl.kind === 'tresorerie' && o.id === 'apport') {
    const need = roundTo(Math.max(0, -w.finance[c.clubId]!.cash) / 100, 10_000) || roundTo(u(10_000), 10_000);
    notes.push(requestFunding(c, 'dettes', need).answer);
  }
  if (dl.kind === 'tresorerie' && o.id === 'vente') {
    const top = club.playerIds.map((pid) => w.players[pid]!).filter((p) => !p.transferListed).sort((a, b) => playerAbility(b) - playerAbility(a))[0];
    if (top) { top.transferListed = true; notes.push(`${pname(top)} est placé sur la liste des transferts.`); }
  }
  if (dl.kind === 'blessure' && o.id === 'centre' && player) {
    player.injuryDays = Math.round(player.injuryDays * 0.75);
    due = addDays(d, player.injuryDays + 1);
    notes.push(`Retour prévu dans ${player.injuryDays} jours.`);
  }
  if (dl.kind === 'blessure' && o.id === 'groupe' && player) due = addDays(d, player.injuryDays + 1);
  const immediate = `${auto ? 'Sans décision de votre part : ' : ''}${o.effect}${notes.length ? ` ${notes.join(' ')}` : ''}`;
  s.log.unshift({ id: dl.id, kind: dl.kind, title: dl.title, date: d, choice: o.label, optionId: o.id, immediate, due, ...(dl.playerId ? { playerId: dl.playerId } : {}), ...(dl.fixtureId ? { fixtureId: dl.fixtureId } : {}), ...(dl.before !== undefined ? { before: dl.before } : {}) });
  if (s.log.length > 40) s.log.length = 40;
  return immediate;
}

function followUp(c: Career, o: DilemmaOutcome): void {
  const w = c.world;
  const img = imageOf(c);
  const player = o.playerId ? w.players[o.playerId] : undefined;
  const fx = o.fixtureId ? c.season.fixtures.find((x) => x.id === o.fixtureId) : undefined;
  let text = '';
  switch (o.kind) {
    case 'prime': {
      const r = fx ? outcome(c, fx) : null;
      if (!r) { text = 'Le match n’a pas eu lieu comme prévu.'; break; }
      const res = r === 'W' ? 'Victoire' : r === 'D' ? 'Match nul' : 'Défaite';
      const home = fx!.homeId === c.clubId;
      const score = home ? `${fx!.result!.homeGoals}-${fx!.result!.awayGoals}` : `${fx!.result!.awayGoals}-${fx!.result!.homeGoals}`;
      if (o.optionId === 'prime' && r === 'W') {
        const cost = roundTo(u(PRIME_PER_PLAYER), 10) * w.clubs[c.clubId]!.playerIds.length;
        record(w, c.clubId, { date: w.currentDate, category: 'player-wages', cash: cents(-cost * 100), pnl: cents(-cost * 100), label: 'Prime exceptionnelle de victoire' });
        text = `${res} ${score}. La prime promise est versée : ${eur(cost)}.`;
      } else text = `${res} ${score}.${o.optionId === 'prime' ? ' Pas de victoire, pas de prime.' : ''}`;
      break;
    }
    case 'moral':
      text = player ? `Moral de ${pname(player)} : ${Math.round(o.before ?? 0)} → ${Math.round(player.morale)}/100${player.clubId !== c.clubId ? ' (il a quitté le club)' : ''}.` : 'Le joueur a quitté le club.';
      break;
    case 'ultras':
      text = `Humeur des ultras : ${Math.round(o.before ?? 0)} → ${Math.round(img.groups.ultras)}/100.`;
      break;
    case 'affluence':
      text = fx?.attendance ? `${fx.attendance.toLocaleString('fr-BE')} spectateurs, contre ${(o.before ?? 0).toLocaleString('fr-BE')} au match précédent (${fx.attendance >= (o.before ?? 0) ? '+' : ''}${(fx.attendance - (o.before ?? 0)).toLocaleString('fr-BE')}).` : 'Le match n’a pas encore eu lieu.';
      break;
    case 'serie': {
      const pts = leagueTable(c).find((r) => r.clubId === c.clubId)?.points ?? 0;
      text = `${pts - (o.before ?? 0)} points pris depuis. Confiance de l’actionnaire : ${boardOf(c).confidence}/100.`;
      break;
    }
    case 'tresorerie':
      text = `Trésorerie : ${eur(o.before ?? 0)} → ${eur(w.finance[c.clubId]!.cash / 100)}.`;
      break;
    case 'jeune':
      text = player ? `Moral de ${pname(player)} : ${Math.round(o.before ?? 0)} → ${Math.round(player.morale)}/100${player.clubId !== c.clubId ? ' (il a quitté le club)' : ''}.` : 'Le joueur a quitté le club.';
      break;
    case 'raclee':
      text = `Clubs de supporters officiels : ${Math.round(o.before ?? 0)} → ${Math.round(img.groups.official)}/100. Résultats depuis : ${lastOutcomes(c, 4).map((x) => (x === 'W' ? 'V' : x === 'D' ? 'N' : 'D')).join(' ')}.`;
      break;
    case 'blessure':
      text = player ? (player.injuryDays <= 0 ? `${pname(player)} est de retour à l’entraînement.` : `${pname(player)} est encore absent ${player.injuryDays} jours.`) : 'Le joueur a quitté le club.';
      break;
  }
  o.later = text;
  postMessage(c, { kind: 'info', title: `Votre décision du ${fr(o.date)} : ${o.title.toLowerCase()}`, body: `Vous aviez choisi : « ${o.choice} ». ${text}` });
}

export function pendingDilemmas(c: Career): Dilemma[] {
  return c.dilemmas?.pending ?? [];
}

/** Nouveau dilemme du jour lié à un match à venir : l'avance rapide s'arrête pour laisser trancher. */
export function matchDilemmaToday(c: Career): boolean {
  return (c.dilemmas?.pending ?? []).some((x) => x.fixtureId && x.date === c.world.currentDate);
}
