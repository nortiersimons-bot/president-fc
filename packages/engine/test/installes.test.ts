import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.name.includes('U23'))!, pyramid } as never); E.assurerVie(p).caisse = 90_000; return p; };
const jusqua = (p: E.Partie, f: () => unknown, n = 500) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));

describe('ce que le président fait poser', () => {
  it('le padel : chantier, ouverture, revenus, et le mur protège l’entente avec la commune', () => {
    const p = partie('padel', 7), avant = E.assurerVie(p).caisse; expect(E.construirePadel(p, { place: 'maisons', mur: false, soir: true, prix: 26, credit: true }).ok).toBe(true); expect(avant - E.assurerVie(p).caisse).toBe(E.apportPadel(false)); expect(E.construirePadel(p, { place: 'champ', mur: false, soir: false, prix: 26, credit: true }).ok).toBe(false);
    const q = copie(p); q.installes!.padel!.mur = true; expect(jusqua(p, () => E.inaugurationPadel(p), 80)).toBe(true); expect(E.jouerPadel(p, 6).ok).toBe(true); expect(E.jouerPadel(p, 6).ok).toBe(false);
    for (let i = 0; i < 100; i++) E.continuer(p, 1); for (let i = 0; i < 160; i++) E.continuer(q, 1); expect(p.installes!.padel!.mois!.length).toBeGreaterThan(1); expect(p.installes!.padel!.mois!.at(-1)!.gain).toBeGreaterThan(100); expect(p.installes!.padel!.reste!).toBeLessThan(E.MOIS_CREDIT);
    expect(E.heuresPadel(p, { place: 'maisons', soir: true, prix: 26 })).toBeGreaterThan(E.heuresPadel(p, { place: 'champ', soir: false, prix: 26 })); const bruit = (mur: boolean) => { const x = partie('bruit', 7); E.assurerVie(x).commune.relation = 60; E.construirePadel(x, { place: 'maisons', mur, soir: true, prix: 26, credit: true }); for (let i = 0; i < 240; i++) E.continuer(x, 1); return E.assurerVie(x).commune.relation; }; expect(bruit(true)).toBeGreaterThan(bruit(false));
  }, 60_000);
  it('le terminal vend un peu plus, prend sa commission et chaque formule a son club', () => {
    const p = partie('carte', 7), a = E.demandeParVisiteur(p, 'pils'); expect(E.poserTerminal(p, 'achat').ok).toBe(true); expect(E.demandeParVisiteur(p, 'pils') / a).toBeCloseTo(1.06, 2); expect(jusqua(p, () => p.installes!.terminal!.frais > 0, 120)).toBe(true); expect(E.fraisTerminal('achat', 1_500)).toBeLessThan(E.fraisTerminal('abo', 1_500)); expect(E.fraisTerminal('achat', 9_000)).toBeGreaterThan(E.fraisTerminal('abo', 9_000)); const b = E.demandeParVisiteur(p, 'pils'); expect(E.poserTerminal(p, null).ok).toBe(true); expect(b / E.demandeParVisiteur(p, 'pils')).toBeCloseTo(1.06, 5);
  }, 30_000);
  it('le contrôleur : tout réglé, un an tranquille ; du grave laissé, une amende ; ignoré, rien', () => {
    const p = partie('controle', 7); expect(jusqua(p, () => E.controleAttendu(p), 900)).toBe(true); const l = E.defautsBar(p); expect(l.length).toBeGreaterThan(1);
    const q = copie(p), c = E.assurerVie(p).caisse; expect(E.passerControle(p, l).restants).toHaveLength(0); expect(E.assurerVie(p).caisse).toBe(c); expect(E.exemptControle(p)).toBe(true); const n = l.filter((x) => E.DEFAUTS_BAR[x].grave).length; E.passerControle(q, []); expect(E.assurerVie(q).caisse < c).toBe(n > 0); expect(E.controleAttendu(q)).toBe(false);
  }, 60_000);
  it('l’été sec : la citerne évite la facture, et l’herbe reprend', () => {
    const p = partie('sec', 7); expect(jusqua(p, () => E.terrainSec(p), 700)).toBe(true); expect(E.prixArrosage(p)).toBe(E.PRIX_EAU); expect(E.eauCiterne(p)).toBe(0); expect(E.acheterCiterne(p).ok).toBe(true); expect(E.eauCiterne(p)).toBeGreaterThan(0); const t = E.assurerStade(p).installations.terrain; t.etat = 50; expect(E.arroserTerrain(p, 1).ok).toBe(true); expect(t.etat).toBe(59); expect(E.terrainSec(p)).toBe(false);
  }, 60_000);
});
