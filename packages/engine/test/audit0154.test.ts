import { describe, expect, it } from 'vitest';
import {
  accepterOffre, assurerCarriere, assurerMemoire, assurerPresidence, assurerSections, assurerVie, continuer, createPyramid,
  estPrenomFeminin, finDeSaison, licenceOk, nouvellePartie, playLightUntil, portraitOf, saisonsAuClub, takeoverCandidates,
  type Partie,
} from '../src/index.ts';

function saisonLegere(seed: string, level: number, k: number): { p: Partie; licence: boolean } {
  const pyramid = createPyramid(seed);
  const s = Object.values(pyramid.series).find((x) => x.level === level)!;
  const c = [...takeoverCandidates(pyramid, s.id)].sort((a, b) => b.strength - a.strength);
  const p = nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: c[k % c.length]!.id, mode: 'president', bacASable: false, pyramid, guide: false });
  playLightUntil(p.pyramid, '2027-06-30', seed);
  p.date = '2027-06-30';
  const licence = licenceOk(p);
  finDeSaison(p);
  return { p, licence };
}

describe('fin de saison : montée, descente, licence', () => {
  it('le résultat annoncé suit toujours le niveau réel, et personne ne monte en D1A sans licence', () => {
    for (let k = 0; k < 40; k++) {
      const { p, licence } = saisonLegere(`po${k}`, 2, k);
      const h = p.historique.at(-1)!;
      const apres = p.pyramid.series[p.seriesId]!.level;
      expect(h.issue).toBe(apres < 2 ? 'montée' : apres > 2 ? 'descente' : 'maintien');
      if (!licence) expect(apres).toBeGreaterThan(1);
      const annonce = p.nouvelles.some((n) => n.texte.includes('Votre club monte !'));
      if (annonce) expect(apres).toBe(1);
    }
  }, 120_000);
});

describe('changer de club', () => {
  it('ne garde rien de l’ancien club, sauf la carrière du président', () => {
    const pyramid = createPyramid('depart');
    const c = takeoverCandidates(pyramid, 'HT-P4A');
    const p = nouvellePartie({ seed: 'depart', presidentNom: 'T', titre: 'Président', clubId: c[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false, identite: { motif: 'croix', maillot: 'rayures' }, scenario: 'serre' });
    for (let i = 0; i < 12; i++) continuer(p);
    assurerSections(p);
    assurerMemoire(p).trophees.push({ annee: 2026, titre: 'Ancien trophée' });
    Object.assign(assurerPresidence(p), { tension: 42, clubAnnee: [2026], maillotElu: 'cerceaux' });
    p.historique.push({ annee: 2025, seriesId: p.seriesId, seriesName: 'x', level: 9, position: 1, points: 50, issue: 'maintien', clubId: p.clubId });
    expect(saisonsAuClub(p).length).toBe(1);
    assurerCarriere(p).offres = [{ ...(assurerCarriere(p).offres[0] ?? {}), clubId: c[1]!.id } as never];
    assurerCarriere(p).reputation = 33;
    expect(accepterOffre(p, c[1]!.id).ok).toBe(true);
    for (const cle of ['identite', 'sections', 'memoire', 'commune', 'marche', 'village', 'courbes', 'quotidien', 'soiree', 'actionnaire'] as const) expect(p[cle], cle).toBeUndefined();
    expect(p.photoSaison!.confiance).toBe(Math.round(assurerVie(p).comite.confiance));
    expect(p.presidence!.tension).toBe(42);
    expect(p.presidence!.clubAnnee).toEqual([]);
    expect(p.presidence!.maillotElu).toBeUndefined();
    expect(p.carriere!.reputation).toBe(33);
    expect(p.scenario!.fin!.ok).toBe(false);
    expect(saisonsAuClub(p).length).toBe(0);
    expect(p.historique.length).toBe(1);
    for (let i = 0; i < 12; i++) continuer(p);
  }, 60_000);
});

describe('visages', () => {
  it('les femmes n’ont jamais de barbe et les prénoms composés sont reconnus', () => {
    expect(estPrenomFeminin('Isabelle Hanot')).toBe(true);
    expect(estPrenomFeminin('Marie-Claire Gérard')).toBe(true);
    expect(estPrenomFeminin('Jean-Marc Leroy')).toBe(false);
    for (let i = 0; i < 100; i++) expect(portraitOf(`f${i}`, { kind: 'staff', age: 60, femme: true }).beard).toBe('aucune');
  });
});
