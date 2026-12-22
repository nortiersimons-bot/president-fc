import { describe, expect, it } from 'vitest';
import { addDays, assurerCourrier, continuer, createPyramid, gazette, nonLues, nouvellePartie, publier, repondre, takeoverCandidates } from '../src/index.ts';

function partie() {
  const pyr = createPyramid('courrier');
  const c = takeoverCandidates(pyr, 'HT-P3A')[0]!;
  return nouvellePartie({ seed: 'courrier', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('courrier, gazette, réseaux', () => {
  it('du courrier arrive, on y répond, la réponse a un effet écrit', () => {
    const p = partie();
    let n = 0;
    while (!nonLues(p).length && n++ < 40) continuer(p);
    const l = nonLues(p)[0]!;
    expect(l.choix.length).toBeGreaterThan(1);
    const r = repondre(p, l.id, 0);
    expect(r.texte.length).toBeGreaterThan(5);
    expect(repondre(p, l.id, 0).ok).toBe(false);
  }, 120_000);

  it('la gazette du lundi raconte le dernier match', () => {
    const p = partie();
    let n = 0;
    while (p.matchs.length < 2 && n++ < 60) continuer(p);
    // Le lundi qui suit le match : selon le calendrier, l'avance suivante peut sauter trois semaines sans match.
    while (new Date(p.date).getUTCDay() !== 1) p.date = addDays(p.date, 1);
    const g = gazette(p);
    expect(g).not.toBeNull();
    expect(g!.une.titre.length).toBeGreaterThan(5);
  }, 120_000);

  it('publier : abonnés en plus ; plusieurs sujets le même jour, mais pas deux fois le même', () => {
    const p = partie();
    const a = assurerCourrier(p).reseau.abonnes;
    expect(publier(p, 'coulisses').ok).toBe(true);
    expect(assurerCourrier(p).reseau.abonnes).toBeGreaterThan(a);
    expect(publier(p, 'coulisses').ok).toBe(false);
    expect(publier(p, 'resultat').ok).toBe(true);
  });
});
