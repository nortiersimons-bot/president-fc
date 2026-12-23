/**
 * La présidence au quotidien, hors du terrain :
 * - la vie du président (un travail, une famille : les soirées au club sont comptées) ;
 * - la lettre mensuelle aux membres ; la cagnotte participative (un projet précis) ; le jumelage avec un club étranger ;
 * - la télé régionale qui demande un reportage ; le maillot de la saison suivante voté par les supporters ;
 * - le joueur de la saison (vote des supporters) et le trophée du club de l'année (la gestion récompensée) ;
 * - le passage de l'ASBL en société anonyme en montant vers le haut de la pyramide.
 * Délais propres à chaque cible : une lettre par mois, une cagnotte par projet, un reportage par demande.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player } from '../world/types.ts';
import { nomActionnaire } from './business.ts';
import { acheterMinibus, PRIX_MINIBUS } from './gamins.ts';
import { assurerMateriel } from './materiel.ts';
import { assurerCarriere } from './carriere.ts';
import { assurerCourrier } from './courrier.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire } from './vestiaire.ts';
import type { MotifMaillot, Partie } from './types.ts';
import { poidsArgent } from './mesure.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type TonLettre = 'transparent' | 'optimiste' | 'exigeant';
export type ProjetCagnotte = 'vestiaires' | 'minibus' | 'eclairage' | 'tribune' | 'ecole';

export const PROJETS_CAGNOTTE: Record<ProjetCagnotte, { nom: string; objectif: number }> = {
  vestiaires: { nom: 'Rafraîchir les vestiaires', objectif: 6_000 },
  minibus: { nom: 'Un minibus pour les jeunes', objectif: 12_000 },
  eclairage: { nom: 'Réparer l’éclairage', objectif: 4_000 },
  tribune: { nom: 'Un toit sur la tribune', objectif: 15_000 },
  ecole: { nom: 'Des ballons et des chasubles pour l’école des jeunes', objectif: 2_500 },
};

const PAYS = [
  { pays: 'France', clubs: ['US Avesnes', 'AS Bavay', 'FC Hautmont', 'ES Maubeuge-Nord'] },
  { pays: 'Pays-Bas', clubs: ['VV Zeeland', 'SV Oranje', 'RKVV Brabantia'] },
  { pays: 'Allemagne', clubs: ['SV Eifel 09', 'TuS Rheinland', 'FC Westerwald'] },
  { pays: 'Italie', clubs: ['ASD Valle Belga', 'US Paesana'] },
  { pays: 'Pologne', clubs: ['KS Górnik Wieś', 'LKS Polana'] },
];

export interface Presidence {
  /** Tension à la maison, 0 (sereine) à 100 (au bord de la rupture). */
  tension: number;
  /** Soirées par semaine passées au club. */
  soirees: number;
  /** Soirées déjà prises cette semaine (à partir du lundi) par ce que le président fait en personne. */
  prises?: { semaine: string; n: number };
  /** Repos imposé par la famille jusqu'à cette date. */
  reposJusqua?: string;
  vacances?: number;
  lettres: Record<string, TonLettre>;
  cagnottes: { projet: ProjetCagnotte; debut: string; fin: string; recolte: number; versee?: boolean }[];
  jumelage?: { club: string; pays: string; depuis: number; dernierTournoi?: number };
  tele?: { sujet: string; expire: string };
  teleVus?: number;
  voteMaillot?: { annee: number; options: MotifMaillot[]; votes: number[]; elu?: MotifMaillot };
  maillotElu?: MotifMaillot;
  joueursSaison: { annee: number; nom: string }[];
  clubAnnee: number[];
  forme: 'asbl' | 'sa';
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function assurerPresidence(p: Partie): Presidence {
  p.presidence ??= { tension: 25, soirees: 2, lettres: {}, cagnottes: [], joueursSaison: [], clubAnnee: [], forme: niveau(p) <= 2 ? 'sa' : 'asbl' };
  return p.presidence;
}

/* ---------------------------------------------------------------- vie du président */

/** Président salarié de son club en pro : pas d'autre travail, mais la famille compte toujours. */
export function reglerSoirees(p: Partie, n: number): Resultat {
  const pr = assurerPresidence(p);
  if (pr.reposJusqua && pr.reposJusqua > p.date && n > 1) return { ok: false, texte: 'Vous avez promis à la maison de lever le pied jusqu’au ' + pr.reposJusqua.split('-').reverse().join('/') + '.' };
  pr.soirees = Math.max(0, Math.min(5, Math.round(n)));
  return { ok: true, texte: `${pr.soirees} soirée${pr.soirees > 1 ? 's' : ''} par semaine au club.` };
}

export function prendreVacances(p: Partie): Resultat {
  const pr = assurerPresidence(p);
  const mois = Number(p.date.slice(5, 7));
  if (mois !== 7 && mois !== 8) return { ok: false, texte: 'Les vacances en famille, c’est en juillet ou en août.' };
  if (pr.vacances === p.pyramid.year) return { ok: false, texte: 'Vous êtes déjà parti cet été.' };
  pr.vacances = p.pyramid.year;
  pr.tension = clamp(pr.tension - 30);
  return { ok: true, texte: 'Deux semaines en famille, téléphone coupé (ou presque). La maison respire.' };
}

/** Effet hebdomadaire des soirées : le club va mieux quand le président est là ; la maison, moins. */
function semainePresident(p: Partie): void {
  const pr = assurerPresidence(p);
  const rng = Rng.fromSeed(`president:${p.seed}:${p.date}`);
  const n = pr.reposJusqua && pr.reposJusqua > p.date ? Math.min(1, pr.soirees) : pr.soirees;
  const v = assurerVie(p);
  // Présence au club.
  for (const b of v.benevoles) b.motivation = clamp(b.motivation + (n - 2) * 0.6);
  if (p.vestiaire) p.vestiaire.ambiance = clamp(p.vestiaire.ambiance + (n - 2) * 0.3);
  if (n === 0) v.comite.confiance = clamp(v.comite.confiance - 0.5);
  // À la maison (et au travail en amateur).
  const pro = niveau(p) <= 2;
  pr.tension = clamp(pr.tension + (n - (pro ? 3 : 2)) * 2.2 - 1);
  if (!pro && n >= 4 && rng.chance(0.06)) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Votre chef vous fait remarquer que vous avez la tête ailleurs ces temps-ci.' });
  if (pr.tension >= 80 && !(pr.reposJusqua && pr.reposJusqua > p.date)) {
    pr.reposJusqua = addDays(p.date, 28);
    pr.tension = clamp(pr.tension - 20);
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Scène à la maison : vous promettez de lever le pied pendant un mois (une soirée par semaine au club au plus).' });
  }
}

/* ---------------------------------------------------------------- lettre aux membres */

export function ecrireLettre(p: Partie, ton: TonLettre): Resultat {
  const pr = assurerPresidence(p);
  const mois = p.date.slice(0, 7);
  if (pr.lettres[mois]) return { ok: false, texte: 'La lettre de ce mois est déjà partie.' };
  pr.lettres[mois] = ton;
  for (const k of Object.keys(pr.lettres)) if (k < `${Number(p.date.slice(0, 4)) - 1}${p.date.slice(4, 7)}`) delete pr.lettres[k];
  const v = assurerVie(p);
  const s = assurerSupporters(p);
  const caisseOk = v.caisse >= 0;
  const forme = p.matchs.slice(-4).reduce((a, m) => {
    const dom = m.homeId === p.clubId;
    const [x, y] = dom ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals];
    return a + (x > y ? 1 : x < y ? -1 : 0);
  }, 0);
  if (ton === 'transparent') {
    v.comite.confiance = clamp(v.comite.confiance + 2);
    s.humeur = clamp(s.humeur + (caisseOk ? 1 : -1));
    if (p.federation && p.federation.impayes > 0) p.federation.impayes = Math.round(p.federation.impayes * 0.85);
    return { ok: true, texte: `Lettre envoyée : les comptes, les résultats, les chantiers. Les membres apprécient la franchise${p.federation?.impayes ? ' ; quelques retardataires paient leur cotisation' : ''}.` };
  }
  if (ton === 'optimiste') {
    if (forme < -1 || !caisseOk) { v.comite.confiance = clamp(v.comite.confiance - 2); s.humeur = clamp(s.humeur - 2); return { ok: true, texte: 'Lettre envoyée, tout va bien… Les membres, qui voient les résultats, haussent les épaules.' }; }
    s.humeur = clamp(s.humeur + 3);
    return { ok: true, texte: 'Lettre envoyée : l’enthousiasme gagne les membres.' };
  }
  const ve = assurerVestiaire(p);
  ve.ambiance = clamp(ve.ambiance + (forme < 0 ? 2 : -1));
  v.comite.confiance = clamp(v.comite.confiance + 1);
  s.humeur = clamp(s.humeur - 1);
  return { ok: true, texte: 'Lettre envoyée : vous demandez plus d’engagement à tout le monde, joueurs compris.' };
}

/* ---------------------------------------------------------------- cagnotte */

export function lancerCagnotte(p: Partie, projet: ProjetCagnotte): Resultat {
  const pr = assurerPresidence(p);
  if (pr.cagnottes.some((c) => c.projet === projet && !c.versee)) return { ok: false, texte: 'Une cagnotte est déjà ouverte pour ce projet.' };
  if (pr.cagnottes.some((c) => c.projet === projet && c.debut > addDays(p.date, -365))) return { ok: false, texte: 'Les donateurs ont déjà été sollicités pour ce projet cette année.' };
  if (projet === 'minibus' && p.gamins?.minibus) return { ok: false, texte: 'Le club a déjà son minibus. Il est garé devant vous.' };
  pr.cagnottes.push({ projet, debut: p.date, fin: addDays(p.date, 45), recolte: 0 });
  return { ok: true, texte: `Cagnotte ouverte pour 45 jours : « ${PROJETS_CAGNOTTE[projet].nom} » (objectif ${PROJETS_CAGNOTTE[projet].objectif.toLocaleString('fr-BE')} €).` };
}

function cagnottesJour(p: Partie): void {
  const pr = assurerPresidence(p);
  if (!pr.cagnottes.some((c) => !c.versee)) return;
  const rng = Rng.fromSeed(`cagnotte:${p.seed}:${p.date}`);
  const s = assurerSupporters(p);
  const abonnes = p.courrier?.reseau.abonnes ?? 300;
  for (const c of pr.cagnottes) {
    if (c.versee) continue;
    if (c.fin <= p.date) {
      c.versee = true;
      const f = PROJETS_CAGNOTTE[c.projet];
      mouvement(p, 'événements', c.recolte);
      if (c.projet === 'vestiaires' && p.stade) p.stade.installations.vestiaires.etat = clamp(p.stade.installations.vestiaires.etat + Math.round(20 * Math.min(1, c.recolte / f.objectif)));
      if (c.projet === 'eclairage' && p.stade) p.stade.installations.eclairage.etat = clamp(p.stade.installations.eclairage.etat + Math.round(25 * Math.min(1, c.recolte / f.objectif)));
      if (c.projet === 'tribune' && p.stade) p.stade.installations.tribune.etat = clamp(p.stade.installations.tribune.etat + Math.round(25 * Math.min(1, c.recolte / f.objectif)));
      if (c.projet === 'ecole') { const part = Math.min(1, c.recolte / f.objectif); assurerMateriel(p).ballons += Math.round(12 * part); for (const e of p.jeunes?.equipes ?? []) e.qualite = clamp(e.qualite + 2 * part); }
      // L'argent du minibus achète le minibus, si la somme y est.
      if (c.projet === 'minibus' && c.recolte >= PRIX_MINIBUS && acheterMinibus(p).ok) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le minibus des jeunes est sur le parking, payé par la cagnotte. Les donateurs ont signé sur la portière.' });
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Cagnotte « ${f.nom} » close : ${Math.round(c.recolte).toLocaleString('fr-BE')} € récoltés${c.recolte >= f.objectif ? ', objectif atteint !' : '.'}` });
      if (c.recolte >= f.objectif) s.humeur = clamp(s.humeur + 3);
      continue;
    }
    // Les premiers jours et les derniers rapportent le plus.
    const reste = (Date.parse(c.fin) - Date.parse(p.date)) / 864e5;
    const elan = reste > 38 || reste < 5 ? 1.8 : 0.7;
    c.recolte += Math.max(0, (s.noyau * 0.35 + abonnes * 0.02) * (s.humeur / 60) * elan * (0.6 + rng.next() * 0.8) / 4);
  }
}

/* ---------------------------------------------------------------- jumelage */

export function proposerJumelage(p: Partie): Resultat {
  const pr = assurerPresidence(p);
  if (pr.jumelage) return { ok: false, texte: `Le club est déjà jumelé avec ${pr.jumelage.club}.` };
  if (!peutPayer(p, 300)) return { ok: false, texte: 'Il faut 300 € pour la réception.' };
  const rng = Rng.fromSeed(`jumelage:${p.seed}:${p.pyramid.year}`);
  const z = rng.pick(PAYS);
  pr.jumelage = { club: rng.pick(z.clubs), pays: z.pays, depuis: p.pyramid.year };
  mouvement(p, 'événements', -300);
  assurerVie(p).commune.relation = clamp(assurerVie(p).commune.relation + 3);
  return { ok: true, texte: `Jumelage signé avec ${pr.jumelage.club} (${z.pays}). Un tournoi de jeunes chaque été, une année chez eux, l’année suivante chez nous.` };
}

function tournoiJumelage(p: Partie): void {
  const pr = assurerPresidence(p);
  const j = pr.jumelage;
  if (!j || j.dernierTournoi === p.pyramid.year || p.date.slice(5) !== '07-15') return;
  j.dernierTournoi = p.pyramid.year;
  const chezNous = (p.pyramid.year - j.depuis) % 2 === 1;
  mouvement(p, 'événements', chezNous ? -900 : -1_800);
  if (chezNous) mouvement(p, 'buvette', 1_100);
  assurerCourrier(p).reseau.abonnes += 40;
  assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + 2);
  for (const e of p.jeunes?.equipes ?? []) e.qualite = clamp(e.qualite + 1);
  p.nouvelles.push({ date: p.date, type: 'club', texte: chezNous ? `Tournoi de jumelage au club : les jeunes de ${j.club} sont logés chez nos familles.` : `Nos jeunes partent jouer le tournoi de jumelage chez ${j.club} (${j.pays}).` });
}

/* ---------------------------------------------------------------- télé régionale */

export function repondreTele(p: Partie, accepter: boolean): Resultat {
  const pr = assurerPresidence(p);
  const t = pr.tele;
  if (!t) return { ok: false, texte: 'Plus de demande en cours.' };
  delete pr.tele;
  if (!accepter) { const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 2); assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation - 0.6); return { ok: true, texte: 'Vous déclinez : la télé filme le club voisin. Vendredi soir, au bar, personne n’a parlé pendant le reportage.' }; }
  const rng = Rng.fromSeed(`tele:${p.seed}:${p.date}`);
  const s = assurerSupporters(p);
  assurerCourrier(p).reseau.abonnes += Math.round(60 + rng.next() * 140);
  s.humeur = clamp(s.humeur + 3);
  assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation + 1);
  if (rng.chance(0.25)) {
    const v = assurerVie(p);
    v.comite.confiance = clamp(v.comite.confiance - 2);
    return { ok: true, texte: 'Le reportage passe vendredi soir. Une phrase coupée au montage fait jaser au comité, mais le club n’a jamais eu autant de vues.' };
  }
  return { ok: true, texte: 'Le reportage passe vendredi soir : de nouveaux abonnés, et les supporters sont fiers.' };
}

const SUJETS_TELE = ['les bénévoles qui font vivre le club', 'la buvette et ses habitués', 'l’école des jeunes', 'un dimanche au club avant le derby', 'le parcours du club en coupe', 'le président et son double emploi'];

function teleJour(p: Partie): void {
  const pr = assurerPresidence(p);
  if (pr.tele && pr.tele.expire < p.date) delete pr.tele;
  const l = niveau(p);
  if (pr.tele || l < 3 || l > 8 || weekday(p.date) !== 2 || pr.teleVus === Number(p.date.slice(0, 7).replace('-', ''))) return;
  const rng = Rng.fromSeed(`tele-demande:${p.seed}:${p.date}`);
  if (!rng.chance(0.08)) return;
  pr.teleVus = Number(p.date.slice(0, 7).replace('-', ''));
  pr.tele = { sujet: rng.pick(SUJETS_TELE), expire: addDays(p.date, 7) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La télé régionale veut tourner un reportage sur ${pr.tele.sujet}.` });
}

/* ---------------------------------------------------------------- maillot voté */

const MAILLOTS: MotifMaillot[] = ['uni', 'rayures', 'cerceaux', 'moitie', 'echarpe', 'manches'];

export function lancerVoteMaillot(p: Partie): Resultat {
  const pr = assurerPresidence(p);
  const mois = Number(p.date.slice(5, 7));
  if (mois < 3 || mois > 5) return { ok: false, texte: 'Le vote pour le maillot de la saison prochaine se fait au printemps (mars à mai).' };
  if (pr.voteMaillot?.annee === p.pyramid.year) return { ok: false, texte: 'Le vote de cette saison est déjà lancé.' };
  const rng = Rng.fromSeed(`vote-maillot:${p.seed}:${p.pyramid.year}`);
  const options = [...MAILLOTS].sort(() => rng.next() - 0.5).slice(0, 3);
  pr.voteMaillot = { annee: p.pyramid.year, options, votes: [0, 0, 0] };
  return { ok: true, texte: 'Vote lancé sur les réseaux : les supporters choisissent le maillot de la saison prochaine (résultat le 1er juin).' };
}

function voteMaillotJour(p: Partie): void {
  const pr = assurerPresidence(p);
  const v = pr.voteMaillot;
  if (!v || v.elu) return;
  const rng = Rng.fromSeed(`votes:${p.seed}:${p.date}`);
  for (let i = 0; i < 3; i++) v.votes[i]! += rng.int(0, 12) + (i === 0 ? 2 : 0);
  if (p.date.slice(5) === '06-01') {
    const i = v.votes.indexOf(Math.max(...v.votes));
    v.elu = v.options[i]!;
    if (p.identite) p.identite.maillot = v.elu; else pr.maillotElu = v.elu;
    assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + 3);
    assurerCourrier(p).reseau.abonnes += 50;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Les supporters ont voté : le maillot de la saison prochaine sera « ${v.elu} » (${v.votes.reduce((a, b) => a + b, 0)} votes).` });
  }
}

/* ---------------------------------------------------------------- société anonyme */

export function peutPasserEnSA(p: Partie): boolean {
  return assurerPresidence(p).forme === 'asbl' && niveau(p) <= 4;
}

export function apportsPossibles(p: Partie): number {
  const l = niveau(p);
  const rep = assurerCarriere(p).reputation;
  return Math.round(({ 4: 60_000, 3: 180_000, 2: 800_000, 1: 3_000_000 } as Record<number, number>)[l]! * poidsArgent(l) ** 0.7 * (0.6 + rep / 100) / 10_000) * 10_000;
}

/** Transformer l'ASBL en société anonyme et ouvrir le capital à des actionnaires. */
export function passerEnSA(p: Partie): Resultat {
  const pr = assurerPresidence(p);
  if (!peutPasserEnSA(p)) return { ok: false, texte: pr.forme === 'sa' ? 'Le club est déjà une société.' : 'Pas avant la Nationale 1 : à ce niveau, l’ASBL suffit.' };
  if (!peutPayer(p, 8_000)) return { ok: false, texte: 'Il faut 8 000 € pour le notaire et le réviseur.' };
  mouvement(p, 'frais fixes', -8_000);
  const apport = apportsPossibles(p);
  pr.forme = 'sa';
  mouvement(p, 'comité', apport);
  // Le capital a un visage : quelqu'un a payé, et il regardera les résultats.
  const a = (p.actionnaire ??= { nom: nomActionnaire(p), patience: 65, apports: {} });
  a.apports[p.pyramid.year] = (a.apports[p.pyramid.year] ?? 0) + apport; a.patience = clamp(a.patience + 5);
  const v = assurerVie(p);
  for (const b of v.benevoles) b.motivation = clamp(b.motivation - 8);
  v.comite.confiance = clamp(v.comite.confiance + 5);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club devient une société anonyme : des actionnaires apportent ${apport.toLocaleString('fr-BE')} €. Certains bénévoles se demandent s’ils travaillent encore pour un club ou pour une entreprise.` });
  return { ok: true, texte: `Société anonyme constituée : ${apport.toLocaleString('fr-BE')} € de capital frais. Désormais, ${a.nom} regarde le classement et les comptes.` };
}

/* ---------------------------------------------------------------- fin de saison */

/** Le joueur de la saison (vote des supporters) et le trophée du club de l'année. */
export function presidenceFinSaison(p: Partie, position: number, taille: number): void {
  const pr = assurerPresidence(p);
  const rng = Rng.fromSeed(`fin-presidence:${p.seed}:${p.pyramid.year}`);
  const minutes: Record<string, number> = {};
  const buts: Record<string, number> = {};
  for (const m of p.matchs) {
    const cote = m.homeId === p.clubId ? 'home' : m.awayId === p.clubId ? 'away' : null;
    if (!cote) continue;
    for (const l of m.result.players) if (l.side === cote) minutes[l.playerId] = (minutes[l.playerId] ?? 0) + l.minutes;
    for (const e of m.result.events) if (e.type === 'goal' && e.side === cote && e.playerId) buts[e.playerId] = (buts[e.playerId] ?? 0) + 1;
  }
  const eff = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j);
  const score = (j: Player) => (minutes[j.id] ?? 0) / 90 + (buts[j.id] ?? 0) * 2.5 + playerAbility(j) + rng.normal(0, 2);
  const top = [...eff].sort((a, b) => score(b) - score(a))[0];
  if (top) {
    top.morale = clamp(top.morale + 15);
    const nom = `${top.firstName} ${top.lastName}`;
    pr.joueursSaison.push({ annee: p.pyramid.year, nom });
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Joueur de la saison, élu par les supporters : ${nom} (${buts[top.id] ?? 0} but${(buts[top.id] ?? 0) > 1 ? 's' : ''}).` });
  }
  // Club de l'année : la gestion autant que les résultats.
  const v = assurerVie(p);
  const f = p.federation;
  const s = assurerSupporters(p);
  let note = 0;
  note += v.caisse > 0 ? 2 : -2;
  note += (1 - position / Math.max(1, taille)) * 3;
  note += Math.min(2, v.benevoles.length / 8);
  note += (p.jeunes?.equipes.length ?? 0) / 4;
  note += f && f.matchsComptes ? (f.fairplay / f.matchsComptes < 1.6 ? 1.5 : 0) : 0;
  note += s.humeur / 50;
  note += (p.sections?.liste.length ?? 0) * 0.4;
  if (note + rng.normal(0, 1) > 9.2) {
    pr.clubAnnee.push(p.pyramid.year);
    mouvement(p, 'sponsors', 1_000);
    assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation + 3);
    v.commune.relation = clamp(v.commune.relation + 5);
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le club reçoit le trophée du club de l’année de la province : la gestion, l’école des jeunes et l’accueil sont récompensés.' });
  }
}

/* ---------------------------------------------------------------- rythme */

export function presidenceJour(p: Partie): void {
  if (weekday(p.date) === 0) semainePresident(p);
  cagnottesJour(p);
  tournoiJumelage(p);
  teleJour(p);
  voteMaillotJour(p);
}

/** Demandes en attente (pour l'accueil). */
export function demandesPresidence(p: Partie): string[] {
  const pr = p.presidence;
  if (!pr) return [];
  const out: string[] = [];
  if (pr.tension >= 65) out.push('Ça chauffe à la maison : passez moins de soirées au club.');
  return out;
}
