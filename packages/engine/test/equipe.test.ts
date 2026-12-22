import { describe, expect, it } from 'vitest';
import { createPyramid } from '../src/pyramid/build.ts';
import { continuer, monEffectif, nouvellePartie, validerPartie } from '../src/partie/core.ts';
import { bancEnDirect, minuteOrdre, rejouerMatch, donnerOrdres, type OrdreJeu } from '../src/partie/direct.ts';
import { prochainRendezVous } from '../src/index.ts';
import { chercherStaff, encadrementJour, engager, membre, prolongerStaff, renvoyer, staffFinSaison } from '../src/partie/encadrement.ts';
import { equipeJour, faveurs, moralApresMatch, promesseTrahie } from '../src/partie/equipe.ts';
import { assurerJeunes, jeunesNouvelleSaison } from '../src/partie/jeunes.ts';
import { assurerMercato, ageDe, promettre, prospecter, proposer, sousCouleurs } from '../src/partie/mercato.ts';
import { accepterPosition, negociation, ouvrirNegoContrat, ouvrirNegoJoueur, proposerContrat, valeurOffre } from '../src/partie/negociation.ts';
import { assurerPro, contratDe } from '../src/partie/pro.ts';
import { assurerReserve, joueursReserve } from '../src/partie/reserve.ts';
import type { ModeGestion, Partie } from '../src/partie/types.ts';
import { assurerVestiaire, vestiaireJour } from '../src/partie/vestiaire.ts';
import { addDays } from '../src/world/dates.ts';

function partie(niveau = 7, mode: ModeGestion = 'president', seed = 'equipe'): Partie {
  const pyramid = createPyramid(seed);
  const s = Object.values(pyramid.series).find((x) => x.level === niveau && x.clubIds.filter((i) => !pyramid.clubs[i]!.reserveOf && !pyramid.clubs[i]!.u23).length > 8)!;
  const clubId = s.clubIds.filter((i) => !pyramid.clubs[i]!.reserveOf && !pyramid.clubs[i]!.u23)[5]!;
  return nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId, mode, bacASable: true, pyramid });
}
function jusquAuMatch(p: Partie): void {
  for (let i = 0; i < 60; i++) { const n = prochainRendezVous(p); if (n && n.date === p.date) return; continuer(p); }
  throw new Error('pas de match');
}

describe('vie de l’équipe', () => {
  it('une recrue conseillée puis signée reste au club quand le conseil expire', () => {
    const p = partie();
    prospecter(p);
    const m = assurerMercato(p);
    const c = m.candidats[0]!;
    m.conseil = { ...(m.conseil ?? {}), playerId: c.playerId, jusqua: addDays(p.date, 3) } as NonNullable<typeof m.conseil>;
    expect(proposer(p, c.playerId, 'titulaire', true).ok).toBe(true);
    expect(m.conseil).toBeUndefined();
    for (let i = 0; i < 4; i++) continuer(p);
    expect(p.players[c.playerId]).toBeDefined();
  }, 60_000);

  it('une partie abîmée par un joueur disparu se recharge et continue', () => {
    const p = partie();
    p.squads[p.clubId]!.push('fantome');
    const q = validerPartie(JSON.parse(JSON.stringify(p)));
    expect(q.squads[q.clubId]).not.toContain('fantome');
    expect(() => continuer(q)).not.toThrow();
  }, 60_000);

  it('le moral suit les résultats puis revient vers la normale', () => {
    const p = partie();
    const ids = new Set(p.squads[p.clubId]!);
    for (const j of monEffectif(p)) j.morale = 70;
    moralApresMatch(p, 0, 2, ids);
    expect(monEffectif(p)[0]!.morale).toBe(67);
    for (const j of monEffectif(p)) j.morale = 100;
    p.date = '2026-07-06';
    for (let i = 0; i < 20; i++) equipeJour(p);
    expect(monEffectif(p)[0]!.morale).toBeLessThan(75);
  });

  it('l’entraîneur tient compte d’une promesse, et une promesse trahie se paie', () => {
    const p = partie();
    const id = p.squads[p.clubId]![0]!;
    promettre(p, id, 'titulaire');
    expect(faveurs(p)[id]).toBeGreaterThan(0);
    for (let i = 0; i < 6; i++) p.matchs.push({ date: addDays(p.date, i + 1), homeId: p.clubId, awayId: 'x', seriesId: p.seriesId, round: i, result: { players: [] } } as unknown as Partie['matchs'][number]);
    expect(promesseTrahie(p, id)).toBe(true);
    const avant = p.players[id]!.morale = 70;
    p.date = '2026-10-05';
    equipeJour(p);
    expect(p.players[id]!.morale).toBeLessThan(avant - 8);
  });

  it('la réserve joue vraiment sa saison', () => {
    const p = partie(7);
    expect(joueursReserve(p).length).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < 400 && p.pyramid.year === 2026 && assurerReserve(p).matchs.length < 12; i++) continuer(p);
    const r = assurerReserve(p).matchs;
    expect(r.length).toBeGreaterThanOrEqual(12);
    expect(r.filter((m) => m.forfait).length).toBeLessThan(r.length / 3);
  }, 60_000);

  it('un capitaine parti est remplacé', () => {
    const p = partie();
    const v = assurerVestiaire(p);
    p.squads[p.clubId] = p.squads[p.clubId]!.filter((id) => id !== v.capitaine);
    vestiaireJour(p);
    expect(p.squads[p.clubId]).toContain(v.capitaine);
  });

  it('les adversaires se renouvellent au fil des saisons', () => {
    const p = partie(7);
    const age = () => { const l = Object.entries(p.squads).filter(([c]) => c !== p.clubId && p.pyramid.series[p.seriesId]!.clubIds.includes(c)).flatMap(([, ids]) => ids.map((id) => ageDe(p.players[id]!, p.date))); return l.reduce((a, b) => a + b, 0) / l.length; };
    const avant = age();
    for (let s = 0; s < 4; s++) { const y = p.pyramid.year; for (let i = 0; i < 500 && p.pyramid.year === y; i++) continuer(p); }
    expect(Math.abs(age() - avant)).toBeLessThan(2.5);
    for (const ids of Object.values(p.squads)) for (const id of ids) expect(p.players[id]).toBeDefined();
  }, 60_000);

  it('hors période, un joueur sous les couleurs d’un autre club ne signe pas', () => {
    const p = partie();
    prospecter(p);
    const c = assurerMercato(p).candidats[0]!;
    c.origine = Object.keys(p.squads).find((x) => x !== p.clubId)!;
    p.date = '2026-10-10';
    expect(sousCouleurs(p, c)).toBeTruthy();
    expect(proposer(p, c.playerId, 'titulaire', true).ok).toBe(false);
  });
});

describe('staff', () => {
  it('après quatre semaines d’intérim, le comité choisit un entraîneur', () => {
    const p = partie();
    const t1 = membre(p, 'entraineur')!;
    renvoyer(p, t1.id);
    const interim = p.coaches[p.clubId]!.tactics;
    for (let i = 0; i < 20; i++) { encadrementJour(p); p.date = addDays(p.date, 1); }
    expect(membre(p, 'entraineur')).toBeUndefined();
    expect(p.coaches[p.clubId]!.tactics).toBe(interim); // l'intérim ne baisse pas de semaine en semaine
    for (let i = 0; i < 12; i++) { encadrementJour(p); p.date = addDays(p.date, 1); }
    expect(membre(p, 'entraineur')).toBeDefined();
  });

  it('un engagement non prolongé s’arrête en juin, un engagement prolongé continue', () => {
    const p = partie();
    const t1 = membre(p, 'entraineur')!;
    t1.mensuel = 300; t1.fin = '2027-06-30'; t1.competence = 1;
    const q = JSON.parse(JSON.stringify(p)) as Partie;
    p.pyramid.year = 2027;
    staffFinSaison(p, 'maintien');
    expect(membre(p, 'entraineur')).toBeUndefined();
    q.date = '2027-02-01';
    let ok = false;
    for (let i = 0; i < 4 && !ok; i++) { ok = prolongerStaff(q, t1.id).ok; q.date = addDays(q.date, 31); }
    expect(ok).toBe(true);
    q.pyramid.year = 2027;
    staffFinSaison(q, 'maintien');
    expect(membre(q, 'entraineur')).toBeDefined();
  });

  it('engager quelqu’un remplace la personne en place', () => {
    const p = partie();
    chercherStaff(p, 'entraineur');
    const c = p.encadrement!.candidats[0]!;
    expect(engager(p, c.id, c.exigence).ok).toBe(true);
    expect(p.encadrement!.membres.filter((m) => m.poste === 'entraineur')).toHaveLength(1);
  });
});

describe('jeunes', () => {
  it('les enfants montent d’une catégorie et l’école finit par sortir des jeunes', () => {
    const p = partie(9);
    const cats = assurerJeunes(p).equipes.map((e) => e.cat);
    expect(cats).not.toContain('U17');
    for (let a = 0; a < 6; a++) { p.pyramid.year++; for (const e of p.jeunes!.equipes) if (e.enfants < 12) e.enfants = 12; jeunesNouvelleSaison(p, false); }
    expect(p.jeunes!.equipes.map((e) => e.cat)).toContain('U17');
    expect(p.jeunes!.equipes[0]!.enfants).toBeGreaterThan(0);
  });
});

describe('contrats pro', () => {
  it('salaire, durée et prime se négocient', () => {
    const p = partie(1);
    p.date = '2026-07-10';
    prospecter(p);
    const c = assurerMercato(p).candidats[0]!;
    const cle = `joueur:${c.playerId}`;
    ouvrirNegoJoueur(p, c.playerId, 'titulaire');
    const n = negociation(p, cle);
    if (n) {
      const r = proposerContrat(p, cle, { salaire: n.position, annees: 3, prime: n.position * 6 });
      if (r.ok) expect(contratDe(p, c.playerId)!.fin).toBe('2029-06-30');
    }
    expect(valeurOffre({ salaire: 1000, annees: 4, prime: 0 }, 32)).toBeGreaterThan(valeurOffre({ salaire: 1000, annees: 1, prime: 0 }, 32));
    expect(valeurOffre({ salaire: 1000, annees: 2, prime: 2400 }, 26)).toBeGreaterThan(1000);
  });

  it('prolonger par la négociation change la fin du contrat', () => {
    const p = partie(1);
    const id = p.squads[p.clubId]![0]!;
    contratDe(p, id)!.fin = '2027-06-30';
    expect(ouvrirNegoContrat(p, id).ok).toBe(true);
    const n = negociation(p, `contrat:${id}`)!;
    const demande = n.position;
    expect(accepterPosition(p, n.cle).ok).toBe(true);
    expect(assurerPro(p).contrats[id]).toEqual({ salaire: demande, fin: '2029-06-30' });
  });
});

describe('ordres pendant le match', () => {
  it('un ordre ne change pas ce qui s’est déjà passé, et le match joué est celui qu’on a vu', () => {
    const p = partie(7, 'total');
    jusquAuMatch(p);
    const base = rejouerMatch(p, [], 'calme')!;
    const cote = base.homeId === p.clubId ? 'home' : 'away';
    const { terrain, banc, restants } = bancEnDirect(p, base, 30);
    expect(restants).toBe(5);
    const entre = banc.find((id) => p.players[id]!.position !== 'GK')!;
    const sort = terrain.find((id) => p.players[id]!.position !== 'GK')!;
    const quand = minuteOrdre(32);
    const ordres: OrdreJeu[] = [{ minute: quand, type: 'remplacement', sort, entre }, { minute: quand, type: 'consigne', consigne: 'attaquer' }];
    const vu = rejouerMatch(p, ordres, 'calme')!;
    expect(vu.result.events.filter((e) => e.minute < quand)).toEqual(base.result.events.filter((e) => e.minute < quand));
    expect(vu.result.events.some((e) => e.type === 'sub' && e.side === cote && e.onId === entre && e.minute === quand)).toBe(true);
    // Le banc décide : plus de changement tactique automatique de notre côté.
    expect(vu.result.events.filter((e) => e.type === 'sub' && e.side === cote && e.reason === 'tactical')).toHaveLength(1);
    donnerOrdres(p, ordres, 'calme');
    const joue = continuer(p).match!;
    expect(joue.result.events).toEqual(vu.result.events);
    expect(p.terrain!.ordres).toBeUndefined();
  }, 60_000);
});
