import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, pendingDecisions } from '../src/career.ts';
import { effectiveAnnual, partnersDaily, totalPartners } from '../src/finance/partners.ts';
import { commercialDaily } from '../src/staff/commercial.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { setInvolvement } from '../src/involvement.ts';
import { addDays } from '../src/world/dates.ts';

const NOW = '2026-11-29T00:00:00Z';

describe('Partenariats', () => {
  const world = createCareerWorld('partners-test');

  it('reprend les vrais partenaires et répartit le total commercial calé sur les comptes', () => {
    const f = world.finance['club-brugge']!;
    const shirt = f.partners!.find((c) => c.kind === 'shirt')!;
    expect(shirt.partner).toBe('Betsson.sport');
    expect(shirt.annual).toBe(4_000_000 * 100);
    expect(shirt.estimated).toBe(false);
    // Partenaire de paris : contrat arrêté à la veille de l'interdiction légale (01/01/2028).
    expect(shirt.end).toBe('2027-12-31');
    expect(world.finance['union-sg']!.partners!.find((c) => c.kind === 'shirt')!.partner).toBe('Orange');
    expect(world.finance.gent!.partners!.find((c) => c.kind === 'naming')!.stadiumName).toBe('Planet Group Arena');
    for (const id of ['club-brugge', 'standard', 'westerlo', 'beerschot']) {
      const fi = world.finance[id]!;
      expect(fi.sponsorAnnual).toBe(totalPartners(world, world.clubs[id]!, fi));
      expect(fi.partners!.find((c) => c.kind === 'local')!.annual).toBeGreaterThan(0);
    }
    // Sans source, pas de nom inventé.
    expect(world.finance.westerlo!.partners!.find((c) => c.kind === 'shirt')!.partner).toBeNull();
  });

  it('arrête les contrats de paris au 1er janvier 2028 et réduit les versements restants', () => {
    const w = createCareerWorld('partners-ban');
    const club = w.clubs['club-brugge']!;
    const f = w.finance['club-brugge']!;
    const gambling = f.partners!.find((c) => c.gamblingLinked)!;
    expect(gambling.partner).toBe('Betsson.sport');
    // Le contrat de Circus Daily au Standard s'achève normalement le 30/06/2027.
    expect(w.finance.standard!.partners!.find((c) => c.gamblingLinked)!.end).toBe('2027-06-30');
    const before = f.sponsorAnnual;
    w.currentDate = '2028-01-01';
    const ended = partnersDaily(w, club, f, '2028-01-01');
    expect(ended.map((c) => c.partner)).toEqual(['Betsson.sport']);
    expect(f.sponsorAnnual).toBe(before - gambling.annual);
    expect(f.partnersEnded!.at(-1)!.reason).toContain('jeux de hasard');
  });

  it('applique la clause de descente', () => {
    const w = createCareerWorld('partners-releg');
    const club = w.clubs.kortrijk!;
    const shirt = w.finance.kortrijk!.partners!.find((c) => c.kind === 'shirt')!;
    club.divisionId = w.divisions.find((d) => d.level === 2)!.id;
    expect(effectiveAnnual(w, club, shirt)).toBe(Math.round(shirt.annual * 0.7));
  });

  it('le directeur commercial apporte les offres avant l’échéance, et le président signe', () => {
    const c = newCareer({ world: createCareerWorld('partners-career'), clubId: 'union-sg', presidentName: 'Test', now: NOW });
    setInvolvement(c, 'quotidien');
    const f = c.world.finance['union-sg']!;
    const kit = f.partners!.find((x) => x.kind === 'kit')!;
    kit.end = '2027-06-30';
    c.world.currentDate = addDays(kit.end, -121);
    expect(c.world.currentDate).toBe('2027-03-01');
    commercialDaily(c);
    const p = pendingProposals(c).find((x) => x.kind === 'sponsor-offer' && x.data.kind === 'kit')!;
    expect(p).toBeTruthy();
    expect(p.options.length).toBeGreaterThanOrEqual(3);
    expect(p.options.some((o) => o.label.startsWith('O’Neills'))).toBe(true);
    expect(pendingDecisions(c).some((m) => m.proposalId === p.id)).toBe(true);
    const msg = decide(c, p.id, { action: 'option', optionId: p.options[0]!.id });
    expect(msg).toContain('Contrat signé');
    const signed = f.partners!.filter((x) => x.kind === 'kit').find((x) => x.start === '2027-07-01')!;
    expect(signed.end >= '2028-06-30').toBe(true);
    // Le contrat signé ne compte pas avant le 1er juillet.
    expect(totalPartners(c.world, c.world.clubs['union-sg']!, f)).toBe(f.partners!.filter((x) => x.start <= '2027-03-01' && x.end >= '2027-03-01').reduce((s, x) => s + effectiveAnnual(c.world, c.world.clubs['union-sg']!, x), 0));
  });

  it('dans son mandat, le directeur commercial signe seul ; le nom du stade reste au président', () => {
    const c = newCareer({ world: createCareerWorld('partners-mandate'), clubId: 'genk', presidentName: 'Test', now: NOW });
    const f = c.world.finance.genk!;
    const shirt = f.partners!.find((x) => x.kind === 'shirt')!;
    shirt.end = '2027-06-30';
    shirt.annual = 100_000 as typeof shirt.annual; // contrat actuel très bas : toute offre dépasse 95 %
    c.world.currentDate = '2027-03-01';
    commercialDaily(c);
    expect(pendingProposals(c).some((x) => x.kind === 'sponsor-offer' && x.data.kind === 'shirt')).toBe(false);
    expect(c.proposals.some((x) => x.kind === 'sponsor-offer' && x.status === 'auto-executed')).toBe(true);
  });
});
