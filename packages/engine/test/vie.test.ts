import { describe, expect, it } from 'vitest';
import {
  continuer, createPyramid, demarcherSponsor, nouvellePartie, organiserEvenement, reglerPrix, repondreSponsor, takeoverCandidates,
} from '../src/index.ts';

function partie(bac: boolean, serie = 'HT-P4A') {
  const pyr = createPyramid('vie');
  const c = takeoverCandidates(pyr, serie)[0]!;
  return nouvellePartie({ seed: 'vie', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: bac, pyramid: pyr });
}

describe('vie du club amateur', () => {
  it('tient une caisse et un bilan par catégorie sur une saison', () => {
    const p = partie(false);
    expect(p.vie!.caisse).toBeGreaterThan(0);
    let n = 0;
    while (p.historique.length < 1 && n++ < 200) continuer(p);
    const b = p.vie!.bilans[0]!;
    expect(b.detail.buvette).toBeGreaterThan(0);
    expect(b.detail['frais fixes']).toBeLessThan(0);
    // Sans rien faire, un club de P4 reste à l'équilibre à quelques milliers d'euros près.
    expect(Math.abs(b.total)).toBeLessThan(8000);
  }, 120_000);

  it('bac à sable : la caisse ne baisse jamais', () => {
    const p = partie(true);
    const depart = p.vie!.caisse;
    reglerPrix(p, 'defraiement', 40);
    for (let i = 0; i < 30; i++) continuer(p);
    expect(p.vie!.caisse).toBeGreaterThanOrEqual(depart);
  }, 60_000);

  it('un sponsor accepté entre en caisse, un événement exige des bénévoles', () => {
    const p = partie(false);
    let r = demarcherSponsor(p);
    for (let i = 0; i < 20 && !r.ok; i++) { continuer(p); r = demarcherSponsor(p); }
    expect(r.ok).toBe(true);
    const avant = p.vie!.caisse;
    repondreSponsor(p, true);
    expect(p.vie!.caisse).toBeGreaterThan(avant);
    p.vie!.benevoles = p.vie!.benevoles.slice(0, 2);
    expect(organiserEvenement(p, 'souper').ok).toBe(false);
  }, 60_000);
});
