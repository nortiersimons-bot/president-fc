import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
const partie = (seed: string, n = 8) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.name.includes('U23'))!, pyramid } as never); E.assurerVie(p).caisse = 50_000; return p; };
const jusqua = (p: E.Partie, f: () => boolean, n = 420) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); expect(f()).toBe(true); };
const caisse = (p: E.Partie) => E.assurerVie(p).caisse;
describe('soirées d’hiver, salle prêtée et jogging', () => {
  it('les cartes : cinq plis, on fournit la couleur, l’atout l’emporte', () => {
    const p = partie('ve0'), { mains, atout } = E.donneCartes(p, 0); expect(new Set(mains.flat()).size).toBe(20);
    expect(E.cartesJouables([0, 9, 10], 1)).toEqual([9, 10]); expect(E.cartesJouables([0, 1], 3)).toEqual([0, 1]); expect(E.gagnantPli([7, 8, 6, 5], 1)).toBe(1); expect(E.gagnantPli([0, 31, 3, 2], 1)).toBe(2);
    let tour = 0; const pris = [0, 0], m = mains.map((x) => [...x]); for (let k = 0; k < E.PLIS; k++) { const pli: number[] = []; for (let i = 0; i < 4; i++) { const j = (tour + i) % 4, c = E.carteOrdi(m[j]!, pli, atout); expect(E.cartesJouables(m[j]!, pli.length ? E.couleurCarte(pli[0]!) : null)).toContain(c); m[j]!.splice(m[j]!.indexOf(c), 1); pli.push(c); } tour = (tour + E.gagnantPli(pli, atout)) % 4; pris[tour % 2]!++; } expect(pris[0]! + pris[1]!).toBe(5);
  });
  it('une soirée s’affiche, l’avance s’arrête, l’argent rentre, et l’on attend avant de recommencer', () => {
    const p = partie('ve1'); jusqua(p, () => E.obstacleVeillee(p, 'quiz') === null); expect(E.prevoirVeillee(p, 'quiz').ok).toBe(true); expect(E.obstacleVeillee(p, 'cartes')).not.toBeNull(); for (let i = 0; i < 6 && !E.veilleeDuJour(p); i++) E.continuer(p); expect(E.veilleeDuJour(p)!.jeu).toBe('quiz');
    const q = E.questionsQuiz(p); expect(q).toHaveLength(E.QUESTIONS_QUIZ); for (const x of q) { expect(new Set(x.choix).size).toBe(3); expect(x.bon).toBeGreaterThanOrEqual(0); }
    const a = caisse(p), r = E.finirQuiz(p, 5); expect(r.ok).toBe(true); expect(caisse(p)).toBeGreaterThan(a + 80); expect(E.finirQuiz(p, 5).ok).toBe(false); expect(E.obstacleVeillee(p, 'quiz')).toContain('Trop tôt'); expect(p.veillees!.faites![0]!.gagne).toBe(true);
  });
  it('les questions du quiz disent vrai', () => { const p = partie('ve2'); jusqua(p, () => p.matchs.length > 2, 200); for (let d = 0; d < 5; d++) { for (const x of E.questionsQuiz(p)) if (x.q.includes('bénévoles')) expect(x.choix[x.bon]).toBe(String(E.assurerVie(p).benevoles.length)); E.continuer(p, 1); } });
  it('le bingo : trois lots, le lot boudé attire moins, rendre le lot plaît plus que le garder', () => {
    const p = partie('ve3'), boude = E.lotBoude(p), autres = (['tarte', 'fleurs', 'coiffeur'] as const); jusqua(p, () => E.obstacleVeillee(p, 'bingo') === null); expect(E.prevoirVeillee(p, 'bingo', ['tarte']).ok).toBe(false); const autre = (['jambon', 'vidange', 'friteuse'] as const).find((x) => x !== boude)!;
    expect(E.attendusVeillee(p, 'bingo', [autre, autres[0], autres[1]])).toBeGreaterThan(E.attendusVeillee(p, 'bingo', [boude, autres[0], autres[1]])); expect(E.prevoirVeillee(p, 'bingo', [autre, 'tarte', 'fleurs']).ok).toBe(true); jusqua(p, () => !!E.veilleeDuJour(p), 15);
    const b = E.bingoDuSoir(p); expect(new Set(b.carton).size).toBe(9); expect(E.ligneComplete(b.carton, b.carton.slice(0, 3))).toBe(true); expect(E.ligneComplete(b.carton, b.carton.slice(0, 2))).toBe(false); const q = JSON.parse(JSON.stringify(p)) as E.Partie; E.finirBingo(p, 'garde'); E.finirBingo(q, 'rend'); expect(q.supporters!.humeur).toBeGreaterThan(p.supporters!.humeur);
  });
  it('la salle prêtée : la caution couvre ce que l’on a vu', () => {
    const p = partie('ve4'); jusqua(p, () => !!E.demandeEnCours(p), 800); p.veillees!.demande!.quoi = 'etudiants'; const a = caisse(p), prix = p.veillees!.demande!.prix; expect(E.repondreLocation(p, 300).ok).toBe(true); expect(caisse(p)).toBe(a + prix); jusqua(p, () => !!E.etatDesLieux(p), 30);
    const l = E.etatDesLieux(p)!; expect(l.degats.length).toBeGreaterThan(1); const q = JSON.parse(JSON.stringify(p)) as E.Partie; E.passerEtatDesLieux(p, l.degats); E.passerEtatDesLieux(q, []); expect(caisse(p)).toBeGreaterThan(caisse(q)); expect(E.etatDesLieux(p)).toBeNull();
  });
  it('le jogging : la commune doit être d’accord, le dossard se vend, et l’on court', () => {
    const p = partie('ve5'); const v = E.assurerVie(p); v.commune.relation = 60; jusqua(p, () => { v.commune.relation = 60; return E.obstacleJogging(p) === null; }); v.commune.relation = 20; expect(E.obstacleJogging(p)).toContain('commune'); v.commune.relation = 60;
    const s = E.sponsorsDossard(p)[0], a = caisse(p); expect(E.preparerJogging(p, 5, s?.id ?? null).ok).toBe(true); if (s) { expect(caisse(p)).toBe(a + s.montant); expect(v.sponsors.find((x) => x.id === s.id)!.visibilite).toBeGreaterThanOrEqual(2); }
    for (let i = 0; i < 20 && !E.joggingDuJour(p); i++) E.continuer(p); const j = E.joggingDuJour(p)!; expect(j.inscrits).toBe(E.coureursAttendus(p, 5)); const q = JSON.parse(JSON.stringify(p)) as E.Partie; expect(E.courirJogging(p, 1).place).toBe(1); expect(E.courirJogging(q, 0.1).place).toBeGreaterThan(20); expect(E.obstacleJogging(p)).not.toBeNull();
  });
  it('rien pour les clubs professionnels', () => { const p = partie('ve6', 1); expect(E.obstacleVeillee(p, 'bingo')).not.toBeNull(); expect(E.obstacleJogging(p)).not.toBeNull(); });
});
