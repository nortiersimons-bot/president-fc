/**
 * Le site du club, tel que le président le façonne : l'emplacement de la buvette, du parking et du second terrain, la salle
 * de la buvette que l'on meuble, la tonte et les lignes du samedi, et les chantiers menés par les bénévoles.
 * Tout ce qui est choisi ici se voit dans le stade et change quelque chose de mesuré ; ne rien toucher ne coûte rien.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { aDeja } from './acquis.ts';
import { arbitreDuMatch, noterArbitre } from './arbitres.ts';
import { meteoDu } from './coupes.ts';
import { prochainRendezVous } from './core.ts';
import { enPro, facteurTravaux } from './grandclub.ts';
import { assurerStade, bureauDe, projetsEnCours, FICHES, type Installation, type Projet } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${n.toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };

/* ---------- Le plan ---------- */
export interface PlanSite { buvette: 'coin' | 'milieu' | 'entree'; parking: 'entree' | 'ecart'; annexe: 'cote' | 'parking' }
export type ElementSite = keyof PlanSite;
export const PLAN_DEPART: PlanSite = { buvette: 'coin', parking: 'entree', annexe: 'cote' };
export const PLACES_SITE: { [K in ElementSite]: Record<PlanSite[K], { nom: string; effet: string }> } = {
  buvette: {
    coin: { nom: 'Dans le coin', effet: 'Au calme. On y va quand on a soif, pas avant.' },
    milieu: { nom: 'Face au terrain', effet: 'On boit sans rater le match : le bar vend 8 % de plus.' },
    entree: { nom: 'Près de l’entrée', effet: 'Le bar vend 3 % de plus, et 10 % les soirs d’entraînement.' },
  },
  parking: {
    entree: { nom: 'Devant l’entrée', effet: 'Trois pas sous la pluie. Les voisins entendent chaque portière.' },
    ecart: { nom: 'Loin des maisons', effet: 'La commune respire. Les jours de pluie, quelques-uns restent chez eux.' },
  },
  annexe: {
    cote: { nom: 'Derrière le but', effet: 'À l’écart du bar et des voitures.' },
    parking: { nom: 'Derrière le parking', effet: 'Les parents attendent au bar : 5 % de ventes en plus ces soirs-là. Gare aux pare-brise.' },
  },
};
export const NOMS_SITE: Record<ElementSite, string> = { buvette: 'La buvette', parking: 'Le parking', annexe: 'Le second terrain' };
export interface TravauxSite { quoi: ElementSite; vers: string; debut: string; fin: string }

/* ---------- La salle ---------- */
export type MeubleSalle = 'equipe' | 'maillot' | 'ecran' | 'trophees' | 'kicker' | 'billard' | 'canape' | 'jukebox';
export type EndroitSalle = 'mur' | 'fond' | 'coin' | 'milieu';
export const MEUBLES_SALLE: Record<MeubleSalle, { nom: string; prix: number; mural: boolean }> = {
  equipe: { nom: 'Photos d’équipe', prix: 60, mural: true }, maillot: { nom: 'Maillot encadré', prix: 110, mural: true }, ecran: { nom: 'Grand écran', prix: 620, mural: true },
  trophees: { nom: 'Vitrine à trophées', prix: 380, mural: false }, kicker: { nom: 'Kicker', prix: 450, mural: false }, billard: { nom: 'Billard', prix: 1_250, mural: false }, canape: { nom: 'Vieux canapé', prix: 90, mural: false }, jukebox: { nom: 'Juke-box', prix: 780, mural: false },
};
export const ENDROITS_SALLE: Record<EndroitSalle, { nom: string; mural: boolean }> = { mur: { nom: 'Le mur de gauche', mural: true }, fond: { nom: 'Au-dessus du frigo', mural: true }, coin: { nom: 'Le coin', mural: false }, milieu: { nom: 'Le milieu de la salle', mural: false } };

export interface EtatSite {
  plan?: Partial<PlanSite>;
  travaux?: TravauxSite;
  salle?: Partial<Record<EndroitSalle, MeubleSalle>>;
  /** Meubles déjà payés : on peut les déplacer sans les racheter. */
  meubles?: MeubleSalle[];
  /** Dernière tonte du président, et ses lignes (écart en mètres, 24 points par ligne). */
  tonte?: { date: string; part: number };
  lignes?: { date: string; ecarts: number[] };
}
const site = (p: Partie): EtatSite => (p.site ??= {});
export const planDuSite = (p: Partie): PlanSite => ({ ...PLAN_DEPART, ...p.site?.plan });

const PRIX_BUVETTE = [2_900, 24_000, 96_000] as const, JOURS_BUVETTE = [14, 45, 90] as const;
/** Une baraque se déplace en un week-end, un club-house se reconstruit. */
export function prixDeplacer(p: Partie, x: ElementSite): { cout: number; jours: number } {
  const n = assurerStade(p).installations.buvette.niveau;
  const [c, j] = x === 'buvette' ? [PRIX_BUVETTE[n]!, JOURS_BUVETTE[n]!] : x === 'parking' ? [6_500, 21] : [14_000, 60];
  return { cout: Math.round((c * facteurTravaux(p)) / 100) * 100, jours: j };
}
export function demenager<K extends ElementSite>(p: Partie, x: K, vers: PlanSite[K]): Resultat {
  const s = site(p), { cout, jours } = prixDeplacer(p, x);
  if (planDuSite(p)[x] === vers) return { ok: false, texte: 'C’est déjà là.' };
  if (s.travaux) return { ok: false, texte: 'Un déménagement à la fois : les ouvriers n’ont que deux bras.' };
  if (x === 'buvette' && projetsEnCours(p).some((y) => y.installation === 'buvette' && y.etape === 'travaux')) return { ok: false, texte: 'La buvette est déjà en chantier.' };
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${euros(cout)} en caisse.` };
  mouvement(p, 'travaux', -cout);
  s.travaux = { quoi: x, vers, debut: p.date, fin: addDays(p.date, jours) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${NOMS_SITE[x]} déménage : ${PLACES_SITE[x][vers].nom.toLowerCase()}, dans ${jours} jours.` });
  return { ok: true, texte: x === 'buvette' ? 'On sort les fûts. Le bar continue sous une tente, en attendant.' : x === 'parking' ? 'Les premiers camions de gravier arrivent demain matin.' : 'Les buts sont démontés. Quelqu’un a gardé les filets « au cas où ».' };
}

/* ---------- Les habitués et la salle ---------- */
export interface HabitueSalle { nom: string; aime: MeubleSalle; deteste: MeubleSalle }
const GOUTS: readonly (readonly [MeubleSalle, MeubleSalle])[] = [['equipe', 'ecran'], ['kicker', 'canape'], ['trophees', 'jukebox'], ['canape', 'kicker'], ['maillot', 'billard'], ['jukebox', 'equipe'], ['billard', 'maillot'], ['ecran', 'trophees']];
const DITS_AIME: Record<MeubleSalle, string> = {
  equipe: '« Là, deuxième rang, avec des cheveux. C’est moi. »', maillot: '« Lui, il ne l’a jamais lavé. Laissez-le comme ça. »', ecran: '« Enfin. On verra aussi comment jouent les bons. »', trophees: '« J’étais là pour chacune. Enfin, au bar, mais là. »',
  kicker: '« Le perdant paie. Sortez votre portefeuille, président. »', billard: '« Voilà qui est sérieux. La craie, elle est où ? »', canape: '« Je ne vous promets pas de me relever. »', jukebox: '« Il y a Adamo ? Alors c’est un bon juke-box. »',
};
const DITS_DETESTE: Record<MeubleSalle, string> = {
  equipe: '« Vous avez mis l’année où je me suis fait virer. »', maillot: '« Un maillot au mur, c’est un maillot de moins au lavage. »', ecran: '« On ne s’entend déjà plus parler. »', trophees: '« De la poussière à reluire le samedi. Merci bien. »',
  kicker: '« Clac, clac, clac. Toute la soirée. »', billard: '« Et moi, je pose mon verre où, maintenant ? »', canape: '« Il vient de chez qui, ce canapé ? Ça se sent. »', jukebox: '« La même chanson, onze fois. J’ai compté. »',
};
/** Trois habitués, toujours les mêmes, chacun avec ce qu'il aime et ce qu'il ne supporte pas. */
export function habituesSalle(p: Partie): HabitueSalle[] {
  const r = Rng.fromSeed(`salle:${p.seed}:${p.clubId}`), noms = assurerVie(p).benevoles.slice(0, 3).map((b) => b.nom.split(' ')[0]!), secours = ['Marcel', 'Josiane', 'Freddy'], d = r.int(0, GOUTS.length - 1);
  return [0, 1, 2].map((i) => { const [aime, deteste] = GOUTS[(d + i * 3) % GOUTS.length]!; return { nom: noms[i] ?? secours[i]!, aime, deteste }; });
}
export const salleDe = (p: Partie): Partial<Record<EndroitSalle, MeubleSalle>> => p.site?.salle ?? {};
export const prixMeuble = (p: Partie, m: MeubleSalle): number => (p.site?.meubles?.includes(m) ? 0 : Math.round((MEUBLES_SALLE[m].prix * (enPro(p) ? 6 : 1)) / 10) * 10);
/** Ce que la salle ajoute aux ventes : un peu par meuble, davantage s'il plaît, moins s'il agace. */
export function charmeSalle(p: Partie): number {
  const l = Object.values(salleDe(p)); if (!l.length) return 0;
  const h = habituesSalle(p);
  return Math.max(0, l.reduce((s, m) => s + 0.012 + h.filter((x) => x.aime === m).length * 0.012 - h.filter((x) => x.deteste === m).length * 0.008, 0));
}
export function meublerSalle(p: Partie, ou: EndroitSalle, m: MeubleSalle | null): Resultat & { qui?: HabitueSalle } {
  const s = site(p), salle = (s.salle ??= {}), avant = salle[ou];
  if (!m) { if (!avant) return NON; delete salle[ou]; return { ok: true, texte: `${MEUBLES_SALLE[avant].nom} : à la réserve. On ne jette rien, ici.` }; }
  if (MEUBLES_SALLE[m].mural !== ENDROITS_SALLE[ou].mural) return { ok: false, texte: 'Ça ne tient pas là.' };
  if (avant === m) return { ok: false, texte: 'C’est déjà là.' };
  const c = prixMeuble(p, m); if (c && !peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` };
  const neuf = !s.meubles?.includes(m);
  if (c) mouvement(p, 'matériel', -c);
  if (neuf) (s.meubles ??= []).push(m);
  for (const k of Object.keys(salle) as EndroitSalle[]) if (salle[k] === m) delete salle[k];
  salle[ou] = m;
  const h = habituesSalle(p), oui = h.find((x) => x.aime === m), nonn = h.find((x) => x.deteste === m), qui = oui ?? nonn;
  if (neuf && qui) { const a = assurerSupporters(p); a.humeur = clamp(a.humeur + (oui ? 1.5 : -0.5)); }
  return { ok: true, texte: oui ? `${oui.nom} : ${DITS_AIME[m]}` : nonn ? `${nonn.nom} : ${DITS_DETESTE[m]}` : m === 'trophees' && !bureauDe(p).coupes ? 'La vitrine est belle. Il reste à la remplir.' : 'Les conversations s’arrêtent, on regarde, puis on recommande une tournée.', ...(qui ? { qui } : {}) };
}

/** Ce que le plan, la salle et le déménagement changent aux ventes du bar. */
export function facteurSite(p: Partie): number {
  if (!p.site) return 1;
  const pl = planDuSite(p), j = weekday(p.date), soir = j === 2 || j === 3 || j === 5;
  const place = pl.buvette === 'milieu' ? 0.08 : pl.buvette === 'entree' ? (soir ? 0.1 : 0.03) : 0;
  return (1 + place + (pl.annexe === 'parking' && soir ? 0.05 : 0) + charmeSalle(p)) * (p.site.travaux?.quoi === 'buvette' ? 0.85 : 1);
}
/** Un parking à l'écart : quelques spectateurs de moins sous la pluie. */
export const parkingLoin = (p: Partie): boolean => p.site?.plan?.parking === 'ecart';

/* ---------- La tonte et les lignes ---------- */
export const LIGNES_TRACEES = 3, POINTS_LIGNE = 24;
/** En provinciale, la veille ou le matin d'un match à domicile, la tondeuse attend quelqu'un. */
export function tonteAFaire(p: Partie): boolean {
  if (niveau(p) < 5 || assurerStade(p).installations.terrain.niveau >= 2) return false;
  const m = prochainRendezVous(p); if (!m || m.homeId !== p.clubId) return false;
  const d = daysBetween(p.date, m.date), t = p.site?.tonte;
  return d >= 0 && d <= 2 && meteoDu(p, p.date).type !== 'neige' && !(t && daysBetween(t.date, p.date) < 5);
}
export function passerTonte(p: Partie, part: number, ecarts: number[]): Resultat & { tordu: number; gain: number } {
  if (!tonteAFaire(p)) return { ...NON, tordu: 0, gain: 0 };
  const k = aDeja(p, 'robot') ? 1 : Math.max(0, Math.min(1, part)), e = assurerStade(p).installations.terrain, avant = e.etat, s = site(p);
  e.etat = clamp(e.etat + 7 * k);
  s.tonte = { date: p.date, part: Math.round(k * 100) / 100 };
  s.lignes = { date: p.date, ecarts: ecarts.slice(0, LIGNES_TRACEES * POINTS_LIGNE).map((x) => Math.round(Math.max(-2.5, Math.min(2.5, x)) * 10) / 10) };
  const tordu = s.lignes.ecarts.length ? s.lignes.ecarts.reduce((a, x) => a + Math.abs(x), 0) / s.lignes.ecarts.length : 0, a = assurerSupporters(p);
  if (k > 0.9 && tordu < 0.45) a.humeur = clamp(a.humeur + 1);
  const m = prochainRendezVous(p); if (m && s.lignes.ecarts.length && (tordu > 1.1 || tordu < 0.45)) noterArbitre(p, arbitreDuMatch(p, m), tordu > 1.1 ? -0.6 : 0.3);
  const texte = tordu > 1.1 ? 'Vu de la buvette, la ligne de touche hésite. L’arbitre aussi hésitera.' : tordu > 0.45 ? 'C’est droit, si on penche un peu la tête.' : k > 0.9 ? 'Un billard. Les anciens font le tour du terrain sans rien trouver à redire. Ils cherchent encore.' : 'Les lignes sont droites. L’herbe, il en reste un peu pour les vaches.';
  return { ok: true, texte, tordu, gain: Math.round(e.etat - avant) };
}
/** Les lignes du président restent visibles deux semaines, puis on retrace. */
export const lignesDuPresident = (p: Partie): number[] | null => { const l = p.site?.lignes; return l && l.ecarts.length && daysBetween(l.date, p.date) <= 14 ? l.ecarts : null; };

/* ---------- Le chantier des bénévoles ---------- */
export const PART_BENEVOLES = 0.55, LENTEUR_BENEVOLES = 2;
/** Ce que des bénévoles savent construire eux-mêmes, dans un club de village. */
export function chantierPossible(p: Partie, i: Installation): boolean {
  return niveau(p) >= 6 && (i === 'buvette' || i === 'vestiaires' || i === 'tribune') && assurerVie(p).benevoles.filter((b) => b.motivation >= 30).length >= 5;
}
export const chantierDuSamedi = (p: Partie): Projet | null => (weekday(p.date) === 6 ? projetsEnCours(p).find((x) => x.benevoles && x.etape === 'travaux' && x.samedi !== p.date) ?? null : null);
export const PRIX_SAUCISSES = 45;
/** Un samedi de chantier : `score` de 0 à 1, selon les briques posées. */
export function passerChantier(p: Partie, score: number): Resultat & { jours: number } {
  const pr = chantierDuSamedi(p); if (!pr) return { ...NON, jours: 0 };
  const k = Math.max(0, Math.min(1, score)), reste = daysBetween(p.date, pr.fin), jours = Math.max(0, Math.min(Math.round(3 + 9 * k), reste - 1));
  pr.samedi = p.date; pr.fin = addDays(pr.fin, -jours); mouvement(p, 'frais fixes', -PRIX_SAUCISSES);
  for (const b of assurerVie(p).benevoles) if (b.motivation >= 30) b.motivation = clamp(b.motivation + (k > 0.6 ? 2 : -1));
  return { ok: true, jours, texte: k > 0.85 ? 'Le mur est droit. On l’a vérifié trois fois, avec trois niveaux différents.' : k > 0.5 ? 'Le mur avance. Il penche un peu, mais du bon côté.' : 'On a surtout bien mangé. Deux rangées à refaire samedi.' };
}

/* ---------- Chaque jour ---------- */
export function amenagementJour(p: Partie): void {
  const s = p.site; if (!s) return;
  const t = s.travaux;
  if (t && p.date >= t.fin) {
    s.plan = { ...s.plan, [t.quoi]: t.vers }; delete s.travaux;
    p.nouvelles.push({ date: p.date, type: 'club', texte: t.quoi === 'buvette' ? 'La buvette a rouvert à sa nouvelle place. Les habitués ont trouvé le chemin avant l’enseigne.' : t.quoi === 'parking' ? 'Le nouveau parking est ouvert. Certains se garent encore à l’ancien, par principe.' : 'Le second terrain est prêt. Les petits l’ont essayé avant la peinture.' });
  }
  if (weekday(p.date) !== 1) return;
  if (parkingLoin(p)) { const c = assurerVie(p).commune; if (c.relation < 80) c.relation = clamp(c.relation + 0.3); }
  if (s.plan?.annexe === 'parking' && Rng.fromSeed(`parebrise:${p.seed}:${p.date}`).chance(0.06)) { mouvement(p, 'frais fixes', -160); p.nouvelles.push({ date: p.date, type: 'club', texte: 'Un tir d’entraînement a fini dans un pare-brise. Le club paie la franchise, le tireur paie sa tournée.' }); }
}
export const dureeTravaux = (pr: Projet): number => Math.round(FICHES[pr.installation].durees[pr.niveauVise - 1]! * (pr.benevoles ? LENTEUR_BENEVOLES : 1) * (pr.vite ? 2 / 3 : 1));
