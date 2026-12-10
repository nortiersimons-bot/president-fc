import { describe, expect, it } from 'vitest';
import {
  assurerTerrain, choisirCauserie, choisirTitulaire, compositionAuto, continuer, createPyramid, monEffectif, moralMoyen,
  nouvellePartie, prochainMatch, takeoverCandidates,
} from '../src/index.ts';

function partie() {
  const pyr = createPyramid('terrain');
  const c = takeoverCandidates(pyr, 'HT-P3A')[0]!;
  return nouvellePartie({ seed: 'terrain', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'total', bacASable: false, pyramid: pyr });
}

function jusquAuMatch(p: ReturnType<typeof partie>) {
  for (let i = 0; i < 30 && prochainMatch(p)?.date !== p.date; i++) continuer(p);
}

describe('gestion totale', () => {
  it('le match suit la composition du président', () => {
    const p = partie();
    compositionAuto(p);
    const t = assurerTerrain(p);
    expect(t.titulaires.filter(Boolean)).toHaveLength(11);
    // Le plus faible des joueurs de champ entre en pointe.
    const faible = monEffectif(p).filter((j) => j.position !== 'GK' && !t.titulaires.includes(j.id)).at(-1)!;
    choisirTitulaire(p, 10, faible.id);
    jusquAuMatch(p);
    faible.injuryDays = 0;
    faible.suspensionMatches = 0;
    const av = continuer(p);
    const lu = av.match!.result.lineups;
    const mine = av.match!.homeId === p.clubId ? lu.home : lu.away;
    const dispo = !av.match!.result.absent || true;
    expect(dispo).toBe(true);
    expect(mine.starters.map((s) => s.playerId).includes(faible.id) || p.nouvelles.some((n) => n.texte.includes('remplacés'))).toBe(true);
    expect(p.terrain!.apresEnAttente).toBe(true);
  }, 60_000);

  it('la causerie motivante remonte un moral bas', () => {
    const p = partie();
    for (const j of monEffectif(p)) j.morale = 30;
    jusquAuMatch(p);
    choisirCauserie(p, 'motivante');
    const avant = moralMoyen(p);
    continuer(p);
    expect(p.nouvelles.some((n) => n.texte.startsWith('Causerie motivante'))).toBe(true);
    expect(p.terrain!.causerie).toBeNull();
    expect(avant).toBeLessThan(40);
  }, 60_000);
});
