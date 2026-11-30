import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newOwnerCareer, validateCareer } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { me, ownerState, sellClub, clubEquityValue } from '../src/owner.ts';
import { ageOn, familyOf, ownerAge, transmissionPlan, transmitToChild } from '../src/ownerFamily.ts';

type C = ReturnType<typeof newOwnerCareer>;
const start = (country = 'BEL', profile: 'heritier' | 'famille' | 'entrepreneur' = 'famille') => {
  const world = createCareerWorld(`famille-${country}`, 2026, country);
  const clubId = country === 'BEL' ? 'mechelen' : world.divisions.find((d) => d.simulated)!.clubIds[2]!;
  return newOwnerCareer({ world, clubId, name: 'Alex Martin', now: '2026-11-29T00:00:00Z', profile, route: 'rachat', difficulty: 'confortable' });
};
const adult = (c: C) => familyOf(c).children.find((x) => ageOn(x.birthYear, c.world.currentDate) >= 18)!;
function until(c: C, date: string) {
  for (let g = 0; g < 300 && c.world.currentDate < date && c.phase === 'season'; g++) {
    advance(c, { kind: 'date', date });
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  }
}

describe('famille et passage de relais (0.50)', () => {
  it('le propriétaire a un âge et des enfants, de façon reproductible', () => {
    const a = start(), b = start();
    expect(familyOf(a)).toEqual(familyOf(b));
    expect(ownerAge(a)).toBeGreaterThanOrEqual(50);
    expect(familyOf(a).children.length).toBeGreaterThanOrEqual(1);
    expect(familyOf(a).children[0]!.name).toMatch(/ Martin$/);
    expect(adult(a)).toBeDefined();
  });

  it('un enfant mineur ne peut pas reprendre le club', () => {
    const c = start('BEL', 'heritier');
    const f = familyOf(c);
    f.children.push({ id: 'petit', name: 'Petit Martin', birthYear: 2016 });
    const p = transmissionPlan(c, 'petit', 0.2);
    expect(p.ok).toBe(false);
    expect(() => transmitToChild(c, 'petit', 0.2)).toThrow(/majeur/);
  });

  it('Belgique : donation de l’entreprise familiale à 0 %, la partie continue avec l’enfant', () => {
    const c = start('BEL');
    const o = ownerState(c);
    const child = adult(c);
    const p = transmissionPlan(c, child.id, 0.3);
    expect(p.reliefLabel).toMatch(/entreprise familiale/);
    // Seule la fortune donnée paie 3 %.
    expect(p.duty).toBe(Math.round(Math.max(0, p.total - p.clubPart) * 0.03));
    expect(p.keepYears).toBe(3);
    transmitToChild(c, child.id, 0.3);
    expect(o.name).toBe(child.name);
    expect(me(o).label).toBe(child.name);
    expect(familyOf(c).predecessors).toHaveLength(1);
    expect(familyOf(c).keep?.until.slice(0, 4)).toBe('2029');
    expect(ownerAge(c)).toBe(p.childAge);
    until(c, '2027-02-02');
    expect(c.phase).toBe('season');
    const back = validateCareer(JSON.parse(JSON.stringify(c)));
    expect(back.owner!.name).toBe(child.name);
  });

  it('France : pacte Dutreil (75 % exonérés) après deux ans de détention, repris si l’enfant vend trop tôt', () => {
    const c = start('FRA');
    const o = ownerState(c);
    const child = adult(c);
    expect(transmissionPlan(c, child.id, 0.5).reliefLabel).toBeNull(); // club acheté il y a moins de 2 ans
    o.acquiredOn = '2024-06-01';
    const p = transmissionPlan(c, child.id, 0.5);
    expect(p.reliefLabel).toBe('Pacte Dutreil');
    expect(p.relief).toBeGreaterThan(0);
    expect(p.keepYears).toBe(6);
    transmitToChild(c, child.id, 0.5);
    const cash0 = o.cash;
    sellClub(c, 'un fonds', Math.round(clubEquityValue(c)));
    expect(o.tx.some((t) => /Reprise de l’avantage fiscal/.test(t.label))).toBe(true);
    expect(o.cash).toBeLessThan(cash0 + Math.round(clubEquityValue(c)));
  });

  it('Mexique : pas de droits sur une donation en ligne directe', () => {
    const c = start('MEX');
    const p = transmissionPlan(c, adult(c).id, 1);
    expect(p.duty).toBe(0);
  });

  it('message du notaire aux âges clés', () => {
    const c = start('FRA');
    familyOf(c).birthYear = 2027 - 65;
    until(c, '2027-01-02');
    expect(c.inbox.some((m) => m.title === 'Vous avez 65 ans' && /réduits de moitié/.test(m.body))).toBe(true);
  });
});
