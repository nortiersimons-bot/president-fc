import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { OWNERS, ownerOf } from '../src/world/owners.ts';
import { BOARD_RULES, boardMonthly, boardOf, fundingNeed, objectiveFor, requestFunding } from '../src/board.ts';
import { allowedDeficitShare, licenceStatus, LICENCE_CALENDAR } from '../src/licence.ts';
import { overdraftTolerance } from '../src/finance/ledger.ts';
import { setTransferListed } from '../src/transfer/president.ts';
import { executeTransfer, sellingWeight } from '../src/transfer/market.ts';
import { cents } from '../src/money.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

/** Avance jusqu'à la date en tranchant chaque dossier par sa première option. */
function until(c: Career, date: string): void {
  for (let g = 0; g < 1000 && c.world.currentDate < date && c.phase === 'season'; g++) {
    advance(c, { kind: 'date', date });
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  }
}

function start(clubId: string, seed = 'actionnaire'): Career {
  return newCareer({ world: createCareerWorld(seed), clubId, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
}

describe('Actionnaires réels', () => {
  it('chaque fiche correspond à un club du jeu et cite au moins une source datée', () => {
    const world = createCareerWorld('owners');
    for (const [id, o] of Object.entries(OWNERS)) {
      expect(world.clubs[id], id).toBeDefined();
      expect(o.sources.length, id).toBeGreaterThan(0);
      for (const s of o.sources) expect(s, id).toMatch(/\d{4}/);
    }
  });

  it('une équipe U23 dépend de l’actionnaire du club parent, un club sans données n’en a pas', () => {
    expect(ownerOf('jong-genk', 'genk')!.kind).toBe('association');
    expect(ownerOf('zulte-waregem')).toBeNull();
  });
});

describe('Actionnaire et président', () => {
  it('fixe un objectif d’après l’effectif et une enveloppe tirée des sources', () => {
    const c = start('standard');
    const b = boardOf(c);
    expect(b.confidence).toBe(BOARD_RULES.start);
    expect(b.objective).toEqual(objectiveFor(c));
    // SDL Holding : apport publié de 28,7 M€ (L'Avenir, 06/06/2025).
    expect(b.envelopeEuros).toBe(28_700_000);
    expect(b.envelopeBasis).toMatch(/L’Avenir/);
    expect(c.inbox.some((m) => m.body.includes('SDL Holding'))).toBe(false);
  });

  it('refuse un apport pour des dettes qui n’existent pas, accorde celui qui couvre des dettes échues', () => {
    const c = start('standard');
    const f = c.world.finance[c.clubId]!;
    expect(requestFunding(c, 'dettes', 1_000_000).granted).toBe(0);
    f.cash = cents(-overdraftTolerance(f) - 200_000_000);
    const need = fundingNeed(c).debts;
    expect(need).toBeGreaterThanOrEqual(2_000_000);
    const r = requestFunding(c, 'dettes', need);
    expect(r.granted).toBe(need);
    expect(f.cash).toBeGreaterThanOrEqual(-overdraftTolerance(f));
    // Un apport prévu dans l'enveloppe votée coûte peu (4 points pour l'enveloppe entière, lot H).
    expect(boardOf(c).confidence).toBeLessThanOrEqual(BOARD_RULES.start);
    expect(boardOf(c).confidence).toBeGreaterThanOrEqual(BOARD_RULES.start - 1);
  });

  it('pendant la saison de grâce, la confiance ne descend pas sous le seuil de renvoi', () => {
    const c = start('standard');
    boardOf(c).confidence = BOARD_RULES.dismissal + 1;
    c.world.finance[c.clubId]!.cash = cents(-overdraftTolerance(c.world.finance[c.clubId]!) - 100_000_000);
    expect(boardMonthly(c)).toBe(false);
    expect(boardOf(c).confidence).toBe(BOARD_RULES.dismissal);
    expect(c.phase).toBe('season');
  });

  it('démet le président quand la confiance tombe sous le seuil, et le temps s’arrête', () => {
    const c = start('standard');
    boardOf(c).since = c.season.year - 2; // mandat commencé deux saisons plus tôt : plus de grâce
    boardOf(c).confidence = BOARD_RULES.dismissal + 1;
    c.world.finance[c.clubId]!.cash = cents(-overdraftTolerance(c.world.finance[c.clubId]!) - 100_000_000);
    expect(boardMonthly(c)).toBe(true);
    expect(c.phase).toBe('ended');
    expect(c.ended!.reason).toMatch(/actionnaire principal/);
    expect(advance(c, { kind: 'day' }).days).toBe(0);
  });
});

describe('Licence', () => {
  it('suit la règle de 2024 sur les fonds propres : 20 % d’amélioration par an jusqu’en 2028', () => {
    expect(allowedDeficitShare(2024)).toBeCloseTo(0.8);
    expect(allowedDeficitShare(2026)).toBeCloseTo(0.4);
    expect(allowedDeficitShare(2028)).toBe(0);
  });

  it('retire 3 points au contrôle de mars si des dettes échues restent impayées', () => {
    const c = start('standard');
    c.autoFunding = false;
    const f = c.world.finance[c.clubId]!;
    until(c, `${c.season.year + 1}-03-01`);
    expect(c.phase).toBe('season');
    f.cash = cents(-overdraftTolerance(f) - 500_000_000);
    until(c, `${c.season.year + 1}-${LICENCE_CALENDAR.interimCheck}`);
    const pen = (c.season.penalties ?? []).filter((p) => p.clubId === c.clubId);
    expect(pen.map((p) => p.points)).toContain(3);
    expect(licenceStatus(c.world, c.season, c.clubId).required).toBeLessThanOrEqual(0);
  });
});

describe('Liste des transferts', () => {
  it('le président inscrit un joueur, la mention disparaît à la vente', () => {
    const c = start('genk');
    const id = c.world.clubs[c.clubId]!.playerIds[0]!;
    setTransferListed(c, id, true);
    expect(c.world.players[id]!.transferListed).toBe(true);
    executeTransfer(c.world, { playerId: id, toClubId: null, fee: cents(100_000_000), wageMonthly: cents(0), years: 0, abroadBuyer: 'un club anglais' });
    expect(c.world.players[id]!.transferListed).toBeUndefined();
  });

  it('les clubs vendeurs dans leurs comptes attirent plus d’acheteurs étrangers', () => {
    expect(sellingWeight('club-brugge')).toBeGreaterThan(sellingWeight('charleroi'));
    expect(sellingWeight('genk')).toBeGreaterThan(1);
    expect(sellingWeight('club-inconnu')).toBe(1);
  });
});

describe('Actionnaires des clubs de l’ordinateur', () => {
  it('apportent au plus leur enveloppe de la saison, comme celui du joueur', async () => {
    const { aiOwnerFunds, aiEnvelopeLeft, envelopeFor } = await import('../src/finance/ownerFunding.ts');
    const world = createCareerWorld('enveloppe-ia');
    const env = envelopeFor(world.clubs['antwerp']!).euros;
    // Antwerp : perte publiée de 12,2 M€ au 30/06/2024, majorée de 10 %.
    expect(env).toBe(13_400_000);
    expect(aiOwnerFunds(world, 'antwerp', 50_000_000, 'test')).toBe(env);
    expect(aiEnvelopeLeft(world, 'antwerp')).toBe(0);
    expect(aiOwnerFunds(world, 'antwerp', 1_000_000, 'test')).toBe(0);
  });
});
