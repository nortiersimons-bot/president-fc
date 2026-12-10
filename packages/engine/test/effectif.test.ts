import { describe, expect, it } from 'vitest';
import { assurerMercato, assurerVie, createPyramid, mercatoFinSaison, mercatoJour, nouvellePartie, suivreConseil, takeoverCandidates } from '../src/index.ts';

function partie() {
  const pyr = createPyramid('eff');
  const c = takeoverCandidates(pyr, 'HT-P1')[0]!;
  return nouvellePartie({ seed: 'eff', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('effectif qui se renouvelle', () => {
  it('le noyau trop court est complété jusqu’à 20 joueurs', () => {
    const p = partie();
    p.squads[p.clubId] = p.squads[p.clubId]!.slice(0, 12);
    mercatoFinSaison(p);
    expect(p.squads[p.clubId]!.length).toBeGreaterThanOrEqual(20);
  });

  it('l’entraîneur propose une recrue pendant le mercato', () => {
    const p = partie();
    p.squads[p.clubId] = p.squads[p.clubId]!.slice(0, 17);
    const m = assurerMercato(p);
    let d = new Date(`${p.pyramid.year}-07-06T12:00:00Z`);
    for (let i = 0; i < 8 && !m.conseil; i++) {
      while (d.getUTCDay() !== 1) d = new Date(d.getTime() + 864e5);
      p.date = d.toISOString().slice(0, 10);
      mercatoJour(p);
      d = new Date(d.getTime() + 864e5);
    }
    expect(m.conseil).toBeDefined();
    assurerVie(p).caisse = 10_000;
    const r = suivreConseil(p, true);
    expect(r.texte.length).toBeGreaterThan(5);
    expect(m.conseil).toBeUndefined();
  });
});
