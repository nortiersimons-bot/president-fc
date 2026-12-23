import { describe, expect, it } from 'vitest';
import {
  addDays, arreterTravail, assurerMercato, auTravail, caractereJoueur, continuer, convoquer, createPyramid, donnerTravail, empechementBureau, exercicesDe, liensDe, liensDuGroupe, motEntree, nouvellePartie, placesTravail, reconcilier, souciDe, souvenirDe,
  surDix, travailDe, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'lot4'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
  return nouvellePartie({ seed, presidentNom: 'Test', mode: 'president', pyramid, clubId: s.clubIds[0]!, bacASable: false } as never);
};
const eff = (p: Partie) => p.squads[p.clubId]!;
const avance = (p: Partie, jours: number) => { const fin = addDays(p.date, jours); for (let i = 0; i < jours * 3 && p.date < fin; i++) continuer(p, 1); };

describe('le travail en plus', () => {
  it('n’accepte que quelques joueurs, et le bon exercice', () => {
    const p = partie(6), l = eff(p).filter((id) => p.players[id]!.position !== 'GK'), n = placesTravail(p);
    for (let i = 0; i < n; i++) expect(donnerTravail(p, l[i]!, 'tirs').ok).toBe(true);
    expect(donnerTravail(p, l[n]!, 'tirs').ok).toBe(false); expect(donnerTravail(p, l[0]!, 'arrets').ok).toBe(false); expect(donnerTravail(p, l[0]!, 'tirs').ok).toBe(false);
    arreterTravail(p, l[0]!); expect(auTravail(p)).toHaveLength(n - 1); expect(exercicesDe(p.players[eff(p).find((id) => p.players[id]!.position === 'GK')!]!)).toContain('arrets');
  });
  it('fait progresser un jeune en une demi-saison, pas un joueur au bout de ses moyens', () => {
    const p = partie(6), [a, b] = eff(p).filter((id) => p.players[id]!.position !== 'GK') as [string, string], j = p.players[a]!, k = p.players[b]!;
    j.birthDate = addDays(p.date, -19 * 365); j.potential = 18; j.attributes.finishing = 5; k.birthDate = addDays(p.date, -30 * 365); k.potential = 5; k.attributes.finishing = 9;
    donnerTravail(p, a, 'tirs'); donnerTravail(p, b, 'tirs'); const d = surDix(p, a, 'tirs');
    for (let i = 0; i < 7; i++) { avance(p, 30); }
    const t = travailDe(p, a)!; expect(t.seances).toBeGreaterThan(20); expect(t.acquis).toBeGreaterThanOrEqual(1); expect(t.acquis).toBeLessThanOrEqual(4); expect(surDix(p, a, 'tirs')).toBeGreaterThan(d); expect(travailDe(p, b)?.acquis ?? 0).toBe(0);
  }, 90_000);
});

describe('les amis et les tensions', () => {
  it('chaque vestiaire a ses amitiés et ses tensions, toujours les mêmes', () => {
    for (const niv of [8, 5, 1]) { const p = partie(niv), l = liensDuGroupe(p); expect(l.filter((x) => x.v > 0).length).toBeGreaterThan(4); expect(l.filter((x) => x.v < 0).length).toBeGreaterThan(1); expect(liensDuGroupe(p)).toEqual(l); }
  });
  it('le départ d’un joueur touche ses amis', () => {
    const p = partie(6); while (p.date < `${p.date.slice(0, 4)}-09-10`) continuer(p, 1);
    const l = liensDuGroupe(p).find((x) => x.v > 0)!, amis = liensDe(p, l.a).amis, avant = amis.map((x) => p.players[x]!.morale); p.squads[p.clubId] = eff(p).filter((x) => x !== l.a); const d = p.date; while (p.date === d) continuer(p, 1);
    expect(p.players[amis[0]!]!.morale).toBeLessThan(avant[0]!); expect(p.nouvelles.some((n) => n.date > d && /ami/.test(n.texte))).toBe(true);
  }, 60_000);
  it('un repas à deux peut arranger les choses, et chaque duo a son délai', () => {
    const p = partie(1), t = liensDuGroupe(p).filter((x) => x.v < 0); expect(reconcilier(p, t[0]!.a, t[0]!.b).ok).toBe(true); expect(reconcilier(p, t[0]!.b, t[0]!.a).ok).toBe(false); expect(reconcilier(p, t[1]!.a, t[1]!.b).ok).toBe(true);
  });
});

describe('l’entretien au bureau', () => {
  it('chacun a son délai, et la bonne phrase dépend du souci', () => {
    const p = partie(6), [a, b] = eff(p) as [string, string]; p.players[a]!.morale = 30; p.players[a]!.form = 0; expect(souciDe(p, a)).toBe('moral'); expect(motEntree(p, a)).not.toBe('');
    const r = convoquer(p, a, 'confiance')!; expect(r.moral).toBeGreaterThan(3); expect(p.players[a]!.morale).toBeGreaterThan(30); expect(empechementBureau(p, a)).not.toBeNull(); expect(convoquer(p, a, 'confiance')).toBeNull(); expect(empechementBureau(p, b)).toBeNull();
  });
  it('recadrer relève la forme d’un joueur qui se relâche et blesse les autres', () => {
    const p = partie(6), [a, b] = eff(p).filter((x) => caractereJoueur(p, x) !== 'insouciant') as [string, string]; p.players[a]!.form = -3; convoquer(p, a, 'ferme'); expect(p.players[a]!.form).toBeGreaterThan(-2);
    p.players[b]!.form = 0; p.players[b]!.morale = 70; expect(convoquer(p, b, 'ferme')!.reaction).toBe('vexe');
  });
  it('il se souvient de la chance promise', () => {
    const p = partie(6), a = eff(p).find((x) => p.players[x]!.position !== 'GK')!; convoquer(p, a, 'chance'); expect(souvenirDe(p, a)).toBeNull();
    while (p.date < `${p.date.slice(0, 4)}-12-01`) continuer(p, 1); expect(souvenirDe(p, a)!.texte).toMatch(/promis/);
  }, 90_000);
  it('rassurer l’ami d’un joueur parti le fait rester, montrer la porte le fait partir', () => {
    const p = partie(6), [a, b] = eff(p) as [string, string]; p.groupes = { mod: {}, vus: [...eff(p)], suivre: { id: a, parti: 'x', jusqua: addDays(p.date, 20) } }; p.players[a]!.morale = 50;
    expect(convoquer(p, a, 'rester')!.moral).toBeGreaterThan(0); expect(p.groupes.suivre).toBeUndefined(); convoquer(p, b, 'ouverte'); expect(assurerMercato(p).departs.some((d) => d.playerId === b)).toBe(true);
  });
});
