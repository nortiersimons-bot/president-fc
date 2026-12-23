/**
 * L'entrée des joueurs : quels enfants leur donnent la main, qui ramasse les ballons, qui offre celui du match et donne le coup
 * d'envoi, qui tient le micro. Et parfois une haie d'honneur au champion, ou un hommage à une figure du club.
 */
import { aHuisClos, matchHuisClos } from './huisclos.ts';
import { Rng } from '../rng.ts';
import { seriesTable } from '../pyramid/season.ts';
import { daysBetween } from '../world/dates.ts';
import { assurerCarriere } from './carriere.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { enMilliers, enPro, selonClub } from './grandclub.ts';
import { assurerJeunes, inscrireEnfants, type CategorieJeunes } from './jeunes.ts';
import { jourDeMatch } from './mots.ts';
import { estDerby } from './rivalites.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVie, demarcherSponsor, emplacementsLibres, mouvement, niveau } from './vie.ts';
import { souvenir } from './village.ts';
import type { MatchJoue, Partie } from './types.ts';

export type StyleSpeaker = 'enflamme' | 'classique' | 'blagueur';
export interface Speaker { id: string; nom: string; style: StyleSpeaker }
export type TypeHommage = 'silence' | 'brassard' | 'nom';
export interface Donateur { nom: string; qui: string; don: number; sponsor: boolean }
export interface ChoixEntree { enfants: CategorieJeunes | null; ramasseurs: CategorieJeunes | null; ballon: string | null; haie: boolean; hommage: TypeHommage | null }
export interface EntreeDuJour { adversaire: string; equipes: { cat: CategorieJeunes; enfants: number }[]; donateurs: Donateur[]; champion: boolean; hommage: { nom: string; qui: string } | null }
/** L'entrée réglée pour un match, jusqu'au coup de sifflet final. */
export interface EntreeReglee { date: string; choix: ChoixEntree; familles: number; donateur: Donateur | null }

export const STYLES_SPEAKER: Record<StyleSpeaker, { nom: string; texte: string }> = {
  enflamme: { nom: 'La voix qui porte', texte: 'Fait lever la tribune. Après une défaite, on l’a trop entendu.' },
  classique: { nom: 'La voix posée', texte: 'Annonce juste, remercie tout le monde. Jamais un mot de trop.' },
  blagueur: { nom: 'Le blagueur', texte: 'Fait passer les mauvais jours. Les grands soirs en demandent plus.' },
};
export const HOMMAGES: Record<TypeHommage, string> = { silence: 'Une minute de silence', brassard: 'Un brassard noir', nom: 'Un match à son nom' };
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const PRENOMS = ['Gaston', 'Émile', 'Albert', 'Roger', 'Fernand', 'Lucien', 'Armand', 'Henri'], NOMS = ['Delvaux', 'Mahy', 'Collard', 'Peeters', 'Gillet', 'Somers', 'Baudoin', 'Wouters'];

/** Le leader que plus personne ne peut rattraper. */
export function championDejaSacre(p: Partie): string | null {
  const t = seriesTable(p.pyramid, p.seriesId), [a, b] = t; if (!a || !b) return null;
  const reste = (id: string) => (p.pyramid.rounds[p.seriesId] ?? []).reduce((n, r) => n + r.matches.filter((m) => m[2] < 0 && (m[0] === id || m[1] === id)).length, 0);
  return a.played > t.length / 2 && t.slice(1).every((x) => x.points + 3 * reste(x.clubId) < a.points) ? a.clubId : null;
}
/** Rare : une figure du club est partie cette semaine. */
function figure(p: Partie): { nom: string; qui: string } | null {
  const dernier = p.hommages?.at(-1); if (p.matchs.length < 6 || (dernier && daysBetween(dernier.date, p.date) < 400)) return null;
  const r = Rng.fromSeed(`hommage:${p.seed}:${p.date}`); if (!r.chance(0.05)) return null;
  return { nom: `${r.pick(PRENOMS)} ${r.pick(NOMS)}`, qui: r.pick([selonClub(p, 'Gardien de l’équipe première pendant quinze ans.', 'Gardien du club pendant quinze saisons.'), selonClub(p, 'Il a tracé le terrain pendant quarante ans.', 'L’intendant du club pendant quarante ans.'), 'Capitaine de la grande époque.', 'Il n’avait pas raté un match ici depuis l’enfance.']) };
}
function donateurs(p: Partie): Donateur[] {
  const r = Rng.fromSeed(`ballon:${p.seed}:${p.date}`), pro = enPro(p), don = pro ? enMilliers(p, 3) : 40 + (9 - niveau(p)) * 20, v = assurerVie(p), l: Donateur[] = [];
  const fidele = v.sponsors.filter((s) => !s.nature && !s.part); if (fidele.length) l.push({ nom: r.pick(fidele).nom, qui: 'Déjà partenaire du club.', don, sponsor: true });
  const metier = r.pick(pro ? ['Brasserie', 'Assurances', 'Transports', 'Chocolaterie', 'Laboratoires'] : ['Librairie', 'Fleuriste', 'Boulangerie', 'Opticien', 'Menuiserie', 'Salon de coiffure']);
  l.push({ nom: `${metier} ${r.pick(NOMS)}`, qui: pro ? 'Ne connaît pas encore votre salon.' : 'N’est encore jamais venu au stade.', don: Math.round(don * 1.3 / 5) * 5, sponsor: false });
  return l;
}

/** Ce qu'on peut préparer aujourd'hui, avant un match à domicile (une seule fois). */
export function entreeDuJour(p: Partie): EntreeDuJour | null {
  const n = jourDeMatch(p) ? prochainRendezVous(p) : null;
  if (!n || n.homeId !== p.clubId || p.entree?.date === p.date || aHuisClos(p, n.awayId)) return null;
  return { adversaire: n.awayId, equipes: assurerJeunes(p).equipes.map((e) => ({ cat: e.cat, enfants: e.enfants })), donateurs: donateurs(p), champion: championDejaSacre(p) === n.awayId, hommage: figure(p) };
}
export function speakersPossibles(p: Partie): Speaker[] {
  const r = Rng.fromSeed(`speaker:${p.seed}:${p.clubId}`), noms = r.shuffle(['Didier', 'Nathalie', 'Freddy', 'Kevin', 'Sandrine', 'Marc']);
  return (Object.keys(STYLES_SPEAKER) as StyleSpeaker[]).map((style, i) => ({ id: `speaker-${style}`, nom: noms[i]!, style }));
}
export function choisirSpeaker(p: Partie, id: string): void { const s = speakersPossibles(p).find((x) => x.id === id); if (s) p.speaker = s; }
/** Ce que le speaker lance au micro pendant l'entrée. */
export function motsSpeaker(p: Partie, s: Speaker, n: EntreeDuJour, c: ChoixEntree): string[] {
  const nous = p.pyramid.clubs[p.clubId]!.short, eux = p.pyramid.clubs[n.adversaire]!.short, d = n.donateurs.find((x) => x.nom === c.ballon);
  // Un jour d'hommage, personne ne plaisante.
  if (n.hommage && c.hommage) return [`Mesdames, messieurs, nous pensons aujourd’hui à ${n.hommage.nom}.`, 'Nous vous invitons à vous lever.', ...(d ? [`Le ballon du match est offert par ${d.nom}.`] : [])];
  const t = {
    enflamme: [`Faites du bruit pour ${nous} !`, `Debout ! ${nous} contre ${eux}, c’est maintenant !`, d && `Le ballon du match, offert par ${d.nom} ! On les applaudit !`],
    classique: [`Bienvenue à ${eux}, et bon match à tous.`, `Voici les équipes de ${nous} et de ${eux}.`, d && `Le ballon du match est offert par ${d.nom}. Merci à eux.`],
    blagueur: [`${eux} est arrivé. Le bus s’est perdu deux fois, soyez gentils.`, 'Rappel : l’arbitre entend tout ce que vous dites.', d && `Ballon offert par ${d.nom}. On essaie de ne pas le perdre dans les arbres.`],
  }[s.style];
  return t.filter((x): x is string => !!x);
}

export function preparerEntree(p: Partie, c: ChoixEntree): { ok: boolean; texte: string } {
  const n = entreeDuJour(p); if (!n) return { ok: false, texte: 'L’entrée est déjà réglée.' };
  const eq = (cat: CategorieJeunes | null) => n.equipes.find((e) => e.cat === cat), main = eq(c.enfants), autour = c.ramasseurs === c.enfants ? undefined : eq(c.ramasseurs), d = n.donateurs.find((x) => x.nom === c.ballon) ?? null, s = assurerSupporters(p), notes: string[] = [];
  let familles = 0;
  // Chaque équipe garde sa propre surprise : faire tourner les enfants rapporte plus que d'inviter toujours les mêmes.
  if (main) { const f = effetGeste(p, `entree:${main.cat}`, 1); familles += Math.round(main.enfants * 1.6 * f); s.humeur = clamp(s.humeur + 0.8 * f); notes.push(`Les ${main.cat} donnent la main aux joueurs.`); }
  if (autour) { familles += Math.round(autour.enfants * 0.6 * effetGeste(p, `ramasseurs:${autour.cat}`, 1)); notes.push(`Les ${autour.cat} sont autour du terrain.`); }
  if (d) { mouvement(p, 'sponsors', d.don); notes.push(`${d.nom} offre le ballon.`); }
  if (n.champion && c.haie) {
    const k = assurerCarriere(p), derby = estDerby(p, n.adversaire); k.reputation = clamp(k.reputation + 1); s.humeur = clamp(s.humeur - (derby ? 4 : 0.5));
    const h = p.rivalites?.[n.adversaire]; if (h) p.rivalites![n.adversaire] = Math.max(0, h - 8);
    notes.push(derby ? 'Votre tribune a sifflé la haie d’honneur. En face, on ne l’oubliera pas.' : 'Les deux publics ont applaudi le champion.');
  }
  const type = n.hommage ? c.hommage : null;
  if (n.hommage) {
    (p.hommages ??= []).push({ date: p.date, nom: n.hommage.nom, type });
    if (type) { s.humeur = clamp(s.humeur + { silence: 1.5, brassard: 2, nom: 3 }[type]); souvenir(p, 'ancien', `Le club a rendu hommage à ${n.hommage.nom}`, 3); notes.push(type === 'nom' ? `Le match porte le nom de ${n.hommage.nom}.` : `Le stade a rendu hommage à ${n.hommage.nom}.`); }
  }
  p.entree = { date: p.date, choix: { enfants: main?.cat ?? null, ramasseurs: autour?.cat ?? null, ballon: d?.nom ?? null, haie: n.champion && c.haie, hommage: type }, familles, donateur: d };
  return { ok: true, texte: notes.join(' ') };
}
/** Les parents et les grands-parents venus voir les enfants. */
export const famillesDuJour = (p: Partie): number => (p.entree?.date === p.date ? p.entree.familles : 0);

/** Après le match : le donateur séduit, un enfant de plus au club, et ce que le speaker a fait de l'ambiance. */
export function reglerEntree(p: Partie, m: MatchJoue): string[] {
  if (m.homeId !== p.clubId || matchHuisClos(p, m)) return [];
  const notes: string[] = [], s = assurerSupporters(p), ecart = m.result.homeGoals - m.result.awayGoals;
  if (p.speaker) s.humeur = clamp(s.humeur + { enflamme: ecart > 0 ? 0.6 : ecart < 0 ? -0.5 : 0.1, classique: 0.15, blagueur: ecart > 0 ? 0 : 0.35 }[p.speaker.style]);
  const e = p.entree; if (!e || e.date !== m.date) return notes;
  const r = Rng.fromSeed(`entree:${p.seed}:${m.date}`), libre = emplacementsLibres(p)[0];
  if (e.donateur && !e.donateur.sponsor && libre && !assurerVie(p).offre && r.chance(0.35)) { const x = demarcherSponsor(p, libre, true, e.donateur.nom); if (x.ok) notes.push(`${e.donateur.nom} a aimé son coup d’envoi. ${x.texte}`); }
  if (e.choix.enfants && r.chance(0.25) && inscrireEnfants(p, 1)) notes.push('Un enfant venu voir l’entrée des joueurs s’est inscrit au club.');
  return notes;
}
