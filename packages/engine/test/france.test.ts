import { describe, expect, it } from 'vitest';
import { applySeasonMoves, continuer, creerPyramideFrance, garderLigues, LIGUES_JOUEES, monEffectif, nouvellePartie, playLightUntil, qualificationEurope, scheduleSeason, seriesOf, takeoverCandidates, type Partie, type Pyramid } from '../src/index.ts';

const neuve = (seed: string, serie: string, club = 0): Partie => { const pyramid = creerPyramideFrance(seed); return nouvellePartie({ seed, presidentNom: 'Ana', titre: 'Présidente', clubId: takeoverCandidates(pyramid, serie)[club]!.id, mode: 'president', bacASable: false, pyramid }); };
const saison = (p: Partie) => { const an = p.pyramid.year; for (let i = 0; i < 500 && p.pyramid.year === an; i++) { continuer(p); if (p.comite) p.comite.reunion = null; } };
const taille = (p: Pyramid, l: number) => Object.values(p.series).filter((s) => s.level === l).reduce((n, s) => n + s.clubIds.length, 0);

describe('le club français', () => {
  it('neuf niveaux, du district à la Ligue 1, et chaque réserve a son club', () => {
    const p = creerPyramideFrance('a'), tous = Object.values(p.series).flatMap((s) => s.clubIds);
    expect(new Set(tous).size).toBe(tous.length);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => taille(p, l))).toEqual([18, 18, 18, 48, 112, 317, 645, 1198, 168]);
    for (const c of Object.values(p.clubs)) {
      if (!c.reserveOf) continue;
      expect(p.clubs[c.reserveOf]).toBeDefined();
      expect(seriesOf(p, c.reserveOf)!.level).toBeLessThan(seriesOf(p, c.id)!.level);
    }
  });

  it.each(LIGUES_JOUEES)('dans la ligue %s, huit étés de montées et de descentes gardent la taille des divisions', (ligue) => {
    const entiere = creerPyramideFrance('b'), p = garderLigues(entiere, [Object.values(entiere.series).find((s) => s.province === ligue)!.clubIds[0]!]), avant = [1, 2, 3, 4, 5, 6].map((l) => taille(p, l));
    expect(Object.keys(p.clubs).length).toBeLessThan(1100);
    for (let k = 0; k < 8; k++) {
      scheduleSeason(p, 'b'); playLightUntil(p, `${p.year + 1}-06-30`, 'b');
      const l1 = p.series['FR-L1']!.clubIds; applySeasonMoves(p, 'b');
      expect(p.series['FR-L1']!.clubIds.filter((x) => !l1.includes(x))).toHaveLength(2);
      expect([1, 2, 3, 4, 5, 6].map((l) => taille(p, l))).toEqual(avant);
      for (const s of Object.values(p.series)) if (s.level >= 6) { expect(s.clubIds.length).toBeGreaterThanOrEqual(9); expect(s.clubIds.length).toBeLessThanOrEqual(17); for (const id of s.clubIds) expect(p.clubs[id]!.province).toBe(s.province); }
    }
    expect(p.reforme).toBeUndefined();
  });

  it.each(['FR-HDF-D1A', 'FR-ARA-R3C', 'FR-HDF-R2B', 'FR-ARA-R1A', 'FR-N2D', 'FR-N1A', 'FR-L3', 'FR-L2', 'FR-L1'])('on tient une saison entière en %s', (serie) => {
    const p = neuve(`fr-${serie}`, serie), club = p.clubId;
    expect(p.coupes!.liste.map((c) => c.nom)).toContain('Coupe de France');
    expect(monEffectif(p).filter((j) => j.nationality === 'France').length).toBeGreaterThan(5);
    const coupe = p.coupes!.liste.find((c) => c.nom === 'Coupe de France')!;
    const dates = p.coupes!.liste.map((c) => c.dates);
    if (dates.length > 1) expect(dates[0]!.filter((d) => dates[1]!.includes(d))).toEqual([]);
    saison(p);
    expect(coupe.vainqueur).toBeDefined();
    expect(p.pyramid.year).toBe(2027);
    expect(p.clubId).toBe(club);
    expect(monEffectif(p).length).toBeGreaterThan(10);
  });

  it('le champion de France joue la Ligue des champions, et les engagés de 2026-27 aussi', () => {
    const p = neuve('europe', 'FR-L1', 6), t = p.pyramid.series['FR-L1']!.clubIds;
    expect(p.clubId).toBe('fr-lille');
    expect(p.europe?.comp).toBe('UCL');
    expect(p.europe!.matchs.every((m) => !/PSG|Paris|Lens|Lyon|Marseille|Monaco|Rennes/i.test(m.adversaire))).toBe(true);
    expect(qualificationEurope(p, [p.clubId, ...t.filter((x) => x !== p.clubId)], null)).toContain('Ligue des champions');
  });

  it('Ligue 2 : le troisième promu passe par le barrage contre le 16e de Ligue 1', () => {
    const p = neuve('barrage', 'FR-L2'); saison(p);
    expect(p.nouvelles.some((n) => n.texte.startsWith('Barrages de Ligue 2'))).toBe(true);
    expect(taille(p.pyramid, 1)).toBe(18); expect(taille(p.pyramid, 2)).toBe(18);
  });
});
