import { describe, expect, it } from 'vitest';
import { chercherStaff, continuer, createPyramid, engager, membre, nouvellePartie, renvoyer, takeoverCandidates } from '../src/index.ts';

function partie(serie = 'HT-P4A') {
  const pyr = createPyramid('staff');
  const c = takeoverCandidates(pyr, serie)[0]!;
  return nouvellePartie({ seed: 'staff', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: true, pyramid: pyr });
}

describe('staff', () => {
  it('un entraîneur au départ, défrayé chaque mois ; l’engagement change le profil du match', () => {
    const p = partie();
    const t1 = membre(p, 'entraineur')!;
    expect(t1).toBeDefined();
    expect(p.coaches[p.clubId]!.tactics).toBe(t1.competence);
    while (p.date.slice(8) !== '01' || p.date === `${p.pyramid.year}-07-01`) continuer(p);
    expect(p.vie!.bilan.staff).toBeLessThan(0);
    expect(chercherStaff(p, 'entraineur').ok).toBe(true);
    const c = p.encadrement!.candidats[0]!;
    const r = engager(p, c.id, c.exigence);
    expect(r.ok).toBe(true);
    expect(p.coaches[p.clubId]!.tactics).toBe(c.competence);
    expect(renvoyer(p, c.id).ok).toBe(true);
    expect(membre(p, 'entraineur')).toBeUndefined();
  }, 120_000);

  it('les divisions nationales ont un staff complet', () => {
    const p = partie('D3FFAA');
    expect(p.encadrement!.membres.length).toBe(4);
  });
});
