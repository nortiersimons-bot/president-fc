import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
const partie = (seed: string, n = 8) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.name.includes('U23'))!, pyramid } as never); E.assurerVie(p).caisse = 50_000; return p; };
const jusqua = (p: E.Partie, f: () => boolean, n = 420) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); expect(f()).toBe(true); };
const copie = (p: E.Partie): E.Partie => JSON.parse(JSON.stringify(p));
const motiver = (p: E.Partie) => { const l = E.assurerVie(p).benevoles; while (l.length < 8) l.push({ id: `z${l.length}`, nom: 'Jo Test', role: 'terrain', motivation: 80 }); for (const b of l) b.motivation = 80; };
describe('soupers, gaufres, brocante et marche', () => {
  it('ne rien lancer ne crée rien', () => { const p = partie('ag0'); for (let i = 0; i < 20; i++) E.continuer(p, 1); expect(p.agapes).toBeUndefined(); expect(E.rendezVousDuJour(p)).toBeNull(); });
  it('la soirée : quatre tables, une seule fois, et chaque bon geste laisse une trace', () => {
    for (const n of [8, 1]) {
      const p = partie(`ag1${n}`, n); if (n === 8) motiver(p); else E.assurerVie(p).caisse = 9_000_000; expect(E.soireeDuJour(p)).toBeNull(); expect(E.organiserEvenement(p, 'souper').ok).toBe(true); expect(E.soireeDuJour(p)!.quoi).toBe('souper');
      const t = E.tablesSoiree(p); expect(new Set(t.map((x) => x.id)).size).toBe(6); const av = copie(p), r = E.passerTables(p, t.map((x) => ({ id: x.id, geste: x.bon }))); expect(r.effets).toHaveLength(E.VISITES_SOIREE); expect(r.effets.every((x) => x.bon)).toBe(true);
      expect(E.soireeDuJour(p)).toBeNull(); expect(E.passerTables(p, []).ok).toBe(false);
      for (const x of r.effets) {
        if (x.id === 'commercant' && E.assurerVie(av).sponsors.length) expect(E.assurerVie(p).sponsors.some((s) => s.fidele)).toBe(true);
        if (x.id === 'habitue' && n === 8) expect(E.assurerVie(p).benevoles.length).toBe(E.assurerVie(av).benevoles.length + 1);
      }
      expect(JSON.stringify(p)).not.toBe(JSON.stringify(av));
    }
  });
  it('les gaufres : certains en ont assez, un seul coffre, et l’argent rentre', () => {
    const p = partie('ag2'); jusqua(p, () => E.obstacleVente(p) === null); expect(E.lancerVente(p, 'gaufres', 30).ok).toBe(true); expect(E.obstacleVente(p)).not.toBeNull(); jusqua(p, () => E.vendeursLas(p).length === 3, 12);
    const [a, b, c] = E.vendeursLas(p), m = p.players[b!.id]!.morale; expect(E.repondreVendeur(p, a!.id, 'reprendre').ok).toBe(true); expect(E.repondreVendeur(p, b!.id, 'reprendre').ok).toBe(false); expect(E.repondreVendeur(p, b!.id, 'insister').ok).toBe(true); expect(p.players[b!.id]!.morale).toBe(Math.max(0, m - 6)); expect(E.repondreVendeur(p, c!.id, 'dispenser').ok).toBe(true); expect(E.vendeursLas(p)).toHaveLength(0);
    jusqua(p, () => !E.venteEnCours(p), 25); expect(p.agapes!.derniereVente!.gain).toBeGreaterThan(500); expect(E.obstacleVente(p)).toContain('congélateur');
  });
  it('la brocante : un stand enfermé ne se loue pas, le plan compte, l’objet du club rejoint la réserve', () => {
    expect(E.standsAccessibles([E.ENTREE_BROCANTE])).toEqual([]); expect(E.standsAccessibles(Array.from({ length: 30 }, (_, i) => i).filter((i) => i % 6 !== 2))).toHaveLength(10);
    const p = partie('ag3'); jusqua(p, () => E.brocantePossible(p)); const plan = Array.from({ length: 30 }, (_, i) => i).filter((i) => ![2, 8, 14, 20, 26].includes(i) && i % 6 !== 5); expect(E.preparerBrocante(p, plan, 15).ok).toBe(true); const n = p.agapes!.brocante!.n; expect(n).toBeGreaterThan(8); expect(E.brocantePossible(p)).toBe(false);
    for (let i = 0; i < 20 && !E.brocanteDuJour(p); i++) E.continuer(p); expect(E.brocanteDuJour(p)).toBe(true); const l = E.trouvaillesBrocante(p), k = l.findIndex((x) => x.club); expect(l.filter((x) => x.club)).toHaveLength(1); expect(E.chinerBrocante(p, k).club).toBe(true); expect(p.site!.meubles).toContain(l[k]!.club); expect(E.prixMeuble(p, l[k]!.club!)).toBe(0);
    E.continuer(p, 1); expect(p.agapes!.brocantes![0]!.gain).toBeGreaterThan(n * 15);
  });
  it('la marche gourmande : l’avance s’arrête ce jour-là, bien servir rapporte plus et fait revenir', () => {
    const p = partie('ag4'); jusqua(p, () => p.date.slice(5) >= '04-05' && p.date.slice(5) < '04-20'); motiver(p); expect(E.obstacleMarche(p)).toBeNull(); const at = E.attendusMarche(p, 28); expect(E.preparerMarche(p, 28).ok).toBe(true); for (let i = 0; i < 30 && !E.marcheDuJour(p); i++) E.continuer(p);
    expect(E.marcheDuJour(p)).toBe(true); expect(p.agapes!.marche!.inscrits).toBe(at); const q = copie(p), bas = E.vivreMarche(q, 0.1), haut = E.vivreMarche(p, 0.95); expect(haut.gain).toBeGreaterThan(bas.gain); expect(haut.gain).toBeGreaterThan(1_000); expect(E.attendusMarche(p, 28)).toBeGreaterThan(E.attendusMarche(q, 28)); expect(E.obstacleMarche(p)).toContain('Une par an');
  });
  it('en club professionnel, ni gaufres, ni brocante, ni marche', () => { const p = partie('ag5', 1); expect(E.obstacleVente(p)).not.toBeNull(); expect(E.brocantePossible(p)).toBe(false); expect(E.obstacleMarche(p)).not.toBeNull(); });
});
