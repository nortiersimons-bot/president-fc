import { describe, expect, it } from 'vitest';
import {
  accueillirPresident, addDays, affluenceDetail, assurerStade, assurerVie, chancesHoraire, chancesPret, choixEquipe, continuer, createPyramid, demanderHoraire, effetHoraire, equipeAuBar, feuilleAControler, feuilleJour, feuillesDuJour, horairePossible, jourDeMatch, lienAvec, montrerErreur,
  nouvellePartie, presidentARecevoir, prochainRendezVous, recevoirEquipe, seriesTable, signerFeuilles, trancherErreur, weekday, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'visite'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
  return nouvellePartie({ seed, presidentNom: 'Test', mode: 'president', pyramid, clubId: s.clubIds[0]!, bacASable: true } as never);
};
const jusqu = (p: Partie, ok: (p: Partie) => boolean, max = 200): boolean => { for (let i = 0; i < max; i++) { if (ok(p)) return true; continuer(p, 1); } return ok(p); };
const domicile = (p: Partie) => jourDeMatch(p) && prochainRendezVous(p)!.homeId === p.clubId;

describe('l’heure du match', () => {
  it('le visiteur accepte ou refuse, une seule demande par match, et un souper aide', () => {
    const p = partie(8); assurerStade(p).installations.eclairage.niveau = 1; expect(jusqu(p, (x) => !!horairePossible(x))).toBe(true);
    const c = horairePossible(p)!; expect(chancesHoraire(p, c, true)).toBeGreaterThan(chancesHoraire(p, c, false)); demanderHoraire(p, false); expect(horairePossible(p)?.k).not.toBe(c.k); expect(p.horaire!.k).toBe(c.k);
  });
  it('le match déplacé se joue une fois, à la date convenue, et la journée est complète', () => {
    let vus = 0;
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const p = partie(8, seed); assurerStade(p).installations.eclairage.niveau = 1; if (!jusqu(p, (x) => !!horairePossible(x))) continue;
      const c = horairePossible(p)!; if (!demanderHoraire(p, true).ok) continue; vus++;
      expect(Math.abs(weekday(c.nouvelle) - weekday(c.date))).toBe(6);
      expect(effetHoraire(p, c.nouvelle, c.adversaire)!.quand).toBe(c.autre); expect(affluenceDetail(p, c.adversaire, c.nouvelle).facteurs.some((f) => /20 h|15 h/.test(f.nom))).toBe(true);
      const n = p.matchs.length; for (let i = 0; i < 40 && p.date < addDays(c.date, 3); i++) continuer(p, 1);
      const l = p.matchs.slice(n).filter((m) => m.round === c.k + 1 && m.seriesId === p.seriesId); expect(l).toHaveLength(1); expect(l[0]!.date).toBe(c.nouvelle);
      for (const m of p.pyramid.rounds[p.seriesId]![c.k]!.matches) expect(m[2]).toBeGreaterThanOrEqual(0);
    }
    expect(vus).toBeGreaterThan(1);
  }, 60_000);
  it('jamais en Pro League, ni sans projecteurs le samedi soir', () => {
    const p = partie(1); expect(jusqu(p, (x) => !!horairePossible(x), 60)).toBe(false);
    const q = partie(8); assurerStade(q).installations.eclairage.niveau = 0; for (let i = 0; i < 60; i++) { expect(horairePossible(q)?.autre).not.toBe('samedi'); continuer(q, 1); }
  });
});

describe('ceux d’en face', () => {
  it('un verre rapproche les présidents, et cela compte pour un prêt', () => {
    const p = partie(8); expect(jusqu(p, domicile)).toBe(true); const x = presidentARecevoir(p)!; expect(x.bonjour).not.toMatch(/undefined|\{/); expect(lienAvec(p, x.club)).toBe(50);
    expect(accueillirPresident(p, 'verre')).toBeTruthy(); expect(lienAvec(p, x.club)).toBe(56); expect(presidentARecevoir(p)).toBeNull(); expect(accueillirPresident(p, 'visite')).toBeNull();
    const j = Object.values(p.players).find((y) => y.clubId === x.club)!; p.mercato!.candidats = [{ playerId: j.id, origine: x.club, niveauOrigine: 8, distanceKm: 10, attente: 10, flou: 0, repere: p.date }]; const avant = chancesPret(p, j.id); p.entourage!.liens[`club:${x.club}`] = 80; expect(chancesPret(p, j.id)).toBeGreaterThan(avant);
  });
  it('leur équipe au bar : le soir même, une seule fois', () => {
    const p = partie(8); jusqu(p, domicile); expect(equipeAuBar(p)).toBeNull(); continuer(p); const x = equipeAuBar(p)!; expect(x).toBeTruthy(); expect(choixEquipe(x).tournee).toMatch(/€/);
    const r = recevoirEquipe(p, 'non'); expect(r.ok).toBe(true); expect(lienAvec(p, x.club)).toBe(44); expect(equipeAuBar(p)).toBeNull();
    let pistes = 0, n = 0; for (let i = 0; i < 260; i++) { continuer(p, 1); if (domicile(p)) { continuer(p); if (equipeAuBar(p)) { n++; const y = recevoirEquipe(p, 'tournee'); expect(y.texte).not.toMatch(/undefined|\{/); if (y.piste) pistes++; } } }
    expect(n).toBeGreaterThan(6); expect(pistes).toBeLessThan(n);
  }, 60_000);
});

describe('le contrôle de la feuille', () => {
  type Ligne = NonNullable<ReturnType<typeof feuillesDuJour>>['nous'][number];
  /** Ce qu'un joueur attentif voit : la ligne qui ne colle pas à sa licence. */
  const chercher = (p: Partie) => { const f = feuillesDuJour(p)!; for (const cote of ['nous', 'eux'] as const) { const l: Ligne[] = f[cote], x = l.find((y) => y.licence.suspendu || y.licence.naissance !== y.naissance || y.licence.jusqua !== `30/06/${p.pyramid.year + 1}` || l.some((z) => z !== y && z.numero === y.numero)); if (x) return { cote, id: x.id }; } return null; };
  it('l’erreur se voit, se corrige chez nous et se tranche chez eux', () => {
    let nous = 0, eux = 0, nets = 0;
    for (const seed of ['f1', 'f2', 'f3', 'f4']) { const p = partie(8, seed); for (let i = 0; i < 300; i++) { continuer(p, 1); if (!feuilleAControler(p)) continue; const e = chercher(p); if (!e) { nets++; signerFeuilles(p); expect(feuilleAControler(p)).toBeNull(); continue; } const r = montrerErreur(p, e.cote, e.id)!; expect(r.juste).toBe(true); expect(r.texte).not.toMatch(/undefined/); if (e.cote === 'nous') { nous++; expect(p.controleFeuille!.suite).toBe('corrige'); } else { eux++; trancherErreur(p, true); expect(p.controleFeuille!.suite).toBe('signale'); } expect(feuilleAControler(p)).toBeNull(); } }
    expect(nous).toBeGreaterThan(2); expect(eux).toBeGreaterThan(2); expect(nets).toBeGreaterThan(0);
  }, 120_000);
  it('le tapis vert change le classement, pas l’histoire du match', () => {
    const p = partie(8); jusqu(p, domicile); const m = continuer(p).match!, avant = { ...m.result };
    p.affaireFeuille = { jour: p.date, annee: p.pyramid.year, seriesId: m.seriesId, round: m.round, adversaire: m.awayId, qui: 'nous' };
    let tapis = false; for (let i = 0; i < 12 && !tapis; i++) { p.affaireFeuille = { jour: addDays(p.date, -i), annee: p.pyramid.year, seriesId: m.seriesId, round: m.round, adversaire: m.awayId, qui: 'nous' }; feuilleJour(p); tapis = !!m.tapis; }
    expect(tapis).toBe(true); expect(m.tapis).toEqual([0, 5]); expect(m.result.homeGoals).toBe(avant.homeGoals); expect(seriesTable(p.pyramid, p.seriesId).find((r) => r.clubId === p.clubId)!.lost).toBe(1); expect(assurerVie(p)).toBeTruthy();
  });
  it('rien à contrôler en Pro League', () => { const p = partie(1); jusqu(p, jourDeMatch); expect(feuilleAControler(p)).toBeNull(); expect(equipeAuBar(p)).toBeNull(); });
});
