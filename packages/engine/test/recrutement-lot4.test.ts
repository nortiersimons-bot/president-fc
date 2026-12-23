import { describe, expect, it } from 'vitest';
import {
  addDays, assurerInformateurs, assurerMercato, assurerVie, continuer, createPyramid, detectionEnCours, detectionPossible, exerciceSuivant, EXOS, extraits, faireSuivre, garderInconnus, inconnus, motTuyau, niveauEstime, notes, nouvellePartie, ouvrirDetection, playerAbility, precision,
  prospecter, rapport, regarderDePres, regardsRestants, repondreTuyau, suiviDe, suivisMax, tuyauEnCours, videoPrete, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'recru'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!, p = nouvellePartie({ seed, presidentNom: 'Test', mode: 'president', pyramid, clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.u23)!, bacASable: false } as never);
  assurerVie(p).caisse = Math.max(assurerVie(p).caisse, 20_000); return p;
};
const avance = (p: Partie, jours: number) => { const fin = addDays(p.date, jours); for (let i = 0; i < jours * 3 && p.date < fin; i++) continuer(p, 1); };

describe('faire suivre un joueur', () => {
  it('le rapport se remplit de semaine en semaine et le niveau se précise', () => {
    const p = partie(7); prospecter(p); const l = assurerMercato(p).candidats, id = l[0]!.playerId, c = l[0]!; for (let i = 0; i < suivisMax(p); i++) expect(faireSuivre(p, l[i]!.playerId).ok).toBe(true); expect(faireSuivre(p, l[suivisMax(p)]!.playerId).ok).toBe(false);
    expect(rapport(p, id).every((x) => x.texte === null)).toBe(true); const flou = precision(p, id); avance(p, 4); expect(suiviDe(p, id)!.passages).toBe(1); expect(rapport(p, id)[1]!.texte).toBeNull(); expect(videoPrete(p, id)).toBe(false);
    avance(p, 30); expect(suiviDe(p, id)!.fini).toBe(true); expect(rapport(p, id).every((x) => x.texte)).toBe(true); expect(precision(p, id)).toBeLessThan(flou); expect(videoPrete(p, id)).toBe(true); expect(assurerMercato(p).candidats).toContain(c);
  }, 60_000);
  it('en moyenne, cinq passages valent mieux qu’une estimation, sans être parfaits', () => {
    let avant = 0, apres = 0, n = 0, exact = 0;
    for (let g = 0; g < 8; g++) { const p = partie(7, `s${g}`); prospecter(p); const l = assurerMercato(p).candidats.slice(0, 2); for (const c of l) { avant += Math.abs(c.flou); faireSuivre(p, c.playerId); } avance(p, 34); for (const c of l) { if (!p.players[c.playerId]) continue; const e = Math.abs(niveauEstime(p, c) - playerAbility(p.players[c.playerId]!)); apres += e; n++; if (e < 0.02) exact++; } }
    expect(n).toBeGreaterThan(8); expect(apres / n).toBeLessThan(avant / 16); expect(exact).toBeLessThan(n);
  }, 120_000);
  it('la vidéo montre trois actions, dont une erreur', () => { const p = partie(7); prospecter(p); for (const c of assurerMercato(p).candidats) { const x = extraits(p, c.playerId); expect(x).toHaveLength(3); expect(x[0]!.ok).toBe(true); expect(x[2]!.ok).toBe(false); expect(extraits(p, c.playerId)).toEqual(x); } });
});

describe('les informateurs', () => {
  it('un tuyau arrive, se vérifie, et on apprend à qui se fier', () => {
    const p = partie(7); for (let i = 0; i < 90 && !tuyauEnCours(p); i++) continuer(p, 1); const t = tuyauEnCours(p)!; expect(motTuyau(p)).toMatch(/joueur/);
    expect(repondreTuyau(p, 'verre').ok).toBe(true); expect(tuyauEnCours(p)).toBeNull(); const c = assurerMercato(p).candidats.at(-1)!; expect(c.origine).toBe(t.club); expect(!!c.mecontent).toBe(t.vrai);
    faireSuivre(p, c.playerId); avance(p, 5); const g = assurerInformateurs(p).gens[t.de]; expect(g.bons + g.rates).toBe(1);
  }, 60_000);
  it('sans réponse, il repart et rien ne change', () => { const p = partie(7); for (let i = 0; i < 90 && !tuyauEnCours(p); i++) continuer(p, 1); const n = assurerMercato(p).candidats.length, ids = p.nextPlayer; avance(p, 14); expect(tuyauEnCours(p)).toBeNull(); expect(assurerMercato(p).candidats.length).toBeLessThanOrEqual(n); expect(p.nextPlayer).toBe(ids); }, 60_000);
});

describe('la journée de détection', () => {
  it('trente inconnus, cinq regards par exercice, trois gardés au plus', () => {
    const p = partie(7); expect(detectionPossible(p)).toBe(p.date.slice(5) <= '07-25'); expect(ouvrirDetection(p).ok).toBe(true); expect(ouvrirDetection(p).ok).toBe(false);
    const l = inconnus(p); expect(l).toHaveLength(30); expect(inconnus(p).map((x) => x.joueur.lastName)).toEqual(l.map((x) => x.joueur.lastName)); const force = p.pyramid.clubs[p.clubId]!.strength; expect(l.filter((x) => playerAbility(x.joueur) > force - 0.6).length).toBeLessThan(12);
    for (const e of EXOS) { void e; for (let n = 1; n <= 7; n++) regarderDePres(p, n); expect(regardsRestants(p)).toBe(0); exerciceSuivant(p); } expect(notes(p, 1)).toHaveLength(3); expect(notes(p, 7)).toHaveLength(0);
    const avant = p.squads[p.clubId]!.length, r = garderInconnus(p, [1, 2, 3, 4]); expect(p.squads[p.clubId]!.length).toBe(avant + r.signes.length); expect(r.signes.length).toBeLessThanOrEqual(3); expect(detectionEnCours(p)).toBeNull(); expect(detectionPossible(p)).toBe(false);
  });
  it('en Pro League, ceux qu’on garde reçoivent un contrat', () => { const p = partie(1); assurerVie(p).caisse = 9e6; ouvrirDetection(p); for (const _ of EXOS) { void _; exerciceSuivant(p); } const r = garderInconnus(p, [5]); expect(r.ok).toBe(true); });
});
