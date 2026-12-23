import { describe, expect, it } from 'vitest';
import {
  addDays, ajouterTerrasse, assurerPlaces, assurerSupporters, assurerVie, createPyramid, continuer, direSeance, effetTerrasse, facteurDecor, feteDuJour, installerJeux, meteoDu, motsRestants, nouvellePartie, paques, peindreFresque,
  peindreTribunes, prixTribunes, prochaineFete, seanceDuSoir, takeoverCandidates, tenirStand, TRIBUNES_DEPART, vivreUnJour, type Partie,
} from '../src/index.ts';

const partie = (niveau: number): Partie => {
  const pyr = createPyramid('decor'), c = takeoverCandidates(pyr, Object.values(pyr.series).find((x) => x.level === niveau)!.id)[0]!;
  const p = nouvellePartie({ seed: 'decor', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
  assurerVie(p).caisse = 5_000_000; return p;
};
const copie = (p: Partie) => JSON.parse(JSON.stringify(p)) as Partie;

describe('le décor du club', () => {
  it('la terrasse rapporte au soleil et rien sous la pluie', () => {
    const p = partie(9);
    expect(facteurDecor(p, 'pils')).toBe(1);
    expect(ajouterTerrasse(p, 'parasols').ok).toBe(false);
    for (let i = 0; i < 6; i++) expect(ajouterTerrasse(p, 'table').ok).toBe(true);
    expect(ajouterTerrasse(p, 'table').ok).toBe(false);
    ajouterTerrasse(p, 'parasols'); ajouterTerrasse(p, 'barbecue');
    let soleil = 0, pluie = 0;
    for (let d = '2026-07-01'; d < '2026-09-30'; d = addDays(d, 1)) { const m = meteoDu(p, d).type, e = effetTerrasse(p, d); if (m === 'soleil') soleil = Math.max(soleil, e); if (m === 'pluie') pluie = Math.max(pluie, e); }
    expect(soleil).toBeGreaterThan(.2); expect(soleil).toBeLessThan(.35); expect(pluie).toBe(0);
  });
  it('jeux, fresque et tribunes se paient une fois et se gardent', () => {
    const p = partie(1), avant = assurerVie(p).caisse;
    expect(installerJeux(p).ok).toBe(true); expect(installerJeux(p).ok).toBe(false);
    expect(facteurDecor(p, 'soft')).toBeGreaterThan(1.1);
    assurerSupporters(p).humeur = 60;
    expect(peindreFresque(p, 'village').ok).toBe(true); expect(peindreFresque(p, 'joueurs').ok).toBe(false);
    const t = { ...TRIBUNES_DEPART, nom: true, toit: 'club' as const };
    expect(prixTribunes(p, t)).toBeGreaterThan(1000);
    expect(peindreTribunes(p, t).ok).toBe(true); expect(prixTribunes(p, t)).toBe(0);
    expect(assurerVie(p).caisse).toBeLessThan(avant);
    const q = partie(9); assurerPlaces(q).assises = 0; expect(peindreTribunes(q, t).ok).toBe(false);
  });
  it('le village a trois fêtes par an, et un seul stand par fête', () => {
    expect(paques(2027)).toBe('2027-03-28'); expect(paques(2026)).toBe('2026-04-05');
    const p = partie(9), vues = new Set<string>();
    for (let d = '2026-07-01'; d < '2027-07-01'; d = addDays(d, 1)) { const f = feteDuJour(p, d); if (f) vues.add(f.cle); }
    expect(vues.size).toBe(3);
    expect(tenirStand(p, 'bar').ok).toBe(false);
    p.date = prochaineFete(p).de;
    for (const b of assurerVie(p).benevoles) b.motivation = 80;
    for (const quoi of ['bar', 'jeux', 'parade'] as const) { const q = copie(p), r = tenirStand(q, quoi); expect(r.ok).toBe(true); expect(r.texte).not.toMatch(/undefined|NaN/); expect(tenirStand(q, 'bar').ok).toBe(false); }
  });
});

describe('assister à l’entraînement', () => {
  it('on voit qui se donne et qui traîne, et un mot juste vaut mieux qu’un reproche', () => {
    const p = partie(9), allures = new Set<string>();
    let bons = 0, mauvais = 0, soirs = 0;
    while (p.date < '2026-11-15') {
      const s = seanceDuSoir(p);
      if (s && !s.annulee) {
        soirs++;
        expect(s.presents.length + s.absents.length).toBe(p.squads[p.clubId]!.length);
        for (const x of s.presents) {
          allures.add(x.allure);
          for (const mot of ['feliciter', 'secouer', 'menager'] as const) { const q = copie(p), r = direSeance(q, x.id, mot); expect(r.ok).toBe(true); const d = q.players[x.id]!.morale - p.players[x.id]!.morale; if (d > 0) bons++; if (d < 0) mauvais++; }
          if (soirs > 4) break;
        }
      }
      if (!vivreUnJour(p).jours) continuer(p);
    }
    expect([...allures].sort()).toEqual(expect.arrayContaining(['fort', 'normal', 'traine']));
    expect(soirs).toBeGreaterThan(15); expect(bons).toBeGreaterThan(10); expect(mauvais).toBeGreaterThan(10);
  }, 60_000);
  it('trois mots par soir, pas plus', () => {
    const p = partie(9); while (!seanceDuSoir(p)) if (!vivreUnJour(p).jours) continuer(p);
    const l = seanceDuSoir(p)!.presents;
    for (let i = 0; i < 3; i++) expect(direSeance(p, l[i]!.id, 'feliciter').ok).toBe(true);
    expect(motsRestants(p)).toBe(0); expect(direSeance(p, l[3]!.id, 'feliciter').ok).toBe(false); expect(direSeance(p, l[0]!.id, 'feliciter').ok).toBe(false);
  }, 60_000);
});
