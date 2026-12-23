import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
import type { Partie } from '../src/index.ts';

function partie(seed: string, n: number): Partie {
  const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!;
  const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, pyramid } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < 4; i++) E.continuer(p); E.assurerVie(p).caisse += 60_000; return p;
}

describe('protéger le club', () => {
  it('les assurances attendent un mois, puis remboursent une perte réelle', () => {
    const p = partie('prot', 8), avant = E.perteApresVol(p, 400, 140); expect(avant).toBe(140);
    expect(E.signerPolices(p, ['vol', 'blessures']).ok).toBe(true); expect(E.assure(p, 'vol')).toBe(false); expect(E.assure(p, 'tempete')).toBe(false);
    p.date = E.addDays(p.date, E.ATTENTE_POLICE); expect(E.assure(p, 'vol')).toBe(true); expect(E.perteApresVol(p, 400, 400)).toBe(40); expect(p.protege!.recu).toBe(360);
    const c = E.assurerVie(p).caisse; E.rembourserSoins(p, 500, 'Jef'); expect(E.assurerVie(p).caisse - c).toBe(400); E.rembourserRemise(p); expect(E.assurerVie(p).caisse - c).toBe(400);
    expect(E.signerPolices(p, []).ok).toBe(true); expect(E.assure(p, 'vol')).toBe(false);
  });
  it('ne rien prendre ne change rien', () => {
    const a = partie('prot2', 8), b = JSON.parse(JSON.stringify(a)) as Partie; for (let i = 0; i < 30; i++) { E.continuer(a); E.continuer(b); } expect(a.protege).toBeUndefined(); expect(E.assurerVie(a).caisse).toBe(E.assurerVie(b).caisse); expect(E.rendementSolaire(a)).toBe(1);
  });
  it('l’alarme, puis les caméras, puis une nuit où le voleur se voit', () => {
    const p = partie('prot3', 8); E.signerPolices(p, ['vol', 'tempete']); expect(E.poserCameras(p).ok).toBe(false); expect(E.poserAlarme(p).ok).toBe(true); expect(E.volInutile(p)).toBe(true); expect(p.protege!.polices).not.toHaveProperty('vol'); expect(E.poserCameras(p).ok).toBe(true);
    for (let i = 0; i < 400 && !E.nuitAgitee(p); i++) E.continuer(p, 1); expect(E.nuitAgitee(p)).toBe(true); const l = E.passagesNuit(p); expect(l).toHaveLength(E.PASSAGES_NUIT); expect(l.filter((x) => x.quoi === 'voleur')).toHaveLength(1); expect(l.findIndex((x) => x.quoi === 'voleur')).toBeGreaterThan(2);
    const h = E.assurerSupporters(p).humeur; expect(E.finirNuit(p, true, 0).ok).toBe(true); expect(E.assurerSupporters(p).humeur).toBeGreaterThanOrEqual(h); expect(E.finirNuit(p, true, 0).ok).toBe(false);
  });
  it('les panneaux au soleil rapportent plus que les panneaux à l’ombre', () => {
    const p = partie('prot4', 8), g = E.toitureDe(p), l = Array.from({ length: E.COLONNES_TOIT * E.RANGS_TOIT }, (_, i) => i).filter((i) => E.caseLibre(g, i)).sort((a, b) => E.soleilCase(g, b) - E.soleilCase(g, a));
    expect(E.poserPanneaux(p, l.slice(0, 5)).ok).toBe(false); expect(E.poserPanneaux(p, l.slice(0, E.PANNEAUX)).ok).toBe(true); expect(E.rendementSolaire(p)).toBeCloseTo(1.25, 2); const bon = E.facteurEnergie(p);
    expect(E.poserPanneaux(p, l.slice(-E.PANNEAUX)).ok).toBe(true); expect(E.rendementSolaire(p)).toBeLessThan(1); expect(E.facteurEnergie(p)).toBeGreaterThan(bon);
  });
});
