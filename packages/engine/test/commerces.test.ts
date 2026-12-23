import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
import type { Partie } from '../src/index.ts';

function partie(seed: string, n: number): Partie {
  const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!;
  const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, pyramid } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < 4; i++) E.continuer(p); E.assurerVie(p).caisse += 20_000; return p;
}
const sponsors = (p: Partie, n: number) => { const v = E.assurerVie(p); v.sponsors = Array.from({ length: n }, (_, i) => ({ id: `t${i}`, nom: `Maison ${i}`, montant: 400 + i, saison: p.pyramid.year, jusqua: p.pyramid.year + 1, emplacement: 'panneau' as const })); };

describe('les commerçants et leurs patrons', () => {
  it('trois visites, la bonne manière ouvre la porte, et la rue se repose', () => {
    const p = partie('com', 8), rue = E.rueCommercante(p); expect(rue).toHaveLength(5); expect(new Set(rue.map((c) => c.nom)).size).toBe(5);
    for (const [i, c] of rue.slice(0, 3).entries()) { const h = E.humeurCommerce(p, c.id); if (i === 2) { expect(E.aborderCommerce(p, c.id, h === 'foot' ? 'calme' : 'foot').ok).toBe(false); continue; } expect(E.aborderCommerce(p, c.id, h).ok).toBe(true); expect(E.demanderCommerce(p, c.id, i ? 'avantage' : 'lot').ok).toBe(true); }
    expect(E.obstacleTournee(p)).toMatch(/jours/); expect(p.commerces!.lots).toBe(1); expect(E.lotsTombola(p)).toBeCloseTo(1.08, 5); expect(E.lotsTombola(p)).toBe(1); p.date = E.addDays(p.date, 28); expect(E.obstacleTournee(p)).toBeNull();
  });
  it('la carte de membre se vend peu à peu', () => {
    const p = partie('com2', 8); expect(E.obstacleCarte(p)).toMatch(/avantage/); for (const c of E.rueCommercante(p).slice(0, 3)) c.avantage = true; expect(E.membresPrevus(p, 5)).toBeGreaterThan(E.membresPrevus(p, 12)); expect(E.lancerCarte(p, 8, 1).ok).toBe(true);
    for (let i = 0; i < 80; i++) E.continuer(p, 1); const k = E.carteEnCours(p)!; expect(k.membres).toBe(E.membresPrevus(p, 8)); expect(k.gain).toBe(k.membres * 8 - E.COUT_CARTE);
  });
  it('une table parfaite existe toujours', () => {
    const p = partie('com3', 8); expect(E.obstacleCercle(p)).not.toBeNull(); sponsors(p, 6); expect(E.fonderCercle(p, 180).ok).toBe(true); p.date = E.addDays(p.date, 10); expect(E.tablePossible(p)).toBe(true);
    const l = E.convivesTable(p), perms = (a: number[]): number[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((q) => [x, ...q]))), bon = perms([0, 1, 2, 3, 4, 5]).find((q) => { const n = E.noterTable(l, q); return n.affaires.length === 3 && !n.froids.length; }); expect(bon).toBeDefined();
    const m = p.commerces!.cercle!.membres; expect(E.tenirTable(p, bon!).ok).toBe(true); expect(p.commerces!.cercle!.membres).toBe(m + 1); expect(E.tablePossible(p)).toBe(false); expect(E.assurerVie(p).sponsors.filter((s) => s.visibilite).length).toBe(3);
  });
  it('la journée des sponsors, une fois par an', () => {
    const p = partie('com4', 8); sponsors(p, 5); expect(E.obstacleJournee(p)).toMatch(/mai/); p.date = '2027-05-20'; expect(E.obstacleJournee(p)).toBeNull(); const l = E.tireursJournee(p); expect(l).toHaveLength(5); expect(l[0]!.vrai).toBe(false); expect(l.some((t) => t.vrai)).toBe(true);
    expect(E.finirJournee(p, l.map((t) => t.id)).ok).toBe(true); expect(E.assurerVie(p).sponsors.every((s) => s.fidele && s.visibilite === 2)).toBe(true); expect(E.obstacleJournee(p)).toMatch(/prochain/);
  });
});
