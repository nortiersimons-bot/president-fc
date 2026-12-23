import { beforeAll, describe, expect, it } from 'vitest';
import {
  ACQUIS, acquerir, acquisDe, acquisJour, assurerComite, assurerVie, affluenceDetail, addDays, choixAvecEnjeux, comiteJour, continuer, createPyramid, decisionsOuvertes, donnerMission, fermerAcquis, levier, lettrePro,
  MODELES_COURRIER, nouvellePartie, PROJETS, rattraperAcquis, repondre, Rng, takeoverCandidates, trancherDecision, voter, type IdAcquis, type Partie, type ProjetId, type SujetId,
} from '../src/index.ts';

function partie(serie: string, jours: number): Partie {
  const pyramid = createPyramid('impact'), c = takeoverCandidates(pyramid, serie)[0]!;
  const p = nouvellePartie({ seed: 'impact', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid });
  for (let n = 0; n < 80 && p.date < addDays(`${p.pyramid.year}-07-01`, jours); n++) continuer(p);
  assurerVie(p).caisse = lettreCaisse(serie);
  return p;
}
const lettreCaisse = (s: string) => (s.includes('P4') ? 60_000 : 30_000_000);
/** Ce qui compte pour la suite : tout, sauf les traces écrites (lettres, journal, compteurs). */
const etat = (p: Partie) => JSON.stringify({ ...p, nouvelles: 0, pyramid: 0, courrier: { reseau: p.courrier?.reseau, suites: p.courrier?.suites } });
const copier = (p: Partie): Partie => JSON.parse(JSON.stringify(p)) as Partie;
let petit: Partie, grand: Partie;
beforeAll(() => { petit = partie('HT-P4A', 130); grand = partie('PRO1', 130); }, 240_000);

describe('chaque réponse à chaque lettre change la suite', () => {
  it('petit club et grand club, sur plusieurs tirages', () => {
    const sans: string[] = [];
    let essayes = 0;
    for (const [k, m] of Object.entries(MODELES_COURRIER)) {
      const p0 = lettrePro(k) ? grand : petit;
      let e: ReturnType<typeof m.ecrire> | null = null;
      try { e = m.ecrire(p0, Rng.fromSeed(`x:${k}`), 'x'); } catch { /* la situation n'existe pas dans cette partie : personnage absent */ }
      // Un amical ne se cale qu'en été : hors saison des amicaux, la réponse n'a pas de sens.
      if (!e || k === 'amical') continue;
      essayes++;
      e.choix.forEach((label, i) => {
        for (let g = 0; g < 4; g++) {
          const p = copier(p0); p.seed = `impact~${g}`;
          const c = p.courrier!; c.lettres.push({ id: 9_000, modele: k, date: p.date, ...e! });
          const avant = etat(p); repondre(p, 9_000, i);
          if (etat(p) === avant) { sans.push(`${k} · ${label}`); break; }
        }
      });
    }
    expect(essayes).toBeGreaterThan(75);
    expect(sans).toEqual([]);
  }, 240_000);

  it('une lettre de suite existe toujours', () => {
    const src = Object.keys(MODELES_COURRIER);
    for (const [k, m] of Object.entries(MODELES_COURRIER)) if (m.suite) expect(src, k).toContain(k);
    for (const k of ['apprentiSuite', 'projecteursSuite', 'eclairageRetombe', 'adjointRevanche', 'gardeRancune', 'proSiegeSuite', 'proPariSuite']) expect(src).toContain(k);
  });
});

describe('ce que les décisions laissent au club', () => {
  const decider = (p: Partie, sujet: SujetId) => {
    const c = assurerComite(p);
    for (const a of c.administrateurs) { a.satisfaction = 100; a.caractere = 'ambitieux'; }
    assurerVie(p).comite.confiance = 100;
    c.reunion = { date: p.date, points: [{ sujet, titre: sujet, texte: '', porteur: c.administrateurs[0]!.id, cout: 0, position: 'pour' }] };
    voter(p);
  };

  it('la cellule d’analyse existe, a trois ingénieurs, une mission et un effet qui grandit', () => {
    const p = copier(grand); delete p.acquis;
    let n = 0; while (!acquisDe(p, 'cellule') && n++ < 12) { p.date = addDays(p.date, 1); decider(p, 'donnees'); }
    const x = acquisDe(p, 'cellule')!;
    expect(x.gens).toHaveLength(3);
    expect(assurerComite(p).decisions.at(-1)!.ouvre).toBe('cellule');
    const debut = levier(p, 'preparation'); expect(debut).toBeGreaterThan(0.3);
    p.date = addDays(p.date, 200); expect(levier(p, 'preparation')).toBeGreaterThan(debut);
    const autres = levier({ ...p, acquis: p.acquis!.filter((y) => y.id !== 'cellule') }, 'recrutement');
    donnerMission(p, 'recrues'); expect(levier(p, 'preparation')).toBeLessThan(debut); expect(levier(p, 'recrutement')).toBeGreaterThan(autres + 0.2);
    const avant = assurerVie(p).caisse;
    p.date = `${Number(p.date.slice(0, 4))}-09-01`; acquisJour(p);
    expect(assurerVie(p).caisse).toBeLessThan(avant); expect(x.mots!.length).toBeGreaterThan(0);
    expect(fermerAcquis(p, 'cellule').ok).toBe(true); expect(levier(p, 'recrutement')).toBe(autres);
  });

  it('une partie commencée avant retrouve ce qui avait été voté, une seule fois', () => {
    const p = copier(grand); delete p.acquis; delete p.acquisRattrapes;
    const c = assurerComite(p); delete c.attente; c.decisions = []; c.reportes = [];
    const d = (date: string, sujet: SujetId, titre: string, adopte: boolean) => c.decisions.push({ date, sujet, titre, adopte, pour: 5, contre: 2, president: 'pour' });
    d(addDays(p.date, -60), 'donnees', 'Créer une cellule d’analyse de données', true);
    d(addDays(p.date, -60), 'loges', 'Refaire les salons des partenaires', false);
    d(addDays(p.date, -30), 'centre', 'Investir dans le centre de formation', true);
    (c.reportes ??= []).push({ sujet: 'centre', porteur: 'x', date: addDays(p.date, -30) });
    expect(rattraperAcquis(p)).toEqual(['cellule']);
    expect(acquisDe(p, 'cellule')!.depuis).toBe(addDays(p.date, -60));
    expect(c.attente!.map((x) => x.sujet)).toEqual(['centre']);
    expect(rattraperAcquis(p)).toEqual([]);
    // Le projet reporté se fait de lui-même dès que la caisse le permet.
    do p.date = addDays(p.date, 1); while (new Date(p.date).getUTCDay() !== 1); comiteJour(p);
    expect(acquisDe(p, 'centre')).toBeTruthy(); expect(c.attente).toEqual([]);
  });

  it('chaque projet du comité ouvre quelque chose, une fois', () => {
    for (const id of Object.keys(PROJETS) as ProjetId[]) {
      const p = copier(PROJETS[id].pro ? grand : petit);
      let n = 0; while (!acquisDe(p, id) && n++ < 15) { p.date = addDays(p.date, 1); decider(p, id); }
      expect(acquisDe(p, id), id).toBeTruthy();
    }
  });

  it('tout ce qui est annoncé agit : argent, jauge ou effet de match', () => {
    for (const [id, f] of Object.entries(ACQUIS)) expect(id === 'cellule' || !!f.argent || Object.keys(f.mois ?? {}).length + Object.keys(f.leviers ?? {}).length > 0, id).toBe(true);
    const p = copier(petit), adv = p.pyramid.series[p.seriesId]!.clubIds.find((x) => x !== p.clubId)!;
    const avant = affluenceDetail(p, adv).facteurs.length;
    acquerir(p, 'fanfare', 'test'); expect(affluenceDetail(p, adv).facteurs.length).toBe(avant + 1);
  });

  it('voté sans le président, un projet attend son retour', () => {
    const p = copier(petit), c = assurerComite(p), avant = c.decisions.length;
    c.reunion = { date: p.date, points: [{ sujet: 'muscu', titre: 'Musculation', texte: '', porteur: c.administrateurs[0]!.id, cout: 0 }] };
    expect(voter(p, true).join()).toContain('on vous attend'); expect(c.decisions.length).toBe(avant); expect(acquisDe(p, 'muscu')).toBeFalsy(); expect(c.reunion).toBeNull();
  });

  it('sans argent, une chose s’arrête, puis ferme au bout de trois mois', () => {
    const p = copier(petit); acquerir(p, 'kineLundi', 'test'); assurerVie(p).caisse = -500;
    for (const m of ['01', '02', '03']) { p.date = `${p.pyramid.year + 1}-${m}-01`; acquisJour(p); expect(levier(p, 'blessures')).toBe(0); }
    expect(acquisDe(p, 'kineLundi')).toBeUndefined(); expect(p.acquis!.find((x) => x.id === 'kineLundi')!.raison).toContain('Trois mois');
  });

  it('la carte annonce ce qu’un choix ouvre, sans l’ouvrir ; la réponse le confirme', () => {
    const p = copier(petit), k = 'collecte', e = MODELES_COURRIER[k]!.ecrire(p, Rng.fromSeed('c'));
    p.courrier!.lettres = [{ id: 9_001, modele: k, date: p.date, ...e }];
    const cle = decisionsOuvertes(p).find((x) => x.cle === 'lettre:9001')!.cle, n = p.acquis?.length ?? 0;
    expect(choixAvecEnjeux(p, cle)[0]!.ouvre).toEqual(['collecte' satisfies IdAcquis]);
    expect(p.acquis?.length ?? 0).toBe(n);
    expect(trancherDecision(p, cle, 0)!.ouvre).toEqual(['collecte']);
  });
});
