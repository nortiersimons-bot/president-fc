/**
 * Vie de l'équipe d'une semaine et d'une saison à l'autre : moral qui suit les résultats et le temps de jeu, promesses
 * tenues ou non, effectifs adverses qui se renouvellent, remise en ordre des parties abîmées.
 *
 * Réglages du jeu : le moral revient peu à peu vers un niveau normal (celui des adversaires) ; les bonnes et les
 * mauvaises nouvelles s'usent, elles ne s'additionnent pas pendant des saisons.
 */
import { Rng } from '../rng.ts';
import { weekday } from '../world/dates.ts';
import { generatePlayer } from '../world/generate.ts';
import { seriesOf } from '../pyramid/build.ts';
import { rangHabituel } from '../pyramid/moves.ts';
import { playerAbility, POSITION_WEIGHTS } from '../world/positions.ts';
import { ageDe, estPromis, tempsDepuisPromesse } from './mercato.ts';
import type { AttributeKey, Position } from '../world/types.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
/** Moral d'un groupe sans histoire : la moyenne des joueurs des autres clubs. */
const MORAL_NORMAL = 70;
/** Part de l'écart au moral normal qui disparaît chaque semaine. */
const RETOUR = 0.12;

/** Un résultat se sent dans le groupe, surtout chez ceux qui ont joué. */
export function moralApresMatch(p: Partie, pour: number, contre: number, joueurs: ReadonlySet<string>): void {
  const d = pour > contre ? 3 : pour < contre ? -3 : 0;
  if (!d) return;
  for (const id of p.squads[p.clubId] ?? []) {
    const j = p.players[id];
    if (j) j.morale = clamp(j.morale + (joueurs.has(id) ? d : d / 2));
  }
}

/** Une promesse n'est pas tenue : assez de matchs depuis, et trop peu de minutes pour le rôle promis. */
export function promesseTrahie(p: Partie, id: string): boolean {
  const role = p.mercato?.promesses[id];
  if (role !== 'titulaire' && role !== 'rotation') return false;
  const j = p.players[id];
  if (!j || j.injuryDays > 0 || !estPromis(p, id)) return false;
  const { matchs, part } = tempsDepuisPromesse(p, id);
  return matchs >= 5 && part < (role === 'titulaire' ? 0.45 : 0.12);
}

/** Chaque jour : le lundi, le moral se tasse ; le premier lundi du mois, on rappelle les promesses oubliées. */
export function equipeJour(p: Partie): void {
  if (weekday(p.date) !== 1) return;
  const enSaison = p.matchs.length >= 5;
  const minutes: Record<string, number> = {};
  for (const m of p.matchs) {
    const cote = m.homeId === p.clubId ? 'home' : 'away';
    for (const l of m.result.players) if (l.side === cote) minutes[l.playerId] = (minutes[l.playerId] ?? 0) + l.minutes;
  }
  const total = Math.max(1, p.matchs.length * 90);
  const debutDeMois = Number(p.date.slice(8)) <= 7;
  for (const id of p.squads[p.clubId] ?? []) {
    const j = p.players[id];
    if (!j) continue;
    const part = Math.min(1, ((minutes[id] ?? 0) + (p.reserve?.minutes[id] ?? 0) * 0.5) / total);
    const cible = MORAL_NORMAL + (enSaison ? (part - 0.5) * 16 : 0);
    j.morale = clamp(j.morale + (cible - j.morale) * RETOUR);
    if (!debutDeMois || !promesseTrahie(p, id)) continue;
    j.morale = clamp(j.morale - 10);
    const v = assurerVestiaire(p);
    v.ambiance = clamp(v.ambiance - 2);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${j.firstName} ${j.lastName} vous rappelle votre promesse : vous lui aviez parlé d’une place ${p.mercato!.promesses[id] === 'titulaire' ? 'de titulaire' : 'dans la rotation'}. Le vestiaire l’a entendu.` });
  }
}

/** Coup de pouce que l'entraîneur accepte de donner aux joueurs à qui le président a promis du temps de jeu. */
export function faveurs(p: Partie): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of p.squads[p.clubId] ?? []) {
    const role = p.mercato?.promesses[id];
    if (!role || !estPromis(p, id)) continue;
    if (role === 'titulaire') out[id] = 0.8;
    else if (role === 'rotation' && tempsDepuisPromesse(p, id).part < 0.25) out[id] = 0.8;
  }
  return out;
}

/** Les quatorze meilleurs d'un noyau dépassent la force annoncée du club d'environ ce montant. */
export const ECART_NOYAU = 0.6;

/** Moyenne des quatorze meilleurs. */
function meilleurs(p: Partie, ids: string[]): number {
  const l = ids.map((id) => playerAbility(p.players[id]!)).sort((a, b) => b - a).slice(0, 14);
  return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
}

/** Monte ou baisse un peu tout un noyau, pour que ses quatorze meilleurs atteignent la force voulue. */
function recaler(p: Partie, ids: string[], cible: number, rng: Rng): void {
  for (let tour = 0; tour < 4; tour++) {
    const d = cible - meilleurs(p, ids);
    if (Math.abs(d) < 0.08) return;
    const bas = Math.floor(d);
    for (const id of ids) {
      const j = p.players[id]!;
      for (const k of Object.keys(POSITION_WEIGHTS[j.position]) as AttributeKey[]) j.attributes[k] = clamp(j.attributes[k] + bas + (rng.chance(d - bas) ? 1 : 0), 1, 20);
      j.potential = Math.round(clamp(Math.max(j.potential + d, playerAbility(j)), 1, 20) * 10) / 10;
    }
  }
}

/**
 * L'été, les autres clubs de la série se renouvellent aussi : des anciens arrêtent, quelques joueurs partent, d'autres
 * arrivent. `niveaux` : force de chaque club avant l'été. Chaque club garde à peu près son rang, avec une part de
 * hasard et un lent retour vers sa place habituelle : la division garde donc le même niveau d'année en année.
 */
export function renouvelerAdversaires(p: Partie, niveaux: Record<string, number>): void {
  for (const [club, ids] of Object.entries(p.squads)) {
    if (club === p.clubId) continue;
    const avant = niveaux[club];
    if (avant === undefined) continue;
    const div = seriesOf(p.pyramid, club)?.level;
    const rng = Rng.fromSeed(`ete:${p.seed}:${p.pyramid.year}:${club}`);
    const cible = div ? avant * 0.7 + (rangHabituel(p.pyramid.clubs[club]!, div) + ECART_NOYAU) * 0.3 + rng.normal(0, 0.35) : avant;
    const reserve = !!p.pyramid.clubs[club]?.reserveOf;
    const garde: string[] = [];
    const postes: Position[] = [];
    for (const id of ids) {
      const j = p.players[id];
      if (!j) continue;
      const age = ageDe(j, p.date);
      const arret = age >= 37 ? 1 : age >= 33 ? 0.25 + (age - 33) * 0.2 : 0;
      if (rng.chance(reserve && age > 23 ? 0.9 : Math.max(arret, 0.14))) { postes.push(j.position); delete p.players[id]; } else garde.push(id);
    }
    // Les recrues de l'hiver ont gonflé certains noyaux : on ne remplace pas au-delà de vingt-quatre joueurs.
    const actuel = garde.length ? meilleurs(p, garde) : cible;
    const niveau = cible - 0.5 + clamp((cible - actuel) * 2.5, -3, 1.5);
    for (const poste of postes.slice(0, Math.max(0, 24 - garde.length))) {
      const pid = `j-${p.nextPlayer++}`;
      const j = generatePlayer(rng, pid, poste, niveau, p.date, club, reserve ? [17, 21] : [18, 31]);
      // Les vrais espoirs se repèrent dans les écoles et chez les recruteurs : ici, des joueurs du niveau de la division.
      j.potential = Math.min(j.potential, Math.max(playerAbility(j), cible) + 0.6);
      p.players[pid] = j;
      garde.push(pid);
    }
    p.squads[club] = garde;
    recaler(p, garde, cible, rng);
  }
}

/** Remet en ordre une partie où un joueur a disparu de la base alors qu'il était encore dans un noyau ou sur une liste. */
export function reparerEffectifs(p: Partie): void {
  for (const [club, ids] of Object.entries(p.squads ?? {})) {
    if (ids.some((id) => !p.players[id])) p.squads[club] = ids.filter((id) => p.players[id]);
  }
  if (p.mercato) p.mercato.candidats = p.mercato.candidats.filter((c) => p.players[c.playerId]);
  if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((id) => (id && p.players[id] ? id : ''));
}
