/**
 * Boucle de jeu de la nouvelle partie : création, bouton Continuer, matchs du club, fin de saison.
 */
import { racinesJour } from './racines.ts';
import { gaminsJour, gaminsNouvelleSaison } from './gamins.ts';
import { ecolesJour, ecolesNouvelleSaison } from './ecoles.ts';
import { agapesJour, rendezVousDuJour } from './agapes.ts';
import { rendezVousVeillee, veilleesJour } from './veillees.ts';
import { installesJour, rendezVousInstalles } from './installes.ts';
import { mainsJour, rendezVousMains } from './mains.ts';
import { confidencesJour, rendezVousConfidences } from './confidences.ts';
import { rendezVousVies, viesJour } from './vies.ts';
import { dehorsJour } from './dehors.ts';
import { plateauJour } from './plateau.ts';
import { tresorJour } from './tresor.ts';
import { garderBeauxButs, honneursJour } from './honneurs.ts';
import { finDuMatchArrete, pendantApresMatch, pendantJour, rendezVousPendant } from './pendant.ts';
import { avantApresMatch, avantJour, rendezVousAvant } from './avantmatch.ts';
import { protegeJour, rendezVousProtege } from './protege.ts';
import { commercesJour, rendezVousCommerces } from './commerces.ts';
import { garderobeJour, rendezVousGarderobe } from './garderobe.ts';
import { kopJour } from './kop.ts';
import { rendezVousSouvenirs, souvenirsJour } from './souvenirs.ts';
import { capJour } from './cap.ts';
import { horizonJour } from './horizon.ts';
import { siegeJour } from './siege.ts';
import { sortiesJour } from './sorties.ts';
import { centreJour } from './centre.ts';
import { areneJour } from './arene.ts';
import { clubQuiPart, voisinageFinSaison, voisinageJour } from './voisinage.ts';
import { lundiJour, noterJournee } from './lundi.ts';
import { entraideJour, rendezVousEntraide } from './entraide.ts';
import { amenagementJour } from './amenagement.ts';
import { jeunesseJour, jeunesseNouvelleSaison } from './jeunesse.ts';
import { acquisJour, levier, rattraperAcquis } from './acquis.ts';
import { staffvieApresMatch, staffvieJour } from './tablee.ts';
import { dateDuMatch } from './horaire.ts';
import { resumerAilleurs, type MatchAilleurs } from './ailleurs.ts';
import { radioApresMatch } from './radio.ts';
import { stadeLoue } from './grandstade.ts';
import { tireursDuClub } from './tireurs.ts';
import { feuilleApresMatch, feuilleJour } from './feuille.ts';
import { arbitreApresMatch, severiteArbitre } from './arbitres.ts';
import { choisirPasse } from './personnage.ts';
import { courbePlace, courbesJour } from './courbes.ts';
import { villageJour } from './village.ts';
import { rivaliteApresMatch, rivalitesNouvelleSaison } from './rivalites.ts';
import { memoireApresMatch, memoireFinSaison, retourAncien } from './memoire.ts';
import { preparerSoiree, tenirPromesse } from './soiree.ts';
import { apresMatchDomicile, avantCoupEnvoi, preparerJourMatch } from './jourdematch.ts';
import { mondeFinSaison, mondeJour } from './monde.ts';
import { placesJour } from './places.ts';
import { enPro } from './grandclub.ts';
import { businessJour, vendreSaison } from './business.ts';
import { dettesJour } from './dettes.ts';
import { impotJour, impotNouvelleSaison } from './partage.ts';
import { apresMatchEurope, europeNouvelleSaison, libelleEurope, prochainMatchEurope, qualificationEurope, type MatchEurope } from './europe.ts';
import { histoiresJour } from './histoires.ts';
import { Rng } from '../rng.ts';
import { simulateMatch } from '../match/engine.ts';
import { FORMATIONS, isAvailable } from '../match/lineup.ts';
import { generatePlayer } from '../world/generate.ts';
import { bindWorld } from '../world/context.ts';
import { addDays, weekday } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Club, Player, Position, World } from '../world/types.ts';
import { createPyramid, seriesOf } from '../pyramid/build.ts';
import { placerClubsPro } from '../pyramid/positionsPro.ts';
import { ajouterProvinces } from '../pyramid/complement.ts';
import { PROVINCE_NAMES } from '../pyramid/types.ts';
import { enFrance, garderLigues } from '../pyramid/france.ts';
import { applySeasonMoves, estFusionne, retirerClub, upCount } from '../pyramid/moves.ts';
import { lastRoundDate, playLightUntil, scheduleSeason, seriesTable } from '../pyramid/season.ts';
import type { Pyramid } from '../pyramid/types.ts';
import { ECHELLE, echelleBelge, echelleSalaires, lierMesure, mesureFrance } from './mesure.ts';
import type { Avance, MatchJoue, ModeGestion, Partie } from './types.ts';
import { PARTIE_VERSION } from './types.ts';
import { appliquerCauserie, assurerTerrain, bonusCohesion, compositionAuto, compositionDuMatch, effetMiTemps, entrainementDuJour, SOIRS } from './terrain.ts';
import { assurerStade, facteurBlessures, facteurJeu, stadeJour, terrainImpraticable } from './stade.ts';
import { ordresMoteur } from './direct.ts';
import { decorJour } from './decor.ts';
import { equipeJour, faveurs, moralApresMatch, ECART_NOYAU, renouvelerAdversaires, reparerEffectifs } from './equipe.ts';
import { reglageAnalyste, reglageMedecin, reglagePrepa } from './consignes.ts';
import { mercatoFinSaison, mercatoJour, qualifie, tempsDeJeu } from './mercato.ts';
import { recherchesJour } from './recherches.ts';
import { clausesEte, marcheFinSaison, marcheJour } from './marche.ts';
import { sectionsFinSaison, sectionsJour } from './sections.ts';
import { communeJour, realiserFusion } from './commune.ts';
import { assurerPresidence, presidenceFinSaison, presidenceJour } from './presidence.ts';
import { suivisJour } from './recruteur.ts';
import { informateursJour } from './informateurs.ts';
import { groupesJour } from './groupes.ts';
import { travailDuSoir } from './travail.ts';
import { abordsJour } from './abords.ts';
import { affairesJour, bonusApresMatch, bonusFinSaison } from './affaires.ts';
import { metiersApresMatch, metiersJour } from './metiers.ts';
import { cliniqueApresMatch, cliniqueJour, faveursGardiens } from './clinique.ts';
import { cabineApresMatch, cabineJour } from './cabine.ts';
import { bilanRecrues, recalesJour } from './encheres.ts';
import { quotidienApresMatch, quotidienJour } from './quotidien.ts';
import { reserveJour } from './reserve.ts';
import { coupesNouvelleSaison, jouerAmicaux, jouerCoupesDuJour, nomTour, prochainMatchCoupe, type Coupe, type Paire } from './coupes.ts';
import { assurerEncadrement, encadrementJour, staffFinSaison } from './encadrement.ts';
import { assurerComite, comiteJour, comiteNouvelleSaison } from './comite.ts';
import { assurerCarriere, carriereFinSaison, carriereJour } from './carriere.ts';
import { assurerBuvette, buvetteJour, buvetteNouvelleSaison } from './buvette.ts';
import { assurerSupporters, supportersJour, supportersNouvelleSaison } from './supporters.ts';
import { benevolesJour } from './benevoles.ts';
import { licenceJour, licenceOk } from './licence.ts';
import { courrierJour } from './courrier.ts';
import { defisJour } from './defis.ts';
import { assurerMateriel, materielJour } from './materiel.ts';
import { proApresMatch, proFinSaison, proJour } from './pro.ts';
import { bilanObjectif, bilanSportif, bilanSuite, photoSaison, reparerObjectifMontee } from './bilan.ts';
import { choisirEnfance, entourageDepart, entourageJour, promessesFinSaison } from './entourage.ts';
import { maisonJour } from './maison.ts';
import { playOffsMontee } from './playoffs.ts';
import { assurerResponsables, effetStaff, responsablesJour, responsablesNouvelleSaison } from './responsables.ts';
import { assurerVestiaire, bonusAmbiance, congesDuJour, motifAbsence, situationOubliee, vestiaireJour } from './vestiaire.ts';
import { assurerJeunes, jeunesJour, jeunesNouvelleSaison, progressionFinSaison } from './jeunes.ts';
import { federationJour, federationNouvelleSaison } from './federation.ts';
import { demarrerScenario, scenarioFinSaison, SCENARIOS_DEPART } from './scenarios.ts';
import { absentsTravail, assurerVie, vieFinSaison, vieJour, vieMatch, vieNouvelleSaison } from './vie.ts';

const SQUAD: Position[] = ['GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'FB', 'FB', 'FB', 'DM', 'CM', 'CM', 'CM', 'AM', 'W', 'W', 'W', 'ST', 'ST', 'ST'];

/** Les noms et les règles du pays de la partie. */
function bind(pyr: Pyramid, clubId: string): void {
  lierMesure(pyr, clubId);
  bindWorld({ country: enFrance(pyr) ? 'FRA' : 'BEL', calendarShift: 0 } as World);
}

/** Prendre les règles et les mesures de cette partie (à l'ouverture d'une sauvegarde et avant toute avance). */
export function lierPartie(p: Partie): void {
  bind(p.pyramid, p.clubId);
  if (mesureFrance() && !p.mesure) mettreAuxVraisBudgets(p);
}

/** Une partie française commencée sur les barèmes belges : caisse, sponsors, prix et contrats passent aux vrais budgets. */
function mettreAuxVraisBudgets(p: Partie): void {
  p.mesure = 1;
  const l = p.pyramid.series[p.seriesId]!.level, a = echelleBelge(l), e = ECHELLE[l]!, v = p.vie;
  if (l > 5) return;
  if (v) {
    if (v.caisse > 0) v.caisse = Math.round(v.caisse * (e.caisse / a.caisse));
    for (const s of v.sponsors) { const k = e.sponsor / a.sponsor; s.montant = Math.round(s.montant * k); if (s.verse) s.verse = Math.round(s.verse * k); if (s.prochain) s.prochain = Math.round(s.prochain * k); }
    v.prixEntree = Math.round(v.prixEntree * (e.entree / a.entree));
  }
  if (p.pro) for (const c of Object.values(p.pro.contrats)) c.salaire = Math.round((c.salaire * echelleSalaires(l)) / 100) * 100;
  delete p.business;
}

export interface NouvellePartieParams {
  seed: string;
  presidentNom: string;
  titre: 'Président' | 'Présidente';
  clubId: string;
  mode: ModeGestion;
  bacASable: boolean;
  /** Mode réalisme total : plus d'imprévus, des sanctions plus dures, moins d'aide. */
  realisme?: boolean;
  /** Pyramide déjà créée avec la même graine (écran de choix du club). */
  pyramid?: Pyramid;
  /** Couleurs du club choisies par le joueur. */
  couleurs?: [string, string];
  /** Guidage des trois premières semaines (oui par défaut). */
  guide?: boolean;
  /** Écusson et maillot. */
  identite?: { motif: import('./types.ts').MotifEcusson; maillot: import('./types.ts').MotifMaillot };
  /** Scénario de départ (partie libre par défaut). */
  scenario?: import('./scenarios.ts').ScenarioDepart;
  /** Le visage et la tenue du président, et ce qu'il faisait avant. */
  look?: import('./personnage.ts').Look;
  passe?: import('./personnage.ts').PassePresident;
  /** Club de son enfance. */
  enfance?: string;
}

export function nouvellePartie(params: NouvellePartieParams): Partie {
  const entiere = params.pyramid ?? createPyramid(params.seed), pyramid = enFrance(entiere) ? garderLigues(entiere, [params.clubId, params.enfance]) : entiere;
  bind(pyramid, params.clubId);
  scheduleSeason(pyramid, params.seed);
  const series = seriesOf(pyramid, params.clubId);
  if (!series) throw new RangeError(`Club inconnu : ${params.clubId}`);
  const club = pyramid.clubs[params.clubId]!;
  if (club.reserveOf || club.u23) throw new RangeError('Une équipe B ou U23 ne se reprend pas seule.');
  if (params.couleurs) club.colors = params.couleurs;
  const p: Partie = {
    version: PARTIE_VERSION,
    seed: params.seed,
    date: `${pyramid.year}-07-01`,
    president: { nom: params.presidentNom.trim() || 'Président', titre: params.titre, ...(params.look ? { look: params.look } : {}) },
    mode: params.mode,
    bacASable: params.bacASable && !params.realisme,
    ...(params.realisme && !params.bacASable ? { realisme: true } : {}),
    clubId: params.clubId,
    ...(mesureFrance() ? { mesure: 1 } : {}),
    pyramid,
    seriesId: series.id,
    players: {},
    squads: {},
    coaches: {},
    matchs: [],
    nouvelles: [],
    historique: [],
    nextPlayer: 1,
  };
  prepareSeries(p);
  assurerVie(p);
  assurerStade(p);
  assurerJeunes(p);
  assurerEncadrement(p);
  assurerVestiaire(p);
  coupesNouvelleSaison(p);
  europeNouvelleSaison(p);
  vieNouvelleSaison(p, true);
  federationNouvelleSaison(p, true);
  assurerComite(p);
  comiteNouvelleSaison(p);
  jeunesNouvelleSaison(p, true);
  assurerCarriere(p);
  assurerBuvette(p);
  assurerSupporters(p);
  assurerMateriel(p);
  assurerResponsables(p);
  if (params.scenario && params.scenario !== 'libre') {
    demarrerScenario(p, params.scenario);
    const d = SCENARIOS_DEPART[params.scenario];
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Scénario « ${d.nom} » : ${d.objectif[0]!.toLowerCase()}${d.objectif.slice(1)} en ${d.saisons} saisons maximum.` });
  }
  p.photoSaison = photoSaison(p);
  if (params.guide !== false) { p.guide = { debut: p.date, vus: [] }; p.visite = { etape: 0 }; }
  if (params.enfance) choisirEnfance(p, params.enfance);
  if (params.identite) p.identite = params.identite;
  if (params.passe) choisirPasse(p, params.passe);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${p.president.titre} ${p.president.nom} reprend ${club.name}, en ${series.name}.` });
  return p;
}

/** Effectifs des clubs de la série jouée en détail (créés au besoin, gardés d'une saison à l'autre). */
function prepareSeries(p: Partie): void {
  const series = p.pyramid.series[p.seriesId]!;
  const keep = new Set(series.clubIds);
  // Les clubs qui quittent la série redeviennent « légers » : leur force est celle de leur effectif.
  for (const id of Object.keys(p.squads)) {
    if (keep.has(id)) continue;
    if (id !== p.clubId) {
      p.pyramid.clubs[id]!.strength = forceLegere(p, id);
      for (const pid of p.squads[id]!) delete p.players[pid];
      delete p.squads[id];
      delete p.coaches[id];
    }
  }
  for (const id of series.clubIds) {
    if (p.squads[id]) continue;
    genererEffectif(p, id);
  }
}

/** Effectif et entraîneur d'un club (série suivie en détail, ou adversaire de coupe d'un jour). */
function genererEffectif(p: Partie, id: string): void {
  {
    const c = p.pyramid.clubs[id]!;
    const rng = Rng.fromSeed(`effectif:${p.seed}:${p.pyramid.year}:${id}`);
    const ids: string[] = [];
    const extra = rng.int(2, 5);
    const positions = [...SQUAD, ...Array.from({ length: extra }, () => rng.pick(['CB', 'CM', 'W', 'ST', 'FB'] as Position[]))];
    for (const pos of positions) {
      const pid = `j-${p.nextPlayer++}`;
      const ages: [number, number] | undefined = c.reserveOf ? [17, 23] : undefined;
      p.players[pid] = generatePlayer(rng, pid, pos, c.strength, `${p.pyramid.year}-07-01`, id, ages);
      ids.push(pid);
    }
    p.squads[id] = ids;
    p.coaches[id] = {
      tactics: Math.max(1, Math.min(20, Math.round(c.strength + rng.normal(0, 2)))),
      attackingBias: Math.round((rng.next() * 1.2 - 0.6) * 100) / 100,
      manManagement: Math.max(1, Math.min(20, Math.round(c.strength + rng.normal(0, 2)))),
    };
  }
}

export function squadStrength(p: Partie, clubId: string): number {
  const ab = (p.squads[clubId] ?? []).map((id) => playerAbility(p.players[id]!)).sort((a, b) => b - a).slice(0, 14);
  return ab.length ? Math.round((ab.reduce((a, b) => a + b, 0) / ab.length) * 100) / 100 : p.pyramid.clubs[clubId]!.strength;
}

/** Force d'un club sans effectif détaillé : celle qui redonnerait le même noyau. */
function forceLegere(p: Partie, clubId: string): number {
  return Math.round((squadStrength(p, clubId) - ECART_NOYAU) * 100) / 100;
}

function clubForMatch(p: Partie, id: string, absents: ReadonlySet<string> = new Set(), kind: 'league' | 'cup' = 'league'): Club {
  const c = p.pyramid.clubs[id]!;
  return {
    id, name: c.name, shortName: c.short, city: c.short, region: c.wing === 'VV' ? 'flandre' : 'wallonie', colors: c.colors, founded: null,
    reputation: 20, stadiumCapacity: 500, divisionId: p.seriesId, playerIds: (p.squads[id] ?? []).filter((x) => !absents.has(x)),
    coach: coachDuMatch(p, id),
    staffIds: { COACH: null, DS: null, DAF: null, SCOUT: null, DG: null, COM: null },
    ...(id === p.clubId ? { favours: { ...faveurs(p), ...faveursGardiens(p, kind) } } : {}),
  } as Club;
}

function coachDuMatch(p: Partie, id: string) {
  const c = p.coaches[id] ?? { tactics: 8, attackingBias: 0, manManagement: 8 };
  if (id !== p.clubId) return c;
  const bonus = bonusAmbiance(p) + (p.mode === 'total' ? bonusCohesion(p) : 0) + effetStaff(p, 'analyste') * reglageAnalyste(p) + levier(p, 'preparation');
  // La caméra de match donne des images à l'entraîneur (en pro, tout le monde en a).
  const video = p.stade?.equipements?.camera && !enPro(p) ? 0.4 : 0;
  return { ...c, tactics: Math.max(1, Math.min(20, c.tactics + bonus + video)) };
}

/**
 * Ce que vaut un point d'entraîneur le jour du match, en points de niveau des joueurs. Compétence, automatismes,
 * ambiance et analyse vidéo passent par là : quelques points au classement sur une saison, jamais plus qu'un bon effectif.
 */
const POIDS_BANC = 0.12;
function banc(p: Partie, homeId: string, awayId: string): { home: number; away: number } {
  return { home: coachDuMatch(p, homeId).tactics * POIDS_BANC, away: coachDuMatch(p, awayId).tactics * POIDS_BANC };
}

/** Prochain match du club (non joué), avec sa journée. */
export function prochainMatch(p: Partie): { date: string; round: number; homeId: string; awayId: string } | null {
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  for (let k = 0; k < rounds.length; k++) {
    const m = rounds[k]!.matches.find((x) => (x[0] === p.clubId || x[1] === p.clubId) && x[2] < 0);
    if (m) return { date: dateDuMatch(p, k, rounds[k]!.date), round: k + 1, homeId: m[0], awayId: m[1] };
  }
  return null;
}

/** Joue les matchs de la série du club à la date du jour (moteur complet). */
function playSeriesDay(p: Partie): MatchJoue | undefined {
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  let mine: MatchJoue | undefined;
  const ailleurs: MatchAilleurs[] = [];
  rounds.forEach((round, k) => {
    // Notre match peut avoir été avancé ou reculé d'un jour, en accord avec le visiteur.
    const notre = dateDuMatch(p, k, round.date);
    if (round.date !== p.date && notre !== p.date) return;
    round.matches.forEach((m, i) => {
      if (m[2] >= 0 || (m[0] === p.clubId || m[1] === p.clubId ? notre : round.date) !== p.date) return;
      const seed = `match:${p.seed}:${p.pyramid.year}:${p.seriesId}:${k}:${i}`;
      if (m[0] === p.clubId || m[1] === p.clubId) {
        mine = jouerMatchClub(p, m[0], m[1], { seed, kind: 'league', seriesId: p.seriesId, round: k + 1, label: `journée ${k + 1}` });
        m[2] = mine.result.homeGoals;
        m[3] = mine.result.awayGoals; noterJournee(p, k, m[0], m[1], mine.result);
        return;
      }
      const result = simulateMatch({
        seed, home: clubForMatch(p, m[0]), away: clubForMatch(p, m[1]), players: p.players, competitionKind: 'league', detail: false, bench: banc(p, m[0], m[1]),
      });
      m[2] = result.homeGoals;
      m[3] = result.awayGoals;
      if (k === rounds.length - 1) ailleurs.push(resumerAilleurs(m[0], m[1], result));
      noterJournee(p, k, m[0], m[1], result); afterMatch(p, result);
    });
  });
  if (mine && ailleurs.length) mine.ailleurs = ailleurs;
  return mine;
}

/** Tous les joueurs que la feuille de match peut nommer, y compris un remplaçant sorti aussitôt entré. */
function joueursCites(m: MatchJoue | undefined): Set<string> {
  const ids = new Set(m?.result.players.map((l) => l.playerId));
  for (const e of m?.result.events ?? []) {
    if (e.type === 'sub') { ids.add(e.offId); ids.add(e.onId); } else ids.add(e.playerId);
    if (e.type === 'goal' && e.assistId) ids.add(e.assistId);
  }
  return ids;
}

function jouerMatchCoupe(p: Partie, c: Coupe, paire: Paire): MatchJoue {
  // L'adversaire d'une autre série n'a pas d'effectif suivi : on le crée pour la journée.
  const adv = paire.home === p.clubId ? paire.away : paire.home;
  const temporaire = !p.squads[adv];
  if (temporaire) genererEffectif(p, adv);
  try {
    return jouerMatchCoupeAvecEffectifs(p, c, paire);
  } finally {
    if (temporaire) {
      const cites = joueursCites(p.matchs.at(-1));
      for (const pid of p.squads[adv] ?? []) if (!cites.has(pid)) delete p.players[pid];
      delete p.squads[adv];
      delete p.coaches[adv];
    }
  }
}

/** Match européen : l'adversaire étranger reçoit un effectif pour la soirée, retiré ensuite. */
function jouerMatchEurope(p: Partie, m: MatchEurope): MatchJoue {
  const adv = m.adversaire;
  const temporaire = !p.squads[adv];
  if (temporaire) genererEffectif(p, adv);
  try {
    const e = p.europe!;
    const homeId = m.domicile ? p.clubId : adv, awayId = m.domicile ? adv : p.clubId;
    const finale = m.etape === 'F';
    const retour = m.manche === 2 && m.etape !== 'league';
    const mine = jouerMatchClub(p, homeId, awayId, {
      seed: `europe:${p.seed}:${e.annee}:${e.comp}:${m.etape}:${m.manche}`, kind: 'cup', seriesId: `europe:${e.comp}`, round: m.manche,
      label: libelleEurope(p, m), ...(finale ? { knockout: {} } : {}),
    });
    const [gf, ga] = m.domicile ? [mine.result.homeGoals, mine.result.awayGoals] : [mine.result.awayGoals, mine.result.homeGoals];
    let tab: [number, number] | undefined;
    if (finale && mine.result.penalties) {
      const t = mine.result.penalties;
      tab = m.domicile ? [t.home, t.away] : [t.away, t.home];
    }
    if (retour) {
      const aller = e.matchs.find((x) => x.etape === m.etape && x.manche === 1);
      if (aller && (aller.pour ?? 0) + gf === (aller.contre ?? 0) + ga) {
        // Égalité sur les deux matchs : prolongation résumée puis tirs au but, selon le niveau des deux équipes.
        const rng = Rng.fromSeed(`tab:${p.seed}:${e.annee}:${m.etape}`);
        const avantage = (squadStrength(p, p.clubId) - p.pyramid.clubs[adv]!.strength) * 0.04;
        const gagne = rng.chance(Math.max(0.25, Math.min(0.75, 0.5 + avantage)));
        const a = rng.int(3, 5), b = Math.max(0, a - rng.int(1, 2));
        tab = gagne ? [a, b] : [b, a];
      }
    }
    for (const t of apresMatchEurope(p, m, gf, ga, tab)) p.nouvelles.push({ date: p.date, type: 'match', texte: t });
    return mine;
  } finally {
    if (temporaire) {
      const cites = joueursCites(p.matchs.at(-1));
      for (const pid of p.squads[adv] ?? []) if (!cites.has(pid)) delete p.players[pid];
      delete p.squads[adv];
      delete p.coaches[adv];
    }
  }
}

function jouerMatchCoupeAvecEffectifs(p: Partie, c: Coupe, paire: Paire): MatchJoue {
  return jouerMatchClub(p, paire.home, paire.away, {
    seed: `coupe:${p.seed}:${c.id}:${p.pyramid.year}:${c.tour}`, kind: 'cup', seriesId: `coupe:${c.id}`, round: c.tour + 1,
    label: `${c.nom}, ${nomTour(c)}`, knockout: c.id === 'province' ? { noExtraTime: true } : {},
  });
}

/** Prochain rendez-vous du club : championnat ou coupe, le plus proche. */
export function prochainRendezVous(p: Partie): { date: string; homeId: string; awayId: string; label: string; coupe: boolean } | null {
  const l = prochainMatch(p);
  const c = prochainMatchCoupe(p);
  const s = p.pyramid.series[p.seriesId]!;
  const e = prochainMatchEurope(p);
  if (e && (!l || e.date < l.date) && (!c || e.date <= c.date)) {
    return { date: e.date, homeId: e.domicile ? p.clubId : e.adversaire, awayId: e.domicile ? e.adversaire : p.clubId, label: libelleEurope(p, e), coupe: true };
  }
  if (c && (!l || c.date < l.date)) return { date: c.date, homeId: c.paire.home, awayId: c.paire.away, label: `${c.coupe.nom} · ${nomTour(c.coupe)}`, coupe: true };
  return l ? { date: l.date, homeId: l.homeId, awayId: l.awayId, label: `${s.name} · journée ${l.round}`, coupe: false } : null;
}

const POSTE_FR: Record<string, string> = { GK: 'gardien', CB: 'défenseur central', FB: 'latéral', DM: 'milieu défensif', CM: 'milieu', AM: 'meneur', W: 'ailier', ST: 'attaquant' };

export interface VerifCompo {
  /** Titulaires choisis qui peuvent vraiment jouer (sur 11). */
  valides: number;
  /** Joueurs de l'effectif disponibles ce jour-là. */
  disponibles: number;
  problemes: string[];
  /** Moins de 11 joueurs disponibles dans tout l'effectif. */
  incomplet: boolean;
}

/**
 * Vérifie la composition avant le prochain match : postes vides, titulaires blessés, suspendus, absents pour le
 * travail ou non qualifiés, joueur placé deux fois. En président seul, seul le manque de joueurs compte.
 */
export function verifierComposition(p: Partie): VerifCompo {
  const rdv = prochainRendezVous(p);
  const date = rdv?.date ?? p.date;
  const kind = rdv?.coupe ? 'cup' : 'league';
  const effectif = p.squads[p.clubId] ?? [];
  const travail = new Set(absentsTravail(p, date));
  const conges = new Set(congesDuJour(p, date));
  const raison = (id: string): string | null => {
    const j = p.players[id];
    if (!j || !effectif.includes(id)) return 'n’est plus au club';
    if (j.injuryDays > 0) return 'est blessé';
    if (!isAvailable(j, kind)) return 'est suspendu';
    if (!qualifie(p, id)) return 'n’est pas encore qualifié';
    if (conges.has(id)) return 'a reçu congé';
    if (travail.has(id)) return `est absent (${motifAbsence(p, id, date)})`;
    return null;
  };
  const disponibles = effectif.filter((id) => !raison(id)).length;
  const problemes: string[] = [];
  if (!effectif.some((id) => !raison(id) && p.players[id]!.position === 'GK')) problemes.push('Aucun gardien disponible : un joueur de champ ira au but.');
  let valides = 11;
  if (p.mode === 'total' && p.terrain) {
    const postes = FORMATIONS[p.terrain.formation];
    const vus = new Set<string>();
    valides = 0;
    postes.forEach((pos, i) => {
      const id = p.terrain!.titulaires[i];
      if (!id) { problemes.push(`Poste ${POSTE_FR[pos] ?? pos} sans titulaire.`); return; }
      const j = p.players[id];
      const nom = j ? `${j.firstName} ${j.lastName}` : 'Un joueur';
      if (vus.has(id)) { problemes.push(`${nom} est placé deux fois.`); return; }
      vus.add(id);
      const r = raison(id);
      if (r) problemes.push(`${nom} ${r}.`);
      else valides++;
    });
  }
  if (disponibles < 11) problemes.push(`Seulement ${disponibles} joueurs disponibles : l’équipe jouera à moins de onze.`);
  return { valides, disponibles, problemes, incomplet: disponibles < 11 };
}

/** Match du club (championnat ou coupe) : absences, composition, causeries, moteur complet, recettes. */
export function jouerMatchClub(
  p: Partie, homeId: string, awayId: string,
  o: { seed: string; kind: 'league' | 'cup'; seriesId: string; round: number; label: string; knockout?: { noExtraTime?: boolean } },
): MatchJoue {
  const dom = homeId === p.clubId;
  const absents = new Set(absentsTravail(p, p.date).filter((id) => p.players[id]!.injuryDays <= 0 && p.players[id]!.suspensionMatches <= 0));
  for (const id of congesDuJour(p, p.date)) if ((p.squads[p.clubId] ?? []).includes(id)) absents.add(id);
  if (absents.size) {
    const noms = [...absents].map((id) => `${p.players[id]!.firstName} ${p.players[id]!.lastName} (${motifAbsence(p, id, p.date)})`);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Absents : ${noms.join(', ')}.` });
  }
  for (const id of p.squads[p.clubId] ?? []) if (!qualifie(p, id)) absents.add(id);
  const compo = compositionDuMatch(p, absents, o.kind);
  if (compo?.remplaces.length) {
    const noms = compo.remplaces.map((id) => p.players[id]).filter(Boolean).map((j) => `${j!.firstName} ${j!.lastName}`);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Indisponibles, remplacés dans votre composition : ${noms.join(', ')}.` });
  }
  const c = appliquerCauserie(p);
  if (c) p.nouvelles.push({ date: p.date, type: 'club', texte: c });
  if (dom) avantCoupEnvoi(p);
  const loue = dom && !!stadeLoue(p, awayId, p.date);
  // Un match arrêté reprend où il en était : seule la fin se joue.
  const result = (o.kind === 'league' ? finDuMatchArrete(p, o.round - 1) : null) ?? simulateMatch({
    seed: o.seed,
    home: clubForMatch(p, homeId, dom ? absents : undefined, o.kind),
    away: clubForMatch(p, awayId, dom ? undefined : absents, o.kind),
    players: p.players,
    competitionKind: o.kind,
    detail: true,
    bench: banc(p, homeId, awayId),
    severity: severiteArbitre(p, homeId, awayId),
    ...(tireursDuClub(p) ? { takers: { side: dom ? 'home' as const : 'away' as const, ...tireursDuClub(p) } } : {}),
    ...(o.knockout ? { knockout: o.knockout } : {}),
    ...(loue ? { neutralVenue: true } : dom ? { injury: facteurBlessures(p), pitch: facteurJeu(p) } : {}),
    ...(compo ? (dom ? { homeLineup: compo.lineup } : { awayLineup: compo.lineup }) : {}),
    // « Attaquer » et « fermer » passent par les ordres : une consigne donnée plus tard les remplace.
    ...(p.terrain?.miTemps === 'secouer' ? { secondHalf: { side: dom ? 'home' as const : 'away' as const, ...effetMiTemps(p, 'secouer') } } : {}),
    ...(p.terrain?.miTemps || p.terrain?.ordres?.length ? { orders: { side: dom ? 'home' as const : 'away' as const, ...ordresMoteur(p.terrain.ordres ?? [], p.terrain.miTemps) } } : {}),
  });
  // Un coup de gueule laisse des traces : on ne peut pas s'en servir chaque semaine.
  if (p.terrain?.miTemps === 'secouer') p.terrain.secoue = p.date;
  if (p.terrain?.miTemps === 'secouer' && p.vestiaire) p.vestiaire.ambiance = Math.max(0, p.vestiaire.ambiance - 3);
  const presse = !!p.terrain?.ordres?.some((o) => o.type === 'consigne' && o.consigne === 'presser');
  if (p.terrain) { p.terrain.miTemps = null; delete p.terrain.ordres; }
  afterMatch(p, result);
  if (presse) for (const l of result.players) { const j = p.players[l.playerId]; if (j && l.side === (dom ? 'home' : 'away')) j.fatigue = Math.min(100, j.fatigue + l.minutes * 0.08); }
  const mine: MatchJoue = { date: p.date, seriesId: o.seriesId, round: o.round, homeId, awayId, result };
  p.matchs.push(mine);
  const opp = p.pyramid.clubs[dom ? awayId : homeId]!;
  const [gf, ga] = dom ? [result.homeGoals, result.awayGoals] : [result.awayGoals, result.homeGoals];
  moralApresMatch(p, gf, ga, new Set(result.players.filter((l) => l.minutes > 0).map((l) => l.playerId)));
  const tab = result.penalties ? (dom ? result.penalties.home > result.penalties.away : result.penalties.away > result.penalties.home) : null;
  const verdict = tab !== null ? (tab ? 'Qualifié aux tirs au but' : 'Éliminé aux tirs au but') : gf > ga ? 'Victoire' : gf < ga ? 'Défaite' : 'Match nul';
  p.nouvelles.push({ date: p.date, type: 'match', texte: `${verdict} ${gf}-${ga} ${dom ? 'contre' : 'à'} ${opp.short} (${o.label}).` });
  for (const texte of vieMatch(p, mine)) p.nouvelles.push({ date: p.date, type: 'club', texte });
  for (const texte of rivaliteApresMatch(p, mine)) p.nouvelles.push({ date: p.date, type: 'club', texte });
  for (const texte of quotidienApresMatch(p, mine)) p.nouvelles.push({ date: p.date, type: 'club', texte });
  for (const texte of memoireApresMatch(p, mine)) p.nouvelles.push({ date: p.date, type: 'club', texte });
  arbitreApresMatch(p, mine); avantApresMatch(p, mine); pendantApresMatch(p, mine);
  const radio = radioApresMatch(p, mine); if (radio) p.nouvelles.push({ date: p.date, type: 'club', texte: radio });
  const feuille = feuilleApresMatch(p, mine); if (feuille) p.nouvelles.push({ date: p.date, type: 'club', texte: feuille });
  if (dom) apresMatchDomicile(p, gf < ga);
  proApresMatch(p, gf, ga);
  bonusApresMatch(p, mine);
  cabineApresMatch(p, mine);
  cliniqueApresMatch(p, mine);
  metiersApresMatch(p, mine);
  staffvieApresMatch(p, mine);
  if (p.mode === 'total' && p.terrain) p.terrain.apresEnAttente = true;
  return mine;
}

/** Blessures, cartons, fatigue et forme après un match. */
function afterMatch(p: Partie, r: import('../match/types.ts').MatchResult): void {
  for (const line of r.players) {
    const pl = p.players[line.playerId];
    if (!pl) continue;
    pl.fatigue = Math.min(100, pl.fatigue + line.minutes * 0.35);
    pl.form = Math.max(-5, Math.min(5, Math.round((pl.form * 0.6 + (line.rating - 6.3) * 1.6) * 10) / 10));
  }
  for (const e of r.events) {
    const pl = 'playerId' in e ? p.players[e.playerId] : undefined;
    if (!pl) continue;
    // Ce que le club a construit autour des soins raccourcit les absences.
    if (e.type === 'injury') pl.injuryDays = Math.max(pl.injuryDays, Math.max(1, Math.round(e.days * (p.squads[p.clubId]?.includes(e.playerId) ? 1 - levier(p, 'blessures') : 1))));
    if (e.type === 'red') pl.suspensionMatches += e.secondYellow ? 1 : 2;
    if (e.type === 'yellow') {
      pl.yellowCards++;
      if (pl.yellowCards % 5 === 0) pl.suspensionMatches += 1;
    }
  }
}

function dailyRecovery(p: Partie): void {
  const medecin = effetStaff(p, 'medecin');
  const prepa = effetStaff(p, 'prepa');
  const { recup } = reglagePrepa(p);
  const repos = levier(p, 'recuperation') * 2;
  const rng = medecin > 0 ? Rng.fromSeed(`soins:${p.seed}:${p.date}`) : null;
  const club = new Set(p.squads[p.clubId] ?? []);
  for (const pl of Object.values(p.players)) {
    if (pl.injuryDays > 0) pl.injuryDays--;
    // Le médecin du club : un jour gagné de temps en temps sur la guérison.
    if (rng && pl.injuryDays > 0 && club.has(pl.id) && rng.chance(medecin * reglageMedecin(p, tempsDeJeu(p, pl.id) >= 0.5))) pl.injuryDays--;
    // Les jambes lourdes récupèrent vite au début, plus lentement ensuite : une semaine après un match, il ne reste rien.
    pl.fatigue = Math.max(0, pl.fatigue * 0.9 - 4 - (club.has(pl.id) ? prepa * recup * 0.7 + repos : 0));
  }
}

/**
 * Bouton Continuer : avance jusqu'au prochain rendez-vous (une semaine au plus).
 * Le jour d'un match du club, le match est joué (résultat direct) et l'avance s'arrête.
 */
export function continuer(p: Partie, joursMax = Infinity): Avance {
  lierPartie(p);
  if (p.comite?.fin) return { jours: 0, arret: 'fin' };
  // Le rapport des responsables couvre toute l'avance, même si elle saute plusieurs lundis.
  if (p.responsables && !p.responsables.avanceRapide) p.responsables.debutAvance = p.date;
  if (!p.coupes) coupesNouvelleSaison(p);
  const next = prochainMatch(p);
  // Aujourd'hui est un jour de match du club : on le joue.
  if (next && next.date === p.date) {
    const mine = jouerJournee(p);
    return { jours: 0, arret: 'jour-de-match', ...(mine ? { match: mine } : {}) };
  }
  const eu = prochainMatchEurope(p);
  if (eu && eu.date === p.date) return { jours: 0, arret: 'jour-de-match', match: jouerMatchEurope(p, eu) };
  const coupe = prochainMatchCoupe(p);
  if (coupe && coupe.date === p.date) {
    const mine = jouerCoupesDuJour(p, (c, paire) => jouerMatchCoupe(p, c, paire));
    return { jours: 0, arret: 'jour-de-match', ...(mine ? { match: mine } : {}) };
  }
  rattraperAcquis(p);
  let jours = 0;
  // Hors saison (aucun match dans les deux semaines), on file jusqu'au prochain rendez-vous.
  const horsSaison = !next || next.date > addDays(p.date, 14);
  const limite = Math.min(joursMax, horsSaison ? 120 : 7);
  while (jours < limite) {
    const end = lastRoundDate(p.pyramid);
    if (p.date >= end && !prochainMatch(p) && p.date >= `${p.pyramid.year + 1}-06-30`) {
      finDeSaison(p);
      return { jours, arret: 'nouvelle-saison' };
    }
    p.date = addDays(p.date, 1);
    jours++;
    dailyRecovery(p);
    vieJour(p);
    impotJour(p);
    dettesJour(p);
    buvetteJour(p); // avant les responsables : on commande après avoir jeté les invendus
    responsablesJour(p);
    courbesJour(p);
    villageJour(p);
    entourageJour(p);
    maisonJour(p);
    decorJour(p);
    mondeJour(p);
    placesJour(p);
    businessJour(p);
    histoiresJour(p);
    supportersJour(p);
    benevolesJour(p);
    licenceJour(p);
    courrierJour(p);
    federationJour(p);
    materielJour(p);
    proJour(p);
    stadeJour(p);
    mercatoJour(p);
    const deadline = marcheJour(p);
    sectionsJour(p);
    communeJour(p);
    presidenceJour(p);
    quotidienJour(p);
    abordsJour(p);
    feuilleJour(p);
    jeunesJour(p);
    reserveJour(p);
    encadrementJour(p);
    suivisJour(p);
    informateursJour(p);
    affairesJour(p);
    recalesJour(p);
    recherchesJour(p);
    vestiaireJour(p);
    cabineJour(p);
    cliniqueJour(p);
    metiersJour(p);
    racinesJour(p);
    staffvieJour(p);
    gaminsJour(p);
    ecolesJour(p);
    jeunesseJour(p); amenagementJour(p); agapesJour(p); veilleesJour(p); installesJour(p); protegeJour(p); commercesJour(p); garderobeJour(p); kopJour(p); souvenirsJour(p); entraideJour(p); lundiJour(p); capJour(p); voisinageJour(p); horizonJour(p); siegeJour(p); sortiesJour(p); centreJour(p); areneJour(p); mainsJour(p); avantJour(p); pendantJour(p); viesJour(p); confidencesJour(p); dehorsJour(p); honneursJour(p); tresorJour(p); plateauJour(p);
    acquisJour(p);
    groupesJour(p);
    equipeJour(p);
    situationOubliee(p);
    const reunion = comiteJour(p);
    carriereJour(p);
    if (SOIRS.some((s) => s.jour === weekday(p.date)) && terrainImpraticable(p)) {
      if (p.mode === 'total') p.nouvelles.push({ date: p.date, type: 'club', texte: 'Entraînement annulé : terrain impraticable.' });
    } else {
      const absents = new Set(absentsTravail(p, p.date));
      entrainementDuJour(p, absents);
      if (SOIRS.some((s) => s.jour === weekday(p.date))) travailDuSoir(p, absents);
    }
    // Les autres journées de la série du club (sans lui) et toutes les séries légères.
    jouerJournee(p, true);
    jouerAmicaux(p);
    const n = prochainMatch(p);
    if (n && n.date === p.date) { preparerJourMatch(p, n.homeId, n.awayId); return { jours, arret: 'jour-de-match' }; }
    const c = prochainMatchCoupe(p);
    if (c && c.date === p.date) { preparerJourMatch(p, c.paire.home, c.paire.away); return { jours, arret: 'jour-de-match' }; }
    const ce = prochainMatchEurope(p);
    if (ce && ce.date === p.date) { if (ce.domicile) preparerJourMatch(p, p.clubId, ce.adversaire); return { jours, arret: 'jour-de-match' }; }
    // Tours de coupe sans le club.
    jouerCoupesDuJour(p, (cp, paire) => jouerMatchCoupe(p, cp, paire));
    defisJour(p);
    if (reunion || p.comite?.fin) return { jours, arret: p.comite?.fin ? 'fin' : 'reunion' };
    if (deadline || rendezVousDuJour(p) || rendezVousVeillee(p) || rendezVousInstalles(p) || rendezVousProtege(p) || rendezVousCommerces(p) || rendezVousGarderobe(p) || rendezVousSouvenirs(p) || rendezVousEntraide(p) || rendezVousMains(p) || rendezVousAvant(p) || rendezVousPendant(p) || rendezVousVies(p) || rendezVousConfidences(p)) return { jours, arret: 'semaine' };
  }
  return { jours, arret: 'semaine' };
}

/** Joue tout ce qui tombe aujourd'hui. `sansClub` : ne joue pas le match du club du joueur (il attend le Continuer). */
/** Laisse passer un seul jour, sans jamais jouer le match du président à sa place : un jour de match, on s'arrête là. */
export function vivreUnJour(p: Partie): Avance {
  if (prochainRendezVous(p)?.date === p.date) return { jours: 0, arret: 'jour-de-match' };
  // Le rapport du lundi doit raconter toute la semaine, pas seulement le dernier jour.
  const debut = weekday(p.date) === 1 ? p.date : p.responsables?.debutAvance ?? p.date;
  const rapide = p.responsables?.avanceRapide;
  if (p.responsables) { p.responsables.debutAvance = debut; p.responsables.avanceRapide = true; }
  const a = continuer(p, 1);
  if (p.responsables) { if (rapide) p.responsables.avanceRapide = rapide; else delete p.responsables.avanceRapide; }
  return a;
}

export function jouerJournee(p: Partie, sansClub = false): MatchJoue | undefined {
  playLightUntil(p.pyramid, p.date, p.seed, new Set([p.seriesId]));
  const n = prochainMatch(p);
  if (sansClub && n && n.date === p.date) return undefined;
  // Les suspendus de ce jour purgent leur journée (relevés avant le match, pour ne pas purger un rouge du jour).
  const today = (p.pyramid.rounds[p.seriesId] ?? []).flatMap((r, k) => r.matches.filter((m) => m[2] < 0 && (m[0] === p.clubId || m[1] === p.clubId ? dateDuMatch(p, k, r.date) : r.date) === p.date));
  const suspended = today.length ? today.flatMap((m) => [m[0], m[1]]).flatMap((cid) => p.squads[cid] ?? []).filter((id) => p.players[id]!.suspensionMatches > 0) : [];
  const mine = playSeriesDay(p);
  if (mine) courbePlace(p);
  for (const id of suspended) p.players[id]!.suspensionMatches--;
  return mine;
}

/** Fin de saison : montées et descentes dans toute la pyramide, puis calendrier de la saison suivante. */
export function finDeSaison(p: Partie): void {
  const table = seriesTable(p.pyramid, p.seriesId);
  const pos = table.findIndex((r) => r.clubId === p.clubId) + 1;
  const series = p.pyramid.series[p.seriesId]!;
  for (const id of Object.keys(p.squads)) p.pyramid.clubs[id]!.strength = squadStrength(p, id);
  // Licence : un club sans les installations exigées (ou dans le rouge) ne monte pas, quelle que soit la façon d'y arriver.
  const refuses = new Set<string>();
  if (series.level > 1 && !licenceOk(p)) {
    refuses.add(p.clubId);
    const barrages = series.level === 2 && table.filter((r) => !p.pyramid.clubs[r.clubId]?.u23).findIndex((r) => r.clubId === p.clubId) < 5;
    if (pos <= upCount(series) || barrages) {
      p.nouvelles.push({ date: p.date, type: 'saison', texte: `Licence refusée : le club ne peut pas ${pos > 1 && barrages ? 'disputer les play-offs de montée' : 'monter'}, il manque des installations ou les comptes n’ont pas passé le contrôle du printemps.` });
    }
  }
  // Les play-offs se jouent avec l'effectif de la saison, avant les départs et la progression de l'été.
  playOffsMontee(p, refuses);
  const niveauxAvant = Object.fromEntries(Object.keys(p.squads).map((id) => [id, squadStrength(p, id)]));
  presidenceFinSaison(p, pos, table.length);
  const coupesGagnees = (p.coupes?.liste ?? []).filter((c) => c.vainqueur === p.clubId).map((c) => c.nom);
  progressionFinSaison(p);
  p.pyramid.clubs[p.clubId]!.strength = squadStrength(p, p.clubId);
  for (const id of Object.keys(p.squads)) p.pyramid.clubs[id]!.strength = squadStrength(p, id);
  if (series.level === 1) {
    const vainqueur = (p.coupes?.liste ?? []).find((c) => c.id === 'belgique')?.vainqueur ?? null;
    const q = qualificationEurope(p, table.map((r) => r.clubId), vainqueur);
    if (q) p.nouvelles.push({ date: p.date, type: 'saison', texte: q });
  } else delete p.europeQualif;
  const bilan = bilanSportif(p, pos);
  bilanRecrues(p);
  proFinSaison(p);
  const avantIds = [...series.clubIds];
  mondeFinSaison(p);
  for (const id of Object.keys(p.squads)) p.pyramid.clubs[id]!.strength = forceLegere(p, id);
  applySeasonMoves(p.pyramid, p.seed, refuses, p.clubId);
  // Une réforme peut supprimer la série du club : jusqu'à la nouvelle saison, une série du même niveau la remplace.
  if (!p.pyramid.series[p.seriesId]) p.seriesId = (Object.values(p.pyramid.series).find((s) => s.level === series.level && s.wing === series.wing) ?? seriesOf(p.pyramid, p.clubId)!).id;
  // Le club absorbé par une fusion disparaît : un autre prend sa place.
  const absorbe = p.commune?.fusion?.acceptee ? p.commune.fusion.clubId : null;
  { const f = clubQuiPart(p); if (f && f !== absorbe && !estFusionne(p.pyramid, f)) { retirerClub(p.pyramid, f, p.clubId); delete p.rivalites?.[f]; } }
  if (absorbe) { retirerClub(p.pyramid, absorbe, p.clubId); delete p.rivalites?.[absorbe]; }
  { const l = ajouterProvinces(p.pyramid, p.seed); if (l.length) p.nouvelles.push({ date: `${p.pyramid.year}-07-01`, type: 'saison', texte: `Dix provinces au complet : ${l.map((q) => PROVINCE_NAMES[q]).join(', ')} ont maintenant leurs vrais clubs, à retrouver sur la carte.` }); }
  // Seul le niveau compte : un club relégué puis repêché a deux mouvements, mais il reste dans sa division.
  const niveauSuivant = seriesOf(p.pyramid, p.clubId)!.level;
  const mine = niveauSuivant < series.level ? { kind: 'montée' as const } : niveauSuivant > series.level ? { kind: 'descente' as const } : undefined;
  if (mine) {
    bilan.sportif.issue = mine.kind;
    if (mine.kind === 'montée' && !bilan.recompenses.some((r) => r.startsWith('Champion'))) bilan.recompenses.unshift('Montée');
  }
  // L'objectif se juge sur le mouvement réel : un deuxième peut monter à la place d'une équipe B ou pour combler une place.
  promessesFinSaison(p, pos, assurerVie(p).caisse);
  const objectifAtteint = vieFinSaison(p, pos, table.length, mine?.kind ?? 'maintien');
  bilanObjectif(p, bilan, objectifAtteint);
  p.historique.push({
    annee: p.pyramid.year - 1, seriesId: series.id, seriesName: series.name, level: series.level, position: pos,
    points: table[pos - 1]?.points ?? 0, issue: mine?.kind ?? 'maintien', clubId: p.clubId,
  });
  const now = seriesOf(p.pyramid, p.clubId)!;
  { const t = scenarioFinSaison(p); if (t) { p.nouvelles.push({ date: p.date, type: 'saison', texte: t }); bilan.recompenses.push(t); } }
  tenirPromesse(p, pos, table.length);
  preparerSoiree(p);
  garderBeauxButs(p);
  memoireFinSaison(p, { position: pos, serie: series.name, level: series.level, issue: mine?.kind ?? 'maintien', coupes: coupesGagnees });
  carriereFinSaison(p, { position: pos, serie: series.name, issue: mine?.kind ?? 'maintien', objectifAtteint, coupes: coupesGagnees });
  p.nouvelles.push({
    date: p.date, type: 'saison',
    texte: mine?.kind === 'montée' ? `Montée ! Le club jouera en ${now.name} la saison prochaine.` : mine?.kind === 'descente' ? `Descente : le club jouera en ${now.name} la saison prochaine.` : `${pos}e place en ${series.name}. Le club reste dans sa division.`,
  });
  p.seriesId = now.id;
  p.date = `${p.pyramid.year}-07-01`;
  p.matchs = [];
  for (const pl of Object.values(p.players)) {
    pl.yellowCards = 0;
    pl.suspensionMatches = 0;
    pl.fatigue = 0;
  }
  scheduleSeason(p.pyramid, p.seed); voisinageFinSaison(p);
  // Composition de la nouvelle série, annoncée clairement (arrivées, départs, club exempt si nombre impair).
  {
    const n = now.clubIds.length;
    const nom = (id: string) => p.pyramid.clubs[id]?.name ?? id;
    const nouveaux = now.clubIds.filter((id) => id !== p.clubId && !avantIds.includes(id));
    const partis = now.id === series.id ? avantIds.filter((id) => id !== p.clubId && !now.clubIds.includes(id)) : [];
    const journees = p.pyramid.rounds[now.id]?.length ?? 0;
    p.nouvelles.push({
      date: `${p.pyramid.year}-07-01`, type: 'saison',
      texte: `${now.name} ${p.pyramid.year}-${String((p.pyramid.year + 1) % 100).padStart(2, '0')} : ${n} clubs, ${journees} journées.`
        + (nouveaux.length ? ` Arrivent : ${nouveaux.map(nom).join(', ')}.` : '')
        + (partis.length ? ` Partent : ${partis.map(nom).join(', ')}.` : '')
        + (n % 2 ? ' Nombre impair de clubs : à chaque journée, un club est exempt (il joue donc un match de moins à ce moment-là).' : ''),
    });
  }
  // On garde les nouvelles des derniers mois ; l'histoire du club vit dans la mémoire et les bilans.
  if (p.nouvelles.length > 300) p.nouvelles = p.nouvelles.slice(-300);
  staffFinSaison(p, mine?.kind ?? 'maintien');
  bonusFinSaison(p, mine?.kind === 'montée');
  mercatoFinSaison(p);
  marcheFinSaison(p);
  renouvelerAdversaires(p, niveauxAvant);
  sectionsFinSaison(p);
  prepareSeries(p);
  for (const id of Object.keys(p.squads)) p.pyramid.clubs[id]!.strength = squadStrength(p, id);
  coupesNouvelleSaison(p);
  europeNouvelleSaison(p);
  vieNouvelleSaison(p, false);
  impotNouvelleSaison(p);
  federationNouvelleSaison(p, false);
  rivalitesNouvelleSaison(p);
  { const t = retourAncien(p); if (t) p.nouvelles.push({ date: p.date, type: 'club', texte: t }); }
  buvetteNouvelleSaison(p);
  responsablesNouvelleSaison(p);
  supportersNouvelleSaison(p, mine?.kind ?? 'maintien');
  comiteNouvelleSaison(p);
  jeunesNouvelleSaison(p, false);
  gaminsNouvelleSaison(p);
  ecolesNouvelleSaison(p);
  jeunesseNouvelleSaison(p);
  // Le 1er juillet se règle ici : l'avance reprend le 2.
  realiserFusion(p);
  clausesEte(p);
  vendreSaison(p);
  bilanSuite(p, bilan);
  p.bilansSaison = [...(p.bilansSaison ?? []), bilan].slice(-10);
  p.bilanAVoir = true;
  p.photoSaison = photoSaison(p);
}

/** Accepter l'offre d'un autre club : le président change de club (les finances et les personnes du club restent là-bas). */
export function accepterOffre(p: Partie, clubId: string): { ok: boolean; texte: string } {
  const k = assurerCarriere(p);
  const o = k.offres.find((x) => x.clubId === clubId);
  if (!o) return { ok: false, texte: 'Cette offre n’est plus valable.' };
  const series = seriesOf(p.pyramid, clubId);
  if (!series) return { ok: false, texte: 'Club introuvable.' };
  const ancien = p.pyramid.clubs[p.clubId]!;
  const mandat = k.mandats.at(-1);
  if (mandat && !mandat.fin) { mandat.fin = p.date; mandat.raison = 'départ pour un autre club'; }
  k.offres = [];
  // Tout ce qui appartient au club quitté reste au club quitté.
  entourageDepart(p);
  delete p.horaire; delete p.reports; delete p.huisClos; delete p.radio; delete p.radioProposee;
  delete p.metiers; delete p.racines; delete p.vieStaff; delete p.gamins; delete p.ecoles; delete p.jeunesse; delete p.site; delete p.agapes; delete p.veillees; delete p.installes; delete p.mains; delete p.avantMatch; delete p.pendant; delete p.vies; delete p.confidences; delete p.dehors; delete p.honneurs; delete p.tresor; delete p.plateau; delete p.protege; delete p.commerces; delete p.garderobe; delete p.kop; delete p.souvenirs; delete p.entraide; delete p.lundi; delete p.cap; delete p.voisinage; delete p.horizon; delete p.siege; delete p.sorties; delete p.centre; delete p.arene; delete p.acquis; delete p.acquisRattrapes; delete p.fanzone; delete p.fanzoneRefusee; delete p.camions; delete p.grandStade; delete p.gobelets; delete p.gobeletsPlusTard; delete p.abords; delete p.travail; delete p.groupes; delete p.convocations; delete p.suivis; delete p.informateurs; delete p.detection; delete p.affaires; delete p.cabine; delete p.clinique;
  delete p.visite; delete p.vie; delete p.terrain; delete p.stade; delete p.mercato; delete p.jeunes; delete p.reserve;
  delete p.federation; delete p.photoSaison; delete p.bilanAVoir; delete p.identite; delete p.sections; delete p.marche; delete p.commune;
  delete p.quotidien; delete p.courbes; delete p.village; delete p.histoires; delete p.jourMatch; delete p.consignes; delete p.sujetsRecents; delete p.rivalites; delete p.memoire;
  delete p.soiree; delete p.promesseSoiree; delete p.business; delete p.actionnaire; delete p.negociations; delete p.alertesReportees; delete p.dettes; delete p.controleComptes; delete p.gestes; delete p.mecene;
  if (p.defis) p.defis.semaine = null;
  // Le président garde sa vie privée ; lettres, cagnottes, jumelage et votes étaient ceux de l'ancien club.
  if (p.presidence) {
    const { tension, soirees, reposJusqua, vacances } = p.presidence;
    delete p.presidence;
    Object.assign(assurerPresidence(p), { tension, soirees, ...(reposJusqua ? { reposJusqua } : {}), ...(vacances ? { vacances } : {}) });
  }
  if (p.scenario && !p.scenario.fin) {
    p.scenario.fin = { ok: false, annee: p.pyramid.year };
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Scénario « ${SCENARIOS_DEPART[p.scenario.id].nom} » abandonné : vous quittez le club.` });
  }
  delete p.encadrement; delete p.vestiaire; delete p.coupes; delete p.comite; delete p.buvette; delete p.supporters; delete p.courrier; delete p.materiel; delete p.pro; delete p.responsables;
  p.clubId = clubId;
  p.seriesId = series.id;
  p.matchs = [];
  prepareSeries(p);
  // L'ancien club redevient « léger » s'il n'est pas dans la nouvelle série.
  if (!series.clubIds.includes(ancien.id) && p.squads[ancien.id]) {
    ancien.strength = forceLegere(p, ancien.id);
    for (const pid of p.squads[ancien.id]!) delete p.players[pid];
    delete p.squads[ancien.id];
    delete p.coaches[ancien.id];
  }
  assurerVie(p); assurerStade(p); assurerJeunes(p); assurerEncadrement(p); assurerVestiaire(p);
  coupesNouvelleSaison(p);
  // Arrivée en cours de saison : les coupes ont commencé sans le club.
  if (p.date > `${p.pyramid.year}-07-20`) p.coupes!.liste = [];
  delete p.europe;
  delete p.europeQualif;
  vieNouvelleSaison(p, true);
  assurerComite(p);
  comiteNouvelleSaison(p);
  jeunesNouvelleSaison(p, true);
  assurerBuvette(p); assurerSupporters(p); assurerMateriel(p); assurerResponsables(p);
  federationNouvelleSaison(p, true);
  const club = p.pyramid.clubs[clubId]!;
  k.mandats.push({ clubId, nom: club.name, debut: p.date });
  p.photoSaison = photoSaison(p);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${p.president.titre} ${p.president.nom} quitte ${ancien.name} et prend la présidence de ${club.name}, en ${series.name}.` });
  return { ok: true, texte: `Bienvenue à ${club.name} (${series.name}).` };
}

export function monEffectif(p: Partie): Player[] {
  return (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
}

export function changerMode(p: Partie, mode: ModeGestion): void {
  p.mode = mode;
  if (mode === 'total' && !assurerTerrain(p).titulaires.some(Boolean)) compositionAuto(p);
  p.nouvelles.push({ date: p.date, type: 'club', texte: mode === 'total' ? 'Vous reprenez la main sur le terrain : composition et entraînement.' : "L'entraîneur reprend la main sur le terrain." });
}

/**
 * Aperçu du match du jour sans rien changer à la partie (pour le direct avec consigne de mi-temps) :
 * la première mi-temps est celle qui sera jouée.
 */
export function apercuMatch(p: Partie): MatchJoue | null {
  const copie = (globalThis as unknown as { structuredClone: <T>(x: T) => T }).structuredClone(p);
  if (copie.terrain) { copie.terrain.miTemps = null; delete copie.terrain.ordres; }
  return continuer(copie).match ?? null;
}

/**
 * Panne d'éclairage : le match est arrêté et se rejouera en entier. À appeler sur la partie telle qu'elle était avant le
 * coup d'envoi. Les autres matchs du jour se jouent.
 */
export function remettreMatch(p: Partie): { ok: boolean; texte: string } {
  lierPartie(p);
  const n = prochainMatch(p), rounds = p.pyramid.rounds[p.seriesId] ?? [], k = n ? n.round - 1 : -1;
  if (!n || n.date !== p.date) return { ok: false, texte: 'Ce match ne peut plus être remis.' };
  const suivant = rounds.slice(k + 1).flatMap((r, i) => (r.matches.some((m) => (m[0] === p.clubId || m[1] === p.clubId) && m[2] < 0) ? [dateDuMatch(p, k + 1 + i, r.date)] : [])).sort()[0];
  const pris = new Set([prochainMatchCoupe(p)?.date, prochainMatchEurope(p)?.date]), libre = (d: string) => !pris.has(d) && (!suivant || d < suivant);
  // Le mercredi de préférence, sinon le premier soir libre avant la journée suivante.
  const jours = [1, 2, 3, 4, 5, 6].map((i) => addDays(p.date, i)), date = jours.find((d) => weekday(d) === 3 && d > addDays(p.date, 1) && libre(d)) ?? jours.find((d) => d > addDays(p.date, 1) && libre(d)) ?? jours[0]!;
  p.reports = [...(p.reports ?? []).filter((x) => x.annee === p.pyramid.year && x.k !== k), { annee: p.pyramid.year, k, base: rounds[k]!.date, date }];
  jouerJournee(p);
  const s = assurerSupporters(p); s.humeur = Math.max(0, s.humeur - 2);
  const texte = `Plus de lumière : l’arbitre renvoie tout le monde chez soi. Le match contre ${p.pyramid.clubs[n.awayId === p.clubId ? n.homeId : n.awayId]!.short} se rejouera en entier le ${date.split('-').reverse().slice(0, 2).join('/')}. Les billets restent valables.`;
  p.nouvelles.push({ date: p.date, type: 'club', texte });
  return { ok: true, texte };
}

/** Contrôle minimal d'une partie chargée (sauvegarde ou fichier importé). */
export function validerPartie(data: unknown): Partie {
  const p = data as Partie;
  if (!p || typeof p !== 'object' || p.version !== PARTIE_VERSION || !p.pyramid?.series || !p.clubId || !p.pyramid.clubs?.[p.clubId]) {
    throw new Error("Ce fichier n'est pas une partie de Président FC.");
  }
  reparerObjectifMontee(p);
  placerClubsPro(p.pyramid);
  reparerEffectifs(p);
  return p;
}
