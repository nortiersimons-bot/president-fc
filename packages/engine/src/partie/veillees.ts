/**
 * Les soirées d'hiver du clubhouse (cartes, quiz, bingo), la salle prêtée le week-end et le jogging du village.
 * Le président joue vraiment : ses plis, ses réponses, ses lots, sa foulée. Ce qu'il n'organise pas n'existe pas, et ne coûte rien.
 */
import { Rng } from '../rng.ts';
import { ageAt, addDays, daysBetween, weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import { aDeja, bouger } from './acquis.ts';
import { meteoDu } from './coupes.ts';
import { effetGeste } from './gestes.ts';
import { enPro } from './grandclub.ts';
import { inscrireEnfants } from './jeunes.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const taille = (p: Partie) => Math.min(2.6, Math.sqrt(ECHELLE[niveau(p)]!.spect / 45));

export type JeuVeillee = 'cartes' | 'quiz' | 'bingo';
export type LotBingo = 'jambon' | 'tarte' | 'vidange' | 'fleurs' | 'friteuse' | 'coiffeur';
export type SorteLocation = 'communion' | 'mamie' | 'mariage' | 'etudiants' | 'retraite' | 'couscous';
export type DegatSalle = 'verre' | 'chaise' | 'mur' | 'rideau' | 'nappe' | 'tireuse' | 'ballon' | 'porte';
export interface DemandeLocation { quoi: SorteLocation; qui: string; le: string; jusqua: string; prix: number }
export interface EtatVeillees {
  prevue?: { jeu: JeuVeillee; date: string; gens: number; lots?: LotBingo[]; vecue?: boolean };
  faites?: { jeu: JeuVeillee; date: string; gain: number; gagne?: boolean }[];
  demande?: DemandeLocation; derniereDemande?: string;
  location?: DemandeLocation & { caution: number; degats: DegatSalle[] };
  locations?: { date: string; quoi: SorteLocation; net: number }[];
  jogging?: { date: string; km: 5 | 10; inscrits: number; dossard?: { id: string; nom: string; montant: number }; couru?: boolean };
  joggings?: { annee: number; gain: number; coureurs: number; place?: number }[];
}
const etat = (p: Partie): EtatVeillees => (p.veillees ??= {});

/* ---------- Prévoir une soirée ---------- */
export const VEILLEES: Record<JeuVeillee, { nom: string; note: string; mise: number }> = {
  cartes: { nom: 'Le concours de cartes', note: 'Deux contre deux. On ne parle plus à son beau-frère.', mise: 5 },
  quiz: { nom: 'Le quiz du club', note: 'Votre table contre toutes les autres', mise: 4 },
  bingo: { nom: 'Le bingo', note: 'Les commerçants offrent les lots', mise: 6 },
};
export const LOTS_BINGO: Record<LotBingo, { nom: string; note: string; attrait: number }> = {
  jambon: { nom: 'Un jambon', note: 'Le boucher', attrait: 10 }, tarte: { nom: 'Six tartes', note: 'La boulangère', attrait: 7 }, vidange: { nom: 'Une vidange', note: 'Le garage', attrait: 8 },
  fleurs: { nom: 'Un bouquet', note: 'La fleuriste', attrait: 4 }, friteuse: { nom: 'Une friteuse', note: 'Le magasin d’électro', attrait: 9 }, coiffeur: { nom: 'Une permanente', note: 'Le salon', attrait: 5 },
};
/** Chaque hiver, le village a déjà trop d'une chose : elle n'attire plus personne. */
export const lotBoude = (p: Partie): LotBingo => Rng.fromSeed(`boude:${p.seed}:${p.pyramid.year}`).pick(['jambon', 'vidange', 'friteuse'] as LotBingo[]);
const hiver = (d: string) => [11, 12, 1, 2, 3].includes(Number(d.slice(5, 7)));
/** Le vendredi qui suit, avec au moins cinq jours pour accrocher les affiches. */
export const dateVeillee = (p: Partie): string => { const d = addDays(p.date, 5); return addDays(d, (5 - weekday(d) + 7) % 7); };
export function obstacleVeillee(p: Partie, jeu: JeuVeillee): string | null {
  if (enPro(p)) return 'Le clubhouse est devenu un salon.';
  if (p.veillees?.prevue) return 'Une soirée est déjà affichée.';
  if (!hiver(dateVeillee(p))) return 'De novembre à mars, quand il fait noir à cinq heures.';
  const l = p.veillees?.faites?.filter((x) => x.jeu === jeu).at(-1); return l && daysBetween(l.date, p.date) < 56 ? 'Trop tôt pour recommencer.' : null;
}
export const attendusVeillee = (p: Partie, jeu: JeuVeillee, lots: readonly LotBingo[] = []): number => Math.round((jeu === 'bingo' ? 16 + [...new Set(lots)].reduce((s, x) => s + (x === lotBoude(p) ? 1 : LOTS_BINGO[x].attrait), 0) : jeu === 'quiz' ? 32 : 28) * taille(p) * (0.85 + (assurerSupporters(p).humeur / 100) * 0.3));
export function prevoirVeillee(p: Partie, jeu: JeuVeillee, lots: LotBingo[] = []): Resultat {
  const non = obstacleVeillee(p, jeu); if (non) return { ok: false, texte: non }; if (jeu === 'bingo' && new Set(lots).size !== 3) return { ok: false, texte: 'Il faut trois lots sur la table.' };
  const d = dateVeillee(p); etat(p).prevue = { jeu, date: d, gens: attendusVeillee(p, jeu, lots), ...(jeu === 'bingo' ? { lots: [...lots] } : {}) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${VEILLEES[jeu].nom} : vendredi ${Number(d.slice(8))}, au clubhouse.` });
  return { ok: true, texte: jeu === 'bingo' && lots.includes(lotBoude(p)) ? `${LOTS_BINGO[lotBoude(p)].nom} ? Tout le village en a déjà gagné l’an dernier.` : 'L’affiche est collée sur la porte. De travers, mais collée.' };
}
export const veilleeDuJour = (p: Partie) => { const v = p.veillees?.prevue; return v && v.date === p.date && !v.vecue ? v : null; };
function cloreVeillee(p: Partie, gagne?: boolean): number {
  const e = etat(p), v = e.prevue!, gain = Math.round(v.gens * (VEILLEES[v.jeu].mise * (v.jeu === 'bingo' ? 1 : 0.6))), bar = Math.round(v.gens * 4.5); delete e.prevue;
  mouvement(p, 'événements', gain); mouvement(p, 'buvette', bar); (e.faites ??= []).push({ jeu: v.jeu, date: v.date, gain: gain + bar, ...(gagne === undefined ? {} : { gagne }) }); if (e.faites.length > 12) e.faites.shift();
  const s = assurerSupporters(p); s.humeur = clamp(s.humeur + effetGeste(p, `veillee:${v.jeu}`, 1.5)); return gain + bar;
}

/* ---------- Les cartes ---------- */
/** Une carte : couleur × 8 + hauteur (0 = sept, 7 = as). */
export type CarteJeu = number;
export const couleurCarte = (c: CarteJeu): number => Math.floor(c / 8), hauteurCarte = (c: CarteJeu): number => c % 8;
export const SIGNES = ['♠', '♥', '♣', '♦'] as const, NOMS_COULEURS = ['pique', 'cœur', 'trèfle', 'carreau'] as const, HAUTEURS = ['7', '8', '9', '10', 'V', 'D', 'R', 'A'] as const, PLIS = 5, MANCHES_CARTES = 2;
/** Cinq cartes chacun et un atout. 0 : vous, 1 et 3 : en face, 2 : votre partenaire. */
export function donneCartes(p: Partie, manche: number): { mains: CarteJeu[][]; atout: number } {
  const r = Rng.fromSeed(`cartes:${p.seed}:${p.date}:${manche}`), jeu = Array.from({ length: 32 }, (_, i) => i); for (let i = 31; i > 0; i--) { const j = r.int(0, i); [jeu[i], jeu[j]] = [jeu[j]!, jeu[i]!]; }
  const mains = [0, 1, 2, 3].map((k) => jeu.slice(k * PLIS, (k + 1) * PLIS)); mains[0]!.sort((a, b) => a - b); return { mains, atout: couleurCarte(jeu[20]!) };
}
/** On fournit la couleur demandée ; sinon on joue ce qu'on veut. */
export const cartesJouables = (main: readonly CarteJeu[], demandee: number | null): CarteJeu[] => { const l = demandee === null ? [] : main.filter((c) => couleurCarte(c) === demandee); return l.length ? l : [...main]; };
const force = (c: CarteJeu, demandee: number, atout: number) => (couleurCarte(c) === atout ? 100 : couleurCarte(c) === demandee ? 50 : 0) + hauteurCarte(c);
/** Le rang, dans le pli, de la carte qui l'emporte. */
export const gagnantPli = (pli: readonly CarteJeu[], atout: number): number => { const d = couleurCarte(pli[0]!); return pli.reduce((b, c, i) => (force(c, d, atout) > force(pli[b]!, d, atout) ? i : b), 0); };
export function carteOrdi(main: readonly CarteJeu[], pli: readonly CarteJeu[], atout: number): CarteJeu {
  const bas = (l: CarteJeu[]) => [...l].sort((a, b) => Number(couleurCarte(a) === atout) - Number(couleurCarte(b) === atout) || hauteurCarte(a) - hauteurCarte(b))[0]!;
  if (!pli.length) return [...main].sort((a, b) => hauteurCarte(b) + (couleurCarte(b) === atout ? -2 : 0) - hauteurCarte(a) - (couleurCarte(a) === atout ? -2 : 0))[0]!;
  const l = cartesJouables(main, couleurCarte(pli[0]!)), g = gagnantPli(pli, atout); if (pli.length >= 2 && g === pli.length - 2) return bas(l);
  const mieux = l.filter((c) => gagnantPli([...pli, c], atout) === pli.length); return mieux.length ? bas(mieux) : bas(l);
}
/** `manches` : manches gagnées sur deux. Le jambon va aux vainqueurs, qui le laissent au bar. */
export function finirCartes(p: Partie, manches: number): Resultat {
  if (veilleeDuJour(p)?.jeu !== 'cartes') return NON; const g = manches >= MANCHES_CARTES, gain = cloreVeillee(p, g), s = assurerSupporters(p); if (g) s.humeur = clamp(s.humeur + 1.5);
  return { ok: true, texte: g ? `Vous gagnez le tournoi. On parle de triche jusqu’à la fermeture. ${euros(gain)} pour le club.` : manches ? `Une manche partout, et le jambon part à la table d’à côté. ${euros(gain)} pour le club.` : `Votre partenaire se tait. C’est pire que des mots. ${euros(gain)} pour le club.` };
}
export const partenaireCartes = (p: Partie): string => assurerVie(p).benevoles[0]?.nom.split(' ')[0] ?? 'Marcel';

/* ---------- Le quiz ---------- */
export interface QuestionQuiz { q: string; choix: string[]; bon: number }
export const QUESTIONS_QUIZ = 5;
/** Des questions sur votre propre club : tout est vrai, ici et maintenant. */
export function questionsQuiz(p: Partie): QuestionQuiz[] {
  const r = Rng.fromSeed(`quiz:${p.seed}:${p.date}`), l: QuestionQuiz[] = [], v = assurerVie(p), eux = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean), nom = (x: { firstName: string; lastName: string }) => `${x.firstName} ${x.lastName}`;
  const poser = (q: string, vrai: string, faux: string[]) => { const f = [...new Set(faux)].filter((x) => x !== vrai); if (f.length < 2) return; const c = [vrai]; while (c.length < 3) c.push(f.splice(r.int(0, f.length - 1), 1)[0]!); const bon = r.int(0, 2); [c[0], c[bon]] = [c[bon]!, c[0]!]; l.push({ q, choix: c, bon }); };
  const cap = p.players[assurerVestiaire(p).capitaine ?? '']; if (cap) poser('Qui porte le brassard de l’équipe ?', nom(cap), eux.map(nom));
  const table = seriesTable(p.pyramid, p.seriesId).map((x) => p.pyramid.clubs[x.clubId]!.short); if (table.length > 3) { poser('Qui est premier de notre série, ce soir ?', table[0]!, table.slice(1, 6)); poser('Et qui est dernier ? On ne rit pas.', table.at(-1)!, table.slice(-6, -1)); }
  const m = p.matchs.at(-1); if (m) { const b = m.homeId === p.clubId ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals], adv = p.pyramid.clubs[m.homeId === p.clubId ? m.awayId : m.homeId]!.short, s = (x: number, y: number) => `${Math.max(0, x)} - ${Math.max(0, y)}`; poser('Notre dernier match : quel score ?', s(b[0]!, b[1]!), [s(b[0]! + 1, b[1]!), s(b[0]! - 1, b[1]!), s(b[0]!, b[1]! + 1), s(b[1]!, b[0]! + 2)]); poser('Contre qui avons-nous joué en dernier ?', adv, table.filter((x) => x !== p.pyramid.clubs[p.clubId]!.short)); }
  if (eux.length > 4) { const a = [...eux].sort((x, y) => (x.birthDate < y.birthDate ? -1 : 1)); poser('Qui est le doyen du vestiaire ?', nom(a[0]!), a.slice(1, 6).map(nom)); poser(`Quel âge a ${nom(a.at(-1)!)}, notre plus jeune ?`, `${ageAt(a.at(-1)!.birthDate, p.date)} ans`, [-1, 1, 2, 3].map((k) => `${ageAt(a.at(-1)!.birthDate, p.date) + k} ans`)); }
  const e = (n: number) => `${n.toLocaleString('fr-BE', { minimumFractionDigits: 2 })} €`; poser('Le prix d’une bière, ici, au bar ?', e(v.prixBiere), [-.5, .5, 1].map((k) => e(v.prixBiere + k)));
  const n = v.benevoles.length; poser('Combien de bénévoles au club ?', String(n), [n - 2, n + 2, n + 4, n + 5].filter((x) => x > 0).map(String));
  for (let i = l.length - 1; i > 0; i--) { const j = r.int(0, i); [l[i], l[j]] = [l[j]!, l[i]!]; } return l.slice(0, QUESTIONS_QUIZ);
}
/** La meilleure table adverse, toujours la même équipe. */
export const rivauxQuiz = (p: Partie): number => Rng.fromSeed(`rivaux:${p.seed}:${p.date}`).int(3, 4);
export function finirQuiz(p: Partie, justes: number): Resultat {
  if (veilleeDuJour(p)?.jeu !== 'quiz') return NON; const g = justes >= rivauxQuiz(p), gain = cloreVeillee(p, g), s = assurerSupporters(p); if (g) { s.humeur = clamp(s.humeur + 2); for (const b of assurerVie(p).benevoles.slice(0, 3)) b.motivation = clamp(b.motivation + 5); } else if (justes <= 1) s.humeur = clamp(s.humeur - 1);
  return { ok: true, texte: g ? `${justes} sur ${QUESTIONS_QUIZ}, premiers ! Votre table se lève. Une chaise tombe. ${euros(gain)} pour le club.` : justes <= 1 ? `${justes} sur ${QUESTIONS_QUIZ}. « C’est bien lui, le président ? » ${euros(gain)} pour le club.` : `${justes} sur ${QUESTIONS_QUIZ}. Les retraités du fond gagnent encore. ${euros(gain)} pour le club.` };
}

/* ---------- Le bingo ---------- */
export const BOULES = 30, TIRAGES = 18;
/** Votre carton de neuf cases, l'ordre des boules, et le tour où quelqu'un d'autre criera. */
export function bingoDuSoir(p: Partie): { carton: number[]; boules: number[]; autre: number; qui: string } {
  const r = Rng.fromSeed(`bingo:${p.seed}:${p.date}`), m = () => { const l = Array.from({ length: BOULES }, (_, i) => i + 1); for (let i = l.length - 1; i > 0; i--) { const j = r.int(0, i); [l[i], l[j]] = [l[j]!, l[i]!]; } return l; };
  return { carton: m().slice(0, 9).sort((a, b) => a - b), boules: m().slice(0, TIRAGES), autre: r.int(11, 16), qui: r.pick(['Ginette', 'Paulette', 'Roger', 'Fernande', 'Monique']) };
}
const LIGNES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8]];
export const ligneComplete = (carton: readonly number[], coches: readonly number[]): boolean => LIGNES.some((l) => l.every((i) => coches.includes(carton[i]!)));
export function finirBingo(p: Partie, fin: 'garde' | 'rend' | 'perdu'): Resultat {
  const v = veilleeDuJour(p); if (v?.jeu !== 'bingo') return NON; const lot = LOTS_BINGO[v.lots![0]!].nom.toLowerCase(), qui = bingoDuSoir(p).qui, gain = cloreVeillee(p, fin !== 'perdu'), s = assurerSupporters(p); if (fin === 'garde') s.humeur = clamp(s.humeur - 3); if (fin === 'rend') { s.humeur = clamp(s.humeur + 3); const c = assurerVie(p).commune; c.relation = clamp(c.relation + 1); }
  return { ok: true, texte: fin === 'garde' ? `Vous rentrez avec ${lot} sous le bras. Quarante regards vous suivent. ${euros(gain)} pour le club.` : fin === 'rend' ? `Vous remettez ${lot} en jeu. ${qui} le gagne et vous embrasse, deux fois. ${euros(gain)} pour le club.` : `${qui} crie avant tout le monde, comme chaque année. ${euros(gain)} pour le club.` };
}

/* ---------- La salle prêtée ---------- */
export const LOCATIONS: Record<SorteLocation, { nom: string; dit: string; prix: number; risque: number }> = {
  communion: { nom: 'Une communion', dit: '« Soixante personnes, un gâteau à étages, et le curé. »', prix: 260, risque: 2 }, mamie: { nom: 'Les 90 ans de mamie', dit: '« À vingt et une heures, tout le monde dort. »', prix: 180, risque: 1 }, mariage: { nom: 'Un mariage', dit: '« On danse jusqu’à deux heures. Officiellement. »', prix: 420, risque: 3 },
  etudiants: { nom: 'Une soirée d’étudiants', dit: '« Ce sera calme. » Il ne vous regarde pas en le disant.', prix: 520, risque: 5 }, retraite: { nom: 'Un pot de retraite', dit: '« Quarante collègues qui ne se reverront jamais. »', prix: 220, risque: 1 }, couscous: { nom: 'Un couscous géant', dit: '« On apporte les casseroles. Et les tables. Et les gens. »', prix: 300, risque: 2 },
};
export const CAUTIONS = [0, 150, 300] as const;
export const DEGATS_SALLE: Record<DegatSalle, { nom: string; prix: number }> = { verre: { nom: 'Des verres cassés', prix: 25 }, chaise: { nom: 'Une chaise à trois pieds', prix: 45 }, mur: { nom: 'Un trou dans le mur', prix: 95 }, rideau: { nom: 'Un rideau décroché', prix: 40 }, nappe: { nom: 'Du vin sur le mur', prix: 55 }, tireuse: { nom: 'La tireuse qui fuit', prix: 90 }, ballon: { nom: 'Un ballon dans le lustre', prix: 15 }, porte: { nom: 'La poignée arrachée', prix: 60 } };
export const demandeEnCours = (p: Partie): DemandeLocation | null => { const d = p.veillees?.demande; return d && p.date <= d.jusqua ? d : null; };
export function repondreLocation(p: Partie, caution: number | null): Resultat {
  const d = demandeEnCours(p), e = etat(p); if (!d) return NON; delete e.demande; if (caution === null) { bouger(p, 'commune', -1); return { ok: true, texte: 'Ils loueront la salle de la fanfare. Elle sent le cuivre.' }; }
  if (!CAUTIONS.includes(caution as 0)) return NON; if (caution === 300 && LOCATIONS[d.quoi].risque <= 1) return { ok: true, texte: '« Trois cents euros, pour ça ? » Ils iront ailleurs.' };
  const r = Rng.fromSeed(`degats:${p.seed}:${d.le}`), tous = Object.keys(DEGATS_SALLE) as DegatSalle[], n = Math.max(0, LOCATIONS[d.quoi].risque - (caution === 300 ? 1 : 0) + (caution === 0 ? 1 : 0) + r.int(-1, 0)); for (let i = tous.length - 1; i > 0; i--) { const j = r.int(0, i); [tous[i], tous[j]] = [tous[j]!, tous[i]!]; }
  e.location = { ...d, caution, degats: tous.slice(0, n) }; mouvement(p, 'locations', d.prix); return { ok: true, texte: caution ? `Payé d’avance, plus ${caution} € de caution dans une enveloppe. Rendez-vous le lendemain, pour l’état des lieux.` : 'Payé d’avance, sans caution. Vous leur donnez la clé, et un porte-clés du club.' };
}
export const etatDesLieux = (p: Partie) => { const l = p.veillees?.location; return l && p.date >= addDays(l.le, 1) && p.date <= addDays(l.le, 3) ? l : null; };
function cloreLocation(p: Partie, vus: DegatSalle[]): { net: number; retenu: number; reste: number } {
  const e = etat(p), l = e.location!, cout = l.degats.reduce((s, x) => s + DEGATS_SALLE[x].prix, 0), retenu = Math.min(l.caution, l.degats.filter((x) => vus.includes(x)).reduce((s, x) => s + DEGATS_SALLE[x].prix, 0)); delete e.location;
  if (cout) mouvement(p, 'matériel', -cout); if (retenu) mouvement(p, 'locations', retenu); (e.locations ??= []).push({ date: l.le, quoi: l.quoi, net: l.prix - cout + retenu }); if (e.locations.length > 10) e.locations.shift();
  if (l.quoi === 'etudiants' || l.quoi === 'mariage') { const c = assurerVie(p).commune; c.relation = clamp(c.relation - (l.quoi === 'etudiants' ? 3 : 1)); } return { net: l.prix - cout + retenu, retenu, reste: cout - retenu };
}
export function passerEtatDesLieux(p: Partie, vus: DegatSalle[]): Resultat {
  const l = etatDesLieux(p); if (!l) return NON; const total = l.degats.length, n = l.degats.filter((x) => vus.includes(x)).length, { net, retenu, reste } = cloreLocation(p, vus);
  return { ok: true, texte: !total ? `Impeccable. Ils ont même changé une ampoule. ${euros(net)} pour le club.` : n === total && !reste ? `Tout est noté, tout est retenu sur la caution : ${euros(retenu)}. Il reste ${euros(net)} au club.` : n === total ? `Rien ne vous échappe, mais la caution ne suffit pas. ${reste} € de réparations pour vous, ${euros(net)} au total.` : `Vous rendez l’enveloppe. Lundi, on trouve encore ${total - n} surprise${total - n > 1 ? 's' : ''}. Au total, ${euros(net)}.` };
}
function locationJour(p: Partie): void {
  const v = p.veillees, l = v?.location; if (l && p.date > addDays(l.le, 3)) { const { net } = cloreLocation(p, l.degats.filter((_, i) => i % 2 === 0)); p.nouvelles.push({ date: p.date, type: 'club', texte: `La salle louée est remise en ordre par les bénévoles : ${euros(net)} pour le club.` }); }
  if (v?.demande && p.date > v.demande.jusqua) delete v.demande; if (enPro(p) || v?.location || v?.demande || p.date.slice(8) !== '05') return; const r = Rng.fromSeed(`location:${p.seed}:${p.date}`); if (!r.chance(aDeja(p, 'salleLouee') ? 0.85 : 0.45)) return;
  const quoi = r.pick(Object.keys(LOCATIONS) as SorteLocation[]), s = addDays(p.date, 14), le = addDays(s, (6 - weekday(s) + 7) % 7); etat(p).demande = { quoi, qui: r.pick(['Madame Collard', 'Monsieur Servais', 'Madame Lejeune', 'Monsieur Dubois', 'Madame Henrard']), le, jusqua: addDays(p.date, 10), prix: Math.round((LOCATIONS[quoi].prix * Math.min(1.8, taille(p))) / 10) * 10 };
}

/* ---------- Le jogging ---------- */
export const RELATION_JOGGING = 40, PRIX_DOSSARD = 8;
export const dateJogging = (p: Partie): string => { const d = addDays(p.date, 35); return addDays(d, (6 - weekday(d) + 7) % 7); };
export function obstacleJogging(p: Partie): string | null {
  if (enPro(p)) return 'Le marathon de la ville a pris la date.'; const v = p.veillees, m = Number(dateJogging(p).slice(5, 7)); if (v?.jogging) return 'Les inscriptions sont ouvertes.';
  if (v?.joggings?.some((x) => x.annee === Number(dateJogging(p).slice(0, 4)))) return 'Une fois par an. Les mollets y tiennent.'; if (![4, 5, 6, 9, 10].includes(m)) return 'Se court au printemps ou en septembre.';
  return assurerVie(p).commune.relation < RELATION_JOGGING ? 'La commune refuse de fermer la rue. Il faut d’abord s’entendre mieux.' : null;
}
export function sponsorsDossard(p: Partie): { id: string; nom: string; montant: number }[] { return assurerVie(p).sponsors.filter((s) => !s.nature && !s.part).slice(0, 3).map((s, i) => ({ id: s.id, nom: s.nom, montant: Math.max(60, Math.round((s.montant * (0.12 + i * 0.03)) / 10) * 10) })); }
export const coureursAttendus = (p: Partie, km: 5 | 10): number => Math.round((km === 5 ? 85 : 62) * taille(p) * (1 + Math.min(0.4, (p.veillees?.joggings?.length ?? 0) * 0.12)));
export function preparerJogging(p: Partie, km: 5 | 10, dossard: string | null): Resultat {
  const non = obstacleJogging(p); if (non) return { ok: false, texte: non }; const s = dossard ? sponsorsDossard(p).find((x) => x.id === dossard) : undefined, d = dateJogging(p);
  if (s) { mouvement(p, 'sponsors', s.montant); const q = assurerVie(p).sponsors.find((x) => x.id === s.id)!; q.visibilite = (q.visibilite ?? 0) + 2; }
  etat(p).jogging = { date: d, km, inscrits: 0, ...(s ? { dossard: s } : {}) }; p.nouvelles.push({ date: p.date, type: 'club', texte: `Jogging du club : ${km} km le ${Number(d.slice(8))}/${d.slice(5, 7)}${s ? `, avec ${s.nom} sur les dossards` : ''}.` });
  return { ok: true, texte: `L’échevin ferme la rue pour une heure. Vous avez dit que vous couriez aussi. Vous l’avez dit devant témoins.` };
}
export const joggingDuJour = (p: Partie) => { const j = p.veillees?.jogging; return j && j.date === p.date && !j.couru ? j : null; };
function cloreJogging(p: Partie, place?: number): number {
  const e = etat(p), j = e.jogging!, bar = j.inscrits * (meteoDu(p, j.date).type === 'pluie' ? 2 : 4), gain = Math.round(j.inscrits * PRIX_DOSSARD * 0.65 + bar), c = assurerVie(p).commune; delete e.jogging; mouvement(p, 'événements', gain); c.relation = clamp(c.relation + 2); const n = inscrireEnfants(p, j.km === 5 ? 3 : 1); if (n) mouvement(p, 'cotisations', n * assurerVie(p).cotisation);
  (e.joggings ??= []).push({ annee: Number(j.date.slice(0, 4)), gain, coureurs: j.inscrits, ...(place ? { place } : {}) }); p.nouvelles.push({ date: p.date, type: 'club', texte: `Jogging : ${j.inscrits} coureurs, ${euros(gain)} pour le club${n ? `, et ${n} enfant${n > 1 ? 's' : ''} de plus à l’école des jeunes` : ''}.` }); return gain;
}
/** `forme` : de 0 (à pied, avec les balais) à 1 (sur le podium). */
export function courirJogging(p: Partie, forme: number): Resultat & { place: number } {
  const j = joggingDuJour(p); if (!j) return { ...NON, place: 0 }; const place = Math.max(1, Math.round(j.inscrits * (1 - clamp(forme, 0, 1)) ** 1.15)), gain = cloreJogging(p, place), s = assurerSupporters(p), q = place / Math.max(1, j.inscrits); s.humeur = clamp(s.humeur + (q < 0.15 ? 3 : 1.5)); for (const id of p.squads[p.clubId] ?? []) { const x = p.players[id]; if (x) x.morale = clamp(x.morale + (q < 0.5 ? 2 : 1)); }
  return { ok: true, place, texte: place === 1 ? `Premier ! On vérifie deux fois le chronomètre. ${euros(gain)} pour le club.` : q < 0.5 ? `${place}e sur ${j.inscrits}. Vos joueurs vous regardent autrement. ${euros(gain)} pour le club.` : `${place}e sur ${j.inscrits}, juste devant la voiture-balai. On vous applaudit quand même. ${euros(gain)} pour le club.` };
}

export const rendezVousVeillee = (p: Partie): string | null => { const v = veilleeDuJour(p); return v ? `${VEILLEES[v.jeu].nom}, c’est ce soir.` : joggingDuJour(p) ? 'C’est le jour du jogging.' : p.veillees?.location && p.date === addDays(p.veillees.location.le, 1) ? 'La salle louée hier attend son état des lieux.' : null; };
export function veilleesJour(p: Partie): void {
  const v = p.veillees; if (v?.prevue && p.date > v.prevue.date) { const n = VEILLEES[v.prevue.jeu].nom, g = cloreVeillee(p); p.nouvelles.push({ date: p.date, type: 'club', texte: `${n} : ${euros(g)} pour le club.` }); }
  const j = v?.jogging; if (j) { if (p.date > j.date) cloreJogging(p); else j.inscrits = Math.round(coureursAttendus(p, j.km) * Math.min(1, Math.max(0.05, 1 - daysBetween(p.date, j.date) / 42))); } locationJour(p);
}
