/**
 * La vie du staff : on reçoit les candidats entraîneurs, on peint sur le mur ce que le club veut être, on se retrouve le lundi autour
 * de la table, on tranche quand deux têtes ne sont pas d'accord, on accueille un stagiaire, et l'on apprend à faire repartir un cœur.
 * Rien ici ne punit celui qui n'y va pas : ce qu'on ne fait pas se règle sans nous, simplement moins bien que si l'on y était.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import type { Player, Position } from '../world/types.ts';
import { acquerir } from './acquis.ts';
import { assurerEncadrement, engager, membre, synchroniserCoach, type CandidatStaff } from './encadrement.ts';
import { effetGeste } from './gestes.ts';
import { assurerJeunes } from './jeunes.ts';
import { ageDe } from './mercato.ts';
import { jourDeMatch } from './mots.ts';
import { assurerResponsables, motsPole, responsableDe, type Pole } from './responsables.ts';
import { assurerSupporters } from './supporters.ts';
import { progresse } from './terrain.ts';
import type { MatchJoue, Partie } from './types.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type TraitCoach = 'formateur' | 'meneur' | 'tacticien' | 'bosseur';
export type QuestionCoach = 'jeunes' | 'vestiaire' | 'defaite' | 'jeudi' | 'argent';
export type StyleClub = 'offensif' | 'solide' | 'jeunes';
export type SujetDesaccord = 'jeune' | 'ancien' | 'repos' | 'poste';
export type Tranche = 'coach' | 'autre' | 'milieu';
export type LieuStage = 'soins' | 'com' | 'terrain';
export interface Desaccord { sujet: SujetDesaccord; date: string; pole: Pole; joueur?: string; poste?: Position }
export interface Stagiaire { id: string; nom: string; gout: LieuStage; lieu?: LieuStage; depuis: string; fin?: string; /** Resté au club après son stage. */ reste?: number }
export interface VieStaff {
  questions: Record<string, QuestionCoach[]>;
  promesse?: { coach: string; trait: TraitCoach; tenue: number };
  style?: { choix: StyleClub; annee: number };
  lundi?: string;
  desaccord?: Desaccord; dernierDesaccord?: string;
  suivi?: { sujet: SujetDesaccord; choix: Tranche; date: string; nom: string };
  stagiaires: Stagiaire[]; candidatStage?: Stagiaire; refusStage?: string;
  coeur?: { appareil?: string; formes: number; cours?: string; malaise?: string; dernier?: string; sauves: number };
}
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const eff = (p: Partie): Player[] => (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j);
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const NON: Resultat = { ok: false, texte: '' };
const souder = (p: Partie, d: number) => { if (p.terrain) p.terrain.cohesion = clamp(p.terrain.cohesion + d); };
export const assurerVieStaff = (p: Partie): VieStaff => (p.vieStaff ??= { questions: {}, stagiaires: [] });

/* ---------------------------------------------------------------- les candidats entraîneurs */

const TRAITS: TraitCoach[] = ['formateur', 'meneur', 'tacticien', 'bosseur'];
export const PROMESSES: Record<TraitCoach, { nom: string; note: string }> = {
  formateur: { nom: 'Faire jouer les jeunes', note: 'Les moins de 21 ans progressent' }, meneur: { nom: 'Garder le groupe soudé', note: 'Personne ne reste seul dans son coin' },
  tacticien: { nom: 'Une équipe en place', note: 'Ils se trouvent les yeux fermés' }, bosseur: { nom: 'Des soirées qui font mal', note: 'Tout le monde progresse, un peu' },
};
export const QUESTIONS_COACH: Record<QuestionCoach, string> = { jeunes: 'Et nos jeunes ?', vestiaire: 'Deux joueurs se battent. Que faites-vous ?', defaite: 'Quatre défaites de suite. Et après ?', jeudi: 'À quoi ressemble un jeudi soir ?', argent: 'Je n’ai pas un euro pour recruter.' };
export const QUESTIONS_MAX = 3;
const REPONSES: Record<QuestionCoach, Record<TraitCoach, string>> = {
  jeunes: { formateur: '« Donnez-moi leurs prénoms. J’en veux deux sur le banc dès dimanche. »', meneur: '« Un jeune, ça s’assoit entre deux anciens. Le reste vient tout seul. »', tacticien: '« S’ils savent où se placer, ils jouent. L’âge, je m’en moque. »', bosseur: '« Qu’ils courent d’abord. On verra après. »' },
  vestiaire: { formateur: '« Je les mets dans la même équipe, contre les petits. Ils rigoleront vite. »', meneur: '« Je ferme la porte. J’attends. Personne ne sort sans s’être serré la main. »', tacticien: '« L’un à gauche, l’autre à droite. Ils n’ont pas besoin de se parler. »', bosseur: '« Dix tours de terrain. Ensemble. »' },
  defaite: { formateur: '« J’ouvre la porte aux gamins. Eux n’ont pas encore peur. »', meneur: '« Je les emmène manger. Et je les écoute. »', tacticien: '« Je regarde où ça casse. Il y a toujours une ligne qui casse. »', bosseur: '« On ajoute un soir. »' },
  jeudi: { formateur: '« Beaucoup de ballons, peu de discours. »', meneur: '« Je passe voir chacun. Dix minutes de foot, une heure d’hommes. »', tacticien: '« Onze contre onze, sans ballon. Ils détestent. Puis ils gagnent. »', bosseur: '« Vous entendrez les poumons depuis la buvette. »' },
  argent: { formateur: '« Tant mieux. On regardera ce qu’on a déjà. »', meneur: '« L’argent n’a jamais fait un groupe. »', tacticien: '« Alors on défendra bas et on courra vite. »', bosseur: '« Le travail est gratuit. »' },
};
export const traitCoach = (p: Partie, id: string): TraitCoach => Rng.fromSeed(`trait-coach:${p.seed}:${id}`).pick(TRAITS);
export const candidatsCoach = (p: Partie): CandidatStaff[] => assurerEncadrement(p).candidats.filter((c) => c.poste === 'entraineur');
export const posees = (p: Partie, id: string): QuestionCoach[] => p.vieStaff?.questions[id] ?? [];
export function demanderAuCoach(p: Partie, id: string, q: QuestionCoach): string | null {
  if (!candidatsCoach(p).some((c) => c.id === id)) return null; const l = (assurerVieStaff(p).questions[id] ??= []); if (!l.includes(q)) { if (l.length >= QUESTIONS_MAX) return null; l.push(q); } return REPONSES[q][traitCoach(p, id)];
}
/** On l'engage sur une promesse : il la tiendra bien si elle lui ressemble. */
export function engagerSurPromesse(p: Partie, id: string, t: TraitCoach): Resultat {
  const c = candidatsCoach(p).find((x) => x.id === id); if (!c) return NON; const r = engager(p, id, c.exigence); if (!r.ok) return r; const v = assurerVieStaff(p), pareil = traitCoach(p, id) === t; v.promesse = { coach: id, trait: t, tenue: pareil ? 1 : 0.35 }; v.questions = {};
  return { ok: true, texte: pareil ? `${c.nom} n’a pas relu le papier. « C’est exactement ce que j’allais vous dire. »` : `${c.nom} signe, puis relit la dernière ligne. « On essaiera. »` };
}

/* ---------------------------------------------------------------- ce que le club veut être */

export const STYLES: Record<StyleClub, { nom: string; mur: string; note: string }> = { offensif: { nom: 'On attaque', mur: 'ICI ON ATTAQUE', note: 'Le public aime les buts' }, solide: { nom: 'On ne lâche rien', mur: 'ICI ON NE LÂCHE RIEN', note: 'Le public aime les zéros' }, jeunes: { nom: 'On fait grandir', mur: 'ICI ON FAIT GRANDIR', note: 'Le public aime ses gamins' } };
export const styleClub = (p: Partie): StyleClub | null => p.vieStaff?.style?.choix ?? null;
export const stylePossible = (p: Partie): boolean => p.vieStaff?.style?.annee !== p.pyramid.year;
export function choisirStyle(p: Partie, x: StyleClub): Resultat {
  if (!stylePossible(p)) return { ok: false, texte: 'La peinture est encore fraîche.' }; const v = assurerVieStaff(p), avant = v.style?.choix; v.style = { choix: x, annee: p.pyramid.year }; const s = assurerSupporters(p); s.humeur = clamp(s.humeur + (avant && avant !== x ? -2 : 2));
  return { ok: true, texte: avant === x ? 'Une deuxième couche. Les lettres brillent.' : avant ? 'On devine encore l’ancienne phrase, dessous. Les anciens la liront longtemps.' : 'C’est écrit. Il va falloir le faire, maintenant.' };
}
/** Le recruteur regarde d'abord ceux qui ressemblent au club. Rend null quand la phrase ne dit rien. */
export function goutDuClub(p: Partie, r: Rng): { poste?: Position; ages?: [number, number] } | null { const s = styleClub(p); if (!s || !r.chance(0.5)) return null; return s === 'jeunes' ? { ages: [17, 22] } : { poste: r.pick((s === 'offensif' ? ['ST', 'W', 'AM'] : ['CB', 'DM', 'FB']) as Position[]) }; }

/* ---------------------------------------------------------------- le lundi, autour de la table */

export interface Attable { id: string; nom: string; titre: string; pole: Pole | 'coach'; phrase: string }
const phraseCoach = (p: Partie): string => {
  const l = eff(p), blesses = l.filter((j) => j.injuryDays > 0).length, use = l.filter((j) => j.fatigue > 55).length, d = p.matchs.at(-1); if (blesses >= 3) return `« ${blesses} blessés. Je compte sur mes doigts pour faire une équipe. »`; if (use >= 6) return '« Ils ont les jambes en bois. Je les laisserais souffler. »';
  if (!d) return '« Je veux voir un vrai groupe avant de parler d’équipe. »'; const x = (d.result.homeGoals - d.result.awayGoals) * (d.homeId === p.clubId ? 1 : -1); return x > 0 ? '« Dimanche, ils ont ri en rentrant. On garde ça. »' : x < 0 ? '« Dimanche me reste là. On a joué chacun pour soi. »' : '« Un point. Ça ne fait pas dormir, mais ça se garde. »';
};
const PHRASES: Record<Pole, [string, string]> = {
  benevoles: ['« Il me manque des bras. Et ce sont toujours les mêmes qui viennent. »', '« Tout le monde a dit oui pour dimanche. J’ai revérifié. »'], buvette: ['« Dimanche, on était à sec à la mi-temps. »', '« Le frigo est plein. Que personne n’y touche. »'], communication: ['« Personne ne sait contre qui on joue. »', '« La photo de l’équipe a fait le tour de la commune. »'],
  secretariat: ['« J’ai une pile de courrier qui tient debout toute seule. »', '« Tout est classé. Même les vieilles amendes. »'], jeunes: ['« Une équipe de petits n’a personne. Ils viennent quand même. »', '« Les U9 ont demandé si vous passeriez. »'], sponsors: ['« Le boucher hésite. Il veut vous voir, vous. »', '« J’ai trois rendez-vous et une bonne chemise. »'],
  materiel: ['« Je recouds les filets. Encore. »', '« Les ballons sont comptés. Il en manque un, je sais qui. »'], evenements: ['« Il nous faut une fête. Les gens s’endorment. »', '« J’ai une idée. Elle est grande. »'], supporters: ['« Ils râlent. Écoutez-les avant qu’ils se taisent. »', '« Ils ont une nouvelle chanson. Elle parle de vous. »'],
  teamManager: ['« Deux joueurs ne se parlent plus. »', '« Le car est prêt, les maillots aussi. »'], recruteur: ['« J’ai vu un garçon sous la pluie. Il n’a pas arrêté. »', '« Rien cette semaine. Je repars jeudi. »'], prepa: ['« Ils sont cuits. Je vous montre les courbes ? »', '« Ils courraient jusqu’à la mer. »'], medecin: ['« Je dis non, et on le fait jouer. »', '« L’infirmerie est vide. Je touche du bois. »'],
  ds: ['« Il faut vendre avant d’acheter. »', '« Mon téléphone n’a pas arrêté. »'], dtJeunes: ['« J’en ai un. Mais il ne faut pas le brûler. »', '« Ils grandissent plus vite que leurs chaussures. »'], analyste: ['« On perd le ballon au même endroit, neuf fois sur dix. »', '« J’ai trouvé leur point faible. »'], prets: ['« Un de nos prêtés ne joue pas. »', '« J’ai vu trois des nôtres ce week-end. »'],
};
const inquiet = (p: Partie, pole: Pole): boolean => { switch (pole) { case 'jeunes': return assurerJeunes(p).equipes.some((e) => !e.formateur); case 'supporters': return assurerSupporters(p).humeur < 50; case 'teamManager': return (p.vestiaire?.ambiance ?? 60) < 45; case 'prepa': return eff(p).filter((j) => j.fatigue > 55).length >= 5; case 'medecin': return eff(p).some((j) => j.injuryDays > 0); default: return Rng.fromSeed(`lundi:${p.seed}:${p.date}:${pole}`).chance(0.5); } };
export function autourDeLaTable(p: Partie): Attable[] {
  const l: Attable[] = [], c = membre(p, 'entraineur'); if (c) l.push({ id: c.id, nom: c.nom, titre: 'Entraîneur', pole: 'coach', phrase: phraseCoach(p) });
  const poles = Object.keys(PHRASES) as Pole[], dep = Rng.fromSeed(`table:${p.seed}:${p.date}`), dedans = poles.filter((x) => responsableDe(p, x)).map((x) => ({ x, k: (inquiet(p, x) ? 1 : 0) + dep.next() })).sort((a, b) => b.k - a.k);
  for (const { x } of dedans) { const r = responsableDe(p, x)!; if (l.length >= 5) break; if (l.some((q) => q.id === r.id || q.nom === r.nom)) continue; l.push({ id: r.id, nom: r.nom, titre: motsPole(p, x).titre, pole: x, phrase: PHRASES[x][inquiet(p, x) ? 0 : 1] }); } return l;
}
export const lundiPossible = (p: Partie): boolean => weekday(p.date) === 1 && !jourDeMatch(p) && p.vieStaff?.lundi !== p.date && autourDeLaTable(p).length >= 2;
/** Celui dont on fait la priorité travaille sans se tromper toute la semaine. Les autres ont au moins été entendus. */
export function tenirLundi(p: Partie, priorite: string, entendus: string[]): Resultat {
  if (!lundiPossible(p)) return NON; const l = autourDeLaTable(p), x = l.find((q) => q.id === priorite); if (!x) return NON; assurerVieStaff(p).lundi = p.date; const ms = assurerResponsables(p).membres;
  for (const q of l) { const m = ms.find((y) => y.id === q.id); if (!m) continue; if (q === x) { m.motivation = clamp(m.motivation + effetGeste(p, `lundi:${m.id}`, 5)); m.attentif = addDays(p.date, 7); } else if (entendus.includes(q.id)) m.motivation = clamp(m.motivation + effetGeste(p, 'lundi', 1.5)); }
  if (x.pole === 'coach') { souder(p, effetGeste(p, 'lundi:coach', 3)); for (const j of eff(p)) j.fatigue = clamp(j.fatigue - 2); }
  return { ok: true, texte: x.pole === 'coach' ? 'L’équipe d’abord. Le reste attendra jeudi.' : `Cette semaine, tout le monde aide ${x.nom}. La réunion a duré moins longtemps que le café.` };
}

/* ---------------------------------------------------------------- quand deux têtes ne sont pas d'accord */

const FACE: Pole[] = ['ds', 'recruteur', 'dtJeunes', 'jeunes', 'teamManager', 'secretariat', 'benevoles'];
const NOMS_LIGNE: Partial<Record<Position, string>> = { GK: 'un gardien', CB: 'un défenseur central', FB: 'un latéral', DM: 'un milieu défensif', CM: 'un milieu', AM: 'un meneur', W: 'un ailier', ST: 'un attaquant' };
const nomDe = (p: Partie, id?: string) => (id && p.players[id]?.lastName) || 'lui';
export const desaccordEnCours = (p: Partie): Desaccord | null => { const d = p.vieStaff?.desaccord; return d && membre(p, 'entraineur') && responsableDe(p, d.pole) && (!d.joueur || (p.squads[p.clubId] ?? []).includes(d.joueur)) ? d : null; };
export function lireDesaccord(p: Partie): { coach: string; autre: string; nomCoach: string; nomAutre: string; idCoach: string; idAutre: string; choix: Record<Tranche, string> } | null {
  const d = desaccordEnCours(p); if (!d) return null; const c = membre(p, 'entraineur')!, a = responsableDe(p, d.pole)!, n = nomDe(p, d.joueur), q = NOMS_LIGNE[d.poste ?? 'CM'] ?? 'un milieu', b = { nomCoach: c.nom, nomAutre: a.nom, idCoach: c.id, idAutre: a.id };
  switch (d.sujet) {
    case 'jeune': return { ...b, coach: `« ${n} n’est pas prêt. Je ne le brûlerai pas pour vous faire plaisir. »`, autre: `« ${n} l’est depuis un mois. Il finira par partir. »`, choix: { coach: 'Laissons-le mûrir', autre: 'Il doit jouer', milieu: 'Une demi-heure, chaque semaine' } };
    case 'ancien': return { ...b, coach: `« ${n}, je le garde sur le terrain. Les autres le regardent. »`, autre: `« ${n} n’avance plus. Tout le monde le voit, sauf vous. »`, choix: { coach: 'Il reste titulaire', autre: 'Place aux autres', milieu: 'Il prépare la relève' } };
    case 'repos': return { ...b, coach: '« Un soir de plus cette semaine. Ils ne se trouvent pas. »', autre: '« Ils ont une vie. Et des jambes. Laissez-les tranquilles. »', choix: { coach: 'Un soir de plus', autre: 'Congé vendredi', milieu: 'Un soir léger' } };
    case 'poste': return { ...b, coach: `« Il me faut ${q}. Je l’ai dit en août. »`, autre: '« Avec quel argent ? On a déjà quelqu’un, faites-le jouer. »', choix: { coach: `On cherche ${q}`, autre: 'On fait avec le groupe', milieu: 'On regarde, sans promettre' } };
  }
}
export function trancherDesaccord(p: Partie, x: Tranche): Resultat {
  const d = desaccordEnCours(p), t = lireDesaccord(p); if (!d || !t) return NON; const v = assurerVieStaff(p), j = d.joueur ? p.players[d.joueur] : undefined, m = responsableDe(p, d.pole)!, r = Rng.fromSeed(`tranche:${p.seed}:${d.date}`), l = eff(p); delete v.desaccord; v.dernierDesaccord = p.date;
  m.motivation = clamp(m.motivation + (x === 'autre' ? 5 : x === 'coach' ? -4 : 0)); souder(p, x === 'coach' ? 2 : x === 'autre' ? -2 : 0);
  if (d.sujet === 'jeune' && j) { j.morale = clamp(j.morale + (x === 'autre' ? 8 : x === 'milieu' ? 4 : -4)); if (x !== 'coach') for (let i = 0; i < (x === 'autre' ? 4 : 2); i++) progresse(j, ['passing', 'positioning', 'composure'], r, 0.3, 1, p.date); }
  if (d.sujet === 'ancien' && j) { j.morale = clamp(j.morale + (x === 'coach' ? 6 : x === 'autre' ? -9 : 1)); for (const y of l) if (ageDe(y, p.date) <= 22) y.morale = clamp(y.morale + (x === 'autre' ? 3 : x === 'milieu' ? 2 : 0)); }
  if (d.sujet === 'repos') { for (const y of l) { y.fatigue = clamp(y.fatigue + (x === 'coach' ? 6 : x === 'autre' ? -8 : -1)); if (x === 'autre') y.morale = clamp(y.morale + 2); } souder(p, x === 'coach' ? 4 : x === 'milieu' ? 1 : 0); }
  if (d.sujet === 'poste' && x !== 'autre' && p.mercato?.prospections && d.poste) delete p.mercato.prospections[d.poste];
  v.suivi = { sujet: d.sujet, choix: x, date: p.date, nom: x === 'autre' ? t.nomAutre : t.nomCoach };
  return { ok: true, texte: x === 'milieu' ? 'Personne n’a gagné. Ils sortent par la même porte, c’est déjà ça.' : `${x === 'coach' ? t.nomCoach : t.nomAutre} hoche la tête. ${x === 'coach' ? t.nomAutre : t.nomCoach} range ses papiers un peu trop vite.` };
}

/* ---------------------------------------------------------------- les stagiaires */

export const LIEUX_STAGE: Record<LieuStage, { nom: string; note: string }> = { soins: { nom: 'Les soins', note: 'Bandages et glace' }, com: { nom: 'Le micro', note: 'Photos et nouvelles' }, terrain: { nom: 'Le terrain', note: 'Avec les petits' } };
export const SEMAINES_STAGE = 12;
const GOUTS: Record<LieuStage, string> = { soins: '« J’ai une trousse. Je l’ai rangée trois fois ce matin. »', com: '« J’ai déjà pris quarante photos. Du parking. »', terrain: '« J’ai un sifflet. Je peux ? »' };
export const gensDeStage = (p: Partie): Stagiaire[] => p.vieStaff?.stagiaires ?? [];
export const phraseStage = (s: Stagiaire): string => GOUTS[s.gout];
export const stagiaireAccueil = (p: Partie): Stagiaire | null => p.vieStaff?.candidatStage ?? null;
export const stagiaireFin = (p: Partie): Stagiaire | null => gensDeStage(p).find((s) => s.fin && s.reste === undefined && s.fin <= p.date) ?? null;
export const prixReste = (p: Partie): number => (niveau(p) <= 2 ? 1_900 : niveau(p) <= 5 ? 250 : 60);
export function accueillirStagiaire(p: Partie, lieu: LieuStage): Resultat { const v = assurerVieStaff(p), s = v.candidatStage; if (!s) return NON; delete v.candidatStage; v.stagiaires.push({ ...s, lieu, depuis: p.date, fin: addDays(p.date, SEMAINES_STAGE * 7) }); return { ok: true, texte: s.gout === lieu ? `${s.nom} est déjà au travail. Personne n’a vu ses mains s’arrêter.` : `${s.nom} dit oui, un peu trop vite. « J’apprendrai. »` }; }
export function refuserStagiaire(p: Partie): void { if (p.vieStaff?.candidatStage) { delete p.vieStaff.candidatStage; p.vieStaff.refusStage = p.date; } }
export function finirStage(p: Partie, garder: boolean): Resultat {
  const s = stagiaireFin(p); if (!s) return NON; const v = p.vieStaff!, x = prixReste(p); if (garder && v.stagiaires.filter((y) => y.reste !== undefined).length >= 2) return { ok: false, texte: 'Deux anciens stagiaires travaillent déjà ici. Il n’y a plus de chaise.' }; if (garder && !peutPayer(p, x)) return { ok: false, texte: 'La caisse ne suit pas.' };
  if (garder) { s.reste = x; delete s.fin; return { ok: true, texte: `${s.nom} a déjà son nom sur un casier. Au feutre.` }; } v.stagiaires = v.stagiaires.filter((y) => y !== s); return { ok: true, texte: `${s.nom} rend son badge, puis revient le lendemain chercher son pull.` };
}
export function quitterStage(p: Partie, id: string): void { if (p.vieStaff) p.vieStaff.stagiaires = p.vieStaff.stagiaires.filter((s) => s.id !== id); }

/* ---------------------------------------------------------------- faire repartir un cœur */

export const prixAppareil = (p: Partie): number => (niveau(p) <= 2 ? 2_600 : 1_400);
export const prixCours = (_p: Partie): number => 300;
export const VOLONTAIRES = 12;
export const coeurClub = (p: Partie) => p.vieStaff?.coeur ?? null;
const assurerCoeur = (p: Partie) => (assurerVieStaff(p).coeur ??= { formes: 0, sauves: 0 });
export function acheterAppareil(p: Partie): Resultat { if (coeurClub(p)?.appareil) return NON; const x = prixAppareil(p); if (!peutPayer(p, x)) return { ok: false, texte: 'La caisse ne suit pas.' }; mouvement(p, 'matériel', -x); assurerCoeur(p).appareil = p.date; acquerir(p, 'defibrillateur', 'Acheté par vous'); return { ok: true, texte: 'Une boîte verte, au mur, à côté de la buvette. On espère ne jamais l’ouvrir.' }; }
export const coursPossible = (p: Partie): boolean => { const c = coeurClub(p); return !!c?.appareil && !jourDeMatch(p) && (!c.cours || daysBetween(c.cours, p.date) >= 300); };
export const MASSAGES = 16;
/** `justesse` : de 0 à 1, la part des poussées tombées en rythme. */
export function suivreCours(p: Partie, justesse: number): Resultat { if (!coursPossible(p)) return NON; const x = prixCours(p); if (!peutPayer(p, x)) return { ok: false, texte: 'La caisse ne suit pas.' }; mouvement(p, 'matériel', -x); const c = assurerCoeur(p), q = clamp(justesse, 0, 1); c.cours = p.date; c.formes = Math.round(VOLONTAIRES * (0.6 + 0.4 * q)); const r = assurerResponsables(p); for (const m of r.membres) m.motivation = clamp(m.motivation + effetGeste(p, 'secours', 2)); return { ok: true, texte: `${c.formes} personnes savent le faire maintenant. La dame des gaufres a le meilleur rythme de tous.` }; }
export const malaiseEnCours = (p: Partie): boolean => { const d = coeurClub(p)?.malaise; return !!d && daysBetween(d, p.date) <= 1; };
export function secourir(p: Partie, justesse: number): Resultat {
  if (!malaiseEnCours(p)) return NON; const c = assurerCoeur(p), s = assurerSupporters(p), q = clamp(justesse, 0, 1), vite = !!c.appareil && (c.formes >= 6 || q >= 0.5); delete c.malaise; c.dernier = p.date; c.sauves++; s.humeur = clamp(s.humeur + (vite ? 5 : 2));
  dire(p, vite ? 'Un supporter a fait un malaise en tribune. Le club avait ce qu’il fallait. Il va bien.' : 'Un supporter a fait un malaise en tribune. L’ambulance est arrivée à temps, de justesse.');
  return { ok: true, texte: vite ? 'L’appareil parle, tout le monde se tait. Puis il ouvre les yeux. « On a gagné ? »' : c.appareil ? 'Vous n’avez pas arrêté. L’ambulance l’emmène, il respire.' : 'Neuf minutes, c’est long. L’ambulance l’emmène, il respire. Il aurait fallu cet appareil.' };
}

/* ---------------------------------------------------------------- les jours qui passent */

const PRENOMS = ['Noah', 'Léa', 'Yanis', 'Emma', 'Lucas', 'Inès', 'Tom', 'Sarah', 'Nathan', 'Camille'], NOMS = ['Collard', 'Dubois', 'Maes', 'El Amrani', 'Gilson', 'Peeters', 'Rossi', 'Lemaire', 'Nkosi', 'Willems'];
export function staffvieJour(p: Partie): void {
  if (weekday(p.date) !== 1) return; const v = assurerVieStaff(p), r = Rng.fromSeed(`staffvie:${p.seed}:${p.date}`), l = eff(p), mois = p.date.slice(5, 7);
  // La promesse de l'entraîneur engagé après un vrai entretien
  const c = membre(p, 'entraineur'), pr = v.promesse; if (pr && pr.coach !== c?.id) delete v.promesse; else if (pr) { const k = pr.tenue; if (pr.trait === 'formateur') for (const j of l.filter((x) => ageDe(x, p.date) <= 21).slice(0, 3)) progresse(j, ['passing', 'dribbling', 'positioning'], r, 0.05 * k, 1, p.date); if (pr.trait === 'meneur') for (const j of [...l].sort((a, b) => a.morale - b.morale).slice(0, 4)) j.morale = clamp(j.morale + 1.5 * k); if (pr.trait === 'tacticien') souder(p, 0.8 * k); if (pr.trait === 'bosseur') for (const j of l) progresse(j, ['stamina', 'strength', 'positioning'], r, 0.012 * k, 1, p.date); }
  // L'entraîneur finit par jouer comme c'est écrit sur le mur
  const st = v.style?.choix; if (st && c && st !== 'jeunes') { const but = st === 'offensif' ? 0.35 : -0.35; c.style = Math.round((c.style + Math.sign(but - c.style) * Math.min(0.02, Math.abs(but - c.style))) * 1000) / 1000; synchroniserCoach(p); } if (st === 'jeunes') for (const e of assurerJeunes(p).equipes) e.qualite = clamp(e.qualite + 0.12);
  // Les stagiaires, et ceux qui sont restés
  for (const s of v.stagiaires) { const k = s.gout === s.lieu ? 1 : 0.5; if (s.lieu === 'soins') { const b = l.find((j) => j.injuryDays > 2); if (b && r.chance(k)) b.injuryDays--; } if (s.lieu === 'com') { const q = assurerSupporters(p); if (q.humeur < 75) q.humeur = clamp(q.humeur + 0.25 * k); } if (s.lieu === 'terrain') for (const e of assurerJeunes(p).equipes) e.qualite = clamp(e.qualite + 0.1 * k); if (s.reste && Number(p.date.slice(8)) <= 7) mouvement(p, 'staff', -s.reste); }
  for (const s of [...v.stagiaires]) if (s.fin && addDays(s.fin, 28) < p.date) quitterStage(p, s.id);
  if (v.candidatStage && daysBetween(v.candidatStage.depuis, p.date) > 21) delete v.candidatStage;
  if (['09', '10', '02'].includes(mois) && !v.candidatStage && v.stagiaires.length < 3 && (!v.refusStage || daysBetween(v.refusStage, p.date) > 90) && !v.stagiaires.some((s) => s.fin) && r.chance(0.35)) v.candidatStage = { id: `stage-${p.date}`, nom: `${r.pick(PRENOMS)} ${r.pick(NOMS)}`, gout: r.pick(['soins', 'com', 'terrain'] as LieuStage[]), depuis: p.date };
  // Deux têtes, une table. Au bout de deux semaines, ils s'arrangent sans vous.
  if (v.desaccord && (!desaccordEnCours(p) || daysBetween(v.desaccord.date, p.date) > 14)) { delete v.desaccord; v.dernierDesaccord = p.date; }
  if (!v.desaccord && c && !['06', '07'].includes(mois) && (!v.dernierDesaccord || daysBetween(v.dernierDesaccord, p.date) >= 56) && r.chance(0.16)) {
    const pole = FACE.find((x) => responsableDe(p, x)), jeune = l.filter((j) => ageDe(j, p.date) <= 21).sort((a, b) => b.potential - a.potential)[0], ancien = l.filter((j) => ageDe(j, p.date) >= 33).sort((a, b) => ageDe(b, p.date) - ageDe(a, p.date))[0];
    if (pole) { const sujet = r.pick((['repos', 'poste', ...(jeune ? ['jeune'] : []), ...(ancien ? ['ancien'] : [])]) as SujetDesaccord[]), compte = (['CB', 'FB', 'CM', 'W', 'ST'] as Position[]).map((x) => ({ x, n: l.filter((j) => j.position === x).length })).sort((a, b) => a.n - b.n)[0]!; v.desaccord = { sujet, date: p.date, pole, ...(sujet === 'jeune' ? { joueur: jeune!.id } : sujet === 'ancien' ? { joueur: ancien!.id } : sujet === 'poste' ? { poste: compte.x } : {}) }; }
  }
  if (v.suivi && daysBetween(v.suivi.date, p.date) >= 28) { const ms = p.matchs.filter((m) => m.date > v.suivi!.date), pts = ms.reduce((a, m) => { const d = (m.result.homeGoals - m.result.awayGoals) * (m.homeId === p.clubId ? 1 : -1); return a + (d > 0 ? 3 : d ? 0 : 1); }, 0); if (ms.length >= 2) dire(p, pts / ms.length >= 1.4 ? `Un mois après, personne ne reparle de cette dispute du lundi. C’est que vous aviez raison${v.suivi.choix === 'milieu' ? '' : `, avec ${v.suivi.nom}`}.` : 'Un mois après la dispute du lundi, les résultats ne suivent pas. Autour de la table, quelqu’un regarde le plafond.'); delete v.suivi; }
}
export function staffvieApresMatch(p: Partie, m: MatchJoue): void {
  const nous = m.homeId === p.clubId, bp = nous ? m.result.homeGoals : m.result.awayGoals, bc = nous ? m.result.awayGoals : m.result.homeGoals, st = styleClub(p), s = assurerSupporters(p);
  if (st && ((st === 'offensif' && bp >= 3) || (st === 'solide' && bc === 0) || (st === 'jeunes' && m.result.players.filter((x) => x.minutes >= 45 && p.players[x.playerId]?.clubId === p.clubId && ageDe(p.players[x.playerId]!, p.date) <= 21).length >= 2))) s.humeur = clamp(s.humeur + 0.7);
  const c = coeurClub(p); if (!nous || (c?.dernier && daysBetween(c.dernier, p.date) < 700)) return; if (Rng.fromSeed(`malaise:${p.seed}:${p.date}`).chance(0.02)) { const q = assurerCoeur(p); q.malaise = p.date; q.dernier = p.date; }
}
