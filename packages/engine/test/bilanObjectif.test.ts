import { describe, expect, it } from 'vitest';
import { assurerVie, createPyramid, finDeSaison, nouvellePartie, playLightUntil, seriesTable, takeoverCandidates, validerPartie, type Partie } from '../src/index.ts';

function saison(seed: string, level: number, k: number, objectif: 'montée' | 'maintien'): Partie {
  const pyramid = createPyramid(seed);
  const s = Object.values(pyramid.series).filter((x) => x.level === level)[k % 5]!;
  const c = [...takeoverCandidates(pyramid, s.id)].sort((a, b) => b.strength - a.strength);
  const club = objectif === 'montée' ? c[k % 3]! : c[c.length - 1 - (k % 4)]!;
  const p = nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: club.id, mode: 'president', bacASable: true, pyramid, guide: false });
  assurerVie(p).comite.objectif = objectif;
  assurerVie(p).comite.confiance = 60;
  playLightUntil(p.pyramid, '2027-06-30', seed);
  p.date = '2027-06-30';
  // Deuxième derrière une équipe B dont l'équipe première joue juste au-dessus : elle ne peut pas monter, le deuxième monte.
  const table = seriesTable(p.pyramid, p.seriesId);
  if (objectif === 'montée' && table[1]!.clubId === p.clubId) {
    const auDessus = Object.values(p.pyramid.series).find((x) => x.level === level - 1 && x.province === s.province)!;
    p.pyramid.clubs[table[0]!.clubId]!.reserveOf = auDessus.clubIds.find((id) => !p.pyramid.clubs[id]!.reserveOf)!;
  }
  finDeSaison(p);
  return p;
}

describe('objectif du comité au bilan de saison', () => {
  it('une montée remplit toujours l’objectif, même obtenue sans finir premier', () => {
    let deuxiemes = 0;
    for (let k = 0; k < 40; k++) {
      const p = saison(`objectif${k}`, 9, k, 'montée');
      const b = p.bilansSaison!.at(-1)!;
      if (b.sportif.issue !== 'montée') continue;
      if (b.sportif.position > 1) deuxiemes++;
      expect(b.sportif.objectifAtteint).toBe(true);
      expect(b.recompenses).toContain('Objectif du comité atteint');
      expect(b.humain.confiance[1]).toBe(80);
    }
    expect(deuxiemes).toBeGreaterThan(0);
  }, 120_000);

  it('une descente manque toujours l’objectif', () => {
    let descentes = 0;
    for (let k = 0; k < 30; k++) {
      const s = saison(`descente${k}`, 8, k, 'maintien').bilansSaison!.at(-1)!.sportif;
      if (s.issue !== 'descente') continue;
      descentes++;
      expect(s.objectifAtteint).toBe(false);
    }
    expect(descentes).toBeGreaterThan(0);
  }, 120_000);

  it('une partie enregistrée avec l’erreur est réparée une seule fois à l’ouverture', () => {
    let p!: Partie;
    for (let k = 0; ; k++) { p = saison(`objectif${k}`, 9, k, 'montée'); if (p.bilansSaison!.at(-1)!.sportif.issue === 'montée') break; }
    const b = p.bilansSaison!.at(-1)!;
    b.sportif.objectifAtteint = false;
    b.recompenses = b.recompenses.filter((r) => r !== 'Objectif du comité atteint');
    b.humain.confiance = [88, 77];
    assurerVie(p).comite.confiance = 71.9;
    p.photoSaison!.confiance = 72;
    const { reputation, points } = p.carriere!;
    validerPartie(p);
    validerPartie(p);
    expect(b.sportif.objectifAtteint).toBe(true);
    expect(b.recompenses.filter((r) => r === 'Objectif du comité atteint').length).toBe(1);
    expect(b.humain.confiance).toEqual([88, 100]);
    expect(assurerVie(p).comite.confiance).toBeCloseTo(88);
    expect(p.photoSaison!.confiance).toBe(88);
    expect(p.carriere!.reputation).toBe(Math.min(100, reputation + 8));
    expect(p.carriere!.points).toBe(points + 1);
  }, 60_000);
});
