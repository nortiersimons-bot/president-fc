/**
 * Les autres équipes du club : dames, vétérans, walking football, foot adapté, futsal, e-sport.
 * Chacune coûte (affiliation, arbitrage, déplacements, salle ou matériel) et rapporte (cotisations, buvette,
 * image auprès de la commune, abonnés). Celles qui jouent sur l'herbe usent le terrain.
 * Les délais sont propres à chaque section (on peut recruter pour les dames et pour les vétérans la même semaine).
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { assurerCourrier } from './courrier.ts';
import type { Partie } from './types.ts';
import { enMilliers, enPro } from './grandclub.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type TypeSection = 'dames' | 'veterans' | 'walking' | 'adapte' | 'futsal' | 'esport';

export interface FicheSection {
  nom: string;
  texte: string;
  /** Coût de création (affiliation, équipements). */
  creation: number;
  /** Frais par mois de compétition (arbitrage, déplacements, salle…). */
  parMois: number;
  cotisation: number;
  /** Effectif visé. */
  effectif: number;
  /** Joue sur le terrain du club (usure). */
  herbe: boolean;
  /** Recette buvette par mois (troisième mi-temps). */
  buvette: number;
  /** Subside possible par saison. */
  subside: number;
  /** Divisions de la section (du plus bas au plus haut). */
  divisions: string[];
  /** Condition pour créer la section. */
  condition?: (p: Partie) => string | null;
}

export const SECTIONS: Record<TypeSection, FicheSection> = {
  dames: {
    nom: 'Équipe dames', texte: 'Le foot féminin grandit vite : une équipe dames attire de nouvelles familles et plaît à la commune.',
    creation: 1_200, parMois: 260, cotisation: 160, effectif: 18, herbe: true, buvette: 90, subside: 1_500,
    divisions: ['Provinciale dames', 'Division 3 dames', 'Division 2 dames', 'Division 1 dames'],
    condition: (p) => (p.stade?.installations.vestiaires.niveau ?? 1) < 1 ? 'Il faut des vestiaires séparés (niveau 1).' : null,
  },
  veterans: {
    nom: 'Vétérans (+35 ans)', texte: 'Les anciens rechaussent les crampons le samedi matin. Ils restent boire un verre et donnent un coup de main.',
    creation: 500, parMois: 120, cotisation: 140, effectif: 20, herbe: true, buvette: 160, subside: 0,
    divisions: ['Vétérans, série régionale', 'Vétérans, série provinciale'],
  },
  walking: {
    nom: 'Walking football (+50 ans)', texte: 'Du foot en marchant, sans contact : pour les plus anciens, les reprises après blessure, le lien social.',
    creation: 250, parMois: 40, cotisation: 60, effectif: 12, herbe: true, buvette: 70, subside: 400,
    divisions: ['Rencontres amicales', 'Tournois provinciaux'],
  },
  adapte: {
    nom: 'Foot adapté', texte: 'Une équipe pour des joueurs en situation de handicap, encadrée par un formateur formé.',
    creation: 600, parMois: 90, cotisation: 50, effectif: 12, herbe: true, buvette: 40, subside: 2_000,
    divisions: ['Championnat foot adapté, régional', 'Championnat foot adapté, national'],
  },
  futsal: {
    nom: 'Futsal', texte: 'Une équipe en salle l’hiver : la salle se loue à l’heure, mais le terrain est épargné.',
    creation: 700, parMois: 320, cotisation: 130, effectif: 12, herbe: false, buvette: 30, subside: 0,
    divisions: ['Futsal provinciale 2', 'Futsal provinciale 1', 'Futsal nationale 3', 'Futsal nationale 2'],
  },
  esport: {
    nom: 'Équipe e-sport', texte: 'Trois joueurs sur console sous les couleurs du club : les jeunes suivent, les abonnés aussi.',
    creation: 1_000, parMois: 25, cotisation: 30, effectif: 4, herbe: false, buvette: 0, subside: 0,
    divisions: ['Tournois en ligne', 'Ligue amateur', 'Ligue nationale amateur'],
  },
};

/** Une équipe féminine de grand club joue au plus haut niveau, avec un vrai budget. */
export function ficheSection(p: Partie, type: TypeSection): FicheSection {
  const f = SECTIONS[type];
  if (!enPro(p)) return f;
  if (type === 'dames') return { ...f, nom: 'Équipe féminine', texte: 'Une équipe professionnelle ou presque, un public nouveau, une image forte. La ville et les partenaires suivent.', creation: enMilliers(p, 250), parMois: enMilliers(p, 35), cotisation: 0, buvette: 0, subside: 0 };
  return { ...f, creation: enMilliers(p, 12), parMois: enMilliers(p, 2.5), cotisation: 0 };
}

export const TYPES_SECTIONS = Object.keys(SECTIONS) as TypeSection[];

export interface Section {
  type: TypeSection;
  creee: string;
  joueurs: number;
  /** Indice dans `divisions`. */
  division: number;
  /** Ambiance de 0 à 100 : basse, des joueurs arrêtent. */
  ambiance: number;
  resultats: { annee: number; rang: number; taille: number }[];
  dernierAppel?: string;
  subside?: number;
}

export interface Sections { liste: Section[] }

export function assurerSections(p: Partie): Sections {
  p.sections ??= { liste: [] };
  return p.sections;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function section(p: Partie, type: TypeSection): Section | undefined {
  return p.sections?.liste.find((s) => s.type === type);
}

/** Ce qui empêche de créer la section (ou null). */
export function empechement(p: Partie, type: TypeSection): string | null {
  if (section(p, type)) return 'Cette section existe déjà.';
  if (niveau(p) <= 2 && (type === 'veterans' || type === 'walking')) return 'Les anciens du club pro jouent ailleurs.';
  return SECTIONS[type].condition?.(p) ?? null;
}

export function creerSection(p: Partie, type: TypeSection): Resultat {
  const f = ficheSection(p, type);
  const e = empechement(p, type);
  if (e) return { ok: false, texte: e };
  if (!peutPayer(p, f.creation)) return { ok: false, texte: `Il faut ${f.creation.toLocaleString('fr-BE')} € pour l’affiliation et les équipements.` };
  mouvement(p, type === 'futsal' || type === 'esport' ? 'matériel' : 'frais fixes', -f.creation);
  const rng = Rng.fromSeed(`section:${p.seed}:${type}`);
  const s: Section = { type, creee: p.date, joueurs: Math.round(f.effectif * (0.55 + rng.next() * 0.25)), division: 0, ambiance: 65, resultats: [] };
  assurerSections(p).liste.push(s);
  mouvement(p, 'cotisations', s.joueurs * f.cotisation);
  const v = assurerVie(p);
  v.commune.relation = clamp(v.commune.relation + (type === 'adapte' || type === 'dames' ? 6 : 3));
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Nouvelle section au club : ${f.nom.toLowerCase()} (${s.joueurs} inscrits pour commencer).` });
  return { ok: true, texte: `${f.nom} créée avec ${s.joueurs} inscrits. Il en faudrait ${f.effectif} : lancez un appel.` };
}

/** Un appel (affiches, réseaux, bouche-à-oreille) : par section, une fois par mois. */
export function recruterSection(p: Partie, type: TypeSection): Resultat {
  const s = section(p, type);
  if (!s) return { ok: false, texte: 'Cette section n’existe pas.' };
  if (s.dernierAppel && addDays(s.dernierAppel, 30) > p.date) return { ok: false, texte: 'Un appel a déjà été lancé ce mois-ci pour cette section.' };
  s.dernierAppel = p.date;
  const f = SECTIONS[type];
  const rng = Rng.fromSeed(`appel-section:${p.seed}:${type}:${p.date}`);
  const abonnes = p.courrier?.reseau.abonnes ?? 300;
  const n = Math.max(0, Math.min(f.effectif + 6 - s.joueurs, rng.int(0, 3) + Math.floor(abonnes / 1500)));
  s.joueurs += n;
  return { ok: true, texte: n ? `${n} nouvel${n > 1 ? 'les inscriptions' : 'le inscription'} : ${s.joueurs} joueurs.` : 'Personne ne s’est présenté cette fois.' };
}

/** Le subside de la section (commune, Région, fédération) : une fois par saison. */
export function subsideSection(p: Partie, type: TypeSection): Resultat {
  const s = section(p, type);
  const f = SECTIONS[type];
  if (!s || !f.subside) return { ok: false, texte: 'Pas de subside pour cette section.' };
  if (s.subside === p.pyramid.year) return { ok: false, texte: 'Le dossier de cette saison est déjà rentré.' };
  s.subside = p.pyramid.year;
  const rng = Rng.fromSeed(`subside-section:${p.seed}:${type}:${p.pyramid.year}`);
  const v = assurerVie(p);
  if (!rng.chance(0.45 + v.commune.relation / 200)) return { ok: false, texte: 'Dossier refusé cette année : le budget est épuisé.' };
  const m = Math.round(f.subside * (0.6 + rng.next() * 0.5) / 50) * 50;
  mouvement(p, 'subsides', m);
  return { ok: true, texte: `Subside accordé : ${m.toLocaleString('fr-BE')} €.` };
}

export function fermerSection(p: Partie, type: TypeSection): Resultat {
  const ss = assurerSections(p);
  if (!section(p, type)) return { ok: false, texte: 'Cette section n’existe pas.' };
  ss.liste = ss.liste.filter((s) => s.type !== type);
  const v = assurerVie(p);
  v.commune.relation = clamp(v.commune.relation - 4);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La section ${SECTIONS[type].nom.toLowerCase()} s’arrête.` });
  return { ok: true, texte: `${SECTIONS[type].nom} : section fermée.` };
}

/** Le 1er de chaque mois de compétition (septembre à mai) : frais, buvette, usure du terrain, ambiance. */
export function sectionsJour(p: Partie): void {
  const ss = p.sections;
  if (!ss?.liste.length || p.date.slice(8) !== '01') return;
  const mois = Number(p.date.slice(5, 7));
  if (mois >= 6 && mois <= 8) return;
  const rng = Rng.fromSeed(`sections:${p.seed}:${p.date}`);
  for (const s of ss.liste) {
    const f = ficheSection(p, s.type);
    const complet = Math.min(1, s.joueurs / f.effectif);
    mouvement(p, s.type === 'futsal' ? 'locations' : 'arbitrage', -f.parMois);
    if (f.buvette) mouvement(p, 'buvette', Math.round(f.buvette * complet));
    if (f.herbe && p.stade) p.stade.installations.terrain.etat = Math.max(0, p.stade.installations.terrain.etat - (s.type === 'walking' ? 0.3 : 1));
    if (s.type === 'esport') assurerCourrier(p).reseau.abonnes += 10 + rng.int(0, 25);
    // Trop peu de joueurs : forfaits, l'ambiance baisse ; une équipe complète tient.
    s.ambiance = clamp(s.ambiance + (complet < 0.75 ? -6 : 1) + rng.int(-2, 2));
    if (s.ambiance < 35 && s.joueurs > 0 && rng.chance(0.4)) s.joueurs--;
    if (s.type === 'veterans' && rng.chance(0.08)) {
      const b = assurerVie(p).benevoles[0];
      if (b) b.motivation = clamp(b.motivation + 5);
    }
    if (complet < 0.6) p.nouvelles.push({ date: p.date, type: 'club', texte: `${f.nom} : seulement ${s.joueurs} joueurs, des forfaits menacent.` });
  }
}

/** Début de saison : les cotisations des sections. Fin de saison : classement, montées. */
export function sectionsFinSaison(p: Partie): void {
  const ss = p.sections;
  if (!ss?.liste.length) return;
  const rng = Rng.fromSeed(`sections-fin:${p.seed}:${p.pyramid.year}`);
  for (const s of ss.liste) {
    const f = ficheSection(p, s.type);
    const taille = s.type === 'esport' ? 16 : s.type === 'walking' ? 8 : 12;
    const force = Math.min(1, s.joueurs / f.effectif) * 0.6 + s.ambiance / 250 - s.division * 0.12;
    const rang = Math.max(1, Math.min(taille, Math.round(taille * (1 - force) + rng.normal(0, 2.2))));
    s.resultats.push({ annee: p.pyramid.year, rang, taille });
    let note = `${f.nom} : ${rang === 1 ? 'champions' : `${rang}e sur ${taille}`} en ${f.divisions[s.division]!.toLowerCase()}`;
    if (rang <= 2 && s.division < f.divisions.length - 1) { s.division++; note += `, montée en ${f.divisions[s.division]!.toLowerCase()}`; s.ambiance = clamp(s.ambiance + 10); }
    else if (rang >= taille - 1 && s.division > 0) { s.division--; note += ', descente'; s.ambiance = clamp(s.ambiance - 8); }
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${note}.` });
    // Des départs et des arrivées l'été ; les cotisations de la nouvelle saison.
    s.joueurs = Math.max(0, Math.min(f.effectif + 6, s.joueurs - rng.int(0, 3) + (s.ambiance > 60 ? rng.int(0, 3) : 0)));
    mouvement(p, 'cotisations', s.joueurs * f.cotisation);
  }
}
