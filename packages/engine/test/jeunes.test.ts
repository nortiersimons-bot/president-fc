import { describe, expect, it } from 'vitest';
import {
  continuer, createPyramid, faireMonter, nouvellePartie, ouvrirCategorie, organiserStage, portesOuvertes, takeoverCandidates, totalEnfants,
} from '../src/index.ts';

function partie() {
  const pyr = createPyramid('jeunes');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'jeunes', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: true, pyramid: pyr });
}

describe('école des jeunes', () => {
  it('démarre avec quelques catégories, des formateurs et des cotisations', () => {
    const p = partie();
    expect(p.jeunes!.equipes.length).toBe(3);
    expect(p.vie!.benevoles.filter((b) => b.role === 'formateur').length).toBe(3);
    expect(p.vie!.bilan.cotisations!).toBeGreaterThan(totalEnfants(p.jeunes!) * 150);
    expect(ouvrirCategorie(p, 'U13').ok).toBe(false); // pas de formateur libre
    expect(organiserStage(p).ok).toBe(true); // juillet
    expect(portesOuvertes(p).ok).toBe(true);
  });

  it('propose des pépites en début de saison suivante et les fait monter', () => {
    const p = partie();
    p.jeunes!.equipes.push({ cat: 'U19', enfants: 15, formateur: p.jeunes!.equipes[0]!.formateur, qualite: 100 });
    let n = 0;
    while (p.historique.length < 1 && n++ < 600) continuer(p);
    const pe = p.jeunes!.pepites[0];
    expect(pe).toBeDefined();
    const avant = p.squads[p.clubId]!.length;
    expect(faireMonter(p, pe!.id).ok).toBe(true);
    expect(p.squads[p.clubId]!.length).toBe(avant + 1);
  }, 240_000);
});
