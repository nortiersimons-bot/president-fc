import { describe, expect, it } from 'vitest';
import {
  adversairesAmicaux, continuer, createPyramid, meteoDu, nouvellePartie, programmerAmical, prochainRendezVous, takeoverCandidates,
} from '../src/index.ts';

function partie(serie: string) {
  const pyr = createPyramid('coupes');
  const c = takeoverCandidates(pyr, serie)[0]!;
  return nouvellePartie({ seed: 'coupes', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: true, pyramid: pyr });
}

describe('coupes, amicaux, météo', () => {
  it('un club de P4 joue la coupe de la province en été ; la coupe va à son terme', () => {
    const p = partie('HT-P4A');
    const prov = p.coupes!.liste.find((c) => c.id === 'province')!;
    expect(prov.inscrit).toBe(true);
    expect(p.coupes!.liste.some((c) => c.id === 'belgique')).toBe(false);
    const rv = prochainRendezVous(p)!;
    expect(rv.coupe).toBe(true);
    let n = 0;
    while (prov.parcours.length === 0 && n++ < 50) continuer(p);
    expect(prov.parcours.length).toBe(1);
    expect(p.matchs.some((m) => m.seriesId === 'coupe:province')).toBe(true);
    while (p.historique.length < 1 && n++ < 700) continuer(p);
    // Nouvelle saison : nouvelle coupe ; la précédente a eu un vainqueur avant d'être remplacée.
    expect(p.nouvelles.some((x) => /remporte la coupe de la province/.test(x.texte))).toBe(true);
  }, 300_000);

  it('un club national entre en coupe de Belgique', () => {
    const p = partie('D3FFAA');
    expect(p.coupes!.liste.find((c) => c.id === 'belgique')!.inscrit).toBe(true);
  });

  it('amicaux d’été et météo', () => {
    const p = partie('HT-P4A');
    const adv = adversairesAmicaux(p)[0]!;
    expect(programmerAmical(p, adv, true).ok).toBe(true);
    for (let i = 0; i < 3; i++) continuer(p);
    expect(p.coupes!.amicaux[0]!.pour).toBeDefined();
    expect(['soleil', 'nuages', 'pluie', 'vent', 'froid', 'neige']).toContain(meteoDu(p, '2027-01-10').type);
  }, 120_000);
});
