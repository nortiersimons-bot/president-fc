/** Ce que les écrans du club promettent doit vraiment arriver. */
import { describe, expect, it } from 'vitest';
import {
  addDays, affluenceDetail, agrandir, assurerCommune, assurerCourrier, assurerFederation, assurerJeunes, assurerPlaces, assurerQuotidien, assurerStade, assurerSupporters,
  assurerVie, assurerVillage, blocsProposes, bonusReseau, communeJour, courrierJour, createPyramid, dateElection, deciderJourMatch, distance, effetGeste, estDerby,
  estFusionne, facteurBlessures, facteurJeu, facteurRemise, financerTifo, finDeSaison, fonderClubSupporters, inviterEchevin, levelOf, mouvement, nouvellePartie, organiserCar, organiserEvenement,
  placesJour, playLightUntil, preparerJourMatch, publier, repondre, repondreNature, seriesOf, stadeJour, supportersMatch, takeoverCandidates, tenirPromesseElectorale, totalEnfants, vieNouvelleSaison,
  type Partie,
} from '../src/index.ts';
import { simulateMatch } from '../src/match/engine.ts';
import { playerAbility } from '../src/world/positions.ts';

function partie(seed: string, level: number, o: { bac?: boolean; clubId?: string; k?: number } = {}): Partie {
  const pyramid = createPyramid(seed);
  const s = Object.values(pyramid.series).find((x) => x.level === level && (level < 6 || x.province === 'HT'))!;
  const clubId = o.clubId ?? takeoverCandidates(pyramid, s.id)[o.k ?? 0]!.id;
  return nouvellePartie({ seed, presidentNom: 'T', titre: 'Président', clubId, mode: 'president', bacASable: !!o.bac, pyramid, guide: false });
}
function passerSaison(p: Partie): void {
  const fin = `${p.pyramid.year + 1}-06-30`;
  playLightUntil(p.pyramid, fin, p.seed);
  p.date = fin;
  finDeSaison(p);
}
/** Écrit une lettre d'un modèle donné, comme si elle venait d'arriver (par la file des suites). */
function lettre(p: Partie, modele: string, info?: string) {
  const c = assurerCourrier(p);
  (c.suites ??= []).push({ modele, date: p.date, ...(info !== undefined ? { info } : {}) });
  courrierJour(p);
  return c.lettres.filter((l) => l.modele === modele).at(-1)!;
}
/** Un faux match du club, sans le jouer : seulement ce que la vie du club en lit. */
const match = (p: Partie, dom: boolean, adv: string, gf = 1, ga = 0) => ({
  date: p.date, seriesId: p.seriesId, round: 1, homeId: dom ? p.clubId : adv, awayId: dom ? adv : p.clubId,
  result: { homeGoals: dom ? gf : ga, awayGoals: dom ? ga : gf, events: [], players: [] },
}) as never;
const adversaire = (p: Partie) => p.pyramid.series[p.seriesId]!.clubIds.find((x) => x !== p.clubId)!;

describe('le 1er juillet', () => {
  it('une fusion acceptée se fait, et le club voisin quitte le championnat', () => {
    const p = partie('fusion', 7);
    const voisin = p.pyramid.series[p.seriesId]!.clubIds.find((x) => x !== p.clubId && !p.pyramid.clubs[x]!.reserveOf)!;
    const tailles = Object.fromEntries(Object.values(p.pyramid.series).map((s) => [s.id, s.clubIds.length]));
    assurerCommune(p).fusion = { clubId: voisin, nom: p.pyramid.clubs[voisin]!.name, expire: '2027-04-15', acceptee: true };
    passerSaison(p);
    expect(p.commune!.fusion).toBeUndefined();
    expect(p.nouvelles.some((n) => n.texte.startsWith('Fusion avec') && n.date === '2027-07-01')).toBe(true);
    expect(seriesOf(p.pyramid, voisin)).toBeUndefined();
    expect(estFusionne(p.pyramid, voisin)).toBe(true);
    for (const s of Object.values(p.pyramid.series)) if (s.level < 9 && (s.level < 6 || Object.values(p.pyramid.series).some((x) => x.province === s.province && x.level > s.level))) expect(s.clubIds.length, s.id).toBe(s.phases ? 12 : tailles[s.id]); // la réforme refait la D2 et la D3
    passerSaison(p);
    expect(seriesOf(p.pyramid, voisin)).toBeUndefined();
  });

  it('les sièges business se revendent chaque saison', () => {
    const p = partie('biz', 1);
    p.business = { sieges: 500, prixSiege: 2000, loges: 10, prixLoge: 20000, siegesVendus: 0, logesVendues: 0, saison: 2026 };
    passerSaison(p);
    if (levelOf(p.pyramid, p.clubId)! <= 2) { expect(p.business!.saison).toBe(2027); expect(p.business!.siegesVendus).toBeGreaterThan(0); }
  });
});

describe('derbys', () => {
  it('les grandes rivalités existent chez les professionnels', () => {
    const p = partie('derby', 1, { clubId: 'club-brugge' });
    for (const id of ['cercle-brugge', 'anderlecht', 'gent']) expect(estDerby(p, id), id).toBe(true);
    expect(estDerby(p, 'genk')).toBe(false);
    expect(distance(p, 'standard', 'rfc-liege')).toBeLessThan(15);
    expect(distance(p, 'club-brugge', 'virton')).toBeGreaterThan(150);
  });
});

describe('un geste répété s’use', () => {
  it('le cinquième de la saison ne compte presque plus, un autre geste compte entier, et tout repart l’été', () => {
    const p = partie('geste', 9);
    const g = Array.from({ length: 5 }, () => effetGeste(p, 'x', 10));
    expect(g[0]).toBe(10);
    for (let i = 1; i < 5; i++) expect(g[i]!).toBeLessThan(g[i - 1]!);
    expect(g[4]!).toBeLessThanOrEqual(1.5);
    expect(effetGeste(p, 'y', 10)).toBe(10);
    p.pyramid.year++;
    expect(effetGeste(p, 'x', 10)).toBe(10);
  });
  it('un geste espacé garde sa valeur, le même geste rapproché s’use', () => {
    const p = partie('geste', 9);
    p.date = `${p.pyramid.year}-08-01`;
    expect(effetGeste(p, 'x', 10)).toBe(10);
    p.date = addDays(p.date, 60);
    expect(effetGeste(p, 'x', 10)).toBe(10);
    p.date = addDays(p.date, 10);
    expect(effetGeste(p, 'x', 10)).toBe(6);
  });
  it('inviter l’échevin chaque mois rapporte de moins en moins', () => {
    const p = partie('geste', 9);
    const v = assurerVie(p); const gains: number[] = [];
    for (let i = 0; i < 4; i++) { v.commune.relation = 40; inviterEchevin(p); gains.push(v.commune.relation - 40); p.date = addDays(p.date, 30); }
    expect(gains[3]!).toBeLessThan(gains[0]! / 2);
  });
});

describe('terrain et installations', () => {
  it('un terrain à l’abandon blesse plus, gêne le jeu et fait remettre plus de matchs', () => {
    const p = partie('terrain', 8);
    const t = assurerStade(p).installations.terrain;
    t.etat = 80; const bon = [facteurBlessures(p).home, facteurJeu(p), facteurRemise(p)];
    t.etat = 0; const mauvais = [facteurBlessures(p).home, facteurJeu(p), facteurRemise(p)];
    expect(bon).toEqual([bon[0], 1, 1]);
    expect(mauvais[0]!).toBeGreaterThan(bon[0]! * 1.4);
    expect(mauvais[1]!).toBeLessThan(0.95);
    expect(mauvais[2]!).toBeGreaterThan(1.3);
  });
  it('de meilleurs vestiaires protègent nos joueurs, pas ceux d’en face', () => {
    const p = partie('terrain', 8);
    const i = assurerStade(p).installations; i.terrain.etat = 80;
    i.vestiaires.niveau = 0; const a = facteurBlessures(p);
    i.vestiaires.niveau = 2; const b = facteurBlessures(p);
    expect(b.home).toBeLessThan(a.home);
    expect(b.away).toBe(a.away);
  });
  it('le moteur de match suit ces facteurs, et ne change rien sans eux', () => {
    const p = partie('moteur', 8);
    const ids = p.pyramid.series[p.seriesId]!.clubIds;
    const club = (id: string) => ({ id, name: id, shortName: id, playerIds: p.squads[id]!, coach: p.coaches[id]!, colors: ['#000', '#fff'] }) as never;
    const jouer = (o: object) => {
      let blesses = 0, tirs = 0;
      for (let k = 0; k < 250; k++) { const r = simulateMatch({ seed: `m${k}`, home: club(ids[0]!), away: club(ids[1]!), players: p.players, detail: false, ...o }); blesses += r.events.filter((e) => e.type === 'injury').length; tirs += r.stats.home.shots + r.stats.away.shots; }
      return { blesses, tirs };
    };
    const base = jouer({}), neutre = jouer({ injury: { home: 1, away: 1 }, pitch: 1 }), dur = jouer({ injury: { home: 3, away: 3 }, pitch: 0.7 });
    expect(neutre).toEqual(base);
    expect(dur.blesses).toBeGreaterThan(base.blesses * 1.8);
    expect(dur.tirs).toBeLessThan(base.tirs * 0.85);
  });
  it('tribune et parking gardent du monde les jours de pluie', () => {
    const p = partie('pluie', 8);
    const adv = adversaire(p); const s = assurerStade(p);
    const meteo = () => { for (let d = '2026-10-01'; ; d = addDays(d, 1)) { const x = affluenceDetail(p, adv, d).facteurs.find((f) => f.nom === 'Météo')!; if (Math.abs(x.f - 1) > 0.15) return { d, f: x.f }; } };
    s.installations.tribune.niveau = 0; s.equipements = {};
    const sec = meteo();
    s.installations.tribune.niveau = 1; s.equipements = { parking: p.date };
    expect(affluenceDetail(p, adv, sec.d).facteurs.find((f) => f.nom === 'Météo')!.f).toBeGreaterThan(sec.f);
  });
  it('le président est prévenu quand le terrain devient dangereux', () => {
    const p = partie('alerte', 8);
    assurerStade(p).installations.terrain.etat = 30.2; p.date = '2026-10-05';
    stadeJour(p);
    expect(p.nouvelles.some((n) => /terrain/i.test(n.texte) && /bless/i.test(n.texte))).toBe(true);
  });
});

describe('agrandir le stade en amateur', () => {
  const prete = () => { const p = partie('places', 8, { bac: true }); assurerVie(p).commune.relation = 70; return p; };
  it('avec subside : dossier de quatre mois, puis travaux', () => {
    const p = prete(); const b = blocsProposes(p)[0]!; const avant = assurerPlaces(p).assises;
    expect(b.subside).toBeGreaterThan(0);
    expect(agrandir(p, b.type, b.places, true).ok).toBe(true);
    expect(assurerPlaces(p).chantiers[0]!.etape).toBe('dossier');
    expect(assurerVie(p).bilan.travaux ?? 0).toBe(0);
    let accepte = false;
    for (let i = 0; i < 400; i++) { p.date = addDays(p.date, 1); placesJour(p); if (assurerPlaces(p).chantiers[0]?.etape === 'travaux') accepte = true; }
    if (accepte) { expect(assurerPlaces(p).assises).toBe(avant + b.places); expect(assurerVie(p).bilan.travaux).toBe(-(b.cout - b.subside)); }
    else expect(assurerPlaces(p).assises).toBe(avant);
  });
  it('la Région peut refuser', () => {
    let refus = 0;
    for (let k = 0; k < 40; k++) {
      const p = partie('places', 8, { bac: true }); p.seed = `refus${k}`; assurerVie(p).commune.relation = 50;
      const b = blocsProposes(p)[0]!; agrandir(p, b.type, b.places, true); p.date = addDays(p.date, 121); placesJour(p);
      if (!assurerPlaces(p).chantiers.length) { refus++; expect(agrandir(p, b.type, b.places, true).ok).toBe(false); expect(agrandir(p, b.type, b.places).ok).toBe(true); }
    }
    expect(refus).toBeGreaterThan(1); expect(refus).toBeLessThan(20);
  });
  it('sans subside : tout payer et commencer tout de suite', () => {
    const p = prete(); const b = blocsProposes(p)[0]!;
    expect(agrandir(p, b.type, b.places).ok).toBe(true);
    expect(assurerPlaces(p).chantiers[0]!.etape).not.toBe('dossier');
    expect(assurerVie(p).bilan.travaux).toBe(-b.cout);
  });
  it('sans l’accord de la commune, pas de subside', () => {
    const p = prete(); assurerVie(p).commune.relation = 20;
    expect(blocsProposes(p).every((b) => b.subside === 0)).toBe(true);
  });
});

describe('promesse électorale', () => {
  const tenue = (soutien: number) => {
    let n = 0;
    for (let k = 0; k < 200; k++) { const p = { seed: `e${k}` } as Partie; if (tenirPromesseElectorale(p, { annee: 2030, candidats: [], soutien, resultat: 0 })) n++; }
    return n / 200;
  };
  it('est tenue environ deux fois sur trois avec appui, une fois sur quatre sinon', () => {
    expect(tenue(0)).toBeGreaterThan(0.55); expect(tenue(0)).toBeLessThan(0.78);
    expect(tenue(1)).toBeGreaterThan(0.15); expect(tenue(1)).toBeLessThan(0.36);
  });
  it('un nouveau synthétique promis et tenu se construit sans rien coûter au club', () => {
    let fait = false;
    for (let k = 0; k < 20 && !fait; k++) {
      const p = partie('election', 8); p.seed = `el${k}`; p.date = dateElection(2030); assurerVillage(p);
      assurerStade(p).installations.terrain.niveau = 0;
      assurerCommune(p).election = { annee: 2030, soutien: 0, candidats: [{ nom: 'A B', sortant: true, promesse: 'un nouveau synthétique' }, { nom: 'C D', sortant: false, promesse: 'un nouveau synthétique' }] };
      communeJour(p);
      if (p.commune!.election!.resultat !== 0) continue;
      p.date = '2031-03-01'; communeJour(p);
      if (!p.commune!.election!.tenue) { expect(p.nouvelles.at(-1)!.texte).toMatch(/promesse/); continue; }
      for (let i = 0; i < 250; i++) { p.date = addDays(p.date, 1); stadeJour(p); }
      expect(assurerStade(p).installations.terrain.niveau).toBe(2);
      expect(assurerVie(p).bilan.travaux ?? 0).toBe(0);
      fait = true;
    }
    expect(fait).toBe(true);
  });
});

describe('supporters et réseaux', () => {
  it('le car agit au prochain déplacement, le tifo au prochain match à domicile', () => {
    const p = partie('supp', 7, { bac: true }); const s = assurerSupporters(p); s.noyau = 60; s.humeur = 50;
    fonderClubSupporters(p, 'X'); const h = s.humeur; const adv = adversaire(p);
    expect(organiserCar(p).ok).toBe(true); expect(financerTifo(p).ok).toBe(true);
    expect(s.humeur).toBe(h);
    expect(organiserCar(p).ok).toBe(false);
    const temoin = JSON.parse(JSON.stringify(p)) as Partie; temoin.supporters!.prevus = {};
    supportersMatch(p, match(p, false, adv), null); supportersMatch(temoin, match(temoin, false, adv), null);
    expect(s.humeur - temoin.supporters!.humeur).toBeGreaterThan(3);
    expect(s.prevus!.car).toBeUndefined(); expect(s.prevus!.tifo).toBeDefined();
    supportersMatch(p, match(p, true, adv), 50);
    expect(s.prevus!.tifo).toBeUndefined();
    expect(organiserCar(p).ok).toBe(true);
  });
  it('« Venez nombreux » vaut pour le prochain match à domicile, puis s’arrête', () => {
    const p = partie('supp', 7); publier(p, 'billetterie'); p.date = addDays(p.date, 12);
    expect(bonusReseau(p)).toBeGreaterThan(1);
    supportersMatch(p, match(p, true, adversaire(p)), 50);
    expect(bonusReseau(p)).toBe(1);
  });
});

describe('jour de match', () => {
  it('une dépense impossible ne ferme pas la question', () => {
    const p = partie('jm', 8); assurerVie(p).caisse = 0;
    p.jourMatch = { date: p.date, adversaire: adversaire(p), decisions: ['tribune', 'programme', 'saison'].map((cle) => ({ cle, titre: '', texte: '', choix: ['a', 'b'] })) as never, faits: {}, affluence: 1, payants: 1, securite: 1 };
    for (const cle of ['tribune', 'programme', 'saison'] as const) { expect(deciderJourMatch(p, cle, 0)).toMatch(/caisse/); expect(p.jourMatch.faits[cle]).toBeUndefined(); }
    expect(deciderJourMatch(p, 'tribune', 1)).not.toMatch(/caisse/);
    expect(assurerVie(p).caisse).toBe(0);
  });
});

describe('le courrier tient parole', () => {
  it('portes ouvertes : les nouveaux jeunes sont dans les équipes', () => {
    const p = partie('jeunes', 8, { bac: true }); p.date = '2026-08-20';
    const v = assurerVie(p); while (v.benevoles.length < 8) v.benevoles.push({ id: `t${v.benevoles.length}`, nom: 'T', role: 'buvette', motivation: 90 });
    for (const b of v.benevoles) b.motivation = 90;
    const avant = totalEnfants(assurerJeunes(p));
    expect(organiserEvenement(p, 'portes').ok).toBe(true);
    const n = Number(/(\d+) nouveau/.exec(p.nouvelles.find((x) => /nouveau/.test(x.texte))!.texte)![1]);
    expect(totalEnfants(p.jeunes!)).toBe(avant + n);
  });
  it('l’enfant du pays rejoint vraiment l’effectif, sous son nom', () => {
    const p = partie('pays', 7); const l = lettre(p, 'enfantDuPays'); repondre(p, l.id, 0);
    const j = p.squads[p.clubId]!.map((id) => p.players[id]!).find((x) => `${x.firstName} ${x.lastName}` === l.de);
    expect(j).toBeDefined(); expect(assurerVie(p).benevoles.some((b) => b.nom === l.de)).toBe(true);
  });
  it('le mécène paie chaque saison, et son neveu existe', () => {
    const p = partie('mecene', 7); const l = lettre(p, 'mecene'); repondre(p, l.id, 0);
    expect(p.mecene!.montant).toBeGreaterThan(0);
    const n = p.squads[p.clubId]!.length; const x = lettre(p, 'meceneExigence'); repondre(p, x.id, 0);
    expect(p.squads[p.clubId]!.length).toBe(n + 1);
    vieNouvelleSaison(p, false);
    expect(assurerVie(p).bilan['comité']).toBe(p.mecene!.montant);
  });
  it('le candidat arbitre compte pour la fédération', () => {
    const p = partie('arbitre', 8); const f = assurerFederation(p).arbitres; for (const b of assurerVie(p).benevoles) b.motivation = 90;
    const l = lettre(p, 'arbitre'); repondre(p, l.id, 0);
    expect(p.federation!.arbitres).toBe(f + 1);
  });
  it('l’alarme empêche le cambriolage suivant, le terrain annexe ne se vend qu’une fois', () => {
    const p = partie('vol', 7, { bac: true }); repondre(p, lettre(p, 'vol').id, 1);
    expect(assurerQuotidien(p).alarme).toBe(true);
    repondre(p, lettre(p, 'promoteur').id, 1);
    expect(assurerCommune(p).annexeVendue).toBe(true);
  });
  it('un joueur approché peut partir en fin de saison ; écarter un joueur l’écarte', () => {
    const p = partie('voisin', 7); const l = lettre(p, 'offreVoisin'); repondre(p, l.id, 2);
    const id = /\[([^\]]+)\]$/.exec(l.objet)![1]!;
    expect(p.mercato!.departs.some((d) => d.playerId === id)).toBe(true);
    const m = lettre(p, 'matchTruque'); repondre(p, m.id, 1);
    expect(p.players[/\[([^\]]+)\]$/.exec(m.objet)![1]!]!.suspensionMatches).toBeGreaterThan(0);
  });
  it('le capitaine vérifie que le renfort est venu', () => {
    const p = partie('capitaine', 7); p.vestiaire!.capitaine = p.squads[p.clubId]![0]!; p.date = '2026-10-06';
    repondre(p, lettre(p, 'capitainePresse').id, 0);
    const s = p.courrier!.suites!.find((x) => x.modele === 'capitaineRenfort')!;
    expect(s.date >= '2027-09-01').toBe(true);
    const non = JSON.parse(JSON.stringify(p)) as Partie; non.date = s.date; courrierJour(non);
    expect(non.courrier!.lettres.at(-1)!.texte).toMatch(/promis/i);
    const fort = p.squads[p.clubId]!.map((id) => p.players[id]!).sort((a, b) => playerAbility(b) - playerAbility(a))[0]!;
    p.players.neuf = { ...fort, id: 'neuf' }; p.squads[p.clubId]!.push('neuf'); p.date = s.date; courrierJour(p);
    expect(p.courrier!.lettres.at(-1)!.objet).not.toBe(non.courrier!.lettres.at(-1)!.objet);
  });
  it('un accident grave se soigne comme les autres blessures longues', () => {
    const p = partie('grave', 7); const l = lettre(p, 'accidentGrave'); const id = /\[([^\]]+)\]$/.exec(l.objet)![1]!;
    expect(assurerQuotidien(p).longues.some((x) => x.playerId === id)).toBe(true);
  });
  it('le sponsor en nature prend un panneau, sans payer', () => {
    const p = partie('nature', 8); const n = assurerVie(p).sponsors.length;
    assurerQuotidien(p).nature = { nom: 'Brasseur', quoi: 'biere', valeur: 300, expire: '2027-01-01' }; repondreNature(p, true);
    const s = assurerVie(p).sponsors; expect(s.length).toBe(n + 1); expect(s.at(-1)).toMatchObject({ nom: 'Brasseur', montant: 0, nature: true });
    vieNouvelleSaison({ ...p, pyramid: { ...p.pyramid, year: 2027 } } as Partie, false);
    expect(p.vie!.sponsors.some((x) => x.nature)).toBe(false);
  });
  it('après le refus de payer la police, le prochain derby se joue à midi sans visiteurs', () => {
    const p = partie('police', 1, { clubId: 'club-brugge' }); repondre(p, lettre(p, 'proPolice').id, 2);
    const f = (id: string) => affluenceDetail(p, id).facteurs.some((x) => /midi/.test(x.nom));
    expect(f('cercle-brugge')).toBe(true); expect(f('genk')).toBe(false);
    p.date = addDays(p.date, 1); supportersMatch(p, match(p, true, 'cercle-brugge'), 9000);
    expect(f('cercle-brugge')).toBe(false);
  });
  it('l’accueil prévu pour les supporters adverses compte le jour du derby', () => {
    const p = partie('accueil', 6); const adv = adversaire(p);
    (p.rivalites ??= {})[adv] = 90; expect(estDerby(p, adv)).toBe(true);
    repondre(p, lettre(p, 'supportersAdverses').id, 0);
    preparerJourMatch(p, p.clubId, adv);
    expect(p.jourMatch!.securite).toBe(0.2);
    expect(p.jourMatch!.decisions.some((d) => d.cle === 'tribune')).toBe(false);
    expect(p.quotidien!.derbyPrevu).toBeUndefined();
  });
  it('le vote de la ligue s’applique même sans réponse', () => {
    const p = partie('vote', 1); lettre(p, 'proLigueSuite'); const avant = assurerVie(p).bilan['droits TV'] ?? 0;
    p.date = addDays(p.date, 22); courrierJour(p);
    expect(assurerVie(p).bilan['droits TV'] ?? 0).not.toBe(avant);
  });
  it('les lettres sur un match n’arrivent pas en été', () => {
    for (let k = 0; k < 30; k++) {
      const p = partie('ete', 8); p.seed = `ete${k}`; p.date = '2026-07-01';
      for (let i = 0; i < 25; i++) { p.date = addDays(p.date, 1); p.sujetsRecents = []; courrierJour(p); for (const l of p.courrier!.lettres) l.reponse = 0; }
      expect(p.courrier!.lettres.map((l) => l.modele).filter((m) => ['amende', 'parent', 'ecole', 'joueurProbleme', 'banc', 'violenceArbitre', 'supportersAdverses'].includes(m))).toEqual([]);
    }
  });
});
void mouvement;
