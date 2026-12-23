import { describe, expect, it } from 'vitest';
import {
  aAccueillir, accueillir, arriveDeLoin, assurerJeunes, assurerVie, attachement, coachDe, confierEnfants, continuer, createPyramid, engagerMental, envieLogement, equipesACoacher, estDuCru, formateurActif, integration, jouerMercredi, joueursDuCru, mercrediAVoir, monEffectif, nouvellePartie, pardonDuCru,
  parrainsPossibles, patientsMentaux, publicDuCru, rueAVisiter, saluerRue, seanceMentale, seanceMentalePossible, type MatchJoue, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'rac'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!, p = nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', bacASable: false, mode: 'president', pyramid, clubId: s.clubIds.find((c) => !pyramid.clubs[c]!.u23 && !pyramid.clubs[c]!.reserveOf)! });
  assurerVie(p).caisse = Math.max(assurerVie(p).caisse, 60_000); return p;
};

describe('ce qui attache un joueur', () => {
  it('un joueur prend une équipe d’enfants : elle est encadrée, et il s’attache', () => {
    const p = partie(8), id = monEffectif(p)[4]!.id, e = equipesACoacher(p)[0]!; e.formateur = null; expect(formateurActif(p, e)).toBe(false); expect(confierEnfants(p, id, e.cat).ok).toBe(true); expect(formateurActif(p, e)).toBe(true); expect(coachDe(p, e.cat)).toBe(id);
    let vu = 0; for (let i = 0; i < 210; i++) { const m = mercrediAVoir(p); if (m) { expect(m).toBe(id); expect(jouerMercredi(p, m, 'tirs').ok).toBe(true); expect(mercrediAVoir(p)).toBeNull(); vu++; } continuer(p, 1); } expect(vu).toBeGreaterThan(3); expect(attachement(p, id)).toBeGreaterThan(0.6);
  }, 60_000);
  it('celui qui arrive de loin trouve ses marques en quelques mois, plus vite s’il est bien accueilli', () => {
    const semaines = (bien: boolean) => { const p = partie(3), j = monEffectif(p)[2]!; j.nationality = 'Balkans'; arriveDeLoin(p, j.id); expect(aAccueillir(p)).toBe(j.id); const l = envieLogement(p, j.id), par = parrainsPossibles(p, j.id)[0]!; expect(accueillir(p, j.id, bien ? l : l === 'famille' ? 'studio' : 'famille', par, bien ? ['bonjour', 'frites', 'merci'] : []).ok).toBe(true); expect(aAccueillir(p)).toBeNull(); let n = 0; while (integration(p, j.id)! < 1 && n < 300) { continuer(p, 1); n++; } return n; };
    const a = semaines(true), b = semaines(false); expect(a).toBeLessThan(b); expect(a).toBeGreaterThan(40); expect(b).toBeLessThan(200);
  }, 60_000);
  it('les joueurs du village : la rue saluée fait venir du monde, et la défaite se pardonne', () => {
    const p = partie(8), l = joueursDuCru(p); expect(l.length).toBeGreaterThan(1); expect(l.length).toBeLessThan(monEffectif(p).length); expect(publicDuCru(p, p.date)).toBe(1); expect(rueAVisiter(p)).toBe(true); expect(saluerRue(p, l).ok).toBe(true); expect(publicDuCru(p, p.date)).toBeGreaterThan(1); expect(rueAVisiter(p)).toBe(false);
    const m = { result: { players: monEffectif(p).slice(0, 14).map((j) => ({ playerId: j.id, minutes: 90 })) } } as unknown as MatchJoue; expect(pardonDuCru(p, m, -3)).toBeGreaterThan(-3); expect(pardonDuCru(p, m, -3)).toBeLessThan(0); expect(pardonDuCru(p, m, 3)).toBe(3); const j = monEffectif(p).find((x) => x.nationality !== 'Belgique'); if (j) expect(estDuCru(p, j.id)).toBe(false); expect(assurerJeunes(p).equipes.length).toBeGreaterThan(0);
  });
  it('le préparateur mental n’existe que chez les professionnels, une séance par semaine', () => {
    const q = partie(8); expect(engagerMental(q).ok).toBe(false); const p = partie(1), c = assurerVie(p).caisse; expect(engagerMental(p).ok).toBe(true); expect(assurerVie(p).caisse).toBeLessThan(c); const id = patientsMentaux(p)[0]!, j = p.players[id]!; j.morale = 40; j.form = -4; expect(seanceMentale(p, id, 5).ok).toBe(true); expect(j.morale).toBe(50); expect(j.form).toBe(-2); expect(seanceMentalePossible(p)).toBe(false); expect(seanceMentale(p, id, 5).ok).toBe(false);
  });
});
