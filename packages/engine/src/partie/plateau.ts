/**
 * Quand le stade sert à autre chose, ou qu'on le regarde de trop près : la série tournée toute une saison, le concert
 * de juin, et le tapis synthétique dont il faudra changer les grains noirs. Laissé de côté, rien ne bouge avant 2031.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { acquerir, bouger, petit } from './acquis.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { enMilliers, enPro } from './grandclub.ts';
import { assurerStade } from './stade.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const VIDE: Resultat = { ok: false, texte: 'La caisse est vide. On garde l’idée pour plus tard.' };
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const jourCreux = (p: Partie) => { const n = prochainRendezVous(p); return !n || daysBetween(p.date, n.date) >= 1; };
const argent = (p: Partie, amateur: number, pro: number) => (enPro(p) ? enMilliers(p, pro) : petit(p, amateur));
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;

export type AccesSerie = 'tout' | 'couloir';
export type Rush = 'colere' | 'larmes' | 'rire' | 'lessive' | 'gamin' | 'doute';
export type Groupe = 'fanfare' | 'rockeurs' | 'vedette';
export type Tapis = 'liege' | 'sans';
export interface EtatPlateau {
  serie?: { annee: number; propose?: string; acces?: AccesSerie; prochain?: string; episodes: { date: string; rush: Rush; k: number; seul?: true }[]; fin?: { note: number; regards: number } }; vuSerie?: number;
  concert?: { annee: number; propose?: string; groupe?: Groupe; plancher?: boolean; soir?: string; bilan?: { recette: number; k: number } }; vuConcert?: number; concerts?: number;
  tapis?: { matiere: Tapis; date: string; soin: number }; tapisPrevenu?: number;
}
const etat = (p: Partie): EtatPlateau => (p.plateau ??= {});

/* ---------- La série ---------- */
export const EPISODES_SERIE = 5;
export const serieProposee = (p: Partie): boolean => { const s = p.plateau?.serie; return !!s?.propose && p.date <= s.propose && jourCreux(p); };
export const cachetSerie = (p: Partie, a: AccesSerie): number => Math.round(argent(p, 420, 90) * (a === 'tout' ? 1.6 : 1));
export function repondreSerie(p: Partie, a: AccesSerie | null): Resultat {
  if (!serieProposee(p)) return NON; const e = etat(p); if (!a) { delete e.serie; bouger(p, 'vestiaire', 1); return { ok: true, texte: 'Ils iront filmer ailleurs. Votre gardien range le peigne qu’il avait sorti.' }; }
  const n = cachetSerie(p, a); e.serie = { annee: Number(p.date.slice(0, 4)), acces: a, prochain: `${p.date.slice(0, 4)}-09-12`, episodes: [] }; mouvement(p, 'sponsors', n); if (a === 'tout') bouger(p, 'vestiaire', -2); dire(p, `Une équipe de télé suit le club toute la saison${a === 'tout' ? ', jusque dans le vestiaire' : ', mais pas dans le vestiaire'}.`);
  return { ok: true, texte: `${eur(n)}, cinq épisodes, et un micro sous votre col. Vous direz oui à chaque montage. Ou pas.` };
}
export interface Rushe { id: Rush; titre: string; phrase: string; /** Ce qui ne devait pas sortir. */ gaffe: string; effet: string }
const RUSHES: Record<Rush, { titre: string; phrase: string; gaffe: string; effet: string }> = {
  colere: { titre: 'La colère', phrase: 'Vous avez joué comme des chaises', gaffe: 'et le numéro 4, c’est une table', effet: 'Beaucoup de regards, un vestiaire qui boude' },
  larmes: { titre: 'Les larmes', phrase: 'Je n’avais jamais gagné ici', gaffe: 'même quand on trichait', effet: 'Les supporters s’attachent' },
  rire: { titre: 'Le fou rire', phrase: 'Il a mis son short à l’envers', gaffe: 'et il est entré dans la douche des arbitres', effet: 'Le vestiaire rit, les abonnés aussi' },
  lessive: { titre: 'La lessive', phrase: 'Vingt-deux chaussettes, et toujours une seule', gaffe: 'je sais très bien qui les vole', effet: 'Les bénévoles existent enfin' },
  gamin: { titre: 'Le petit', phrase: 'Plus tard, je serai ballon', gaffe: 'ou président, c’est pareil, ça roule', effet: 'Des enfants s’inscrivent' },
  doute: { titre: 'Votre aveu', phrase: 'Certains soirs, je me demande pourquoi', gaffe: 'surtout quand le trésorier parle', effet: 'On vous découvre' },
};
/** Les trois séquences du moment ; `null` si la salle de montage est vide. */
export function montageDuJour(p: Partie): Rushe[] | null {
  const s = p.plateau?.serie; if (!s?.acces || !s.prochain || s.episodes.length >= EPISODES_SERIE || p.date < s.prochain || p.date > addDays(s.prochain, 16) || !jourCreux(p)) return null;
  const pris = new Set(s.episodes.map((x) => x.rush)), m = p.matchs.at(-1), moi = m ? m.homeId === p.clubId : true, gagne = m ? (moi ? m.result.homeGoals > m.result.awayGoals : m.result.awayGoals > m.result.homeGoals) : false, l = (Object.keys(RUSHES) as Rush[]).filter((x) => !pris.has(x) && (s.acces === 'tout' || x !== 'colere') && (x !== 'larmes' || gagne || pris.size > 2)), q = Rng.fromSeed(`rushes:${p.seed}:${s.annee}:${s.episodes.length}`).shuffle(l).slice(0, 3);
  return q.map((id) => ({ id, ...RUSHES[id] }));
}
const EFFET: Record<Rush, (p: Partie, q: number) => void> = {
  colere: (p, q) => { bouger(p, 'abonnes', 14 * q); bouger(p, 'vestiaire', -3); }, larmes: (p, q) => { bouger(p, 'supporters', 3 * q); bouger(p, 'abonnes', 6 * q); }, rire: (p, q) => { bouger(p, 'vestiaire', 2 * q); bouger(p, 'abonnes', 8 * q); },
  lessive: (p, q) => { bouger(p, 'benevoles', 4 * q); bouger(p, 'abonnes', 4 * q); }, gamin: (p, q) => { bouger(p, 'enfants', q > .6 ? 2 : 1); bouger(p, 'abonnes', 4 * q); }, doute: (p, q) => { bouger(p, 'reputation', 3 * q); bouger(p, 'comite', -1); },
};
const sortir = (p: Partie, rush: Rush, k: number, seul?: true) => { const s = p.plateau!.serie!; s.episodes.push({ date: p.date, rush, k, ...(seul ? { seul } : {}) }); s.prochain = addDays(p.date, 46); };
/** `k` : justesse de la coupe, de 0 à 1 ; `gaffe` : coupé trop tard, tout le monde a entendu la suite. */
export function monterEpisode(p: Partie, id: Rush, k: number, gaffe: boolean): Resultat {
  const l = montageDuJour(p), x = l?.find((r) => r.id === id); if (!x) return NON; const q = clamp(k, 0, 1); sortir(p, id, gaffe ? Math.min(q, .35) : q); const n = p.plateau!.serie!.episodes.length; EFFET[id](p, gaffe ? .5 : .5 + q / 2);
  if (gaffe) { bouger(p, 'abonnes', 10); bouger(p, id === 'lessive' ? 'benevoles' : id === 'doute' ? 'comite' : 'vestiaire', -4); dire(p, `Épisode ${n} : « … ${x.gaffe} ». Tout le village connaît la phrase par cœur.`); return { ok: true, texte: `« … ${x.gaffe} ». C’est à l’antenne. On vous le dira à la boulangerie, chaque matin, jusqu’en avril.` }; }
  dire(p, `Épisode ${n} de la série : ${x.titre.toLowerCase()}. Le bar a fait silence.`); return { ok: true, texte: q >= .7 ? 'Coupé pile. Un silence, le générique, et le bar qui dit « rooh ». Même la monteuse a l’air contente.' : 'Un peu court, un peu sec. On dirait une publicité pour des chaussettes. Mais ça passe.' };
}

/* ---------- Le concert ---------- */
export const GROUPES: Record<Groupe, { nom: string; note: string }> = { fanfare: { nom: 'Les Cuivres du Samedi', note: 'Quarante musiciens, dont trois en rythme' }, rockeurs: { nom: 'Les Genoux Fragiles', note: 'Du rock, et une sieste avant' }, vedette: { nom: 'Lola Mistral', note: 'Celle de la radio. La vraie' } };
export const prixPlancher = (p: Partie): number => argent(p, 340, 55);
export const cachetGroupe = (p: Partie, g: Groupe): number => argent(p, { fanfare: 120, rockeurs: 420, vedette: 1500 }[g], { fanfare: 12, rockeurs: 60, vedette: 260 }[g]);
const billets = (p: Partie, g: Groupe): number => argent(p, { fanfare: 420, rockeurs: 1050, vedette: 3000 }[g], { fanfare: 40, rockeurs: 170, vedette: 560 }[g]);
export const concertPropose = (p: Partie): boolean => { const c = p.plateau?.concert; return !!c?.propose && p.date <= c.propose && jourCreux(p); };
export function organiserConcert(p: Partie, g: Groupe | null, plancher: boolean): Resultat {
  if (!concertPropose(p)) return NON; const e = etat(p); if (!g) { delete e.concert; return { ok: true, texte: 'Pas de concert. Le jardinier vous embrasse sur les deux joues. C’est nouveau.' }; }
  const prix = cachetGroupe(p, g) + (plancher ? prixPlancher(p) : 0); if (!peutPayer(p, prix)) return VIDE; mouvement(p, 'événements', -prix); const an = p.date.slice(0, 4); e.concert = { annee: Number(an), groupe: g, plancher, soir: `${an}-06-${String(14 + Rng.fromSeed(`concert:${p.seed}:${an}`).int(0, 9))}` }; dire(p, `${GROUPES[g].nom} joueront au stade en juin. Le jardinier a demandé où, exactement. Sur la pelouse.`);
  return { ok: true, texte: plancher ? 'Un plancher sur toute l’herbe, une scène devant le but. Le jardinier dormira. Un peu.' : 'Une scène devant le but, et des centaines de chaussures sur l’herbe. Le jardinier a pris sa semaine.' };
}
/** Le grand soir, et les cinq jours suivants pour ne pas le rater. */
export const soirDeConcert = (p: Partie): Groupe | null => { const c = p.plateau?.concert; return c?.soir && !c.bilan && p.date >= c.soir && p.date <= addDays(c.soir, 5) ? c.groupe! : null; };
/** `k` : part du concert au bon volume ; `trop` : part passée à réveiller les voisins, de 0 à 1. */
export function finirConcert(p: Partie, k: number, trop: number): Resultat {
  const g = soirDeConcert(p) ?? (p.plateau?.concert?.soir && !p.plateau.concert.bilan && p.date > p.plateau.concert.soir ? p.plateau.concert.groupe! : null); if (!g) return NON; const e = etat(p), c = e.concert!, q = clamp(k, 0, 1), b = clamp(trop, 0, 1), recette = Math.round(billets(p, g) * (.62 + .6 * q));
  mouvement(p, 'événements', recette); c.bilan = { recette, k: q }; e.concerts = (e.concerts ?? 0) + 1; bouger(p, 'terrain', c.plancher ? -5 : -34); bouger(p, 'supporters', q >= .6 ? 3 : 1); bouger(p, 'abonnes', g === 'vedette' ? 12 * q : 4 * q); if (g === 'fanfare') bouger(p, 'commune', 3); bouger(p, 'commune', b > .25 ? -6 : b < .08 ? 2 : -1);
  dire(p, `${GROUPES[g].nom} au stade : ${eur(recette)} de recette${c.plancher ? '' : ', et une pelouse à refaire'}${b > .25 ? '. Trois voisins ont écrit au bourgmestre, dont deux en majuscules' : ''}.`);
  return { ok: true, texte: `${b > .25 ? 'Les vitres de la rue tremblent encore. Le bourgmestre a appelé, mais vous n’avez rien entendu.' : q >= .6 ? 'Tout le stade a chanté. Le voisin du 12 aussi, à sa fenêtre, en pyjama.' : 'On entendait surtout le frigo de la buvette. Il était juste, remarquez.'} ${c.plancher ? 'Sous le plancher, l’herbe est à peine pâle.' : 'L’herbe, elle, a tout donné.'}` };
}

/* ---------- Le tapis ---------- */
export const FIN_GRAINS = '2031-10-17';
export const TAPIS: Record<Tapis, { nom: string; note: string }> = { liege: { nom: 'Du liège', note: 'Souple et frais, à brosser souvent' }, sans: { nom: 'Rien du tout', note: 'Des brins serrés, presque pas d’entretien' } };
/** Un synthétique garni de grains noirs, chez un club amateur (les pros jouent sur l'herbe). */
export const tapisARefaire = (p: Partie): boolean => !enPro(p) && !p.plateau?.tapis && assurerStade(p).installations.terrain.niveau >= 2;
/** La commune et la Région prennent leur part quand on s'entend bien. */
export const prixTapis = (p: Partie, t: Tapis): number => { const r = assurerVie(p).commune.relation, part = r >= 70 ? .16 : r >= 45 ? .24 : .4; return Math.round(({ liege: 88_000, sans: 124_000 }[t] * part) / 500) * 500; };
/** `soin` : part du terrain bien brossée, de 0 à 1. */
export function changerTapis(p: Partie, t: Tapis, soin: number): Resultat {
  if (!tapisARefaire(p)) return NON; const n = prixTapis(p, t); if (!peutPayer(p, n)) return VIDE; const q = clamp(soin, 0, 1), i = assurerStade(p).installations.terrain; mouvement(p, 'travaux', -n); etat(p).tapis = { matiere: t, date: p.date, soin: q }; i.etat = Math.max(i.etat, 72 + 28 * q); bouger(p, 'commune', 4); bouger(p, 'jeunes', effetGeste(p, 'tapis', 2)); if (t === 'sans') bouger(p, 'vestiaire', -2);
  dire(p, `Fini les petits grains noirs dans les chaussures : le terrain est garni ${t === 'liege' ? 'de liège' : 'de brins, et de rien d’autre'}.`); return { ok: true, texte: q >= .8 ? (t === 'liege' ? 'Le ballon roule comme sur un bouchon. C’en est un.' : 'Des brins bien droits, sans un grain. Le gardien enlève ses chaussures : elles sont vides. Il n’en revient pas.') : 'C’est fait, avec quelques bosses. Votre ailier s’en servira pour expliquer beaucoup de choses.' };
}

/* ---------- Jour après jour ---------- */
export function plateauJour(p: Partie): void {
  const e = p.plateau, md = p.date.slice(5), an = Number(p.date.slice(0, 4)), R = (n: string) => Rng.fromSeed(`${n}:${p.seed}:${p.clubId}:${p.date}`), s = e?.serie, c = e?.concert;
  if (s?.propose && p.date > s.propose) delete e!.serie;
  if (s?.acces && !s.fin) {
    // Personne en salle de montage : la monteuse choisit, sans y mettre le cœur.
    if (s.prochain && p.date > addDays(s.prochain, 16) && s.episodes.length < EPISODES_SERIE) { const r = R('monteuse').pick((Object.keys(RUSHES) as Rush[]).filter((x) => !s.episodes.some((y) => y.rush === x) && (s.acces === 'tout' || x !== 'colere'))); sortir(p, r, .4, true); bouger(p, 'abonnes', 4); }
    if (p.date >= `${s.annee + 1}-06-05`) { const note = s.episodes.length ? s.episodes.reduce((a, x) => a + x.k, 0) / s.episodes.length : 0, regards = Math.round(argent(p, 900, 400) * (.3 + note)); s.fin = { note, regards }; delete s.prochain; bouger(p, 'reputation', note >= .6 ? 4 : 1); if (note >= .5) acquerir(p, 'documentaire', 'La série tournée au club'); dire(p, note >= .6 ? 'Dernier épisode de la série. Des gens qui n’aiment pas le foot connaissent le nom de votre lingère.' : 'Dernier épisode de la série. Votre tante l’a regardé jusqu’au bout.'); }
  }
  if (c?.propose && p.date > c.propose) delete e!.concert;
  if (c?.soir && !c.bilan && p.date > addDays(c.soir, 5)) finirConcert(p, .5, .15);
  const t = e?.tapis; if (t && assurerStade(p).installations.terrain.niveau < 2) delete e!.tapis; else if (t && md.endsWith('-15') && !enPro(p)) { if (t.matiere === 'liege') { mouvement(p, 'matériel', -petit(p, 14)); bouger(p, 'jeunes', .3); } else bouger(p, 'commune', .3); }
  if (md === '07-10' && an >= 2027 && an <= 2031 && tapisARefaire(p) && e?.tapisPrevenu !== an) { etat(p).tapisPrevenu = an; dire(p, an === 2031 ? 'Dernier été pour le synthétique : après la mi-octobre, plus personne ne pourra jouer sur les grains noirs.' : `Les grains noirs du synthétique seront interdits en octobre 2031. ${2031 - an > 1 ? `Il reste ${2031 - an} étés` : 'Il reste un été'} pour les changer.`); }
  if (p.date >= FIN_GRAINS && tapisARefaire(p)) { const i = assurerStade(p).installations.terrain; i.niveau = 1; i.etat = Math.min(i.etat, 55); dire(p, 'Les grains noirs sont interdits : le tapis synthétique est parti en rouleaux. On a semé de l’herbe, et des panneaux « ne pas marcher ».'); }
  if (!e?.serie && md >= '07-04' && md <= '08-12' && (e?.vuSerie ?? 0) + 3 <= an && R('serie').chance(.02)) { const x = etat(p); x.vuSerie = an; x.serie = { annee: an, propose: addDays(p.date, 14), episodes: [] }; }
  if (e?.serie?.fin && an > e.serie.annee + 2) delete e.serie;
  if (md >= '04-22' && md <= '05-24' && (e?.vuConcert ?? 0) + 2 <= an && c?.annee !== an && niveau(p) <= 8 && R('concert').chance(.02)) { const x = etat(p); x.vuConcert = an; x.concert = { annee: an, propose: addDays(p.date, 12) }; }
}
