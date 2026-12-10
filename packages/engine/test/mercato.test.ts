import { describe, expect, it } from 'vitest';
import {
  chancesAccord, continuer, createPyramid, fenetreOuverte, inviterEssai, liberer, nouvellePartie, proposer, prospecter, qualifie,
  takeoverCandidates,
} from '../src/index.ts';

function partie(bac = true) {
  const pyr = createPyramid('mercato');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'mercato', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: bac, pyramid: pyr });
}

describe('transferts amateurs', () => {
  it('prospection, essai et signature pendant la période des transferts', () => {
    const p = partie();
    expect(fenetreOuverte(p)).toBe(true);
    const r = prospecter(p);
    expect(r.ok).toBe(true);
    expect(prospecter(p).ok).toBe(false);
    const cands = p.mercato!.candidats;
    expect(cands.length).toBeGreaterThanOrEqual(3);
    const avant = p.squads[p.clubId]!.length;
    let signe = false;
    for (const c of [...cands]) {
      inviterEssai(p, c.playerId);
      if (proposer(p, c.playerId, 'titulaire').ok) { signe = true; break; }
    }
    // Avec un rôle de titulaire, au moins un des joueurs repérés finit par accepter sur quelques semaines.
    for (let w = 0; w < 6 && !signe; w++) {
      for (let d = 0; d < 7; d++) continuer(p);
      if (!fenetreOuverte(p)) break;
      prospecter(p);
      for (const c of [...p.mercato!.candidats]) if (proposer(p, c.playerId, 'titulaire').ok) { signe = true; break; }
    }
    expect(signe).toBe(true);
    expect(p.squads[p.clubId]!.length).toBe(avant + 1);
  }, 120_000);

  it('les chances baissent quand on promet un banc', () => {
    const p = partie();
    prospecter(p);
    const c = p.mercato!.candidats[0]!;
    expect(chancesAccord(p, c.playerId, 'titulaire')).toBeGreaterThan(chancesAccord(p, c.playerId, 'remplaçant'));
  });

  it('pas de désaffiliation en juillet-août ; transfert d’automne non qualifié', () => {
    const p = partie();
    const id = p.squads[p.clubId]![0]!;
    expect(liberer(p, id).ok).toBe(false);
    while (p.date < `${p.pyramid.year}-09-15`) continuer(p);
    expect(liberer(p, id).ok).toBe(true);
    expect(qualifie(p, id)).toBe(true);
  }, 120_000);

  it('démissions annoncées en avril, effectives à la fin de saison', () => {
    const p = partie();
    let n = 0;
    const an = p.pyramid.year;
    while (p.date < `${an + 1}-04-02` && n++ < 400) continuer(p);
    expect(p.mercato!.annonces).toBe(an);
    const depart = p.mercato!.departs.map((d) => d.playerId);
    while (p.historique.length < 1 && n++ < 600) continuer(p);
    for (const id of depart) expect(p.squads[p.clubId]).not.toContain(id);
    expect(p.squads[p.clubId]!.length).toBeGreaterThanOrEqual(16);
  }, 240_000);
});
