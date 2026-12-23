/** Une chose décidée à un endroit se retrouve partout où l'on parle d'elle, et aucune réponse ne laisse le club inchangé. */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accueillir, acheterAppareil, acheterMinibus, acquerir, acquisJour, aDeja, addDays, appelerParent, arbitresRequis, assurerActionnaire, assurerFederation, assurerGamins, assurerMarche, assurerPresidence, assurerResponsables, chercherResponsable, nommer, responsableDe, assurerStade, assurerSupporters, assurerVie,
  businessJour, continuer, coutWeb, createPyramid, decisionsOuvertes, entraideJour, exposantsBrocante, federationNouvelleSaison, fermerAcquis, lancerCagnotte, MODELES_COURRIER, niveau, nouvellePartie, ouvrirWeb, passerEnSA, presidenceJour, prixMental, projetPossible, prixRepas,
  repondre, Rng, romprePartenariat, seriesOf, takeoverCandidates, traiterImpayes, trancherDecision, type Partie,
} from '../src/index.ts';

function partie(serie: string, jours: number, seed = 'liens'): Partie {
  const pyramid = createPyramid(seed), c = takeoverCandidates(pyramid, serie)[0]!;
  const p = nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid });
  for (let n = 0; n < 900 && p.date < addDays(`2026-07-01`, jours); n++) { if (p.comite?.fin) delete p.comite.fin; if (assurerVie(p).caisse < 0) assurerVie(p).caisse = 20_000; continuer(p); }
  return p;
}
let petit0: Partie, grand0: Partie;
const copie = (p: Partie): Partie => JSON.parse(JSON.stringify(p)) as Partie;
beforeAll(() => { petit0 = partie('HT-P4A', 90); assurerVie(petit0).caisse = 60_000; grand0 = partie('PRO1', 90); assurerVie(grand0).caisse = 30_000_000; }, 240_000);
const ecrire = (p: Partie, k: string) => { const e = MODELES_COURRIER[k as keyof typeof MODELES_COURRIER]!.ecrire(p, Rng.fromSeed('x'), 'x'); p.courrier!.lettres.push({ id: 9_000, modele: k, date: p.date, ...e } as never); };

describe('une seule chose, connue partout', () => {
  it('le défibrillateur voté, acheté après un malaise ou à la main est le même', () => {
    const a = copie(petit0); acquerir(a, 'defibrillateur', 'Projet');
    expect(a.vieStaff!.coeur).toMatchObject({ appareil: a.date, formes: 10 }); expect(acheterAppareil(a).ok).toBe(false);
    const b = copie(petit0); expect(acheterAppareil(b).ok).toBe(true); expect(aDeja(b, 'defibrillateur')).toBe(true); expect(b.vieStaff!.coeur!.formes).toBe(0); expect(projetPossible(b, 'defibrillateur')).toBe(false);
    const c = copie(petit0); ecrire(c, 'malaise'); repondre(c, 9_000, 1); expect(c.vieStaff!.coeur!.formes).toBe(10);
  });
  it('une partie déjà commencée est reliée une fois', () => {
    const p = copie(petit0); p.acquis = [{ id: 'defibrillateur', depuis: '2026-08-01', origine: 'x' }]; delete p.vieStaff; delete p.liensNoues;
    acquisJour(p); expect(p.vieStaff!.coeur).toMatchObject({ appareil: '2026-08-01', formes: 10 }); const n = p.federation!.arbitres; acquisJour(p); expect(p.federation!.arbitres).toBe(n);
  });
  it('la cagnotte du minibus achète le minibus, et le car offert en est un', () => {
    const p = copie(petit0), g = assurerGamins(p); delete g.minibus; lancerCagnotte(p, 'minibus'); const c = assurerPresidence(p).cagnottes.at(-1)!; c.recolte = 12_500; c.fin = p.date; const avant = assurerVie(p).caisse;
    presidenceJour(p); expect(g.minibus).toBe(p.date); expect(assurerVie(p).caisse - avant).toBeLessThan(4_000); expect(acheterMinibus(p).ok).toBe(false); c.debut = '2025-01-01'; expect(lancerCagnotte(p, 'minibus').ok).toBe(false);
    const q = copie(petit0); delete assurerGamins(q).minibus; ecrire(q, 'busScolaire'); repondre(q, 9_000, 0); expect(q.gamins!.minibus).toBe(q.date);
  });
  it('les cagnottes de la tribune et de l’école changent la tribune et l’école', () => {
    const p = copie(petit0), t = assurerStade(p).installations.tribune; t.etat = 40; const b = p.materiel!.ballons;
    lancerCagnotte(p, 'tribune'); lancerCagnotte(p, 'ecole'); for (const c of assurerPresidence(p).cagnottes) { c.recolte = 20_000; c.fin = p.date; } presidenceJour(p);
    expect(t.etat).toBeGreaterThan(60); expect(p.materiel!.ballons).toBe(b + 12);
  });
  it('le covoiturage fait dire oui à plus de parents', () => {
    const p = copie(petit0); assurerGamins(p).trajet = { date: p.date } as never; const oui = () => Array.from({ length: 60 }, (_, k) => appelerParent(p, k).oui).filter(Boolean).length, avant = oui();
    acquerir(p, 'covoiturage', 'x'); expect(oui()).toBeGreaterThan(avant + 8);
  });
  it('la collecte promise quatre fois par an revient d’elle-même', () => {
    const p = copie(petit0); acquerir(p, 'collecte', 'x'); let n = 0, accord = '';
    for (let d = '2027-01-01'; d < '2028-01-01'; d = addDays(d, 1)) { p.date = d; entraideJour(p); expect(p.entraide?.sang?.demande).toBeUndefined(); const a = p.entraide?.sang?.accord?.jour ?? ''; if (a && a !== accord) n++; accord = a; }
    expect(n).toBe(4); expect(p.entraide!.sang!.poches).toBeGreaterThan(40);
  });
  it('la solidarité et les jeunes arbitres comptent à la fédération', () => {
    const p = copie(petit0), q = copie(petit0); acquerir(q, 'solidarite', 'x'); const a0 = assurerFederation(q).arbitres; acquerir(q, 'jeunesArbitres', 'x'); expect(q.federation!.arbitres).toBe(a0 + 1);
    federationNouvelleSaison(p, true); federationNouvelleSaison(q, true); expect(q.federation!.impayes).toBeLessThan(p.federation!.impayes);
    const e = q.jeunes!.equipes.map((x) => x.enfants); q.federation!.impayes = 500; traiterImpayes(q, 'suspendre'); expect(q.jeunes!.equipes.map((x) => x.enfants)).toEqual(e); expect(arbitresRequis(q)).toBeGreaterThan(0);
    fermerAcquis(q, 'jeunesArbitres'); expect(q.federation!.arbitres).toBe(a0);
  });
  it('la boutique en ligne reprend la page des écharpes', () => {
    const p = copie(petit0); acquerir(p, 'echarpes', 'x'); expect(coutWeb(p)).toBe(0); const c = assurerVie(p).caisse; expect(ouvrirWeb(p, false).ok).toBe(true); expect(assurerVie(p).caisse).toBe(c); expect(aDeja(p, 'echarpes')).toBe(false); expect(projetPossible(p, 'echarpes')).toBe(false);
  });
  it('l’accord avec le club pro est la convention, payée une seule fois', () => {
    const p = copie(petit0); delete assurerMarche(p).partenaire; acquerir(p, 'jumeauPro', 'x'); expect(p.marche!.partenaire).toBeDefined(); romprePartenariat(p); expect(aDeja(p, 'jumeauPro')).toBe(false); expect(p.marche!.partenaire).toBeUndefined();
  });
  it('la brocante reprise attire plus d’exposants', () => { const p = copie(petit0), n = exposantsBrocante(p, 15); acquerir(p, 'brocante', 'x'); expect(exposantsBrocante(p, 15)).toBe(n + 5); });
  it('la psychologue reçoit sans second salaire, le restaurant nourrit à moitié prix', () => {
    const p = copie(grand0), r = prixRepas(p, 'spaghetti'); expect(prixMental(p)).toBeGreaterThan(0); acquerir(p, 'psychologue', 'x'); expect(p.racines!.mental).toBeDefined(); expect(prixMental(p)).toBe(0); fermerAcquis(p, 'psychologue'); expect(p.racines!.mental).toBeUndefined();
    acquerir(p, 'restaurant', 'x'); expect(prixRepas(p, 'spaghetti')).toBeLessThan(r * 0.6);
  });
  it('l’accueil des nouveaux raccourcit l’intégration', () => {
    const id = (p: Partie) => p.squads[p.clubId]![0]!, faire = (oui: boolean) => { const p = copie(grand0), j = id(p); if (oui) acquerir(p, 'accueilJoueurs', 'x'); p.players[j]!.nationality = 'BR'; (p.racines ??= { arrives: {}, accueils: {}, coachs: {} } as never).arrives = { [j]: p.date }; delete p.racines!.accueils[j]; accueillir(p, j, 'studio', p.squads[p.clubId]![1]!, []); return p.racines!.accueils[j]?.v ?? 0; };
    expect(faire(true)).toBeCloseTo(faire(false) + 0.12, 5); 
  });
  it('une société anonyme a un actionnaire, même un étage sous les pros', () => {
    const p = partie('D2FFA', 125); assurerVie(p).caisse = 60_000; expect(niveau(p)).toBe(4); expect(assurerActionnaire(p)).toBeNull();
    expect(passerEnSA(p).ok).toBe(true); const a = assurerActionnaire(p)!; expect(Object.values(a.apports)[0]).toBeGreaterThan(0); const avant = a.patience; p.date = '2026-12-01'; businessJour(p); expect(a.patience).not.toBe(avant);
  });
});

describe('l’intendant et le terrain', () => {
  it('remet la pelouse en état avant qu’elle ne meure', () => {
    const p = partie('D3VVA', 100, 'pelouse'), r = assurerResponsables(p); if (!responsableDe(p, 'materiel')) { chercherResponsable(p, 'materiel'); nommer(p, r.candidats.filter((c) => c.pole === 'materiel')[1]!.id); }
    r.poles.materiel.delegation = 'seul'; r.poles.materiel.budget = 5_000; assurerVie(p).caisse = 60_000; for (const b of assurerVie(p).benevoles) b.motivation = 80; const t = assurerStade(p).installations.terrain; t.etat = 20;
    for (let i = 0; i < 12 && p.date < '2026-11-15'; i++) continuer(p); expect(t.etat).toBeGreaterThan(50);
  }, 60_000);
});

describe('aucune réponse sans suite', () => {
  it('chaque réponse à chaque question ouverte change le club', () => {
    const etat = (p: Partie, cle: string) => JSON.stringify({ ...p, nouvelles: 0, matchs: 0, courrier: { ...p.courrier, lettres: 0 }, entourage: { ...p.entourage, affaires: 0 }, jourMatch: { ...p.jourMatch, faits: 0, resume: 0, auto: 0, decisions: 0, reponses: 0 }, histoires: cle.startsWith('histoire') ? p.histoires : 0 });
    const sans = new Set<string>(); let n = 0;
    for (const [serie, graine] of [['HT-P4A', 'q1'], ['D3VVA', 'q2'], ['PRO1', 'q3']] as const) {
      const p = partie(serie, 1, graine), vus = new Set<string>();
      for (let j = 0; j < 260; j++) {
        for (const d of decisionsOuvertes(p)) { if (vus.has(d.cle + d.titre)) continue; vus.add(d.cle + d.titre); d.choix.forEach((l, i) => { const q = copie(p), avant = etat(q, d.cle); trancherDecision(q, d.cle, i); n++; if (etat(q, d.cle) === avant) sans.add(`${d.titre} · ${l}`); }); }
        const d = decisionsOuvertes(p)[0]; if (d) trancherDecision(p, d.cle, j % d.choix.length);
        if (p.comite?.fin) delete p.comite.fin; if (assurerVie(p).caisse < 0) assurerVie(p).caisse = 20_000; continuer(p);
      }
    }
    expect(n).toBeGreaterThan(200); expect([...sans]).toEqual([]);
  }, 240_000);
});

describe('la réforme française', () => {
  it('un club de D2, de D3 ou de D1 francophone termine la saison', () => {
    for (const s of ['D2FFA', 'D3FFAA', 'D3FFAB', 'D1FFA']) { const p = partie(s, 372, `ref-${s}`); expect(p.date >= '2027-07-01').toBe(true); expect(p.pyramid.series[p.seriesId]?.id).toBe(seriesOf(p.pyramid, p.clubId)!.id); expect(p.historique.at(-1)!.level).toBe(s.startsWith('D2') ? 4 : s.startsWith('D3') ? 5 : 3); }
  }, 240_000);
});
