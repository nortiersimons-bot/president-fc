/**
 * Les gamins du club : quelques enfants dont on connaît le prénom, le rêve et les parents, et que l'on voit grandir ; le samedi matin au
 * bord du petit terrain, les voitures qu'il faut trouver pour le déplacement, et la Saint-Nicolas au clubhouse.
 */
import { niveauMarche } from './mercato.ts';
import { Rng } from '../rng.ts';
import { daysBetween, weekday } from '../world/dates.ts';
import type { Position } from '../world/types.ts';
import { aDeja } from './acquis.ts';
import { effetGeste } from './gestes.ts';
import { assurerJeunes, CATEGORIES, formateurActif, totalEnfants, type CategorieJeunes } from './jeunes.ts';
import { jourDeMatch } from './mots.ts';
import type { Partie } from './types.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type HumeurParent = 'calme' | 'bruyant' | 'absent' | 'ambitieux';
export type SouciGamin = 'peur' | 'ailleurs' | 'banc' | 'ecole' | 'anniversaire' | 'copain';
export type TonGamin = 'ecouter' | 'rire' | 'promettre';
export interface Gamin {
  id: string; prenom: string; nom: string; fille: boolean; ne: string;
  parent: { nom: string; lien: 'papa' | 'maman' | 'papy' | 'mamie'; humeur: HumeurParent };
  reve: string; poste: Position;
  /** L'envie de venir le samedi, de 0 à 100. */ envie: number;
  /** Ce qu'il a dans les pieds, de 0 à 10. */ don: number;
  arrive: string; souci?: { quoi: SouciGamin; date: string };
  /** Sa vie au club, en quelques lignes. */ histoire: { date: string; texte: string }[];
  mot?: string;
}
export interface EtatGamins {
  liste: Gamin[]; n: number; partis: { nom: string; date: string; texte: string }[];
  samedi?: string; minibus?: string; dernierSouci?: string;
  trajet?: { date: string; cat: CategorieJeunes; ville: string; enfants: number; places: number; fait?: boolean };
  dernierTrajet?: string; nicolas?: { annee: number; sac: SacNicolas; qui: string };
}
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: '' };
const FILLES = ['Lina', 'Zoé', 'Jade', 'Nora', 'Alice', 'Maëlle', 'Yasmine', 'Elsa'], GARCONS = ['Enzo', 'Nino', 'Sami', 'Basile', 'Kylian', 'Oscar', 'Malik', 'Robin', 'Timéo', 'Diego'], NOMS = ['Bastin', 'Diallo', 'Marchal', 'Ozturk', 'Fontaine', 'Lecomte', 'Benali', 'Dethier', 'Moreau', 'Kaya', 'Renson', 'Vermeulen'];
const PARENTS = { papa: ['Michel', 'Kader', 'Bruno', 'Thierry'], maman: ['Sandrine', 'Fatima', 'Isabelle', 'Aurore'], papy: ['Marcel', 'Jacques'], mamie: ['Josiane', 'Monique'] } as const;
const REVES = ['marquer de la tête, comme sur le poster', 'porter le brassard un jour', 'avoir de vrais crampons à vis', 'jouer sous les projecteurs', 'arrêter un penalty de son frère', 'faire un tour d’honneur', 'que papy vienne le voir'];

function nouveauGamin(p: Partie, e: EtatGamins, r: Rng, age: number): Gamin {
  const fille = r.chance(0.35), lien = r.pick(['papa', 'maman', 'maman', 'papa', 'papy', 'mamie'] as const), pris = new Set(e.liste.map((g) => g.prenom)), an = Number(p.date.slice(0, 4)) - age, pren = (fille ? FILLES : GARCONS).filter((x) => !pris.has(x)); e.n++;
  return { id: `gamin-${e.n}`, prenom: r.pick(pren.length ? pren : GARCONS), nom: r.pick(NOMS), fille, ne: `${an}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`, parent: { nom: r.pick(PARENTS[lien] as readonly string[]), lien, humeur: r.pick(['calme', 'calme', 'bruyant', 'absent', 'ambitieux'] as HumeurParent[]) }, reve: r.pick(REVES), poste: r.pick(['ST', 'W', 'CM', 'CB', 'GK'] as Position[]), envie: r.int(55, 80), don: Math.round(clamp(r.normal(5, 2), 1, 10) * 10) / 10, arrive: p.date, histoire: [] };
}
export const GAMINS_MAX = 5;
export function assurerGamins(p: Partie): EtatGamins {
  if (p.gamins) return p.gamins; const e: EtatGamins = { liste: [], n: 0, partis: [] }, r = Rng.fromSeed(`gamins:${p.seed}:${p.clubId}`); for (const a of [6, 8, 9, 12]) e.liste.push(nouveauGamin(p, e, r, a)); return (p.gamins = e);
}
export const ageGamin = (p: Partie, g: Gamin): number => { const a = Number(p.date.slice(0, 4)) - Number(g.ne.slice(0, 4)); return p.date.slice(5) >= g.ne.slice(5) ? a : a - 1; };
/** La catégorie de la saison : l'âge au 31 décembre, comme sur la carte d'affiliation. */
export const catGamin = (p: Partie, g: Gamin): CategorieJeunes => { const a = p.pyramid.year - Number(g.ne.slice(0, 4)), i = clamp(Math.ceil((a - 6) / 2), 0, 6); return CATEGORIES[i]!; };
export const envieEnMots = (g: Gamin): string => (g.envie >= 80 ? 'dort avec son maillot' : g.envie >= 60 ? 'compte les jours jusqu’à samedi' : g.envie >= 40 ? 'vient volontiers' : g.envie >= 25 ? 'traîne à enfiler ses chaussettes' : 'préfère rester à la maison');
const noter = (p: Partie, g: Gamin, texte: string) => { g.histoire.push({ date: p.date, texte }); if (g.histoire.length > 12) g.histoire.splice(1, 1); };

/* ---------------------------------------------------------------- un mot au bord du terrain */

const SOUCIS: Record<SouciGamin, { lui: string; parent: string; bon: TonGamin; suite: Record<TonGamin, string>; ton: Record<TonGamin, string>; memoire: string }> = {
  peur: { lui: '« J’ai marqué contre nous. Tout le monde a vu. »', parent: 'n’en a pas dormi', bon: 'rire', ton: { ecouter: 'Raconte-moi', rire: 'Moi, j’en ai mis deux', promettre: 'Tu tireras samedi' }, suite: { ecouter: 'Le récit dure onze minutes. À la fin, le but est presque joli.', rire: '« Deux ? » Les yeux sont immenses. « Dans le même match ? »', promettre: '« Et si je rate ? » Ça n’a pas aidé.' }, memoire: 'Un but contre son camp, et un président qui en avait mis deux.' },
  ailleurs: { lui: '« L’autre club a un car avec leur nom dessus. »', parent: 'a reçu un coup de fil d’un club voisin', bon: 'ecouter', ton: { ecouter: 'Et toi, tu veux quoi ?', rire: 'Un car, ça tombe en panne', promettre: 'Tu joueras plus' }, suite: { ecouter: 'Un long silence. « Rester avec les autres. » Personne ne l’avait demandé.', rire: 'Un petit rire. Le car reste dans la tête.', promettre: 'Le parent sourit. L’enfant regarde ses pieds.' }, memoire: 'Un autre club appelait. On lui a demandé son avis.' },
  banc: { lui: '« Je connais le banc par cœur. Il y a un chewing-gum. »', parent: 'compte les minutes sur son téléphone', bon: 'promettre', ton: { ecouter: 'C’est long, hein ?', rire: 'Quelle marque ?', promettre: 'Samedi, tu commences' }, suite: { ecouter: '« Oui. » C’est tout. Mais ça fait du bien.', rire: '« Fraise. » On rit. Le banc est toujours là.', promettre: 'Le formateur a noté. Lui aussi, sur sa main.' }, memoire: 'Un samedi, une place dès le coup d’envoi. C’était promis.' },
  ecole: { lui: '« J’ai raté ma dictée. Maman dit plus de foot. »', parent: 'agite un bulletin', bon: 'promettre', ton: { ecouter: 'Combien de fautes ?', rire: 'Moi aussi, je les ratais', promettre: 'On regarde ça ensemble jeudi' }, suite: { ecouter: '« Dix-sept. » Dit tout bas.', rire: 'Le parent n’a pas ri.', promettre: 'Jeudi, le secrétaire a dicté, vous avez corrigé. Trois fautes. Dont une à vous.' }, memoire: 'Une dictée au clubhouse, un jeudi. Trois fautes.' },
  anniversaire: { lui: '« Aujourd’hui j’ai un an de plus. Je cours plus vite. »', parent: 'a un gâteau sur les genoux', bon: 'rire', ton: { ecouter: 'Montre', rire: 'On fait la course', promettre: 'Tu auras un ballon' }, suite: { ecouter: 'Trente mètres, tout droit. C’est vrai que c’est vite.', rire: 'Vous avez perdu. De peu. Vous avez encore mal au dos.', promettre: '« J’en ai un. » Mais le gâteau était bon.' }, memoire: 'Son anniversaire, et une course perdue par le président.' },
  copain: { lui: '« Mon copain a arrêté. Il fait du judo. »', parent: 'cherche quoi dire', bon: 'ecouter', ton: { ecouter: 'Il te manque ?', rire: 'Au judo, pas de ballon', promettre: 'On ira le chercher' }, suite: { ecouter: '« Un peu. » Puis il montre sa nouvelle feinte. Trois fois.', rire: '« Ils ont des ceintures. » Argument difficile.', promettre: '« Il ne voudra pas. » Il avait raison.' }, memoire: 'Son meilleur copain est parti au judo. Pas question de le suivre.' },
};
export const gaminEnSouci = (p: Partie): Gamin | null => p.gamins?.liste.find((g) => g.souci) ?? null;
export const motPossible = (p: Partie, g: Gamin): boolean => !!g.souci || !g.mot || daysBetween(g.mot, p.date) >= 21;
const VISITES: SouciGamin[] = ['anniversaire', 'banc', 'peur'];
const souciDe = (p: Partie, g: Gamin): SouciGamin => g.souci?.quoi ?? VISITES[Math.floor(Rng.fromSeed(`visite:${p.seed}:${g.id}:${p.date.slice(0, 7)}`).next() * VISITES.length)]!;
export function rencontreGamin(p: Partie, id: string): { lui: string; parent: string; ton: Record<TonGamin, string> } | null { const g = p.gamins?.liste.find((x) => x.id === id); if (!g) return null; const s = SOUCIS[souciDe(p, g)]; return { lui: souciDe(p, g) === 'anniversaire' && !g.souci ? `« Je sais jongler. ${Math.round(3 + g.don * 2)} fois. »` : s.lui, parent: `${g.parent.nom} ${s.parent}.`, ton: s.ton }; }
export function parlerGamin(p: Partie, id: string, t: TonGamin): Resultat {
  const g = p.gamins?.liste.find((x) => x.id === id); if (!g || !motPossible(p, g)) return NON; const s = SOUCIS[souciDe(p, g)], bon = s.bon === t; g.envie = clamp(g.envie + (bon ? (g.souci ? 16 : 7) : 3)); g.mot = p.date; if (bon && g.souci) noter(p, g, s.memoire); delete g.souci; return { ok: true, texte: s.suite[t] };
}

/* ---------------------------------------------------------------- le samedi matin */

export const SCENES_SAMEDI = 6;
const horsHiver = (d: string) => { const m = d.slice(5, 7); return !['06', '07', '01'].includes(m) && !(m === '08') && !(m === '12' && d.slice(8) > '15'); };
export const samediPossible = (p: Partie): boolean => weekday(p.date) === 6 && horsHiver(p.date) && !jourDeMatch(p) && p.gamins?.samedi !== p.date && assurerJeunes(p).equipes.some((e) => e.enfants >= 5);
/** Le match du matin : on s'attarde au bord du terrain où joue l'un des gamins que l'on connaît. */
export function matchDuSamedi(p: Partie): { cat: CategorieJeunes; gamins: Gamin[]; buts: [number, number] } { const l = assurerGamins(p).liste, eq = assurerJeunes(p).equipes.filter((e) => e.enfants >= 5 && CATEGORIES.indexOf(e.cat) <= 3), r = Rng.fromSeed(`samedi:${p.seed}:${p.date}`), avec = eq.filter((e) => l.some((g) => catGamin(p, g) === e.cat)), e = r.pick(avec.length ? avec : eq.length ? eq : assurerJeunes(p).equipes); return { cat: e.cat, gamins: l.filter((g) => catGamin(p, g) === e.cat), buts: [r.int(1, 6), r.int(0, 6)] }; }
/** `gestes` : combien de fois on est arrivé à temps (un lacet, un genou, un parent qui crie, une gaufre). */
export function passerSamedi(p: Partie, gestes: number): Resultat {
  if (!samediPossible(p)) return NON; const m = matchDuSamedi(p), q = clamp(gestes, 0, SCENES_SAMEDI) / SCENES_SAMEDI, e = assurerJeunes(p).equipes.find((x) => x.cat === m.cat); assurerGamins(p).samedi = p.date; for (const g of m.gamins) { g.envie = clamp(g.envie + 3 + 6 * q); if (g.histoire.length < 2 && q > 0.5) noter(p, g, `Un samedi à ${m.buts[0]} buts à ${m.buts[1]}, le président lui a refait ses lacets.`); } if (e) e.qualite = clamp(e.qualite + effetGeste(p, 'samedi', 1.5 * q));
  return { ok: true, texte: q >= 0.8 ? 'Vous repartez avec trois mercis, un dessin et une tache de chocolat.' : q >= 0.4 ? 'Personne ne retient le score. Sauf un papa.' : 'Vous avez surtout tenu un café. Il était chaud.' };
}

/* ---------------------------------------------------------------- trouver des voitures */

export type Trajet = 'parents' | 'location' | 'moi' | 'minibus' | 'forfait';
export const PRIX_MINIBUS = 9_800, PRIX_LOCATION = 95, PLACES_MINIBUS = 8, PLACES_MOI = 4;
export const trajetEnCours = (p: Partie) => { const t = p.gamins?.trajet; return t && !t.fait && daysBetween(t.date, p.date) <= 1 ? t : null; };
/** Les parents qui disent oui quand on les appelle, un par un. Trois appels, pas plus : après, on dérange. */
export const APPELS = 3;
export function appelerParent(p: Partie, k: number): { nom: string; oui: boolean; dit: string; places: number } { const t = p.gamins!.trajet!, r = Rng.fromSeed(`appel:${p.seed}:${t.date}:${k}`), nom = r.pick(['Sandrine', 'Kader', 'Bruno', 'Aurore', 'Michel', 'Fatima', 'Thierry', 'Isabelle']), oui = r.chance(aDeja(p, 'covoiturage') ? 0.8 : 0.5), places = oui ? r.int(3, 4) : 0; return { nom, oui, places, dit: oui ? r.pick(['« J’ai un break. Ça sentira le chien. »', '« D’accord, mais je choisis la musique. »', '« Je prends les plus calmes. »']) : r.pick(['« Je travaille. Désolé, vraiment. »', '« J’ai déjà fait les trois derniers. »', '« Ma voiture est au garage. »']) }; }
export function reglerTrajet(p: Partie, x: Trajet, trouvees = 0): Resultat {
  const t = trajetEnCours(p), g = p.gamins; if (!t || !g) return NON; const manque = t.enfants - t.places, eux = g.liste.filter((q) => catGamin(p, q) === t.cat);
  if (x === 'minibus' && !g.minibus) return NON; if (x === 'location') { if (!peutPayer(p, PRIX_LOCATION)) return { ok: false, texte: 'La caisse ne suit pas.' }; mouvement(p, 'jeunes', -PRIX_LOCATION); }
  if (x === 'moi' && trouvees + PLACES_MOI < manque) return { ok: false, texte: 'Votre voiture ne suffit pas. Il en faut encore une.' }; if (x === 'parents' && trouvees < manque) return { ok: false, texte: 'Il manque encore des places.' };
  t.fait = true; g.dernierTrajet = p.date; for (const q of eux) q.envie = clamp(q.envie + (x === 'forfait' ? -9 : x === 'moi' ? 6 : 3)); if (x === 'moi') for (const q of eux.slice(0, 1)) noter(p, q, `Un déplacement à ${t.ville}, dans la voiture du président. Elle sent encore la mandarine.`);
  return { ok: true, texte: x === 'forfait' ? 'Forfait. Les sacs repartent comme ils sont venus, un peu plus lourds.' : x === 'moi' ? `Quatre gamins à l’arrière, une chanson en boucle. ${t.ville}, enfin.` : x === 'minibus' ? 'Tout le monde veut la place du fond.' : x === 'location' ? 'La camionnette sent le neuf. Pas pour longtemps.' : `Les coffres claquent. Direction ${t.ville}.` };
}
export function acheterMinibus(p: Partie): Resultat { const g = assurerGamins(p); if (g.minibus) return NON; if (!peutPayer(p, PRIX_MINIBUS)) return { ok: false, texte: 'La caisse ne suit pas.' }; mouvement(p, 'matériel', -PRIX_MINIBUS); g.minibus = p.date; return { ok: true, texte: 'Neuf places, 140 000 km, et le nom du club sur les portes avant midi.' }; }

/* ---------------------------------------------------------------- la Saint-Nicolas */

export type SacNicolas = 'mandarines' | 'sachets' | 'ballons';
export const SACS: Record<SacNicolas, { nom: string; note: string; prix: number }> = { mandarines: { nom: 'Mandarines', note: 'Et deux spéculoos', prix: 1.5 }, sachets: { nom: 'Le grand sachet', note: 'Chocolat, massepain, tout', prix: 4.5 }, ballons: { nom: 'Un petit ballon', note: 'Aux couleurs du club', prix: 9 } };
export const COSTUMES: Record<string, { nom: string; note: string }> = { moi: { nom: 'Vous', note: 'La barbe gratte' }, ancien: { nom: 'Le vieux fidèle', note: 'Il a déjà la barbe' }, gardien: { nom: 'Le gardien', note: 'Très grand, très sérieux' } };
export const prixSac = (p: Partie, s: SacNicolas): number => Math.round(totalEnfants(assurerJeunes(p)) * SACS[s].prix);
export const nicolasPossible = (p: Partie): boolean => p.date.slice(5) >= '12-04' && p.date.slice(5) <= '12-08' && !jourDeMatch(p) && p.gamins?.nicolas?.annee !== p.pyramid.year && totalEnfants(assurerJeunes(p)) >= 8;
const CHUCHOTE = ['« J’ai été sage. Enfin, le samedi. »', '« Est-ce que tu connais mon papa ? Il crie fort. »', '« T’as les mêmes chaussures que le président. »', '« Je veux rien. Juste que l’équipe gagne une fois. »', '« Ma sœur dit que t’existes pas. Elle est là-bas. »'];
export const chuchoter = (p: Partie, k: number): string => CHUCHOTE[(k + Math.floor(Rng.fromSeed(`nicolas:${p.seed}:${p.pyramid.year}`).next() * CHUCHOTE.length)) % CHUCHOTE.length]!;
export function feterNicolas(p: Partie, sac: SacNicolas, qui: string): Resultat {
  if (!nicolasPossible(p)) return NON; const x = prixSac(p, sac); if (!peutPayer(p, x)) return { ok: false, texte: 'La caisse ne suit pas. Des mandarines, peut-être ?' }; mouvement(p, 'événements', -x); const e = assurerGamins(p), d = sac === 'ballons' ? 11 : sac === 'sachets' ? 8 : 5; e.nicolas = { annee: p.pyramid.year, sac, qui }; for (const g of e.liste) if (ageGamin(p, g) <= 11) g.envie = clamp(g.envie + d); for (const q of assurerJeunes(p).equipes) if (CATEGORIES.indexOf(q.cat) <= 3) q.qualite = clamp(q.qualite + 0.8); const g = e.liste.find((y) => ageGamin(p, y) <= 9); if (g) noter(p, g, qui === 'moi' ? 'Une Saint-Nicolas où le grand saint portait les chaussures du président.' : 'Une Saint-Nicolas au clubhouse, et un secret bien gardé.');
  return { ok: true, texte: qui === 'moi' ? 'Un seul vous a reconnu. Il a promis de ne rien dire. Il l’a dit à onze personnes.' : 'Les parents ont filmé, les petits ont chuchoté, et le sol colle pour une semaine.' };
}

/* ---------------------------------------------------------------- les semaines, puis les années */

export function gaminsJour(p: Partie): void {
  const e = assurerGamins(p), jour = weekday(p.date); if (e.trajet && daysBetween(e.trajet.date, p.date) > 1) delete e.trajet;
  // Le vendredi, on compte les places
  if (jour === 5 && horsHiver(p.date) && !e.trajet && (!e.dernierTrajet || daysBetween(e.dernierTrajet, p.date) >= 28)) { const r = Rng.fromSeed(`trajet:${p.seed}:${p.date}`), eq = assurerJeunes(p).equipes.filter((x) => x.enfants >= 7 && CATEGORIES.indexOf(x.cat) <= 4); if (eq.length && r.chance(0.28)) { const c = r.pick(eq), n = Math.min(12, Math.max(9, c.enfants - 2)), villes = Object.values(p.pyramid.series).find((s) => s.clubIds.includes(p.clubId))?.clubIds.filter((x) => x !== p.clubId).map((x) => p.pyramid.clubs[x]!.short) ?? ['Huy']; e.trajet = { date: p.date, cat: c.cat, ville: r.pick(villes), enfants: n, places: n - r.int(4, 7) }; } }
  if (jour !== 1) return; const r = Rng.fromSeed(`gamins-semaine:${p.seed}:${p.date}`), eqs = assurerJeunes(p).equipes;
  for (const g of [...e.liste]) {
    const q = eqs.find((x) => x.cat === catGamin(p, g)), encadre = q ? formateurActif(p, q) : false; g.envie = clamp(g.envie + (encadre ? 0.25 : -0.8) + (g.parent.humeur === 'bruyant' ? -0.15 : 0) + (60 - g.envie) * 0.012); g.don = Math.round(clamp(g.don + (encadre ? 0.006 : 0.002) * (g.envie / 60), 0, 10) * 1000) / 1000;
    if (g.souci && daysBetween(g.souci.date, p.date) > 21) { g.envie = clamp(g.envie - 5); delete g.souci; }
    if (g.envie < 18 && r.chance(0.12)) { e.liste = e.liste.filter((x) => x !== g); const t = g.souci?.quoi === 'ailleurs' ? 'a signé dans le club voisin' : 'a rendu son maillot, plié en quatre'; e.partis.push({ nom: `${g.prenom} ${g.nom}`, date: p.date, texte: t }); p.nouvelles.push({ date: p.date, type: 'club', texte: `${g.prenom} ${g.nom}, ${ageGamin(p, g)} ans, ${t}.` }); }
  }
  if (e.liste.length && !gaminEnSouci(p) && horsHiver(p.date) && (!e.dernierSouci || daysBetween(e.dernierSouci, p.date) >= 42) && r.chance(0.3)) { const g = [...e.liste].sort((a, b) => a.envie - b.envie)[r.int(0, Math.min(1, e.liste.length - 1))]!, fete = e.liste.find((x) => { const d = daysBetween(p.date, `${p.date.slice(0, 4)}-${x.ne.slice(5)}`); return d >= -6 && d <= 0; }); e.dernierSouci = p.date; if (fete) fete.souci = { quoi: 'anniversaire', date: p.date }; else g.souci = { quoi: r.pick([...(g.don >= 6 ? ['ailleurs' as const] : []), 'peur', 'banc', 'copain', ...(ageGamin(p, g) >= 7 ? ['ecole' as const] : [])] as SouciGamin[]), date: p.date }; }
}
/** L'été : chacun prend un an, les plus grands frappent à la porte de la première, un petit nouveau arrive. */
export function gaminsNouvelleSaison(p: Partie): void {
  const e = assurerGamins(p), j = assurerJeunes(p), r = Rng.fromSeed(`gamins-ete:${p.seed}:${p.pyramid.year}`), force = niveauMarche(p);
  for (const g of [...e.liste]) if (p.pyramid.year - Number(g.ne.slice(0, 4)) >= 18) {
    e.liste = e.liste.filter((x) => x !== g); const nom = `${g.prenom} ${g.nom}`; if (g.fille || g.don < 4.5) { const t = g.fille ? 'rejoint l’équipe dames, avec le même numéro' : 'range ses crampons, et prend un sifflet chez les petits'; e.partis.push({ nom, date: p.date, texte: t }); p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom} a dix-huit ans et ${t}.` }); continue; }
    j.pepites.push({ id: `pe-${g.id}`, nom, poste: g.poste, age: 18, note: Math.max(3, force - 2 + (g.don - 5) * 0.4), potentiel: Math.round(Math.min(20, force + (g.don - 4) * 0.7) * 10) / 10 }); e.partis.push({ nom, date: p.date, texte: 'a frappé à la porte de l’équipe première' });
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom} est arrivé au club en ${g.arrive.slice(0, 4)}. ${g.histoire[0]?.texte ?? 'Il ne voulait pas rendre le ballon.'} Aujourd’hui, il frappe à la porte de l’équipe première.` });
  }
  while (e.liste.length < 4 || (e.liste.length < GAMINS_MAX && !e.liste.some((g) => ageGamin(p, g) <= 7))) { const g = nouveauGamin(p, e, r, 6); e.liste.push(g); }
}
