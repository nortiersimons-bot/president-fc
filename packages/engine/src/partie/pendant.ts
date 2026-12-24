/**
 * Ce qui arrête un match : un joueur sonné, un cri dans la tribune, des objets sur la pelouse. Et le médecin du contrôle,
 * après le coup de sifflet. Rien de tout cela n'arrive si le président ne regarde pas : le match se joue comme prévu.
 */
import { portraitOf, SKINS } from '../portrait.ts';
import { Rng } from '../rng.ts';
import type { MatchResult } from '../match/types.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { deplacerMatch, jourDeReport } from './avantmatch.ts';
import { jouerJournee, prochainMatch } from './core.ts';
import { bancEnDirect, minuteOrdre, rejouerMatch, type ConsigneJeu, type OrdreJeu } from './direct.ts';
import { effetGeste } from './gestes.ts';
import { matchHuisClos, sanctionHuisClos } from './huisclos.ts';
import { estDerby } from './rivalites.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { prevenirPapa } from './vies.ts';
import { assurerVie, mouvement, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const jourMois = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
const nomClub = (p: Partie, id: string) => p.pyramid.clubs[id]?.short ?? 'le visiteur';
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };

export type TypeIncident = 'sonne' | 'cri' | 'arret' | 'telephone';
export type PlanReprise = Extract<ConsigneJeu, 'normal' | 'attaquer' | 'fermer'>;
export type SecretControle = 'sirop' | 'fete';
export interface EtatPendant {
  vus?: Partial<Record<TypeIncident | 'controle', string>>;
  /** Joueur au repos après un choc à la tête. */ repos?: { id: string; jusqua: string; force: boolean };
  /** Celui qu'on ne laisse plus entrer, et la banderole accrochée depuis. */ exclus?: number; banderole?: string;
  arret?: { annee: number; k: number; date: string; minute: number; adv: string; score: [number, number]; plan: PlanReprise; results: Record<PlanReprise, MatchResult> };
  /** Le match dont on n'a joué que la fin, portes fermées. */ reprise?: { date: string; minute: number };
  controle?: { date: string; joueurs: string[]; secret: { id: string; quoi: SecretControle } | null }; labo?: { date: string; id: string; quoi: SecretControle; dit: boolean };
}
const etat = (p: Partie): EtatPendant => (p.pendant ??= {});
const repose = (p: Partie, t: TypeIncident | 'controle', jours: number) => { const d = p.pendant?.vus?.[t]; return !d || daysBetween(d, p.date) >= jours; };
const noter = (p: Partie, t: TypeIncident | 'controle') => { (etat(p).vus ??= {})[t] = p.date; };

/** La fin d'un match arrêté se joue-t-elle aujourd'hui ? */
export const repriseDuJour = (p: Partie): NonNullable<EtatPendant['arret']> | null => { const a = p.pendant?.arret; return a && a.annee === p.pyramid.year && a.date === p.date && prochainMatch(p)?.date === p.date ? a : null; };
/** Ce qui va se passer pendant ce match, si le président est là pour le voir. Se lit avant le coup d'envoi. */
export function incidentPrevu(p: Partie, m: { date: string; homeId: string; awayId: string; coupe: boolean }): { type: TypeIncident; minute: number } | null {
  const pere = p.vies?.papa; if (pere?.date === m.date && pere.minute !== null && !pere.ne) return { type: 'telephone', minute: pere.minute };
  if (p.pendant?.arret || p.matchs.length < 2) return null; const r = (x: string) => Rng.fromSeed(`${x}:${p.seed}:${p.clubId}:${m.date}`), dom = m.homeId === p.clubId, ferme = dom && matchHuisClos(p, { homeId: m.homeId, awayId: m.awayId, seriesId: p.seriesId });
  if (dom && !ferme && !m.coupe && p.mode !== 'total' && repose(p, 'arret', 330)) {
    const h = assurerSupporters(p).humeur, d = p.quotidien?.dispositif, x = r('arret'); if (x.chance(.008 * (h < 35 ? 4 : h < 50 ? 2 : 1) * (estDerby(p, m.awayId) ? 2 : 1) * (d === 'renforce' ? .4 : d === 'minimum' ? 2 : 1)) && jourDeReport(p, 1)) return { type: 'arret', minute: 79 };
  }
  if (dom && !ferme && repose(p, 'cri', 330)) { const x = r('cri'); if (x.chance(.02)) return { type: 'cri', minute: x.int(18, 71) }; }
  if (repose(p, 'sonne', 100)) { const x = r('sonne'); if (x.chance(.05)) return { type: 'sonne', minute: x.int(22, 68) }; }
  return null;
}

/* ---------- Un joueur sonné ---------- */
export type TestSonne = 'lieu' | 'score' | 'doigt';
export interface Sonne { id: string; minute: number; grave: boolean; entre: string; reponses: { cle: TestSonne; question: string; dit: string; juste: boolean }[] }
export function sonneDuMatch(p: Partie, m: MatchJoue, minute: number): Sonne | null {
  const r = Rng.fromSeed(`tete:${p.seed}:${m.date}`), b = bancEnDirect(p, m, minute); if (!b.restants || !b.banc.length) return null;
  const bouge = new Set(m.result.events.flatMap((e) => (e.minute >= minute - 1 && e.minute <= minute + 9 ? (e.type === 'sub' ? [e.offId, e.onId] : e.type === 'red' || e.type === 'injury' ? [e.playerId] : []) : [])));
  const l = b.terrain.filter((id) => !bouge.has(id) && p.players[id]!.position !== 'GK').sort(), banc = b.banc.filter((id) => p.players[id]!.position !== 'GK'); if (!l.length || !banc.length) return null;
  const id = r.pick(l), pos = p.players[id]!.position, entre = [...banc].sort((x, y) => Number(p.players[y]!.position === pos) - Number(p.players[x]!.position === pos) || (x < y ? -1 : 1))[0]!, grave = r.chance(.6);
  const dom = m.homeId === p.clubId, but = (s: 'home' | 'away') => m.result.events.filter((e) => e.type === 'goal' && e.side === s && e.minute <= minute).length, [nous, eux] = dom ? [but('home'), but('away')] : [but('away'), but('home')], adv = dom ? m.awayId : m.homeId, autres = (p.pyramid.series[p.seriesId]?.clubIds ?? []).filter((c) => c !== adv && c !== p.clubId);
  // Sonné pour de bon, il se trompe au moins une fois. Une seule bonne réponse ne prouve donc rien.
  const cles: TestSonne[] = ['lieu', 'score', 'doigt'], faux = new Set<TestSonne>(); if (grave) { faux.add(r.pick(cles)); if (r.chance(.45)) faux.add(r.pick(cles)); }
  const dits: Record<TestSonne, [string, string, string]> = { lieu: ['On joue contre qui ?', `« ${nomClub(p, adv)}. Pourquoi ? »`, `« Contre ${nomClub(p, autres.length ? r.pick(autres) : adv)}, non ? »`], score: ['Et le score ?', `« ${nous}-${eux}. »`, `« ${nous + (r.chance(.5) ? 1 : 2)}-${eux}. J’ai marqué ? »`], doigt: ['Suis la lampe.', 'Ses yeux suivent la lampe.', 'Ses yeux partent après la lampe. Trop tard.'] };
  return { id, minute, grave, entre, reponses: cles.map((c) => ({ cle: c, question: dits[c][0], dit: dits[c][faux.has(c) ? 2 : 1], juste: !faux.has(c) })) };
}
export const ordreSortie = (s: Sonne): OrdreJeu => ({ minute: minuteOrdre(s.minute), type: 'remplacement', sort: s.id, entre: s.entre });

/** Le téléphone du futur papa a sonné : le remplacer sur-le-champ. Null : il n'est plus sur le terrain, ou le banc est vide. */
export function relevePapa(p: Partie, m: MatchJoue, minute: number): OrdreJeu | null {
  const id = p.vies?.papa?.id, b = bancEnDirect(p, m, minute); if (!id || !b.terrain.includes(id) || !b.restants) return null; const pos = p.players[id]!.position, banc = b.banc.filter((x) => p.players[x]!.position !== 'GK'), entre = banc.find((x) => p.players[x]!.position === pos) ?? banc[0];
  return entre ? { minute: minuteOrdre(minute), type: 'remplacement', sort: id, entre } : null;
}

/* ---------- Un cri dans la tribune ---------- */
/** Celui que l'on insulte, d'un camp ou de l'autre ; null : personne sur ce terrain. Les mots ne sont jamais écrits. */
export function viseParLeCri(p: Partie, m: MatchJoue, minute: number): { id: string; anous: boolean } | null {
  const l = (['home', 'away'] as const).flatMap((s) => m.result.lineups[s].starters.map((x) => x.playerId)).filter((id) => p.players[id] && !m.result.events.some((e) => e.minute <= minute + 5 && (e.type === 'sub' ? e.offId === id : e.type === 'red' && e.playerId === id)) && (SKINS as readonly string[]).indexOf(portraitOf(`${p.seed}:${id}`, { kind: 'player' }).skin) >= 4).sort();
  if (!l.length) return null; const id = Rng.fromSeed(`vise:${p.seed}:${m.date}`).pick(l); return { id, anous: (p.squads[p.clubId] ?? []).includes(id) };
}

/* ---------- Ce qu'on a décidé, une fois le match fini ---------- */
export type IssueIncident =
  | { type: 'sonne'; sonne: Sonne; sorti: boolean }
  | { type: 'cri'; id: string; anous: boolean; signale: boolean; trouve: boolean; mots: 'choix' | 'jouer' | null }
  | { type: 'telephone'; prevenu: boolean }
  | { type: 'arret'; calme: true };
export const coutCri = (p: Partie, signale: boolean): number => petit(p, signale ? 120 : 320);
export function reglerIncident(p: Partie, m: MatchJoue, x: IssueIncident): string {
  if (x.type === 'telephone') return prevenirPapa(p, x.prevenu);
  if (p.pendant?.vus?.[x.type] === m.date) return ''; noter(p, x.type); const v = assurerVestiaire(p), s = assurerSupporters(p);
  if (x.type === 'sonne') {
    const j = p.players[x.sonne.id]; if (!j) return ''; const jours = x.sorti ? (x.sonne.grave ? 12 : 5) : x.sonne.grave ? 45 : 0;
    if (jours) { j.injuryDays = Math.max(j.injuryDays, jours); etat(p).repos = { id: j.id, jusqua: addDays(p.date, jours), force: !x.sorti }; }
    if (x.sorti) { v.ambiance = clamp(v.ambiance + effetGeste(p, 'sonne', 3)); const t = x.sonne.grave ? `${j.lastName} est sorti après un choc à la tête. Le médecin donne raison au président : douze jours de repos.` : `${j.lastName} est sorti par prudence après un choc à la tête. Cinq jours de repos, et tout ira bien.`; dire(p, t); return t; }
    if (!x.sonne.grave) { j.morale = clamp(j.morale + 2); return `${j.lastName} avait bien toute sa tête. Vous, vous avez eu chaud.`; }
    j.morale = clamp(j.morale - 12); v.ambiance = clamp(v.ambiance - 6); const t = `${j.lastName} a joué sonné. Le soir, il ne savait plus où était sa voiture : six semaines d’arrêt.`; dire(p, t); return t;
  }
  if (x.type === 'arret') { s.humeur = clamp(s.humeur + 2); bouger(p, 'supporters', 1); const t = 'Des objets volaient vers la pelouse. Le président a pris le micro, et la tribune s’est rassise.'; dire(p, t); return t; }
  const j = p.players[x.id], nom = j?.lastName ?? 'Le joueur', c = assurerVie(p).commune;
  if (j) j.morale = clamp(j.morale + (x.mots === 'choix' ? 8 : x.mots === 'jouer' ? -4 : x.signale ? 0 : -16));
  if (x.anous) v.ambiance = clamp(v.ambiance + (x.mots === 'choix' ? 5 : x.signale ? 0 : -8));
  if (x.signale && x.trouve) { const e = etat(p); e.exclus = (e.exclus ?? 0) + 1; e.banderole = p.date; s.humeur = clamp(s.humeur + 2); bouger(p, 'enfants', 1); c.relation = clamp(c.relation + 2); const t = `Une insulte contre ${nom} : match arrêté, l’auteur trouvé et exclu à vie. La tribune s’est levée pour le joueur.`; dire(p, t); return t; }
  mouvement(p, 'arbitrage', -coutCri(p, x.signale)); if (!x.signale) { bouger(p, 'enfants', -1); c.relation = clamp(c.relation - 4); }
  const t = x.signale ? `Une insulte contre ${nom} : le match a été arrêté, mais l’auteur est rentré chez lui sans être vu. Le club paie l’amende.` : `Tout le monde a entendu l’insulte contre ${nom}, et personne n’a rien fait. Amende, et des parents qui hésitent à revenir.`; dire(p, t); return t;
}
/** La banderole accrochée à la tribune, un an durant. */
export const banderoleTribune = (p: Partie): boolean => !!p.pendant?.banderole && daysBetween(p.pendant.banderole, p.date) < 365;

/* ---------- Un match arrêté ---------- */
export const PLANS_REPRISE: Record<PlanReprise, { nom: string; note: string }> = { attaquer: { nom: 'Tout devant', note: 'On marque, ou on prend' }, normal: { nom: 'Comme si de rien', note: 'On finit le match' }, fermer: { nom: 'Le verrou', note: 'Plus rien ne passe, chez personne' } };
export const coutArret = (p: Partie): number => petit(p, 260);
/** À appeler sur la partie d'avant le coup d'envoi : la fin se jouera un soir de semaine, portes fermées, depuis la même minute. */
export function arreterMatch(p: Partie, minute = 79): Resultat {
  const n = prochainMatch(p), date = jourDeReport(p, 1); if (!n || n.date !== p.date || !date) return NON;
  const suite = (c: PlanReprise) => rejouerMatch(p, c === 'normal' ? [] : [{ minute: minuteOrdre(minute), type: 'consigne', consigne: c }], null)?.result, normal = suite('normal'), attaquer = suite('attaquer'), fermer = suite('fermer'); if (!normal || !attaquer || !fermer) return NON;
  const but = (s: 'home' | 'away') => normal.events.filter((e) => e.type === 'goal' && e.side === s && e.minute <= minute).length, adv = n.homeId === p.clubId ? n.awayId : n.homeId, score: [number, number] = [but('home'), but('away')];
  etat(p).arret = { annee: p.pyramid.year, k: n.round - 1, date, minute, adv, score, plan: 'normal', results: { normal, attaquer, fermer } }; noter(p, 'arret'); deplacerMatch(p, date); jouerJournee(p);
  const s = assurerSupporters(p), deja = p.quotidien?.incidents.filter((i) => i.date >= `${p.pyramid.year}-07-01`).length ?? 0; s.humeur = clamp(s.humeur - 3); mouvement(p, 'arbitrage', -coutArret(p)); const suivant = sanctionHuisClos(p, 'projectiles', deja);
  const texte = `Des objets sur la pelouse : l’arbitre arrête le match à la ${minute}e minute, ${score[0]}-${score[1]}. La fin se jouera le ${jourMois(date)}, sans public.`; dire(p, texte); if (suivant) dire(p, suivant);
  return { ok: true, texte: suivant ? `${texte} ${suivant}` : texte };
}
export function choisirReprise(p: Partie, plan: PlanReprise): Resultat { const a = repriseDuJour(p); if (!a) return NON; a.plan = plan; return { ok: true, texte: plan === 'fermer' ? 'Le bus est garé devant le but. Il n’en bougera plus.' : plan === 'attaquer' ? 'Même le gardien demande s’il peut monter.' : 'Onze minutes. On a connu des échauffements plus longs.' }; }
/** Le résultat de ce match, s'il avait été arrêté : le début est celui qu'on a déjà vu. */
export function finDuMatchArrete(p: Partie, k: number): MatchResult | null {
  const a = p.pendant?.arret; if (!a || a.annee !== p.pyramid.year || a.k !== k) return null; p.pendant!.reprise = { date: p.date, minute: a.minute }; delete p.pendant!.arret; return a.results[a.plan];
}

/* ---------- Le contrôle antidopage ---------- */
export const DOSE_CONTROLE = 90;
export const controlePossible = (p: Partie): NonNullable<EtatPendant['controle']> | null => { const c = p.pendant?.controle; return c && c.date === p.date ? c : null; };
/** `trop` : joueurs à qui l'on a trop donné à boire ; `dit` : ce qu'on a répondu au médecin (null : rien à dire). */
export function finirControle(p: Partie, trop: readonly string[], dit: boolean | null): Resultat {
  const c = controlePossible(p); if (!c) return NON; const e = etat(p); delete e.controle; for (const id of trop) { const j = p.players[id]; if (j) j.fatigue = clamp(j.fatigue + 5); } if (!trop.length) for (const id of c.joueurs) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + 3); }
  if (!c.secret) return { ok: true, texte: trop.length ? 'Il est minuit. Le concierge éteint sans dire bonsoir.' : 'Trois flacons, trois signatures. Le médecin a même le temps pour une bière.' };
  e.labo = { date: addDays(p.date, 18), id: c.secret.id, quoi: c.secret.quoi, dit: dit === true }; const j = p.players[c.secret.id], nom = j?.lastName ?? 'Le joueur'; if (j) j.morale = clamp(j.morale + (dit ? (c.secret.quoi === 'fete' ? -4 : 4) : 1));
  return { ok: true, texte: dit ? `Le médecin note, et vous rend un double. ${nom} respire enfin.` : `${nom} vous remercie des yeux. Les flacons partent au laboratoire.` };
}
function labo(p: Partie): void {
  const l = p.pendant?.labo; if (!l || p.date < l.date) return; delete p.pendant!.labo; const j = p.players[l.id]; if (!j || !(p.squads[p.clubId] ?? []).includes(l.id)) return;
  const r = Rng.fromSeed(`labo:${p.seed}:${l.date}`), pris = l.quoi === 'fete' ? l.dit || r.chance(.65) : !l.dit && r.chance(.5); if (!pris) { dire(p, `Laboratoire : rien à signaler pour ${j.lastName}.`); return; }
  const n = l.quoi === 'sirop' ? 3 : l.dit ? 4 : 12; j.suspensionMatches += n; j.morale = clamp(j.morale - (l.dit ? 4 : 12)); const v = assurerVestiaire(p); if (!l.dit) { v.ambiance = clamp(v.ambiance - 4); const s = assurerSupporters(p); s.humeur = clamp(s.humeur - (l.quoi === 'fete' ? 3 : 1)); }
  dire(p, l.quoi === 'sirop' ? `Laboratoire : le sirop de ${j.lastName} n’était écrit nulle part. ${n} matchs de suspension, le temps de s’expliquer.` : l.dit ? `Laboratoire : ${j.lastName} avait tout dit au médecin. La suspension tombe à ${n} matchs.` : `Laboratoire : ${j.lastName} est positif, et personne n’avait rien dit. ${n} matchs de suspension.`);
}

/* ---------- Jour après jour ---------- */
export function pendantApresMatch(p: Partie, m: MatchJoue): void {
  if (!repose(p, 'controle', 200) || p.matchs.length < 3) return; const r = Rng.fromSeed(`controle:${p.seed}:${p.clubId}:${m.date}`); if (!r.chance(.035)) return;
  const cote = m.homeId === p.clubId ? 'home' : 'away', l = m.result.players.filter((x) => x.side === cote && x.minutes > 0 && p.players[x.playerId]).map((x) => x.playerId).sort(); if (l.length < 3) return;
  const joueurs = r.shuffle(l).slice(0, 3); noter(p, 'controle'); etat(p).controle = { date: m.date, joueurs, secret: r.chance(.7) ? { id: joueurs[1]!, quoi: r.chance(.6) ? 'sirop' : 'fete' } : null };
}
export function pendantJour(p: Partie): void {
  const e = p.pendant; if (!e) return; if (e.controle && p.date > e.controle.date) delete e.controle; if (e.repos && p.date > e.repos.jusqua) delete e.repos; if (e.reprise && p.date > e.reprise.date) delete e.reprise; if (e.arret && (e.arret.annee !== p.pyramid.year || p.date > addDays(e.arret.date, 1))) delete e.arret; labo(p);
}
export const rendezVousPendant = (p: Partie): string | null => (repriseDuJour(p) ? 'La fin du match arrêté se joue ce soir, portes fermées.' : null);
