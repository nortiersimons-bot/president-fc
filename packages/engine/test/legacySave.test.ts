import { describe, expect, it } from 'vitest';
import { advance, validateCareer } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

/**
 * Sauvegarde témoin produite par la version 0.31 (Standard, 15 septembre 2026). Chaque nouvelle version doit
 * pouvoir l'ouvrir et continuer la partie : c'est le garde-fou des migrations.
 */
describe('sauvegardes des anciennes versions', () => {
  it('ouvre la sauvegarde témoin 0.31 et joue deux mois de plus', async () => {
    // Le moteur n'a pas les types de Node (il reste pur) : modules chargés dynamiquement, dans le test seulement.
    const node = (name: string) => import(/* @vite-ignore */ `node:${name}`) as Promise<any>;
    const { readFileSync } = await node('fs');
    const { gunzipSync } = await node('zlib');
    const url = new (globalThis as any).URL('./fixtures/save-0.31.json.gz', (import.meta as any).url);
    const raw = JSON.parse(gunzipSync(readFileSync(url)).toString());
    const c = validateCareer(raw);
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
});
