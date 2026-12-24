/**
 * Le quotidien sportif du club :
 * - blessures longues (ligaments) : choix des soins, rechute possible au retour ;
 * - examens des étudiants (janvier et juin) : ils manquent des entraînements et parfois un match ;
 * - matchs remis l'hiver (neige, gel) et rejoués en semaine : le calendrier s'encombre ;
 * - sécurité au stade dans les divisions nationales et en pro : dispositif de stewards, incidents, amendes ;
 * - sponsoring en nature : de la bière, des équipements ou des travaux plutôt que de l'argent.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { aDeja } from './acquis.ts';
import { meteoDu, prochainMatchCoupe } from './coupes.ts';
import { amende } from './federation.ts';
import { ageDe } from './mercato.ts';
import { estDerby } from './rivalites.ts';
import { rembourserRemise, rembourserSoins } from './protege.ts';
import { risquePolice } from './avantmatch.ts';
import { proposerDeblai } from './mains.ts';
import { matchHuisClos, sanctionHuisClos } from './huisclos.ts';
import { facteurRemise } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVie, ECHELLE, emplacementsLibres, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type Soin = 'kine' | 'specialiste' | 'chirurgie';
export const SOINS: Record<Soin, { nom: string; cout: number; duree: number; rechute: number; texte: string }> = {
  kine: { nom: 'Rééducation avec le kiné du club', cout: 0, duree: 1, rechute: 0.22, texte: 'Le plus simple ; la mutuelle rembourse une partie.' },
  specialiste: { nom: 'Centre de rééducation spécialisé', cout: 900, duree: 0.8, rechute: 0.14, texte: 'Plus rapide, suivi par un médecin du sport.' },
  chirurgie: { nom: 'Opération puis rééducation suivie', cout: 2_600, duree: 0.95, rechute: 0.05, texte: 'Plus cher, presque pas de rechute.' },
};

export type Dispositif = 'minimum' | 'normal' | 'renforce';

export interface Longue { playerId: string; depuis: string; soin?: Soin; retour?: string; rechuteVue?: boolean }

export interface Quotidien {
  longues: Longue[];
  remises: { date: string; nouvelle: string }[];
  dispositif: Dispositif;
  incidents: { date: string; texte: string }[];
  /** Offre de sponsoring en nature en attente. */
  nature?: { nom: string; quoi: 'biere' | 'equipement' | 'travaux'; valeur: number; expire: string };
  natureVus?: number;
  /** Alarme posée au clubhouse après un cambriolage. */
  alarme?: boolean;
  /** Le prochain derby à domicile se joue à midi, sans supporters visiteurs. */
  midi?: boolean;
  /** Accueil déjà préparé pour le prochain derby à domicile : facteur sur le risque d'incident. */
  derbyPrevu?: number;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function assurerQuotidien(p: Partie): Quotidien {
  p.quotidien ??= { longues: [], remises: [], dispositif: 'normal', incidents: [] };
  return p.quotidien;
}

/* ---------------------------------------------------------------- blessures longues */

/** Après un match du club : une blessure sur vingt-cinq est une rupture des ligaments. */
function blessuresLongues(p: Partie, m: MatchJoue): string[] {
  const q = assurerQuotidien(p);
  const cote = m.homeId === p.clubId ? 'home' : m.awayId === p.clubId ? 'away' : null;
  if (!cote) return [];
  const out: string[] = [];
  for (const e of m.result.events) {
    if (e.type !== 'injury' || e.side !== cote) continue;
    const rng = Rng.fromSeed(`longue:${p.seed}:${m.date}:${e.playerId}`);
    if (!rng.chance(p.realisme ? 0.06 : 0.04) || q.longues.some((l) => l.playerId === e.playerId)) continue;
    const j = p.players[e.playerId];
    if (!j) continue;
    j.injuryDays = Math.max(j.injuryDays, rng.int(150, 230));
    q.longues.push({ playerId: e.playerId, depuis: p.date });
    out.push(`Coup dur : ${j.firstName} ${j.lastName} souffre d’une rupture des ligaments croisés. Saison terminée ou presque. Choisissez ses soins (Effectif).`);
  }
  return out;
}

export function choisirSoin(p: Partie, playerId: string, soin: Soin): Resultat {
  const q = assurerQuotidien(p);
  const l = q.longues.find((x) => x.playerId === playerId);
  const j = p.players[playerId];
  if (!l || !j) return { ok: false, texte: 'Ce joueur n’est plus blessé.' };
  if (l.soin) return { ok: false, texte: 'Les soins sont déjà décidés.' };
  const f = SOINS[soin];
  if (f.cout && !peutPayer(p, f.cout)) return { ok: false, texte: `Il faut ${f.cout.toLocaleString('fr-BE')} € en caisse.` };
  if (f.cout) { mouvement(p, 'staff', -f.cout); rembourserSoins(p, f.cout, `${j.firstName} ${j.lastName}`); }
  l.soin = soin;
  j.injuryDays = Math.max(1, Math.round(j.injuryDays * f.duree));
  l.retour = addDays(p.date, j.injuryDays);
  j.morale = clamp(j.morale + (soin === 'kine' ? 0 : 6));
  return { ok: true, texte: `${f.nom} pour ${j.firstName} ${j.lastName} : retour prévu vers le ${l.retour.split('-').reverse().join('/')}.` };
}

function retoursDeBlessure(p: Partie): void {
  const q = assurerQuotidien(p);
  const garde: Longue[] = [];
  for (const l of q.longues) {
    const j = p.players[l.playerId];
    if (!j || !(p.squads[p.clubId] ?? []).includes(l.playerId)) continue;
    if (j.injuryDays > 0) { garde.push(l); continue; }
    if (!l.rechuteVue) {
      l.rechuteVue = true;
      const rng = Rng.fromSeed(`rechute-longue:${p.seed}:${l.playerId}:${l.depuis}`);
      if (rng.chance(SOINS[l.soin ?? 'kine'].rechute)) {
        j.injuryDays = rng.int(35, 70);
        j.morale = clamp(j.morale - 15);
        p.nouvelles.push({ date: p.date, type: 'club', texte: `Rechute pour ${j.firstName} ${j.lastName} dès son retour : encore ${Math.round(j.injuryDays / 7)} semaines d’arrêt.` });
        garde.push(l);
        continue;
      }
      j.morale = clamp(j.morale + 12);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${j.firstName} ${j.lastName} est de retour après sa longue blessure. Tout le vestiaire l’applaudit.` });
    }
  }
  q.longues = garde;
}

/* ---------------------------------------------------------------- examens */

/** Joueurs étudiants (moins de 24 ans, en amateur ; environ deux sur trois). */
export function estEtudiant(p: Partie, playerId: string): boolean {
  const j = p.players[playerId];
  if (!j || niveau(p) <= 2 || ageDe(j, p.date) > 23) return false;
  let h = 0;
  for (const c of playerId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 3 !== 0;
}

/** Période d'examens : janvier, et du 20 mai à fin juin. */
export function enExamens(date: string): boolean {
  const md = date.slice(5);
  return (md >= '01-03' && md <= '01-31') || (md >= '05-20' && md <= '06-30');
}

/** Étudiants absents ce jour-là pour leurs examens. */
export function absentsExamens(p: Partie, date: string): string[] {
  if (!enExamens(date) || niveau(p) <= 2) return [];
  const rng = Rng.fromSeed(`examens:${p.seed}:${date}`);
  const matchDay = weekday(date) === 0 || weekday(date) === 6;
  return (p.squads[p.clubId] ?? []).filter((id) => estEtudiant(p, id) && rng.chance(matchDay ? 0.2 : 0.55));
}

/* ---------------------------------------------------------------- matchs remis */

/** La veille d'une journée d'hiver : neige ou gel sur un terrain non drainé, la série est remise au mercredi. */
function remises(p: Partie): void {
  const mois = Number(p.date.slice(5, 7));
  if (!(mois === 12 || mois <= 2) || niveau(p) <= 2) return;
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  const demain = addDays(p.date, 1);
  const k = rounds.findIndex((r) => r.date === demain);
  if (k < 0) return;
  const r = rounds[k]!;
  if (r.matches.every((x) => x[2] >= 0)) return;
  const meteo = meteoDu(p, demain);
  const drain = p.commune?.drainage ? 0.3 : 1;
  const synth = (p.stade?.installations.terrain.niveau ?? 0) >= 2;
  const rng = Rng.fromSeed(`remise:${p.seed}:${demain}`);
  const sol = facteurRemise(p);
  const remis = meteo.type === 'neige' ? rng.chance((synth ? 0.35 : 0.85) * sol) : meteo.type === 'froid' && meteo.temperature <= -2 ? rng.chance((synth ? 0.05 : 0.5) * drain * sol) : meteo.type === 'pluie' ? rng.chance(synth ? 0 : 0.06 * drain * sol) : false;
  if (!remis) return;
  // Le mercredi suivant, s'il reste de la place avant la journée d'après.
  let nouvelle = addDays(demain, 1);
  while (weekday(nouvelle) !== 3) nouvelle = addDays(nouvelle, 1);
  const suivante = rounds[k + 1]?.date;
  if (prochainMatchCoupe(p)?.date === nouvelle) nouvelle = addDays(nouvelle, 7);
  if (suivante && nouvelle >= addDays(suivante, -1)) nouvelle = addDays(nouvelle, 7);
  if (suivante && nouvelle >= suivante) return;
  const notre = p.horaire && p.horaire.annee === p.pyramid.year && p.horaire.k === k && !p.horaire.refus && p.horaire.date !== demain && p.horaire.base === demain;
  r.date = nouvelle;
  if (notre) p.horaire!.base = nouvelle;
  assurerQuotidien(p).remises.push({ date: demain, nouvelle });
  if (r.matches.some((x) => x[0] === p.clubId)) { rembourserRemise(p); if (!notre) proposerDeblai(p, k, demain, nouvelle, meteo.type); }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${meteo.type === 'neige' ? 'Neige' : meteo.type === 'froid' ? 'Terrains gelés' : 'Terrains inondés'} : la fédération remet la journée de demain. Elle sera rejouée le mercredi ${nouvelle.split('-').reverse().slice(0, 2).join('/')}.${notre ? ' Votre match, lui, garde l’heure convenue avec le visiteur.' : ''}` });
}

/* ---------------------------------------------------------------- sécurité */

export function securiteRequise(p: Partie): boolean {
  return niveau(p) <= 5;
}

export function reglerDispositif(p: Partie, d: Dispositif): Resultat {
  assurerQuotidien(p).dispositif = d;
  return { ok: true, texte: d === 'renforce' ? 'Dispositif renforcé : plus de stewards, fouilles à l’entrée.' : d === 'minimum' ? 'Dispositif minimum : le strict nécessaire.' : 'Dispositif habituel.' };
}

/** Coût (ou économie) du dispositif pour un match à domicile, selon l'affluence. */
export function coutDispositif(p: Partie, affluence: number, d: Dispositif): number {
  const unite = Math.max(1, Math.round(affluence / 120));
  return d === 'renforce' ? unite * 75 : d === 'minimum' ? -Math.round(unite * 30) : 0;
}

function securiteMatch(p: Partie, m: MatchJoue): string[] {
  if (!securiteRequise(p) || m.homeId !== p.clubId || matchHuisClos(p, m)) return [];
  const q = assurerQuotidien(p);
  const v = assurerVie(p);
  const aff = v.derniereAffluence || ECHELLE[niveau(p)]!.spect;
  const cout = coutDispositif(p, aff, q.dispositif);
  if (cout) mouvement(p, 'personnel', -cout);
  const rng = Rng.fromSeed(`securite:${p.seed}:${m.date}`);
  const l = niveau(p);
  let risque = l <= 2 ? 0.08 : l === 3 ? 0.05 : 0.03;
  if (estDerby(p, m.awayId)) risque *= 2.2;
  risque *= q.dispositif === 'renforce' ? 0.4 : q.dispositif === 'minimum' ? 1.9 : 1;
  if (p.protege?.cameras) risque *= 0.8;
  if (aDeja(p, 'stewards')) risque *= 0.6;
  if (aDeja(p, 'policePayee')) risque *= 0.75;
  risque *= risquePolice(p, m.awayId);
  if (p.jourMatch?.date === m.date) risque *= p.jourMatch.securite;
  if (!rng.chance(risque * (p.realisme ? 1.4 : 1))) return [];
  const saison = q.incidents.filter((x) => x.date >= `${p.pyramid.year}-07-01`).length;
  const quoi = rng.pick(['des fumigènes allumés en tribune', 'un envahissement de terrain après le coup de sifflet', 'des jets de projectiles vers le banc adverse', 'une bagarre à la sortie du parking', 'des chants insultants signalés par le délégué']);
  const base = (l <= 2 ? 2_500 : l === 3 ? 900 : 400) * (saison ? 2 : 1);
  amende(p, `Incident au stade : ${quoi}`, base);
  q.incidents.push({ date: m.date, texte: quoi });
  if (q.incidents.length > 20) q.incidents.shift();
  const s = assurerSupporters(p);
  s.humeur = clamp(s.humeur - 3);
  const portes = sanctionHuisClos(p, quoi, saison);
  return [`Incident au stade : ${quoi}. Amende de la fédération${saison ? ', doublée pour récidive' : ''}${q.dispositif === 'minimum' ? ' (le dispositif était au minimum)' : ''}.`, ...(portes ? [portes] : [])];
}

/* ---------------------------------------------------------------- sponsoring en nature */

export function repondreNature(p: Partie, accepter: boolean): Resultat {
  const q = assurerQuotidien(p);
  const o = q.nature;
  if (!o) return { ok: false, texte: 'Plus d’offre en cours.' };
  if (accepter && !emplacementsLibres(p).includes('panneau')) return { ok: false, texte: 'Tous les panneaux sont pris : il n’y a plus de place pour sa publicité.' };
  delete q.nature;
  if (!accepter) return { ok: true, texte: `Vous remerciez ${o.nom}.` };
  const v = assurerVie(p);
  v.sponsors.push({ id: `s${v.nextId++}`, nom: o.nom, montant: 0, saison: p.pyramid.year, emplacement: 'panneau', jusqua: p.pyramid.year, depuis: p.pyramid.year, nature: true });
  if (o.quoi === 'biere' && p.buvette) {
    const verres = Math.round(o.valeur / 0.9);
    p.buvette.stock.pils += verres;
    return { ok: true, texte: `${o.nom} livre ${verres} verres de pils en échange d’un panneau : la buvette tourne sans rien acheter pendant un moment.` };
  }
  if (o.quoi === 'equipement' && p.materiel) {
    p.materiel.ballons += 20;
    for (const k of Object.keys(p.materiel.etat) as (keyof typeof p.materiel.etat)[]) p.materiel.etat[k] = clamp(p.materiel.etat[k] + 15);
    return { ok: true, texte: `${o.nom} fournit ballons, chasubles et équipements (${o.valeur.toLocaleString('fr-BE')} € de matériel).` };
  }
  if (p.stade) {
    const pire = (Object.keys(p.stade.installations) as (keyof typeof p.stade.installations)[]).sort((a, b) => p.stade!.installations[a].etat - p.stade!.installations[b].etat)[0]!;
    p.stade.installations[pire].etat = clamp(p.stade.installations[pire].etat + 25);
    return { ok: true, texte: `${o.nom} remet en état ${pire === 'eclairage' ? 'l’éclairage' : pire === 'vestiaires' ? 'les vestiaires' : pire === 'tribune' ? 'la tribune' : pire === 'buvette' ? 'la buvette' : 'le terrain'} gratuitement, en échange de sa publicité.` };
  }
  mouvement(p, 'sponsors', o.valeur);
  return { ok: true, texte: `Accord avec ${o.nom}.` };
}

const NATURE = [
  { quoi: 'biere' as const, noms: ['Brasserie artisanale du coin', 'Dépositaire de boissons'] },
  { quoi: 'equipement' as const, noms: ['Magasin de sport de la région', 'Équipementier local'] },
  { quoi: 'travaux' as const, noms: ['Entreprise de toiture', 'Électricien du village', 'Entreprise de terrassement'] },
];

function offresNature(p: Partie): void {
  const q = assurerQuotidien(p);
  if (q.nature && q.nature.expire < p.date) delete q.nature;
  if (q.nature || niveau(p) <= 3 || p.date.slice(8) !== '10') return;
  const rng = Rng.fromSeed(`nature:${p.seed}:${p.date}`);
  if (!rng.chance(0.15)) return;
  const t = rng.pick(NATURE);
  q.nature = { nom: rng.pick(t.noms), quoi: t.quoi, valeur: Math.round(ECHELLE[niveau(p)]!.sponsor * (1 + rng.next()) / 50) * 50, expire: addDays(p.date, 14) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${q.nature.nom} propose un sponsoring en nature (${t.quoi === 'biere' ? 'de la bière' : t.quoi === 'equipement' ? 'du matériel' : 'des travaux'}) plutôt que de l’argent.` });
}

/* ---------------------------------------------------------------- rythme */

export function quotidienApresMatch(p: Partie, m: MatchJoue): string[] {
  return [...blessuresLongues(p, m), ...securiteMatch(p, m)];
}

export function quotidienJour(p: Partie): void {
  retoursDeBlessure(p);
  remises(p);
  offresNature(p);
}

/** Demandes en attente (pour l'accueil). */
export function demandesQuotidien(p: Partie): { texte: string; onglet: string; menu: 'club' | 'effectif' }[] {
  const q = p.quotidien;
  if (!q) return [];
  const out: { texte: string; onglet: string; menu: 'club' | 'effectif' }[] = [];
  for (const l of q.longues) if (!l.soin) { const j = p.players[l.playerId]; if (j) out.push({ texte: `${j.firstName} ${j.lastName} : choisir ses soins.`, onglet: 'joueurs', menu: 'effectif' }); }
  if (q.nature) out.push({ texte: `${q.nature.nom} propose un sponsoring en nature.`, onglet: 'partenaires', menu: 'club' });
  return out;
}
