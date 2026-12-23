/**
 * Le journal du lundi : l'équipe type de la journée et les buteurs de la série, la photo de une que le président choisit d'avance,
 * les anciens joueurs que l'on suit de loin, et l'ancien entraîneur assis sur le banc d'un rival. Ne pas le lire ne coûte rien.
 */
import type { MatchResult } from '../match/types.ts';
import { Rng } from '../rng.ts';
import type { Player, Position } from '../world/types.ts';
import { addDays, ageAt, daysBetween, weekday } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { prochainRendezVous } from './core.ts';
import { assurerEncadrement } from './encadrement.ts';
import { enPro } from './grandclub.ts';
import { estEmprunte } from './marche.ts';
import { assurerMemoire } from './memoire.ts';
import { assurerMercato } from './mercato.ts';
import { faireSuivre } from './recruteur.ts';
import { playerAbility } from '../world/positions.ts';
import type { Partie } from './types.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };

export type LigneType = 'gardien' | 'defense' | 'milieu' | 'attaque';
export interface Elu { id: string; nom: string; club: string; ligne: LigneType; note: number; buts: number }
export type SujetUne = 'buteur' | 'public' | 'benevoles' | 'jeunes';
export type AnnonceElu = 'affiche' | 'mot' | 'tournee';
export type EtatAncien = 'joue' | 'blesse' | 'libre' | 'fini';
export interface AncienSuivi { id: string; nom: string; poste: Position; naissance: string; force: number; club: string; niveau: number; depuis: string; matchs: number; buts: number; etat: EtatAncien; retour?: string; faits: { date: string; texte: string }[]; joueur?: Player }
export type GesteAncien = 'signer' | 'vestiaire' | 'envoi';
export type Plan = 'contre' | 'pressing' | 'arretes';
export interface EtatLundi {
  journee?: { annee: number; k: number; date: string; notes: Elu[] };
  buteurs: { annee: number; serie: string; l: Record<string, { nom: string; club: string; n: number }> };
  /** La une promise au correspondant, puis imprimée. */
  photo?: { pour: string; sujet: SujetUne };
  imprimee?: SujetUne;
  lus?: string;
  annonces?: Record<string, string>;
  noyau?: Record<string, [number, string]>;
  anciens: AncienSuivi[];
  visite?: { id: string; date: string };
  /** L'entraîneur de chez nous, tel qu'on l'a vu lundi, puis celui qui est parti en face. */
  coach?: { nom: string; competence: number; style: number };
  rival?: { nom: string; clubId: string; competence: number; style: number; depuis: string; lu?: { date: string; juste: boolean }; juste: number };
}
export const lundiDe = (p: Partie): EtatLundi => (p.lundi ??= { buteurs: { annee: p.pyramid.year, serie: p.seriesId, l: {} }, anciens: [] });

/* ---------- L'équipe type et les buteurs ---------- */
const LIGNE = (x: Position): LigneType => (x === 'GK' ? 'gardien' : x === 'CB' || x === 'FB' ? 'defense' : x === 'ST' || x === 'W' ? 'attaque' : 'milieu');
const PLACES_TYPE: Record<LigneType, number> = { gardien: 1, defense: 4, milieu: 3, attaque: 3 };
/** Après chaque match de la série : les meilleures notes de la journée, et le compte des buteurs. */
export function noterJournee(p: Partie, k: number, homeId: string, awayId: string, r: MatchResult): void {
  const x = lundiDe(p), an = p.pyramid.year; if (x.buteurs.annee !== an || x.buteurs.serie !== p.seriesId) x.buteurs = { annee: an, serie: p.seriesId, l: {} };
  if (!x.journee || x.journee.annee !== an || x.journee.k < k) x.journee = { annee: an, k, date: p.date, notes: [] };
  const j = x.journee, nom = (id: string) => { const q = p.players[id]; return q ? `${q.firstName} ${q.lastName}` : ''; };
  for (const l of r.players) {
    const club = l.side === 'home' ? homeId : awayId, n = nom(l.playerId); if (!n) continue;
    if (l.goals > 0) { const b = (x.buteurs.l[l.playerId] ??= { nom: n, club, n: 0 }); b.n += l.goals; b.club = club; }
    if (j.k === k && l.minutes >= 45) j.notes.push({ id: l.playerId, nom: n, club, ligne: LIGNE(l.position), note: Math.round((l.rating + l.goals * .25 + l.assists * .1) * 100) / 100, buts: l.goals });
  }
  j.notes.sort((a, b) => b.note - a.note || a.id.localeCompare(b.id)); const reste = { ...PLACES_TYPE }; j.notes = j.notes.filter((e) => reste[e.ligne]-- > 0);
}
export function equipeType(p: Partie): Elu[] { const j = p.lundi?.journee; if (!j || j.annee !== p.pyramid.year || daysBetween(j.date, p.date) > 13) return []; const o: LigneType[] = ['gardien', 'defense', 'milieu', 'attaque']; return [...j.notes].sort((a, b) => o.indexOf(a.ligne) - o.indexOf(b.ligne) || b.note - a.note); }
export function buteursSerie(p: Partie, n = 5): { id: string; nom: string; club: string; buts: number; nous: boolean }[] { const b = p.lundi?.buteurs; if (!b || b.annee !== p.pyramid.year || b.serie !== p.seriesId) return []; return Object.entries(b.l).map(([id, x]) => ({ id, nom: x.nom, club: p.pyramid.clubs[x.club]?.short ?? '?', buts: x.n, nous: x.club === p.clubId })).sort((u, v) => v.buts - u.buts || u.nom.localeCompare(v.nom)).slice(0, n); }
export const coutTourneeElu = (p: Partie): number => petit(p, 40);
export const ANNONCES: Record<AnnonceElu, { nom: string; effet: string }> = { affiche: { nom: 'Afficher la page au vestiaire', effet: 'Lui très fier, les autres un peu moins' }, mot: { nom: 'Lui glisser un mot', effet: 'Il jouera mieux dimanche, personne ne saura' }, tournee: { nom: 'Payer un verre à tout le monde', effet: 'Un peu de moral pour chacun' } };
const cleElu = (p: Partie, id: string) => `${p.lundi?.journee?.annee}:${p.lundi?.journee?.k}:${id}`;
export const annonceFaite = (p: Partie, id: string): AnnonceElu | null => (p.lundi?.annonces?.[cleElu(p, id)] as AnnonceElu | undefined) ?? null;
export function annoncerElu(p: Partie, id: string, a: AnnonceElu): Resultat {
  const e = equipeType(p).find((x) => x.id === id), j = p.players[id]; if (!e || !j || !(p.squads[p.clubId] ?? []).includes(id) || annonceFaite(p, id)) return NON;
  if (a === 'tournee') { const c = coutTourneeElu(p); if (!peutPayer(p, c)) return { ok: false, texte: 'La caisse ne paie même pas un verre.' }; mouvement(p, 'événements', -c); }
  const autres = (p.squads[p.clubId] ?? []).filter((x) => x !== id).map((x) => p.players[x]).filter((x): x is Player => !!x);
  j.morale = clamp(j.morale + (a === 'affiche' ? 12 : a === 'mot' ? 5 : 4)); if (a === 'mot') j.form = clamp(j.form + 1, -5, 5); if (a !== 'mot') for (const x of autres) x.morale = clamp(x.morale + (a === 'affiche' ? -.8 : 1.6));
  const l = lundiDe(p); l.annonces = { ...Object.fromEntries(Object.entries(l.annonces ?? {}).slice(-12)), [cleElu(p, id)]: a };
  return { ok: true, texte: a === 'affiche' ? `La page est punaisée au-dessus du casier de ${j.lastName}. Quelqu’un a déjà ajouté une moustache.` : a === 'mot' ? `${j.lastName} a rougi. Il est resté tirer au but jusqu’à la nuit.` : `Tout le vestiaire a trinqué à ${j.lastName}, qui a dû remercier debout sur un banc.` };
}
/** Un nom lu dans le journal : on envoie quelqu'un le voir jouer. */
export function reperer(p: Partie, id: string): Resultat {
  const e = [...equipeType(p)].find((x) => x.id === id), j = p.players[id]; if (!e || !j || e.club === p.clubId) return NON; if (p.pyramid.clubs[e.club]?.reserveOf) return { ok: false, texte: 'Une équipe réserve : son club ne le lâchera pas.' };
  const m = assurerMercato(p), deja = m.candidats.some((c) => c.playerId === id); if (!deja) m.candidats.push({ playerId: id, origine: e.club, niveauOrigine: niveau(p), distanceKm: Rng.fromSeed(`route:${p.clubId}:${e.club}`).int(8, enPro(p) ? 120 : 35), attente: Math.round(((p.vie?.defraiement ?? 20) * 1.1) / 5) * 5, flou: Rng.fromSeed(`flou:${p.seed}:${id}`).normal(0, 1.2), repere: p.date });
  const r = faireSuivre(p, id); if (!r.ok && !deja) m.candidats = m.candidats.filter((c) => c.playerId !== id); return r;
}

/* ---------- La photo de une ---------- */
export const lundiDeParution = (date: string): string => { let d = date; while (weekday(d) !== 1) d = addDays(d, -1); return d; };
export const lundiSuivant = (date: string): string => addDays(lundiDeParution(date), 7);
export const SUJETS_UNE: Record<SujetUne, { nom: string; effet: string; legende: string }> = {
  buteur: { nom: 'Le buteur', effet: 'Il jouera pour son cadre', legende: 'Il a demandé dix exemplaires' },
  public: { nom: 'Le public', effet: 'Les supporters se cherchent sur la photo', legende: 'Au troisième rang, on reconnaît le facteur' },
  benevoles: { nom: 'Les bénévoles', effet: 'On parle enfin d’eux', legende: 'La une est collée au-dessus de la friteuse' },
  jeunes: { nom: 'Les gamins', effet: 'Des parents appelleront', legende: 'Un seul regarde l’objectif' },
};
export const photoPromise = (p: Partie): SujetUne | null => (p.lundi?.photo && p.lundi.photo.pour > p.date ? p.lundi.photo.sujet : null);
export function promettrePhoto(p: Partie, sujet: SujetUne): Resultat { if (photoPromise(p)) return { ok: false, texte: 'Le photographe a déjà sa commande.' }; const l = lundiDe(p); if (l.photo && l.photo.pour === lundiDeParution(p.date)) l.imprimee = l.photo.sujet; else delete l.imprimee; l.photo = { pour: lundiSuivant(p.date), sujet }; return { ok: true, texte: `${SUJETS_UNE[sujet].nom} en une lundi prochain. Le photographe a promis d’enlever son pouce de l’objectif.` }; }
export const photoUne = (p: Partie): SujetUne | null => { const l = p.lundi, d = lundiDeParution(p.date); return l?.photo?.pour === d ? l.photo.sujet : l?.photo?.pour === addDays(d, 7) ? l.imprimee ?? null : null; };
function paraitre(p: Partie): void {
  const l = p.lundi; if (l?.photo?.pour !== p.date) return; const s = l.photo.sujet;
  if (s === 'buteur') { const eff = new Set(p.squads[p.clubId] ?? []), b = buteursSerie(p, 400).find((x) => eff.has(x.id)), j = b && p.players[b.id]; if (j) { j.morale = clamp(j.morale + 9); j.form = clamp(j.form + 1, -5, 5); } }
  else bouger(p, s === 'public' ? 'supporters' : s === 'benevoles' ? 'benevoles' : 'enfants', s === 'public' ? 4 : s === 'benevoles' ? 5 : 2);
}

/* ---------- Les anciens que l'on suit ---------- */
export const ANCIENS_MAX = 4;
const surveiller = (p: Partie): void => {
  const l = lundiDe(p), ids = p.squads[p.clubId] ?? [], la = new Set(ids), m = assurerMemoire(p);
  for (const [id, [force, naissance]] of Object.entries(l.noyau ?? {})) {
    if (la.has(id) || l.anciens.some((a) => a.id === id && a.etat !== 'fini') || estEmprunte(p, id)) continue; const a = m.joueurs[id], j = p.players[id]; if (!a || a.matchs < 8 || ageAt(naissance, p.date) >= 34) continue;
    const r = Rng.fromSeed(`ancien:${p.seed}:${id}`), dit = [...p.nouvelles].reverse().slice(0, 60).find((n) => n.texte.startsWith(`${a.nom} rejoint `))?.texte.match(/ rejoint (.+?) \(/)?.[1], ici = p.pyramid.clubs[p.clubId]!, haut = force > ici.strength + 1.2 ? 1 : 0, but = Math.max(1, Math.min(9, niveau(p) - haut)), choix = Object.values(p.pyramid.series).filter((s) => s.level === but).flatMap((s) => s.clubIds).filter((x) => x !== p.clubId && !p.pyramid.clubs[x]?.reserveOf).sort();
    const club = dit ?? (choix.length ? p.pyramid.clubs[r.pick(choix)]!.short : null); if (!club) continue;
    l.anciens.push({ id, nom: a.nom, poste: a.poste as Position, naissance, force, club, niveau: dit ? Math.max(1, niveau(p) - 1) : but, depuis: p.date, matchs: 0, buts: 0, etat: 'joue', faits: [{ date: p.date, texte: `Il a posé son sac à ${club}` }], ...(j ? { joueur: (JSON.parse(JSON.stringify(j)) as Player) } : {}) });
  }
  while (l.anciens.length > ANCIENS_MAX) { const i = l.anciens.findIndex((a) => a.etat === 'fini'); l.anciens.splice(i < 0 ? 0 : i, 1); }
  l.noyau = Object.fromEntries(ids.map((id) => [id, p.players[id]]).filter((x): x is [string, Player] => !!x[1]).map(([id, j]) => [id, [Math.round(playerAbility(j) * 10) / 10, j.birthDate]]));
};
const noter = (a: AncienSuivi, date: string, texte: string): void => { a.faits = [...a.faits, { date, texte }].slice(-4); };
function semaineAnciens(p: Partie): void {
  const l = p.lundi; if (!l?.anciens.length) return; const mois = +p.date.slice(5, 7), saison = mois >= 8 || mois <= 5;
  for (const a of l.anciens) {
    if (a.etat === 'fini' || a.depuis === p.date) continue; const r = Rng.fromSeed(`semaine-ancien:${p.seed}:${a.id}:${p.date}`);
    if (a.etat === 'blesse') { if (a.retour && p.date >= a.retour) { a.etat = 'joue'; delete a.retour; noter(a, p.date, 'Il a rejoué une demi-heure. Il boite pour le style'); } continue; }
    if (a.etat === 'libre') { if (a.retour && p.date > a.retour) { a.etat = 'fini'; noter(a, p.date, 'Il a rangé ses crampons'); } continue; }
    if (saison) {
      a.matchs++; const devant = a.poste === 'ST' ? .34 : a.poste === 'W' ? .22 : a.poste === 'GK' ? 0 : .08;
      if (r.chance(devant)) { const n = r.chance(.14) ? 2 : 1; a.buts += n; noter(a, p.date, n > 1 ? `Deux buts pour ${a.club}. Il a montré votre tribune du doigt, à la télé` : r.pick([`Un but pour ${a.club}, du genou, comme chez nous`, `Il a marqué. ${a.club} a gagné`, `Un but à la 88e. Son père a appelé le clubhouse`])); }
      else if (r.chance(.035)) { a.etat = 'blesse'; a.retour = addDays(p.date, r.int(6, 20) * 7); noter(a, p.date, 'Le genou. Il en a pour des mois'); }
      else if (a.matchs % 6 === 3) noter(a, p.date, r.pick(['Titulaire, et déjà puni pour un retard', `Le public de ${a.club} a inventé un chant. Il rime mal`, 'Il a pris un carton pour avoir applaudi l’arbitre']));
    }
    if (p.date.slice(5) >= '06-08' && p.date.slice(5) <= '06-14' && daysBetween(a.depuis, p.date) > 200) { const age = ageAt(a.naissance, p.date); if (a.joueur && r.chance(age >= 29 ? .6 : .35)) { a.etat = 'libre'; a.retour = addDays(p.date, 75); noter(a, p.date, `${a.club} ne le garde pas. Il demande si son casier est pris`); } }
  }
}
export const casierDemande = (p: Partie): AncienSuivi | null => p.lundi?.anciens.find((a) => a.etat === 'libre' && !!a.joueur && (!a.retour || p.date <= a.retour)) ?? null;
export type ReponseCasier = 'casier' | 'jeunes' | 'non';
export function repondreCasier(p: Partie, id: string, r: ReponseCasier): Resultat {
  const a = p.lundi?.anciens.find((x) => x.id === id && x.etat === 'libre'); if (!a?.joueur) return NON; delete a.retour;
  if (r === 'non') { a.etat = 'fini'; noter(a, p.date, 'Il a signé plus près de chez lui'); return { ok: true, texte: `${a.nom} a dit qu’il comprenait. Il a quand même demandé qui portait son numéro.` }; }
  if (r === 'jeunes') { a.etat = 'fini'; noter(a, p.date, 'Il entraîne les gamins, chez nous'); bouger(p, 'jeunes', 4); bouger(p, 'enfants', 3); return { ok: true, texte: `${a.nom} prend les gamins le mercredi. Ils l’appellent monsieur, il déteste ça.` }; }
  const j = a.joueur; j.clubId = null; j.contract = null; j.injuryDays = 0; j.fatigue = 0; j.morale = 82; delete j.left; delete j.loan; p.players[j.id] = j; delete a.joueur; a.etat = 'fini'; noter(a, p.date, 'Il revient discuter chez nous');
  const m = assurerMercato(p); if (!m.candidats.some((c) => c.playerId === j.id)) m.candidats.push({ playerId: j.id, origine: null, niveauOrigine: a.niveau, distanceKm: 5, attente: Math.round(((p.vie?.defraiement ?? 20) * .7) / 5) * 5, flou: 0, essai: playerAbility(j), repere: p.date });
  bouger(p, 'supporters', 2); return { ok: true, texte: `${a.nom} vous attend sur la liste du mercato. Il demande moins que les autres : il connaît la caisse.` };
}
/** Les jours où l'on reçoit, un ancien vient parfois s'accouder à la main courante. */
export const ancienPresent = (p: Partie): AncienSuivi | null => { const v = p.lundi?.visite; return v?.date === p.date ? p.lundi!.anciens.find((a) => a.id === v.id) ?? null : null; };
export const GESTES_ANCIEN: Record<GesteAncien, { nom: string; effet: string }> = { signer: { nom: 'Signer des ballons aux gamins', effet: 'Des inscriptions chez les jeunes' }, vestiaire: { nom: 'Passer au vestiaire', effet: 'Le moral de l’équipe, juste avant le match' }, envoi: { nom: 'Donner le coup d’envoi', effet: 'Les supporters debout' } };
export function recevoirAncien(p: Partie, g: GesteAncien): Resultat {
  const a = ancienPresent(p); if (!a) return NON; delete p.lundi!.visite; bouger(p, g === 'signer' ? 'enfants' : g === 'vestiaire' ? 'vestiaire' : 'supporters', g === 'signer' ? 2 : 4); noter(a, p.date, g === 'signer' ? 'Venu signer des ballons chez nous' : g === 'vestiaire' ? 'Venu parler à l’équipe, chez nous' : 'Il a donné le coup d’envoi chez nous');
  return { ok: true, texte: g === 'signer' ? 'Trente ballons, un plâtre et un chien. Tout est signé.' : g === 'vestiaire' ? 'Il n’a dit que trois phrases. On ne vous les répétera pas, mais ils sont sortis en courant.' : 'Il a tapé trop fort. Le ballon est chez le voisin, le public est debout.' };
}

/* ---------- L'ancien entraîneur en face ---------- */
export const PLANS: Record<Plan, { nom: string; dessin: string; parade: string }> = { contre: { nom: 'Le contre', dessin: 'Ils attendront derrière, puis une longue flèche', parade: 'Garder deux hommes derrière' }, pressing: { nom: 'Le pressing', dessin: 'Ils viendront vous chercher haut', parade: 'Jouer long, par-dessus' }, arretes: { nom: 'Les coups de pied arrêtés', dessin: 'Tout se passera au corner', parade: 'Ne pas faire de fautes, marquer le premier poteau' } };
export function ancienCoachEnFace(p: Partie): { nom: string; clubId: string; plan: Plan } | null {
  const r = p.lundi?.rival, n = prochainRendezVous(p); if (!r || !n || n.coupe || n.date !== p.date || r.lu?.date === p.date) return null; const adv = n.homeId === p.clubId ? n.awayId : n.homeId; if (adv !== r.clubId) return null;
  return { nom: r.nom, clubId: adv, plan: (['contre', 'pressing', 'arretes'] as const)[Rng.fromSeed(`plan:${p.seed}:${p.date}`).int(0, 2)]! };
}
export function lireCoach(p: Partie, plan: Plan): Resultat & { juste?: boolean; vrai?: Plan } {
  const c = ancienCoachEnFace(p); if (!c) return NON; const r = p.lundi!.rival!, juste = plan === c.plan; r.lu = { date: p.date, juste }; if (juste) r.juste++;
  for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (!j) continue; j.morale = clamp(j.morale + (juste ? 5 : -2)); if (juste) j.form = clamp(j.form + .5, -5, 5); }
  return { ok: true, juste, vrai: c.plan, texte: juste ? `C’était ça. ${PLANS[plan].parade} : l’équipe entre en sachant tout.` : `Raté : c’était ${PLANS[c.plan].nom.toLowerCase()}. L’équipe l’a compris après dix minutes, un peu tard.` };
}
function surveillerBanc(p: Partie): void {
  const l = lundiDe(p), t = assurerEncadrement(p).membres.find((m) => m.poste === 'entraineur'), a = l.coach; if (l.rival && (!p.pyramid.series[p.seriesId]!.clubIds.includes(l.rival.clubId) || daysBetween(l.rival.depuis, p.date) > 700)) delete l.rival;
  if (a && !l.rival && a.nom !== t?.nom && !p.players[a.nom]) {
    const r = Rng.fromSeed(`banc-rival:${p.seed}:${p.date}`), restants = [...new Set((p.pyramid.rounds[p.seriesId] ?? []).flatMap((x) => x.matches).filter((m) => m[2] < 0 && (m[0] === p.clubId || m[1] === p.clubId)).map((m) => (m[0] === p.clubId ? m[1] : m[0])))].filter((id) => !p.pyramid.clubs[id]?.reserveOf).sort();
    if (restants.length && r.chance(.6)) { const id = r.pick(restants); l.rival = { nom: a.nom, clubId: id, competence: a.competence, style: a.style, depuis: p.date, juste: 0 }; p.nouvelles.push({ date: p.date, type: 'club', texte: `${a.nom}, votre ancien entraîneur, s’assied sur le banc de ${p.pyramid.clubs[id]!.short}.` }); }
  }
  if (t && !t.joueur) l.coach = { nom: t.nom, competence: t.competence, style: t.style }; else delete l.coach;
}

/* ---------- Au fil des semaines ---------- */
export const journalNonLu = (p: Partie): boolean => weekday(p.date) <= 3 && weekday(p.date) >= 1 && !!equipeType(p).length && (p.lundi?.lus ?? '') < lundiDeParution(p.date);
export const lireJournal = (p: Partie): void => { lundiDe(p).lus = lundiDeParution(p.date); };
export function lundiJour(p: Partie): void {
  if (weekday(p.date) === 1) { surveiller(p); surveillerBanc(p); semaineAnciens(p); paraitre(p); }
  const l = p.lundi; if (!l) return; if (l.visite && l.visite.date < p.date) delete l.visite;
  const n = l.anciens.some((a) => a.etat === 'joue' || a.etat === 'blesse') && !l.visite ? prochainRendezVous(p) : null;
  if (n && n.date === p.date && n.homeId === p.clubId) { const r = Rng.fromSeed(`visite-ancien:${p.seed}:${p.date}`), ici = l.anciens.filter((a) => (a.etat === 'joue' || a.etat === 'blesse') && daysBetween(a.depuis, p.date) > 40); if (ici.length && r.chance(.16)) l.visite = { id: r.pick(ici).id, date: p.date }; }
}
