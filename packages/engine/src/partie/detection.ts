/**
 * La journée de détection : trente inconnus sur le terrain, trois exercices, et pas assez d'yeux pour tout voir. Ce que le président regarde de près,
 * il le sait ; le reste, il le devine à leur façon de courir.
 */
import { Rng } from '../rng.ts';
import { generatePlayer } from '../world/generate.ts';
import { playerAbility } from '../world/positions.ts';
import type { AttributeKey, Player, Position } from '../world/types.ts';
import { enPro } from './grandclub.ts';
import { ageDe, assurerMercato, EFFECTIF_MAX, proposer } from './mercato.ts';
import type { Partie } from './types.ts';
import { mouvement, peutPayer, type Resultat } from './vie.ts';

export const INCONNUS = 30, REGARDS = 5, GARDES_MAX = 3;
export type Exo = 'course' | 'ballon' | 'match';
export const EXOS: Exo[] = ['course', 'ballon', 'match'];
export const NOMS_EXOS: Record<Exo, string> = { course: 'La course', ballon: 'Le ballon', match: 'Le petit match' };
export interface Detection { annee: number; jour: string; etape: number; /** Ceux regardés de près, par exercice. */ regards: Record<Exo, number[]>; fini?: boolean }
export interface Inconnu { n: number; joueur: Player; /** De 0 à 1, ce que son corps montre à chaque exercice. */ vu: Record<Exo, number> }
const POSTES: Position[] = ['GK', 'CB', 'CB', 'FB', 'FB', 'DM', 'CM', 'CM', 'AM', 'W', 'W', 'ST', 'ST'];
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export const coutDetection = (p: Partie): number => (enPro(p) ? 2_500 : 180);
/** Une fois par an, quand les terrains sont libres et que chacun cherche un club. */
export function detectionPossible(p: Partie): boolean { const md = p.date.slice(5), a = Number(p.date.slice(0, 4)); return md >= '05-20' && md <= '07-25' && p.detection?.annee !== a; }
export const detectionEnCours = (p: Partie): Detection | null => (p.detection && !p.detection.fini && p.detection.jour === p.date ? p.detection : null);
export function ouvrirDetection(p: Partie): Resultat {
  if (!detectionPossible(p)) return { ok: false, texte: 'La journée de détection se tient entre la fin mai et juillet, une fois par an.' };
  if (!peutPayer(p, coutDetection(p))) return { ok: false, texte: 'Il faut de quoi payer les dossards, les ballons et le repas.' };
  mouvement(p, 'événements', -coutDetection(p));
  p.detection = { annee: Number(p.date.slice(0, 4)), jour: p.date, etape: 0, regards: { course: [], ballon: [], match: [] } };
  return { ok: true, texte: 'Trente inscrits. Ils sont déjà sur le terrain.' };
}

/** Les trente du jour, toujours les mêmes tant que la journée dure. */
export function inconnus(p: Partie): Inconnu[] {
  const r = Rng.fromSeed(`detection:${p.seed}:${p.clubId}:${p.detection?.annee ?? 0}`), force = p.pyramid.clubs[p.clubId]!.strength, perles = new Set(r.shuffle(Array.from({ length: INCONNUS }, (_, i) => i)).slice(0, 3));
  return Array.from({ length: INCONNUS }, (_, i) => {
    const pos = r.pick(POSTES), perle = perles.has(i), j = generatePlayer(r, `essai-${i}`, pos, force + (perle ? 1.1 : -1.9) + r.normal(0, perle ? 0.3 : 0.7), p.detection?.jour ?? p.date, null, [17, 24]);
    const moy = (...k: AttributeKey[]) => k.reduce((s, x) => s + j.attributes[x], 0) / k.length, sur = (v: number) => clamp(0.5 + (v - force + 0.8) * 0.11 + r.normal(0, 0.05), 0.04, 0.98);
    return { n: i + 1, joueur: j, vu: { course: sur(moy('pace', 'pace', 'stamina')), ballon: sur(pos === 'GK' ? moy('goalkeeping', 'passing') : moy('dribbling', 'passing', 'finishing')), match: sur(playerAbility(j)) } };
  });
}
const PAROLES: Record<Exo, [string, string, string, string]> = {
  course: ['Il court comme on porte une armoire.', 'Il suit, sans plus.', 'De bonnes jambes.', 'Il s’envole. Les autres sont derrière.'],
  ballon: ['Le ballon le fuit.', 'Correct quand on lui laisse le temps.', 'Un pied propre.', 'Le ballon lui colle au pied.'],
  match: ['Perdu sur le terrain.', 'Il fait sa part, on ne le remarque pas.', 'Il lit bien le jeu.', 'Tout passe par lui. Qui est-ce ?'],
};
const rang = (v: number) => (v < 0.32 ? 0 : v < 0.52 ? 1 : v < 0.7 ? 2 : 3);
export interface Regard { exo: Exo; note: 0 | 1 | 2 | 3; texte: string }
/** Ce qu'on a noté sur lui dans le carnet. */
export function notes(p: Partie, n: number, l = inconnus(p)): Regard[] { const d = p.detection; if (!d) return []; const q = l[n - 1]!; return EXOS.filter((e) => d.regards[e].includes(n)).map((exo) => { const note = rang(q.vu[exo]) as Regard['note']; return { exo, note, texte: PAROLES[exo][note] }; }); }
export const regardsRestants = (p: Partie): number => { const d = p.detection; return d && d.etape < 3 ? REGARDS - d.regards[EXOS[d.etape]!].length : 0; };
export function regarderDePres(p: Partie, n: number): boolean { const d = detectionEnCours(p); if (!d || d.etape > 2 || regardsRestants(p) <= 0 || n < 1 || n > INCONNUS) return false; const l = d.regards[EXOS[d.etape]!]; if (l.includes(n)) return false; l.push(n); return true; }
export function exerciceSuivant(p: Partie): void { const d = detectionEnCours(p); if (d && d.etape < 3) d.etape++; }

/** On en garde deux ou trois ; un bon joueur regardé par d'autres peut encore filer. */
export function garderInconnus(p: Partie, ns: number[]): Resultat & { signes: string[] } {
  const d = detectionEnCours(p); if (!d) return { ok: false, texte: 'La journée est finie.', signes: [] };
  const l = inconnus(p), m = assurerMercato(p), signes: string[] = [], partis: string[] = [], r = Rng.fromSeed(`garder:${p.seed}:${d.annee}`); d.fini = true;
  for (const n of [...new Set(ns)].slice(0, GARDES_MAX)) {
    const q = l[n - 1]; if (!q) continue; const nom = `${q.joueur.firstName} ${q.joueur.lastName}`;
    if ((p.squads[p.clubId] ?? []).length >= EFFECTIF_MAX || r.chance(playerAbility(q.joueur) > p.pyramid.clubs[p.clubId]!.strength + 0.5 ? 0.14 : 0.04)) { partis.push(nom); continue; }
    const id = `j-${p.nextPlayer++}`, j: Player = { ...q.joueur, id, morale: 78 }; p.players[id] = j;
    m.candidats.push({ playerId: id, origine: null, niveauOrigine: 9, distanceKm: 8, attente: 0, flou: 0, essai: Math.round(playerAbility(j) * 10) / 10, repere: p.date });
    const x = proposer(p, id, 'remplaçant', true); if (x.ok) signes.push(nom); else { m.candidats = m.candidats.filter((c) => c.playerId !== id); delete p.players[id]; partis.push(nom); }
  }
  const texte = signes.length ? `${signes.join(', ')} ${signes.length > 1 ? 'signent' : 'signe'} au club.${partis.length ? ` ${partis.join(', ')} ${partis.length > 1 ? 'ont choisi' : 'a choisi'} un autre club.` : ''}` : partis.length ? `${partis.join(', ')} ${partis.length > 1 ? 'ont préféré' : 'a préféré'} un autre club.` : 'Vous les remerciez tous. Certains reviendront l’an prochain.';
  return { ok: true, texte, signes };
}
export const ageInconnu = (p: Partie, q: Inconnu): number => ageDe(q.joueur, p.date);
