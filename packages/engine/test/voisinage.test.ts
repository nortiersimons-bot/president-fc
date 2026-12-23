import { describe, expect, it } from 'vitest';
import { addDays, aspectVoisin, accueillirOrphelins, actionsSifflet, assurerMercato, assurerVie, bancOrphelin, clubEnFermeture, continuer, coupureDeSerie, createPyramid, lancerSecondePhase, nouvellePartie, prochainMatch, rendreSifflet, seriesTable, siffletOuvert, takeoverCandidates, voisinsProches, voisinageJour, weekday, type Partie } from '../src/index.ts';
const partie = (seed: string, niv: number, wing = 'FFA'): Partie => { const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv && x.wing === wing)!; return nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid }); };

describe('voisinage', () => {
  it('fait bâtir ou vieillir les voisins, deux fois par an', () => {
    const p = partie('v1', 8), l = p.pyramid.series[p.seriesId]!.clubIds, avant = l.map((id) => aspectVoisin(p, id).n); expect(voisinsProches(p)).toHaveLength(10); p.date = '2026-08-01'; voisinageJour(p); p.date = '2027-01-15'; voisinageJour(p);
    expect(l.map((id) => aspectVoisin(p, id).n)).not.toEqual(avant); expect(l.every((id) => aspectVoisin(p, id).n >= 0 && aspectVoisin(p, id).n <= 6)).toBe(true);
  });
  it('accueille les gens d’un club qui ferme, deux groupes au plus', () => {
    let p = partie('v2', 8); for (const g of ['v2', 'v3', 'v4', 'v5']) { p = partie(g, 8); p.date = '2027-04-03'; voisinageJour(p); if (clubEnFermeture(p)) break; } expect(clubEnFermeture(p)).toBeTruthy(); assurerVie(p).caisse = 5000; assurerMercato(p); const n = p.mercato!.candidats.length;
    expect(accueillirOrphelins(p, []).ok).toBe(false); expect(accueillirOrphelins(p, ['joueurs', 'gamins', 'benevoles']).ok).toBe(true); expect(p.mercato!.candidats.length).toBe(n + 2); expect(p.voisinage!.fermeture!.accueil).toEqual(['joueurs', 'gamins']); expect(bancOrphelin(p)).toBeTruthy(); expect(clubEnFermeture(p)).toBeNull();
  });
  it('range les sifflets : le match glisse au mercredi et les actions se jugent', () => {
    let vu = false; for (const g of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) {
      const p = partie(g, 8); for (let i = 0; i < 90 && p.date < '2026-10-01'; i++) continuer(p); p.historique.push({} as never);
      for (let i = 0; i < 60 && !p.voisinage?.greve && p.date < '2026-11-29'; i++) continuer(p, 1); if (!p.voisinage?.greve) continue; const s = p.voisinage.greve.date; expect(weekday(s)).toBe(6); expect(prochainMatch(p)!.date).toBe(addDays(s, 4));
      p.date = s; expect(siffletOuvert(p)).toBeTruthy(); const l = actionsSifflet(p); expect(l.some((x) => x.faute) && l.some((x) => !x.faute)).toBe(true); expect(rendreSifflet(p, l.map((x) => x.faute)).juste).toBe(3); expect(siffletOuvert(p)).toBeNull(); vu = true; break;
    } expect(vu).toBe(true);
  }, 60000);
  it('joue la saison de la réforme en deux temps, avec les points gardés', () => {
    const p = partie('r1', 5); for (let i = 0; i < 300 && p.pyramid.year === 2026; i++) continuer(p); expect(p.pyramid.series.D3FFAC!.clubIds).toHaveLength(12); expect(p.pyramid.reforme!.annee).toBe(2027);
    for (let i = 0; i < 300 && p.pyramid.year === 2027; i++) { if (p.comite?.fin) break; const c = coupureDeSerie(p); if (c && prochainMatch(p) && prochainMatch(p)!.round > 26) { const t = seriesTable(p.pyramid, p.seriesId), haut = new Set(c.premiers); expect(t.slice(0, 6).every((r) => haut.has(r.clubId))).toBe(true); expect(t[0]!.played).toBeGreaterThan(22); expect(lancerSecondePhase(p.pyramid, p.seriesId)).toBe(false); break; } continuer(p); }
    if (p.pyramid.series[p.seriesId]!.phases) expect(coupureDeSerie(p)).toBeTruthy(); for (let i = 0; i < 100 && p.pyramid.year === 2027 && !p.comite?.fin; i++) continuer(p); expect(p.pyramid.year).toBe(2028); expect(p.pyramid.testMatch!.clubs.length).toBe(3);
  }, 90000);
});
