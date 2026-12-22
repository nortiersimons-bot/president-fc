/** Un club professionnel vit des soucis de grand club, avec les montants et les mots qui vont avec. */
import { describe, expect, it } from 'vitest';
import {
  assurerComite, assurerResponsables, assurerStade, assurerSupporters, assurerVie, continuer, createPyramid, decisionsOuvertes, devis, ficheEvenement, ficheSection, lotArticle,
  niveau, nouvellePartie, polesOuverts, takeoverCandidates, trancherDecision, type Partie,
} from '../src/index.ts';

function partie(level: number, seed = 'grandclub'): Partie {
  const pyramid = createPyramid(seed);
  const s = Object.values(pyramid.series).find((x) => x.level === level)!;
  return nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false });
}

/** Ce qu'aucun président de Pro League ne devrait entendre. */
const VILLAGE = /buvette|barbecue|vin chaud|tombola|friteuse|fête du village|jobiste|bénévole|cotisation|commerçant|bière/i;

function vivre(p: Partie, tours: number) {
  const textes: string[] = [];
  const cles = new Set<string>();
  for (let i = 0; i < tours; i++) {
    for (const d of decisionsOuvertes(p)) {
      cles.add(d.cle.split(':')[0]!);
      const r = trancherDecision(p, d.cle, 0);
      textes.push(`${d.titre} | ${d.texte} | ${d.choix.join(' / ')} | ${r?.texte ?? ''}`);
    }
    continuer(p);
  }
  return textes;
}

describe('Un grand club n’est pas un club de village', () => {
  for (const l of [1, 2]) {
    it(`niveau ${l} : l’équipe, les partenaires et le stade sont déjà en place`, () => {
      const p = partie(l);
      expect(niveau(p)).toBe(l);
      const r = assurerResponsables(p);
      const occupes = new Set(r.membres.map((m) => m.pole));
      expect(polesOuverts(p).filter((x) => !occupes.has(x))).toEqual([]);
      const s = assurerVie(p).sponsors;
      for (const e of ['poitrine', 'dos', 'short', 'tribune']) expect(s.filter((x) => x.emplacement === e)).toHaveLength(1);
      expect(s.find((x) => x.emplacement === 'poitrine')!.montant).toBe(Math.max(...s.map((x) => x.montant)));
      expect(Object.keys(assurerStade(p).equipements ?? {})).toHaveLength(6);
      expect(assurerSupporters(p).clubSupporters).toBeTruthy();
      const noms = assurerComite(p).administrateurs.map((a) => a.nom);
      expect(new Set(noms).size).toBe(noms.length);
    });

    it(`niveau ${l} : une saison sans sujet de village`, { timeout: 120_000 }, () => {
      const textes = vivre(partie(l), 70);
      expect(textes.length).toBeGreaterThan(12);
      expect(textes.filter((t) => VILLAGE.test(t))).toEqual([]);
    });
  }

  it('les montants suivent la taille du club', () => {
    const pro = partie(1), village = partie(9);
    expect(ficheEvenement(pro, 'souper')!.cout).toBeGreaterThan(ficheEvenement(village, 'souper')!.cout * 20);
    expect(ficheEvenement(pro, 'salle')).toBeNull();
    expect(ficheEvenement(village, 'salle')).not.toBeNull();
    expect(ficheSection(pro, 'dames').parMois).toBeGreaterThan(ficheSection(village, 'dames').parMois * 20);
    expect(lotArticle(pro, 'echarpe')).toBeGreaterThan(lotArticle(village, 'echarpe'));
    for (const i of ['terrain', 'eclairage', 'vestiaires'] as const) {
      const d = devis(pro, i);
      if (d) expect(d.cout).toBeGreaterThan(500_000);
    }
  });

  it('un club de village garde ses sujets à lui', { timeout: 120_000 }, () => {
    const textes = vivre(partie(8), 45);
    expect(textes.some((t) => /Ligue Pro|ultras|agent de joueurs|tournée/i.test(t))).toBe(false);
  });
});
