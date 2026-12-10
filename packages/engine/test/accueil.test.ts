import { describe, expect, it } from 'vitest';
import { agendaSemaine, alertes, assurerVie, continuer, createPyramid, nouvellePartie, takeoverCandidates } from '../src/index.ts';

function partie() {
  const pyr = createPyramid('accueil');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'accueil', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('accueil', () => {
  it('l’agenda montre sept jours, avec le match quand il y en a un', () => {
    const p = partie();
    let n = 0;
    while (p.date < `${p.pyramid.year}-09-01` && n++ < 20) continuer(p);
    const a = agendaSemaine(p);
    expect(a.length).toBe(7);
    expect(a.some((j) => j.evenements.some((e) => /Match|Entraînement/.test(e)))).toBe(true);
  }, 120_000);

  it('les alertes signalent la caisse dans le rouge', () => {
    const p = partie();
    assurerVie(p).caisse = -500;
    expect(alertes(p)[0]!.grave).toBe(true);
    expect(alertes(p)[0]!.menu).toBe('club');
  });
});
