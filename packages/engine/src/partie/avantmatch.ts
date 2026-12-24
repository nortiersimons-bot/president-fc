/**
 * Ce qui se joue avant le coup d'envoi : le car avec l'équipe, le pari avec le président d'en face, les policiers qui
 * manquent et le rond-point bloqué un jour de grève. Ce que le président laisse passer se règle sans lui, sans rien changer.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { prochainMatch, prochainRendezVous } from './core.ts';
import { prochainMatchCoupe } from './coupes.ts';
import { lierContact, presidentDe, rencontrer } from './entourage.ts';
import { prochainMatchEurope } from './europe.ts';
import { effetGeste } from './gestes.ts';
import { dateDuMatch } from './horaire.ts';
import { ageDe, distance } from './mercato.ts';
import { attiser, estDerby } from './rivalites.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const jourMois = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

export type PlaceCar = 'triste' | 'jeune' | 'coach' | 'chauffeur' | 'cartes';
export type MisePari = 'echarpe' | 'tablier';
export interface Pari { match: string; adv: string; expire: string; etat: 'propose' | 'tenu' | 'gagne' | 'perdu'; mise?: MisePari }
export type ReponsePolice = 'plan' | 'lundi' | 'seuls';
export interface EtatAvant {
  car?: { date: string; places: PlaceCar[] };
  pari?: Pari; /** Match pour lequel le rival a déjà appelé. */ appel?: string; paris?: { gagnes: number; perdus: number };
  /** L'écharpe d'en face, que le président porte après un pari perdu. */ echarpe?: { club: string; jusqua: string };
  /** Le rival sert à notre bar : on vient le voir. */ spectacle?: string;
  police?: { match: string; k: number; adv: string; reponse?: ReponsePolice; date?: string }; policeVue?: string;
  greve?: { match: string; k: number; fait?: boolean }; greveVue?: string;
}
const etat = (p: Partie): EtatAvant => (p.avantMatch ??= {});
const nomClub = (p: Partie, id: string) => p.pyramid.clubs[id]?.short ?? 'le visiteur';
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };

/* ---------- Déplacer un match ---------- */
/** Premier jour libre pour ce match, `prefere` d'abord (0 dimanche, 1 lundi…), avant la journée suivante. Null : il n'y en a pas. */
export function jourDeReport(p: Partie, prefere: number): string | null {
  const n = prochainMatch(p); if (!n) return null;
  const rounds = p.pyramid.rounds[p.seriesId] ?? [], k = n.round - 1;
  // Les deux dernières journées se jouent partout en même temps.
  if (k >= rounds.length - 2) return null;
  const suivant = rounds.flatMap((r, i) => (i !== k && r.matches.some((m) => (m[0] === p.clubId || m[1] === p.clubId) && m[2] < 0) ? [dateDuMatch(p, i, r.date)] : [])).sort()[0];
  const pris = [prochainMatchCoupe(p)?.date, prochainMatchEurope(p)?.date], bon = (d: string) => !pris.includes(d) && (!suivant || d < addDays(suivant, -1));
  const jours = [1, 2, 3, 4, 5].map((i) => addDays(n.date, i)); return jours.find((d) => weekday(d) === prefere && bon(d)) ?? jours.find((d) => weekday(d) > 0 && weekday(d) < 5 && bon(d)) ?? null;
}
export function deplacerMatch(p: Partie, date: string): void {
  const n = prochainMatch(p)!, k = n.round - 1;
  p.reports = [...(p.reports ?? []).filter((x) => x.annee === p.pyramid.year && x.k !== k), { annee: p.pyramid.year, k, base: p.pyramid.rounds[p.seriesId]![k]!.date, date }];
}

/* ---------- Le car ---------- */
export const ARRETS_CAR = 3, POUSSEES = 5;
export const PLACES_CAR: Record<PlaceCar, string> = { triste: 'Le front contre la vitre', jeune: 'Le plus jeune', coach: 'L’entraîneur', chauffeur: 'Le chauffeur', cartes: 'Ceux du fond' };
export const carPossible = (p: Partie): boolean => { const n = prochainRendezVous(p); return !!n && n.date === p.date && n.awayId === p.clubId && niveau(p) <= 4 && distance(p, p.clubId, n.homeId) >= 15 && (!p.avantMatch?.car || daysBetween(p.avantMatch.car.date, p.date) >= 20); };
export interface PassagerCar { cle: PlaceCar; nom: string; id?: string }
/** Qui est assis où : le plus triste, le plus jeune, l'entraîneur, le chauffeur, et la partie de cartes au fond. */
export function passagersCar(p: Partie): PassagerCar[] {
  const l = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter((j) => j && j.injuryDays <= 0), triste = [...l].sort((a, b) => a.morale - b.morale || (a.id < b.id ? -1 : 1))[0], jeune = l.filter((j) => j !== triste).sort((a, b) => ageDe(a, p.date) - ageDe(b, p.date) || (a.id < b.id ? -1 : 1))[0], j = (x: typeof triste) => (x ? { id: x.id, nom: `${x.firstName} ${x.lastName}` } : { nom: 'Un joueur' });
  return [{ cle: 'chauffeur', nom: 'Gaston' }, { cle: 'coach', nom: 'L’entraîneur' }, { cle: 'triste', ...j(triste) }, { cle: 'jeune', ...j(jeune) }, { cle: 'cartes', nom: 'Ceux du fond' }];
}
/** Le car cale-t-il en route ? */
export const carEnPanne = (p: Partie): boolean => Rng.fromSeed(`car:${p.seed}:${p.date}`).chance(.4);
export function motDuCar(p: Partie, c: PlaceCar): string {
  const x = passagersCar(p).find((q) => q.cle === c)!, n = prochainRendezVous(p), r = Rng.fromSeed(`mot-car:${p.seed}:${p.date}:${c}`), adv = n ? nomClub(p, n.homeId) : 'eux';
  return c === 'triste' ? r.pick([`${x.nom} ne dit rien pendant dix kilomètres. Puis il parle, et ne s’arrête plus.`, `${x.nom} vous montre une photo de sa grand-mère. Elle regarde tous ses matchs. Sans le son.`])
    : c === 'jeune' ? r.pick([`${x.nom} a mis ses crampons à la maison. Il les a depuis cinq heures.`, `${x.nom} demande si vous aviez peur, vous, à son âge. Vous dites oui.`])
      : c === 'coach' ? r.pick([`Il vous dessine ${adv} sur un sachet de chips. C’est lumineux.`, `« ${adv} ? Leur gauche est un boulevard. » Il souligne deux fois.`])
        : c === 'chauffeur' ? 'Gaston connaît une route sans aucun rond-point. Il n’en avait jamais parlé.' : r.pick(['Vous perdez trois parties et votre montre. On vous rend la montre.', 'Au couyon, le gardien triche. Tout le monde le sait. Vous aussi, maintenant.']);
}
/** `poussees` : coups donnés en mesure pour relancer le car (null : pas de panne). */
export function finirCar(p: Partie, places: readonly PlaceCar[], poussees: number | null): Resultat {
  if (!carPossible(p)) return NON; const l = [...new Set(places)].slice(0, ARRETS_CAR), qui = passagersCar(p), v = assurerVestiaire(p), eff = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean), de = (c: PlaceCar) => p.players[qui.find((x) => x.cle === c)?.id ?? ''];
  etat(p).car = { date: p.date, places: l };
  if (l.includes('triste')) { const j = de('triste'); if (j) j.morale = clamp(j.morale + effetGeste(p, `car:${j.id}`, 12)); }
  if (l.includes('jeune')) { const j = de('jeune'); if (j) { j.form = clamp(j.form + effetGeste(p, `car:${j.id}`, .8), -5, 5); j.morale = clamp(j.morale + 3); } }
  if (l.includes('coach')) v.ambiance = clamp(v.ambiance + effetGeste(p, 'car:coach', 3));
  if (l.includes('chauffeur')) for (const j of eff) j.fatigue = Math.max(0, j.fatigue - 3);
  if (l.includes('cartes')) { v.ambiance = clamp(v.ambiance + effetGeste(p, 'car:cartes', 3)); mouvement(p, 'événements', -petit(p, 10)); }
  if (poussees === null) return { ok: true, texte: `Le car se gare. ${l.length ? 'On descend en riant.' : 'On descend en silence.'}` };
  if (poussees >= POUSSEES) { v.ambiance = clamp(v.ambiance + effetGeste(p, 'car:pousse', 5)); dire(p, 'Le car est tombé en panne. L’équipe et le président l’ont poussé jusqu’en haut de la côte.'); return { ok: true, texte: 'Le moteur tousse, puis part. Vingt personnes en cravate courent derrière un car.' }; }
  for (const j of eff) j.fatigue = clamp(j.fatigue + 3); dire(p, 'Le car est tombé en panne : l’équipe est arrivée juste à temps, sans échauffement.');
  return { ok: true, texte: 'La dépanneuse arrive avant le moteur. L’échauffement se fera dans le couloir.' };
}

/* ---------- Le pari entre présidents ---------- */
export const MISES_PARI: Record<MisePari, { nom: string; note: string }> = { echarpe: { nom: 'L’écharpe', note: 'Le perdant porte celle de l’autre' }, tablier: { nom: 'Le tablier', note: 'Le perdant sert au bar de l’autre' } };
export const JOURS_ECHARPE = 7, JOURS_SPECTACLE = 21;
export const pariPropose = (p: Partie): Pari | null => { const x = p.avantMatch?.pari; return x?.etat === 'propose' && p.date < x.match ? x : null; };
export const pariAPayer = (p: Partie): Pari | null => { const x = p.avantMatch?.pari; return x && (x.etat === 'gagne' || x.etat === 'perdu') && p.date <= x.expire ? x : null; };
export function repondrePari(p: Partie, mise: MisePari | null): Resultat {
  const x = pariPropose(p); if (!x) return NON; const e = etat(p), id = `club:${x.adv}`, qui = presidentDe(p, x.adv); rencontrer(p, id);
  if (!mise) { delete e.pari; return { ok: true, texte: `${qui} rit. « Je comprends. Moi aussi, j’aurais peur. »` }; }
  x.etat = 'tenu'; x.mise = mise; attiser(p, x.adv, 2); bouger(p, 'supporters', 1); dire(p, `Pari tenu entre présidents avant ${nomClub(p, x.adv)} : ${mise === 'echarpe' ? 'le perdant portera l’écharpe de l’autre' : 'le perdant servira au bar de l’autre'}.`);
  return { ok: true, texte: 'Vous crachez tous les deux dans la main. Vous regrettez tous les deux.' };
}
/** Le match est joué : qui doit quoi à qui. */
function reglerPari(p: Partie, m: MatchJoue): void {
  const e = p.avantMatch, x = e?.pari; if (!e || !x || m.date < x.match) return; const dom = m.homeId === p.clubId, adv = dom ? m.awayId : m.homeId;
  if (x.etat !== 'tenu' || adv !== x.adv) { if (x.etat === 'propose') delete e.pari; return; }
  const d = (m.result.homeGoals - m.result.awayGoals) * (dom ? 1 : -1);
  if (!d) { delete e.pari; lierContact(p, `club:${x.adv}`, 'Un pari sans vainqueur', 3); dire(p, `Match nul : ${presidentDe(p, x.adv)} et le président ont partagé la note, et chacun a gardé son écharpe.`); return; }
  x.etat = d > 0 ? 'gagne' : 'perdu'; x.expire = addDays(m.date, 9); const s = (e.paris ??= { gagnes: 0, perdus: 0 }); if (d > 0) s.gagnes++; else s.perdus++;
}
export function payerPari(p: Partie): Resultat {
  const x = pariAPayer(p); if (!x) return NON; const e = etat(p), s = assurerSupporters(p), id = `club:${x.adv}`, nom = nomClub(p, x.adv), qui = presidentDe(p, x.adv); delete e.pari;
  if (x.etat === 'gagne') {
    s.humeur = clamp(s.humeur + 4); lierContact(p, id, 'Un pari payé', 4); if (x.mise === 'tablier') e.spectacle = addDays(p.date, JOURS_SPECTACLE); else mouvement(p, 'boutique', petit(p, 90));
    dire(p, x.mise === 'tablier' ? `${qui} a servi au bar du club. On en parle encore au comptoir.` : `${qui} a posé avec l’écharpe du club. La photo a fait vendre des écharpes.`);
    return { ok: true, texte: x.mise === 'tablier' ? `${qui} sert très bien. C’est agaçant.` : `Elle lui va bien, l’écharpe. ${qui} jure que non.` };
  }
  lierContact(p, id, 'Un pari payé sans râler', 8); s.humeur = clamp(s.humeur + 1); if (x.mise === 'echarpe') e.echarpe = { club: x.adv, jusqua: addDays(p.date, JOURS_ECHARPE) };
  dire(p, x.mise === 'echarpe' ? `Pari perdu : le président portera l’écharpe de ${nom} pendant une semaine.` : `Pari perdu : le président a servi toute une soirée au bar de ${nom}.`);
  return { ok: true, texte: x.mise === 'echarpe' ? 'Une semaine. Même pour sortir les poubelles.' : 'Leur bar est plein. Ils sont tous venus vous commander de l’eau.' };
}
export const echarpeRivale = (p: Partie): string | null => { const x = p.avantMatch?.echarpe; return x && p.date <= x.jusqua && p.pyramid.clubs[x.club] ? x.club : null; };
export const facteurPari = (p: Partie): number => (p.avantMatch?.spectacle && p.date <= p.avantMatch.spectacle ? 1.04 : 1);

/* ---------- Les policiers qui manquent ---------- */
export const LIEUX_POLICE = ['La gare', 'L’entrée visiteurs', 'La tribune', 'Le parking'] as const, MOMENTS_POLICE = ['L’arrivée', 'Le match', 'La sortie'] as const, EQUIPES_POLICE = 6, RENFORT_POLICE = 2;
export const policeEnCours = (p: Partie): EtatAvant['police'] | null => { const x = p.avantMatch?.police; return x && !x.reponse && p.date < x.match ? x : null; };
/** Combien d'équipes il faudrait à chaque endroit, pour chaque moment. Toujours faisable avec les six équipes, si on les déplace. */
export function besoinsPolice(p: Partie): number[][] {
  const x = p.avantMatch?.police, r = Rng.fromSeed(`police:${p.seed}:${x?.match}`); return ([[2, 2, 0, 1], [0, 1, 3, 1], [2, 1, 0, 2]] as const).map((l, i) => { const q: number[] = [...l]; q[i === 1 ? r.pick([1, 3]) : r.pick([0, 1, 3])]!++; return q; });
}
/** Part des besoins couverts, le pire moment comptant pour tous. */
export function couverturePolice(p: Partie, plan: readonly (readonly number[])[]): number { return Math.min(...besoinsPolice(p).map((l, i) => l.reduce((s, n, j) => s + Math.min(n, plan[i]?.[j] ?? 0), 0) / l.reduce((a, b) => a + b, 0))); }
export const coutRenfortPolice = (p: Partie): number => petit(p, 160);
export function repondrePolice(p: Partie, c: ReponsePolice, plan: readonly (readonly number[])[] = [], renfort = false): Resultat {
  const x = policeEnCours(p); if (!x) return NON; const v = assurerVie(p), s = assurerSupporters(p);
  if (c === 'plan') {
    if (renfort && !peutPayer(p, coutRenfortPolice(p))) return { ok: false, texte: 'La caisse ne permet pas d’appeler des stewards.' };
    if (plan.some((l) => l.reduce((a, b) => a + b, 0) > EQUIPES_POLICE + (renfort ? RENFORT_POLICE : 0))) return NON;
    if (couverturePolice(p, plan) < 1) return { ok: false, texte: 'Le commissaire pose le doigt sur la carte : « Et là, il y a qui ? »' };
    x.reponse = 'plan'; if (renfort) mouvement(p, 'personnel', -coutRenfortPolice(p)); v.commune.relation = clamp(v.commune.relation + 4); dire(p, `Pas assez de policiers contre ${nomClub(p, x.adv)} ? Le président a refait le plan, et le match se jouera à l’heure.`);
    return { ok: true, texte: 'Le commissaire replie la carte. « C’est mieux que le nôtre. Ne le dites à personne. »' };
  }
  if (c === 'lundi') {
    const d = jourDeReport(p, 1); if (!d) return { ok: false, texte: 'Le calendrier est plein : aucun soir n’est libre.' };
    deplacerMatch(p, d); x.reponse = 'lundi'; x.date = d; v.commune.relation = clamp(v.commune.relation + 6); s.humeur = clamp(s.humeur - 2); dire(p, `À la demande de la commune, le match contre ${nomClub(p, x.adv)} se jouera le ${jourMois(d)}.`);
    return { ok: true, texte: `Ce sera le ${jourMois(d)}. Les policiers dormiront dimanche. Vos supporters, moins.` };
  }
  x.reponse = 'seuls'; v.commune.relation = clamp(v.commune.relation + 2); attiser(p, x.adv, 6); lierContact(p, `club:${x.adv}`, 'Leurs supporters sont restés à la porte', -8); dire(p, `Le match contre ${nomClub(p, x.adv)} se jouera sans supporters visiteurs.`);
  return { ok: true, texte: `Un seul camp, un seul chant. ${presidentDe(p, x.adv)} ne vous a pas dit au revoir.` };
}
const police = (p: Partie, adv: string) => { const x = p.avantMatch?.police; return x && x.adv === adv && x.reponse && p.date <= addDays(x.match, 7) ? x : null; };
/** Le public de ce match, selon ce qui a été décidé avec la commune. */
export const facteurPolice = (p: Partie, adv: string): number => { const r = police(p, adv)?.reponse; return r === 'lundi' ? .82 : r === 'seuls' ? .88 : 1; };
export const risquePolice = (p: Partie, adv: string): number => { const r = police(p, adv)?.reponse; return r === 'plan' ? .5 : r === 'seuls' ? .35 : r === 'lundi' ? .8 : 1; };

/* ---------- Le rond-point bloqué ---------- */
export const GREVISTES = 8;
export const grevePossible = (p: Partie): boolean => { const g = p.avantMatch?.greve; return !!g && !g.fait && g.match === p.date && prochainRendezVous(p)?.date === p.date; };
export const coutSoupe = (p: Partie): number => petit(p, 45);
export const reportGreve = (p: Partie): string | null => (grevePossible(p) ? jourDeReport(p, 3) : null);
/** `servis` : grévistes servis avant l'heure du match ; null : on demande plutôt à jouer un autre soir. */
export function passerRondPoint(p: Partie, servis: number | null): Resultat {
  if (!grevePossible(p)) return NON; const n = prochainRendezVous(p)!, adv = n.homeId === p.clubId ? n.awayId : n.homeId, v = assurerVie(p), g = p.avantMatch!.greve!;
  if (servis === null) { const d = reportGreve(p); if (!d) return { ok: false, texte: 'Aucun soir n’est libre : il faut jouer aujourd’hui.' }; deplacerMatch(p, d); g.fait = true; lierContact(p, `club:${adv}`, 'Un match déplacé sans histoire', 3); dire(p, `Grève nationale : le match contre ${nomClub(p, adv)} est déplacé au ${jourMois(d)}, d’un commun accord.`); return { ok: true, texte: `${presidentDe(p, adv)} est d’accord : ce sera le ${jourMois(d)}.` }; }
  g.fait = true; const q = clamp(servis / GREVISTES, 0, 1); mouvement(p, 'événements', -coutSoupe(p)); v.commune.relation = clamp(v.commune.relation + (q >= .7 ? 3 : 1)); if (p.jourMatch?.date === p.date) p.jourMatch.affluence *= .97 + q * .13; bouger(p, 'supporters', q * 2); if (q >= .99) bouger(p, 'benevoles', 1);
  dire(p, q >= .7 ? `Grève nationale : le président a apporté la soupe au rond-point. Le car de ${nomClub(p, adv)} est passé, et les grévistes l’ont suivi.` : `Grève nationale : le match contre ${nomClub(p, adv)} a commencé avec une demi-heure de retard.`);
  return { ok: true, texte: q >= .99 ? 'La barrière se lève. Ils arrivent tous derrière, avec le brasero.' : q >= .7 ? 'Le car passe. On vous rend la louche.' : 'Le car passe enfin. Le coup d’envoi, lui, est passé depuis longtemps.' };
}

/* ---------- Jour après jour ---------- */
export const rendezVousAvant = (p: Partie): string | null => { const e = p.avantMatch; return e?.pari?.etat === 'propose' && e.appel === e.pari.match && daysBetween(p.date, e.pari.match) === 4 ? `${presidentDe(p, e.pari.adv)} appelle : il a un pari à vous proposer.` : e?.police && !e.police.reponse && e.policeVue === p.date ? 'La commune n’a pas assez de policiers pour votre prochain match.' : null; };
export const avantApresMatch = (p: Partie, m: MatchJoue): void => reglerPari(p, m);
export function avantJour(p: Partie): void {
  const e = p.avantMatch; if (e?.echarpe && p.date > e.echarpe.jusqua) delete e.echarpe; if (e?.spectacle && p.date > e.spectacle) delete e.spectacle; if (e?.greve && p.date > e.greve.match) delete e.greve;
  if (e?.pari && (e.pari.etat === 'gagne' || e.pari.etat === 'perdu') && p.date > e.pari.expire) { const x = e.pari; delete e.pari; if (x.etat === 'perdu') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 2); lierContact(p, `club:${x.adv}`, 'Un pari jamais payé', -10); dire(p, `${nomClub(p, x.adv)} attend toujours que le président paie son pari.`); } }
  if (e?.police && p.date > addDays(e.police.match, 7)) delete e.police;
  const n = prochainMatch(p); if (!n || p.matchs.length < 2) return; const adv = n.homeId === p.clubId ? n.awayId : n.homeId, dans = daysBetween(p.date, n.date), r = (x: string) => Rng.fromSeed(`${x}:${p.seed}:${p.clubId}:${n.date}`), amis = (p.entourage?.liens[`club:${adv}`] ?? 50) >= 25;
  if (dans === 4 && estDerby(p, adv) && !p.pyramid.clubs[adv]?.reserveOf && amis && !e?.pari && e?.appel !== n.date && r('pari').chance(.6)) { const q = etat(p); q.appel = n.date; q.pari = { match: n.date, adv, expire: n.date, etat: 'propose' }; return; }
  if (dans === 5 && n.homeId === p.clubId && niveau(p) <= 4 && !e?.police && (!e?.policeVue || daysBetween(e.policeVue, p.date) > 120) && r('police').chance(estDerby(p, adv) ? .3 : niveau(p) <= 2 ? .07 : .03)) { const q = etat(p); q.policeVue = p.date; q.police = { match: n.date, k: n.round - 1, adv }; return; }
  // Une grève nationale par an tout au plus, jamais en plein été.
  if (dans === 1 && n.homeId === p.clubId && !e?.greve && (!e?.greveVue || daysBetween(e.greveVue, p.date) > 330) && r('greve').chance(.045)) { const q = etat(p); q.greveVue = p.date; q.greve = { match: n.date, k: n.round - 1 }; dire(p, 'Grève nationale demain : ni trains ni bus, et des barrages sur les routes.'); }
}
