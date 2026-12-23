/**
 * Le marché des transferts au-delà des simples signatures :
 * - le dernier jour du mercato, heure par heure (31 août chez les amateurs) ;
 * - aller voir jouer un joueur sur place, le dimanche, avant de l'inviter ;
 * - emprunter pour la saison un joueur sous les couleurs d'un autre club (prêter : voir responsables.ts) ;
 * - joueurs frontaliers (France, Pays-Bas, Luxembourg, Allemagne) : certificat international avant de jouer ;
 * - convention avec un club pro partenaire (jeunes prêtés, priorité sur nos meilleurs jeunes, contribution annuelle) ;
 * - offres des clubs pros pour nos joueurs et clauses de revente (un pourcentage sur la vente suivante).
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { generatePlayer } from '../world/generate.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player, Position } from '../world/types.ts';
import { aDeja, fermerAcquis } from './acquis.ts';
import { assurerMercato, ageDe, distance, EFFECTIF_MAX, EFFECTIF_MIN, fenetreOuverte, lienAvec, promettre, type Candidat, niveauMarche } from './mercato.ts';
import { prixOption } from './affaires.ts';
import { INTERDIT, interditDeRecruter } from './dettes.ts';
import type { Partie } from './types.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export interface Pret { playerId: string; club: string; retour: string; /** Prix convenu pour le garder. */ option?: number }
export interface Clause { nom: string; club: string; pct: number; ability: number; naissance: string; jusqua: number; versee?: number }
export interface OffreAmateur { playerId: string; club: string; montant: number; pct: number; jusqua: string }
export interface Deadline {
  annee: number;
  date: string;
  /** Prochaine heure à jouer (index dans `heures`). */
  heure: number;
  heures: { h: string; texte: string; candidat?: boolean }[];
  /** Candidats apparus pendant la journée : ils s'en vont à minuit. */
  urgents: string[];
  fini?: boolean;
  /** La soirée vécue au bureau. */
  soir?: import('./derniersoir.ts').Soir;
}

export interface Marche {
  /** Joueurs vus sur place (par joueur : on ne va pas voir deux fois le même). */
  observes: Record<string, string>;
  empruntes: Pret[];
  partenaire?: { clubId: string; depuis: number };
  clauses: Clause[];
  offre?: OffreAmateur;
  deadline?: Deadline;
  /** Pays des candidats frontaliers. */
  etrangers: Record<string, string>;
}

export function assurerMarche(p: Partie): Marche {
  p.marche ??= { observes: {}, empruntes: [], clauses: [], etrangers: {} };
  return p.marche;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const nomDe = (j: Player) => `${j.firstName} ${j.lastName}`;

/* ------------------------------------------------------------------ frontaliers */

const NATIONALITE: Record<string, string> = { France: 'FRA', 'Pays-Bas': 'NED', Luxembourg: 'LUX', Allemagne: 'GER', Belgique: 'BEL', Suisse: 'SUI' };

/** Pays voisins d'où viennent des joueurs, selon la province du club. */
export function paysFrontaliers(p: Partie): string[] {
  const pr = p.pyramid.clubs[p.clubId]?.province;
  switch (pr) {
    case 'HT': case 'NA': case 'WVL': return ['France'];
    case 'LX': return ['Luxembourg', 'France'];
    case 'LG': return ['Allemagne', 'Pays-Bas'];
    case 'LIM': case 'ANT': return ['Pays-Bas'];
    case 'HDF': return ['Belgique'];
    case 'ARA': case 'BFC': return ['Suisse'];
    case 'GES': return ['Allemagne', 'Luxembourg', 'Belgique'];
    default: return [];
  }
}

/** Pendant un tour des terrains : de temps en temps un joueur de l'autre côté de la frontière. */
export function ajouterFrontalier(p: Partie, rng: Rng, poste: Position, base: number): void {
  const pays = paysFrontaliers(p);
  if (!pays.length || !rng.chance(0.3)) return;
  const m = assurerMercato(p);
  const mk = assurerMarche(p);
  const pid = `j-${p.nextPlayer++}`;
  const j = generatePlayer(rng, pid, poste, base + rng.normal(0.1, 0.7), p.date, null, [19, 32]);
  const pa = rng.pick(pays);
  j.nationality = NATIONALITE[pa] ?? j.nationality;
  p.players[pid] = j;
  mk.etrangers[pid] = pa;
  const c: Candidat = {
    playerId: pid, origine: null, niveauOrigine: Math.min(9, niveau(p) + rng.int(-1, 1)), distanceKm: rng.int(12, 45),
    attente: 0, flou: rng.normal(0, 1.4), repere: p.date,
  };
  c.attente = Math.max(0, Math.round(((p.vie?.defraiement ?? 20) * (0.7 + rng.next() * (1.1 - 0.7))) / 5) * 5);
  m.candidats.push(c);
}

/** À la signature d'un frontalier : trois semaines pour le certificat international de transfert. */
export function signatureFrontalier(p: Partie, playerId: string): string {
  const mk = assurerMarche(p);
  const pays = mk.etrangers[playerId];
  if (!pays) return '';
  delete mk.etrangers[playerId];
  const m = assurerMercato(p);
  const fin = addDays(p.date, 21);
  if (!m.nonQualifies[playerId] || m.nonQualifies[playerId]! < fin) m.nonQualifies[playerId] = fin;
  mouvement(p, 'transferts', -65);
  return ` Il arrive de ${pays === 'France' ? 'France' : pays === 'Pays-Bas' ? 'des Pays-Bas' : pays === 'Luxembourg' ? 'du Luxembourg' : pays === 'Belgique' ? 'de Belgique' : pays === 'Suisse' ? 'de Suisse' : 'd’Allemagne'} : il faut attendre le certificat international (environ trois semaines) avant qu’il puisse jouer.`;
}

/* ------------------------------------------------------------------ observer */

/** Aller le voir jouer le dimanche, sur place : une idée précise de son niveau et de son caractère. */
export function observer(p: Partie, playerId: string): Resultat {
  const mk = assurerMarche(p);
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  if (!c) return { ok: false, texte: 'Ce joueur n’est plus sur la liste.' };
  if (mk.observes[playerId]) return { ok: false, texte: 'Vous l’avez déjà vu jouer.' };
  const j = p.players[playerId]!;
  mk.observes[playerId] = p.date;
  const rng = Rng.fromSeed(`observer:${p.seed}:${playerId}`);
  const vu = Math.round((playerAbility(j) + rng.normal(0, 0.15)) * 10) / 10;
  c.essai = vu;
  c.suivi = p.date;
  c.observe = true;
  mouvement(p, 'transferts', -(c.distanceKm > 25 ? 25 : 10));
  const lieu = c.origine ? `avec ${p.pyramid.clubs[c.origine]?.name ?? 'son club'}` : mk.etrangers[playerId] ? 'de l’autre côté de la frontière' : 'dans un match de vétérans où il dépanne';
  const marge = j.potential - playerAbility(j);
  const caractere = j.morale > 65 ? 'il encourage tout le monde, un meneur' : j.morale < 40 ? 'il râle beaucoup sur l’arbitre' : 'discret, appliqué';
  return {
    ok: true,
    texte: `Vous êtes allé le voir jouer ${lieu} : niveau observé ${vu.toFixed(1)}. Sur le terrain, ${caractere}${marge > 2.5 && ageDe(j, p.date) < 24 ? ' ; il a encore de la marge' : ''}.`,
  };
}

/* ------------------------------------------------------------------ prêts */

/** Chances qu'un club accepte de nous prêter son joueur (pour l'affichage). */
export function chancesPret(p: Partie, playerId: string): number {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  if (!c?.origine) return 0;
  const j = p.players[playerId]!;
  let s = 45 + (niveau(p) - c.niveauOrigine) * -10 + (ageDe(j, p.date) <= 22 ? 15 : 0);
  s -= Math.max(0, c.distanceKm - 20) * 0.4;
  s += (lienAvec(p, c.origine) - 50) * 0.5;
  return Math.round(clamp(s, 5, 85));
}

/** Demander à son club de nous le prêter pour la saison : pas d'indemnité, il repart le 30 juin. */
export function emprunter(p: Partie, playerId: string, avecOption = false): Resultat {
  if (!fenetreOuverte(p)) return { ok: false, texte: 'Les prêts se font pendant la période des transferts.' };
  const m = assurerMercato(p);
  const mk = assurerMarche(p);
  const c = m.candidats.find((x) => x.playerId === playerId);
  if (!c?.origine) return { ok: false, texte: 'Seul un joueur sous les couleurs d’un autre club peut être prêté.' };
  if (c.refus) return { ok: false, texte: 'Il a déjà dit non.' };
  const eff = p.squads[p.clubId] ?? [];
  if (interditDeRecruter(p)) return { ok: false, texte: INTERDIT };
  if (eff.length >= EFFECTIF_MAX) return { ok: false, texte: `L’effectif est complet (${EFFECTIF_MAX} joueurs).` };
  if (!peutPayer(p, 12.5)) return { ok: false, texte: 'Pas de quoi payer les frais administratifs.' };
  const j = p.players[playerId]!;
  const rng = Rng.fromSeed(`emprunter:${p.seed}:${playerId}`);
  if (!rng.chance((chancesPret(p, playerId) - (avecOption ? 10 : 0)) / 100)) {
    c.refus = true;
    return { ok: false, texte: `${p.pyramid.clubs[c.origine]?.name ?? 'Son club'} refuse de prêter ${nomDe(j)}.` };
  }
  mouvement(p, 'transferts', -12.5);
  j.clubId = p.clubId;
  eff.push(playerId);
  p.squads[p.clubId] = eff;
  m.candidats = m.candidats.filter((x) => x.playerId !== playerId);
  promettre(p, playerId, 'rotation');
  mk.empruntes.push({ playerId, club: c.origine, retour: `${p.pyramid.year + 1}-06-30`, ...(avecOption ? { option: prixOption(p, playerId) } : {}) });
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${nomDe(j)} arrive en prêt de ${p.pyramid.clubs[c.origine]?.name ?? 'un club voisin'}.` });
  return { ok: true, texte: `${nomDe(j)} est prêté au club jusqu’au 30 juin.` };
}

/* ------------------------------------------------------------------ club pro partenaire */

/** Clubs pros du coin avec qui signer une convention (club amateur seulement). */
export function partenairesPossibles(p: Partie): string[] {
  if (niveau(p) <= 2) return [];
  const out: string[] = [];
  for (const s of Object.values(p.pyramid.series)) if (s.level <= 2) for (const id of s.clubIds) if (!p.pyramid.clubs[id]?.u23 && !p.pyramid.clubs[id]?.reserveOf) out.push(id);
  return out.sort((a, b) => distance(p, p.clubId, a) - distance(p, p.clubId, b)).slice(0, 5);
}

/** Contribution annuelle du club pro, selon le niveau du club amateur. */
export function contributionPartenaire(p: Partie): number {
  const l = niveau(p);
  return l >= 8 ? 750 : l >= 6 ? 1500 : l >= 4 ? 3000 : 5000;
}

/** Chances que le club pro accepte (il choisit des clubs bien structurés). */
export function chancesPartenariat(p: Partie, clubId: string): number {
  const l = niveau(p);
  const jeunes = p.jeunes?.equipes?.length ?? 0;
  const d = distance(p, p.clubId, clubId);
  return Math.round(clamp(30 + (9 - l) * 6 + jeunes * 4 - Math.max(0, d - 30) * 0.5, 5, 90));
}

export function signerPartenariat(p: Partie, clubId: string): Resultat {
  const mk = assurerMarche(p);
  if (!partenairesPossibles(p).includes(clubId)) return { ok: false, texte: 'Ce club ne cherche pas de partenaire chez nous.' };
  if (mk.partenaire?.clubId === clubId) return { ok: false, texte: 'La convention est déjà signée.' };
  if (mk.partenaire && mk.partenaire.depuis >= p.pyramid.year) return { ok: false, texte: 'Une convention dure au moins une saison avant d’en changer.' };
  const rng = Rng.fromSeed(`partenaire:${p.seed}:${clubId}:${p.pyramid.year}`);
  const nom = p.pyramid.clubs[clubId]?.name ?? 'Le club pro';
  if (!rng.chance(chancesPartenariat(p, clubId) / 100)) return { ok: false, texte: `${nom} décline : il cherche des clubs avec une école de jeunes plus étoffée.` };
  mk.partenaire = { clubId, depuis: p.pyramid.year };
  mouvement(p, 'transferts', contributionPartenaire(p));
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Convention signée avec ${nom} : des jeunes prêtés chaque été et une priorité sur nos meilleurs espoirs.` });
  return { ok: true, texte: `Convention signée avec ${nom}. Première contribution : ${contributionPartenaire(p).toLocaleString('fr-BE')} €.` };
}

export function romprePartenariat(p: Partie): Resultat {
  const mk = assurerMarche(p);
  if (!mk.partenaire) return { ok: false, texte: 'Aucune convention en cours.' };
  const nom = p.pyramid.clubs[mk.partenaire.clubId]?.name ?? 'le club pro';
  delete mk.partenaire; if (aDeja(p, 'jumeauPro')) fermerAcquis(p, 'jumeauPro');
  return { ok: true, texte: `Convention avec ${nom} terminée.` };
}

/* ------------------------------------------------------------------ offres et clauses de revente */

/** Ce que vaut un joueur amateur pour un club pro (indemnité négociée). */
function prixAmateur(p: Partie, j: Player): number {
  const ecart = playerAbility(j) - p.pyramid.clubs[p.clubId]!.strength;
  const age = ageDe(j, p.date);
  return Math.round((2_000 + Math.max(0, ecart) * 6_000) * (age <= 21 ? 1.6 : age <= 24 ? 1.2 : 0.8) / 500) * 500;
}

/** Répondre à l'offre d'un club pro : refuser, accepter le montant, ou moins d'argent mais une clause de revente. */
export function repondreOffreAmateur(p: Partie, choix: 'refuser' | 'montant' | 'clause'): Resultat {
  const mk = assurerMarche(p);
  const o = mk.offre;
  if (!o) return { ok: false, texte: 'Plus d’offre en cours.' };
  delete mk.offre;
  const j = p.players[o.playerId];
  if (!j || !(p.squads[p.clubId] ?? []).includes(o.playerId)) return { ok: false, texte: 'Le joueur n’est plus au club.' };
  if (choix === 'refuser') {
    j.morale = clamp(j.morale - 12);
    return { ok: true, texte: `Offre de ${o.club} refusée. ${nomDe(j)} est très déçu.` };
  }
  const montant = choix === 'clause' ? Math.round(o.montant * 0.6 / 500) * 500 : o.montant;
  p.squads[p.clubId] = (p.squads[p.clubId] ?? []).filter((id) => id !== o.playerId);
  if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((t) => (t === o.playerId ? '' : t));
  j.clubId = null;
  j.left = p.date;
  mouvement(p, 'transferts', montant);
  if (choix === 'clause') mk.clauses.push({ nom: nomDe(j), club: o.club, pct: o.pct, ability: playerAbility(j), naissance: j.birthDate, jusqua: p.pyramid.year + 5 });
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${nomDe(j)} rejoint ${o.club} (${montant.toLocaleString('fr-BE')} €${choix === 'clause' ? `, ${o.pct} % sur la prochaine vente` : ''}).` });
  return { ok: true, texte: `${nomDe(j)} part à ${o.club} : ${montant.toLocaleString('fr-BE')} € pour le club${choix === 'clause' ? ` et ${o.pct} % s’il est revendu` : ''}.` };
}

/** Un club pro s'intéresse à un de nos joueurs (en juin et juillet, une offre à la fois). */
function offresPros(p: Partie): void {
  const mk = assurerMarche(p);
  if (mk.offre && mk.offre.jusqua < p.date) delete mk.offre;
  if (mk.offre || niveau(p) <= 2 || !fenetreOuverte(p) || p.date.slice(5, 7) === '08') return;
  const rng = Rng.fromSeed(`offrepro:${p.seed}:${p.date}`);
  if (!rng.chance(0.04)) return;
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const cible = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j && ageDe(j, p.date) <= 24 && playerAbility(j) > force + 1.6)
    .filter((j) => !mk.empruntes.some((x) => x.playerId === j.id))
    .sort((a, b) => playerAbility(b) - playerAbility(a))[0];
  if (!cible) return;
  const pros = partenairesPossibles(p);
  const partenaire = mk.partenaire?.clubId;
  const clubId = partenaire && rng.chance(0.6) ? partenaire : pros.length ? rng.pick(pros) : null;
  const club = clubId ? p.pyramid.clubs[clubId]?.name ?? 'Un club pro' : 'Un club pro';
  mk.offre = { playerId: cible.id, club, montant: prixAmateur(p, cible), pct: rng.pick([10, 15, 20]), jusqua: addDays(p.date, 7) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${club} veut ${nomDe(cible)}. Réponse attendue dans la semaine.` });
}

/** Chaque été : les joueurs partis avec une clause sont parfois revendus. */
export function clausesEte(p: Partie): void {
  const mk = assurerMarche(p);
  const rng = Rng.fromSeed(`clauses:${p.seed}:${p.pyramid.year}`);
  const garde: Clause[] = [];
  for (const c of mk.clauses) {
    if (c.jusqua < p.pyramid.year) continue;
    const age = p.pyramid.year - Number(c.naissance.slice(0, 4));
    if (rng.chance(age <= 23 ? 0.22 : 0.12)) {
      const prix = Math.round((40_000 + Math.max(0, c.ability - 8) * (60_000 + rng.next() * (220_000 - 60_000))) * (age <= 23 ? 1.5 : 1) / 5_000) * 5_000;
      const part = Math.round(prix * c.pct / 100);
      mouvement(p, 'transferts', part);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.nom}, formé chez nous, est revendu par ${c.club} pour ${prix.toLocaleString('fr-BE')} € : ${c.pct} % reviennent au club, ${part.toLocaleString('fr-BE')} €.` });
      continue;
    }
    garde.push(c);
  }
  mk.clauses = garde;
}

/* ------------------------------------------------------------------ dernier jour du mercato */

const HEURES = ['9 h', '10 h', '11 h', '12 h', '13 h', '14 h', '15 h', '16 h', '17 h', '18 h', '19 h', '20 h', '21 h', '22 h', '23 h', '23 h 45'];

function dernierJour(p: Partie): boolean {
  return fenetreOuverte(p) && !fenetreOuverte({ ...p, date: addDays(p.date, 1) } as Partie);
}

/** Le dernier jour de la période des transferts : une journée à vivre heure par heure. */
function preparerDeadline(p: Partie): void {
  const mk = assurerMarche(p);
  if (mk.deadline?.date === p.date) return;
  const rng = Rng.fromSeed(`deadline:${p.seed}:${p.date}`);
  const heures: Deadline['heures'] = [];
  const evts = [
    { texte: 'Un club voisin cherche à se séparer d’un joueur à la dernière minute.', candidat: true },
    { texte: 'Un agent de joueurs appelle : son joueur est libre et veut signer ce soir.', candidat: true },
    { texte: 'Un joueur qui ne joue pas chez lui demande à venir chez vous.', candidat: true },
    { texte: 'Le téléphone sonne : rien de concret, un président voisin prend la température.' },
    { texte: 'Rumeur : un de vos joueurs aurait été vu au terrain d’un rival.' },
    { texte: 'Le secrétaire vérifie que toutes les affiliations sont bien encodées.' },
    { texte: 'Le comité demande où en sont les arrivées.' },
  ];
  for (let i = 0; i < HEURES.length; i++) {
    const e = i === HEURES.length - 1 ? { texte: 'Dernières minutes : tout doit être encodé avant minuit.' } : rng.chance(0.45) ? rng.pick(evts) : { texte: 'Calme plat.' };
    heures.push({ h: HEURES[i]!, ...e });
  }
  mk.deadline = { annee: p.pyramid.year, date: p.date, heure: 0, heures, urgents: [] };
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'Dernier jour de la période des transferts : la journée se vit heure par heure (Effectif › Recrutement).' });
}

/** Passer à l'heure suivante du dernier jour. */
export function heureSuivante(p: Partie): Resultat {
  const mk = assurerMarche(p);
  const d = mk.deadline;
  if (!d || d.date !== p.date || d.fini) return { ok: false, texte: 'Ce n’est pas le dernier jour du mercato.' };
  const e = d.heures[d.heure];
  if (!e) { d.fini = true; return { ok: true, texte: 'Minuit : la période des transferts est fermée.' }; }
  d.heure++;
  if (e.candidat) {
    const rng = Rng.fromSeed(`deadline-cand:${p.seed}:${p.date}:${d.heure}`);
    const force = niveauMarche(p);
    const pid = `j-${p.nextPlayer++}`;
    const postes: Position[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];
    const j = generatePlayer(rng, pid, rng.pick(postes), force + rng.normal(0.2, 0.7), p.date, null, [20, 31]);
    p.players[pid] = j;
    assurerMercato(p).candidats.push({
      playerId: pid, origine: null, niveauOrigine: Math.min(9, niveau(p) + rng.int(-1, 1)), distanceKm: rng.int(3, 30),
      attente: Math.round(((p.vie?.defraiement ?? 20) * (0.5 + rng.next() * (0.95 - 0.5))) / 5) * 5, flou: rng.normal(0, 0.9), repere: p.date,
    });
    d.urgents.push(pid);
    e.texte += ` ${nomDe(j)} est sur votre liste jusqu’à minuit.`;
  }
  if (d.heure >= d.heures.length) d.fini = true;
  return { ok: true, texte: `${e.h} : ${e.texte}` };
}

/** Jouer toutes les heures restantes d'un coup. */
export function finirDeadline(p: Partie): Resultat {
  const d = assurerMarche(p).deadline;
  if (!d || d.date !== p.date) return { ok: false, texte: 'Ce n’est pas le dernier jour du mercato.' };
  while (!d.fini) heureSuivante(p);
  return { ok: true, texte: 'La journée est passée. Les joueurs encore sur la liste partent à minuit.' };
}

export function deadlineDuJour(p: Partie): Deadline | null {
  const d = p.marche?.deadline;
  return d && d.date === p.date ? d : null;
}

/* ------------------------------------------------------------------ rythme */

/** Chaque jour. Renvoie true le matin du dernier jour du mercato (Continuer s'y arrête). */
export function marcheJour(p: Partie): boolean {
  const mk = assurerMarche(p);
  // Les candidats de la dernière journée s'en vont à minuit.
  if (mk.deadline && mk.deadline.date < p.date && mk.deadline.urgents.length) {
    const m = assurerMercato(p);
    const set = new Set(mk.deadline.urgents.filter((id) => m.candidats.some((c) => c.playerId === id)));
    m.candidats = m.candidats.filter((c) => !set.has(c.playerId));
    for (const id of set) delete p.players[id];
    mk.deadline.urgents = [];
  }
  offresPros(p);
  if (dernierJour(p)) { preparerDeadline(p); return true; }
  return false;
}

/** Fin de saison : retours de prêt, jeunes du partenaire, priorité du partenaire sur nos meilleurs espoirs. */
export function marcheFinSaison(p: Partie): void {
  const mk = assurerMarche(p);
  const rng = Rng.fromSeed(`marche-fin:${p.seed}:${p.pyramid.year}`);
  // Les joueurs empruntés repartent.
  for (const pr of mk.empruntes) {
    const j = p.players[pr.playerId];
    p.squads[p.clubId] = (p.squads[p.clubId] ?? []).filter((id) => id !== pr.playerId);
    if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((t) => (t === pr.playerId ? '' : t));
    if (p.mercato) delete p.mercato.promesses[pr.playerId];
    if (j) j.clubId = p.pyramid.clubs[pr.club] ? pr.club : null;
  }
  if (mk.empruntes.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Fin des prêts : ${mk.empruntes.length} joueur${mk.empruntes.length > 1 ? 's retournent' : ' retourne'} dans son club.` });
  mk.empruntes = [];
  mk.observes = {};
  // Convention avec le club pro.
  const pa = mk.partenaire;
  if (pa && p.pyramid.clubs[pa.clubId] && niveau(p) > 2) {
    const nom = p.pyramid.clubs[pa.clubId]!.name;
    // L'accord venu par lettre est déjà payé chaque mois : pas deux fois la même somme.
    if (!aDeja(p, 'jumeauPro')) mouvement(p, 'transferts', contributionPartenaire(p));
    // Priorité sur notre meilleur espoir.
    const force = niveauMarche(p);
    const top = p.jeunes ? [...p.jeunes.pepites].sort((a, b) => b.potentiel - a.potentiel)[0] : undefined;
    if (top && p.jeunes && top.potentiel >= force + 3 && rng.chance(0.5)) {
      p.jeunes.pepites = p.jeunes.pepites.filter((x) => x.id !== top.id);
      const ind = Math.round((1_500 + (top.potentiel - force) * 600) / 100) * 100;
      mouvement(p, 'transferts', ind);
      mk.clauses.push({ nom: top.nom, club: nom, pct: 15, ability: top.potentiel - 1, naissance: `${p.pyramid.year - top.age}-01-01`, jusqua: p.pyramid.year + 6 });
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom} fait valoir sa priorité : ${top.nom} part dans son académie (${ind.toLocaleString('fr-BE')} € et 15 % sur une future vente).` });
    }
    // Un ou deux jeunes prêtés pour la saison.
    const n = rng.int(1, 2);
    for (let i = 0; i < n && (p.squads[p.clubId]?.length ?? 0) < EFFECTIF_MAX; i++) {
      const pid = `j-${p.nextPlayer++}`;
      const postes: Position[] = ['CB', 'FB', 'CM', 'W', 'ST', 'GK'];
      const j = generatePlayer(rng, pid, rng.pick(postes), force + rng.normal(0.4, 0.4), `${p.pyramid.year}-07-01`, p.clubId, [18, 20]);
      p.players[pid] = j;
      p.squads[p.clubId]!.push(pid);
      mk.empruntes.push({ playerId: pid, club: pa.clubId, retour: `${p.pyramid.year + 1}-06-30` });
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom} nous prête ${nomDe(j)} (${ageDe(j, `${p.pyramid.year}-07-01`)} ans) pour la saison.` });
    }
  }
}

/** Joueurs prêtés au club (pour l'affichage). */
export function estEmprunte(p: Partie, playerId: string): Pret | undefined {
  return p.marche?.empruntes.find((x) => x.playerId === playerId);
}
