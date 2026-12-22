import { describe, expect, it } from 'vitest';
import {
  choixAvecEnjeux, consignes, continuer, createPyramid, decisionsOuvertes, donnerConsigne, nouvellePartie, passerSoiree, soireesLibres, takeoverCandidates, trancherDecision, type Partie,
} from '../src/index.ts';

function partie(level: number, seed = 'decisions'): Partie {
  const pyramid = createPyramid(seed);
  const s = Object.values(pyramid.series).find((x) => x.level === level)!;
  return nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false });
}

const photo = (p: Partie): Record<string, string> => Object.fromEntries(Object.entries(p).map(([k, x]) => [k, JSON.stringify(x)]));

describe('Décisions du président', () => {
  it('annoncer l’enjeu ne change rien à la partie ; trancher donne les vrais effets', { timeout: 60_000 }, () => {
    const p = partie(8);
    let vues = 0, avecEnjeu = 0, sansEnjeu: string[] = [];
    for (let i = 0; i < 70; i++) {
      for (const d of decisionsOuvertes(p)) {
        const avant = photo(p);
        const c = choixAvecEnjeux(p, d.cle);
        const apres = photo(p);
        // Compare clé par clé : une seule chaîne pour toute la partie rendrait l’échec illisible.
        expect(Object.keys(apres).filter((k) => apres[k] !== avant[k])).toEqual([]);
        expect(c).toHaveLength(d.choix.length);
        vues++;
        if (c.some((x) => x.enjeux.length || x.suite)) avecEnjeu++; else sansEnjeu.push(d.titre);
        const caisse = p.vie!.caisse;
        const r = trancherDecision(p, d.cle, 0)!;
        expect(r.texte.length).toBeGreaterThan(3);
        expect(r.effets.find((e) => e.quoi === 'caisse')?.delta ?? 0).toBe(Math.round(p.vie!.caisse - caisse));
        expect(decisionsOuvertes(p).some((x) => x.cle === d.cle && x.titre === d.titre)).toBe(false);
      }
      continuer(p);
    }
    expect(vues).toBeGreaterThan(15);
    expect(avecEnjeu / vues, sansEnjeu.join(' | ')).toBeGreaterThan(0.8);
  });

  it('une consigne évite de reposer la même question toute la saison', () => {
    const p = partie(9);
    for (const r of ['vin', 'saison', 'rupture', 'pluie', 'programme', 'enfants'] as const) donnerConsigne(p, r, 0);
    let auto = 0;
    for (let i = 0; i < 40 && p.pyramid.year === 2026; i++) {
      continuer(p);
      auto += p.jourMatch?.date === p.date ? p.jourMatch.auto?.length ?? 0 : 0;
      expect(decisionsOuvertes(p).some((d) => d.routine)).toBe(false);
    }
    expect(auto).toBeGreaterThan(0);
    p.pyramid.year++;
    expect(consignes(p).choix).toEqual({});
  });

  it('les soirées de la semaine sont comptées et se reprennent le lundi', () => {
    const p = partie(9);
    const { total } = soireesLibres(p);
    for (let i = 0; i < total; i++) expect(passerSoiree(p, 'vestiaire').ok).toBe(true);
    expect(passerSoiree(p, 'maison').ok).toBe(false);
    const jour = p.date;
    while ((Date.parse(p.date) - Date.parse(jour)) / 864e5 < 7) continuer(p);
    expect(soireesLibres(p).libres).toBe(total);
  });
});
