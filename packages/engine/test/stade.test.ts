import { describe, expect, it } from 'vitest';
import {
  abandonnerProjet, bureauDe, continuer, createPyramid, devis, facteurAffluence, lancerProjet, nouvellePartie, remettreEnEtat,
  takeoverCandidates,
} from '../src/index.ts';

function partie(bac: boolean, serie = 'HT-P4A') {
  const pyr = createPyramid('stade');
  const c = takeoverCandidates(pyr, serie)[0]!;
  return nouvellePartie({ seed: 'stade', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: bac, pyramid: pyr });
}

describe('stade et installations', () => {
  it('crée les installations et un devis avec subside et part de la commune', () => {
    const p = partie(false);
    expect(p.stade).toBeDefined();
    const d = devis(p, 'tribune');
    expect(d).not.toBeNull();
    expect(d!.subside).toBeGreaterThanOrEqual(d!.cout * 0.5 - 1);
    expect(d!.subside + d!.partCommune + d!.partClub).toBe(d!.cout);
    expect(bureauDe(p).decor).toBe(0);
  });

  it('un chantier subsidié passe par le dossier puis les travaux, et améliore l’affluence', () => {
    const p = partie(true);
    p.vie!.commune.relation = 80;
    const avant = facteurAffluence(p);
    const niveau = p.stade!.installations.tribune.niveau;
    const r = lancerProjet(p, 'tribune');
    expect(r.ok).toBe(true);
    // Plusieurs chantiers peuvent avancer en même temps, mais pas deux sur la même installation.
    expect(lancerProjet(p, 'tribune').ok).toBe(false);
    let n = 0;
    while ((p.stade!.projets ?? []).some((x) => x.installation === 'tribune') && n++ < 400) continuer(p);
    // Le dossier peut être refusé ; s'il passe, la tribune monte d'un niveau.
    if (p.stade!.installations.tribune.niveau > niveau) expect(facteurAffluence(p)).toBeGreaterThan(avant);
    else expect(p.stade!.refus).toBeDefined();
  }, 120_000);

  it('abandon et remise en état', () => {
    const p = partie(false);
    p.vie!.caisse = 50_000;
    p.vie!.commune.relation = 80;
    expect(lancerProjet(p, 'eclairage').ok).toBe(true);
    expect(abandonnerProjet(p).ok).toBe(true);
    p.stade!.installations.buvette.etat = 30;
    const r = remettreEnEtat(p, 'buvette');
    expect(r.ok).toBe(true);
    expect(p.stade!.installations.buvette.etat).toBeGreaterThan(30);
    expect(remettreEnEtat(p, 'buvette').ok).toBe(false);
  });
});
