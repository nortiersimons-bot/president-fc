import { describe, expect, it } from 'vitest';
import {
  assurerPro, assurerVie, commissionAgent, contratDe, continuer, createPyramid, deposerDossier, droitsTV, exigences, masseSalariale,
  nouvellePartie, proApresMatch, proJour, prolonger, repondreOffre, repondrePresse, seriesTable, takeoverCandidates,
} from '../src/index.ts';

function partie(level: number) {
  const pyr = createPyramid('pro');
  const s = Object.values(pyr.series).find((x) => x.level === level)!;
  const c = takeoverCandidates(pyr, s.id)[0]!;
  return nouvellePartie({ seed: 'pro', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('football professionnel', () => {
  it('contrats, masse salariale et droits TV en D1', () => {
    const p = partie(1);
    const id = p.squads[p.clubId]![0]!;
    const c = contratDe(p, id)!;
    expect(c.salaire).toBeGreaterThan(2_000);
    expect(masseSalariale(p)).toBeGreaterThan(100_000);
    expect(droitsTV(p)).toBeGreaterThan(1_000_000);
    expect(commissionAgent(10_000, 2)).toBe(12_000);
  });

  it('salaires et droits TV versés le 1er du mois', () => {
    const p = partie(2);
    let n = 0;
    while (!assurerVie(p).bilan.salaires && n++ < 40) continuer(p);
    expect(assurerVie(p).bilan.salaires!).toBeLessThan(0);
    expect(assurerVie(p).bilan['droits TV']!).toBeGreaterThan(0);
  }, 120_000);

  it('prolongation : seulement dans la dernière année, une fois par mois', () => {
    const p = partie(1);
    const id = p.squads[p.clubId]![0]!;
    const c = contratDe(p, id)!;
    c.fin = `${p.pyramid.year + 3}-06-30`;
    expect(prolonger(p, id, 2).ok).toBe(false);
    c.fin = `${p.pyramid.year + 1}-06-30`;
    assurerVie(p).caisse = 50_000_000;
    const r = prolonger(p, id, 2);
    if (r.ok) expect(c.fin).toBe(`${p.pyramid.year + 3}-06-30`);
    expect(prolonger(p, id, 2).texte).toMatch(/mois prochain|plus d’un an/);
  });

  it('vendre un joueur sur offre', () => {
    const p = partie(1);
    const id = p.squads[p.clubId]![0]!;
    const pr = assurerPro(p);
    pr.offres.push({ id: 'oX', playerId: id, club: 'un club suisse', montant: 1_000_000, jusqua: '2099-01-01' });
    const avant = assurerVie(p).caisse;
    expect(repondreOffre(p, 'oX', true).ok).toBe(true);
    expect(p.squads[p.clubId]).not.toContain(id);
    expect(assurerVie(p).caisse).toBe(avant + 850_000); // agent 10 %, clubs formateurs 5 %
  });

  it('licence : dossier exigé, retrait de points pour dettes, refus = classé dernier', () => {
    const p = partie(2);
    expect(exigences(p, 1).some((e) => /Dossier de licence/.test(e.quoi) && !e.ok)).toBe(true);
    p.date = `${p.pyramid.year + 1}-02-01`;
    expect(deposerDossier(p).ok).toBe(true);
    expect(exigences(p, 1).some((e) => /Dossier de licence/.test(e.quoi) && e.ok)).toBe(true);
    assurerVie(p).caisse = -100_000;
    p.date = `${p.pyramid.year + 1}-03-02`;
    proJour(p);
    expect(p.pyramid.penalites?.[p.clubId]).toBe(3);
    p.date = `${p.pyramid.year + 1}-04-24`;
    proJour(p);
    const t = seriesTable(p.pyramid, p.seriesId);
    expect(t.at(-1)!.clubId).toBe(p.clubId);
  });

  it('conférence de presse après un match', () => {
    const p = partie(1);
    proApresMatch(p, 0, 2);
    expect(assurerPro(p).conference?.contexte).toBe('defaite');
    expect(repondrePresse(p, 'groupe').ok).toBe(true);
    expect(assurerPro(p).conference).toBeNull();
  });

  it('pas de couche pro en amateur', () => {
    const p = partie(6);
    expect(contratDe(p, p.squads[p.clubId]![0]!)).toBeNull();
    expect(masseSalariale(p)).toBe(0);
  });
});
