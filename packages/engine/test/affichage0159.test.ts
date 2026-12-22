import { describe, expect, it } from 'vitest';
import { continuer, createPyramid, guideDuJour, nouvellePartie, takeoverCandidates } from '../src/index.ts';

describe('Défauts d’affichage de la 0.158', () => {
  it('le guide se retire seul et chaque joueur cité dans une feuille de match garde son nom', () => {
    const pyramid = createPyramid('affichage');
    const s = Object.values(pyramid.series).find((x) => x.level === 5)!;
    const p = nouvellePartie({ seed: 'affichage', presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: true, pyramid });
    expect(guideDuJour(p)).not.toBeNull();
    for (let i = 0; i < 25; i++) {
      continuer(p);
      const m = p.matchs.at(-1);
      for (const e of m?.result.events ?? []) {
        const ids = e.type === 'sub' ? [e.onId, e.offId] : [e.playerId];
        for (const id of ids) expect(p.players[id], `${m!.date} ${e.type}`).toBeDefined();
      }
    }
    expect(p.matchs.some((m) => m.seriesId.startsWith('coupe:'))).toBe(true);
    expect(guideDuJour(p)).toBeNull();
  });
});
