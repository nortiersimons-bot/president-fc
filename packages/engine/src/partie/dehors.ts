/**
 * Ce qui se passe autour de la pelouse quand on n'y joue pas : les sangliers d'une nuit d'hiver, la nuit sous tente
 * des petits, la boîte à idées près du bar. Laissé de côté, rien ne bouge.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { enPro } from './grandclub.ts';
import { assurerJeunes, totalEnfants } from './jeunes.ts';
import type { Partie } from './types.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const VIDE: Resultat = { ok: false, texte: 'La caisse est vide. On garde l’idée pour plus tard.' };
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const jourCreux = (p: Partie) => { const n = prochainRendezVous(p); return !n || daysBetween(p.date, n.date) >= 1; };

export type IdIdee = 'plaids' | 'musique' | 'langer' | 'tri' | 'banc' | 'moutarde' | 'horloge' | 'ardoise' | 'micro' | 'tournee' | 'president';
export interface EtatDehors {
  sangliers?: { date: string; expire: string; /** Ils reviennent : la première visite avait mal fini. */ encore?: boolean }; vuSangliers?: string;
  /** Ils n'ont pas eu peur, ou les trous n'ont été que rebouchés. */ retour?: string; cloture?: string; gardes?: number;
  tentes?: { annee: number; date: string; nuits: number; activite: ActiviteTentes; calme: number; /** Des copains à la rentrée. */ copains?: true };
  boite?: { posee: string; ouverte?: string; faites: { id: IdIdee; date: string }[]; ecartees: IdIdee[]; refusee?: true }; boiteNon?: string;
}
const etat = (p: Partie): EtatDehors => (p.dehors ??= {});

/* ---------- Les sangliers ---------- */
/** Un club au bord des bois : c'est toujours le même qui reçoit de la visite. */
export const presDuBois = (p: Partie): boolean => !enPro(p) && niveau(p) >= 3 && Rng.fromSeed(`bois:${p.seed}:${p.clubId}`).chance(.6);
export const degatsSangliers = (p: Partie): { encore: boolean } | null => { const x = p.dehors?.sangliers; return x && p.date <= x.expire && jourCreux(p) ? { encore: !!x.encore } : null; };
export const prixCloture = (p: Partie): number => petit(p, 420);
export type ReponseSangliers = 'cloture' | 'boucher';
export function repondreSangliers(p: Partie, x: ReponseSangliers): Resultat {
  if (!degatsSangliers(p)) return NON; const e = etat(p);
  if (x === 'cloture') { if (!peutPayer(p, prixCloture(p))) return VIDE; mouvement(p, 'matériel', -prixCloture(p)); e.cloture = p.date; delete e.sangliers; delete e.retour; bouger(p, 'benevoles', 1); dire(p, 'Trois fils électriques entourent le terrain la nuit. Un arrière gauche les a déjà testés.'); return { ok: true, texte: 'Trois fils, une batterie, et un petit tac-tac dans le noir. Votre délégué vérifie avec le doigt. Ça marche.' }; }
  delete e.sangliers; bouger(p, 'benevoles', -1); const r = Rng.fromSeed(`trous:${p.seed}:${p.date}`); if (r.chance(.65)) e.retour = addDays(p.date, r.int(7, 18)); return { ok: true, texte: 'Trois brouettes de terre et beaucoup de coups de talon. On dirait un visage après la varicelle.' };
}
/** Une nuit à les attendre avec la lampe. `k` : part des sangliers qui ont filé avant d'avoir creusé, de 0 à 1. */
export function garderNuit(p: Partie, k: number): Resultat {
  if (!degatsSangliers(p)) return NON; const e = etat(p), q = clamp(k, 0, 1); delete e.sangliers; e.gardes = (e.gardes ?? 0) + 1; bouger(p, 'terrain', -Math.round(9 * (1 - q)));
  if (q >= .75) { delete e.retour; bouger(p, 'supporters', effetGeste(p, 'sangliers', 3)); bouger(p, 'benevoles', 2); dire(p, 'Le président a passé la nuit au bord du terrain, avec une lampe et un thermos. Les sangliers ont changé de club.'); return { ok: true, texte: 'Le dernier file entre les arbres, vexé. On raconte déjà l’histoire à la buvette, et les bêtes grossissent.' }; }
  e.retour = addDays(p.date, 6 + Math.round(8 * q)); return { ok: true, texte: q > .3 ? 'Il en restait. Au matin, le point de corner a disparu. Ils reviendront.' : 'Vous vous êtes assoupi. Ils ont creusé autour de votre chaise, par politesse.' };
}

/* ---------- La nuit sous tente ---------- */
export type ActiviteTentes = 'histoire' | 'lampes' | 'etoiles';
export const ACTIVITES_TENTES: Record<ActiviteTentes, { nom: string; note: string }> = { histoire: { nom: 'L’histoire qui fait peur', note: 'Ils voudront revenir' }, lampes: { nom: 'Le match aux lampes', note: 'Ils voudront jouer' }, etoiles: { nom: 'Compter les étoiles', note: 'Les parents dormiront aussi' } };
export const prixTentes = (p: Partie): number => petit(p, 70);
/** Un vendredi ou un samedi d'été, une fois par an, si l'école des jeunes vit. */
export const tentesPossibles = (p: Partie): boolean => { const md = p.date.slice(5); return (md >= '06-12' && md <= '08-28') && [5, 6].includes(weekday(p.date)) && p.dehors?.tentes?.annee !== Number(p.date.slice(0, 4)) && jourCreux(p) && totalEnfants(assurerJeunes(p)) >= 12; };
/** `calme` : part des tentes endormies avant minuit, de 0 à 1. */
export function passerNuit(p: Partie, activite: ActiviteTentes, calme: number): Resultat {
  if (!tentesPossibles(p)) return NON; if (!peutPayer(p, prixTentes(p))) return VIDE; const e = etat(p), k = clamp(calme, 0, 1); mouvement(p, 'jeunes', -prixTentes(p));
  e.tentes = { annee: Number(p.date.slice(0, 4)), date: p.date, nuits: (e.tentes?.nuits ?? 0) + 1, activite, calme: k, copains: true }; bouger(p, 'enfants', activite === 'histoire' ? 2 : 1); if (activite === 'lampes') bouger(p, 'jeunes', 1.5); if (activite === 'etoiles') bouger(p, 'commune', 2); bouger(p, 'benevoles', k >= .7 ? 3 : -2); bouger(p, 'supporters', 1);
  dire(p, `Nuit sous tente sur la pelouse : ${k >= .7 ? 'tout le monde a dormi, même le gardien' : 'personne n’a dormi, surtout pas les parents'}.`);
  return { ok: true, texte: k >= .7 ? 'Plus un bruit. Un ronflement, tout au plus, dans la tente des adultes. Au petit déjeuner, ils demandent déjà la date de l’an prochain.' : 'À trois heures, quelqu’un a proposé un match. À cinq heures, il y avait prolongation. Les parents boivent leur café debout.' };
}

/* ---------- La boîte à idées ---------- */
export interface Idee { mot: string; signe: string; nom: string; prix: number; effet: string; fait: string }
export const IDEES: Record<IdIdee, Idee> = {
  plaids: { mot: 'En janvier, on ne sent plus nos genoux', signe: 'La rangée du haut', nom: 'Des couvertures à prêter', prix: 110, effet: 'La tribune tient mieux tout l’hiver', fait: 'Trente couvertures aux couleurs du club. Vingt-neuf reviendront.' },
  musique: { mot: 'La musique d’entrée fait dormir mon chien', signe: 'Un maître', nom: 'Une autre musique', prix: 0, effet: 'Les supporters arrivent plus tôt', fait: 'Vote à main levée. Une valse a failli gagner.' },
  langer: { mot: 'J’ai changé le petit sur le babyfoot', signe: 'Un papa', nom: 'Une table à langer', prix: 90, effet: 'Des familles s’inscrivent', fait: 'Elle est posée dans le couloir. Le babyfoot est désinfecté.' },
  tri: { mot: 'Mon jardin n’est pas une poubelle', signe: 'Le numéro 14', nom: 'De vraies poubelles', prix: 80, effet: 'La commune et les voisins respirent', fait: 'Trois couleurs, trois trous. On vise comme des attaquants.' },
  banc: { mot: 'Il y a du soleil derrière le but, et rien pour s’asseoir', signe: 'Deux dames', nom: 'Un banc au soleil', prix: 130, effet: 'On vient, même quand on perd', fait: 'Deux dames y sont assises. Elles n’ont plus bougé.' },
  moutarde: { mot: 'Votre moutarde ne pique pas', signe: 'Celui qui pleure exprès', nom: 'De la vraie moutarde', prix: 20, effet: 'La cuisine vend un peu plus chaque mois', fait: 'Trois personnes ont pleuré. Elles en ont repris.' },
  horloge: { mot: 'L’horloge dit toujours 16 h 10', signe: 'Un homme pressé', nom: 'Une horloge à l’heure', prix: 70, effet: 'Le comité y voit un signe', fait: 'Elle avance d’une minute. C’est voulu, dit le comité.' },
  ardoise: { mot: 'Écrivez le nom des buteurs quelque part', signe: 'La maman du numéro 9', nom: 'L’ardoise des buteurs', prix: 20, effet: 'Le vestiaire passe devant tous les jours', fait: 'La craie est là. Deux joueurs ont demandé si une passe comptait.' },
  micro: { mot: 'Au micro on entend « grrr but de grrr »', signe: 'La tribune, au complet', nom: 'Un micro qui marche', prix: 140, effet: 'Les supporters et les sponsors s’entendent', fait: 'Le speaker a une très belle voix. Personne ne le savait.' },
  tournee: { mot: 'Le président n’a jamais payé sa tournée', signe: 'Anonyme (table 3)', nom: 'Payer sa tournée', prix: 60, effet: 'Bénévoles et supporters, tout de suite', fait: 'La table 3 a applaudi. Vous connaissez leurs noms, maintenant.' },
  president: { mot: 'Changez de président', signe: 'Quelqu’un qui a votre écriture', nom: 'Le lire à voix haute', prix: 0, effet: 'On verra bien', fait: 'Silence. Puis toute la buvette rit, et vous aussi, une seconde après.' },
};
export const prixIdee = (p: Partie, id: IdIdee): number => (IDEES[id].prix ? petit(p, IDEES[id].prix) : 0);
export const prixBoite = (p: Partie): number => petit(p, 20);
export const boiteProposee = (p: Partie): boolean => !p.dehors?.boite && p.matchs.length >= 6 && jourCreux(p) && (!p.dehors?.boiteNon || daysBetween(p.dehors.boiteNon, p.date) > 300);
export function poserBoite(p: Partie, oui: boolean): Resultat {
  if (!boiteProposee(p)) return NON; if (!oui) { etat(p).boiteNon = p.date; return { ok: true, texte: 'Ils continueront de le dire au bar. Plus fort.' }; } if (!peutPayer(p, prixBoite(p))) return VIDE; mouvement(p, 'supporters', -prixBoite(p)); etat(p).boite = { posee: p.date, faites: [], ecartees: [] }; bouger(p, 'supporters', 1);
  return { ok: true, texte: 'Une boîte à chaussures, une fente, un cadenas sans clé. Trois papiers y sont déjà.' };
}
/** Les trois papiers du moment ; rien si la boîte a été vidée il y a moins de quatre semaines. */
export function papiersBoite(p: Partie): IdIdee[] {
  const b = p.dehors?.boite; if (!b || !jourCreux(p) || (b.ouverte && daysBetween(b.ouverte, p.date) < 28)) return []; const pris = new Set<IdIdee>([...b.faites.map((x) => x.id), ...b.ecartees]), l = (Object.keys(IDEES) as IdIdee[]).filter((x) => !pris.has(x)); return Rng.fromSeed(`boite:${p.seed}:${b.ouverte ?? b.posee}`).shuffle(l).slice(0, 3);
}
/** On n'en retient qu'une. `null` : on referme la boîte sans rien promettre. */
export function choisirIdee(p: Partie, id: IdIdee | null): Resultat {
  const l = papiersBoite(p), b = p.dehors?.boite; if (!b || !l.length || (id && !l.includes(id))) return NON;
  if (!id) { b.ouverte = p.date; b.ecartees.push(l[0]!); bouger(p, 'supporters', -2); return { ok: true, texte: 'Les papiers retournent dans la boîte. Quelqu’un, au bar, a tout vu.' }; }
  if (!peutPayer(p, prixIdee(p, id))) return VIDE; if (prixIdee(p, id)) mouvement(p, 'supporters', -prixIdee(p, id)); b.ouverte = p.date; b.faites.push({ id, date: p.date }); bouger(p, 'supporters', effetGeste(p, `idee:${id}`, 2)); if (id === 'tournee') { bouger(p, 'benevoles', 4); bouger(p, 'supporters', 2); } if (id === 'president') { bouger(p, 'supporters', 3); bouger(p, 'comite', 1); }
  return { ok: true, texte: IDEES[id].fait };
}
/** Ce que chaque idée retenue rapporte, le 20 du mois. */
function ideesDuMois(p: Partie): void {
  const b = p.dehors?.boite; if (!b) return; const mois = Number(p.date.slice(5, 7)), hiver = mois >= 11 || mois <= 3, r = Rng.fromSeed(`idees:${p.seed}:${p.date}`);
  for (const { id } of b.faites) {
    if (id === 'plaids' && hiver) bouger(p, 'supporters', 1); if (id === 'musique') bouger(p, 'supporters', .4); if (id === 'langer' && r.chance(.3)) bouger(p, 'enfants', 1); if (id === 'tri') bouger(p, 'commune', .5); if (id === 'banc') bouger(p, 'supporters', .5); if (id === 'moutarde' && (mois >= 8 || mois <= 5)) mouvement(p, 'buvette', petit(p, 18)); if (id === 'horloge') bouger(p, 'comite', .4); if (id === 'ardoise') bouger(p, 'vestiaire', .4); if (id === 'micro') { bouger(p, 'supporters', .4); bouger(p, 'abonnes', 1); }
  }
}

/* ---------- Jour après jour ---------- */
export function dehorsJour(p: Partie): void {
  const e = p.dehors, md = p.date.slice(5), hiver = md >= '10-20' || md <= '03-20';
  if (e?.sangliers && p.date > e.sangliers.expire) { delete e.sangliers; if (!e.retour) dire(p, 'Les trous des sangliers ont été rebouchés par deux bénévoles et un chien.'); }
  if (e?.retour && p.date >= e.retour) { delete e.retour; if (hiver && !e.cloture) { bouger(p, 'terrain', -10); e.vuSangliers = p.date; e.sangliers = { date: p.date, expire: addDays(p.date, 8), encore: true }; dire(p, 'Les sangliers sont revenus. Ils avaient laissé un coin.'); } }
  if (e?.tentes?.copains && md >= '09-08') { delete e.tentes.copains; const n = e.tentes.calme >= .7 ? 2 : 1; bouger(p, 'enfants', n); dire(p, n > 1 ? 'Deux inscriptions à l’école des jeunes : « c’est ici, le club où on dort sur le terrain ? »' : 'Une inscription à l’école des jeunes, à cause d’une histoire de tente.'); }
  if (md.endsWith('-20')) ideesDuMois(p);
  if (hiver && !e?.sangliers && !e?.retour && !e?.cloture && p.matchs.length > 3 && (!e?.vuSangliers || daysBetween(e.vuSangliers, p.date) > 420) && presDuBois(p) && Rng.fromSeed(`sangliers:${p.seed}:${p.clubId}:${p.date}`).chance(.012)) { const x = etat(p); x.vuSangliers = p.date; x.sangliers = { date: p.date, expire: addDays(p.date, 8) }; }
}
