import { describe, expect, it } from 'vitest';
import {
  addDays, assurerMercato, assurerResponsables, chercherResponsable, chercherStaff, createPyramid, ecarterJoueur, ecarterResponsable, ecarterStaff,
  finPiste, JOURS_SANS_SUITE, JOURS_SUIVI, mercatoJour, nouvellePartie, observer, ouvrirNegoJoueur, prospecter, recherchesJour, responsableDe, takeoverCandidates, type Partie,
} from '../src/index.ts';

function partie(): Partie {
  const pyr = createPyramid('listes');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'listes', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: true, pyramid: pyr });
}
const dans = (p: Partie, debut: string, jours: number) => { p.date = addDays(debut, jours); recherchesJour(p); };

describe('listes de recherche', () => {
  it('la croix retire un joueur et tout ce qui le concerne', () => {
    const p = partie();
    prospecter(p, 'ST');
    const m = assurerMercato(p);
    const id = m.candidats[0]!.playerId;
    const n = m.candidats.length;
    m.conseil = { playerId: id, texte: '', jusqua: addDays(p.date, 10) };
    assurerResponsables(p).demandes.push({ id: 'd1', pole: 'ds', date: p.date, texte: '', cout: 0, action: 'signerJoueur', arg: id });
    p.negociations = { [`joueur:${id}`]: { cle: `joueur:${id}` } as never };
    expect(ecarterJoueur(p, id).ok).toBe(true);
    expect(m.candidats).toHaveLength(n - 1);
    expect(p.players[id]).toBeUndefined();
    expect(m.conseil).toBeUndefined();
    expect(p.negociations[`joueur:${id}`]).toBeUndefined();
    expect(p.responsables!.demandes.some((d) => d.arg === id)).toBe(false);
    expect(ecarterJoueur(p, id).ok).toBe(false);
  });

  it('un joueur sans démarche part après trois semaines, un joueur suivi reste plus longtemps', () => {
    const p = partie();
    prospecter(p, 'ST');
    const debut = p.date;
    const m = assurerMercato(p);
    const suivi = m.candidats[0]!.playerId;
    observer(p, suivi);
    expect(finPiste(p, m.candidats[0]!)).toBe(addDays(debut, JOURS_SUIVI));
    const n = m.candidats.length;
    dans(p, debut, JOURS_SANS_SUITE);
    expect(m.candidats).toHaveLength(n);
    dans(p, debut, JOURS_SANS_SUITE + 1);
    expect(m.candidats.map((c) => c.playerId)).toEqual([suivi]);
    dans(p, debut, JOURS_SUIVI + 1);
    expect(m.candidats).toHaveLength(0);
    expect(p.players[suivi]).toBeUndefined();
  });

  it('une discussion ouverte tard repousse l’échéance', () => {
    const p = partie();
    prospecter(p);
    const debut = p.date;
    const m = assurerMercato(p);
    p.date = addDays(debut, 20);
    const c = m.candidats.find((x) => { ouvrirNegoJoueur(p, x.playerId, 'titulaire'); return p.negociations?.[`joueur:${x.playerId}`]; });
    expect(c).toBeDefined();
    dans(p, debut, 30);
    expect(m.candidats).toContain(c);
  });

  it('le conseil de l’entraîneur garde sa propre échéance', () => {
    const p = partie();
    prospecter(p);
    const m = assurerMercato(p);
    const id = m.candidats[0]!.playerId;
    m.conseil = { playerId: id, texte: '', jusqua: addDays(p.date, 1) };
    p.date = addDays(p.date, 2);
    mercatoJour(p);
    recherchesJour(p);
    expect(m.candidats.some((c) => c.playerId === id)).toBe(false);
  });

  it('staff : croix, délai, et pas les mêmes noms rappelés le jour même', () => {
    const p = partie();
    const debut = p.date;
    chercherStaff(p, 'kine');
    chercherStaff(p, 'adjoint');
    const e = p.encadrement!;
    for (const c of e.candidats.filter((x) => x.poste === 'kine')) expect(ecarterStaff(p, c.id).ok).toBe(true);
    expect(e.candidats.map((c) => c.poste)).toEqual(['adjoint', 'adjoint', 'adjoint']);
    expect(chercherStaff(p, 'kine').ok).toBe(false);
    dans(p, debut, 7);
    expect(chercherStaff(p, 'kine').ok).toBe(true);
    dans(p, debut, JOURS_SANS_SUITE + 1);
    expect(e.candidats.map((c) => c.poste)).toEqual(['kine', 'kine', 'kine']);
  });

  it('responsables : une liste vidée ou expirée permet de chercher à nouveau, la succession attend', () => {
    const p = partie();
    const debut = p.date;
    const r = assurerResponsables(p);
    const pole = 'buvette' as const;
    r.candidats = [];
    expect(chercherResponsable(p, pole).ok).toBe(true);
    for (const c of [...r.candidats]) expect(ecarterResponsable(p, c.id).ok).toBe(true);
    expect(chercherResponsable(p, pole).ok).toBe(false);
    dans(p, debut, 7);
    expect(chercherResponsable(p, pole).ok).toBe(true);
    const m = responsableDe(p, pole);
    if (m) {
      m.depart = addDays(debut, 60);
      dans(p, debut, 7 + JOURS_SANS_SUITE + 1);
      expect(r.candidats).toHaveLength(3);
      delete m.depart;
    }
    dans(p, debut, 7 + JOURS_SANS_SUITE + 1);
    expect(r.candidats).toHaveLength(0);
    expect(chercherResponsable(p, pole).ok).toBe(true);
  });
});
