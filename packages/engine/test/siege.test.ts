import { describe, expect, it } from 'vitest';
import { addDays, adieuxPossibles, assurerEntourage, assurerVie, auSiege, candidatsReleve, choisirReleve, confierCle, convaincreFede, createPyramid, nouvellePartie, ouvrirScrutin, passerEcharpe, reglesProposables, scrutinPossible, siegeJour, takeoverCandidates, voterFede, type Partie } from '../src/index.ts';
const partie = (seed: string, niv: number): Partie => { const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!; const p = nouvellePartie({ seed, presidentNom: 'Ana Test', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid }); for (const annee of [2024, 2025]) p.historique.push({ annee, clubId: p.clubId } as never); assurerVie(p).caisse = 1e6; return p; };
describe('siège et relève', () => {
  it('fait campagne, gagne le siège, puis fait passer une règle qui change la caisse', () => {
    const p = partie('s1', 8); p.date = '2027-04-12'; expect(scrutinPossible(p)).toBe('siege'); for (const id of p.pyramid.series[p.seriesId]!.clubIds) assurerEntourage(p).liens[`club:${id}`] = 90; expect(ouvrirScrutin(p, 'siege').ok).toBe(true);
    for (const v of p.siege!.scrutin!.voix.filter((x) => x.avis !== 'pour').slice(0, 4)) expect(convaincreFede(p, v.club, true).ok).toBe(true); expect(voterFede(p).ok).toBe(true); expect(auSiege(p)).toBe(true); expect(scrutinPossible(p)).toBeNull();
    p.date = '2027-05-10'; expect(scrutinPossible(p)).toBe('regle'); expect(reglesProposables(p)).toContain('jeunes'); expect(ouvrirScrutin(p, 'jeunes').ok).toBe(true); expect(voterFede(p).ok).toBe(true); expect(p.siege!.scrutin!.resultat!.gagne).toBe(true); p.pyramid.year++; p.date = '2027-09-01'; const c = assurerVie(p).caisse; siegeJour(p); expect(assurerVie(p).caisse).toBeGreaterThan(c); expect(p.siege!.regles![0]!.gain).toBeGreaterThan(0);
  });
  it('un refus se paie et la parole est limitée', () => {
    const p = partie('s2', 8); p.date = '2027-04-12'; ouvrirScrutin(p, 'siege'); const l = p.siege!.scrutin!.voix.filter((x) => x.avis !== 'pour'); for (const v of l.slice(0, 4)) convaincreFede(p, v.club, false); expect(p.siege!.scrutin!.reste).toBe(Math.max(0, 4 - l.length)); if (l[4]) expect(convaincreFede(p, l[4].club, true).ok).toBe(false);
  });
  it('prépare la relève et continue avec elle', () => {
    const p = partie('s3', 8), l = candidatsReleve(p); expect(l).toHaveLength(4); expect(new Set(l.map((x) => x.passe)).size).toBe(4); expect(choisirReleve(p, 'capitaine').ok).toBe(true); expect(adieuxPossibles(p)).toBe(false); expect(confierCle(p, 'caisse').ok).toBe(true); expect(confierCle(p, 'tribune').ok).toBe(true); expect(confierCle(p, 'caisse').ok).toBe(false);
    p.date = addDays(p.date, 31); siegeJour(p); expect(adieuxPossibles(p)).toBe(true); assurerEntourage(p).liens['club:x'] = 90; expect(passerEcharpe(p, 'carnet').ok).toBe(true); expect(p.president.passe).toBe('joueur'); expect(p.president.nom).not.toBe('Ana Test'); expect(p.siege!.anciens![0]!.nom).toBe('Ana Test'); expect(p.entourage!.liens['club:x']).toBe(90); expect(p.siege!.releve).toBeUndefined();
  });
  it('ne fait rien à la première saison ni sans le demander', () => { const p = partie('s4', 8); p.historique = []; p.date = '2027-04-12'; expect(scrutinPossible(p)).toBeNull(); const a = JSON.stringify(p); siegeJour(p); expect(JSON.stringify(p)).toBe(a); });
});
