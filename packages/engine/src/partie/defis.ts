/**
 * Défis : un défi de la semaine (avec une petite prime d'un commerçant) et des défis de carrière à débloquer
 * (réputation, points de compétence).
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { enPro } from './grandclub.ts';
import type { MatchJoue, Partie } from './types.ts';
import { affluencePrevue, assurerVie, ECHELLE, mouvement, niveau } from './vie.ts';
import { depenseParVisiteur } from './buvette.ts';
import { assurerCarriere } from './carriere.ts';

export interface DefiCarriere { nom: string; texte: string; reputation: number; point?: boolean; test: (p: Partie) => boolean }

function resultat(p: Partie, m: MatchJoue): { pour: number; contre: number } {
  const dom = m.homeId === p.clubId;
  return dom ? { pour: m.result.homeGoals, contre: m.result.awayGoals } : { pour: m.result.awayGoals, contre: m.result.homeGoals };
}

function serie(p: Partie, ok: (r: { pour: number; contre: number }) => boolean, n: number): boolean {
  const l = p.matchs.filter((m) => !m.seriesId.startsWith('coupe:')).slice(-n);
  return l.length >= n && l.every((m) => ok(resultat(p, m)));
}

export const DEFIS: Record<string, DefiCarriere> = {
  invaincu: { nom: 'Forteresse', texte: 'Rester invaincu cinq matchs de championnat de suite.', reputation: 2, test: (p) => serie(p, (r) => r.pour >= r.contre, 5) },
  murailles: { nom: 'Muraille', texte: 'Trois matchs de championnat de suite sans encaisser.', reputation: 2, test: (p) => serie(p, (r) => r.contre === 0, 3) },
  carton: { nom: 'Festival', texte: 'Gagner un match avec cinq buts d’écart.', reputation: 1, test: (p) => p.matchs.some((m) => { const r = resultat(p, m); return r.pour - r.contre >= 5; }) },
  maillot: { nom: 'Un nom sur le maillot', texte: 'Vendre la poitrine du maillot à un sponsor.', reputation: 2, test: (p) => !!p.vie?.sponsors.some((s) => s.emplacement === 'poitrine') },
  biere: { nom: 'Notre bière', texte: 'Lancer la bière du club.', reputation: 2, test: (p) => !!p.buvette?.cuvee },
  supporters: { nom: 'Les fidèles s’organisent', texte: 'Fonder un club de supporters.', reputation: 2, test: (p) => !!p.supporters?.clubSupporters },
  abonnes: { nom: 'Carte de fidélité', texte: 'Vendre des cartes de saison à la moitié des fidèles.', reputation: 2, test: (p) => !!p.supporters && p.supporters.abonnes >= p.supporters.noyau / 2 && p.supporters.abonnes > 10 },
  ecole: { nom: 'École complète', texte: 'Une équipe dans chaque catégorie de jeunes, des U7 aux U19.', reputation: 3, point: true, test: (p) => (p.jeunes?.equipes.length ?? 0) >= 7 },
  pepite: { nom: 'Formé au club', texte: 'Faire monter une pépite de l’école des jeunes en équipe première.', reputation: 2, test: (p) => (p.jeunes?.montes ?? 0) > 0 },
  benevoles: { nom: 'Une grande famille', texte: 'Compter vingt bénévoles.', reputation: 2, test: (p) => (p.vie?.benevoles.length ?? 0) >= 20 },
  equipements: { nom: 'Stade équipé', texte: 'Installer les six équipements du stade.', reputation: 2, test: (p) => Object.keys(p.stade?.equipements ?? {}).length >= 6 },
  clubhouse: { nom: 'Bâtisseur', texte: 'Porter une installation au plus haut niveau.', reputation: 3, point: true, test: (p) => !!p.stade && Object.values(p.stade.installations).some((i) => i.niveau >= 2) },
  tresor: { nom: 'Bon gestionnaire', texte: 'Avoir en caisse le double de la réserve habituelle à ce niveau.', reputation: 2, test: (p) => !p.bacASable && (p.vie?.caisse ?? 0) >= ECHELLE[niveau(p)]!.caisse * 2 },
  reseau: { nom: 'Club connecté', texte: 'Doubler les abonnés des réseaux du club.', reputation: 1, test: (p) => !!p.courrier && p.courrier.reseau.abonnes >= ECHELLE[niveau(p)]!.spect * 4.4 },
  montee: { nom: 'Ça monte !', texte: 'Monter de division.', reputation: 0, point: true, test: (p) => p.historique.some((h) => h.issue === 'montée') },
  europe: { nom: 'Nuit européenne', texte: 'Jouer un match de coupe d’Europe.', reputation: 4, point: true, test: (p) => !!p.europe?.matchs.some((m) => m.pour !== undefined) },
  sommet: { nom: 'Tout en haut', texte: 'Jouer en D1A avec un club repris en provinciale.', reputation: 6, point: true, test: (p) => (p.historique[0]?.level ?? 0) >= 6 && niveau(p) === 1 },
  titre: { nom: 'Champion de Belgique', texte: 'Finir premier de la D1A.', reputation: 8, point: true, test: (p) => p.historique.some((h) => h.level === 1 && h.position === 1) },
  fidele: { nom: 'Une vie au club', texte: 'Présider le même club dix saisons.', reputation: 4, test: (p) => { const m = p.carriere?.mandats.at(-1); return !!m && !m.fin && p.historique.filter((h) => h.annee >= Number(m.debut.slice(0, 4))).length >= 10; } },
  scenario: { nom: 'Mission accomplie', texte: 'Réussir un scénario.', reputation: 3, point: true, test: (p) => !!p.scenario?.fin?.ok },
  coupe: { nom: 'Vainqueur de coupe', texte: 'Gagner une coupe.', reputation: 0, point: true, test: (p) => !!p.carriere?.palmares.some((x) => /Coupe/.test(x)) },
};

export type TypeHebdo = 'victoire' | 'buvette' | 'publier' | 'zero' | 'public';
export interface DefiSemaine { type: TypeHebdo; debut: string; fin: string; texte: string; prime: number; base: number; cible: number; ok?: boolean }

export interface Defis { reussis: Record<string, string>; semaine: DefiSemaine | null; primes: number }

export function assurerDefis(p: Partie): Defis {
  p.defis ??= { reussis: {}, semaine: null, primes: 0 };
  return p.defis;
}

function prime(p: Partie, rng: Rng): number {
  return Math.round((60 + rng.int(0, 90)) * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45)) / 10) * 10;
}

function nouveauDefi(p: Partie): DefiSemaine | null {
  const rng = Rng.fromSeed(`defi:${p.seed}:${p.date}`);
  const fin = addDays(p.date, 7);
  const matchSemaine = (p.pyramid.rounds[p.seriesId] ?? []).find((r) => r.date > p.date && r.date <= fin && r.matches.some((m) => m[0] === p.clubId || m[1] === p.clubId));
  const domicile = !!matchSemaine?.matches.some((m) => m[0] === p.clubId);
  const avant = p.defis?.semaine?.type;
  let types: TypeHebdo[] = ['publier'];
  if (matchSemaine) types.push('victoire', 'zero');
  if (domicile) types.push(...(enPro(p) ? [] : ['buvette' as const]), 'public');
  // Pas deux fois de suite le même défi.
  if (types.length > 1) types = types.filter((t) => t !== avant);
  const type = rng.pick(types);
  const adversaire = matchSemaine?.matches.find((m) => m[0] === p.clubId || m[1] === p.clubId);
  const attendus = domicile && adversaire ? affluencePrevue(p, adversaire[1]) : 0;
  const e = ECHELLE[niveau(p)]!;
  const v = assurerVie(p);
  const base = type === 'buvette' ? v.bilan.buvette ?? 0 : type === 'publier' ? p.courrier?.reseau.publications.length ?? 0 : p.matchs.length;
  // Cibles atteignables : calées sur le public attendu cette semaine, avec un effort (10 à 15 % de plus).
  void e;
  const cible = type === 'buvette' ? Math.max(50, Math.round(((attendus + 30) * depenseParVisiteur(p) * 1.1) / 10) * 10)
    : type === 'public' ? Math.max(20, Math.round(attendus * 1.12))
    : type === 'publier' ? 2 : 1;
  const textes: Record<TypeHebdo, string> = {
    victoire: 'Gagner le match de la semaine.',
    zero: 'Ne pas encaisser de but cette semaine.',
    buvette: `Faire ${cible.toLocaleString('fr-BE')} € de ventes à la buvette cette semaine.`,
    public: `Attirer ${cible.toLocaleString('fr-BE')} spectateurs au match à domicile.`,
    publier: 'Publier deux fois sur les réseaux du club.',
  };
  return { type, debut: p.date, fin, texte: textes[type], prime: prime(p, rng), base, cible };
}

function reussi(p: Partie, d: DefiSemaine): boolean {
  const nouveaux = p.matchs.slice(d.base).filter((m) => m.date > d.debut && m.date <= d.fin);
  if (d.type === 'victoire') return nouveaux.some((m) => { const r = resultat(p, m); return r.pour > r.contre; });
  if (d.type === 'zero') return nouveaux.length > 0 && nouveaux.every((m) => resultat(p, m).contre === 0);
  if (d.type === 'buvette') return (assurerVie(p).bilan.buvette ?? 0) - d.base >= d.cible;
  if (d.type === 'public') return nouveaux.some((m) => m.homeId === p.clubId) && (p.vie?.derniereAffluence ?? 0) >= d.cible;
  return (p.courrier?.reseau.publications.filter((x) => x.date > d.debut || x.date === d.debut).length ?? 0) >= d.cible;
}

/** Chaque jour : défis de carrière débloqués, défi de la semaine (réussi tout de suite, jugé à la fin). */
export function defisJour(p: Partie): void {
  const d = assurerDefis(p);
  const k = assurerCarriere(p);
  for (const [id, def] of Object.entries(DEFIS)) {
    if (d.reussis[id] || !def.test(p)) continue;
    d.reussis[id] = p.date;
    k.reputation = Math.min(100, k.reputation + def.reputation);
    if (def.point) k.points++;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Défi réussi : ${def.nom}${def.point ? ' (un point de compétence)' : ''}.` });
  }
  const s = d.semaine;
  if (s && s.ok === undefined) {
    if (reussi(p, s)) {
      s.ok = true;
      mouvement(p, 'sponsors', s.prime);
      d.primes += s.prime;
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Défi de la semaine réussi : un commerçant offre ${s.prime} €.` });
    } else if (p.date >= s.fin) s.ok = false;
  }
  if (weekday(p.date) === 1 && (!s || s.ok !== undefined || p.date >= s.fin)) d.semaine = nouveauDefi(p);
}
