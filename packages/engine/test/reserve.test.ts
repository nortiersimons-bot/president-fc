import { describe, expect, it } from 'vitest';
import { classementReserve, continuer, createPyramid, inscrireReserve, nouvellePartie, takeoverCandidates, tempsDeJeu } from '../src/index.ts';

describe('équipe réserve', () => {
  it('s’inscrit l’été, joue la veille des matchs et donne du temps de jeu', () => {
    const pyr = createPyramid('reserve');
    const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
    const p = nouvellePartie({ seed: 'reserve', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: true, pyramid: pyr });
    expect(p.reserve?.active ?? false).toBe(false);
    expect(inscrireReserve(p, true).ok).toBe(true);
    // Un long parcours en coupe retarde la réserve : on va jusqu'à ses premiers matchs.
    while (p.date < '2026-10-10') continuer(p);
    const r = p.reserve!;
    expect(r.matchs.length).toBeGreaterThanOrEqual(3);
    const joue = r.matchs.find((m) => !m.forfait);
    if (joue) expect(tempsDeJeu(p, joue.joueurs[0]!)).toBeGreaterThan(0);
    const t = classementReserve(p);
    expect(t.length).toBe(p.pyramid.series[p.seriesId]!.clubIds.length);
    expect(t.reduce((s, x) => s + x.l.j, 0)).toBeGreaterThan(10);
    for (let i = 0; i < 20; i++) continuer(p);
    expect(inscrireReserve(p, false).ok).toBe(false); // hors période
  }, 120_000);
});
