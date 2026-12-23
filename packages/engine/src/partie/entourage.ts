/**
 * L'entourage du président : le carnet d'adresses (un service rendu se rend), les promesses faites en public, les repas
 * avec le président d'en face, les mérites sportifs de la commune, l'ancien président et le club de l'enfance.
 * Ce qui demande une réponse devient une « affaire », tranchée dans la même file que les autres décisions.
 */
import { playerAbility } from '../world/positions.ts';
import { seriesTable } from '../pyramid/season.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import type { Player } from '../world/types.ts';
import { arrive } from './benevoles.ts';
import { assurerBuvette } from './buvette.ts';
import { assurerCarriere } from './carriere.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { enPro } from './grandclub.ts';
import type { JourMatch } from './jourdematch.ts';
import { assurerMateriel } from './materiel.ts';
import { assurerMemoire } from './memoire.ts';
import { signalerJoueur } from './mercato.ts';
import { accorder } from './promenade.ts';
import { estDerby } from './rivalites.ts';
import { noterSujet, semaineChargee } from './rythme.ts';
import { assurerStade, devis, INSTALLATIONS, motsInstallation, projetsEnCours, remettreEnEtat, type Installation } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerVie, demarcherSponsor, ECHELLE, emplacementsLibres, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { assurerVillage, habitant, ROLES_VILLAGE, souvenir, titreHabitant, type RoleVillage } from './village.ts';

export type TypePromesse = 'podium' | 'derby' | 'chantier' | 'prix' | 'comptes';
export interface Promesse {
  type: TypePromesse; date: string; /** Jour où l'on viendra demander des comptes. */ terme: string; annee: number;
  texte: string; club?: string; installation?: Installation; niveau?: number; prix?: number;
  /** Jugée : tenue ou non. */ tenue?: boolean; /** Date du jugement. */ jugee?: string;
}
export type TypeAffaire = 'rendre' | 'conseil' | 'critique' | 'porte' | 'repas' | 'merite' | 'ceremonie' | 'aide' | 'retrouvailles' | 'promesse';
export interface Affaire { id: number; type: TypeAffaire; date: string; jusqua: string; contact?: string; club?: string; sujet?: string; joueur?: string; gagne?: boolean }
interface Service { date: string; /** Jour où il demandera la pareille. */ rendre?: string; /** On lui a dit non : il ne décroche plus avant cette date. */ froid?: string }
export interface Entourage {
  /** Personnes rencontrées : contact → date. */ connus: Record<string, string>;
  /** Rapports avec ceux qui ne sont pas du village (0 à 100). */ liens: Record<string, number>;
  services: Record<string, Service>;
  affaires: Affaire[]; nextId: number;
  promesses: Promesse[];
  /** Ce qui changera au prochain match à domicile. */ attendu?: { club?: string; affluence: number; securite: number; jusqua: string }[];
  /** Dernière fois, par sorte d'affaire. */ derniers: Partial<Record<TypeAffaire, string>>;
  merite?: { annee: number; candidat: 'club' | 'joueur' | 'president'; joueur?: string };
}
export interface Enfance { club: string; lien: number }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
export const assurerEntourage = (p: Partie): Entourage => (p.entourage ??= { connus: {}, liens: {}, services: {}, affaires: [], nextId: 1, promesses: [], derniers: {} });
const humeurSupporters = (p: Partie, n: number) => { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + n); };
const reputation = (p: Partie, n: number) => { const k = assurerCarriere(p); k.reputation = clamp(k.reputation + n); };
const confiance = (p: Partie, n: number) => { const c = assurerVie(p).comite; c.confiance = clamp(c.confiance + n); };
const benevoles = (p: Partie, n: number) => { for (const b of assurerVie(p).benevoles) b.motivation = clamp(b.motivation + n); };
/** Une somme à la mesure du club : 100 € en P4, bien plus tout en haut. */
const aMesure = (p: Partie, base: number) => { const x = base * Math.pow(ECHELLE[niveau(p)]!.sponsor / 400, .72); return x < 1000 ? Math.round(x / 10) * 10 : Math.round(x / 100) * 100; };
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte: accorder(p, texte) }); };

/* ---------------------------------------------------------------- les autres présidents */

const PRENOMS = ['Luc', 'Philippe', 'Chantal', 'Marc', 'Thierry', 'Danielle', 'Eddy', 'Salvatore', 'Pascale', 'Willy', 'Yves', 'Rachid', 'Corinne', 'Jean-Marie', 'Roland', 'Vincent'];
const NOMS = ['Henrard', 'Van Damme', 'Ferrari', 'Close', 'Noël', 'Jacobs', 'Marchal', 'Benali', 'Thiry', 'Claes', 'Di Mauro', 'Servais', 'Lejeune', 'Maes', 'Poncelet', 'Lenaerts'];
export function presidentDe(p: Partie, clubId: string): string {
  const rng = Rng.fromSeed(`president-de:${p.seed}:${clubId}`);
  return `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`;
}
export const visagePresident = (clubId: string) => `president-${clubId}`;

/* ---------------------------------------------------------------- le carnet d'adresses */

export interface ContactCarnet {
  id: string; nom: string; role: string; visage: string; genre: 'staff' | 'supporter' | 'partner';
  lien: number; /** Ce qu'on peut lui demander. */ aide: string;
  /** libre : on peut appeler ; doit : il attend qu'on lui rende ; froid : il ne décroche plus. */
  statut: 'libre' | 'doit' | 'repos' | 'froid'; /** Quand on pourra rappeler. */ des?: string;
}
export const rencontrer = (p: Partie, id: string): void => { assurerEntourage(p).connus[id] ??= p.date; };

const AIDES: Record<RoleVillage | 'sponsor' | 'club', { aide: string; pro?: string }> = {
  echevin: { aide: 'Prêter le rouleau et deux ouvriers de la commune', pro: 'Envoyer le service des plantations sur la pelouse' },
  journaliste: { aide: 'Annoncer le prochain match à la une' },
  ancien: { aide: 'Trouver un bénévole de plus', pro: 'Calmer le conseil d’administration' },
  doyen: { aide: 'Ramener du monde dans la tribune' },
  cafetier: { aide: 'Dépanner la buvette de trois fûts', pro: 'Recevoir l’équipe dans son arrière-salle' },
  sponsor: { aide: 'Vous présenter un autre patron' },
  club: { aide: 'Vous signaler un joueur' },
};
const enfanceDe = (p: Partie): Enfance | undefined => { const e = p.president.enfance; return e && e.club !== p.clubId && p.pyramid.clubs[e.club] ? e : undefined; };

export function contacts(p: Partie): ContactCarnet[] {
  const e = assurerEntourage(p), l: Omit<ContactCarnet, 'statut' | 'des'>[] = [], pro = enPro(p);
  const connu = (r: RoleVillage) => !!e.connus[`village-${r}`] || !!p.promenade?.vus[`village-${r}`] || habitant(p, r).souvenirs.length > 0;
  for (const r of ROLES_VILLAGE) if (connu(r)) { const h = habitant(p, r); l.push({ id: `village-${r}`, nom: h.nom, role: titreHabitant(h, p), visage: `village-${r}`, genre: r === 'doyen' ? 'supporter' : 'staff', lien: h.relation, aide: (pro && AIDES[r].pro) || AIDES[r].aide }); }
  for (const s of assurerVie(p).sponsors.filter((x) => !x.nature).slice(0, 6)) l.push({ id: `sponsor:${s.id}`, nom: s.nom, role: 'Partenaire du club', visage: `sponsor-${s.id}`, genre: 'partner', lien: e.liens[`sponsor:${s.id}`] ?? 55, aide: AIDES.sponsor.aide });
  for (const id of Object.keys(e.connus)) {
    if (!id.startsWith('club:')) continue;
    const c = id.slice(5), k = p.pyramid.clubs[c]; if (!k || c === p.clubId) continue;
    l.push({ id, nom: presidentDe(p, c), role: `${estPrenomFeminin(presidentDe(p, c)) ? 'Présidente' : 'Président'} de ${k.short}`, visage: visagePresident(c), genre: 'partner', lien: e.liens[id] ?? 50, aide: AIDES.club.aide });
  }
  return l.map((c): ContactCarnet => {
    const s = e.services[c.id];
    if (s?.froid && s.froid > p.date) return { ...c, statut: 'froid', des: s.froid };
    if (s?.rendre) return { ...c, statut: 'doit' };
    if (s && addDays(s.date, 60) > p.date) return { ...c, statut: 'repos', des: addDays(s.date, 60) };
    return { ...c, statut: 'libre' };
  });
}

/** Le lien monte ou descend, que la personne soit du village ou d'ailleurs. */
export const lierContact = (p: Partie, id: string, texte: string, delta: number): void => lier(p, id, texte, delta);
function lier(p: Partie, id: string, texte: string, delta: number): void {
  if (id.startsWith('village-')) { souvenir(p, id.slice(8) as RoleVillage, texte, delta); return; }
  const e = assurerEntourage(p);
  e.liens[id] = clamp((e.liens[id] ?? (id.startsWith('club:') ? 50 : 55)) + delta);
}

/** Reçu à la maison : on ne regarde plus quelqu'un de la même façon après avoir mangé sa tarte. */
export function recu(p: Partie, id: string, rang: number): void {
  lier(p, id, 'Une soirée à votre table', effetGeste(p, `recevoir:${id}`, 8 + rang));
  if (id.startsWith('sponsor:')) { const s = assurerVie(p).sponsors.find((x) => `sponsor:${x.id}` === id); if (s) s.visibilite = (s.visibilite ?? 0) + 1; }
}

function rendreService(p: Partie, c: ContactCarnet): Resultat {
  const pro = enPro(p), e = assurerEntourage(p), quoi = c.id.startsWith('village-') ? c.id.slice(8) as RoleVillage : c.id.startsWith('sponsor:') ? 'sponsor' : 'club';
  const prochain = (affluence: number) => { (e.attendu ??= []).push({ affluence, securite: 1, jusqua: addDays(p.date, 45) }); };
  switch (quoi) {
    case 'echevin': { const t = assurerStade(p).installations.terrain; if (t.etat >= 90) return { ok: false, texte: 'Votre pelouse est déjà la plus belle de la commune.' }; t.etat = clamp(t.etat + 22); return { ok: true, texte: pro ? 'Quatre jardiniers de la ville passent la journée sur votre pelouse.' : 'Le rouleau arrive à sept heures. À midi, la pelouse est plate comme un billard, ou presque.' }; }
    case 'journaliste': prochain(1.14); return { ok: true, texte: 'Une demi-page avec photo avant le prochain match à domicile. Il y aura du monde.' };
    case 'ancien': if (pro) { confiance(p, 6); return { ok: true, texte: 'Trois coups de fil aux bonnes personnes. Au conseil, le ton a changé.' }; } { const b = arrive(p, Rng.fromSeed(`carnet:${p.seed}:${p.date}`), 'ancien joueur', 'retraité', manque(p)); return { ok: true, texte: `« J’ai quelqu’un pour vous. » ${b.nom} se présente le lendemain, gants de travail en poche.` }; }
    case 'doyen': prochain(1.1); humeurSupporters(p, 4); return { ok: true, texte: '{Il} a fait le tour des cafés. Au prochain match à domicile, la tribune chantera plus fort.' };
    case 'cafetier': if (pro) { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + 5); return { ok: true, texte: 'Arrière-salle fermée, téléphones dans un seau : l’équipe a passé une vraie soirée.' }; } assurerBuvette(p).stock.pils += 3 * 100; return { ok: true, texte: 'Trois fûts traversent la rue sur un diable. La buvette est sauvée.' };
    case 'sponsor': { const libre = emplacementsLibres(p)[0]; if (!libre) return { ok: false, texte: 'Vous n’avez plus d’emplacement à vendre : inutile de le déranger.' }; const r = demarcherSponsor(p, libre, true); return r.ok ? { ok: true, texte: `Un déjeuner à trois, et l’affaire est lancée. ${r.texte}` } : r; }
    default: return signalerJoueur(p, null, `carnet:${c.id}`);
  }
}
function manque(p: Partie) { const l = assurerVie(p).benevoles, roles = ['buvette', 'terrain', 'secrétariat', 'délégué'] as const; return [...roles].sort((a, b) => l.filter((x) => x.role === a).length - l.filter((x) => x.role === b).length)[0]!; }

/** Appeler quelqu'un du carnet : il aide, et un jour il demandera la pareille. Chaque personne a son propre compte. */
export function appelerContact(p: Partie, id: string): Resultat {
  const c = contacts(p).find((x) => x.id === id);
  if (!c) return { ok: false, texte: 'Ce numéro ne répond plus.' };
  if (c.statut === 'froid') return { ok: false, texte: `${c.nom} laisse sonner. Votre dernier refus n’est pas passé.` };
  if (c.statut === 'doit') return { ok: false, texte: `Vous devez déjà un service à ${c.nom}. À votre tour d’abord.` };
  if (c.statut === 'repos') return { ok: false, texte: `${c.nom} vous a aidé il y a peu. Laissez passer quelques semaines.` };
  if (c.lien < 30) return { ok: false, texte: `${c.nom} écoute, soupire, et trouve une excuse. Il faudra d’abord vous réconcilier.` };
  const r = rendreService(p, c); r.texte = accorder(p, r.texte, estPrenomFeminin(c.nom));
  if (r.ok) { const rng = Rng.fromSeed(`rendre:${p.seed}:${p.date}:${id}`); assurerEntourage(p).services[id] = { date: p.date, rendre: addDays(p.date, rng.int(28, 60)) }; }
  return r;
}

/** Ce que chacun demande en retour. */
function demandeDe(p: Partie, id: string): { titre: string; texte: string; choix: [string, string]; oui: () => string } {
  const quoi = id.startsWith('village-') ? id.slice(8) as RoleVillage : id.startsWith('sponsor:') ? 'sponsor' : 'club', cout = aMesure(p, 60), argent = (n: number) => mouvement(p, 'événements', -n);
  const terrain = (n: number) => { const t = assurerStade(p).installations.terrain; t.etat = clamp(t.etat - n); };
  switch (quoi) {
    case 'echevin': return { titre: 'La fête de la commune cherche des bras', texte: 'Il manque quelqu’un pour tenir le bar des autorités samedi soir. « Vous vous souvenez du coup de main pour la pelouse ? »', choix: ['J’y serai, avec un tablier', 'Impossible samedi'], oui: () => { benevoles(p, -1); return 'Vous avez servi le bourgmestre deux fois. Il a retenu votre prénom.'; } };
    case 'journaliste': return { titre: 'Un article sans langue de bois', texte: '{Il} voudrait un grand entretien pour samedi : les coulisses du comité, les vraies.', choix: ['Tout raconter', 'Pas ces choses-là'], oui: () => { confiance(p, -4); humeurSupporters(p, 2); return 'Deux pages. Les lecteurs adorent, le comité moins.'; } };
    case 'ancien': return { titre: 'Une place à la table du comité', texte: '« Je ne demande pas à voter. Juste à écouter, un soir, et à dire ce que je pense. »', choix: ['Il y aura une chaise pour vous', 'Le comité reste entre nous'], oui: () => { confiance(p, -2); return '{Il} a parlé quarante minutes. Deux idées étaient bonnes.'; } };
    case 'doyen': return { titre: 'Le car des anciens', texte: `Les vieux supporters veulent suivre le prochain déplacement ensemble. Il manque ${euros(cout)} pour le car.`, choix: [`Le club paie (${euros(cout)})`, 'Qu’ils prennent leurs voitures'], oui: () => { argent(cout); humeurSupporters(p, 3); return 'Ils ont chanté à l’aller et dormi au retour.'; } };
    case 'cafetier': return { titre: 'La troisième mi-temps, chez moi', texte: 'Ce dimanche, {il} voudrait que toute l’équipe vienne manger dans son café après le match, et pas à la buvette.', choix: ['Toute l’équipe y sera', 'La buvette a besoin de monde'], oui: () => { argent(cout); return `Le café était plein à craquer. La buvette, moins (${euros(-cout)}).`; } };
    case 'sponsor': return { titre: 'Un petit service entre partenaires', texte: '{Il} voudrait offrir le match à vingt clients, avec un verre à l’arrivée.', choix: [`On les reçoit (${euros(cout)})`, 'Pas cette fois'], oui: () => { argent(cout); return 'Vingt personnes ravies, dont trois qui reviendront avec leur portefeuille.'; } };
    default: return { titre: 'Un terrain pour une semaine', texte: 'Sa pelouse est refaite à neuf. Son équipe pourrait s’entraîner chez vous quelques soirs ?', choix: ['Les clés sont sous le pot', 'Notre pelouse n’y survivrait pas'], oui: () => { terrain(9); return 'Trois soirs de crampons étrangers. Votre pelouse s’en souviendra, lui aussi.'; } };
  }
}

/* ---------------------------------------------------------------- les promesses publiques */

const PROMESSES_MAX = 3;
/** Ce qu'on peut promettre aujourd'hui, avec le jour où il faudra rendre des comptes. */
export function promessesPossibles(p: Partie): Promesse[] {
  const e = assurerEntourage(p), prises = new Set(e.promesses.filter((x) => x.annee === p.pyramid.year).map((x) => x.type)), l: Promesse[] = [], fin = `${p.pyramid.year + 1}-06-30`, base = { date: p.date, annee: p.pyramid.year };
  if (p.comite?.fin) return [];
  const mois = Number(p.date.slice(5, 7));
  if (mois >= 7 || mois <= 2) l.push({ ...base, type: 'podium', terme: fin, texte: 'On finira dans les trois premiers' });
  const derby = (p.pyramid.rounds[p.seriesId] ?? []).filter((r) => r.date > p.date && r.date <= addDays(p.date, 120)).flatMap((r) => r.matches.filter((m) => (m[0] === p.clubId || m[1] === p.clubId) && m[2] < 0).map((m) => ({ date: r.date, club: m[0] === p.clubId ? m[1] : m[0] }))).find((x) => estDerby(p, x.club));
  if (derby) l.push({ ...base, type: 'derby', terme: derby.date, club: derby.club, texte: `On gagnera le derby contre ${p.pyramid.clubs[derby.club]!.short}` });
  const i = [...INSTALLATIONS].filter((x) => devis(p, x) && !projetsEnCours(p).some((y) => y.installation === x)).sort((a, b) => assurerStade(p).installations[a].niveau - assurerStade(p).installations[b].niveau || assurerStade(p).installations[a].etat - assurerStade(p).installations[b].etat)[0];
  if (i) l.push({ ...base, type: 'chantier', terme: addDays(p.date, 150), installation: i, niveau: assurerStade(p).installations[i].niveau, texte: `Le dossier « ${motsInstallation(p, i).nom} » sera lancé dans les cinq mois` });
  if (mois >= 7 || mois <= 1) l.push({ ...base, type: 'prix', terme: fin, prix: assurerVie(p).prixEntree, texte: `L’entrée ne dépassera pas ${assurerVie(p).prixEntree.toLocaleString('fr-BE')} € cette saison` });
  if (!p.bacASable) { const t = mois >= 7 && mois <= 10 ? `${p.pyramid.year}-12-31` : fin; if (daysBetween(p.date, t) >= 45) l.push({ ...base, type: 'comptes', terme: t, texte: t === fin ? 'La saison finira sans dette' : 'L’année finira sans dette' }); }
  return l.filter((x) => !prises.has(x.type));
}
export const promessesEnCours = (p: Partie): Promesse[] => (p.entourage?.promesses ?? []).filter((x) => x.tenue === undefined);

export function promettreEnPublic(p: Partie, type: TypePromesse): Resultat {
  const x = promessesPossibles(p).find((y) => y.type === type);
  if (!x) return { ok: false, texte: 'Cette promesse n’est plus possible.' };
  if (promessesEnCours(p).length >= PROMESSES_MAX) return { ok: false, texte: 'Trois promesses à la fois, c’est déjà beaucoup à tenir.' };
  assurerEntourage(p).promesses.push(x);
  humeurSupporters(p, effetGeste(p, 'promettre', 5));
  if (type === 'comptes') confiance(p, 3);
  dire(p, `Promis au comptoir par le président : « ${x.texte}. » C’est écrit au tableau.`);
  return { ok: true, texte: 'C’est écrit à la craie, avec la date. Tout le monde l’a lu.' };
}
function juger(p: Partie, x: Promesse, tenue: boolean): void {
  if (x.tenue !== undefined) return;
  x.tenue = tenue; x.jugee = p.date;
  if (tenue) {
    humeurSupporters(p, 7); reputation(p, 2); souvenir(p, 'doyen', 'Une promesse tenue par le président', 5); if (x.type === 'comptes') confiance(p, 4);
    dire(p, `Promesse tenue : « ${x.texte}. » Quelqu’un a dessiné une coche au tableau.`);
  } else ajouter(p, { type: 'promesse', sujet: x.type, jours: 10 });
}
/** Où en est chaque promesse, vérifié chaque jour. */
function promessesJour(p: Partie): void {
  for (const x of promessesEnCours(p)) {
    if (x.type === 'prix' && assurerVie(p).prixEntree > x.prix! + .001) { juger(p, x, false); continue; }
    if (x.type === 'chantier') { if (assurerStade(p).installations[x.installation!].niveau > x.niveau! || projetsEnCours(p).some((y) => y.installation === x.installation)) { juger(p, x, true); continue; } }
    if (x.type === 'derby') {
      const m = p.matchs.find((y) => y.date >= x.date && y.seriesId === p.seriesId && (y.homeId === x.club || y.awayId === x.club));
      if (m) { const d = m.homeId === p.clubId ? m.result.homeGoals - m.result.awayGoals : m.result.awayGoals - m.result.homeGoals; juger(p, x, d > 0); }
      continue; // un derby remis se jugera quand il sera joué
    }
    const reste = daysBetween(p.date, x.terme);
    if (reste === 21) dire(p, `Au tableau de ${enPro(p) ? 'la salle des supporters' : 'la buvette'}, quelqu’un a souligné votre promesse : « ${x.texte}. » Il reste trois semaines.`);
    if (reste > 0) continue;
    if (x.type === 'chantier') juger(p, x, false);
    if (x.type === 'comptes' && x.terme.endsWith('12-31')) juger(p, x, assurerVie(p).caisse >= 0);
  }
}
/** Le 30 juin : le classement et les comptes parlent. `caisse` est celle du dernier jour. */
export function promessesFinSaison(p: Partie, position: number, caisse: number): void {
  for (const x of promessesEnCours(p)) {
    if (x.type === 'podium') juger(p, x, position <= 3);
    else if (x.type === 'prix') juger(p, x, true);
    else if (x.type === 'comptes') juger(p, x, caisse >= 0);
    else if (x.type === 'derby') { x.tenue = false; x.jugee = p.date; } // jamais joué : on efface l'ardoise
  }
}

/* ---------------------------------------------------------------- les affaires qui arrivent */

function ajouter(p: Partie, a: { type: TypeAffaire; jours: number } & Partial<Omit<Affaire, 'type' | 'id' | 'date' | 'jusqua'>>): void {
  const e = assurerEntourage(p), { jours, ...reste } = a;
  e.affaires.push({ ...reste, id: e.nextId++, date: p.date, jusqua: addDays(p.date, jours) });
  e.derniers[a.type] = p.date; noterSujet(p);
}
const depuis = (p: Partie, t: TypeAffaire) => { const d = p.entourage?.derniers[t]; return d ? daysBetween(d, p.date) : Infinity; };

/** Ce que l'ancien président voit de travers, au plus pressant d'abord. */
type SujetConseil = 'pelouse' | 'tribune' | 'vestiaire' | 'benevoles' | 'caisse';
function sujetConseil(p: Partie): SujetConseil | null {
  const v = assurerVie(p);
  if (!p.bacASable && v.caisse < 0) return 'caisse';
  if (assurerStade(p).installations.terrain.etat < 45) return 'pelouse';
  if (assurerSupporters(p).humeur < 40) return 'tribune';
  if (assurerVestiaire(p).ambiance < 42) return 'vestiaire';
  const l = v.benevoles; if (!enPro(p) && l.length && l.reduce((a, b) => a + b.motivation, 0) / l.length < 48) return 'benevoles';
  return null;
}
const CONSEILS: Record<SujetConseil, string> = {
  pelouse: '« J’ai marché sur le terrain ce matin. Une semelle entière de boue. Moi, je bloquais un samedi et on refaisait tout, sans discuter. »',
  tribune: '« Ils ne sifflent pas l’équipe, ils sifflent le silence. Allez vous asseoir au milieu d’eux, un soir, sans discours. »',
  vestiaire: '« Un vestiaire, ça se sent à l’odeur du café. Le vôtre ne sent plus rien. Mangez avec eux. »',
  benevoles: '« Vos bénévoles sont fatigués, ça se voit à la façon dont ils ferment les portes. Prenez un tablier et restez jusqu’au bout. »',
  caisse: '« J’ai connu la caisse vide, moi aussi. Le comité ne pardonne pas le silence. Montrez-leur les chiffres avant qu’ils ne les demandent. »',
};

/** Chaque jour : ce qui se présente. Une seule nouvelle affaire à la fois, et jamais quand la semaine est déjà pleine. */
export function entourageJour(p: Partie): void {
  if (p.comite?.fin) return;
  const e = assurerEntourage(p), rng = Rng.fromSeed(`entourage:${p.seed}:${p.date}`), j = weekday(p.date), md = p.date.slice(5);
  for (const a of e.affaires.filter((x) => x.jusqua < p.date)) oublier(p, a);
  e.affaires = e.affaires.filter((x) => x.jusqua >= p.date);
  if (e.attendu) e.attendu = e.attendu.filter((x) => x.jusqua >= p.date);
  promessesJour(p);
  // Les services à rendre : le jour dit, il appelle.
  for (const [id, s] of Object.entries(e.services)) if (s.rendre && s.rendre <= p.date && !e.affaires.some((x) => x.type === 'rendre' && x.contact === id)) {
    if (contacts(p).some((c) => c.id === id)) { if (!semaineChargee(p)) ajouter(p, { type: 'rendre', contact: id, jours: 12 }); } else delete s.rendre;
  }
  // Les mérites sportifs : on présente quelqu'un en décembre, on remet les prix en février.
  if (md === '12-06' && e.merite?.annee !== p.pyramid.year) { const b = meilleur(p); ajouter(p, { type: 'merite', jours: 24, ...(b ? { joueur: b.id } : {}) }); }
  if (md === '02-12' && e.merite?.annee === p.pyramid.year) ajouter(p, { type: 'ceremonie', jours: 6, gagne: meriteGagne(p), ...(e.merite.joueur ? { joueur: e.merite.joueur } : {}) });
  if (semaineChargee(p) || e.affaires.length) return;
  const n = prochainRendezVous(p), dans = n ? daysBetween(p.date, n.date) : 99, adv = n ? (n.homeId === p.clubId ? n.awayId : n.homeId) : null, enf = enfanceDe(p);
  if (adv && enf?.club === adv && dans >= 2 && dans <= 5 && depuis(p, 'retrouvailles') > 150) return ajouter(p, { type: 'retrouvailles', club: adv, jours: dans });
  if (adv && n && !n.coupe && dans >= 2 && dans <= 4 && depuis(p, 'repas') >= 50 && grandMatch(p, adv) && rng.chance(.6)) return ajouter(p, { type: 'repas', club: adv, jours: dans - 1 });
  if (j === 4 && depuis(p, 'conseil') >= 42 && depuis(p, 'critique') >= 42 && depuis(p, 'porte') >= 42 && p.matchs.length >= 2) {
    const h = habitant(p, 'ancien'), s = sujetConseil(p);
    if (h.relation <= 35 && rng.chance(.3)) return ajouter(p, { type: 'critique', contact: 'village-ancien', jours: 7 });
    if (s && h.relation > 35 && rng.chance(.35)) return ajouter(p, { type: 'conseil', contact: 'village-ancien', sujet: s, jours: 10 });
    if (h.relation >= 64 && rng.chance(.12)) return ajouter(p, { type: 'porte', contact: 'village-ancien', sujet: emplacementsLibres(p).length && rng.chance(.6) ? 'patron' : 'main', jours: 10 });
  }
  if (enf && j === 2 && (md >= '11-01' || md <= '03-15') && depuis(p, 'aide') > 500 && p.historique.length + p.matchs.length > 6 && rng.chance(.07)) ajouter(p, { type: 'aide', club: enf.club, jours: 14 });
}
/** Derby, ou deux équipes en haut du classement. */
function grandMatch(p: Partie, adv: string): boolean {
  if (p.pyramid.clubs[adv]?.reserveOf || p.pyramid.clubs[adv]?.u23) return false; // une équipe B n'a pas de président à elle
  if (estDerby(p, adv)) return true;
  if (p.matchs.length < 8) return false;
  const t = seriesTable(p.pyramid, p.seriesId).map((r) => r.clubId); return t.indexOf(adv) < 4 && t.indexOf(p.clubId) < 4 && t.includes(adv);
}
function meilleur(p: Partie): Player | undefined {
  const buts: Record<string, number> = {};
  for (const m of p.matchs) for (const l of m.result.players) if (l.goals) buts[l.playerId] = (buts[l.playerId] ?? 0) + l.goals;
  return (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((x): x is Player => !!x).sort((a, b) => (buts[b.id] ?? 0) - (buts[a.id] ?? 0) || playerAbility(b) - playerAbility(a))[0];
}
function meriteGagne(p: Partie): boolean {
  const c = assurerEntourage(p).merite!.candidat, t = seriesTable(p.pyramid, p.seriesId), pos = t.findIndex((r) => r.clubId === p.clubId) + 1 || t.length, haut = 1 - (pos - 1) / Math.max(1, t.length - 1);
  const chance = .1 + (assurerVie(p).commune.relation - 50) / 250 + (c === 'club' ? haut * .55 : c === 'joueur' ? .15 + haut * .35 : assurerCarriere(p).reputation / 180);
  return Rng.fromSeed(`merite:${p.seed}:${p.pyramid.year}`).chance(clamp(chance, .05, .85));
}
/** Sans réponse : ce qui était demandé tombe, et parfois cela se paie. */
function oublier(p: Partie, a: Affaire): void {
  if (a.type === 'rendre') { refuser(p, a.contact!); dire(p, `${contacts(p).find((c) => c.id === a.contact)?.nom ?? 'Quelqu’un'} attendait un service en retour. Vous n’avez pas répondu.`); }
  if (a.type === 'promesse') { humeurSupporters(p, -9); reputation(p, -2); souvenir(p, 'doyen', 'Une promesse oubliée, et pas un mot', -8); dire(p, 'Au tableau, votre promesse a été barrée d’un trait rouge.'); }
}
function refuser(p: Partie, id: string): void { lier(p, id, 'Un service jamais rendu', -10); assurerEntourage(p).services[id] = { date: p.date, froid: addDays(p.date, 180) }; }

/* ---------------------------------------------------------------- ce qu'on voit et ce qu'on répond */

export interface AffaireVue { titre: string; categorie: string; texte: string; choix: string[]; qui: { nom: string; id: string; genre: 'player' | 'staff' | 'supporter' | 'partner' }; /** Se vit dans un lieu en relief. */ scene?: 'repas' | 'ceremonie' }
const nomJoueur = (p: Partie, id?: string) => { const j = id ? p.players[id] : undefined; return j ? `${j.firstName} ${j.lastName}` : null; };
const court = (p: Partie, id?: string) => (id && p.pyramid.clubs[id]?.short) || 'le club';

export function voirAffaire(p: Partie, id: number): AffaireVue | null {
  const a = p.entourage?.affaires.find((x) => x.id === id); if (!a) return null;
  const vu = brutAffaire(p, a); if (!vu) return null;
  const elle = estPrenomFeminin(vu.qui.nom); return { ...vu, titre: accorder(p, vu.titre, elle), texte: accorder(p, vu.texte, elle), choix: vu.choix.map((c) => accorder(p, c, elle)) };
}
function brutAffaire(p: Partie, a: Affaire): AffaireVue | null {
  const vil = assurerVillage(p).habitants, qui = (r: RoleVillage) => ({ nom: vil[r].nom, id: `village-${r}`, genre: r === 'doyen' ? 'supporter' as const : 'staff' as const });
  const voisin = () => ({ nom: presidentDe(p, a.club!), id: visagePresident(a.club!), genre: 'partner' as const });
  switch (a.type) {
    case 'rendre': { const c = contacts(p).find((x) => x.id === a.contact); if (!c) return null; const d = demandeDe(p, c.id); return { categorie: 'Un service à rendre', titre: d.titre, texte: d.texte, choix: [...d.choix], qui: { nom: c.nom, id: c.visage, genre: c.genre } }; }
    case 'conseil': return { categorie: 'Votre prédécesseur', titre: '{Il} a vu quelque chose', texte: CONSEILS[a.sujet as SujetConseil], choix: ['Suivre le conseil', 'Remercier, et réfléchir', '« Les temps ont changé »'], qui: qui('ancien') };
    case 'critique': return { categorie: 'Votre prédécesseur', titre: '{Il} parle de vous au comptoir', texte: '« De mon temps, le président connaissait le prénom de chaque gamin. » Toute la buvette a entendu.', choix: ['Aller s’asseoir à sa table', 'Laisser dire', 'Lui répondre devant tout le monde'], qui: qui('ancien') };
    case 'porte': return { categorie: 'Votre prédécesseur', titre: '{Il} a encore des relations', texte: a.sujet === 'patron' ? '« Je connais un patron qui n’a jamais osé vous appeler. Je vous le présente ? »' : enPro(p) ? '« Au conseil, il reste deux amis à moi. Je peux leur dire un mot. »' : '« Un ancien de mon équipe s’ennuie depuis sa pension. Il a de l’or dans les mains. »', choix: ['Accepter, et le dire au comité', 'Accepter sans le crier', 'Non, merci'], qui: qui('ancien') };
    case 'repas': return { categorie: 'Avant le grand match', titre: `À table avec ${court(p, a.club)}`, texte: 'Une nappe, deux présidents, et le match dans quelques jours. De quoi allez-vous parler ?', choix: ['Détendre l’atmosphère', 'Le piquer un peu', 'Parler affaires', 'Décliner'], qui: voisin(), scene: 'repas' };
    case 'merite': return { categorie: 'Mérites sportifs de la commune', titre: 'Qui présentez-vous ?', texte: 'La commune remet ses prix en février, devant tous les clubs. Une seule candidature par club.', choix: ['Le club', ...(nomJoueur(p, a.joueur) ? [nomJoueur(p, a.joueur)!] : []), 'Vous-même'], qui: qui('echevin') };
    case 'ceremonie': {
      const c = assurerEntourage(p).merite?.candidat ?? 'club', nom = c === 'club' ? court(p, p.clubId) : c === 'joueur' ? nomJoueur(p, a.joueur) ?? 'Votre joueur' : p.president.nom;
      return a.gagne ? { categorie: 'Mérites sportifs de la commune', titre: `Et le prix revient à… ${nom} !`, texte: 'La salle se lève. On vous tend le micro.', choix: [enPro(p) ? 'Remercier ceux qu’on ne voit jamais' : 'Remercier les bénévoles', 'Dédier le prix aux joueurs', 'Savourer, tout simplement'], qui: qui('echevin'), scene: 'ceremonie' }
        : { categorie: 'Mérites sportifs de la commune', titre: 'Le prix revient au club de gymnastique', texte: `${nom} n’a pas gagné cette année. Le vin d’honneur est servi.`, choix: ['Féliciter les vainqueurs', 'Rentrer sans attendre'], qui: qui('echevin'), scene: 'ceremonie' };
    }
    case 'aide': return { categorie: 'Le club de votre enfance', titre: `${court(p, a.club)} a besoin de vous`, texte: 'Le vestiaire a brûlé dans la nuit. Personne n’est blessé, mais il ne reste ni maillots ni bancs. Ils ont pensé à vous.', choix: [`Envoyer ${euros(aMesure(p, 180))}`, 'Donner un jeu de maillots', 'Vous ne pouvez rien faire'], qui: voisin() };
    case 'retrouvailles': return { categorie: 'Le club de votre enfance', titre: `${court(p, a.club)}, dans quelques jours`, texte: 'Vous connaissez chaque arbre autour de leur terrain. Le journal local vous appelle : « Un mot sur ce match ? »', choix: ['« Je veux gagner, point »', '« Ce club m’a tout appris »', 'Ne rien dire'], qui: qui('journaliste') };
    case 'promesse': { const x = assurerEntourage(p).promesses.find((y) => y.type === a.sujet && y.tenue === false && !!y.jugee && y.jugee >= addDays(p.date, -12)); return x ? { categorie: 'Le jour est venu', titre: `« ${x.texte} »`, texte: 'C’était écrit au tableau, avec la date. Tout le monde se tourne vers vous.', choix: ['Reconnaître votre erreur', `Payer une tournée générale (${euros(aMesure(p, 80))})`, 'Trouver une excuse'], qui: qui('doyen') } : null; }
  }
}
export function affairesOuvertes(p: Partie): Affaire[] { return p.entourage?.affaires ?? []; }

/** Choix qui se font en personne, le soir. */
export function affaireEnPersonne(p: Partie, id: number, i: number): boolean {
  const a = p.entourage?.affaires.find((x) => x.id === id);
  return !!a && ((a.type === 'repas' && i < 3) || (a.type === 'ceremonie' && i === 0) || (a.type === 'critique' && i === 0) || (a.type === 'conseil' && i === 0 && ['tribune', 'vestiaire', 'benevoles'].includes(a.sujet ?? '')) || (a.type === 'rendre' && i === 0 && a.contact === 'village-echevin'));
}

export function trancherAffaire(p: Partie, id: number, i: number): string {
  const e = assurerEntourage(p), a = e.affaires.find((x) => x.id === id); if (!a) return '';
  const qui = brutAffaire(p, a)?.qui.nom ?? '', texte = accorder(p, repondre(p, e, a, i), estPrenomFeminin(qui));
  // La caisse ne suivait pas : la question reste posée.
  if (texte !== PAS_ASSEZ) e.affaires = e.affaires.filter((x) => x.id !== id);
  return texte;
}
const PAS_ASSEZ = 'La caisse ne le permet pas.';

function repondre(p: Partie, e: Entourage, a: Affaire, i: number): string {
  const rng = Rng.fromSeed(`affaire:${p.seed}:${a.date}:${a.type}:${i}`), v = assurerVie(p);
  switch (a.type) {
    case 'rendre': {
      const c = a.contact!, d = demandeDe(p, c);
      if (i !== 0) { refuser(p, c); return 'Un silence, puis « Je m’en souviendrai ». Ce numéro ne répondra plus avant longtemps.'; }
      const t = d.oui(); lier(p, c, 'Le président a rendu le service', 6); e.services[c] = { date: e.services[c]?.date ?? p.date }; return `${t} Vous êtes quittes.`;
    }
    case 'conseil': {
      if (i === 1) { souvenir(p, 'ancien', 'Le président a écouté, sans rien promettre', 1); return '{Il} hoche la tête. {Il} reviendra voir ce que vous en avez fait.'; }
      if (i === 2) { souvenir(p, 'ancien', 'Son conseil balayé d’une phrase', -7); return '{Il} remet sa casquette. « On verra bien. »'; }
      souvenir(p, 'ancien', 'Le président a suivi son conseil', 5);
      switch (a.sujet as SujetConseil) {
        case 'pelouse': { const r = remettreEnEtat(p, 'terrain'); return r.ok ? `Un samedi entier, et {il} n’a rien manqué. ${r.texte}` : `Vous l’auriez fait, mais… ${r.texte}`; }
        case 'tribune': humeurSupporters(p, effetGeste(p, 'conseil:tribune', 7)); return 'Deux heures sur un banc en bois, entre deux inconnus. À la fin, ils vous ont gardé une place pour dimanche.';
        case 'vestiaire': { const x = assurerVestiaire(p); x.ambiance = clamp(x.ambiance + effetGeste(p, 'conseil:vestiaire', 7)); return 'Des pâtes, des blagues et une conversation que personne n’attendait. Le café a de nouveau une odeur.'; }
        case 'benevoles': benevoles(p, effetGeste(p, 'conseil:benevoles', 6)); return 'Vous avez rendu les clés à minuit. Quelqu’un vous a dit merci, pour une fois dans ce sens-là.';
        default: confiance(p, effetGeste(p, 'conseil:caisse', 6)); return 'Une heure de chiffres sans rien cacher. Le comité n’est pas content, mais il est avec vous.';
      }
    }
    case 'critique':
      if (i === 0) { souvenir(p, 'ancien', 'Le président est venu s’asseoir à sa table', 11); return '{Il} a commencé par se taire. Puis {il} a sorti une photo de 1987. Vous êtes restés jusqu’à la fermeture.'; }
      if (i === 1) { confiance(p, -2); return 'Les gens parlent, puis parlent d’autre chose. Le comité, lui, a bien écouté.'; }
      souvenir(p, 'ancien', 'Une réponse cinglante au comptoir', -8);
      if (rng.chance(.5)) { humeurSupporters(p, 4); return 'La buvette a ri avec vous. {Il}, non.'; }
      humeurSupporters(p, -4); return 'Un silence. Ici, on n’aime pas qu’on parle comme ça aux anciens.';
    case 'porte': {
      if (i === 2) { souvenir(p, 'ancien', 'Une porte ouverte, et refermée', -4); return '« Comme vous voulez. » {Il} ne vous regarde plus.'; }
      const libre = emplacementsLibres(p)[0]; let t: string;
      if (a.sujet === 'patron' && libre) t = demarcherSponsor(p, libre, true).texte; else if (enPro(p)) { confiance(p, 5); t = 'Deux coups de fil, et le conseil d’administration vous sourit.'; } else { const b = arrive(p, rng, 'ancien joueur', 'retraité', manque(p)); t = `${b.nom} commence demain, sa propre boîte à outils sous le bras.`; }
      if (i === 0) { souvenir(p, 'ancien', 'Le président a salué son aide devant le comité', 5); confiance(p, -1); return `${t} Au comité, son nom a été applaudi un peu trop longtemps.`; }
      souvenir(p, 'ancien', 'Son aide passée sous silence', -4); return `${t} {Il} aurait aimé qu’on le dise.`;
    }
    case 'repas': {
      const c = `club:${a.club}`, nom = presidentDe(p, a.club!), dansLe = (affluence: number, securite: number) => (e.attendu ??= []).push({ club: a.club!, affluence, securite, jusqua: addDays(p.date, 12) }), haine = (n: number) => { (p.rivalites ??= {})[a.club!] = clamp((p.rivalites?.[a.club!] ?? 0) + n, 0, 50); };
      if (i === 3) { lier(p, c, '', -4); return 'Votre chaise est restée vide. {Il} l’a prise en photo.'; }
      rencontrer(p, c);
      if (i === 0) { lier(p, c, '', 10); haine(-5); dansLe(1, .55); return `Au dessert, vous parliez de vos petits-enfants et de tondeuses. Dimanche, les tribunes seront plus calmes. ${nom} est dans votre carnet.`; }
      if (i === 1) { lier(p, c, '', -6); haine(4); dansLe(1.12, 1.35); humeurSupporters(p, effetGeste(p, 'pique', 3)); return '« Nous, notre pelouse a quatre coins. » La phrase était dans tous les cafés le soir même. Dimanche, il y aura du monde et du bruit.'; }
      lier(p, c, '', 4); const r = signalerJoueur(p, a.club!, `repas:${a.club}`); return `${r.texte} ${nom} est dans votre carnet.`;
    }
    case 'merite': {
      const j = nomJoueur(p, a.joueur), candidat = i === 0 ? 'club' : j && i === 1 ? 'joueur' : 'president';
      e.merite = { annee: p.pyramid.year, candidat, ...(candidat === 'joueur' ? { joueur: a.joueur! } : {}) };
      if (candidat === 'joueur') { const x = p.players[a.joueur!]!; x.morale = clamp(x.morale + 8); return `${j} a relu la lettre deux fois. Réponse le 12 février, à la maison communale.`; }
      if (candidat === 'president') { humeurSupporters(p, -2); return 'Le dossier est parti avec votre photo. Au comptoir, on sourit un peu. Réponse le 12 février.'; }
      benevoles(p, 2); return 'Le dossier est parti au nom de tous. Réponse le 12 février, à la maison communale.';
    }
    case 'ceremonie': {
      if (!a.gagne) { if (i === 0) { souvenir(p, 'echevin', 'Le président a félicité les vainqueurs', 5); return 'Vous avez même essayé le saut de cheval, au vin d’honneur. L’échevin en parle encore.'; } souvenir(p, 'echevin', 'Parti avant le vin d’honneur', -4); return 'Vos phares ont balayé la salle au moment des discours.'; }
      const prime = Math.min(5000, aMesure(p, 250)); mouvement(p, 'subsides', prime); reputation(p, 3);
      const c = e.merite?.candidat; assurerMemoire(p).trophees.push({ annee: p.pyramid.year, titre: c === 'joueur' ? `Mérite sportif : ${nomJoueur(p, a.joueur) ?? 'un joueur du club'}` : c === 'president' ? 'Mérite sportif du président' : 'Mérite sportif de la commune' });
      if (c === 'joueur') { const x = p.players[a.joueur ?? '']; if (x) x.morale = clamp(x.morale + 14); }
      if (i === 0) { benevoles(p, 7); return `Vous avez cité chaque prénom. Au troisième rang, quelqu’un cherchait un mouchoir. La commune ajoute ${euros(prime)}.`; }
      if (i === 1) { for (const id of p.squads[p.clubId] ?? []) { const x = p.players[id]; if (x) x.morale = clamp(x.morale + 5); } return `Les joueurs étaient au fond de la salle. Ils ont chanté, faux. La commune ajoute ${euros(prime)}.`; }
      reputation(p, 2); return `Un pas vers le micro, un sourire, trois mots. C’était parfait. La commune ajoute ${euros(prime)}.`;
    }
    case 'aide': {
      const f = p.president.enfance!; if (i === 2) { f.lien = clamp(f.lien - 12); return 'Ils ont compris. Ils ne rappelleront pas.'; }
      if (i === 0) { const n = aMesure(p, 180); if (!p.bacASable && !peutPayer(p, n)) return PAS_ASSEZ; mouvement(p, 'événements', -n); f.lien = clamp(f.lien + 16); reputation(p, 2); confiance(p, -2); rencontrer(p, `club:${a.club}`); return 'Un banc portera votre nom, dans le vestiaire neuf. Votre comité aurait préféré être prévenu.'; }
      const m = assurerMateriel(p); m.etat.maillots = clamp(m.etat.maillots - 14); f.lien = clamp(f.lien + 9); reputation(p, 1); rencontrer(p, `club:${a.club}`); return 'Dimanche, onze gamins ont joué dans vos couleurs, avec des manches trop longues.';
    }
    case 'retrouvailles': {
      const f = p.president.enfance!;
      if (i === 0) { humeurSupporters(p, 4); f.lien = clamp(f.lien - 5); return 'Vos supporters ont découpé la phrase. Là-bas aussi.'; }
      if (i === 1) { humeurSupporters(p, -2); reputation(p, 2); f.lien = clamp(f.lien + 8); return 'Une vieille photo de vous, avec une dent en moins, a refait surface dans le journal.'; }
      return 'Le journal a mis un point d’interrogation à côté de votre nom.';
    }
    case 'promesse': {
      reputation(p, i === 0 ? 0 : -1);
      if (i === 0) { humeurSupporters(p, -4); souvenir(p, 'doyen', 'Le président a reconnu son erreur', 1); return '« Au moins, il l’a dit. » On efface le tableau, doucement.'; }
      if (i === 1) { const n = aMesure(p, 80); if (!p.bacASable && !peutPayer(p, n)) return PAS_ASSEZ; mouvement(p, 'événements', -n); humeurSupporters(p, -1); return 'Le tableau a disparu derrière les verres. Personne n’a vraiment oublié.'; }
      humeurSupporters(p, -9); reputation(p, -1); souvenir(p, 'doyen', 'Une promesse, puis une excuse', -7); return 'Quelqu’un a recopié votre excuse sous la promesse. Le tableau est resté là toute la semaine.';
    }
  }
}

/* ---------------------------------------------------------------- effets ailleurs */

/** Au matin d'un match à domicile : la une du journal, la tablée ou la pique de la semaine se voient au stade. */
export function entourageMatch(p: Partie, j: JourMatch): void {
  const e = p.entourage; if (!e?.attendu?.length) return;
  for (const x of e.attendu) if (!x.club || x.club === j.adversaire) { j.affluence *= x.affluence; j.securite *= x.securite; }
  e.attendu = e.attendu.filter((x) => x.club && x.club !== j.adversaire);
}

/** Choisir le club de son enfance, une seule fois. */
export function choisirEnfance(p: Partie, club: string): Resultat {
  if (p.president.enfance) return { ok: false, texte: 'On n’a qu’une enfance.' };
  const c = p.pyramid.clubs[club]; if (!c || c.reserveOf || c.u23) return { ok: false, texte: 'Club introuvable.' };
  p.president.enfance = { club, lien: 60 };
  return { ok: true, texte: club === p.clubId ? 'Vous présidez le club de votre enfance. Tout le monde n’a pas cette chance.' : `Vos premiers crampons sont restés à ${c.short}.` };
}

/** En fin de saison, le club de l'enfance peut proposer sa présidence, si les liens sont restés bons. */
export function offreEnfance(p: Partie): void {
  const f = enfanceDe(p), k = assurerCarriere(p); if (!f || f.lien < 50 || k.offres.some((o) => o.clubId === f.club)) return;
  const niv = Object.values(p.pyramid.series).find((s) => s.clubIds.includes(f.club))?.level; if (!niv || niv < 9 - Math.floor(k.reputation / 11) - 1) return;
  if (!Rng.fromSeed(`enfance:${p.seed}:${p.date}`).chance(.15 + f.lien / 400)) return;
  k.offres.push({ clubId: f.club, niveau: niv, texte: `${p.pyramid.clubs[f.club]!.name}, le club de votre enfance, cherche quelqu’un et a pensé à vous.`, expire: addDays(p.date, 30) });
  dire(p, `${p.pyramid.clubs[f.club]!.short} vous propose sa présidence. C’est là que vous avez appris à lacer vos chaussures.`);
}

/** On change de club : les gens d'ici restent ici, les présidents rencontrés et l'enfance vous suivent. */
export function entourageDepart(p: Partie): void {
  const e = p.entourage; if (!e) return;
  const garder = <X>(r: Record<string, X>) => Object.fromEntries(Object.entries(r).filter(([k]) => k.startsWith('club:')));
  p.entourage = { connus: { ...garder(e.connus), [`club:${p.clubId}`]: p.date }, liens: garder(e.liens), services: {}, affaires: [], nextId: e.nextId, promesses: [], derniers: {} };
}
