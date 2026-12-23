import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.name.includes('U23'))!, pyramid } as never); E.assurerVie(p).caisse = 90_000; return p; };
const jusqua = (p: E.Partie, f: () => unknown, n = 500) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));

const vendredi = (p: E.Partie) => jusqua(p, () => E.pompePossible(p), 200);

describe('le président met la main à la pâte', () => {
  it('la pompe : bien servir se paie, se raconte et ramène du monde deux semaines', () => {
    const p = partie('pompe', 7); expect(E.noterVerre(.78, .18)).toBeGreaterThan(.9); expect(E.noterVerre(.98, .1)).toBe(0); expect(E.noterVerre(.3, .1)).toBeLessThan(.3); 
    E.assurerBuvette(p).stock.pils = 200; expect(vendredi(p)).toBe(true); const q = copie(p), c = E.assurerVie(p).caisse, d = E.demandeParVisiteur(p, 'pils'); const r = E.servirAuBar(p, [1, 1, .9, .95, 1, .9]); expect(r.ok).toBe(true); expect(r.confidences).toHaveLength(2); expect(E.assurerVie(p).caisse).toBeGreaterThan(c); expect(E.demandeParVisiteur(p, 'pils')).toBeGreaterThan(d); expect(E.servirAuBar(p, [1]).ok).toBe(false);
    E.servirAuBar(q, [0, 0, 0, .2, 0, 0]); expect(E.demandeParVisiteur(q, 'pils')).toBe(d); expect(q.mains!.confidences).toHaveLength(0); for (let i = 0; i < 20; i++) E.continuer(p, 1); expect(E.facteurPompe(p)).toBe(1);
  }, 60_000);
  it('la ronde : la facture baisse au mois suivant et la porte barrée éloigne les voleurs', () => {
    const p = partie('ronde', 7); let vu = false; for (let i = 0; i < 400 && !vu; i++) { E.continuer(p, 1); if (E.rondePossible(p)) { const l = E.oublisDuSoir(p); expect(new Set(l).size).toBe(E.OUBLIS_SOIR); if (l.includes('porte')) { const r = E.finirRonde(p, l); expect(r.gain).toBeGreaterThan(0); vu = true; } } }
    expect(vu).toBe(true); expect(E.clubGarde(p)).toBe(true); expect(E.finirRonde(p, []).ok).toBe(false); expect(jusqua(p, () => (p.mains!.economise ?? 0) > 0, 40)).toBe(true); expect(p.mains!.economies).toBeUndefined(); for (let i = 0; i < 50; i++) E.continuer(p, 1); expect(E.clubGarde(p)).toBe(false);
  }, 60_000);
  it('le match sauvé se joue le lendemain ; ignoré ou raté, il reste remis', () => {
    let p: E.Partie | null = null; for (let k = 0; k < 14 && !p; k++) { const x = partie(`neige${k}`, 5); if (jusqua(x, () => E.deblaiPossible(x), 260)) p = x; } expect(p).not.toBeNull(); const x = p!, d = E.deblaiPossible(x)!, rate = copie(x), ignore = copie(x);
    expect(E.sauverMatch(x, .9).ok).toBe(true); expect(E.prochainRendezVous(x)!.date).toBe(d.match); jusqua(x, () => x.date > d.match, 4); expect(x.matchs.at(-1)!.date).toBe(d.match); expect(E.sauverMatch(rate, .3).ok).toBe(true); expect(E.prochainMatch(rate)!.date).toBe(d.remis); expect(E.prochainMatch(ignore)!.date).toBe(d.remis);
    // La journée remise se joue ensuite normalement pour les autres, sans rejouer la nôtre
    const n = x.matchs.length; while (x.date < d.remis) E.continuer(x, 1); expect(x.matchs.filter((m) => m.date === d.remis && m.round === d.k + 1)).toHaveLength(0); expect(x.matchs.length).toBeGreaterThanOrEqual(n); expect(x.pyramid.rounds[x.seriesId]![d.k]!.matches.every((m) => m[2] >= 0)).toBe(true);
  }, 120_000);
  it('le kicker : il en faut un, et la mise tombe sur le perdant', () => {
    const p = partie('kicker', 7); expect(E.kickerPossible(p)).toBe(false); p.site = { salle: { fond: 'kicker' } } as unknown as NonNullable<E.Partie['site']>;
    expect(E.aKicker(p)).toBe(true); expect(jusqua(p, () => E.kickerPossible(p), 10)).toBe(true); expect(E.rivauxKicker(p)).toHaveLength(3); const q = copie(p), c = E.assurerVie(q).caisse; expect(E.jouerKicker(p, 3, 'lessive').ok).toBe(true); expect(p.mains!.kicker!.titres).toBe(1); E.jouerKicker(q, 0, 'tournee'); expect(q.mains!.kicker!.tenant).not.toBe('Vous'); expect(E.assurerVie(q).caisse).not.toBe(c); expect(E.kickerPossible(p)).toBe(false);
  }, 30_000);
  it('le chien : il arrive seul, reste, coûte ses croquettes et s’échappe un jour de match', () => {
    const p = partie('chien', 7); expect(jusqua(p, () => E.chienPropose(p), 500)).toBe(true); const q = copie(p); expect(E.repondreChien(q, null).ok).toBe(true); expect(q.mains!.chien).toBeUndefined(); expect(E.repondreChien(p, 'Corner').ok).toBe(true); expect(E.aDeja(p, 'chien')).toBe(true); expect(jusqua(p, () => E.chienDehors(p), 700)).toBe(true); expect(E.attraperChien(p, true).ok).toBe(true); expect(p.mains!.chien!.fugues).toBe(1); expect(E.fermerAcquis(p, 'chien').ok).toBe(true); expect(p.mains!.chien).toBeUndefined(); expect(E.chienPropose(p)).toBe(false);
  }, 60_000);
});
