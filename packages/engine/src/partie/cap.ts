/**
 * Voir loin : un cap à cinq ans jugé chaque été, dix jetons de budget à répartir entre quatre bocaux, les ficelles qui relient
 * une décision à ce qu'elle a changé, et le film du club, trimestre après trimestre. Sans cap ni budget, rien n'est perdu.
 */
import { daysBetween } from '../world/dates.ts';
import { ACQUIS, aDeja, argentMensuel, bouger, MENSUELS, petit, type Mensuel } from './acquis.ts';
import { assurerJeunes } from './jeunes.ts';
import { assurerPlaces } from './places.ts';
import { assurerStade, INSTALLATIONS } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Decor } from './decor.ts';
import type { Partie } from './types.ts';
import { debutDeMois, mouvement, niveau, peutPayer, type Categorie, type Resultat } from './vie.ts';

const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;

export type Cap = 'monter' | 'ecole' | 'stade' | 'village';
export type Bocal = 'equipe' | 'jeunes' | 'stade' | 'fetes';
export interface EtatCap {
  cap?: { quoi: Cap; debut: number; base: number; /** Ce qu'on a jugé, été après été. */ etapes: { annee: number; but: number; fait: number; tenu: boolean }[]; fini?: true };
  /** Les bornes peintes devant le stade, une par été tenu. */
  bornes: number;
  budget?: { annee: number; jetons: Record<Bocal, number>; payes: Record<Bocal, number>; sautes: number; bouge?: string };
  images: ImageClub[];
}
export interface ImageClub { date: string; inst: number[]; assises: number; debout: number; serie: string; niveau: number; pose: { padel: 'maisons' | 'champ' | null; mur: boolean; citerne: boolean; solaire: boolean; cameras: boolean; local: boolean }; decor?: Decor }
export const voirLoin = (p: Partie): EtatCap => (p.cap ??= { bornes: 0, images: [] });

/* ---------- Le cap à cinq ans ---------- */
export const ANS_CAP = 5;
export const CAPS: Record<Cap, { nom: string; effet: string; unite: string; elan: Mensuel; force: number }> = {
  monter: { nom: 'Jouer plus haut', effet: 'Un vestiaire porté par l’envie', unite: 'e place', elan: 'vestiaire', force: .7 },
  ecole: { nom: 'L’école du village', effet: 'Des jeunes mieux formés chaque mois', unite: 'enfants', elan: 'jeunes', force: .6 },
  stade: { nom: 'Un stade qui nous ressemble', effet: 'Un terrain qui tient mieux', unite: 'marches', elan: 'terrain', force: 1.2 },
  village: { nom: 'Un club plein le dimanche', effet: 'Des supporters plus patients', unite: 'fidèles', elan: 'supporters', force: .7 },
};
const enfants = (p: Partie): number => assurerJeunes(p).equipes.reduce((n, e) => n + e.enfants, 0);
/** Le rang dans toute la pyramide : une division vaut vingt places. */
const rang = (p: Partie, pos?: number, l = niveau(p)): number => (l - 1) * 20 + (pos ?? Math.round((p.pyramid.series[p.seriesId]!.clubIds.length + 1) / 2));
export function mesureCap(p: Partie, c: Cap): number {
  if (c === 'monter') { const h = p.historique.at(-1); return h ? rang(p, h.position, h.level) : rang(p); }
  if (c === 'ecole') return enfants(p); if (c === 'village') return Math.round(assurerSupporters(p).noyau);
  const s = assurerStade(p); return INSTALLATIONS.reduce((n, i) => n + s.installations[i].niveau * 10 + Math.round(s.installations[i].etat / 10), 0) + Object.values(s.equipements ?? {}).filter(Boolean).length * 4;
}
/** Le but de l'été n (1 à 5), à partir de la base prise le jour du départ. */
export const butCap = (c: Cap, base: number, n: number): number => (c === 'monter' ? Math.max(1, base - n * 4) : c === 'ecole' ? Math.ceil(base * (1 + .05 * n) + n) : c === 'village' ? Math.ceil(base * (1 + .06 * n)) : Math.min(150, base + n * 5));
const atteint = (c: Cap, fait: number, but: number): boolean => (c === 'monter' ? fait <= but : fait >= but);
export function direBut(p: Partie, c: Cap, v: number): string { if (c !== 'monter') return c === 'stade' ? `${v} points d’état du stade` : `${v} ${CAPS[c].unite}`; const l = Math.floor((v - 1) / 20) + 1, pos = v - (l - 1) * 20, s = Object.values(p.pyramid.series).find((x) => x.level === l); return `${pos === 1 ? '1er' : `${pos}e`} en ${s?.name.replace(/ [A-Z]$/, '') ?? 'division'}`; }
export const capOuvert = (p: Partie): boolean => !p.cap?.cap || !!p.cap.cap.fini;
export function fixerCap(p: Partie, c: Cap): Resultat {
  const x = voirLoin(p); if (x.cap && !x.cap.fini && x.cap.quoi === c) return NON; const change = x.cap && !x.cap.fini; if (change) { bouger(p, 'comite', -4); bouger(p, 'reputation', -2); }
  x.cap = { quoi: c, debut: p.pyramid.year, base: c === 'monter' && !p.historique.length ? rang(p) : mesureCap(p, c), etapes: [] };
  return { ok: true, texte: change ? 'Le comité a soupiré, puis il a déplacé la punaise. Cinq ans repartent.' : `${CAPS[c].nom}. C’est écrit sur le mur, au feutre qui ne s’efface pas.` };
}
/** Le deux juillet : on se retourne sur l'année. */
function jugerCap(p: Partie): void {
  const c = p.cap?.cap; if (!c || c.fini || p.pyramid.year <= c.debut || c.etapes.at(-1)?.annee === p.pyramid.year) return;
  const n = c.etapes.length + 1, but = butCap(c.quoi, c.base, n), fait = mesureCap(p, c.quoi), tenu = atteint(c.quoi, fait, but); c.etapes.push({ annee: p.pyramid.year, but, fait, tenu });
  if (tenu) { p.cap!.bornes = Math.min(10, p.cap!.bornes + 1); bouger(p, 'comite', 6); bouger(p, 'reputation', 2); } else bouger(p, 'comite', -2);
  p.nouvelles.push({ date: p.date, type: 'saison', texte: tenu ? `Cap tenu, année ${n} : ${direBut(p, c.quoi, fait)}. Une borne de plus devant le stade.` : `Cap manqué, année ${n} : ${direBut(p, c.quoi, fait)}, il fallait ${direBut(p, c.quoi, but)}.` });
  if (n >= ANS_CAP) { c.fini = true; const k = c.etapes.filter((e) => e.tenu).length; bouger(p, 'reputation', k * 2); bouger(p, 'supporters', k * 2); p.nouvelles.push({ date: p.date, type: 'club', texte: `Cinq ans ont passé : ${k} été${k > 1 ? 's' : ''} sur cinq dans le bon sens.` }); }
}
/** L'élan : un petit mieux chaque mois, un peu plus fort à chaque été tenu. */
export const elanCap = (p: Partie): number => { const c = p.cap?.cap; if (!c || c.fini) return 0; const e = c.etapes.at(-1); return e && !e.tenu ? 0 : CAPS[c.quoi].force * (1 + Math.min(3, c.etapes.filter((x) => x.tenu).length) * .35); };

/* ---------- Les dix jetons ---------- */
export const JETONS = 10;
export const BOCAUX: Record<Bocal, { nom: string; effet: string; cat: Categorie }> = {
  equipe: { nom: 'L’équipe', effet: 'Le moral du vestiaire', cat: 'matériel' }, jeunes: { nom: 'Les jeunes', effet: 'Le niveau et les inscriptions', cat: 'jeunes' },
  stade: { nom: 'Le stade', effet: 'Tout s’use moins vite', cat: 'frais fixes' }, fetes: { nom: 'Les fêtes', effet: 'Supporters et bénévoles', cat: 'événements' },
};
export const LISTE_BOCAUX = Object.keys(BOCAUX) as Bocal[];
/** Ce que vaut un jeton, chaque mois. */
export const valeurJeton = (p: Partie): number => petit(p, 15);
export const budgetDe = (p: Partie) => (p.cap?.budget?.annee === p.pyramid.year ? p.cap.budget : null);
export const budgetAFaire = (p: Partie): boolean => { const m = p.date.slice(5); return !budgetDe(p) && m >= '07-03' && m <= '09-30'; };
export function fixerBudget(p: Partie, j: Record<Bocal, number>): Resultat {
  const l = LISTE_BOCAUX.map((k) => j[k]); if (l.some((n) => n < 0 || n > JETONS || !Number.isInteger(n)) || l.reduce((a, n) => a + n, 0) > JETONS) return NON; const b = budgetDe(p);
  if (b) { const ecart = LISTE_BOCAUX.reduce((n, k) => n + Math.abs(b.jetons[k] - j[k]), 0); if (!ecart) return { ok: false, texte: 'Rien n’a bougé.' }; if (b.bouge && daysBetween(b.bouge, p.date) < 28) return { ok: false, texte: 'Le trésorier demande un mois entre deux changements.' }; const perd = LISTE_BOCAUX.filter((k) => j[k] < b.jetons[k]); b.jetons = { ...j }; b.bouge = p.date; for (const k of perd) toucher(p, k, -1.2); return { ok: true, texte: perd.length ? `Le bocal « ${BOCAUX[perd[0]!].nom.toLowerCase()} » a tinté en se vidant. On l’a entendu jusqu’au vestiaire.` : 'Le trésorier a refermé les bocaux. Il a recompté, pour lui.' }; }
  voirLoin(p).budget = { annee: p.pyramid.year, jetons: { ...j }, payes: { equipe: 0, jeunes: 0, stade: 0, fetes: 0 }, sautes: 0, bouge: p.date }; const n = l.reduce((a, x) => a + x, 0);
  return { ok: true, texte: `${n} jeton${n > 1 ? 's' : ''} : ${euros(n * valeurJeton(p))} par mois jusqu’en juin. Les bocaux sont sur l’étagère, personne n’y touche.` };
}
/** Un bocal agit : le premier jeton compte plus que le sixième. */
function toucher(p: Partie, k: Bocal, x: number): void {
  if (k === 'equipe') bouger(p, 'vestiaire', x); else if (k === 'fetes') { bouger(p, 'supporters', x); bouger(p, 'benevoles', x * .8); }
  else if (k === 'jeunes') { bouger(p, 'jeunes', x * .8); if (x >= 1) bouger(p, 'enfants', 1); }
  else { const s = assurerStade(p); for (const i of INSTALLATIONS) { const y = s.installations[i]; y.etat = Math.max(0, Math.min(100, y.etat + x * 1.1)); } }
}
export const forceBocal = (n: number): number => (n <= 0 ? -.3 : Math.round(Math.sqrt(n) * .75 * 100) / 100);
function payerBudget(p: Partie): void {
  const b = budgetDe(p); if (!b || b.bouge === p.date) return; const v = valeurJeton(p), total = LISTE_BOCAUX.reduce((n, k) => n + b.jetons[k], 0) * v; if (!total) return;
  if (!peutPayer(p, total)) { b.sautes++; if (b.sautes === 1) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le trésorier n’a pas pu remplir les bocaux ce mois-ci.' }); return; }
  for (const k of LISTE_BOCAUX) { if (b.jetons[k]) { mouvement(p, BOCAUX[k].cat, -b.jetons[k] * v); b.payes[k] += b.jetons[k] * v; } toucher(p, k, forceBocal(b.jetons[k])); }
}

/* ---------- Les ficelles ---------- */
export interface Ficelle { id: string; date: string; quoi: string; choix: string; effets: { texte: string; sens: 1 | -1 | 0 }[] }
export function ficelles(p: Partie, n = 6): Ficelle[] {
  const l: Ficelle[] = [];
  for (const x of p.acquis ?? []) {
    const f = ACQUIS[x.id], total = Math.round(x.total ?? 0), par = argentMensuel(p, x), mois = Object.entries(f.mois ?? {}) as [Mensuel, number][];
    l.push({ id: `a:${x.id}:${x.depuis}`, date: x.depuis, quoi: x.origine, choix: f.nom, effets: [...(total ? [{ texte: `${total > 0 ? '+' : '−'}${euros(Math.abs(total))} depuis`, sens: total > 0 ? 1 as const : -1 as const }] : par ? [{ texte: `${par > 0 ? '+' : '−'}${euros(Math.abs(par))} par mois`, sens: par > 0 ? 1 as const : -1 as const }] : []), ...mois.slice(0, 2).map(([k, v]) => ({ texte: `${MENSUELS[k]} ${v > 0 ? 'en hausse' : 'en baisse'}`, sens: v > 0 ? 1 as const : -1 as const })), ...(x.fin ? [{ texte: !x.raison || x.raison.startsWith('C’était prévu') ? 'Terminé comme convenu' : x.raison, sens: 0 as const }] : [])] });
  }
  for (const q of p.courrier?.lettres ?? []) if (q.reponse !== undefined && q.resultat) { const suite = p.courrier!.lettres.filter((y) => y.origine?.date === q.date || (y.origine && q.objet.startsWith(y.origine.objet))); l.push({ id: `l:${q.id}`, date: q.date, quoi: q.objet.replace(/ \[.*\]$/, ''), choix: q.choix[q.reponse] ?? '', effets: [{ texte: q.resultat, sens: 0 }, ...suite.slice(0, 1).map((y) => ({ texte: `Plus tard : ${y.objet.replace(/ \[.*\]$/, '')}`, sens: 0 as const }))] }); }
  for (const d of p.comite?.decisions ?? []) if (d.adopte && !d.ouvre) l.push({ id: `c:${d.date}:${d.titre}`, date: d.date, quoi: 'Voté au comité', choix: d.titre, effets: [{ texte: `${d.pour} pour, ${d.contre} contre`, sens: 0 }] });
  const c = p.cap?.cap; if (c) l.push({ id: 'cap', date: `${c.debut}-07-02`, quoi: 'Le cap à cinq ans', choix: CAPS[c.quoi].nom, effets: [{ texte: `${c.etapes.filter((e) => e.tenu).length} été(s) tenu(s) sur ${c.etapes.length}`, sens: c.etapes.at(-1)?.tenu === false ? -1 : 1 }, ...(elanCap(p) ? [{ texte: `${MENSUELS[CAPS[c.quoi].elan]} en hausse`, sens: 1 as const }] : [])] });
  const b = budgetDe(p); if (b) { const k = [...LISTE_BOCAUX].sort((x, y) => b.jetons[y] - b.jetons[x])[0]!, bas = LISTE_BOCAUX.find((x) => !b.jetons[x]); l.push({ id: 'budget', date: `${b.annee}-07-03`, quoi: 'Les dix jetons', choix: `Surtout ${BOCAUX[k].nom.toLowerCase()}`, effets: [{ texte: `${euros(b.payes[k])} versés`, sens: 1 }, ...(bas ? [{ texte: `${BOCAUX[bas].nom} : bocal vide`, sens: -1 as const }] : [])] }); }
  // Une chose vécue vaut mieux que deux votes : on garde ce qui a le plus de suites, puis le plus récent.
  return l.filter((x) => x.effets.length).sort((x, y) => y.effets.length - x.effets.length || (y.date < x.date ? -1 : 1)).slice(0, n).sort((x, y) => (x.date < y.date ? -1 : 1));
}

/* ---------- Le film ---------- */
export const IMAGES_MAX = 60;
export function imageDuClub(p: Partie): ImageClub {
  const s = assurerStade(p), pl = assurerPlaces(p); return { date: p.date, inst: INSTALLATIONS.map((i) => s.installations[i].niveau), assises: pl.assises, debout: pl.debout, serie: p.pyramid.series[p.seriesId]!.name, niveau: niveau(p), pose: { padel: p.installes?.padel?.place ?? null, mur: !!p.installes?.padel?.mur, citerne: aDeja(p, 'citerne'), solaire: !!p.commune?.energie.solaire, cameras: !!p.protege?.cameras, local: !!p.kop?.local }, ...(p.decor ? { decor: JSON.parse(JSON.stringify(p.decor)) as Decor } : {}) };
}
const pareil = (a: ImageClub, b: ImageClub): boolean => { const f = ({ date: _, ...x }: ImageClub) => JSON.stringify(x); return f(a) === f(b); };
export function prendreImage(p: Partie): void { const l = voirLoin(p).images, x = imageDuClub(p), d = l.at(-1); if (d?.date === p.date) return; if (d && pareil(d, x) && daysBetween(d.date, p.date) < 300) return; l.push(x); if (l.length > IMAGES_MAX) l.splice(1, 1); }
export const filmPret = (p: Partie): boolean => (p.cap?.images.length ?? 0) >= 2 || ((p.cap?.images.length ?? 0) === 1 && !pareil(p.cap!.images[0]!, imageDuClub(p)));
export const leFilm = (p: Partie): ImageClub[] => { const l = p.cap?.images ?? [], x = imageDuClub(p); return l.length && pareil(l.at(-1)!, x) ? l : [...l, x]; };

/* ---------- Au fil des mois ---------- */
export function capJour(p: Partie): void {
  if (!p.cap?.images.length) prendreImage(p); if (p.date.slice(5) === '07-02') jugerCap(p); if (!debutDeMois(p.date)) return; prendreImage(p); payerBudget(p); const c = p.cap?.cap, e = elanCap(p); if (c && e) bouger(p, CAPS[c.quoi].elan, e);
}
