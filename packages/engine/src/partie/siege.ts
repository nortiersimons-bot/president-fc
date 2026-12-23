/**
 * Le siège à la fédération : une élection à gagner poignée de main après poignée de main, puis chaque année un règlement
 * à faire voter, qui change vraiment les comptes de tous. Et la relève : choisir quelqu'un, lui apprendre le club clé par
 * clé, puis lui passer l'écharpe et continuer avec lui.
 */
import { Rng } from '../rng.ts';
import { tvRightsEuros } from '../finance/economy.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { assurerCarriere, saisonsAuClub } from './carriere.ts';
import { assurerComite } from './comite.ts';
import { assurerEntourage, presidentDe } from './entourage.ts';
import { ageDe } from './mercato.ts';
import { lookDepart, type Look, type PassePresident } from './personnage.ts';
import { droitsTV, estPro } from './pro.ts';
import type { Partie } from './types.ts';
import { ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type RegleFede = 'jeunes' | 'recettes' | 'arbitrage' | 'tele';
export type AvisVoix = 'pour' | 'hesite' | 'contre';
export type EnvieVoix = 'ecoute' | 'amical' | 'futs' | 'tournoi';
export interface VoixFede { club: string; nom: string; avis: AvisVoix; veut: EnvieVoix; parle?: boolean }
export interface ScrutinFede { annee: number; quoi: 'siege' | RegleFede; voix: VoixFede[]; reste: number; resultat?: { pour: number; contre: number; gagne: boolean } }
export interface RegleVotee { id: RegleFede; de: number; a: number; gain: number }
export type CleClub = 'caisse' | 'vestiaire' | 'tribune' | 'mairie';
export type Heritier = 'famille' | 'comite' | 'capitaine' | 'ecole';
export type DonDepart = 'carnet' | 'lettre' | 'echarpe';
export interface CandidatReleve { id: Heritier; nom: string; femme: boolean; qui: string; passe: PassePresident; look: Look }
export interface Releve extends CandidatReleve { depuis: string; cles: Partial<Record<CleClub, string>>; saisies?: CleClub[] }
export interface AncienPresident { nom: string; titre: 'Président' | 'Présidente'; look: Look; date: string; saisons: number }
export interface EtatSiege { mandat?: { jusqua: number }; scrutin?: ScrutinFede; regles?: RegleVotee[]; releve?: Releve; anciens?: AncienPresident[] }
/** Une femme n'est pas « il ». */
export const auGenre = (femme: boolean, t: string): string => (femme ? t.replace(/\bIl\b/g, 'Elle').replace(/\bil\b/g, 'elle').replace(/\bavec lui\b/g, 'avec elle') : t);
const NON: Resultat = { ok: false, texte: 'Ce n’est plus possible.' };
const siege = (p: Partie): EtatSiege => (p.siege ??= {});
const lien = (p: Partie, club: string): number => p.entourage?.liens[`club:${club}`] ?? 50;
const pousser = (p: Partie, club: string, n: number): void => { const e = assurerEntourage(p); e.liens[`club:${club}`] = Math.max(0, Math.min(100, lien(p, club) + n)); };

/* ---------- La salle qui vote ---------- */
export const REGLES_FEDE: Record<RegleFede, { nom: string; effet: string }> = {
  jeunes: { nom: 'La prime aux jeunes', effet: 'Chaque joueur de 21 ans ou moins rapporte tous les mois' },
  recettes: { nom: 'La recette partagée', effet: 'Le visiteur touche une part : bon pour les petits, dur pour les gros' },
  arbitrage: { nom: 'L’arbitre à moitié prix', effet: 'La fédération paie la moitié à domicile' },
  tele: { nom: 'La télé à parts égales', effet: 'Le dernier y gagne, le premier y perd' },
};
export const ENVIES_FEDE: Record<EnvieVoix, { dit: string; oui: string }> = {
  ecoute: { dit: '« Moi, on ne m’écoute jamais. »', oui: 'L’écouter jusqu’au bout' }, amical: { dit: '« Un match amical chez nous, ça remplirait ma buvette. »', oui: 'Promettre le match' }, futs: { dit: '« Il me manque deux fûts pour ma fête. »', oui: 'Offrir les fûts' }, tournoi: { dit: '« Personne ne vient à mon tournoi de gamins. »', oui: 'Envoyer nos petits' },
};
export const PAROLES_FEDE = 4;
export const coutEnvie = (p: Partie, e: EnvieVoix): number => (e === 'amical' ? petit(p, 90) : e === 'futs' ? petit(p, 130) : e === 'tournoi' ? petit(p, 40) : 0);
export const auSiege = (p: Partie): boolean => !!p.siege?.mandat && p.pyramid.year <= p.siege.mandat.jusqua;
const entre = (p: Partie, a: string, z: string) => { const m = p.date.slice(5); return m >= a && m <= z; };
export function scrutinPossible(p: Partie): 'siege' | 'regle' | null {
  const s = p.siege, x = s?.scrutin; if (x && x.annee === p.pyramid.year && !x.resultat) return entre(p, '04-10', '06-10') ? (x.quoi === 'siege' ? 'siege' : 'regle') : null;
  if (!saisonsAuClub(p).length) return null; if (!auSiege(p)) return entre(p, '04-10', '05-05') && !(x?.annee === p.pyramid.year) ? 'siege' : null;
  return entre(p, '05-08', '06-10') && !(x?.annee === p.pyramid.year && x.quoi !== 'siege') ? 'regle' : null;
}
export const reglesEnVigueur = (p: Partie): RegleVotee[] => (p.siege?.regles ?? []).filter((r) => r.de <= p.pyramid.year && p.pyramid.year <= r.a);
export const reglesProposables = (p: Partie): RegleFede[] => (estPro(p) ? (['jeunes', 'recettes', 'tele'] as const) : (['jeunes', 'recettes', 'arbitrage'] as const)).filter((r) => !(p.siege?.regles ?? []).some((x) => x.id === r && x.a > p.pyramid.year));
/** Ce que chacun pense en entrant : son lien avec vous, et son propre intérêt. */
export function ouvrirScrutin(p: Partie, quoi: 'siege' | RegleFede): Resultat {
  const w = scrutinPossible(p), h = siege(p); if (!w || (w === 'siege') !== (quoi === 'siege')) return NON; if (h.scrutin?.annee === p.pyramid.year && !h.scrutin.resultat) return h.scrutin.quoi === quoi ? { ok: true, texte: '' } : NON; if (quoi !== 'siege' && !reglesProposables(p).includes(quoi)) return NON;
  const eux = p.pyramid.series[p.seriesId]!.clubIds.filter((id) => id !== p.clubId && !p.pyramid.clubs[id]!.reserveOf && !p.pyramid.clubs[id]!.u23), f = (id: string) => p.pyramid.clubs[id]!.strength, moy = eux.reduce((n, id) => n + f(id), 0) / Math.max(1, eux.length), rep = assurerCarriere(p).reputation, r = Rng.fromSeed(`scrutin:${p.seed}:${p.pyramid.year}:${quoi}`);
  const voix = r.shuffle([...eux]).slice(0, 11).map((club): VoixFede => { const gros = Math.max(-1, Math.min(1, (f(club) - moy) / 1.2)), interet = quoi === 'recettes' || quoi === 'tele' ? -gros * .8 : quoi === 'arbitrage' ? .25 : 0, x = (lien(p, club) - 50) / 28 + (quoi === 'siege' ? (rep - 35) / 90 : 0) + interet + r.normal(-.12, .55); return { club, nom: presidentDe(p, club), avis: x > .42 ? 'pour' : x < -.5 ? 'contre' : 'hesite', veut: r.pick(['ecoute', 'amical', 'futs', 'tournoi'] as const) }; });
  h.scrutin = { annee: p.pyramid.year, quoi, voix, reste: PAROLES_FEDE }; return { ok: true, texte: '' };
}
const enCours = (p: Partie): ScrutinFede | null => { const s = p.siege?.scrutin; return s && s.annee === p.pyramid.year && !s.resultat ? s : null; };
export const scrutinEnCours = enCours;
/** Une parole donnée se tient tout de suite : elle coûte, et l'autre s'en souvient. */
export function convaincreFede(p: Partie, club: string, oui: boolean): Resultat {
  const s = enCours(p), v = s?.voix.find((x) => x.club === club); if (!s || !v || v.parle || s.reste <= 0 || v.avis === 'pour') return NON; const c = coutEnvie(p, v.veut), qui = v.nom.split(' ')[0]!;
  if (oui && c && !peutPayer(p, c)) return { ok: false, texte: 'La caisse ne suit pas. Il a vu votre tête.' }; v.parle = true; s.reste--;
  const dit = (texte: string): Resultat => ({ ok: true, texte: `${qui} ${auGenre(estPrenomFeminin(v.nom), texte)}` });
  if (!oui) { pousser(p, club, -2); return dit('hausse les épaules. Il s’en doutait.'); }
  if (c) mouvement(p, v.veut === 'tournoi' ? 'jeunes' : 'événements', -c); if (v.veut === 'tournoi') bouger(p, 'jeunes', 1); pousser(p, club, v.veut === 'ecoute' ? 4 : 7);
  if (v.avis === 'contre') { v.avis = 'hesite'; return dit('n’est plus contre. Il n’est pas encore pour, mais il a rangé son carton rouge.'); } v.avis = 'pour'; return dit('vous serre la main un peu trop longtemps. C’est oui.');
}
export function voterFede(p: Partie): Resultat {
  const s = enCours(p); if (!s) return NON; const r = Rng.fromSeed(`mains:${p.seed}:${s.annee}:${s.quoi}`); for (const v of s.voix) if (v.avis === 'hesite') v.avis = r.chance(.45) ? 'pour' : 'contre';
  const pour = s.voix.filter((v) => v.avis === 'pour').length + 1, contre = s.voix.length + 1 - pour, gagne = pour > contre, h = siege(p); s.resultat = { pour, contre, gagne };
  if (s.quoi === 'siege') { if (gagne) { h.mandat = { jusqua: p.pyramid.year + 1 }; bouger(p, 'reputation', 4); bouger(p, 'comite', 3); } const texte = gagne ? `Élu à la fédération par ${pour} voix contre ${contre}. On vous a donné un badge, une chaise et un règlement de 212 pages.` : `Battu, ${pour} voix contre ${contre}. Le café était bon.`; p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte }; }
  if (gagne) { h.regles = [...(h.regles ?? []).slice(-6), { id: s.quoi, de: p.pyramid.year + 1, a: p.pyramid.year + 2, gain: 0 }]; bouger(p, 'reputation', 2); }
  const texte = gagne ? `${REGLES_FEDE[s.quoi].nom} : adoptée par ${pour} voix contre ${contre}, dès juillet et pour deux saisons.` : `${REGLES_FEDE[s.quoi].nom} : rejetée, ${pour} voix contre ${contre}. Quelqu’un a demandé si on pouvait parler des frites.`; p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte };
}
function appliquerRegles(p: Partie): void {
  const l = reglesEnVigueur(p); if (!l.length) return; const m = p.matchs.at(-1), hier = m && m.date === addDays(p.date, -1) ? m : null, sur = p.date.slice(8) === '01', payer = (r: RegleVotee, n: number, cat: 'subsides' | 'entrées' | 'arbitrage' | 'droits TV') => { const x = Math.round(n); if (!x) return; mouvement(p, cat, x); r.gain += x; };
  for (const r of l) {
    if (r.id === 'jeunes' && sur) payer(r, petit(p, 14) * Math.min(9, (p.squads[p.clubId] ?? []).filter((id) => p.players[id] && ageDe(p.players[id]!, p.date) <= 21).length), 'subsides');
    if (r.id === 'arbitrage' && hier?.homeId === p.clubId) payer(r, ECHELLE[niveau(p)]!.arbitre / 2, 'arbitrage');
    if (r.id === 'recettes' && hier) { const e = ECHELLE[niveau(p)]!, part = e.spect * e.entree * .15, f = (id: string) => p.pyramid.clubs[id]?.strength ?? 10; payer(r, hier.homeId === p.clubId ? -part : part * Math.max(.4, Math.min(2.6, Math.pow(f(hier.homeId) / f(p.clubId), 4))), 'entrées'); }
    if (r.id === 'tele' && sur && estPro(p)) payer(r, ((tvRightsEuros(niveau(p), 52, .5) - droitsTV(p)) / 12) * .35, 'droits TV');
  }
}

/* ---------- La relève ---------- */
export const CLES_CLUB: Record<CleClub, { nom: string; essai: string; appris: string }> = {
  caisse: { nom: 'La caisse', essai: 'Il se trompe d’une colonne', appris: 'Il compte plus vite que le trésorier' }, vestiaire: { nom: 'Le vestiaire', essai: 'Il s’assied à la place du capitaine', appris: 'On lui garde une place sur le banc' }, tribune: { nom: 'La tribune', essai: 'Il applaudit le but adverse', appris: 'La tribune connaît son prénom' }, mairie: { nom: 'La mairie', essai: 'Il confond l’échevin et le concierge', appris: 'Le bourgmestre a son numéro' },
};
export const LISTE_CLES = Object.keys(CLES_CLUB) as CleClub[];
export const DONS_DEPART: Record<DonDepart, { nom: string; effet: string }> = { carnet: { nom: 'Votre carnet d’adresses', effet: 'Les autres clubs restent aussi proches de vous' }, lettre: { nom: 'Une lettre au comité', effet: 'La confiance du comité, d’avance' }, echarpe: { nom: 'Votre vieille écharpe', effet: 'Les supporters l’adoptent' } };
const F = ['Élise', 'Camille', 'Sarah', 'Nora', 'Julie'], H = ['Maxime', 'Simon', 'Karim', 'Loïc', 'Antoine'], NOMS = ['Delvaux', 'Renard', 'Bertrand', 'Colson', 'Lambert', 'Piron'];
export const relevePossible = (p: Partie): boolean => !p.siege?.releve && saisonsAuClub(p).length >= 2 && !p.comite?.fin;
export function candidatsReleve(p: Partie): CandidatReleve[] {
  const n = p.siege?.anciens?.length ?? 0, r = Rng.fromSeed(`releve:${p.seed}:${p.clubId}:${n}`), famille = p.president.nom.trim().split(/\s+/).slice(1).join(' ') || r.pick(NOMS), un = (id: Heritier, nom: string, qui: string, passe: PassePresident): CandidatReleve => { const femme = estPrenomFeminin(nom); return { id, nom, femme, qui, passe, look: { ...lookDepart(`${p.seed}:releve:${id}:${n}`, femme), tenue: ({ famille: 'veste', comite: 'costume', capitaine: 'training', ecole: 'pull' } as const)[id] } }; };
  const moi = p.president.nom.trim().split(/\s+/)[0], a = r.pick([...F, ...H].filter((x) => x !== moi)), adm = assurerComite(p).administrateurs[0], b = r.pick(H.filter((x) => x !== a && x !== moi)), c = r.pick(F.filter((x) => x !== a && x !== moi));
  return [un('famille', `${a} ${famille}`, 'A grandi dans la buvette, ou presque', 'enfant'), ...(adm ? [un('comite', adm.nom, 'Du comité, calculette en poche', 'patron')] : []), un('capitaine', `${b} ${r.pick(NOMS)}`, 'A porté le brassard dix ans, genoux finis', 'joueur'), un('ecole', `${c} ${r.pick(NOMS)}`, 'Entraîne les petits le mercredi', 'enseignant')];
}
export function choisirReleve(p: Partie, id: Heritier): Resultat { const c = candidatsReleve(p).find((x) => x.id === id); if (!c || !relevePossible(p)) return NON; siege(p).releve = { ...c, depuis: p.date, cles: {} }; p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.nom} vous suit partout, avec un carnet. Le village a compris avant le comité.` }); return { ok: true, texte: `${c.nom.split(' ')[0]} a dit oui avant la fin de la phrase. Reste à tout lui apprendre.` }; }
export const JOURS_CLE = 30;
export const cleApprise = (p: Partie, k: CleClub): boolean => { const d = p.siege?.releve?.cles[k]; return !!d && daysBetween(d, p.date) >= JOURS_CLE; };
/** Chaque clé s'apprend pour elle-même, en un mois. L'apprenti fait une gaffe, puis il sait. */
export function confierCle(p: Partie, k: CleClub): Resultat {
  const r = p.siege?.releve; if (!r || r.cles[k]) return NON; r.cles[k] = p.date; if (k === 'caisse') mouvement(p, 'événements', -petit(p, 60)); else bouger(p, k === 'vestiaire' ? 'vestiaire' : k === 'tribune' ? 'supporters' : 'commune', -2);
  return { ok: true, texte: auGenre(r.femme, `${CLES_CLUB[k].essai}. Dans un mois, ça ira mieux.`) };
}
export const adieuxPossibles = (p: Partie): boolean => { const r = p.siege?.releve; return !!r && !p.comite?.fin && LISTE_CLES.some((k) => cleApprise(p, k)); };
/** Vous passez l'écharpe : le club continue, avec quelqu'un d'autre aux commandes, son passé et ses réflexes. */
export function passerEcharpe(p: Partie, don: DonDepart): Resultat {
  const h = siege(p), r = h.releve; if (!r || !adieuxPossibles(p)) return NON; const su = LISTE_CLES.filter((k) => cleApprise(p, k)), vieux = p.president;
  h.anciens = [...(h.anciens ?? []), { nom: vieux.nom, titre: vieux.titre, look: vieux.look ?? lookDepart(`${p.seed}:president`, vieux.titre === 'Présidente'), date: p.date, saisons: saisonsAuClub(p).length }]; p.president = { nom: r.nom, titre: r.femme ? 'Présidente' : 'Président', look: r.look, passe: r.passe };
  const e = assurerEntourage(p), garde = don === 'carnet' ? 1 : .3 + su.length * .12; for (const [id, n] of Object.entries(e.liens)) e.liens[id] = Math.round(50 + (n - 50) * garde); e.promesses = e.promesses.filter((x) => x.tenue !== undefined);
  bouger(p, 'comite', su.includes('caisse') ? 3 : -6); bouger(p, 'vestiaire', su.includes('vestiaire') ? 3 : -5); bouger(p, 'supporters', su.includes('tribune') ? 3 : -6); bouger(p, 'commune', su.includes('mairie') ? 3 : -8); if (don === 'lettre') bouger(p, 'comite', 9); if (don === 'echarpe') bouger(p, 'supporters', 9);
  const c = assurerCarriere(p); c.points += 1; delete h.releve; delete h.mandat; if (h.scrutin && !h.scrutin.resultat) delete h.scrutin; p.nouvelles.push({ date: p.date, type: 'saison', texte: `${vieux.nom} a passé l’écharpe à ${r.nom}. Tout le monde a dit qu’il pleuvait. Il ne pleuvait pas.` });
  return { ok: true, texte: `${r.nom.split(' ')[0]} a l’écharpe, et les clés. Vous voilà ${r.femme ? 'présidente' : 'président'} : c’est avec ${r.femme ? 'elle' : 'lui'} que vous continuez.` };
}

export function siegeJour(p: Partie): void {
  appliquerRegles(p); const md = p.date.slice(5), r = p.siege?.releve;
  if (md === '04-10' && scrutinPossible(p) === 'siege') p.nouvelles.push({ date: p.date, type: 'club', texte: 'Un siège se libère à la fédération. Les présidents de la série votent jusqu’au 5 mai.' });
  if (r) for (const k of LISTE_CLES) if (cleApprise(p, k) && !r.saisies?.includes(k)) { r.saisies = [...(r.saisies ?? []), k]; bouger(p, k === 'caisse' ? 'comite' : k === 'vestiaire' ? 'vestiaire' : k === 'tribune' ? 'supporters' : 'commune', 3); p.nouvelles.push({ date: p.date, type: 'club', texte: `${r.nom.split(' ')[0]}, ${CLES_CLUB[k].nom.toLowerCase()} : ${auGenre(r.femme, CLES_CLUB[k].appris).replace(/^Il |^Elle |^On |^La |^Le /, (x) => x.toLowerCase())}.` }); }
}
