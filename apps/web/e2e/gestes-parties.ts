/** Une partie prête par geste à essayer (voir gestes.cjs). */
import { writeFileSync } from 'node:fs';
import * as E from '../../../packages/engine/src/index.ts';

const dossier = process.argv[2]!, seul = process.env.SEUL?.split(',');
const partie = (seed: string, n: number) => { const pyramid = E.createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === n)!, p = E.nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf)!, mode: 'gestion', pyramid }); E.continuer(p, 1); delete p.visite; return p; };
const jusqua = (p: E.Partie, f: () => unknown, n = 700) => { for (let i = 0; i < n; i++) { if (f()) return true; E.continuer(p, 1); } return false; };
const incident = (type: string) => { for (let k = 0; ; k++) { const p = partie(`${type}${k}`, 6); if (jusqua(p, () => { if (type === 'arret') E.assurerSupporters(p).humeur = 20; const n = E.prochainRendezVous(p); if (n?.date !== p.date) return false; const x = E.incidentPrevu(p, n); if (x?.type !== type) return false; const m = E.apercuMatch(p)!; return type === 'arret' || (type === 'cri' ? E.viseParLeCri(p, m, x.minute) : E.sonneDuMatch(p, m, x.minute)); }, 300)) return p; } };
const dames = (p: E.Partie) => { p.sections = { liste: [{ type: 'dames', creee: E.addDays(p.date, -100), joueurs: 18, division: 0, ambiance: 65, resultats: [] }] }; E.assurerVie(p).caisse = 8000; };
const faire: Record<string, () => E.Partie> = {
  pompe: () => { const p = partie('pompe', 7); E.assurerBuvette(p).stock.pils = 300; jusqua(p, () => E.pompePossible(p)); return p; },
  ronde: () => { const p = partie('ronde', 7); jusqua(p, () => p.date.slice(5) > '11-05' && p.date.slice(5) < '12-25' && E.rondePossible(p) && [1, 4].includes(E.weekday(p.date))); return p; },
  carte: () => faire.pompe!(),
  neige: () => { for (let k = 0; ; k++) { const p = partie(`neige${k}`, 5); if (jusqua(p, () => E.deblaiPossible(p)?.type === 'neige', 260)) return p; } },
  eau: () => { for (let k = 0; ; k++) { const p = partie(`eau${k}`, 5); if (jusqua(p, () => E.deblaiPossible(p), 260)) { p.mains!.deblai!.type = 'pluie'; return p; } } },
  kicker: () => { const p = partie('kicker', 7); p.site = { ...p.site, salle: { fond: 'kicker' } } as unknown as NonNullable<E.Partie['site']>; jusqua(p, () => E.kickerPossible(p)); return p; },
  chien: () => { const p = partie('chien', 7); jusqua(p, () => E.chienPropose(p)); return p; },
  car: () => { for (let k = 0; ; k++) { const p = partie(`car${k}`, 3); if (jusqua(p, () => E.carPossible(p) && E.carEnPanne(p), 260)) return p; } },
  pari: () => { for (let k = 0; ; k++) { const p = partie(`pari${k}`, k % 2 ? 2 : 6); if (jusqua(p, () => E.pariPropose(p), 300)) return p; } },
  pariperdu: () => { const p = faire.pari!(), x = p.avantMatch!.pari!; x.etat = 'perdu'; x.mise = 'echarpe'; x.expire = E.addDays(p.date, 20); return p; },
  parigagne: () => { const p = faire.pari!(), x = p.avantMatch!.pari!; x.etat = 'gagne'; x.mise = 'tablier'; x.expire = E.addDays(p.date, 20); return p; },
  police: () => { for (let k = 0; ; k++) { const p = partie(`police${k}`, 2); if (jusqua(p, () => E.policeEnCours(p), 260)) return p; } },
  piquet: () => { const p = partie('piquet', 6); jusqua(p, () => { const n = E.prochainRendezVous(p); return n?.date === p.date && n.homeId === p.clubId && p.matchs.length > 3; }); p.avantMatch = { ...p.avantMatch, greve: { match: p.date, k: 0 } }; return p; },
  sonne: () => incident('sonne'), cri: () => incident('cri'), arret: () => incident('arret'),
  maman: () => { const p = partie('maman', 6); dames(p); jusqua(p, () => E.annonceMaman(p), 330); return p; },
  retourmaman: () => { const p = faire.maman!(); E.repondreMaman(p, 'petits'); p.confidences!.maman!.naissance = E.addDays(p.date, -99); p.confidences!.maman!.retour = E.addDays(p.date, -1); jusqua(p, () => E.retourMaman(p), 5); return p; },
  parieur: () => { const p = partie('parieur', 6); jusqua(p, () => p.matchs.length > 4 && E.prochainRendezVous(p)!.date > E.addDays(p.date, 2)); p.confidences = { parieur: { id: p.squads[p.clubId]![7]!, expire: E.addDays(p.date, 6), etat: 'rumeur' } }; return p; },
  invite: () => { const p = partie('groupe', 6); jusqua(p, () => { E.assurerVestiaire(p).ambiance = 75; return E.invitationGroupe(p); }); return p; },
  groupe: () => { const p = faire.invite!(); E.repondreGroupe(p, true); const [a, b] = p.squads[p.clubId]!; p.players[a!]!.injuryDays = 30; p.players[b!]!.morale = 8; return p; },
  sangliers: () => { for (let k = 0; ; k++) { const p = partie(`bois${k}`, 6); if (E.presDuBois(p) && jusqua(p, () => E.degatsSangliers(p), 270)) { E.assurerVie(p).caisse = 9000; return p; } } },
  cloture: () => faire.sangliers!(),
  tentes: () => { const p = partie('tentes', 6); jusqua(p, () => E.tentesPossibles(p)); E.assurerVie(p).caisse = 9000; return p; },
  boite: () => { const p = partie('boite', 6); jusqua(p, () => E.boiteProposee(p)); E.assurerVie(p).caisse = 9000; return p; },
  char: () => { const p = partie('char', 6); jusqua(p, () => p.date.slice(5) === '07-02' && p.historique.length); E.assurerMemoire(p).trophees.push({ annee: p.pyramid.year, titre: 'Champion de P2' }); E.assurerVie(p).caisse = 9000; return p; },
  charrival: () => faire.char!(), charecole: () => faire.char!(),
  butannee: () => { const p = partie('honneurs', 6); jusqua(p, () => E.butsAVoter(p), 440); return p; },
  sixbuts: () => { const p = faire.butannee!(); p.honneurs!.buts!.l[0]!.genre = 'solo'; p.honneurs!.buts!.l[1]!.genre = 'coupfranc'; p.honneurs!.buts!.l[2]!.genre = 'lob'; return p; },
  troisbuts: () => { const p = faire.butannee!(); p.honneurs!.buts!.l[0]!.genre = 'tete'; p.honneurs!.buts!.l[1]!.genre = 'volee'; p.honneurs!.buts!.l[2]!.genre = 'lointain'; return p; },
  anciens: () => { const p = partie('honneurs', 6); jusqua(p, () => E.matchAnciens(p)); return p; },
  facture: () => { const p = partie('facture', 6); jusqua(p, () => E.factureEnMain(p)); p.tresor!.facture!.indices = ['compte', 'adresse', 'delai']; return p; },
  factures: () => { const p = faire.facture!(); p.tresor!.facture!.indices = ['compte', 'logo', 'faute']; p.tresor!.facture!.qui = 'maillots'; return p; },
  pret: () => { const p = partie('pret', 6); jusqua(p, () => E.pretPossible(p)); E.assurerVie(p).caisse = 300; return p; },
  rendre: () => { const p = faire.pret!(); E.emprunterAuxSupporters(p, .04, [0, 1, 2, 3]); E.assurerVie(p).caisse = 30_000; p.tresor!.pret!.rend = E.addDays(p.date, 5); return p; },
  tele: () => { for (let k = 0; ; k++) { const p = partie(`tele${k}`, 1); if (jusqua(p, () => E.teleMenace(p), 190)) return p; } },
  camera: () => { const p = faire.tele!(); E.deciderTele(p, 'tenir'); jusqua(p, () => E.cameraPossible(p), 60); return p; },
  serie: () => { for (let k = 0; ; k++) { const p = partie(`serie${k}`, 6); if (jusqua(p, () => E.serieProposee(p), 60)) return p; } },
  montage: () => { const p = faire.serie!(); E.repondreSerie(p, 'tout'); jusqua(p, () => E.montageDuJour(p), 90); return p; },
  gaffe: () => { const p = faire.montage!(); E.monterEpisode(p, E.montageDuJour(p)![0]!.id, 1, false); jusqua(p, () => E.montageDuJour(p), 90); return p; },
  concert: () => { for (let k = 0; ; k++) { const p = partie(`concert${k}`, 6); if (jusqua(p, () => E.concertPropose(p), 330)) { E.assurerVie(p).caisse = 20_000; return p; } } },
  soir: () => { const p = faire.concert!(); E.organiserConcert(p, 'rockeurs', true); jusqua(p, () => E.soirDeConcert(p), 70); return p; },
  scene: () => faire.soir!(),
  soirs: () => { const p = faire.concert!(); E.organiserConcert(p, 'fanfare', false); jusqua(p, () => E.soirDeConcert(p), 70); return p; },
  tapis: () => { const p = partie('tapis', 6); E.assurerStade(p).installations.terrain.niveau = 2; E.assurerVie(p).caisse = 200_000; return p; },
  papa: () => { for (let k = 0; ; k++) { const p = partie(`papa${k}`, 6); if (jusqua(p, () => E.papaDuJour(p), 300)) return p; } },
  telephone: () => { const p = faire.papa!(); E.repondrePapa(p, 'joue'); p.vies!.papa!.minute = 34; return p; },
  bebe: () => { const p = faire.papa!(); E.repondrePapa(p, 'part'); E.continuer(p); jusqua(p, () => E.bebeEnVisite(p)); return p; },
  jeune: () => { const p = partie('jeune', 6); jusqua(p, () => E.jeunePropose(p)); return p; },
  convoite: () => { for (let k = 0; ; k++) { const p = partie(`convoite${k}`, 5); if (jusqua(p, () => E.tractationEnCours(p), 300)) return p; } },
  dopage: () => { const p = partie('dopage', 6); jusqua(p, () => { const n = E.prochainRendezVous(p); return n?.date === p.date && p.matchs.length > 3; }); E.continuer(p); const l = p.squads[p.clubId]!; p.pendant = { controle: { date: p.date, joueurs: l.slice(0, 3), secret: { id: l[1]!, quoi: 'sirop' } } }; return p; },
  fugue: () => { const p = partie('chien', 7); jusqua(p, () => E.chienPropose(p)); E.repondreChien(p, 'Corner'); jusqua(p, () => E.chienDehors(p)); return p; },
};
for (const [nom, f] of Object.entries(faire)) if (!seul || seul.includes(nom)) writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(f()));
