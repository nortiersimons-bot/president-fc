import { describe, expect, it } from 'vitest';
import { advance, validateCareer } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

/**
 * Sauvegarde témoin produite par la version 0.31 (Standard, 15 septembre 2026). Chaque nouvelle version doit
 * pouvoir l'ouvrir et continuer la partie : c'est le garde-fou des migrations.
 */
// Le moteur n'a pas les types de Node (il reste pur) : modules chargés dynamiquement, dans le test seulement.
async function load(file: string) {
  const node = (name: string) => import(/* @vite-ignore */ `node:${name}`) as Promise<any>;
  const { readFileSync } = await node('fs');
  const { gunzipSync } = await node('zlib');
  const url = new (globalThis as any).URL(`./fixtures/${file}`, (import.meta as any).url);
  return validateCareer(JSON.parse(gunzipSync(readFileSync(url)).toString()));
}

function play(c: Awaited<ReturnType<typeof load>>, until: string) {
  for (let g = 0; g < 200 && c.world.currentDate < until && c.phase === 'season'; g++) {
    advance(c, { kind: 'date', date: until });
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  }
}

describe('sauvegardes des anciennes versions', () => {
  it('ouvre la sauvegarde témoin 0.31 et joue deux mois de plus', async () => {
    const c = await load('save-0.31.json.gz');
    expect(c.clubId).toBe('standard');
    expect(c.world.currentDate).toBe('2026-09-15');
    const before = c.inbox.length;
    for (let g = 0; g < 200 && c.world.currentDate < '2026-11-15' && c.phase === 'season'; g++) {
      advance(c, { kind: 'date', date: '2026-11-15' });
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    }
    expect(c.world.currentDate >= '2026-11-15' || c.phase !== 'season').toBe(true);
    expect(c.inbox.length).toBeGreaterThan(before);
  });

  it('ouvre la sauvegarde témoin 0.35 : le chantier local en cours est livré et les engagements sont conservés', async () => {
    const c = await load('save-0.35.json.gz');
    expect(c.world.currentDate).toBe('2026-09-20');
    expect(c.territory?.projects[0]?.status).toBe('running');
    const judged = c.commitments!.list.map((k) => k.status);
    play(c, '2026-10-20');
    expect(c.territory!.projects[0]!.status).toBe('done');
    expect(c.world.finance[c.clubId]!.territoryAttendance).toBeCloseTo(1.02);
    expect(c.commitments!.list.slice(-judged.length).map((k) => k.status)).toEqual(judged);
  });
  it('ouvre la sauvegarde témoin 0.39 en président mandaté, sans patrimoine inventé, et la rejoue', async () => {
    const c = await load('save-0.39.json.gz');
    expect(c.schemaVersion).toBe(5);
    expect(c.mode).toBe('president');
    expect(c.owner).toBeUndefined();
    play(c, '2027-10-15');
    expect(c.world.currentDate >= '2027-10-15' || c.phase !== 'season').toBe(true);
    expect(c.owner).toBeUndefined();
  });
});
