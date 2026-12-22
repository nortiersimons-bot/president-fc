import { describe, expect, it } from 'vitest';
import {
  agendaSemaine, articlesARecommander, assurerActionnaire, assurerBusiness, assurerComite, assurerDettes, assurerSupporters, assurerVie, businessJour, choisirOffre,
  comiteJour, commanderArticle, comptesEnOrdre, continuer, createPyramid, demarcherSponsor, dettesJour, ECHELLE, emplacementsLibres, emprunterPourInvestir, jourDeReunion, licenceJour, montantsPret, mouvement,
  negocierObjectif, nomObjectif, nouvellePartie, offresSponsors, partSaison, prochaineSanction, recetteBusiness, refusPret, reglerBusiness,
  assurerResponsables, perteEnCours, chercherResponsable, nommer, reglerDelegation, responsableDe, reparerObjectifMontee, repondreMiSaison, repondreSponsor, resultatSaison, sponsorsJour, supportersJour, takeoverCandidates, totalBilan, vieFinSaison, vieNouvelleSaison,
  type BilanSaison, type Emplacement, type OffreSponsor, type Partie,
} from '../src/index.ts';

function partie(level: number, bacASable = false): Partie {
  const pyramid = createPyramid('argent');
  const s = Object.values(pyramid.series).find((x) => x.level === level)!;
  const clubId = takeoverCandidates(pyramid, s.id)[0]!.id;
  return nouvellePartie({ seed: 'argent', presidentNom: 'T', titre: 'Présidente', clubId, mode: 'president', bacASable, pyramid, guide: false });
}
const offre = (p: Partie, nom: string, emplacement: Emplacement, montant = 1_200): OffreSponsor => ({ nom, montant, emplacement, plafond: montant, tours: 0, expire: `${p.pyramid.year + 1}-06-30` });

describe('Sponsors', () => {
  it('un contrat paie les mois qui restent, et commence en juillet dès avril', () => {
    expect(partSaison('2026-07-10')).toBe(1);
    expect(partSaison('2027-01-20')).toBe(0.5);
    expect(partSaison('2027-04-01')).toBe(0);
    const p = partie(7), v = assurerVie(p);
    p.date = '2027-01-20';
    v.offre = offre(p, 'A', 'short');
    const avant = v.bilan.sponsors ?? 0;
    repondreSponsor(p, true);
    expect((v.bilan.sponsors ?? 0) - avant).toBe(600);
    p.date = '2027-04-10';
    v.offre = offre(p, 'B', 'dos');
    repondreSponsor(p, true);
    expect((v.bilan.sponsors ?? 0) - avant).toBe(600);
    p.pyramid.year++; p.date = '2027-07-01';
    vieNouvelleSaison(p, false);
    expect(v.sponsors.find((s) => s.nom === 'B')).toMatchObject({ montant: 1_200, verse: 1_200 });
  });

  it('plusieurs offres attendent ensemble sans se remplacer', () => {
    const p = partie(5), v = assurerVie(p);
    v.sponsors = [];
    for (let i = 0; i < 40 && offresSponsors(p).length < 2; i++) { v.demarchages = {}; for (const e of emplacementsLibres(p)) demarcherSponsor(p, e); }
    const noms = offresSponsors(p).map((o) => o.nom);
    expect(noms.length).toBeGreaterThanOrEqual(2);
    expect(new Set(noms).size).toBe(noms.length);
    choisirOffre(p, noms[1]!);
    expect(v.offre!.nom).toBe(noms[1]);
    repondreSponsor(p, true);
    expect(offresSponsors(p).map((o) => o.nom).sort()).toEqual(noms.filter((n) => n !== noms[1]).sort());
  });

  it('en mai, un gros sponsor en fin de contrat renégocie ; un panneau non', () => {
    const p = partie(6), v = assurerVie(p), an = p.pyramid.year;
    v.derniers.sponsor = `${an + 1}-03-01`;
    if (p.supporters) p.supporters.humeur = 100;
    v.sponsors = (['poitrine', 'dos', 'short', 'buvette', 'panneau'] as Emplacement[]).map((e, i) => ({ id: `t${i}`, nom: `S${i}`, montant: 1_000, saison: an, emplacement: e, jusqua: an, visibilite: 5 }));
    p.date = `${an + 1}-05-02`;
    sponsorsJour(p);
    const n = offresSponsors(p).length, partis = v.sponsors.filter((s) => s.part).length;
    expect(n + partis).toBe(4);
    expect(n).toBeGreaterThan(0);
    const nom = v.offre!.nom, propose = v.offre!.montant;
    repondreSponsor(p, true, 2);
    expect(v.sponsors.find((s) => s.nom === nom)).toMatchObject({ jusqua: an + 2, montant: 1_000 });
    // Les autres, sans réponse, se prolongent un an avec une baisse.
    p.date = `${an + 1}-06-01`;
    sponsorsJour(p);
    expect(offresSponsors(p)).toHaveLength(0);
    p.pyramid.year++; p.date = `${an + 1}-07-01`;
    vieNouvelleSaison(p, false);
    expect(v.sponsors.find((s) => s.nom === nom)!.montant).toBe(Math.round((propose * 0.95) / 10) * 10);
    for (const s of v.sponsors.filter((x) => x.nom !== nom && x.nom.startsWith('S') && x.emplacement !== 'panneau')) expect(s.montant).toBe(850);
  });

  it('refuser un renouvellement libère l’emplacement pour la saison suivante', () => {
    const p = partie(6), v = assurerVie(p), an = p.pyramid.year;
    v.sponsors = [{ id: 't', nom: 'S', montant: 1_000, saison: an, emplacement: 'poitrine', jusqua: an }];
    p.date = `${an + 1}-05-05`;
    v.offre = { ...offre(p, 'S', 'poitrine'), renouvelle: 't' };
    expect(emplacementsLibres(p)).not.toContain('poitrine');
    repondreSponsor(p, false);
    expect(emplacementsLibres(p)).toContain('poitrine');
    p.pyramid.year++; p.date = `${an + 1}-07-01`;
    vieNouvelleSaison(p, false);
    expect(v.sponsors.some((s) => s.id === 't')).toBe(false);
  });
});

describe('Prêts', () => {
  it('un prêt n’est pas un bénéfice, et seuls ses intérêts coûtent', () => {
    const p = partie(5), v = assurerVie(p);
    const avant = resultatSaison(v), caisse = v.caisse, m = montantsPret(p)[0]!;
    expect(emprunterPourInvestir(p, m, 5).ok).toBe(true);
    expect(v.caisse).toBe(caisse + m);
    expect(resultatSaison(v)).toBe(avant);
    const total = assurerDettes(p).emprunt!.reste;
    const fixes = v.bilan['frais fixes'] ?? 0, prets = v.bilan.emprunts!;
    let mois = 0;
    for (; p.dettes!.emprunt && mois < 80; mois++) { p.date = `${2026 + Math.floor((mois + 7) / 12)}-${String(((mois + 7) % 12) + 1).padStart(2, '0')}-01`; mouvement(p, 'comité', 1_000); dettesJour(p); }
    expect(mois).toBe(60);
    expect(prets - v.bilan.emprunts!).toBeGreaterThan(m * 0.99);
    expect(prets - v.bilan.emprunts!).toBeLessThan(m * 1.01);
    expect(fixes - (v.bilan['frais fixes'] ?? 0)).toBeCloseTo(total - m, -2);
  });

  it('la banque refuse un club dans le rouge, un montant trop lourd et le bac à sable', () => {
    const p = partie(8);
    expect(refusPret(p, 1e6, 1)).toContain('Trop lourd');
    mouvement(p, 'travaux', -assurerVie(p).caisse - 100);
    expect(refusPret(p, montantsPret(p)[0]!, 5)).toContain('rouge');
    expect(emprunterPourInvestir(partie(8, true), montantsPret(p)[0]!, 5).ok).toBe(false);
  });

  it('n’annonce que les sanctions qui peuvent tomber', () => {
    const p = partie(8);
    mouvement(p, 'travaux', -assurerVie(p).caisse - 50);
    assurerDettes(p).depuis = '2026-07-01';
    p.dettes!.etape = 1;
    p.date = '2026-12-01';
    expect(prochaineSanction(p)).toBeNull();
    mouvement(p, 'travaux', -ECHELLE[8]!.caisse * 0.5);
    expect(prochaineSanction(p)!.texte).toContain('recruter');
  });
});

describe('Comité', () => {
  it('rester dans la division, c’est le maintien ; en P4, il faut éviter les deux dernières places', () => {
    const p = partie(6), v = assurerVie(p);
    v.comite.objectif = 'maintien';
    expect(vieFinSaison(p, 16, 16, 'maintien')).toBe(true);
    expect(vieFinSaison(p, 16, 16, 'descente')).toBe(false);
    const q = partie(9);
    assurerVie(q).comite.objectif = 'maintien';
    expect(vieFinSaison(q, 16, 16, 'maintien')).toBe(false);
    expect(nomObjectif(q, 'maintien')).toContain('deux dernières');
  });

  it('répare les bilans où le club s’était maintenu', () => {
    const p = partie(6);
    p.bilansSaison = [{ annee: 2020, sportif: { issue: 'maintien', objectif: 'maintien', niveau: 6, objectifAtteint: false }, humain: { confiance: [50, 30] }, recompenses: [] } as unknown as BilanSaison];
    reparerObjectifMontee(p);
    expect(p.bilansSaison[0]!.sportif.objectifAtteint).toBe(true);
  });

  it('juge en juin le bénéfice promis contre un objectif plus modeste', () => {
    for (const benefice of [-1_000_000, 1_000_000]) {
      const p = partie(6), c = assurerComite(p);
      c.negociation = { propose: 'haut de tableau', enveloppe: 1_000, economie: 900 };
      expect(negocierObjectif(p, 'prudent').ok).toBe(true);
      mouvement(p, 'comité', benefice);
      p.date = `${p.pyramid.year + 1}-06-12`;
      comiteJour(p);
      expect(c.assemblee!.lignes.join(' ')).toContain(benefice > 0 ? 'est au rendez-vous' : 'n’y est pas');
    }
  });

  it('fait le point en janvier quand le classement ne suit pas', () => {
    const p = partie(6), v = assurerVie(p), c = assurerComite(p);
    while (p.date < `${p.pyramid.year + 1}-01-07`) continuer(p);
    delete c.miSaison;
    c.miSaison = { date: p.date, position: 12, taille: 16, objectif: 'montée' };
    v.comite.objectif = 'montée';
    const conf = v.comite.confiance;
    expect(repondreMiSaison(p, 'baisser').ok).toBe(true);
    expect(v.comite.objectif).toBe('haut de tableau');
    expect(v.comite.confiance).toBeLessThanOrEqual(conf);
    c.promesse = { annee: p.pyramid.year - 1, position: 12 };
    v.comite.confiance = 50;
    vieFinSaison(p, 14, 16, 'maintien');
    expect(p.nouvelles.at(-1)!.texte).toContain('se sent trompé');
  });

  it('l’agenda n’annonce que les vraies réunions', () => {
    const p = partie(8);
    p.date = '2026-10-05';
    expect(jourDeReunion(p.date)).toBe(false);
    expect(agendaSemaine(p)[0]!.evenements).not.toContain('Réunion du comité');
    p.date = '2026-09-07';
    expect(agendaSemaine(p)[0]!.evenements).toContain('Réunion du comité');
  });
});

describe('Licence', () => {
  it('contrôle les comptes le 24 avril, avec un recours le 22 mai', () => {
    const p = partie(6), v = assurerVie(p);
    mouvement(p, 'travaux', -v.caisse - 500);
    p.date = `${p.pyramid.year + 1}-04-24`;
    licenceJour(p);
    mouvement(p, 'comité', 5_000);
    expect(comptesEnOrdre(p)).toBe(false);
    p.date = `${p.pyramid.year + 1}-05-22`;
    licenceJour(p);
    expect(comptesEnOrdre(p)).toBe(true);
    // Le verdict est acquis : une dépense de juin ne le change plus.
    mouvement(p, 'travaux', -v.caisse - 500);
    expect(comptesEnOrdre(p)).toBe(true);
  });
});

describe('Haut de la pyramide', () => {
  it('un prix changé en hiver ne touche pas les contrats de la saison', () => {
    const p = partie(1), b = assurerBusiness(p)!;
    const recette = recetteBusiness(p);
    p.date = '2027-01-15';
    reglerBusiness(p, b.prixSiege * 1.5, b.prixLoge);
    expect(recetteBusiness(p)).toBe(recette);
    p.date = '2027-07-10'; p.pyramid.year++;
    businessJour(p);
    expect(b.vendu!.siege).toBe(b.prixSiege);
  });

  it('un repreneur finit par arriver, paie les dettes et repart avec le président', () => {
    const p = partie(2), a = assurerActionnaire(p)!, v = assurerVie(p), ancien = a.nom;
    a.enVente = true; a.patience = 0;
    mouvement(p, 'travaux', -v.caisse - 200_000);
    businessJour(p);
    p.date = a.repreneur!;
    businessJour(p);
    expect(p.actionnaire!.nom).not.toBe(ancien);
    expect(p.actionnaire!.enVente).toBeUndefined();
    expect(v.caisse).toBeGreaterThan(0);
  });
});

describe('Boutique', () => {
  it('le club de supporters recommande ce qui se vend, pas le reste', () => {
    const p = partie(6), s = assurerSupporters(p);
    for (const a of Object.keys(s.boutique.stock) as (keyof typeof s.boutique.stock)[]) s.boutique.stock[a] = 0;
    p.date = '2026-10-05';
    supportersJour(p);
    expect(s.boutique.stock.echarpe).toBe(0);
    s.clubSupporters = { nom: 'Les Fidèles', responsable: 'X', membres: 30, depuis: p.date };
    expect(articlesARecommander(p)).toContain('echarpe');
    supportersJour(p);
    expect(s.boutique.stock.echarpe).toBeGreaterThan(0);
    expect(articlesARecommander(p)).not.toContain('echarpe');
    expect(commanderArticle(p, 'echarpe').ok).toBe(true);
  });
});

describe('Boutique tenue par un responsable', () => {
  it.each([1, 2, 3])('au niveau %i, il recommande et l’enveloppe suit', (niv) => {
    const p = partie(niv);
    reglerDelegation(p, 'supporters', 'seul');
    if (!responsableDe(p, 'supporters')) { chercherResponsable(p, 'supporters'); nommer(p, assurerResponsables(p).candidats.find((x) => x.pole === 'supporters')!.id); }
    expect(responsableDe(p, 'supporters')).toBeTruthy();
    const s = assurerSupporters(p);
    for (const a of Object.keys(s.boutique.stock) as (keyof typeof s.boutique.stock)[]) s.boutique.stock[a] = 0;
    let commande = false;
    for (let i = 0; i < 25; i++) { continuer(p); commande ||= s.boutique.stock.echarpe > 0; }
    expect(commande).toBe(true);
  });
});

describe('Budget convenu avec l’actionnaire (Challenger Pro League)', () => {
  const nouvelleSaison = (p: Partie) => { p.pyramid.year++; p.date = `${p.pyramid.year}-07-02`; vieNouvelleSaison(p, false); businessJour(p); };

  it('verse une fois par saison, et seulement en D1B', () => {
    const p = partie(2), a = assurerActionnaire(p)!;
    p.date = '2026-07-02';
    const caisse = assurerVie(p).caisse;
    businessJour(p); businessJour(p);
    expect(a.budget!.montant).toBeGreaterThan(0);
    expect(assurerVie(p).caisse - caisse).toBe(a.budget!.montant);
    const q = partie(1); q.date = '2026-07-02'; assurerActionnaire(q); businessJour(q);
    expect(q.actionnaire!.budget).toBeUndefined();
    const s = partie(2, true); s.date = '2026-07-02'; assurerActionnaire(s); businessJour(s);
    expect(s.actionnaire!.budget).toBeUndefined();
  });

  it('gagne en patience si le budget est tenu, en perd si les pertes le dépassent', () => {
    for (const depasse of [false, true]) {
      const p = partie(2), a = assurerActionnaire(p)!;
      p.date = '2026-07-02';
      businessJour(p);
      const m = a.budget!.montant, avant = a.patience;
      mouvement(p, 'salaires', -resultatSaison(assurerVie(p)) - m * (depasse ? 1 : 0));
      if (depasse) mouvement(p, 'salaires', -m);
      expect(perteEnCours(p)).toBeCloseTo(m * (depasse ? 3 : 1), -2);
      nouvelleSaison(p);
      expect(a.patience > avant).toBe(!depasse);
    }
  });

  it('les travaux ne comptent pas dans les pertes', () => {
    const p = partie(2); assurerActionnaire(p);
    const avant = perteEnCours(p);
    mouvement(p, 'travaux', -200_000);
    expect(perteEnCours(p)).toBeCloseTo(avant, -1);
  });
});

it('la caisse bouge toujours comme les comptes', () => {
  const p = partie(4), v = assurerVie(p), depart = v.caisse - totalBilan(v);
  for (let i = 0; i < 30; i++) continuer(p);
  expect(Math.abs(v.caisse - totalBilan(v) - depart)).toBeLessThan(1);
});
