import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!; const p = E.nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'president', pyramid, bacASable: false } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < 6; i++) E.continuer(p, 1); E.assurerVie(p).caisse = 60_000; return p; };
describe('la vie du staff', () => {
  it('un entraîneur interrogé signe sur une promesse, qu’il tient mieux quand elle lui ressemble', () => {
    const p = partie('st1', 8); E.chercherStaff(p, 'entraineur'); const [a] = E.candidatsCoach(p); expect(E.demanderAuCoach(p, a!.id, 'jeunes')).toMatch(/«/);
    E.demanderAuCoach(p, a!.id, 'argent'); E.demanderAuCoach(p, a!.id, 'jeudi'); expect(E.demanderAuCoach(p, a!.id, 'defaite')).toBeNull(); expect(E.demanderAuCoach(p, a!.id, 'jeunes')).not.toBeNull();
    const t = E.traitCoach(p, a!.id); expect(E.engagerSurPromesse(p, a!.id, t).ok).toBe(true); expect(p.vieStaff!.promesse).toMatchObject({ coach: a!.id, trait: t, tenue: 1 }); expect(E.membre(p, 'entraineur')!.id).toBe(a!.id);
  });
  it('la phrase du mur se choisit une fois par saison et oriente entraîneur et recrues', () => {
    const p = partie('st2', 8), avant = E.membre(p, 'entraineur')!.style; expect(E.choisirStyle(p, 'offensif').ok).toBe(true); expect(E.choisirStyle(p, 'solide').ok).toBe(false); for (let i = 0; i < 120; i++) E.continuer(p, 1); const c = E.membre(p, 'entraineur')!; if (avant < 0.3) expect(c.style).toBeGreaterThan(avant);
    const q = partie('st2', 8); E.choisirStyle(q, 'jeunes'); const av = new Set(E.assurerMercato(q).candidats.map((x) => x.playerId)); E.prospecter(q, 'CM'); E.prospecter(q); expect(E.assurerMercato(q).candidats.some((x) => !av.has(x.playerId) && E.ageDe(q.players[x.playerId]!, q.date) <= 22)).toBe(true);
  });
  it('le lundi, celui dont on fait la priorité ne se trompe plus de la semaine', () => {
    const p = partie('st3', 8); for (let i = 0; i < 60 && !E.lundiPossible(p); i++) E.continuer(p, 1); expect(E.lundiPossible(p)).toBe(true); const l = E.autourDeLaTable(p), r = l.find((x) => x.pole !== 'coach')!; expect(l.length).toBeLessThanOrEqual(5);
    expect(E.tenirLundi(p, r.id, l.map((x) => x.id)).ok).toBe(true); expect(E.assurerResponsables(p).membres.find((m) => m.id === r.id)!.attentif).toBe(E.addDays(p.date, 7)); expect(E.lundiPossible(p)).toBe(false);
  });
  it('un désaccord finit par arriver, se tranche, et se règle tout seul si personne ne tranche', () => {
    const p = partie('st4', 8); let vu = 0; for (let i = 0; i < 300 && !vu; i++) { E.continuer(p, 1); if (E.desaccordEnCours(p)) vu++; } expect(vu).toBe(1); const t = E.lireDesaccord(p)!; expect(t.idCoach).not.toBe(t.idAutre); expect(E.trancherDesaccord(p, 'milieu').ok).toBe(true); expect(E.desaccordEnCours(p)).toBeNull();
  });
  it('un stagiaire vient, travaille, et peut rester', () => {
    const p = partie('st5', 8); for (let i = 0; i < 250 && !E.stagiaireAccueil(p); i++) E.continuer(p, 1); const s = E.stagiaireAccueil(p)!; expect(s).toBeTruthy(); expect(E.accueillirStagiaire(p, s.gout).ok).toBe(true); for (let i = 0; i < 130 && !E.stagiaireFin(p); i++) E.continuer(p, 1); expect(E.finirStage(p, true).ok).toBe(true); expect(E.gensDeStage(p)[0]!.reste).toBe(E.prixReste(p));
  });
  it('l’appareil et le cours changent la suite d’un malaise', () => {
    const p = partie('st6', 8); expect(E.coursPossible(p)).toBe(false); expect(E.acheterAppareil(p).ok).toBe(true); for (let i = 0; i < 9 && !E.coursPossible(p); i++) E.continuer(p, 1); expect(E.suivreCours(p, 1).ok).toBe(true); expect(E.coeurClub(p)!.formes).toBe(E.VOLONTAIRES); E.coeurClub(p)!.malaise = p.date; expect(E.secourir(p, 0.2).texte).toMatch(/ouvre les yeux/); expect(E.malaiseEnCours(p)).toBe(false);
    const q = partie('st6', 8); E.assurerVieStaff(q).coeur = { formes: 0, sauves: 0, malaise: q.date }; expect(E.secourir(q, 1).texte).toMatch(/respire/);
  });
});
