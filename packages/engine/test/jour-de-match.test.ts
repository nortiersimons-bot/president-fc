import { describe, expect, it } from 'vitest';
import {
  assurerEntourage, assurerSupporters, assurerVestiaire, assurerVie, caractereJoueur, contacts, continuer, createPyramid, direUnMot, joueurAuVestiaire, jourDeMatch, monEffectif, motsEnReserve, nouvellePartie, placesDuMatch, placeTenue, proposDuMatch, reglerPlace,
  takeoverCandidates, type MatchJoue, type Partie, type TonMot,
} from '../src/index.ts';

const partie = (niv: number, mode: 'president' | 'total' = 'president'): Partie => { const pyramid = createPyramid('jdm'), s = Object.values(pyramid.series).find((x) => x.level === niv)!; return nouvellePartie({ seed: 'jdm', presidentNom: 'Test', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode, bacASable: false, pyramid, guide: false }); };
const jouer = (p: Partie, chez: boolean): MatchJoue => { for (let i = 0; i < 160; i++) { const m = continuer(p).match; if (m && (m.homeId === p.clubId) === chez) return m; } throw new Error('aucun match'); };

describe('d’où l’on regarde le match', () => {
  it('quatre places à domicile, trois en déplacement, et des voisins qui parlent du vrai match', () => {
    for (const niv of [8, 1]) {
      const p = partie(niv);
      for (const chez of [true, false]) {
        const m = jouer(p, chez), l = placesDuMatch(p, m); expect(l.map((x) => x.id)).toEqual(chez ? ['barriere', 'banc', 'buvette', 'loge'] : ['kop', 'banc', 'hote']);
        for (const x of l) for (let k = 1; k <= 90; k++) { const t = proposDuMatch(p, m, x.id, k)!; expect(t.texte.length).toBeGreaterThan(5); expect(`${x.voisin.nom}${t.texte}`).not.toMatch(/undefined|\{/); if (niv === 1) expect(t.texte).not.toMatch(/buvette|barbecue|bénévole|fût/); }
        const but = m.result.events.find((e) => e.type === 'goal'); if (but) expect(proposDuMatch(p, m, 'banc', but.minute)!.cle).toMatch(/pour|contre/);
      }
    }
  });
  it('il faut y rester, et cela ne compte qu’une fois', () => {
    const p = partie(8), m = jouer(p, true), s = assurerSupporters(p); s.humeur = 50; const score = JSON.stringify(m.result);
    expect(placeTenue({ barriere: 19 })).toBeNull(); expect(placeTenue({ barriere: 25, banc: 40 })).toBe('banc');
    expect(reglerPlace(p, m, { barriere: 12 })).toBeNull(); expect(s.humeur).toBe(50); expect(reglerPlace(p, m, { barriere: 60 })).toBeTruthy(); expect(s.humeur).toBe(52.5); expect(reglerPlace(p, m, { barriere: 60 })).toBeNull(); expect(s.humeur).toBe(52.5); expect(JSON.stringify(m.result)).toBe(score);
  });
  it('chaque place a son effet', () => {
    const p = partie(8), m = jouer(p, true), autre = (d: string) => ({ ...m, date: d }), v = assurerVie(p); v.comite.confiance = 50; for (const b of v.benevoles) b.motivation = 50;
    reglerPlace(p, autre('a'), { loge: 80 }); expect(v.comite.confiance).toBeGreaterThan(50); reglerPlace(p, autre('b'), { buvette: 80 }); for (const b of v.benevoles) expect(b.motivation).toBe(b.role === 'buvette' ? 55 : 50);
    const x = assurerVestiaire(p); x.ambiance = 60; for (let i = 0; i < 4; i++) reglerPlace(p, autre(`c${i}`), { banc: 80 }); expect(x.ambiance).toBeLessThan(60);
  });
  it('à côté du président d’en face, on repart avec son numéro', () => {
    const p = partie(8), m = jouer(p, false); expect(reglerPlace(p, m, { hote: 80 })).toMatch(/carnet/); expect(contacts(p).some((c) => c.id === `club:${m.homeId}`)).toBe(true); expect(assurerEntourage(p).liens[`club:${m.homeId}`]).toBeGreaterThan(50);
  });
});

describe('un mot avant le match', () => {
  const auJour = (mode: 'president' | 'total' = 'president') => { const p = partie(8, mode); for (let i = 0; i < 60 && !jourDeMatch(p); i++) continuer(p); expect(jourDeMatch(p)).toBe(true); return p; };
  it('le même ton remonte l’un et braque l’autre', () => {
    const p = auJour(), l = monEffectif(p), vus = new Set<string>(); const effet = (c: string, t: TonMot) => { const j = l.find((x) => caractereJoueur(p, x.id) === c); if (!j) return null; vus.add(c); delete p.mots; delete p.gestes; j.morale = 60; const r = direUnMot(p, j.id, t); expect(r.ok).toBe(true); expect(j.morale).toBe(60 + r.effet); return r.effet; };
    const paires: [string, TonMot, TonMot][] = [['reserve', 'rassurer', 'piquer'], ['fier', 'piquer', 'rassurer'], ['meneur', 'responsabiliser', 'rassurer'], ['insouciant', 'piquer', 'rassurer'], ['anxieux', 'rassurer', 'responsabiliser']];
    for (const [c, bon, mauvais] of paires) { const a = effet(c, bon), b = effet(c, mauvais); if (a !== null) expect(a).toBeGreaterThan(b!); } expect(vus.size).toBeGreaterThanOrEqual(3);
  });
  it('deux joueurs pour un président, trois en gestion totale, un seul mot chacun', () => {
    for (const [mode, n] of [['president', 2], ['total', 3]] as const) {
      const p = auJour(mode), l = monEffectif(p); expect(motsEnReserve(p)).toBe(n); expect(joueurAuVestiaire(p, l[0]!.id).caractere).toBeNull(); direUnMot(p, l[0]!.id, 'rassurer'); expect(joueurAuVestiaire(p, l[0]!.id).caractere).toBeTruthy(); expect(direUnMot(p, l[0]!.id, 'piquer').ok).toBe(false);
      for (let i = 1; i < n; i++) expect(direUnMot(p, l[i]!.id, 'rassurer').ok).toBe(true); expect(direUnMot(p, l[n]!.id, 'rassurer').ok).toBe(false); expect(motsEnReserve(p)).toBe(0);
    }
  });
  it('à force de dire la même chose au même joueur, le mot s’use ; hors match, le vestiaire est vide', () => {
    const p = auJour(), j = monEffectif(p).find((x) => ['reserve', 'anxieux'].includes(caractereJoueur(p, x.id)))!, e: number[] = []; for (let i = 0; i < 6; i++) { delete p.mots; j.morale = 60; e.push(direUnMot(p, j.id, 'rassurer').effet); } expect(e[0]).toBeGreaterThan(e[2]!); expect(e[5]).toBe(0);
    continuer(p); while (jourDeMatch(p)) continuer(p); delete p.mots; expect(direUnMot(p, j.id, 'rassurer').ok).toBe(false);
  });
});
