import { describe, expect, it } from 'vitest';
import { aborder, addDays, assurerVie, assurerStade, createPyramid, continuer, nouvellePartie, passants, repondrePassant, takeoverCandidates, vivreUnJour } from '../src/index.ts';

const partie = (serie: string | number, titre: 'Président' | 'Présidente' = 'Président') => {
  const pyr = createPyramid('balade');
  const c = takeoverCandidates(pyr, typeof serie === 'string' ? serie : Object.values(pyr.series).find((x) => x.level === serie)!.id)[0]!;
  return nouvellePartie({ seed: 'balade', presidentNom: 'T', titre, clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
};

describe('se promener dans son club', () => {
  it('on croise des gens différents selon les jours, et chacun a quelque chose à dire', () => {
    const p = partie('HT-P4A'), vus = new Set<string>();
    for (let i = 0; i < 30; i++) {
      for (const x of passants(p)) {
        vus.add(x.id);
        expect(x.a).toBeGreaterThan(x.de);
        const e = aborder(p, x.id)!;
        expect(e.dit.length).toBeGreaterThan(10);
        expect(e.reponses.length).toBeGreaterThanOrEqual(2);
        expect(e.dit).not.toMatch(/undefined|NaN|\{/);
      }
      continuer(p);
    }
    expect(vus.size).toBeGreaterThan(9);
  }, 60_000);

  it('chaque réponse a un texte propre et laisse la partie valide', () => {
    for (const serie of ['HT-P4A', 1]) {
      const p = partie(serie, 'Présidente');
      for (let i = 0; i < 12; i++) continuer(p);
      let n = 0;
      for (const x of passants(p)) for (let i = 0; i < aborder(p, x.id)!.reponses.length; i++) {
        const q = (JSON.parse(JSON.stringify(p)) as typeof p), r = repondrePassant(q, x.id, i);
        expect(r.ok).toBe(true);
        expect(r.texte).not.toMatch(/undefined|NaN|\{|le président/);
        expect(JSON.stringify(q)).not.toContain('null,"morale"');
        n++;
      }
      expect(n).toBeGreaterThan(4);
    }
  }, 60_000);

  it('parler à l’un ne ferme pas la conversation avec un autre ; la même personne attend une semaine', () => {
    const p = partie('HT-P4A'), [a, b] = passants(p);
    expect(repondrePassant(p, a!.id, 0).ok).toBe(true);
    expect(aborder(p, a!.id)!.reponses).toHaveLength(0);
    expect(repondrePassant(p, a!.id, 0).ok).toBe(false);
    expect(aborder(p, b!.id)!.reponses.length).toBeGreaterThan(1);
    expect(repondrePassant(p, b!.id, 0).ok).toBe(true);
    p.promenade!.vus[a!.id]!.date = addDays(p.date, -7);
    expect(aborder(p, a!.id)!.reponses.length).toBeGreaterThan(1);
  });

  it('ce que l’on dit compte : la pelouse abîmée se répare, un bénévole fatigué repart motivé', () => {
    const p = partie('HT-P4A'), v = assurerVie(p);
    assurerStade(p).installations.terrain.etat = 30; v.caisse = 20_000;
    for (const b of v.benevoles) b.motivation = 60;
    const t = passants(p).find((x) => x.lieu === 'pelouse')!;
    expect(t.attend).toBe(true);
    repondrePassant(p, t.id, 0);
    expect(assurerStade(p).installations.terrain.etat).toBeGreaterThan(60);
    const b = v.benevoles.find((x) => passants(p).some((y) => y.id === x.id) && x.id !== t.id)!;
    b.motivation = 25;
    repondrePassant(p, b.id, 0);
    expect(b.motivation).toBeGreaterThan(30);
  });
});

describe('laisser passer un jour', () => {
  it('un seul jour à la fois, et le match du président n’est jamais joué sans lui', () => {
    const p = partie('HT-P4A');
    for (let i = 0; i < 80; i++) {
      const avant = p.date, joues = p.matchs.length, a = vivreUnJour(p);
      expect(p.matchs.length).toBe(joues);
      if (a.jours === 0) { continuer(p); continue; }
      expect(p.date).toBe(addDays(avant, 1));
    }
    expect(p.matchs.length).toBeGreaterThan(2);
  }, 60_000);

  it('jour par jour ou d’un coup, la semaine se passe pareil', () => {
    const a = partie('HT-P4A'), b = partie('HT-P4A');
    for (let i = 0; i < 6; i++) continuer(a);
    while (b.date < a.date) if (vivreUnJour(b).jours === 0) continuer(b);
    expect(b.date).toBe(a.date);
    expect(b.vie!.caisse).toBe(a.vie!.caisse);
    expect(b.squads[b.clubId]).toEqual(a.squads[a.clubId]);
  }, 60_000);
});
