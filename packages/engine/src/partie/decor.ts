/**
 * Le décor choisi par le président : plaine de jeux, terrasse, fresque, couleurs des tribunes, et le stand du club quand
 * le village est en fête. Chaque aménagement se voit dans le stade et a un effet mesuré.
 */
import { Rng } from '../rng.ts';
import { facteurSite } from './amenagement.ts';
import { facteurTerminal } from './installes.ts';
import { facteurPari } from './avantmatch.ts';
import { facteurKicker, facteurPompe } from './mains.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Produit } from './buvette.ts';
import { meteoDu } from './coupes.ts';
import { effetGeste } from './gestes.ts';
import { inscrireEnfants } from './jeunes.ts';
import { assurerPlaces } from './places.ts';
import { enPro } from './grandclub.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type ThemeFresque = 'ecusson' | 'joueurs' | 'village' | 'tribune';
export const FRESQUES: Record<ThemeFresque, { nom: string; mot: string }> = {
  ecusson: { nom: 'L’écusson', mot: 'Les couleurs du club en grand. Personne ne pourra dire qu’il s’est trompé de stade.' },
  joueurs: { nom: 'Les joueurs', mot: 'Onze silhouettes en maillot. Chacun jure y reconnaître son époque.' },
  village: { nom: 'Le clocher', mot: 'Les toits et le clocher au soleil couchant. Même le bourgmestre est venu voir.' },
  tribune: { nom: 'La tribune', mot: 'Des écharpes levées et des bras en l’air. Ils se sont peints eux-mêmes, en plus minces.' },
};
export type MotifSieges = 'rangs' | 'uni' | 'bandes' | 'damier';
export const SIEGES: Record<MotifSieges, string> = { rangs: 'Par rangs', uni: 'Unis', bandes: 'En bandes', damier: 'En damier' };
export type CouleurToit = 'gris' | 'club' | 'second';
export const TOITS: Record<CouleurToit, string> = { gris: 'Gris', club: 'Couleur du club', second: 'Seconde couleur' };
export interface Tribunes { sieges: MotifSieges; toit: CouleurToit; murs: boolean; nom: boolean }
export const TRIBUNES_DEPART: Tribunes = { sieges: 'rangs', toit: 'gris', murs: false, nom: false };
export interface Terrasse { tables: number; parasols: boolean; barbecue: boolean }
export type IdFete = 'kermesse' | 'carnaval' | 'noel';
export type StandFete = 'bar' | 'jeux' | 'parade';

export interface Decor {
  jeux?: string;
  terrasse?: Terrasse;
  fresque?: { theme: ThemeFresque; date: string };
  tribunes?: Tribunes;
  /** Dernière fête où le club a tenu un stand (« kermesse:2026 »). */
  stand?: { cle: string; quoi: StandFete };
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const decor = (p: Partie): Decor => (p.decor ??= {});
/** Un grand club aménage pour bien plus de monde. */
const taille = (p: Partie) => Math.max(1, Math.sqrt(ECHELLE[niveau(p)]!.spect / 45));
const rond = (x: number) => Math.round(x / 10) * 10;

export const TABLES_MAX = 6;
export const prixJeux = (p: Partie): number => rond(3_200 * taille(p));
export const prixTable = (p: Partie): number => rond(180 * taille(p));
export const prixParasols = (p: Partie): number => rond(420 * taille(p));
export const prixBarbecue = (p: Partie): number => rond(650 * taille(p));
export const prixFresque = (p: Partie): number => rond(250 * taille(p));
export function prixTribunes(p: Partie, t: Tribunes): number {
  const a = p.decor?.tribunes ?? TRIBUNES_DEPART, places = assurerPlaces(p).assises;
  let c = 0;
  if (t.sieges !== a.sieges || t.nom !== a.nom) c += Math.max(200, places * 4);
  if (t.toit !== a.toit) c += Math.max(300, places * 3);
  if (t.murs !== a.murs) c += Math.max(150, places * 1.5);
  return rond(c);
}
const manque = (n: number): Resultat => ({ ok: false, texte: `Il faut ${n.toLocaleString('fr-BE')} € en caisse.` });

export function installerJeux(p: Partie): Resultat {
  const d = decor(p), c = prixJeux(p);
  if (d.jeux) return { ok: false, texte: 'Le club a déjà sa plaine de jeux.' };
  if (!peutPayer(p, c)) return manque(c);
  mouvement(p, 'travaux', -c);
  d.jeux = p.date;
  const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 2);
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'La plaine de jeux est ouverte. Le toboggan affiche déjà complet.' });
  return { ok: true, texte: 'La plaine de jeux est posée. Les parents n’ont plus d’excuse pour partir à la mi-temps.' };
}

export function ajouterTerrasse(p: Partie, quoi: 'table' | 'parasols' | 'barbecue'): Resultat {
  const t = decor(p).terrasse ?? { tables: 0, parasols: false, barbecue: false };
  if (quoi === 'table' ? t.tables >= TABLES_MAX : t[quoi]) return { ok: false, texte: quoi === 'table' ? 'La terrasse est pleine.' : 'C’est déjà installé.' };
  if (quoi === 'parasols' && !t.tables) return { ok: false, texte: 'Il faut d’abord une table à mettre à l’ombre.' };
  const c = quoi === 'table' ? prixTable(p) : quoi === 'parasols' ? prixParasols(p) : prixBarbecue(p);
  if (!peutPayer(p, c)) return manque(c);
  mouvement(p, 'matériel', -c);
  if (quoi === 'table') t.tables++; else t[quoi] = true;
  decor(p).terrasse = t;
  return { ok: true, texte: quoi === 'table' ? 'Une table de plus en terrasse.' : quoi === 'parasols' ? 'Les parasols sont ouverts. Il reste à commander le soleil.' : 'Le barbecue est en place. Trois bénévoles se disputent déjà les pinces.' };
}

/** Ce que la terrasse ajoute aux ventes selon le temps : beaucoup au soleil d'été, rien sous la pluie. */
export function effetTerrasse(p: Partie, date = p.date): number {
  const t = p.decor?.terrasse; if (!t || (!t.tables && !t.barbecue)) return 0;
  const { type, temperature } = meteoDu(p, date);
  if (type === 'pluie' || type === 'neige' || type === 'froid') return 0;
  const chaleur = Math.max(0, Math.min(1, (temperature - 6) / 12)), ciel = type === 'soleil' ? 1 : type === 'nuages' ? 0.4 : 0.15;
  return ciel * chaleur * (t.tables * 0.025 + (t.parasols ? 0.05 : 0) + (t.barbecue ? 0.08 : 0));
}

/** Multiplicateur des ventes d'un produit : les familles qui restent, et la terrasse. */
export function facteurDecor(p: Partie, x: Produit): number {
  const place = facteurSite(p) * facteurTerminal(p) * facteurPompe(p) * facteurKicker(p) * facteurPari(p), d = p.decor; if (!d) return place;
  const jeux = d.jeux ? (x === 'soft' || x === 'cafe' || x === 'snack' ? 0.12 : 0.03) : 0;
  return (1 + jeux + effetTerrasse(p) * (x === 'cafe' ? 0.5 : 1)) * place;
}

export function peindreFresque(p: Partie, theme: ThemeFresque): Resultat {
  const d = decor(p), s = assurerSupporters(p), c = prixFresque(p);
  if (d.fresque?.theme === theme) return { ok: false, texte: 'C’est déjà le thème de la fresque.' };
  if (d.fresque && addDays(d.fresque.date, 330) > p.date) return { ok: false, texte: 'La peinture est encore fraîche : laissez-leur leur fresque au moins une saison.' };
  if (s.humeur < 35) return { ok: false, texte: 'Les supporters sont trop fâchés pour vous offrir un week-end de peinture.' };
  if (!peutPayer(p, c)) return manque(c);
  mouvement(p, 'supporters', -c);
  d.fresque = { theme, date: p.date };
  s.humeur = clamp(s.humeur + effetGeste(p, 'fresque', 5));
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'Les supporters ont peint une fresque au stade : deux jours de travail, quatre pots renversés.' });
  return { ok: true, texte: FRESQUES[theme].mot };
}

export function peindreTribunes(p: Partie, t: Tribunes): Resultat {
  if (!assurerPlaces(p).assises) return { ok: false, texte: 'Il faut d’abord une tribune avec des sièges.' };
  const c = prixTribunes(p, t);
  if (!c) return { ok: false, texte: 'Rien ne change.' };
  if (!peutPayer(p, c)) return manque(c);
  mouvement(p, 'travaux', -c);
  decor(p).tribunes = { ...t };
  const s = assurerSupporters(p); s.humeur = clamp(s.humeur + effetGeste(p, 'tribunes', 3));
  return { ok: true, texte: t.nom ? 'Le nom du club se lit dans les sièges. Tant que la tribune n’est pas pleine, au moins.' : 'Les tribunes sont repeintes à vos couleurs.' };
}

/* ---------- Le village en fête ---------- */
export interface Fete { id: IdFete; nom: string; de: string; a: string; cle: string }
export const NOMS_FETES: Record<IdFete, string> = { kermesse: 'La kermesse', carnaval: 'Le carnaval', noel: 'Le marché de Noël' };

/** Dimanche de Pâques (calendrier grégorien). */
export function paques(annee: number): string {
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${annee}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}
function fetesDe(p: Partie, annee: number): Fete[] {
  const samedi = (d: string) => { let x = d; while (weekday(x) !== 6) x = addDays(x, 1); return x; };
  // Chaque village a sa date, la même tous les ans.
  const k = samedi(addDays(`${annee}-07-18`, 7 * Rng.fromSeed(`kermesse:${p.seed}:${p.clubId}`).int(0, 8))), n = samedi(`${annee}-12-08`), c = addDays(paques(annee), -49);
  const f = (id: IdFete, de: string, a: string): Fete => ({ id, nom: NOMS_FETES[id], de, a, cle: `${id}:${annee}` });
  return [f('carnaval', c, addDays(c, 2)), f('kermesse', k, addDays(k, 2)), f('noel', addDays(n, -1), addDays(n, 1))];
}
export function feteDuJour(p: Partie, date = p.date): Fete | null {
  return fetesDe(p, Number(date.slice(0, 4))).find((x) => date >= x.de && date <= x.a) ?? null;
}
export function prochaineFete(p: Partie): Fete {
  const y = Number(p.date.slice(0, 4));
  return [...fetesDe(p, y), ...fetesDe(p, y + 1)].find((x) => x.a >= p.date)!;
}
export const STANDS: Record<StandFete, { nom: string; effet: string }> = {
  bar: { nom: 'Tenir le bar', effet: 'De l’argent pour la caisse' },
  jeux: { nom: 'Tirs au but pour les enfants', effet: 'De nouveaux petits joueurs' },
  parade: { nom: 'Défiler aux couleurs du club', effet: 'Des supporters fiers' },
};
const BRAS = 4;
export const standTenu = (p: Partie, f: Fete): StandFete | null => (p.decor?.stand?.cle === f.cle ? p.decor.stand.quoi : null);
/** Tenir un stand à la fête : une seule fois, un seul choix. */
export function tenirStand(p: Partie, quoi: StandFete): Resultat {
  const f = feteDuJour(p); if (!f) return { ok: false, texte: 'Le village n’est pas en fête aujourd’hui.' };
  if (standTenu(p, f)) return { ok: false, texte: 'Le club tient déjà son stand.' };
  const v = assurerVie(p), dispo = v.benevoles.filter((b) => b.motivation >= 35).sort((a, b) => b.motivation - a.motivation).slice(0, BRAS);
  if (!enPro(p) && dispo.length < BRAS) return { ok: false, texte: `Il faut ${BRAS} bénévoles motivés, vous en avez ${dispo.length}.` };
  const rng = Rng.fromSeed(`stand:${p.seed}:${f.cle}:${quoi}`), s = assurerSupporters(p);
  decor(p).stand = { cle: f.cle, quoi };
  for (const b of dispo) b.motivation = clamp(b.motivation - 3);
  v.commune.relation = clamp(v.commune.relation + 2);
  if (quoi === 'bar') {
    const g = rond((220 + rng.next() * 200) * taille(p));
    mouvement(p, 'événements', g);
    return { ok: true, texte: `Le bar du club n’a pas désempli : ${g.toLocaleString('fr-BE')} € pour la caisse.` };
  }
  if (quoi === 'jeux') {
    const n = inscrireEnfants(p, rng.int(2, 5));
    s.humeur = clamp(s.humeur + 1);
    return { ok: true, texte: n ? `Une file d’enfants toute la journée, et ${n} veulent s’inscrire au club. Votre gardien, lui, a pris quarante buts.` : 'Une file d’enfants toute la journée, mais vos équipes de jeunes sont complètes.' };
  }
  s.humeur = clamp(s.humeur + effetGeste(p, 'parade', 5));
  s.noyau = Math.round(s.noyau * 1.01) + 1;
  return { ok: true, texte: 'Maillots, écharpes et tambour : le club a traversé la fête en chantant. Assez juste, de loin.' };
}

export function decorJour(p: Partie): void {
  const f = feteDuJour(p);
  if (f && f.de === p.date) p.nouvelles.push({ date: p.date, type: 'club', texte: f.id === 'carnaval' ? 'C’est carnaval : les chars passent devant le stade.' : f.id === 'kermesse' ? 'La kermesse s’installe à côté du stade. La grande roue tourne déjà.' : 'Le marché de Noël ouvre à côté du stade. Ça sent la cannelle jusqu’au vestiaire.' });
}
