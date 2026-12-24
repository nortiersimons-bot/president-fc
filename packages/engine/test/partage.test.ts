/** Ce qu'un club pro ne garde pas : agents, clubs formateurs, joueurs, impôt. */
import { describe, expect, it } from 'vitest';
import {
  addDays, assurerMercato, assurerPro, assurerVie, continuer, createPyramid, impotEstime, impotJour, impotNouvelleSaison, indemnite, mouvement, netVente, niveau,
  nouvellePartie, prospecter, repondreOffre, soumisImpot, takeoverCandidates, valeurJoueur, type Categorie, type Partie,
} from '../src/index.ts';

function partie(level: number, bacASable = false): Partie {
  const pyramid = createPyramid('partage'), s = Object.values(pyramid.series).find((x) => x.level === level)!;
  return nouvellePartie({ seed: 'partage', presidentNom: 'T', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable, pyramid, guide: false });
}
/** Une saison close avec ce bilan, puis la nouvelle qui commence. */
function clore(p: Partie, detail: Partial<Record<Categorie, number>>): void {
  const v = assurerVie(p);
  p.pyramid.year++;
  v.bilans.push({ annee: p.pyramid.year - 1, total: Object.values(detail).reduce((a, b) => a + b, 0), detail });
  v.bilan = {};
  impotNouvelleSaison(p);
}

describe('Ce que le club ne garde pas', () => {
  it('une vente laisse sa part à l’agent et aux clubs formateurs', () => {
    const p = partie(1), id = p.squads[p.clubId]![0]!, avant = assurerVie(p).caisse;
    assurerPro(p).offres.push({ id: 'x', playerId: id, club: 'un club suisse', montant: 1_000_000, jusqua: addDays(p.date, 5) });
    expect(repondreOffre(p, 'x', true).ok).toBe(true);
    expect(assurerVie(p).caisse - avant).toBe(850_000);
    expect(netVente(p, 1_000_000)).toBe(850_000);
    expect(netVente(partie(8), 1_000)).toBe(1_000);
  });

  it('un joueur libre se fait payer pour signer chez les pros, pas au village', () => {
    for (const l of [1, 8]) {
      const p = partie(l);
      for (let i = 0; i < 6; i++) { prospecter(p); p.date = addDays(p.date, 7); }
      const libres = assurerMercato(p).candidats.filter((c) => !c.origine && c.arrange === undefined);
      expect(libres.length).toBeGreaterThan(0);
      for (const c of libres) {
        const v = valeurJoueur(p, p.players[c.playerId]!), n = indemnite(p, c.playerId);
        if (l === 8) expect(n).toBe(0); else expect(Math.abs(n - v * 0.2)).toBeLessThanOrEqual(2_500);
      }
    }
  });

  it('l’impôt : un quart du bénéfice, sans l’argent des actionnaires, payé en octobre', () => {
    const p = partie(1);
    clore(p, { sponsors: 5_000_000, salaires: -3_000_000, 'comité': 1_000_000 });
    expect(p.fisc!.du!.montant).toBe(500_000);
    const avant = assurerVie(p).caisse;
    p.date = `${p.pyramid.year}-10-14`; impotJour(p); expect(assurerVie(p).caisse).toBe(avant);
    p.date = `${p.pyramid.year}-10-15`; impotJour(p); impotJour(p); expect(assurerVie(p).caisse).toBe(avant - 500_000);
    expect(p.fisc!.du).toBeUndefined();
  });

  it('les pertes passées réduisent l’impôt, sans l’effacer tout à fait sur un gros bénéfice', () => {
    const p = partie(1);
    clore(p, { salaires: -10_000_000 });
    expect(p.fisc).toEqual({ pertes: 10_000_000 });
    clore(p, { sponsors: 3_000_000 }); // 1 000 000 + 70 % de 2 000 000 déduits
    expect(p.fisc!.pertes).toBe(7_600_000);
    expect(p.fisc!.du!.montant).toBe(150_000);
  });

  it('investir dans le club réduit l’impôt ; une association n’en paie pas, ni le bac à sable', () => {
    const p = partie(1);
    mouvement(p, 'sponsors', 20_000_000);
    const avant = impotEstime(p); expect(avant).toBeGreaterThan(0);
    mouvement(p, 'travaux', -4_000_000);
    expect(impotEstime(p)).toBe(avant - 1_000_000);
    expect(soumisImpot(partie(8))).toBe(false);
    expect(soumisImpot(partie(1, true))).toBe(false);
  });

  it('une saison entière en Pro League passe, et l’impôt dû est bien payé', () => {
    const p = partie(1), an = p.pyramid.year;
    for (let i = 0; i < 400 && p.pyramid.year === an; i++) { continuer(p); if (p.comite) p.comite.reunion = null; }
    expect(niveau(p)).toBeLessThanOrEqual(2);
    const du = p.fisc?.du?.montant ?? 0;
    for (let i = 0; i < 200 && p.date < `${p.pyramid.year}-10-16`; i++) { continuer(p); if (p.comite) p.comite.reunion = null; }
    expect(p.fisc?.du).toBeUndefined();
    expect(assurerVie(p).bilan['impôts'] ?? 0).toBe(du ? -du : 0);
  });
});
