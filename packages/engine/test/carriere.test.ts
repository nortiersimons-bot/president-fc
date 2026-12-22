import { describe, expect, it } from 'vitest';
import {
  accepterOffre, alertes, ameliorer, assurerCarriere, assurerComite, assurerVie, continuer, createPyramid, nouvellePartie,
  refuserOffre, takeoverCandidates, voter,
} from '../src/index.ts';

function partie(serie: string, bac = false) {
  const pyr = createPyramid('carriere');
  const c = takeoverCandidates(pyr, serie)[0]!;
  return nouvellePartie({ seed: 'carriere', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: bac, pyramid: pyr });
}

describe('carrière du président', () => {
  it('compétences : un point à dépenser, la gestion baisse vraiment les frais fixes', () => {
    const a = partie('HT-P4A');
    const b = partie('HT-P4A');
    const k = assurerCarriere(b);
    expect(k.points).toBe(1);
    expect(ameliorer(b, 'gestion').ok).toBe(true);
    expect(ameliorer(b, 'gestion').ok).toBe(false);
    for (let i = 0; i < 3; i++) { continuer(a); continuer(b); }
    expect(Math.abs(assurerVie(b).bilan['frais fixes']!)).toBeLessThan(Math.abs(assurerVie(a).bilan['frais fixes']!));
  });

  it('compétences toutes au maximum : les points en trop ne sont plus réclamés à l’accueil', () => {
    const p = partie('HT-P4A');
    const k = assurerCarriere(p);
    const reclame = () => alertes(p).find((a) => a.texte.includes('de compétence à dépenser'))?.texte;
    expect(reclame()).toBe('1 point de compétence à dépenser.');
    k.competences = { negociation: 5, reseau: 5, gestion: 5, communication: 4 };
    k.points = 3;
    expect(reclame()).toBe('1 point de compétence à dépenser.');
    expect(ameliorer(p, 'communication').ok).toBe(true);
    expect(k.points).toBe(2);
    expect(reclame()).toBeUndefined();
  });

  it('fin de saison : réputation et points évoluent', () => {
    const p = partie('HT-P4A', true);
    const k = assurerCarriere(p);
    let n = 0;
    let veille = k.reputation;
    while (p.historique.length < 1 && n++ < 700) { veille = k.reputation; continuer(p); }
    expect(p.historique.length).toBe(1);
    // Comparé à la veille : gains et pertes de l'année peuvent s'annuler.
    expect(k.reputation).not.toBe(veille);
    expect(k.points).toBeGreaterThanOrEqual(2);
  }, 300_000);

  it('renversé par le comité : des offres arrivent, on change de club et la partie continue', () => {
    const p = partie('HT-P3A');
    p.historique.push({ annee: 2025, seriesId: p.seriesId, seriesName: 'x', level: 8, position: 14, points: 5, issue: 'maintien' });
    let n = 0;
    while (!p.comite!.fin && n++ < 80) {
      assurerVie(p).comite.confiance = 0;
      for (const m of assurerComite(p).administrateurs) m.satisfaction = 0;
      if (continuer(p).arret === 'reunion') voter(p);
    }
    const k = assurerCarriere(p);
    expect(p.comite!.fin).toBeTruthy();
    expect(k.offres.length).toBeGreaterThan(0);
    // Refuser toutes les offres : d'autres finissent par arriver.
    refuserOffre(p, k.offres[0]!.clubId);
    expect(k.offres.length).toBeGreaterThan(0);
    const ancien = p.clubId;
    const cible = k.offres[0]!.clubId;
    expect(accepterOffre(p, cible).ok).toBe(true);
    expect(p.clubId).toBe(cible);
    expect(p.clubId).not.toBe(ancien);
    expect(p.comite?.fin).toBeUndefined();
    expect(k.mandats.length).toBe(2);
    expect(k.mandats[0]!.raison).toBe('défiance du comité');
    let joues = 0;
    for (let i = 0; i < 10; i++) if (continuer(p).match) joues++;
    expect(joues).toBeGreaterThan(0);
    expect(p.matchs.every((m) => m.homeId === cible || m.awayId === cible)).toBe(true);
  }, 120_000);
});
