import { describe, expect, it } from 'vitest';
import {
  assurerBuvette, assurerResponsables, effetStaff, familleDe, pretables, preter, responsablesNouvelleSaison, assurerVie, chercherResponsable, createPyramid, nommer, nouvellePartie, polesOuverts,
  prochainRendezVous, previsionBuvette, refuserDemande, reglerDelegation, responsableDe, responsablesJour, takeoverCandidates, validerDemande,
} from '../src/index.ts';

function partie(level: number) {
  const pyr = createPyramid('resp');
  const s = Object.values(pyr.series).find((x) => x.level === level)!;
  const c = takeoverCandidates(pyr, s.id)[0]!;
  return nouvellePartie({ seed: 'resp', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}
const lundi = (p: { date: string }) => { const d = new Date(`${p.date}T12:00:00Z`); while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1); p.date = d.toISOString().slice(0, 10); };
/** Avance au lundi d'une semaine avec match à domicile. */
const lundiAvantDomicile = (p: Parameters<typeof prochainRendezVous>[0]) => {
  lundi(p);
  for (let i = 0; i < 60; i++) {
    const r = prochainRendezVous(p);
    if (r && r.homeId === p.clubId && r.date <= new Date(Date.parse(p.date) + 7 * 864e5).toISOString().slice(0, 10)) return;
    p.date = new Date(Date.parse(p.date) + 7 * 864e5).toISOString().slice(0, 10);
  }
  throw new Error('pas de match à domicile');
};

describe('responsables', () => {
  it('les pôles s’ouvrent en montant', () => {
    expect(polesOuverts(partie(9)).length).toBe(4);
    expect(polesOuverts(partie(1)).filter((x) => familleDe(x) === 'club').length).toBe(9);
    expect(polesOuverts(partie(1)).filter((x) => familleDe(x) === 'sportif').length).toBe(8);
    expect(polesOuverts(partie(9)).some((x) => familleDe(x) === 'sportif')).toBe(false);
  });

  it('staff sportif : le recruteur affine l’estimation, le prêt sort un jeune du noyau et il revient', () => {
    const p = partie(2);
    const r = assurerResponsables(p);
    r.membres = r.membres.filter((m) => m.pole !== 'recruteur' && m.pole !== 'prets');
    expect(effetStaff(p, 'recruteur')).toBe(0);
    chercherResponsable(p, 'recruteur');
    const c = r.candidats.find((x) => x.pole === 'recruteur')!;
    nommer(p, c.id);
    expect(effetStaff(p, 'recruteur')).toBeGreaterThan(0);
    p.date = `${p.pyramid.year}-07-15`;
    const jeune = pretables(p)[0];
    if (jeune) {
      const res = preter(p, jeune);
      expect(res.ok).toBe(true);
      expect(p.squads[p.clubId]).not.toContain(jeune);
      responsablesNouvelleSaison(p);
      expect(p.squads[p.clubId]).toContain(jeune);
    }
  });

  it('la buvette déléguée est réassortie le lundi, pas si le président garde la main', () => {
    const p = partie(9);
    expect(responsableDe(p, 'buvette')).toBeDefined();
    const b = assurerBuvette(p);
    assurerVie(p).caisse = 50_000;
    lundiAvantDomicile(p);
    b.stock.pils = 0;
    reglerDelegation(p, 'buvette', 'moi');
    responsablesJour(p);
    expect(b.stock.pils).toBe(0);
    reglerDelegation(p, 'buvette', 'seul');
    responsablesJour(p);
    expect(b.stock.pils).toBeGreaterThan(0);
    expect(assurerResponsables(p).rapport?.lignes.some((l) => l.pole === 'buvette')).toBe(true);
  });

  it('le responsable commande selon le public attendu, pas pour remplir', () => {
    const p = partie(9);
    assurerVie(p).caisse = 50_000;
    lundiAvantDomicile(p);
    const prev = previsionBuvette(p);
    expect(prev.visiteurs).toBeGreaterThan(30);
    const b = assurerBuvette(p);
    b.stock.pils = 0;
    reglerDelegation(p, 'buvette', 'seul');
    responsablesJour(p);
    // Commande proche du besoin (marge comprise), loin d'un remplissage aveugle.
    expect(b.stock.pils).toBeGreaterThanOrEqual(prev.visiteurs * 0.8);
    expect(b.stock.pils).toBeLessThanOrEqual(prev.besoin.pils + 400);
    // Stock déjà suffisant : rien n'est commandé.
    const avant = b.stock.pils = prev.besoin.pils * 3;
    p.date = new Date(Date.parse(p.date) + 7 * 864e5).toISOString().slice(0, 10);
    lundiAvantDomicile(p);
    reglerDelegation(p, 'buvette', 'seul');
    responsablesJour(p);
    expect(b.stock.pils).toBe(avant);
  });

  it('« il propose » : une demande à valider ou refuser', () => {
    const p = partie(9);
    const r = assurerResponsables(p);
    assurerVie(p).caisse = 50_000;
    lundiAvantDomicile(p);
    assurerBuvette(p).stock.pils = 0;
    reglerDelegation(p, 'buvette', 'propose');
    responsablesJour(p);
    const d = r.demandes.find((x) => x.pole === 'buvette')!;
    expect(d).toBeDefined();
    expect(validerDemande(p, d.id).ok).toBe(true);
    expect(assurerBuvette(p).stock.pils).toBeGreaterThan(0);
    assurerBuvette(p).stock.pils = 0;
    p.date = new Date(Date.parse(p.date) + 7 * 864e5).toISOString().slice(0, 10);
    lundiAvantDomicile(p);
    responsablesJour(p);
    const d2 = r.demandes.find((x) => x.pole === 'buvette')!;
    const m = responsableDe(p, 'buvette')!;
    const avant = m.motivation;
    refuserDemande(p, d2.id);
    expect(m.motivation).toBeLessThan(avant);
  });

  it('recruter et nommer un responsable ; un responsable démotivé finit par partir', () => {
    const p = partie(9);
    expect(chercherResponsable(p, 'communication').ok).toBe(true);
    const c = assurerResponsables(p).candidats[2]!;
    expect(nommer(p, c.id).ok).toBe(true);
    expect(responsableDe(p, 'communication')?.nom).toBe(c.nom);
    const m = responsableDe(p, 'communication')!;
    m.motivation = 0;
    lundi(p);
    for (let i = 0; i < 40 && responsableDe(p, 'communication')?.id === m.id; i++) { responsablesJour(p); m.motivation = 0; p.date = new Date(Date.parse(p.date) + 7 * 864e5).toISOString().slice(0, 10); }
    expect(m.depart).toBeDefined();
    // Le comité a nommé un successeur (passage de témoin).
    expect(responsableDe(p, 'communication')?.id).not.toBe(m.id);
  });

  it('salariés en pro, bénévoles en provinciale', () => {
    expect(assurerResponsables(partie(9)).membres.every((m) => m.statut === 'bénévole' && m.mensuel === 0)).toBe(true);
    expect(assurerResponsables(partie(1)).membres.every((m) => m.statut === 'salarié' && m.mensuel > 0)).toBe(true);
  });
});
