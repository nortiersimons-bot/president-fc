import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';

const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; return E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'president', bacASable: false, pyramid }); };
const jusqua = (p: E.Partie, f: () => unknown, n = 400) => { for (let i = 0; i < n && !f(); i++) E.continuer(p, 1); return !!f(); };
const copie = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
const dames = (p: E.Partie) => { p.sections = { liste: [{ type: 'dames', creee: E.addDays(p.date, -100), joueurs: 16, division: 0, ambiance: 65, resultats: [] }] }; E.assurerVie(p).caisse = 8000; };

describe('ce que l’on confie au président', () => {
  it('une joueuse enceinte : sa place gardée fait revenir du monde, l’inverse vide le vestiaire', () => {
    const p = partie('maman', 6); dames(p); expect(jusqua(p, () => { E.section(p, 'dames')!.joueurs = 16; return E.annonceMaman(p); }, 330)).toBe(true); const a = copie(p), b = copie(p);
    expect(E.repondreMaman(b, null).ok).toBe(true); expect(E.section(b, 'dames')!.joueurs).toBe(14); expect(E.repondreMaman(a, 'petits').ok).toBe(true); expect(E.annonceMaman(a)).toBeNull();
    expect(E.retourMaman(a)).toBeNull(); a.date = E.addDays(a.confidences!.maman!.retour, 1); const x = E.retourMaman(a); if (x) { const n = E.section(a, 'dames')!.joueurs; expect(E.finirRetour(a, 1).texte).toMatch(/deux semaines/); expect(E.section(a, 'dames')!.joueurs).toBe(n + 1); expect(E.retourMaman(a)).toBeNull(); expect(a.confidences!.exemple).toBe(a.date); }
  }, 60_000);
  it('un joueur qui parie : le dire coûte quatre matchs, se taire peut en coûter neuf', () => {
    const p = partie('pari', 6); jusqua(p, () => p.matchs.length > 4 && E.prochainRendezVous(p)!.date > E.addDays(p.date, 2)); const id = p.squads[p.clubId]!.find((x) => !p.players[x]!.suspensionMatches)!; p.confidences = { parieur: { id, expire: E.addDays(p.date, 5), etat: 'rumeur' } }; expect(E.bancDuSoir(p)).toHaveLength(6); expect(E.bancDuSoir(p)).toContain(id);
    const a = copie(p); expect(E.trancherParieur(a, 'federation').ok).toBe(true); expect(a.players[id]!.suspensionMatches).toBe(4); expect(a.confidences!.temoin).toBeTruthy(); expect(E.parieurEnVue(a)).toBeNull();
    const b = copie(p); E.trancherParieur(b, 'silence'); b.confidences!.silence!.tombe = true; b.confidences!.silence!.date = E.addDays(b.date, 1); E.continuer(b, 1); expect(b.players[id]!.suspensionMatches).toBeGreaterThanOrEqual(8); expect(b.confidences!.silence).toBeUndefined();
  }, 60_000);
  it('le groupe : il dit ce qui arrive vraiment, et se ferme à qui écrit trop', () => {
    const p = partie('groupe', 6); expect(jusqua(p, () => { E.assurerVestiaire(p).ambiance = 75; return E.invitationGroupe(p); })).toBe(true); expect(E.messagesGroupe(p)).toEqual([]); expect(E.repondreGroupe(p, true).ok).toBe(true);
    const [x, y] = p.squads[p.clubId]!; p.players[x!]!.injuryDays = 40; p.players[y!]!.morale = 5; const l = E.messagesGroupe(p); expect(l).toContainEqual({ type: 'blesse', id: x }); expect(l).toContainEqual({ type: 'triste', id: y });
    E.repondreMessage(p, { type: 'blesse', id: x! }, 'agir'); expect(p.players[x!]!.injuryDays).toBeLessThan(40); E.repondreMessage(p, { type: 'triste', id: y! }, 'agir'); expect(p.players[y!]!.morale).toBeGreaterThan(10);
    for (let i = 0; i < 3; i++) E.repondreMessage(p, { type: 'sortie', id: x! }, 'agir'); expect(E.fermerGroupe(p).dehors).toBe(true); expect(E.messagesGroupe(p)).toEqual([]); E.confidencesJour(p); p.date = E.addDays(p.date, 62); E.confidencesJour(p); expect(p.confidences!.groupe!.dehors).toBeUndefined();
  }, 60_000);
});
