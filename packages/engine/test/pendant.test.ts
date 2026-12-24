import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'president', bacASable: false, pyramid }); return p; };
const jusqua = (p: E.Partie, f: () => unknown, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
const jourDeMatch = (p: E.Partie, dom = true) => jusqua(p, () => { const n = E.prochainRendezVous(p); return n && n.date === p.date && !n.coupe && p.matchs.length > 3 && (n.homeId === p.clubId) === dom && E.jourDeReport(p, 1); });

describe('pendant le match', () => {
  it('un joueur sonné : le sortir change la suite, jamais le début', () => {
    let vus = 0; for (let k = 0; k < 8 && vus < 2; k++) {
      const p = partie(`sonne${k}`, 6); expect(jourDeMatch(p)).toBe(true); const a = copie(p), m = E.apercuMatch(p)!, s = E.sonneDuMatch(p, m, 40); if (!s) continue; vus++; expect(s.reponses.every((x) => x.juste)).toBe(!s.grave);
      E.donnerOrdres(a, [E.ordreSortie(s)], null); const m2 = E.continuer(a).match!; const debut = (x: E.MatchJoue) => JSON.stringify(x.result.events.filter((e) => e.minute < 41)); expect(debut(m2)).toBe(debut(m)); expect(m2.result.events.some((e) => e.type === 'sub' && e.offId === s.id && e.onId === s.entre)).toBe(true);
      expect(E.reglerIncident(a, m2, { type: 'sonne', sonne: { ...s, grave: true }, sorti: true })).toMatch(/repos/); expect(a.players[s.id]!.injuryDays).toBeGreaterThanOrEqual(12); expect(E.reglerIncident(a, m2, { type: 'sonne', sonne: s, sorti: true })).toBe('');
      const b = copie(p), m3 = E.continuer(b).match!; E.reglerIncident(b, m3, { type: 'sonne', sonne: { ...s, grave: true }, sorti: false }); expect(b.players[s.id]!.injuryDays).toBeGreaterThanOrEqual(45);
    } expect(vus).toBe(2);
  }, 120_000);
  it('un cri : agir ou se taire laisse des traces opposées', () => {
    const p = partie('cri', 6); jourDeMatch(p); const m = E.continuer(p).match!, id = p.squads[p.clubId]![0]!; p.players[id]!.morale = 50; const a = copie(p), b = copie(p), rien = E.assurerVie(p).caisse;
    E.reglerIncident(a, m, { type: 'cri', id, anous: true, signale: true, trouve: true, mots: 'choix' }); expect(a.players[id]!.morale).toBeGreaterThan(50); expect(E.assurerVie(a).caisse).toBe(rien); expect(E.banderoleTribune(a)).toBe(true); expect(a.pendant!.exclus).toBe(1);
    E.reglerIncident(b, m, { type: 'cri', id, anous: true, signale: false, trouve: false, mots: null }); expect(b.players[id]!.morale).toBeLessThan(40); expect(E.assurerVie(b).caisse).toBeLessThan(rien); expect(E.banderoleTribune(b)).toBe(false);
  }, 60_000);
  it('un match arrêté : la fin se joue plus tard, depuis la même minute, selon le plan choisi', () => {
    const p = partie('arret', 5); expect(jourDeMatch(p)).toBe(true); const n = E.prochainMatch(p)!, temoin = E.apercuMatch(p)!, joues = p.matchs.length, r = E.arreterMatch(p); expect(r.ok).toBe(true); const arret = p.pendant!.arret!; expect(p.matchs).toHaveLength(joues); expect(E.prochainMatch(p)!.date).toBe(arret.date);
    const debut = (x: E.MatchResult) => JSON.stringify(x.events.filter((e) => e.minute <= 79)); for (const x of Object.values(arret.results)) expect(debut(x)).toBe(debut(temoin.result));
    expect(jusqua(p, () => E.repriseDuJour(p), 8)).toBe(true); expect(E.choisirReprise(p, 'attaquer').ok).toBe(true); const q = JSON.parse(JSON.stringify(p)) as E.Partie, m = E.continuer(q).match!; expect(m.round).toBe(n.round); expect(m.result).toEqual(arret.results.attaquer); expect(E.matchHuisClos(q, m)).toBe(true); expect(q.pendant!.arret).toBeUndefined(); expect(q.matchs.filter((x) => x.round === n.round && x.seriesId === q.seriesId)).toHaveLength(1);
    for (let i = 0; i < 12; i++) E.continuer(q, 1); expect(q.pendant!.reprise).toBeUndefined();
  }, 90_000);
  it('le contrôle : tout dire coûte moins cher que se taire', () => {
    const p = partie('dopage', 6); jourDeMatch(p); E.continuer(p); const id = p.squads[p.clubId]!.find((x) => !p.players[x]!.suspensionMatches && !p.players[x]!.injuryDays)!; const essai = (k: number, dit: boolean, quoi: E.SecretControle) => { const q = copie(p); q.seed = `labo${k}`; q.pendant = { controle: { date: q.date, joueurs: [id], secret: { id, quoi } } }; expect(E.finirControle(q, [], dit).ok).toBe(true); let max = 0; for (let i = 0; i < 20; i++) { E.continuer(q, 1); max = Math.max(max, q.players[id]?.suspensionMatches ?? 0); } return max; };
    let silence = 0; for (let k = 0; k < 6; k++) silence = Math.max(silence, essai(k, false, 'fete')); expect(silence).toBeGreaterThanOrEqual(11); expect(essai(1, true, 'fete')).toBeLessThanOrEqual(5); expect(essai(1, true, 'sirop')).toBeLessThanOrEqual(1);
  }, 120_000);
  it('tout cela arrive, rarement, et ne change rien si l’on ne regarde pas', () => {
    const vus = new Map<string, number>(); let n = 0; for (let k = 0; k < 8; k++) { const p = partie(`rare${k}`, [6, 2, 7, 4][k % 4]!); for (let i = 0; i < 330; i++) { const j = E.prochainRendezVous(p); if (j?.date === p.date) { n++; const x = E.incidentPrevu(p, j); if (x) vus.set(x.type, (vus.get(x.type) ?? 0) + 1); } E.continuer(p, 1); if (E.controlePossible(p)) vus.set('controle', (vus.get('controle') ?? 0) + 1); } }
    expect(vus.size).toBeGreaterThanOrEqual(3); expect([...vus.values()].reduce((a, b) => a + b, 0)).toBeLessThan(n * .2);
  }, 240_000);
});
