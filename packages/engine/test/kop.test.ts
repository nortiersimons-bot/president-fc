import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
import type { Partie } from '../src/index.ts';

function partie(seed: string, n: number): Partie {
  const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!;
  const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, pyramid } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < 4; i++) E.continuer(p); E.assurerVie(p).caisse += 60_000;
  const c = E.assurerSupporters(p); if (!c.clubSupporters) { c.noyau = 60; c.humeur = 60; expect(E.obstacleKop(p)).not.toBeNull(); expect(E.fonderClubSupporters(p, 'Les Fidèles').ok).toBe(true); } return p;
}
const demande = (p: Partie, qui: E.Meneur, quoi: E.DemandeKop) => { E.kopDe(p).demande = { date: p.date, expire: E.addDays(p.date, 9), qui, quoi }; };

describe('le kop', () => {
  it('chacun réagit selon son caractère, et un refus de trop coupe le son', () => {
    const p = partie('kop', 8); demande(p, 'doyenne', 'car'); const a = { ...p.kop!.confiance }; expect(E.repondreKop(p, 'moitie').ok).toBe(true); expect(p.kop!.confiance.doyenne).toBeGreaterThan(a.doyenne); expect(p.kop!.confiance.capo).toBeLessThan(a.capo); expect(E.assurerSupporters(p).prevus!.car).toBeCloseTo(.6);
    demande(p, 'tambour', 'tambour'); const c = E.assurerVie(p).caisse; E.repondreKop(p, 'oui'); expect(p.kop!.tambour).toBe(true); expect(E.assurerVie(p).caisse).toBeLessThan(c); expect(E.projetBanderole(p).ton).toBe('pour');
    p.kop!.confiance.capo = 15; demande(p, 'capo', 'parole'); E.repondreKop(p, 'non'); expect(p.kop!.greve).toBe(true); expect(E.banderoleDuMatch(p)!.ton).toBe('contre'); expect(E.demandeKop(p)).toBeNull();
    const prix = E.assurerVie(p).prixEntree; demande(p, 'doyenne', 'prix'); E.repondreKop(p, 'oui'); expect(E.assurerVie(p).prixEntree).toBe(prix - 1);
  });
  it('le drap : laisser dire, proposer, refuser', () => {
    const p = partie('drap', 8); expect(E.banderoleDuMatch(p)).toBeNull(); expect(E.deciderBanderole(p, 'refuser').ok).toBe(true); expect(E.banderoleDuMatch(p)).toBeNull(); expect(E.deciderBanderole(p, 'laisser').ok).toBe(false); const avant = E.confianceKop(p); delete p.kop!.peinte;
    p.kop!.trace = { date: p.date, quoi: 'non' }; expect(E.projetBanderole(p).ton).toBe('contre'); E.deciderBanderole(p, 'laisser'); expect(E.confianceKop(p)).toBeGreaterThan(avant); delete p.kop!.peinte; p.kop!.confiance = { capo: 10, tambour: 10, doyenne: 10 }; E.deciderBanderole(p, 0); expect(p.kop!.peinte).toBeUndefined();
  });
  it('le nom de la tribune ne se vend plus, le local a ses règles', () => {
    const p = partie('nom', 1), v = E.assurerVie(p); v.sponsors = v.sponsors.filter((s) => s.emplacement !== 'tribune'); expect(E.emplacementsLibres(p)).toContain('tribune'); const l = E.candidatsTribune(p); expect(l.length).toBeGreaterThan(0); expect(E.nommerTribune(p, 0).ok).toBe(true); expect(E.emplacementsLibres(p)).not.toContain('tribune'); expect(E.projetBanderole(p).texte).toMatch(/MERCI/);
    expect(E.retirerNomTribune(p).ok).toBe(true); expect(E.emplacementsLibres(p)).toContain('tribune'); expect(E.ouvrirLocal(p).ok).toBe(true); E.reglerLocal(p, 'cles'); E.reglerLocal(p, 'fumis'); expect(p.kop!.local).toMatchObject({ cles: true, fumis: true, frigo: false });
    let fetes = 0; for (let i = 0; i < 200; i++) { E.continuer(p, 1); if (E.assurerSupporters(p).prevus?.tifo) fetes++; } expect(fetes).toBeGreaterThan(0);
  });
  it('sans jamais pousser la porte, rien ne change', () => { const p = partie('calme', 8), h: number[] = []; for (let i = 0; i < 90; i++) E.continuer(p, 1); h.push(E.assurerSupporters(p).humeur); expect(p.kop?.vu).toBeUndefined(); expect(E.banderoleDuMatch(p)).toBeNull(); });
});
