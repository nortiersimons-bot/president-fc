/**
 * Obligations fédérales et administratives : commission de discipline (amendes des cartons), classement fair-play
 * et sa prime, arbitres que le club doit fournir, diplôme exigé de l'entraîneur selon le niveau, formation des
 * formateurs et label de l'école des jeunes, dépôt des comptes de l'ASBL, cotisations impayées.
 * Ordres de grandeur réalistes, adaptés au niveau ; rien n'est montré comme source au joueur.
 */
import { aDeja } from './acquis.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { saisonsAuClub } from './carriere.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { assurerEncadrement } from './encadrement.ts';
import { assurerSupporters } from './supporters.ts';

export type Diplome = 'aucun' | 'UEFA C' | 'UEFA B' | 'UEFA A' | 'UEFA Pro';
const ORDRE: Diplome[] = ['aucun', 'UEFA C', 'UEFA B', 'UEFA A', 'UEFA Pro'];

export interface Amende { date: string; motif: string; montant: number }
export interface Federation {
  arbitres: number;
  /** Points fair-play de la saison (jaune 1, rouge 3, incident 5). */
  fairplay: number;
  matchsComptes: number;
  amendes: Amende[];
  /** Saison (année) dont les comptes sont déposés. */
  comptesDeposes?: number;
  formateursDiplomes: number;
  /** Cotisations impayées de la saison en cours. */
  impayes: number;
  relance?: string;
  vus: string[];
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const ech = (p: Partie, base: number) => Math.round((base * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45))) / 5) * 5;

export function assurerFederation(p: Partie): Federation {
  return (p.federation ??= { arbitres: niveau(p) >= 6 ? 1 : niveau(p) <= 2 ? 3 : 2, fairplay: 0, matchsComptes: 0, amendes: [], formateursDiplomes: niveau(p) <= 2 ? 6 : 1, impayes: 0, vus: [] });
}

/** Diplôme exigé pour l'entraîneur principal à ce niveau. */
export function diplomeRequis(p: Partie): Diplome {
  const l = niveau(p);
  return l === 1 ? 'UEFA Pro' : l === 2 ? 'UEFA A' : l <= 5 ? 'UEFA B' : 'UEFA C';
}

/** Diplôme d'un membre du staff (lié à sa compétence). */
export function diplomeDe(competence: number): Diplome {
  return competence >= 16 ? 'UEFA Pro' : competence >= 13 ? 'UEFA A' : competence >= 10 ? 'UEFA B' : competence >= 6 ? 'UEFA C' : 'aucun';
}

export function diplomeOk(p: Partie): boolean {
  const t1 = assurerEncadrement(p).membres.find((m) => m.poste === 'entraineur');
  return !!t1 && ORDRE.indexOf(diplomeDe(t1.competence)) >= ORDRE.indexOf(diplomeRequis(p));
}

/** De qui sont les comptes, selon la forme du club. */
export const duClub = (p: Partie): string => (p.presidence?.forme === 'sa' ? 'de la société' : 'de l’ASBL');

/** Arbitres que le club doit fournir (selon le nombre d'équipes). */
export function arbitresRequis(p: Partie): number {
  const equipes = 1 + (p.reserve ? 1 : 0) + (p.jeunes?.equipes.length ?? 0);
  return Math.max(1, Math.ceil(equipes / 4));
}

/** Label de l'école des jeunes, de 0 à 3 étoiles. */
export function labelEcole(p: Partie): number {
  const f = assurerFederation(p);
  const eq = p.jeunes?.equipes.length ?? 0;
  const q = eq ? p.jeunes!.equipes.reduce((a, e) => a + e.qualite, 0) / eq : 0;
  let e = 0;
  if (eq >= 4 && f.formateursDiplomes >= 2) e = 1;
  if (eq >= 6 && f.formateursDiplomes >= 4 && q >= 55) e = 2;
  if (eq >= 8 && f.formateursDiplomes >= 6 && q >= 65) e = 3;
  return e;
}

export function amende(p: Partie, motif: string, base: number): void {
  const f = assurerFederation(p);
  const montant = Math.round(ech(p, base) * (p.realisme ? 1.5 : 1));
  f.amendes.push({ date: p.date, motif, montant });
  if (f.amendes.length > 30) f.amendes.shift();
  mouvement(p, 'arbitrage', -montant);
}

/** Chaque jour : cartons du dernier match, diplôme du T1 (le 1er du mois), comptes (31 décembre). */
export function federationJour(p: Partie): void {
  const f = assurerFederation(p);
  // Cartons du match d'hier ou d'aujourd'hui : amendes et points fair-play.
  for (const m of p.matchs.slice(-2)) {
    const cle = `${m.date}:${m.homeId}`;
    if (f.vus.includes(cle)) continue;
    f.vus.push(cle); if (f.vus.length > 10) f.vus.shift();
    const cote = m.homeId === p.clubId ? 'home' : 'away';
    const j = m.result.events.filter((e) => e.side === cote && e.type === 'yellow').length;
    const r = m.result.events.filter((e) => e.side === cote && e.type === 'red').length;
    f.fairplay += j + r * 3;
    f.matchsComptes++;
    if (j) amende(p, `${j} carton${j > 1 ? 's' : ''} jaune${j > 1 ? 's' : ''}`, 6 * j);
    if (r) amende(p, `${r} exclusion${r > 1 ? 's' : ''}`, 35 * r);
  }
  if (p.date.slice(8) === '01' && !p.bacASable && !diplomeOk(p)) {
    amende(p, `Entraîneur sans ${diplomeRequis(p)}`, 60);
  }
  if (p.date.slice(5) === '12-31' && f.comptesDeposes !== p.pyramid.year - 1 && saisonsAuClub(p).length > 0) {
    amende(p, `Comptes ${duClub(p)} déposés en retard`, 80);
    f.comptesDeposes = p.pyramid.year - 1;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Les comptes ${duClub(p)} n’ont pas été déposés à temps : amende.` });
  }
  // Rappel des cotisations impayées (une fois, en octobre).
  if (p.date.slice(5) === '10-15' && f.impayes > 0) p.nouvelles.push({ date: p.date, type: 'club', texte: `${f.impayes} € de cotisations sont encore impayés (Club › Direction).` });
  void weekday;
}

/** Début de saison : bilan fair-play et arbitres, cotisations impayées de la nouvelle saison. */
export function federationNouvelleSaison(p: Partie, premiere: boolean): void {
  const f = assurerFederation(p);
  if (!premiere) {
    // Prime fair-play : les clubs les moins sanctionnés de la série.
    const parMatch = f.matchsComptes ? f.fairplay / f.matchsComptes : 9;
    if (parMatch < 1.6) { const prime = ech(p, parMatch < 1 ? 500 : 250); mouvement(p, 'subsides', prime); p.nouvelles.push({ date: p.date, type: 'club', texte: `Prime fair-play de la fédération : ${prime} €.` }); }
    const manque = Math.max(0, arbitresRequis(p) - f.arbitres);
    if (manque && !p.bacASable) amende(p, `${manque} arbitre${manque > 1 ? 's' : ''} manquant${manque > 1 ? 's' : ''}`, 250 * manque);
    // Label de l'école : subside annuel selon les étoiles.
    const e = labelEcole(p);
    if (e) { const s = ech(p, [0, 1000, 2500, 5000][e]!); mouvement(p, 'subsides', s); p.nouvelles.push({ date: p.date, type: 'club', texte: `Label de l’école des jeunes (${e} étoile${e > 1 ? 's' : ''}) : ${s} € de subsides.` }); }
    // Des arbitres arrêtent chaque saison.
    if (f.arbitres > 0 && !aDeja(p, 'jeunesArbitres') && Rng.fromSeed(`arbitre-stop:${p.seed}:${p.pyramid.year}`).chance(0.3)) f.arbitres--;
  }
  f.fairplay = 0; f.matchsComptes = 0;
  // Une part des cotisations ne rentre pas d'elle-même : 6 à 12 % en amateur.
  if (niveau(p) >= 3) {
    const joueurs = (p.squads[p.clubId]?.length ?? 22) + (p.jeunes?.equipes.reduce((a, e) => a + e.enfants, 0) ?? 0);
    const part = 0.06 + Rng.fromSeed(`impayes:${p.seed}:${p.pyramid.year}`).next() * 0.06;
    const aide = aDeja(p, 'solidarite') ? 0.5 : 1; // la caisse de solidarité avance la part des familles en peine
    f.impayes = Math.round((joueurs * (assurerVie(p).cotisation || 0) * part * aide) / 10) * 10;
    if (f.impayes) mouvement(p, 'cotisations', -f.impayes);
  } else f.impayes = 0;
  delete f.relance;
}

/** Recruter un arbitre parmi les membres (formation payée par le club). */
export function recruterArbitre(p: Partie): Resultat {
  const f = assurerFederation(p);
  const cout = ech(p, 120);
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} € pour la formation.` };
  const rng = Rng.fromSeed(`arbitre:${p.seed}:${p.date}:${f.arbitres}`);
  mouvement(p, 'personnel', -cout);
  if (!rng.chance(0.6)) return { ok: false, texte: 'Le candidat a abandonné la formation après deux séances.' };
  f.arbitres++;
  return { ok: true, texte: `Un nouvel arbitre affilié au club (${f.arbitres}/${arbitresRequis(p)}).` };
}

/** Financer le diplôme supérieur de l'entraîneur principal. */
export function formerEntraineur(p: Partie): Resultat {
  const t1 = assurerEncadrement(p).membres.find((m) => m.poste === 'entraineur');
  if (!t1) return { ok: false, texte: 'Pas d’entraîneur principal.' };
  const d = diplomeDe(t1.competence);
  const i = ORDRE.indexOf(d);
  if (i >= ORDRE.length - 1) return { ok: false, texte: 'Il a déjà le plus haut diplôme.' };
  const cout = [400, 1_200, 3_500, 9_000][i]!;
  if (!peutPayer(p, cout)) return { ok: false, texte: `La formation coûte ${cout} €.` };
  mouvement(p, 'staff', -cout);
  t1.competence = [6, 10, 13, 16][i]!;
  return { ok: true, texte: `${t1.nom} décroche le ${ORDRE[i + 1]} (${cout} €).` };
}

/** Financer le diplôme d'un formateur des jeunes. */
export function formerFormateur(p: Partie): Resultat {
  const f = assurerFederation(p);
  const eq = p.jeunes?.equipes.length ?? 0;
  if (f.formateursDiplomes >= eq) return { ok: false, texte: 'Tous les formateurs sont déjà diplômés.' };
  const cout = 180;
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} €.` };
  mouvement(p, 'jeunes', -cout);
  f.formateursDiplomes++;
  for (const e of p.jeunes!.equipes.slice(0, f.formateursDiplomes)) e.qualite = Math.min(100, e.qualite + 2);
  return { ok: true, texte: `Un formateur de plus diplômé (${f.formateursDiplomes}/${eq}).` };
}

/** Déposer les comptes de l'ASBL de la saison passée. */
export function deposerComptes(p: Partie): Resultat {
  const f = assurerFederation(p);
  const an = p.pyramid.year - 1;
  if (!saisonsAuClub(p).length) return { ok: false, texte: 'Pas encore de saison clôturée.' };
  if (f.comptesDeposes === an) return { ok: false, texte: 'Les comptes sont déjà déposés.' };
  mouvement(p, 'frais fixes', -ech(p, 25));
  f.comptesDeposes = an;
  return { ok: true, texte: 'Comptes approuvés par l’assemblée et déposés.' };
}

/** Cotisations impayées : relancer gentiment, suspendre les mauvais payeurs, ou passer l'éponge. */
export function traiterImpayes(p: Partie, facon: 'relancer' | 'suspendre' | 'eponge'): Resultat {
  const f = assurerFederation(p);
  if (!f.impayes) return { ok: false, texte: 'Aucune cotisation impayée.' };
  if (facon !== 'eponge' && f.relance && addDays(f.relance, 21) > p.date) return { ok: false, texte: 'Une relance est déjà en cours.' };
  const rng = Rng.fromSeed(`relance:${p.seed}:${p.date}`);
  const s = assurerSupporters(p);
  if (facon === 'eponge') { s.humeur = clamp(s.humeur + 2); f.impayes = 0; return { ok: true, texte: 'Vous passez l’éponge. Les familles apprécient.' }; }
  f.relance = p.date;
  const part = facon === 'relancer' ? 0.4 + rng.next() * 0.25 : 0.7 + rng.next() * 0.2;
  const rentre = Math.round((f.impayes * part) / 10) * 10;
  f.impayes -= rentre;
  mouvement(p, 'cotisations', rentre);
  if (facon === 'suspendre' && aDeja(p, 'solidarite')) { s.humeur = clamp(s.humeur - 2); return { ok: true, texte: `${rentre} € récupérés. La caisse de solidarité a payé pour trois familles : aucun enfant n’arrête.` }; }
  if (facon === 'suspendre') { s.humeur = clamp(s.humeur - 4); if (p.jeunes?.equipes.length) { const e = rng.pick(p.jeunes.equipes); e.enfants = Math.max(6, e.enfants - rng.int(1, 3)); } return { ok: true, texte: `${rentre} € récupérés. Quelques familles claquent la porte.` }; }
  return { ok: true, texte: `${rentre} € récupérés après relance.` };
}
