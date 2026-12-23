/**
 * Garde-fou : ce qu'un responsable abat en une saison. Si ce test échoue après une mise à jour, elle rend les
 * responsables moins efficaces : corriger la cause, ne pas baisser les seuils.
 */
import { describe, expect, it } from 'vitest';
import {
  assurerResponsables, chercherResponsable, continuer, createPyramid, nommer, nouvellePartie, polesOuverts, responsableDe, takeoverCandidates,
  type Partie, type Pole,
} from '../src/index.ts';

interface Bilan { fait: Partial<Record<Pole, number>>; total: number; rates: number; uses: number; semaines: number; vides: number; ruptures: number; services: number }

function saison(niveau: number, delegation: 'seul' | 'propose', graines: string[]): Bilan {
  const b: Bilan = { fait: {}, total: 0, rates: 0, uses: 0, semaines: 0, vides: 0, ruptures: 0, services: 0 };
  for (const seed of graines) {
    const pyramid = createPyramid(seed);
    const serie = Object.values(pyramid.series).find((s) => s.level === niveau)!;
    const p: Partie = nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, serie.id)[1]!.id, mode: 'president', bacASable: true, pyramid });
    const r = assurerResponsables(p);
    for (const pole of polesOuverts(p)) {
      if (!responsableDe(p, pole)) { chercherResponsable(p, pole); nommer(p, r.candidats.filter((c) => c.pole === pole)[1]!.id); }
      const m = responsableDe(p, pole)!;
      Object.assign(m, { competence: 6, heures: 8, caractere: 'rigoureux', motivation: 75 }); // la même équipe partout
      r.poles[pole].delegation = delegation;
    }
    const an = p.pyramid.year;
    let service = '', rapport = '';
    const vus = new Set<unknown>();
    for (let i = 0; i < 400 && p.pyramid.year === an; i++) {
      continuer(p);
      if (p.comite) p.comite.reunion = null;
      delete r.incident;
      for (const l of r.journal ?? []) {
        if (vus.has(l)) continue;
        vus.add(l);
        if (/même effet/.test(l.texte)) b.uses++;
        if (l.rate) b.rates++; else if (!l.grave) { b.total++; b.fait[l.pole] = (b.fait[l.pole] ?? 0) + 1; }
      }
      if (r.rapport && r.rapport.date !== rapport) { rapport = r.rapport.date; b.semaines++; if (!r.rapport.lignes.length) b.vides++; }
      const d = p.buvette?.derniere;
      if (d && d.date !== service) { service = d.date; b.services++; if (d.ruptures.length) b.ruptures++; }
    }
  }
  const n = graines.length;
  for (const k of Object.keys(b.fait) as Pole[]) b.fait[k]! /= n;
  b.total /= n;
  return b;
}

const G = ['rendement-1', 'rendement-2'];
// Au niveau 3, le nombre de commandes varie de 14 à 28 d'un club à l'autre : deux clubs ne suffisent pas pour juger.
const G3 = [...G, 'rendement-3', 'rendement-4', 'rendement-5', 'rendement-6'];

describe('les responsables gardent leur rendement', () => {
  it.each([8, 5, 3])('niveau %i, « il gère seul » : chaque pôle avance toute la saison', (niveau) => {
    const graines = niveau === 3 ? G3 : G;
    const b = saison(niveau, 'seul', graines);
    expect(b.fait.communication ?? 0).toBeGreaterThanOrEqual(45);
    expect(b.fait.secretariat ?? 0).toBeGreaterThanOrEqual(28);
    expect(b.fait.buvette ?? 0).toBeGreaterThanOrEqual(18);
    expect(b.fait.materiel ?? 0).toBeGreaterThanOrEqual(8);
    // Le travail ne se voit pas dire chaque semaine qu'il ne sert plus à rien.
    expect(b.uses).toBeLessThanOrEqual(graines.length / 2);
    expect(b.rates / (b.total * graines.length)).toBeLessThan(0.05);
    expect(b.vides / b.semaines).toBeLessThan(0.1);
    expect(b.ruptures / b.services).toBeLessThan(0.2);
    if (niveau <= 5) expect(b.fait.sponsors ?? 0).toBeGreaterThanOrEqual(6);
  });

  it('niveau 8, « il propose » sans réponse : le gratuit et courant se fait presque chaque semaine', () => {
    const b = saison(8, 'propose', G);
    expect(b.fait.communication ?? 0).toBeGreaterThanOrEqual(35);
    expect(b.fait.secretariat ?? 0).toBeGreaterThanOrEqual(24);
  });
});
