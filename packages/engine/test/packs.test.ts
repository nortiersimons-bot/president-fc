import { describe, expect, it } from 'vitest';
import { advance, closeSeason, createCareerWorld, newCareer, selectableClubs, validateCareer, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { boardOf } from '../src/board.ts';
import { PACKS, type PackCountry } from '../src/world/packs.ts';
import { bindWorld, displayIso, frDate, seasonName } from '../src/world/context.ts';
import { modelledRevenueEuros } from '../src/finance/calibrate.ts';
import { daysBetween } from '../src/world/dates.ts';
import { COUNTRIES } from '../src/world/geo.ts';
import { cents, currencySymbol, formatEuros } from '../src/money.ts';

const COUNTRY_CODES = Object.keys(PACKS) as PackCountry[];

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) {
    if (p.kind === 'staff-renewal') decide(c, p.id, { action: 'accept' });
    else if (p.kind === 'staff-poach') decide(c, p.id, { action: 'option', optionId: 'refuse' });
    else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options[0]!.id });
    else decide(c, p.id, { action: 'accept' });
  }
}

function playSeason(c: Career): void {
  for (let g = 0; g < 400; g++) {
    boardOf(c).confidence = Math.max(boardOf(c).confidence, 60);
    const r = advance(c, { kind: 'date', date: '2099-01-01' }, 31);
    if (r.stoppedBecause === 'season-end') return;
    expect(c.phase).not.toBe('ended');
    resolveAll(c);
  }
  throw new Error('Saison bloquée');
}

describe('Packs de ligue (3C)', () => {
  it('les six pays des packs sont jouables dans la liste des pays', () => {
    for (const code of COUNTRY_CODES) expect(COUNTRIES[code]!.status).toBe('jouable');
    expect(COUNTRIES.BEL!.status).toBe('jouable');
  });

  for (const country of COUNTRY_CODES) {
    it(`${country} : vrais clubs, noms locaux, échelle économique et calendrier réel`, () => {
      const p = PACKS[country];
      const world = createCareerWorld(`pack-${country}`, 2026, country);
      bindWorld(world);
      expect(world.country).toBe(country);
      const d1 = world.divisions.find((d) => d.level === 1)!;
      expect(d1.name).toBe(p.league);
      expect(d1.clubIds.length).toBe(p.clubs.length);
      expect(d1.clubIds).toContain(`${country.toLowerCase()}-${p.clubs[0]!.id}`);
      for (const id of d1.clubIds) expect(world.clubs[id]!.country).toBe(country);
      // Le plus fort indicateur réel donne le plus haut niveau d'effectif.
      expect(world.clubs[`${country.toLowerCase()}-${p.clubs[0]!.id}`]!.reputation).toBeGreaterThan(world.clubs[`${country.toLowerCase()}-${p.clubs.at(-1)!.id}`]!.reputation);
      // Les noms viennent surtout du pays de la ligue.
      const players = d1.clubIds.flatMap((id) => world.clubs[id]!.playerIds.map((x) => world.players[x]!));
      const domestic = players.filter((x) => x.nationality === namesOf(country)).length / players.length;
      expect(domestic).toBeGreaterThan(0.5);
      // Produits modélisés de la ligue : en moyenne la cible du pack (à 10 % près).
      const rev = d1.clubIds.map((id) => { const c = world.clubs[id]!; const m = modelledRevenueEuros(1, c.reputation, c.stadiumCapacity); return m.tv + m.sponsor + m.tickets + m.extras; });
      const avg = rev.reduce((s, x) => s + x, 0) / rev.length;
      // Comptes en devise locale (3D) : la cible en euros convertie au taux réel du début de partie.
      expect(world.currency ?? 'EUR').toBe(COUNTRIES[country]!.currency);
      expect(Math.abs(avg / (p.revenuePerClub.euros * (world.economy?.unit ?? 1)) - 1)).toBeLessThan(0.1);
      expect(formatEuros(cents(100_000_00))).toContain(currencySymbol(COUNTRIES[country]!.currency));
      // Première journée affichée : la date réelle (au plus tard le samedi suivant).
      const c = newCareer({ world, clubId: selectableClubs(world)[0]!.club.id, presidentName: 'Test', now: '2026-11-30T00:00:00Z' });
      const first = c.season.fixtures.map((f) => f.date).sort()[0]!;
      const gap = daysBetween(p.firstMatch(2026), displayIso(first));
      expect(gap).toBeGreaterThanOrEqual(-1);
      expect(gap).toBeLessThanOrEqual(7);
      // Coupe nationale réelle depuis 0.48 (aucune au Mexique) ; coupes d'Europe en France (0.54), continentales ailleurs (0.52).
      expect(c.season.cup.rounds.length > 0).toBe(country !== 'MEX');
      expect(!!c.season.europe).toBe(country === 'FRA');
      expect(!!c.season.continental).toBe(country !== 'FRA');
    });
  }

  it('affiche les dates et la saison réelles d’un championnat sur l’année civile', () => {
    const world = createCareerWorld('pack-cal', 2026, 'ARG');
    bindWorld(world);
    expect(seasonName(2026)).toBe('2027');
    expect(frDate('2026-07-24')).toBe('22/01/2027');
    bindWorld(createCareerWorld('pack-cal-fr', 2026, 'FRA'));
    expect(seasonName(2026)).toBe('2026-27');
    expect(frDate('2026-08-21')).toBe('21/08/2026');
  });

  it('enchaîne deux saisons au Japon (trois relégués) et reste identique après sauvegarde', () => {
    const world = createCareerWorld('pack-jpn', 2026, 'JPN');
    const pick = selectableClubs(world)[2]!;
    const a = newCareer({ world, clubId: pick.club.id, presidentName: 'Test', now: '2026-11-30T00:00:00Z' });
    boardOf(a).confidence = 100;
    playSeason(a);
    const s1 = closeSeason(a);
    expect(s1.relegated.length).toBe(3);
    expect(s1.promoted.length).toBe(3);
    const b = validateCareer(JSON.parse(JSON.stringify(a)));
    playSeason(a);
    playSeason(b);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  }, 120_000);

  it('Liga MX : pas de relégation ; Argentine : aller simple et clásicos', () => {
    const mx = createCareerWorld('pack-mx', 2026, 'MEX');
    const c = newCareer({ world: mx, clubId: selectableClubs(mx)[5]!.club.id, presidentName: 'Test', now: '2026-11-30T00:00:00Z' });
    playSeason(c);
    const s = closeSeason(c);
    expect(s.relegated).toEqual([]);
    const ar = createCareerWorld('pack-ar', 2026, 'ARG');
    const d = newCareer({ world: ar, clubId: selectableClubs(ar)[0]!.club.id, presidentName: 'Test', now: '2026-11-30T00:00:00Z' });
    const n = ar.divisions.find((x) => x.level === 1)!.clubIds.length;
    // Format 2027 : aller simple et journée des clásicos (30 journées).
    expect(d.season.fixtures.filter((f) => f.competitionId.startsWith("D1-")).length).toBe((n * n) / 2);
  }, 120_000);

  it('une partie belge reste belge', () => {
    const w = createCareerWorld('pack-bel');
    expect(w.country).toBeUndefined();
    expect(w.economy).toBeUndefined();
    expect(w.divisions.map((d) => d.id)).toEqual(['D1', 'D2', 'N1']);
  });
});

function namesOf(country: PackCountry): string {
  return { FRA: 'France', ARG: 'Argentine', MEX: 'Mexique', MAR: 'Maroc', JPN: 'Japon', NZL: 'Nouvelle-Zélande' }[country];
}
