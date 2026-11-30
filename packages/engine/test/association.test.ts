/**
 * Reprise 0.67 · lot 3 : association et communauté. Les supporters sont des organisations vivantes (responsable,
 * membres, caisse, revendications, mémoire), avec des gestes du président qui ont un effet moteur.
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { simOf } from '../src/sim/core.ts';
import { playDemo } from '../src/sim/demo.ts';
import {
  arbitrateOrgs, associationDaily, associationDetector, associationIncidentFactor, associationOf, consultOrg, fundOrgProject,
  meetOrg, ORG_NAME, refuseOrgClaim, tieBetween, type Org,
} from '../src/sim/association.ts';
import { cents } from '../src/money.ts';

const NOW = '2026-11-29T00:00:00Z';
const make = (club = 'genk', seed = 'lot3'): Career => newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Test', now: NOW });
const org = (c: Career, kind: Org['kind']) => associationOf(c).orgs.find((o) => o.kind === kind)!;
/** Force le passage mensuel suivant (sans avancer la date). */
function monthTick(c: Career) {
  associationOf(c).lastMonth = '0000-00';
  associationDaily(c);
}

describe('organisations de supporters', () => {
  it('six organisations aux noms génériques, avec un responsable, une caisse, une taille liée au public', () => {
    const c = make('antwerp');
    const st = associationOf(c);
    expect(st.orgs.map((o) => o.kind)).toEqual(['federation', 'ultras', 'abonnes', 'familles', 'anciens', 'benevoles']);
    for (const o of st.orgs) {
      expect(o.name).toBe(ORG_NAME[o.kind]);
      expect(o.leader.name).toMatch(/^\S+ .+/);
      expect(o.members).toBeGreaterThan(0);
      expect(o.leader.age).toBeGreaterThanOrEqual(26);
    }
    const small = make('dender');
    expect(org(c, 'federation').members).toBeGreaterThan(org(small, 'federation').members);
    // Déterministe à graine égale.
    expect(JSON.stringify(associationOf(make('antwerp')).orgs)).toBe(JSON.stringify(st.orgs));
  });

  it('les faits créent des revendications ; sans réponse, la confiance baisse et la tension monte', () => {
    const c = make();
    const f = c.world.finance[c.clubId]!;
    f.prices.matchday = cents(f.prices.matchday * 1.6);
    monthTick(c);
    const ab = org(c, 'abonnes');
    expect(ab.claims.some((x) => x.topic === 'prix')).toBe(true);
    expect(org(c, 'familles').claims.some((x) => x.topic === 'prix')).toBe(true);
    // Deux organisations qui portent la même revendication se rapprochent.
    expect(tieBetween(c, ab.id, org(c, 'familles').id)).toBeGreaterThan(42);
    const t0 = ab.trust, x0 = ab.tension;
    for (const k of ab.claims) k.since = '2000-01-01';
    monthTick(c);
    expect(ab.trust).toBeLessThan(t0);
    expect(ab.tension).toBeGreaterThan(x0);
  });

  it("l'humeur des organisations pèse sur l'affluence (±4 %)", () => {
    const c = make();
    for (const o of associationOf(c).orgs) o.trust = 100;
    monthTick(c);
    const hi = c.world.finance[c.clubId]!.communityAttendance!;
    for (const o of associationOf(c).orgs) o.trust = 0;
    monthTick(c);
    const lo = c.world.finance[c.clubId]!.communityAttendance!;
    expect(hi).toBeGreaterThan(1);
    expect(hi).toBeLessThanOrEqual(1.04);
    expect(lo).toBeLessThan(1);
    expect(lo).toBeGreaterThanOrEqual(0.96);
  });

  it('financer un groupe ultra : écriture au grand livre, gratitude, mais soupçon de récupération et jalousie', () => {
    const c = make();
    const ul = org(c, 'ultras');
    const fam = org(c, 'familles');
    const before = (c.world.ledger[c.clubId] ?? []).length;
    const tie0 = tieBetween(c, ul.id, fam.id);
    const treasury0 = ul.treasury;
    const msg = fundOrgProject(c, ul.id, 5_000);
    expect(msg).toMatch(/récupération/);
    const entry = c.world.ledger[c.clubId]!.slice(before).find((t) => t.label.includes(ul.name))!;
    expect(entry.category).toBe('operations');
    expect(entry.cash).toBeLessThan(0);
    expect(ul.treasury).toBeGreaterThan(treasury0);
    expect(ul.suspicion).toBeGreaterThanOrEqual(20);
    expect(ul.dependence).toBeGreaterThan(0);
    expect(tieBetween(c, ul.id, fam.id)).toBeLessThan(tie0);
    expect(simOf(c).journal.some((e) => e.kind === 'association-geste' && e.by === 'president')).toBe(true);
    expect(() => fundOrgProject(c, ul.id, 100)).toThrow();
  });

  it("une tribune divisée change de responsable à l'assemblée, puis se scinde ; le risque d'incident monte", () => {
    const c = make('antwerp');
    const ul = org(c, 'ultras');
    const first = ul.leader.name;
    ul.tension = 100; ul.suspicion = 60; ul.members = 600; ul.trust = 30;
    // Mois de l'assemblée.
    c.world.currentDate = `${c.world.currentDate.slice(0, 5)}${String(ul.assemblyMonth).padStart(2, '0')}-02`;
    monthTick(c);
    expect(ul.leader.name === first && ul.leader.id.endsWith('-1')).toBe(false);
    expect(ul.leader.line).toBe('dure');
    const j = simOf(c).journal;
    expect(j.some((e) => e.kind === 'association-election')).toBe(true);
    // La tension retombe après l'élection, sauf si elle reste au-dessus du seuil : on la relève pour la scission.
    delete ul.lastAssembly; ul.tension = 100;
    monthTick(c);
    const diss = associationOf(c).orgs.find((o) => o.kind === 'dissidents');
    expect(diss).toBeDefined();
    expect(diss!.splitFrom).toBe(ul.id);
    expect(tieBetween(c, diss!.id, ul.id)).toBeLessThanOrEqual(20);
    expect(associationIncidentFactor(c)).toBeGreaterThan(1.3);
  });

  it('consulter clôt le sujet pour trois mois ; refuser fait baisser la confiance ; arbitrer exige un conflit', () => {
    const c = make();
    const f = c.world.finance[c.clubId]!;
    f.prices.matchday = cents(f.prices.matchday * 1.6);
    monthTick(c);
    const ab = org(c, 'abonnes');
    const fam = org(c, 'familles');
    const t0 = ab.trust;
    consultOrg(c, ab.id, 'prix');
    expect(ab.claims.some((x) => x.topic === 'prix')).toBe(false);
    expect(fam.claims.some((x) => x.topic === 'prix')).toBe(false); // associé à la consultation
    expect(ab.trust).toBeGreaterThan(t0);
    monthTick(c);
    expect(ab.claims.some((x) => x.topic === 'prix')).toBe(false); // le sujet ne revient pas tout de suite
    const fed = org(c, 'federation');
    if (!fed.claims.length) fed.claims.push({ topic: 'ventes', since: c.world.currentDate });
    const topic = fed.claims[0]!.topic;
    const ft = fed.trust;
    refuseOrgClaim(c, fed.id, topic);
    expect(fed.trust).toBeLessThan(ft);
    const ul = org(c, 'ultras');
    expect(() => arbitrateOrgs(c, fed.id, ab.id)).toThrow(/conflit/);
    associationOf(c).ties[[ul.id, fam.id].sort().join('|')] = 20;
    arbitrateOrgs(c, fam.id, ul.id);
    expect(tieBetween(c, ul.id, fam.id)).toBe(32);
    meetOrg(c, ul.id);
    expect(() => meetOrg(c, ul.id)).toThrow(/déjà/);
  });

  it("une revendication restée sans réponse devient un dossier, et la décision a un effet", () => {
    const c = make();
    associationDaily(c);
    const ul = org(c, 'ultras');
    ul.trust = 30;
    ul.claims = [{ topic: 'ventes', since: '2000-01-01' }];
    const [d] = associationDetector.detect(c);
    expect(d).toBeDefined();
    expect(d!.title).toContain(ul.name);
    expect(d!.options.map((o) => o.id)).toEqual(['consulter', 'financer', 'refuser']);
    const fx = associationDetector.apply(c, { ...d!, id: 1 } as never, d!.options[0]!, 0.5);
    expect(fx[0]!.delta).toBe(7);
    expect(ul.claims).toEqual([]);
  });

  it('les bénévoles manquants le jour de match se paient en stewards', () => {
    const c = make('antwerp');
    associationDaily(c);
    const b = org(c, 'benevoles');
    b.members = 10; b.trust = 0;
    const home = c.season.fixtures.find((f) => f.homeId === c.clubId && f.date > c.world.currentDate)!;
    home.result = { home: 1, away: 0 } as never;
    const day = new Date(`${home.date}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 1);
    c.world.currentDate = day.toISOString().slice(0, 10);
    const before = (c.world.ledger[c.clubId] ?? []).length;
    associationDaily(c);
    const e = c.world.ledger[c.clubId]!.slice(before).find((t) => t.label.startsWith('Stewards payés'));
    expect(e).toBeDefined();
    expect(e!.cash).toBeLessThan(0);
  });

  it('sur 120 jours de jeu, les organisations vivent seules (journal, revendications, assemblées)', () => {
    const c = make('cercle-brugge', 'lot3-vie');
    playDemo(c, 120);
    const st = associationOf(c);
    expect(st.orgs.length).toBeGreaterThanOrEqual(6);
    const j = simOf(c).journal.filter((e) => e.kind.startsWith('association'));
    expect(j.length).toBeGreaterThan(0);
    expect(st.orgs.some((o) => o.memory.length > 0)).toBe(true);
    expect(c.world.finance[c.clubId]!.communityAttendance).toBeDefined();
  });
});
