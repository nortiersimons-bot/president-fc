import { describe, expect, it } from 'vitest';
import {
  aisance, appelAuxMembres, assurerDettes, assurerVie, commander, continuer, createPyramid, ECHELLE, emprunterArgent, etalerDettes,
  interditDeRecruter, mouvement, niveau, nouvellePartie, takeoverCandidates, vieNouvelleSaison, type Partie,
} from '../src/index.ts';

function partie(level: number, bacASable = false): Partie {
  const pyramid = createPyramid('dettes');
  const s = Object.values(pyramid.series).find((x) => x.level === level)!;
  const clubId = takeoverCandidates(pyramid, s.id)[0]!.id;
  return nouvellePartie({ seed: 'dettes', presidentNom: 'T', titre: 'Présidente', clubId, mode: 'president', bacASable, pyramid, guide: false });
}
const viderCaisse = (p: Partie, dette: number) => mouvement(p, 'travaux', -assurerVie(p).caisse - dette);

describe('Dettes', () => {
  it('le fournisseur livre à crédit quand la caisse est vide, mais pas une commande démesurée', () => {
    const p = partie(9);
    viderCaisse(p, 500);
    expect(commander(p, 'pils', 60).ok).toBe(true);
    expect(commander(p, 'pils', 100_000).ok).toBe(false);
  });

  it('un prêt se rembourse avec intérêts et un seul est possible à la fois', () => {
    const p = partie(9);
    const avant = assurerVie(p).caisse;
    expect(emprunterArgent(p).ok).toBe(true);
    const recu = assurerVie(p).caisse - avant;
    expect(recu).toBeGreaterThan(0);
    expect(assurerDettes(p).emprunt!.reste).toBeGreaterThan(recu);
    expect(emprunterArgent(p).ok).toBe(false);
    const reste = assurerDettes(p).emprunt!.reste;
    for (let i = 0; i < 12; i++) continuer(p);
    expect(assurerDettes(p).emprunt!.reste).toBeLessThan(reste);
  });

  it('les solutions ne servent qu’une fois par saison et seulement dans le rouge', () => {
    const p = partie(8);
    expect(appelAuxMembres(p).ok).toBe(false);
    viderCaisse(p, 6_000);
    const c = assurerVie(p).caisse;
    expect(appelAuxMembres(p).ok).toBe(true);
    expect(assurerVie(p).caisse).toBeGreaterThan(c);
    expect(appelAuxMembres(p).ok).toBe(false);
    expect(etalerDettes(p).ok).toBe(true);
    expect(etalerDettes(p).ok).toBe(false);
  });

  it('les dettes durables mènent à l’interdiction de recruter, levée une fois la caisse à flot', () => {
    const p = partie(7);
    viderCaisse(p, 6_000);
    while (!interditDeRecruter(p) && p.date < `${p.pyramid.year + 1}-02-01`) { continuer(p); if (assurerVie(p).caisse > -5_000) viderCaisse(p, 6_000); }
    expect(interditDeRecruter(p)).toBe(true);
    mouvement(p, 'comité', 50_000);
    continuer(p);
    continuer(p);
    expect(interditDeRecruter(p)).toBe(false);
  });

  it('des dettes énormes laissées sans réponse finissent par coûter la présidence', () => {
    const p = partie(8);
    for (let i = 0; i < 160 && !p.comite?.fin; i++) { if (assurerVie(p).caisse > -9_000) viderCaisse(p, 9_000); continuer(p); }
    expect(p.comite?.fin).toBeTruthy();
  });

  it('jamais de sanction en bac à sable', () => {
    const p = partie(8, true);
    for (let i = 0; i < 20; i++) continuer(p);
    expect(interditDeRecruter(p)).toBe(false);
    expect(p.dettes?.depuis).toBeUndefined();
    expect(emprunterArgent(p).ok).toBe(false);
  });

  it('une caisse très pleine se remarque, et les sponsors suivent l’audience après une descente', () => {
    const p = partie(1);
    expect(aisance(p)).toBeGreaterThanOrEqual(0);
    mouvement(p, 'comité', ECHELLE[1]!.caisse * 6);
    expect(aisance(p)).toBeGreaterThan(0.5);
    const v = assurerVie(p);
    const total = v.sponsors.reduce((a, s) => a + s.montant, 0);
    v.niveauSponsors = 1;
    p.pyramid.series[p.seriesId]!.level = 2;
    for (const s of v.sponsors) s.jusqua = p.pyramid.year + 3;
    vieNouvelleSaison(p, false);
    expect(niveau(p)).toBe(2);
    expect(v.sponsors.reduce((a, s) => a + s.montant, 0)).toBeLessThan(total * 0.6);
  });
});
