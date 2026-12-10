import { describe, expect, it } from 'vitest';
import {
  assurerSupporters, assurerVie, commanderArticle, continuer, createPyramid, fonderClubSupporters, nouvellePartie, organiserCar,
  reglerAbonnement, takeoverCandidates,
} from '../src/index.ts';

function partie() {
  const pyr = createPyramid('supp');
  const c = takeoverCandidates(pyr, 'HT-P1')[0]!;
  return nouvellePartie({ seed: 'supp', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('supporters', () => {
  it('campagne d’abonnements en été ; moins chère, plus d’abonnés', () => {
    const a = partie();
    const b = partie();
    reglerAbonnement(b, assurerSupporters(b).prixAbonnement * 0.6);
    let n = 0;
    while (a.date < `${a.pyramid.year}-09-01` && n++ < 30) { continuer(a); continuer(b); }
    const sa = assurerSupporters(a), sb = assurerSupporters(b);
    expect(sa.abonnes).toBeGreaterThan(0);
    expect(sb.abonnes).toBeGreaterThan(sa.abonnes);
    expect(assurerVie(a).bilan.abonnements).toBeGreaterThan(0);
    expect(reglerAbonnement(a, 10).ok).toBe(false);
  }, 120_000);

  it('club de supporters et boutique', () => {
    const p = partie();
    expect(fonderClubSupporters(p, 'Les Ultras').ok).toBe(true);
    const h = assurerSupporters(p).humeur;
    expect(organiserCar(p).ok).toBe(true);
    expect(assurerSupporters(p).humeur).toBeGreaterThan(h);
    expect(commanderArticle(p, 'bonnet').ok).toBe(true);
    expect(assurerSupporters(p).boutique.stock.bonnet).toBe(25);
  });
});
