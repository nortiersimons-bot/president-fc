import { describe, expect, it } from 'vitest';
import {
  acheterFriteuse, assurerBuvette, assurerVie, commander, continuer, createPyramid, creerCuvee, nouvellePartie, prochainRendezVous, signerBrasseur,
  takeoverCandidates, vendre,
} from '../src/index.ts';

function partie() {
  const pyr = createPyramid('buvette');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'buvette', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('buvette', () => {
  it('vend selon le stock ; une rupture fait perdre des ventes', () => {
    const p = partie();
    const b = assurerBuvette(p);
    const avant = vendre(p, 100, 'test');
    expect(avant).toBeGreaterThan(150);
    b.stock.pils = 0;
    const apres = vendre(p, 100, 'test');
    expect(apres).toBeLessThan(avant);
    expect(b.derniere!.ruptures).toContain('pils');
  });

  it('commander coûte au prix du contrat ; le lundi le stock est refait', () => {
    const p = partie();
    const b = assurerBuvette(p);
    const caisse = assurerVie(p).caisse;
    expect(commander(p, 'soft', 24).ok).toBe(true);
    expect(assurerVie(p).caisse).toBeLessThan(caisse);
    b.stock.pils = 0;
    // On se réapprovisionne le lundi, la semaine où l'on reçoit.
    const recoit = () => { const n = prochainRendezVous(p)!; return n.homeId === p.clubId && n.date === p.date; };
    for (let i = 0; i < 30 && !recoit(); i++) continuer(p);
    expect(b.stock.pils).toBeGreaterThan(0);
    expect(assurerVie(p).bilan['achats buvette']).toBeLessThan(0);
  });

  it('brasseur sous contrat ; friteuse ; bière du club', () => {
    const p = partie();
    expect(signerBrasseur(p, 'groupe').ok).toBe(false); // contrat en cours
    assurerBuvette(p).brasseur = null;
    expect(signerBrasseur(p, 'groupe').ok).toBe(true);
    expect(acheterFriteuse(p).ok).toBe(true);
    assurerVie(p).caisse = 10_000;
    expect(creerCuvee(p, 'La Barry').ok).toBe(true);
    vendre(p, 100, 'test');
    expect(assurerBuvette(p).stock.cuvee).toBeLessThan(240);
  });
});
