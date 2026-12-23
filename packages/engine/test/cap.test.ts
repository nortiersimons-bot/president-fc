import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
import type { Partie } from '../src/index.ts';

const copie = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
function partie(seed: string, n = 8, jours = 6): Partie {
  const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!;
  const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, pyramid } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < jours; i++) E.continuer(p, 1); E.assurerVie(p).caisse += 20_000; return p;
}
const jusquA = (p: Partie, f: () => boolean) => { for (let i = 0; i < 800 && !f(); i++) E.continuer(p, 1); };

describe('voir loin', () => {
  it('le cap est jugé chaque été, et l’élan suit', () => {
    const p = partie('cap'); expect(E.capOuvert(p)).toBe(true); expect(E.elanCap(p)).toBe(0); expect(E.fixerCap(p, 'ecole').ok).toBe(true); expect(E.fixerCap(p, 'ecole').ok).toBe(false); expect(E.elanCap(p)).toBeGreaterThan(0); p.cap!.cap!.base = 5; const an = p.pyramid.year; jusquA(p, () => (p.cap?.cap?.etapes.length ?? 0) > 0);
    expect(p.pyramid.year).toBe(an + 1); expect(p.cap!.cap!.etapes[0]!.tenu).toBe(true); expect(p.cap!.bornes).toBe(1); const e = E.elanCap(p); expect(e).toBeGreaterThan(E.CAPS.ecole.force); p.cap!.cap!.etapes[0]!.tenu = false; expect(E.elanCap(p)).toBe(0);
    const v = E.assurerVie(p).comite.confiance; expect(E.fixerCap(p, 'stade').ok).toBe(true); expect(E.assurerVie(p).comite.confiance).toBeLessThan(v); expect(p.cap!.cap!.etapes).toHaveLength(0);
  });
  it('les buts vont dans le bon sens et se disent', () => { const p = partie('buts'); for (const c of Object.keys(E.CAPS) as E.Cap[]) { const b = E.mesureCap(p, c); expect(c === 'monter' ? E.butCap(c, b, 5) < b : E.butCap(c, b, 5) > b).toBe(true); expect(E.direBut(p, c, E.butCap(c, b, 5))).toMatch(/\d/); } expect(E.direBut(p, 'monter', 141)).toMatch(/^1er en /); });
  it('les dix jetons sont payés chaque mois et changent le club', () => {
    const p = partie('jetons'); expect(E.fixerBudget(p, { equipe: 6, jeunes: 6, stade: 0, fetes: 0 }).ok).toBe(false); expect(E.fixerBudget(p, { equipe: 0, jeunes: 0, stade: 0, fetes: 10 }).ok).toBe(true); const q = copie(p); q.cap!.budget!.jetons.fetes = 0; for (const x of [p, q]) for (let i = 0; i < 70; i++) E.continuer(x, 1);
    expect(p.cap!.budget!.payes.fetes).toBe(E.valeurJeton(p) * 20); expect(E.assurerSupporters(p).humeur).toBeGreaterThan(E.assurerSupporters(q).humeur); expect(E.forceBocal(10)).toBeLessThan(E.forceBocal(5) * 2);
    expect(E.fixerBudget(p, { equipe: 5, jeunes: 0, stade: 0, fetes: 5 }).ok).toBe(true); expect(E.fixerBudget(p, { equipe: 0, jeunes: 0, stade: 0, fetes: 5 }).ok).toBe(false); E.assurerVie(p).caisse = -5000; const n = p.cap!.budget!.sautes; jusquA(p, () => p.cap!.budget!.sautes > n); expect(p.cap!.budget!.sautes).toBeGreaterThan(n);
  });
  it('les ficelles relient une décision à ses effets, le film garde les changements', () => {
    const p = partie('film'); E.acquerir(p, 'plaques', 'Match des anciens'); const f = E.ficelles(p); expect(f.some((x) => x.quoi === 'Match des anciens' && x.effets.length > 0)).toBe(true); expect(p.cap!.images).toHaveLength(1); expect(E.filmPret(p)).toBe(false); E.assurerStade(p).installations.tribune.niveau = 2; expect(E.filmPret(p)).toBe(true); expect(E.leFilm(p)).toHaveLength(2);
    jusquA(p, () => p.date.endsWith('-01')); expect(p.cap!.images).toHaveLength(2); for (let i = 0; i < 40; i++) E.continuer(p, 1); expect(p.cap!.images).toHaveLength(2);
  });
  it('sans cap ni budget, rien ne bouge', () => { const p = partie('rien', 8, 60); expect(p.cap!.cap).toBeUndefined(); expect(p.cap!.budget).toBeUndefined(); expect(E.elanCap(p)).toBe(0); });
});
