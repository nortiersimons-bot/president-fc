/**
 * Coupes (coupe de la province, coupe de Belgique), matchs amicaux d'été et météo des jours de match.
 *
 * Calendrier (réglages du jeu calés sur le réel) : premiers tours de coupe de Belgique et de coupe provinciale les
 * dimanches de fin juillet et d'août ; tours suivants en semaine ; les clubs de division inférieure reçoivent ;
 * les clubs des divisions supérieures entrent au fil des tours (D2 amateur, D1 amateur, Challenger, Pro League).
 */
import { enFrance } from '../pyramid/france.ts';
import { essaisAmical } from './encheres.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie, MatchJoue } from './types.ts';
import { assurerVie, mouvement, niveau, type Resultat } from './vie.ts';

export type IdCoupe = 'province' | 'belgique';

export interface Paire { home: string; away: string }

export interface Tour { date: string; nom: string }

export interface EtapeParcours { tour: string; adversaire: string; domicile: boolean; pour: number; contre: number; tab?: [number, number]; qualifie: boolean }

export interface Coupe {
  id: IdCoupe;
  nom: string;
  /** Clubs encore en lice (avant le prochain tour). */
  restants: string[];
  /** Entrées prévues par numéro de tour. */
  entrees: Record<number, string[]>;
  tour: number;
  dates: string[];
  /** Tirage du prochain tour. */
  tirage: Paire[];
  /** Club exempté au prochain tour (nombre impair). */
  exempt: string | null;
  inscrit: boolean;
  elimine: boolean;
  parcours: EtapeParcours[];
  vainqueur?: string;
}

export interface Amical { date: string; adversaire: string; domicile: boolean; pour?: number; contre?: number }

export interface Coupes { annee: number; liste: Coupe[]; amicaux: Amical[] }

export type Meteo = 'soleil' | 'nuages' | 'pluie' | 'vent' | 'froid' | 'neige';
export const METEO: Record<Meteo, { nom: string; public: number }> = {
  soleil: { nom: 'Ensoleillé', public: 1.08 }, nuages: { nom: 'Nuageux', public: 1 }, pluie: { nom: 'Pluie', public: 0.8 },
  vent: { nom: 'Grand vent', public: 0.9 }, froid: { nom: 'Froid sec', public: 0.88 }, neige: { nom: 'Neige', public: 0.6 },
};

/** Météo d'un jour (stable), selon la saison belge. */
export function meteoDu(p: Partie, date: string): { type: Meteo; temperature: number } {
  const rng = Rng.fromSeed(`meteo:${p.seed}:${date}`);
  const mois = Number(date.slice(5, 7));
  const moy: Record<number, number> = { 1: 3, 2: 4, 3: 7, 4: 10, 5: 14, 6: 17, 7: 19, 8: 19, 9: 15, 10: 11, 11: 7, 12: 4 };
  const temperature = Math.round(moy[mois]! + rng.normal(0, 3.5));
  const hiver = mois === 12 || mois <= 2;
  const r = rng.next();
  let type: Meteo;
  if (hiver && temperature <= 1 && r < 0.25) type = 'neige';
  else if (hiver && temperature <= 3 && r < 0.45) type = 'froid';
  else if (r < 0.42) type = 'pluie';
  else if (r < 0.52) type = 'vent';
  else if (r < 0.78 || (hiver && r < 0.9)) type = 'nuages';
  else type = 'soleil';
  return { type, temperature };
}

function dimancheSuivant(d: string): string {
  let x = d;
  while (weekday(x) !== 0) x = addDays(x, 1);
  return x;
}
function mercrediSuivant(d: string): string {
  let x = d;
  while (weekday(x) !== 3) x = addDays(x, 1);
  return x;
}

/** Coupe régionale française : en semaine, jamais le jour d'un tour de Coupe de France. */
const datesRegionales = (annee: number): string[] => [`${annee}-09-09`, `${annee}-09-23`, `${annee}-10-14`, `${annee}-11-11`, `${annee}-11-25`, `${annee + 1}-03-03`, `${annee + 1}-03-17`, `${annee + 1}-04-07`, `${annee + 1}-05-05`].map(mercrediSuivant);

/** En P1, le club joue aussi la Coupe de Belgique : ses tours provinciaux d'été passent au mercredi. */
const datesDecalees = (annee: number): string[] => datesCoupe(annee, 'province').map((d, k) => (k < 4 ? addDays(d, 3) : d));

/** Dates des tours : dimanches d'été, puis mercredis. */
function datesCoupe(annee: number, id: IdCoupe): string[] {
  const d = dimancheSuivant(`${annee}-07-24`);
  const ete = [d, addDays(d, 7), addDays(d, 14), addDays(d, 21), addDays(d, 28)];
  const semaine = id === 'belgique'
    ? [`${annee}-09-30`, `${annee}-10-28`, `${annee}-12-02`, `${annee + 1}-01-13`, `${annee + 1}-02-10`, `${annee + 1}-04-21`]
    : [`${annee}-09-23`, `${annee}-10-21`, `${annee}-11-18`, `${annee + 1}-03-17`, `${annee + 1}-04-14`, `${annee + 1}-05-05`];
  return [...(id === 'belgique' ? ete : ete.slice(0, 4)), ...semaine.map(mercrediSuivant)];
}

function clubsDeNiveaux(p: Partie, min: number, max: number, province?: string): string[] {
  const out: string[] = [];
  for (const s of Object.values(p.pyramid.series)) {
    if (s.level < min || s.level > max) continue;
    if (province && s.province !== province) continue;
    for (const id of s.clubIds) if (!p.pyramid.clubs[id]!.reserveOf && !p.pyramid.clubs[id]!.u23) out.push(id);
  }
  return out;
}

export function niveauClub(p: Partie, id: string): number {
  for (const s of Object.values(p.pyramid.series)) if (s.clubIds.includes(id)) return s.level;
  return 9;
}

/** Début de saison : inscriptions et premier tirage. */
export function coupesNouvelleSaison(p: Partie): void {
  const annee = p.pyramid.year;
  const l = niveau(p);
  const liste: Coupe[] = [];
  const prov = p.pyramid.series[p.seriesId]!.province;
  if (prov && l >= 6) {
    const clubs = clubsDeNiveaux(p, 6, 9, prov);
    liste.push(nouvelleCoupe(p, 'province', enFrance(p) ? 'Coupe de la ligue régionale' : 'Coupe de la province', { 0: clubs }, enFrance(p) ? datesRegionales(annee) : l === 6 ? datesDecalees(annee) : datesCoupe(annee, 'province')));
  }
  if (enFrance(p)) {
    // La Coupe de France est ouverte à tous, du district à la Ligue 1.
    const entrees: Record<number, string[]> = { 0: clubsDeNiveaux(p, 6, 9), 1: clubsDeNiveaux(p, 5, 5), 2: clubsDeNiveaux(p, 4, 4), 3: clubsDeNiveaux(p, 3, 3), 4: clubsDeNiveaux(p, 2, 2), 5: clubsDeNiveaux(p, 1, 1) };
    liste.push(nouvelleCoupe(p, 'belgique', 'Coupe de France', entrees, datesCoupe(annee, 'belgique')));
  } else if (l <= 6) {
    const entrees: Record<number, string[]> = {
      0: [...clubsDeNiveaux(p, 5, 6)], 2: clubsDeNiveaux(p, 4, 4), 3: clubsDeNiveaux(p, 3, 3), 4: clubsDeNiveaux(p, 2, 2), 5: clubsDeNiveaux(p, 1, 1),
    };
    liste.push(nouvelleCoupe(p, 'belgique', 'Coupe de Belgique', entrees, datesCoupe(annee, 'belgique')));
  }
  p.coupes = { annee, liste, amicaux: [] };
  for (const c of liste) tirer(p, c);
}

function nouvelleCoupe(p: Partie, id: IdCoupe, nom: string, entrees: Record<number, string[]>, dates: string[]): Coupe {
  const inscrit = Object.values(entrees).some((l) => l.includes(p.clubId));
  return { id, nom, restants: [], entrees, tour: 0, dates, tirage: [], exempt: null, inscrit, elimine: !inscrit, parcours: [] };
}

export function nomTour(c: Coupe, k = c.tour): string {
  // Après le tirage, les clubs qui entrent à ce tour sont déjà dans `restants`.
  const n = k === c.tour ? c.restants.length : c.restants.length + (c.entrees[k]?.length ?? 0);
  if (n <= 2) return 'finale';
  if (n <= 4) return 'demi-finales';
  if (n <= 8) return 'quarts de finale';
  if (n <= 16) return 'huitièmes de finale';
  if (n <= 32) return 'seizièmes de finale';
  if (n <= 64) return 'trente-deuxièmes de finale';
  return k === 0 ? '1er tour' : `${k + 1}e tour`;
}

/** Tirage du tour suivant : le club de division inférieure reçoit. */
function tirer(p: Partie, c: Coupe): void {
  const entrants = [...c.restants, ...(c.entrees[c.tour] ?? [])];
  c.restants = entrants;
  if (entrants.length <= 1) { c.tirage = []; c.exempt = null; if (entrants[0]) c.vainqueur = entrants[0]; return; }
  const rng = Rng.fromSeed(`tirage:${p.seed}:${c.id}:${p.pyramid.year}:${c.tour}`);
  const melange = rng.shuffle([...entrants]);
  // Nombre impair : un club passe sans jouer (jamais celui du joueur, pour ne pas frustrer).
  c.exempt = null;
  if (melange.length % 2 === 1) {
    const idx = melange.findIndex((x) => x !== p.clubId);
    c.exempt = melange.splice(idx, 1)[0]!;
  }
  c.tirage = [];
  for (let i = 0; i < melange.length; i += 2) {
    const a = melange[i]!, b = melange[i + 1]!;
    const la = niveauClub(p, a), lb = niveauClub(p, b);
    const aRecoit = la > lb || (la === lb && rng.chance(0.5));
    c.tirage.push(aRecoit ? { home: a, away: b } : { home: b, away: a });
  }
  if (!c.dates[c.tour]) c.dates[c.tour] = mercrediSuivant(addDays(c.dates[c.tour - 1] ?? `${p.pyramid.year}-09-01`, 14));
}

/** Prochain match de coupe du club (date, adversaire), s'il est encore en lice. */
export function prochainMatchCoupe(p: Partie): { coupe: Coupe; date: string; paire: Paire } | null {
  let best: { coupe: Coupe; date: string; paire: Paire } | null = null;
  for (const c of p.coupes?.liste ?? []) {
    if (c.elimine || c.vainqueur) continue;
    const paire = c.tirage.find((x) => x.home === p.clubId || x.away === p.clubId);
    const date = c.dates[c.tour];
    if (!paire || !date) continue;
    if (!best || date < best.date) best = { coupe: c, date, paire };
  }
  return best;
}

function scoreLeger(rng: Rng, fh: number, fa: number): [number, number] {
  const d = (fh - fa) * 0.2;
  return [rng.poisson(Math.max(0.25, 1.45 + d + 0.15)), rng.poisson(Math.max(0.25, 1.25 - d))];
}

/**
 * Joue les tours de coupe du jour. Le match du club est joué par `jouerClub` (moteur complet) ; les autres sont tirés
 * selon la force des clubs.
 */
export function jouerCoupesDuJour(
  p: Partie,
  jouerClub: (c: Coupe, paire: Paire) => MatchJoue,
): MatchJoue | undefined {
  let mien: MatchJoue | undefined;
  for (const c of p.coupes?.liste ?? []) {
    if (c.vainqueur || c.dates[c.tour] !== p.date) continue;
    const rng = Rng.fromSeed(`coupe:${p.seed}:${c.id}:${p.pyramid.year}:${c.tour}`);
    const qualifies: string[] = c.exempt ? [c.exempt] : [];
    const nom = nomTour(c);
    for (const paire of c.tirage) {
      if (paire.home === p.clubId || paire.away === p.clubId) {
        const m = jouerClub(c, paire);
        mien = m;
        const r = m.result;
        const dom = paire.home === p.clubId;
        const gagneHome = r.homeGoals > r.awayGoals || (r.homeGoals === r.awayGoals && !!r.penalties && r.penalties.home > r.penalties.away);
        const qualif = dom ? gagneHome : !gagneHome;
        qualifies.push(gagneHome ? paire.home : paire.away);
        c.parcours.push({
          tour: nom, adversaire: dom ? paire.away : paire.home, domicile: dom, pour: dom ? r.homeGoals : r.awayGoals, contre: dom ? r.awayGoals : r.homeGoals,
          ...(r.penalties ? { tab: (dom ? [r.penalties.home, r.penalties.away] : [r.penalties.away, r.penalties.home]) as [number, number] } : {}), qualifie: qualif,
        });
        if (!qualif) c.elimine = true;
        continue;
      }
      const fh = p.pyramid.clubs[paire.home]!.strength + 0.3, fa = p.pyramid.clubs[paire.away]!.strength;
      const [gh, ga] = scoreLeger(rng, fh, fa);
      qualifies.push(gh > ga ? paire.home : gh < ga ? paire.away : rng.chance(0.5) ? paire.home : paire.away);
    }
    c.restants = qualifies;
    c.tour++;
    tirer(p, c);
    if (c.vainqueur) {
      const v = p.pyramid.clubs[c.vainqueur]!;
      p.nouvelles.push({ date: p.date, type: 'match', texte: c.vainqueur === p.clubId ? `Le club remporte la ${c.nom.toLowerCase()} !` : `${v.name} remporte la ${c.nom.toLowerCase()}.` });
      if (c.vainqueur === p.clubId) {
        const vie = assurerVie(p);
        vie.comite.confiance = Math.min(100, vie.comite.confiance + 15);
      }
    } else if (!c.elimine && c.inscrit) {
      const prochain = prochainMatchCoupe(p);
      if (prochain?.coupe === c) {
        const adv = p.pyramid.clubs[prochain.paire.home === p.clubId ? prochain.paire.away : prochain.paire.home]!;
        p.nouvelles.push({ date: p.date, type: 'match', texte: `${c.nom}, ${nomTour(c)} : tirage contre ${adv.name}.` });
      }
    }
  }
  return mien;
}

/* ---------- Matchs amicaux ---------- */

/** Adversaires possibles pour un amical (clubs proches, de niveau voisin). */
export function adversairesAmicaux(p: Partie): string[] {
  const l = niveau(p);
  const moi = p.pyramid.clubs[p.clubId]!;
  return clubsDeNiveaux(p, Math.max(1, l - 2), Math.min(9, l + 1))
    .filter((id) => id !== p.clubId && p.pyramid.clubs[id]!.wing === moi.wing && (!moi.province || p.pyramid.clubs[id]!.province === moi.province || l <= 5))
    .slice(0, 400)
    .sort((a, b) => (a < b ? -1 : 1));
}

/** Programmer un amical le samedi suivant (en juillet et en août, avant la reprise du championnat). */
export function programmerAmical(p: Partie, adversaire: string, domicile: boolean): Resultat {
  const co = p.coupes;
  if (!co) return { ok: false, texte: 'Pas de saison en cours.' };
  let d = addDays(p.date, 1);
  while (weekday(d) !== 6) d = addDays(d, 1);
  const debut = (p.pyramid.rounds[p.seriesId] ?? [])[0]?.date ?? `${p.pyramid.year}-09-01`;
  if (d >= debut) return { ok: false, texte: 'Le championnat a repris : plus de place pour un amical.' };
  if (co.amicaux.some((a) => a.date === d)) return { ok: false, texte: 'Un amical est déjà prévu ce samedi.' };
  if (co.amicaux.length >= 4) return { ok: false, texte: 'Quatre amicaux, c’est assez pour la préparation.' };
  co.amicaux.push({ date: d, adversaire, domicile });
  return { ok: true, texte: `Amical prévu le samedi ${d.slice(8)}/${d.slice(5, 7)} contre ${p.pyramid.clubs[adversaire]!.name}.` };
}

/** Jour d'amical : résultat, automatismes, forme, un peu de buvette à domicile. */
export function jouerAmicaux(p: Partie): string | null {
  const a = p.coupes?.amicaux.find((x) => x.date === p.date && x.pour === undefined);
  if (!a) return null;
  const rng = Rng.fromSeed(`amical:${p.seed}:${p.date}`);
  const moi = p.pyramid.clubs[p.clubId]!.strength, adv = p.pyramid.clubs[a.adversaire]!.strength;
  const [x, y] = a.domicile ? scoreLeger(rng, moi + 0.3, adv) : scoreLeger(rng, adv + 0.3, moi);
  a.pour = a.domicile ? x : y;
  a.contre = a.domicile ? y : x;
  if (p.terrain) p.terrain.cohesion = Math.min(100, p.terrain.cohesion + 5);
  for (const id of p.squads[p.clubId] ?? []) {
    const j = p.players[id];
    if (!j) continue;
    j.form = Math.max(-5, Math.min(5, Math.round((j.form + 0.5) * 10) / 10));
    j.fatigue = Math.min(100, j.fatigue + 20);
  }
  essaisAmical(p);
  if (a.domicile) mouvement(p, 'buvette', 90 + rng.int(0, 120));
  const texte = `Amical : ${a.pour}-${a.contre} ${a.domicile ? 'contre' : 'à'} ${p.pyramid.clubs[a.adversaire]!.short}.`;
  p.nouvelles.push({ date: p.date, type: 'match', texte });
  return texte;
}

/** Nom lisible de la compétition d'un match du club. */
export function nomCompetition(p: Partie, m: MatchJoue): string {
  if (m.seriesId.startsWith('coupe:')) {
    const c = p.coupes?.liste.find((x) => `coupe:${x.id}` === m.seriesId);
    return c?.nom ?? 'Coupe';
  }
  return p.pyramid.series[m.seriesId]?.name ?? '';
}
