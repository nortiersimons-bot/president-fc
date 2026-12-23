/**
 * Ceux qui savent : un ancien joueur, un arbitre, un cafetier. De temps en temps, l'un d'eux entend qu'un joueur d'un autre club n'est plus
 * heureux. Ce n'est pas toujours vrai. On apprend avec le temps à qui se fier.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { selonClub } from './grandclub.ts';
import { assurerMercato, clubsVoisins, signalerJoueur } from './mercato.ts';
import type { Partie } from './types.ts';
import { mouvement, nomBenevole, peutPayer, type Resultat } from './vie.ts';

export type Source = 'ancien' | 'arbitre' | 'cafetier';
export interface Tuyau { de: Source; club: string; date: string; jusqua: string; vrai: boolean; motif: number }
export interface Informateur { nom: string; /** Sa fiabilité cachée, de 0 à 1. */ sur: number; bons: number; rates: number }
export interface Informateurs { prochain: string; gens: Record<Source, Informateur>; tuyau?: Tuyau; /** Les joueurs signalés dont on ne sait pas encore s'il disait vrai. */ attente: Record<string, { de: Source; vrai: boolean; date: string }> }
export const SOURCES: Record<Source, string> = { ancien: 'A joué au club autrefois', arbitre: 'Siffle tous les dimanches', cafetier: 'Tient le café de la place' };
const MOTIFS = ['Il ne joue plus depuis un mois, et ça le ronge.', 'Il s’est fâché avec son entraîneur devant tout le monde.', 'On lui avait promis le brassard. Un autre le porte.', 'Il habite tout près d’ici et il en a assez de la route.'];
const VISITE = 12;

export function assurerInformateurs(p: Partie): Informateurs {
  if (p.informateurs) return p.informateurs;
  const r = Rng.fromSeed(`informateurs:${p.seed}:${p.clubId}`), fiables = r.shuffle([0.9, 0.65, 0.4]), un = (i: number): Informateur => ({ nom: nomBenevole(r), sur: fiables[i]!, bons: 0, rates: 0 });
  return (p.informateurs = { prochain: addDays(p.date, r.int(26, 48)), gens: { ancien: un(0), arbitre: un(1), cafetier: un(2) }, attente: {} });
}
export const tuyauEnCours = (p: Partie): Tuyau | null => { const t = p.informateurs?.tuyau; return t && t.jusqua >= p.date ? t : null; };
/** Ce qu'il vous raconte. Il ne donne jamais le nom avant qu'on lui ait répondu. */
export function motTuyau(p: Partie): string {
  const t = tuyauEnCours(p)!, club = p.pyramid.clubs[t.club]?.name ?? 'un club voisin', debut: Record<Source, string> = { ancien: 'J’ai revu des copains hier soir.', arbitre: 'J’ai sifflé un match dimanche.', cafetier: 'Au comptoir, on entend tout.' };
  return `« ${debut[t.de]} Il y a un joueur, à ${club}… ${MOTIFS[t.motif]} Je dis ça, je ne dis rien. »`;
}
/** Ce que valent ses tuyaux, d'après ceux qu'on a vérifiés. */
export function reputation(p: Partie, s: Source): string { const g = assurerInformateurs(p).gens[s], n = g.bons + g.rates; return !n ? 'On ne sait pas encore ce que valent ses histoires.' : g.bons === n ? `${n === 1 ? 'La dernière fois' : 'Jusqu’ici'}, il avait raison.` : !g.bons ? 'Jusqu’ici, rien que des histoires.' : `${g.bons} fois sur ${n}, il avait raison.`; }

export type ReponseTuyau = 'noter' | 'verre' | 'non';
export const prixVerre = (p: Partie): number => selonClub(p, 12, 90);
export function repondreTuyau(p: Partie, x: ReponseTuyau): Resultat {
  const t = tuyauEnCours(p); if (!t) return { ok: false, texte: 'Il est déjà reparti.' };
  const i = assurerInformateurs(p), g = i.gens[t.de];
  if (x === 'non') { delete i.tuyau; return { ok: true, texte: `${g.nom} hausse les épaules. « Comme vous voulez. »` }; }
  if (x === 'verre' && !peutPayer(p, prixVerre(p))) return { ok: false, texte: 'La caisse est vide.' };
  const m = assurerMercato(p), avant = new Set(m.candidats.map((c) => c.playerId)); signalerJoueur(p, t.club, `tuyau:${t.de}`);
  const c = m.candidats.find((y) => !avant.has(y.playerId))!, j = p.players[c.playerId]!; c.origine = j.clubId = t.club; c.suivi = p.date;
  if (t.vrai) c.mecontent = true; else c.flou = 1.3;
  i.attente[c.playerId] = { de: t.de, vrai: t.vrai, date: p.date }; delete i.tuyau; i.prochain = addDays(p.date, Rng.fromSeed(`prochain-tuyau:${p.seed}:${p.date}`).int(x === 'verre' ? 24 : 38, x === 'verre' ? 40 : 62));
  let franc = '';
  if (x === 'verre') { mouvement(p, selonClub(p, 'buvette', 'transferts'), -prixVerre(p)); franc = Rng.fromSeed(`franc:${p.seed}:${p.date}`).chance(0.7) ? (t.vrai ? ' Au deuxième verre, il insiste : « Je l’ai entendu de sa bouche. »' : ' Au deuxième verre, il avoue : « Bon, on me l’a raconté. Je n’étais pas là. »') : ' Il parle surtout de sa jeunesse.'; }
  return { ok: true, texte: `Il écrit un nom sur un sous-bock : ${j.firstName} ${j.lastName}.${franc}` };
}

/** Chaque jour. */
export function informateursJour(p: Partie): void {
  const i = assurerInformateurs(p);
  if (i.tuyau && i.tuyau.jusqua < p.date) { delete i.tuyau; i.prochain = addDays(p.date, 35); }
  for (const [id, a] of Object.entries(i.attente)) {
    const c = p.mercato?.candidats.find((x) => x.playerId === id), vu = (p.suivis?.[id]?.passages ?? 0) >= 1 || c?.observe || (p.squads[p.clubId] ?? []).includes(id), j = p.players[id];
    if (vu && j) {
      i.gens[a.de][a.vrai ? 'bons' : 'rates']++; delete i.attente[id];
      p.nouvelles.push({ date: p.date, type: 'club', texte: a.vrai ? `${i.gens[a.de].nom} avait raison : ${j.firstName} ${j.lastName} ne se plaît plus dans son club.` : `${i.gens[a.de].nom} s’est emballé : ${j.firstName} ${j.lastName} est très bien là où il est.` });
    } else if (!c || daysBetween(a.date, p.date) > 90) delete i.attente[id];
  }
  if (i.tuyau || i.prochain > p.date) return;
  const r = Rng.fromSeed(`tuyau:${p.seed}:${p.date}`), l = clubsVoisins(p).slice(0, 14); if (!l.length) { i.prochain = addDays(p.date, 60); return; }
  const de = r.pick(['ancien', 'arbitre', 'cafetier'] as Source[]);
  i.tuyau = { de, club: r.pick(l), date: p.date, jusqua: addDays(p.date, VISITE), vrai: r.chance(i.gens[de].sur), motif: r.int(0, MOTIFS.length - 1) };
}
