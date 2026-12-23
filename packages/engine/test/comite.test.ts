import { describe, expect, it } from 'vitest';
import {
  assurerComite, assurerVie, comiteJour, continuer, createPyramid, negocierObjectif, nouvellePartie, prendrePosition, takeoverCandidates, voter,
} from '../src/index.ts';

function partie(serie: string, bac = false) {
  const pyr = createPyramid('comite');
  const c = takeoverCandidates(pyr, serie)[0]!;
  return nouvellePartie({ seed: 'comite', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: bac, pyramid: pyr });
}

describe('comité', () => {
  it('propose un objectif ; viser plus haut apporte de l’argent', () => {
    const p = partie('HT-P4A');
    const c = assurerComite(p);
    expect(c.administrateurs.length).toBe(5);
    expect(c.administrateurs.some((m) => m.fonction === 'secrétaire')).toBe(true);
    const n = c.negociation!;
    expect(n).toBeTruthy();
    const avant = assurerVie(p).caisse;
    const r = negocierObjectif(p, n.propose === 'montée' ? 'prudent' : 'ambitieux');
    expect(r.ok).toBe(true);
    expect(c.negociation).toBeNull();
    if (n.propose !== 'montée') expect(assurerVie(p).caisse).toBe(avant + n.enveloppe);
    expect(assurerVie(p).comite.objectif).not.toBe(n.propose);
  });

  it('réunion ordinaire : elle attend sur l’accueil sans arrêter le temps, on vote, la décision est appliquée', () => {
    const p = partie('HT-P4A');
    const c = assurerComite(p);
    let n = 0;
    while (!c.reunion && n++ < 80) continuer(p);
    expect(c.reunion).toBeTruthy();
    // Trois points de la vie du club, et un projet en plus.
    expect(c.reunion!.points.length).toBeLessThanOrEqual(4);
    expect(c.reunion!.points.length).toBeGreaterThan(0);
    c.reunion!.points.forEach((_, i) => prendrePosition(p, i, 'pour'));
    const lignes = voter(p);
    expect(lignes.length).toBe(c.decisions.length);
    expect(c.reunion).toBeNull();
    expect(c.decisions.every((d) => d.president === 'pour')).toBe(true);
  }, 120_000);

  it('une réunion ignorée est votée sans le président', () => {
    const p = partie('HT-P4A');
    let av = continuer(p);
    let n = 0;
    while (av.arret !== 'reunion' && n++ < 80) av = continuer(p);
    const c = assurerComite(p);
    const conf = assurerVie(p).comite.confiance;
    for (let i = 0; i < 7; i++) continuer(p);
    expect(c.decisions.some((d) => d.president === 'absent')).toBe(true);
    expect(assurerVie(p).comite.confiance).toBeLessThan(conf + 30);
  }, 120_000);

  it('défiance : sans confiance après une saison, le comité peut remplacer le président ; jamais en bac à sable', () => {
    for (const bac of [false, true]) {
      const p = partie('HT-P4A', bac);
      p.historique.push({ annee: 2025, seriesId: p.seriesId, seriesName: 'x', level: 9, position: 14, points: 5, issue: 'maintien' });
      p.date = `${p.pyramid.year}-10-05`; // lundi 5 octobre 2026
      assurerVie(p).comite.confiance = 2;
      const c = assurerComite(p);
      for (const m of c.administrateurs) m.satisfaction = 0;
      // Défiance = réunion extraordinaire, qui arrête le temps ; en bac à sable, rien ne se passe ce lundi-là.
      expect(comiteJour(p)).toBe(!bac);
      const def = !!c.reunion?.points.some((x) => x.sujet === 'defiance');
      expect(def).toBe(!bac);
      voter(p);
      if (!bac) {
        expect(c.fin).toBeTruthy();
        expect(continuer(p).arret).toBe('fin');
      } else expect(c.fin).toBeUndefined();
    }
  });
});
