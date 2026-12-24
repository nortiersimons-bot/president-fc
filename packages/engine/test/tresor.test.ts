import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; return E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'president', bacASable: false, pyramid }); };
const jusqua = (p: E.Partie, f: () => unknown, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
const caisse = (p: E.Partie) => E.assurerVie(p).caisse;

describe('l’argent qui passe par d’autres mains', () => {
  it('une fausse facture payée coûte, une vraie refusée aussi, un coup de fil règle tout', () => {
    const p = partie('facture', 6); expect(jusqua(p, () => E.factureEnMain(p), 700)).toBe(true); E.assurerVie(p).caisse = 9000; const f = p.tresor!.facture!;
    f.indices = ['compte', 'logo', 'faute']; const a = copie(p), b = copie(p), c = copie(p), d = copie(p); d.tresor!.facture!.indices = [];
    expect(E.repondreFacture(a, 'payer').fausse).toBe(true); expect(caisse(a)).toBeLessThan(9000); expect(a.tresor!.perdu).toBeGreaterThan(0); expect(E.deuxSignatures(a).ok).toBe(true); expect(E.deuxSignatures(a).ok).toBe(false);
    const k = E.assurerVie(b).comite.confiance; E.repondreFacture(b, 'jeter', ['compte', 'logo']); expect(caisse(b)).toBe(9000); expect(E.assurerVie(b).comite.confiance).toBeGreaterThan(k); E.repondreFacture(c, 'appeler'); expect(caisse(c)).toBe(9000); expect(c.tresor!.dejouees).toBe(1); E.repondreFacture(d, 'jeter'); expect(caisse(d)).toBeLessThan(9000);
  }, 120_000);
  it('l’argent des supporters se rend, avec les intérêts, ou se paie autrement', () => {
    const p = partie('pret', 6); expect(jusqua(p, () => E.pretPossible(p))).toBe(true); E.assurerVie(p).caisse = 1000; const l = E.fileDuPret(p, .08), sains = l.flatMap((x, i) => (x.fragile ? [] : [i])), tous = l.map((_, i) => i), a = copie(p); expect(E.emprunterAuxSupporters(p, .08, sains).ok).toBe(true);
    const d = p.tresor!.pret!; expect(d.fragiles).toBe(0); expect(caisse(p)).toBe(1000 + d.capital); expect(E.pretPossible(p)).toBe(false); E.emprunterAuxSupporters(a, .08, tous); expect(a.tresor!.pret!.capital).toBeGreaterThan(d.capital);
    E.assurerVie(p).caisse = 50_000; const h = E.assurerSupporters(p).humeur; expect(E.rembourserSupporters(p, 'rendre').ok).toBe(true); expect(50_000 - caisse(p)).toBe(E.duPret(d)); expect(E.assurerSupporters(p).humeur).toBeGreaterThan(h); expect(p.tresor!.pret).toBeUndefined();
    a.tresor!.pret!.rend = a.date; E.assurerVie(a).caisse = -500; const g = E.assurerSupporters(a).humeur; E.tresorJour({ ...a, date: E.addDays(a.date, 1) } as E.Partie); expect(E.assurerSupporters(a).humeur).toBeLessThan(g); expect(a.tresor!.pret!.reporte).toBe(true);
  }, 120_000);
  it('la télé : tenir, céder ou passer par la banque ne rapportent pas la même chose', () => {
    let p!: E.Partie; for (let k = 0; ; k++) { p = partie(`tele${k}`, 1); if (jusqua(p, () => E.teleMenace(p), 190)) break; }
    const a = copie(p), b = copie(p), c = copie(p); expect(E.verserTele(p, 1000)).toBe(1000); E.deciderTele(a, 'tenir'); expect(E.verserTele(a, 1000)).toBe(0); expect(a.tresor!.tele!.retenu).toBe(1000); E.deciderTele(b, 'baisse'); expect(E.verserTele(b, 1000)).toBe(880); const x = caisse(c); E.deciderTele(c, 'banque'); expect(caisse(c)).toBeGreaterThan(x); expect(E.verserTele(c, 1000)).toBe(0);
    expect(jusqua(a, () => E.cameraPossible(a), 60)).toBe(true); const y = caisse(a); expect(E.filmerMatch(a, .9).ok).toBe(true); expect(caisse(a)).toBeGreaterThan(y); expect(E.cameraPossible(a)).toBe(false); expect(jusqua(a, () => !a.tresor!.tele, 100)).toBe(true); expect(jusqua(p, () => !p.tresor!.tele, 30)).toBe(true);
  }, 240_000);
});

describe('le stade sert à autre chose', () => {
  it('la série : cinq épisodes, une gaffe qui reste, et un film à la fin', () => {
    let p!: E.Partie; for (let k = 0; ; k++) { p = partie(`serie${k}`, 6); if (jusqua(p, () => E.serieProposee(p), 60)) break; } const x = caisse(p); E.repondreSerie(p, 'tout'); expect(caisse(p)).toBeGreaterThan(x);
    for (let k = 0; k < E.EPISODES_SERIE; k++) { expect(jusqua(p, () => E.montageDuJour(p), 90)).toBe(true); const l = E.montageDuJour(p)!; expect(l).toHaveLength(3 - Math.max(0, k - 3)); expect(E.monterEpisode(p, l[0]!.id, 1, k === 1).ok).toBe(true); expect(E.montageDuJour(p)).toBeNull(); }
    expect(jusqua(p, () => p.plateau!.serie!.fin, 200)).toBe(true); expect(p.plateau!.serie!.episodes[1]!.k).toBeLessThan(.5); expect(E.aDeja(p, 'documentaire')).toBe(true);
  }, 240_000);
  it('le concert remplit la caisse et laisse des traces sur l’herbe sans plancher', () => {
    let p!: E.Partie; for (let k = 0; ; k++) { p = partie(`concert${k}`, 6); if (jusqua(p, () => E.concertPropose(p), 330)) break; } E.assurerVie(p).caisse = 20_000; const a = copie(p), b = copie(p), herbe = (q: E.Partie) => E.assurerStade(q).installations.terrain.etat;
    for (const [q, pl] of [[a, true], [b, false]] as const) { expect(E.organiserConcert(q, 'rockeurs', pl).ok).toBe(true); expect(jusqua(q, () => E.soirDeConcert(q), 70)).toBe(true); E.assurerStade(q).installations.terrain.etat = 80; const x = caisse(q); expect(E.finirConcert(q, .9, 0).ok).toBe(true); expect(caisse(q)).toBeGreaterThan(x); expect(E.soirDeConcert(q)).toBeNull(); } expect(herbe(a)).toBe(75); expect(herbe(b)).toBe(46);
  }, 240_000);
  it('le tapis : changé à temps il reste, sinon l’herbe revient en 2031', () => {
    const p = partie('tapis', 6); E.assurerStade(p).installations.terrain.niveau = 2; E.assurerVie(p).caisse = 200_000; expect(E.tapisARefaire(p)).toBe(true); const a = copie(p), t = () => E.assurerStade(a).installations.terrain; expect(E.changerTapis(p, 'liege', 1).ok).toBe(true); expect(E.tapisARefaire(p)).toBe(false); expect(p.plateau!.tapis!.matiere).toBe('liege');
    a.date = '2031-10-16'; E.plateauJour(a); expect(t().niveau).toBe(2); a.date = '2031-10-17'; E.plateauJour(a); expect(t().niveau).toBe(1); p.date = '2031-10-18'; E.plateauJour(p); expect(E.assurerStade(p).installations.terrain.niveau).toBe(2);
  });
});
