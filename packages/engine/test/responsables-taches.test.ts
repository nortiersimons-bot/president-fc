/** Ce que chaque responsable promet doit vraiment se faire, à chaque niveau de délégation. */
import { describe, expect, it } from 'vitest';
import {
  consigneDe, coutFormation, formerResponsable, incidentEnAttente, prospecter, reagirIncident, reglerConsigne, reglerPlafond,
  addDays, assurerBuvette, assurerCourrier, assurerResponsables, assurerVie, chercherResponsable, continuer, createPyramid, dossierDepose, journalPole, nommer, nouvellePartie, POLES_ORDRE, previsionBuvette,
  refuserDemande, reglerBudget, reglerDelegation, responsableDe, responsablesJour, situationPole, polesOuverts, takeoverCandidates, validerDemande, type Delegation, type Partie, type Pole,
} from '../src/index.ts';

function partie(level: number, bacASable = false, seed = 'taches') {
  const pyr = createPyramid(seed);
  const s = Object.values(pyr.series).find((x) => x.level === level)!;
  const c = takeoverCandidates(pyr, s.id)[0]!;
  const p = nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable, pyramid: pyr });
  assurerVie(p).caisse = 200_000;
  const r = assurerResponsables(p);
  // Tous les postes tenus, par des gens fiables : on teste les tâches, pas la chance.
  for (const pole of polesOuverts(p)) if (!responsableDe(p, pole)) { chercherResponsable(p, pole); nommer(p, r.candidats.find((c) => c.pole === pole)!.id); }
  r.membres.forEach((m) => { m.caractere = 'rigoureux'; m.competence = 10; m.heures = 10; m.motivation = 60; });
  return p;
}
function lundi(p: Partie) { while (new Date(`${p.date}T12:00:00Z`).getUTCDay() !== 1) p.date = addDays(p.date, 1); }
function semaineSuivante(p: Partie) { p.date = addDays(p.date, 7); lundi(p); }
function lundiAvantDomicile(p: Partie) {
  lundi(p);
  for (let i = 0; i < 60; i++) {
    if (previsionBuvette(p).motif.includes('attendues')) return;
    p.date = addDays(p.date, 7);
  }
  throw new Error('pas de match à domicile');
}
/** Un seul pôle agit, les autres attendent. */
function seulement(p: Partie, pole: Pole, d: Delegation) {
  for (const x of POLES_ORDRE) reglerDelegation(p, x, x === pole ? d : 'moi');
}
const lettre = (p: Partie, modele: string, choix = ['Oui', 'Non']) => {
  const c = assurerCourrier(p);
  const l = { id: c.nextId++, modele, date: addDays(p.date, -3), de: 'X', objet: `Objet ${modele}`, texte: 'Texte', choix };
  c.lettres.push(l);
  return l as typeof l & { reponse?: number };
};

describe('la buvette prévoit ce qui se vendra', () => {
  it('des prix cassés et la friteuse font commander davantage', () => {
    const p = partie(9);
    lundiAvantDomicile(p);
    const b = assurerBuvette(p);
    const avant = previsionBuvette(p).besoin;
    expect(avant.snack).toBe(0);
    b.friteuse = true;
    b.prix.soft *= 0.6;
    const apres = previsionBuvette(p).besoin;
    expect(apres.snack).toBeGreaterThan(0);
    expect(apres.soft).toBeGreaterThan(avant.soft);
  });

  it('en bac à sable, l’enveloppe vide ne bloque pas la commande ; ailleurs elle fait une demande', () => {
    for (const bac of [true, false]) {
      const p = partie(9, bac);
      seulement(p, 'buvette', 'seul');
      reglerBudget(p, 'buvette', 0);
      lundiAvantDomicile(p);
      assurerBuvette(p).stock.pils = 0;
      responsablesJour(p);
      expect(assurerBuvette(p).stock.pils > 0).toBe(bac);
      expect(assurerResponsables(p).demandes.some((d) => d.action === 'reassort')).toBe(!bac);
    }
  });
});

describe('« il propose », sans réponse du président', () => {
  it('après une semaine, le gratuit et courant se fait, ce qui coûte attend', () => {
    const p = partie(9);
    seulement(p, 'communication', 'propose');
    reglerDelegation(p, 'buvette', 'propose');
    lundiAvantDomicile(p);
    assurerBuvette(p).hygiene = 40;
    responsablesJour(p);
    const r = assurerResponsables(p);
    expect(r.demandes.map((d) => d.action).filter((a) => a !== 'reassort' && a !== 'conflit').sort()).toEqual(['nettoyage', 'publier']);
    expect(journalPole(p, 'communication')).toHaveLength(0);
    semaineSuivante(p);
    responsablesJour(p);
    expect(journalPole(p, 'communication').length).toBeGreaterThan(0);
    expect(journalPole(p, 'buvette')).toHaveLength(0);
    const d = r.demandes.find((x) => x.action === 'nettoyage')!;
    expect(d.depuis).toBe(addDays(p.date, -7));
  });

  it('« je décide » : rien ne se fait, rien ne se demande', () => {
    const p = partie(9);
    seulement(p, 'buvette', 'moi');
    lundiAvantDomicile(p);
    responsablesJour(p); semaineSuivante(p); responsablesJour(p);
    expect(assurerResponsables(p).demandes.filter((d) => d.action !== 'conflit')).toHaveLength(0);
  });

  it('une demande validée sans argent en caisse reste ouverte', () => {
    const p = partie(9);
    seulement(p, 'buvette', 'propose');
    assurerBuvette(p).hygiene = 40;
    lundi(p);
    responsablesJour(p);
    const d = assurerResponsables(p).demandes.find((x) => x.action === 'nettoyage')!;
    assurerVie(p).caisse = 0;
    expect(validerDemande(p, d.id).ok).toBe(false);
    expect(assurerResponsables(p).demandes.some((x) => x.id === d.id)).toBe(true);
  });
});

describe('le secrétariat', () => {
  it('répond au courrier courant et laisse les lettres délicates, en le disant une seule fois', () => {
    const p = partie(9);
    seulement(p, 'secretariat', 'seul');
    lundi(p);
    assurerCourrier(p).lettres = [];
    const banale = lettre(p, 'radio'), delicate = lettre(p, 'corruptionInconnue');
    responsablesJour(p);
    expect(banale.reponse).toBeDefined();
    expect(delicate.reponse).toBeUndefined();
    const dites = () => journalPole(p, 'secretariat', 50).filter((l) => l.texte.includes('corruptionInconnue')).length;
    expect(dites()).toBe(1);
    semaineSuivante(p);
    responsablesJour(p);
    expect(dites()).toBe(1);
    expect(delicate.reponse).toBeUndefined();
  });

  it('dépose le dossier de licence en nationale, même au-delà de l’enveloppe', () => {
    const p = partie(2);
    seulement(p, 'secretariat', 'seul');
    assurerVie(p).caisse = 5_000_000;
    reglerBudget(p, 'secretariat', 100);
    p.date = `${p.pyramid.year + 1}-01-04`;
    lundi(p);
    expect(dossierDepose(p)).toBe(false);
    responsablesJour(p);
    expect(dossierDepose(p)).toBe(true);
  });
});

describe('sponsors et suivi', () => {
  it('démarche plusieurs emplacements à tour de rôle et dit quand il échoue', () => {
    const p = partie(6);
    seulement(p, 'sponsors', 'seul');
    const v = assurerVie(p);
    for (let i = 0; i < 40; i++) { lundi(p); responsablesJour(p); v.offre = null; p.date = addDays(p.date, 7); }
    expect(Object.keys(v.demarchages ?? {}).length).toBeGreaterThan(3);
    const j = journalPole(p, 'sponsors', 50);
    expect(j.some((l) => l.rate)).toBe(true);
  });

  it('refuser une rallonge : pas de nouvelle demande pendant quatre semaines', () => {
    const p = partie(9);
    seulement(p, 'buvette', 'seul');
    reglerBudget(p, 'buvette', 50);
    lundiAvantDomicile(p);
    const r = assurerResponsables(p);
    const rallonges = () => r.demandes.filter((d) => d.action === 'budget');
    assurerBuvette(p).stock.pils = 0;
    responsablesJour(p);
    expect(rallonges()).toHaveLength(1);
    refuserDemande(p, rallonges()[0]!.id);
    for (let i = 0; i < 3; i++) { semaineSuivante(p); assurerBuvette(p).stock.pils = 0; responsablesJour(p); expect(rallonges()).toHaveLength(0); }
  });

  it('chaque pôle ouvert sait dire où il en est, à tous les niveaux', () => {
    for (const n of [9, 6, 4, 2, 1]) {
      const p = partie(n);
      for (const pole of polesOuverts(p)) expect(situationPole(p, pole).length, `${n} ${pole}`).toBeGreaterThan(10);
    }
  });

  it('le rapport couvre toute l’avance, et une sauvegarde d’avant se lit', () => {
    const p = partie(9);
    for (const x of POLES_ORDRE) reglerDelegation(p, x, 'seul');
    const r = assurerResponsables(p);
    delete r.journal; delete r.laissees; delete r.ouverts; delete r.debutAvance;
    for (let i = 0; i < 12; i++) continuer(p);
    expect(r.rapport).not.toBeNull();
    // Deux lundis dans la même avance : les lignes s'additionnent.
    lundi(p);
    r.debutAvance = addDays(p.date, -1);
    r.semaine = [{ pole: 'buvette', texte: 'un' }]; responsablesJour(p);
    p.date = addDays(p.date, 7);
    r.semaine = [{ pole: 'buvette', texte: 'deux' }]; responsablesJour(p);
    const t = r.rapport!.lignes.map((l) => l.texte);
    expect(t).toContain('un'); expect(t).toContain('deux');
  });
});

describe('consignes, dépannage, formation, erreurs', () => {
  it('la consigne change ce que le responsable fait', () => {
    const p = partie(6);
    lundiAvantDomicile(p);
    // Tous les produits ensemble : la pils se compte en fûts entiers.
    const total = () => Object.values(previsionBuvette(p).besoin).reduce((a, x) => a + x, 0);
    const base = total();
    reglerConsigne(p, 'buvette', 'large');
    expect(total()).toBeGreaterThan(base);
    reglerConsigne(p, 'buvette', 'inconnue');
    expect(consigneDe(p, 'buvette')).toBe('large');
    seulement(p, 'sponsors', 'seul');
    reglerConsigne(p, 'sponsors', 'proches');
    p.date = `${p.pyramid.year}-09-01`; lundi(p);
    responsablesJour(p);
    expect(['panneau', 'buvette']).toContain(Object.keys(assurerVie(p).demarchages ?? {})[0]);
  });

  it('poste vacant : le comité assure l’urgent, puis se plaint ; pas si le président garde la main', () => {
    for (const d of ['propose', 'moi'] as Delegation[]) {
      const p = partie(9);
      const r = assurerResponsables(p);
      r.membres = r.membres.filter((m) => m.pole !== 'buvette');
      seulement(p, 'buvette', d);
      reglerBudget(p, 'buvette', 50_000);
      lundiAvantDomicile(p);
      assurerBuvette(p).stock.pils = 0;
      responsablesJour(p);
      expect(assurerBuvette(p).stock.pils > 0).toBe(d === 'propose');
      for (let i = 0; i < 8; i++) { p.date = addDays(p.date, 7); assurerBuvette(p).hygiene = 30; responsablesJour(p); }
      expect(journalPole(p, 'buvette', 50).some((l) => l.texte.includes('râler'))).toBe(d === 'propose');
    }
  });

  it('formation : payée, quatre semaines, une par saison ; l’expérience fait aussi progresser', () => {
    const p = partie(9);
    seulement(p, 'buvette', 'seul');
    const m = responsableDe(p, 'buvette')!;
    m.competence = 5;
    const caisse = assurerVie(p).caisse;
    expect(formerResponsable(p, m.id).ok).toBe(true);
    expect(assurerVie(p).caisse).toBe(caisse - coutFormation(p));
    expect(formerResponsable(p, m.id).ok).toBe(false);
    lundi(p);
    for (let i = 0; i < 5; i++) { p.date = addDays(p.date, 7); responsablesJour(p); }
    expect(m.competence).toBe(6);
    expect(formerResponsable(p, m.id).ok).toBe(false);
    m.xp = 200; p.date = addDays(p.date, 7); responsablesJour(p);
    expect(m.competence).toBe(7);
  });

  it('erreur grave : recadrer, couvrir ou réparer', () => {
    const pose = () => {
      const p = partie(6);
      const m = responsableDe(p, 'sponsors')!;
      assurerResponsables(p).incident = { id: 'i1', pole: 'sponsors', membre: m.id, date: p.date, texte: 'Erreur', reparation: 120 };
      return { p, m, avant: m.motivation };
    };
    const a = pose(); reagirIncident(a.p, 'recadrer');
    expect(a.m.motivation).toBeLessThan(a.avant); expect(a.m.attentif! > a.p.date).toBe(true); expect(incidentEnAttente(a.p)).toBeNull();
    const b = pose(); reagirIncident(b.p, 'couvrir');
    expect(b.m.motivation).toBeGreaterThan(b.avant);
    const c = pose(); const caisse = assurerVie(c.p).caisse; reagirIncident(c.p, 'reparer');
    expect(assurerVie(c.p).caisse).toBe(caisse - 120);
    expect(reagirIncident(c.p, 'reparer').ok).toBe(false);
  });

  it('directeur sportif : il signe seul sous la limite, il demande au-delà ou sans limite', () => {
    const essai = (plafond: { indemnite: number; salaire: number } | null) => {
      const p = partie(6, true);
      seulement(p, 'ds', 'seul');
      p.date = `${p.pyramid.year}-07-06`; lundi(p);
      reglerPlafond(p, plafond);
      const noyau = () => p.squads[p.clubId]!.length;
      p.squads[p.clubId] = p.squads[p.clubId]!.slice(0, 16);
      const n = noyau();
      let demandes = 0;
      for (let i = 0; i < 7; i++) { responsablesJour(p); demandes += assurerResponsables(p).demandes.filter((d) => d.action === 'signerJoueur').length; prospecter(p); p.date = addDays(p.date, 7); }
      return { signes: noyau() - n, demandes };
    };
    const libre = essai({ indemnite: 1_000_000, salaire: 1_000_000 }), sans = essai(null);
    expect(libre.signes).toBeGreaterThan(0); expect(libre.demandes).toBe(0);
    expect(sans.signes).toBe(0); expect(sans.demandes).toBeGreaterThan(0);
  });
});

describe('« il propose » laissé sans réponse', () => {
  it('il prend l’habitude de faire ce qui est gratuit, et redemande dès que vous répondez', () => {
    const p = partie(9);
    seulement(p, 'communication', 'propose');
    lundi(p);
    const r = assurerResponsables(p);
    responsablesJour(p);
    expect(r.demandes.some((d) => d.action === 'publier')).toBe(true);
    // Ensuite, une publication chaque semaine, sans nouvelle demande.
    for (let i = 0; i < 5; i++) {
      semaineSuivante(p);
      responsablesJour(p);
      expect(journalPole(p, 'communication').some((l) => l.date === p.date), `semaine ${i}`).toBe(true);
    }
    r.demandes.push({ id: 'dx', pole: 'communication', date: p.date, texte: 'X', cout: 0, action: 'publier', arg: 'coulisses' });
    refuserDemande(p, 'dx');
    semaineSuivante(p);
    responsablesJour(p);
    expect(journalPole(p, 'communication').some((l) => l.date === p.date)).toBe(false);
    expect(r.demandes.some((d) => d.action === 'publier')).toBe(true);
  });
});

describe('un poste jamais pourvu', () => {
  it('une vieille partie voit arriver trois noms, une seule fois', () => {
    const p = partie(9);
    const r = assurerResponsables(p);
    r.membres = r.membres.filter((m) => m.pole !== 'materiel');
    delete r.presentes;
    lundi(p);
    responsablesJour(p);
    expect(r.candidats.filter((c) => c.pole === 'materiel')).toHaveLength(3);
    r.candidats = [];
    semaineSuivante(p);
    responsablesJour(p);
    expect(r.candidats).toHaveLength(0);
  });
});

describe('le responsable sponsors', () => {
  it('soigne les partenaires en place quand le bassin est épuisé, au lieu d’essuyer des refus', () => {
    const p = partie(3);
    seulement(p, 'sponsors', 'seul');
    const v = assurerVie(p);
    v.sponsors = [{ id: 's1', nom: 'Garage Test', montant: 1000, saison: p.pyramid.year, emplacement: 'panneau', jusqua: p.pyramid.year + 1 }];
    v.demarches = { annee: p.pyramid.year, n: 30 };
    while (Number(p.date.slice(8)) > 7 || new Date(`${p.date}T12:00:00Z`).getUTCDay() !== 1) p.date = addDays(p.date, 1);
    responsablesJour(p);
    expect(v.sponsors[0]!.visibilite).toBe(1);
    expect(journalPole(p, 'sponsors').some((l) => l.rate)).toBe(false);
  });
});
