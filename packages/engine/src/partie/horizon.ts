/**
 * Au-delà du club : une visite chez un voisin pour lui prendre une bonne idée, un collectionneur de stades venu de loin,
 * la valise d'un joueur appelé en sélection et le trophée du meilleur joueur de la série.
 */
import { playerAbility } from '../world/positions.ts';
import type { Player } from '../world/types.ts';
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import { bouger, petit } from './acquis.ts';
import { valeurAffaire } from './affaires.ts';
import { prochainRendezVous } from './core.ts';
import { assurerMemoire } from './memoire.ts';
import { enPro } from './grandclub.ts';
import { buteursSerie } from './lundi.ts';
import { FICHES, INSTALLATIONS, assurerStade, type Installation } from './stade.ts';
import { mouvement, type Resultat } from './vie.ts';
import { aspectVoisin, bancOrphelin } from './voisinage.ts';
import type { Partie } from './types.ts';

export type SecretVoisin = 'prix' | 'vite';
export interface IdeeVoisin { de: string; quoi: SecretVoisin; date: string }
export type Curiosite = 'buvette' | 'fresque' | 'banc' | 'musee' | 'kop' | 'tribune' | 'plaine';
export type ObjetValise = 'crampons' | 'glace' | 'photo';
export interface Selection { id: string; nom: string; part: string; retour: string; objet?: ObjetValise; revenu?: boolean; buts?: number }
export interface Candidat11 { id: string; nom: string; club: string; clubId: string; nous: boolean; buts: number }
export interface TropheeSerie { annee: number; candidats: Candidat11[]; vote?: string; gagnant?: string; voix?: number[]; suite?: SuiteTrophee; vu?: boolean }
export type SuiteTrophee = 'fidele' | 'vitrine' | 'ecole';
export interface EtatHorizon { visites: Record<string, number>; idees: Partial<Record<Installation, IdeeVoisin>>; curieux?: { date: string; nom: string; de: string; choix?: Curiosite }; carnet?: { quoi: Curiosite; nom: string; date: string }[]; venus?: { jusqua: string; n: number }; selections?: Selection[]; trophee?: TropheeSerie; laureats?: { annee: number; nom: string; id: string }[]; cote?: { id: string; jusqua: string } }
const NON: Resultat = { ok: false, texte: 'Ce n’est plus possible.' };
const loin = (p: Partie): EtatHorizon => (p.horizon ??= { visites: {}, idees: {} });
const nomDe = (j: Player): string => `${j.firstName} ${j.lastName}`;

/* ---------- Visiter le stade d'un autre ---------- */
export const SECRETS_VOISIN: Record<SecretVoisin, { nom: string; effet: string }> = { prix: { nom: 'Le nom du fournisseur', effet: 'Votre prochain chantier coûte 12 % de moins' }, vite: { nom: 'Le numéro du chef de chantier', effet: 'Votre prochain chantier dure un tiers de moins' } };
/** Chez lui une fois par saison ; chez un autre, quand on veut. */
export const visitePossible = (p: Partie, id: string): boolean => id !== p.clubId && !!p.pyramid.clubs[id] && !p.pyramid.clubs[id]!.fusionne && p.horizon?.visites[id] !== p.pyramid.year;
/** Ce qu'il a mieux que nous, ou aussi bien, et que nous pouvons encore bâtir. */
export function bellesChoses(p: Partie, id: string): Installation[] {
  const n = aspectVoisin(p, id).n, s = assurerStade(p).installations, eux: Record<Installation, number> = { buvette: n >= 1 ? 2 : 1, eclairage: n >= 2 ? 2 : 1, vestiaires: n >= 3 ? 2 : 1, tribune: n >= 4 ? 2 : 1, terrain: n >= 5 ? 2 : 1 };
  return INSTALLATIONS.filter((i) => s[i].niveau < 2 && eux[i] > s[i].niveau);
}
export function prendreIdee(p: Partie, id: string, i: Installation, quoi: SecretVoisin): Resultat {
  if (!visitePossible(p, id) || !bellesChoses(p, id).includes(i)) return NON; const h = loin(p), c = p.pyramid.clubs[id]!; h.visites[id] = p.pyramid.year; h.idees[i] = { de: c.short, quoi, date: p.date }; p.nouvelles.push({ date: p.date, type: 'club', texte: `Visite à ${c.short}. ${FICHES[i].nom} : vous rentrez avec une idée et trois photos floues.` });
  return { ok: true, texte: quoi === 'prix' ? `« Ne dites pas que ça vient de moi. » ${FICHES[i].nom} : votre prochain devis baisse de 12 %.` : `« Il arrive à six heures et il chante. » ${FICHES[i].nom} : votre prochain chantier ira un tiers plus vite.` };
}
export const ideePour = (p: Partie, i: Installation): IdeeVoisin | null => p.horizon?.idees[i] ?? null;
export const rabaisIdee = (p: Partie, i: Installation): number => (ideePour(p, i)?.quoi === 'prix' ? .88 : 1);
/** Le dossier part : l'idée est utilisée. Dit si le chantier ira plus vite. */
export function userIdee(p: Partie, i: Installation): boolean { const x = ideePour(p, i); if (x) delete p.horizon!.idees[i]; return x?.quoi === 'vite'; }

/* ---------- Le collectionneur de stades ---------- */
export const CURIOSITES: Record<Curiosite, { nom: string; effet: string }> = {
  buvette: { nom: 'La vieille buvette', effet: 'Des visiteurs qui boivent' }, tribune: { nom: 'La tribune en bois', effet: 'Un club plus connu' }, fresque: { nom: 'Le mur peint', effet: 'Le village est fier' }, banc: { nom: 'Le banc du club disparu', effet: 'Les bénévoles en reparlent' }, musee: { nom: 'Le musée du club', effet: 'Les supporters bombent le torse' }, kop: { nom: 'Le local du kop', effet: 'Les supporters l’adoptent' }, plaine: { nom: 'Le terrain et ses vaches', effet: 'Un club plus connu' },
};
export function curiositesDuClub(p: Partie): Curiosite[] {
  const s = assurerStade(p).installations, l: Curiosite[] = []; if (p.decor?.fresque) l.push('fresque'); if (bancOrphelin(p)) l.push('banc'); if (p.souvenirs?.musee?.socles.some((x) => x)) l.push('musee'); if (p.kop?.local) l.push('kop'); if (s.buvette.niveau < 2) l.push('buvette'); if (s.tribune.niveau === 1) l.push('tribune'); if (!enPro(p)) l.push('plaine'); return l.slice(0, 4);
}
const VENUS: [string, string][] = [['Klaus', 'Dortmund'], ['Nigel', 'Sheffield'], ['Marek', 'Brno'], ['Sjoerd', 'Groningue'], ['Gareth', 'Swansea'], ['Lars', 'Malmö'], ['Jean-Yves', 'Quimper']];
/** Un jour de match à domicile, il est derrière le but, avec un carnet et des chaussures de marche. */
export const curieuxPresent = (p: Partie): { nom: string; de: string } | null => { const c = p.horizon?.curieux; return c && !c.choix && c.date === p.date ? c : null; };
export function guiderCurieux(p: Partie, q: Curiosite): Resultat {
  const c = curieuxPresent(p), h = loin(p); if (!c || !curiositesDuClub(p).includes(q)) return NON; h.curieux!.choix = q; const deja = (h.carnet ?? []).some((x) => x.quoi === q); h.carnet = [...(h.carnet ?? []), { quoi: q, nom: c.nom, date: p.date }].slice(-12);
  const n = deja ? 4 : 9; h.venus = { jusqua: addDays(p.date, 75), n }; if (q === 'fresque') bouger(p, 'commune', 4); else if (q === 'banc') bouger(p, 'benevoles', 4); else if (q === 'musee' || q === 'kop') bouger(p, 'supporters', 4); else bouger(p, 'reputation', q === 'buvette' ? 1 : 3);
  const texte = `${c.nom} a rempli deux pages et photographié ${({ buvette: 'le robinet', tribune: 'la planche qui grince', fresque: 'le mur', banc: 'le banc', musee: 'une chaussette de 1974', kop: 'le tambour', plaine: 'une vache, de profil' })[q]}. ${n} collectionneurs de plus viendront voir ça, à chaque match, jusqu’au ${h.venus.jusqua.split('-').reverse().slice(0, 2).join('/')}.`; p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte };
}
/** Ceux qui viennent grâce au carnet : ils paient leur place, leur verre et leur épinglette. */
function recetteCurieux(p: Partie): void { const v = p.horizon?.venus, m = p.matchs.at(-1); if (!v || p.date > v.jusqua || !m || m.date !== addDays(p.date, -1) || m.homeId !== p.clubId) return; mouvement(p, 'boutique', petit(p, v.n * 4)); mouvement(p, 'buvette', petit(p, v.n * 5)); }

/* ---------- La valise de la sélection ---------- */
export const OBJETS_VALISE: Record<ObjetValise, { nom: string; effet: string }> = { crampons: { nom: 'Ses meilleurs crampons', effet: 'Il joue tout : plus coté, mais fatigué' }, glace: { nom: 'Une poche de glace', effet: 'On demande de le ménager : il revient frais' }, photo: { nom: 'La photo de l’équipe', effet: 'Moral du vestiaire en hausse' } };
/** Les fenêtres où les sélections jouent, début et fin. */
const FENETRES: [string, string][] = [['09-21', '10-06'], ['11-09', '11-17'], ['03-22', '03-30']];
export const fenetreSelection = (date: string): { part: string; retour: string } | null => { const x = FENETRES.find(([a, b]) => { const d = addDays(`${date.slice(0, 4)}-${a}`, -3); return date >= d && date <= `${date.slice(0, 4)}-${b}`; }); return x ? { part: `${date.slice(0, 4)}-${x[0]}`, retour: `${date.slice(0, 4)}-${x[1]}` } : null; };
/** Celui dont la valise est encore ouverte au vestiaire. */
export function valiseOuverte(p: Partie): Selection | null { return p.horizon?.selections?.find((s) => !s.objet && !s.revenu && p.date <= s.part && (p.squads[p.clubId] ?? []).includes(s.id)) ?? null; }
export const enSelection = (p: Partie): Selection[] => (p.horizon?.selections ?? []).filter((s) => !s.revenu && p.date > s.part && p.date <= s.retour);
function appeler(p: Partie): void {
  if (!enPro(p)) return; const f = fenetreSelection(p.date); if (!f || p.date !== addDays(f.part, -3)) return; const seuil = Math.max(p.pyramid.clubs[p.clubId]!.strength + .4, 12.2), l = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j && j.injuryDays <= 0 && playerAbility(j) >= seuil).sort((a, b) => playerAbility(b) - playerAbility(a) || a.id.localeCompare(b.id)).slice(0, 2);
  const h = loin(p); h.selections = [...(h.selections ?? []).filter((s) => daysBetween(s.retour, p.date) < 400), ...l.map((j) => ({ id: j.id, nom: nomDe(j), ...f }))].slice(-12); if (l.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `${l.map(nomDe).join(' et ')} ${l.length > 1 ? 'sont appelés' : 'est appelé'} en équipe nationale. La valise est ouverte au vestiaire, il manque quelque chose dedans.` });
}
export function remplirValise(p: Partie, id: string, o: ObjetValise): Resultat {
  const s = valiseOuverte(p), j = p.players[id]; if (!s || s.id !== id || !j) return NON; s.objet = o; if (o === 'photo') { bouger(p, 'vestiaire', 3); j.morale = Math.min(100, j.morale + 6); } else if (o === 'glace') j.morale = Math.max(0, j.morale - 2);
  return { ok: true, texte: o === 'crampons' ? `${s.nom} a refermé la valise avec les genoux. Il veut jouer les deux matchs, et la prolongation s’il y en a une.` : o === 'glace' ? `${s.nom} a souri, un peu jaune. Le sélectionneur a votre numéro, et la poche de glace.` : `${s.nom} a glissé la photo entre deux chaussettes. Les autres font semblant de ne pas avoir vu.` };
}
function revenir(p: Partie): void {
  for (const s of p.horizon?.selections ?? []) {
    if (s.revenu || p.date <= s.retour) continue; s.revenu = true; const j = p.players[s.id]; if (!j || !s.objet || !(p.squads[p.clubId] ?? []).includes(s.id)) continue; const r = Rng.fromSeed(`selection:${p.seed}:${s.id}:${s.part}`); s.buts = s.objet === 'glace' ? 0 : r.chance(.45) ? 1 : 0;
    if (s.objet === 'crampons') { j.fatigue = Math.min(100, j.fatigue + 22); j.form = Math.min(5, j.form + 1); loin(p).cote = { id: s.id, jusqua: addDays(p.date, 120) }; } else if (s.objet === 'glace') { j.fatigue = Math.max(0, j.fatigue - 15); } else j.fatigue = Math.min(100, j.fatigue + 10);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${s.nom} est rentré de sélection${s.buts ? ' avec un but et un accent bizarre' : ''}. ${s.objet === 'crampons' ? 'Les jambes sont lourdes, le téléphone de son agent aussi.' : s.objet === 'glace' ? 'Vingt minutes jouées, et des jambes toutes neuves.' : 'La photo a fait le tour de l’hôtel.'}` });
  }
}
/** Un joueur que l'on vient de voir ailleurs vaut plus cher. */
export const coteHorizon = (p: Partie, id: string): number => { const c = p.horizon?.cote; return c?.id === id && p.date <= c.jusqua ? 1.25 : 1; };

/* ---------- Le trophée du meilleur joueur ---------- */
export const SUITES_TROPHEE: Record<SuiteTrophee, { nom: string; effet: string }> = { fidele: { nom: '« Il reste chez nous »', effet: 'Supporters et vestiaire en fête, coupe au bureau' }, vitrine: { nom: 'Fixer son prix', effet: 'Il vaut 25 % de plus jusqu’en août, coupe au bureau' }, ecole: { nom: 'Le trophée à l’école de foot', effet: 'Des inscriptions et de meilleurs jeunes' } };
export const tropheeOuvert = (p: Partie): TropheeSerie | null => { const t = p.horizon?.trophee; return t && t.annee === p.pyramid.year && !t.vu ? t : null; };
function preparerTrophee(p: Partie): void {
  const h = loin(p); if (h.trophee?.annee === p.pyramid.year) return; const eux = buteursSerie(p, 60).filter((x) => p.players[x.id]), nos = new Set(p.squads[p.clubId] ?? []), t = seriesTable(p.pyramid, p.seriesId), rang = (id: string) => t.findIndex((r) => r.clubId === id), chez = (id: string) => Object.entries(p.squads).find(([, l]) => l.includes(id))?.[0] ?? '';
  // Des buts, et une bonne place au classement : c'est ce que les clubs regardent en remplissant leur bulletin.
  const l = eux.map((x) => ({ ...x, c: chez(x.id) })).filter((x) => x.c).map((x) => ({ x, v: x.buts * 1 - rang(x.c) * .35 })).sort((a, b) => b.v - a.v || a.x.id.localeCompare(b.x.id)).slice(0, 3); if (l.length < 3) return;
  h.trophee = { annee: p.pyramid.year, candidats: l.map(({ x }) => ({ id: x.id, nom: x.nom, club: p.pyramid.clubs[x.c]?.short ?? x.club, clubId: x.c, nous: nos.has(x.id), buts: x.buts })) }; p.nouvelles.push({ date: p.date, type: 'saison', texte: `Meilleur joueur de la série : ${l.map(({ x }) => x.nom).join(', ')}. Chaque club vote, et personne ne peut voter pour les siens. Tout le monde a déjà essayé.` });
}
/** Le bulletin du président, puis ceux des autres clubs. */
export function voterTrophee(p: Partie, id: string): Resultat {
  const t = tropheeOuvert(p), c = t?.candidats.find((x) => x.id === id); if (!t || !c || t.vote) return NON; if (c.nous) return { ok: false, texte: 'Pas pour les vôtres. Le règlement est affiché derrière vous.' };
  t.vote = id; const r = Rng.fromSeed(`trophee:${p.seed}:${t.annee}`), voix = t.candidats.map((x) => (x.id === id ? 1 : 0)); for (const k of p.pyramid.series[p.seriesId]!.clubIds) { if (k === p.clubId) continue; const l = t.candidats.map((x, i) => ({ i, v: x.clubId === k ? -99 : x.buts * .12 - i * .15 + r.normal(0, 1) })).sort((a, b) => b.v - a.v); voix[l[0]!.i]!++; }
  t.voix = voix; const g = t.candidats.map((x, i) => ({ x, n: voix[i]! })).sort((a, b) => b.n - a.n || (a.x.id === id ? -1 : b.x.id === id ? 1 : 0))[0]!.x; t.gagnant = g.id; const d = p.pyramid.clubs[c.clubId]; if (p.entourage && d && !g.nous) { p.entourage.liens[`club:${c.clubId}`] = Math.min(100, (p.entourage.liens[`club:${c.clubId}`] ?? 50) + 4); }
  if (g.nous) { const h = loin(p); h.laureats = [...(h.laureats ?? []), { annee: t.annee, nom: g.nom, id: g.id }]; const j = p.players[g.id]; if (j) j.morale = Math.min(100, j.morale + 8); }
  return { ok: true, texte: g.nous ? `${g.nom} ! Votre table a renversé la salade.` : `${g.nom}, ${g.club}. ${g.id === id ? 'Votre voix a compté. Son président vous fait un signe.' : 'Vous applaudissez avec les gants.'}` };
}
export function suiteTrophee(p: Partie, s: SuiteTrophee | null): Resultat {
  const t = tropheeOuvert(p); if (!t?.gagnant) return NON; const g = t.candidats.find((x) => x.id === t.gagnant)!; if (!g.nous || !s) { t.vu = true; return { ok: true, texte: '' }; } t.suite = s; t.vu = true; if (s !== 'ecole') assurerMemoire(p).trophees.push({ annee: t.annee, titre: `${g.nom}, meilleur joueur` });
  if (s === 'fidele') { bouger(p, 'supporters', 6); bouger(p, 'vestiaire', 4); } else if (s === 'vitrine') { loin(p).cote = { id: g.id, jusqua: `${p.pyramid.year + 1}-08-31` }; bouger(p, 'reputation', 2); } else { bouger(p, 'enfants', 6); bouger(p, 'jeunes', 5); }
  const texte = s === 'fidele' ? `« Il reste chez nous. » ${g.nom} a rougi, la salle aussi. Les supporters l’ont chanté jusqu’au parking.` : s === 'vitrine' ? `Trois présidents ont noté votre numéro. ${g.nom} vaut plus cher ce soir que ce matin.` : 'Le trophée dort à l’école de foot. Un gamin a demandé si on pouvait boire dedans.'; p.nouvelles.push({ date: p.date, type: 'saison', texte }); return { ok: true, texte };
}
export function horizonJour(p: Partie): void {
  const n = prochainRendezVous(p), h = p.horizon; if (n && n.date === p.date && n.homeId === p.clubId && !(h?.curieux && daysBetween(h.curieux.date, p.date) < 110) && curiositesDuClub(p).length >= 2 && Rng.fromSeed(`curieux:${p.seed}:${p.date}`).chance(.16)) { const [nom, de] = Rng.fromSeed(`curieux-nom:${p.seed}:${p.date}`).pick(VENUS); loin(p).curieux = { date: p.date, nom, de }; }
  recetteCurieux(p); appeler(p); revenir(p); if (p.date.slice(5) === '05-20') preparerTrophee(p);
}
