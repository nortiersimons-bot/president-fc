import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { LEAGUE_TABLES, levelDetails } from '../src/world/results.ts';
import { BELGIAN_D1, BELGIAN_D2 } from '../src/world/belgium.ts';
import { playerAbility } from '../src/world/positions.ts';

describe('Niveaux des clubs corrigés par leurs résultats réels', () => {
  const d = levelDetails();

  it('couvre chaque club des deux divisions et chaque tableau a ses sources', () => {
    for (const c of [...BELGIAN_D1, ...BELGIAN_D2]) expect(d.get(c.id)!.seasons.length, c.id).toBeGreaterThan(0);
    for (const t of LEAGUE_TABLES) expect(t.source.length).toBeGreaterThan(5);
  });

  it('fait monter Charleroi au-dessus du Standard et descendre Kortrijk, dernier', () => {
    const lv = (id: string) => d.get(id)!.level;
    expect(lv('charleroi')).toBeGreaterThan(d.get('charleroi')!.skillLevel);
    expect(lv('standard')).toBeLessThan(d.get('standard')!.skillLevel);
    expect(lv('charleroi')).toBeGreaterThan(lv('standard'));
    expect(Math.min(...BELGIAN_D1.map((c) => lv(c.id)))).toBe(lv('kortrijk'));
  });

  it('applique le niveau retenu aux effectifs générés', () => {
    const w = createCareerWorld('niveaux');
    const avg = (id: string) => { const ps = w.clubs[id]!.playerIds.map((p) => w.players[p]!); return ps.reduce((s, p) => s + playerAbility(p), 0) / ps.length; };
    expect(avg('club-brugge')).toBeGreaterThan(avg('kortrijk'));
  });
});
