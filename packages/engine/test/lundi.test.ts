import { describe, expect, it } from 'vitest';
import * as E from '../src/index.ts';
import type { Partie } from '../src/index.ts';

const copie = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
function partie(seed: string, n: number, jours = 75): Partie {
  const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!;
  const p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, pyramid } as Parameters<typeof E.nouvellePartie>[0]); for (let i = 0; i < jours; i++) E.continuer(p, 1); E.assurerVie(p).caisse += 20_000; return p;
}
const ancien = (p: Partie, etat: E.EtatAncien): E.AncienSuivi => { const id = p.squads[p.clubId]![3]!, j = p.players[id]!, a: E.AncienSuivi = { id: 'j-parti', nom: `${j.firstName} ${j.lastName}`, poste: 'ST', naissance: j.birthDate, force: 8, club: 'Ailleurs', niveau: 7, depuis: E.addDays(p.date, -300), matchs: 5, buts: 1, etat, faits: [], joueur: { ...copie(j), id: 'j-parti' } }; E.lundiDe(p).anciens = [a]; return a; };
const chezNous = (p: Partie, ok: () => boolean): void => { for (let i = 0; i < 200; i++) { const n = E.prochainRendezVous(p); if (n?.date === p.date && !n.coupe && ok()) return; E.continuer(p, 1); } };

describe('le journal du lundi', () => {
  it('l’équipe type a onze noms, et les buteurs ont le compte des matchs', () => {
    const p = partie('type', 8), l = E.equipeType(p); expect(l).toHaveLength(11); expect(l.filter((x) => x.ligne === 'gardien')).toHaveLength(1); expect(new Set(l.map((x) => x.club)).size).toBeGreaterThan(3); expect(E.buteursSerie(p)[0]!.buts).toBeGreaterThan(0);
    const nous = p.matchs.filter((m) => p.pyramid.series[m.seriesId]).reduce((n, m) => n + (m.homeId === p.clubId ? m.result.homeGoals : m.result.awayGoals), 0), comptes = Object.values(p.lundi!.buteurs.l).filter((x) => x.club === p.clubId).reduce((n, x) => n + x.n, 0); expect(comptes).toBeLessThanOrEqual(nous); expect(comptes).toBeGreaterThan(nous * .6);
  });
  it('un des nôtres dans l’équipe type : l’affiche fait un fier et des jaloux, une fois', () => {
    const p = partie('elu', 8), id = p.squads[p.clubId]![0]!, j = p.players[id]!; p.lundi!.journee!.notes[0] = { id, nom: 'x', club: p.clubId, ligne: 'gardien', note: 8, buts: 0 }; j.morale = 50; const autre = p.players[p.squads[p.clubId]![1]!]!, a = autre.morale; expect(E.annoncerElu(p, id, 'affiche').ok).toBe(true); expect(j.morale).toBe(62); expect(autre.morale).toBeLessThan(a); expect(E.annoncerElu(p, id, 'mot').ok).toBe(false); expect(E.annonceFaite(p, id)).toBe('affiche');
    const x = E.equipeType(p).find((e) => e.club !== p.clubId && !p.pyramid.clubs[e.club]!.reserveOf)!; expect(E.reperer(p, x.id).ok).toBe(true); expect(E.suiviDe(p, x.id)).not.toBeNull(); expect(E.assurerMercato(p).candidats.some((c) => c.playerId === x.id)).toBe(true);
  });
  it('la photo promise paraît le lundi d’après, et compte', () => {
    const p = partie('photo', 8); expect(E.promettrePhoto(p, 'public').ok).toBe(true); expect(E.promettrePhoto(p, 'jeunes').ok).toBe(false); expect(E.photoUne(p)).toBeNull(); const q = copie(p); delete q.lundi!.photo; for (const x of [p, q]) do E.continuer(x, 1); while (E.weekday(x.date) !== 1); expect(E.photoUne(p)).toBe('public'); expect(E.assurerSupporters(p).humeur).toBeGreaterThan(E.assurerSupporters(q).humeur);
    E.promettrePhoto(p, 'jeunes'); expect(E.photoUne(p)).toBe('public');
  });
  it('un ancien vient, un ancien revient', () => {
    const p = partie('ancien', 8), a = ancien(p, 'joue'); p.lundi!.visite = { id: a.id, date: p.date }; expect(E.ancienPresent(p)).toBe(a); const h = E.assurerSupporters(p).humeur; expect(E.recevoirAncien(p, 'envoi').ok).toBe(true); expect(E.assurerSupporters(p).humeur).toBeGreaterThan(h); expect(E.ancienPresent(p)).toBeNull();
    a.etat = 'libre'; expect(E.casierDemande(p)).toBe(a); expect(E.repondreCasier(p, a.id, 'casier').ok).toBe(true); expect(E.assurerMercato(p).candidats.some((c) => c.playerId === 'j-parti')).toBe(true); expect(E.casierDemande(p)).toBeNull();
    const b = ancien(p, 'libre'); expect(E.repondreCasier(p, b.id, 'jeunes').ok).toBe(true); expect(b.etat).toBe('fini');
  });
  it('un joueur parti est suivi semaine après semaine', () => {
    const p = partie('parti', 8, 150), id = p.squads[p.clubId]!.find((x) => (p.memoire?.joueurs[x]?.matchs ?? 0) >= 8 && E.ageAt(p.players[x]!.birthDate, p.date) < 30)!; p.squads[p.clubId] = p.squads[p.clubId]!.filter((x) => x !== id); p.players[id]!.clubId = null; for (let i = 0; i < 60; i++) E.continuer(p, 1); const a = p.lundi!.anciens.find((x) => x.id === id)!; expect(a.club).toBeTruthy(); expect(a.matchs).toBeGreaterThan(2);
  });
  it('l’ancien entraîneur s’assied en face, et son plan se lit', () => {
    const p = partie('banc', 8), n = E.prochainMatch(p)!, adv = n.homeId === p.clubId ? n.awayId : n.homeId; E.lundiDe(p).rival = { nom: 'Roger', clubId: adv, competence: 9, style: 0, depuis: p.date, juste: 0 }; chezNous(p, () => !!E.ancienCoachEnFace(p)); const c = E.ancienCoachEnFace(p)!; expect(c.nom).toBe('Roger'); const j = p.players[p.squads[p.clubId]![0]!]!; j.morale = 50; const q = copie(p);
    expect(E.lireCoach(p, c.plan).juste).toBe(true); expect(j.morale).toBe(55); expect(E.ancienCoachEnFace(p)).toBeNull(); expect(E.lireCoach(q, c.plan === 'contre' ? 'pressing' : 'contre').juste).toBe(false);
    const x = partie('banc2', 8, 20); x.lundi!.coach = { nom: 'Ancien', competence: 10, style: 0 }; let vu = false; for (let i = 0; i < 30 && !vu; i++) { E.continuer(x, 1); x.lundi!.coach && (x.lundi!.coach.nom = 'Ancien'); vu = !!x.lundi!.rival; } expect(vu).toBe(true);
  });
});
