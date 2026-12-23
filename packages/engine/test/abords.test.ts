import { describe, expect, it } from 'vitest';
import {
  abordsAProposer, ACCUEIL_HABITUEL, affluenceDetail, aideAcces, arriveeFoule, assurerSupporters, assurerVie, bilanFoule, choisirFamilles, choisirNavette, continuer, coutOuvrage, createPyramid, etatOuvrage, fideleASaluer, installerVelos,
  lancerOuvrage, motVideo, nouvellePartie, prevoirFamilles, prochainRendezVous, revuesVideo, saluerFidele, sansVoiture, videoAuStade, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'abords'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
  return nouvellePartie({ seed, presidentNom: 'Test', mode: 'president', pyramid, clubId: s.clubIds[0]!, bacASable: false } as never);
};
const jusqu = (p: Partie, ok: (p: Partie) => boolean, max = 400): boolean => { for (let i = 0; i < max; i++) { if (ok(p)) return true; continuer(p, 1); } return ok(p); };

describe('devant le stade', () => {
  it('l’aide paie une part mais fait attendre, et sans l’appui de la commune il n’y en a pas', () => {
    const p = partie(6), a = coutOuvrage(p, 'rampe', true), b = coutOuvrage(p, 'rampe', false);
    expect(a.nous).toBeLessThan(b.nous / 2); expect(a.jours).toBeGreaterThan(b.jours + 40);
    assurerVie(p).commune.relation = 20; expect(aideAcces(p)).toBe(0); expect(lancerOuvrage(p, 'rampe', true).ok).toBe(false);
  });
  it('la rampe et les places ramènent le vieux fidèle', () => {
    const p = partie(6); assurerVie(p).caisse = 40_000; expect(lancerOuvrage(p, 'rampe', false).ok).toBe(true); expect(lancerOuvrage(p, 'rampe', false).ok).toBe(false);
    expect(etatOuvrage(p, 'rampe')).toBe('chantier'); expect(lancerOuvrage(p, 'places', true).ok).toBe(true);
    expect(jusqu(p, (x) => etatOuvrage(x, 'rampe') === 'fait', 20)).toBe(true); expect(fideleASaluer(p)).toBe(false);
    expect(jusqu(p, fideleASaluer, 90)).toBe(true); const h = assurerSupporters(p).humeur; expect(saluerFidele(p)).not.toBe(''); expect(assurerSupporters(p).humeur).toBeGreaterThanOrEqual(h); expect(fideleASaluer(p)).toBe(false);
  }, 60_000);
  it('se propose une fois la saison lancée', () => { const p = partie(8); expect(abordsAProposer(p)).toBe(false); expect(jusqu(p, abordsAProposer, 200)).toBe(true); }, 60_000);
  it('les vélos et la navette vident le parking', () => {
    const p = partie(5); assurerVie(p).caisse = 40_000; expect(sansVoiture(p, true)).toBe(0); expect(installerVelos(p).ok).toBe(true); expect(installerVelos(p).ok).toBe(false); choisirNavette(p, 'derbys');
    expect(sansVoiture(p, false)).toBeCloseTo(0.07); expect(sansVoiture(p, true)).toBeCloseTo(0.2);
    const g = { adversaire: 'x', attendus: 900, habitude: 300, caisses: 1, derby: true };
    expect(bilanFoule(arriveeFoule({ ...g, doux: 0.2 }, { ...ACCUEIL_HABITUEL, plus: 3 })).retard).toBeLessThan(bilanFoule(arriveeFoule(g, { ...ACCUEIL_HABITUEL, plus: 3 })).retard);
  });
  it('la tribune des familles coûte d’abord, puis rapporte', () => {
    for (const niv of [8, 5, 1]) { const p = partie(niv), n = assurerVie(p).derniereAffluence || 200; expect(prevoirFamilles(p, { part: 0.1, habitues: 0.1 }, Math.max(200, n)).net).toBeLessThan(0); expect(prevoirFamilles(p, { part: 0.1, habitues: 1 }, Math.max(200, n)).net).toBeGreaterThan(0); }
    const p = partie(6); expect(choisirFamilles(p, 0.1).ok).toBe(true); expect(choisirFamilles(p, 0.1).ok).toBe(false);
    expect(jusqu(p, (x) => (x.abords!.familles!.habitues) >= 0.4, 200)).toBe(true); expect(p.abords!.familles!.dernier!.monde).toBeGreaterThan(0);
    const adv = prochainRendezVous(p)!.awayId; expect(affluenceDetail(p, adv).facteurs.some((f) => f.nom === 'Tribune des familles')).toBe(true); expect(choisirFamilles(p, 0).ok).toBe(true); expect(p.abords!.familles).toBeUndefined();
  }, 60_000);
});

describe('la vidéo en première division', () => {
  it('revoit quelques actions, sans jamais contredire le résultat', () => {
    const p = partie(1, 'video'); for (let i = 0; i < 260; i++) continuer(p, 1);
    const l = p.matchs.filter((m) => videoAuStade(p, m)), tout = l.flatMap((m) => revuesVideo(p, m).map((x) => ({ m, x }))); expect(l.length).toBeGreaterThan(20);
    expect(tout.length / l.length).toBeGreaterThan(0.4); expect(tout.length / l.length).toBeLessThan(1.6); expect(tout.some(({ x }) => x.annule)).toBe(true); expect(tout.some(({ x }) => x.accorde)).toBe(true);
    for (const { m, x } of tout) { const e = m.result.events.find((y) => y.minute === x.minute && (y.type === 'goal' || y.type === 'shot') && y.playerId === x.joueur)!; expect(e).toBeTruthy(); if (x.annule) expect(e.type).toBe('shot'); if (e.type === 'goal') expect(x.accorde).toBe(true); expect(motVideo(x)).not.toBe(''); }
    expect(revuesVideo(p, l[0]!)).toEqual(revuesVideo(p, l[0]!));
  }, 120_000);
  it('n’existe pas plus bas', () => { const p = partie(5, 'video'); expect(jusqu(p, (x) => x.matchs.length > 0, 90)).toBe(true); expect(revuesVideo(p, p.matchs[0]!)).toEqual([]); }, 60_000);
});
