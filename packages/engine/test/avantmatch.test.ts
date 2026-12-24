import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.u23)!, mode: 'president', bacASable: false, pyramid }); return p; };
const jusqua = (p: E.Partie, f: () => unknown, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
/** Pose l'événement sur le prochain match à domicile, à `jours` du coup d'envoi. */
const avant = (p: E.Partie, jours: number, dom = true) => jusqua(p, () => { const n = E.prochainMatch(p); return n && p.matchs.length >= 2 && !E.prochainRendezVous(p)!.coupe && (n.homeId === p.clubId) === dom && E.daysBetween(p.date, n.date) === jours; });
const adverse = (p: E.Partie) => { const n = E.prochainMatch(p)!; return n.homeId === p.clubId ? n.awayId : n.homeId; };

describe('avant le coup d’envoi', () => {
  it('le car : trois places au choix, et la panne se pousse', () => {
    const p = partie('car', 3); expect(jusqua(p, () => E.carPossible(p))).toBe(true); const qui = E.passagersCar(p), t = qui.find((x) => x.cle === 'triste')!; p.players[t.id!]!.morale = 30; const id = E.passagersCar(p).find((x) => x.cle === 'triste')!.id!, a = copie(p), b = copie(p), amb = E.assurerVestiaire(p).ambiance = 50;
    expect(E.finirCar(p, ['triste', 'coach', 'cartes', 'chauffeur'], null).ok).toBe(true); expect(p.avantMatch!.car!.places).toHaveLength(3); expect(p.players[id]!.morale).toBeGreaterThan(38); expect(p.vestiaire!.ambiance).toBeGreaterThan(amb); expect(E.carPossible(p)).toBe(false); expect(E.finirCar(p, [], null).ok).toBe(false);
    E.finirCar(a, [], 5); E.finirCar(b, [], 1); const f = (x: E.Partie) => x.squads[x.clubId]!.reduce((s, i) => s + x.players[i]!.fatigue, 0); expect(f(b)).toBeGreaterThan(f(a));
  }, 60_000);
  it('le pari : le résultat dit qui paie, payer ou fuir se voit', () => {
    let gagne = false, perdu = false; for (let k = 0; k < 14 && !(gagne && perdu); k++) {
      const p = partie(`pari${k}`, 6); expect(avant(p, 4)).toBe(true); const adv = adverse(p), match = E.prochainMatch(p)!.date; p.avantMatch = { pari: { match, adv, expire: match, etat: 'propose' }, appel: match }; expect(E.repondrePari(p, 'echarpe').ok).toBe(true); jusqua(p, () => p.matchs.at(-1)!.date === match, 9); const m = p.matchs.at(-1)!, d = m.result.homeGoals - m.result.awayGoals;
      if (!d) { expect(p.avantMatch.pari).toBeUndefined(); continue; } expect(E.pariAPayer(p)!.etat).toBe(d > 0 ? 'gagne' : 'perdu'); const q = copie(p); expect(E.payerPari(p).ok).toBe(true); expect(E.pariAPayer(p)).toBeNull();
      if (d > 0) { gagne = true; expect(E.echarpeRivale(p)).toBeNull(); } else { perdu = true; expect(E.echarpeRivale(p)).toBe(adv); for (let i = 0; i < 9; i++) E.continuer(p, 1); expect(E.echarpeRivale(p)).toBeNull(); jusqua(q, () => !q.avantMatch!.pari, 14); expect(q.entourage!.liens[`club:${adv}`]!).toBeLessThan(p.entourage!.liens[`club:${adv}`]!); }
    } expect(gagne && perdu).toBe(true);
  }, 120_000);
  it('les policiers : le bon plan suffit, le lundi déplace vraiment le match', () => {
    const p = partie('police', 2); expect(avant(p, 5)).toBe(true); const n = E.prochainMatch(p)!, adv = adverse(p); p.avantMatch = { police: { match: n.date, k: n.round - 1, adv }, policeVue: p.date }; const l = copie(p), s = copie(p), rien = copie(p), b = E.besoinsPolice(p); for (const x of b) expect(x.reduce((a, c) => a + c, 0)).toBeLessThanOrEqual(E.EQUIPES_POLICE);
    expect(E.repondrePolice(p, 'plan', [[6, 0, 0, 0], [0, 6, 0, 0], [6, 0, 0, 0]]).ok).toBe(false); expect(E.policeEnCours(p)).not.toBeNull(); expect(E.repondrePolice(p, 'plan', b).ok).toBe(true); expect(E.risquePolice(p, adv)).toBeLessThan(1); expect(E.affluenceDetail(p, adv).demande).toBe(E.affluenceDetail(rien, adv).demande);
    expect(E.repondrePolice(s, 'seuls').ok).toBe(true); expect(E.affluenceDetail(s, adv).demande).toBeLessThan(E.affluenceDetail(rien, adv).demande);
    const r = E.repondrePolice(l, 'lundi'); expect(r.ok).toBe(true); const d = l.avantMatch!.police!.date!; expect(E.prochainMatch(l)!.date).toBe(d); jusqua(l, () => l.date > d, 14); expect(l.matchs.filter((m) => m.round === n.round && m.seriesId === l.seriesId).map((m) => m.date)).toEqual([d]);
  }, 90_000);
  it('la grève : la soupe fait passer le car, ou le match se joue un autre soir', () => {
    const p = partie('greve', 6); expect(avant(p, 0)).toBe(true); const n = E.prochainMatch(p)!; p.avantMatch = { greve: { match: p.date, k: n.round - 1 }, greveVue: p.date }; const q = copie(p), a = p.jourMatch!.affluence; expect(E.grevePossible(p)).toBe(true); expect(E.passerRondPoint(p, 8).ok).toBe(true); expect(p.jourMatch!.affluence).toBeGreaterThan(a); expect(E.grevePossible(p)).toBe(false); expect(E.continuer(p, 1).match).toBeDefined();
    const d = E.reportGreve(q); expect(d).not.toBeNull(); expect(E.passerRondPoint(q, null).ok).toBe(true); expect(E.prochainMatch(q)!.date).toBe(d); jusqua(q, () => q.date > d!, 9); expect(q.matchs.at(-1)!.date).toBe(d);
  }, 60_000);
  it('ces événements arrivent d’eux-mêmes, et les laisser passer ne casse rien', () => {
    const vus = new Set<string>(); for (let k = 0; k < 10 && vus.size < 3; k++) { const p = partie(`seul${k}`, k % 2 ? 2 : 6); for (let i = 0; i < 330; i++) { E.continuer(p, 1); if (E.pariPropose(p)) vus.add('pari'); if (E.policeEnCours(p)) vus.add('police'); if (E.grevePossible(p)) vus.add('greve'); } } expect([...vus].sort()).toEqual(['greve', 'pari', 'police']);
  }, 240_000);
});
