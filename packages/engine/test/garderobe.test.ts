import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
import type { Partie } from '../src/index.ts';

function partie(seed: string, n: number): Partie {
  const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!;
  const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, pyramid } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < 4; i++) E.continuer(p); E.assurerVie(p).caisse += 20_000; return p;
}

describe('la garde-robe', () => {
  it('un maillot extérieur se distingue, plaît et se vend', () => {
    const p = partie('gar', 8), c1 = p.pyramid.clubs[p.clubId]!.colors[0], m = E.motifDuKop(p); expect(E.attraitMaillot(p, 'maillot')).toBe(1); expect(E.jugerExterieur(p, 'uni', c1, c1).refus).toMatch(/arbitre/);
    const l = E.TISSUS.flatMap((a) => E.TISSUS.map((b) => ({ a: a.hex, b: b.hex, ...E.jugerExterieur(p, m, a.hex, b.hex) }))).filter((x) => !x.refus).sort((a, b) => b.note - a.note), x = l[0]!; expect(x.note).toBeGreaterThanOrEqual(8); expect(l.at(-1)!.note).toBeLessThan(x.note);
    expect(E.commanderExterieur(p, m, x.a, x.b).ok).toBe(true); expect(E.commanderExterieur(p, m, x.a, x.b).ok).toBe(false); expect(E.attraitMaillot(p, 'maillot')).toBe(1); p.date = E.addDays(p.date, 14); expect(E.exterieurLivre(p)?.base).toBe(x.a); expect(E.attraitMaillot(p, 'maillot')).toBeGreaterThan(1.2); expect(E.attraitMaillot(p, 'mug')).toBe(1);
  });
  it('le maillot d’époque joue un match, puis passe sous le marteau', () => {
    for (const n of [8, 1]) {
      const p = partie(`retro${n}`, n), c = E.coutRetro(p); expect(E.commanderRetro(p, E.epoqueAimee(p)).ok).toBe(true); expect(E.obstacleRetro(p)).not.toBeNull(); for (let i = 0; i < 120 && !E.venteRetroOuverte(p); i++) E.continuer(p, 1);
      const v = E.venteRetroOuverte(p)!; expect(v.lots).toHaveLength(4); expect(E.retroPorte(p, p.garderobe!.retro!.porte!)).toBe(p.garderobe!.retro!.epoque); for (const l of v.lots) { expect(E.mainsLevees(l, E.departEnchere(p))).toBeGreaterThan(1); expect(E.mainsLevees(l, l.offres[0]! + 1)).toBe(0); }
      const r = E.finirVenteRetro(p, v.lots.map((l) => l.offres[1]!)); expect(r.ok).toBe(true); const t = p.garderobe!.retro!.recette!; expect(t).toBeGreaterThan(c * .8); expect(t).toBeLessThan(c * 2.6); expect(E.venteRetroOuverte(p)).toBeNull();
    }
  });
  it('les colis : juste, oublié, cassé, ou partis sans vous', () => {
    const p = partie('web', 8), s = E.assurerSupporters(p); expect(E.ouvrirWeb(p, true).ok).toBe(true); for (const a of ['echarpe', 'bonnet', 'mug', 'maillot'] as const) s.boutique.stock[a] = 60;
    for (let i = 0; i < 40 && !E.colisAPreparer(p).length; i++) E.continuer(p, 1); const w = p.garderobe!.web!, c = E.colisAPreparer(p)[0]!, note = w.note; expect(w.recette).toBeGreaterThan(-60);
    expect(E.verifierColis(c, c.articles, true)).toBeNull(); expect(E.verifierColis({ ...c, articles: ['mug'], fragile: true }, ['mug'], false)).toBe('casse'); expect(E.verifierColis(c, [], true)).toBe('manque'); expect(E.verifierColis(c, [...c.articles, 'bonnet'], true)).toBe('trop');
    expect(E.envoyerColis(p, c.id, c.articles, true).defaut).toBeNull(); expect(w.note).toBeGreaterThan(note); for (let i = 0; i < 60; i++) E.continuer(p, 1); expect(w.envoyes).toBeGreaterThan(4); expect(w.colis.length).toBeLessThanOrEqual(E.MAX_COLIS);
  });
});
