/**
 * Ce que le président fait poser au club : le terrain de padel, le terminal de paiement du bar, et l'eau de l'été.
 * Avec eux, la visite du contrôleur de la buvette. Ne rien installer ne coûte rien et n'enlève rien.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { acquerir, aDeja } from './acquis.ts';
import { assurerBuvette, depenseParVisiteur } from './buvette.ts';
import { meteoDu } from './coupes.ts';
import { enPro } from './grandclub.ts';
import { coutProjet } from './projets.ts';
import { assurerStade } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, debutDeMois, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const taille = (p: Partie) => Math.min(2.6, Math.sqrt(ECHELLE[niveau(p)]!.spect / 45));

export type PlacePadel = 'maisons' | 'champ';
export type TypeTerminal = 'achat' | 'abo';
export type DefautBar = 'frigo' | 'etiquette' | 'caisse' | 'registre' | 'poubelle' | 'planche' | 'torchon' | 'savon';
export interface Padel {
  place: PlacePadel; mur: boolean; soir: boolean; prix: number; debut: string; ouvre: string;
  /** Mensualités restantes et leur montant. */ reste?: number; mensualite?: number;
  /** Échanges réussis le jour de l'ouverture. */ inaugure?: number; total: number; mois?: { date: string; heures: number; gain: number }[];
}
export interface EtatInstalles {
  padel?: Padel;
  terminal?: { type: TypeTerminal; depuis: string; frais: number; ventes: number };
  controle?: { date: string; expire: string }; dernierControle?: string; /** Le contrôleur ne revient pas avant. */ exempt?: string;
  arrose?: string; eau?: number;
}
const etat = (p: Partie): EtatInstalles => (p.installes ??= {});

/* ---------- Le padel ---------- */
export const PLACES_PADEL: Record<PlacePadel, { nom: string; note: string; heures: number }> = {
  maisons: { nom: 'Près de la rue', note: 'On le voit en passant. Les maisons sont à quarante mètres.', heures: 46 },
  champ: { nom: 'Au bout du champ', note: 'À cent mètres de tout. Il faut des bottes.', heures: 34 },
};
/** Ce qui reste d'une heure louée, une fois payés la lumière, le sable et le site de réservation. */
export const PART_NETTE = .8;
export const PRIX_PADEL = [20, 26, 32] as const, COUT_PADEL = 29_000, COUT_MUR = 7_500, MOIS_CREDIT = 48, JOURS_PADEL = 45;
const SAISON = [.45, .5, .75, 1, 1.15, 1.2, 1.1, 1.05, 1.1, .9, .6, .45];
export function heuresPadel(p: Partie, x: Pick<Padel, 'place' | 'soir' | 'prix'>, mois = 5): number {
  const jeu = p.installes?.padel?.inaugure ?? 0; return Math.round(PLACES_PADEL[x.place].heures * (x.soir ? 1.45 : 1) * (26 / x.prix) ** 1.1 * SAISON[mois - 1]! * Math.min(1.35, .85 + taille(p) * .15) * (1 + jeu * .01));
}
export const coutPadel = (mur: boolean): number => COUT_PADEL + (mur ? COUT_MUR : 0);
export const apportPadel = (mur: boolean): number => Math.round((coutPadel(mur) * .25) / 100) * 100;
export const mensualitePadel = (mur: boolean): number => Math.round(((coutPadel(mur) - apportPadel(mur)) * 1.09) / MOIS_CREDIT);
export const obstaclePadel = (p: Partie): string | null => (enPro(p) ? 'Le stade n’a plus un mètre de libre.' : p.installes?.padel ? 'Le terrain de padel est là.' : null);
export function construirePadel(p: Partie, o: { place: PlacePadel; mur: boolean; soir: boolean; prix: number; credit: boolean }): Resultat {
  const non = obstaclePadel(p); if (non) return { ok: false, texte: non }; if (!PRIX_PADEL.includes(o.prix as 20)) return NON;
  const c = o.credit ? apportPadel(o.mur) : coutPadel(o.mur); if (!peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` }; mouvement(p, 'travaux', -c);
  etat(p).padel = { place: o.place, mur: o.mur, soir: o.soir, prix: o.prix, debut: p.date, ouvre: addDays(p.date, JOURS_PADEL), total: -c, ...(o.credit ? { reste: MOIS_CREDIT, mensualite: mensualitePadel(o.mur) } : {}) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Un terrain de padel ${o.place === 'maisons' ? 'près de la rue' : 'au bout du champ'} : ouverture dans six semaines.` });
  return { ok: true, texte: o.place === 'maisons' && !o.mur ? 'La dalle est coulée lundi. Un voisin a déjà demandé si « ça fait poc, ou plutôt pac ».' : o.mur ? 'La dalle lundi, la vitre ensuite, et le mur avant tout le monde.' : 'Le camion s’est embourbé deux fois. La dalle sera belle.' };
}
export const padelOuvert = (p: Partie): Padel | null => { const x = p.installes?.padel; return x && p.date >= x.ouvre ? x : null; };
export function reglerPadel(p: Partie, o: { soir?: boolean; prix?: number }): Resultat {
  const x = p.installes?.padel; if (!x) return NON; if (o.soir !== undefined) x.soir = o.soir; if (o.prix && PRIX_PADEL.includes(o.prix as 20)) x.prix = o.prix; return { ok: true, texte: 'L’horaire est changé à la barrière.' };
}
/** Le mur arrive aussi plus tard, quand le voisin a de meilleurs arguments. */
export function ajouterMur(p: Partie): Resultat {
  const x = p.installes?.padel; if (!x || x.mur) return NON; if (!peutPayer(p, COUT_MUR)) return { ok: false, texte: `Il faut ${euros(COUT_MUR)} en caisse.` };
  mouvement(p, 'travaux', -COUT_MUR); x.mur = true; x.total -= COUT_MUR; const c = assurerVie(p).commune; c.relation = clamp(c.relation + 3); return { ok: true, texte: 'Quatre mètres de haut. Le voisin entend de nouveau sa télévision.' };
}
export const inaugurationPadel = (p: Partie): boolean => { const x = padelOuvert(p); return !!x && x.inaugure === undefined && daysBetween(x.ouvre, p.date) <= 14; };
export const ECHANGES_PADEL = 10;
export function jouerPadel(p: Partie, echanges: number): Resultat {
  if (!inaugurationPadel(p)) return NON; const x = p.installes!.padel!, n = Math.max(0, Math.min(ECHANGES_PADEL, Math.round(echanges))), c = assurerVie(p).commune, s = assurerSupporters(p); x.inaugure = n; c.relation = clamp(c.relation + (n >= 4 && n < ECHANGES_PADEL ? 3 : 1)); s.humeur = clamp(s.humeur + n * .2);
  return { ok: true, texte: n >= ECHANGES_PADEL ? `Dix balles renvoyées. L’échevin est rouge, le club est content : ${n} % de réservations en plus.` : n >= 4 ? `${n} balles, et l’échevin gagne le dernier point. Il en parlera au conseil. ${n} % de réservations en plus.` : `${n} balle${n > 1 ? 's' : ''}. « C’est un sport d’avenir », dit l’échevin, gentiment.` };
}
function padelMois(p: Partie): void {
  const x = p.installes?.padel; if (!x) return; if (x.reste) { mouvement(p, 'travaux', -x.mensualite!); x.total -= x.mensualite!; if (!--x.reste) { delete x.reste; delete x.mensualite; p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le terrain de padel est payé. Il est enfin à vous.' }); } }
  if (p.date <= x.ouvre) return; const h = heuresPadel(p, x, Number(addDays(p.date, -5).slice(5, 7))), gain = Math.round(h * x.prix * PART_NETTE), c = assurerVie(p).commune; mouvement(p, 'locations', gain); x.total += gain; (x.mois ??= []).push({ date: p.date, heures: h, gain }); if (x.mois.length > 12) x.mois.shift();
  if (x.place === 'maisons') c.relation = clamp(c.relation - (x.mur ? .2 : x.soir ? 2 : .9)); if (x.place === 'maisons' && !x.mur && x.soir && c.relation < 35) { x.soir = false; p.nouvelles.push({ date: p.date, type: 'club', texte: 'Les voisins ont écrit à la commune : plus de padel après vingt heures, sauf avec un mur antibruit.' }); }
}

/* ---------- Le terminal ---------- */
export const TERMINAUX: Record<TypeTerminal, { nom: string; achat: number; mois: number; taux: number }> = {
  achat: { nom: 'Acheté', achat: 129, mois: 0, taux: .0175 }, abo: { nom: 'Loué', achat: 0, mois: 25, taux: .006 },
};
export const PART_CARTE = .55, VENTES_TERMINAL = .06;
export const facteurTerminal = (p: Partie): number => (p.installes?.terminal ? 1 + VENTES_TERMINAL : 1);
export function poserTerminal(p: Partie, type: TypeTerminal | null): Resultat {
  const e = etat(p); if (enPro(p)) return NON; if (!type) { if (!e.terminal) return NON; delete e.terminal; return { ok: true, texte: 'Retour à la boîte à cigares. Elle ferme mieux, il faut le dire.' }; }
  if (e.terminal?.type === type) return NON; const t = TERMINAUX[type]; if (!peutPayer(p, t.achat)) return { ok: false, texte: `Il faut ${euros(t.achat)} en caisse.` }; const neuf = !e.terminal; if (t.achat) mouvement(p, 'matériel', -t.achat);
  e.terminal = { type, depuis: p.date, frais: 0, ventes: 0 }; if (neuf) p.nouvelles.push({ date: p.date, type: 'club', texte: 'On paie désormais par carte à la buvette. La boîte à cigares reste sur le comptoir, au cas où.' });
  return { ok: true, texte: neuf ? 'Le premier client tape son code en cachant la main. Tout le bar regarde ailleurs, très fort.' : 'Le nouvel appareil a la même sonnerie. Personne n’a rien vu.' };
}
/** Appelé à chaque vente du bar. */
export function commissionTerminal(p: Partie, recette: number): void { const t = p.installes?.terminal; if (!t || recette <= 0) return; const f = recette * PART_CARTE * TERMINAUX[t.type].taux; t.frais += f; t.ventes += recette; mouvement(p, 'achats buvette', -f); }
/** Deux matchs à domicile, et les soirs de semaine. */
export const ventesBarMois = (p: Partie): number => Math.round((depenseParVisiteur(p) * ECHELLE[niveau(p)]!.spect * 2.4) / 10) * 10;
/** Ce que chaque formule coûterait par mois avec ces ventes. */
export const fraisTerminal = (type: TypeTerminal, ventesMois: number): number => Math.round(TERMINAUX[type].mois + ventesMois * PART_CARTE * TERMINAUX[type].taux);

/* ---------- La visite du contrôleur ---------- */
export const DEFAUTS_BAR: Record<DefautBar, { nom: string; regle: string; grave: boolean }> = {
  frigo: { nom: 'Le frigo à onze degrés', regle: 'Le thermostat est remis à quatre.', grave: true }, etiquette: { nom: 'Un bac sans date', regle: 'Une étiquette, une date, un nom.', grave: true }, caisse: { nom: 'La caisse sans relevé', regle: 'Le cahier de caisse est à jour.', grave: true }, registre: { nom: 'Le registre des bénévoles', regle: 'Tout le monde est inscrit. Même Raymond.', grave: true },
  poubelle: { nom: 'La poubelle ouverte', regle: 'Couvercle fermé, sac changé.', grave: false }, planche: { nom: 'La même planche pour tout', regle: 'Une planche pour le pain, une pour la viande.', grave: false }, torchon: { nom: 'Le torchon de 2019', regle: 'Du papier. Le torchon part au musée.', grave: false }, savon: { nom: 'Pas de savon à l’évier', regle: 'Du savon, et de l’eau chaude.', grave: false },
};
export const controleAttendu = (p: Partie): boolean => { const c = p.installes?.controle; return !!c && p.date >= c.date && p.date <= c.expire; };
export function defautsBar(p: Partie): DefautBar[] {
  const c = p.installes?.controle; if (!c) return []; const r = Rng.fromSeed(`defauts:${p.seed}:${c.date}`), l = Object.keys(DEFAUTS_BAR) as DefautBar[], n = Math.round(clamp(6.4 - assurerBuvette(p).hygiene / 25, 2, 6)); for (let i = l.length - 1; i > 0; i--) { const j = r.int(0, i); [l[i], l[j]] = [l[j]!, l[i]!]; } return l.slice(0, n);
}
export function passerControle(p: Partie, regles: readonly DefautBar[]): Resultat & { restants: DefautBar[] } {
  if (!controleAttendu(p)) return { ...NON, restants: [] }; const e = etat(p), tous = defautsBar(p), restants = tous.filter((x) => !regles.includes(x)), graves = restants.filter((x) => DEFAUTS_BAR[x].grave).length, b = assurerBuvette(p); delete e.controle; e.dernierControle = p.date;
  b.hygiene = clamp(b.hygiene + (tous.length - restants.length) * 4); const amende = Math.round((graves * 150 * Math.min(2, taille(p))) / 10) * 10; if (amende) mouvement(p, 'buvette', -amende);
  if (!restants.length) { e.exempt = addDays(p.date, 365); for (const x of assurerVie(p).benevoles) if (x.role === 'buvette') x.motivation = clamp(x.motivation + 5); }
  const texte = !restants.length ? 'Il passe le doigt sur le frigo, regarde son doigt, et commande un café. On ne le reverra pas avant un an.' : amende ? `« ${DEFAUTS_BAR[restants.find((x) => DEFAUTS_BAR[x].grave)!].nom}, dites-moi… » Il écrit longtemps. Amende : ${euros(amende)}.` : 'Il sourit, note deux lignes et laisse un dépliant. Pas d’amende.';
  b.controle = { date: p.date, texte }; p.nouvelles.push({ date: p.date, type: 'club', texte: !restants.length ? 'Contrôle de la buvette : tout est en ordre.' : amende ? `Contrôle de la buvette : ${euros(amende)} d’amende.` : 'Contrôle de la buvette : quelques remarques, pas d’amende.' }); return { ok: true, texte, restants };
}
/** Le contrôle ordinaire du bar passe son tour après une visite sans faute. */
export const exemptControle = (p: Partie): boolean => !!p.installes?.exempt && p.date <= p.installes.exempt;

/* ---------- L'eau de l'été ---------- */
const pluies = (p: Partie, n: number) => { let k = 0; for (let i = 1; i <= n; i++) if (meteoDu(p, addDays(p.date, -i)).type === 'pluie') k++; return k; };
export const EAU_ARROSAGE = 40, PRIX_EAU = 85;
/** Le toit du club remplit la citerne : six pour cent par jour de pluie, sur les six dernières semaines. */
export const eauCiterne = (p: Partie): number => (aDeja(p, 'citerne') ? clamp(Math.round(pluies(p, 42) * 7 - (p.installes?.eau ?? 0))) : 0);
export function terrainSec(p: Partie): boolean {
  const t = assurerStade(p).installations.terrain, m = Number(p.date.slice(5, 7)), a = p.installes?.arrose; if (enPro(p) || t.niveau >= 2 || m < 5 || m > 9 || (a && daysBetween(a, p.date) < 9)) return false; return meteoDu(p, p.date).type !== 'pluie' && pluies(p, 14) <= 4;
}
export const prixArrosage = (p: Partie): number => (eauCiterne(p) >= EAU_ARROSAGE ? 0 : PRIX_EAU);
export function arroserTerrain(p: Partie, part: number): Resultat {
  if (!terrainSec(p)) return NON; const c = prixArrosage(p), k = clamp(part, 0, 1), t = assurerStade(p).installations.terrain, e = etat(p); if (c && !peutPayer(p, c)) return { ok: false, texte: `L’eau de ville coûterait ${euros(c)}.` }; if (c) mouvement(p, 'frais fixes', -c); else e.eau = (e.eau ?? 0) + EAU_ARROSAGE; t.etat = clamp(t.etat + 9 * k); e.arrose = p.date;
  return { ok: true, texte: `${k > .85 ? 'Tout est vert, ou presque. Vos chaussures aussi.' : k > .5 ? 'Il reste des taches jaunes. On dira que c’est le soleil.' : 'Vous avez surtout arrosé la ligne de touche.'} ${c ? `L’eau de ville a coûté ${euros(c)}.` : 'L’eau de la citerne n’a rien coûté.'}` };
}
export const prixCiterne = (p: Partie): number => coutProjet(p, 'citerne');
export function acheterCiterne(p: Partie): Resultat {
  if (enPro(p) || aDeja(p, 'citerne')) return NON; const c = prixCiterne(p); if (!peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` }; mouvement(p, 'travaux', -c); acquerir(p, 'citerne', 'Votre décision, un été sec'); return { ok: true, texte: 'Un trou énorme pendant trois jours, puis plus rien. Elle se remplit.' };
}

export const rendezVousInstalles = (p: Partie): string | null => (p.installes?.padel?.ouvre === p.date ? 'Le terrain de padel ouvre aujourd’hui.' : p.installes?.controle?.date === p.date ? 'Un contrôleur fait le tour des buvettes du village.' : null);
export function installesJour(p: Partie): void {
  const e = p.installes; if (e?.controle && p.date > e.controle.expire) delete e.controle; if (e?.eau && p.date.slice(8) === '15') e.eau = Math.max(0, e.eau - 30);
  if (e?.padel?.ouvre === p.date) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le terrain de padel est ouvert. L’échevin cherche un partenaire.' });
  if (debutDeMois(p.date)) { padelMois(p); const t = e?.terminal; if (t) { const m = TERMINAUX[t.type].mois; if (m) { mouvement(p, 'achats buvette', -m); t.frais += m; } } }
  if (enPro(p) || e?.controle || (e?.dernierControle && daysBetween(e.dernierControle, p.date) < 240)) return; if (Rng.fromSeed(`controleur:${p.seed}:${p.date}`).chance(1 / 160)) { const x = etat(p); x.controle = { date: p.date, expire: addDays(p.date, 2) }; x.dernierControle = p.date; }
}
