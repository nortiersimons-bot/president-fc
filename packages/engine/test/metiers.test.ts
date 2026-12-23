import { describe, expect, it } from 'vitest';
import {
  absentsTravail, addDays, ageDe, assurerMercato, assurerVie, contentEnVoiture, continuer, convaincrePatron, coutSemiPro, createPyramid, emploiTenu, entraineurJoueur, envieDeTravail, finirCote, fondDEte, jourDeMatch, lieuDuSponsor, limiteCote, membre, metiersApresMatch, metiersJour, monEffectif, niveau, nommerEntraineurJoueur,
  nouvellePartie, parkingDuJour, partirEnVoiture, patronAVoir, peutEntrainer, prixJournee, prochainRendezVous, prospecter, reglerSemiPro, SEANCES_ETE, seanceDEte, sponsorsQuiEmbauchent, trouverEmploi, type MatchJoue, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'met'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!, p = nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', bacASable: false, mode: 'president', pyramid, clubId: s.clubIds.find((c) => !pyramid.clubs[c]!.u23 && !pyramid.clubs[c]!.reserveOf)! });
  assurerVie(p).caisse = Math.max(assurerVie(p).caisse, 60_000); return p;
};
const jusqua = (p: Partie, ok: () => boolean, max = 200) => { for (let i = 0; i < max && !ok(); i++) continuer(p, 1); return ok(); };

describe('le patron', () => {
  it('quand il cède, le joueur est là le jour du match, et lui seul', () => {
    const p = partie(8); expect(jusqua(p, () => !!patronAVoir(p))).toBe(true); const k = patronAVoir(p)!, avant = absentsTravail(p, k.date); expect(avant).toContain(k.id);
    const r = convaincrePatron(p, k, 'remplacer', 7); expect(r.ok).toBe(true); expect(absentsTravail(p, k.date)).toEqual(avant.filter((x) => x !== k.id)); expect(patronAVoir(p)?.id).not.toBe(k.id);
  }, 60_000);
  it('deux essais, pas trois', () => {
    const p = partie(8); jusqua(p, () => !!patronAVoir(p)); const k = patronAVoir(p)!; let n = 0; for (const a of ['remplacer', 'places', 'micro'] as const) { const r = convaincrePatron(p, k, a, 0); n++; if (r.fini) break; } expect(n).toBeLessThanOrEqual(2);
  }, 60_000);
});

describe('un emploi et une mi-temps', () => {
  it('le bon emploi fait baisser la prime, et le partenaire n’embauche qu’une fois', () => {
    const p = partie(7); assurerVie(p).sponsors = ['a', 'b', 'c', 'd', 'e'].map((x) => ({ id: x, nom: `${({ a: 'Garage', b: 'Boulangerie', c: 'Toiture' } as Record<string, string>)[x] ?? 'Agence'} ${x}`, montant: 500, saison: p.pyramid.year })); for (let i = 0; i < 4; i++) { delete assurerMercato(p).prospections; delete assurerMercato(p).dernierePropection; prospecter(p); }
    const c = assurerMercato(p).candidats[0]!, s = sponsorsQuiEmbauchent(p), bon = s.find((x) => lieuDuSponsor(x.nom) === envieDeTravail(p, c.playerId)) ?? s[0]!; c.attente = 40; expect(trouverEmploi(p, c.playerId, bon.id).ok).toBe(true); expect(c.attente).toBeLessThan(35); expect(sponsorsQuiEmbauchent(p).some((x) => x.id === bon.id)).toBe(false);
    const j = monEffectif(p)[0]!; emploiTenu(p, j.id, c.emploi); for (let i = 0; i < 80; i++) expect(absentsTravail({ ...p }, addDays('2026-07-01', i)).includes(j.id) && ageDe(j, p.date) > 24).toBe(false);
    const m = j.morale; assurerVie(p).sponsors = []; metiersJour(p); expect(p.metiers!.emplois[j.id]).toBeUndefined(); expect(j.morale).toBeLessThan(m);
  });
  it('la mi-temps se paie avec les charges, et n’existe qu’en nationale', () => {
    const p = partie(4), id = monEffectif(p)[2]!.id, x = prixJournee(p); assurerVie(p).caisse = 90_000; expect(reglerSemiPro(p, id, 2).ok).toBe(true); expect(coutSemiPro(p)).toBe(2 * (x.salaire + x.charges)); const c = assurerVie(p).caisse; p.date = '2026-10-01'; metiersJour(p); expect(assurerVie(p).caisse).toBe(c - coutSemiPro(p));
    expect(reglerSemiPro(p, id, 0).ok).toBe(true); expect(coutSemiPro(p)).toBe(0); const q = partie(8); expect(reglerSemiPro(q, monEffectif(q)[0]!.id, 1).ok).toBe(false);
  });
});

describe('les voitures', () => {
  it('chacun peut trouver sa place, une seule fois par déplacement', () => {
    const p = partie(8); let vus = 0; for (let i = 0; i < 160 && vus < 4; i++) {
      if (jourDeMatch(p) && prochainRendezVous(p)!.awayId === p.clubId) { const k = parkingDuJour(p)!; expect(k.passagers).toHaveLength(5); for (const x of k.passagers) expect(k.voitures.some((v) => contentEnVoiture(x.envie, v.conducteur) >= 0)).toBe(true); if (!vus) { const f = k.passagers.map((x) => p.players[x.id]!.form); const r = partirEnVoiture(p, k, k.passagers.map((x) => k.voitures.findIndex((v) => contentEnVoiture(x.envie, v.conducteur) >= 0))); expect(r.mal).toBe(0); expect(k.passagers.every((x, n) => p.players[x.id]!.form >= f[n]!)).toBe(true); expect(parkingDuJour(p)).toBeNull(); } vus++; }
      continuer(p, 1);
    } expect(vus).toBeGreaterThan(1);
  }, 60_000);
});

describe('les côtes de juillet', () => {
  it('cinq séances au plus ; la montée de trop blesse, le fond s’use à l’automne', () => {
    const p = partie(8); let n = 0, l = 0; expect(jusqua(p, () => seanceDEte(p) !== null, 40)).toBe(true); while (p.date < '2026-09-20') { if (seanceDEte(p)) { const lim = limiteCote(p), trop = n === 1, r = finirCote(p, lim + (trop ? 1 : 0)); expect(r.trop).toBe(trop); if (trop) l = monEffectif(p).filter((j) => j.injuryDays >= 7).length; n++; expect(seanceDEte(p)).toBeNull(); } continuer(p, 1); }
    expect(n).toBeGreaterThan(2); expect(n).toBeLessThanOrEqual(SEANCES_ETE); expect(l).toBeGreaterThan(0); p.date = `${p.pyramid.year}-09-10`; const f = fondDEte(p); expect(f).toBeGreaterThan(0.4); const j = monEffectif(p)[4]!; j.fatigue = 40; metiersApresMatch(p, { result: { events: [], players: [{ playerId: j.id, minutes: 90 }] } } as unknown as MatchJoue); expect(j.fatigue).toBeLessThan(40);
    p.date = `${p.pyramid.year}-11-20`; expect(fondDEte(p)).toBe(0);
  }, 60_000);
});

describe('l’entraîneur-joueur', () => {
  it('il prend l’équipe, sans salaire, et la rend en partant', () => {
    const p = partie(8), j = monEffectif(p)[5]!; j.birthDate = '1993-02-02'; expect(peutEntrainer(p, j.id)).toBe(true); expect(nommerEntraineurJoueur(p, j.id).ok).toBe(true); expect(entraineurJoueur(p)).toBe(j.id); expect(membre(p, 'entraineur')!.mensuel).toBe(0); expect(p.coaches[p.clubId]!.tactics).toBe(membre(p, 'entraineur')!.competence);
    p.squads[p.clubId] = p.squads[p.clubId]!.filter((x) => x !== j.id); metiersJour(p); expect(entraineurJoueur(p)).toBeNull(); expect(niveau(p)).toBe(8); const q = partie(3), k = monEffectif(q)[0]!; k.birthDate = '1990-01-01'; expect(peutEntrainer(q, k.id)).toBe(false);
  });
});
