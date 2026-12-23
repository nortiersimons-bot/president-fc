/**
 * Autour du club : des voisins qui bâtissent ou laissent pousser l'herbe, un club qui ferme et dont il faut recueillir
 * les gens, un week-end où les arbitres rangent le sifflet, et la saison en deux temps des divisions refaites.
 */
import { playerAbility } from '../world/positions.ts';
import { generatePlayer } from '../world/generate.ts';
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { arbitresDuNiveau, noterArbitre } from './arbitres.ts';
import { prochainMatch } from './core.ts';
import { prochainMatchCoupe } from './coupes.ts';
import { enPro, selonClub } from './grandclub.ts';
import { assurerMercato, distance } from './mercato.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import type { Partie } from './types.ts';

export type TravauxVoisin = 'tribune' | 'lampes' | 'synthetique' | 'buvette' | 'friche';
export interface AspectVoisin { n: number; quoi?: TravauxVoisin; date?: string }
export type GroupeOrphelin = 'gamins' | 'joueurs' | 'benevoles';
export interface FermetureVoisin { id: string; nom: string; couleurs: [string, string]; date: string; accueil?: GroupeOrphelin[]; parti?: boolean }
export interface GreveSifflets { date: string; annee: number; juste?: number }
export interface EtatVoisinage { aspects: Record<string, AspectVoisin>; fermeture?: FermetureVoisin; /** Couleurs des clubs recueillis : leur banc est chez nous. */ bancs?: [string, string][]; greve?: GreveSifflets; phaseVue?: number; reformeVue?: number; phaseDite?: number }
const NON: Resultat = { ok: false, texte: 'Ce n’est plus possible.' };
const chez = (p: Partie): EtatVoisinage => (p.voisinage ??= { aspects: {} });
const niveauDuClub = (p: Partie, id: string): number => Object.values(p.pyramid.series).find((s) => s.clubIds.includes(id))?.level ?? 9;

/* ---------- Les voisins ---------- */
/** Les clubs les plus proches, du plus près au plus loin. */
export function voisinsProches(p: Partie, n = 10): string[] {
  const l = new Set(Object.values(p.pyramid.series).flatMap((s) => s.clubIds)); return Object.entries(p.pyramid.clubs).filter(([id, c]) => id !== p.clubId && l.has(id) && !c.reserveOf && !c.u23 && !c.fusionne).map(([id]) => ({ id, d: distance(p, p.clubId, id) })).sort((a, b) => a.d - b.d || a.id.localeCompare(b.id)).slice(0, n).map((x) => x.id);
}
/** Tous ceux que l'on croise : la province, ou la série chez les grands. */
const clubsDuCoin = (p: Partie): string[] => { const nous = p.pyramid.series[p.seriesId]?.clubIds ?? [], q = p.pyramid.clubs[p.clubId]!.province; return [...new Set([...nous, ...Object.values(p.pyramid.series).filter((s) => s.level >= 6 && s.province === q).flatMap((s) => s.clubIds)])].filter((id) => id !== p.clubId && !p.pyramid.clubs[id]!.reserveOf && !p.pyramid.clubs[id]!.u23).sort(); };
/** De 0 (un pré et deux buts) à 6 (un vrai petit stade). */
export function aspectVoisin(p: Partie, id: string): AspectVoisin {
  const a = p.voisinage?.aspects[id]; if (a) return a; const l = niveauDuClub(p, id); return { n: Math.max(0, Math.min(6, [6, 6, 6, 6, 5, 4, 3, 2, 1, 0][l]! + Rng.fromSeed(`voisin:${p.seed}:${id}`).int(-1, 1))) };
}
const DIT: Record<TravauxVoisin, string[]> = {
  tribune: ['a monté une tribune de quarante places. Trente-huit, si on compte le poteau.', 'a une tribune toute neuve. Leur président y dort peut-être.'],
  lampes: ['a planté des lampes. On les voit depuis chez vous, exprès.', 'joue sous de nouveaux projecteurs. Les hiboux ont déménagé.'],
  synthetique: ['a déroulé un terrain synthétique. Plus de boue, plus d’excuses.', 'a troqué son herbe contre un tapis vert.'],
  buvette: ['a agrandi sa buvette avant son vestiaire. Chacun ses priorités.', 'a une nouvelle buvette. Le terrain attendra.'],
  friche: ['laisse pousser l’herbe. On a perdu un ballon et peut-être un ailier.', 'n’a plus repeint depuis longtemps. Le but penche, le gardien aussi.'],
};
export const motTravaux = (q: TravauxVoisin): string => ({ tribune: 'Tribune neuve', lampes: 'Projecteurs neufs', synthetique: 'Terrain synthétique', buvette: 'Buvette agrandie', friche: 'Terrain à l’abandon' })[q];
function faireVivre(p: Partie): void {
  const v = chez(p), r = Rng.fromSeed(`voisins:${p.seed}:${p.date}`), l = clubsDuCoin(p), nous = new Set(p.pyramid.series[p.seriesId]?.clubIds ?? []), faits: { id: string; q: TravauxVoisin }[] = [];
  for (const id of l) {
    if (!r.chance(.2)) continue; const c = p.pyramid.clubs[id]!, a = aspectVoisin(p, id), elan = c.strength - (c.base ?? c.strength), haut = r.chance(Math.max(.2, Math.min(.85, .62 + elan * .25 - Math.max(0, a.n - (9 - niveauDuClub(p, id))) * .15)));
    if (haut ? a.n >= 6 : a.n <= 0) continue; const q: TravauxVoisin = haut ? r.pick(a.n < 2 ? ['buvette', 'lampes'] as const : a.n < 4 ? ['tribune', 'lampes', 'buvette'] as const : ['tribune', 'synthetique'] as const) : 'friche'; v.aspects[id] = { n: a.n + (haut ? 1 : -1), quoi: q, date: p.date }; faits.push({ id, q });
  }
  const f = faits.find((x) => nous.has(x.id)) ?? faits[0]; if (f) p.nouvelles.push({ date: p.date, type: 'club', texte: `${p.pyramid.clubs[f.id]!.name} ${r.pick(DIT[f.q])}` });
}

/* ---------- Un club ferme ---------- */
export const GROUPES_ORPHELINS: Record<GroupeOrphelin, { nom: string; effet: string }> = {
  gamins: { nom: 'Les gamins', effet: 'Une dizaine d’inscrits, des maillots à payer' }, joueurs: { nom: 'Deux joueurs', effet: 'Ils arrivent sur la liste du mercato' }, benevoles: { nom: 'Les bénévoles', effet: 'Des bras en plus, avec leur tondeuse' },
};
export const PLACES_ORPHELINS = 2, JOURS_FERMETURE = 45;
export const coutOrphelins = (p: Partie, l: GroupeOrphelin[]): number => (l.includes('gamins') ? petit(p, 120) : 0);
/** Le club d'à côté cherche où aller : la porte reste ouverte un mois et demi. */
export function clubEnFermeture(p: Partie): FermetureVoisin | null { const f = p.voisinage?.fermeture; return f && !f.accueil && !f.parti && daysBetween(f.date, p.date) <= JOURS_FERMETURE ? f : null; }
function annoncerFermeture(p: Partie): void {
  const r = Rng.fromSeed(`ferme:${p.seed}:${p.pyramid.year}`); if (enPro(p) || !r.chance(.6)) return;
  const nous = new Set(p.pyramid.series[p.seriesId]?.clubIds ?? []), l = voisinsProches(p, 16).filter((id) => !nous.has(id) && niveauDuClub(p, id) >= 7 && id !== p.commune?.fusion?.clubId && distance(p, p.clubId, id) <= 30); if (!l.length) return;
  const id = [...l].sort((a, b) => aspectVoisin(p, a).n - aspectVoisin(p, b).n || a.localeCompare(b)).slice(0, 3)[r.int(0, Math.min(2, l.length - 1))]!, c = p.pyramid.clubs[id]!; chez(p).fermeture = { id, nom: c.short, couleurs: [...c.colors], date: p.date };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.name} ferme en juin. Plus personne pour tenir la caisse, ni la caisse. Des gens attendent devant la grille avec leurs sacs.` });
}
export function accueillirOrphelins(p: Partie, l: GroupeOrphelin[]): Resultat {
  const f = clubEnFermeture(p), choix = [...new Set(l)].slice(0, PLACES_ORPHELINS), c = coutOrphelins(p, choix); if (!f) return NON; if (!choix.length) return { ok: false, texte: 'Personne n’a encore passé la grille.' }; if (!peutPayer(p, c)) return { ok: false, texte: 'Pas de quoi acheter les maillots des gamins.' };
  if (c) mouvement(p, 'jeunes', -c); f.accueil = choix; const w = chez(p); w.bancs = [...(w.bancs ?? []), f.couleurs].slice(-2); const dit: string[] = [];
  if (choix.includes('gamins')) { bouger(p, 'enfants', 9); bouger(p, 'jeunes', 2); dit.push('neuf gamins déjà en train de courir partout'); }
  if (choix.includes('benevoles')) { bouger(p, 'benevoles', 8); bouger(p, 'terrain', 6); dit.push('des bénévoles, et une tondeuse qui a un prénom'); }
  if (choix.includes('joueurs')) {
    const m = assurerMercato(p), r = Rng.fromSeed(`orphelins:${p.seed}:${f.id}`), noms: string[] = [];
    for (let i = 0; i < 2; i++) { const id = `j-${p.nextPlayer++}`, j = generatePlayer(r, id, r.pick(['CB', 'CM', 'ST', 'W'] as const), p.pyramid.clubs[p.clubId]!.strength + r.normal(.2, .4), p.date, p.clubId, [20, 29]); j.clubId = null; j.contract = null; p.players[id] = j; m.candidats.push({ playerId: id, origine: null, niveauOrigine: niveauDuClub(p, f.id), distanceKm: Math.max(1, Math.round(distance(p, p.clubId, f.id))), attente: Math.round(((p.vie?.defraiement ?? 20) * .8) / 5) * 5, flou: 0, essai: playerAbility(j), repere: p.date }); noms.push(`${j.firstName} ${j.lastName}`); }
    dit.push(`${noms.join(' et ')} sur la liste du mercato`);
  }
  bouger(p, 'supporters', 2); const texte = `${f.nom} ferme, mais pas tout à fait : ${dit.join(', ')}. Leur banc vient aussi, il ne voulait pas rester seul.`; p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte };
}
/** Le banc du club disparu, posé au bord de notre terrain. */
export const bancOrphelin = (p: Partie): [string, string] | null => p.voisinage?.bancs?.at(-1) ?? null;
/** Fin de saison : le club qui a fermé quitte vraiment le championnat. */
export function clubQuiPart(p: Partie): string | null { const f = p.voisinage?.fermeture; if (!f || f.parti) return null; f.parti = true; return f.id === p.clubId ? null : f.id; }

/* ---------- Le week-end sans sifflet ---------- */
export interface ActionSifflet { id: string; quoi: string; faute: boolean; apres: string }
export const ACTIONS_SIFFLET: ActionSifflet[] = [
  { id: 'main', quoi: 'Le ballon tape la main de Zoé, bras en l’air', faute: true, apres: 'Main. Zoé disait bonjour à sa mère.' }, { id: 'epaule', quoi: 'Deux épaules se touchent, les deux veulent le ballon', faute: false, apres: 'Rien. Épaule contre épaule, on joue.' },
  { id: 'croche', quoi: 'Nino rate le ballon et trouve une cheville', faute: true, apres: 'Faute. Nino s’excuse à la cheville.' }, { id: 'glisse', quoi: 'Sam glisse tout seul et regarde l’arbitre', faute: false, apres: 'Rien. L’herbe n’a pas de numéro de maillot.' },
  { id: 'maillot', quoi: 'Léa part, son maillot reste dans une main', faute: true, apres: 'Faute. Le maillot a gagné deux tailles.' }, { id: 'ventre', quoi: 'Le ballon arrive en plein ventre', faute: false, apres: 'Rien. Le ventre, on a le droit.' },
];
/** Ce week-end, les arbitres du coin sont en bord de terrain, sans sifflet. */
export function siffletOuvert(p: Partie): GreveSifflets | null { const g = p.voisinage?.greve; return g && g.juste === undefined && (p.date === g.date || p.date === addDays(g.date, 1)) ? g : null; }
export const greveCetteSemaine = (p: Partie): GreveSifflets | null => { const g = p.voisinage?.greve; return g && p.date < g.date && daysBetween(p.date, g.date) <= 6 ? g : null; };
export function actionsSifflet(p: Partie): ActionSifflet[] { const r = Rng.fromSeed(`sifflet-jour:${p.seed}:${p.voisinage?.greve?.date ?? p.date}`), l = r.shuffle([...ACTIONS_SIFFLET]), f = l.filter((x) => x.faute), n = l.filter((x) => !x.faute); return r.shuffle([f[0]!, n[0]!, l.find((x) => x !== f[0] && x !== n[0])!]); }
export function rendreSifflet(p: Partie, reponses: boolean[]): Resultat & { juste?: number } {
  const g = siffletOuvert(p); if (!g) return NON; const juste = actionsSifflet(p).filter((x, i) => reponses[i] === x.faute).length; g.juste = juste;
  for (const a of arbitresDuNiveau(p)) noterArbitre(p, a, juste === 3 ? 1.5 : juste === 2 ? 1 : .5); bouger(p, 'enfants', 2); bouger(p, 'commune', 2);
  const texte = juste === 3 ? 'Trois sur trois. Les arbitres vous ont offert un sifflet, et ils siffleront avec un peu plus de patience chez vous.' : juste === 2 ? 'Deux sur trois. Les arbitres sourient : vous avez tenu dix minutes, eux tiennent tous les dimanches.' : 'Difficile, hein ? Les arbitres n’ont rien dit. Ils ont juste repris du café, avec vous.'; p.nouvelles.push({ date: p.date, type: 'club', texte: `Week-end sans arbitres. ${texte}` }); return { ok: true, texte, juste };
}
function rangerSifflets(p: Partie): void {
  const v = chez(p), an = p.pyramid.year; if (enPro(p) || !p.historique.length || weekday(p.date) !== 2 || (v.greve && an - v.greve.annee < 2) || !['10', '11', '03'].includes(p.date.slice(5, 7))) return;
  const n = prochainMatch(p), sam = addDays(p.date, 4), dim = addDays(p.date, 5), c = prochainMatchCoupe(p)?.date, r = Rng.fromSeed(`greve:${p.seed}:${p.date}`); if (!n || (n.date !== sam && n.date !== dim) || (c && c <= addDays(sam, 6)) || !r.chance(.16)) return;
  // Toutes les rencontres amateurs du week-end glissent au mercredi suivant.
  for (const s of Object.values(p.pyramid.series)) if (s.level >= 3) for (const x of p.pyramid.rounds[s.id] ?? []) if ((x.date === sam || x.date === dim) && x.matches.some((m) => m[2] < 0)) x.date = addDays(sam, 4);
  v.greve = { date: sam, annee: an }; p.nouvelles.push({ date: p.date, type: 'club', texte: 'Un arbitre a été frappé dimanche. Ce week-end, tous ses collègues laissent le sifflet à la maison : aucun match amateur. Votre rencontre se jouera mercredi. Samedi, ils passent au club, sans sifflet.' });
}

/* ---------- La réforme et la saison en deux temps ---------- */
/** Les séries viennent d'être refaites et notre club est concerné. */
export const reformeADire = (p: Partie): boolean => p.pyramid.reforme?.annee === p.pyramid.year && p.voisinage?.reformeVue !== p.pyramid.year && !!p.pyramid.reforme?.avant[p.clubId];
export const reformeEnPlace = (p: Partie): boolean => !!p.pyramid.reforme?.annee;
/** La coupure de notre série : du côté des six premiers, ou de l'autre. */
export function coupureDeSerie(p: Partie): { haut: boolean; premiers: string[] } | null { const l = p.pyramid.coupure?.[p.seriesId]; return l ? { haut: l.includes(p.clubId), premiers: l } : null; }
export const coupureADire = (p: Partie): boolean => !!coupureDeSerie(p) && p.voisinage?.phaseVue !== p.pyramid.year;
export function tableauVu(p: Partie): void { const v = chez(p); if (reformeADire(p)) v.reformeVue = p.pyramid.year; if (coupureDeSerie(p)) v.phaseVue = p.pyramid.year; }
export function voisinageFinSaison(p: Partie): void {
  const t = p.pyramid.testMatch, nom = (id: string) => p.pyramid.clubs[id]?.short ?? '?'; if (t?.clubs.includes(p.clubId)) p.nouvelles.push({ date: p.date, type: 'saison', texte: t.gagnant === p.clubId ? `Test-match entre deuxièmes de D3 : votre club gagne la dernière place et monte. ${t.clubs.filter((x) => x !== p.clubId).map(nom).join(' et ')} rentrent en silence.` : `Test-match entre deuxièmes de D3 : ${nom(t.gagnant)} prend la dernière place. Votre club reste, avec ses regrets et son car.` });
  if (p.pyramid.reforme?.annee === p.pyramid.year) p.nouvelles.push({ date: `${p.pyramid.year}-07-01`, type: 'saison', texte: 'Les divisions francophones sont refaites : deux séries de D2, trois de D3, douze clubs partout. Après 22 journées, les six premiers jouent entre eux, les six autres aussi.' });
}

export function voisinageJour(p: Partie): void {
  const j = p.date.slice(5); if (j === '08-01' || j === '01-15') faireVivre(p); if (j === '04-03') annoncerFermeture(p); rangerSifflets(p);
  if (p.date === '2026-11-05' && p.pyramid.series.D2FFA) p.nouvelles.push({ date: p.date, type: 'saison', texte: selonClub(p, 'La réforme se prépare : dès l’été prochain, douze clubs par série en D1, D2 et D3 francophones. Il y aura beaucoup plus de places pour monter que d’habitude.', 'Les amateurs francophones refont leurs divisions l’été prochain : douze clubs par série, et des play-offs partout.') });
  const c = coupureDeSerie(p), v = p.voisinage; if (c && v?.phaseDite !== p.pyramid.year) { chez(p).phaseDite = p.pyramid.year; p.nouvelles.push({ date: p.date, type: 'saison', texte: c.haut ? 'Vingt-deux journées, et vous êtes parmi les six premiers. Dix matchs entre gens sérieux, en gardant vos points.' : 'Vingt-deux journées, et vous êtes dans la moitié du bas. Dix matchs pour rester, en gardant vos points.' }); }
}
