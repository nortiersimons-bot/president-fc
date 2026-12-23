/**
 * Protéger le club : quatre assurances chez le courtier, l'alarme et les caméras, et les panneaux sur le toit de la buvette.
 * Rien n'est obligatoire. Une assurance rembourse des pertes que le club connaît déjà, elle n'en invente aucune.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { ventesBarMois } from './installes.ts';
import { assurerCommune, coutMesure, investirEnergie } from './commune.ts';
import { meteoDu } from './coupes.ts';
import { enPro } from './grandclub.ts';
import { contratDe } from './pro.ts';
import { assurerQuotidien } from './quotidien.ts';
import { assurerStade, type Installation } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, debutDeMois, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };

export type Couverture = 'vol' | 'tempete' | 'blessures' | 'annulation';
export interface EtatProtege {
  polices?: Partial<Record<Couverture, { depuis: string }>>; paye?: number; recu?: number;
  indemnites?: { date: string; quoi: Couverture; montant: number; texte: string }[];
  cameras?: string; nuit?: { date: string; expire: string }; derniereNuit?: string; prises?: number;
  /** Cases du toit où sont posés les panneaux, et ce qu'ils donnent (1 : pose ordinaire). */ toit?: { cases: number[]; rendement: number };
}
const etat = (p: Partie): EtatProtege => (p.protege ??= {});

/* ---------- Le courtier ---------- */
export const ATTENTE_POLICE = 30;
export const COUVERTURES: Record<Couverture, { nom: string; couvre: string }> = {
  vol: { nom: 'Le vol', couvre: 'La caisse, les fûts, les maillots. Neuf dixièmes de la perte.' },
  tempete: { nom: 'La tempête', couvre: 'Les tôles qui s’envolent. Le couvreur vient et répare.' },
  blessures: { nom: 'Les blessures', couvre: 'Les longs soins et les joueurs arrêtés.' },
  annulation: { nom: 'Le match remis', couvre: 'Le bar rempli pour personne.' },
};
export const couverturesOffertes = (p: Partie): Couverture[] => (enPro(p) ? ['tempete', 'blessures', 'annulation'] : ['vol', 'tempete', 'blessures', 'annulation']);
/** Une alarme rend l'assurance vol inutile, et le courtier a l'honnêteté de le dire. */
export const volInutile = (p: Partie): boolean => !!p.quotidien?.alarme;
const PART: Record<Couverture, number> = { vol: .0024, tempete: .0014, blessures: .0026, annulation: .0008 };
export function primeMois(p: Partie, c: Couverture): number {
  const f = ECHELLE[niveau(p)]!.fixes; if (enPro(p)) return Math.round((f * PART[c] * .25) / 10) * 10; return Math.max(3, Math.round(Math.min(f, 40_000) * PART[c]));
}
export const assure = (p: Partie, c: Couverture): boolean => { const x = p.protege?.polices?.[c]; return !!x && daysBetween(x.depuis, p.date) >= ATTENTE_POLICE; };
export function signerPolices(p: Partie, choix: readonly Couverture[]): Resultat {
  const e = etat(p), o = couverturesOffertes(p).filter((c) => choix.includes(c) && !(c === 'vol' && volInutile(p))), avant = Object.keys(e.polices ?? {}).length, neuves = o.filter((c) => !e.polices?.[c]);
  e.polices = Object.fromEntries(o.map((c) => [c, e.polices?.[c] ?? { depuis: p.date }])); const total = o.reduce((s, c) => s + primeMois(p, c), 0);
  if (!o.length) { delete e.polices; return avant ? { ok: true, texte: 'Il range son stylo sans un mot. Vous vous serrez la main quand même.' } : NON; }
  return { ok: true, texte: neuves.length ? `Signé : ${euros(total)} par mois. Tout commence dans trente jours. « D’ici là, évitez les catastrophes », dit-il.` : `C’est noté : ${euros(total)} par mois.` };
}
function payer(p: Partie, quoi: Couverture, montant: number, texte: string, verser = true): void {
  const e = etat(p), m = Math.round(montant); if (verser && m > 0) mouvement(p, quoi === 'blessures' ? 'staff' : 'frais fixes', m); e.recu = (e.recu ?? 0) + m; (e.indemnites ??= []).push({ date: p.date, quoi, montant: m, texte }); if (e.indemnites.length > 12) e.indemnites.shift();
  p.nouvelles.push({ date: p.date, type: 'club', texte: verser ? `Assurance : ${euros(m)} reçus. ${texte}` : `Assurance : ${texte}` });
}
/** La perte que le club garde après un cambriolage ; l'assurance prend le reste, moins la franchise. */
export function perteApresVol(p: Partie, perte: number, sansPolice: number): number {
  if (!assure(p, 'vol')) return Math.round(sansPolice); const garde = Math.round(perte * .1), m = Math.round(sansPolice) - garde; if (m > 0) payer(p, 'vol', m, `Le cambriolage ne coûte que ${euros(garde)} au club.`, false); return Math.min(garde, Math.round(sansPolice));
}
export function rembourserSoins(p: Partie, cout: number, nom: string): void { if (cout > 0 && assure(p, 'blessures')) payer(p, 'blessures', cout * .8, `Les soins de ${nom} sont presque payés.`); }
/** Notre match à domicile vient d'être remis. */
export function rembourserRemise(p: Partie): void { if (assure(p, 'annulation')) payer(p, 'annulation', ventesBarMois(p) / 2.4 * .8, 'Les pains du match remis ne sont pas perdus pour tout le monde.'); }
const TOITS: Installation[] = ['buvette', 'vestiaires', 'eclairage'];
/** Trois coups de vent par an emportent quelque chose. Sans assurance, l'usure ordinaire du club suffit. */
export const tempeteDu = (p: Partie, date: string): boolean => meteoDu(p, date).type === 'vent' && Rng.fromSeed(`tempete:${p.seed}:${date}`).chance(1 / 12);

/* ---------- L'alarme et la nuit ---------- */
const parTaille = (p: Partie, n: number) => Math.round((n * Math.min(4, Math.sqrt(ECHELLE[niveau(p)]!.spect / 45))) / 10) * 10;
export const prixAlarme = (p: Partie): number => parTaille(p, 420);
export const prixCameras = (p: Partie): number => parTaille(p, 560);
export function poserAlarme(p: Partie): Resultat {
  const q = assurerQuotidien(p), c = prixAlarme(p); if (enPro(p) || q.alarme) return NON; if (!peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` }; mouvement(p, 'travaux', -c); q.alarme = true; const e = p.protege?.polices; if (e) { delete e.vol; if (!Object.keys(e).length) delete p.protege!.polices; }
  return { ok: true, texte: 'Le code est l’année de fondation du club. Tout le village le connaît déjà.' };
}
export function poserCameras(p: Partie): Resultat {
  const c = prixCameras(p); if (enPro(p) || !p.quotidien?.alarme || p.protege?.cameras) return NON; if (!peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` }; mouvement(p, 'travaux', -c); etat(p).cameras = p.date;
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'Quatre caméras veillent sur le club, avec leur panneau à l’entrée.' }); return { ok: true, texte: 'Quatre caméras, un panneau jaune à l’entrée, et un écran que Raymond regarde déjà.' };
}
export const nuitAgitee = (p: Partie): boolean => { const n = p.protege?.nuit; return !!n && p.date >= n.date && p.date <= n.expire; };
export type Ombre = 'chat' | 'sac' | 'renard' | 'raymond' | 'voleur';
export const OMBRES: Record<Ombre, { vu: string }> = { chat: { vu: 'Un chat. Il regarde la caméra.' }, sac: { vu: 'Un sac en plastique. Il a l’air pressé.' }, renard: { vu: 'Un renard, avec un pain saucisse.' }, raymond: { vu: 'Raymond. Il a oublié ses clés, encore.' }, voleur: { vu: 'Quelqu’un force la porte !' } };
export const PASSAGES_NUIT = 7;
/** Ce qui passe devant les quatre caméras, dans l'ordre : le voleur n'est jamais le premier. */
export function passagesNuit(p: Partie): { ecran: 0 | 1 | 2 | 3; quoi: Ombre }[] {
  const n = p.protege?.nuit; if (!n) return []; const r = Rng.fromSeed(`veille:${p.seed}:${n.date}`), autres: Ombre[] = ['chat', 'sac', 'renard', 'raymond'], v = r.int(3, PASSAGES_NUIT - 1); let a = -1, avant = -1;
  return Array.from({ length: PASSAGES_NUIT }, (_, i) => { let k = r.int(0, 3); if (k === a) k = (k + 1) % 4; a = k; let q = r.int(0, 3); if (q === avant) q = (q + 1) % 4; avant = q; return { ecran: (i === v ? (k === 3 ? 0 : k) : k) as 0 | 1 | 2 | 3, quoi: i === v ? 'voleur' : autres[q]! }; });
}
export function finirNuit(p: Partie, vu: boolean, fausses: number): Resultat {
  if (!nuitAgitee(p)) return NON; const e = etat(p), c = assurerVie(p).commune, s = assurerSupporters(p); delete e.nuit; e.derniereNuit = p.date;
  if (vu) { e.prises = (e.prises ?? 0) + 1; s.humeur = clamp(s.humeur + 3); c.relation = clamp(c.relation + (fausses ? 1 : 3)); p.nouvelles.push({ date: p.date, type: 'club', texte: 'Un cambrioleur surpris au club, de nuit, par son président.' }); return { ok: true, texte: `La lumière s’allume, il lâche le fût et court. La police l’attend au bout de la rue.${fausses ? ` Elle a aussi rencontré ${fausses > 1 ? 'le reste de votre liste' : 'l’autre suspect'}, et n’a pas ri.` : ''}` }; }
  return { ok: true, texte: 'L’alarme a hurlé, il est parti les mains vides. Vous aussi, un peu.' };
}

/* ---------- Le toit ---------- */
export const COLONNES_TOIT = 8, RANGS_TOIT = 3, PANNEAUX = 12, HEURES_TOIT = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const, PRIX_REPOSE = 240;
export interface Toiture { /** Colonne et rang de la cheminée, puis de la fenêtre. */ cheminee: [number, number]; fenetre: [number, number]; /** L'arbre : 1 à l'est (à droite), -1 à l'ouest. */ arbre: 1 | -1 }
export function toitureDe(p: Partie): Toiture { const r = Rng.fromSeed(`toit:${p.seed}:${p.clubId}`), a = r.int(2, 5); return { cheminee: [a, r.int(0, 1)], fenetre: [a < 4 ? a + 2 : a - 2, r.int(0, 2)], arbre: r.chance(.5) ? 1 : -1 }; }
/** À l'ombre ? x de gauche à droite (0 à 8), y du bas vers le faîte (0 à 3), h de -4 (matin, soleil à droite) à 4 (soir). */
export function ombreToit(g: Toiture, x: number, y: number, h: number): boolean {
  const s = y - (g.cheminee[1] + .5), cx = g.cheminee[0] + .5; if (s > -.2 && s < 2 && Math.abs(x - cx - h * .62 * Math.max(0, s)) < .42) return true; if (g.arbre * h >= 0) return false; const long = Math.abs(h) * .86 * (1.12 - y * .16) + Math.sin(y * 2.6) * .16; return g.arbre > 0 ? x > COLONNES_TOIT - long : x < long;
}
export const caseLibre = (g: Toiture, i: number): boolean => { const x = i % COLONNES_TOIT, y = Math.floor(i / COLONNES_TOIT); return !(x === g.cheminee[0] && y === g.cheminee[1]) && !(x === g.fenetre[0] && y === g.fenetre[1]); };
/** Part de la journée au soleil. */
export function soleilCase(g: Toiture, i: number): number { let n = 0, t = 0; const x = i % COLONNES_TOIT, y = Math.floor(i / COLONNES_TOIT); for (const h of HEURES_TOIT) for (const a of [.25, .75]) for (const b of [.25, .75]) { const k = 1 - Math.abs(h) * .12; t += k; if (!ombreToit(g, x + a, y + b, h)) n += k; } return n / t; }
export function rendementToit(g: Toiture, cases: readonly number[]): number {
  const v = Array.from({ length: COLONNES_TOIT * RANGS_TOIT }, (_, i) => i).filter((i) => caseLibre(g, i)).map((i) => soleilCase(g, i)), moy = v.reduce((a, b) => a + b, 0) / v.length, top = [...v].sort((a, b) => b - a).slice(0, PANNEAUX).reduce((a, b) => a + b, 0) / PANNEAUX, a = cases.reduce((s, i) => s + soleilCase(g, i), 0) / Math.max(1, cases.length);
  return clamp(1 + (.25 * (a - moy)) / Math.max(.01, top - moy), .8, 1.25);
}
export const rendementSolaire = (p: Partie): number => p.protege?.toit?.rendement ?? 1;
export const prixToit = (p: Partie): number => (p.commune?.energie.solaire ? PRIX_REPOSE : coutMesure(p, 'solaire'));
export function poserPanneaux(p: Partie, cases: readonly number[]): Resultat {
  const g = toitureDe(p), l = [...new Set(cases)].filter((i) => Number.isInteger(i) && i >= 0 && i < COLONNES_TOIT * RANGS_TOIT && caseLibre(g, i)); if (enPro(p) || l.length !== PANNEAUX) return NON;
  if (assurerCommune(p).energie.solaire) { if (!peutPayer(p, PRIX_REPOSE)) return { ok: false, texte: `Il faut ${euros(PRIX_REPOSE)} en caisse.` }; mouvement(p, 'travaux', -PRIX_REPOSE); } else { const r = investirEnergie(p, 'solaire'); if (!r.ok) return r; p.nouvelles.push({ date: p.date, type: 'club', texte: 'Douze panneaux solaires sur le toit de la buvette.' }); }
  const q = rendementToit(g, l); etat(p).toit = { cases: l, rendement: q }; return { ok: true, texte: q >= 1.2 ? 'Le compteur tourne à l’envers. Raymond le regarde comme un aquarium.' : q >= 1.02 ? 'Ça produit bien. L’ombre en prend un peu, comme le comité.' : 'Ça produit. Surtout quand la cheminée regarde ailleurs.' };
}

export const rendezVousProtege = (p: Partie): string | null => (p.protege?.nuit?.date === p.date ? 'L’alarme du club sonne en pleine nuit.' : null);
export function protegeJour(p: Partie): void {
  const e = p.protege; if (!e) return; if (e.nuit && p.date > e.nuit.expire) delete e.nuit;
  if (e.polices && debutDeMois(p.date)) {
    for (const c of Object.keys(e.polices) as Couverture[]) { if (!couverturesOffertes(p).includes(c) || (c === 'vol' && volInutile(p))) { delete e.polices[c]; continue; } const m = primeMois(p, c); mouvement(p, 'frais fixes', -m); e.paye = (e.paye ?? 0) + m; }
    if (assure(p, 'blessures')) { const l = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j) => j && j.injuryDays > 14); if (l.length) payer(p, 'blessures', enPro(p) ? l.reduce((s, j) => s + (contratDe(p, j!.id)?.salaire ?? 0) * .5, 0) : l.length * 45 * Math.min(3, Math.sqrt(ECHELLE[niveau(p)]!.spect / 45)), l.length > 1 ? `Pour ${l.length} joueurs arrêtés plus de deux semaines.` : `Pour ${l[0]!.firstName} ${l[0]!.lastName}, arrêté plus de deux semaines.`); }
  }
  if (assure(p, 'tempete') && tempeteDu(p, p.date)) { const q = assurerStade(p).installations, i = [...TOITS].sort((a, b) => q[a].etat - q[b].etat)[0]!; q[i].etat = clamp(q[i].etat + 12); payer(p, 'tempete', 0, i === 'eclairage' ? 'le vent a tordu un projecteur, il est remis à neuf.' : `le vent a emporté des tôles ${i === 'buvette' ? 'de la buvette' : 'des vestiaires'}, le couvreur est passé.`, false); }
  if (e.cameras && !e.nuit && !enPro(p) && (!e.derniereNuit || daysBetween(e.derniereNuit, p.date) >= 45) && daysBetween(e.cameras, p.date) >= 6 && Rng.fromSeed(`nuit:${p.seed}:${p.date}`).chance(1 / 55)) { e.nuit = { date: p.date, expire: addDays(p.date, 2) }; e.derniereNuit = p.date; }
}
