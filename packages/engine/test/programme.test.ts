/** Le programme : les jours de semaine se rejoignent, les nouveautés arrivent peu à peu, et l'annuaire connaît tout. */
import { describe, expect, it } from 'vitest';
import { addDays, allerAuJour, annuaire, chercherPartout, continuer, createPyramid, decouvrir, invitationsSemaine, nouvellePartie, prochainRendezVous, takeoverCandidates, weekday, type Partie } from '../src/index.ts';

function partie(niv: number, guide = false): Partie {
  const pyramid = createPyramid('programme'), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
  return nouvellePartie({ seed: 'programme', presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide });
}
const copie = (p: Partie): Partie => JSON.parse(JSON.stringify(p)) as Partie;
const avancer = (p: Partie, jusqua: string) => { for (let i = 0; i < 200 && (p.date < jusqua || !invitationsSemaine(p).length); i++) continuer(p); return p; };

describe('le programme', () => {
  const p = avancer(partie(9), '2026-09-20');
  it('invite les jours de semaine, avant le prochain match, sans toucher à la partie', () => {
    const avant = JSON.stringify(p), l = invitationsSemaine(p), match = prochainRendezVous(p)!.date;
    expect(l.length).toBeGreaterThan(0); for (const x of l) { expect(x.date > p.date).toBe(true); expect(x.date < match).toBe(true); }
    expect(l.find((x) => x.id === 'lundi') ? weekday(l.find((x) => x.id === 'lundi')!.date) : 1).toBe(1); expect(JSON.stringify(p)).toBe(avant);
  });
  it('s’arrêter en chemin ne change rien à la suite', () => {
    const a = copie(p), b = copie(p), match = prochainRendezVous(p)!.date, jour = invitationsSemaine(a)[0]!.date;
    expect(allerAuJour(a, jour)).toBe(true); expect(a.date).toBe(jour);
    while (a.date < match) continuer(a); while (b.date < match) continuer(b);
    expect(a.vie!.caisse).toBe(b.vie!.caisse); expect(a.squads[a.clubId]).toEqual(b.squads[b.clubId]); expect(a.responsables!.membres).toEqual(b.responsables!.membres);
  });
  it('ne passe jamais au-dessus d’un match', () => {
    const q = copie(p), m = prochainRendezVous(q)!.date; expect(allerAuJour(q, addDays(m, 1))).toBe(false); expect(q.date).toBe(m); expect(invitationsSemaine(q)).toEqual([]); expect(allerAuJour(q, addDays(m, 1))).toBe(false); expect(q.date).toBe(m);
  });
});

describe('les nouveautés arrivent peu à peu', () => {
  const l = ['photo', 'mots', 'president', 'entree', 'bar', 'decision'].map((id) => ({ id }));
  it('deux par arrêt pour qui suit le guide, et jamais une chose pressante en moins', () => {
    const p = partie(9, true); p.date = '2026-07-26'; const a = decouvrir(p, l); expect(a.visibles.map((x) => x.id)).toEqual(['photo', 'mots', 'decision']); expect([...a.neuves]).toEqual(['photo', 'mots']);
    expect(decouvrir(p, l)).toEqual(a); p.date = '2026-08-02'; expect(decouvrir(p, l).visibles).toHaveLength(5); p.date = '2026-08-09'; expect(decouvrir(p, l).visibles).toHaveLength(6); expect(decouvrir(p, l).neuves.size).toBe(1);
  });
  it('tout de suite pour qui connaît le jeu, ou dont la partie est déjà lancée', () => {
    const p = partie(9); expect(decouvrir(p, l).visibles).toHaveLength(6); expect(p.decouvertes).toBeUndefined();
    const q = partie(9, true); while (!q.matchs.length) continuer(q); expect(decouvrir(q, l).visibles).toHaveLength(6);
  });
});

describe('l’annuaire', () => {
  it('se cherche par son nom, et n’annonce que ce qui existe dans ce club', () => {
    for (const niv of [9, 4, 1]) { const p = partie(niv), l = annuaire(p); expect(new Set(l.map((x) => x.id)).size).toBe(l.length); for (const x of l) { expect(x.detail, x.nom).toBeTruthy(); expect(chercherPartout(p, x.nom).some((y) => y.id === x.id), x.nom).toBe(true); } }
    expect(annuaire(partie(1)).some((x) => /padel|brocante/.test(x.nom))).toBe(false);
  });
});
