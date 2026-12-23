/**
 * Ce que le club porte et ce qu'il vend : le maillot extérieur dessiné par le président, le maillot d'époque porté un match puis vendu
 * aux enchères, et la boutique en ligne avec ses colis à préparer. Ne rien lancer ne coûte rien et n'enlève rien.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { enFrance } from '../pyramid/france.ts';
import { reprendreEcharpes } from './liens.ts';
import { aDeja } from './acquis.ts';
import { enPro } from './grandclub.ts';
import { assurerSupporters, type Article } from './supporters.ts';
import type { MatchJoue, MotifMaillot, Partie } from './types.ts';
import { debutDeMois, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const taille = (p: Partie) => (enPro(p) ? (niveau(p) === 1 ? 7 : 4) : Math.min(2, Math.sqrt(ECHELLE[niveau(p)]!.spect / 60)));

export type EpoqueRetro = 1955 | 1974 | 1988;
export interface TenueExterieure { motif: MotifMaillot; base: string; second: string; annee: number; livre: string; note: number }
export interface LotRetro { num: number; nom: string; note: string; offres: number[] }
export interface VenteRetro { date: string; expire: string; adversaire: string; lots: LotRetro[]; reste: number }
export interface ColisWeb { id: number; client: string; ville: string; mot: string; articles: ObjetColis[]; fragile: boolean }
export interface EtatGarderobe {
  exterieur?: TenueExterieure;
  retro?: { epoque: EpoqueRetro; annee: number; pret: string; /** Le jour où il a été porté. */ porte?: string; recette?: number };
  vente?: VenteRetro;
  web?: { ouvert: string; offert: boolean; note: number; colis: ColisWeb[]; prochain: number; envoyes: number; recette: number; manques: number; expire?: string };
}
const etat = (p: Partie): EtatGarderobe => (p.garderobe ??= {});

/* ---------- Les couleurs ---------- */
export const TISSUS: { nom: string; hex: string }[] = [
  { nom: 'Blanc', hex: '#f4f4f0' }, { nom: 'Noir', hex: '#1c2126' }, { nom: 'Rouge', hex: '#c8322b' }, { nom: 'Bleu roi', hex: '#2456a6' }, { nom: 'Ciel', hex: '#8cc3e6' },
  { nom: 'Vert', hex: '#2f8a4c' }, { nom: 'Jaune', hex: '#f0c42c' }, { nom: 'Orange', hex: '#e8792b' }, { nom: 'Mauve', hex: '#6b3f86' }, { nom: 'Rose', hex: '#ef9cb8' },
];
const rvb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const; };
export function ecartCouleurs(a: string, b: string): number { const x = rvb(a), y = rvb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }

/* ---------- Le maillot extérieur ---------- */
export const MOTIFS_EXTERIEUR: MotifMaillot[] = ['uni', 'rayures', 'cerceaux', 'moitie', 'echarpe', 'manches'];
export const DELAI_MAILLOT = 14;
export const coutExterieur = (p: Partie): number => Math.round((560 * taille(p)) / 10) * 10;
/** Le motif que le kop réclame cette saison. */
export const motifDuKop = (p: Partie): MotifMaillot => MOTIFS_EXTERIEUR[1 + Rng.fromSeed(`motif-kop:${p.seed}:${p.pyramid.year}`).int(0, MOTIFS_EXTERIEUR.length - 2)]!;
export const obstacleExterieur = (p: Partie): string | null => (p.garderobe?.exterieur?.annee === p.pyramid.year ? 'Celui de cette saison est à la couture.' : null);
/** De 0 à 10, et ce qu'on en dit au bar. Un refus quand l'arbitre confondrait les deux tenues. */
export function jugerExterieur(p: Partie, motif: MotifMaillot, base: string, second: string): { note: number; refus: string | null; avis: string } {
  const [c1, c2] = p.pyramid.clubs[p.clubId]!.colors as [string, string], lisible = motif === 'uni' ? 200 : ecartCouleurs(base, second), rappel = Math.min(ecartCouleurs(second, c1), ecartCouleurs(second, c2), ecartCouleurs(base, c2));
  if (ecartCouleurs(base, c1) < 110) return { note: 0, refus: 'Trop proche du maillot de la maison : l’arbitre ne verrait pas la différence.', avis: 'C’est le même, non ?' };
  if (motif !== 'uni' && lisible < 40) return { note: 0, refus: 'Le motif disparaît : les deux tissus se ressemblent trop.', avis: 'Il y a un motif ? Où ça ?' };
  const kop = motif === motifDuKop(p), note = clamp(Math.round((4 + (motif === 'uni' ? .5 : Math.min(2, lisible / 130)) + (rappel < 90 ? 2 : 0) + (kop ? 2 : 0)) * 2) / 2, 0, 10);
  return { note, refus: null, avis: kop && rappel < 90 ? 'Le kop en veut un tout de suite. Raymond aussi, en XXL.' : kop ? 'Le kop aime le dessin. Les couleurs, il s’y fera.' : rappel >= 90 ? 'Joli. Mais c’est quel club ?' : lisible < 100 ? 'De près, c’est très beau.' : 'Correct. Le kop espérait autre chose.' };
}
export function commanderExterieur(p: Partie, motif: MotifMaillot, base: string, second: string): Resultat {
  const non = obstacleExterieur(p); if (non) return { ok: false, texte: non }; if (!MOTIFS_EXTERIEUR.includes(motif) || ![base, second].every((h) => TISSUS.some((t) => t.hex === h))) return NON;
  const j = jugerExterieur(p, motif, base, second); if (j.refus) return { ok: false, texte: j.refus }; const c = coutExterieur(p); if (!peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` }; mouvement(p, 'matériel', -c);
  etat(p).exterieur = { motif, base, second, annee: p.pyramid.year, livre: addDays(p.date, DELAI_MAILLOT), note: j.note }; const s = assurerSupporters(p); s.humeur = clamp(s.humeur + Math.max(0, j.note - 5) * .8);
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le nouveau maillot extérieur est dessiné. Il arrive dans deux semaines, si la couturière retrouve le bon fil.' });
  const plus = Math.round((attraitDe(j.note) - 1) * 100); return { ok: true, texte: `Livré dans deux semaines. ${j.avis}${plus > 0 ? ` À la boutique, on prévoit ${plus} % de maillots vendus en plus.` : ''}` };
}
const attraitDe = (note: number) => 1 + Math.max(0, note - 4) * .06;
/** Un beau maillot extérieur se vend : rien ne change tant que le président n'en a pas dessiné. */
export function attraitMaillot(p: Partie, a: Article): number { const x = p.garderobe?.exterieur; return a === 'maillot' && x && p.date >= x.livre && p.pyramid.year - x.annee <= 1 ? attraitDe(x.note) : 1; }
export const exterieurLivre = (p: Partie, date = p.date): TenueExterieure | null => { const x = p.garderobe?.exterieur; return x && date >= x.livre ? x : null; };

/* ---------- Le maillot d'époque ---------- */
export const EPOQUES: Record<EpoqueRetro, { nom: string; dit: string; indice: string }> = {
  1955: { nom: 'La laine et le lacet', dit: 'Lourd, chaud, et trois kilos de plus sous la pluie.', indice: 'Au bar, les anciens parlent encore de la laine qui grattait.' },
  1974: { nom: 'Le grand col', dit: 'Un col de chemise. Les favoris ne sont pas fournis.', indice: 'Une photo de 1974 circule au bar. Tout le monde y reconnaît son père.' },
  1988: { nom: 'Les éclairs', dit: 'Du nylon, des éclairs, et une petite odeur d’électricité.', indice: 'Les quarantenaires du kop ressortent leurs vestes à éclairs.' },
};
export const epoqueAimee = (p: Partie): EpoqueRetro => ([1955, 1974, 1988] as const)[Rng.fromSeed(`epoque:${p.seed}:${p.pyramid.year}`).int(0, 2)]!;
export const coutRetro = (p: Partie): number => Math.round((420 * taille(p)) / 10) * 10;
export const obstacleRetro = (p: Partie): string | null => { const r = p.garderobe?.retro; return p.garderobe?.vente ? 'Les maillots attendent leur vente.' : r?.annee === p.pyramid.year ? (r.porte ? 'Une fois par saison, sinon ce n’est plus rétro.' : 'Ils seront portés au prochain match ici.') : null; };
export function commanderRetro(p: Partie, epoque: EpoqueRetro): Resultat {
  const non = obstacleRetro(p); if (non) return { ok: false, texte: non }; if (!EPOQUES[epoque]) return NON; const c = coutRetro(p); if (!peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` }; mouvement(p, 'matériel', -c);
  etat(p).retro = { epoque, annee: p.pyramid.year, pret: addDays(p.date, 7) }; p.nouvelles.push({ date: p.date, type: 'club', texte: `Au prochain match ici, l’équipe jouera en ${epoque}. Le maillot, du moins.` });
  return { ok: true, texte: 'Portés une fois, au premier match ici dans une semaine ou plus. Le lendemain, vous les vendez, pas lavés.' };
}
/** L'équipe joue en tenue d'époque ce jour-là. */
export const retroPorte = (p: Partie, date: string): EpoqueRetro | null => { const r = p.garderobe?.retro; return r && (r.porte ? r.porte === date : date >= r.pret && r.annee === p.pyramid.year) ? r.epoque : null; };
/** Après un match à domicile : les maillots portés vont à la vente, et un buteur vaut plus cher. */
export function garderobeMatch(p: Partie, m: MatchJoue): void {
  const r = p.garderobe?.retro; if (!r || r.porte || m.homeId !== p.clubId || !retroPorte(p, m.date)) return; r.porte = m.date;
  const s = assurerSupporters(p), rng = Rng.fromSeed(`retro:${p.seed}:${m.date}`), aime = epoqueAimee(p) === r.epoque, gagne = m.result.homeGoals > m.result.awayGoals, k = taille(p), buts = new Map<string, number>(); s.humeur = clamp(s.humeur + (aime ? 4 : 2));
  for (const e of m.result.events) if (e.type === 'goal' && e.side === 'home') buts.set(e.playerId, (buts.get(e.playerId) ?? 0) + 1);
  const l = m.result.lineups.home.starters.map((x, i) => ({ id: x.playerId, num: i + 1, nom: p.players[x.playerId]?.lastName ?? `Numéro ${i + 1}`, buts: buts.get(x.playerId) ?? 0, cap: p.vestiaire?.capitaine === x.playerId })), poids = (x: (typeof l)[number]) => x.buts * 10 + (x.cap ? 6 : 0) + (x.num === 1 ? 3 : 0) + (x.num === 10 ? 2 : 0) - x.num * .01, choisis = [...l].sort((a, b) => poids(b) - poids(a)).slice(0, 4).sort((a, b) => poids(a) - poids(b));
  const lots = choisis.map((x): LotRetro => { const v = 46 * k * (1 + x.buts * .55 + (x.cap ? .35 : 0)) * (aime ? 1.25 : 1) * (gagne ? 1.12 : 1); return { num: x.num, nom: x.nom, note: x.buts > 1 ? `${x.buts} buts dedans` : x.buts ? 'Un but dedans' : x.cap ? 'Le brassard est compris' : x.num === 1 ? 'Boue d’origine' : 'Porté une fois', offres: Array.from({ length: 5 }, () => arrondiLot(p, v * (.55 + rng.next() * .95))).sort((a, b) => b - a) }; });
  p.garderobe!.vente = { date: addDays(m.date, 1), expire: addDays(m.date, 5), adversaire: p.pyramid.clubs[m.awayId]?.short ?? 'nos visiteurs', lots, reste: Math.round((38 * k * (aime ? 1.15 : 1) * Math.max(0, l.length - 4)) / 5) * 5 };
  p.nouvelles.push({ date: m.date, type: 'club', texte: `Les maillots de ${r.epoque} ont joué leur match. Demain, on les vend, avec la boue.` });
}
export const pasEnchere = (p: Partie): number => (enPro(p) ? 25 : 5);
const arrondiLot = (p: Partie, x: number) => Math.max(pasEnchere(p), Math.round(x / pasEnchere(p)) * pasEnchere(p));
export const departEnchere = (p: Partie): number => arrondiLot(p, 16 * taille(p));
export const venteRetroOuverte = (p: Partie): VenteRetro | null => { const v = p.garderobe?.vente; return v && p.date >= v.date && p.date <= v.expire ? v : null; };
/** Combien de mains restent levées à ce prix. */
export const mainsLevees = (l: LotRetro, prix: number): number => l.offres.filter((x) => x >= prix).length;
export function finirVenteRetro(p: Partie, prix: readonly number[]): Resultat {
  const v = venteRetroOuverte(p); if (!v || prix.length !== v.lots.length) return NON; const t = v.lots.reduce((a, l, i) => a + clamp(prix[i]!, 0, Math.max(l.offres[0]!, departEnchere(p))), 0) + v.reste; mouvement(p, 'événements', t); p.garderobe!.retro!.recette = t; delete p.garderobe!.vente;
  const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 2); const c = coutRetro(p); p.nouvelles.push({ date: p.date, type: 'club', texte: `La vente des maillots d’époque a rapporté ${euros(t)}.` });
  return { ok: true, texte: `${euros(t)} en tout, avec les sept autres partis au comptoir. ${t > c ? `${euros(t - c)} de mieux que la facture du tailleur.` : 'La facture du tailleur n’est pas tout à fait couverte.'}` };
}

/* ---------- La boutique en ligne ---------- */
export type ObjetColis = 'echarpe' | 'bonnet' | 'mug' | 'maillot' | 'enfant';
export const OBJETS_COLIS: Record<ObjetColis, { nom: string; article: Article }> = {
  echarpe: { nom: 'Écharpe', article: 'echarpe' }, bonnet: { nom: 'Bonnet', article: 'bonnet' }, mug: { nom: 'Mug', article: 'mug' }, maillot: { nom: 'Maillot adulte', article: 'maillot' }, enfant: { nom: 'Maillot enfant', article: 'maillot' },
};
export const COUT_WEB = 90, MOIS_WEB = 19, PORT = 5, MAX_COLIS = 4;
export const obstacleWeb = (p: Partie): string | null => (enPro(p) ? 'Une équipe s’en occupe, dans un entrepôt.' : null);
/** Commandes attendues par semaine. */
export const commandesPrevues = (p: Partie, offert: boolean, note = p.garderobe?.web?.note ?? 4): number => Math.min(MAX_COLIS, (.9 + Math.min(1.8, assurerSupporters(p).noyau / 130)) * (offert ? 1.45 : 1) * (note / 4) ** 1.5);
/** La page des écharpes existe déjà : on l'agrandit, sans rien repayer. */
export const coutWeb = (p: Partie): number => (aDeja(p, 'echarpes') ? 0 : COUT_WEB);
export function ouvrirWeb(p: Partie, offert: boolean): Resultat {
  if (obstacleWeb(p) || p.garderobe?.web) return NON; const cout = coutWeb(p); if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${euros(cout)} en caisse.` }; if (cout) mouvement(p, 'matériel', -cout); reprendreEcharpes(p); etat(p).web = { ouvert: p.date, offert, note: 4, colis: [], prochain: 1, envoyes: 0, recette: 0, manques: 0 };
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'La boutique du club est en ligne. Première visite : un membre du comité, depuis la buvette.' }); return { ok: true, texte: 'En ligne. Les premières commandes tombent lundi. Le facteur a demandé si c’était une blague.' };
}
export function reglerWeb(p: Partie, offert: boolean): Resultat { const w = p.garderobe?.web; if (!w) return NON; w.offert = offert; return { ok: true, texte: offert ? 'Le port est offert. On commande plus, et le timbre est pour vous.' : 'Le client paie le timbre. Il commande moins, et mieux.' }; }
export function fermerWeb(p: Partie): Resultat { const w = p.garderobe?.web; if (!w) return NON; if (w.colis.length) return { ok: false, texte: 'Il reste des colis à envoyer.' }; delete p.garderobe!.web; return { ok: true, texte: 'Le site est fermé. Il reste le comptoir, qui ne tombe jamais en panne.' }; }
const VILLES_FRANCE = ['Amiens', 'Arras', 'Lille', 'Reims', 'Rouen', 'Lyon', 'Nantes', 'Montréal', 'Bruxelles', 'Annecy', 'Dijon', 'Brest'];
const VILLES = ['Namur', 'Liège', 'Arlon', 'Tournai', 'Bruxelles', 'Mons', 'Ostende', 'Montréal', 'Lyon', 'Verviers', 'Wavre', 'Dinant'], GENS = ['M. Lambert', 'Mme Claes', 'Les Dubois', 'M. Wouters', 'Mme Renard', 'Famille Simon', 'M. Bodart', 'Mme Jacobs'];
function commandesSemaine(p: Partie): void {
  const w = p.garderobe!.web!, s = assurerSupporters(p), r = Rng.fromSeed(`web:${p.seed}:${p.date}`), n = Math.min(MAX_COLIS, Math.floor(commandesPrevues(p, w.offert) + r.next())), demandes: ObjetColis[] = ['echarpe', 'echarpe', 'bonnet', 'mug', 'mug', 'maillot', 'enfant']; w.manques = 0; let recette = 0;
  for (let i = 0; i < n; i++) {
    const veut = Array.from({ length: r.int(1, 3) }, () => demandes[r.int(0, demandes.length - 1)]!), a: ObjetColis[] = []; for (const o of veut) { const art = OBJETS_COLIS[o].article; if (s.boutique.stock[art] > 0) { s.boutique.stock[art]--; recette += s.boutique.prix[art]; a.push(o); } } if (!a.length) { w.manques++; continue; } if (w.offert) recette -= PORT;
    const enfant = a.includes('enfant'), loin = (enFrance(p) ? VILLES_FRANCE : VILLES)[r.int(0, VILLES.length - 1)]!; w.colis.push({ id: w.prochain++, client: GENS[r.int(0, GENS.length - 1)]!, ville: loin, articles: a, fragile: a.includes('mug'), mot: enfant ? 'Pour ma fille. Elle dort déjà avec le ballon.' : a.includes('mug') ? 'Le précédent est arrivé en puzzle.' : loin === 'Montréal' ? 'Je suis parti en 1994. Pas mon écharpe.' : ['C’est pour un cadeau. Ne mettez pas le prix.', 'Vite, on joue dimanche.', 'Mon beau-père supporte les autres.'][r.int(0, 2)]! });
  }
  if (w.manques) p.nouvelles.push({ date: p.date, type: 'club', texte: `Boutique en ligne : ${w.manques > 1 ? `${w.manques} commandes perdues` : 'une commande perdue'}, l’étagère était vide. Il faut réassortir.` });
  if (recette) { mouvement(p, 'boutique', recette); s.boutique.ventesSaison += recette; w.recette += recette; } if (w.colis.length) w.expire = addDays(p.date, 4);
}
export const colisAPreparer = (p: Partie): ColisWeb[] => p.garderobe?.web?.colis ?? [];
export type DefautColis = 'manque' | 'trop' | 'casse' | null;
export function verifierColis(c: ColisWeb, dedans: readonly ObjetColis[], papier: boolean): DefautColis {
  const reste = [...c.articles]; for (const o of dedans) { const i = reste.indexOf(o); if (i < 0) return 'trop'; reste.splice(i, 1); } return reste.length ? 'manque' : c.fragile && !papier ? 'casse' : null;
}
export function envoyerColis(p: Partie, id: number, dedans: readonly ObjetColis[], papier: boolean): Resultat & { defaut: DefautColis } {
  const w = p.garderobe?.web, i = w?.colis.findIndex((c) => c.id === id) ?? -1; if (!w || i < 0) return { ...NON, defaut: null }; const c = w.colis[i]!, d = verifierColis(c, dedans, papier); w.colis.splice(i, 1); w.envoyes++; if (!w.colis.length) delete w.expire;
  if (d) { const cout = d === 'casse' ? assurerSupporters(p).boutique.prix.mug : PORT * 2; mouvement(p, 'boutique', -cout); w.recette -= cout; w.note = clamp(w.note - .25, 1, 5); return { ok: true, defaut: d, texte: d === 'casse' ? `Le mug arrive en neuf morceaux. ${euros(cout)} remboursés.` : d === 'manque' ? `${c.client} compte deux fois. Un second envoi, ${euros(cout)}.` : `${c.client} renvoie ce qui n’est pas à lui. ${euros(cout)} de timbres.` }; }
  w.note = clamp(w.note + .15, 1, 5); return { ok: true, defaut: null, texte: `Parti pour ${c.ville}.` };
}

export const rendezVousGarderobe = (p: Partie): string | null => (p.garderobe?.vente?.date === p.date ? 'Les maillots d’époque sont pendus au fil. La salle attend la vente.' : p.garderobe?.exterieur?.livre === p.date ? 'Le maillot extérieur est arrivé, dans un carton trop petit.' : null);
export function garderobeJour(p: Partie): void {
  const g = p.garderobe; if (!g) return; const w = g.web;
  if (g.vente && p.date > g.vente.expire) { const t = Math.round((g.vente.reste + g.vente.lots.reduce((a, l) => a + l.offres[2]!, 0)) / 5) * 5; mouvement(p, 'événements', t); g.retro!.recette = t; delete g.vente; p.nouvelles.push({ date: p.date, type: 'club', texte: `Les maillots d’époque sont partis au comptoir, sans marteau : ${euros(t)}.` }); }
  if (g.exterieur?.livre === p.date) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le maillot extérieur est là. On le portera au prochain déplacement.' });
  if (!w) return; if (enPro(p)) { delete g.web; return; }
  if (w.colis.length && w.expire && p.date >= w.expire) { w.envoyes += w.colis.length; w.colis = []; delete w.expire; w.note += (4 - w.note) * .15; }
  if (weekday(p.date) === 1) commandesSemaine(p); if (debutDeMois(p.date)) { mouvement(p, 'frais fixes', -MOIS_WEB); w.recette -= MOIS_WEB; }
}
