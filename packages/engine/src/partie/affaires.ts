/**
 * Les affaires entre présidents : échanger deux joueurs, en vendre un au prix qu'on affiche, garder un joueur prêté, promettre des bonus.
 * Rien n'est gratuit : un joueur mis en vente le vit mal, un bonus promis se paie match après match.
 */
import { encaisserVente, netVente } from './partage.ts';
import { coteHorizon } from './horizon.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player } from '../world/types.ts';
import type { Bilan, Confiance, Enchere, Recrue } from './encheres.ts';
import { assurerMarche, estEmprunte } from './marche.ts';
import { ageDe, assurerMercato, chancesAccord, clubsVoisins, EFFECTIF_MIN, fenetreOuverte, lienAvec, proposer, tempsDeJeu, type Candidat } from './mercato.ts';
import { contratDe, estPro, signerContrat, valeurJoueur } from './pro.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type CleBonus = 'but' | 'matchs' | 'montee';
export interface BonusJoueur { but?: number; matchs?: number; montee?: number; /** Matchs déjà comptés pour la prime de présence. */ joues: number; verse: number }
export interface Annonce { prix: number; depuis: string }
export interface OffreListe { id: string; playerId: string; clubId: string; montant: number; jusqua: string; relance?: boolean }
export interface Affaires {
  liste: Record<string, Annonce>; offres: OffreListe[]; bonus: Record<string, BonusJoueur>;
  /** Échanges déjà refusés, pour ne pas les redemander chaque jour. */ essais: Record<string, string>;
  nextId: number; enchere?: Enchere; recrues: Recrue[]; bilan?: Bilan; /** L'œil du club, de 0 à 100 : les joueurs viennent plus volontiers là où les recrues réussissent. */ flair: number;
  confiance: Record<string, Confiance>; recales?: number;
}
export const assurerAffaires = (p: Partie): Affaires => (p.affaires ??= { liste: {}, offres: [], bonus: {}, essais: {}, nextId: 1, recrues: [], flair: 50, confiance: {} });
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const nom = (j: Player) => `${j.firstName} ${j.lastName}`;
const eur = (x: number) => `${Math.round(x).toLocaleString('fr-BE')} €`;
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const nette = (x: number) => { const k = x >= 100_000 ? 5_000 : x >= 10_000 ? 1_000 : x >= 1_000 ? 100 : 25; return Math.max(0, Math.round(x / k) * k); };
const alaTable = (p: Partie, id: string) => (p.squads[p.clubId] ?? []).includes(id) && !estEmprunte(p, id);

/** Ce que vaut un joueur entre deux clubs qui se parlent. */
export function valeurAffaire(p: Partie, id: string): number { return Math.round(valeurBrute(p, id) * coteHorizon(p, id)); }
function valeurBrute(p: Partie, id: string): number {
  const j = p.players[id]; if (!j) return 0;
  if (estPro(p)) return valeurJoueur(p, j);
  const e = playerAbility(j) - p.pyramid.clubs[p.clubId]!.strength, age = ageDe(j, p.date), k = Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));
  return Math.max(50, nette((350 + Math.max(-0.6, e) * 450) * k * (age <= 22 ? 1.4 : age <= 27 ? 1.1 : age <= 31 ? 0.8 : 0.35)));
}

/** Un joueur s'en va : on efface tout ce qui le rattache au club. */
export function quitterClub(p: Partie, id: string, club: string | null): void {
  const j = p.players[id]; if (!j) return;
  p.squads[p.clubId] = (p.squads[p.clubId] ?? []).filter((x) => x !== id);
  if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map((t) => (t === id ? '' : t));
  const m = assurerMercato(p), a = assurerAffaires(p); delete m.promesses[id]; m.departs = m.departs.filter((d) => d.playerId !== id);
  if (p.pro) { delete p.pro.contrats[id]; p.pro.offres = p.pro.offres.filter((o) => o.playerId !== id); }
  if (p.marche?.offre?.playerId === id) delete p.marche.offre;
  delete a.liste[id]; delete a.bonus[id]; delete a.confiance[id]; a.offres = a.offres.filter((o) => o.playerId !== id);
  j.left = p.date; j.clubId = club && p.squads[club] ? club : null; if (j.clubId) p.squads[club!]!.push(id);
}

/* ---------------------------------------------------------------- échanger deux joueurs */

/** L'argent qui équilibre l'échange : positif, c'est nous qui ajoutons ; négatif, c'est eux. */
export function soulteEchange(p: Partie, leur: string, notre: string): number {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === leur); if (!c?.origine) return 0;
  const veut = valeurAffaire(p, leur) * (1.15 - (lienAvec(p, c.origine) - 50) / 250) * (c.mecontent ? 0.8 : 1), donne = valeurAffaire(p, notre), x = veut - donne;
  return x >= 0 ? nette(x) : -nette(-x * 0.7);
}
/** Ceux des nôtres que l'autre club accepterait de prendre : pas nos meilleurs d'abord, pas des joueurs trop faibles pour lui. */
export function echangeables(p: Partie, leur: string): Player[] {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === leur); if (!c?.origine) return [];
  const f = p.pyramid.clubs[c.origine]!.strength, v = valeurAffaire(p, leur);
  return (p.squads[p.clubId] ?? []).filter((id) => alaTable(p, id)).map((id) => p.players[id]).filter((j): j is Player => !!j && playerAbility(j) >= f - 1.2 && j.injuryDays < 30)
    .sort((a, b) => Math.abs(valeurAffaire(p, a.id) - v) - Math.abs(valeurAffaire(p, b.id) - v)).slice(0, 6);
}
/** Ce que notre joueur pense de partir là-bas. */
export function envieDePartir(p: Partie, notre: string, c: Candidat): number {
  const j = p.players[notre]!; return Math.round(clamp(46 + (55 - j.morale) * 0.6 + (niveau(p) - c.niveauOrigine) * 16 + (0.45 - tempsDeJeu(p, notre)) * 45, 4, 95));
}
export const echangeRefuse = (p: Partie, leur: string, notre: string): string | null => p.affaires?.essais[`${leur}:${notre}`] ?? null;

export function proposerEchange(p: Partie, leur: string, notre: string): Resultat {
  const m = assurerMercato(p), a = assurerAffaires(p), c = m.candidats.find((x) => x.playerId === leur), j = p.players[notre], lui = p.players[leur], cle = `${leur}:${notre}`;
  if (!c?.origine || !lui || c.refus) return { ok: false, texte: 'Cet échange n’est plus possible.' };
  if (!fenetreOuverte(p)) return { ok: false, texte: 'Les échanges se font pendant la période des transferts.' };
  if (!j || !alaTable(p, notre)) return { ok: false, texte: 'Ce joueur n’est pas à échanger.' };
  if (a.essais[cle]) return { ok: false, texte: a.essais[cle]! };
  const s = soulteEchange(p, leur, notre), club = p.pyramid.clubs[c.origine]!, non = (texte: string): Resultat => { a.essais[cle] = texte; return { ok: false, texte }; };
  if (s > 0 && !peutPayer(p, s + 12.5)) return { ok: false, texte: `Il faut ${eur(s)} en caisse pour équilibrer l’échange.` };
  const r = Rng.fromSeed(`echange:${p.seed}:${cle}`);
  if (!r.chance(envieDePartir(p, notre, c) / 100)) { j.morale = clamp(j.morale - 8); return non(`${nom(j)} refuse de partir à ${club.short}. Il est vexé que vous y ayez pensé.`); }
  if (!r.chance(chancesAccord(p, leur, 'rotation') / 100)) return non(`${nom(lui)} ne veut pas venir. L’échange tombe à l’eau.`);
  const avant = [...p.squads[p.clubId]!]; p.squads[p.clubId] = avant.filter((x) => x !== notre); c.arrange = Math.max(0, s);
  const x = proposer(p, leur, 'rotation', true);
  if (!x.ok) { p.squads[p.clubId] = avant; delete c.arrange; return x; }
  quitterClub(p, notre, c.origine); if (s < 0) mouvement(p, 'transferts', -s);
  dire(p, `Échange avec ${club.name} : ${nom(j)} part, ${nom(lui)} arrive${s ? `, et ${eur(Math.abs(s))} ${s > 0 ? 'en plus de notre côté' : 'pour nous'}` : ''}.`);
  return { ok: true, texte: `Marché conclu : ${nom(lui)} arrive, ${nom(j)} fait le chemin inverse${s < 0 ? ` et ${club.short} ajoute ${eur(-s)}` : ''}.` };
}

/* ---------------------------------------------------------------- mettre en vente */

export const enVente = (p: Partie, id: string): Annonce | null => p.affaires?.liste[id] ?? null;
export function mettreEnVente(p: Partie, id: string, prix: number): Resultat {
  const j = p.players[id], a = assurerAffaires(p); if (!j || !alaTable(p, id)) return { ok: false, texte: 'Ce joueur n’est pas à vendre.' };
  const deja = a.liste[id]; a.liste[id] = { prix: Math.max(25, nette(prix)), depuis: deja?.depuis ?? p.date };
  if (deja) return { ok: true, texte: `Nouveau prix pour ${nom(j)} : ${eur(a.liste[id]!.prix)}.` };
  j.morale = clamp(j.morale - 7); dire(p, `${nom(j)} est mis en vente : ${eur(a.liste[id]!.prix)}.`);
  return { ok: true, texte: `${nom(j)} l’apprend dans le vestiaire. Il ne dit rien, mais il a compris.${fenetreOuverte(p) ? '' : ' Les offres viendront quand les transferts rouvriront.'}` };
}
export function retirerVente(p: Partie, id: string): Resultat {
  const a = assurerAffaires(p), j = p.players[id]; if (!a.liste[id]) return { ok: false, texte: 'Il n’est pas en vente.' };
  delete a.liste[id]; a.offres = a.offres.filter((o) => o.playerId !== id); if (j) j.morale = clamp(j.morale + 3);
  return { ok: true, texte: `${j ? nom(j) : 'Il'} reste. Il lui faudra un peu de temps pour l’oublier.` };
}
export const offresListe = (p: Partie): OffreListe[] => (p.affaires?.offres ?? []).filter((o) => o.jusqua >= p.date && alaTable(p, o.playerId));

export function repondreOffreListe(p: Partie, id: string, choix: 'accepter' | 'monter' | 'refuser'): Resultat {
  const a = assurerAffaires(p), o = offresListe(p).find((x) => x.id === id), j = o && p.players[o.playerId]; if (!o || !j) return { ok: false, texte: 'Cette offre n’existe plus.' };
  const club = p.pyramid.clubs[o.clubId]!, ote = () => { a.offres = a.offres.filter((x) => x.id !== id); };
  if (choix === 'refuser') { ote(); return { ok: true, texte: `Vous dites non à ${club.short}.` }; }
  if (choix === 'monter') {
    if (o.relance) return { ok: false, texte: `${club.short} n’ira pas plus haut.` };
    o.relance = true; const v = valeurAffaire(p, o.playerId);
    if (!Rng.fromSeed(`monter:${p.seed}:${id}`).chance(clamp(0.8 - (o.montant / Math.max(1, v) - 0.7) * 1.1, 0.1, 0.8))) { ote(); return { ok: false, texte: `${club.short} raccroche : « Trop cher pour nous. »` }; }
    o.montant = Math.max(o.montant + 25, nette(o.montant * 1.18)); return { ok: true, texte: `${club.short} monte à ${eur(o.montant)}. « Mais c’est notre dernier mot. »` };
  }
  if ((p.squads[p.clubId] ?? []).length <= EFFECTIF_MIN) return { ok: false, texte: `Il faut garder au moins ${EFFECTIF_MIN} joueurs.` };
  quitterClub(p, o.playerId, o.clubId); encaisserVente(p, o.montant); dire(p, `${nom(j)} est vendu à ${club.name} pour ${eur(o.montant)}.`);
  return { ok: true, texte: `${nom(j)} vide son casier et serre toutes les mains. ${eur(netVente(p, o.montant))} pour le club.` };
}

/* ---------------------------------------------------------------- garder un joueur prêté */

export const prixOption = (p: Partie, id: string): number => nette(valeurAffaire(p, id) * 1.1);
export function leverOption(p: Partie, id: string): Resultat {
  const mk = assurerMarche(p), x = mk.empruntes.find((y) => y.playerId === id), j = p.players[id]; if (!x?.option || !j) return { ok: false, texte: 'Il n’y a pas d’option d’achat.' };
  const md = p.date.slice(5); if (md < '03-01' || md > '06-30') return { ok: false, texte: 'L’option se lève entre mars et juin.' };
  if (!peutPayer(p, x.option)) return { ok: false, texte: `Il faut ${eur(x.option)} en caisse.` };
  if (j.morale < 38) return { ok: false, texte: `${nom(j)} ne se plaît pas ici. Il veut rentrer chez lui en juin.` };
  mouvement(p, 'transferts', -x.option); mk.empruntes = mk.empruntes.filter((y) => y !== x); if (estPro(p)) signerContrat(p, id); j.morale = clamp(j.morale + 8);
  dire(p, `Option levée : ${nom(j)} n’est plus en prêt, il est à nous.`); return { ok: true, texte: `${nom(j)} reste au club. Il a déjà sa place dans le vestiaire.` };
}
/** Prêtés qu'on peut encore garder. */
export const optionsOuvertes = (p: Partie): string[] => { const md = p.date.slice(5); return md < '03-01' || md > '06-30' ? [] : (p.marche?.empruntes ?? []).filter((x) => x.option && p.players[x.playerId]).map((x) => x.playerId); };

/* ---------------------------------------------------------------- les bonus */

export const MATCHS_BONUS = 15;
/** Ce que coûte chaque bonus pour ce joueur. */
export function montantBonus(p: Partie, id: string, k: CleBonus): number {
  const j = p.players[id], u = estPro(p) ? Math.max(100, (contratDe(p, id)?.salaire ?? 3_000) * 0.06) : Math.max(5, assurerVie(p).defraiement * 0.3), x = u * (k === 'but' ? (j?.position === 'ST' ? 1 : 1.3) : k === 'matchs' ? 9 : 16);
  return x < 100 ? Math.max(5, Math.round(x / 5) * 5) : nette(x);
}
/** Le gardien touche sa prime quand il n'encaisse rien. */
export const nomBonus = (p: Partie, id: string, k: CleBonus): string => (k === 'but' ? (p.players[id]?.position === 'GK' ? 'par match sans but encaissé' : 'par but') : k === 'matchs' ? `après ${MATCHS_BONUS} matchs` : 'si on monte');
export function accorderBonus(p: Partie, id: string, k: CleBonus): Resultat {
  const j = p.players[id], a = assurerAffaires(p); if (!j || !(p.squads[p.clubId] ?? []).includes(id)) return { ok: false, texte: 'Ce joueur n’est pas au club.' };
  const b = (a.bonus[id] ??= { joues: 0, verse: 0 }); if (b[k]) return { ok: false, texte: 'C’est déjà dans son contrat.' };
  b[k] = montantBonus(p, id, k); j.morale = clamp(j.morale + 3); return { ok: true, texte: `Promis à ${nom(j)} : ${eur(b[k]!)} ${nomBonus(p, id, k)}, jusqu’à la fin de la saison.` };
}
/** Pendant la discussion, on ajoute ou on retire un bonus : le joueur hésite moins. */
export function basculerBonus(c: Candidat, k: CleBonus): void { const b = c.bonus ?? []; c.bonus = b.includes(k) ? b.filter((x) => x !== k) : [...b, k]; if (!c.bonus.length) delete c.bonus; }
export function bonusApresMatch(p: Partie, m: MatchJoue): void {
  const a = p.affaires; if (!a) return;
  const nous = m.homeId === p.clubId ? 'home' : 'away', contre = nous === 'home' ? m.result.awayGoals : m.result.homeGoals; let total = 0; const qui: string[] = [];
  for (const l of m.result.players) {
    const b = a.bonus[l.playerId], j = p.players[l.playerId]; if (l.side !== nous || !b || !j || l.minutes <= 0) continue;
    b.joues++; let x = 0; if (b.but) x += j.position === 'GK' ? (contre === 0 && l.minutes >= 80 ? b.but : 0) : b.but * l.goals;
    if (b.matchs && b.joues === MATCHS_BONUS) x += b.matchs;
    if (x) { total += x; b.verse += x; j.morale = clamp(j.morale + 1); qui.push(`${j.lastName} ${eur(x)}`); }
  }
  if (total) { mouvement(p, 'défraiements', -total); dire(p, `Bonus du match : ${qui.join(', ')}.`); }
}
/** En fin de saison : la prime de montée tombe, et les promesses s'effacent. */
export function bonusFinSaison(p: Partie, montee: boolean): void {
  const a = p.affaires; if (!a) return; let total = 0;
  if (montee) for (const [id, b] of Object.entries(a.bonus)) if (b.montee && (p.squads[p.clubId] ?? []).includes(id)) total += b.montee;
  if (total) { mouvement(p, 'défraiements', -total); dire(p, `On monte, et les bonus promis tombent : ${eur(total)} pour les joueurs concernés.`); }
  a.bonus = {}; a.essais = {};
}

/* ---------------------------------------------------------------- chaque jour */

export function affairesJour(p: Partie): void {
  const a = p.affaires; if (!a) return;
  a.offres = a.offres.filter((o) => o.jusqua >= p.date && alaTable(p, o.playerId)); for (const id of Object.keys(a.liste)) if (!alaTable(p, id)) delete a.liste[id];
  if (p.date.slice(5) === '05-10') for (const id of optionsOuvertes(p)) dire(p, `Le prêt de ${nom(p.players[id]!)} finit en juin. Vous pouvez encore le garder en levant l’option.`);
  if (weekday(p.date) !== 1) return;
  for (const [id, l] of Object.entries(a.liste)) {
    const j = p.players[id]!, r = Rng.fromSeed(`vente:${p.seed}:${id}:${p.date}`); if (addDays(l.depuis, 14) <= p.date) j.morale = clamp(j.morale - 1.5);
    if (!fenetreOuverte(p) || a.offres.filter((o) => o.playerId === id).length >= 2) continue;
    const v = Math.max(25, valeurAffaire(p, id)), k = l.prix / v; if (!r.chance(clamp(0.62 - (k - 1) * 0.55, 0.03, 0.85))) continue;
    const f = playerAbility(j), clubs = clubsVoisins(p).filter((c) => Math.abs(p.pyramid.clubs[c]!.strength - f) < 2.2 && !a.offres.some((o) => o.clubId === c)); if (!clubs.length) continue;
    const c = r.pick(clubs), m = Math.max(25, nette(Math.min(l.prix, v * (0.68 + r.next() * 0.5))));
    a.offres.push({ id: `v${a.nextId++}`, playerId: id, clubId: c, montant: m, jusqua: addDays(p.date, 7) }); dire(p, `${p.pyramid.clubs[c]!.name} offre ${eur(m)} pour ${nom(j)}.`);
  }
}
