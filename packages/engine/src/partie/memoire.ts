/**
 * La mémoire du club : chaque joueur passé par l'équipe première (matchs, buts, saisons), les légendes, les records
 * et la vitrine des trophées. Les anciens peuvent revenir : comme entraîneur ou comme bénévole.
 */
import { Rng } from '../rng.ts';
import type { MatchJoue, Partie } from './types.ts';
import { arrive } from './benevoles.ts';

export interface Ancien { nom: string; poste: string; matchs: number; buts: number; saisons: number[]; parti?: number; revenu?: string }
export interface Record_ { valeur: number; texte: string; date: string }
export interface Trophee { annee: number; titre: string }

export interface Memoire {
  joueurs: Record<string, Ancien>;
  records: Partial<Record<'victoire' | 'affluence' | 'serie' | 'buteurSaison' | 'place' | 'buteurHistoire' | 'capes' | 'jeune' | 'points' | 'defaite', Record_>>;
  trophees: Trophee[];
  /** Série de victoires en cours (championnat et coupe). */
  serie: number;
  depuis: number;
}

export function assurerMemoire(p: Partie): Memoire {
  return (p.memoire ??= { joueurs: {}, records: {}, trophees: [], serie: 0, depuis: p.pyramid.year });
}

function battre(m: Memoire, cle: keyof Memoire['records'], valeur: number, texte: string, date: string, plusPetit = false): boolean {
  const r = m.records[cle];
  if (r && (plusPetit ? valeur >= r.valeur : valeur <= r.valeur)) return false;
  m.records[cle] = { valeur, texte, date };
  return !!r;
}

/** Après chaque match du club. */
export function memoireApresMatch(p: Partie, mj: MatchJoue): string[] {
  const m = assurerMemoire(p);
  const notes: string[] = [];
  const dom = mj.homeId === p.clubId;
  const cote = dom ? 'home' : 'away';
  const r = mj.result;
  const adv = p.pyramid.clubs[dom ? mj.awayId : mj.homeId]?.short ?? '?';
  for (const l of r.players) {
    if (l.side !== cote || l.minutes <= 0) continue;
    const j = p.players[l.playerId];
    if (!j) continue;
    const a = (m.joueurs[l.playerId] ??= { nom: `${j.firstName} ${j.lastName}`, poste: j.position, matchs: 0, buts: 0, saisons: [] });
    a.matchs++;
    if (!a.saisons.includes(p.pyramid.year)) a.saisons.push(p.pyramid.year);
    if (a.matchs === 100 || a.matchs === 200) notes.push(`${a.nom} dispute son ${a.matchs}e match avec le club.`);
    const rc = m.records.capes;
    if (!rc || a.matchs > rc.valeur) {
      const nouveau = !!rc && !rc.texte.startsWith(a.nom);
      m.records.capes = { valeur: a.matchs, texte: `${a.nom} (${a.matchs} matchs)`, date: mj.date };
      if (nouveau && a.matchs >= 30) notes.push(`${a.nom} devient le joueur le plus capé de l’histoire du club (${a.matchs} matchs).`);
    }
  }
  for (const e of r.events) {
    if (e.type !== 'goal' || e.side !== cote) continue;
    const a = m.joueurs[e.playerId];
    if (!a) continue;
    a.buts++;
    if (a.buts === 50 || a.buts === 100) notes.push(`${a.nom} marque son ${a.buts}e but pour le club.`);
    // Meilleur buteur de l'histoire : la nouvelle tombe quand un autre joueur prend la tête.
    const rb = m.records.buteurHistoire;
    if (!rb || a.buts > rb.valeur) {
      const nouveau = !!rb && !rb.texte.startsWith(a.nom);
      m.records.buteurHistoire = { valeur: a.buts, texte: `${a.nom} (${a.buts} buts)`, date: mj.date };
      if (nouveau && a.buts >= 10) notes.push(`${a.nom} devient le meilleur buteur de l’histoire du club (${a.buts} buts).`);
    }
    const jp = p.players[e.playerId];
    if (jp) {
      const age = Math.floor((Date.parse(mj.date) - Date.parse(jp.birthDate)) / (365.25 * 864e5));
      if (age >= 14 && battre(m, 'jeune', age, `${a.nom}, ${age} ans`, mj.date, true)) notes.push(`${a.nom} devient, à ${age} ans, le plus jeune buteur de l’histoire du club.`);
    }
  }
  const [pour, contre] = dom ? [r.homeGoals, r.awayGoals] : [r.awayGoals, r.homeGoals];
  m.serie = pour > contre ? m.serie + 1 : 0;
  if (pour - contre >= 3 && battre(m, 'victoire', pour - contre, `${pour}-${contre} contre ${adv}`, mj.date)) notes.push(`Plus large victoire de l’histoire du club : ${pour}-${contre} contre ${adv}.`);
  if (contre - pour >= 3 && battre(m, 'defaite', contre - pour, `${pour}-${contre} contre ${adv}`, mj.date)) notes.push(`Plus lourde défaite de l’histoire du club : ${pour}-${contre} contre ${adv}.`);
  if (m.serie >= 3 && battre(m, 'serie', m.serie, `${m.serie} victoires de suite`, mj.date)) notes.push(`Record du club : ${m.serie} victoires de suite.`);
  if (dom && p.vie && battre(m, 'affluence', p.vie.derniereAffluence, `${p.vie.derniereAffluence.toLocaleString('fr-BE')} spectateurs contre ${adv}`, mj.date)) notes.push(`Record d’affluence : ${p.vie.derniereAffluence} spectateurs.`);
  return notes;
}

/** Fin de saison : trophées, meilleure place, meilleur buteur de la saison ; les joueurs partis deviennent des anciens. */
export function memoireFinSaison(p: Partie, o: { position: number; serie: string; level: number; issue: string; coupes: string[] }): void {
  const m = assurerMemoire(p);
  const an = p.pyramid.year;
  if (o.position === 1) m.trophees.push({ annee: an, titre: `Champion de ${o.serie}` });
  else if (o.issue === 'montée') m.trophees.push({ annee: an, titre: `Montée depuis ${o.serie}` });
  for (const c of o.coupes) m.trophees.push({ annee: an, titre: c });
  // Meilleure place : la plus haute division d'abord, puis le rang.
  const score = o.level * 100 + o.position;
  const pts = p.historique.at(-1)?.points;
  if (pts !== undefined && o.level) battre(m, 'points', pts, `${pts} points en ${o.serie} (${an}-${String(an + 1).slice(2)})`, p.date);
  battre(m, 'place', score, `${o.position}e en ${o.serie} (${an}-${String(an + 1).slice(2)})`, p.date, true);
  const buts: Record<string, number> = {};
  for (const mj of p.matchs) for (const e of mj.result.events) if (e.type === 'goal' && e.side === (mj.homeId === p.clubId ? 'home' : 'away')) buts[e.playerId] = (buts[e.playerId] ?? 0) + 1;
  const top = Object.entries(buts).sort((a, b) => b[1] - a[1])[0];
  if (top) battre(m, 'buteurSaison', top[1], `${m.joueurs[top[0]]?.nom ?? '?'} (${top[1]} buts, ${an}-${String(an + 1).slice(2)})`, p.date);
  const noyau = new Set(p.squads[p.clubId] ?? []);
  for (const [id, a] of Object.entries(m.joueurs)) if (!noyau.has(id) && a.parti === undefined) a.parti = an;
}

/** Les légendes : les anciens et actuels joueurs avec le plus de matchs, puis de buts. */
export function legendes(p: Partie, n = 8): (Ancien & { id: string; legende: boolean })[] {
  const m = assurerMemoire(p);
  return Object.entries(m.joueurs).map(([id, a]) => ({ id, ...a, legende: a.matchs >= 100 || a.buts >= 40 }))
    .sort((a, b) => b.matchs + b.buts * 2 - (a.matchs + a.buts * 2)).slice(0, n);
}

/** Un ancien du club revient comme bénévole (une fois par saison, au plus). */
export function retourAncien(p: Partie): string | null {
  const m = assurerMemoire(p);
  const cands = Object.entries(m.joueurs).filter(([, a]) => a.parti !== undefined && !a.revenu && a.matchs >= 40);
  if (!cands.length) return null;
  const rng = Rng.fromSeed(`ancien:${p.seed}:${p.pyramid.year}`);
  if (!rng.chance(0.5)) return null;
  const [, a] = rng.pick(cands);
  a.revenu = p.date;
  const b = arrive(p, rng, 'ancien joueur du club', 'pilier', 'terrain');
  b.nom = a.nom;
  b.motivation = 90;
  return `${a.nom}, ${a.matchs} matchs et ${a.buts} buts sous nos couleurs, revient au club comme bénévole.`;
}
