/**
 * La vie du vestiaire, vue par le président : qui porte quel numéro, qui porte le brassard, les règles qu'on s'est données et ce qu'on fait
 * quand quelqu'un ne les tient pas, le repas du vendredi, et les murs qu'on aménage. Rien ne se passe si le président ne s'en mêle pas.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player, Position } from '../world/types.ts';
import { aDeja } from './acquis.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { liensDe } from './groupes.ts';
import { legendes } from './memoire.ts';
import { ageDe } from './mercato.ts';
import { caractereJoueur } from './mots.ts';
import { assurerStade } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVestiaire, choisirCapitaine } from './vestiaire.ts';
import { ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type Regle = 'heure' | 'rangement' | 'repos' | 'table' | 'parrain';
export type Faute = Regle | 'rouge';
export interface NumeroRetire { num: number; nom: string; annee: number }
export interface Conflit { num: number; a: string; b: string; date: string }
export interface Conseil { id: string; faute: Faute; date: string; question?: 'joueur' | 'capitaine' }
export interface DecorVestiaire { casiers: 'banc' | 'bois' | 'lumineux'; mur: 'sobre' | 'couleurs' | 'rayures'; phrase: string; massage?: boolean; sono?: boolean }
export interface Cabine {
  numeros: Record<string, number>; retires: NumeroRetire[]; conflit?: Conflit; conflitVu?: number; hommage?: { num: number; nom: string; date: string };
  chef?: { id: string; mode: 'elu' | 'impose'; annee: number };
  charte?: { regles: Regle[]; depuis: string; /** À quel point elle est prise au sérieux, de 0 à 100. */ tenue: number; dernier?: string };
  conseil?: Conseil; fautes: Record<string, number>; repas?: { le: string; n: number }; decor: DecorVestiaire;
}
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const noyau = (p: Partie): Player[] => (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j);
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
export const decorDefaut = (): DecorVestiaire => ({ casiers: 'banc', mur: 'sobre', phrase: '' });
export const assurerCabine = (p: Partie): Cabine => (p.cabine ??= { numeros: {}, retires: [], fautes: {}, decor: decorDefaut() });
const ambiance = (p: Partie, d: number) => { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + d); };
const somme = (p: Partie, base: number) => { const x = base * Math.pow(ECHELLE[niveau(p)]!.sponsor / 400, 0.72); return x < 1_000 ? Math.round(x / 10) * 10 : Math.round(x / 100) * 100; };

/* ---------------------------------------------------------------- les numéros */

const PREFERES: Record<Position, number[]> = { GK: [1, 16, 30], CB: [4, 5, 15, 3], FB: [2, 3, 22], DM: [6, 14, 5], CM: [8, 6, 20], AM: [10, 21, 8], W: [7, 11, 17], ST: [9, 19, 18, 11] };
/** Le numéro de chacun : celui qu'on lui a donné, sinon le premier qui lui va. */
export function numerosDe(p: Partie): Record<string, number> {
  const c = p.cabine, l = noyau(p), out: Record<string, number> = {}, pris = new Set((c?.retires ?? []).map((x) => x.num));
  for (const j of l) { const n = c?.numeros[j.id]; if (n && !pris.has(n)) { out[j.id] = n; pris.add(n); } }
  for (const j of l.filter((x) => !out[x.id]).sort((a, b) => playerAbility(b) - playerAbility(a) || (a.id < b.id ? -1 : 1))) {
    let n = PREFERES[j.position].find((x) => !pris.has(x)) ?? 0; for (let i = 12; !n; i++) if (!pris.has(i)) n = i; out[j.id] = n; pris.add(n);
  }
  return out;
}
export const numeroDe = (p: Partie, id: string): number => numerosDe(p)[id] ?? 99;
export const NUMEROS_ROIS = [1, 7, 9, 10];
export function donnerNumero(p: Partie, id: string, num: number): Resultat {
  const c = assurerCabine(p), l = numerosDe(p), j = p.players[id]; if (!j || l[id] === undefined) return { ok: false, texte: 'Ce joueur n’est pas au club.' };
  if (!Number.isInteger(num) || num < 1 || num > 99) return { ok: false, texte: 'Un numéro va de 1 à 99.' };
  const r = c.retires.find((x) => x.num === num); if (r) return { ok: false, texte: `Le ${num} appartient à ${r.nom}. Personne ne le portera plus.` };
  if (l[id] === num) return { ok: true, texte: `${j.lastName} a déjà le ${num}.` };
  const autre = Object.keys(l).find((x) => l[x] === num), avant = l[id]!, a = autre ? p.players[autre]! : null; Object.assign(c.numeros, l); c.numeros[id] = num; if (NUMEROS_ROIS.includes(num)) j.morale = clamp(j.morale + effetGeste(p, `numero:${id}`, 4));
  if (!a || !autre) return { ok: true, texte: `${j.lastName} portera le ${num}.` };
  c.numeros[autre] = avant; const fache = NUMEROS_ROIS.includes(num); if (fache) a.morale = clamp(a.morale - 7);
  return { ok: true, texte: `${j.lastName} prend le ${num}, ${a.lastName} hérite du ${avant}.${fache ? ` ${a.lastName} a rendu son maillot sans un mot.` : ''}` };
}
export const conflitEnCours = (p: Partie): Conflit | null => { const x = p.cabine?.conflit, e = p.squads[p.clubId] ?? []; return x && e.includes(x.a) && e.includes(x.b) && addDays(x.date, 14) >= p.date ? x : null; };
/** a porte le numéro, b le veut. */
export function trancherConflit(p: Partie, qui: 'a' | 'b' | 'aucun'): Resultat {
  const x = conflitEnCours(p), c = assurerCabine(p); if (!x) return { ok: false, texte: 'L’affaire est déjà réglée.' };
  const a = p.players[x.a]!, b = p.players[x.b]!, l = numerosDe(p); Object.assign(c.numeros, l); delete c.conflit; const fier = (id: string) => caractereJoueur(p, id) === 'fier' ? 1.6 : 1;
  if (qui === 'a') { a.morale = clamp(a.morale + 3); b.morale = clamp(b.morale - 5 * fier(x.b)); return { ok: true, texte: `${a.lastName} garde le ${x.num}. ${b.lastName} dit que ça ne fait rien. Ça fait quelque chose.` }; }
  if (qui === 'b') { const n = c.numeros[x.b]!; c.numeros[x.b] = x.num; c.numeros[x.a] = n; b.morale = clamp(b.morale + 7); a.morale = clamp(a.morale - 8 * fier(x.a)); return { ok: true, texte: `Le ${x.num} change de dos. ${b.lastName} dormira avec.` }; }
  const libre = Array.from({ length: 80 }, (_, i) => i + 12).find((n) => !Object.values(c.numeros).includes(n) && !c.retires.some((y) => y.num === n))!; c.numeros[x.a] = libre; a.morale = clamp(a.morale - 5 * fier(x.a)); b.morale = clamp(b.morale - 2); ambiance(p, 1);
  return { ok: true, texte: `Personne n’aura le ${x.num} cette saison. Le vestiaire a trouvé ça juste, eux moins.` };
}
export const hommageAuNumero = (p: Partie) => { const h = p.cabine?.hommage; return h && addDays(h.date, 30) >= p.date ? h : null; };
export function retirerNumero(p: Partie, oui: boolean): Resultat {
  const c = assurerCabine(p), h = hommageAuNumero(p); if (!h) return { ok: false, texte: 'Il est trop tard.' }; delete c.hommage; if (!oui) return { ok: true, texte: `Le ${h.num} attend son prochain propriétaire.` };
  c.retires.push({ num: h.num, nom: h.nom, annee: p.pyramid.year }); for (const [id, n] of Object.entries(c.numeros)) if (n === h.num) delete c.numeros[id];
  const s = assurerSupporters(p); s.humeur = clamp(s.humeur + effetGeste(p, 'retirer', 5)); dire(p, `Le numéro ${h.num} de ${h.nom} est retiré. Son maillot reste accroché dans le vestiaire.`); return { ok: true, texte: `Le ${h.num} ne quittera plus son cintre. ${h.nom} l’a appris par un message, et n’a pas su quoi répondre.` };
}

/* ---------------------------------------------------------------- le brassard */

const poids = (p: Partie, j: Player): number => { const c = caractereJoueur(p, j.id); return Math.min(34, ageDe(j, p.date)) * 0.9 + (playerAbility(j) - p.pyramid.clubs[p.clubId]!.strength) * 3 + (c === 'meneur' ? 14 : c === 'fier' ? 3 : c === 'reserve' ? -5 : c === 'insouciant' ? -4 : 0) + (j.morale - 50) * 0.12 + (j.id === p.vestiaire?.capitaine ? 4 : 0); };
export const candidatsCapitaine = (p: Partie): string[] => noyau(p).sort((a, b) => poids(p, b) - poids(p, a) || (a.id < b.id ? -1 : 1)).slice(0, 3).map((j) => j.id);
export const brassardARemettre = (p: Partie): boolean => { const md = p.date.slice(5); return p.cabine?.chef?.annee !== p.pyramid.year && md >= '07-10' && md <= '09-10' && noyau(p).length >= 11; };
export const votePossible = (p: Partie): boolean => p.cabine?.chef?.annee !== p.pyramid.year && noyau(p).length >= 11;
export interface Vote { voix: { de: string; pour: string }[]; elu: string }
/** Chacun écrit un nom. On vote pour un ami, pour un ancien, ou pour celui qu'on suit. */
export function voterCapitaine(p: Partie): Vote | null {
  if (!votePossible(p)) return null; const c = candidatsCapitaine(p), r = Rng.fromSeed(`vote:${p.seed}:${p.pyramid.year}`), voix = noyau(p).map((j) => {
    const l = liensDe(p, j.id), n = (id: string) => poids(p, p.players[id]!) * 0.35 + (id === j.id ? -4 : 0) + (l.amis.includes(id) ? 9 : 0) - (l.tensions.includes(id) ? 14 : 0) + r.normal(0, 4); const s = c.map((id) => ({ id, v: n(id) })).sort((a, b) => b.v - a.v); return { de: j.id, pour: s[0]!.id };
  });
  const elu = c.map((id) => ({ id, n: voix.filter((x) => x.pour === id).length })).sort((a, b) => b.n - a.n)[0]!.id;
  const avant = assurerVestiaire(p).capitaine; if (avant !== elu) { const a = avant ? p.players[avant] : undefined, m = a?.morale; choisirCapitaine(p, elu); if (a && m !== undefined) a.morale = clamp(m - 3); }
  assurerCabine(p).chef = { id: elu, mode: 'elu', annee: p.pyramid.year }; ambiance(p, effetGeste(p, 'vote', 4)); dire(p, `Le vestiaire a voté : ${p.players[elu]!.firstName} ${p.players[elu]!.lastName} est capitaine.`);
  return { voix: r.shuffle(voix), elu };
}
export function imposerCapitaine(p: Partie, id: string): Resultat {
  const j = p.players[id]; if (!j || !votePossible(p)) return { ok: false, texte: 'Le brassard est déjà donné pour cette saison.' };
  const c = candidatsCapitaine(p); choisirCapitaine(p, id); assurerCabine(p).chef = { id, mode: 'impose', annee: p.pyramid.year }; if (!c.includes(id)) ambiance(p, -4);
  return { ok: true, texte: c.includes(id) ? `${j.lastName} met le brassard. Les autres auraient aimé qu’on leur demande.` : `${j.lastName} met le brassard. Dans un coin, quelqu’un a ri.` };
}
export const capitaineElu = (p: Partie): boolean => { const c = p.cabine?.chef; return c?.mode === 'elu' && c.annee === p.pyramid.year && c.id === p.vestiaire?.capitaine; };

/* ---------------------------------------------------------------- la charte */

export const REGLES: Record<Regle, { titre: string; effet: string; faute: string }> = {
  heure: { titre: 'À l’heure, ou on paie le café', effet: 'Moins de retards', faute: 'est arrivé vingt minutes en retard, pour la deuxième fois.' },
  rangement: { titre: 'On laisse le vestiaire propre', effet: 'Les murs vieillissent moins vite', faute: 'a laissé la boue et ses bandes par terre. Encore.' },
  repos: { titre: 'Pas de sortie la veille du match', effet: 'Des jambes plus fraîches', faute: 'a été vu au bar à une heure du matin, la veille du match.' },
  table: { titre: 'Personne ne mange seul', effet: 'Un groupe plus soudé', faute: 's’est moqué d’un coéquipier devant tout le monde.' },
  parrain: { titre: 'Un ancien s’occupe d’un jeune', effet: 'Les jeunes prennent confiance', faute: 'a fait porter tous les sacs aux jeunes, pendant deux semaines.' },
};
export const REGLES_MAX = 3;
export function signerCharte(p: Partie, l: Regle[]): Resultat {
  const c = assurerCabine(p), cap = p.players[assurerVestiaire(p).capitaine ?? '']; if (c.charte) return { ok: false, texte: 'La charte est déjà signée pour cette saison.' }; const x = [...new Set(l)].slice(0, REGLES_MAX); if (!x.length) return { ok: false, texte: 'Choisissez au moins une règle.' };
  c.charte = { regles: x, depuis: p.date, tenue: capitaineElu(p) ? 70 : 55 }; ambiance(p, effetGeste(p, 'charte', 2)); dire(p, 'La charte du vestiaire est affichée à la porte. Tout le monde a signé.');
  return { ok: true, texte: `${cap ? `${cap.lastName} signe en premier` : 'Le plus ancien signe en premier'}. Les autres suivent. Il faudra maintenant la tenir.` };
}
export const motCharte = (t: number): string => (t >= 75 ? 'On la cite en souriant, et on la respecte.' : t >= 50 ? 'Elle tient, tant que vous tenez.' : t >= 25 ? 'On la lit de moins en moins.' : 'Une feuille au mur, rien de plus.');

/* ---------------------------------------------------------------- le conseil de discipline */

export type Sanction = 'classer' | 'avertir' | 'amende' | 'ecarter';
export const SANCTIONS: Sanction[] = ['classer', 'avertir', 'amende', 'ecarter'];
export const conseilEnCours = (p: Partie): Conseil | null => { const c = p.cabine?.conseil; return c && (p.squads[p.clubId] ?? []).includes(c.id) && addDays(c.date, 8) >= p.date ? c : null; };
export const motFaute = (p: Partie, c: Conseil): string => `${p.players[c.id]!.lastName} ${c.faute === 'rouge' ? 'a laissé l’équipe à dix. Carton rouge direct.' : REGLES[c.faute].faute}`;
const EXCUSES: Record<Faute, [string, string]> = {
  rouge: ['« Il m’a insulté toute la partie. J’ai craqué. Je me suis excusé auprès de lui, et auprès des gars. »', '« L’arbitre n’a rien compris. Franchement, je referais pareil. »'],
  heure: ['« Ma voiture est au garage, je viens à vélo. Je n’osais pas le dire. »', '« Vingt minutes… On ne va pas en faire une histoire. »'],
  rangement: ['« Le petit m’attendait dehors, il avait de la fièvre. Je suis parti en courant. »', '« Il y a des gens pour nettoyer, non ? »'],
  repos: ['« C’était l’anniversaire de ma mère. J’ai bu de l’eau. Demandez au patron. »', '« Une heure, c’est tôt. Et on a gagné, alors… »'],
  table: ['« Je croyais qu’on rigolait. J’ai vu sa tête après. Je lui ai parlé. »', '« S’il ne supporte pas une blague, qu’il change de sport. »'],
  parrain: ['« On me l’a fait à moi aussi. Je n’avais pas réfléchi que c’était bête. »', '« C’est comme ça depuis toujours. Ça leur forme le caractère. »'],
};
const sincere = (p: Partie, c: Conseil): boolean => Rng.fromSeed(`sincere:${p.seed}:${c.id}:${c.date}`).chance(caractereJoueur(p, c.id) === 'fier' ? 0.35 : 0.55);
/** Il n'y a le temps que pour une question. */
export function interroger(p: Partie, qui: 'joueur' | 'capitaine'): string {
  const c = conseilEnCours(p); if (!c) return ''; c.question ??= qui; const s = sincere(p, c); if (c.question === 'joueur') return EXCUSES[c.faute][s ? 0 : 1];
  const juste = Rng.fromSeed(`avis-cap:${p.seed}:${c.id}:${c.date}`).chance(capitaineElu(p) ? 0.92 : 0.72) ? s : !s, deja = (p.cabine?.fautes[c.id] ?? 0) > 0;
  return juste ? `« Il s’en veut, ça se voit. ${deja ? 'Mais ce n’est pas la première fois.' : 'Ne soyez pas trop dur.'} »` : `« Il s’en moque. ${deja ? 'Et ce n’est pas la première fois.' : 'Si on laisse passer, les autres suivront.'} »`;
}
export const amendeConseil = (p: Partie): number => Math.max(20, somme(p, 20));
export function juger(p: Partie, x: Sanction): Resultat & { juste: boolean } {
  const c = conseilEnCours(p), k = assurerCabine(p); if (!c) return { ok: false, texte: 'La salle est vide.', juste: false };
  const j = p.players[c.id]!, dur = SANCTIONS.indexOf(x), juste = clamp((c.faute === 'rouge' ? 2 : 1) + (sincere(p, c) ? -1 : 1) + (k.fautes[c.id] ? 1 : 0), 0, 3), d = dur - juste, ch = k.charte; delete k.conseil; k.fautes[c.id] = (k.fautes[c.id] ?? 0) + 1;
  j.morale = clamp(j.morale - dur * 2 - Math.max(0, d) * 6); if (x === 'amende') mouvement(p, 'événements', amendeConseil(p));
  if (x === 'ecarter') { const m = prochainRendezVous(p); if (m) { const v = assurerVestiaire(p); v.conges[m.date] = [...new Set([...(v.conges[m.date] ?? []), c.id])]; } }
  const suite = x === 'classer' ? `${j.lastName} se lève et sort.` : x === 'avertir' ? `${j.lastName} hoche la tête. C’est noté.` : x === 'amende' ? `${j.lastName} paiera. L’argent ira au matériel.` : `${j.lastName} regardera le prochain match depuis la tribune.`;
  if (Math.abs(d) <= 0) { ambiance(p, 2); if (ch) ch.tenue = clamp(ch.tenue + 9); return { ok: true, juste: true, texte: `${suite} Dans le vestiaire, on trouve ça juste.` }; }
  if (d < 0) { ambiance(p, -1 * -d); if (ch) ch.tenue = clamp(ch.tenue + d * 9); return { ok: true, juste: false, texte: `${suite} Les autres ont compris qu’on pouvait essayer.` }; }
  for (const id of liensDe(p, c.id).amis.slice(0, 3)) p.players[id]!.morale = clamp(p.players[id]!.morale - 3); ambiance(p, -1.5 * d); return { ok: true, juste: false, texte: `${suite} Ses amis ne vous disent pas bonjour en sortant.` };
}
export function cabineApresMatch(p: Partie, m: MatchJoue): void {
  if (conseilEnCours(p)) return; const nous = m.homeId === p.clubId ? 'home' : 'away', e = m.result.events.find((x) => x.type === 'red' && x.side === nous && !x.secondYellow && (p.squads[p.clubId] ?? []).includes(x.playerId));
  if (e && e.type === 'red') assurerCabine(p).conseil = { id: e.playerId, faute: 'rouge', date: p.date };
}

/* ---------------------------------------------------------------- le repas du vendredi */

export type Menu = 'spaghetti' | 'frites' | 'barbecue';
export const MENUS: Record<Menu, { nom: string; tete: number; gain: number }> = { spaghetti: { nom: 'Spaghetti', tete: 4, gain: 3 }, frites: { nom: 'Boulets frites', tete: 7, gain: 3.6 }, barbecue: { nom: 'Barbecue', tete: 11, gain: 4.4 } };
export const prixRepas = (p: Partie, m: Menu): number => Math.round((MENUS[m].tete * (noyau(p).length + 4) * (niveau(p) <= 2 ? 6 : niveau(p) <= 4 ? 2 : 1) * (aDeja(p, 'restaurant') ? 0.5 : 1)) / 5) * 5;
export const repasPossible = (p: Partie): boolean => { const md = p.date.slice(5), r = p.cabine?.repas; return weekday(p.date) === 5 && (md >= '08-10' || md <= '05-20') && !(md >= '12-20' || md <= '01-04') && noyau(p).length >= 11 && (!r || addDays(r.le, 13) <= p.date); };
export interface Convive { id: string; role: 'capitaine' | 'ancien' | 'jeune'; histoire: string }
export function convives(p: Partie): Convive[] {
  const l = noyau(p), cap = p.players[assurerVestiaire(p).capitaine ?? ''] ?? l[0]!, r = Rng.fromSeed(`repas:${p.seed}:${p.date}`), t = l.filter((j) => j.id !== cap.id).sort((a, b) => (a.birthDate < b.birthDate ? -1 : 1)), vieux = t[0]!, jeune = t.at(-1)!;
  const bas = l.filter((j) => j.morale < 45 && j.id !== cap.id).sort((a, b) => a.morale - b.morale)[0], gagne = [...p.matchs].reverse().find((m) => (m.homeId === p.clubId ? m.result.homeGoals - m.result.awayGoals : m.result.awayGoals - m.result.homeGoals) > 0), adv = gagne ? p.pyramid.clubs[gagne.homeId === p.clubId ? gagne.awayId : gagne.homeId]?.short : null, leg = legendes(p, 3).find((x) => x.id !== vieux.id && x.matchs >= 30);
  return [
    { id: cap.id, role: 'capitaine', histoire: bas ? `Il baisse la voix. « ${bas.lastName} ne va pas bien. Il ne vous le dira pas. »` : adv ? `Il refait le match contre ${adv} avec les verres et le sel. La table proteste.` : 'Il lève son verre. « On n’a encore rien gagné. Mais on est bien, là. »' },
    { id: vieux.id, role: 'ancien', histoire: leg ? `« Vous n’avez pas connu ${leg.nom}. ${leg.buts > 5 ? `${leg.buts} buts, et il fumait à la mi-temps.` : `${leg.matchs} matchs, et jamais un retard.`} »` : r.pick(['« Mon premier match ici, j’ai joué avec deux pieds gauches. Les chaussures, je veux dire. »', '« Une année, on a attendu l’arbitre trois heures. Il était au mauvais village. »', '« Le car est tombé en panne un jour de neige. On a poussé. On a perdu 6-0, et on a chanté tout le retour. »']) },
    { id: jeune.id, role: 'jeune', histoire: r.pick(['Il imite l’entraîneur. Les bras, la voix, tout y est. L’entraîneur rit le dernier.', '« À l’école, personne ne me croit quand je dis que je joue avec vous. »', 'Il se lève pour chanter, comme le veut la coutume. Il connaît deux phrases. Ça suffit.']) },
  ];
}
export const HISTOIRES_MAX = 2;
export function servirRepas(p: Partie, m: Menu): Resultat {
  if (!repasPossible(p)) return { ok: false, texte: 'La table n’est pas mise ce soir.' }; const x = prixRepas(p, m); if (!peutPayer(p, x)) return { ok: false, texte: `Il manque ${x.toLocaleString('fr-BE')} € en caisse.` };
  const c = assurerCabine(p); mouvement(p, 'événements', -x); c.repas = { le: p.date, n: (c.repas?.n ?? 0) + 1 }; const g = effetGeste(p, 'repas', MENUS[m].gain); ambiance(p, g); if (p.terrain) p.terrain.cohesion = clamp(p.terrain.cohesion + g / 2);
  return { ok: true, texte: m === 'spaghetti' ? 'Trois casseroles, vingt fourchettes, et un silence de deux minutes.' : m === 'frites' ? 'La sauce passe de main en main. Plus personne ne regarde son téléphone.' : 'La fumée entre par la porte, et tout le monde a faim.' };
}
/** On n'a pas le temps d'écouter toute la table. */
export function ecouterConvive(p: Partie, c: Convive): void { const j = p.players[c.id]; if (j) j.morale = clamp(j.morale + effetGeste(p, `ecoute:${c.id}`, c.role === 'jeune' ? 5 : 3)); }

/* ---------------------------------------------------------------- les murs */

export type ObjetVestiaire = 'bois' | 'lumineux' | 'couleurs' | 'rayures' | 'massage' | 'sono';
const PRIX: Record<ObjetVestiaire, number> = { bois: 260, lumineux: 700, couleurs: 60, rayures: 90, massage: 180, sono: 90 };
export const prixVestiaire = (p: Partie, o: ObjetVestiaire): number => Math.max(PRIX[o], somme(p, PRIX[o]));
export const decorVestiaire = (p: Partie): DecorVestiaire => p.cabine?.decor ?? decorDefaut();
export const PHRASES_MUR = ['Ensemble', 'On ne lâche rien', 'Pour ceux d’avant', 'Ici, on se relève', 'Jouez pour lui, à côté'];
export function amenagerVestiaire(p: Partie, o: ObjetVestiaire): Resultat {
  const d = assurerCabine(p).decor, x = prixVestiaire(p, o); if (d.casiers === o || d.mur === o || (o === 'massage' && d.massage) || (o === 'sono' && d.sono)) return { ok: false, texte: 'C’est déjà fait.' }; if (!peutPayer(p, x)) return { ok: false, texte: `Il manque ${x.toLocaleString('fr-BE')} € en caisse.` };
  mouvement(p, 'travaux', -x); if (o === 'bois' || o === 'lumineux') d.casiers = o; else if (o === 'couleurs' || o === 'rayures') d.mur = o; else d[o] = true; ambiance(p, effetGeste(p, `decor:${o}`, o === 'lumineux' ? 4 : 2));
  return { ok: true, texte: { bois: 'Chacun a son casier, et son nom dessus.', lumineux: 'Les casiers s’allument quand on entre. Personne n’a voulu partir.', couleurs: 'La peinture est encore fraîche. Ça sent le neuf.', rayures: 'Les rayures du maillot courent sur tout le mur.', massage: 'La table est au milieu. Il y a déjà la file.', sono: 'Première dispute : qui choisit la musique ?' }[o] };
}
export function ecrireAuMur(p: Partie, t: string): Resultat {
  const d = assurerCabine(p).decor, x = t.replace(/\s+/g, ' ').trim().slice(0, 28); if (x === d.phrase) return { ok: false, texte: 'C’est déjà écrit.' }; d.phrase = x; if (x) ambiance(p, effetGeste(p, 'phrase', 2)); return { ok: true, texte: x ? 'Le peintre a fini. Le premier joueur entré l’a lue à voix haute.' : 'Le mur est de nouveau nu.' };
}

/* ---------------------------------------------------------------- chaque jour */

/** Ce que le vestiaire gagne, chaque jour, à être bien tenu : quelques points d'ambiance vers lesquels il tend. */
export function elanCabine(p: Partie): number {
  const c = p.cabine; if (!c) return 0; const d = c.decor;
  return (capitaineElu(p) ? 2 : 0) + (c.charte ? (c.charte.tenue - 45) * 0.06 + (c.charte.regles.includes('table') ? 1 : 0) : 0) + (d.casiers === 'lumineux' ? 2 : d.casiers === 'bois' ? 1 : 0) + (d.mur !== 'sobre' ? 0.5 : 0) + (d.phrase ? 0.5 : 0) + (d.sono ? 0.5 : 0);
}
export function cabineJour(p: Partie): void {
  const c = assurerCabine(p), md = p.date.slice(5), eff = new Set(p.squads[p.clubId] ?? []);
  for (const [id, n] of Object.entries(c.numeros)) if (!eff.has(id)) { const l = legendes(p, 12).find((x) => x.id === id), q = p.players[id]; if ((l?.legende || (p.clinique?.adieux?.[id] && q)) && !c.retires.some((x) => x.num === n)) c.hommage = { num: n, nom: l?.nom ?? `${q!.firstName} ${q!.lastName}`, date: p.date }; delete c.numeros[id]; }
  c.numeros = numerosDe(p);
  if (md === '07-01') { delete c.charte; delete c.conseil; c.fautes = {}; }
  // Un numéro qu'on s'arrache, une fois par été.
  if (md >= '07-14' && md <= '08-20' && weekday(p.date) === 3 && c.conflitVu !== p.pyramid.year) {
    c.conflitVu = p.pyramid.year; const r = Rng.fromSeed(`conflit:${p.seed}:${p.pyramid.year}`), num = r.pick([10, 10, 9, 7]), a = Object.keys(c.numeros).find((id) => c.numeros[id] === num), l = noyau(p).filter((j) => j.id !== a && ['AM', 'W', 'ST', 'CM'].includes(j.position)).sort((x, y) => playerAbility(y) - playerAbility(x)); if (a && l.length) c.conflit = { num, a, b: l[r.int(0, Math.min(2, l.length - 1))]!.id, date: p.date };
  }
  const ch = c.charte; if (weekday(p.date) === 1) {
    if (ch) {
      ch.tenue = clamp(ch.tenue + (capitaineElu(p) ? 0.3 : -0.3)); if (ch.tenue >= 40) { if (ch.regles.includes('rangement')) { const v = assurerStade(p).installations.vestiaires; v.etat = Math.min(100, v.etat + 0.3); } for (const j of noyau(p)) { if (ch.regles.includes('repos')) j.fatigue = Math.max(0, j.fatigue - 1.5); if (ch.regles.includes('parrain') && ageDe(j, p.date) <= 21) j.morale = clamp(j.morale + 0.5); } }
    }
    if (c.decor.massage) for (const j of noyau(p)) j.fatigue = Math.max(0, j.fatigue - 1);
  }
  if (ch && weekday(p.date) === 3 && !c.conseil && (!ch.dernier || addDays(ch.dernier, 24) <= p.date) && addDays(ch.depuis, 14) <= p.date) {
    const r = Rng.fromSeed(`ecart:${p.seed}:${p.date}`); if (r.chance(0.3 - ch.tenue * 0.0015)) { const l = noyau(p).filter((j) => j.injuryDays === 0), t = l.flatMap((j) => Array.from({ length: caractereJoueur(p, j.id) === 'insouciant' ? 4 : caractereJoueur(p, j.id) === 'fier' ? 2 : 1 }, () => j.id)); if (t.length) { ch.dernier = p.date; c.conseil = { id: r.pick(t), faute: r.pick(ch.regles), date: p.date }; } }
  }
  if (c.conseil && !conseilEnCours(p)) { delete c.conseil; if (ch) ch.tenue = clamp(ch.tenue - 10); }
}
