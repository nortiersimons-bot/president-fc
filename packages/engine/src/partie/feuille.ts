/**
 * Le contrôle des feuilles de match, chez les amateurs : une licence périmée, une date qui ne colle pas, un joueur
 * suspendu, deux fois le même numéro. Une erreur chez nous peut coûter une amende, ou le match. Une erreur chez eux se
 * signale, ou se garde pour une réclamation.
 */
import { isAvailable } from '../match/lineup.ts';
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { arbitreDuMatch, noterArbitre } from './arbitres.ts';
import { postesDuMatch } from './benevoles.ts';
import { assurerCarriere } from './carriere.ts';
import { prochainRendezVous } from './core.ts';
import { lierContact, rencontrer } from './entourage.ts';
import { jourDeMatch } from './mots.ts';
import { attiser } from './rivalites.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVie, mouvement, niveau } from './vie.ts';

export type Cote = 'nous' | 'eux';
export type TypeErreur = 'numero' | 'naissance' | 'suspendu' | 'licence';
export interface LigneFeuille { id: string; numero: number; nom: string; naissance: string; licence: { nom: string; naissance: string; jusqua: string; suspendu: boolean } }
export interface ErreurFeuille { cote: Cote; id: string; type: TypeErreur; texte: string }
/** Ce que le président a fait des feuilles de ce match. */
export interface Controle { date: string; adversaire: string; vu?: boolean; /** Mauvaises accusations. */ faux: number; /** Relevée avant le match : après, l'effectif disponible n'est plus le même. */ erreur: ErreurFeuille | null; suite?: 'corrige' | 'signale' | 'garde' | 'signe' }
/** Une affaire que la fédération tranchera dans la semaine. */
export interface AffaireFeuille { jour: string; annee: number; seriesId: string; round: number; adversaire: string; qui: Cote }
export interface Feuilles { nous: LigneFeuille[]; eux: LigneFeuille[] }

const TAILLE = 14;
const fr = (d: string) => d.split('-').reverse().join('/');
/** Ce que l'erreur change : la gravité décide entre une amende et le match perdu. */
const GRAVE: Record<TypeErreur, boolean> = { numero: false, naissance: false, suspendu: true, licence: true };

function effectifDuJour(p: Partie, club: string): string[] {
  return (p.squads[club] ?? []).filter((id) => p.players[id] && isAvailable(p.players[id]!, 'league')).slice(0, TAILLE);
}
/** Le match du jour, s'il se joue au village et en championnat : en coupe, un commissaire s'en charge. */
function matchDuJour(p: Partie): { homeId: string; awayId: string; adv: string } | null {
  if (niveau(p) <= 2 || !jourDeMatch(p)) return null;
  const n = prochainRendezVous(p);
  if (!n || n.coupe) return null;
  const adv = n.homeId === p.clubId ? n.awayId : n.homeId;
  return effectifDuJour(p, p.clubId).length >= 11 && effectifDuJour(p, adv).length >= 11 ? { homeId: n.homeId, awayId: n.awayId, adv } : null;
}
const graine = (p: Partie, quoi: string, date = p.date) => Rng.fromSeed(`feuille:${quoi}:${p.seed}:${date}`);
const sansDelegue = (p: Partie) => !postesDuMatch(p).find((x) => x.role === 'délégué')?.presents;

/** L'erreur du jour, s'il y en a une. */
function erreurDe(p: Partie, adv: string): ErreurFeuille | null {
  const rng = graine(p, 'erreur');
  if (!rng.chance(0.75)) return null;
  const cote: Cote = rng.chance(0.55) ? 'nous' : 'eux', ids = effectifDuJour(p, cote === 'nous' ? p.clubId : adv), id = rng.pick(ids.slice(1)), type = rng.pick(['numero', 'naissance', 'suspendu', 'licence'] as const);
  const j = p.players[id]!, nom = `${j.firstName} ${j.lastName}`;
  return { cote, id, type, texte: { numero: `${nom} porte le même numéro qu’un autre.`, naissance: `La date de naissance de ${nom} n’est pas celle de sa licence.`, suspendu: `${nom} est suspendu ce week-end.`, licence: `La licence de ${nom} n’a pas été renouvelée.` }[type] };
}
/** Le délégué a-t-il demandé un deuxième regard ? Une fois sur quatre, et plus souvent quand il manque du monde. */
export function feuilleAControler(p: Partie): { adversaire: string; delegue: boolean } | null {
  const m = matchDuJour(p);
  if (!m || (p.controleFeuille?.date === p.date && p.controleFeuille.suite)) return null;
  const seul = sansDelegue(p);
  return graine(p, 'doute').chance(seul ? 0.45 : 0.25) ? { adversaire: m.adv, delegue: !seul } : null;
}
export function feuillesDuJour(p: Partie): Feuilles | null {
  const m = matchDuJour(p); if (!m) return null;
  const err = erreurDe(p, m.adv), saison = `${p.pyramid.year + 1}-06-30`, perime = `${p.pyramid.year}-06-30`;
  const lignes = (cote: Cote, club: string): LigneFeuille[] => {
    const ids = effectifDuJour(p, club), l = ids.map((id, i): LigneFeuille => {
      const j = p.players[id]!, nom = `${j.firstName} ${j.lastName}`;
      return { id, numero: i + 1, nom, naissance: fr(j.birthDate), licence: { nom, naissance: fr(j.birthDate), jusqua: fr(saison), suspendu: false } };
    });
    if (err?.cote !== cote) return l;
    const x = l.find((y) => y.id === err.id)!, i = l.indexOf(x);
    if (err.type === 'numero') x.numero = l[(i + 4) % l.length]!.numero;
    if (err.type === 'naissance') { const [d, mo, a] = x.naissance.split('/'); x.naissance = `${d}/${mo}/${Number(a) + (i % 2 ? 2 : -2)}`; }
    if (err.type === 'suspendu') x.licence.suspendu = true;
    if (err.type === 'licence') x.licence.jusqua = fr(perime);
    return l;
  };
  return { nous: lignes('nous', p.clubId), eux: lignes('eux', m.adv) };
}
const controle = (p: Partie, adv: string): Controle => (p.controleFeuille?.date === p.date ? p.controleFeuille : (p.controleFeuille = { date: p.date, adversaire: adv, faux: 0, erreur: erreurDe(p, adv) }));

export interface Signalement { juste: boolean; texte: string; cote: Cote }
/** Le président pose le doigt sur une ligne : c'est là, ou ce n'est pas là. */
export function montrerErreur(p: Partie, cote: Cote, id: string): Signalement | null {
  const m = matchDuJour(p); if (!m || !feuilleAControler(p)) return null;
  const c = controle(p, m.adv), err = erreurDe(p, m.adv), a = arbitreDuMatch(p, { ...m, date: p.date });
  c.vu = true;
  if (!err || err.cote !== cote || !(err.id === id || (err.type === 'numero' && feuillesDuJour(p)![cote].filter((l) => l.numero === feuillesDuJour(p)![cote].find((y) => y.id === err.id)!.numero).some((l) => l.id === id)))) {
    c.faux++;
    if (cote === 'eux') lierContact(p, `club:${m.adv}`, 'Une accusation pour rien', -3);
    return { juste: false, cote, texte: cote === 'eux' ? 'Leur délégué sort la licence, la pose à plat. Tout est en ordre, et il n’a pas aimé.' : 'Non, celui-là est en ordre.' };
  }
  if (cote === 'nous') {
    c.suite = 'corrige'; noterArbitre(p, a, 0.4);
    for (const b of assurerVie(p).benevoles) if (b.role === 'délégué') b.motivation = Math.min(100, b.motivation + 4);
    return { juste: true, cote, texte: `${err.texte} Corrigé avant la signature : personne n’en saura rien.` };
  }
  return { juste: true, cote, texte: err.texte };
}
/** Une erreur trouvée chez eux : le dire, ou la garder pour après. */
export function trancherErreur(p: Partie, dire: boolean): string {
  const m = matchDuJour(p); if (!m) return '';
  const c = controle(p, m.adv), id = `club:${m.adv}`; rencontrer(p, id);
  if (dire) { c.suite = 'signale'; lierContact(p, id, 'Une erreur signalée avant le match', 7); const k = assurerCarriere(p); k.reputation = Math.min(100, k.reputation + 1); return 'Leur délégué devient tout blanc, puis vous serre la main. « Vous nous évitez de gros ennuis. »'; }
  c.suite = 'garde'; return 'Vous refermez le carton des licences sans un mot. Si le match tourne mal, il restera la réclamation.';
}
export function signerFeuilles(p: Partie): string {
  const m = matchDuJour(p); if (!m) return '';
  controle(p, m.adv).suite = 'signe';
  return 'Vous signez en bas des deux feuilles. L’arbitre les glisse dans sa pochette.';
}

/** Après le match : ce qu'une erreur passée au travers va coûter. */
export function feuilleApresMatch(p: Partie, m: MatchJoue): string | null {
  if (m.seriesId !== p.seriesId || niveau(p) <= 2) return null;
  const c = p.controleFeuille?.date === m.date ? p.controleFeuille : undefined;
  if (!c?.suite || c.suite === 'corrige' || c.suite === 'signale') return null;
  const adv = m.homeId === p.clubId ? m.awayId : m.homeId, err = c.erreur;
  if (!err) return null;
  const [gf, ga] = m.homeId === p.clubId ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals], jour = addDays(m.date, 3);
  const affaire = (qui: Cote) => { p.affaireFeuille = { jour, annee: p.pyramid.year, seriesId: m.seriesId, round: m.round, adversaire: adv, qui }; };
  if (c.suite === 'garde') {
    if (gf > ga) return null;
    affaire('eux'); attiser(p, adv, 8);
    return `Réclamation déposée : ${err.texte} La fédération tranche dans trois jours.`;
  }
  if (err.cote !== 'nous') return null;
  // Signée avec l'erreur dedans : l'adversaire ne réclame que s'il y gagne quelque chose.
  if (GRAVE[err.type] && gf >= ga && graine(p, 'reclamation', m.date).chance(0.6)) { affaire('nous'); return `${p.pyramid.clubs[adv]!.short} a déposé une réclamation : ${err.texte} La fédération tranche dans trois jours.`; }
  mouvement(p, 'arbitrage', -40);
  return `Feuille de match : ${err.texte} 40 € d’amende.`;
}
/** Le jour où la fédération tranche : le résultat change sur le tapis vert. */
export function feuilleJour(p: Partie): void {
  const a = p.affaireFeuille;
  if (!a || p.date < a.jour) return;
  delete p.affaireFeuille;
  if (a.annee !== p.pyramid.year || a.seriesId !== p.seriesId) return;
  const r = p.pyramid.rounds[a.seriesId]?.[a.round - 1], x = r?.matches.find((y) => (y[0] === p.clubId && y[1] === a.adversaire) || (y[1] === p.clubId && y[0] === a.adversaire)), court = p.pyramid.clubs[a.adversaire]!.short;
  if (!x || x[2] < 0) return;
  const dom = x[0] === p.clubId, rng = graine(p, 'verdict', a.jour);
  if (!rng.chance(a.qui === 'nous' ? 0.7 : 0.8)) {
    if (a.qui === 'nous') mouvement(p, 'arbitrage', -75);
    p.nouvelles.push({ date: p.date, type: 'match', texte: a.qui === 'nous' ? `Réclamation de ${court} : la fédération garde le résultat, mais inflige 75 € d’amende au club.` : `Réclamation contre ${court} : la fédération la rejette, elle est arrivée trop tard. Le résultat est maintenu.` });
    return;
  }
  const perdu = a.qui === 'nous';
  [x[2], x[3]] = dom !== perdu ? [5, 0] : [0, 5];
  const j = p.matchs.find((y) => y.seriesId === a.seriesId && y.round === a.round); if (j) j.tapis = [x[2], x[3]];
  if (perdu) { mouvement(p, 'arbitrage', -75); const v = assurerVie(p); v.comite.confiance = Math.max(0, v.comite.confiance - 4); }
  else { lierContact(p, `club:${a.adversaire}`, 'Battus sur tapis vert', -22); const k = assurerCarriere(p); k.reputation = Math.max(0, k.reputation - 2); }
  p.nouvelles.push({ date: p.date, type: 'match', texte: perdu ? `Match perdu sur tapis vert contre ${court} (5-0) : la feuille n’était pas en règle.` : `Match gagné sur tapis vert contre ${court} (5-0). Leur président ne décroche plus.` });
}
