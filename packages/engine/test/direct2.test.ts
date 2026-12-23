import { describe, expect, it } from 'vitest';
import {
  addDays, affluenceDetail, aHuisClos, assurerStade, assurerSupporters, assurerVie, basculer, candidatsRadio, changerFusible, charge, choisirTireur, classementEnDirect, continuer, coutHuisClos, createPyramid, dureeElectricien, enjeuEnDirect, huisClosATrancher,
  jourDeMatch, lancerRadio, lumieres, meilleurTireur, monEffectif, nouvellePartie, ouvrirTableau, pannePrevue, phraseRadio, prochainMatch, prochainRendezVous, radioAProposer, rearmer, reglerPanne, remettreMatch, repondreSponsorRadio, risquePanne, saluer, sanctionHuisClos,
  seriesTable, tableauRepare, trancherHuisClos, voixRadio, type ChoixSalut, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'direct2', mode: 'president' | 'total' = 'president'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
  return nouvellePartie({ seed, presidentNom: 'Test', mode, pyramid, clubId: s.clubIds[0]!, bacASable: true } as never);
};
const jusqu = (p: Partie, ok: (p: Partie) => boolean, max = 400): boolean => { for (let i = 0; i < max; i++) { if (ok(p)) return true; continuer(p, 1); } return ok(p); };
const domicile = (p: Partie) => jourDeMatch(p) && prochainRendezVous(p)!.homeId === p.clubId && !prochainRendezVous(p)!.coupe;

describe('la dernière journée', () => {
  it('le classement bouge avec les buts des autres terrains et finit comme le vrai', () => {
    const p = partie(8), rounds = p.pyramid.rounds[p.seriesId]!; let m = null;
    for (let i = 0; i < 400 && !m; i++) { const x = continuer(p).match; if (x && x.seriesId === p.seriesId && x.round === rounds.length) m = x; else if (x) expect(x.ailleurs).toBeUndefined(); }
    expect(m).toBeTruthy(); expect(m!.ailleurs!.length).toBeGreaterThan(3);
    const debut = classementEnDirect(p, m!, 0), fin = classementEnDirect(p, m!, 90);
    expect(debut.every((x) => x.points >= 0)).toBe(true);
    expect(fin.map((x) => [x.clubId, x.points])).toEqual(seriesTable(p.pyramid, p.seriesId).map((x) => [x.clubId, x.points]));
    expect(enjeuEnDirect(p, m!, fin)).toMatch(/\S/);
  }, 60_000);
});

describe('la panne d’éclairage', () => {
  it('un éclairage entretenu l’évite, et jamais en plein jour', () => {
    const p = partie(8); expect(jusqu(p, domicile)).toBe(true); const n = prochainMatch(p)!, i = assurerStade(p).installations.eclairage; i.niveau = 1;
    const hiver = { ...n, date: `${p.pyramid.year}-12-06` }; i.etat = 20; const mauvais = risquePanne(p, hiver); i.etat = 90;
    expect(risquePanne(p, hiver)).toBeLessThan(mauvais / 10); expect(risquePanne(p, { ...n, date: `${p.pyramid.year}-09-13` })).toBe(0);
  });
  it('au tableau, on ne peut pas tout rallumer d’un coup, et un fusible grillé se change', () => {
    const p = partie(8); assurerStade(p).installations.eclairage.etat = 20; const t = ouvrirTableau(p, { date: '2026-12-06', homeId: p.clubId, awayId: 'x' });
    const malade = t.circuits.find((c) => c.grille)!; expect(malade).toBeTruthy(); expect(charge(t)).toBeGreaterThan(t.limite);
    rearmer(t); expect(t.saute).toBe(true); expect(malade.vu).toBe(true); changerFusible(t, malade.id);
    rearmer(t); expect(t.saute).toBe(true); basculer(t, 'eau'); basculer(t, 'frigos'); rearmer(t);
    expect(lumieres(t)).toBe(4); expect(tableauRepare(t)).toBe(true); expect(t.temps).toBeLessThan(45);
  });
  it('un match remis se rejoue une fois, et la journée des autres se joue', () => {
    let vus = 0;
    for (const seed of ['r1', 'r2', 'r3']) for (const niv of [3, 8]) {
      const p = partie(niv, seed); if (!jusqu(p, domicile)) continue; const n = prochainMatch(p)!, avant = p.matchs.length;
      expect(remettreMatch(p).ok).toBe(true); expect(p.matchs).toHaveLength(avant); const r = p.pyramid.rounds[p.seriesId]![n.round - 1]!;
      expect(r.matches.filter((m) => m[2] < 0)).toHaveLength(1); const nouveau = prochainMatch(p)!; expect(nouveau.round).toBe(n.round); expect(nouveau.date > p.date).toBe(true);
      for (let i = 0; i < 40 && p.date < addDays(nouveau.date, 1); i++) continuer(p, 1);
      expect(p.matchs.filter((m) => m.round === n.round && m.seriesId === p.seriesId)).toHaveLength(1); expect(r.matches.every((m) => m[2] >= 0)).toBe(true); vus++;
    }
    expect(vus).toBeGreaterThan(3);
  }, 60_000);
  it('la panne se règle une seule fois', () => {
    const p = partie(8); jusqu(p, domicile); const m = continuer(p).match!; const a = assurerVie(p).caisse;
    expect(reglerPanne(p, m, { type: 'tableau', temps: 20, coupes: ['eau', 'cuisine'] })).toMatch(/douche froide/); expect(assurerVie(p).caisse).toBeLessThanOrEqual(a); expect(reglerPanne(p, m, { type: 'electricien', temps: 20 })).toBe(''); expect(pannePrevue(p, m)).toBeNull(); expect(dureeElectricien(p, m)).toBeGreaterThan(10);
  });
});

describe('le huis clos', () => {
  const sanctionner = (p: Partie) => { for (let i = 0; i < 60 && !p.huisClos; i++) { sanctionHuisClos(p, 'des jets de projectiles vers le banc adverse', 1); if (!p.huisClos) continuer(p, 1); } return !!p.huisClos; };
  it('ferme les portes d’un match, sans recette, et les supporters le prennent mal', () => {
    const p = partie(3); jusqu(p, domicile); expect(sanctionner(p)).toBe(true); const adv = p.huisClos!.matchs[0]!.adversaire;
    expect(aHuisClos(p, adv)).toBe(true); expect(affluenceDetail(p, adv).total).toBe(0); expect(huisClosATrancher(p)).toBeTruthy(); expect(trancherHuisClos(p, 'accepter').ok).toBe(true); expect(huisClosATrancher(p)).toBeNull();
    expect(jusqu(p, (x) => jourDeMatch(x) && prochainRendezVous(x)!.awayId === adv && prochainRendezVous(x)!.homeId === x.clubId)).toBe(true);
    const n = p.nouvelles.length, h = assurerSupporters(p).humeur; continuer(p); const neuves = p.nouvelles.slice(n).map((x) => x.texte).join(' '); expect(neuves).toMatch(/Huis clos : aucune recette/); expect(neuves).not.toMatch(/Incident au stade|undefined/); expect(assurerSupporters(p).humeur).toBeLessThan(h + 3);
  }, 60_000);
  it('l’appel lève la sanction ou la laisse, contre des frais', () => {
    const issues = new Set<boolean>();
    for (const s of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8']) { const p = partie(3, s); if (!sanctionner(p)) continue; expect(coutHuisClos(p, 'appel')).toBeGreaterThan(0); const r = trancherHuisClos(p, 'appel'); expect(r.texte).not.toMatch(/undefined/); expect(aHuisClos(p, p.huisClos!.matchs[0]!.adversaire)).toBe(!r.leve); issues.add(!!r.leve); }
    expect(issues.size).toBe(2);
  }, 60_000);
});

describe('saluer et commenter', () => {
  it('on salue une fois, et se cacher sous les sifflets coûte', () => {
    const effet = (c: ChoixSalut, humeur: number) => { const p = partie(8); jusqu(p, domicile); const m = continuer(p).match!, s = assurerSupporters(p); s.humeur = humeur; const x = saluer(p, m, c)!; expect(x.texte).toMatch(/\S/); expect(saluer(p, m, c)).toBeNull(); return s.humeur - humeur; };
    expect(effet('ensemble', 8)).toBeGreaterThan(effet('rentrer', 8)); expect(effet('ensemble', 95)).toBeGreaterThan(0);
  }, 60_000);
  it('la webradio gagne des auditeurs, puis un parrain qui paie à chaque match', () => {
    const p = partie(8); jusqu(p, (x) => radioAProposer(x)); const l = candidatsRadio(p); expect(new Set(l.map((x) => x.nom)).size).toBe(3); expect(lancerRadio(p, l[1]!.id).ok).toBe(true); expect(voixRadio(p)).toBeTruthy(); const n0 = p.radio!.auditeurs;
    expect(jusqu(p, (x) => !!x.radio?.offre || x.date.slice(5, 7) === '05')).toBe(true); expect(p.radio!.auditeurs).toBeGreaterThan(n0); if (p.radio!.offre) { expect(repondreSponsorRadio(p, true).ok).toBe(true); expect(p.radio!.sponsor!.montant).toBeGreaterThan(0); }
    for (const s of ['enflamme', 'pose', 'taquin'] as const) for (const q of ['pour', 'contre', 'rouge', 'fin'] as const) expect(phraseRadio(s, q, 7, { j: 'Dupont', s: '2 à 1' })).not.toMatch(/\{|undefined/);
  }, 60_000);
});

describe('les tireurs', () => {
  it('le joueur désigné frappe les penaltys, et un bon tireur marque plus', () => {
    const p = partie(8, 'tir', 'total'), id = meilleurTireur(p, 'penalty')!; choisirTireur(p, 'penalty', id); choisirTireur(p, 'corner', meilleurTireur(p, 'corner')!); choisirTireur(p, 'coupFranc', monEffectif(p).find((j) => j.position === 'GK')!.id); expect(p.terrain!.tireurs!.coupFranc).toBeUndefined();
    let pen = 0, lui = 0;
    for (let i = 0; i < 300 && pen < 5; i++) { const m = continuer(p).match; if (!m) continue; const c = m.homeId === p.clubId ? 'home' : 'away'; for (const e of m.result.events) if ((e.type === 'goal' || e.type === 'shot') && e.arret === 'penalty' && e.side === c && m.result.lineups[c].starters.some((s) => s.playerId === id)) { pen++; if (e.playerId === id) lui++; if (e.type === 'goal') expect(e.assistId).toBeNull(); } }
    expect(pen).toBeGreaterThan(0); expect(lui / pen).toBeGreaterThanOrEqual(0.5);
  }, 90_000);
});
