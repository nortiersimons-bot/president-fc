/**
 * Devant le stade : l'accès pour tous (rampe, places, toilettes), les vélos et la navette, la tribune des familles.
 * Une aide publique paie une bonne part des travaux d'accès, mais il faut l'attendre. Rien n'est fait tant que le président ne décide rien.
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { depenseParVisiteur } from './buvette.ts';
import { modeJourMatch } from './benevoles.ts';
import { enPro, selonClub } from './grandclub.ts';
import { inscrireEnfants } from './jeunes.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type Ouvrage = 'rampe' | 'places' | 'toilettes';
export const OUVRAGES: Ouvrage[] = ['rampe', 'places', 'toilettes'];
export type Navette = 'jamais' | 'derbys' | 'toujours';
export interface Chantier { debut: string; /** Date où c'est fini. */ fin: string; paye: number; aide: number; fini?: boolean }
export interface Familles { part: 0.1 | 0.2; /** De 0 à 1 : la tribune trouve ses habitués. */ habitues: number; depuis: string; dernier?: { date: string; monde: number; net: number } }
export interface Abords { acces: Partial<Record<Ouvrage, Chantier>>; velos?: string; navette: Navette; familles?: Familles; /** Le vieux supporter en fauteuil est revenu à sa place. */ revenu?: string; aSaluer?: boolean; ferme?: number }
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const rond = (x: number, n = 50) => Math.round(x / n) * n;
const taille = (p: Partie) => Math.sqrt(ECHELLE[niveau(p)]!.spect / 60);

export const assurerAbords = (p: Partie): Abords => (p.abords ??= { acces: {}, navette: 'jamais' });
export const nomOuvrage: Record<Ouvrage, string> = { rampe: 'Une rampe', places: 'Des places', toilettes: 'Des toilettes adaptées' };

/** Le fidèle qui ne vient plus depuis qu'il est en fauteuil. */
export function vieuxFidele(p: Partie): { nom: string; prenom: string; places: number } {
  const r = Rng.fromSeed(`fidele:${p.seed}:${p.clubId}`), prenom = r.pick(['Lucien', 'Marcel', 'Albert', 'Raymond', 'Fernand', 'Émile']);
  return { nom: `${prenom} ${r.pick(['Colson', 'Lejeune', 'Pirard', 'Thonon', 'Goffin', 'Marchal'])}`, prenom, places: r.int(28, 46) };
}

/* ---------- L'accès pour tous ---------- */
/** L'aide demande que la commune appuie le dossier. */
export const aideAcces = (p: Partie): number => (assurerVie(p).commune.relation < 35 ? 0 : enPro(p) ? 0.3 : 0.6);
export function coutOuvrage(p: Partie, o: Ouvrage, avecAide: boolean): { total: number; aide: number; nous: number; jours: number } {
  const total = rond({ rampe: 3_500, places: 2_400, toilettes: 9_000 }[o] * taille(p)), aide = avecAide ? rond(total * aideAcces(p)) : 0;
  return { total, aide, nous: total - aide, jours: { rampe: 12, places: 9, toilettes: 28 }[o] + (avecAide && aide ? 55 : 0) };
}
export const etatOuvrage = (p: Partie, o: Ouvrage): 'rien' | 'chantier' | 'fait' => { const c = p.abords?.acces[o]; return !c ? 'rien' : c.fin <= p.date ? 'fait' : 'chantier'; };
export const ouvragesFaits = (p: Partie): number => OUVRAGES.filter((o) => etatOuvrage(p, o) === 'fait').length;

export function lancerOuvrage(p: Partie, o: Ouvrage, avecAide: boolean): Resultat {
  if (etatOuvrage(p, o) !== 'rien') return { ok: false, texte: 'C’est déjà lancé.' };
  if (avecAide && !aideAcces(p)) return { ok: false, texte: 'La commune n’appuie pas notre dossier.' };
  const c = coutOuvrage(p, o, avecAide);
  if (!peutPayer(p, c.nous)) return { ok: false, texte: 'La caisse ne le permet pas.' };
  mouvement(p, 'travaux', -c.nous);
  assurerAbords(p).acces[o] = { debut: p.date, fin: addDays(p.date, c.jours), paye: c.nous, aide: c.aide };
  return { ok: true, texte: avecAide ? 'Le dossier est parti. Les ouvriers viendront dès que l’aide sera accordée.' : 'Les ouvriers commencent demain.' };
}
/** Chaque jour : un chantier qui se termine se remarque, et le vieux fidèle revient dès qu'il peut entrer et se placer. */
export function abordsJour(p: Partie): void {
  const a = p.abords; if (!a) return;
  for (const o of OUVRAGES) {
    const c = a.acces[o]; if (!c || c.fini || c.fin > p.date) continue;
    c.fini = true;
    const v = assurerVie(p), s = assurerSupporters(p); v.commune.relation = Math.min(100, v.commune.relation + 2); s.humeur = Math.min(100, s.humeur + 1.5);
    p.nouvelles.push({ date: p.date, type: 'club', texte: { rampe: 'La rampe est finie : plus une marche entre la rue et la tribune.', places: 'Les places pour fauteuils sont prêtes, au bord du terrain, avec un siège à côté pour l’accompagnant.', toilettes: 'Les toilettes adaptées sont ouvertes.' }[o] });
  }
  if (!a.revenu && a.acces.rampe?.fini && a.acces.places?.fini) { a.revenu = p.date; a.aSaluer = true; }
}
export const fideleASaluer = (p: Partie): boolean => !!p.abords?.aSaluer;
export function saluerFidele(p: Partie): string {
  const a = p.abords; if (!a?.aSaluer) return '';
  delete a.aSaluer; const s = assurerSupporters(p); s.humeur = Math.min(100, s.humeur + 3);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${vieuxFidele(p).nom} est revenu au stade, à sa nouvelle place.` });
  return 'Il vous a gardé la main un long moment.';
}

/* ---------- Vélos et navette ---------- */
export const placesVelo = (p: Partie): number => Math.max(10, rond(ECHELLE[niveau(p)]!.spect * 0.1, 10));
export const coutVelos = (p: Partie): number => rond(120 + placesVelo(p) * 38);
export const coutNavette = (p: Partie, attendus = assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect): number => rond(enPro(p) ? 300 + attendus * 0.28 : 25 + attendus * 0.18, 5);
export function installerVelos(p: Partie): Resultat {
  const c = coutVelos(p); if (p.abords?.velos) return { ok: false, texte: 'Le parking à vélos est déjà là.' };
  if (!peutPayer(p, c)) return { ok: false, texte: 'La caisse ne le permet pas.' };
  mouvement(p, 'travaux', -c); assurerAbords(p).velos = p.date;
  const v = assurerVie(p); v.commune.relation = Math.min(100, v.commune.relation + 3);
  return { ok: true, texte: 'Les arceaux sont posés. Les premiers vélos arrivent déjà.' };
}
export function choisirNavette(p: Partie, n: Navette): Resultat {
  assurerAbords(p).navette = n;
  return { ok: true, texte: n === 'jamais' ? 'Plus de navette.' : n === 'derbys' ? 'La navette roulera les jours de derby.' : 'La navette roulera à chaque match à domicile.' };
}
/** La navette roule-t-elle pour ce match ? */
export const navetteRoule = (p: Partie, derby: boolean): boolean => p.abords?.navette === 'toujours' || (p.abords?.navette === 'derbys' && derby);
/** La part du public qui ne vient plus en voiture. */
export const sansVoiture = (p: Partie, derby: boolean): number => (p.abords?.velos ? 0.07 : 0) + (navetteRoule(p, derby) ? 0.13 : 0);

/* ---------- La tribune des familles ---------- */
export function choisirFamilles(p: Partie, part: 0 | 0.1 | 0.2): Resultat {
  const a = assurerAbords(p), avant = a.familles?.part ?? 0;
  if (part === avant) return { ok: false, texte: 'C’est déjà le cas.' };
  if (!part) { delete a.familles; const s = assurerSupporters(p); s.humeur = Math.max(0, s.humeur - 2); return { ok: true, texte: 'La tribune des familles ferme. Les parents ne disent rien, mais ils l’ont remarqué.' }; }
  a.familles = { part, habitues: (a.familles?.habitues ?? 0.1) * (part > avant && avant ? 0.6 : 1), depuis: a.familles?.depuis ?? p.date };
  return { ok: true, texte: avant ? 'La tribune change de taille dès le prochain match.' : 'Demi-tarif, jus et sodas : la tribune des familles ouvre au prochain match.' };
}
/** Ce que rapporte ou coûte la tribune à un match : le demi-tarif, la bière en moins, et ceux qui ne seraient pas venus. */
export function prevoirFamilles(p: Partie, f: Pick<Familles, 'part' | 'habitues'>, public_: number): { monde: number; net: number; nouveaux: number; manque: number } {
  const v = assurerVie(p), monde = Math.round(public_ * f.part), nouveaux = Math.round(public_ * (1 - 1 / elanFamilles(f))), traiteur = modeJourMatch(p) === 'prestataires' ? 0.2 : 1, dep = depenseParVisiteur(p) * traiteur;
  const manque = monde * v.prixEntree * 0.8 * 0.5 + monde * dep * 0.22;
  return { monde, nouveaux, manque: Math.round(manque), net: Math.round(nouveaux * (v.prixEntree * 0.8 + dep) - manque) };
}
const elanFamilles = (f: Pick<Familles, 'part' | 'habitues'>): number => 1 + f.part * f.habitues * (f.part === 0.2 ? 0.95 : 1.15);

/** Ce que les abords ajoutent au public attendu. */
export function publicAbords(p: Partie, derby: boolean): { nom: string; f: number }[] {
  const a = p.abords; if (!a) return [];
  const acces = 1 + ouvragesFaits(p) * 0.005, route = 1 + (a.velos ? 0.008 : 0) + (navetteRoule(p, derby) ? 0.03 : 0), out: { nom: string; f: number }[] = [];
  if (acces > 1) out.push({ nom: 'Accès pour tous', f: acces });
  if (route > 1) out.push({ nom: 'Vélos et navette', f: route });
  if (a.familles && a.familles.habitues > 0.02) out.push({ nom: 'Tribune des familles', f: elanFamilles(a.familles) });
  return out;
}

/** Au coup de sifflet final, à domicile. */
export function abordsApresMatch(p: Partie, public_: number, derby: boolean): string[] {
  const a = p.abords, notes: string[] = []; if (!a || public_ <= 0) return notes;
  const v = assurerVie(p), s = assurerSupporters(p);
  if (navetteRoule(p, derby)) {
    mouvement(p, 'événements', -coutNavette(p, public_));
    // Celui qui ne conduit pas reste boire un verre.
    const bar = Math.round(public_ * depenseParVisiteur(p) * 0.045 * (modeJourMatch(p) === 'prestataires' ? 0.2 : 1)); if (bar) mouvement(p, 'buvette', bar);
    v.commune.relation = Math.min(100, v.commune.relation + 0.3);
  }
  const f = a.familles; if (!f) return notes;
  const x = prevoirFamilles(p, f, public_), v0 = f.habitues;
  if (x.manque) mouvement(p, 'entrées', -x.manque); // les nouveaux venus sont déjà dans la recette du jour
  f.habitues = clamp(f.habitues + (f.part === 0.2 ? 0.055 : 0.08)); f.dernier = { date: p.date, monde: x.monde, net: x.net };
  s.humeur = Math.min(100, s.humeur + 0.3);
  if (v0 < 0.5 && f.habitues >= 0.5) notes.push('La tribune des familles se remplit : on y reconnaît les mêmes enfants d’un match à l’autre.');
  if (v0 < 1 && f.habitues >= 1) notes.push('La tribune des familles est pleine à chaque match.');
  if (Rng.fromSeed(`familles:${p.seed}:${p.date}`).chance(f.habitues * f.part * 1.4) && inscrireEnfants(p, 1)) notes.push('Un enfant de la tribune des familles s’inscrit à l’école des jeunes.');
  return notes;
}

/** Une fois par saison, quelqu'un attend devant les marches, si rien n'est encore fait. */
export const abordsAProposer = (p: Partie): boolean => !p.abords?.acces.rampe && p.abords?.ferme !== p.pyramid.year && p.matchs.length >= 3 && p.date >= `${p.pyramid.year}-09-01` && p.date <= `${p.pyramid.year + 1}-04-15`;
export const abordsPlusTard = (p: Partie): void => { assurerAbords(p).ferme = p.pyramid.year; };
/** À dire en ouvrant l'écran, selon ce qui manque. */
export function motAbords(p: Partie): string {
  const f = vieuxFidele(p), r = etatOuvrage(p, 'rampe'), l = etatOuvrage(p, 'places');
  return r === 'rien' ? `${f.nom} a eu sa place ici pendant ${f.places} ans. Depuis qu’il est en fauteuil, il s’arrête aux marches.` : r === 'chantier' || l === 'chantier' ? 'C’est en route.' : l === 'rien' ? `${f.prenom} peut entrer. Mais où se mettre, avec un fauteuil ?` : ouvragesFaits(p) === 3 ? 'Tout le monde peut venir au stade.' : selonClub(p, 'Il reste les toilettes : la porte est trop étroite.', 'Il reste les toilettes : trop peu sont adaptées.');
}
