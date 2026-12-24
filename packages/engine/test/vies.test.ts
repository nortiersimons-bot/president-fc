import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; return E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'president', bacASable: false, pyramid }); };
const jusqua = (p: E.Partie, f: () => unknown, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));

describe('la vie de ceux qui jouent', () => {
  it('papa un jour de match : partir coûte un joueur, rester peut coûter bien plus', () => {
    let p!: E.Partie; for (let k = 0; ; k++) { p = partie(`papa${k}`, 6); if (jusqua(p, () => E.papaDuJour(p), 300)) break; }
    const id = E.papaDuJour(p)!, a = copie(p); expect(E.repondrePapa(a, 'part').ok).toBe(true); expect(E.papaDuJour(a)).toBeNull(); const m = E.continuer(a).match!; expect([...m.result.lineups.home.starters, ...m.result.lineups.away.starters].some((x) => x.playerId === id)).toBe(false);
    expect(jusqua(a, () => E.bebeEnVisite(a), 25)).toBe(true); expect(E.offrirBody(a).ok).toBe(true); expect(a.vies!.enfants).toHaveLength(1); expect(E.bebeEnVisite(a)).toBeNull(); expect(a.players[id]!.morale).toBeGreaterThanOrEqual(60);
    const b = copie(p); E.repondrePapa(b, 'joue'); b.vies!.papa!.minute = 30; expect(E.incidentPrevu(b, E.prochainRendezVous(b)!)).toEqual({ type: 'telephone', minute: 30 }); const avant = b.players[id]!.morale, c = copie(b); E.continuer(b); E.continuer(b, 1); expect(b.vies!.papa!.rate).toBe(true); expect(b.players[id]!.morale).toBeLessThan(avant);
    const m2 = E.continuer(c).match!; expect(E.reglerIncident(c, m2, { type: 'telephone', prevenu: true })).toMatch(/crampons/); E.continuer(c, 1); expect(c.vies!.papa!.rate).toBeUndefined(); expect(c.players[id]!.morale).toBeGreaterThan(b.players[id]!.morale);
  }, 120_000);
  it('le mois de jeûne avance de onze jours par an, et le soleil se couche quand il faut', () => {
    expect(E.moisDeJeune('2026-08-01').debut.slice(0, 7)).toBe('2027-02'); expect(E.moisDeJeune('2027-08-01').debut.slice(0, 7)).toBe('2028-01'); expect(E.moisDeJeune('2027-02-20').debut.slice(0, 7)).toBe('2027-02');
    expect(Math.abs(E.coucherDuSoleil('2027-02-10') - (17 * 60 + 48))).toBeLessThan(8); expect(Math.abs(E.coucherDuSoleil('2027-06-21') - 22 * 60)).toBeLessThan(8); expect(Math.abs(E.coucherDuSoleil('2027-12-21') - (16 * 60 + 38))).toBeLessThan(8);
    const p = partie('jeune', 6); expect(jusqua(p, () => E.jeunePropose(p), 260)).toBe(true); const v = E.assurerVie(p).caisse, x = E.assurerVestiaire(p).ambiance; expect(E.tenirTableJeune(p, 'village', 1).ok).toBe(true); expect(E.assurerVie(p).caisse).toBeLessThan(v); expect(E.assurerVestiaire(p).ambiance).toBeGreaterThan(x); expect(E.jeunePropose(p)).toBe(false); expect(E.jeuneAccompagne(p)).toBe(true); p.date = E.addDays(p.vies!.jeune!.fin, 1); expect(E.jeuneAccompagne(p)).toBe(false);
  }, 60_000);
  it('l’entraîneur convoité : vendre, retenir ou refuser, trois suites différentes', () => {
    let p!: E.Partie; for (let k = 0; ; k++) { p = partie(`convoite${k}`, 5); if (jusqua(p, () => E.tractationEnCours(p), 300)) break; }
    const x = E.tractationEnCours(p)!, a = copie(p), b = copie(p), c = copie(p); expect(p.pyramid.clubs[x.club]).toBeTruthy();
    let n = 0; while (!E.demanderPlus(a).parti) { n++; expect(n).toBeLessThan(12); } expect(E.tractationEnCours(a)).toBeNull(); expect(a.coaches[a.clubId]!.tactics).toBe(Math.max(1, x.membre.competence - 1)); jusqua(a, () => !a.vies!.boude, 70); expect(a.vies!.boude).toBeUndefined();
    const caisse = E.assurerVie(b).caisse; expect(E.vendreCoach(b).ok).toBe(true); expect(E.assurerVie(b).caisse).toBe(caisse + x.offre); expect(E.membre(b, 'entraineur')).toBeUndefined();
    expect(E.retenirCoach(c).ok).toBe(true); const m = E.membre(c, 'entraineur')!; expect(m.mensuel).toBeGreaterThan(x.membre.mensuel); expect(Number(m.fin!.slice(0, 4))).toBeGreaterThanOrEqual(c.pyramid.year + 2);
  }, 120_000);
  it('tout cela reste rare', () => {
    let papas = 0, coachs = 0; for (let k = 0; k < 6; k++) { const p = partie(`rarevie${k}`, [6, 2, 7, 4, 5, 3][k]!); let vu = ''; for (let i = 0; i < 330; i++) { if (E.papaDuJour(p) && vu !== p.date) { papas++; vu = p.date; } E.continuer(p, 1); } if (p.vies?.vus?.convoite) coachs++; }
    expect(papas).toBeGreaterThan(0); expect(papas).toBeLessThan(18); expect(coachs).toBeGreaterThan(0);
  }, 240_000);
});
