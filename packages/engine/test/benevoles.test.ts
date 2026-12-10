import { describe, expect, it } from 'vitest';
import { assurerVie, continuer, createPyramid, defrayer, detail, former, honorer, nouvellePartie, postesDuMatch, takeoverCandidates, facteurCaisse } from '../src/index.ts';

function partie() {
  const pyr = createPyramid('ben');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'ben', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('bénévoles', () => {
  it('profils stables, formation, mise à l’honneur une fois par saison', () => {
    const p = partie();
    const b = assurerVie(p).benevoles[0]!;
    const d = detail(p, b);
    expect(detail(p, b)).toEqual(d);
    if (d.savoir < 5) { expect(former(p, b.id).ok).toBe(true); expect(b.savoir).toBe(d.savoir + 1); expect(former(p, b.id).ok).toBe(false); }
    expect(honorer(p, b.id).ok).toBe(true);
    expect(honorer(p, b.id).ok).toBe(false);
  });

  it('sans personne à l’entrée, une partie des spectateurs ne paie pas ; défrayer coûte chaque semaine', () => {
    const p = partie();
    const v = assurerVie(p);
    expect(postesDuMatch(p).find((x) => x.role === 'délégué')!.besoin).toBe(1);
    for (const b of v.benevoles) if (b.role === 'secrétariat') b.role = 'terrain';
    expect(facteurCaisse(p)).toBeLessThan(1);
    defrayer(p, v.benevoles[0]!.id, true);
    for (let i = 0; i < 2; i++) continuer(p);
    expect(v.bilan['bénévoles']).toBeLessThan(0);
  });
});

import { anciennete, assurerJeunes as aj2, benevolesJour as bj2 } from '../src/index.ts';
describe('renouvellement des bénévoles', () => {
  it('à la rentrée, des parents des jeunes rejoignent le club ; l’ancienneté est connue', () => {
    const pyr = createPyramid('renouv');
    const c = takeoverCandidates(pyr, 'HT-P1')[0]!;
    const p = nouvellePartie({ seed: 'renouv', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
    const v = p.vie!;
    v.benevoles = v.benevoles.slice(0, 3);
    for (const e of aj2(p).equipes) e.enfants = 20;
    p.date = `${p.pyramid.year}-09-07`;
    while (new Date(`${p.date}T12:00:00Z`).getUTCDay() !== 1) p.date = new Date(Date.parse(p.date) - 864e5).toISOString().slice(0, 10);
    const avant = v.benevoles.length;
    bj2(p);
    expect(v.benevoles.length).toBeGreaterThan(avant);
    expect(v.benevoles.at(-1)!.origine).toBe('parent d’un jeune');
    expect(anciennete(p, v.benevoles[0]!)).toBeGreaterThanOrEqual(0);
  });
});
