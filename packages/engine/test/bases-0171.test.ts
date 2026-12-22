import { describe, expect, it } from 'vitest';
import { continuer, nouvellePartie, squadStrength } from '../src/partie/core.ts';
import { ECART_NOYAU } from '../src/partie/equipe.ts';
import { assurerJeunes, formateurActif, jeunesJour } from '../src/partie/jeunes.ts';
import type { Partie } from '../src/partie/types.ts';
import { createPyramid, LEVEL_STRENGTH } from '../src/pyramid/build.ts';
import { applySeasonMoves, rangHabituel } from '../src/pyramid/moves.ts';
import { addDays } from '../src/world/dates.ts';

function partie(niveau: number, seed = 'bases'): Partie {
  const pyramid = createPyramid(seed);
  const normal = (i: string) => !pyramid.clubs[i]!.reserveOf && !pyramid.clubs[i]!.u23;
  const s = Object.values(pyramid.series).find((x) => x.level === niveau && x.clubIds.filter(normal).length > 8)!;
  return nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.filter(normal)[5]!, mode: 'president', bacASable: true, pyramid });
}
const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

describe('adversaires sur dix ans', () => {
  it('une division ne monte pas de niveau avec les années', () => {
    for (const niveau of [2, 5, 8]) {
      const p = partie(niveau);
      for (let a = 0; a < 10; a++) { const y = p.pyramid.year; for (let i = 0; i < 600 && p.pyramid.year === y; i++) continuer(p); }
      const serie = p.pyramid.series[p.seriesId]!;
      const eux = moyenne(serie.clubIds.filter((i) => i !== p.clubId).map((i) => squadStrength(p, i)));
      expect(Math.abs(eux - LEVEL_STRENGTH[serie.level]! - ECART_NOYAU)).toBeLessThan(0.8);
    }
  }, 120_000);

  it('hors de la série du joueur, chaque division garde son niveau et sa hiérarchie', () => {
    const pyr = createPyramid('dix-ans');
    const force = (n: number) => moyenne(Object.values(pyr.series).filter((s) => s.level === n).flatMap((s) => s.clubIds.map((i) => pyr.clubs[i]!.strength)));
    const avant = [1, 2, 3, 5, 7, 9].map(force);
    const grand = [...pyr.series.PRO1!.clubIds].sort((a, b) => pyr.clubs[b]!.strength - pyr.clubs[a]!.strength)[0]!;
    for (let a = 0; a < 10; a++) applySeasonMoves(pyr, 'dix-ans', new Set());
    [1, 2, 3, 5, 7, 9].map(force).forEach((f, i) => expect(Math.abs(f - avant[i]!)).toBeLessThan(0.8));
    expect(rangHabituel(pyr.clubs[grand]!, 1)).toBeGreaterThan(LEVEL_STRENGTH[1]!);
  });
});

describe('parent formateur', () => {
  const semaines = (p: Partie, n: number) => { p.date = '2026-08-31'; for (let i = 0; i < n; i++) { jeunesJour(p); p.date = addDays(p.date, 7); } };

  it('dans un petit club, un parent prend une équipe restée sans formateur', () => {
    const p = partie(9);
    const e = assurerJeunes(p).equipes[2]!;
    p.vie!.benevoles = p.vie!.benevoles.filter((b) => b.id !== e.formateur);
    e.formateur = null; e.enfants = 14;
    for (let i = 0; i < 20 && !formateurActif(p, e); i++) { e.enfants = 14; p.date = addDays('2026-08-31', i * 7); jeunesJour(p); }
    expect(formateurActif(p, e)).toBe(true);
    expect(p.vie!.benevoles.find((b) => b.id === e.formateur)!.profil).toBe('parent');
    expect(p.nouvelles.some((n) => n.texte.includes('la prend en main'))).toBe(true);
  });

  it('pas de parent quand un formateur est libre, ni dans un club professionnel', () => {
    const p = partie(9);
    const e = assurerJeunes(p).equipes[2]!;
    e.formateur = null; // son formateur devient libre
    const n = p.vie!.benevoles.length;
    semaines(p, 15);
    expect(p.vie!.benevoles.length).toBe(n);
    const q = partie(2);
    const f = assurerJeunes(q).equipes[2]!;
    q.vie!.benevoles = q.vie!.benevoles.filter((b) => b.id !== f.formateur);
    f.formateur = null;
    semaines(q, 15);
    expect(f.formateur).toBeNull();
  });

  it('l’école d’un club de P4 finit par sortir des jeunes', () => {
    const p = partie(9);
    let sortis = 0;
    for (let a = 0; a < 8; a++) { const y = p.pyramid.year; for (let i = 0; i < 600 && p.pyramid.year === y; i++) continuer(p); sortis += p.jeunes!.pepites.length; }
    expect(sortis).toBeGreaterThan(0);
  }, 120_000);
});
