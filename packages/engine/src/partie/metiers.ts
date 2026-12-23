/**
 * La semaine d'un joueur qui n'est pas que joueur : le patron qui le garde le dimanche, l'emploi trouvé chez un sponsor, la mi-temps
 * payée par le club, les voitures à remplir pour un déplacement, les côtes du mois de juillet, et l'ancien qui prend l'équipe en main.
 * Rien ne se passe ici tant que le président ne s'en mêle pas.
 */
import { Rng } from '../rng.ts';
import type { AttributeKey, Player } from '../world/types.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { prochainRendezVous } from './core.ts';
import { assurerEncadrement, membre, synchroniserCoach } from './encadrement.ts';
import { effetGeste } from './gestes.ts';
import { ageDe, assurerMercato } from './mercato.ts';
import { caractereJoueur, jourDeMatch } from './mots.ts';
import { estEtudiant } from './quotidien.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVestiaire, congesDuJour, motifAbsence } from './vestiaire.ts';
import { mesureFrance } from './mesure.ts';
import { absentsTravail, assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat, type Sponsor } from './vie.ts';

export type LieuTravail = 'boulangerie' | 'usine' | 'chantier' | 'bureau';
export type ArgumentPatron = 'places' | 'micro' | 'remplacer';
export type Effort = 'cote' | 'repos';
export interface Metiers {
  /** Dates de match pour lesquelles le patron a lâché le joueur. */
  liberes: Record<string, string>;
  appels: Record<string, { date: string; ok: boolean; essais: ArgumentPatron[] }>;
  /** Emplois trouvés par le club : l'identifiant du sponsor. */
  emplois: Record<string, { sponsor: string; nom: string }>;
  /** Jours de la semaine passés sur le terrain plutôt qu'au travail, payés par le club. */
  semiPro: Record<string, { jours: number; depuis: string; progres: number }>;
  route?: { date: string; bien: number };
  ete?: { annee: number; fond: number; seances: { date: string; montees: number; trop: boolean }[] };
}
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const eff = (p: Partie): Player[] => (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j);
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
export const assurerMetiers = (p: Partie): Metiers => (p.metiers ??= { liberes: {}, appels: {}, emplois: {}, semiPro: {} });

/* ---------------------------------------------------------------- le travail de chacun */

const LISTE_LIEUX: LieuTravail[] = ['boulangerie', 'usine', 'chantier', 'bureau'];
export const LIEUX_TRAVAIL: Record<LieuTravail, { nom: string; genre: string; geste: string }> = {
  boulangerie: { nom: 'La boulangerie', genre: 'Aux fourneaux', geste: 'Enfourner les pains' },
  usine: { nom: 'L’usine', genre: 'À l’atelier', geste: 'Suivre la chaîne' },
  chantier: { nom: 'Le chantier', genre: 'Dehors', geste: 'Passer les briques' },
  bureau: { nom: 'Le bureau', genre: 'Au comptoir', geste: 'Tamponner les dossiers' },
};
/** Les métiers des joueurs, et l'endroit où le président peut aller voir le patron (les autres ont des chefs qui ne discutent pas). */
const METIERS: [string, LieuTravail | null][] = [
  ['ouvrier en usine', 'usine'], ['magasinier', 'usine'], ['mécanicien', 'usine'], ['chauffeur-livreur', 'usine'], ['maçon', 'chantier'], ['couvreur', 'chantier'], ['menuisier', 'chantier'], ['électricien', 'chantier'],
  ['boulanger', 'boulangerie'], ['pâtissier', 'boulangerie'], ['enseignant', null], ['infirmier', null], ['policier', null], ['comptable', 'bureau'], ['employé de banque', 'bureau'], ['agriculteur', null],
];
const metier = (p: Partie, id: string) => Rng.fromSeed(`metier:${p.seed}:${id}`).pick(METIERS);
export const metierDe = (p: Partie, id: string): string => metier(p, id)[0];
export const lieuDeTravail = (p: Partie, id: string): LieuTravail | null => p.metiers?.emplois[id] ? lieuDuSponsor(p.metiers.emplois[id]!.nom) : metier(p, id)[1];
/** Quand le club a trouvé l'emploi, ou paie des journées, plus aucun patron ne le retient. */
export const libreDuTravail = (p: Partie, id: string, date: string): boolean => { const m = p.metiers; return !!m && (!!m.emplois[id] || !!m.semiPro[id] || m.liberes[id] === date); };

/* ---------------------------------------------------------------- appeler le patron */

export interface CasPatron { id: string; date: string; lieu: LieuTravail; adversaire: string }
/** Le meilleur joueur que son patron garde le jour du prochain match, s'il est encore temps d'aller le voir. */
export function patronAVoir(p: Partie): CasPatron | null {
  if (niveau(p) <= 2) return null; const r = prochainRendezVous(p); if (!r || r.date <= p.date || daysBetween(p.date, r.date) > 4) return null; const c = new Set(congesDuJour(p, r.date));
  const l = absentsTravail(p, r.date).filter((id) => { const j = p.players[id]; return j && !c.has(id) && j.injuryDays <= 0 && j.suspensionMatches <= 0 && !estEtudiant(p, id) && lieuDeTravail(p, id) && ['travail', 'garde de nuit'].includes(motifAbsence(p, id, r.date)) && p.metiers?.appels[id]?.date !== r.date; });
  if (!l.length) return null; const rang = (id: string) => Object.values(p.players[id]!.attributes).reduce((a, x) => a + x, 0), id = l.sort((a, b) => rang(b) - rang(a))[0]!; return { id, date: r.date, lieu: lieuDeTravail(p, id)!, adversaire: r.homeId === p.clubId ? r.awayId : r.homeId };
}
export const ARGUMENTS_PATRON: Record<ArgumentPatron, { nom: string; note: string }> = {
  places: { nom: 'Deux places', note: 'À côté de vous' }, micro: { nom: 'Son nom au micro', note: 'À la mi-temps' }, remplacer: { nom: 'Prendre sa place', note: 'Une heure de travail' },
};
export const GESTES_PATRON = 8;
export const ESSAIS_PATRON = 2;
/** `reussis` : ce que le président a su faire de ses mains, sur huit gestes. */
export function convaincrePatron(p: Partie, k: CasPatron, a: ArgumentPatron, reussis = 0): Resultat & { fini: boolean } {
  const m = assurerMetiers(p), j = p.players[k.id]!, x = m.appels[k.id]?.date === k.date ? m.appels[k.id]! : (m.appels[k.id] = { date: k.date, ok: false, essais: [] }); if (x.ok || x.essais.length >= ESSAIS_PATRON || x.essais.includes(a)) return { ok: x.ok, texte: '', fini: true };
  x.essais.push(a); const r = Rng.fromSeed(`patron:${p.seed}:${k.id}`), aime = r.pick(['places', 'micro'] as const);
  x.ok = a === 'remplacer' ? reussis >= 5 : a === aime || Rng.fromSeed(`patron:${p.seed}:${k.id}:${k.date}:${a}`).chance(0.3); const fini = x.ok || x.essais.length >= ESSAIS_PATRON;
  if (x.ok) {
    m.liberes[k.id] = k.date; j.morale = clamp(j.morale + effetGeste(p, `patron:${k.id}`, 6));
    return { ok: true, fini, texte: a === 'remplacer' ? `« Vous revenez quand vous voulez ! » ${j.lastName} sera libre pour le match.` : a === 'places' ? `« Deux places ? Ma fille va être contente. » ${j.lastName} sera libre pour le match.` : `« Dites-le bien fort, hein. » ${j.lastName} sera libre pour le match.` };
  }
  return { ok: false, fini, texte: a === 'remplacer' ? 'Il regarde le tas par terre, puis vous. « Merci quand même. »' : fini ? '« N’insistez pas. J’ai besoin de lui, c’est tout. »' : a === 'places' ? '« Le foot, moi, vous savez… »' : '« Le micro ? Personne n’écoute, à la mi-temps. »' };
}

/* ---------------------------------------------------------------- un emploi chez un sponsor */

/** Le nom du commerce dit ce qu'on y fait. */
export const lieuDuSponsor = (nom: string): LieuTravail => (/boulang|friterie|boucher|pizz|caf[ée]|brasserie|chocola/i.test(nom) ? 'boulangerie' : /garage|pneu|carross|transport|labo/i.test(nom) ? 'usine' : /toitur|lectricit|jardin|menuis|constr/i.test(nom) ? 'chantier' : 'bureau');
/** Les partenaires qui embauchent : un seul joueur chacun. */
export function sponsorsQuiEmbauchent(p: Partie): Sponsor[] { const pris = new Set([...Object.values(p.metiers?.emplois ?? {}).map((e) => e.sponsor), ...assurerMercato(p).candidats.map((c) => c.emploi?.sponsor)]); return niveau(p) <= 2 ? [] : assurerVie(p).sponsors.filter((s) => !s.part && !pris.has(s.id)).slice(0, 3); }
export const envieDeTravail = (p: Partie, id: string): LieuTravail => Rng.fromSeed(`envie:${p.seed}:${id}`).pick(LISTE_LIEUX);
export const ENVIES: Record<LieuTravail, string> = { boulangerie: '« Me lever tôt, ça ne me dérange pas. J’aime quand ça sent bon. »', usine: '« Moi, tant qu’il y a des machines, je suis heureux. »', chantier: '« Enfermé toute la journée, je deviens fou. »', bureau: '« J’aime voir des gens. Et mes genoux aiment les chaises. »' };
export function trouverEmploi(p: Partie, id: string, sponsor: string): Resultat {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === id && !x.refus), s = sponsorsQuiEmbauchent(p).find((x) => x.id === sponsor), j = p.players[id]; if (!c || !s || !j || c.emploi) return { ok: false, texte: 'La place est déjà prise.' };
  const plait = envieDeTravail(p, id) === lieuDuSponsor(s.nom); c.emploi = { sponsor: s.id, nom: s.nom, plait }; c.attente = Math.round((c.attente * (plait ? 0.45 : 0.7)) / 5) * 5;
  return { ok: true, texte: plait ? `« Je commence quand ? » ${j.lastName} ne parle déjà plus de la prime.` : `Il remercie poliment. « C’est du travail, c’est déjà ça. »` };
}

/* ---------------------------------------------------------------- à mi-temps au club */

export const SEMI_PRO_MAX = 6;
export const semiProPossible = (p: Partie): boolean => niveau(p) >= (mesureFrance() ? 4 : 3) && niveau(p) <= 5;
/** Une journée par semaine, sur un mois : le salaire perdu à l'usine, et les charges. */
export const prixJournee = (p: Partie): { salaire: number; charges: number } => { const s = { 3: 620, 4: 540, 5: 480 }[niveau(p)] ?? 480; return { salaire: s, charges: Math.round((s * 0.32) / 10) * 10 }; };
export const joursAuClub = (p: Partie, id: string): number => p.metiers?.semiPro[id]?.jours ?? 0;
export function reglerSemiPro(p: Partie, id: string, jours: number): Resultat {
  const j = p.players[id], m = assurerMetiers(p), n = clamp(Math.round(jours), 0, 3), avant = joursAuClub(p, id); if (!j || !semiProPossible(p) || n === avant) return { ok: false, texte: '' };
  if (!n) { delete m.semiPro[id]; j.morale = clamp(j.morale - 9); return { ok: true, texte: `${j.lastName} retourne à temps plein à son travail. Il a plié son contrat en quatre.` }; }
  if (!avant && Object.keys(m.semiPro).length >= SEMI_PRO_MAX) return { ok: false, texte: 'Six joueurs à mi-temps : le trésorier ferme son carnet.' }; const x = prixJournee(p), prix = (x.salaire + x.charges) * n; if (!peutPayer(p, prix)) return { ok: false, texte: 'La caisse ne paie pas le premier mois.' };
  if (!avant) j.morale = clamp(j.morale + effetGeste(p, `mi-temps:${id}`, 9)); else j.morale = clamp(j.morale + (n > avant ? 3 : -5)); m.semiPro[id] = { jours: n, depuis: m.semiPro[id]?.depuis ?? p.date, progres: m.semiPro[id]?.progres ?? 0 };
  return { ok: true, texte: avant ? 'C’est noté. Son patron aussi a noté.' : `${j.lastName} signe. Il a demandé à garder le stylo.` };
}
export const coutSemiPro = (p: Partie): number => { const x = prixJournee(p); return Object.values(p.metiers?.semiPro ?? {}).reduce((a, q) => a + q.jours, 0) * (x.salaire + x.charges); };

/* ---------------------------------------------------------------- les voitures du dimanche */

export type Conducteur = 'fou' | 'retard' | 'musique' | 'calme';
export type Passager = 'coeur' | 'heure' | 'rire' | 'dormir';
export const CONDUCTEURS: Record<Conducteur, { nom: string; dit: string }> = {
  fou: { nom: 'Pied au plancher', dit: '« On y sera avant le GPS. »' }, retard: { nom: 'Toujours en retard', dit: '« Deux minutes, je cherche mes clés. »' },
  musique: { nom: 'Musique à fond', dit: '« J’ai fait une liste de trois heures. »' }, calme: { nom: 'Conduite de grand-père', dit: '« On n’est pas pressés, si ? »' },
};
/** Ce que chacun dit sur le parking, et avec qui il ne faut surtout pas le mettre. */
export const PASSAGERS: Record<Passager, { dit: string; fuit: Conducteur[]; veut: Conducteur }> = {
  coeur: { dit: '« Dans les tournants, moi, je deviens vert. »', fuit: ['fou'], veut: 'calme' }, heure: { dit: '« Il me faut une heure d’échauffement, pas moins. »', fuit: ['retard', 'calme'], veut: 'fou' },
  rire: { dit: '« Si personne ne parle, je stresse. »', fuit: ['calme'], veut: 'musique' }, dormir: { dit: '« J’ai fait la nuit. Je dors dès que je m’assieds. »', fuit: ['musique', 'fou'], veut: 'retard' },
};
export interface Parking { date: string; voitures: { id: string; conducteur: Conducteur; places: number }[]; passagers: { id: string; envie: Passager }[]; vers: string }
/** Les petits déplacements en amateur : trois voitures, cinq joueurs sans volant. */
export function parkingDuJour(p: Partie): Parking | null {
  const r = prochainRendezVous(p); if (niveau(p) < 5 || !jourDeMatch(p) || !r || r.homeId === p.clubId || p.metiers?.route?.date === p.date) return null; const abs = new Set([...absentsTravail(p, p.date), ...congesDuJour(p, p.date)]), rng = Rng.fromSeed(`route:${p.seed}:${p.date}`);
  const l = eff(p).filter((j) => !abs.has(j.id) && j.injuryDays <= 0 && j.suspensionMatches <= 0), age = [...l].sort((a, b) => (a.birthDate < b.birthDate ? -1 : 1)); if (l.length < 11) return null;
  const cs = rng.shuffle(['fou', 'retard', 'musique', 'calme'] as Conducteur[]).slice(0, 3), ds = rng.shuffle(age.slice(0, 8)).slice(0, 3), reste = rng.shuffle(l.filter((j) => !ds.includes(j))).slice(0, 5);
  return { date: p.date, vers: r.homeId, voitures: ds.map((j, i) => ({ id: j.id, conducteur: cs[i]!, places: 2 })), passagers: reste.map((j) => { const possibles = (Object.keys(PASSAGERS) as Passager[]).filter((q) => cs.some((c) => !PASSAGERS[q].fuit.includes(c))); return { id: j.id, envie: rng.pick(possibles) }; }) };
}
export const contentEnVoiture = (e: Passager, c: Conducteur): 1 | 0 | -1 => (PASSAGERS[e].fuit.includes(c) ? -1 : PASSAGERS[e].veut === c ? 1 : 0);
/** `places` : pour chaque passager, le numéro de la voiture. */
export function partirEnVoiture(p: Partie, k: Parking, places: number[]): { bien: number; mal: number; texte: string } {
  const m = assurerMetiers(p); if (m.route?.date === k.date) return { bien: 0, mal: 0, texte: '' }; let bien = 0, mal = 0;
  k.passagers.forEach((x, i) => { const v = k.voitures[places[i] ?? 0]!, c = contentEnVoiture(x.envie, v.conducteur), j = p.players[x.id]; if (!j) return; if (c < 0) { mal++; j.morale = clamp(j.morale - 3); j.form = clamp(j.form - 0.2, -5, 5); } else { bien++; j.morale = clamp(j.morale + 2 + c * 2); j.form = clamp(j.form + 0.15 + c * 0.15, -5, 5); } });
  m.route = { date: k.date, bien }; if (mal === 0) { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + effetGeste(p, 'route', 2)); }
  return { bien, mal, texte: mal === 0 ? 'Trois klaxons, et tout le monde sourit déjà.' : mal === 1 ? 'Un seul fait la tête contre la vitre. Ça passera.' : 'Les portes claquent. Le trajet va être long.' };
}

/* ---------------------------------------------------------------- les côtes de juillet */

export const SEANCES_ETE = 5;
const debutSaison = (p: Partie): string => (p.pyramid.rounds[p.seriesId] ?? [])[0]?.date ?? `${p.pyramid.year}-09-01`;
const eteDe = (p: Partie) => (p.metiers?.ete?.annee === p.pyramid.year ? p.metiers.ete : null);
/** Une séance par semaine, du 8 juillet à la reprise. */
export function seanceDEte(p: Partie): number | null {
  const d = p.date.slice(5); if (d < '07-08' || p.date >= addDays(debutSaison(p), -4) || eff(p).length < 11) return null; const s = eteDe(p)?.seances ?? []; if (s.length >= SEANCES_ETE || (s.length && daysBetween(s.at(-1)!.date, p.date) < 6)) return null; return s.length + 1;
}
/** Combien de fois ils peuvent monter ce jour-là avant la montée de trop. Personne ne le dit : on le voit sur eux. */
export function limiteCote(p: Partie): number { const s = eteDe(p)?.seances ?? [], r = Rng.fromSeed(`cote:${p.seed}:${p.pyramid.year}:${s.length}`); return clamp(Math.round(4 + s.length * 0.6 + r.normal(0, 1.2) - (s.at(-1)?.trop ? 1 : 0)), 3, 8); }
/** De 0 à 1 : l'état du groupe après n montées. */
export const souffle = (p: Partie, n: number): number => clamp(1 - n / (limiteCote(p) + 0.6), 0, 1);
export function finirCote(p: Partie, n: number): Resultat & { fond: number; trop: boolean } {
  const k = seanceDEte(p); if (!k) return { ok: false, texte: '', fond: 0, trop: false }; const l = limiteCote(p), m = assurerMetiers(p), e = (m.ete = eteDe(p) ?? { annee: p.pyramid.year, fond: 0, seances: [] }), trop = n > l, gain = n <= 0 ? 0 : trop ? 6 : Math.round((n / l) * 20); let texte: string;
  e.fond = clamp(e.fond + gain); e.seances.push({ date: p.date, montees: n, trop }); const js = eff(p).filter((j) => j.injuryDays <= 0); for (const j of js) j.fatigue = clamp(j.fatigue + (n ? 10 + n * 3 : -10));
  if (trop) { const r = Rng.fromSeed(`cote-trop:${p.seed}:${p.date}`), j = r.pick(js); j.injuryDays = r.int(8, 18); for (const q of js) q.morale = clamp(q.morale - 3); texte = `${j.firstName} ${j.lastName} s’est arrêté en pleine montée, la main sur la cuisse. C’était celle de trop.`; dire(p, texte); }
  else if (!n) { for (const j of js) j.morale = clamp(j.morale + 3); texte = 'Barbecue au pied de la côte. Personne ne l’a montée, tout le monde l’a regardée.'; }
  else texte = n === l ? 'Ils redescendent en se tenant les épaules. Pas une montée de trop, pas une de moins.' : 'Ils redescendent en discutant. Ils en avaient encore sous le pied.';
  return { ok: true, texte, fond: gain, trop };
}
/** Le fond de l'été : plein jusqu'en septembre, il s'use et disparaît à la mi-novembre. */
export function fondDEte(p: Partie): number { const e = eteDe(p); if (!e?.fond) return 0; const d = daysBetween(`${p.pyramid.year}-09-15`, p.date); return clamp(e.fond * (d <= 0 ? 1 : 1 - d / 60), 0, 100) / 100; }

/* ---------------------------------------------------------------- l'entraîneur-joueur */

/** En provinciale, un ancien du groupe peut faire l'équipe et la jouer. */
export function peutEntrainer(p: Partie, id: string): boolean { const j = p.players[id]; return !!j && niveau(p) >= 6 && (p.squads[p.clubId] ?? []).includes(id) && ageDe(j, p.date) >= 29 && membre(p, 'entraineur')?.joueur !== id; }
export const entraineurJoueur = (p: Partie): string | null => membre(p, 'entraineur')?.joueur ?? null;
const valeurBanc = (p: Partie, id: string): number => { const j = p.players[id]!, c = caractereJoueur(p, id); return Math.round(clamp(p.pyramid.clubs[p.clubId]!.strength + (ageDe(j, p.date) - 31) * 0.25 + (c === 'meneur' ? 1.6 : c === 'insouciant' ? -1.8 : c === 'anxieux' ? -0.8 : 0.2) + Rng.fromSeed(`banc:${p.seed}:${id}`).normal(0, 0.8), 1, 20)); };
export const avisBanc = (p: Partie, id: string): string => { const d = valeurBanc(p, id) - (membre(p, 'entraineur')?.competence ?? p.pyramid.clubs[p.clubId]!.strength - 3); return d >= 2 ? 'Les autres l’écoutent déjà plus que le coach.' : d >= 0 ? 'Il saurait faire l’équipe aussi bien qu’un autre.' : 'Il connaît le jeu, moins le tableau noir.'; };
export function nommerEntraineurJoueur(p: Partie, id: string): Resultat {
  if (!peutEntrainer(p, id)) return { ok: false, texte: 'Il préfère jouer.' }; const e = assurerEncadrement(p), a = membre(p, 'entraineur'), j = p.players[id]!; if (a?.mensuel && !peutPayer(p, a.mensuel)) return { ok: false, texte: `Il faut ${a.mensuel.toLocaleString('fr-BE')} € pour remercier ${a.nom}.` }; if (a?.mensuel) mouvement(p, 'staff', -a.mensuel);
  e.membres = e.membres.filter((m) => m.poste !== 'entraineur'); e.membres.push({ id: `st${e.nextId++}`, nom: `${j.firstName} ${j.lastName}`, poste: 'entraineur', competence: valeurBanc(p, id), style: Math.round(Rng.fromSeed(`style-banc:${p.seed}:${id}`).normal(0.1, 0.3) * 100) / 100, mensuel: 0, depuis: p.date, fin: `${p.pyramid.year + (p.date >= `${p.pyramid.year + 1}-01-01` ? 2 : 1)}-06-30`, joueur: id }); delete e.vacance;
  synchroniserCoach(p); j.morale = clamp(j.morale + 8); for (const q of eff(p)) if (q.id !== id) q.morale = clamp(q.morale + (['meneur', 'fier'].includes(caractereJoueur(p, q.id)) ? -2 : 2)); dire(p, `${j.firstName} ${j.lastName} fera l’équipe, et la jouera. ${a ? `${a.nom} a vidé son casier.` : ''}`.trim());
  return { ok: true, texte: `${j.lastName} a déjà sorti un carnet. Il s’est mis titulaire.` };
}

/* ---------------------------------------------------------------- chaque jour, chaque match */

const PROGRES: AttributeKey[] = ['stamina', 'pace', 'passing', 'positioning'];
export function metiersJour(p: Partie): void {
  const s = new Set(p.squads[p.clubId] ?? []), ej = entraineurJoueur(p);
  if (ej && !s.has(ej)) { const e = p.encadrement!; e.membres = e.membres.filter((m) => m.joueur !== ej); synchroniserCoach(p); dire(p, `${p.players[ej]?.lastName ?? 'L’entraîneur'} est parti, et l’équipe n’a plus d’entraîneur.`); }
  const m = p.metiers; if (!m) { if (p.mercato?.candidats.some((c) => c.emploi)) assurerMetiers(p); return; }
  for (const [id, d] of Object.entries(m.liberes)) if (d < p.date) delete m.liberes[id]; for (const [id, a] of Object.entries(m.appels)) if (daysBetween(a.date, p.date) > 30) delete m.appels[id];
  const v = assurerVie(p); for (const [id, e] of Object.entries(m.emplois)) { const j = p.players[id]; if (!s.has(id) || !j) { delete m.emplois[id]; continue; } if (!v.sponsors.some((q) => q.id === e.sponsor)) { delete m.emplois[id]; j.morale = clamp(j.morale - 10); dire(p, `${e.nom} n’est plus partenaire du club. ${j.firstName} ${j.lastName} y perd aussi son travail.`); } }
  for (const [id, x] of Object.entries(m.semiPro)) {
    const j = p.players[id]; if (!j || !s.has(id) || !semiProPossible(p)) { delete m.semiPro[id]; continue; } if (weekday(p.date) !== 3 || j.injuryDays > 0) continue; j.fatigue = clamp(j.fatigue - 3 * x.jours); j.form = clamp(j.form + 0.1 * x.jours, -5, 5); const age = ageDe(j, p.date);
    x.progres += x.jours * (age <= 22 ? 0.035 : age <= 27 ? 0.022 : 0.008); if (x.progres >= 1) { x.progres -= 1; const k = Rng.fromSeed(`mi-temps:${p.seed}:${id}:${p.date}`).pick(PROGRES); if (j.attributes[k] < Math.min(20, j.potential + 1)) { j.attributes[k]++; dire(p, `Les journées au club se voient : ${j.firstName} ${j.lastName} a passé un cap.`); } }
  }
  if (p.date.slice(8) === '01') { const c = coutSemiPro(p); if (c) mouvement(p, 'salaires', -c); }
}
/** Celui qui arrive avec un emploi promis le commence le lundi. */
export function emploiTenu(p: Partie, id: string, x: { sponsor: string; nom: string; plait?: boolean } | undefined): void { if (!x) return; assurerMetiers(p).emplois[id] = { sponsor: x.sponsor, nom: x.nom }; const j = p.players[id]; if (j && x.plait) j.morale = clamp(j.morale + 5); }
export function metiersApresMatch(p: Partie, m: MatchJoue): void { const f = fondDEte(p); if (!f) return; for (const x of m.result.players) { const j = p.players[x.playerId]; if (j && j.clubId === p.clubId && x.minutes > 0) { j.fatigue = clamp(j.fatigue - x.minutes * 0.35 * 0.45 * f); if (x.minutes >= 60) j.form = clamp(j.form + 0.15 * f, -5, 5); } } }
