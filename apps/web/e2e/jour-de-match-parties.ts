/** Parties arrêtées un jour de match à domicile, pour le parcours « jour de match ». Usage : node --experimental-strip-types … <dossier> */
import { writeFileSync } from 'node:fs';
import * as E from '../../../packages/engine/src/index.ts';
import { assurerStade, feuilleAControler, horairePossible, assurerVie, continuer, createPyramid, grandMatchDuJour, jourDeMatch, nouvellePartie, prochainRendezVous, takeoverCandidates, type Partie } from '../../../packages/engine/src/index.ts';

const dossier = process.argv[2]!;
for (const [nom, niv, mode, grand] of [['village', 8, 'president', true], ['total', 6, 'total', false], ['pro', 1, 'president', true]] as const) {
  graines: for (const g of ['a', 'b', 'c', 'd']) {
    const pyramid = createPyramid(`jdm-${g}`), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
    const p = nouvellePartie({ seed: `jdm-${g}`, presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode, bacASable: false, pyramid, guide: false });
    for (let i = 0; i < 200; i++) {
      if (p.matchs.length > 1 && jourDeMatch(p) && prochainRendezVous(p)?.homeId === p.clubId && (!grand || grandMatchDuJour(p))) { const v = assurerVie(p); if (!v.sponsors.some((x) => !x.nature)) v.sponsors.push({ id: 'e2e', nom: 'Boulangerie Test', montant: 500, saison: p.pyramid.year }); writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(p)); break graines; }
      continuer(p);
    }
  }
}
// La veille d'un match de coupe qui finira aux tirs au but.
for (let g = 0; g < 12; g++) {
  const pyramid = createPyramid(`tab-${g}`), s = Object.values(pyramid.series).find((x) => x.level === 8)!, p = nouvellePartie({ seed: `tab-${g}`, presidentNom: 'Test', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false });
  let trouve = false;
  for (let i = 0; i < 40 && !trouve; i++) { const avant = JSON.stringify(p), m = continuer(p).match; if (m?.result.penalties?.kicks) { writeFileSync(`${dossier}/coupe.json`, avant); trouve = true; } }
  if (trouve) break;
}
// Un jour où le délégué a un doute sur la feuille, et une semaine où l'heure du prochain match peut changer.
for (const [nom, pret] of [['feuille', (p: Partie) => jourDeMatch(p) && prochainRendezVous(p)?.homeId === p.clubId && !!feuilleAControler(p)], ['horaire', (p: Partie) => { const n = prochainRendezVous(p); return !!n && !n.coupe && horairePossible(p)?.adversaire === n.awayId; }]] as const) {
  const pyramid = createPyramid('visiteurs'), s = Object.values(pyramid.series).find((x) => x.level === 8)!, p = nouvellePartie({ seed: 'visiteurs', presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false });
  assurerStade(p).installations.eclairage.niveau = 1;
  for (let i = 0; i < 300; i++) { if (pret(p)) { writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(p)); break; } continuer(p, 1); }
}
// Le direct : une panne de courant, un huis clos, une webradio à lancer, la dernière journée au micro.
{
  const partie = (seed: string, niv: number) => { const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!; return nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false }); };
  const garder = (nom: string, p: Partie) => writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(p));
  const chez = (p: Partie) => jourDeMatch(p) && prochainRendezVous(p)!.homeId === p.clubId && !prochainRendezVous(p)!.coupe;
  graines: for (let g = 0; g < 30; g++) {
    const p = partie(`p${g}`, 8);
    for (let i = 0; i < 90; i++) {
      const lampes = assurerStade(p).installations.eclairage; lampes.niveau = Math.max(1, lampes.niveau); lampes.etat = 20;
      if (chez(p) && E.pannePrevue(p, prochainRendezVous(p)!) !== null && E.ouvrirTableau(p, prochainRendezVous(p)!).circuits.some((c) => c.grille)) { garder('panne', p); break graines; }
      continuer(p);
    }
  }
  const d = partie('d182', 8), fin = d.pyramid.rounds[d.seriesId]!.length;
  for (let i = 0; i < 500; i++) { if (jourDeMatch(d) && !prochainRendezVous(d)!.coupe && E.prochainMatch(d)?.round === fin) { E.lancerRadio(d, E.candidatsRadio(d)[0]!.id); garder('derniere', d); break; } continuer(d); }
  const h = partie('h182', 3); while (h.matchs.length < 4) continuer(h);
  for (let i = 0; i < 80 && !h.huisClos; i++) { E.sanctionHuisClos(h, 'des jets de projectiles vers le banc adverse', 2); if (!h.huisClos) continuer(h, 1); }
  garder('huis', h); for (let i = 0; i < 60 && !(chez(h) && E.aHuisClos(h, prochainRendezVous(h)!.awayId)); i++) continuer(h, 1); garder('huisjour', h);
  const r = partie('r182', 8); while (!E.radioAProposer(r) || jourDeMatch(r)) continuer(r, 1); garder('radio', r);
  // Le public : une fan-zone à préparer, des gobelets à choisir, un club professionnel tiré en coupe.
  const z = partie('z183', 8); for (let i = 0; i < 300 && !(E.fanzonePossible(z) && !jourDeMatch(z)); i++) continuer(z, 1); garder('fanzone', z);
  const o = partie('g183', 8); for (let i = 0; i < 300 && (!E.gobeletsAProposer(o) || jourDeMatch(o) || E.equipeAuBar(o)); i++) continuer(o, 1); garder('gobelets', o);
  const c = partie('c183', 5); for (let i = 0; i < 300 && !E.prochainMatchCoupe(c); i++) continuer(c, 1);
  const tire = E.prochainMatchCoupe(c)!; tire.paire.home = c.clubId; tire.paire.away = Object.values(c.pyramid.series).find((x) => x.level === 1)!.clubIds[3]!; garder('grandecoupe', c);
  // L'équipe : un joueur dont l'ami est parti.
  const eq = partie('e185', 8); for (let i = 0; i < 60 || jourDeMatch(eq); i++) continuer(eq, 1); eq.groupes!.suivre = { id: eq.squads[eq.clubId]![5]!, parti: 'x', jusqua: E.addDays(eq.date, 20) }; garder('equipe', eq);
  // Les recrues : la journée de détection, puis un joueur suivi et un tuyau.
  const rc = partie('r186', 8); for (let i = 0; i < 4; i++) continuer(rc, 1); delete (rc as { visite?: unknown }).visite; garder('detection', rc);
  E.prospecter(rc); E.faireSuivre(rc, E.assurerMercato(rc).candidats[0]!.playerId); for (let i = 0; i < 14; i++) continuer(rc, 1); garder('suivi', rc);
  for (let i = 0; i < 120 && (!E.tuyauEnCours(rc) || jourDeMatch(rc) || E.equipeAuBar(rc)); i++) continuer(rc, 1); garder('tuyau', rc);
  // Le mercato : un joueur en vente, une table à trois, le dernier soir et les recrues en juin.
  const mc = partie('l187', 8); for (let i = 0; i < 4; i++) continuer(mc, 1); delete (mc as { visite?: unknown }).visite; E.assurerVie(mc).caisse = 15_000; E.prospecter(mc);
  const vendu = mc.squads[mc.clubId]![3]!; E.mettreEnVente(mc, vendu, E.valeurAffaire(mc, vendu)); for (let i = 0; i < 30 && !E.offresListe(mc).length; i++) continuer(mc, 1);
  E.assurerMercato(mc).candidats[0]!.convoite = Object.values(mc.pyramid.series).find((s) => s.level === 8)!.clubIds.find((x) => x !== mc.clubId)!; garder('mercato', mc);
  for (let i = 0; i < 200 && !E.soirPossible(mc); i++) continuer(mc, 1); garder('soir', mc); for (const c of [...E.assurerMercato(mc).candidats].slice(0, 3)) E.proposer(mc, c.playerId, 'rotation', true); if (!mc.affaires?.recrues.length) { E.prospecter(mc); for (const c of [...E.assurerMercato(mc).candidats]) E.proposer(mc, c.playerId, 'rotation', true); }
  for (let i = 0; i < 700 && !(E.bilanAVoirRecrues(mc) && !jourDeMatch(mc)); i++) continuer(mc, 1); garder('recrues', mc);
  // Le vestiaire : deux joueurs pour un numéro, le souper du vendredi, un conseil de discipline.
  const cb = partie('l188', 8); for (let i = 0; i < 4; i++) continuer(cb, 1); delete (cb as { visite?: unknown }).visite; E.assurerVie(cb).caisse = 15_000; for (let i = 0; i < 60 && !(E.conflitEnCours(cb) && !jourDeMatch(cb)); i++) continuer(cb, 1); garder('cabine', cb);
  for (let i = 0; i < 90 && !(E.repasPossible(cb) && !jourDeMatch(cb)); i++) continuer(cb, 1); E.assurerCabine(cb).conseil = { id: E.monEffectif(cb)[4]!.id, faute: 'rouge', date: cb.date }; garder('souper', cb);
  // Le corps : une visite médicale, l'hôpital et un retour de blessure, puis un dernier match.
  const cl = partie('l189', 8); for (let i = 0; i < 4; i++) continuer(cl, 1); delete (cl as { visite?: unknown }).visite; E.assurerVie(cl).caisse = 15_000; for (let i = 0; i < 8; i++) { delete E.assurerMercato(cl).prospections; delete E.assurerMercato(cl).dernierePropection; E.prospecter(cl); }
  { const c = E.assurerMercato(cl).candidats; E.assurerMercato(cl).candidats = [c.find((x) => ['genou', 'cheville', 'cuisse'].includes(E.faiblesseDe(cl, x.playerId) ?? ''))!]; } garder('medical', cl);
  for (let i = 0; i < 80 && (cl.date.slice(5) < '08-20' || jourDeMatch(cl)); i++) continuer(cl, 1); { const l = E.monEffectif(cl); l[3]!.injuryDays = 90; l[6]!.injuryDays = 30; E.cliniqueJour(cl); l[6]!.injuryDays = 6; } garder('soins', cl); E.monEffectif(cl).forEach((j) => { j.injuryDays = 0; });
  for (let i = 0; i < 700 && cl.date.slice(5) !== '04-02'; i++) continuer(cl, 1); E.assurerMercato(cl).departs = [{ playerId: E.monEffectif(cl).sort((a, b) => (a.birthDate < b.birthDate ? -1 : 1))[0]!.id, raison: 'fin de carrière' }]; for (let i = 0; i < 90 && !E.adieuDuJour(cl); i++) continuer(cl, 1); garder('adieu', cl);
  // La semaine des joueurs : la côte de juillet, un emploi chez un partenaire, le patron, les voitures, la mi-temps en nationale.
  const mt = partie('l190', 8); for (let i = 0; i < 4; i++) continuer(mt, 1); delete (mt as { visite?: unknown }).visite; for (let i = 0; i < 30 && !E.seanceDEte(mt); i++) continuer(mt, 1); { const v = E.assurerVie(mt); v.caisse = 15_000; v.sponsors.push({ id: 'garage', nom: 'Garage Lenoir', montant: 600, saison: mt.pyramid.year, jusqua: mt.pyramid.year + 2, depuis: mt.pyramid.year }); } for (let i = 0; i < 3; i++) { delete E.assurerMercato(mt).prospections; delete E.assurerMercato(mt).dernierePropection; E.prospecter(mt); } garder('cote', mt);
  let route = false, patron = false; for (let i = 0; i < 250 && !(route && patron); i++) { if (!route && E.parkingDuJour(mt)) { route = true; garder('parking', mt); } if (!patron && E.patronAVoir(mt) && !E.alHopital(mt) && !jourDeMatch(mt)) { patron = true; garder('patron', mt); } continuer(mt, 1); }
  const sp = partie('l190', 4); for (let i = 0; i < 4; i++) continuer(sp, 1); delete (sp as { visite?: unknown }).visite; E.assurerVie(sp).caisse = 90_000; garder('semipro', sp);
  // Les racines : un joueur venu de loin, la rue, le mercredi des enfants, le préparateur mental.
  const ra = partie('l191', 8); for (let i = 0; i < 4; i++) continuer(ra, 1); delete (ra as { visite?: unknown }).visite; for (let i = 0; i < 120 && ra.date.slice(5) < '09-07'; i++) continuer(ra, 1); { const j = E.monEffectif(ra)[5]!; j.nationality = 'Balkans'; E.arriveDeLoin(ra, j.id); } garder('racines', ra);
  E.confierEnfants(ra, E.monEffectif(ra)[7]!.id, 'U9'); for (let i = 0; i < 30 && !(E.mercrediAVoir(ra) && !jourDeMatch(ra)); i++) continuer(ra, 1); garder('mercredi', ra);
  const mp = partie('l191', 1); for (let i = 0; i < 4; i++) continuer(mp, 1); delete (mp as { visite?: unknown }).visite; garder('mental', mp);
  // Le staff : candidats, mur, cours de secours, dispute et stagiaire ; puis un lundi et un malaise.
  const st = partie('l192', 8); for (let i = 0; i < 4; i++) continuer(st, 1); delete (st as { visite?: unknown }).visite; E.assurerVie(st).caisse += 20_000; E.chercherStaff(st, 'entraineur'); for (let i = 0; i < 9 && jourDeMatch(st); i++) continuer(st, 1);
  { const v = E.assurerVieStaff(st); v.candidatStage = { id: 'stage-x', nom: 'Léa Collard', gout: 'soins', depuis: st.date }; v.desaccord = { sujet: 'jeune', date: st.date, pole: (['jeunes', 'benevoles', 'secretariat'] as const).find((x) => E.responsableDe(st, x))!, joueur: E.monEffectif(st)[4]!.id }; garder('staff', st); delete v.candidatStage; delete v.desaccord; }
  for (let i = 0; i < 40 && !E.lundiPossible(st); i++) continuer(st, 1); E.acheterAppareil(st); E.coeurClub(st)!.malaise = st.date; garder('lundi', st);
  // Les décisions qui restent : une cellule d'analyse votée avant qu'elle existe pour de bon, puis un village plein de projets et une réunion.
  const ce = partie('l195', 1); for (let i = 0; i < 4; i++) continuer(ce, 1); delete (ce as { visite?: unknown }).visite; E.assurerComite(ce).decisions.push({ date: E.addDays(ce.date, -40), sujet: 'donnees', titre: 'Créer une cellule d’analyse de données', adopte: true, pour: 5, contre: 1, president: 'pour' }); delete ce.acquis; delete ce.acquisRattrapes; garder('cellule', ce);
  const pj = partie('l196', 8); E.assurerVie(pj).caisse += 30_000; for (let i = 0; i < 200 && !(E.assurerComite(pj).reunion?.points.some((x) => E.ouvertPar(x.sujet)) && !jourDeMatch(pj)); i++) continuer(pj, 1); delete (pj as { visite?: unknown }).visite;
  for (const id of ['muscu', 'repasJeudi', 'marquoir', 'fanfare', 'musee', 'potager', 'jeunesArbitres', 'covoiturage', 'journalClub', 'kineLundi', 'robot', 'defibrillateur', 'echarpes', 'camp'] as const) E.acquerir(pj, id, 'Essai').vu = true; garder('projets', pj);
  // Les gamins : le samedi matin, les voitures du vendredi et un mot à dire, la Saint-Nicolas.
  const ga = partie('l193', 8); for (let i = 0; i < 4; i++) continuer(ga, 1); delete (ga as { visite?: unknown }).visite; E.assurerVie(ga).caisse += 20_000; const jusque = (f: () => unknown) => { for (let i = 0; i < 300 && !f(); i++) continuer(ga, 1); };
  jusque(() => E.samediPossible(ga)); garder('samedi', ga); jusque(() => E.trajetEnCours(ga)); { const l = E.assurerGamins(ga).liste, g = l[1]!; for (const x of l) delete x.souci; g.souci = { quoi: 'peur', date: ga.date }; garder('voitures', ga); delete g.souci; } jusque(() => E.nicolasPossible(ga)); garder('nicolas', ga);
  // Les écoles du club : l'éveil du samedi, le mercredi des filles et des gardiens, puis l'album d'autocollants.
  const ec = partie('l194', 8); for (let i = 0; i < 4; i++) continuer(ec, 1); delete (ec as { visite?: unknown }).visite; E.assurerVie(ec).caisse += 20_000; const attendre = (f: () => unknown) => { for (let i = 0; i < 300 && !f(); i++) continuer(ec, 1); };
  E.ouvrirEveil(ec); E.ouvrirFilles(ec); attendre(() => E.seanceEveilPossible(ec)); garder('eveil', ec); E.ouvrirGants(ec); attendre(() => E.mercrediGants(ec)); garder('mercredis', ec); attendre(() => E.albumPossible(ec)); garder('album', ec);
  // Les jeunes hors du terrain : les devoirs du jeudi, un parent qui crie, l'invitation de Pâques, le lavage, puis le départ.
  const je = partie('l195', 8); for (let i = 0; i < 4; i++) continuer(je, 1); delete (je as { visite?: unknown }).visite; E.assurerVie(je).caisse += 20_000; const guetter = (f: () => unknown) => { for (let i = 0; i < 300 && !f(); i++) continuer(je, 1); };
  E.ouvrirDevoirs(je); guetter(() => E.jeudiDevoirs(je)); garder('devoirs', je); E.signerParents(je, ['arbitre', 'coach', 'ligne']); guetter(() => E.incidentParent(je)); garder('parents', je); guetter(() => E.invitationPaques(je)); garder('paques', je); E.accepterTournoi(je, 'espagne', 60); guetter(() => E.lavagePossible(je)); garder('lavage', je); guetter(() => E.departTournoi(je)); garder('tournoi', je);
  // Le site : la tonte avant un match à domicile, puis un samedi de chantier avec les bénévoles.
  const am = partie('l195', 8); for (let i = 0; i < 4; i++) continuer(am, 1); delete (am as { visite?: unknown }).visite; E.assurerVie(am).caisse += 400_000; const veiller = (f: () => unknown) => { for (let i = 0; i < 300 && !f(); i++) continuer(am, 1); };
  veiller(() => E.tonteAFaire(am)); garder('tonte', am); for (const b of E.assurerVie(am).benevoles) b.motivation = 80; while (E.assurerVie(am).benevoles.length < 6) E.assurerVie(am).benevoles.push({ id: `renfort${E.assurerVie(am).benevoles.length}`, nom: 'Jo Lambert', role: 'terrain', motivation: 80 });
  E.lancerProjet(am, 'tribune', true); for (const x of E.projetsEnCours(am)) { x.subside = 0; x.fin = am.date; } veiller(() => E.chantierDuSamedi(am)); garder('chantier', am);
  // Les rendez-vous du club : le souper, les gaufres dont on se lasse, la marche gourmande, puis la brocante.
  const ag = partie('l195', 8); for (let i = 0; i < 4; i++) continuer(ag, 1); delete (ag as { visite?: unknown }).visite; E.assurerVie(ag).caisse += 40_000; const patienter = (f: () => unknown) => { for (let i = 0; i < 400 && !f(); i++) continuer(ag, 1); };
  const motiver = () => { const l = E.assurerVie(ag).benevoles; while (l.length < 8) l.push({ id: `aide${l.length}`, nom: 'Jo Lambert', role: 'terrain', motivation: 80 }); for (const b of l) b.motivation = 80; }; motiver();
  patienter(() => E.obstacleVente(ag) === null); const so = structuredClone(ag); E.organiserEvenement(so, 'souper'); garder('banquet', so); E.lancerVente(ag, 'gaufres', 30); patienter(() => E.vendeursLas(ag).length); garder('cartons', ag);
  patienter(() => ag.date.slice(5) >= '04-20' && ag.date.slice(5) < '05-05'); motiver(); garder('brocante', ag); E.preparerMarche(ag, 28); patienter(() => E.marcheDuJour(ag)); garder('gourmande', ag);
  // L'hiver au clubhouse, la salle prêtée et le jogging.
  const hv = partie('l195', 8); for (let i = 0; i < 4; i++) continuer(hv, 1); delete hv.visite; const jusquA = (q: typeof hv, f: () => unknown) => { for (let i = 0; i < 400 && !f(); i++) continuer(q, 1); };
  jusquA(hv, () => E.obstacleVeillee(hv, 'cartes') === null && !jourDeMatch(hv)); garder('hiverplan', hv);
  for (const [nom, jeu] of [['tapis', 'cartes'], ['quizclub', 'quiz'], ['boulier', 'bingo']] as const) { const q = structuredClone(hv); E.prevoirVeillee(q, jeu, jeu === 'bingo' ? ['jambon', 'tarte', 'fleurs'] : []); jusquA(q, () => E.veilleeDuJour(q)); garder(nom, q); }
  jusquA(hv, () => E.demandeEnCours(hv)); garder('demandesalle', hv); E.repondreLocation(hv, 150); jusquA(hv, () => E.etatDesLieux(hv)); if (hv.veillees?.location) hv.veillees.location.degats = ['verre', 'porte']; garder('lendemain', hv);
  assurerVie(hv).commune.relation = 70; jusquA(hv, () => E.obstacleJogging(hv) === null); E.preparerJogging(hv, 5, null); jusquA(hv, () => E.joggingDuJour(hv)); garder('foulees', hv);
  // Posé au club : le contrôleur du bar, l'été sec, puis l'ouverture du padel.
  const ps = partie('l195', 8); for (let i = 0; i < 4; i++) continuer(ps, 1); delete ps.visite; assurerVie(ps).caisse += 60_000; garder('poser', ps);
  { const q = structuredClone(ps); jusquA(q, () => E.controleAttendu(q)); garder('controleur', q); } { const q = structuredClone(ps); jusquA(q, () => E.terrainSec(q) && !jourDeMatch(q)); garder('arrosoir', q); }
  E.construirePadel(ps, { place: 'maisons', mur: true, soir: true, prix: 26, credit: true }); jusquA(ps, () => E.inaugurationPadel(ps) && !jourDeMatch(ps)); garder('padel', ps);
  // Protéger le club : rien de posé, puis une nuit où l'alarme sonne.
  const pg = partie('l200', 8); for (let i = 0; i < 4; i++) continuer(pg, 1); delete pg.visite; assurerVie(pg).caisse += 60_000; garder('proteger', pg);
  E.poserAlarme(pg); E.poserCameras(pg); jusquA(pg, () => E.nuitAgitee(pg)); garder('veille', pg);
  // Les commerçants et leurs patrons : la rue, la table du cercle, puis les penaltys de mai.
  const cm = partie('l201', 8); for (let i = 0; i < 4; i++) continuer(cm, 1); delete cm.visite; assurerVie(cm).caisse += 6000; { const s = assurerVie(cm).sponsors; while (s.length < 6) s.push({ ...structuredClone(s[0]!), id: `x${s.length}`, nom: `Maison ${s.length}` }); } garder('commerces', cm);
  for (const c of E.rueCommercante(cm).slice(0, 3)) c.avantage = true; E.fonderCercle(cm, 180); jusquA(cm, () => E.tablePossible(cm) && !jourDeMatch(cm)); garder('cercle', cm); jusquA(cm, () => E.obstacleJournee(cm) === null && !jourDeMatch(cm)); garder('journeesponsors', cm);
  // La garde-robe : rien de cousu, des colis à préparer, un match en tenue d'époque, puis la vente du lendemain.
  const gr = partie('l201', 8); for (let i = 0; i < 4; i++) continuer(gr, 1); delete gr.visite; assurerVie(gr).caisse += 9000; garder('exterieur', gr); { const s = E.assurerSupporters(gr).boutique.stock; s.bonnet = 30; s.mug = 40; s.maillot = 30; } E.ouvrirWeb(gr, true); jusquA(gr, () => E.colisAPreparer(gr).length > 0); garder('colis', gr);
  E.commanderRetro(gr, 1988); jusquA(gr, () => E.venteRetroOuverte(gr) !== null); garder('venteretro', gr);
  // Le kop : la doyenne ou un meneur demande quelque chose ; la tribune n'a pas encore de nom.
  const kp = partie('l201', 8); for (let i = 0; i < 4; i++) continuer(kp, 1); delete kp.visite; assurerVie(kp).caisse += 9000; { const s = E.assurerSupporters(kp); s.noyau = 60; s.humeur = 60; } E.fonderClubSupporters(kp, 'Les Fidèles'); jusquA(kp, () => E.demandeKop(kp) !== null && !jourDeMatch(kp)); garder('kop', kp);
  // La mémoire et l'entraide : un musée vide, un centenaire, le printemps, un salon, une collecte, une crue.
  const sv = partie('l201', 8); for (let i = 0; i < 4; i++) continuer(sv, 1); delete sv.visite; assurerVie(sv).caisse += 12000; garder('musee', sv);
  { const q = structuredClone(sv); q.entraide = { crue: { date: q.date } }; garder('crue', q); } { const q = structuredClone(sv); q.entraide = { sang: { poches: 0, habitues: 0, accord: { jour: q.date, salle: 'toute' } } }; garder('sang', q); }
  { const q = structuredClone(sv); jusquA(q, () => q.date.slice(5) >= '03-15' && q.date.slice(5) < '04-05' && !jourDeMatch(q)); garder('menage', q); jusquA(q, () => E.anniversaireOuvert(q) !== null && !jourDeMatch(q)); garder('anniversaire', q); }
  // Le lundi : le journal avec un élu et un ancien, l'ancien entraîneur en face, l'ancien à la main courante, puis sans club.
  {
    const lu = partie('l201', 8), jusque = (q: Partie, f: () => unknown) => { for (let i = 0; i < 400 && !f(); i++) { continuer(q, 1); delete q.visite; } }; jusque(lu, () => lu.date.slice(5) >= '10-10' && E.weekday(lu.date) === 1 && lu.lundi?.journee?.notes.length); assurerVie(lu).caisse += 9000;
    const ids = lu.squads[lu.clubId]!, ancien = (i: number, etat: 'joue' | 'libre') => { const j = lu.players[ids[i]!]!; return { id: `x${i}`, nom: `${j.firstName} ${j.lastName}`, poste: 'ST', naissance: j.birthDate, force: 8, club: 'Huy', niveau: 7, depuis: E.addDays(lu.date, -200), matchs: 7, buts: 3, etat, faits: [{ date: E.addDays(lu.date, -9), texte: 'Un but pour Huy' }], joueur: { ...structuredClone(j), id: `x${i}` } } as NonNullable<Partie['lundi']>['anciens'][number]; };
    lu.lundi!.anciens = [ancien(4, 'joue')]; const n = lu.lundi!.journee!.notes.find((x) => x.ligne === 'attaque')!, e = lu.players[ids[9]!]!; Object.assign(n, { id: e.id, nom: `${e.firstName} ${e.lastName}`, club: lu.clubId }); garder('gazettelundi', lu);
    { const q = structuredClone(lu); q.lundi!.anciens[0]!.etat = 'libre'; garder('casier', q); }
    { const q = structuredClone(lu), r = E.prochainMatch(q)!; q.lundi!.rival = { nom: 'Roger Lambert', clubId: r.homeId === q.clubId ? r.awayId : r.homeId, competence: 9, style: 0, depuis: q.date, juste: 0 }; jusque(q, () => E.ancienCoachEnFace(q)); garder('coachrival', q); }
    { const q = structuredClone(lu); jusque(q, () => { const x = prochainRendezVous(q); return x && x.date === q.date && x.homeId === q.clubId; }); q.lundi!.visite = { id: 'x4', date: q.date }; garder('passage', q); }
  }
  // Voir loin : rien de choisi au départ, puis un cap en route, des jetons versés et un stade qui a changé.
  {
    const vl = partie('l201', 8); for (let i = 0; i < 5; i++) { continuer(vl, 1); delete vl.visite; } assurerVie(vl).caisse += 15_000; garder('cap', vl);
    E.fixerCap(vl, 'village'); E.fixerBudget(vl, { equipe: 3, jeunes: 4, stade: 2, fetes: 1 }); for (let i = 0; i < 200 && vl.date < '2026-12-15'; i++) { continuer(vl, 1); delete vl.visite; if (vl.date > '2026-10-10') assurerStade(vl).installations.buvette.niveau = 2; } garder('film', vl);
  }
  // Autour de nous : un club ferme, un samedi sans arbitres, puis une série refaite et coupée en deux.
  {
    const vz = partie('v2', 8); for (let i = 0; i < 4; i++) { continuer(vz, 1); delete vz.visite; } assurerVie(vz).caisse += 5000; const c = vz.pyramid.clubs[E.voisinsProches(vz, 1)[0]!]!;
    { const q = structuredClone(vz); q.voisinage = { aspects: {}, fermeture: { id: c.id, nom: c.short, couleurs: [...c.colors], date: q.date } }; garder('orphelins', q); } { const q = structuredClone(vz); q.voisinage = { aspects: {}, greve: { date: q.date, annee: 2026 } }; garder('sifflet', q); }
    const rf = partie('r1', 6); assurerVie(rf).caisse += 90_000; for (let i = 0; i < 400 && rf.pyramid.year === 2026; i++) { continuer(rf); delete rf.comite?.fin; } for (let i = 0; i < 4; i++) continuer(rf, 1); delete rf.visite; delete rf.soiree; rf.bilanAVoir = false; garder('divisions', rf);
  }
  // Au-delà du club : un voisin à visiter, un collectionneur, une valise, un trophée.
  {
    const hz = partie('v2', 8); for (let i = 0; i < 4; i++) { continuer(hz, 1); delete hz.visite; } assurerVie(hz).caisse += 50_000; garder('voisin', hz);
    { const q = structuredClone(hz); q.horizon = { visites: {}, idees: {}, curieux: { date: q.date, nom: 'Klaus', de: 'Dortmund' } }; garder('curieux', q); }
    const vl = partie('h3', 1); vl.date = '2026-09-18'; E.horizonJour(vl); delete vl.visite; garder('valise', vl);
    const tr = partie('h4', 8); for (let i = 0; i < 300 && tr.date < '2027-05-21'; i++) continuer(tr); delete tr.visite; delete tr.soiree; tr.bilanAVoir = false; const c0 = tr.horizon!.trophee!.candidats[0]!, id = tr.squads[tr.clubId]![3]!, j = tr.players[id]!; Object.assign(c0, { id, nom: `${j.firstName} ${j.lastName}`, club: 'Nous', clubId: tr.clubId, nous: true, buts: 40 }); garder('trophee', tr);
  }
  // La fédération et la relève.
  {
    const sg = partie('v2', 8); for (let i = 0; i < 4; i++) { continuer(sg, 1); delete sg.visite; } assurerVie(sg).caisse += 50_000; sg.historique = [2024, 2025].map((annee) => ({ annee, clubId: sg.clubId, serie: 'P3', position: 3, points: 40, buteur: null }) as never);
    { const q = structuredClone(sg); q.date = '2027-04-12'; garder('election', q); } { const q = structuredClone(sg); q.date = '2027-05-12'; q.siege = { mandat: { jusqua: 2027 } }; garder('texte', q); } garder('releve', sg);
    { const q = structuredClone(sg); E.choisirReleve(q, 'ecole'); E.confierCle(q, 'caisse'); q.siege!.releve!.cles.caisse = '2026-05-01'; garder('echarpe', q); }
  }
  // Un grand club : ses U23, son salon, ses voyages.
  {
    const pyramid = createPyramid('v2'), id = takeoverCandidates(pyramid, Object.values(pyramid.series).find((x) => x.level === 1)!.id).find((c) => Object.values(pyramid.clubs).some((x) => x.reserveOf === c.id && Object.values(pyramid.series).some((s) => s.clubIds.includes(x.id))))!.id;
    const gr = nouvellePartie({ seed: 'v2', presidentNom: 'Président Test', titre: 'Président', clubId: id, mode: 'president', bacASable: false, pyramid }); garder('u23', gr);
    { const q = structuredClone(gr), e = q.europe!.matchs[0]!; e.domicile = false; q.date = E.addDays(e.date, -1); garder('escale', q); }
    { const q = structuredClone(gr); for (let i = 0; i < 120 && !E.soireeSalon(q); i++) { delete q.visite; delete q.accueil; continuer(q, 1); const m = E.prochainRendezVous(q); if (m && m.homeId === q.clubId && i % 2) q.date = m.date; } garder('salonvip', q); }
  }
  // Un club français de district.
  {
    const pyramid = E.creerPyramideFrance('fr'), fr = nouvellePartie({ seed: 'fr', presidentNom: 'Camille', titre: 'Présidente', clubId: 'fr-maroilles', mode: 'president', bacASable: false, pyramid, guide: false });
    for (let i = 0; i < 5; i++) { continuer(fr, 1); delete fr.visite; } garder('france', fr);
  }
  // Un second site, et un nouveau stade.
  {
    const na = partie('v2', 4); for (let i = 0; i < 4; i++) { continuer(na, 1); delete na.visite; } assurerVie(na).caisse += 900_000; assurerVie(na).commune.relation = 70; garder('centre', na); garder('maquette', na);
    { const q = structuredClone(na); E.choisirArene(q, 'sortie', 'chaudron'); E.signerArene(q, ['commune', 'banque']); garder('voisinage', q); for (const r of E.LISTE_RIVERAINS) E.repondreRiverain(q, r, true); q.arene!.etape = 'demenage'; garder('camion', q); }
  }
  // Devant le stade : le vieux fidèle arrêté aux marches ; et un match de Pro League où la vidéo intervient tôt.
  const dv = partie('d184', 8); for (let i = 0; i < 300 && !(E.abordsAProposer(dv) && !jourDeMatch(dv)); i++) continuer(dv, 1); assurerVie(dv).caisse += 20_000; garder('devant', dv);
  E.lancerOuvrage(dv, 'rampe', false); E.lancerOuvrage(dv, 'places', false); for (let i = 0; i < 40 && !E.fideleASaluer(dv); i++) continuer(dv, 1); garder('retour', dv);
  chercher: for (const g of ['a', 'b', 'c']) { const q = partie(`v184${g}`, 1); for (let i = 0; i < 200; i++) { const avant = jourDeMatch(q) ? JSON.stringify(q) : null; continuer(q, 1); const m = q.matchs.at(-1), x = avant && m ? E.revuesVideo(q, m)[0] : null; if (x && x.minute < 16) { writeFileSync(`${dossier}/video.json`, avant!); break chercher; } } }
}
