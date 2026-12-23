import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
const partie = (seed: string, n = 8) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'president', pyramid, bacASable: false } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < 6; i++) E.continuer(p, 1); E.assurerVie(p).caisse = 60_000; return p; };
const jusqua = (p: E.Partie, f: () => boolean, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); expect(f()).toBe(true); };
describe('les gamins du club', () => {
  it('quatre enfants, un souci, le bon mot redonne envie et laisse un souvenir', () => {
    const p = partie('ga1'); expect(E.assurerGamins(p).liste).toHaveLength(4); jusqua(p, () => !!E.gaminEnSouci(p)); const g = E.gaminEnSouci(p)!, r = E.rencontreGamin(p, g.id)!; expect(r.parent).toMatch(/^[A-Z][a-zé-]+ /); const e = g.envie; for (const t of ['ecouter', 'rire', 'promettre'] as const) { const q = JSON.parse(JSON.stringify(p)) as E.Partie; expect(E.parlerGamin(q, g.id, t).ok).toBe(true); expect(q.gamins!.liste.find((x) => x.id === g.id)!.envie).toBeGreaterThan(e); } E.parlerGamin(p, g.id, 'ecouter'); expect(E.gaminEnSouci(p)).toBeNull(); expect(E.motPossible(p, g)).toBe(false);
  });
  it('le samedi matin se vit une fois', () => { const p = partie('ga2'); jusqua(p, () => E.samediPossible(p)); const m = E.matchDuSamedi(p); expect(m.buts[0]).toBeGreaterThan(0); expect(E.passerSamedi(p, 6).ok).toBe(true); expect(E.samediPossible(p)).toBe(false); });
  it('il manque des places : on appelle, on conduit, ou on achète un minibus', () => {
    const p = partie('ga3'); jusqua(p, () => !!E.trajetEnCours(p)); const t = E.trajetEnCours(p)!; expect(t.enfants - t.places).toBeGreaterThanOrEqual(4); expect(E.reglerTrajet(p, 'parents', 0).ok).toBe(false); expect(E.reglerTrajet(p, 'minibus').ok).toBe(false); expect(E.appelerParent(p, 0)).toEqual(E.appelerParent(p, 0));
    expect(E.acheterMinibus(p).ok).toBe(true); expect(E.reglerTrajet(p, 'minibus').ok).toBe(true); expect(E.trajetEnCours(p)).toBeNull();
  });
  it('la Saint-Nicolas se paie au nombre d’enfants, une fois par an', () => { const p = partie('ga4'); jusqua(p, () => E.nicolasPossible(p)); expect(E.prixSac(p, 'ballons')).toBeGreaterThan(E.prixSac(p, 'mandarines')); expect(E.feterNicolas(p, 'sachets', 'moi').ok).toBe(true); expect(E.nicolasPossible(p)).toBe(false); });
  it('les années passent : ils changent de catégorie, puis frappent à la porte de la première', () => {
    const p = partie('ga5'), g = E.assurerGamins(p).liste[0]!, c = E.catGamin(p, g); g.ne = `${p.pyramid.year - 18}-03-02`; g.fille = false; g.don = 8; const autre = p.gamins!.liste[1]!, c2 = E.catGamin(p, autre); expect(['U7', 'U9']).toContain(c); E.gaminsNouvelleSaison(p); expect(E.assurerJeunes(p).pepites.some((x) => x.id === `pe-${g.id}`)).toBe(true); expect(p.gamins!.liste.length).toBeGreaterThanOrEqual(4); p.pyramid.year += 2; expect(E.CATEGORIES.indexOf(E.catGamin(p, autre))).toBe(E.CATEGORIES.indexOf(c2) + 1);
  });
});
