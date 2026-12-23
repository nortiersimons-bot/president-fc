import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
const neuve = (level = 8) => { const pyramid = E.createPyramid('sou'), s = Object.values(pyramid.series).find((x) => x.level === level)!; const p = E.nouvellePartie({ seed: 'sou', presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, pyramid } as Parameters<typeof E.nouvellePartie>[0]); E.assurerVie(p).caisse += 20_000; return p; };
describe('la mémoire et le soin du club', () => {
  it('musée : fermé sans décision, puis chaque objet fait venir son public', () => {
    const p = neuve(); expect(E.exposer(p, 0, 'laine').ok).toBe(false); expect(E.ouvrirMusee(p).ok).toBe(true); expect(E.museeOuvert(p)).toBe(true); expect(E.visiteursMusee(p).anciens).toBe(0);
    E.exposer(p, 0, 'laine'); E.exposer(p, 1, 'laine'); expect(E.soclesMusee(p).filter(Boolean)).toHaveLength(1); const seul = E.visiteursMusee(p).anciens; expect(seul).toBeGreaterThan(0); expect(E.exposer(p, 2, 'inconnu').ok).toBe(false);
    p.souvenirs!.jubiles = [{ annee: 2026, age: 75 }]; E.exposer(p, 0, 'serieux'); E.exposer(p, 2, 'jubile:75'); const v = E.visiteursMusee(p); expect(v.coin).toBe('anciens'); expect(v.anciens).toBeGreaterThan((1 + 2 + 4) * 3);
  });
  it('musée : une fois garni, le mois rapporte et l’humeur monte', () => {
    const p = neuve(); E.ouvrirMusee(p); E.exposer(p, 0, 'laine'); E.exposer(p, 1, 'clous'); const h = E.assurerSupporters(p).humeur; p.date = '2026-10-01'; E.souvenirsJour(p); expect(p.souvenirs!.musee!.venus).toBeGreaterThan(0); expect(E.assurerSupporters(p).humeur).toBeGreaterThanOrEqual(h);
  });
  it('anniversaire : l’année se tranche une fois, la première part a un effet, une fête par an', () => {
    const p = neuve(), j = E.jourFondation(p); p.date = `2027-${j}`; expect(E.anniversaireOuvert(p)!.age).toBeNull(); expect(E.feterAnniversaire(p, 'doyenne').ok).toBe(false); expect(E.fixerFondation(p, 1951).ok).toBe(true); expect(E.fixerFondation(p, 1920).ok).toBe(false);
    const a = E.anniversaireOuvert(p)!; expect(a.age).toBe(76); const h = E.assurerSupporters(p).humeur; expect(E.feterAnniversaire(p, 'doyenne').ok).toBe(true); expect(E.assurerSupporters(p).humeur).toBeGreaterThan(h); expect(E.anniversaireOuvert(p)).toBeNull(); expect(E.fanionsDehors(p)).toBe(true);
  });
  it('jubilé : il faut choisir sa fête, le livre se vend douze mois, la photo entre au musée', () => {
    const p = neuve(); p.date = `2027-${E.jourFondation(p)}`; E.fixerFondation(p, 1952); expect(E.feterAnniversaire(p, 'petit').ok).toBe(false); expect(E.feterAnniversaire(p, 'petit', 'livre').ok).toBe(true); expect(E.objetsMusee(p).map((x) => x.id)).toEqual(expect.arrayContaining(['jubile:75', 'livre']));
    for (let i = 0; i < 12; i++) { p.date = `20${28 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`; E.souvenirsJour(p); } expect(p.souvenirs!.livre).toBeUndefined(); expect(E.objetsMusee(p).some((x) => x.id === 'livre')).toBe(true);
  });
  it('nettoyage : au printemps seulement, autant de coins que de bras, et ça se voit ensuite', () => {
    const p = neuve(); p.date = '2027-02-10'; expect(E.obstacleMenage(p)).not.toBeNull(); p.date = '2027-04-03'; expect(E.obstacleMenage(p)).toBeNull(); const s = E.assurerStade(p).installations; s.tribune.etat = 40; expect(E.finirMenage(p, ['tribune', 'cloture', 'fleurs', 'buvette', 'terrain', 'vestiaires'], true).ok).toBe(false);
    expect(E.finirMenage(p, ['tribune', 'fleurs'], true).ok).toBe(true); expect(s.tribune.etat).toBe(48); expect(E.propreDehors(p)).toEqual(['tribune', 'fleurs']); expect(E.obstacleMenage(p)).not.toBeNull(); p.date = '2027-12-20'; expect(E.propreDehors(p)).toEqual([]);
  });
  it('ne rien faire ne crée rien', () => { const p = neuve(); for (let i = 0; i < 60; i++) E.continuer(p, 1); expect(p.souvenirs).toBeUndefined(); });
  it('clubs connus : la vraie année', () => { const p = neuve(1); const n = E.fondationConnue(p); expect(n === null || (n > 1870 && n < 2020)).toBe(true); });
});
