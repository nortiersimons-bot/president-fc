import { describe, expect, it } from 'vitest';
import { apercuMatch, choisirMiTemps, continuer, createPyramid, nouvellePartie, prochainRendezVous, takeoverCandidates } from '../src/index.ts';

describe('consigne de mi-temps', () => {
  it('l’aperçu ne change rien et la première mi-temps est identique', () => {
    const pyr = createPyramid('mt');
    const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
    const p = nouvellePartie({ seed: 'mt', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'total', bacASable: true, pyramid: pyr });
    let n = 0;
    while (prochainRendezVous(p)!.date !== p.date && n++ < 60) continuer(p);
    const avant = p.matchs.length;
    const date = p.date;
    const a = apercuMatch(p)!;
    expect(p.date).toBe(date);
    expect(p.matchs.length).toBe(avant);
    choisirMiTemps(p, 'attaquer');
    const r = continuer(p).match!;
    const premiere = (m: typeof r) => m.result.events.filter((e) => e.minute < 45).map((e) => `${e.type}${e.minute}${e.side}`).join(',');
    expect(premiere(r)).toBe(premiere(a));
    expect(p.terrain!.miTemps).toBeNull();
  }, 120_000);
});
