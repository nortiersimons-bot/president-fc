/**
 * Football professionnel (Challenger Pro League et Jupiler Pro League, niveaux 2 et 1) : contrats et salaires, droits
 * TV, agents, offres pour nos joueurs, licence professionnelle et conférences de presse.
 *
 * On rebranche ici les barèmes du moteur réaliste (finance/economy.ts) : salaires selon le niveau du joueur, son âge et
 * la richesse du club ; droits TV de la D1 et de la D2 ; valeur marchande. Règles reprises du réel (réglages du jeu) :
 * - contrats qui finissent un 30 juin ; en fin de contrat, le joueur part libre ;
 * - fenêtres de transferts du 15 juin au 6 septembre et du 7 janvier au 3 février ;
 * - commission d'agent payée par le club : 5 % de la rémunération (3 % au-dessus de 185 000 € par an) ;
 * - licence : dossier à déposer pour le 16 février, contrôle des dettes échues au 2 mars (3 points de retrait),
 *   décision le 24 avril ; un club sans licence quitte le football professionnel.
 */
import { verserTele } from './tresor.ts';
import { Rng } from '../rng.ts';
import { marketValueEuros, playerWageEuros, tvRightsEuros } from '../finance/economy.ts';
import { seriesTable } from '../pyramid/season.ts';
import { playerAbility } from '../world/positions.ts';
import { weekday } from '../world/dates.ts';
import type { Player } from '../world/types.ts';
import { echelleSalaires, mesureFrance, teleFrance } from './mesure.ts';
import { aisance } from './dettes.ts';
import { encaisserVente, netVente } from './partage.ts';
import type { Partie } from './types.ts';
import { competence } from './carriere.ts';
import { ageDe, niveauDivision, tempsDeJeu } from './mercato.ts';
import { debutDeMois, assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export interface Contrat { salaire: number; fin: string }

/** Ce qu'on met sur la table : salaire mensuel, durée en saisons, prime à la signature. */
export interface TermesContrat { salaire: number; annees: number; prime: number }

export interface OffreJoueur { id: string; playerId: string; club: string; montant: number; jusqua: string }

export type Ton = 'calme' | 'ambition' | 'arbitre' | 'groupe';
export interface Conference { date: string; question: string; contexte: 'victoire' | 'nul' | 'defaite'; jusqua: string }

export interface Pro {
  contrats: Record<string, Contrat>;
  offres: OffreJoueur[];
  /** Saison (année de début) pour laquelle le dossier de licence est déposé. */
  dossier?: number;
  /** Licence refusée pour la saison en cours. */
  refusee?: number;
  /** Points retirés pour dettes échues, saison concernée. */
  retrait?: number;
  conference: Conference | null;
  /** Dernière conférence et questions déjà posées. */
  presse?: { le: string; questions: string[] };
  /** Dernière tentative de prolongation par joueur. */
  tentatives: Record<string, string>;
  /** Joueurs vendus cette saison : les acheteurs ont fait leur marché, les offres se font plus rares. */
  ventes?: { annee: number; n: number };
  nextId: number;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function estPro(p: Partie): boolean {
  return niveau(p) <= 2;
}

/** Réputation du club (0 à 100) déduite de sa force à son niveau. */
export function reputationClub(p: Partie): number {
  const s = p.pyramid.clubs[p.clubId]!.strength;
  return niveau(p) === 1 ? clamp(50 + (s - 12.6) * 35, 5, 100) : clamp(30 + (s - 10.6) * 30, 5, 70);
}

/** Facteur de calage des salaires du moteur réaliste sur l'échelle de force de la pyramide. */
const CALAGE_SALAIRE = 0.65;

/** Salaire mensuel que demande un joueur pour signer ou prolonger ici. */
export function salaireDemande(p: Partie, j: Player): number {
  const l = Math.min(2, niveau(p));
  const w = playerWageEuros(playerAbility(j), ageDe(j, p.date), reputationClub(p), l) * CALAGE_SALAIRE * echelleSalaires(l);
  // Un club très riche paie plus cher : les agents lisent les comptes.
  return Math.max(l === 1 ? 2_500 : 1_900, Math.round((w * (1 + 0.5 * aisance(p))) / 100) * 100);
}

function finSaison(p: Partie, annees: number): string {
  return `${p.pyramid.year + annees}-06-30`;
}

export function assurerPro(p: Partie): Pro {
  p.pro ??= { contrats: {}, offres: [], conference: null, tentatives: {}, nextId: 1 };
  return p.pro;
}

/** Contrat d'un joueur du noyau (créé au besoin pour les joueurs déjà au club). */
export function contratDe(p: Partie, playerId: string): Contrat | null {
  if (!estPro(p)) return null;
  const pr = assurerPro(p);
  const j = p.players[playerId];
  if (!j) return null;
  if (!pr.contrats[playerId]) {
    const rng = Rng.fromSeed(`contrat:${p.seed}:${playerId}`);
    pr.contrats[playerId] = { salaire: Math.round(salaireDemande(p, j) * (0.8 + rng.next() * 0.4) / 100) * 100, fin: finSaison(p, rng.int(1, 3)) };
  }
  return pr.contrats[playerId]!;
}

export function masseSalariale(p: Partie): number {
  if (!estPro(p)) return 0;
  return (p.squads[p.clubId] ?? []).reduce((n, id) => n + (contratDe(p, id)?.salaire ?? 0), 0);
}

/** Droits TV annuels attendus (répartis chaque mois). */
export function droitsTV(p: Partie): number {
  if (!estPro(p)) return 0;
  const table = seriesTable(p.pyramid, p.seriesId);
  const rang = Math.max(0, table.findIndex((r) => r.clubId === p.clubId));
  const part = 1 - rang / Math.max(1, table.length - 1);
  return Math.round(droitsTVPour(p, reputationClub(p), part));
}

/** Droits TV d'une saison pour un club de cette réputation, dans la division du club. */
export const droitsTVPour = (p: Partie, reputation: number, part: number): number => (mesureFrance() ? teleFrance : tvRightsEuros)(niveau(p), reputation, part);

/** Commission de l'agent, payée par le club à la signature. */
export function commissionAgent(salaire: number, annees: number): number {
  const annuel = salaire * 12;
  return Math.round((annuel * annees * (annuel > 185_000 ? 0.03 : 0.05)) / 100) * 100;
}

export function fenetrePro(date: string): boolean {
  const md = date.slice(5);
  return (md >= '06-15' && md <= '09-06') || (md >= '01-07' && md <= '02-03');
}

/** Valeur marchande d'un joueur (pour les offres et les indemnités). */
export function valeurJoueur(p: Partie, j: Player): number {
  const c = p.pro?.contrats[j.id];
  const mois = c ? Math.max(0, (Number(c.fin.slice(0, 4)) - Number(p.date.slice(0, 4))) * 12 + 6 - Number(p.date.slice(5, 7))) : 24;
  const v = marketValueEuros(playerAbility(j), j.potential, ageDe(j, p.date), mois) * (niveau(p) === 1 ? 0.55 : 0.3);
  return Math.round(v / 5_000) * 5_000;
}

/** Ce que le club peut retenir : au-delà d'un point au-dessus de la division, les grands championnats appellent. */
export const attraitClub = (p: Partie): number => Math.min(p.pyramid.clubs[p.clubId]!.strength, niveauDivision(p) + 1);

/** Prolonger un joueur dont le contrat finit dans l'année (une tentative par mois). */
export function prolonger(p: Partie, playerId: string, annees: number): Resultat {
  const pr = assurerPro(p);
  const c = contratDe(p, playerId);
  const j = p.players[playerId];
  if (!c || !j) return { ok: false, texte: 'Pas de contrat à prolonger.' };
  if (c.fin > finSaison(p, 1)) return { ok: false, texte: 'Son contrat court encore plus d’un an.' };
  const derniere = pr.tentatives[playerId];
  if (derniere && derniere.slice(0, 7) === p.date.slice(0, 7)) return { ok: false, texte: 'Son agent ne reviendra pas à la table avant le mois prochain.' };
  pr.tentatives[playerId] = p.date;
  const demande = Math.round(Math.max(c.salaire * 1.08, salaireDemande(p, j)) / 100) * 100;
  const rng = Rng.fromSeed(`prolonger:${p.seed}:${playerId}:${p.date}`);
  const force = attraitClub(p);
  let chance = 0.6 + (j.morale - 50) / 200 + tempsDeJeu(p, playerId) * 0.25 - Math.max(0, playerAbility(j) - force - 0.5) * 0.25 + competence(p, 'negociation') * 0.03;
  if (ageDe(j, p.date) >= 31) chance += 0.15;
  const nom = `${j.firstName} ${j.lastName}`;
  if (!rng.chance(clamp(chance, 0.05, 0.95))) {
    j.morale = clamp(j.morale - 3);
    return { ok: false, texte: `${nom} ne prolonge pas pour l’instant : son agent sonde d’autres clubs.` };
  }
  const com = commissionAgent(demande, annees);
  if (!peutPayer(p, com)) return { ok: false, texte: `Il faut ${com.toLocaleString('fr-BE')} € pour la commission de l’agent.` };
  mouvement(p, 'agents', -com);
  c.salaire = demande;
  c.fin = `${Number(c.fin.slice(0, 4)) + annees}-06-30`;
  j.morale = clamp(j.morale + 6);
  return { ok: true, texte: `${nom} prolonge jusqu’en ${c.fin.slice(0, 4)} : ${demande.toLocaleString('fr-BE')} € par mois (agent : ${com.toLocaleString('fr-BE')} €).` };
}

/** Prolonger aux conditions négociées. */
export function prolongerAux(p: Partie, playerId: string, t: TermesContrat): Resultat {
  const c = contratDe(p, playerId);
  const j = p.players[playerId];
  if (!c || !j) return { ok: false, texte: 'Pas de contrat à prolonger.' };
  const com = commissionAgent(t.salaire, t.annees);
  if (!peutPayer(p, com + t.prime)) return { ok: false, texte: `Il faut ${(com + t.prime).toLocaleString('fr-BE')} € (prime et commission de l’agent).` };
  mouvement(p, 'agents', -com);
  if (t.prime > 0) mouvement(p, 'transferts', -t.prime);
  c.salaire = t.salaire;
  c.fin = `${Number(c.fin.slice(0, 4)) + t.annees}-06-30`;
  j.morale = clamp(j.morale + 6);
  return { ok: true, texte: `${j.firstName} ${j.lastName} prolonge jusqu’en ${c.fin.slice(0, 4)} : ${t.salaire.toLocaleString('fr-BE')} € par mois (agent : ${com.toLocaleString('fr-BE')} €).` };
}

/** Signature d'un joueur recruté au mercato (appelée par le mercato quand le club est pro). */
export function signerContrat(p: Partie, playerId: string, annees = 2, convenu?: number): { salaire: number; commission: number } | null {
  if (!estPro(p)) return null;
  const j = p.players[playerId];
  if (!j) return null;
  const salaire = convenu ?? salaireDemande(p, j);
  const commission = commissionAgent(salaire, annees);
  assurerPro(p).contrats[playerId] = { salaire, fin: finSaison(p, annees) };
  mouvement(p, 'agents', -commission);
  return { salaire, commission };
}

/** Coût d'une recrue pro au mercato : indemnité de transfert selon sa valeur. */
export function indemnitePro(p: Partie, j: Player, niveauOrigine: number): number {
  if (!estPro(p) || !j.clubId || ageDe(j, p.date) <= 21 && niveauOrigine > 2) return 0;
  return Math.round(valeurJoueur(p, j) * (niveauOrigine <= 2 ? 1 : 0.15) / 5_000) * 5_000;
}

const ventesSaison = (p: Partie): number => (p.pro?.ventes?.annee === p.pyramid.year ? p.pro.ventes.n : 0);

export function repondreOffre(p: Partie, offreId: string, accepter: boolean): Resultat {
  const pr = assurerPro(p);
  const o = pr.offres.find((x) => x.id === offreId);
  if (!o) return { ok: false, texte: 'Cette offre n’existe plus.' };
  pr.offres = pr.offres.filter((x) => x.id !== offreId);
  const j = p.players[o.playerId];
  if (!j || !(p.squads[p.clubId] ?? []).includes(o.playerId)) return { ok: false, texte: 'Le joueur n’est plus au club.' };
  const nom = `${j.firstName} ${j.lastName}`;
  if (!accepter) {
    j.morale = clamp(j.morale - 8);
    return { ok: true, texte: `Offre de ${o.club} refusée : ${nom} est déçu.` };
  }
  p.squads[p.clubId] = (p.squads[p.clubId] ?? []).filter((id) => id !== o.playerId);
  if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((t) => (t === o.playerId ? '' : t));
  delete pr.contrats[o.playerId];
  j.clubId = null;
  j.left = p.date;
  encaisserVente(p, o.montant);
  pr.ventes = { annee: p.pyramid.year, n: ventesSaison(p) + 1 };
  pr.offres = pr.offres.filter((x) => x.playerId !== o.playerId);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom} est vendu à ${o.club} pour ${o.montant.toLocaleString('fr-BE')} €.` });
  return { ok: true, texte: `${nom} part à ${o.club} : ${netVente(p, o.montant).toLocaleString('fr-BE')} € dans la caisse, une fois l’agent et les clubs formateurs payés.` };
}

const ACHETEURS = ['un club néerlandais', 'un club français de Ligue 1', 'un club allemand de 2e division', 'un club anglais de Championship', 'un club suisse', 'un club danois', 'un club italien de Serie B', 'un club du top belge'];

/** Licence professionnelle : déposer le dossier (audit des comptes), du 1er janvier au 16 février. */
export function deposerDossier(p: Partie): Resultat {
  const pr = assurerPro(p);
  if (niveau(p) > 3) return { ok: false, texte: 'Le dossier ne concerne que les clubs pros et ceux qui veulent le devenir.' };
  if (pr.dossier === p.pyramid.year) return { ok: false, texte: 'Le dossier de cette saison est déjà déposé.' };
  const md = p.date.slice(5);
  if (!(md >= '01-01' && md <= '02-16')) return { ok: false, texte: 'Le dossier se dépose entre le 1er janvier et le 16 février.' };
  const cout = niveau(p) === 1 ? 25_000 : 12_000;
  if (!peutPayer(p, cout)) return { ok: false, texte: `L’audit coûte ${cout.toLocaleString('fr-BE')} €.` };
  mouvement(p, 'frais fixes', -cout);
  pr.dossier = p.pyramid.year;
  return { ok: true, texte: `Dossier de licence déposé, comptes audités (${cout.toLocaleString('fr-BE')} €).` };
}

export function dossierDepose(p: Partie): boolean {
  return p.pro?.dossier === p.pyramid.year;
}

const QUESTIONS: Record<Conference['contexte'], string[]> = {
  victoire: ['Belle victoire : le club peut-il viser plus haut cette saison ?', 'Vos joueurs ont répondu présent. Un mot pour eux ?', 'Votre entraîneur vient de gagner un pari. Allez-vous le prolonger ?',
    'Tout le monde vous félicite. De quoi vous méfiez-vous ?', 'Des recruteurs étaient en tribune ce soir. Vont-ils repartir les mains vides ?', 'On vous a vu crier au troisième rang. Vous vivez encore les matchs comme ça ?'],
  nul: ['Un point : satisfait ou frustré ?', 'Le score est serré. L’arbitrage vous a-t-il coûté la victoire ?', 'Votre équipe a fini le match à reculons. Est-elle fatiguée ?', 'Deux points perdus ou un point gagné : que dira le classement en mai ?',
    'Des sifflets sont tombés de la tribune à la fin. Les comprenez-vous ?'],
  defaite: ['Encore une défaite : la position de l’entraîneur est-elle menacée ?', 'Les supporters grondent. Que leur dites-vous ?', 'Certaines décisions arbitrales vous ont-elles fâché ?', 'Avez-vous bien recruté l’été dernier ?',
    'Un joueur est rentré au vestiaire sans saluer le public. Que lui direz-vous ?', 'Dormirez-vous cette nuit ?'],
};

export const TONS: Record<Ton, string> = {
  calme: 'Rester mesuré',
  ambition: 'Afficher l’ambition',
  arbitre: 'Critiquer l’arbitrage',
  groupe: 'Défendre le groupe',
};

const QUESTIONS_FORTES = {
  large: ['Quelle démonstration ! Faut-il commencer à parler de titre ?', 'Un score pareil, ça change une saison ?', 'Vos adversaires vont-ils se mettre à vous craindre ?', 'Vos joueurs ont salué le public pendant dix minutes. Que leur avez-vous dit ensuite ?', 'Après une soirée pareille, comment garde-t-on les pieds sur terre ?'],
  lourde: ['Comment expliquez-vous un naufrage pareil ?', 'Avez-vous honte de ce que vos supporters ont vu ?', 'Une telle défaite laisse des traces. Que dites-vous au vestiaire ?', 'Des supporters ont quitté le stade à la mi-temps. Les rembourserez-vous ?', 'Votre entraîneur est resté seul sur le banc après le match. Lui avez-vous parlé ?'],
};

/** Après un match, la presse attend le président (niveaux pros). */
export function proApresMatch(p: Partie, buts: number, contre: number): void {
  if (!estPro(p)) return;
  const pr = assurerPro(p);
  const contexte = buts > contre ? 'victoire' : buts === contre ? 'nul' : 'defaite';
  const rng = Rng.fromSeed(`presse:${p.seed}:${p.date}`);
  // D'habitude, l'entraîneur parle. On réclame le président quand le score fait du bruit ou qu'une série s'installe.
  const ecart = buts - contre;
  const signes = p.matchs.slice(-3).map((m) => Math.sign(m.homeId === p.clubId ? m.result.homeGoals - m.result.awayGoals : m.result.awayGoals - m.result.homeGoals));
  const serie = signes.length === 3 && signes[0] !== 0 && signes.every((x) => x === signes[0]);
  if (Math.abs(ecart) < 3 && !(serie && rng.chance(0.4)) && !rng.chance(0.15)) return;
  // Les journalistes ne reviennent pas chaque semaine, et ils ne reposent pas la question d'hier.
  if (pr.presse && pr.presse.le > addJours(p.date, -18)) return;
  const deja = pr.presse?.questions ?? [], toutes = Math.abs(ecart) >= 3 ? QUESTIONS_FORTES[ecart > 0 ? 'large' : 'lourde'] : QUESTIONS[contexte], neuves = toutes.filter((q) => !deja.includes(q));
  const question = rng.pick(neuves.length ? neuves : toutes);
  pr.presse = { le: p.date, questions: [...deja, question].slice(-12) };
  pr.conference = { date: p.date, contexte, question, jusqua: addJours(p.date, 2) };
}

export function repondrePresse(p: Partie, ton: Ton): Resultat {
  const pr = assurerPro(p);
  const c = pr.conference;
  if (!c) return { ok: false, texte: 'Pas de journalistes ce jour-là.' };
  pr.conference = null;
  const v = assurerVie(p);
  const su = p.supporters;
  const ve = p.vestiaire;
  const com = competence(p, 'communication');
  let texte = '';
  if (ton === 'calme') {
    v.comite.confiance = clamp(v.comite.confiance + 1 + com * 0.3);
    texte = 'Discours posé : la direction apprécie, les journaux n’en font pas leur une.';
  } else if (ton === 'ambition') {
    if (su) su.humeur = clamp(su.humeur + (c.contexte === 'victoire' ? 5 : -2));
    v.comite.confiance = clamp(v.comite.confiance + (c.contexte === 'defaite' ? -3 : 1));
    texte = c.contexte === 'victoire' ? 'Les supporters s’enflamment avec vous.' : 'Parler d’ambition après ce résultat passe mal.';
  } else if (ton === 'arbitre') {
    if (su) su.humeur = clamp(su.humeur + 3);
    const amende = niveau(p) === 1 ? 5_000 : 2_000;
    const rng = Rng.fromSeed(`amende:${p.seed}:${c.date}`);
    if (rng.chance(0.5)) {
      mouvement(p, 'arbitrage', -amende);
      texte = `Les supporters vous suivent, mais le comité sportif vous inflige ${amende.toLocaleString('fr-BE')} € d’amende.`;
    } else texte = 'Les supporters vous suivent ; la fédération ferme les yeux cette fois.';
  } else {
    if (ve) ve.ambiance = clamp(ve.ambiance + 4);
    for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + 2); }
    texte = 'Le vestiaire apprécie votre soutien public.';
  }
  return { ok: true, texte };
}

/** Chaque jour : salaires et droits TV le 1er du mois, offres des acheteurs, licence, presse. */
export function proJour(p: Partie): void {
  const l = niveau(p);
  if (l > 3) return;
  const pr = assurerPro(p);
  const md = p.date.slice(5);
  if (pr.conference && p.date > pr.conference.jusqua) pr.conference = null;
  // Licence : rappel, dettes échues, décision.
  if (md === '01-02') p.nouvelles.push({ date: p.date, type: 'club', texte: 'Licence professionnelle : le dossier est à déposer avant le 16 février (Club › Finances › Pro).' });
  if (md === '02-17' && pr.dossier !== p.pyramid.year && l <= 2) {
    // Le secrétariat dépose en urgence, plus cher.
    mouvement(p, 'frais fixes', -(l === 1 ? 50_000 : 24_000));
    pr.dossier = p.pyramid.year;
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Dossier de licence déposé en urgence par le secrétariat : le cabinet d’audit facture le double.' });
  }
  if (md === '03-02' && l <= 2 && !p.bacASable && assurerVie(p).caisse < 0 && pr.retrait !== p.pyramid.year) {
    pr.retrait = p.pyramid.year;
    const pen = (p.pyramid.penalites ??= {});
    pen[p.clubId] = (pen[p.clubId] ?? 0) + 3;
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Dettes échues au 2 mars : la commission des licences retire 3 points au club.' });
  }
  if (md === '04-24' && l <= 2 && !p.bacASable && assurerVie(p).caisse < 0 && pr.refusee !== p.pyramid.year) {
    pr.refusee = p.pyramid.year;
    (p.pyramid.licenceRefusee ??= []).push(p.clubId);
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Licence refusée : le club quittera le football professionnel en fin de saison. Remettez la caisse à flot pour le 22 mai.' });
  }
  if (md === '05-22' && pr.refusee === p.pyramid.year && (p.bacASable || assurerVie(p).caisse >= 0)) {
    delete pr.refusee;
    p.pyramid.licenceRefusee = (p.pyramid.licenceRefusee ?? []).filter((id) => id !== p.clubId);
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Recours accepté : la licence est finalement accordée.' });
  }
  if (l > 2) return;
  if (debutDeMois(p.date)) {
    mouvement(p, 'salaires', -masseSalariale(p));
    mouvement(p, 'droits TV', verserTele(p, droitsTV(p) / 12));
  }
  // Offres pour nos meilleurs joueurs pendant les fenêtres (le lundi).
  pr.offres = pr.offres.filter((o) => o.jusqua >= p.date);
  if (weekday(p.date) === 1 && fenetrePro(p.date) && pr.offres.length < 3) {
    const rng = Rng.fromSeed(`acheteurs:${p.seed}:${p.date}`);
    const force = p.pyramid.clubs[p.clubId]!.strength;
    for (const id of p.squads[p.clubId] ?? []) {
      const j = p.players[id];
      if (!j || pr.offres.some((o) => o.playerId === id) || p.marche?.empruntes.some((x) => x.playerId === id)) continue;
      // Un joueur arrivé depuis moins d'une saison n'est pas encore à vendre : personne ne l'a vu jouer ici.
      if (p.affaires?.recrues.some((x) => x.id === id && x.le > addJours(p.date, -300))) continue;
      const ecart = playerAbility(j) - force;
      if (ecart < 0.3 || !rng.chance(Math.min(0.16, 0.03 + ecart * 0.05) / (1 + 0.7 * ventesSaison(p)))) continue;
      const montant = Math.round((valeurJoueur(p, j) * (0.75 + rng.next() * 0.5)) / 5_000) * 5_000;
      pr.offres.push({ id: `o${pr.nextId++}`, playerId: id, club: rng.pick(ACHETEURS), montant, jusqua: addJours(p.date, 7) });
      if (pr.offres.length >= 3) break;
    }
  }
}

/** Fin de saison : les contrats échus partent libres. */
export function proFinSaison(p: Partie): string[] {
  if (!p.pro || !estPro(p)) return [];
  const pr = p.pro;
  const partis: string[] = [];
  const fin = `${p.pyramid.year + 1}-06-30`;
  for (const id of [...(p.squads[p.clubId] ?? [])]) {
    const c = pr.contrats[id];
    const j = p.players[id];
    if (!c || !j || c.fin > fin || p.marche?.empruntes.some((x) => x.playerId === id)) continue;
    p.squads[p.clubId] = (p.squads[p.clubId] ?? []).filter((x) => x !== id);
    if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((t) => (t === id ? '' : t));
    delete pr.contrats[id];
    j.clubId = null;
    partis.push(`${j.firstName} ${j.lastName}`);
  }
  pr.offres = [];
  pr.tentatives = {};
  if (partis.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Fins de contrat : ${partis.join(', ')} quitte${partis.length > 1 ? 'nt' : ''} le club libre${partis.length > 1 ? 's' : ''}.` });
  return partis;
}

function addJours(d: string, n: number): string {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
