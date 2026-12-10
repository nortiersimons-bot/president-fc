import { describe, expect, it } from 'vitest';
import {
  assurerVie, continuer, createPyramid, demarcherSponsor, emplacementsLibres, negocierSponsor, nouvellePartie, repondreSponsor, takeoverCandidates,
} from '../src/index.ts';

function partie() {
  const pyr = createPyramid('spons');
  const c = takeoverCandidates(pyr, 'HT-P3A')[0]!;
  return nouvellePartie({ seed: 'spons', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}
function offre(p: ReturnType<typeof partie>, e: Parameters<typeof demarcherSponsor>[1]) {
  let r = demarcherSponsor(p, e);
  for (let i = 0; i < 30 && !assurerVie(p).offre; i++) { continuer(p); r = demarcherSponsor(p, e); }
  return r;
}

describe('sponsors négociés', () => {
  it('le maillot vaut plus qu’un panneau ; un emplacement vendu n’est plus libre', () => {
    const p = partie();
    expect(emplacementsLibres(p)).toContain('poitrine');
    offre(p, 'poitrine');
    const o = assurerVie(p).offre!;
    expect(o.emplacement).toBe('poitrine');
    expect(o.montant).toBeGreaterThan(1000);
    repondreSponsor(p, true, 3);
    expect(emplacementsLibres(p)).not.toContain('poitrine');
    const s = assurerVie(p).sponsors.at(-1)!;
    expect(s.jusqua).toBe(p.pyramid.year + 2);
  }, 120_000);

  it('négocier : un oui sous le plafond, un départ si l’on exagère', () => {
    const p = partie();
    offre(p, 'panneau');
    const o = assurerVie(p).offre!;
    expect(negocierSponsor(p, o.plafond!).ok).toBe(true);
    expect(assurerVie(p).offre!.montant).toBe(o.plafond);
    assurerVie(p).offre = { ...o, montant: 100, plafond: 120, tours: 0 };
    expect(negocierSponsor(p, 1000).ok).toBe(false);
    expect(assurerVie(p).offre).toBeNull();
  }, 120_000);
});
