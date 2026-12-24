import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; return E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'president', bacASable: false, pyramid }); };
const jusqua = (p: E.Partie, f: () => unknown, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
const pelouse = (p: E.Partie) => E.assurerStade(p).installations.terrain.etat;

describe('autour de la pelouse', () => {
  it('les sangliers : la clôture règle tout, une garde ratée les fait revenir', () => {
    let p!: E.Partie; for (let k = 0; ; k++) { p = partie(`bois${k}`, 6); if (E.presDuBois(p) && jusqua(p, () => E.degatsSangliers(p), 270)) break; } E.assurerVie(p).caisse = 9000;
    const a = copie(p), b = copie(p), c = copie(p); expect(E.repondreSangliers(a, 'cloture').ok).toBe(true); expect(E.assurerVie(a).caisse).toBeLessThan(9000); expect(E.degatsSangliers(a)).toBeNull(); expect(a.dehors!.cloture).toBe(a.date); a.dehors!.retour = E.addDays(a.date, 1); const x = pelouse(a); E.continuer(a, 1); expect(pelouse(a)).toBeGreaterThan(x - 5);
    const h = E.assurerSupporters(b).humeur; expect(E.garderNuit(b, 1).ok).toBe(true); expect(b.dehors!.retour).toBeUndefined(); expect(E.assurerSupporters(b).humeur).toBeGreaterThan(h); const t = pelouse(c); E.garderNuit(c, 0); expect(pelouse(c)).toBeLessThan(t); expect(c.dehors!.retour).toBeTruthy();
  }, 120_000);
  it('la nuit sous tente et la boîte à idées laissent quelque chose', () => {
    const p = partie('tentes', 6); expect(jusqua(p, () => E.boiteProposee(p))).toBe(true); E.assurerVie(p).caisse = 9000; expect(E.poserBoite(p, true).ok).toBe(true); const l = E.papiersBoite(p); expect(l).toHaveLength(3); expect(E.choisirIdee(p, l[1]!).ok).toBe(true); expect(E.papiersBoite(p)).toHaveLength(0); expect(jusqua(p, () => E.papiersBoite(p).length, 60)).toBe(true); expect(E.papiersBoite(p)).not.toContain(l[1]); const h = E.assurerSupporters(p).humeur; E.choisirIdee(p, null); expect(E.assurerSupporters(p).humeur).toBeLessThan(h);
    expect(jusqua(p, () => E.tentesPossibles(p))).toBe(true); E.assurerVie(p).caisse = 9000; const n = E.totalEnfants(E.assurerJeunes(p)); expect(E.passerNuit(p, 'histoire', 1).ok).toBe(true); expect(E.totalEnfants(E.assurerJeunes(p))).toBeGreaterThan(n); expect(E.tentesPossibles(p)).toBe(false);
  }, 120_000);
  it('l’été : le but de l’année, le char et le match des anciens', () => {
    const p = partie('honneurs', 6); expect(jusqua(p, () => E.matchAnciens(p))).toBe(true); const b = E.assurerVie(p).benevoles.length; expect(E.finirAnciens(p, 2).ok).toBe(true); expect(E.matchAnciens(p)).toBe(false); expect(E.garderGloire(p, 'formateur').ok).toBe(true); expect(E.assurerVie(p).benevoles).toHaveLength(b + 1);
    expect(jusqua(p, () => E.butsAVoter(p), 60)).toBe(true); const l = E.butsAVoter(p)!; expect(l).toHaveLength(3); const r = E.voterBut(p, 0); expect(r.voix[r.gagnant]).toBe(Math.max(...r.voix)); expect(E.butsAVoter(p)).toBeNull(); expect(p.honneurs!.affiche!.nom).toBe(l[r.gagnant]!.nom);
    E.assurerMemoire(p).trophees.push({ annee: p.pyramid.year, titre: 'Champion de test' }); E.assurerVie(p).caisse = 9000; expect(E.titreAFeter(p)).toBe('Champion de test'); const v = E.voisinPrefere(p)!; expect(p.pyramid.clubs[v]).toBeTruthy(); expect(E.finirChar(p, 'rival', 1).ok).toBe(true); expect(E.titreAFeter(p)).toBeNull(); expect(E.objetsMusee(p).some((x) => x.id.startsWith('char:'))).toBe(true);
    jusqua(p, () => p.honneurs!.affiche!.ventes, 40); expect(p.honneurs!.affiche!.ventes).toBeGreaterThan(0);
  }, 120_000);
});
