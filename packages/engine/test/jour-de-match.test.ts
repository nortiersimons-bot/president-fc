import { describe, expect, it } from 'vitest';
import {
  assurerEntourage, assurerSupporters, assurerVestiaire, assurerVie, caractereJoueur, contacts, continuer, createPyramid, direUnMot, joueurAuVestiaire, jourDeMatch, monEffectif, motsEnReserve, nouvellePartie, placesDuMatch, placeTenue, proposDuMatch, reglerPlace,
  takeoverCandidates, championDejaSacre, choisirSpeaker, entreeDuJour, famillesDuJour, motsSpeaker, preparerEntree, speakersPossibles, simulateMatch, arbitreASaluer, arbitreDuMatch, arbitresDuNiveau, bonjourArbitre, motsStyle, noterArbitre, rapportArbitre, saluerArbitre, preparerTirMilieu, tirerMilieu, tirMilieuPossible, reglerTirMilieu, ACCUEIL_HABITUEL, appeler, arriveeFoule, avancerFile, bilanFoule, coutAccueil, grandMatchDuJour, preparerAccueil, reglerAccueil, prochainRendezVous, type GrandMatch, buvettePossible, depenseParVisiteur, fileDe, ouvrirFile, reglerMiTemps, type FileBar, type PosteBar, type MatchJoue, type Partie, type TonMot,
} from '../src/index.ts';

const partie = (niv: number, mode: 'president' | 'total' = 'president'): Partie => { const pyramid = createPyramid('jdm'), s = Object.values(pyramid.series).find((x) => x.level === niv)!; return nouvellePartie({ seed: 'jdm', presidentNom: 'Test', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode, bacASable: false, pyramid, guide: false }); };
const jouer = (p: Partie, chez: boolean): MatchJoue => { for (let i = 0; i < 160; i++) { const m = continuer(p).match; if (m && (m.homeId === p.clubId) === chez) return m; } throw new Error('aucun match'); };

describe('d’où l’on regarde le match', () => {
  it('quatre places à domicile, trois en déplacement, et des voisins qui parlent du vrai match', () => {
    for (const niv of [8, 1]) {
      const p = partie(niv);
      for (const chez of [true, false]) {
        const m = jouer(p, chez), l = placesDuMatch(p, m); expect(l.map((x) => x.id)).toEqual(chez ? ['barriere', 'banc', 'buvette', 'loge'] : ['kop', 'banc', 'hote']);
        for (const x of l) for (let k = 1; k <= 90; k++) { const t = proposDuMatch(p, m, x.id, k)!; expect(t.texte.length).toBeGreaterThan(5); expect(`${x.voisin.nom}${t.texte}`).not.toMatch(/undefined|\{/); if (niv === 1) expect(t.texte).not.toMatch(/buvette|barbecue|bénévole|fût/); }
        const but = m.result.events.find((e) => e.type === 'goal'); if (but) expect(proposDuMatch(p, m, 'banc', but.minute)!.cle).toMatch(/pour|contre/);
      }
    }
  });
  it('il faut y rester, et cela ne compte qu’une fois', () => {
    const p = partie(8), m = jouer(p, true), s = assurerSupporters(p); s.humeur = 50; const score = JSON.stringify(m.result);
    expect(placeTenue({ barriere: 19 })).toBeNull(); expect(placeTenue({ barriere: 25, banc: 40 })).toBe('banc');
    expect(reglerPlace(p, m, { barriere: 12 })).toBeNull(); expect(s.humeur).toBe(50); expect(reglerPlace(p, m, { barriere: 60 })).toBeTruthy(); expect(s.humeur).toBe(52.5); expect(reglerPlace(p, m, { barriere: 60 })).toBeNull(); expect(s.humeur).toBe(52.5); expect(JSON.stringify(m.result)).toBe(score);
  });
  it('chaque place a son effet', () => {
    const p = partie(8), m = jouer(p, true), autre = (d: string) => ({ ...m, date: d }), v = assurerVie(p); v.comite.confiance = 50; for (const b of v.benevoles) b.motivation = 50;
    reglerPlace(p, autre('a'), { loge: 80 }); expect(v.comite.confiance).toBeGreaterThan(50); reglerPlace(p, autre('b'), { buvette: 80 }); for (const b of v.benevoles) expect(b.motivation).toBe(b.role === 'buvette' ? 55 : 50);
    const x = assurerVestiaire(p); x.ambiance = 60; for (let i = 0; i < 4; i++) reglerPlace(p, autre(`c${i}`), { banc: 80 }); expect(x.ambiance).toBeLessThan(60);
  });
  it('à côté du président d’en face, on repart avec son numéro', () => {
    const p = partie(8), m = jouer(p, false); expect(reglerPlace(p, m, { hote: 80 })).toMatch(/carnet/); expect(contacts(p).some((c) => c.id === `club:${m.homeId}`)).toBe(true); expect(assurerEntourage(p).liens[`club:${m.homeId}`]).toBeGreaterThan(50);
  });
});

describe('un mot avant le match', () => {
  const auJour = (mode: 'president' | 'total' = 'president') => { const p = partie(8, mode); for (let i = 0; i < 60 && !jourDeMatch(p); i++) continuer(p); expect(jourDeMatch(p)).toBe(true); return p; };
  it('le même ton remonte l’un et braque l’autre', () => {
    const p = auJour(), l = monEffectif(p), vus = new Set<string>(); const effet = (c: string, t: TonMot) => { const j = l.find((x) => caractereJoueur(p, x.id) === c); if (!j) return null; vus.add(c); delete p.mots; delete p.gestes; j.morale = 60; const r = direUnMot(p, j.id, t); expect(r.ok).toBe(true); expect(j.morale).toBe(60 + r.effet); return r.effet; };
    const paires: [string, TonMot, TonMot][] = [['reserve', 'rassurer', 'piquer'], ['fier', 'piquer', 'rassurer'], ['meneur', 'responsabiliser', 'rassurer'], ['insouciant', 'piquer', 'rassurer'], ['anxieux', 'rassurer', 'responsabiliser']];
    for (const [c, bon, mauvais] of paires) { const a = effet(c, bon), b = effet(c, mauvais); if (a !== null) expect(a).toBeGreaterThan(b!); } expect(vus.size).toBeGreaterThanOrEqual(3);
  });
  it('deux joueurs pour un président, trois en gestion totale, un seul mot chacun', () => {
    for (const [mode, n] of [['president', 2], ['total', 3]] as const) {
      const p = auJour(mode), l = monEffectif(p); expect(motsEnReserve(p)).toBe(n); expect(joueurAuVestiaire(p, l[0]!.id).caractere).toBeNull(); direUnMot(p, l[0]!.id, 'rassurer'); expect(joueurAuVestiaire(p, l[0]!.id).caractere).toBeTruthy(); expect(direUnMot(p, l[0]!.id, 'piquer').ok).toBe(false);
      for (let i = 1; i < n; i++) expect(direUnMot(p, l[i]!.id, 'rassurer').ok).toBe(true); expect(direUnMot(p, l[n]!.id, 'rassurer').ok).toBe(false); expect(motsEnReserve(p)).toBe(0);
    }
  });
  it('à force de dire la même chose au même joueur, le mot s’use ; hors match, le vestiaire est vide', () => {
    const p = auJour(), j = monEffectif(p).find((x) => ['reserve', 'anxieux'].includes(caractereJoueur(p, x.id)))!, e: number[] = []; for (let i = 0; i < 6; i++) { delete p.mots; j.morale = 60; e.push(direUnMot(p, j.id, 'rassurer').effet); } expect(e[0]).toBeGreaterThan(e[2]!); expect(e[5]).toBe(0);
    continuer(p); while (jourDeMatch(p)) continuer(p); delete p.mots; expect(direUnMot(p, j.id, 'rassurer').ok).toBe(false);
  });
});

describe('la file à la buvette à la mi-temps', () => {
  const charge = (f: FileBar, x: PosteBar) => fileDe(f, x).length / Math.max(.5, f.serveurs.filter((s) => s.poste === x).length);
  const mener = (f: FileBar, actif: boolean) => { let garde = 0; while (!f.finie && garde++ < 2000) { avancerFile(f, .5); if (actif && garde % 4 === 0) { const l = [...f.postes].sort((x, y) => charge(f, y) - charge(f, x)), a = l[0]!; if (charge(f, a) > charge(f, l[2]!) + 2) appeler(f, a); } } return f; };
  it('déplacer son monde sert plus de clients que ne rien faire, et personne ne se perd', () => {
    let sans = 0, avec = 0, total = 0;
    for (const niv of [9, 8, 7, 6]) { const p = partie(niv), m = jouer(p, true); for (const d of ['2026-10-03', '2026-10-17', '2026-10-31', '2026-11-14']) { const x = { ...m, date: d }, a = mener(ouvrirFile(p, x), false), b = mener(ouvrirFile(p, x), true); expect(a.servis + a.partis).toBe(a.clients.length); expect(b.servis + b.partis).toBe(b.clients.length); sans += a.servis; avec += b.servis; total += a.clients.length; } }
    expect(avec).toBeGreaterThan(sans * 1.08); expect(avec / total).toBeGreaterThan(.7); expect(sans / total).toBeLessThan(.75);
  });
  it('le résultat ne dépend pas de la cadence de l’écran', () => {
    const p = partie(8), m = jouer(p, true), a = ouvrirFile(p, m), b = ouvrirFile(p, m); for (let i = 0; i < 90; i++) avancerFile(a, .5); while (!b.finie) avancerFile(b, .1); expect(a.servis).toBe(b.servis);
  });
  it('un gain petit, une seule fois, jamais en déplacement ni avec un traiteur', () => {
    const p = partie(8), m = jouer(p, true), avant = p.vie!.derniereAffluence * depenseParVisiteur(p); let gain = -assurerVie(p).caisse; expect(buvettePossible(p, m)).toBe(true); expect(reglerMiTemps(p, m, { servis: 30, partis: 0 })).toMatch(/30 commandes/); gain += assurerVie(p).caisse;
    expect(gain).toBeGreaterThan(0); expect(gain).toBeLessThan(avant * .3); expect(reglerMiTemps(p, m, { servis: 30, partis: 0 })).toBeNull(); expect(buvettePossible(p, jouer(p, false))).toBe(false);
    const d1 = partie(1); expect(buvettePossible(d1, jouer(d1, true))).toBe(false);
  });
});

describe('l’accueil d’un grand match', () => {
  const g: GrandMatch = { adversaire: 'x', attendus: 300, habitude: 180, caisses: 1, derby: true };
  const retard = (o: 60 | 90 | 120, plus: number, parking: 'habitude' | 'guides' | 'prairie') => bilanFoule(arriveeFoule(g, { ouverture: o, plus, parking })).retard;
  it('ouvrir tôt, ajouter des caisses et dégager le parking font entrer plus de monde à temps', () => {
    expect(retard(90, 0, 'habitude')).toBeGreaterThan(.15); expect(retard(120, 0, 'habitude')).toBeLessThan(retard(90, 0, 'habitude')); expect(retard(90, 0, 'habitude')).toBeLessThan(retard(60, 0, 'habitude'));
    expect(retard(90, 2, 'habitude')).toBeLessThan(retard(90, 0, 'habitude')); expect(retard(90, 3, 'prairie')).toBeLessThan(retard(90, 3, 'habitude')); expect(retard(120, 3, 'prairie')).toBeLessThan(.02);
    for (const l of [arriveeFoule(g, ACCUEIL_HABITUEL)]) for (let i = 1; i < l.length; i++) { expect(l[i]!.dedans).toBeGreaterThanOrEqual(l[i - 1]!.dedans); expect(l[i]!.file).toBeGreaterThanOrEqual(0); }
  });
  const derby = (niv: number) => { const p = partie(niv); for (let i = 0; i < 400; i++) { const n = prochainRendezVous(p); if (n?.date === p.date && n.homeId === p.clubId) { assurerVie(p).derniereAffluence = 25; if (grandMatchDuJour(p)) return p; } continuer(p); } throw new Error('aucun grand match'); };
  it('un seul réglage par match, jamais rien si l’on n’y touche pas', () => {
    const p = derby(8), h = grandMatchDuJour(p)!, avant = assurerVie(p).caisse; assurerVie(p).caisse = 5000; const c = { ouverture: 120 as const, plus: 2, parking: 'prairie' as const };
    expect(coutAccueil(p, h, ACCUEIL_HABITUEL)).toBe(0); expect(coutAccueil(p, h, c)).toBeGreaterThan(50); expect(preparerAccueil(p, c).ok).toBe(true); expect(assurerVie(p).caisse).toBe(5000 - coutAccueil(p, h, c)); expect(preparerAccueil(p, c).ok).toBe(false); expect(grandMatchDuJour(p)).toBeNull(); void avant;
    const m = { ...jouer(partie(8), true), date: p.date, homeId: p.clubId }, k = assurerVie(p).caisse; expect(reglerAccueil(p, m, 200)).toMatch(/recettes en plus/); expect(assurerVie(p).caisse - k).toBeGreaterThan(20); expect(assurerVie(p).caisse - k).toBeLessThan(1200);
    expect(reglerAccueil(partie(8), m, 200)).toBeNull();
  });
  it('préparer comme d’habitude ne change rien', () => {
    const p = derby(8); preparerAccueil(p, ACCUEIL_HABITUEL); const k = assurerVie(p).caisse; reglerAccueil(p, { ...jouer(partie(8), true), date: p.date, homeId: p.clubId }, 200); expect(assurerVie(p).caisse).toBe(k);
  });
});

describe('arbitres, tirs au but et tir du milieu', () => {
  it('la séance de tirs au but est racontée tir par tir', () => {
    const p = partie(8), ids = Object.values(p.pyramid.series).find((s) => s.level === 8)!.clubIds, club = (id: string) => ({ ...p.pyramid.clubs[id]!, playerIds: p.squads[id]!, coach: { tactics: 8, attackingBias: 0, manManagement: 8 } }) as never; let vus = 0;
    for (let i = 0; i < 40; i++) {
      const base = { seed: `tab-${i}`, home: club(ids[0]!), away: club(ids[1]!), players: p.players, knockout: { noExtraTime: true } }, r = simulateMatch({ ...base, detail: true }); if (!r.penalties) continue; vus++;
      const k = r.penalties.kicks!; expect(k.filter((x) => x.scored && x.side === 'home').length).toBe(r.penalties.home); expect(k.filter((x) => x.scored && x.side === 'away').length).toBe(r.penalties.away); expect(k[0]!.side).toBe('home');
      const s = simulateMatch(base); expect({ home: s.penalties!.home, away: s.penalties!.away }).toEqual({ home: r.penalties.home, away: r.penalties.away }); expect(s.penalties!.kicks).toBeUndefined();
    }
    expect(vus).toBeGreaterThan(4);
  });
  it('un arbitre a un nom, un style, et se souvient de l’accueil', () => {
    const p = partie(8), l = arbitresDuNiveau(p); expect(new Set(l.map((a) => a.nom)).size).toBe(l.length); expect(l).toEqual(arbitresDuNiveau(p));
    for (let i = 0; i < 160 && !arbitreASaluer(p); i++) continuer(p);
    const a = arbitreASaluer(p)!; expect(bonjourArbitre(p, a)).not.toMatch(/\{/); expect(saluerArbitre(p, 'cafe')).toBeTruthy(); expect(rapportArbitre(p, a)).toBeGreaterThan(0); expect(arbitreASaluer(p)).toBeNull(); expect(saluerArbitre(p, 'cafe')).toBeNull();
    const m = continuer(p).match!; expect(arbitreDuMatch(p, m).id).toBe(a.id); expect(p.arbitres![a.id]!.fois).toBe(1); noterArbitre(p, a, -9); expect(rapportArbitre(p, a)).toBe(-3); for (const x of l) expect(motsStyle(p, x)).not.toMatch(/\{/);
  });
  it('le tir du milieu : une fois par mois, avec le lot d’un partenaire', () => {
    const p = partie(8), m = jouer(p, true); assurerVie(p).sponsors = []; expect(tirMilieuPossible(p, m)).toBe(false); assurerVie(p).sponsors = [{ id: 'x', nom: 'Boulangerie Piron', montant: 500, saison: p.pyramid.year }]; expect(tirMilieuPossible(p, m)).toBe(true);
    const x = preparerTirMilieu(p, m); expect(x.tireurs).toHaveLength(3); expect(x.sponsor).toBe('Boulangerie Piron'); const r = tirerMilieu(p, m, 'ancien', 1)!; expect(r.texte).not.toMatch(/\{/); expect(p.tirMilieu).toBeUndefined(); reglerTirMilieu(p, m, r); expect(p.tirMilieu!.nom).toBe(r.nom); expect(reglerTirMilieu(p, m, r)).toBeNull(); expect(tirerMilieu(p, m, 'ancien', 1)).toBeNull();
    let ok = 0; for (let i = 0; i < 200; i++) { delete p.tirMilieu; if (tirerMilieu(p, { ...m, date: `2030-01-${i}` } as MatchJoue, 'sportif', 1)?.reussi) ok++; } expect(ok).toBeGreaterThan(80); expect(ok).toBeLessThan(150);
  });
});

describe('l’entrée des joueurs', () => {
  const matin = (niv: number): Partie => { const p = partie(niv); for (let i = 0; i < 160 && !entreeDuJour(p); i++) continuer(p); return p; };
  it('des enfants, des ramasseurs, un ballon offert, une seule fois', () => {
    const p = matin(8), n = entreeDuJour(p)!, [a, b] = n.equipes, d = n.donateurs.at(-1)!, caisse = assurerVie(p).caisse; expect(n.donateurs.length).toBeGreaterThan(0); expect(n.champion).toBe(false);
    const r = preparerEntree(p, { enfants: a!.cat, ramasseurs: b!.cat, ballon: d.nom, haie: true, hommage: 'nom' }); expect(r.ok).toBe(true); expect(r.texte).toContain(a!.cat); expect(p.entree!.choix.haie).toBe(false); expect(famillesDuJour(p)).toBeGreaterThan(10); expect(assurerVie(p).caisse).toBe(caisse + d.don);
    expect(entreeDuJour(p)).toBeNull(); expect(preparerEntree(p, r as never).ok).toBe(false); continuer(p); expect(famillesDuJour(p) === 0 || p.entree!.date === p.date).toBe(true);
  });
  it('trois voix au micro, et rien de villageois en Pro League', () => {
    const p = matin(1), n = entreeDuJour(p)!, l = speakersPossibles(p); expect(new Set(l.map((s) => s.nom)).size).toBe(3); choisirSpeaker(p, l[0]!.id); expect(p.speaker!.style).toBe('enflamme');
    const c = { enfants: null, ramasseurs: null, ballon: n.donateurs[0]!.nom, haie: false, hommage: null }; for (const s of l) for (const t of motsSpeaker(p, s, n, c)) expect(t).not.toMatch(/undefined|buvette|village|bénévole/);
  });
  it('un champion intouchable se reconnaît au calcul, et la haie d’honneur compte', () => {
    const p = matin(8), n = entreeDuJour(p)!; expect(championDejaSacre(p)).toBeNull();
    for (const r of p.pyramid.rounds[p.seriesId]!) for (const m of r.matches) { if (r.date === p.date) continue; const h = m[0] === n.adversaire, a = m[1] === n.adversaire; m[2] = h ? 3 : a ? 0 : 1; m[3] = a ? 3 : h ? 0 : 1; }
    expect(championDejaSacre(p)).toBe(n.adversaire); const rep = p.carriere!.reputation; expect(entreeDuJour(p)!.champion).toBe(true); preparerEntree(p, { enfants: null, ramasseurs: null, ballon: null, haie: true, hommage: null }); expect(p.carriere!.reputation).toBe(Math.min(100, rep + 1));
  });
  it('un hommage est rare', () => {
    const p = partie(8); let n = 0; for (let i = 0; i < 260; i++) { const e = entreeDuJour(p); if (e?.hommage) { n++; preparerEntree(p, { enfants: null, ramasseurs: null, ballon: null, haie: false, hommage: 'silence' }); expect(entreeDuJour(p)).toBeNull(); } continuer(p); }
    expect(n).toBeLessThan(5);
  });
});
