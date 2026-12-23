import { describe, expect, it } from 'vitest';
import { ajouterProvinces, continuer, createPyramid, monEffectif, nouvellePartie, surveyedProvinces, takeoverCandidates, type Partie, type Pyramid } from '../src/index.ts';

/** La pyramide d'avant : seules Liège et le Hainaut étaient relevées. */
function ancienne(seed: string): Pyramid {
  const p = createPyramid(seed);
  for (const s of Object.values(p.series)) if (s.province && s.province !== 'LG' && s.province !== 'HT') { for (const id of s.clubIds) delete p.clubs[id]; delete p.series[s.id]; }
  return p;
}
const neuve = (seed: string, pyramid: Pyramid, serie: string, club = 0): Partie => nouvellePartie({ seed, presidentNom: 'Ana', titre: 'Présidente', clubId: takeoverCandidates(pyramid, serie)[club]!.id, mode: 'president', bacASable: true, pyramid });
const saison = (p: Partie) => { const an = p.pyramid.year; for (let i = 0; i < 500 && p.pyramid.year === an; i++) { continuer(p); if (p.comite) p.comite.reunion = null; } };

describe('les dix provinces', () => {
  it.each(['NA-P4C', 'LX-P3E', 'BW-P1', 'ANT-P4G', 'LIM-P2A', 'OVL-P4E', 'WVL-P3B', 'VBR-P4F'])('on tient une saison entière en %s', (serie) => {
    const p = neuve(`prov-${serie}`, createPyramid(`prov-${serie}`), serie), club = p.clubId;
    expect(p.pyramid.clubs[club]!.province).toBe(serie.split('-')[0]);
    saison(p);
    expect(p.pyramid.year).toBe(2027);
    expect(p.clubId).toBe(club);
    expect(p.pyramid.series[p.seriesId]!.province).toBe(serie === 'BW-P1' ? p.pyramid.series[p.seriesId]!.province : serie.split('-')[0]);
    expect(monEffectif(p).length).toBeGreaterThan(10);
  });

  it('un club de P1 ne joue jamais ses deux coupes le même jour', () => {
    const p = neuve('coupes', createPyramid('coupes'), 'HT-P1', 2), [a, b] = p.coupes!.liste.map((c) => c.dates);
    expect(p.coupes!.liste).toHaveLength(2);
    expect(a!.filter((d) => b!.includes(d))).toEqual([]);
    while (p.date < '2026-09-01') continuer(p);
    expect(new Set(p.matchs.map((m) => m.date)).size).toBe(p.matchs.length);
  });

  it('une partie déjà commencée reçoit les autres provinces à l’intersaison, sans toucher à notre club', () => {
    const p = neuve('vieille', ancienne('vieille'), 'LG-P3A');
    expect(surveyedProvinces(p.pyramid).sort()).toEqual(['HT', 'LG']);
    const avant = p.pyramid.series['LG-P4A']!.clubIds.length;
    saison(p);
    expect(surveyedProvinces(p.pyramid)).toHaveLength(10);
    expect(p.pyramid.series[p.seriesId]!.clubIds).toContain(p.clubId);
    expect(Math.abs(p.pyramid.series['LG-P4A']!.clubIds.length - avant)).toBeLessThan(3);
    const tous = Object.values(p.pyramid.series).flatMap((s) => s.clubIds);
    expect(new Set(tous).size).toBe(tous.length);
    for (const s of Object.values(p.pyramid.series)) if (s.level === 6) expect(s.clubIds).toHaveLength(16);
    expect(p.nouvelles.some((n) => /Dix provinces au complet/.test(n.texte))).toBe(true);
    saison(p); expect(p.pyramid.year).toBe(2028);
  });

  it('les clubs descendus dans une province absente y retrouvent une place en P1', () => {
    const p = ancienne('reservoir'), id = p.series.D3VVA!.clubIds.find((x) => p.clubs[x]!.province === 'ANT' && !p.clubs[x]!.reserveOf)!;
    p.series.D3VVA!.clubIds = p.series.D3VVA!.clubIds.filter((x) => x !== id); p.reservoir.ANT = [id];
    expect(ajouterProvinces(p, 'reservoir')).toContain('ANT');
    expect(p.series['ANT-P1']!.clubIds).toContain(id);
    expect(p.series['ANT-P1']!.clubIds).toHaveLength(16);
    expect(p.reservoir.ANT ?? []).not.toContain(id);
    expect(ajouterProvinces(p, 'reservoir')).toEqual([]);
  });
});
