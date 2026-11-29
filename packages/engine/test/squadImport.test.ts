import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { importSquads } from '../src/world/squadImport.ts';
import { abilityAt } from '../src/world/positions.ts';

describe('Import de vrais effectifs (CSV privé)', () => {
  it('remplace les joueurs générés et garde les contrats', () => {
    const w = createCareerWorld('csv');
    const first = w.players[w.clubs.standard!.playerIds[0]!]!;
    const contract = first.contract;
    const csv = 'club;prenom;nom;poste;naissance;note;potentiel\nstandard;Jean;Dupont;G;03/04/1998;70;75\nStandard de Liège;Ali;Martin;BU;2004-01-02;12;\ninconnu;A;B;ST;;;\nstandard;X;Y;ZZ;;;';
    const r = importSquads(w, csv);
    expect(r.players).toBe(2);
    expect(r.clubs).toEqual(['standard']);
    expect(r.errors.length).toBe(2);
    expect(first).toMatchObject({ firstName: 'Jean', lastName: 'Dupont', position: 'GK', birthDate: '1998-04-03' });
    expect(first.contract).toEqual(contract);
    expect(Math.abs(abilityAt(first.attributes, 'GK') - 14)).toBeLessThan(1);
    expect(first.potential).toBeGreaterThanOrEqual(14.9);
    const c = newCareer({ world: w, clubId: 'standard', presidentName: 'T', now: '2026-11-29T00:00:00Z' });
    expect(c.world.players[first.id]!.lastName).toBe('Dupont');
  });

  it('refuse un en-tête invalide', () => {
    expect(importSquads(createCareerWorld('csv'), 'a;b\n1;2').errors[0]).toContain('En-tête');
  });
});
