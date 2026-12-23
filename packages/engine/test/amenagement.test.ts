import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
import { facteurDecor } from '../src/partie/decor.ts';
const partie = (seed: string, n = 8) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.u23)!, mode: 'president', pyramid, bacASable: false, guide: false } as never); E.assurerVie(p).caisse += 20_000; return p; };
const jusqua = (p: E.Partie, f: () => boolean, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); expect(f()).toBe(true); };
describe('le site façonné par le président', () => {
  it('ne rien toucher ne change rien', () => { const p = partie('am0'); expect(facteurDecor(p, 'pils')).toBe(1); expect(p.site).toBeUndefined(); });
  it('déménager la buvette : on paie, on attend sous la tente, puis on vend plus', () => {
    const p = partie('am1'); E.assurerVie(p).caisse = 200_000; const { cout, jours } = E.prixDeplacer(p, 'buvette'), a = E.assurerVie(p).caisse;
    expect(E.demenager(p, 'buvette', 'coin').ok).toBe(false); expect(E.demenager(p, 'buvette', 'milieu').ok).toBe(true); expect(E.assurerVie(p).caisse).toBe(a - cout); expect(facteurDecor(p, 'pils')).toBeLessThan(1); expect(E.demenager(p, 'parking', 'ecart').ok).toBe(false);
    jusqua(p, () => !p.site!.travaux, jours + 3); expect(E.planDuSite(p).buvette).toBe('milieu'); expect(facteurDecor(p, 'pils')).toBeCloseTo(1.08); expect(E.demenager(p, 'parking', 'ecart').ok).toBe(true);
  });
  it('la salle : un meuble se paie une fois, se déplace, et les habitués ont un avis', () => {
    const p = partie('am2'); E.assurerVie(p).caisse = 20_000; const h = E.habituesSalle(p); expect(h).toHaveLength(3); const m = h.find((x) => !E.MEUBLES_SALLE[x.aime].mural)!.aime;
    expect(E.meublerSalle(p, 'mur', 'kicker').ok).toBe(false); const r = E.meublerSalle(p, 'coin', m); expect(r.ok).toBe(true); expect(r.qui!.aime).toBe(m); const c = E.assurerVie(p).caisse; expect(E.meublerSalle(p, 'milieu', m).ok).toBe(true); expect(E.assurerVie(p).caisse).toBe(c); expect(E.salleDe(p)).toEqual({ milieu: m }); expect(E.charmeSalle(p)).toBeGreaterThan(0.01);
    expect(E.meublerSalle(p, 'milieu', null).ok).toBe(true); expect(E.charmeSalle(p)).toBe(0);
  });
  it('la tonte : la veille d’un match à domicile, une fois, et la ligne tordue reste', () => {
    const p = partie('am3'); jusqua(p, () => E.tonteAFaire(p)); const e = p.stade!.installations.terrain; e.etat = 60; const r = E.passerTonte(p, 1, Array.from({ length: 72 }, () => 1.6)); expect(r.ok).toBe(true); expect(e.etat).toBe(67); expect(r.tordu).toBeGreaterThan(1.1); expect(E.tonteAFaire(p)).toBe(false); expect(E.lignesDuPresident(p)).toHaveLength(72);
    for (let i = 0; i < 20 && E.lignesDuPresident(p); i++) E.continuer(p, 1); expect(E.lignesDuPresident(p)).toBeNull();
  });
  it('le chantier des bénévoles : moins cher, plus lent, plus rapide si on vient poser des briques', () => {
    const p = partie('am4'); E.assurerVie(p).caisse = 900_000; for (const b of E.assurerVie(p).benevoles) b.motivation = 80; while (E.assurerVie(p).benevoles.length < 6) E.assurerVie(p).benevoles.push({ id: `x${E.assurerVie(p).benevoles.length}`, nom: 'Jo Test', role: 'terrain', motivation: 80 });
    const i = (['tribune', 'vestiaires', 'buvette'] as const).find((x) => E.devis(p, x))!, d = E.devis(p, i)!; expect(E.chantierPossible(p, 'eclairage')).toBe(false); expect(E.lancerProjet(p, i, true).ok).toBe(true); const pr = E.projetsEnCours(p)[0]!; expect(pr.partClub).toBe(Math.round(d.partClub * E.PART_BENEVOLES)); pr.subside = 0; pr.fin = p.date;
    jusqua(p, () => pr.etape === 'travaux'); jusqua(p, () => !!E.chantierDuSamedi(p), 30); const f = pr.fin, r = E.passerChantier(p, 1); expect(r.ok).toBe(true); expect(r.jours).toBe(12); expect(pr.fin < f).toBe(true); expect(E.chantierDuSamedi(p)).toBeNull();
  });
});
