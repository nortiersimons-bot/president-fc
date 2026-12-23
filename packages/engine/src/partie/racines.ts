/**
 * Ce qui attache un joueur au club : les enfants qu'il entraîne le mercredi, l'accueil fait à celui qui arrive de loin, la rue où
 * habitent ceux du village, et, chez les professionnels, la personne à qui l'on dit ce qu'on n'ose pas dire au vestiaire.
 */
import { worldCountry } from '../world/context.ts';
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import type { Player } from '../world/types.ts';
import { aDeja } from './acquis.ts';
import { effetGeste } from './gestes.ts';
import { assurerJeunes, type CategorieJeunes, type Equipe } from './jeunes.ts';
import { ageDe } from './mercato.ts';
import { jourDeMatch } from './mots.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type JeuEnfants = 'loup' | 'tirs' | 'relais';
export type Logement = 'famille' | 'studio' | 'maison';
export type MotAppris = 'bonjour' | 'derriere' | 'frites' | 'arbitre' | 'merci' | 'horsjeu';
export interface Racines {
  coachs: Record<string, { cat: CategorieJeunes; depuis: string; seances: number }>;
  /** Dernier mercredi où le président est passé voir les enfants. */
  mercredi?: string;
  accueils: Record<string, { logement: Logement; parrain: string; mots: MotAppris[]; depuis: string; v: number }>;
  /** Arrivées de loin dont l'accueil est encore à faire. */
  arrives: Record<string, string>;
  /** Montés de l'école des jeunes : ceux-là sont d'ici, quoi qu'il arrive. */
  formes?: string[];
  rue?: { date: string; vus: string[] };
  mental?: { nom: string; depuis: string; seances: Record<string, number>; derniere?: string };
}
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const eff = (p: Partie): Player[] => (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j);
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
export const assurerRacines = (p: Partie): Racines => (p.racines ??= { coachs: {}, accueils: {}, arrives: {} });

/* ---------------------------------------------------------------- le mercredi des enfants */

const PETITS: CategorieJeunes[] = ['U7', 'U9', 'U11', 'U13'];
export const equipesACoacher = (p: Partie): Equipe[] => assurerJeunes(p).equipes.filter((e) => PETITS.includes(e.cat) && e.enfants > 0);
export const coachDe = (p: Partie, cat: CategorieJeunes): string | null => Object.entries(p.racines?.coachs ?? {}).find(([, c]) => c.cat === cat)?.[0] ?? null;
export const coacheDe = (p: Partie, id: string) => p.racines?.coachs[id] ?? null;
export const COACHS_MAX = 4;
export function confierEnfants(p: Partie, id: string, cat: CategorieJeunes): Resultat {
  const j = p.players[id], r = assurerRacines(p), avant = coachDe(p, cat); if (!j || !equipesACoacher(p).some((e) => e.cat === cat)) return { ok: false, texte: 'Cette équipe n’existe pas encore.' }; if (r.coachs[id]?.cat === cat) return { ok: false, texte: 'C’est déjà son équipe.' };
  if (!r.coachs[id] && !avant && Object.keys(r.coachs).length >= COACHS_MAX) return { ok: false, texte: 'Quatre joueurs s’en occupent déjà.' }; if (avant) delete r.coachs[avant]; const neuf = !r.coachs[id]; r.coachs[id] = { cat, depuis: p.date, seances: 0 }; if (neuf) j.morale = clamp(j.morale + effetGeste(p, `enfants:${id}`, 5));
  return { ok: true, texte: `${j.lastName} a noté mercredi, 14 h. Les ${cat} ont déjà recopié sa signature sur leurs mains.` };
}
export const reprendreEnfants = (p: Partie, id: string): void => { if (p.racines) delete p.racines.coachs[id]; };
/** De 0 à 1 : une saison de mercredis, et on ne quitte plus un club pour vingt euros. */
export const attachement = (p: Partie, id: string): number => clamp((p.racines?.coachs[id]?.seances ?? 0) / 20, 0, 1);
export const JEUX: Record<JeuEnfants, { nom: string; note: string }> = { loup: { nom: 'Le loup', note: 'Tout le monde court' }, tirs: { nom: 'Les tirs au but', note: 'Il fait semblant de rater' }, relais: { nom: 'Le relais', note: 'Deux équipes, un ballon' } };
export const mercrediAVoir = (p: Partie): string | null => { const c = p.racines?.coachs; if (!c || weekday(p.date) !== 3 || jourDeMatch(p) || ['06', '07'].includes(p.date.slice(5, 7)) || (p.racines!.mercredi && daysBetween(p.racines!.mercredi, p.date) < 14)) return null; const e = new Set(p.squads[p.clubId] ?? []); return Object.keys(c).find((id) => e.has(id) && p.players[id]!.injuryDays <= 0) ?? null; };
export function jouerMercredi(p: Partie, id: string, x: JeuEnfants): Resultat {
  const c = p.racines?.coachs[id], j = p.players[id]; if (!c || !j || mercrediAVoir(p) === null) return { ok: false, texte: '' }; p.racines!.mercredi = p.date; const e = assurerJeunes(p).equipes.find((q) => q.cat === c.cat), g = effetGeste(p, 'mercredi', 1); j.morale = clamp(j.morale + 4 * g); if (e) e.qualite = clamp(e.qualite + 1.5 * g); if (x === 'loup') j.fatigue = clamp(j.fatigue + 3);
  return { ok: true, texte: x === 'loup' ? `Quinze loups, un seul mouton. ${j.lastName} demande grâce.` : x === 'tirs' ? 'Il plonge du mauvais côté, à chaque fois. Le plus petit croit qu’il est champion du monde.' : 'Tout le monde a gagné. Personne ne sait comment, surtout pas l’arbitre.' };
}

/* ---------------------------------------------------------------- celui qui arrive de loin */

const FLAMANDES = ['WVL', 'OVL', 'ANT', 'LIM', 'VBR'];
export type Langue = 'fr' | 'nl' | 'autre';
export const langueDuClub = (p: Partie): Langue => (FLAMANDES.includes(p.pyramid.clubs[p.clubId]?.province ?? '') ? 'nl' : 'fr');
export function langueDe(j: Player): Langue { return /^(France|FRA|Afrique|BEL|SUI)/.test(j.nationality) ? 'fr' : /^(Pays-Bas|NED)/.test(j.nationality) ? 'nl' : j.nationality === 'Belgique' ? 'fr' : 'autre'; }
/** Un joueur du pays où l'on joue. */
const belge = (j: Player) => (worldCountry() === 'FRA' ? j.nationality === 'France' : j.nationality === 'Belgique' || j.nationality === 'BEL');
/** À la signature : en amateur, seuls ceux qui ne parlent pas la langue ont besoin d'un coup de main. */
export function arriveDeLoin(p: Partie, id: string): void { const j = p.players[id]; if (j && !belge(j) && (niveau(p) <= 3 || langueDe(j) !== langueDuClub(p))) assurerRacines(p).arrives[id] = p.date; }
export const aAccueillir = (p: Partie): string | null => { const a = p.racines?.arrives; if (!a) return null; const e = new Set(p.squads[p.clubId] ?? []); return Object.keys(a).find((id) => e.has(id) && !p.racines!.accueils[id] && daysBetween(a[id]!, p.date) <= 60) ?? null; };
export const LOGEMENTS: Record<Logement, { nom: string; note: string; cout: number }> = { famille: { nom: 'Chez Monique', note: 'Une chambre, et sa soupe', cout: 0 }, studio: { nom: 'Un studio', note: 'À deux pas du stade', cout: 90 }, maison: { nom: 'Une petite maison', note: 'Pour faire venir les siens', cout: 220 } };
export const prixLogement = (p: Partie, l: Logement): number => { const x = LOGEMENTS[l].cout * Math.pow(ECHELLE[niveau(p)]!.sponsor / 400, 0.4); return Math.round(x / 10) * 10; };
export const envieLogement = (p: Partie, id: string): Logement => { const j = p.players[id]!, a = ageDe(j, p.date); return Rng.fromSeed(`logement:${p.seed}:${id}`).pick(a <= 21 ? (['famille', 'famille', 'studio'] as const) : a >= 27 ? (['maison', 'maison', 'studio'] as const) : (['studio', 'maison', 'famille'] as const)); };
export const INDICES_LOGEMENT: Record<Logement, string> = { famille: 'Il n’a jamais vécu seul. Il regarde le frigo vide.', studio: 'Il ouvre la fenêtre et cherche le stade des yeux.', maison: 'Il montre une photo : deux enfants, un chien, un vélo.' };
/** Trois coéquipiers possibles : d'abord ceux qui parlent comme lui, puis les meneurs. */
export function parrainsPossibles(p: Partie, id: string): string[] { const j = p.players[id]!, note = (x: Player) => (x.nationality === j.nationality ? 40 : langueDe(x) === langueDe(j) && !belge(x) ? 25 : 0) + x.morale * 0.2 + ageDe(x, p.date) * 0.5; return eff(p).filter((x) => x.id !== id && !p.racines?.arrives[x.id]).sort((a, b) => note(b) - note(a)).slice(0, 3).map((x) => x.id); }
export const MOTS_APPRIS: Record<MotAppris, { mot: [string, string]; effet: string }> = {
  bonjour: { mot: ['Bonjour tout le monde', 'Goeiedag allemaal'], effet: 'Il l’a dit onze fois en entrant au vestiaire.' }, derriere: { mot: ['Derrière toi !', 'Achter u!'], effet: 'Il l’a crié à l’entraînement. Trois joueurs se sont retournés, dont le gardien.' },
  frites: { mot: ['Une grande frite, s’il vous plaît', 'Een grote friet, alstublieft'], effet: 'La friterie l’a servi deux fois. Il est adopté.' }, arbitre: { mot: ['Mais enfin, arbitre !', 'Allee, scheids!'], effet: 'Le délégué a souri. L’arbitre, moins.' },
  merci: { mot: ['Merci, à demain', 'Merci, tot morgen'], effet: 'La dame du linge a rougi.' }, horsjeu: { mot: ['J’étais pas hors-jeu', 'Dat was geen buitenspel'], effet: 'Il le dit déjà mieux que l’avant-centre.' },
};
export const motDe = (p: Partie, m: MotAppris): string => MOTS_APPRIS[m].mot[langueDuClub(p) === 'nl' ? 1 : 0];
export function accueillir(p: Partie, id: string, l: Logement, parrain: string, mots: MotAppris[]): Resultat {
  const j = p.players[id], r = assurerRacines(p); if (!j || aAccueillir(p) === null || r.accueils[id]) return { ok: false, texte: 'Il a déjà trouvé ses marques.' }; const x = prixLogement(p, l); if (x && !peutPayer(p, x)) return { ok: false, texte: `Il manque ${x.toLocaleString('fr-BE')} € pour le premier mois.` }; if (x) mouvement(p, 'locations', -x);
  const bon = envieLogement(p, id) === l, q = p.players[parrain], pareil = !!q && (q.nationality === j.nationality || langueDe(q) === langueDe(j)); r.accueils[id] = { logement: l, parrain, mots: mots.slice(0, 3), depuis: p.date, v: (bon ? 0.22 : 0.08) + (pareil ? 0.12 : 0.05) + (mots.includes('bonjour') ? 0.03 : 0) + (aDeja(p, 'accueilJoueurs') ? 0.12 : 0) }; delete r.arrives[id];
  j.morale = clamp(j.morale + (bon ? 9 : 3)); if (q) q.morale = clamp(q.morale + 3); return { ok: true, texte: `${mots[0] ? MOTS_APPRIS[mots[0]].effet : 'Il pose son sac.'} ${q ? `${q.lastName} passera le chercher demain matin.` : ''}`.trim() };
}
export const integration = (p: Partie, id: string): number | null => p.racines?.accueils[id]?.v ?? null;

/* ---------------------------------------------------------------- ceux du village */

export function estDuCru(p: Partie, id: string): boolean {
  if (p.racines?.formes?.includes(id)) return true; const j = p.players[id], n = niveau(p); if (!j || !belge(j) || p.affaires?.recrues.some((x) => x.id === id) || p.marche?.empruntes.some((x) => x.playerId === id)) return false; return Rng.fromSeed(`cru:${p.seed}:${p.clubId}:${id}`).chance(n >= 8 ? 0.38 : n >= 6 ? 0.28 : n >= 3 ? 0.14 : 0.06);
}
export const joueursDuCru = (p: Partie): string[] => eff(p).filter((j) => estDuCru(p, j.id)).map((j) => j.id);
export const noterForme = (p: Partie, id: string): void => { const r = assurerRacines(p); (r.formes ??= []).push(id); };
/** Une défaite se pardonne mieux quand ce sont les gamins du coin qui ont perdu. */
export function pardonDuCru(p: Partie, m: MatchJoue, d: number): number { if (d >= 0) return d; const n = m.result.players.filter((x) => x.minutes >= 45 && p.players[x.playerId]?.clubId === p.clubId && estDuCru(p, x.playerId)).length; return d * (1 - Math.min(0.35, n * 0.07)); }
/** Quand le président a salué la rue, les voisins viennent voir leurs gamins pendant deux mois. */
export const publicDuCru = (p: Partie, date: string): number => { const r = p.racines?.rue; return r && daysBetween(r.date, date) <= 60 ? 1 + Math.min(0.12, r.vus.length * 0.03) : 1; };
export const RUE_MAX = 4;
export const rueAVisiter = (p: Partie): boolean => joueursDuCru(p).length >= 2 && (!p.racines?.rue || daysBetween(p.racines.rue.date, p.date) >= 60);
const VOISINS = ['« Il cassait mes carreaux, à six ans. Dimanche, je viens l’applaudir. »', '« Je lui ai appris à rouler à vélo. Le foot, c’est pas moi. »', '« Dites-lui de rendre l’échelle. Et qu’il marque. »', '« Sa grand-mère garde tous les articles. Même les mauvais. »', '« On viendra à huit. On prendra toute la barrière. »', '« Quand il marque, on l’entend d’ici. Quand il rate, aussi. »'];
export const voisinDe = (p: Partie, id: string): string => VOISINS[Math.floor(Rng.fromSeed(`voisin:${p.seed}:${id}:${p.pyramid.year}`).next() * VOISINS.length)]!;
export function saluerRue(p: Partie, vus: string[]): Resultat { if (!rueAVisiter(p) || !vus.length) return { ok: false, texte: '' }; const l = vus.filter((id) => estDuCru(p, id)).slice(0, RUE_MAX), s = assurerSupporters(p); assurerRacines(p).rue = { date: p.date, vus: l }; s.humeur = clamp(s.humeur + effetGeste(p, 'rue', l.length)); for (const id of l) { const j = p.players[id]!; j.morale = clamp(j.morale + 3); } return { ok: true, texte: `${l.length === 1 ? 'Une famille viendra' : `${l.length} familles viendront`} au prochain match. Vous repartez avec un pot de confiture.` }; }

/* ---------------------------------------------------------------- le préparateur mental */

export const mentalPossible = (p: Partie): boolean => niveau(p) <= 2;
/** La psychologue du groupe est déjà payée par le club : ses séances ne coûtent rien de plus. */
export const prixMental = (p: Partie): number => (aDeja(p, 'psychologue') ? 0 : niveau(p) === 1 ? 6_500 : 2_800);
export function engagerMental(p: Partie): Resultat { const r = assurerRacines(p); if (!mentalPossible(p) || r.mental) return { ok: false, texte: '' }; const x = prixMental(p); if (!peutPayer(p, x)) return { ok: false, texte: 'La caisse ne suit pas.' }; if (x) mouvement(p, 'staff', -x); r.mental = { nom: Rng.fromSeed(`mental:${p.seed}:${p.clubId}`).pick(['Claire Vandamme', 'Olivier Servais', 'Nathalie Brems', 'Karim Lahlou']), depuis: p.date, seances: {} }; return { ok: true, texte: `${r.mental.nom} a demandé une pièce sans téléphone.` }; }
export const arreterMental = (p: Partie): void => { if (p.racines) delete p.racines.mental; };
export const seanceMentalePossible = (p: Partie): boolean => !!p.racines?.mental && (!p.racines.mental.derniere || daysBetween(p.racines.mental.derniere, p.date) >= 6);
/** Ceux qui en ont le plus besoin. */
export const patientsMentaux = (p: Partie): string[] => eff(p).sort((a, b) => a.morale + a.form * 5 + a.attributes.composure - (b.morale + b.form * 5 + b.attributes.composure)).slice(0, 3).map((j) => j.id);
export const SOUFFLES = 5;
/** `justes` : combien de respirations tenues au bon moment. */
export function seanceMentale(p: Partie, id: string, justes: number): Resultat {
  const m = p.racines?.mental, j = p.players[id]; if (!m || !j || !seanceMentalePossible(p)) return { ok: false, texte: '' }; const q = clamp(justes, 0, SOUFFLES) / SOUFFLES; m.derniere = p.date; m.seances[id] = (m.seances[id] ?? 0) + q; j.morale = clamp(j.morale + 3 + 7 * q); if (j.form < 0) j.form = Math.round(j.form * (1 - 0.5 * q) * 10) / 10;
  if (m.seances[id]! >= 4 && j.attributes.composure < 19) { m.seances[id] = 0; j.attributes.composure++; dire(p, `${j.firstName} ${j.lastName} ne tremble plus devant le but. ${m.nom} sourit, sans rien dire.`); }
  return { ok: true, texte: q >= 0.8 ? 'Ses épaules sont descendues de trois centimètres. « Je revois le penalty. Mais il ne me fait plus rien. »' : q >= 0.4 ? '« Ça va mieux. Un peu. » Il reviendra.' : 'Il regarde sa montre. Vous aussi, un peu.' };
}

/* ---------------------------------------------------------------- chaque jour */

export function racinesJour(p: Partie): void {
  const r = p.racines; if (!r) return; const s = new Set(p.squads[p.clubId] ?? []); for (const id of Object.keys(r.coachs)) if (!s.has(id) || !equipesACoacher(p).some((e) => e.cat === r.coachs[id]!.cat)) delete r.coachs[id]; for (const id of Object.keys(r.accueils)) if (!s.has(id)) delete r.accueils[id]; for (const [id, d] of Object.entries(r.arrives)) if (!s.has(id) || addDays(d, 60) < p.date) delete r.arrives[id]; if (r.formes) r.formes = r.formes.filter((id) => s.has(id));
  if (r.mental && !mentalPossible(p)) delete r.mental; if (r.mental && prixMental(p) && p.date.slice(8) === '01') mouvement(p, 'staff', -prixMental(p));
  if (weekday(p.date) === 3 && !['06', '07'].includes(p.date.slice(5, 7))) for (const [id, c] of Object.entries(r.coachs)) { const j = p.players[id]!; if (j.injuryDays > 0) continue; c.seances++; j.fatigue = clamp(j.fatigue + 4); if (j.morale < 75) j.morale = clamp(j.morale + 1); const e = assurerJeunes(p).equipes.find((q) => q.cat === c.cat); if (e) e.qualite = clamp(e.qualite + 0.4); if (c.seances === 20) dire(p, `${j.firstName} ${j.lastName} entraîne les ${c.cat} depuis vingt mercredis. Les parents l’appellent par son prénom.`); }
  if (weekday(p.date) === 1) for (const [id, a] of Object.entries(r.accueils)) { if (a.v >= 1) continue; const j = p.players[id]!, q = p.players[a.parrain]; a.v = Math.min(1, a.v + 0.035 + (q && s.has(q.id) ? 0.015 : 0) + a.mots.length * 0.004 + (aDeja(p, 'accueilJoueurs') ? 0.02 : 0)); if (j.morale < 70) j.morale = clamp(j.morale + 1); if (a.v >= 1) { j.form = clamp(j.form + 1, -5, 5); j.morale = clamp(j.morale + 8); const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + 2); dire(p, `${j.firstName} ${j.lastName} a raconté sa première blague dans la langue du vestiaire. Elle était mauvaise. Tout le monde a ri.`); } }
}
