/**
 * École des jeunes : catégories, formateurs bénévoles, cotisations, pépites qui montent en équipe A,
 * indemnités de formation quand un jeune part. Progression annuelle des joueurs (jeunes qui grandissent, anciens qui déclinent).
 *
 * Ordres de grandeur (réglages du jeu) : cotisations des jeunes de 70 à 400 € par saison selon les clubs (presse
 * régionale, 2023) ; indemnités de formation fédérales par saison de formation : 92 € (U6-U11), 190,20 € (U12-U17),
 * 374,20 € (U18-U21).
 */
import { playerAbility } from '../world/positions.ts';
import { coachDe, noterForme } from './racines.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { generatePlayer } from '../world/generate.ts';
import { developPlayer } from '../world/progression.ts';
import type { Position } from '../world/types.ts';
import type { Partie } from './types.ts';
import { ageDe, EFFECTIF_MAX, minutesSaison, niveauMarche } from './mercato.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { arrive } from './benevoles.ts';
import { assurerStade } from './stade.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Benevole, type Resultat } from './vie.ts';

export type CategorieJeunes = 'U7' | 'U9' | 'U11' | 'U13' | 'U15' | 'U17' | 'U19';
export const CATEGORIES: CategorieJeunes[] = ['U7', 'U9', 'U11', 'U13', 'U15', 'U17', 'U19'];
const AGE_MAX: Record<CategorieJeunes, number> = { U7: 6, U9: 8, U11: 10, U13: 12, U15: 14, U17: 16, U19: 18 };

export interface Equipe { cat: CategorieJeunes; enfants: number; formateur: string | null; qualite: number }

export interface Pepite { id: string; nom: string; poste: Position; age: number; note: number; potentiel: number }

export interface Jeunes {
  /** Pépites montées en équipe première. */
  montes?: number;
  equipes: Equipe[];
  cotisation: number;
  /** Jeunes prometteurs repérés en U17-U19, à faire monter ou non. */
  pepites: Pepite[];
  derniers: Partial<Record<'portes' | 'stage', string>>;
  nextId: number;
}

/** Frais par enfant et par saison (assurance, affiliation, ballons, équipement). */
export const FRAIS_ENFANT = 110;
const COTISATION_REF = 200;

const PRENOMS = ['Lucas', 'Noah', 'Louis', 'Arthur', 'Adam', 'Mohamed', 'Jules', 'Liam', 'Victor', 'Nathan', 'Elias', 'Théo', 'Ayoub', 'Milan', 'Hugo', 'Matteo', 'Gabriel', 'Rayan', 'Sacha', 'Tom'];
const NOMS = ['Dupont', 'Lejeune', 'Collin', 'Bertrand', 'Delmotte', 'Mertens', 'Lambot', 'Goossens', 'Haddad', 'Lemaire', 'Simon', 'Petit', 'Rossi', 'Laurent', 'Hendrickx', 'Dumont'];

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

function nbEquipesDepart(level: number): number {
  return level >= 9 ? 3 : level >= 7 ? 4 : level >= 5 ? 6 : 7;
}

export function assurerJeunes(p: Partie): Jeunes {
  if (p.jeunes) return p.jeunes;
  const v = assurerVie(p);
  const rng = Rng.fromSeed(`jeunes:${p.seed}:${p.clubId}`);
  const n = nbEquipesDepart(niveau(p));
  const equipes: Equipe[] = [];
  for (let i = 0; i < n; i++) {
    const cat = CATEGORIES[i]!;
    const b: Benevole = { id: `b${v.nextId++}`, nom: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, role: 'formateur', motivation: rng.int(55, 85) };
    v.benevoles.push(b);
    equipes.push({ cat, enfants: rng.int(10, 16), formateur: b.id, qualite: rng.int(35, 60) + (niveau(p) <= 5 ? 15 : 0) });
  }
  p.jeunes = { equipes, cotisation: COTISATION_REF, pepites: [], derniers: {}, nextId: 1 };
  return p.jeunes;
}

export function totalEnfants(j: Jeunes): number {
  return j.equipes.reduce((a, e) => a + e.enfants, 0);
}

/** Inscrit de nouveaux enfants dans les équipes les moins remplies ; rend le nombre qui a trouvé une place. */
export function inscrireEnfants(p: Partie, n: number): number {
  const j = assurerJeunes(p);
  let places = 0;
  while (places < n) {
    const e = [...j.equipes].sort((a, b) => a.enfants - b.enfants)[0];
    if (!e || e.enfants >= 22) break;
    e.enfants++;
    places++;
  }
  return places;
}

/** L'équipe a-t-elle un formateur encore au club et motivé ? */
export function formateurActif(p: Partie, e: Equipe): boolean {
  if (coachDe(p, e.cat)) return true; // un joueur de la première s'en occupe
  const b = e.formateur ? assurerVie(p).benevoles.find((x) => x.id === e.formateur) : undefined;
  return !!b && b.role === 'formateur' && b.motivation >= 25;
}

/** Formateurs libres (bénévoles au poste « formateur » sans équipe). */
export function formateursLibres(p: Partie): Benevole[] {
  const j = assurerJeunes(p);
  const pris = new Set(j.equipes.map((e) => e.formateur));
  return assurerVie(p).benevoles.filter((b) => b.role === 'formateur' && !pris.has(b.id));
}

/** Chaque lundi : arrivées et départs d'enfants, qualité de l'encadrement. */
export function jeunesJour(p: Partie): void {
  if (weekday(p.date) !== 1) return;
  const j = assurerJeunes(p);
  const rng = Rng.fromSeed(`jeunes-semaine:${p.seed}:${p.date}`);
  const terrain = assurerStade(p).installations.terrain.niveau;
  const mois = Number(p.date.slice(5, 7));
  for (const e of j.equipes) {
    const encadre = formateurActif(p, e);
    // Inscriptions surtout en été et en septembre ; prix, terrain et encadrement comptent.
    const attrait = (encadre ? 1 : 0.3) * (1 + 0.15 * terrain) * Math.pow(COTISATION_REF / Math.max(50, j.cotisation), 0.8);
    const saison = mois >= 7 && mois <= 9 ? 0.5 : 0.08;
    if (rng.chance(Math.min(0.9, saison * attrait)) && e.enfants < 22) e.enfants++;
    if (rng.chance(encadre ? 0.04 : 0.25) && e.enfants > 0) e.enfants--;
    e.qualite = clamp(e.qualite + (encadre ? 0.15 + terrain * 0.08 : -0.6));
  }
  parentSeDevoue(p, j, mois);
}

/**
 * Dans un petit club, quand une équipe reste sans personne au bord du terrain, un parent finit par s'y mettre. Il a de
 * la bonne volonté, moins de métier ; il faut assez d'enfants pour que l'un des parents se lance.
 */
function parentSeDevoue(p: Partie, j: Jeunes, mois: number): void {
  if (niveau(p) < 5 || formateursLibres(p).some((b) => b.motivation >= 25)) return;
  const e = j.equipes.find((x) => x.enfants >= 5 && !formateurActif(p, x));
  if (!e) return;
  const rng = Rng.fromSeed(`parent-formateur:${p.seed}:${p.date}`);
  if (!rng.chance((mois === 8 || mois === 9 ? 0.3 : 0.12) * Math.min(1.5, e.enfants / 10))) return;
  const b = arrive(p, rng, `parent d’un ${e.cat}`, 'parent', 'formateur');
  b.savoir = rng.int(1, 2);
  e.formateur = b.id;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${b.nom} a un enfant chez les ${e.cat}. L’équipe n’avait plus personne au bord du terrain : ${estPrenomFeminin(b.nom) ? 'elle' : 'il'} la prend en main.` });
}

/** Ouvrir une catégorie (il faut un formateur libre). */
export function ouvrirCategorie(p: Partie, cat: CategorieJeunes): Resultat {
  const j = assurerJeunes(p);
  if (j.equipes.some((e) => e.cat === cat)) return { ok: false, texte: `Le club a déjà des ${cat}.` };
  const f = formateursLibres(p)[0];
  if (!f) return { ok: false, texte: 'Il faut un formateur libre : lancez un appel aux bénévoles (poste formateur).' };
  if (!peutPayer(p, 400)) return { ok: false, texte: 'Il faut 400 € pour l’équipement de départ.' };
  mouvement(p, 'jeunes', -400);
  j.equipes.push({ cat, enfants: 7, formateur: f.id, qualite: 40 });
  j.equipes.sort((a, b) => CATEGORIES.indexOf(a.cat) - CATEGORIES.indexOf(b.cat));
  return { ok: true, texte: `Une équipe de ${cat} est créée, encadrée par ${f.nom}.` };
}

/** Confier une équipe à un formateur. */
export function changerFormateur(p: Partie, cat: CategorieJeunes, benevoleId: string | null): void {
  const e = assurerJeunes(p).equipes.find((x) => x.cat === cat);
  if (e) e.formateur = benevoleId;
}

export function reglerCotisationJeunes(p: Partie, valeur: number): void {
  assurerJeunes(p).cotisation = Math.max(0, Math.min(450, Math.round(valeur / 5) * 5));
}

/** Journée portes ouvertes (une fois par trimestre) : de nouveaux enfants s'inscrivent. */
export function portesOuvertes(p: Partie): Resultat {
  const j = assurerJeunes(p);
  const d = j.derniers.portes;
  if (d && addDays(d, 90) > p.date) return { ok: false, texte: 'La dernière journée portes ouvertes date de moins de trois mois.' };
  const v = assurerVie(p);
  if (v.benevoles.filter((b) => b.motivation >= 40).length < 4) return { ok: false, texte: 'Il faut au moins quatre bénévoles motivés.' };
  if (!peutPayer(p, 150)) return { ok: false, texte: 'Il faut 150 € (affiches, goûter).' };
  j.derniers.portes = p.date;
  mouvement(p, 'jeunes', -150);
  const rng = Rng.fromSeed(`portes:${p.seed}:${p.date}`);
  let n = 0;
  for (const e of j.equipes) {
    if (!formateurActif(p, e) || e.enfants >= 22) continue;
    const k = rng.int(0, CATEGORIES.indexOf(e.cat) <= 2 ? 3 : 1);
    e.enfants += k;
    n += k;
  }
  for (const b of v.benevoles) b.motivation = clamp(b.motivation - 3);
  return { ok: true, texte: n ? `${n} enfants s’inscrivent après la journée portes ouvertes.` : 'Peu de monde cette fois. Les équipes sans formateur n’attirent personne.' };
}

/** Stage de jeunes pendant les vacances (une fois par mois de juillet ou d'août, ou pendant les congés). */
export function organiserStage(p: Partie): Resultat {
  const j = assurerJeunes(p);
  const d = j.derniers.stage;
  if (d && addDays(d, 60) > p.date) return { ok: false, texte: 'Le dernier stage date de moins de deux mois.' };
  const mois = Number(p.date.slice(5, 7));
  if (![7, 8, 10, 12, 2, 4].includes(mois)) return { ok: false, texte: 'Les stages se font pendant les congés scolaires.' };
  const formateurs = j.equipes.filter((e) => formateurActif(p, e)).length;
  if (formateurs < 2) return { ok: false, texte: 'Il faut au moins deux formateurs motivés.' };
  j.derniers.stage = p.date;
  const rng = Rng.fromSeed(`stage:${p.seed}:${p.date}`);
  const inscrits = Math.min(60, Math.round(totalEnfants(j) * (0.3 + rng.next() * 0.2) + formateurs * 3));
  const recette = inscrits * 90;
  const frais = inscrits * 35 + formateurs * 120;
  mouvement(p, 'jeunes', recette - frais);
  for (const e of j.equipes) e.qualite = clamp(e.qualite + 2);
  return { ok: true, texte: `Stage réussi : ${inscrits} enfants, ${recette - frais} € de bénéfice.` };
}

/** Faire monter une pépite dans le noyau A. */
export function faireMonter(p: Partie, pepiteId: string): Resultat {
  const j = assurerJeunes(p);
  const pe = j.pepites.find((x) => x.id === pepiteId);
  if (!pe) return { ok: false, texte: 'Ce jeune n’est plus disponible.' };
  if ((p.squads[p.clubId]?.length ?? 0) >= EFFECTIF_MAX) return { ok: false, texte: `L’effectif est complet (${EFFECTIF_MAX} joueurs). Libérez ou prêtez quelqu’un d’abord.` };
  const rng = Rng.fromSeed(`pepite:${p.seed}:${pe.id}`);
  const pid = `j-${p.nextPlayer++}`;
  // Le joueur qui monte vaut ce que les formateurs en disaient : on garde, parmi quelques tirages, le plus proche de sa note.
  const tirages = Array.from({ length: 8 }, () => generatePlayer(rng, pid, pe.poste, pe.note + Math.max(0, 21 - pe.age) * 0.6, p.date, p.clubId, [pe.age, pe.age]));
  const pl = tirages.reduce((a, b) => (Math.abs(playerAbility(b) - pe.note) < Math.abs(playerAbility(a) - pe.note) ? b : a));
  const [prenom, ...nom] = pe.nom.split(' ');
  pl.firstName = prenom!;
  pl.lastName = nom.join(' ');
  pl.potential = Math.max(playerAbility(pl), pe.potentiel);
  p.players[pid] = pl;
  (p.squads[p.clubId] ??= []).push(pid);
  noterForme(p, pid);
  j.pepites = j.pepites.filter((x) => x.id !== pepiteId);
  j.montes = (j.montes ?? 0) + 1;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${pe.nom}, formé au club, monte dans le noyau A.` });
  return { ok: true, texte: `${pe.nom} (${pe.age} ans) rejoint l’équipe première.` };
}

/** Chaque équipe réunit deux années d'âge : l'été, la moitié des enfants passe dans la catégorie du dessus. */
function grandir(p: Partie, j: Jeunes): void {
  const rng = Rng.fromSeed(`grandir:${p.seed}:${p.pyramid.year}`);
  const montent = new Map(j.equipes.map((e) => [e.cat, { n: Math.round(e.enfants / 2), qualite: e.qualite }]));
  for (const cat of [...CATEGORIES].reverse()) {
    const m = montent.get(cat);
    if (!m) continue;
    const e = j.equipes.find((x) => x.cat === cat)!;
    e.enfants -= m.n;
    const suivante = CATEGORIES[CATEGORIES.indexOf(cat) + 1];
    if (!suivante) continue; // les plus grands passent chez les seniors ou arrêtent
    let s = j.equipes.find((x) => x.cat === suivante);
    if (s) {
      const total = s.enfants + m.n;
      s.qualite = total ? (s.qualite * s.enfants + m.qualite * m.n) / total : s.qualite;
      s.enfants = Math.min(22, total);
    } else if (m.n >= 5) {
      const f = formateursLibres(p)[0];
      s = { cat: suivante, enfants: m.n, formateur: f?.id ?? null, qualite: m.qualite };
      j.equipes.push(s);
      mouvement(p, 'jeunes', -400);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Les enfants ont grandi : le club aligne une équipe de ${suivante}. ${f ? `${f.nom} l’encadre.` : 'Il lui faut un formateur, sinon les enfants iront voir ailleurs.'}` });
    }
  }
  // Les nouveaux petits de la rentrée, dans la première catégorie du club.
  j.equipes.sort((a, b) => CATEGORIES.indexOf(a.cat) - CATEGORIES.indexOf(b.cat));
  const petits = j.equipes[0];
  if (petits) petits.enfants = Math.min(22, petits.enfants + rng.int(4, 8) + (formateurActif(p, petits) ? 2 : 0));
}

/** Début de saison : cotisations des jeunes, frais, pépites issues des U17-U19, progression des joueurs. */
export function jeunesNouvelleSaison(p: Partie, premiere: boolean): void {
  const j = assurerJeunes(p);
  const enfants = totalEnfants(j);
  mouvement(p, 'cotisations', enfants * j.cotisation);
  // Frais par enfant et par équipe (arbitrage des jeunes, tournois, matériel d'entraînement).
  mouvement(p, 'jeunes', -enfants * FRAIS_ENFANT - j.equipes.length * 600);
  if (premiere) return;
  const rng = Rng.fromSeed(`pepites:${p.seed}:${p.pyramid.year}`);
  const force = niveauMarche(p);
  // Les jeunes non retenus l'an dernier partent ; d'autres arrivent.
  const partis = j.pepites.length;
  j.pepites = [];
  if (partis > 0) {
    const ind = Math.round(partis * (6 * 92 + 6 * 190.2 + 374.2) * 0.5);
    mouvement(p, 'jeunes', ind);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${partis} jeune${partis > 1 ? 's' : ''} non retenu${partis > 1 ? 's' : ''} quitte${partis > 1 ? 'nt' : ''} le club : ${ind} € d’indemnités de formation.` });
  }
  for (const e of j.equipes) {
    if (e.cat !== 'U17' && e.cat !== 'U19') continue;
    const n = rng.chance(e.qualite / 120) ? (rng.chance(0.3) ? 2 : 1) : 0;
    for (let i = 0; i < n; i++) {
      const pot = Math.min(20, force + 1 + (e.qualite - 50) / 15 + rng.normal(0, 1.5));
      j.pepites.push({
        id: `pe${j.nextId++}`, nom: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, poste: rng.pick(['GK', 'CB', 'FB', 'CM', 'W', 'ST'] as Position[]),
        age: AGE_MAX[e.cat] + 1, note: Math.max(3, force - 2 + rng.normal(0, 1)), potentiel: Math.round(pot * 10) / 10,
      });
    }
  }
  grandir(p, j);
  if (j.pepites.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `L’école des jeunes propose ${j.pepites.length} jeune${j.pepites.length > 1 ? 's' : ''} pour le noyau A.` });
}

/** Fin de saison : les joueurs grandissent ou vieillissent (tous les effectifs suivis en détail). */
export function progressionFinSaison(p: Partie): void {
  const rng = Rng.fromSeed(`progression:${p.seed}:${p.pyramid.year}`);
  const minutes = minutesSaison(p);
  const total = Math.max(1, p.matchs.length * 90);
  for (const [club, ids] of Object.entries(p.squads)) {
    for (const id of ids) {
      const pl = p.players[id];
      if (!pl) continue;
      const part = club === p.clubId ? Math.min(1, ((minutes[id] ?? 0) + (p.reserve?.minutes[id] ?? 0) * 0.5) / total) : 0.5;
      developPlayer(rng, pl, ageDe(pl, p.date), part);
    }
  }
}
