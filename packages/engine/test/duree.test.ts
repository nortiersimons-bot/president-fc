/**
 * L'équilibre sur la durée : dominer sa division ne suffit pas pour attirer des joueurs de deux divisions plus haut,
 * et personne ne monte de deux étages en un été.
 */
import { describe, expect, it } from 'vitest';
import {
  assurerMercato, chancesAccord, createPyramid, niveauDivision, niveauMarche, nouvellePartie, playLightUntil, prospecter, scheduleSeason, takeoverCandidates,
  type Partie,
} from '../src/index.ts';
import { applySeasonMoves } from '../src/pyramid/moves.ts';
import { playerAbility } from '../src/world/positions.ts';

function partie(niveau: number, seed = 'duree'): Partie {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niveau)!;
  return nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid });
}

describe('l’équilibre sur la durée', () => {
  it('un club qui domine sa division n’attire presque pas mieux que les autres', () => {
    const p = partie(8), c = p.pyramid.clubs[p.clubId]!, d = niveauDivision(p);
    c.strength = d + 3;
    expect(niveauMarche(p)).toBeLessThan(d + 1.5);
    c.strength = d - 1;
    expect(niveauMarche(p)).toBe(d - 1);
  });

  it('un joueur bien trop fort pour la division refuse presque toujours', () => {
    const p = partie(8);
    p.date = '2026-08-03';
    prospecter(p);
    const k = assurerMercato(p).candidats[0]!, j = p.players[k.playerId]!, plafond = Math.max(niveauDivision(p), niveauMarche(p));
    Object.assign(k, { origine: null, niveauOrigine: 8, distanceKm: 5 });
    const regler = (v: number) => { for (const a of Object.keys(j.attributes) as (keyof typeof j.attributes)[]) j.attributes[a] = v; };
    regler(Math.round(plafond));
    const normal = chancesAccord(p, k.playerId, 'titulaire');
    regler(Math.round(plafond) + 4);
    expect(playerAbility(j)).toBeGreaterThan(plafond + 3);
    expect(chancesAccord(p, k.playerId, 'titulaire')).toBeLessThan(normal - 40);
  });

  it.each(['a1', 'z2', 'z3'])('graine %s : aucun club ne monte de deux divisions en un été', (seed) => {
    const pyr = createPyramid(seed);
    for (let i = 0; i < 6; i++) {
      scheduleSeason(pyr, seed);
      const avant = new Map(Object.values(pyr.series).flatMap((s) => s.clubIds.map((id) => [id, s.level] as const)));
      playLightUntil(pyr, `${pyr.year + 1}-06-30`, seed, new Set());
      applySeasonMoves(pyr, seed);
      const sauts = Object.values(pyr.series).flatMap((s) => s.clubIds.filter((id) => (avant.get(id) ?? s.level) - s.level > 1));
      expect(sauts).toEqual([]);
    }
  });
});
