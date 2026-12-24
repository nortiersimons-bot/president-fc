/**
 * Les honneurs de l'été : le but de l'année revu au ralenti, le tour du village sur un char quand on a un titre,
 * et le match des anciens, avec le président sur la feuille. Laissé de côté, rien ne bouge.
 */
import { Rng } from '../rng.ts';
import { daysBetween, weekday } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { arrive } from './benevoles.ts';
import { prochainRendezVous } from './core.ts';
import { lierContact } from './entourage.ts';
import { effetGeste } from './gestes.ts';
import { assurerMemoire } from './memoire.ts';
import { rivalite } from './rivalites.ts';
import type { Partie } from './types.ts';
import { mouvement, peutPayer, type Resultat, type Role } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const jourCreux = (p: Partie) => { const n = prochainRendezVous(p); return !n || daysBetween(p.date, n.date) >= 1; };

export type GenreBut = 'lointain' | 'volee' | 'tete' | 'lob' | 'solo' | 'coupfranc';
export const GENRES_BUT: Record<GenreBut, string> = { lointain: 'De trente mètres', volee: 'La reprise de volée', tete: 'La tête au deuxième poteau', lob: 'Le lob', solo: 'Il part tout seul', coupfranc: 'Le coup franc' };
export interface BeauBut { id: string; nom: string; numero: number; contre: string; minute: number; genre: GenreBut; beau: number }
export type RouteChar = 'repos' | 'ecole' | 'rival';
export interface EtatHonneurs {
  buts?: { annee: number; l: BeauBut[]; gagnant?: number; suivi?: boolean }; /** L'affiche du but, vendue au bar jusqu'à la suivante. */ affiche?: { annee: number; nom: string; genre: GenreBut; ventes: number; reste: number };
  chars?: { annee: number; titre: string; route: RouteChar; joie: number }[];
  anciens?: { annee: number; buts: number; fois: number; attend?: { id?: string; nom: string } };
}
const etat = (p: Partie): EtatHonneurs => (p.honneurs ??= {});
const an = (p: Partie) => Number(p.date.slice(0, 4));

/* ---------- Le but de l'année ---------- */
/** À la fin de la saison, avant que les matchs ne soient rangés : les trois plus beaux. */
export function garderBeauxButs(p: Partie): void {
  const l: BeauBut[] = []; for (const m of p.matchs) { const dom = m.homeId === p.clubId; if (!dom && m.awayId !== p.clubId) continue; const cote = dom ? 'home' : 'away', adv = dom ? m.awayId : m.homeId;
    for (const e of m.result.events) { if (e.type !== 'goal' || e.side !== cote || e.arret === 'penalty') continue; const j = p.players[e.playerId]; if (!j) continue; const r = Rng.fromSeed(`beau:${p.seed}:${m.date}:${e.minute}:${e.playerId}`), genre: GenreBut = e.arret === 'coupFranc' ? 'coupfranc' : e.arret === 'corner' ? 'tete' : e.xg < .06 ? 'lointain' : r.pick(['volee', 'lob', 'solo', 'tete'] as const); l.push({ id: e.playerId, nom: j.lastName, numero: 1 + (Number(j.id.replace(/\D/g, '')) || 6) % 11, contre: p.pyramid.clubs[adv]?.short ?? '?', minute: e.minute, genre, beau: (1 - clamp(e.xg, 0, 1)) * 5 + (e.minute > 85 ? 1.5 : 0) + rivalite(p, adv) / 40 + r.next() * 3 }); } }
  l.sort((a, b) => b.beau - a.beau || (a.id < b.id ? -1 : 1)); const pris: BeauBut[] = []; for (const x of l) if (pris.length < 3 && !pris.some((y) => y.id === x.id || y.genre === x.genre)) pris.push(x); for (const x of l) if (pris.length < 3 && !pris.includes(x)) pris.push(x); if (pris.length === 3) etat(p).buts = { annee: p.pyramid.year, l: pris };
}
export const butsAVoter = (p: Partie): BeauBut[] | null => { const x = p.honneurs?.buts; return x && x.gagnant === undefined && p.date.slice(5) >= '07-01' && p.date.slice(5) <= '08-20' && x.annee === p.pyramid.year && jourCreux(p) ? x.l : null; };
/** Les bulletins de la buvette : le beau compte, et l'avis du président pèse un peu. */
export function urneButs(p: Partie, mien: number): number[] { const l = p.honneurs?.buts?.l ?? [], r = Rng.fromSeed(`urne:${p.seed}:${p.honneurs?.buts?.annee}`); return l.map((x, i) => Math.max(3, Math.round(14 + x.beau * 3 + r.int(-9, 9) + (i === mien ? 8 : 0)))); }
export function voterBut(p: Partie, mien: number): Resultat & { gagnant: number; voix: number[] } {
  const l = butsAVoter(p); if (!l?.[mien]) return { ...NON, gagnant: 0, voix: [] }; const x = p.honneurs!.buts!, voix = urneButs(p, mien), g = voix.indexOf(Math.max(...voix)), b = l[g]!; x.gagnant = g; x.suivi = g === mien; const j = p.players[b.id], la = (p.squads[p.clubId] ?? []).includes(b.id);
  if (j && la) j.morale = clamp(j.morale + 12); bouger(p, 'abonnes', 4); bouger(p, 'supporters', g === mien ? 3 : 2); etat(p).affiche = { annee: x.annee, nom: b.nom, genre: b.genre, ventes: 0, reste: 10 };
  dire(p, `But de l’année : ${GENRES_BUT[b.genre].toLowerCase()}, signé ${b.nom} contre ${b.contre}. L’affiche est au bar.`);
  return { ok: true, gagnant: g, voix, texte: `${g === mien ? 'La buvette pense comme vous.' : 'La buvette n’est pas d’accord avec vous.'} ${la ? `${b.nom} embrasse le trophée. C’est un ouvre-bouteille doré.` : `${b.nom} n’est plus au club. On lui envoie le trophée, en port dû.`}` };
}

/* ---------- Le char des champions ---------- */
export const ROUTES_CHAR: Record<RouteChar, { nom: string; note: string }> = { repos: { nom: 'Par la maison de repos', note: 'On les attend aux fenêtres' }, ecole: { nom: 'Par l’école', note: 'Les enfants courent derrière' }, rival: { nom: 'Par chez le voisin', note: 'Lentement. Très lentement' } };
export const titreAFeter = (p: Partie): string | null => { const t = p.memoire?.trophees.at(-1), a = p.pyramid.year, md = p.date.slice(5); return t && t.annee === a && md >= '07-01' && md <= '07-28' && !p.honneurs?.chars?.some((x) => x.annee === a) && p.historique.at(-1)?.clubId === p.clubId ? t.titre : null; };
export const prixChar = (p: Partie): number => petit(p, 160);
/** Le meilleur ennemi, celui sous les fenêtres de qui l'on passerait. */
export const voisinPrefere = (p: Partie): string | null => (p.pyramid.series[p.seriesId]?.clubIds ?? []).filter((x) => x !== p.clubId).sort((a, b) => rivalite(p, b) - rivalite(p, a) || (a < b ? -1 : 1))[0] ?? null;
/** `joie` : part des gens que l'on a servis au passage, de 0 à 1. */
export function finirChar(p: Partie, route: RouteChar, joie: number): Resultat {
  const titre = titreAFeter(p); if (!titre) return NON; if (!peutPayer(p, prixChar(p))) return { ok: false, texte: 'La caisse est vide. On fera le tour à pied.' }; const k = clamp(joie, 0, 1), v = voisinPrefere(p); mouvement(p, 'événements', -prixChar(p)); (etat(p).chars ??= []).push({ annee: p.pyramid.year, titre, route, joie: k });
  bouger(p, 'supporters', 2 + Math.round(4 * k)); bouger(p, 'commune', 1); bouger(p, 'reputation', 1); let suite = ''; if (route === 'repos') { bouger(p, 'benevoles', 2 + Math.round(2 * k)); suite = 'À la fenêtre du deuxième, quelqu’un a remis l’écharpe de 1962.'; } if (route === 'ecole') { bouger(p, 'enfants', 1 + Math.round(2 * k)); suite = 'Quarante enfants derrière le char. Deux ont déjà demandé un numéro.'; }
  if (route === 'rival') { bouger(p, 'supporters', 2); bouger(p, 'vestiaire', 2); if (v) lierContact(p, `club:${v}`, 'Le char est passé sous leurs fenêtres, trois fois', -10); suite = `Trois tours devant le terrain de ${v ? p.pyramid.clubs[v]!.short : 'chez eux'}. Ils n’oublieront pas.`; }
  dire(p, `${titre} : le char a traversé le village à dix à l’heure. ${suite}`); return { ok: true, texte: `${suite} ${k > .7 ? 'Il ne reste plus un bonbon, et plus une voix.' : 'Il reste un sac de bonbons entier. On ne vous a pas dit de les manger.'}` };
}

/* ---------- Le match des anciens ---------- */
export const matchAnciens = (p: Partie): boolean => { const md = p.date.slice(5); return md >= '05-25' && md <= '07-20' && [0, 6].includes(weekday(p.date)) && p.honneurs?.anciens?.annee !== an(p) && jourCreux(p) && (p.matchs.length > 6 || p.historique.length > 0); };
/** Ceux qui ont vraiment joué ici, puis des surnoms. */
export function vieillesGloires(p: Partie): { id?: string; nom: string }[] {
  const la = new Set(p.squads[p.clubId] ?? []), l: { id?: string; nom: string }[] = Object.entries(assurerMemoire(p).joueurs).filter(([id, x]) => x.parti !== undefined && !x.revenu && !la.has(id) && x.matchs >= 10).sort((a, b) => b[1].matchs - a[1].matchs || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([id, x]) => ({ id, nom: x.nom.split(' ').slice(1).join(' ') || x.nom })); for (const nom of ['Fredo', 'Bébert', 'Mimile']) if (l.length < 3) l.push({ nom }); return l;
}
export function finirAnciens(p: Partie, buts: number): Resultat {
  if (!matchAnciens(p)) return NON; const n = Math.max(0, Math.min(3, Math.round(buts))), x = petit(p, 150 + 40 * n), l = vieillesGloires(p), fois = (p.honneurs?.anciens?.fois ?? 0) + 1; mouvement(p, 'entrées', x); bouger(p, 'supporters', effetGeste(p, 'anciens', 2 + n)); bouger(p, 'vestiaire', 1); etat(p).anciens = { annee: an(p), buts: n, fois, ...(n ? { attend: l[(fois - 1) % l.length]! } : {}) };
  dire(p, n ? `Match des anciens : le président a marqué ${n === 1 ? 'un but' : `${n} buts`}. Il en parle encore.` : 'Match des anciens : le président a tout donné. Les poteaux aussi.');
  return { ok: true, texte: n === 3 ? 'Un triplé. À votre âge. Le kiné a gardé le ballon, et vos deux genoux.' : n ? `${n === 1 ? 'Un but' : 'Deux buts'}. Vous ne sentez plus vos jambes, mais elles, elles vous sentent.` : 'Zéro but, mais une très belle chute. On l’a repassée trois fois au ralenti.' };
}
export type PlaceAncien = Extract<Role, 'formateur' | 'terrain'>;
/** Celui qui n'a plus envie de rentrer chez lui : il reste, si on lui donne une place. */
export function garderGloire(p: Partie, role: PlaceAncien | null): Resultat {
  const a = p.honneurs?.anciens, x = a?.attend; if (!a || !x) return NON; delete a.attend; if (!role) return { ok: true, texte: `${x.nom} range ses chaussures dans le même sac qu’en 1998. À l’an prochain.` };
  const b = arrive(p, Rng.fromSeed(`gloire:${p.seed}:${p.date}`), 'ancien joueur', 'pilier', role); b.nom = x.nom; if (x.id) { const m = assurerMemoire(p).joueurs[x.id]; if (m) m.revenu = role === 'formateur' ? 'Formateur des jeunes' : 'Il soigne le terrain'; }
  dire(p, `${x.nom} revient au club : ${role === 'formateur' ? 'il entraînera les petits' : 'il s’occupera du terrain'}.`); return { ok: true, texte: role === 'formateur' ? `${x.nom} commence mercredi. Il a déjà perdu son sifflet.` : `${x.nom} connaît chaque trou de cette pelouse. Il est tombé dedans.` };
}

/* ---------- Jour après jour ---------- */
export function honneursJour(p: Partie): void {
  const a = p.honneurs?.affiche; if (a && a.reste > 0 && p.date.endsWith('-12')) { const x = petit(p, 22); a.reste--; a.ventes += x; mouvement(p, 'boutique', x); }
}
