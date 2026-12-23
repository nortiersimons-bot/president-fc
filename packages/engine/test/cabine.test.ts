import { describe, expect, it } from 'vitest';
import {
  addDays, amenagerVestiaire, assurerCabine, assurerVestiaire, assurerVie, cabineApresMatch, cabineJour, candidatsCapitaine, capitaineElu, conflitEnCours, conseilEnCours, continuer, convives, createPyramid, decorVestiaire, donnerNumero, ecouterConvive, ecrireAuMur, elanCabine, hommageAuNumero, imposerCapitaine, interroger, juger, monEffectif, niveau,
  nouvellePartie, numeroDe, numerosDe, prixRepas, prochainRendezVous, repasPossible, retirerNumero, servirRepas, signerCharte, trancherConflit, votePossible, voterCapitaine, type MatchJoue, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'cab'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!, p = nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', bacASable: false, mode: 'president', pyramid, clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.u23)! });
  assurerVie(p).caisse = Math.max(assurerVie(p).caisse, 60_000); return p;
};
const jusqua = (p: Partie, ok: () => boolean, max = 420) => { for (let i = 0; i < max * 2 && !ok(); i++) continuer(p, 1); return ok(); };

describe('les numéros', () => {
  it('chacun a le sien, sans doublon, et il ne bouge plus d’un jour à l’autre', () => {
    const p = partie(8); continuer(p, 1); const l = numerosDe(p), n = Object.values(l); expect(n).toHaveLength(monEffectif(p).length); expect(new Set(n).size).toBe(n.length); const avant = JSON.stringify(l);
    for (let i = 0; i < 20; i++) cabineJour(p); expect(JSON.stringify(numerosDe(p))).toBe(avant);
  });
  it('donner un numéro pris échange les deux maillots, et vexe celui qui perd le 10', () => {
    const p = partie(8), l = numerosDe(p), dix = Object.keys(l).find((x) => l[x] === 10)!, autre = Object.keys(l).find((x) => x !== dix)!, n = l[autre]!, m = p.players[dix]!.morale;
    expect(donnerNumero(p, autre, 10).ok).toBe(true); expect(numeroDe(p, autre)).toBe(10); expect(numeroDe(p, dix)).toBe(n); expect(p.players[dix]!.morale).toBeLessThan(m); expect(donnerNumero(p, autre, 100).ok).toBe(false);
  });
  it('l’été, deux joueurs veulent le même : on tranche une fois', () => {
    const p = partie(8); expect(jusqua(p, () => !!conflitEnCours(p), 60)).toBe(true); const x = conflitEnCours(p)!; expect(numeroDe(p, x.a)).toBe(x.num); expect(trancherConflit(p, 'b').ok).toBe(true); expect(numeroDe(p, x.b)).toBe(x.num); expect(trancherConflit(p, 'a').ok).toBe(false);
  });
  it('un numéro retiré ne se redonne pas', () => {
    const p = partie(8), c = assurerCabine(p); continuer(p, 1); c.hommage = { num: 7, nom: 'Test', date: p.date }; expect(hommageAuNumero(p)).toBeTruthy(); retirerNumero(p, true); continuer(p, 1);
    expect(Object.values(numerosDe(p))).not.toContain(7); expect(donnerNumero(p, monEffectif(p)[0]!.id, 7).ok).toBe(false);
  });
});

describe('le brassard et la charte', () => {
  it('le vote compte une voix par joueur et l’élu porte le brassard', () => {
    const p = partie(8); expect(votePossible(p)).toBe(true); const c = candidatsCapitaine(p), v = voterCapitaine(p)!; expect(v.voix).toHaveLength(monEffectif(p).length); expect(c).toContain(v.elu); expect(p.vestiaire!.capitaine).toBe(v.elu); expect(capitaineElu(p)).toBe(true); expect(voterCapitaine(p)).toBeNull();
    const n = (id: string) => v.voix.filter((x) => x.pour === id).length; for (const id of c) expect(n(v.elu)).toBeGreaterThanOrEqual(n(id));
  });
  it('un capitaine élu fait mieux tenir la charte qu’un capitaine imposé', () => {
    const a = partie(8), b = partie(8); voterCapitaine(a); imposerCapitaine(b, candidatsCapitaine(b)[1]!); for (const p of [a, b]) expect(signerCharte(p, ['heure', 'repos', 'table', 'parrain']).ok).toBe(true);
    expect(a.cabine!.charte!.regles).toHaveLength(3); expect(a.cabine!.charte!.tenue).toBeGreaterThan(b.cabine!.charte!.tenue); expect(elanCabine(a)).toBeGreaterThan(elanCabine(b)); expect(signerCharte(a, ['heure']).ok).toBe(false);
  });
});

describe('le conseil de discipline', () => {
  const rouge = (p: Partie, id: string) => cabineApresMatch(p, { homeId: p.clubId, awayId: 'x', result: { events: [{ type: 'red', side: 'home', minute: 50, playerId: id }] } } as unknown as MatchJoue);
  it('un rouge direct ouvre un conseil, une seule question, et l’exclusion prive du prochain match', () => {
    const p = partie(8); continuer(p, 1); const id = monEffectif(p)[2]!.id; rouge(p, id); expect(conseilEnCours(p)?.id).toBe(id); const t = interroger(p, 'joueur'); expect(interroger(p, 'capitaine')).toBe(t);
    expect(juger(p, 'ecarter').ok).toBe(true); const m = prochainRendezVous(p); if (m) expect(assurerVestiaire(p).conges[m.date]).toContain(id); expect(conseilEnCours(p)).toBeNull();
  });
  it('sans réponse, l’affaire se referme toute seule sans rien changer', () => {
    const p = partie(8); continuer(p, 1); const id = monEffectif(p)[2]!.id; rouge(p, id); const m = p.players[id]!.morale; p.date = addDays(p.date, 10); cabineJour(p); expect(p.cabine!.conseil).toBeUndefined(); expect(p.players[id]!.morale).toBe(m);
  });
  it('chaque faute a une réponse juste, ni toujours la même ni la plus dure', () => {
    const justes = new Set<string>(); for (let g = 0; g < 12; g++) for (const x of ['classer', 'avertir', 'amende', 'ecarter'] as const) { const p = partie(8, `j${g}`); p.cabine = undefined as never; delete (p as { cabine?: unknown }).cabine; continuer(p, 1); const id = monEffectif(p)[g]!.id; if (g % 2) rouge(p, id); else assurerCabine(p).conseil = { id, faute: 'heure', date: p.date }; if (juger(p, x).juste) justes.add(x); }
    expect(justes.size).toBeGreaterThan(2);
  }, 60_000);
  it('une charte finit par être mise à l’épreuve', () => {
    let n = 0; for (let g = 0; g < 3; g++) { const p = partie(8, `ch${g}`); signerCharte(p, ['heure', 'repos', 'rangement']); if (jusqua(p, () => !!p.cabine?.conseil && p.cabine.conseil.faute !== 'rouge', 260)) n++; } expect(n).toBeGreaterThan(0);
  }, 60_000);
});

describe('le repas et les murs', () => {
  it('un vendredi sur deux, on paie, le groupe se soude, et trois personnes racontent', () => {
    const p = partie(8); expect(jusqua(p, () => repasPossible(p), 90)).toBe(true); const c = assurerVie(p).caisse, a = assurerVestiaire(p).ambiance, x = prixRepas(p, 'spaghetti'); const l = convives(p); expect(new Set(l.map((q) => q.id)).size).toBe(3); expect(l.every((q) => q.histoire.length > 10)).toBe(true);
    expect(servirRepas(p, 'spaghetti').ok).toBe(true); expect(assurerVie(p).caisse).toBeCloseTo(c - x, 0); expect(assurerVestiaire(p).ambiance).toBeGreaterThan(a); expect(repasPossible(p)).toBe(false); const m = p.players[l[2]!.id]!.morale; ecouterConvive(p, l[2]!); expect(p.players[l[2]!.id]!.morale).toBeGreaterThan(m);
  });
  it('on aménage une fois, on paie, et le mur garde la phrase', () => {
    for (const niv of [8, 1]) { const p = partie(niv); expect(niveau(p)).toBeGreaterThan(0); assurerVie(p).caisse = Math.max(assurerVie(p).caisse, 900_000); expect(amenagerVestiaire(p, 'bois').ok).toBe(true); expect(amenagerVestiaire(p, 'bois').ok).toBe(false); expect(amenagerVestiaire(p, 'rayures').ok).toBe(true); ecrireAuMur(p, '  On ne  lâche rien, jamais, jamais, jamais '); expect(decorVestiaire(p).phrase.length).toBeLessThanOrEqual(28); expect(decorVestiaire(p).casiers).toBe('bois'); expect(elanCabine(p)).toBeGreaterThan(0); }
  });
  it('sans président qui s’en mêle, rien ne change au vestiaire', () => { const p = partie(8); for (let i = 0; i < 60; i++) continuer(p, 1); expect(elanCabine(p)).toBe(0); });
});
