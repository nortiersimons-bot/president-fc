import { describe, expect, it } from 'vitest';
import {
  addDays, adieuDuJour, ageDe, alHopital, annoncerGardiens, apprendrePoste, apprentissage, assurerClinique, assurerMercato, assurerVie, cliniqueApresMatch, cliniqueJour, conclureVisite, continuer, corpsSigne, createPyramid, deciderRetour, direAdieu, essayerRetour, etatReel, examiner, EXAMENS_MAX, faiblesseDe, faveursGardiens, fragiliteConnue, gardiensDuClub, hierarchie, hommageAuNumero, indemnite, LISTE_ZONES, monEffectif,
  nouvellePartie, ouvrirVisite, playerAbility, postesPossibles, prospecter, quiRevient, visiterHopital, type MatchJoue, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'cli'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!, p = nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', bacASable: false, mode: 'president', pyramid, clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.u23)! });
  assurerVie(p).caisse = Math.max(assurerVie(p).caisse, 60_000); return p;
};
const match = (p: Partie, ids: string[]) => ({ date: p.date, homeId: p.clubId, awayId: 'x', result: { events: [], players: ids.map((id) => ({ playerId: id, minutes: 90 })) } }) as unknown as MatchJoue;
const sept = (p: Partie, jours: number) => { for (let i = 0; i < jours; i++) { p.date = addDays(p.date, 1); cliniqueJour(p); } };

describe('la visite médicale', () => {
  it('trois examens, et la faiblesse se trouve seulement si on regarde au bon endroit', () => {
    const p = partie(6); prospecter(p); const id = assurerMercato(p).candidats[0]!.playerId; expect(ouvrirVisite(p, id).ok).toBe(true); const c = assurerVie(p).caisse; ouvrirVisite(p, id); expect(assurerVie(p).caisse).toBe(c);
    for (const z of LISTE_ZONES.slice(0, EXAMENS_MAX)) expect(examiner(p, id, z)!.fragile).toBe(faiblesseDe(p, id) === z); expect(examiner(p, id, LISTE_ZONES[3]!)).toBeNull(); expect(conclureVisite(p, id, 'signer').ok).toBe(true);
  });
  it('une faiblesse trouvée fait baisser le prix, une fois', () => {
    let n = 0; for (let g = 0; g < 8 && !n; g++) { const p = partie(3, `v${g}`); assurerVie(p).caisse = 900_000; for (let i = 0; i < 5; i++) { delete assurerMercato(p).prospections; delete assurerMercato(p).dernierePropection; prospecter(p); } for (const c of assurerMercato(p).candidats) { const z = faiblesseDe(p, c.playerId), x = indemnite(p, c.playerId); if (!z || !x) continue; ouvrirVisite(p, c.playerId); expect(conclureVisite(p, c.playerId, 'rabais').ok).toBe(false); examiner(p, c.playerId, z); expect(conclureVisite(p, c.playerId, 'rabais').ok).toBe(true); expect(indemnite(p, c.playerId)).toBeLessThan(x); expect(conclureVisite(p, c.playerId, 'rabais').ok).toBe(false); n++; break; } } expect(n).toBe(1);
  }, 60_000);
  it('un joueur fragile finit par s’arrêter, un joueur sain jamais à cause de ça', () => {
    const p = partie(8), l = monEffectif(p).map((j) => j.id), f = l.find((x) => faiblesseDe(p, x))!, s = l.find((x) => !faiblesseDe(p, x))!; corpsSigne(p, f); corpsSigne(p, s); expect(p.clinique!.fragiles[s]).toBeUndefined(); expect(fragiliteConnue(p, f)).toBeNull();
    let arrets = 0; for (let i = 0; i < 60; i++) { p.date = addDays(p.date, 7); p.players[f]!.injuryDays = 0; p.players[s]!.injuryDays = 0; cliniqueApresMatch(p, match(p, [f, s])); if (p.players[f]!.injuryDays) arrets++; expect(p.players[s]!.injuryDays).toBe(0); } expect(arrets).toBeGreaterThan(0); expect(fragiliteConnue(p, f)).toBeTruthy();
  });
});

describe('blessés', () => {
  it('on passe une fois à l’hôpital, et ça fait du bien', () => {
    const p = partie(8), j = monEffectif(p)[3]!; j.injuryDays = 90; j.morale = 40; cliniqueJour(p); expect(alHopital(p)).toBe(j.id); expect(visiterHopital(p, j.id, 'maillot', 'attendre').ok).toBe(true); expect(j.morale).toBeGreaterThan(48); expect(j.injuryDays).toBeLessThan(90); expect(alHopital(p)).toBeNull();
  });
  it('les essais disent à peu près où il en est ; revenir trop tôt se paie plus souvent que par la réserve', () => {
    let tot = 0, reserve = 0, bas = 0, haut = 0, nb = 0, nh = 0;
    for (let g = 0; g < 60; g++) for (const x of ['vite', 'reserve'] as const) {
      const p = g ? base(g) : base(0), j = monEffectif(p)[g % 15]!; j.injuryDays = 40; cliniqueJour(p); j.injuryDays = 9; expect(quiRevient(p)).toBe(j.id); const n = essayerRetour(p, j.id, 'tirs')!; essayerRetour(p, j.id, 'duels'); expect(essayerRetour(p, j.id, 'sprints')).toBeNull(); if (etatReel(p, j.id) < 0.5) { bas += n; nb++; } else { haut += n; nh++; }
      deciderRetour(p, j.id, x); expect(j.injuryDays).toBe(x === 'vite' ? 0 : 13); if (x === 'reserve') j.injuryDays = 0; cliniqueJour(p); cliniqueApresMatch(p, match(p, [j.id])); if (j.injuryDays > 0) { if (x === 'vite') tot++; else reserve++; }
    }
    expect(tot).toBeGreaterThan(5); expect(reserve).toBe(0); if (nb && nh) expect(haut / nh).toBeGreaterThan(bas / nb);
  }, 60_000);
});
const cache: Record<number, string> = {}; const base = (g: number): Partie => { const k = g % 4; cache[k] ??= JSON.stringify(partie(8, `r${k}`)); const p = JSON.parse(cache[k]!) as Partie; p.seed = `r${g}`; return p; };

describe('gardiens et postes', () => {
  it('le gardien annoncé joue, et celui de coupe garde la coupe', () => {
    const p = partie(8), l = gardiensDuClub(p); expect(l.length).toBeGreaterThan(1); expect(faveursGardiens(p, 'league')).toEqual({}); expect(annoncerGardiens(p, l[1]!, l[0]!).ok).toBe(true); expect(hierarchie(p)).toEqual({ un: l[1], coupe: l[0] }); expect(annoncerGardiens(p, l[1]!, l[0]!).ok).toBe(false);
    for (let i = 0; i < 120 && p.matchs.length < 4; i++) { p.players[l[1]!]!.injuryDays = 0; p.players[l[1]!]!.suspensionMatches = 0; continuer(p); } const m = p.matchs.at(-1)!, lu = m.result.lineups[m.homeId === p.clubId ? 'home' : 'away'].starters.find((s) => s.position === 'GK')!; expect(l).toContain(lu.playerId); expect(p.matchs.some((q) => q.result.lineups[q.homeId === p.clubId ? 'home' : 'away'].starters.some((s) => s.position === 'GK' && s.playerId === l[1]))).toBe(true);
  }, 30_000);
  it('changer de poste prend des mois, et finit par payer', () => {
    const p = partie(8), j = monEffectif(p).find((x) => x.position !== 'GK' && postesPossibles(x).some((y) => !x.secondaryPositions.includes(y)))!, vers = postesPossibles(j).find((y) => !j.secondaryPositions.includes(y))!, avant = j.position, n = playerAbility(j, vers); p.date = `${p.date.slice(0, 4)}-08-15`;
    expect(apprendrePoste(p, j.id, vers).ok).toBe(true); sept(p, 28); expect(apprentissage(p, j.id)).toBeTruthy(); expect(j.position).toBe(avant); sept(p, 170); expect(j.position).toBe(vers); expect(j.secondaryPositions).toContain(avant); expect(playerAbility(j)).toBeGreaterThan(n); expect(apprentissage(p, j.id)).toBeNull();
  });
});

describe('le dernier match', () => {
  it('celui qui raccroche est fêté au dernier match à domicile, et son numéro peut rester', () => {
    const p = partie(8); for (let i = 0; i < 700 && p.date.slice(5) !== '04-02'; i++) continuer(p, 1); const j = monEffectif(p).sort((a, b) => ageDe(b, p.date) - ageDe(a, p.date))[0]!; assurerMercato(p).departs = [{ playerId: j.id, raison: 'fin de carrière' }];
    for (let i = 0; i < 90 && !adieuDuJour(p); i++) continuer(p, 1); expect(adieuDuJour(p)).toBe(j.id); expect(direAdieu(p, j.id, 'cadre', 1).ok).toBe(true); expect(adieuDuJour(p)).toBeNull(); expect(j.morale).toBe(100);
    for (let i = 0; i < 200 && p.squads[p.clubId]!.includes(j.id); i++) continuer(p, 1); for (let i = 0; i < 3; i++) continuer(p, 1); expect(p.squads[p.clubId]).not.toContain(j.id); expect(hommageAuNumero(p)?.nom).toContain(j.lastName);
  }, 60_000);
  it('sans intervention, la clinique ne change rien', () => { const p = partie(8); for (let i = 0; i < 50; i++) continuer(p, 1); expect(Object.keys(assurerClinique(p).fragiles)).toHaveLength(0); });
});
