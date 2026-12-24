/**
 * Staff du club : entraîneur principal, adjoint, entraîneur des gardiens, kiné. Bénévole ou défrayé chaque mois.
 * L'entraîneur fait le match (tactique, gestion du groupe), l'adjoint et l'entraîneur des gardiens font progresser,
 * le kiné soigne plus vite et prévient les blessures.
 */
import { facteurMaterielEntrainement } from './materiel.ts';
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { poidsArgent } from './mesure.ts';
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
  /** Fin de l'engagement (un 30 juin). */
  fin?: string;
  /** Entraîneur-joueur : il fait l'équipe et la joue. */
  joueur?: string;
  /** Retenu contre son gré : il fait le minimum. */
  boude?: boolean;
  /** Dernière discussion de prolongation refusée. */
  refus?: string;
}

export interface CandidatStaff extends Membre { exigence: number }

export interface Encadrement {
  membres: Membre[];
  candidats: CandidatStaff[];
  derniereRecherche?: string;
  /** Dernière recherche par poste. */
  recherches?: Partial<Record<Poste, string>>;
  nextId: number;
  /** Depuis quand le club n'a plus d'entraîneur principal (intérim). */
  vacance?: string;
}

/** Défraiement mensuel d'un entraîneur principal de compétence moyenne, par niveau (1 = Pro League … 9 = P4). */
export const MENSUEL_T1: Record<number, number> = { 9: 150, 8: 200, 7: 300, 6: 450, 5: 1_200, 4: 2_000, 3: 3_000, 2: 15_000, 1: 60_000 };
/** Le même, à la mesure du club : un club français plus riche paie mieux son staff. */
export const mensuelT1 = (p: Partie): number => MENSUEL_T1[niveau(p)]! * poidsArgent(niveau(p)) ** 0.5;
const PART: Record<Poste, number> = { entraineur: 1, adjoint: 0.4, gardiens: 0.25, kine: 0.35 };

const PRENOMS = ['Alain', 'Benoît', 'Christophe', 'David', 'Frédéric', 'Grégory', 'Jean-Luc', 'Laurent', 'Olivier', 'Pascal', 'Philippe', 'Stéphane', 'Vincent', 'Yannick', 'Sébastien', 'Karim', 'Julie', 'Sophie', 'Nathalie', 'Céline'];
const NOMS = ['Vanderhaegen', 'Delforge', 'Lambert', 'Hennuy', 'Jacquet', 'Lefèvre', 'Michaux', 'Noël', 'Piérard', 'Remy', 'Stassin', 'Thiry', 'Urbain', 'Wilmet', 'Yernaux', 'Gobert'];

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

function nouveau(p: Partie, rng: Rng, e: Encadrement, poste: Poste, base: number): Membre {
  const competence = Math.round(clamp(base + rng.normal(0, 1.8), 1, 20));
  const ref = mensuelT1(p) * PART[poste];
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
  t1.mensuel = mensuelT1(p);
  e.membres.push(t1);
  if (niveau(p) <= 7) e.membres.push(nouveau(p, rng, e, 'adjoint', force - 1));
  if (niveau(p) <= 5) { e.membres.push(nouveau(p, rng, e, 'gardiens', force - 1)); e.membres.push(nouveau(p, rng, e, 'kine', force)); }
  p.encadrement = e;
  synchroniserCoach(p);
  return e;
}

/** Fin d'engagement dans `annees` saisons. */
const finDans = (p: Partie, annees: number) => `${p.pyramid.year + annees}-06-30`;

/** Date de fin de l'engagement ; les gens déjà en place quand la règle est arrivée ont encore un à trois ans. */
export function finEngagement(p: Partie, m: Membre): string {
  return (m.fin ??= finDans(p, Rng.fromSeed(`fin-staff:${p.seed}:${m.id}`).int(1, 3)));
}

/** Ce que demande la personne pour prolonger (0 : elle reste bénévole). */
export function demandeProlongation(p: Partie, m: Membre): number {
  if (m.mensuel === 0) return 0;
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const ref = mensuelT1(p) * PART[m.poste] * clamp(0.85 + (m.competence - force) * 0.12, 0.5, 2);
  return Math.round(Math.max(m.mensuel, ref) / 10) * 10;
}

/** Prolonger l'engagement d'un membre du staff, à partir de janvier de sa dernière saison. */
export function prolongerStaff(p: Partie, id: string, annees = 2): Resultat {
  const m = assurerEncadrement(p).membres.find((x) => x.id === id);
  if (!m) return { ok: false, texte: 'Cette personne n’est plus au club.' };
  if (finEngagement(p, m) > finDans(p, 1)) return { ok: false, texte: `${m.nom} est engagé jusqu’en juin ${m.fin!.slice(0, 4)}.` };
  if (m.refus?.slice(0, 7) === p.date.slice(0, 7)) return { ok: false, texte: `${m.nom} veut réfléchir : reparlez-en le mois prochain.` };
  const rng = Rng.fromSeed(`prolonge-staff:${p.seed}:${id}:${p.date.slice(0, 7)}`);
  const ecart = m.competence - p.pyramid.clubs[p.clubId]!.strength;
  if (!rng.chance(clamp(0.95 - Math.max(0, ecart - 1) * 0.15, 0.3, 0.95))) {
    m.refus = p.date;
    return { ok: false, texte: `${m.nom} veut attendre : d’autres clubs l’ont appelé.` };
  }
  m.mensuel = demandeProlongation(p, m);
  m.fin = finDans(p, 1 + clamp(Math.round(annees), 1, 3));
  delete m.refus;
  return { ok: true, texte: `${m.nom} prolonge jusqu’en juin ${m.fin.slice(0, 4)}${m.mensuel ? ` (${m.mensuel.toLocaleString('fr-BE')} € par mois)` : ', toujours bénévole'}.` };
}

/** Ceux dont l'engagement finit en juin, à partir de janvier. */
export function finsDeContratStaff(p: Partie): Membre[] {
  if (p.date < `${p.pyramid.year + 1}-01-01`) return [];
  return (p.encadrement?.membres ?? []).filter((m) => finEngagement(p, m) <= finDans(p, 1));
}

/**
 * L'été du staff : une année de plus dans les jambes, les engagements non prolongés qui s'arrêtent, et les meilleurs
 * qu'un club plus huppé vient chercher (il paie trois mois si la personne était encore engagée).
 */
export function staffFinSaison(p: Partie, issue: 'montée' | 'descente' | 'maintien'): void {
  const e = assurerEncadrement(p);
  const rng = Rng.fromSeed(`ete-staff:${p.seed}:${p.pyramid.year}`);
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const fini = `${p.pyramid.year}-06-30`;
  const news = (texte: string) => p.nouvelles.push({ date: p.date, type: 'club', texte });
  const restent: Membre[] = [];
  for (const m of e.membres) {
    const role = NOMS_POSTES[m.poste].toLowerCase();
    const avant = m.competence;
    m.competence = clamp(avant + (rng.chance(issue === 'montée' ? 0.6 : 0.3) ? 1 : rng.chance(0.08) ? -1 : 0), 1, 20);
    if (m.mensuel === 0 && m.fin && m.fin <= fini) m.fin = `${p.pyramid.year + 1}-06-30`; // un bénévole reste tant que ça lui plaît
    if ((m.fin ??= `${p.pyramid.year + rng.int(1, 2)}-06-30`) <= fini) { news(`${m.nom}, ${role}, quitte le club : son engagement est arrivé à son terme.`); continue; }
    const convoite = clamp((m.competence - force - 1) * 0.12 + (issue === 'montée' ? 0.08 : 0), 0, 0.45);
    if (niveau(p) > 1 && rng.chance(convoite)) {
      const ind = m.mensuel * 3;
      if (ind > 0) mouvement(p, 'staff', ind);
      news(`${m.nom}, ${role}, part dans un club plus huppé${ind > 0 ? `, qui verse ${ind.toLocaleString('fr-BE')} € pour le libérer` : ''}.`);
      continue;
    }
    if (m.competence > avant) news(`${m.nom}, ${role}, a progressé cette saison.`);
    restent.push(m);
  }
  e.membres = restent;
  synchroniserCoach(p);
}

/** Nombre de jours d'intérim avant que le comité ne choisisse lui-même. */
export const JOURS_INTERIM = 28;

/** Sans entraîneur principal : l'intérim commence, puis le comité tranche si le président n'a trouvé personne. */
function interimJour(p: Partie, e: Encadrement): void {
  if (e.membres.some((m) => m.poste === 'entraineur')) { delete e.vacance; return; }
  if (!e.vacance) {
    e.vacance = p.date;
    const a = e.membres.find((m) => m.poste === 'adjoint');
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${a ? `${a.nom}, l’adjoint, assure` : 'Un ancien joueur assure'} l’intérim. Sans nouvel entraîneur dans quatre semaines, le comité choisira.` });
    synchroniserCoach(p);
    return;
  }
  if (addDays(e.vacance, JOURS_INTERIM) > p.date) return;
  if (!e.candidats.some((c) => c.poste === 'entraineur')) chercherStaff(p, 'entraineur');
  // Le comité ne cherche pas la perle rare : quelqu'un de correct, au prix habituel.
  const budget = mensuelT1(p) * 1.2;
  const liste = e.candidats.filter((c) => c.poste === 'entraineur').sort((a, b) => a.exigence - b.exigence);
  const c = liste.filter((x) => x.exigence <= budget).sort((a, b) => b.competence - a.competence)[0] ?? liste[0];
  if (!c) return;
  installer(p, e, c, c.exigence, 2);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le comité a tranché : ${c.nom} devient entraîneur principal.` });
}

export function membre(p: Partie, poste: Poste): Membre | undefined {
  return assurerEncadrement(p).membres.find((m) => m.poste === poste);
}

/** Le profil d'entraîneur du moteur de match suit l'entraîneur principal. */
export function synchroniserCoach(p: Partie): void {
  const t1 = p.encadrement?.membres.find((m) => m.poste === 'entraineur');
  const c = p.coaches[p.clubId];
  if (!c) return;
  if (!t1) {
    // Sans entraîneur, l'adjoint ou un ancien fait l'équipe : moins bien, mais pas de moins en moins bien.
    const a = membre(p, 'adjoint');
    c.tactics = clamp(Math.round(a ? a.competence - 2 : p.pyramid.clubs[p.clubId]!.strength - 3), 1, 20);
    c.manManagement = c.tactics;
    return;
  }
  c.tactics = Math.max(1, t1.competence - (t1.boude ? 1 : 0));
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
  interimJour(p, e);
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
  if (r[poste] && addDays(r[poste]!, 7) > p.date) return { ok: false, texte: e.candidats.some((c) => c.poste === poste) ? 'Les candidats de la semaine pour ce poste sont déjà là.' : 'Vous avez déjà cherché à ce poste cette semaine : d’autres noms la semaine prochaine.' };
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

/** Mettre un candidat en poste. */
function installer(p: Partie, e: Encadrement, c: CandidatStaff, mensuel: number, annees: number): void {
  e.membres = e.membres.filter((m) => m.poste !== c.poste);
  const { exigence: _, ...m } = c;
  // Après janvier, on s'engage pour la saison suivante aussi.
  e.membres.push({ ...m, mensuel, depuis: p.date, fin: finDans(p, annees + (p.date >= `${p.pyramid.year + 1}-01-01` ? 1 : 0)) });
  e.candidats = e.candidats.filter((x) => x.poste !== c.poste);
  delete e.recherches?.[c.poste];
  if (c.poste === 'entraineur') delete e.vacance;
  synchroniserCoach(p);
  if (c.poste !== 'entraineur') return;
  for (const pid of p.squads[p.clubId] ?? []) { const j = p.players[pid]; if (j) j.morale = clamp(j.morale + 3, 0, 100); }
  if (p.terrain) p.terrain.cohesion = Math.max(20, p.terrain.cohesion - 10);
}

/** Engager un candidat (remplace la personne en place, qui part avec un mois de défraiement). */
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
  const ancien = e.membres.find((m) => m.poste === c.poste);
  if (!peutPayer(p, mensuel + (ancien?.mensuel ?? 0))) return { ok: false, texte: 'La caisse ne permet pas de payer le premier mois.' };
  if (ancien?.mensuel) mouvement(p, 'staff', -ancien.mensuel);
  installer(p, e, c, mensuel, 2);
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
  return { ok: true, texte: `Vous vous séparez de ${m.nom}.${m.poste === 'entraineur' ? ' L’intérim commence : sans nouvel entraîneur dans quatre semaines, le comité choisira.' : ''}` };
}
