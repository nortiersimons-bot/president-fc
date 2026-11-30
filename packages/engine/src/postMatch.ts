/**
 * Réaction du président après le match. Il ne touche pas au match : il regarde depuis la tribune,
 * puis choisit une réaction (féliciter, soutenir, recadrer, se taire, ou critiquer l'arbitrage).
 *
 * Critiquer l'arbitrage n'est possible qu'après un match contesté (défaite ou nul avec un carton rouge
 * contre le club, ou un but encaissé après la 80e minute). Les sanctions suivent l'ordre de grandeur des
 * décisions réelles du Comité disciplinaire belge (amendes de club de 2 500 € à 5 000 €, dont une partie
 * avec sursis ; suspension d'un dirigeant en cas de récidive), rendues environ deux semaines après le match.
 * Rien de ces cas réels n'est affiché : ils calibrent les montants.
 */
import { react, type AgentKind, type Topic } from './agents.ts';
import { roundTo, u } from './world/context.ts';
import { bumpMorale } from './morale.ts';
import { cents, formatEuros } from './money.ts';
import { record } from './finance/ledger.ts';
import { applyImage, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { postMessage } from './inbox.ts';
import type { Career } from './career.ts';
import type { Fixture } from './competition/types.ts';
import type { IsoDate } from './world/types.ts';

export const REACTION_WINDOW_DAYS = 2;
export const DISCIPLINE_DELAY_DAYS = 14;

export interface PostMatchFx {
  image?: ImageEvent['changes'];
  morale?: number;
}

export interface PostMatchOption {
  id: 'feliciter' | 'soutenir' | 'recadrer' | 'arbitre' | 'silence';
  label: string;
  effect: string;
  fx: PostMatchFx;
}

export interface DisciplineCase {
  fixtureId: string;
  decideOn: IsoDate;
  offence: number;
}

export interface PostMatchState {
  answered: string[];
  cases: DisciplineCase[];
  /** Critiques de l'arbitrage cette saison (récidive). */
  offences: number;
  season: number;
  /** Partie de la dernière amende avec sursis, en euros (tombe en cas de récidive). */
  suspended: number;
  log: { date: IsoDate; fixtureId: string; choice: string; effect: string }[];
}

const eur = (e: number) => formatEuros(cents(e * 100));
function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function postMatchOf(c: Career): PostMatchState {
  c.postMatch ??= { answered: [], cases: [], offences: 0, season: c.season.year, suspended: 0, log: [] };
  if (c.postMatch.season !== c.season.year) Object.assign(c.postMatch, { season: c.season.year, offences: 0, suspended: 0, answered: [] });
  return c.postMatch;
}

function mineScore(c: Career, f: Fixture): { us: number; them: number; side: 'home' | 'away' } {
  const side = f.homeId === c.clubId ? 'home' : 'away';
  const r = f.result!;
  return side === 'home' ? { us: r.homeGoals, them: r.awayGoals, side } : { us: r.awayGoals, them: r.homeGoals, side };
}

/** Match contesté : défaite ou nul, avec un rouge contre le club ou un but encaissé après la 80e. */
export function contested(c: Career, f: Fixture): boolean {
  if (!f.result) return false;
  const { us, them, side } = mineScore(c, f);
  if (us > them) return false;
  return f.result.events.some((e) => (e.type === 'red' && e.side === side) || (e.type === 'goal' && e.side !== side && e.minute >= 80));
}

function fxText(fx: PostMatchFx): string {
  const lab: Record<string, string> = { public: 'public', sponsors: 'sponsors', media: 'médias', ultras: 'ultras', official: 'supporters officiels', subscribers: 'abonnés' };
  const sign = (v: number) => `${v > 0 ? '+' : ''}${v}`;
  const parts: string[] = [];
  if (fx.morale) parts.push(`moral des joueurs ${sign(fx.morale)}`);
  for (const [k, v] of Object.entries(fx.image ?? {})) parts.push(`${lab[k] ?? k} ${sign(v!)}`);
  const t = parts.join(', ');
  return t ? `${t[0]!.toUpperCase()}${t.slice(1)}.` : 'Aucun effet.';
}

/** Dernier match du club joué depuis moins de 2 jours et sans réaction. */
export function reactionFixture(c: Career): Fixture | null {
  if (c.phase !== 'season') return null;
  const s = postMatchOf(c);
  const d = c.world.currentDate;
  const mine = c.season.fixtures.filter((f) => f.result && (f.homeId === c.clubId || f.awayId === c.clubId) && f.date <= d && d <= addDays(f.date, REACTION_WINDOW_DAYS));
  const last = mine.sort((a, b) => b.date.localeCompare(a.date))[0];
  return last && !s.answered.includes(last.id) ? last : null;
}

export function reactionOptions(c: Career, f: Fixture): PostMatchOption[] {
  const { us, them } = mineScore(c, f);
  const s = postMatchOf(c);
  const o = (id: PostMatchOption['id'], label: string, fx: PostMatchFx, extra = ''): PostMatchOption => ({ id, label, fx, effect: `${fxText(fx)}${extra}` });
  const out: PostMatchOption[] = [];
  if (us > them) {
    out.push(o('feliciter', 'Descendre féliciter le vestiaire', { morale: 3, image: { public: 1 } }));
    out.push(o('recadrer', 'Rester exigeant : « rien n’est gagné »', { morale: -1, image: { media: 1, official: 1 } }));
  } else {
    out.push(o('soutenir', 'Soutenir le groupe publiquement', { morale: 2, image: { media: 1, ultras: -1 } }));
    out.push(o('recadrer', 'Recadrer les joueurs dans le vestiaire', { morale: -3, image: { official: 2, ultras: 2 } }));
  }
  if (contested(c, f)) {
    const fine = roundTo(u(s.offences === 0 ? 2_500 : 5_000), 100);
    const risk = s.offences === 0
      ? ` Comité disciplinaire : amende probable d’environ ${eur(fine)} pour le club.`
      : ` Récidive : amende d’environ ${eur(fine)} (dont la moitié avec sursis), sursis précédent révoqué, et une suspension pour vous.`;
    out.push(o('arbitre', 'Critiquer l’arbitrage devant la presse', { image: { ultras: 3, official: 2, media: -2, sponsors: -1 }, morale: 1 }, risk));
  }
  out.push(o('silence', 'Quitter le stade sans un mot', {}));
  return out;
}

export function reactAfterMatch(c: Career, fixtureId: string, optionId: PostMatchOption['id']): string {
  const s = postMatchOf(c);
  const f = c.season.fixtures.find((x) => x.id === fixtureId);
  if (!f?.result || (f.homeId !== c.clubId && f.awayId !== c.clubId)) throw new Error('Match inconnu');
  if (s.answered.includes(fixtureId)) throw new Error('Vous avez déjà réagi à ce match');
  const opt = reactionOptions(c, f).find((x) => x.id === optionId);
  if (!opt) throw new Error('Réaction impossible après ce match');
  const w = c.world;
  const d = w.currentDate;
  s.answered.push(fixtureId);
  if (s.answered.length > 60) s.answered.splice(0, s.answered.length - 60);
  if (opt.fx.image) applyImage(imageOf(c), d, 'Réaction d’après-match', opt.fx.image);
  if (opt.fx.morale) for (const pid of w.clubs[c.clubId]!.playerIds) {
    const p = w.players[pid]!;
    p.morale = bumpMorale(p.morale, opt.fx.morale);
  }
  if (optionId === 'arbitre') {
    s.offences++;
    s.cases.push({ fixtureId, decideOn: addDays(d, DISCIPLINE_DELAY_DAYS), offence: s.offences });
  }
  s.log.unshift({ date: d, fixtureId, choice: opt.label, effect: opt.effect });
  if (s.log.length > 30) s.log.length = 30;
  // Phase 5 : les personnages concernés retiennent la réaction du président.
  const who: Record<PostMatchOption['id'], [AgentKind, number, Topic?][]> = {
    soutenir: [['COACH', 2], ['star', 2], ['veteran', 2]],
    feliciter: [['COACH', 1], ['star', 2], ['prospect', 1]],
    recadrer: [['COACH', -2, 'prudence'], ['star', -3, 'prudence'], ['veteran', -1, 'prudence']],
    arbitre: [['DAF', -2, 'prudence']],
    silence: [],
  };
  for (const [k, delta, topic] of who[optionId] ?? []) react(c, k, delta, `Après le match : « ${opt.label} ».`, topic);
  return opt.effect;
}

/** Tour quotidien : décisions du Comité disciplinaire arrivées à échéance. */
export function postMatchDaily(c: Career): void {
  const s = c.postMatch;
  if (!s?.cases.length) return;
  const d = c.world.currentDate;
  const due = s.cases.filter((x) => x.decideOn <= d);
  if (!due.length) return;
  s.cases = s.cases.filter((x) => x.decideOn > d);
  for (const k of due) {
    let pay: number, text: string;
    if (k.offence === 1) {
      pay = roundTo(u(2_500), 100);
      text = `Le Comité disciplinaire inflige au club une amende de ${eur(pay)} pour vos propos sur l’arbitrage. Le club accepte la sanction.`;
      s.suspended = 0;
    } else {
      const revoked = s.suspended;
      const half = roundTo(u(2_500), 100);
      pay = half + revoked;
      s.suspended = half;
      text = `Récidive : amende de ${eur(half * 2)} dont ${eur(half)} avec sursis${revoked ? `, et le sursis précédent de ${eur(revoked)} tombe` : ''}. Vous êtes suspendu de toute fonction officielle pour le prochain match.`;
    }
    record(c.world, c.clubId, { date: d, category: 'operations', cash: cents(-pay * 100), pnl: cents(-pay * 100), label: 'Amende du Comité disciplinaire (propos sur l’arbitrage)' });
    applyImage(imageOf(c), d, 'Sanction disciplinaire', { media: -1 });
    postMessage(c, { kind: 'finance', title: 'Comité disciplinaire : décision', body: `${text} Montant payé : ${eur(pay)}.` });
  }
}
