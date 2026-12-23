import { describe, expect, it } from 'vitest';
import {
  addDays, affairesOuvertes, appelerContact, arretVisite, assurerCarriere, assurerEntourage, assurerPresidence, assurerStade, assurerSupporters, assurerVie, choisirEnfance, choixAvecEnjeux, contacts, continuer, createPyramid, decisionsOuvertes,
  entourageJour, entourageMatch, finirVisite, habitant, maisonDe, nouvellePartie, offreEnfance, promessesEnCours, promessesFinSaison, promessesPossibles, promettreEnPublic, recevoir, rencontrer, repondreVisite, soireesLibres, takeoverCandidates, trancherDecision, visiteAFaire, voirAffaire,
  type Affaire, type Partie, type TypeAffaire,
} from '../src/index.ts';

const partie = (extra = {}, niv = 8): Partie => { const pyramid = createPyramid('ent'), s = Object.values(pyramid.series).find((x) => x.level === niv)!; return nouvellePartie({ seed: 'ent', presidentNom: 'Test', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, ...extra }); };
const poser = (p: Partie, type: TypeAffaire, x: Partial<Affaire> = {}) => { const e = assurerEntourage(p), id = e.nextId++; e.affaires.push({ id, type, date: p.date, jusqua: addDays(p.date, 7), ...x }); return `entourage:${id}`; };
const voisin = (p: Partie) => p.pyramid.series[p.seriesId]!.clubIds.find((c) => c !== p.clubId && !p.pyramid.clubs[c]!.reserveOf && !p.pyramid.clubs[c]!.u23)!;

describe('la visite du premier jour', () => {
  it('quatre arrêts, une décision à chacun, et le carnet dans le tiroir', () => {
    const p = partie(), lieux: string[] = []; expect(visiteAFaire(p)).toBe(true);
    for (let i = 0; i < 4; i++) { const a = arretVisite(p)!; lieux.push(a.lieu); expect(a.reponses).toHaveLength(3); expect(`${a.dit}${a.reponses.join('')}`).not.toMatch(/undefined|NaN|\{/); expect(repondreVisite(p, 1).length).toBeGreaterThan(10); }
    expect(lieux).toEqual(['pelouse', 'vestiaire', 'buvette', 'bureau']); expect(visiteAFaire(p)).toBe(false); expect(arretVisite(p)).toBeNull(); expect(contacts(p).map((c) => c.id)).toContain('village-ancien');
  });
  it('les réponses changent vraiment le club', () => {
    const p = partie(), t = assurerStade(p).installations.terrain.etat, caisse = assurerVie(p).caisse; repondreVisite(p, 0); expect(assurerStade(p).installations.terrain.etat).toBeGreaterThan(t); expect(assurerVie(p).caisse).toBeLessThan(caisse);
    repondreVisite(p, 0); const biere = assurerVie(p).prixBiere; repondreVisite(p, 0); expect(assurerVie(p).prixBiere).toBeCloseTo(biere + .2); const r = habitant(p, 'ancien').relation; repondreVisite(p, 2); expect(habitant(p, 'ancien').relation).toBeLessThan(r);
  });
  it('ne s’impose ni sans guide ni à une ancienne partie', () => { expect(visiteAFaire(partie({ guide: false }))).toBe(false); const p = partie(); delete p.visite; expect(visiteAFaire(p)).toBe(false); });
});

describe('le carnet d’adresses', () => {
  it('chaque service se rend, et chacun a son propre compte', () => {
    const p = partie(); finirVisite(p); assurerStade(p).installations.terrain.etat = 40;
    expect(appelerContact(p, 'village-echevin').ok).toBe(true); expect(assurerStade(p).installations.terrain.etat).toBe(62); expect(appelerContact(p, 'village-echevin').ok).toBe(false);
    const n = assurerVie(p).benevoles.length; expect(appelerContact(p, 'village-ancien').ok).toBe(true); expect(assurerVie(p).benevoles).toHaveLength(n + 1);
    p.date = addDays(p.date, 61); entourageJour(p); const a = affairesOuvertes(p).filter((x) => x.type === 'rendre'); expect(a.length).toBeGreaterThan(0);
    const cle = `entourage:${a[0]!.id}`, id = a[0]!.contact!; expect(decisionsOuvertes(p).some((d) => d.cle === cle)).toBe(true); expect(trancherDecision(p, cle, 0)!.texte).toContain('quittes'); expect(contacts(p).find((c) => c.id === id)!.statut).toBe('libre');
  });
  it('un refus ferme la ligne, et l’oubli aussi', () => {
    const p = partie(); finirVisite(p); appelerContact(p, 'village-doyen'); const lien = habitant(p, 'doyen').relation; trancherDecision(p, poser(p, 'rendre', { contact: 'village-doyen' }), 1);
    expect(habitant(p, 'doyen').relation).toBeLessThan(lien); expect(contacts(p).find((c) => c.id === 'village-doyen')!.statut).toBe('froid'); expect(appelerContact(p, 'village-doyen').ok).toBe(false);
    poser(p, 'rendre', { contact: 'village-cafetier' }); p.date = addDays(p.date, 8); entourageJour(p); expect(contacts(p).find((c) => c.id === 'village-cafetier')!.statut).toBe('froid');
  });
  it('la une du journal remplit le prochain match à domicile, une seule fois', () => {
    const p = partie(); rencontrer(p, 'village-journaliste'); expect(appelerContact(p, 'village-journaliste').ok).toBe(true);
    const j = () => ({ date: p.date, adversaire: 'x', decisions: [], faits: {}, affluence: 1, payants: 1, securite: 1 }), a = j(), b = j(); entourageMatch(p, a); entourageMatch(p, b); expect(a.affluence).toBeCloseTo(1.14); expect(b.affluence).toBe(1);
  });
});

describe('les promesses publiques', () => {
  it('se comptent, se tiennent ou se paient', () => {
    const p = partie(), l = promessesPossibles(p).map((x) => x.type); expect(l).toContain('podium'); expect(l).toContain('prix'); expect(promettreEnPublic(p, 'prix').ok).toBe(true); expect(promettreEnPublic(p, 'prix').ok).toBe(false); expect(promettreEnPublic(p, 'podium').ok).toBe(true);
    assurerVie(p).prixEntree += 1; p.date = addDays(p.date, 1); entourageJour(p); expect(p.entourage!.promesses.find((x) => x.type === 'prix')!.tenue).toBe(false);
    const a = affairesOuvertes(p).find((x) => x.type === 'promesse')!; expect(voirAffaire(p, a.id)!.titre).toContain('entrée'); const h = assurerSupporters(p).humeur; trancherDecision(p, `entourage:${a.id}`, 2); expect(assurerSupporters(p).humeur).toBeLessThan(h);
    const avant = assurerCarriere(p).reputation; promessesFinSaison(p, 2, 100); expect(p.entourage!.promesses.find((x) => x.type === 'podium')!.tenue).toBe(true); expect(assurerCarriere(p).reputation).toBeGreaterThan(avant); expect(promessesEnCours(p)).toHaveLength(0);
  });
  it('trois à la fois, pas plus', () => { const p = partie(); let n = 0; for (const x of promessesPossibles(p)) if (promettreEnPublic(p, x.type).ok) n++; expect(n).toBeLessThanOrEqual(3); expect(promettreEnPublic(p, 'podium').ok).toBe(false); });
});

describe('les affaires personnelles', () => {
  it('chaque affaire se lit et chaque réponse s’applique, en village comme en pro', () => {
    for (const niv of [8, 1]) for (const t of ['conseil', 'critique', 'porte', 'repas', 'merite', 'ceremonie', 'aide', 'retrouvailles', 'rendre'] as TypeAffaire[]) for (let i = 0; i < 4; i++) {
      const p = base(niv), c = voisin(p), cle = poser(p, t, { club: c, sujet: t === 'porte' ? 'main' : 'tribune', joueur: p.squads[p.clubId]![0]!, gagne: i < 3, contact: t === 'rendre' ? ['village-echevin', 'village-journaliste', 'village-ancien', `club:${c}`][i]! : 'village-ancien' });
      const d = decisionsOuvertes(p).find((x) => x.cle === cle)!; expect(d, `${t} ${niv}`).toBeTruthy(); expect(`${d.titre}${d.texte}${d.choix.join('')}`).not.toMatch(/undefined|NaN|null|\{/);
      if (!d.choix[i]) continue; const r = trancherDecision(p, cle, i)!; expect(r.texte.length, `${t} ${i}`).toBeGreaterThan(8); expect(r.texte).not.toMatch(/undefined|NaN|null|\{/); expect(affairesOuvertes(p)).toHaveLength(0);
    }
  });
  it('annonce l’enjeu sans rien changer à la partie', () => { const p = base(8), cle = poser(p, 'repas', { club: voisin(p) }), avant = JSON.stringify(p.entourage), c = choixAvecEnjeux(p, cle); expect(c).toHaveLength(4); expect(c[0]!.soiree).toBe(true); expect(c[3]!.soiree).toBe(false); expect(JSON.stringify(p.entourage)).toBe(avant); });
  it('une tablée détendue calme le match, une pique remplit le stade', () => {
    const effet = (i: number) => { const p = base(8), c = voisin(p); trancherDecision(p, poser(p, 'repas', { club: c }), i); const j = { date: p.date, adversaire: c, decisions: [], faits: {}, affluence: 1, payants: 1, securite: 1 }; entourageMatch(p, j); expect(contacts(p).some((x) => x.id === `club:${c}`)).toBe(true); return j; };
    expect(effet(0).securite).toBeLessThan(1); expect(effet(1).affluence).toBeGreaterThan(1);
  });
  it('le parler affaires mène à un vrai joueur', () => { const p = base(8), n = p.mercato?.candidats.length ?? 0; trancherDecision(p, poser(p, 'repas', { club: voisin(p) }), 2); expect(p.mercato!.candidats).toHaveLength(n + 1); expect(p.players[p.mercato!.candidats.at(-1)!.playerId]).toBeTruthy(); });
  function base(niv: number) { const p = partie({ enfance: undefined }, niv); choisirEnfance(p, voisin(p)); finirVisite(p); rencontrer(p, 'village-journaliste'); rencontrer(p, `club:${voisin(p)}`); assurerVie(p).caisse = 5e6; return p; }
});

describe('la maison et l’enfance', () => {
  it('la maison suit la carrière et ne redescend pas', () => { const p = partie(); expect(maisonDe(p).rang).toBe(0); assurerCarriere(p).reputation = 60; expect(maisonDe(p).rang).toBe(2); p.president.maison = 2; assurerCarriere(p).reputation = 20; expect(maisonDe(p).rang).toBe(2); });
  it('recevoir prend une soirée, rapproche, et reste possible pour quelqu’un d’autre', () => {
    const p = partie(); finirVisite(p); assurerPresidence(p).soirees = 3; const n = soireesLibres(p).libres, r = habitant(p, 'cafetier').relation; expect(recevoir(p, 'village-cafetier').ok).toBe(true); expect(soireesLibres(p).libres).toBe(n - 1); expect(habitant(p, 'cafetier').relation).toBeGreaterThan(r);
    expect(recevoir(p, 'village-cafetier').ok).toBe(false); expect(recevoir(p, 'village-doyen').ok).toBe(true);
  });
  it('le club de l’enfance se choisit une fois et peut proposer sa présidence', () => {
    const p = partie(), c = voisin(p); expect(choisirEnfance(p, c).ok).toBe(true); expect(choisirEnfance(p, p.clubId).ok).toBe(false); p.president.enfance!.lien = 95; assurerCarriere(p).reputation = 60;
    let vu = false; for (let i = 0; i < 12 && !vu; i++) { p.date = addDays(p.date, 1); offreEnfance(p); vu = p.carriere!.offres.some((o) => o.clubId === c); } expect(vu).toBe(true);
  });
  it('trois saisons sans rien répondre : rien ne casse, rien ne s’entasse', () => {
    const p = partie({ enfance: undefined }), vus = new Set<string>(); choisirEnfance(p, voisin(p)); let max = 0;
    for (let i = 0; i < 700 && p.historique.length < 3; i++) { for (const a of affairesOuvertes(p)) vus.add(a.type); max = Math.max(max, affairesOuvertes(p).length); continuer(p); if (p.comite?.fin) break; }
    if (process.env.VOIR) console.log([...vus].join(' '), max, p.historique.length, p.date); expect(max).toBeLessThanOrEqual(4); expect(vus.size).toBeGreaterThan(1);
  }, 120000);
});
