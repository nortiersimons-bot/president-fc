import { describe, expect, it } from 'vitest';
import {
  affluenceDetail, arriveeFoule, attraitZone, assurerSupporters, assurerVie, besoinGobelets, bilanFoule, ACCUEIL_HABITUEL, capacite, choisirGobelets, choisirStade, continuer, createPyramid, coutGobelets, coutZone, fanzonePossible, fouleZone,
  gobeletsAProposer, grandMatchDuJour, installerZone, jourDeMatch, lavageMain, loyerCamion, nouvellePartie, parTerre, prevoirGobelets, prochainMatchCoupe, prochainRendezVous, stadeAChoisir, stadeLoue, zoneDuJour, type Partie, type PlanZone,
} from '../src/index.ts';

const partie = (niv: number, seed = 'public'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
  return nouvellePartie({ seed, presidentNom: 'Test', mode: 'president', pyramid, clubId: s.clubIds[0]!, bacASable: false } as never);
};
const jusqu = (p: Partie, ok: (p: Partie) => boolean, max = 400): boolean => { for (let i = 0; i < max; i++) { if (ok(p)) return true; continuer(p, 1); } return ok(p); };
const PLEIN: PlanZone = ['bar', 'musique', 'jeux', 'frites', 'gaufres'];

describe('la fan-zone', () => {
  it('la pluie vide la place, et cinq fois la même chose n’attire pas cinq fois plus', () => {
    expect(attraitZone(PLEIN, 'soleil')).toBeGreaterThan(attraitZone(PLEIN, 'pluie') * 1.8);
    expect(attraitZone(['frites', 'frites', 'frites', 'frites', 'frites'], 'nuages')).toBeLessThan(attraitZone(['frites', 'burger', 'gaufres', null, null], 'nuages'));
    const f = fouleZone(PLEIN, 'soleil'); expect(f[0]).toBeLessThan(0.15); expect(Math.max(...f)).toBeGreaterThan(0.35); expect(f.at(-1)).toBe(0);
  });
  it('se prépare une fois, rapporte des loyers et fait venir du monde', () => {
    let vus = 0;
    for (const niv of [8, 5, 1]) for (const seed of ['z1', 'z2']) {
      const p = partie(niv, seed); if (!jusqu(p, (x) => !!fanzonePossible(x))) continue; const x = fanzonePossible(p)!, avant = affluenceDetail(p, x.adversaire, x.date).demande, c = coutZone(p, PLEIN, x.attendus), caisse = assurerVie(p).caisse;
      expect(c.frais).toBeGreaterThan(0); expect(c.loyers).toBeGreaterThan(0); expect(installerZone(p, [null, null, null, null, null]).ok).toBe(false); expect(installerZone(p, PLEIN).ok).toBe(true);
      expect(assurerVie(p).caisse).toBe(caisse - c.frais); expect(fanzonePossible(p)).toBeNull(); expect(affluenceDetail(p, x.adversaire, x.date).demande).toBeGreaterThan(avant);
      if (jusqu(p, (y) => y.date === x.date && jourDeMatch(y), 8)) { const g = grandMatchDuJour(p); if (g) expect(bilanFoule(arriveeFoule(g, ACCUEIL_HABITUEL)).retard).toBeLessThanOrEqual(bilanFoule(arriveeFoule({ ...g, tot: 0 }, ACCUEIL_HABITUEL)).retard); continuer(p, 1); }
      expect(zoneDuJour(p, x.date)).toBeTruthy(); expect(p.nouvelles.some((n) => n.date === x.date && /^Fan-zone :/.test(n.texte))).toBe(true); vus++;
    }
    expect(vus).toBeGreaterThan(3);
  }, 60_000);
  it('un camion déçu paie moins la fois suivante', () => { const p = partie(8), a = loyerCamion(p, 300); p.camions = -2; expect(loyerCamion(p, 300)).toBeLessThan(a); p.camions = 2; expect(loyerCamion(p, 300)).toBeGreaterThan(a); });
});

describe('un club professionnel tiré en coupe', () => {
  const tirage = (seed: string) => { const p = partie(5, seed); jusqu(p, (x) => !!prochainMatchCoupe(x)); const n = prochainMatchCoupe(p); if (!n) return null; const pro = Object.values(p.pyramid.series).find((s) => s.level === 1)!.clubIds[0]!; n.paire.home = p.clubId; n.paire.away = pro; if (n.date <= p.date) return null; return { p, n, pro }; };
  it('chez soi c’est plein et brûlant, ailleurs il y a plus de monde', () => {
    const a = tirage('c1')!, b = tirage('c1')!; const x = stadeAChoisir(a.p)!; expect(x.demande).toBeGreaterThan(x.places); expect(x.louer.capacite).toBeGreaterThan(x.places); expect(x.louer.cout).toBeGreaterThan(900);
    const h = assurerSupporters(a.p).humeur; expect(choisirStade(a.p, false).ok).toBe(true); expect(assurerSupporters(a.p).humeur).toBeGreaterThan(h); expect(stadeAChoisir(a.p)).toBeNull(); expect(stadeLoue(a.p, a.pro)).toBeNull();
    const caisse = assurerVie(b.p).caisse; expect(choisirStade(b.p, true).ok).toBe(true); expect(assurerVie(b.p).caisse).toBe(caisse - x.louer.cout);
    expect(affluenceDetail(a.p, a.pro, a.n.date).total).toBe(capacite(a.p)); expect(affluenceDetail(b.p, b.pro, b.n.date).total).toBeGreaterThan(capacite(b.p));
    const avant = assurerVie(b.p).derniereAffluence; expect(jusqu(b.p, (y) => y.matchs.some((m) => m.date === b.n.date), 90)).toBe(true);
    expect(b.p.nouvelles.some((z) => /^Stade loué :/.test(z.texte))).toBe(true); expect(assurerVie(b.p).derniereAffluence).toBeLessThanOrEqual(Math.max(avant, capacite(b.p)));
  }, 60_000);
});

describe('les gobelets', () => {
  it('la caution fait revenir les gobelets et vide le sol', () => {
    const p = partie(6), c = (caution: 0 | 1 | 2) => prevoirGobelets(p, { club: true, caution, lavage: 'societe' }, 200);
    expect(c(0).perdus).toBeGreaterThan(c(1).perdus * 1.8); expect(c(1).perdus).toBeGreaterThan(c(2).perdus); expect(c(1).net).toBeGreaterThan(c(0).net);
    expect(parTerre(null)).toBe(1); expect(parTerre({ club: true, caution: 1, lavage: 'societe' })).toBeLessThan(0.1);
  });
  it('se choisissent une fois, s’usent match après match, et se rachètent', () => {
    const p = partie(6); expect(jusqu(p, gobeletsAProposer)).toBe(true); expect(lavageMain(p)).toBe(true);
    const x = { club: true, caution: 1, lavage: 'benevoles' } as const; expect(coutGobelets(p, x)).toBeGreaterThan(50); expect(choisirGobelets(p, x).ok).toBe(true); expect(gobeletsAProposer(p)).toBe(false); expect(p.gobelets!.stock).toBe(besoinGobelets(p));
    for (let i = 0; i < 60; i++) continuer(p, 1); expect(p.gobelets!.stock).toBeLessThan(besoinGobelets(p)); expect(p.gobelets!.dernier!.perdus).toBeGreaterThan(0);
    const c = coutGobelets(p, x); expect(c).toBeGreaterThan(0); expect(choisirGobelets(p, x).ok).toBe(true); expect(coutGobelets(p, x)).toBe(0); expect(prochainRendezVous(p)).toBeTruthy();
  }, 60_000);
  it('un grand club ne lave pas à la main', () => { const p = partie(1); expect(choisirGobelets(p, { club: true, caution: 1, lavage: 'benevoles' }).ok).toBe(false); expect(prevoirGobelets(p, { club: true, caution: 1, lavage: 'machine' }, 12000).net).toBeGreaterThan(0); });
});
