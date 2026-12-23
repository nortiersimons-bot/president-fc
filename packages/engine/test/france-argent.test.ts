import { describe, expect, it } from 'vitest';
import {
  aidesFrance, assurerVie, continuer, creerPyramideFrance, createPyramid, droitsTV, ECHELLE, enMilliers, lierPartie, masseSalariale, nouvellePartie,
  prochainRendezVous, affluencePrevue, reputationClub, salairesEffectif, takeoverCandidates, type Partie,
} from '../src/index.ts';

const club = (clubId: string): Partie => nouvellePartie({ seed: 'argent', presidentNom: 'T', titre: 'Président', clubId, mode: 'president', bacASable: false, pyramid: creerPyramideFrance('argent') });
const belge = (): Partie => { const pyr = createPyramid('argent'); return nouvellePartie({ seed: 'argent', presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyr, 'HT-P4A')[0]!.id, mode: 'president', bacASable: false, pyramid: pyr }); };
const sponsors = (p: Partie) => assurerVie(p).sponsors.reduce((a, s) => a + s.montant, 0);

describe('l’argent des clubs français', () => {
  it('chaque club a sa taille : Paris, Lens, Angers, puis la Ligue 2', () => {
    const m = ['fr-paris-sg', 'fr-lens', 'fr-angers', 'fr-metz', 'fr-pau'].map((id) => { const p = club(id); return { s: sponsors(p), w: masseSalariale(p) * 12, tv: droitsTV(p) }; });
    for (let i = 1; i < m.length; i++) { expect(m[i]!.w).toBeLessThan(m[i - 1]!.w * (i === 3 ? 1.6 : 1)); }
    expect(m[0]!.s).toBeGreaterThan(m[1]!.s * 5);
    expect(m[2]!.w).toBeGreaterThan(9e6); expect(m[2]!.w).toBeLessThan(20e6);
    expect(m[4]!.w).toBeGreaterThan(2e6); expect(m[4]!.w).toBeLessThan(6e6);
    expect(m[2]!.tv).toBeGreaterThan(3.5e6); expect(m[4]!.tv).toBeGreaterThan(1e6); expect(m[4]!.tv).toBeLessThan(2.3e6);
  });

  it('le public suit le stade', () => {
    const p = club('fr-lens'), n = prochainRendezVous(p)!;
    const aff = affluencePrevue(p, n.homeId === p.clubId ? n.awayId : n.homeId);
    expect(aff).toBeGreaterThan(20_000); expect(aff).toBeLessThanOrEqual(38_200);
  });

  it('en Ligue 3, l’effectif est payé chaque mois et les aides arrivent', () => {
    const p = club('fr-aubagne');
    expect(salairesEffectif(p)).toBeGreaterThan(30_000); expect(aidesFrance(p)).toBeGreaterThan(400_000);
    while (p.date < '2026-09-02') continuer(p);
    const b = assurerVie(p).bilan;
    expect(b.salaires).toBeLessThan(-90_000); expect(b.subsides).toBeGreaterThan(100_000);
    const avant = salairesEffectif(p); p.squads[p.clubId] = p.squads[p.clubId]!.slice(3);
    expect(salairesEffectif(p)).toBeLessThan(avant);
  });

  it('une partie belge garde ses barèmes, même jouée après une partie française', () => {
    const f = club('fr-metz'), gros = enMilliers(f, 100), sf = ECHELLE[2]!.sponsor, b = belge();
    expect(ECHELLE[2]!.sponsor).toBe(90_000); expect(ECHELLE[1]!.fixes).toBe(4_200_000); expect(salairesEffectif(b)).toBe(0); expect(aidesFrance(b)).toBe(0);
    lierPartie(f); expect(ECHELLE[2]!.sponsor).toBe(sf); expect(enMilliers(f, 100)).toBe(gros); expect(gros).toBeGreaterThan(16_000);
    continuer(b); expect(ECHELLE[2]!.sponsor).toBe(90_000);
  });

  it('une partie commencée sur les anciens barèmes passe une seule fois aux vrais budgets', () => {
    const p = club('fr-lens'), v = assurerVie(p); masseSalariale(p);
    delete p.mesure; v.caisse = 4_000_000; for (const s of v.sponsors) s.montant = 600_000;
    const w = masseSalariale(p); belge(); lierPartie(p);
    expect(v.caisse).toBeGreaterThan(10_000_000); expect(v.sponsors[0]!.montant).toBeGreaterThan(1_000_000); expect(masseSalariale(p)).toBeGreaterThan(w);
    const c = v.caisse; belge(); lierPartie(p); expect(v.caisse).toBe(c); expect(reputationClub(p)).toBeGreaterThan(80);
  });

  it('en district et en régional, rien ne change', () => {
    club('fr-lens'); belge(); const e = { ...ECHELLE[9]! }; const id = Object.values(creerPyramideFrance('argent').series).find((s) => s.level === 9)!.clubIds[0]!;
    const p = club(id); expect(ECHELLE[9]).toEqual(e); expect(salairesEffectif(p)).toBe(0);
  });
});
