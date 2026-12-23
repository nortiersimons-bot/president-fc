import { describe, expect, it } from 'vitest';
import { addDays, bellesChoses, continuer, createPyramid, curieuxPresent, curiositesDuClub, devis, guiderCurieux, horizonJour, lancerProjet, assurerVie, nouvellePartie, prendreIdee, projetsEnCours, remplirValise, suiteTrophee, takeoverCandidates, tropheeOuvert, valeurAffaire, valiseOuverte, visitePossible, voterTrophee, voisinsProches, type Partie } from '../src/index.ts';
const partie = (seed: string, niv: number): Partie => { const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!; return nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid }); };
describe('horizon', () => {
  it('ramène une idée qui fait vraiment baisser le devis ou la durée', () => {
    const p = partie('h1', 8), id = voisinsProches(p, 16).find((x) => bellesChoses(p, x).length)!, i = bellesChoses(p, id)[0]!, avant = devis(p, i)!.cout; expect(prendreIdee(p, id, i, 'prix').ok).toBe(true); expect(devis(p, i)!.cout).toBeCloseTo(avant * .88, -1); expect(visitePossible(p, id)).toBe(false);
    assurerVie(p).caisse = 1e7; expect(lancerProjet(p, i).ok).toBe(true); expect(p.horizon!.idees[i]).toBeUndefined(); const q = partie('h1', 8); assurerVie(q).caisse = 1e7; prendreIdee(q, id, i, 'vite'); lancerProjet(q, i); expect(projetsEnCours(q)[0]!.vite).toBe(true);
  });
  it('guide un collectionneur : les suivants laissent de l’argent', () => {
    const p = partie('h2', 8); expect(curiositesDuClub(p).length).toBeGreaterThanOrEqual(2); p.horizon = { visites: {}, idees: {}, curieux: { date: p.date, nom: 'Klaus', de: 'Dortmund' } }; expect(curieuxPresent(p)).toBeTruthy(); expect(guiderCurieux(p, curiositesDuClub(p)[0]!).ok).toBe(true); expect(curieuxPresent(p)).toBeNull();
    const c = assurerVie(p).caisse; p.matchs.push({ date: p.date, homeId: p.clubId } as never); p.date = addDays(p.date, 1); horizonJour(p); expect(assurerVie(p).caisse).toBeGreaterThan(c);
  });
  it('remplit la valise d’un sélectionné, et le retour change le joueur', () => {
    const p = partie('h3', 1); p.date = '2026-09-18'; horizonJour(p); const s = valiseOuverte(p); expect(s).toBeTruthy(); const j = p.players[s!.id]!, v = valeurAffaire(p, s!.id), f = j.fatigue; expect(remplirValise(p, s!.id, 'crampons').ok).toBe(true); p.date = '2026-10-07'; horizonJour(p); expect(valeurAffaire(p, s!.id)).toBeGreaterThan(v); expect(j.fatigue).toBeGreaterThan(f);
    const q = partie('h3', 1); q.date = '2026-09-18'; horizonJour(q); const id = valiseOuverte(q)!.id, avant = JSON.stringify(q.players[id]); q.date = '2026-10-07'; horizonJour(q); expect(JSON.stringify(q.players[id])).toBe(avant);
  });
  it('vote pour le meilleur joueur, jamais pour les siens', () => {
    const p = partie('h4', 8); for (let i = 0; i < 200 && p.date < '2027-05-21'; i++) { continuer(p); } const t = tropheeOuvert(p)!; expect(t.candidats).toHaveLength(3); t.candidats[0]!.nous = true; expect(voterTrophee(p, t.candidats[0]!.id).ok).toBe(false); expect(voterTrophee(p, t.candidats[1]!.id).ok).toBe(true); expect(t.voix!.reduce((a, b) => a + b, 0)).toBe(p.pyramid.series[p.seriesId]!.clubIds.length); t.gagnant = t.candidats[0]!.id; expect(suiteTrophee(p, 'fidele').ok).toBe(true); expect(tropheeOuvert(p)).toBeNull();
  }, 60000);
});
