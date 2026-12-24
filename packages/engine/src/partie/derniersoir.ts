/**
 * Le dernier soir du mercato, au bureau, de 18 heures à minuit. Deux téléphones sonnent en même temps et on n'en décroche qu'un. Attendre fait
 * parfois monter le prix, parfois raccrocher l'autre ; et un papier envoyé trop tard n'arrive jamais.
 */
import { encaisserVente, netVente } from './partage.ts';
import { Rng } from '../rng.ts';
import { generatePlayer } from '../world/generate.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player, Position } from '../world/types.ts';
import { assurerAffaires, quitterClub, valeurAffaire } from './affaires.ts';
import { deadlineDuJour, estEmprunte } from './marche.ts';
import { assurerMercato, clubsVoisins, EFFECTIF_MAX, EFFECTIF_MIN, posteLePlusFaible, proposer, tempsDeJeu, niveauMarche } from './mercato.ts';
import { estPro, salaireDemande } from './pro.ts';
import type { Partie } from './types.ts';
import { ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export const HEURES_SOIR = ['18 h', '19 h', '20 h', '21 h', '22 h', '23 h', '23 h 45'];
const DEBUT = 9;
export type NatureAppel = 'vente' | 'libre' | 'rien';
export interface Appel { nature: NatureAppel; club?: string; playerId?: string; montant: number; mot: string; /** Il rappelle, et il s'en souvient. */ rappel?: boolean }
export interface Soir { heure: number; fixe: Appel; mobile: Appel; /** Téléphone décroché. */ ligne?: 'fixe' | 'mobile'; reponse?: string; /** Appels qui reviendront à une heure donnée. */ retours: { h: number; a: Appel }[]; faits: string[]; fini?: boolean }
const eur = (x: number) => `${Math.round(x).toLocaleString('fr-BE')} €`, nom = (j: Player) => `${j.firstName} ${j.lastName}`;
const rond = (x: number) => { const k = x >= 100_000 ? 5_000 : x >= 10_000 ? 1_000 : x >= 1_000 ? 100 : 25; return Math.max(25, Math.round(x / k) * k); };

export const soirPossible = (p: Partie): boolean => { const d = deadlineDuJour(p); return !!d && (!!d.soir || !d.fini) && !d.soir?.fini; };
export const soirEnCours = (p: Partie): Soir | null => deadlineDuJour(p)?.soir ?? null;

function appel(p: Partie, s: Soir, r: Rng, sauf?: Appel): Appel {
  const nous = p.squads[p.clubId] ?? [], pris = new Set([sauf?.playerId, ...s.retours.map((x) => x.a.playerId)]), f = niveauMarche(p), sorte = r.next();
  if (sorte < 0.48 && nous.length > EFFECTIF_MIN + 1) {
    const arrives = new Set(assurerAffaires(p).recrues.filter((x) => x.le === p.date).map((x) => x.id)); // signé ce soir, il n'est pas déjà à vendre
    const l = nous.filter((id) => !pris.has(id) && !arrives.has(id) && !estEmprunte(p, id) && p.players[id]!.injuryDays < 10).sort((a, b) => playerAbility(p.players[b]!) - playerAbility(p.players[a]!)).slice(0, 12), clubs = clubsVoisins(p).filter((c) => c !== sauf?.club && Math.abs(p.pyramid.clubs[c]!.strength - f) < 2.5);
    if (l.length && clubs.length) { const id = r.pick(l), c = r.pick(clubs), j = p.players[id]!, m = rond(valeurAffaire(p, id) * (0.7 + r.next() * 0.5)); return { nature: 'vente', club: c, playerId: id, montant: m, mot: `« Ici ${p.pyramid.clubs[c]!.short}. On veut ${j.lastName}, ce soir. ${eur(m)}. »` }; }
  }
  if (sorte < 0.88) {
    const id = `j-${p.nextPlayer++}`, pos: Position = r.chance(0.6) ? posteLePlusFaible(p, r) : r.pick(['CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'] as Position[]), j = generatePlayer(r, id, pos, f + r.normal(0.35, 0.6), p.date, null, [20, 31]); p.players[id] = j;
    const m = rond(estPro(p) ? salaireDemande(p, j) * (1 + r.next() * 2) : 70 * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45)) * (1 + r.next() * 3)), club = r.pick(clubsVoisins(p));
    return { nature: 'libre', playerId: id, montant: m, mot: `« Mon transfert à ${p.pyramid.clubs[club]?.short ?? 'un autre club'} vient de tomber à l’eau. Je signe ce soir pour ${eur(m)}. »` };
  }
  return { nature: 'rien', montant: 0, mot: r.pick(['« Pardon, je crois que j’ai fait un faux numéro. »', '« Bonsoir, c’est le journal. Vous avez du neuf pour demain ? »', '« C’est moi. Tu rentres manger ? »', '« Allô ? Je voulais juste savoir s’il restait des places pour samedi. »']) };
}
function sonner(p: Partie, s: Soir): void {
  const r = Rng.fromSeed(`soir:${p.seed}:${p.date}:${s.heure}`), v = s.retours.filter((x) => x.h === s.heure).map((x) => x.a); s.retours = s.retours.filter((x) => x.h !== s.heure);
  const [a, b] = v; const x = a ?? appel(p, s, r), y = b ?? appel(p, s, r, x); [s.fixe, s.mobile] = r.chance(0.5) ? [x, y] : [y, x]; delete s.ligne; delete s.reponse;
}
/** S'installer au bureau : l'après-midi passe d'un coup. */
export function commencerSoir(p: Partie): Soir | null {
  const d = deadlineDuJour(p); if (!d || !soirPossible(p)) return null; if (d.soir) return d.soir;
  d.heure = Math.max(d.heure, DEBUT); const vide: Appel = { nature: 'rien', montant: 0, mot: '' }; d.soir = { heure: 0, fixe: vide, mobile: vide, retours: [], faits: [] }; sonner(p, d.soir); return d.soir;
}
export const appelEnCours = (s: Soir): Appel | null => (s.ligne ? s[s.ligne] : null);
export function decrocher(p: Partie, ligne: 'fixe' | 'mobile'): Appel | null { const s = soirEnCours(p); if (!s || s.fini || s.ligne) return null; s.ligne = ligne; const a = s[ligne]; if (a.nature === 'rien') s.reponse = a.mot; return a; }
/** À minuit moins le quart, l'ordinateur de la fédération rame : un papier sur deux arrive trop tard. */
export const RISQUE_TARD = 0.5;
export type ReponseSoir = 'oui' | 'attendre' | 'non';
export function repondreSoir(p: Partie, x: ReponseSoir): Resultat {
  const s = soirEnCours(p), a = s && appelEnCours(s), j = a?.playerId ? p.players[a.playerId] : undefined; if (!s || !a || !j || s.reponse) return { ok: false, texte: 'Il a déjà raccroché.' };
  const r = Rng.fromSeed(`rep-soir:${p.seed}:${p.date}:${s.heure}:${a.playerId}:${x}`), finir = (texte: string, fait?: string): Resultat => { s.reponse = texte; if (fait) s.faits.push(fait); return { ok: true, texte }; }, tard = s.heure === HEURES_SOIR.length - 1, rate = tard && r.chance(RISQUE_TARD), club = a.club ? p.pyramid.clubs[a.club]! : null;
  if (x === 'non') return finir(a.nature === 'vente' ? '« Dommage. On trouvera ailleurs. »' : '« Je comprends. Bonne soirée. »');
  if (x === 'attendre') {
    if (tard) return { ok: false, texte: 'Il est minuit moins le quart. C’est maintenant.' };
    if (!r.chance(a.rappel ? 0.4 : 0.66)) return finir(a.nature === 'vente' ? '« Alors tant pis, j’en appelle un autre. » Il raccroche.' : '« Je n’ai pas le temps d’attendre. » Il raccroche.');
    const m = rond(a.montant * (a.nature === 'vente' ? 1.15 + r.next() * 0.2 : 0.72 + r.next() * 0.13)); s.retours.push({ h: s.heure + 1, a: { ...a, montant: m, rappel: true, mot: a.nature === 'vente' ? `« C’est encore ${club!.short}. ${eur(m)} pour ${j.lastName}. Dernier prix. »` : `« C’est encore moi. ${eur(m)}, et je viens tout de suite. »` } });
    return finir(a.nature === 'vente' ? '« Je vois ce que je peux faire. Je vous rappelle. »' : '« Je réfléchis encore une heure. »');
  }
  if (a.nature === 'vente') {
    if ((p.squads[p.clubId] ?? []).length <= EFFECTIF_MIN) return { ok: false, texte: `Il faut garder au moins ${EFFECTIF_MIN} joueurs.` };
    if (rate) return finir(`Le papier part à 0 h 01. Refusé : ${j.lastName} reste chez vous.`, `${nom(j)} : papier refusé, il reste`);
    quitterClub(p, j.id, a.club!); encaisserVente(p, a.montant); p.nouvelles.push({ date: p.date, type: 'club', texte: `Dernier soir du mercato : ${nom(j)} part à ${club!.name} pour ${eur(a.montant)}.` });
    return finir(`${j.lastName} vient chercher ses chaussures. ${eur(netVente(p, a.montant))} pour le club.`, `${nom(j)} part, ${eur(a.montant)}`);
  }
  if ((p.squads[p.clubId] ?? []).length >= EFFECTIF_MAX) return { ok: false, texte: `L’effectif est complet (${EFFECTIF_MAX} joueurs).` };
  if (!peutPayer(p, a.montant + 12.5)) return { ok: false, texte: `Vous n’avez pas ${eur(a.montant)} en caisse.` };
  if (rate) return finir('Le papier part à 0 h 01. Refusé : il ne jouera pas pour vous.', `${nom(j)} : papier refusé`);
  const m = assurerMercato(p); m.candidats.push({ playerId: j.id, origine: null, niveauOrigine: niveau(p), distanceKm: r.int(5, 40), attente: 0, flou: 0, repere: p.date, arrange: 0 });
  const y = proposer(p, j.id, 'rotation', true, estPro(p) ? { salaire: salaireDemande(p, j), annees: 1, prime: a.montant } : undefined); if (!y.ok) { m.candidats = m.candidats.filter((c) => c.playerId !== j.id); return y; }
  mouvement(p, 'transferts', -a.montant); const l = assurerAffaires(p).recrues.find((c) => c.id === j.id); if (l) l.cout += a.montant;
  return finir(`${j.lastName} signe sur un coin de table, encore en veste.`, `${nom(j)} arrive`);
}
/** L'heure tourne. Le téléphone qu'on n'a pas décroché s'est tu ; parfois il rappelle. */
export function heureSoir(p: Partie): Soir | null {
  const d = deadlineDuJour(p), s = d?.soir; if (!d || !s || s.fini) return s ?? null;
  const autres = (['fixe', 'mobile'] as const).filter((l) => l !== s.ligne), r = Rng.fromSeed(`silence:${p.seed}:${p.date}:${s.heure}`), garde = new Set(s.retours.map((x) => x.a.playerId));
  for (const l of autres) { const a = s[l]; if (a.nature !== 'rien' && !a.rappel && s.heure < HEURES_SOIR.length - 1 && r.chance(0.4)) { s.retours.push({ h: s.heure + 1, a: { ...a, rappel: true, mot: `« Vous ne répondiez pas. ${a.mot.replace(/^« /, '')}` } }); garde.add(a.playerId); } }
  const h = d.heures[DEBUT + s.heure]; if (h) { h.texte = s.reponse ?? 'Deux téléphones ont sonné dans le vide.'; delete h.candidat; }
  const eff = new Set(p.squads[p.clubId] ?? []); for (const l of ['fixe', 'mobile'] as const) { const a = s[l]; if (a.nature === 'libre' && a.playerId && !eff.has(a.playerId) && !garde.has(a.playerId)) delete p.players[a.playerId]; }
  s.heure++; d.heure = Math.min(d.heures.length, DEBUT + s.heure);
  if (s.heure >= HEURES_SOIR.length) { s.heure = HEURES_SOIR.length; s.fini = true; d.fini = true; for (const x of s.retours) if (x.a.nature === 'libre' && x.a.playerId && !eff.has(x.a.playerId)) delete p.players[x.a.playerId]; s.retours = []; p.nouvelles.push({ date: p.date, type: 'club', texte: s.faits.length ? `Minuit, le mercato est fini. ${s.faits.join('. ')}.` : 'Minuit, le mercato est fini. Rien n’a bougé au club.' }); return s; }
  sonner(p, s); return s;
}
