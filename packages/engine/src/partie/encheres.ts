/**
 * Se battre pour un joueur, puis voir ce qu'il devient. Deux présidents à la même table et un joueur qui hésite ; les jeunes que les centres
 * professionnels ne gardent pas ; l'essai en vrai, dans un amical ; et en juin, les comptes : cette recrue, c'était une bonne idée ?
 */
import { corpsSigne } from './clinique.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { generatePlayer } from '../world/generate.ts';
import { playerAbility } from '../world/positions.ts';
import type { AttributeKey, Player, Position } from '../world/types.ts';
import { assurerAffaires } from './affaires.ts';
import { presidentDe } from './entourage.ts';
import { ageDe, assurerMercato, chancesAccord, indemnite, minutesSaison, proposer, sousCouleurs, type Candidat } from './mercato.ts';
import { estPro, salaireDemande } from './pro.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const nom = (j: Player) => `${j.firstName} ${j.lastName}`;
const eur = (x: number) => `${Math.round(x).toLocaleString('fr-BE')} €`;
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };

/* ---------------------------------------------------------------- deux présidents, un joueur */

export interface Enchere {
  id: string; club: string; date: string; moi: number; lui: number; pas: number; /** Jusqu'où l'autre ira (il ne le dit pas). */ plafond: number;
  /** Où penche le joueur, en pas : au-dessus de zéro, vers nous. */ coeur: number; projet?: boolean; sorti?: boolean; mot: string; qui: 'lui' | 'joueur'; fin?: 'gagne' | 'perdu';
}
export type Coup = 'monter' | 'sauter' | 'projet' | 'trancher' | 'laisser';
export const enchereEnCours = (p: Partie): Enchere | null => { const e = p.affaires?.enchere; return e && !e.fin && e.date === p.date ? e : null; };
/** Un rival est sur le coup et le joueur peut signer : on peut se retrouver à la même table. */
export const encherePossible = (p: Partie, id: string): boolean => { const c = assurerMercato(p).candidats.find((x) => x.playerId === id), e = p.affaires?.enchere; return !!c?.convoite && !c.refus && !sousCouleurs(p, c) && !!p.pyramid.clubs[c.convoite] && !(e?.id === id && e.fin); };
/** Le joueur vers qui il penche, avec l'argent et le cœur. */
export const penche = (e: Enchere): number => clamp((e.moi - e.lui) / e.pas + e.coeur, -6, 6);

export function ouvrirEnchere(p: Partie, id: string): Resultat {
  if (enchereEnCours(p)?.id === id) return { ok: true, texte: 'Tout le monde est à table.' };
  if (!encherePossible(p, id)) return { ok: false, texte: 'Personne d’autre n’est sur le coup.' };
  const c = assurerMercato(p).candidats.find((x) => x.playerId === id)!, j = p.players[id]!, r = Rng.fromSeed(`enchere:${p.seed}:${id}:${p.date}`), k = Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));
  const pas = estPro(p) ? Math.max(1_000, Math.round(salaireDemande(p, j) * 0.5 / 500) * 500) : Math.max(25, Math.round(50 * k / 25) * 25), lui = pas * r.int(1, 2);
  const club = p.pyramid.clubs[c.convoite!]!; c.suivi = p.date;
  assurerAffaires(p).enchere = { id, club: c.convoite!, date: p.date, moi: 0, lui, pas, plafond: lui + pas * r.int(2, 7), coeur: Math.round((chancesAccord(p, id, 'rotation') - 52) / 16), qui: 'lui', mot: `« ${club.short} t’attend. ${eur(lui)} à la signature, et tu commences lundi. »` };
  return { ok: true, texte: `${presidentDe(p, c.convoite!)} est déjà là.` };
}

/** L'autre président répond, ou repose son stylo. */
function riposte(p: Partie, e: Enchere, r: Rng): void {
  if (e.sorti) return;
  if (penche(e) < 0) { e.qui = 'joueur'; e.mot = 'Il vous écoute, mais il regarde encore de l’autre côté.'; return; }
  const n = Math.max(e.lui, e.moi) + e.pas * (r.chance(0.2) ? 2 : 1);
  if (n <= e.plafond) { e.lui = n; e.qui = 'lui'; e.mot = r.pick([`« ${eur(n)}. Et je le connais depuis tout petit. »`, `« ${eur(n)}. Ne l’écoute pas. »`, `Il barre son chiffre et écrit ${eur(n)}.`, `« Bon. ${eur(n)}. On ne va pas y passer la nuit. »`]); return; }
  e.sorti = true; e.qui = 'lui'; e.mot = r.pick(['Il repose son stylo. « À ce prix-là, je vous le laisse. »', '« Vous êtes fou. » Il finit son café et ne dit plus rien.']);
}

export function jouerEnchere(p: Partie, coup: Coup): Resultat {
  const e = enchereEnCours(p), j = e && p.players[e.id]; if (!e || !j) return { ok: false, texte: 'La table est vide.' };
  const m = assurerMercato(p), club = p.pyramid.clubs[e.club]!, r = Rng.fromSeed(`coup:${p.seed}:${e.id}:${e.moi}:${e.lui}:${coup}`);
  const perdu = (texte: string): Resultat => { e.fin = 'perdu'; e.mot = texte; e.qui = 'joueur'; m.candidats = m.candidats.filter((x) => x.playerId !== e.id); dire(p, `${nom(j)} a choisi ${club.name}.`); delete p.players[e.id]; return { ok: true, texte }; };
  if (coup === 'laisser') return perdu(`${j.lastName} vous serre la main. « Une autre fois, peut-être. »`);
  if (coup === 'monter' || coup === 'sauter') {
    const n = Math.max(e.moi, e.sorti ? e.moi : e.lui) + e.pas * (coup === 'sauter' ? 3 : 1);
    if (!peutPayer(p, n + indemnite(p, e.id) + 12.5)) return { ok: false, texte: `Vous n’avez pas ${eur(n)} en caisse.` };
    e.moi = n; if (coup === 'sauter') e.plafond -= e.pas * r.int(0, 2);
    riposte(p, e, r); return { ok: true, texte: e.mot };
  }
  if (coup === 'projet') {
    if (e.projet) return { ok: false, texte: 'Il a déjà entendu votre discours.' };
    e.projet = true; const g = clamp(1 + Math.round((assurerVie(p).comite.confiance - 45) / 30) + r.int(0, 1), 0, 3); e.coeur += g; riposte(p, e, r);
    if (!e.sorti && e.qui === 'joueur' || g === 0) { e.qui = 'joueur'; e.mot = g ? `${j.lastName} hoche la tête. Votre projet lui parle.` : `${j.lastName} sourit poliment. Il en a entendu d’autres.`; }
    return { ok: true, texte: e.mot };
  }
  if (!e.sorti && penche(e) + r.normal(0, 0.6) <= 0) return perdu(`${j.lastName} se tourne vers ${club.short}. « Désolé, président${p.president.titre === 'Présidente' ? 'e' : ''}. »`);
  if (e.sorti && e.moi === 0 && e.coeur < -2) return perdu(`${j.lastName} préfère encore attendre une autre offre.`);
  const pro = estPro(p), termes = pro ? { salaire: salaireDemande(p, j), annees: 2, prime: e.moi } : undefined;
  if (!pro && !peutPayer(p, e.moi + indemnite(p, e.id) + 12.5)) return { ok: false, texte: `Vous n’avez pas ${eur(e.moi)} en caisse.` };
  const x = proposer(p, e.id, 'rotation', true, termes); if (!x.ok) return x; corpsSigne(p, e.id);
  if (e.moi > 0) { mouvement(p, 'transferts', -e.moi); const l = assurerAffaires(p).recrues.find((y) => y.id === e.id); if (l) l.cout += e.moi; }
  if (p.entourage) { const c = `club:${e.club}`; p.entourage.liens[c] = clamp((p.entourage.liens[c] ?? 50) - 3); }
  e.fin = 'gagne'; e.qui = 'joueur'; e.mot = `${nom(j)} prend votre stylo et signe.`; return { ok: true, texte: e.mot };
}

/* ---------------------------------------------------------------- les recalés des centres */

export interface Confiance { v: number; centre: string; parle?: string }
export const MOTS_CONFIANCE = (v: number): string => (v < 35 ? 'Il n’y croit plus. Il demande pardon à chaque ballon perdu.' : v < 55 ? 'Il commence à relever la tête.' : v < 80 ? 'Il ose de nouveau.' : 'Il joue comme avant, et mieux.');
/** Fin juin, les centres font le tri : quatre jeunes doués restent sur le carreau. */
function recalesEte(p: Partie): void {
  const a = assurerAffaires(p), an = Number(p.date.slice(0, 4)); if (p.date.slice(5) !== '06-22' || a.recales === an || niveau(p) === 1) return;
  a.recales = an; const r = Rng.fromSeed(`recales:${p.seed}:${an}`), f = p.pyramid.clubs[p.clubId]!.strength, l = niveau(p);
  const centres = Object.values(p.pyramid.series).filter((s) => s.level <= 2).flatMap((s) => s.clubIds).map((c) => p.pyramid.clubs[c]!).filter((c) => !c.reserveOf && !c.u23); if (!centres.length) return;
  for (let i = 0; i < 4; i++) {
    const id = `j-${p.nextPlayer++}`, pos = r.pick(['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'] as Position[]), j = generatePlayer(r, id, pos, f + r.normal(-0.3, 0.45), p.date, null, [17, 19]); j.potential = clamp(Math.max(j.potential, playerAbility(j) + 2 + r.next() * 3), 1, 19.5); j.morale = 34;
    p.players[id] = j; assurerMercato(p).candidats.push({ playerId: id, origine: null, niveauOrigine: Math.min(9, l), distanceKm: r.int(4, 40), attente: Math.round(assurerVie(p).defraiement * 0.6 / 5) * 5, flou: r.normal(0, 0.7), repere: p.date, recale: r.pick(centres).short });
  }
  dire(p, 'Les centres de formation ont fait leur tri. Quatre jeunes sont sans club du jour au lendemain, et ils vous sont signalés.');
}
export const confianceDe = (p: Partie, id: string): Confiance | null => p.affaires?.confiance[id] ?? null;
const FORTS: Record<string, AttributeKey[]> = { GK: ['goalkeeping', 'composure'], CB: ['marking', 'heading'], FB: ['pace', 'tackling'], DM: ['tackling', 'positioning'], CM: ['passing', 'stamina'], AM: ['vision', 'dribbling'], W: ['dribbling', 'pace'], ST: ['finishing', 'composure'] };
function gagner(p: Partie, id: string, x: number): void {
  const c = confianceDe(p, id), j = p.players[id]; if (!c || !j) return; const avant = c.v; c.v = clamp(c.v + x);
  for (const s of [50, 75, 95]) if (avant < s && c.v >= s) {
    for (const k of FORTS[j.position] ?? []) if (j.attributes[k] < 19) j.attributes[k]++;
    dire(p, s === 95 ? `${nom(j)}, recalé par ${c.centre}, a retrouvé tout son football.` : `${nom(j)} reprend confiance. Ce qu’il avait appris à ${c.centre} revient.`); if (s === 95) { delete p.affaires!.confiance[id]; j.morale = clamp(j.morale + 8); }
  }
}
export const parlerPossible = (p: Partie, id: string): boolean => { const c = confianceDe(p, id); return !!c && (!c.parle || addDays(c.parle, 28) <= p.date); };
export function rassurer(p: Partie, id: string): Resultat {
  const j = p.players[id]; if (!j || !parlerPossible(p, id)) return { ok: false, texte: 'Laissez-lui un peu de temps.' };
  confianceDe(p, id)!.parle = p.date; j.morale = clamp(j.morale + 3); gagner(p, id, 7); return { ok: true, texte: `« Ici, tu as le droit de rater. » ${j.lastName} ne répond pas, mais il reste un peu plus longtemps après l’entraînement.` };
}
export function recalesJour(p: Partie): void {
  recalesEte(p); const a = p.affaires; if (!a || weekday(p.date) !== 1) return;
  const eff = new Set(p.squads[p.clubId] ?? []), m = p.matchs.at(-1), recent = m && addDays(m.date, 7) >= p.date ? m.result.players : null;
  for (const id of Object.keys(a.confiance)) { if (!eff.has(id)) { delete a.confiance[id]; continue; } const min = recent?.find((l) => l.playerId === id)?.minutes ?? 0; gagner(p, id, (min >= 45 ? 3 : min > 0 ? 1.5 : 0) + (p.players[id]!.morale >= 62 ? 1 : 0)); }
}

/* ---------------------------------------------------------------- à l'essai dans un amical */

export const prochainAmical = (p: Partie): { date: string; adversaire: string } | null => { const x = (p.coupes?.amicaux ?? []).filter((a) => a.pour === undefined && a.date > p.date).sort((a, b) => (a.date < b.date ? -1 : 1))[0]; return x ? { date: x.date, adversaire: x.adversaire } : null; };
export const invitesAmical = (p: Partie): Candidat[] => assurerMercato(p).candidats.filter((c) => c.amical && !c.refus);
export function inviterAmical(p: Partie, id: string): Resultat {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === id), a = prochainAmical(p), j = p.players[id]; if (!c || !j || !a) return { ok: false, texte: 'Aucun amical n’est prévu.' };
  if (c.amical) return { ok: false, texte: 'Il est déjà invité.' }; if (c.vuAmical) return { ok: false, texte: 'Il a déjà joué son amical.' }; if (invitesAmical(p).length >= 3) return { ok: false, texte: 'Trois joueurs à l’essai, c’est déjà beaucoup pour un amical.' };
  c.amical = a.date; c.suivi = p.date; return { ok: true, texte: `${nom(j)} jouera l’amical du ${a.date.slice(8)}/${a.date.slice(5, 7)}. Il amène ses chaussures.` };
}
/** Après l'amical : ce qu'on a vu, en vrai, avec notre maillot. */
export function essaisAmical(p: Partie): void {
  for (const c of invitesAmical(p)) {
    if (c.amical! > p.date) continue; delete c.amical; const j = p.players[c.playerId]; if (!j) continue;
    const r = Rng.fromSeed(`essai-amical:${p.seed}:${c.playerId}`), a = playerAbility(j), e = a - p.pyramid.clubs[p.clubId]!.strength; c.essai = Math.round((a + r.normal(0, 0.2)) * 10) / 10; c.vuAmical = true;
    const n = e + r.normal(0, 0.8), but = j.position !== 'GK' && r.chance(j.position === 'ST' ? 0.4 : 0.15);
    dire(p, `${nom(j)}, à l’essai, a joué ${r.int(40, 70)} minutes${but ? ' et marqué un but' : ''}. ${n > 0.8 ? 'Le banc s’est levé deux fois.' : n > -0.3 ? 'Il n’a pas paru perdu.' : 'Il a souvent couru après le ballon.'}`);
  }
}

/* ---------------------------------------------------------------- les comptes de juin */

export interface Recrue { id: string; cout: number; le: string }
export type Verdict = 'reussite' | 'correct' | 'rate';
export interface LigneBilan { id: string; nom: string; position: Position; cout: number; matchs: number; buts: number; verdict: Verdict; mot: string }
export interface Bilan { annee: number; le: string; lignes: LigneBilan[]; avant: number; apres: number; vu?: boolean }
export function noterRecrue(p: Partie, id: string, cout: number): void { const a = assurerAffaires(p); a.recrues = a.recrues.filter((x) => x.id !== id); a.recrues.push({ id, cout, le: p.date }); }
export function bilanRecrues(p: Partie): void {
  const a = p.affaires; if (!a) return; const debut = `${p.pyramid.year}-06-01`, fin = `${p.pyramid.year + 1}-05-01`, l = a.recrues.filter((x) => x.le >= debut && x.le < fin && p.players[x.id]); a.recrues = a.recrues.filter((x) => x.le >= fin); if (!l.length) return;
  const min = minutesSaison(p), tot = Math.max(1, p.matchs.length) * 90, f = p.pyramid.clubs[p.clubId]!.strength, eff = new Set(p.squads[p.clubId] ?? []);
  const lignes = l.map(({ id, cout, le }): LigneBilan => {
    const j = p.players[id]!, depuis = Math.max(270, p.matchs.filter((m) => m.date >= le).length * 90), part = (min[id] ?? 0) / Math.min(tot, depuis), li = p.matchs.map((m) => m.result.players.find((x) => x.playerId === id)).filter((x) => x && x.minutes > 0), buts = li.reduce((s, x) => s + x!.goals, 0), e = playerAbility(j) - f, n = part * 2.2 + e * 0.6 + (ageDe(j, p.date) <= 21 ? 0.25 : 0) + (cout ? 0 : 0.15);
    const verdict: Verdict = !eff.has(id) ? 'rate' : n >= 1.35 ? 'reussite' : n >= 0.6 ? 'correct' : 'rate';
    return { id, nom: nom(j), position: j.position, cout, matchs: li.length, buts, verdict, mot: !eff.has(id) ? 'Déjà reparti.' : verdict === 'reussite' ? (buts >= 8 ? 'On scande son nom.' : 'On ne se souvient plus de l’équipe sans lui.') : verdict === 'correct' ? 'Il a fait le travail, sans bruit.' : part < 0.2 ? 'On l’a surtout vu sur le banc.' : 'Il n’a jamais trouvé sa place.' };
  }).slice(0, 7);
  const avant = a.flair, s = lignes.reduce((x, y) => x + (y.verdict === 'reussite' ? 5 : y.verdict === 'rate' ? -4 : 1), 0); a.flair = clamp(50 + (avant - 50) * 0.8 + clamp(s, -12, 15)); a.bilan = { annee: p.pyramid.year, le: p.date, lignes, avant, apres: a.flair };
}
export const bilanAVoirRecrues = (p: Partie): Bilan | null => { const b = p.affaires?.bilan; return b && !b.vu && addDays(b.le, 40) >= p.date ? b : null; };
export const motFlair = (v: number): string => (v >= 68 ? 'Dans la région, on dit que vous avez l’œil. Les joueurs décrochent quand vous appelez.' : v >= 54 ? 'On commence à regarder qui vous recrutez.' : v >= 42 ? 'Vos recrues ne font parler personne, ni en bien ni en mal.' : 'On se méfie : trop de joueurs sont venus ici pour rien.');
