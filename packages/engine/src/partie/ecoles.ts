/**
 * Autour de l'école des jeunes : l'album d'autocollants vendu dans les commerces, l'éveil au ballon dès trois ans, l'école des filles
 * et celle des gardiens. Rien ne s'ouvre tout seul, et rien n'est perdu si le président préfère s'en passer.
 */
import { niveauMarche } from './mercato.ts';
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player } from '../world/types.ts';
import { ageGamin, assurerGamins, catGamin } from './gamins.ts';
import { effetGeste } from './gestes.ts';
import { selonClub } from './grandclub.ts';
import { assurerJeunes, inscrireEnfants, totalEnfants } from './jeunes.ts';
import { jourDeMatch } from './mots.ts';
import { section } from './sections.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { habitant } from './village.ts';

export type GenreVignette = 'blason' | 'stade' | 'joueur' | 'coach' | 'gamin' | 'ancien' | 'president';
export interface Vignette { genre: GenreVignette; nom: string; id?: string }
export type PapierAlbum = 'simple' | 'beau';
export type LieuAlbum = 'librairie' | 'boulangerie' | 'superette';
export interface EtatAlbum { annee: number; lance: string; papier: PapierAlbum; ou: LieuAlbum; vignettes: Vignette[]; /** Combien on en a de chaque. */ jeu: number[]; pochettes: number; ouvertes: number; recette: number; echange?: string; fini?: string }
export type AtoutFilles = 'vestiaire' | 'maillots' | 'entraineuse';
export interface EtatEcoles {
  album?: EtatAlbum; albums?: { annee: number; complet: boolean }[];
  eveil?: { depuis: string; enfants: number; derniere?: string };
  filles?: { depuis: string; joueuses: number; atouts: AtoutFilles[]; record: number; derniere?: string };
  gants?: { depuis: string; eleves: number; niveau: number; derniere?: string };
}
export const assurerEcoles = (p: Partie): EtatEcoles => (p.ecoles ??= {});
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: '' }, PAS_DE_SOUS: Resultat = { ok: false, texte: 'La caisse ne suit pas.' };
const plaire = (p: Partie, cle: string, gain: number) => { const c = assurerVie(p).commune; c.relation = clamp(c.relation + effetGeste(p, cle, gain)); };
const enSaison = (d: string) => { const m = d.slice(5, 7); return m >= '09' || (m >= '02' && m <= '05'); };

/* ---------------------------------------------------------------- l'album d'autocollants */

export const VIGNETTES_ALBUM = 18, PAR_POCHETTE = 5, SEMAINES_ALBUM = 10;
const taillePublic = (p: Partie) => totalEnfants(assurerJeunes(p)) + 0.25 * (assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect);
export const PAPIERS: Record<PapierAlbum, { nom: string; note: string }> = { simple: { nom: 'Le papier simple', note: 'Agrafé, vite plié' }, beau: { nom: 'La belle couverture', note: 'Celle qu’on garde trente ans' } };
export function lieuxAlbum(p: Partie): Record<LieuAlbum, { nom: string; note: string }> {
  return selonClub(p, { librairie: { nom: 'La librairie', note: 'Ouvre à six heures' }, boulangerie: { nom: 'La boulangerie', note: 'Une file tous les dimanches' }, superette: { nom: 'La supérette', note: 'Du passage, une grosse part' } },
    { librairie: { nom: 'Les librairies', note: 'Partout en ville' }, boulangerie: { nom: 'Les boulangeries', note: 'Une file tous les dimanches' }, superette: { nom: 'Les supermarchés', note: 'Du passage, une grosse part' } });
}
export const prixAlbum = (p: Partie, x: PapierAlbum): number => Math.round((120 + taillePublic(p) * 2.3) * (x === 'beau' ? 1.55 : 1) / 10) * 10;
export const albumPossible = (p: Partie): boolean => (p.date.slice(5, 7) === '10' || p.date.slice(5, 7) === '11') && !jourDeMatch(p) && p.ecoles?.album?.annee !== p.pyramid.year && (p.squads[p.clubId] ?? []).length >= 11;
export function lancerAlbum(p: Partie, papier: PapierAlbum, ou: LieuAlbum): Resultat {
  if (!albumPossible(p)) return NON; const x = prixAlbum(p, papier); if (!peutPayer(p, x)) return PAS_DE_SOUS; mouvement(p, 'événements', -x);
  const e = assurerEcoles(p), c = p.pyramid.clubs[p.clubId]!, onze = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j).sort((a, b) => playerAbility(b) - playerAbility(a)), gk = onze.filter((j) => j.position === 'GK').slice(0, 1), autres = onze.filter((j) => j.position !== 'GK').slice(0, 12 - gk.length), g = assurerGamins(p).liste.slice(0, 2);
  const v: Vignette[] = [{ genre: 'blason', nom: c.name }, { genre: 'stade', nom: selonClub(p, 'Le terrain', 'Le stade') }, ...[...gk, ...autres].map((j) => ({ genre: 'joueur' as const, nom: `${j.firstName} ${j.lastName}`, id: j.id })), ...g.map((q) => ({ genre: 'gamin' as const, nom: `${q.prenom} ${q.nom}`, id: q.id })), { genre: 'ancien', nom: habitant(p, 'ancien').nom }]; while (v.length < VIGNETTES_ALBUM - 1) v.push({ genre: 'blason', nom: `Écusson ${v.length}` }); v.length = VIGNETTES_ALBUM - 1; v.push({ genre: 'president', nom: p.president.nom });
  if (e.album) (e.albums ??= []).push({ annee: e.album.annee, complet: !!e.album.fini });
  e.album = { annee: p.pyramid.year, lance: p.date, papier, ou, vignettes: v, jeu: v.map(() => 0), pochettes: 2, ouvertes: 0, recette: 0 };
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'L’album d’autocollants du club est sorti. À la récré, on échange déjà un gardien contre deux défenseurs.' });
  return { ok: true, texte: 'Les cartons sont arrivés. On vous a gardé deux pochettes sous le comptoir.' };
}
/** Le président est tiré comme les autres. Tout le monde jure le contraire. */
const POIDS = (i: number) => (i === VIGNETTES_ALBUM - 1 ? 0.3 : 1);
export function ouvrirPochette(p: Partie): number[] {
  const a = p.ecoles?.album; if (!a || a.pochettes < 1) return []; const r = Rng.fromSeed(`pochette:${p.seed}:${a.annee}:${a.ouvertes}`), l: number[] = [], tot = a.vignettes.reduce((s, _, i) => s + POIDS(i), 0);
  while (l.length < PAR_POCHETTE) { let t = r.next() * tot, i = 0; while (i < a.vignettes.length - 1 && (t -= POIDS(i)) > 0) i++; if (!l.includes(i)) l.push(i); }
  a.pochettes--; a.ouvertes++; for (const i of l) a.jeu[i]!++; finir(p, a); return l;
}
function finir(p: Partie, a: EtatAlbum) { if (a.fini || a.jeu.some((n) => !n)) return; a.fini = p.date; plaire(p, 'album', 2); for (const g of assurerGamins(p).liste) g.envie = clamp(g.envie + 6); p.nouvelles.push({ date: p.date, type: 'club', texte: 'Votre album est complet. Les enfants du club ont vérifié chaque page, deux fois.' }); }
export const manquantesAlbum = (a: EtatAlbum): number[] => a.jeu.flatMap((n, i) => (n ? [] : [i]));
/** Un enfant propose un échange, une fois par semaine : il demande un de vos doubles et en montre deux à lui. */
export function echangeAlbum(p: Partie): { nom: string; fille: boolean; veut: number; offre: [number, number]; dit: string } | null {
  const a = p.ecoles?.album; if (!a || a.fini || (a.echange && daysBetween(a.echange, p.date) < 6)) return null; const m = manquantesAlbum(a), d = a.jeu.flatMap((n, i) => (n > 1 ? [i] : [])); if (!m.length || !d.length) return null;
  const r = Rng.fromSeed(`echange:${p.seed}:${a.annee}:${a.ouvertes}:${a.echange ?? ''}`), l = assurerGamins(p).liste, g = l.length ? r.pick(l) : null, un = r.pick(m), reste = m.filter((x) => x !== un), deux = reste.length ? r.pick(reste) : r.pick(d);
  return { nom: g?.prenom ?? 'Un petit', fille: !!g?.fille, veut: r.pick(d), offre: r.chance(0.5) ? [un, deux] : [deux, un], dit: r.pick(['« J’ai un truc pour vous. Sous la table. »', '« Celui-là, il en vaut deux. Mais ça va, c’est vous. »', '« Papa dit que je me fais avoir. Papa a rien compris. »']) };
}
export function troquer(p: Partie, k: 0 | 1): Resultat { const a = p.ecoles?.album, x = echangeAlbum(p); if (!a || !x) return NON; const i = x.offre[k], neuf = !a.jeu[i]; a.jeu[x.veut]!--; a.jeu[i]!++; a.echange = p.date; finir(p, a); return { ok: true, texte: a.fini ? 'La dernière. Vous la collez de travers, tellement vos mains tremblent.' : neuf ? `« Affaire conclue. » ${x.fille ? 'Elle' : 'Il'} crache dans sa main. Vous aussi, du coup.` : `Encore un double. ${x.fille ? 'Elle' : 'Il'} court déjà raconter ça aux autres.` }; }

/* ---------------------------------------------------------------- l'éveil dès trois ans */

export const PRIX_EVEIL = 350, COTISATION_EVEIL = 60, MANCHES_EVEIL = 3;
export const eveilOuvrable = (p: Partie): boolean => !p.ecoles?.eveil;
export function ouvrirEveil(p: Partie): Resultat { if (!eveilOuvrable(p)) return NON; if (!peutPayer(p, PRIX_EVEIL)) return PAS_DE_SOUS; mouvement(p, 'jeunes', -PRIX_EVEIL); const n = 6 + Math.floor(Rng.fromSeed(`eveil:${p.seed}:${p.clubId}`).next() * 4); assurerEcoles(p).eveil = { depuis: p.date, enfants: n }; mouvement(p, 'cotisations', n * COTISATION_EVEIL); return { ok: true, texte: `Des cerceaux, des plots, et ${n} petits inscrits. Rendez-vous samedi, neuf heures.` }; }
export const seanceEveilPossible = (p: Partie): boolean => !!p.ecoles?.eveil && weekday(p.date) === 6 && enSaison(p.date) && !jourDeMatch(p) && p.ecoles.eveil.derniere !== p.date;
/** `sages` : combien de fois « Soleil ! » est tombé au bon moment. */
export function passerEveil(p: Partie, sages: number): Resultat { if (!seanceEveilPossible(p)) return NON; const e = p.ecoles!.eveil!; e.derniere = p.date; const n = effetGeste(p, 'eveil', sages >= 2 ? 1.2 : 0.4); if (n >= 1 && e.enfants < 20) { e.enfants++; mouvement(p, 'cotisations', COTISATION_EVEIL); } if (sages >= 2) plaire(p, 'eveil-parents', 1); return { ok: true, texte: sages >= 3 ? 'Ils veulent recommencer. Vos genoux, moins.' : sages >= 1 ? 'Un petit garde un plot dans son sac. Vous n’avez rien vu.' : 'Le chien du voisin a gagné la partie.' }; }

/* ---------------------------------------------------------------- l'école des filles */

export const PRIX_FILLES = 600, COTISATION_FILLES = 150, RECORD_ELLE = 23;
export const ATOUTS_FILLES: Record<AtoutFilles, { nom: string; note: string; prix: number }> = { vestiaire: { nom: 'Un vestiaire à elles', note: 'Avec une clé', prix: 480 }, maillots: { nom: 'Des maillots à leur taille', note: 'Fini les manches aux genoux', prix: 320 }, entraineuse: { nom: 'Une entraîneuse', note: 'Défraiement de l’année', prix: 400 } };
export const fillesOuvrable = (p: Partie): boolean => !p.ecoles?.filles;
export function ouvrirFilles(p: Partie): Resultat { if (!fillesOuvrable(p)) return NON; if (!peutPayer(p, PRIX_FILLES)) return PAS_DE_SOUS; mouvement(p, 'jeunes', -PRIX_FILLES); const n = 7 + Math.floor(Rng.fromSeed(`filles:${p.seed}:${p.clubId}`).next() * 4); assurerEcoles(p).filles = { depuis: p.date, joueuses: n, atouts: [], record: 0 }; mouvement(p, 'cotisations', n * COTISATION_FILLES); plaire(p, 'filles', 3); return { ok: true, texte: `${n} filles, un ballon chacune. Le mercredi à deux heures, le terrain est à elles.` }; }
export const mercrediFilles = (p: Partie): boolean => !!p.ecoles?.filles && weekday(p.date) === 3 && enSaison(p.date) && !jourDeMatch(p) && p.ecoles.filles.derniere !== p.date;
export const atoutsRestants = (p: Partie): AtoutFilles[] => (Object.keys(ATOUTS_FILLES) as AtoutFilles[]).filter((x) => !p.ecoles?.filles?.atouts.includes(x));
export function passerJongles(p: Partie, n: number): Resultat { if (!mercrediFilles(p)) return NON; const f = p.ecoles!.filles!; f.derniere = p.date; const mieux = n > f.record; f.record = Math.max(f.record, n); if (effetGeste(p, 'jongles', n >= 6 ? 1.2 : 0.5) >= 1 && f.joueuses < 26) f.joueuses++; return { ok: true, texte: n >= RECORD_ELLE ? '« Vingt-trois ? Refais. » Elle ne vous croira jamais.' : n >= 10 ? `${n}. Un silence. Puis : « Pas mal, pour un président. »`.replace('un président', p.president.titre === 'Présidente' ? 'une présidente' : 'un président') : n >= 4 ? `${n}${mieux ? ', votre record' : ''}. Elle en fait ${RECORD_ELLE} en vous regardant.` : 'Le ballon est dans la haie. Elle va le chercher, gentiment.' }; }
export function offrirAtout(p: Partie, x: AtoutFilles): Resultat { const f = p.ecoles?.filles, a = ATOUTS_FILLES[x]; if (!f || f.atouts.includes(x)) return NON; if (!peutPayer(p, a.prix)) return PAS_DE_SOUS; mouvement(p, x === 'maillots' ? 'matériel' : 'jeunes', -a.prix); f.atouts.push(x); f.joueuses = Math.min(26, f.joueuses + 2); return { ok: true, texte: x === 'vestiaire' ? 'Une porte, une clé, et déjà des autocollants sur les casiers.' : x === 'maillots' ? 'Elles les enfilent par-dessus leur pull. Impossible de les leur reprendre.' : 'Elle a joué quinze ans. Au premier coup de sifflet, plus un bruit.' }; }

/* ---------------------------------------------------------------- l'école des gardiens */

export const PRIX_GANTS = 450, TIRS_GANTS = 5;
export const gantsOuvrable = (p: Partie): boolean => !p.ecoles?.gants;
export function ouvrirGants(p: Partie): Resultat { if (!gantsOuvrable(p)) return NON; if (!peutPayer(p, PRIX_GANTS)) return PAS_DE_SOUS; mouvement(p, 'jeunes', -PRIX_GANTS); assurerEcoles(p).gants = { depuis: p.date, eleves: 4, niveau: 30 }; return { ok: true, texte: 'Quatre paires de gants, un vieux tapis. L’ancien gardien a dit oui avant la fin de la question.' }; }
export const mercrediGants = (p: Partie): boolean => !!p.ecoles?.gants && weekday(p.date) === 3 && enSaison(p.date) && !jourDeMatch(p) && p.ecoles.gants.derniere !== p.date;
export interface TirGants { /** Où l'enfant se tient, de -1 à 1. */ x: number; /** Jusqu'où il plonge, en mètres. */ bras: number }
/** Les cinq coins où l'on peut viser, en mètres depuis le milieu du petit but. */
export const COINS_GANTS: [number, number][] = [[-1.9, 0.3], [-1.1, 1.35], [0, 0.65], [1.1, 1.35], [1.9, 0.3]];
export function posesGants(p: Partie): TirGants[] { const r = Rng.fromSeed(`gants:${p.seed}:${p.date}`), l: TirGants[] = []; let avant = 9; while (l.length < TIRS_GANTS) { const x = r.pick([-1, -0.5, 0, 0.5, 1].filter((v) => v !== avant)); avant = x; l.push({ x, bras: 1.75 }); } return l; }
/** Trop près de lui, il s'ennuie ; hors de portée, il se décourage ; juste au bout des gants, il apprend. */
export function jugerTir(t: TirGants, k: number): 'facile' | 'bout' | 'loin' { const [x, y] = COINS_GANTS[k]!, d = Math.hypot(x - t.x, y - 0.65); return d < 0.95 ? 'facile' : d <= t.bras ? 'bout' : 'loin'; }
export function passerGants(p: Partie, bouts: number): Resultat {
  if (!mercrediGants(p)) return NON; const g = p.ecoles!.gants!, q = clamp(bouts, 0, TIRS_GANTS); g.derniere = p.date; g.niveau = clamp(g.niveau + effetGeste(p, 'gants', q * 2)); if (q >= 4 && g.eleves < 9) g.eleves++; for (const x of assurerGamins(p).liste) if (x.poste === 'GK') { x.don = Math.round(clamp(x.don + q * 0.06, 0, 10) * 100) / 100; x.envie = clamp(x.envie + 3); }
  return { ok: true, texte: q >= 4 ? 'Il rentre couvert de boue. « Demain aussi ? » Demain, c’est jeudi.' : q >= 2 ? 'L’ancien gardien hoche la tête. Chez lui, c’est un discours.' : '« Tirez moins fort, ou visez mieux », dit l’ancien gardien. Il sourit.' };
}

/* ---------------------------------------------------------------- les semaines, puis l'été */

export function ecolesJour(p: Partie): void {
  const e = p.ecoles; if (!e || weekday(p.date) !== 1) return; const r = Rng.fromSeed(`ecoles:${p.seed}:${p.date}`);
  if (e.album) { const a = e.album, n = Math.floor(daysBetween(a.lance, p.date) / 7); if (n >= 1 && n <= SEMAINES_ALBUM && a.annee === p.pyramid.year) { const part = a.ou === 'superette' ? 0.34 : a.ou === 'boulangerie' ? 0.4 : 0.38, elan = a.ou === 'superette' ? 1.25 : 1, m = Math.round(taillePublic(p) * (a.papier === 'beau' ? 1.95 : 1.2) * part * elan * (1.15 - n * 0.05) * (0.85 + r.next() * 0.3)); if (m > 0) { mouvement(p, 'événements', m); a.recette += m; } a.pochettes++; } }
  if (e.filles && enSaison(p.date) && r.chance(0.08 + e.filles.atouts.length * 0.07) && e.filles.joueuses < 26) e.filles.joueuses++;
}
export function ecolesNouvelleSaison(p: Partie): void {
  const e = p.ecoles; if (!e) return; const r = Rng.fromSeed(`ecoles-ete:${p.seed}:${p.pyramid.year}`);
  if (e.eveil) { const grands = Math.round(e.eveil.enfants * 0.4), pris = inscrireEnfants(p, grands); e.eveil.enfants = Math.min(20, e.eveil.enfants - grands + r.int(2, 5)); mouvement(p, 'cotisations', e.eveil.enfants * COTISATION_EVEIL); if (pris) p.nouvelles.push({ date: p.date, type: 'club', texte: `${pris} petits de l’éveil passent chez les U7. Ils savent déjà où est la buvette.` }); }
  if (e.filles) { const f = e.filles, d = section(p, 'dames'), grandes = Math.max(1, Math.round(f.joueuses * 0.15)); f.joueuses = Math.min(26, Math.max(5, f.joueuses - grandes) + r.int(1, 2 + f.atouts.length)); mouvement(p, 'cotisations', f.joueuses * COTISATION_FILLES); if (d) { d.joueurs += grandes; d.ambiance = clamp(d.ambiance + 5); } p.nouvelles.push({ date: p.date, type: 'club', texte: d ? `${grandes > 1 ? `${grandes} filles de l’école montent` : 'Une fille de l’école monte'} chez les dames. Elles connaissent déjà les chansons.` : `${grandes > 1 ? `${grandes} filles quittent` : 'Une fille quitte'} l’école : le club n’a pas d’équipe dames pour la suite.` }); }
  if (e.gants) { const g = e.gants; if (g.niveau >= 55 && r.chance(g.niveau / 160)) { const force = niveauMarche(p), nom = `${r.pick(['Lucas', 'Noah', 'Rayan', 'Tom', 'Elias', 'Milan'])} ${r.pick(['Collin', 'Mertens', 'Haddad', 'Rossi', 'Lambot', 'Petit'])}`; assurerJeunes(p).pepites.push({ id: `pe-gants-${p.pyramid.year}`, nom, poste: 'GK', age: 17, note: Math.max(3, Math.round((force - 1.5 + g.niveau / 60) * 10) / 10), potentiel: Math.round(Math.min(20, force + g.niveau / 40) * 10) / 10 }); p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom}, 17 ans, sort de l’école des gardiens. Il dort encore avec ses gants.` }); g.niveau = clamp(g.niveau - 12); } g.eleves = Math.max(3, g.eleves - 1 + r.int(0, 2)); }
}
/** Les enfants que l'on connaît et qui sont dans les bois, pour les reconnaître le mercredi. */
export const gaminGardien = (p: Partie) => assurerGamins(p).liste.find((g) => g.poste === 'GK' && ageGamin(p, g) <= 14) ?? null;
export const gaminFille = (p: Partie) => assurerGamins(p).liste.find((g) => g.fille && ageGamin(p, g) >= 7) ?? null;
export const prochainMercredi = (p: Partie): string => addDays(p.date, (3 - weekday(p.date) + 7) % 7);
export const catGardien = (p: Partie) => { const g = gaminGardien(p); return g ? catGamin(p, g) : 'U11'; };
