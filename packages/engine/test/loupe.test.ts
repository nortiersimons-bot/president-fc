import { describe, expect, it } from 'vitest';
import { chercherPartout, continuer, contacts, createPyramid, decisionsOuvertes, monEffectif, nouvellePartie, prochainRendezVous, takeoverCandidates, type Partie } from '../src/index.ts';

const partie = (niv: number): Partie => { const pyramid = createPyramid('loupe'), s = Object.values(pyramid.series).find((x) => x.level === niv)!; return nouvellePartie({ seed: 'loupe', presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid }); };

describe('la loupe', () => {
  const p = partie(9);
  it('comprend les mots du joueur, avec ou sans accents', () => {
    for (const [mot, nom] of [['bière', 'Buvette'], ['biere', 'Buvette'], ['tribune', 'Installations'], ['dettes', 'Caisse'], ['maison', 'Chez vous'], ['capitaine', 'Capitaine'], ['chez moi', 'Chez vous'], ['Tondeuse', 'Matériel'], ['promenade', 'Le club à pied']]) expect(chercherPartout(p, mot!)[0]?.nom, mot).toBe(nom);
  });
  it('trouve chaque joueur par son nom, même avec une faute de frappe', () => {
    for (const j of monEffectif(p).slice(0, 12)) expect(chercherPartout(p, `${j.firstName} ${j.lastName}`)[0]?.joueur).toBe(j.id);
    const j = monEffectif(p).find((x) => /^[A-Za-z]{7,}$/.test(x.lastName))!, faute = j.lastName.slice(0, 3) + j.lastName.slice(4);
    expect(chercherPartout(p, faute).some((x) => x.joueur === j.id)).toBe(true);
  });
  it('trouve les gens et les clubs, le prochain adversaire en premier', () => {
    for (const c of contacts(p)) expect(chercherPartout(p, c.nom).some((x) => x.visage === c.visage), c.nom).toBe(true);
    const n = prochainRendezVous(p)!, adv = n.homeId === p.clubId ? n.awayId : n.homeId; expect(chercherPartout(p, p.pyramid.clubs[adv]!.name)[0]?.club).toBe(adv); expect(chercherPartout(p, 'Brugge').filter((x) => x.club).length).toBeGreaterThan(0);
  });
  it('ne propose rien pour rien, ni des écrans qui n’existent pas ici', () => {
    expect(chercherPartout(p, '')).toEqual([]); expect(chercherPartout(p, 'a')).toEqual([]); expect(chercherPartout(p, 'xyzzy')).toEqual([]); expect(chercherPartout(p, 'licence').some((x) => x.onglet === 'pro')).toBe(false);
    const g = partie(1); expect(chercherPartout(g, 'bière')[0]?.nom).toBe('Billets et bars'); expect(chercherPartout(g, 'licence').some((x) => x.onglet === 'pro')).toBe(true); expect(chercherPartout(g, 'bénévole').some((x) => x.onglet === 'benevoles')).toBe(false);
  });
  it('retrouve un match joué par le nom de l’adversaire, et ne change rien à la partie', () => {
    const q = partie(8); for (let i = 0; i < 200 && !q.matchs.length; i++) continuer(q);
    const m = q.matchs[0]!, adv = m.homeId === q.clubId ? m.awayId : m.homeId; expect(chercherPartout(q, q.pyramid.clubs[adv]!.name).some((x) => x.match === 0)).toBe(true);
    decisionsOuvertes(q); chercherPartout(q, 'maison'); const avant = JSON.stringify(q); chercherPartout(q, 'club brugge'); expect(JSON.stringify(q)).toBe(avant);
  });
});
