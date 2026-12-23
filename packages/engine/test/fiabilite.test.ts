import { describe, expect, it } from 'vitest';
import {
  assurerTerrain, bilanEnAttente, bilanVu, changerMode, continuer, ficheJoueur, guideDuJour, guideVu, masquerGuide, progressionClub, createPyramid, nouvellePartie, seriesTable, takeoverCandidates, verifierComposition,
} from '../src/index.ts';

function partie(level: number, seed = 'fiab') {
  const pyr = createPyramid(seed);
  const s = Object.values(pyr.series).filter((x) => x.level === level).sort((a, b) => a.id.localeCompare(b.id))[0]!;
  const c = takeoverCandidates(pyr, s.id)[2]!;
  return nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: true, pyramid: pyr });
}

describe('fiabilité (lot A)', () => {
  it('la composition est vérifiée avant le match : un titulaire blessé est signalé', () => {
    const p = partie(9);
    changerMode(p, 'total');
    const t = assurerTerrain(p);
    expect(t.titulaires.filter(Boolean).length).toBe(11);
    const v0 = verifierComposition(p);
    const id = t.titulaires.find((x) => x && !v0.problemes.some((pb) => pb.includes(p.players[x]!.lastName)))!;
    p.players[id]!.injuryDays = 10;
    const v = verifierComposition(p);
    expect(v.valides).toBeLessThan(11);
    expect(v.problemes.some((x) => x.includes(p.players[id]!.lastName) && x.includes('blessé'))).toBe(true);
    t.titulaires[0] = t.titulaires[1]!;
    expect(verifierComposition(p).problemes.some((x) => x.includes('deux fois'))).toBe(true);
  });

  it('effectif trop court : le président est prévenu', () => {
    const p = partie(9);
    const ids = p.squads[p.clubId]!;
    for (const id of ids.slice(0, ids.length - 9)) p.players[id]!.injuryDays = 30;
    const v = verifierComposition(p);
    expect(v.incomplet).toBe(true);
    expect(v.problemes.at(-1)).toContain('moins de onze');
  });

  it('transition de saison : tous les clubs ont joué autant de matchs, la nouvelle série est annoncée', () => {
    const p = partie(9, 'fiab-saison');
    const y = p.pyramid.year;
    const sid = p.seriesId;
    let last = seriesTable(p.pyramid, sid);
    for (let k = 0; k < 420 && p.pyramid.year === y; k++) { last = seriesTable(p.pyramid, sid); continuer(p); }
    expect(p.pyramid.year).toBe(y + 1);
    expect(new Set(last.map((r) => r.played)).size).toBe(1);
    const annonce = p.nouvelles.find((n) => n.type === 'saison' && /clubs, \d+ journées/.test(n.texte));
    expect(annonce).toBeDefined();
    for (const s of Object.values(p.pyramid.series)) {
      const n = s.clubIds.length;
      const rounds = p.pyramid.rounds[s.id] ?? [];
      if (!rounds.length) continue;
      // Séries réformées : 22 journées, puis 10 entre six premiers et entre six derniers.
      expect(rounds.length, s.id).toBe(s.phases ? 32 : n % 2 ? 2 * n : 2 * (n - 1));
      const vus = new Set(rounds[0]!.matches.flatMap((m) => [m[0], m[1]]));
      expect(vus.size).toBe(n - (n % 2));
    }
  }, 300_000);
});

describe('bilan de saison (lot B)', () => {
  it('chaque saison se termine par un bilan complet', () => {
    const p = partie(9, 'fiab-bilan');
    const y = p.pyramid.year;
    for (let k = 0; k < 420 && p.pyramid.year === y; k++) continuer(p);
    const b = bilanEnAttente(p)!;
    expect(b).toBeTruthy();
    expect(b.annee).toBe(y);
    expect(b.sportif.victoires + b.sportif.nuls + b.sportif.defaites).toBeGreaterThan(20);
    expect(b.sportif.position).toBeGreaterThan(0);
    expect(b.finances.recettes.length).toBeGreaterThan(0);
    expect(b.suite.serie).toBe(p.pyramid.series[p.seriesId]!.name);
    expect(b.suite.objectif.length).toBeGreaterThan(0);
    bilanVu(p);
    expect(bilanEnAttente(p)).toBeNull();
    expect(p.photoSaison?.annee).toBe(y + 1);
  }, 300_000);
});

describe('lisibilité (lot C)', () => {
  it('guide des trois semaines, désactivable', () => {
    const p = partie(9, 'fiab-guide');
    const g = guideDuJour(p)!;
    expect(g.semaine).toBe(1);
    expect(g.etapes.map((e) => e.id)).toContain('caisse');
    guideVu(p, 'caisse');
    expect(guideDuJour(p)!.etapes.find((e) => e.id === 'caisse')!.fait).toBe(true);
    masquerGuide(p);
    expect(guideDuJour(p)).toBeNull();
    const sans = nouvellePartie({ seed: 'x', presidentNom: 'T', titre: 'Président', clubId: p.clubId, mode: 'president', bacASable: false, guide: false });
    expect(guideDuJour(sans)).toBeNull();
  });

  it('progression du club et fiche joueur', () => {
    const p = partie(9, 'fiab-prog');
    const l = progressionClub(p);
    expect(l).toHaveLength(9);
    expect(l.find((x) => x.actuel)!.niveau).toBe(9);
    for (let k = 0; k < 40 && p.matchs.length < 3; k++) continuer(p);
    const id = p.squads[p.clubId]![0]!;
    const f = ficheJoueur(p, id)!;
    expect(f.caracteristiques.length).toBeGreaterThanOrEqual(5);
    expect(f.saison.matchs).toBeGreaterThanOrEqual(0);
    expect(f.souhait.length).toBeGreaterThan(0);
  });
});
