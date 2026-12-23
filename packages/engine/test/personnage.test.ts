import { describe, expect, it } from 'vitest';
import { apportPasse, changerLook, choisirPasse, competence, gensPhoto, lookDepart, lookPresident, nouvellePartie, photoAFaire, placementPhoto, portraitDuLook, portraitOf, prendrePhoto, rangsPhoto, vivreUnJour, createPyramid, takeoverCandidates, type Partie } from '../src/index.ts';

const partie = (extra = {}): Partie => { const pyramid = createPyramid('moi'), s = Object.values(pyramid.series).find((x) => x.level === 9)!; return nouvellePartie({ seed: 'moi', presidentNom: 'Test', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, ...extra }); };

describe('le président en personne', () => {
  it('garde le visage d’avant tant qu’on n’y touche pas, puis celui qu’on choisit', () => {
    const p = partie(); expect(portraitDuLook(lookPresident(p))).toEqual(portraitOf('moi:president', { kind: 'staff', femme: true }));
    changerLook(p, { ...lookDepart('x', false), coiffure: 'boucle', echarpe: true }); expect(lookPresident(p)).toMatchObject({ coiffure: 'boucle', echarpe: true });
  });
  it('le passé aide ici, gêne là, et ne se choisit qu’une fois', () => {
    const p = partie(); expect(apportPasse(p, 'negociation')).toBe(0);
    expect(choisirPasse(p, 'patron').ok).toBe(true); expect(competence(p, 'negociation')).toBe(1); expect(competence(p, 'communication')).toBe(-1);
    expect(choisirPasse(p, 'joueur').ok).toBe(false); expect(p.president.passe).toBe('patron');
    expect(partie({ passe: 'enfant' }).president.passe).toBe('enfant');
  });
});
describe('la photo d’équipe', () => {
  const pret = () => { const p = partie(); p.date = `${p.pyramid.year}-08-10`; return p; };
  it('une seule fois par saison, à la reprise', () => {
    const p = partie(); expect(photoAFaire(p)).toBe(false); p.date = `${p.pyramid.year}-08-10`; expect(photoAFaire(p)).toBe(true);
    const o = placementPhoto(p), avant = p.vestiaire!.ambiance; expect(new Set(o).size).toBe(o.length); expect(rangsPhoto(o.length).reduce((a, b) => a + b)).toBe(o.length); expect(o.every((x) => gensPhoto(p, x))).toBe(true);
    expect(prendrePhoto(p, o, 'grimace').ok).toBe(true); expect(p.vestiaire!.ambiance).toBeGreaterThan(avant); expect(p.photos).toHaveLength(1);
    expect(photoAFaire(p)).toBe(false); expect(prendrePhoto(p, o, 'bras').ok).toBe(false);
  });
  it('refuse une photo où il manque quelqu’un, et mettre côte à côte deux joueurs fâchés se paie', () => {
    const a = pret(), b = pret(), o = placementPhoto(a); expect(prendrePhoto(a, o.slice(1), 'serieux').ok).toBe(false);
    for (const p of [a, b]) p.vestiaire!.situation = { type: 'dispute', joueurs: [o[0]!, o[1]!], date: p.date } as never;
    const loin = [...o]; [loin[1], loin[o.length - 1]] = [loin[o.length - 1]!, loin[1]!];
    prendrePhoto(a, o, 'serieux'); prendrePhoto(b, loin, 'serieux'); expect(b.vestiaire!.ambiance).toBeGreaterThan(a.vestiaire!.ambiance);
  });
  it('la partie continue avec des photos au mur', () => { const p = pret(); prendrePhoto(p, placementPhoto(p), 'bras'); for (let i = 0; i < 5; i++) vivreUnJour(p); expect(JSON.parse(JSON.stringify(p)).photos[0].gens.length).toBeGreaterThan(10); });
});
