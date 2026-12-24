/**
 * Transferts du football amateur : prospection dans la région, essais, propositions, départs annoncés.
 *
 * Règles reprises du règlement fédéral (joueurs amateurs, réglages du jeu) :
 * - démission du 1er au 30 avril, effective au 1er juillet ; le joueur reste qualifié jusqu'au 30 juin ;
 * - transferts du 1er juin au 31 août ; de septembre à décembre, un joueur transféré n'est pas qualifié en équipe
 *   première ; un joueur sans club peut s'affilier toute l'année ;
 * - le club ne peut pas désaffilier un joueur en juillet et en août ;
 * - indemnités de formation par saison de formation : 92 € (U6-U11), 190,20 € (U12-U17), 374,20 € (U18-U21) ;
 * - frais administratifs de 12,50 € à charge du club qui accueille.
 * La prime par point du club (cadre financier amateur) est ce que le joueur compare.
 */
import { primeLibre } from './partage.ts';
import { goutDuClub } from './tablee.ts';
import { arriveDeLoin, attachement } from './racines.ts';
import { emploiTenu } from './metiers.ts';
import { accorderBonus, assurerAffaires } from './affaires.ts';
import { noterRecrue } from './encheres.ts';
import { INTERDIT, interditDeRecruter } from './dettes.ts';
import { effetStaff } from './responsables.ts';
import { ajouterFrontalier, estEmprunte, signatureFrontalier } from './marche.ts';
import { transfertEntre } from './rivalites.ts';
import { membre } from './encadrement.ts';
import { faireMonter } from './jeunes.ts';
import { weekday } from '../world/dates.ts';
import { Rng } from '../rng.ts';
import { competence } from './carriere.ts';
import { addDays } from '../world/dates.ts';
import { generatePlayer } from '../world/generate.ts';
import { playerAbility } from '../world/positions.ts';
import { levier } from './acquis.ts';
import type { Player, Position } from '../world/types.ts';
import type { Partie } from './types.ts';
import { commissionAgent, estPro, fenetrePro, indemnitePro, salaireDemande, signerContrat, type TermesContrat } from './pro.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type RoleJoueur = 'titulaire' | 'rotation' | 'remplaçant';
export const ROLES_JOUEUR: RoleJoueur[] = ['titulaire', 'rotation', 'remplaçant'];

export interface Candidat {
  playerId: string;
  /** Club d'origine (null : joueur sans club). */
  origine: string | null;
  niveauOrigine: number;
  distanceKm: number;
  /** Prime par point attendue. */
  attente: number;
  /** Écart d'estimation du niveau tant qu'il n'a pas fait d'essai. */
  flou: number;
  /** Note de l'essai (niveau observé). */
  essai?: number;
  /** Vu jouer sur place. */
  observe?: boolean;
  /** Il ne se plaît plus dans son club. */
  mecontent?: boolean;
  /** Indemnité convenue dans un échange. */
  arrange?: number;
  /** Prix revu après la visite médicale. */
  rabais?: number;
  /** Un emploi promis chez un partenaire du club. */
  emploi?: { sponsor: string; nom: string; plait?: boolean };
  /** Bonus promis s'il signe. */
  bonus?: import('./affaires.ts').CleBonus[];
  /** Centre professionnel qui ne l'a pas gardé. */
  recale?: string;
  /** Invité à jouer l'amical de cette date, puis vu dans ce match. */
  amical?: string;
  vuAmical?: boolean;
  /** Réponse déjà donnée. */
  refus?: boolean;
  /** Un autre club s'intéresse à lui (il peut signer ailleurs la semaine suivante). */
  convoite?: string;
  repere: string;
  /** Dernière démarche du club (vu jouer, invité à l'essai, discussion). */
  suivi?: string;
}

export type RaisonDepart = 'temps de jeu' | 'ambition' | 'déménagement' | 'fin de carrière' | 'prime' | 'départ d’un ami';

export interface Depart { playerId: string; raison: RaisonDepart; convaincu?: boolean; tente?: boolean }

export interface Mercato {
  candidats: Candidat[];
  /** Départs annoncés (effectifs au 1er juillet). */
  departs: Depart[];
  /** Rôle promis à chaque joueur recruté. */
  promesses: Record<string, RoleJoueur>;
  /** Date de chaque promesse. */
  promisLe?: Record<string, string>;
  /** Joueurs non qualifiés en équipe première jusqu'à cette date. */
  nonQualifies: Record<string, string>;
  dernierePropection?: string;
  /** Dernier tour des terrains, par poste recherché (« tous » pour un tour général). */
  prospections?: Record<string, string>;
  annonces?: number;
  /** Recrue proposée par l'entraîneur (il l'a déjà vue jouer). */
  conseil?: { playerId: string; texte: string; jusqua: string };
}

const POSTES_RECHERCHE: Position[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];
export const EFFECTIF_MIN = 16;
export const EFFECTIF_MAX = 30;

export function assurerMercato(p: Partie): Mercato {
  p.mercato ??= { candidats: [], departs: [], promesses: {}, nonQualifies: {} };
  return p.mercato;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function ageDe(j: Player, date: string): number {
  return Number(date.slice(0, 4)) - Number(j.birthDate.slice(0, 4)) - (date.slice(5) < j.birthDate.slice(5) ? 1 : 0);
}

/** Période des transferts : juin à août (et dès la dernière journée jouée). */
export function fenetreOuverte(p: Partie): boolean {
  if (estPro(p)) return fenetrePro(p.date);
  const m = Number(p.date.slice(5, 7));
  return m >= 6 && m <= 8;
}

export function distance(p: Partie, a: string, b: string): number {
  const x = p.pyramid.clubs[a]!, y = p.pyramid.clubs[b]!;
  if (x.lat == null || y.lat == null || x.lon == null || y.lon == null) {
    // Sans coordonnées : même province = club du coin.
    let h = 0;
    for (const ch of a < b ? a + b : b + a) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return (x.province && x.province === y.province ? 4 : 25) + (h % 30);
  }
  return Math.round(Math.hypot((x.lat - y.lat) * 111, (x.lon! - y.lon!) * 71));
}

/** Clubs de la région (même aile, niveau proche), du plus proche au plus loin. */
export function clubsVoisins(p: Partie): string[] {
  const moi = p.pyramid.clubs[p.clubId]!;
  const l = niveau(p);
  const ids: string[] = [];
  for (const s of Object.values(p.pyramid.series)) {
    if (Math.abs(s.level - l) > 2 || s.wing === 'PRO' && l > 3) continue;
    for (const id of s.clubIds) {
      const c = p.pyramid.clubs[id]!;
      if (id === p.clubId || c.reserveOf || c.u23) continue;
      if (c.wing !== moi.wing) continue;
      if (moi.province && c.province && c.province !== moi.province && l >= 6) continue;
      ids.push(id);
    }
  }
  return ids.sort((a, b) => distance(p, p.clubId, a) - distance(p, p.clubId, b)).slice(0, 60);
}

function niveauDe(p: Partie, clubId: string): number {
  for (const s of Object.values(p.pyramid.series)) if (s.clubIds.includes(clubId)) return s.level;
  return niveau(p);
}

/** Prime par point qu'attend un joueur de ce niveau. */
function attenteDe(p: Partie, ability: number, niveauOrigine: number): number {
  const e = ECHELLE[niveauOrigine] ?? ECHELLE[niveau(p)]!;
  const ref = Math.min(e.defraiementMax, Math.max(5, e.defraiementMax * (niveauOrigine >= 8 ? 0.1 : niveauOrigine >= 6 ? 0.25 : 0.45)));
  const force = p.pyramid.clubs[p.clubId]!.strength;
  return Math.round((ref * (1 + (ability - force) * 0.25)) / 5) * 5;
}

/** Quelqu'un vous souffle un nom : un joueur de son club (ou libre), un peu au-dessus de ce qu'on trouve seul. */
export function signalerJoueur(p: Partie, origine: string | null, cle: string): Resultat {
  const m = assurerMercato(p), rng = Rng.fromSeed(`signaler:${p.seed}:${p.date}:${cle}`), force = niveauMarche(p);
  const club = origine && fenetreOuverte(p) ? origine : null, pos = rng.pick(POSTES_RECHERCHE), pid = `j-${p.nextPlayer++}`;
  const j = generatePlayer(rng, pid, pos, force + 0.5 + rng.normal(0, 0.4), p.date, club, [19, 30]), niv = club ? niveauDe(p, club) : niveau(p);
  p.players[pid] = j;
  m.candidats.push({ playerId: pid, origine: club, niveauOrigine: Math.min(9, niv), distanceKm: club ? distance(p, p.clubId, club) : rng.int(3, 30), attente: attenteDe(p, playerAbility(j), Math.min(9, niv)), flou: 0, repere: p.date });
  return { ok: true, texte: `Un nom sur un coin de nappe : ${j.firstName} ${j.lastName}${club ? ', qui veut changer d’air' : ', sans club'}. Il est dans vos joueurs repérés.` };
}

/** Faire le tour des terrains de la région : de nouveaux noms (une fois par semaine). */
export function prospecter(p: Partie, poste?: Position): Resultat {
  const m = assurerMercato(p);
  // Un tour des terrains par poste et par semaine : on peut chercher un gardien et un attaquant en même temps.
  const cle = poste ?? 'tous';
  const pr = (m.prospections ??= {});
  if (pr[cle] && addDays(pr[cle]!, 7) > p.date) return { ok: false, texte: poste ? 'Vous avez déjà cherché à ce poste cette semaine.' : 'Vous avez déjà fait le tour général des terrains cette semaine.' };
  pr[cle] = p.date;
  const rng = Rng.fromSeed(`prospection:${p.seed}:${p.date}:${cle}`);
  // Ceux qui ont dit non disparaissent (les noms sans suite : voir recherches.ts).
  for (const c of m.candidats.filter((c) => c.refus)) delete p.players[c.playerId];
  m.candidats = m.candidats.filter((c) => !c.refus);
  const voisins = clubsVoisins(p);
  const ouvert = fenetreOuverte(p);
  const force = niveauMarche(p);
  const n = rng.int(3, 5) + Math.floor(competence(p, 'reseau') / 2);
  for (let i = 0; i < n; i++) {
    const libre = !ouvert || rng.chance(niveau(p) >= 8 ? 0.45 : 0.3) || voisins.length === 0;
    const origine = libre ? null : voisins[Math.min(voisins.length - 1, Math.floor(Math.pow(rng.next(), 1.6) * voisins.length))]!;
    const niv = origine ? niveauDe(p, origine) : niveau(p) + rng.int(0, 2);
    const base = origine ? p.pyramid.clubs[origine]!.strength : force - 0.6;
    const gout = goutDuClub(p, rng), pos = poste ?? gout?.poste ?? rng.pick(POSTES_RECHERCHE);
    const pid = `j-${p.nextPlayer++}`;
    const j = generatePlayer(rng, pid, pos, base + rng.normal(0, 0.8), p.date, origine, gout?.ages ?? (libre ? [19, 34] : undefined));
    p.players[pid] = j;
    m.candidats.push({
      playerId: pid, origine, niveauOrigine: Math.min(9, niv), distanceKm: origine ? distance(p, p.clubId, origine) : rng.int(3, 30),
      attente: attenteDe(p, playerAbility(j), Math.min(9, niv)), flou: rng.normal(0, 1.3 * (1 - 0.6 * effetStaff(p, 'recruteur')) * (1 - levier(p, 'recrutement'))), repere: p.date,
    });
  }
  ajouterFrontalier(p, rng, poste ?? rng.pick(POSTES_RECHERCHE), force - 0.3);
  return { ok: true, texte: `${n} joueurs repérés${ouvert ? '' : ' (hors période des transferts : seulement des joueurs sans club)'}.` };
}

/** Niveau affiché d'un candidat (exact après l'essai). */
export function niveauEstime(p: Partie, c: Candidat): number {
  const j = p.players[c.playerId]!;
  return c.essai ?? playerAbility(j) + c.flou;
}

/** Inviter à un entraînement à l'essai. */
export function inviterEssai(p: Partie, playerId: string): Resultat {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  if (!c) return { ok: false, texte: 'Ce joueur n’est plus sur la liste.' };
  if (c.essai != null) return { ok: false, texte: 'Il a déjà fait son essai.' };
  c.suivi = p.date;
  const rng = Rng.fromSeed(`essai:${p.seed}:${playerId}`);
  const j = p.players[playerId]!;
  if (c.origine && rng.chance(0.25)) return { ok: false, texte: `${j.firstName} ${j.lastName} ne veut pas venir à l’essai tant qu’il est sous les couleurs de son club.` };
  c.essai = Math.round((playerAbility(j) + rng.normal(0, 0.35)) * 10) / 10;
  return { ok: true, texte: `${j.firstName} ${j.lastName} est venu à l’entraînement : niveau observé ${c.essai.toFixed(1)}.` };
}

/** Entre présidents qui s'apprécient, on s'arrange plus facilement. */
export const lienAvec = (p: Partie, club: string | null | undefined): number => (club ? p.entourage?.liens[`club:${club}`] : undefined) ?? 50;

/** Force moyenne des autres clubs de la division. */
export function niveauDivision(p: Partie): number {
  const l = (p.pyramid.series[p.seriesId]?.clubIds ?? []).filter((id) => id !== p.clubId).map((id) => p.pyramid.clubs[id]!.strength);
  return l.length ? l.reduce((a, b) => a + b, 0) / l.length : p.pyramid.clubs[p.clubId]!.strength;
}

/**
 * Niveau des joueurs que le club peut attirer. Dominer sa division n'y change presque rien : les bons joueurs regardent
 * d'abord où l'on joue. Pour attirer mieux, il faut monter.
 */
export function niveauMarche(p: Partie): number {
  const force = p.pyramid.clubs[p.clubId]!.strength, d = niveauDivision(p);
  return force <= d ? force : d + (force - d) * 0.35;
}

/** De combien un joueur dépasse ce qu'on voit d'ordinaire dans la division (0 : il y est à sa place). */
const tropFort = (p: Partie, j: Player): number => Math.max(0, playerAbility(j) - Math.max(niveauDivision(p), niveauMarche(p)) - 1);

/** Chances qu'un joueur accepte (0 à 100), pour l'affichage. */
export function chancesAccord(p: Partie, playerId: string, role: RoleJoueur): number {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  if (!c) return 0;
  const j = p.players[playerId]!;
  const v = assurerVie(p);
  const l = niveau(p);
  let s = 55;
  if (c.essai != null) s += 6; // venu à l'essai : déjà intéressé
  s += 2 * competence(p, 'negociation');
  s += (c.niveauOrigine - l) * 14; // jouer plus haut attire
  if (l > 2) s += ((v.defraiement - c.attente) / Math.max(10, c.attente)) * 25;
  // Trop fort pour la division : il a mieux ailleurs.
  s -= tropFort(p, j) * 24;
  s += role === 'titulaire' ? 14 : role === 'rotation' ? 3 : -15;
  s -= Math.max(0, c.distanceKm - 10) * 0.5;
  s += c.origine ? -8 : 12;
  if (c.mecontent) s += 20;
  s += c.emploi ? (c.emploi.plait ? 14 : 6) : 0;
  s += (c.bonus?.length ?? 0) * 5 + (c.vuAmical ? 4 : 0) + ((p.affaires?.flair ?? 50) - 50) * 0.12;
  s += (v.comite.confiance - 50) * 0.1;
  if (ageDe(j, p.date) >= 32) s += 6;
  s += (lienAvec(p, c.origine) - 50) * 0.16;
  return Math.round(clamp(s, 3, 95));
}

/** Indemnité due à l'ancien club (formation des jeunes ou arrangement entre clubs). */
export function indemnite(p: Partie, playerId: string): number {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  return c?.rabais ? Math.round((indemnitePleine(p, playerId) * c.rabais) / 10) * 10 : indemnitePleine(p, playerId);
}
function indemnitePleine(p: Partie, playerId: string): number {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  if (!c) return 0;
  if (c.arrange !== undefined) return c.arrange;
  const j = p.players[playerId]!;
  if (!c.origine) return primeLibre(p, j);
  if (estPro(p)) return indemnitePro(p, j, c.niveauOrigine);
  const age = ageDe(j, p.date);
  if (age <= 21) {
    let total = 0;
    for (let a = 6; a < age; a++) total += a <= 11 ? 92 : a <= 17 ? 190.2 : 374.2;
    return Math.round(total);
  }
  // Un bon joueur ne part pas pour rien : l'ancien club demande un geste.
  const ecart = playerAbility(j) - p.pyramid.clubs[c.origine]!.strength;
  return ecart > 0.8 ? Math.round(((300 + ecart * 400) * (c.mecontent ? 0.7 : 1) * (1 - (lienAvec(p, c.origine) - 50) / 250)) / 50) * 50 : 0;
}

/** Hors de la période des transferts, un joueur affilié ailleurs ne peut pas signer. */
export function sousCouleurs(p: Partie, c: Candidat): string | null {
  if (!c.origine || fenetreOuverte(p)) return null;
  return `Il est sous les couleurs de ${p.pyramid.clubs[c.origine]?.name ?? 'son club'} : il faut attendre la prochaine période des transferts (${estPro(p) ? 'janvier ou mi-juin' : 'juin'}).`;
}

/** Proposer au joueur de rejoindre le club avec un rôle. */
export function proposer(p: Partie, playerId: string, role: RoleJoueur, force = false, termes?: TermesContrat): Resultat {
  const m = assurerMercato(p);
  const c = m.candidats.find((x) => x.playerId === playerId);
  if (!c) return { ok: false, texte: 'Ce joueur n’est plus sur la liste.' };
  if (c.refus) return { ok: false, texte: 'Il a déjà dit non.' };
  const attente = sousCouleurs(p, c);
  if (attente) return { ok: false, texte: attente };
  const j = p.players[playerId]!;
  const effectif = p.squads[p.clubId] ?? [];
  if (effectif.length >= EFFECTIF_MAX) return { ok: false, texte: `L’effectif est complet (${EFFECTIF_MAX} joueurs). Libérez quelqu’un d’abord.` };
  if (interditDeRecruter(p)) return { ok: false, texte: INTERDIT };
  const ind = indemnite(p, playerId) + 12.5;
  const agent = estPro(p) ? commissionAgent(termes?.salaire ?? salaireDemande(p, j), termes?.annees ?? 2) + (termes?.prime ?? 0) : 0;
  if (!peutPayer(p, ind + agent)) return { ok: false, texte: `Il faut ${Math.round(ind + agent).toLocaleString('fr-BE')} € en caisse (indemnité${agent ? ', agent' : ''} et frais).` };
  const chance = chancesAccord(p, playerId, role);
  const rng = Rng.fromSeed(`offre:${p.seed}:${playerId}:${role}`);
  if (!force && !rng.chance(chance / 100)) {
    c.refus = true;
    return { ok: false, texte: `${j.firstName} ${j.lastName} décline : ${tropFort(p, j) > 0.4 ? 'des clubs de la division au-dessus l’appellent' : c.niveauOrigine > niveau(p) ? 'il préfère rester à son niveau' : assurerVie(p).defraiement < c.attente ? 'la prime par point est trop faible' : 'le projet ne le convainc pas'}.` };
  }
  mouvement(p, 'transferts', -ind);
  const contrat = signerContrat(p, playerId, termes?.annees ?? 2, termes?.salaire);
  j.clubId = p.clubId;
  j.morale = clamp(j.morale + 10);
  effectif.push(playerId);
  p.squads[p.clubId] = effectif;
  m.candidats = m.candidats.filter((x) => x.playerId !== playerId);
  promettre(p, playerId, role);
  noterRecrue(p, playerId, Math.round(ind - 12.5) + (termes?.prime ?? 0));
  for (const b of c.bonus ?? []) accorderBonus(p, playerId, b);
  emploiTenu(p, playerId, c.emploi);
  arriveDeLoin(p, playerId);
  if (c.recale) assurerAffaires(p).confiance[playerId] = { v: 25, centre: c.recale };
  if (p.terrain) p.terrain.cohesion = Math.max(20, p.terrain.cohesion - 2); // un nouveau à intégrer
  const mois = Number(p.date.slice(5, 7));
  if (c.origine && mois >= 9 && mois <= 12) m.nonQualifies[playerId] = `${Number(p.date.slice(0, 4)) + 1}-07-01`;
  const nom = `${j.firstName} ${j.lastName}`;
  transfertEntre(p, c.origine);
  const juillet = !!m.nonQualifies[playerId];
  const frontalier = signatureFrontalier(p, playerId);
  if (m.conseil?.playerId === playerId) delete m.conseil;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom} signe au club${c.origine ? ` (il vient de ${p.pyramid.clubs[c.origine]!.name})` : ''}.` });
  return { ok: true, texte: `${nom} signe ! Rôle promis : ${role}.${contrat ? ` Salaire : ${contrat.salaire.toLocaleString('fr-BE')} € par mois.` : ''}${juillet ? ' Il ne pourra jouer en équipe première qu’à partir de juillet.' : ''}${frontalier}` };
}

/** Le poste où le noyau est le plus mince (ou le plus faible). */
export function posteLePlusFaible(p: Partie, rng: Rng): Position {
  const besoin: Record<string, number> = { GK: 2, CB: 4, FB: 3, DM: 2, CM: 3, AM: 1, W: 3, ST: 3 };
  const eff = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j);
  let pire: Position = rng.pick(POSTES_RECHERCHE);
  let score = Infinity;
  for (const pos of POSTES_RECHERCHE) {
    const l = eff.filter((j) => j.position === pos);
    const s = l.length / besoin[pos]! + (l.length ? l.reduce((a, j) => a + playerAbility(j), 0) / l.length / 50 : 0);
    if (s < score) { score = s; pire = pos; }
  }
  return pire;
}

/** L'entraîneur propose une recrue pendant la période des transferts (le lundi, si le noyau en a besoin). */
function conseilEntraineur(p: Partie): void {
  const m = assurerMercato(p);
  if (m.conseil && m.conseil.jusqua < p.date) {
    // Il a pu signer entre-temps par la liste des joueurs repérés : on n'efface que celui qui attend encore.
    const id = m.conseil.playerId;
    if (m.candidats.some((c) => c.playerId === id)) { m.candidats = m.candidats.filter((c) => c.playerId !== id); delete p.players[id]; }
    delete m.conseil;
  }
  if (m.conseil || !fenetreOuverte(p) || weekday(p.date) !== 1) return;
  const coach = membre(p, 'entraineur');
  if (!coach) return;
  const effectif = p.squads[p.clubId]?.length ?? 0;
  const rng = Rng.fromSeed(`conseil:${p.seed}:${p.date}`);
  if (effectif >= 24 || !rng.chance(effectif < 20 ? 0.6 : 0.25)) return;
  const force = niveauMarche(p);
  const pos = posteLePlusFaible(p, rng);
  const pid = `j-${p.nextPlayer++}`;
  const tirer = () => generatePlayer(rng, pid, pos, force + (coach.competence - force) * 0.05 + rng.normal(0, 0.5), p.date, null, [20, 31]);
  let j = tirer();
  // Un joueur libre bien trop fort pour la division n'attend pas le coup de fil de l'entraîneur.
  for (let k = 0; k < 6 && playerAbility(j) > Math.max(force, niveauDivision(p)) + 1.3; k++) j = tirer();
  p.players[pid] = j;
  m.candidats.push({ playerId: pid, origine: null, niveauOrigine: niveau(p), distanceKm: rng.int(3, 25), attente: attenteDe(p, playerAbility(j), niveau(p)), flou: 0, essai: Math.round(playerAbility(j) * 10) / 10, repere: p.date });
  m.conseil = { playerId: pid, texte: `${coach.nom} a repéré ${j.firstName} ${j.lastName} (${pos}, sans club) : « Il nous manque quelqu’un à ce poste. Je l’ai vu jouer, il peut nous aider. »`, jusqua: addDays(p.date, 10) };
}

export function suivreConseil(p: Partie, accepter: boolean): Resultat {
  const m = assurerMercato(p);
  const c = m.conseil;
  if (!c) return { ok: false, texte: 'Pas de proposition de l’entraîneur.' };
  delete m.conseil;
  const coach = membre(p, 'entraineur');
  if (!accepter) {
    m.candidats = m.candidats.filter((x) => x.playerId !== c.playerId);
    delete p.players[c.playerId];
    return { ok: true, texte: `${coach?.nom ?? 'L’entraîneur'} prend note.` };
  }
  return proposer(p, c.playerId, 'rotation');
}

/** Le joueur peut-il jouer en équipe première ? */
export function qualifie(p: Partie, playerId: string): boolean {
  const d = p.mercato?.nonQualifies[playerId];
  return !d || p.date >= d;
}

/** Libérer un joueur (désaffiliation : impossible en juillet et en août). */
export function liberer(p: Partie, playerId: string): Resultat {
  const m = assurerMercato(p);
  const mois = Number(p.date.slice(5, 7));
  if (mois === 7 || mois === 8) return { ok: false, texte: 'Le club ne peut pas libérer un joueur en juillet et en août.' };
  const effectif = p.squads[p.clubId] ?? [];
  if (effectif.length <= EFFECTIF_MIN) return { ok: false, texte: `Il faut garder au moins ${EFFECTIF_MIN} joueurs.` };
  const j = p.players[playerId];
  if (!j || !effectif.includes(playerId)) return { ok: false, texte: 'Ce joueur n’est pas au club.' };
  p.squads[p.clubId] = effectif.filter((id) => id !== playerId);
  if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((t) => (t === playerId ? '' : t));
  delete m.promesses[playerId];
  m.departs = m.departs.filter((d) => d.playerId !== playerId);
  if (p.marche) p.marche.empruntes = p.marche.empruntes.filter((x) => x.playerId !== playerId);
  j.clubId = null;
  for (const id of effectif) { const x = p.players[id]; if (x && id !== playerId) x.morale = clamp(x.morale - 1); }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${j.firstName} ${j.lastName} quitte le club.` });
  return { ok: true, texte: `${j.firstName} ${j.lastName} est libéré.` };
}

/** Minutes jouées cette saison par joueur du club. */
export function minutesSaison(p: Partie): Record<string, number> {
  const out: Record<string, number> = {};
  for (const mj of p.matchs) {
    const cote = mj.homeId === p.clubId ? 'home' : 'away';
    for (const l of mj.result.players) if (l.side === cote) out[l.playerId] = (out[l.playerId] ?? 0) + l.minutes;
  }
  return out;
}

/** Promettre un rôle à un joueur : la parole se juge sur les matchs joués depuis ce jour. */
export function promettre(p: Partie, playerId: string, role: RoleJoueur): void {
  const m = assurerMercato(p);
  m.promesses[playerId] = role;
  (m.promisLe ??= {})[playerId] = p.date;
}

/** Le joueur a-t-il une promesse datée, et peut-il jouer ? */
export function estPromis(p: Partie, playerId: string): boolean {
  return !!p.mercato?.promisLe?.[playerId] && qualifie(p, playerId);
}

/** Matchs joués depuis la promesse, et part des minutes que le joueur a eues. */
export function tempsDepuisPromesse(p: Partie, playerId: string): { matchs: number; part: number } {
  const depuis = p.mercato?.promisLe?.[playerId] ?? '';
  let matchs = 0, minutes = 0;
  for (const mj of p.matchs) {
    if (mj.date <= depuis) continue;
    matchs++;
    minutes += mj.result.players.find((l) => l.playerId === playerId)?.minutes ?? 0;
  }
  return { matchs, part: matchs ? minutes / (matchs * 90) : 0 };
}

/** Part du temps de jeu (0 à 1). */
export function tempsDeJeu(p: Partie, playerId: string): number {
  const total = p.matchs.length * 90;
  const reserve = (p.reserve?.minutes[playerId] ?? 0) * 0.5;
  return total ? Math.min(1, ((minutesSaison(p)[playerId] ?? 0) + reserve) / total) : 0.5;
}

/** Chaque jour : annonces de démission en avril. */
/**
 * Le marché vit sans le président : les pistes vieillissent (six semaines), d'autres clubs s'intéressent aux mêmes
 * joueurs et finissent par les signer si personne ne se décide.
 */
function marcheVivant(p: Partie): void {
  const m = assurerMercato(p);
  if (weekday(p.date) !== 1 || !m.candidats.length) return;
  const rng = Rng.fromSeed(`concurrence:${p.seed}:${p.date}`);
  const voisins = clubsVoisins(p).filter((id) => id !== p.clubId);
  const ouvert = fenetreOuverte(p);
  const garde: Candidat[] = [];
  for (const c of m.candidats) {
    const nom = `${p.players[c.playerId]?.firstName ?? ''} ${p.players[c.playerId]?.lastName ?? ''}`.trim();
    if (c.refus) { delete p.players[c.playerId]; continue; }
    if (c.convoite && (ouvert || !c.origine) && rng.chance(0.5)) {
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom}, que vous suiviez, a signé à ${p.pyramid.clubs[c.convoite]?.name ?? 'un autre club'}.` });
      delete p.players[c.playerId];
      continue;
    }
    if (!c.convoite && voisins.length && rng.chance(0.12 + (c.essai ? 0.05 : 0))) {
      c.convoite = rng.pick(voisins);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${p.pyramid.clubs[c.convoite]?.name ?? 'Un club voisin'} s’intéresse aussi à ${nom}. Décidez vite.` });
    }
    garde.push(c);
  }
  m.candidats = garde;
}

export function mercatoJour(p: Partie): void {
  conseilEntraineur(p);
  marcheVivant(p);
  const m = assurerMercato(p);
  if (p.date.slice(5) !== '04-01' || m.annonces === p.pyramid.year || estPro(p)) return;
  m.annonces = p.pyramid.year;
  const rng = Rng.fromSeed(`demissions:${p.seed}:${p.date}`);
  const v = assurerVie(p);
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const l = niveau(p), division = niveauDivision(p);
  for (const id of p.squads[p.clubId] ?? []) {
    const j = p.players[id];
    if (!j || m.departs.some((d) => d.playerId === id) || estEmprunte(p, id)) continue;
    const lien = attachement(p, id); // celui qui entraîne les enfants part moins volontiers
    const age = ageDe(j, p.date);
    const tj = tempsDeJeu(p, id);
    const promis = m.promesses[id];
    let raison: RaisonDepart | null = null;
    if (age >= 34 && rng.chance(0.35 + (age - 34) * 0.15)) raison = 'fin de carrière';
    else if (tj < 0.25 && rng.chance(promis === 'titulaire' ? 0.8 : promis === 'rotation' ? 0.55 : 0.35)) raison = 'temps de jeu';
    else if (l > 1 && playerAbility(j) > force + 0.5 && rng.chance(clamp((playerAbility(j) - division - 1.2) * 0.35, 0, 0.75))) raison = 'ambition';
    else if (v.defraiement < (ECHELLE[l]!.defraiementMax * 0.1) && playerAbility(j) > force && rng.chance(0.15)) raison = 'prime';
    else if (rng.chance(0.03)) raison = 'déménagement';
    if (raison && raison !== 'fin de carrière' && lien && Rng.fromSeed(`attache:${p.seed}:${id}:${p.date}`).chance(lien * 0.7)) raison = null;
    if (raison) m.departs.push({ playerId: id, raison });
  }
  if (m.departs.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Période des démissions : ${m.departs.length} joueur${m.departs.length > 1 ? 's annoncent' : ' annonce'} vouloir partir en fin de saison.` });
}

/** Tenter de convaincre un joueur de rester (une fois). */
export function convaincre(p: Partie, playerId: string): Resultat {
  const m = assurerMercato(p);
  const d = m.departs.find((x) => x.playerId === playerId);
  if (!d) return { ok: false, texte: 'Ce joueur ne veut pas partir.' };
  if (d.tente) return { ok: false, texte: 'Vous lui avez déjà parlé.' };
  d.tente = true;
  const j = p.players[playerId]!;
  const chance = { 'temps de jeu': 0.5, ambition: 0.25, 'déménagement': 0.05, 'fin de carrière': 0.3, prime: 0.45, 'départ d’un ami': 0.5 }[d.raison];
  const rng = Rng.fromSeed(`convaincre:${p.seed}:${playerId}:${p.date}`);
  if (rng.chance(chance + (assurerVie(p).comite.confiance - 50) / 300)) {
    d.convaincu = true;
    if (d.raison === 'temps de jeu') promettre(p, playerId, 'titulaire');
    j.morale = clamp(j.morale + 8);
    return { ok: true, texte: `${j.firstName} ${j.lastName} accepte de rester${d.raison === 'temps de jeu' ? ' si on lui donne sa chance' : ''}.` };
  }
  return { ok: false, texte: `${j.firstName} ${j.lastName} maintient sa décision.` };
}

/** Fin de saison : les démissions prennent effet, les promesses sont remises à zéro. */
export function mercatoFinSaison(p: Partie): string[] {
  const m = assurerMercato(p);
  const partis: string[] = [];
  for (const d of m.departs) {
    if (d.convaincu) continue;
    const j = p.players[d.playerId];
    if (!j) continue;
    p.squads[p.clubId] = (p.squads[p.clubId] ?? []).filter((id) => id !== d.playerId);
    if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((t) => (t === d.playerId ? '' : t));
    j.clubId = null;
    partis.push(`${j.firstName} ${j.lastName}`);
    delete m.promesses[d.playerId];
  }
  m.departs = [];
  // Les promesses valent pour une saison ; celles faites depuis juin portent sur la suivante.
  for (const id of Object.keys(m.promesses)) if ((m.promisLe?.[id] ?? '') < `${p.pyramid.year}-06-01`) { delete m.promesses[id]; delete m.promisLe?.[id]; }
  for (const [id, d] of Object.entries(m.nonQualifies)) if (d <= `${p.pyramid.year}-07-01`) delete m.nonQualifies[id];
  if (partis.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Départs de l’été : ${partis.join(', ')}.` });
  // Un effectif trop court se complète : d'abord les jeunes du club, puis des joueurs que l'entraîneur connaît.
  const cible = EFFECTIF_MIN + 4;
  const force = niveauMarche(p);
  const jeunes = p.jeunes ? [...p.jeunes.pepites].sort((a, b) => b.note - a.note) : [];
  for (const pe of jeunes) {
    if ((p.squads[p.clubId]?.length ?? 0) >= cible || pe.note < force - 1.2) break;
    faireMonter(p, pe.id);
  }
  const manque = Math.ceil((cible - (p.squads[p.clubId]?.length ?? 0)) * (p.realisme ? 0.5 : 1));
  if (manque > 0) {
    const rng = Rng.fromSeed(`complement:${p.seed}:${p.pyramid.year}`);
    const coach = membre(p, 'entraineur');
    const niveauRecrues = force - 0.6 + (coach ? Math.max(-0.2, Math.min(0.4, (coach.competence - force) * 0.08)) : -0.2);
    for (let i = 0; i < manque; i++) {
      const pid = `j-${p.nextPlayer++}`;
      p.players[pid] = generatePlayer(rng, pid, posteLePlusFaible(p, rng), niveauRecrues + rng.normal(0, 0.4), p.date, p.clubId, [19, 31]);
      p.squads[p.clubId]!.push(pid);
      if (estPro(p)) signerContrat(p, pid, 1);
    }
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${coach ? `L’entraîneur ${coach.nom}` : 'Le comité'} complète le noyau avec ${manque} joueur${manque > 1 ? 's' : ''} de la région.` });
  }
  return partis;
}
