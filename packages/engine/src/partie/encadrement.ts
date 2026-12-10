/**
 * Staff du club : entraîneur principal, adjoint, entraîneur des gardiens, kiné. Bénévole ou défrayé chaque mois.
 * L'entraîneur fait le match (tactique, gestion du groupe), l'adjoint et l'entraîneur des gardiens font progresser,
 * le kiné soigne plus vite et prévient les blessures.
 */
import { facteurMaterielEntrainement } from './materiel.ts';
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type Poste = 'entraineur' | 'adjoint' | 'gardiens' | 'kine';
export const POSTES_STAFF: Poste[] = ['entraineur', 'adjoint', 'gardiens', 'kine'];
export const NOMS_POSTES: Record<Poste, string> = {
  entraineur: 'Entraîneur principal', adjoint: 'Entraîneur adjoint', gardiens: 'Entraîneur des gardiens', kine: 'Kiné',
};

export interface Membre {
  id: string;
  nom: string;
  poste: Poste;
  /** Compétence de 1 à 20. */
  competence: number;
  /** Tendance offensive (entraîneur). */
  style: number;
  /** Défraiement mensuel (0 : bénévole). */
  mensuel: number;
  depuis: string;
}

export interface CandidatStaff extends Membre { exigence: number }

export interface Encadrement {
  membres: Membre[];
  candidats: CandidatStaff[];
  derniereRecherche?: string;
  /** Dernière recherche par poste. */
  recherches?: Partial<Record<Poste, string>>;
  nextId: number;
}

/** Défraiement mensuel d'un entraîneur principal de compétence moyenne, par niveau (1 = Pro League … 9 = P4). */
export const MENSUEL_T1: Record<number, number> = { 9: 150, 8: 200, 7: 300, 6: 450, 5: 1_200, 4: 2_000, 3: 3_000, 2: 15_000, 1: 60_000 };
const PART: Record<Poste, number> = { entraineur: 1, adjoint: 0.4, gardiens: 0.25, kine: 0.35 };

const PRENOMS = ['Alain', 'Benoît', 'Christophe', 'David', 'Frédéric', 'Grégory', 'Jean-Luc', 'Laurent', 'Olivier', 'Pascal', 'Philippe', 'Stéphane', 'Vincent', 'Yannick', 'Sébastien', 'Karim', 'Julie', 'Sophie', 'Nathalie', 'Céline'];
const NOMS = ['Vanderhaegen', 'Delforge', 'Lambert', 'Hennuy', 'Jacquet', 'Lefèvre', 'Michaux', 'Noël', 'Piérard', 'Remy', 'Stassin', 'Thiry', 'Urbain', 'Wilmet', 'Yernaux', 'Gobert'];

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

function nouveau(p: Partie, rng: Rng, e: Encadrement, poste: Poste, base: number): Membre {
  const competence = Math.round(clamp(base + rng.normal(0, 1.8), 1, 20));
  const ref = MENSUEL_T1[niveau(p)]! * PART[poste];
  const mensuel = Math.round((ref * (0.7 + (competence - base) * 0.12 + rng.next() * 0.3)) / 10) * 10;
  return {
    id: `st${e.nextId++}`, nom: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, poste, competence, style: Math.round((rng.next() * 1.2 - 0.6) * 100) / 100,
    mensuel: Math.max(0, mensuel), depuis: p.date,
  };
}

export function assurerEncadrement(p: Partie): Encadrement {
  if (p.encadrement) return p.encadrement;
  const rng = Rng.fromSeed(`staff:${p.seed}:${p.clubId}`);
  const e: Encadrement = { membres: [], candidats: [], nextId: 1 };
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const coach = p.coaches[p.clubId];
  const t1 = nouveau(p, rng, e, 'entraineur', force);
  if (coach) { t1.competence = Math.round(coach.tactics); t1.style = coach.attackingBias; }
  t1.mensuel = MENSUEL_T1[niveau(p)]!;
  e.membres.push(t1);
  if (niveau(p) <= 7) e.membres.push(nouveau(p, rng, e, 'adjoint', force - 1));
  if (niveau(p) <= 5) { e.membres.push(nouveau(p, rng, e, 'gardiens', force - 1)); e.membres.push(nouveau(p, rng, e, 'kine', force)); }
  p.encadrement = e;
  synchroniserCoach(p);
  return e;
}

export function membre(p: Partie, poste: Poste): Membre | undefined {
  return assurerEncadrement(p).membres.find((m) => m.poste === poste);
}

/** Le profil d'entraîneur du moteur de match suit l'entraîneur principal. */
export function synchroniserCoach(p: Partie): void {
  const t1 = p.encadrement?.membres.find((m) => m.poste === 'entraineur');
  const c = p.coaches[p.clubId];
  if (!c) return;
  if (!t1) { c.tactics = Math.max(1, c.tactics - 3); return; }
  c.tactics = t1.competence;
  c.attackingBias = t1.style;
  c.manManagement = clamp(Math.round(t1.competence + (membre(p, 'adjoint') ? 1 : -1)), 1, 20);
}

/** Bonus de progression à l'entraînement (adjoint, gardiens). */
export function bonusEntrainement(p: Partie, gardien: boolean): number {
  const a = membre(p, 'adjoint');
  const g = membre(p, 'gardiens');
  const force = p.pyramid.clubs[p.clubId]!.strength;
  let b = 1 + (a ? 0.15 + (a.competence - force) * 0.03 : 0);
  if (gardien) b *= g ? 1.3 + (g.competence - force) * 0.04 : 0.8;
  return Math.max(0.5, b) * facteurMaterielEntrainement(p);
}

/** Effet du kiné : chance de gagner un jour de soins, réduction du risque de blessure. */
export function effetKine(p: Partie): { soins: number; prevention: number } {
  const k = membre(p, 'kine');
  if (!k) return { soins: 0, prevention: 1 };
  return { soins: clamp(0.2 + k.competence / 40, 0, 0.7), prevention: clamp(1 - k.competence / 50, 0.5, 1) };
}

/** Le 1er de chaque mois : défraiements du staff. */
export function encadrementJour(p: Partie): void {
  const e = assurerEncadrement(p);
  if (p.date.slice(8) === '01') {
    const total = e.membres.reduce((a, m) => a + m.mensuel, 0);
    if (total > 0) mouvement(p, 'staff', -total);
  }
  // Soins du kiné.
  const { soins } = effetKine(p);
  if (soins > 0) {
    const rng = Rng.fromSeed(`kine:${p.seed}:${p.date}`);
    for (const id of p.squads[p.clubId] ?? []) {
      const j = p.players[id];
      if (j && j.injuryDays > 1 && rng.chance(soins)) j.injuryDays--;
    }
  }
}

/** Chercher quelqu'un pour un poste : trois candidats (plusieurs postes en parallèle). */
export function chercherStaff(p: Partie, poste: Poste): Resultat {
  const e = assurerEncadrement(p);
  // Plusieurs postes peuvent être cherchés en même temps ; on ne rappelle pas les mêmes gens pour le même poste la même semaine.
  const r = (e.recherches ??= {});
  if (r[poste] && addDays(r[poste]!, 7) > p.date && e.candidats.some((c) => c.poste === poste)) return { ok: false, texte: 'Les candidats de la semaine pour ce poste sont déjà là.' };
  r[poste] = p.date;
  const rng = Rng.fromSeed(`recherche-staff:${p.seed}:${p.date}:${poste}`);
  const force = p.pyramid.clubs[p.clubId]!.strength;
  e.candidats = e.candidats.filter((c) => c.poste !== poste);
  for (let i = 0; i < 3; i++) {
    const m = nouveau(p, rng, e, poste, force + rng.normal(0, 1.2));
    // Les bons demandent plus ; certains acceptent d'être bénévoles.
    const benevole = niveau(p) >= 6 && rng.chance(0.25) && m.competence <= force;
    e.candidats.push({ ...m, mensuel: benevole ? 0 : m.mensuel, exigence: benevole ? 0 : m.mensuel });
  }
  return { ok: true, texte: `Trois noms pour le poste ${NOMS_POSTES[poste].toLowerCase()}.` };
}

/** Engager un candidat (remplace la personne en place, qui part). */
export function engager(p: Partie, id: string, mensuel: number): Resultat {
  const e = assurerEncadrement(p);
  const c = e.candidats.find((x) => x.id === id);
  if (!c) return { ok: false, texte: 'Ce candidat n’est plus disponible.' };
  const rng = Rng.fromSeed(`engager:${p.seed}:${id}:${mensuel}`);
  const ratio = c.exigence === 0 ? 1 : mensuel / c.exigence;
  if (ratio < 1 && !rng.chance(Math.max(0, (ratio - 0.6) / 0.4) * 0.8)) {
    e.candidats = e.candidats.filter((x) => x.id !== id);
    return { ok: false, texte: `${c.nom} refuse : ce n’est pas assez.` };
  }
  if (!peutPayer(p, mensuel)) return { ok: false, texte: 'La caisse ne permet pas de payer le premier mois.' };
  const ancien = e.membres.find((m) => m.poste === c.poste);
  e.membres = e.membres.filter((m) => m.poste !== c.poste);
  const { exigence: _, ...m } = c;
  e.membres.push({ ...m, mensuel, depuis: p.date });
  e.candidats = e.candidats.filter((x) => x.poste !== c.poste);
  synchroniserCoach(p);
  if (c.poste === 'entraineur') {
    for (const pid of p.squads[p.clubId] ?? []) { const j = p.players[pid]; if (j) j.morale = clamp(j.morale + 3, 0, 100); }
    if (p.terrain) p.terrain.cohesion = Math.max(20, p.terrain.cohesion - 10);
  }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.nom} devient ${NOMS_POSTES[c.poste].toLowerCase()}${ancien ? ` à la place de ${ancien.nom}` : ''}.` });
  return { ok: true, texte: `${c.nom} accepte (${mensuel ? `${mensuel} € par mois` : 'bénévole'}).` };
}

/** Se séparer d'un membre du staff : un mois de défraiement, et le vestiaire réagit. */
export function renvoyer(p: Partie, id: string): Resultat {
  const e = assurerEncadrement(p);
  const m = e.membres.find((x) => x.id === id);
  if (!m) return { ok: false, texte: 'Cette personne n’est plus au club.' };
  mouvement(p, 'staff', -m.mensuel);
  e.membres = e.membres.filter((x) => x.id !== id);
  synchroniserCoach(p);
  const v = assurerVie(p);
  if (m.poste === 'entraineur') {
    v.comite.confiance = clamp(v.comite.confiance - 3, 0, 100);
    for (const pid of p.squads[p.clubId] ?? []) { const j = p.players[pid]; if (j) j.morale = clamp(j.morale - 4, 0, 100); }
  }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${m.nom} n’est plus ${NOMS_POSTES[m.poste].toLowerCase()} du club.` });
  return { ok: true, texte: `Vous vous séparez de ${m.nom}.${m.poste === 'entraineur' ? ' Sans entraîneur, l’équipe joue moins bien : cherchez vite quelqu’un.' : ''}` };
}
