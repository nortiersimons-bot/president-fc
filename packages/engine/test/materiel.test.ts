import { describe, expect, it } from 'vitest';
import { acheterMateriel, alertes, assurerVie, bonusEntrainement, continuer, createPyramid, facteurUsureTerrain, nouvellePartie, takeoverCandidates } from '../src/index.ts';

function partie() {
  const pyr = createPyramid('materiel');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'materiel', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('matériel', () => {
  it('existe dès la création et s’use en saison', () => {
    const p = partie();
    const m = p.materiel!;
    expect(m.ballons).toBeGreaterThanOrEqual(14);
    const avant = m.etat.chasubles;
    for (let i = 0; i < 6; i++) continuer(p);
    expect(m.etat.chasubles).toBeLessThan(avant);
  }, 120_000);

  it('peu de ballons : entraînement moins efficace, alerte, achat', () => {
    const p = partie();
    const plein = bonusEntrainement(p, false);
    p.materiel!.ballons = 4;
    expect(bonusEntrainement(p, false)).toBeLessThan(plein);
    expect(alertes(p).some((a) => a.onglet === 'materiel')).toBe(true);
    assurerVie(p).caisse = 10_000;
    expect(acheterMateriel(p, 'ballons').ok).toBe(true);
    expect(p.materiel!.ballons).toBe(14);
  });

  it('tondeuse en panne : le terrain s’use plus vite', () => {
    const p = partie();
    expect(facteurUsureTerrain(p)).toBe(1);
    p.materiel!.etat.tondeuse = 5;
    expect(facteurUsureTerrain(p)).toBeGreaterThan(1);
    assurerVie(p).caisse = 10_000;
    acheterMateriel(p, 'tondeuse');
    expect(facteurUsureTerrain(p)).toBe(1);
    expect(acheterMateriel(p, 'tondeuse').ok).toBe(false);
  });
});
