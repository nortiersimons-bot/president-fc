/**
 * Les commerçants et leurs patrons : la tournée à pied, la carte de membre, le cercle des entrepreneurs et sa table du jeudi,
 * et la journée où les sponsors tirent des penaltys. Tout part du président ; ce qu'il laisse de côté ne lui coûte rien.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { enPro } from './grandclub.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, demarcherSponsor, ECHELLE, mouvement, niveau, peutPayer, type Resultat, type Sponsor } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const taille = (p: Partie) => Math.min(3, Math.sqrt(ECHELLE[niveau(p)]!.spect / 45));
const an = (p: Partie) => p.pyramid.year;

export type TypeCommerce = 'friterie' | 'boulangerie' | 'garage' | 'boucherie' | 'fleuriste';
export type HumeurCommerce = 'presse' | 'calme' | 'foot';
export type DemandeCommerce = 'lot' | 'avantage' | 'panneau';
export interface Commerce { id: TypeCommerce; nom: string; patron: string; genre: 'h' | 'f'; relation: number; avantage?: boolean; lot?: boolean }
export interface ConviveCercle { nom: string; metier: string; /** Place, dans la liste, de celui qu'il cherche. */ cherche?: number; /** Et de celui qu'il évite. */ fuit?: number }
export interface EtatCommerces {
  rue?: Commerce[]; tournee?: { date: string; vus: TypeCommerce[] }; lots?: number;
  carte?: { annee: number; prix: number; teinte: 0 | 1 | 2; membres: number; gain: number };
  cercle?: { depuis: string; cotisation: number; membres: number; dernier?: string; repas: number; affaires: number; paye: number };
  journee?: { annee: number; ravis: number };
}
const etat = (p: Partie): EtatCommerces => (p.commerces ??= {});

/* ---------- La rue ---------- */
export const COMMERCES_RUE: Record<TypeCommerce, { nom: string; avantage: string; lot: string }> = {
  friterie: { nom: 'Friterie', avantage: 'Une grande frite, la sauce offerte', lot: 'Cent paquets de frites, un par semaine' },
  boulangerie: { nom: 'Boulangerie', avantage: 'Le sixième pain offert', lot: 'Une tarte par dimanche, tout l’hiver' },
  garage: { nom: 'Garage', avantage: 'Le contrôle des pneus gratuit', lot: 'Quatre pneus neufs. Neufs, il insiste' },
  boucherie: { nom: 'Boucherie', avantage: 'Dix pour cent sur les saucisses', lot: 'Un jambon plus lourd que l’ailier' },
  fleuriste: { nom: 'Fleuriste', avantage: 'Une rose offerte les soirs de défaite', lot: 'Un olivier qui survivra peut-être' },
};
export const HUMEURS_COMMERCE: Record<HumeurCommerce, { dit: string; approche: string; oui: string; non: string }> = {
  presse: { dit: 'La file arrive jusqu’à la porte.', approche: 'Acheter quelque chose et faire court', oui: '« Enfin quelqu’un qui sait ce qu’il veut. Dites. »', non: '« Je vous écoute », dit-on en servant trois personnes. Personne ne vous écoute.' },
  calme: { dit: 'Personne. Un journal, déjà lu deux fois.', approche: 'Prendre des nouvelles, longuement', oui: 'Vingt minutes sur les vacances de 1998. Puis : « Et vous, il vous faut quoi ? »', non: '« C’est tout ? » Le journal remonte devant le visage.' },
  foot: { dit: 'Une écharpe du club au mur, et la radio qui commente.', approche: 'Refaire le match de dimanche', oui: '« Hors-jeu ! Tout le monde l’a vu, sauf lui ! » Vous voilà amis.', non: 'La radio monte d’un cran. Vous parliez pendant un corner.' },
};
export const VISITES_TOURNEE = 3;
export function rueCommercante(p: Partie): Commerce[] {
  const e = etat(p); if (e.rue) return e.rue; const r = Rng.fromSeed(`rue:${p.seed}:${p.clubId}`), noms = ['Lambert', 'Dubois', 'Renard', 'Simon', 'Michel', 'Claes', 'Gérard', 'Wouters', 'Denis', 'Bodart'], h = ['Marc', 'Luc', 'Philippe', 'Thierry'], f = ['Sophie', 'Monique', 'Chantal', 'Josiane'];
  return (e.rue = (Object.keys(COMMERCES_RUE) as TypeCommerce[]).map((id) => { const genre = r.chance(.5) ? 'f' as const : 'h' as const, nom = noms.splice(r.int(0, noms.length - 1), 1)[0]!, l = genre === 'f' ? f : h; return { id, nom: `${COMMERCES_RUE[id].nom} ${nom}`, patron: l.splice(r.int(0, l.length - 1), 1)[0] ?? (genre === 'f' ? 'Ginette' : 'Jean'), genre, relation: r.int(25, 50) }; }));
}
export const humeurCommerce = (p: Partie, id: TypeCommerce): HumeurCommerce => Rng.fromSeed(`humeur:${p.seed}:${id}:${p.commerces?.tournee?.date ?? p.date}`).pick(['presse', 'calme', 'foot'] as const);
const REPOS_TOURNEE = 28;
export function obstacleTournee(p: Partie): string | null { if (enPro(p)) return 'Le service commercial s’en charge.'; const t = p.commerces?.tournee; if (!t || (t.date === p.date && t.vus.length < VISITES_TOURNEE)) return null; const j = REPOS_TOURNEE - daysBetween(t.date, p.date); return j > 0 ? `La rue vous a assez vu. Encore ${j} jour${j > 1 ? 's' : ''}.` : null; }
/** Entrer et choisir la bonne manière. Le reste dépend de ce qu'on a vu en entrant. */
export function aborderCommerce(p: Partie, id: TypeCommerce, maniere: HumeurCommerce): Resultat {
  if (obstacleTournee(p)) return NON; const e = etat(p), c = rueCommercante(p).find((x) => x.id === id)!; if (!e.tournee || e.tournee.date !== p.date) e.tournee = { date: p.date, vus: [] }; if (e.tournee.vus.includes(id)) return NON;
  const h = humeurCommerce(p, id), ok = h === maniere; e.tournee.vus.push(id); assurerVie(p).derniers.sponsor = p.date; if (ok) c.relation = clamp(c.relation + 18); return { ok, texte: ok ? HUMEURS_COMMERCE[h].oui : HUMEURS_COMMERCE[h].non };
}
export const LOTS_MAX = 5;
export function demandesCommerce(p: Partie, id: TypeCommerce): DemandeCommerce[] { const c = rueCommercante(p).find((x) => x.id === id)!, v = assurerVie(p); return (['lot', 'avantage', 'panneau'] as const).filter((q) => (q === 'lot' ? !c.lot && (p.commerces?.lots ?? 0) < LOTS_MAX : q === 'avantage' ? !c.avantage : c.relation >= 50 && !v.sponsors.some((s) => s.nom === c.nom) && !(v.offre && (v.offre.emplacement ?? 'panneau') === 'panneau'))); }
export function demanderCommerce(p: Partie, id: TypeCommerce, quoi: DemandeCommerce): Resultat {
  const e = etat(p), c = rueCommercante(p).find((x) => x.id === id)!; if (e.tournee?.date !== p.date || !e.tournee.vus.includes(id) || !demandesCommerce(p, id).includes(quoi)) return NON;
  if (quoi === 'lot') { c.lot = true; e.lots = (e.lots ?? 0) + 1; return { ok: true, texte: `${COMMERCES_RUE[id].lot}. La prochaine tombola a de l’allure.` }; }
  if (quoi === 'avantage') { c.avantage = true; const n = avantagesCarte(p).length; return { ok: true, texte: `« ${COMMERCES_RUE[id].avantage}, pour vos membres. » ${n === 1 ? 'Un de plus, et la carte de membre peut sortir.' : `Déjà ${n} avantages pour la carte.`}` }; }
  const r = demarcherSponsor(p, 'panneau', true, c.nom); return r.ok ? r : { ok: false, texte: '« Avec plaisir. Mais où ? » Plus un mètre de libre autour du terrain.' };
}
/** Une tombola garnie rapporte plus : huit pour cent par lot, une seule fois. */
export function lotsTombola(p: Partie): number { const e = p.commerces, n = e?.lots ?? 0; if (!n) return 1; e!.lots = 0; for (const c of e!.rue ?? []) delete c.lot; return 1 + n * .08; }

/* ---------- La carte de membre ---------- */
export const PRIX_CARTE = [5, 8, 12] as const, COUT_CARTE = 140, AVANTAGES_MIN = 2;
export const avantagesCarte = (p: Partie): Commerce[] => (p.commerces?.rue ?? []).filter((c) => c.avantage);
export const carteEnCours = (p: Partie) => { const c = p.commerces?.carte; return c && c.annee === an(p) ? c : null; };
export const membresPrevus = (p: Partie, prix: number): number => Math.round(ECHELLE[niveau(p)]!.spect * Math.min(1, .28 + avantagesCarte(p).length * .1) * (8 / prix) ** .8);
export function obstacleCarte(p: Partie): string | null { if (enPro(p)) return 'Les abonnés ont déjà la leur.'; if (carteEnCours(p)) return 'La carte de la saison est sortie.'; const n = avantagesCarte(p).length; return n < AVANTAGES_MIN ? `Il faut ${AVANTAGES_MIN} commerçants avec un avantage. Vous en avez ${n || 'aucun'}.` : null; }
export function lancerCarte(p: Partie, prix: number, teinte: 0 | 1 | 2): Resultat {
  if (obstacleCarte(p) || !PRIX_CARTE.includes(prix as 5)) return NON; if (!peutPayer(p, COUT_CARTE)) return { ok: false, texte: `L’imprimeur demande ${euros(COUT_CARTE)}.` }; mouvement(p, 'supporters', -COUT_CARTE); etat(p).carte = { annee: an(p), prix, teinte, membres: 0, gain: -COUT_CARTE };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La carte de membre est là : ${avantagesCarte(p).length} commerçants, ${euros(prix)} la saison.` }); return { ok: true, texte: 'La carte numéro un est pour vous. La deux, Raymond l’avait réservée en 2009.' };
}

/* ---------- Le cercle des entrepreneurs ---------- */
export const COTISATIONS_CERCLE = [100, 180, 300] as const, SPONSORS_CERCLE = 4, REPOS_TABLE = 25, COUT_TABLE = 45;
const vrais = (p: Partie): Sponsor[] => assurerVie(p).sponsors.filter((s) => !s.nature && !s.part);
export const cotisationCercle = (p: Partie, k: number): number => Math.round((k * taille(p)) / 10) * 10;
/** Plus c'est cher, moins ils sont nombreux à dire oui. */
export const membresCercle = (p: Partie, k: number): number => Math.max(1, Math.round(vrais(p).length * (k === 100 ? .9 : k === 180 ? .65 : .4)));
export const obstacleCercle = (p: Partie): string | null => (enPro(p) ? 'Le club a déjà ses loges.' : p.commerces?.cercle ? 'Le cercle existe.' : vrais(p).length < SPONSORS_CERCLE ? `Il faut ${SPONSORS_CERCLE} sponsors pour remplir une table. Vous en avez ${vrais(p).length || 'aucun'}.` : null);
export function fonderCercle(p: Partie, k: number): Resultat {
  if (obstacleCercle(p) || !COTISATIONS_CERCLE.includes(k as 100)) return NON; const c = cotisationCercle(p, k), n = membresCercle(p, k), g = c * n; mouvement(p, 'sponsors', g); etat(p).cercle = { depuis: p.date, cotisation: c, membres: n, repas: 0, affaires: 0, paye: g };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le cercle des entrepreneurs est né : ${n} membre${n > 1 ? 's' : ''}, ${euros(c)} par an.` }); return { ok: true, texte: `${n} membre${n > 1 ? 's' : ''}, ${euros(g)} dans la caisse. Première question à l’ordre du jour : le vin.` };
}
export const tablePossible = (p: Partie): boolean => { const c = p.commerces?.cercle; return !enPro(p) && !!c && daysBetween(c.dernier ?? addDays(c.depuis, -20), p.date) >= REPOS_TABLE; };
const METIERS_TABLE = ['Architecte', 'Maçon', 'Banquier', 'Traiteur', 'Notaire', 'Électricien', 'Imprimeur', 'Jardinière', 'Agent immobilier', 'Menuisière'];
export function convivesTable(p: Partie): ConviveCercle[] {
  const c = p.commerces?.cercle, r = Rng.fromSeed(`table:${p.seed}:${c?.dernier ?? 0}`), melange = <T>(l: T[]): T[] => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = r.int(0, i); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
  const noms = melange(['Verhaegen', 'Lacroix', 'Peeters', 'Moreau', 'Jacobs', 'Marchal', 'Willems', 'Ferrari', 'Bouzid', 'Diallo']), m = melange(METIERS_TABLE), l: ConviveCercle[] = Array.from({ length: 6 }, (_, i) => ({ nom: noms[i]!, metier: m[i]! })), o = melange([0, 1, 2, 3, 4, 5]);
  // Une table parfaite existe toujours : on part d'elle pour écrire qui cherche qui.
  l[o[0]!]!.cherche = o[1]!; l[o[2]!]!.cherche = o[3]!; l[o[4]!]!.cherche = o[5]!; l[o[1]!]!.fuit = o[4]!; l[o[3]!]!.fuit = o[0]!; return l;
}
export function noterTable(l: readonly ConviveCercle[], places: readonly number[]): { affaires: number[]; froids: number[] } {
  const cote = (a: number, b: number) => { const d = Math.abs(places.indexOf(a) - places.indexOf(b)); return d === 1 || d === places.length - 1; }, affaires: number[] = [], froids: number[] = []; l.forEach((c, i) => { if (c.cherche !== undefined && cote(i, c.cherche)) affaires.push(i); if (c.fuit !== undefined && cote(i, c.fuit)) froids.push(i); }); return { affaires, froids };
}
export function tenirTable(p: Partie, places: readonly number[]): Resultat {
  if (!tablePossible(p) || new Set(places).size !== 6) return NON; if (!peutPayer(p, COUT_TABLE)) return { ok: false, texte: `Le repas coûte ${euros(COUT_TABLE)}.` }; const c = p.commerces!.cercle!, { affaires, froids } = noterTable(convivesTable(p), places), n = affaires.length; mouvement(p, 'événements', -COUT_TABLE); c.dernier = p.date; c.repas++; c.affaires += n; assurerVie(p).derniers.sponsor = p.date;
  for (const s of [...vrais(p)].sort((a, b) => (a.visibilite ?? 0) - (b.visibilite ?? 0)).slice(0, n)) s.visibilite = (s.visibilite ?? 0) + 1; const neuf = n === 3 && !froids.length; if (neuf) { c.membres++; mouvement(p, 'sponsors', c.cotisation); c.paye += c.cotisation; }
  return { ok: true, texte: neuf ? `Trois affaires conclues avant le café. Le traiteur demande à devenir membre : ${euros(c.cotisation)}.` : froids.length ? `${n ? `${n} affaire${n > 1 ? 's' : ''} conclue${n > 1 ? 's' : ''}.` : 'Aucune affaire.'} Et deux voisins de table qui ont parlé au sel, jamais à l’autre.` : n ? `${n} affaire${n > 1 ? 's' : ''} conclue${n > 1 ? 's' : ''}, et un dessert repris deux fois.` : 'Le repas était bon. On a beaucoup parlé de la météo.' };
}

/* ---------- La journée des sponsors ---------- */
export const COUT_JOURNEE = 90;
export interface Tireur { id: string; nom: string; /** Il veut un vrai gardien. */ vrai: boolean; cote: -1 | 1 }
export function obstacleJournee(p: Partie): string | null { const m = p.date.slice(5); if (p.commerces?.journee?.annee === Number(p.date.slice(0, 4))) return 'C’était très bien. On recommence l’an prochain.'; if (m < '05-05' || m > '06-28') return 'En mai ou en juin, quand la pelouse est libre.'; return vrais(p).length < 3 ? 'Il faut au moins trois sponsors.' : null; }
export function tireursJournee(p: Partie): Tireur[] { const r = Rng.fromSeed(`journee:${p.seed}:${p.date.slice(0, 4)}`), l = [...vrais(p)].sort((a, b) => b.montant - a.montant).slice(0, 5), v = r.int(1, l.length - 1); return l.map((s, i) => ({ id: s.id, nom: s.nom, vrai: i === v || (i > 2 && i !== v && r.chance(.3)), cote: r.chance(.5) ? 1 : -1 })); }
export function finirJournee(p: Partie, ravis: readonly string[]): Resultat {
  if (obstacleJournee(p)) return NON; if (!peutPayer(p, COUT_JOURNEE)) return { ok: false, texte: `Le barbecue coûte ${euros(COUT_JOURNEE)}.` }; const l = tireursJournee(p), n = l.filter((t) => ravis.includes(t.id)).length; mouvement(p, 'événements', -COUT_JOURNEE); etat(p).journee = { annee: Number(p.date.slice(0, 4)), ravis: n };
  for (const s of vrais(p)) if (ravis.includes(s.id)) { s.visibilite = (s.visibilite ?? 0) + 2; if (n === l.length) s.fidele = true; } p.nouvelles.push({ date: p.date, type: 'club', texte: `Journée des sponsors : ${n} sur ${l.length} sont repartis en racontant leur penalty.` });
  return { ok: true, texte: n === l.length ? 'Tous ravis. L’un d’eux demande si le club cherche un avant-centre.' : n >= l.length / 2 ? `${n} sur ${l.length} racontent déjà leur penalty. Les autres parlent du barbecue.` : 'Le barbecue était bon. On retiendra surtout le barbecue.' };
}

export const rendezVousCommerces = (p: Partie): string | null => (p.date.slice(5) === '05-15' && !obstacleJournee(p) ? 'La pelouse est libre : les sponsors voudraient bien tirer un penalty.' : null);
export function commercesJour(p: Partie): void {
  const e = p.commerces; if (!e || enPro(p)) return; const k = carteEnCours(p);
  if (k && weekday(p.date) === 1) { const c = membresPrevus(p, k.prix), n = Math.min(c - k.membres, Math.ceil(c / 9)); if (n > 0) { k.membres += n; k.gain += n * k.prix; mouvement(p, 'supporters', n * k.prix); } }
  if (k && p.date.slice(8) === '01') { const a = avantagesCarte(p); assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + a.length * .25); for (const c of a) c.relation = clamp(c.relation + 2); }
  if (e.cercle && p.date.slice(5) === '07-15' && p.date > addDays(e.cercle.depuis, 60)) { const c = e.cercle; if (c.repas < 3 && c.membres > 2) c.membres -= Math.ceil(c.membres / 4); const g = c.membres * c.cotisation; mouvement(p, 'sponsors', g); c.paye += g; p.nouvelles.push({ date: p.date, type: 'club', texte: `Le cercle des entrepreneurs paie sa cotisation : ${euros(g)}.` }); c.repas = 0; }
}
