/**
 * Matériel du club : ballons, chasubles et plots, jeux de maillots, trousse de soins, filets de but, tondeuse et
 * traceuse. Le matériel s'use ou se perd ; quand il manque, l'entraînement, le terrain et le vestiaire en pâtissent.
 *
 * Ordres de grandeur (réglages du jeu) : un ballon de match homologué coûte 25 à 40 €, un jeu de maillots complet 500 à
 * 900 € en amateur, une tondeuse autoportée de club quelques milliers d'euros.
 */
import { Rng } from '../rng.ts';
import { weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { enMilliers, enPro } from './grandclub.ts';
import { mouvement, peutPayer, type Resultat } from './vie.ts';

export type Objet = 'ballons' | 'chasubles' | 'maillots' | 'trousse' | 'filets' | 'tondeuse' | 'traceuse';
export const OBJETS: Record<Objet, { nom: string; achat: string; cout: number; effet: string }> = {
  ballons: { nom: 'Ballons', achat: 'Acheter 10 ballons', cout: 280, effet: 'Moins de 12 ballons : séances moins efficaces. Ils se perdent chez les voisins sans filets pare-ballons.' },
  chasubles: { nom: 'Chasubles et plots', achat: 'Racheter le lot', cout: 160, effet: 'Usés, les exercices perdent en qualité.' },
  maillots: { nom: 'Jeux de maillots', achat: 'Nouveau jeu de maillots', cout: 650, effet: 'Délavés et troués, ils plombent le moral du vestiaire.' },
  trousse: { nom: 'Trousse de soins', achat: 'Réassortir la trousse', cout: 90, effet: 'Vide, les petits bobos guérissent moins vite.' },
  filets: { nom: 'Filets de but', achat: 'Remplacer les filets', cout: 180, effet: 'Troués, l’arbitre peut refuser de commencer : amende.' },
  tondeuse: { nom: 'Tondeuse', achat: 'Faire réviser la tondeuse', cout: 320, effet: 'En panne, la pelouse s’abîme bien plus vite.' },
  traceuse: { nom: 'Traceuse', achat: 'Remplacer la traceuse', cout: 450, effet: 'Sans elle, les lignes sont approximatives et le comité provincial grince.' },
};

export interface Materiel { ballons: number; etat: Record<Exclude<Objet, 'ballons'>, number> }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function assurerMateriel(p: Partie): Materiel {
  if (p.materiel) return p.materiel;
  const rng = Rng.fromSeed(`materiel:${p.seed}:${p.clubId}`);
  p.materiel = {
    ballons: rng.int(14, 22),
    etat: { chasubles: rng.int(50, 85), maillots: rng.int(45, 85), trousse: rng.int(50, 90), filets: rng.int(50, 90), tondeuse: rng.int(50, 90), traceuse: rng.int(55, 90) },
  };
  return p.materiel;
}

/** Multiplicateur de l'entraînement selon les ballons et les chasubles. */
export function facteurMaterielEntrainement(p: Partie): number {
  const m = p.materiel;
  if (!m) return 1;
  return (m.ballons >= 12 ? 1 : m.ballons >= 6 ? 0.85 : 0.65) * (0.9 + m.etat.chasubles / 1000);
}

/** Multiplicateur d'usure du terrain selon la tondeuse et la traceuse. */
export function facteurUsureTerrain(p: Partie): number {
  const m = p.materiel;
  if (!m) return 1;
  return (m.etat.tondeuse < 20 ? 1.5 : 1) * (m.etat.traceuse < 20 ? 1.1 : 1);
}

/** Chaque lundi : usure et pertes ; les jours de match : filets, maillots. */
export function materielJour(p: Partie): void {
  const m = assurerMateriel(p);
  if (enPro(p)) {
    // L'équipe logistique remplace tout avant que ça manque : une ligne au budget, pas un souci de président.
    m.ballons = Math.max(m.ballons, 60);
    for (const o of Object.keys(m.etat) as (keyof Materiel['etat'])[]) m.etat[o] = Math.max(m.etat[o], 85);
    if (weekday(p.date) === 1) mouvement(p, 'matériel', -enMilliers(p, 1.5));
    return;
  }
  const rng = Rng.fromSeed(`materiel:${p.seed}:${p.date}`);
  if (weekday(p.date) === 1) {
    const enSaison = (p.pyramid.rounds[p.seriesId] ?? []).some((r) => r.date >= p.date && r.date <= addJours(p.date, 21));
    if (enSaison) {
      m.ballons = Math.max(0, m.ballons - rng.int(0, p.stade?.equipements?.filets ? 1 : 3));
      m.etat.chasubles = clamp(m.etat.chasubles - 2);
      m.etat.maillots = clamp(m.etat.maillots - 1.5);
      m.etat.trousse = clamp(m.etat.trousse - 3 - (p.squads[p.clubId] ?? []).filter((id) => (p.players[id]?.injuryDays ?? 0) > 0).length * 2);
      m.etat.filets = clamp(m.etat.filets - 1);
      m.etat.tondeuse = clamp(m.etat.tondeuse - (rng.chance(0.04) ? 40 : 1.5));
      m.etat.traceuse = clamp(m.etat.traceuse - 1);
      if (m.etat.tondeuse < 20 && rng.chance(0.3)) p.nouvelles.push({ date: p.date, type: 'club', texte: 'La tondeuse refuse de démarrer : l’herbe pousse et le terrain souffre.' });
    }
    // Maillots délavés : le vestiaire râle.
    if (m.etat.maillots < 30 && p.vestiaire) p.vestiaire.ambiance = clamp(p.vestiaire.ambiance - 1);
  }
  // Trousse vide : un jour de soins sur deux est perdu.
  if (m.etat.trousse <= 5 && rng.chance(0.5)) {
    for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j && j.injuryDays > 0) j.injuryDays++; }
  }
}

/** Avant un match à domicile : filets troués, l'arbitre fait des histoires. */
export function controleFilets(p: Partie): string | null {
  const m = p.materiel;
  if (!m || m.etat.filets >= 15) return null;
  if (!Rng.fromSeed(`filets:${p.seed}:${p.date}`).chance(0.5)) return null;
  mouvement(p, 'arbitrage', -50);
  return 'Filets de but troués : l’arbitre a retardé le coup d’envoi, amende de 50 €.';
}

export function acheterMateriel(p: Partie, o: Objet): Resultat {
  const m = assurerMateriel(p);
  const cout = OBJETS[o].cout;
  if (o !== 'ballons' && m.etat[o] >= 95) return { ok: false, texte: `${OBJETS[o].nom} : déjà comme neuf.` };
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} €.` };
  mouvement(p, 'matériel', -cout);
  if (o === 'ballons') m.ballons += 10;
  else m.etat[o] = 100;
  if (o === 'maillots' && p.vestiaire) p.vestiaire.ambiance = clamp(p.vestiaire.ambiance + 4);
  return { ok: true, texte: `${OBJETS[o].achat} : ${cout} €.` };
}

function addJours(d: string, n: number): string {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
