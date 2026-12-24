/**
 * La mémoire et l'entretien du club : le petit musée et ses cinq socles, l'anniversaire à la date de fondation,
 * et le grand nettoyage de printemps, qui reste visible autour du terrain. Ne rien faire ne coûte rien.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { acquerir, aDeja, bouger, petit } from './acquis.ts';
import { enPro } from './grandclub.ts';
import { assurerMemoire, legendes } from './memoire.ts';
import { assurerStade, type Installation } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, debutDeMois, mouvement, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const manque = (n: number): Resultat => ({ ok: false, texte: `Il faut ${euros(n)} en caisse.` });

export type PublicMusee = 'anciens' | 'enfants' | 'curieux';
export type FormeObjet = 'maillot' | 'coupe' | 'ballon' | 'chaussures' | 'sifflet' | 'photo' | 'livre';
export interface ObjetMusee { id: string; nom: string; note: string; forme: FormeObjet; attire: PublicMusee; force: number }
export type Corvee = 'cloture' | 'fleurs' | 'tribune' | 'buvette' | 'vestiaires' | 'terrain';
export type PartGateau = 'doyenne' | 'petit' | 'cuisine' | 'patron';
export type FormeJubile = 'anciens' | 'bal' | 'livre';
export interface EtatSouvenirs {
  musee?: { socles: (string | null)[]; venus: number; dernier?: string; mois?: { venus: number; recette: number } };
  /** L'année de fondation, quand c'est le président qui a tranché. */ ne?: number;
  fete?: { annee: number; age: number; part: PartGateau; forme?: FormeJubile; date: string };
  jubiles?: { annee: number; age: number; forme?: FormeJubile }[];
  /** Le livre du club se vend encore quelques mois. */ livre?: { reste: number };
  menage?: { annee: number; date: string; fait: Corvee[]; tournee: boolean };
}
const etat = (p: Partie): EtatSouvenirs => (p.souvenirs ??= {});

/* ---------- Le petit musée ---------- */
export const PUBLICS_MUSEE: Record<PublicMusee, { nom: string; effet: string }> = {
  anciens: { nom: 'Les anciens', effet: 'Ils reviennent au club, et ils ramènent leur voisin.' },
  enfants: { nom: 'Les enfants', effet: 'Ils sortent du musée en courant, vers un ballon.' },
  curieux: { nom: 'Les curieux', effet: 'La commune aime montrer l’endroit à ses visiteurs.' },
};
export const SOCLES = 5;
export const museeOuvert = (p: Partie): boolean => aDeja(p, 'musee');
export const coutMusee = (p: Partie): number => petit(p, 520);
export function ouvrirMusee(p: Partie): Resultat {
  if (museeOuvert(p)) return NON; const c = coutMusee(p); if (!peutPayer(p, c)) return manque(c); mouvement(p, 'travaux', -c); acquerir(p, 'musee', 'Ouvrir un petit musée');
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le club ouvre son petit musée. Tout le monde cherche sa tête sur les photos.' }); return { ok: true, texte: 'Cinq socles, de la lumière, et des cartons jusqu’au plafond. À vous de choisir.' };
}
/** Ce qui dort dans les cartons, et ce que le club a gagné depuis que vous êtes là. */
export function objetsMusee(p: Partie): ObjetMusee[] {
  const l: ObjetMusee[] = [
    { id: 'laine', nom: 'Le maillot de laine', note: 'Il pesait trois kilos sous la pluie. Il gratte encore', forme: 'maillot', attire: 'anciens', force: 2 },
    { id: 'clous', nom: 'Les chaussures à clous', note: 'Interdites depuis longtemps. On comprend vite pourquoi', forme: 'chaussures', attire: 'enfants', force: 2 },
    { id: 'kermesse', nom: 'La coupe de la kermesse', note: 'Il manque une anse, et personne n’a avoué', forme: 'coupe', attire: 'curieux', force: 1 },
    { id: 'sifflet', nom: 'Le sifflet confisqué', note: 'L’arbitre est reparti sans. Il n’est jamais revenu le chercher', forme: 'sifflet', attire: 'curieux', force: 2 },
    { id: 'serieux', nom: 'La photo où personne ne sourit', note: 'Onze moustaches, un ballon, et un chien au premier rang', forme: 'photo', attire: 'anciens', force: 1 },
    { id: 'lacet', nom: 'Le ballon à lacet', note: 'Une tête mal placée, et on lisait la couture sur le front', forme: 'ballon', attire: 'enfants', force: 1 },
  ], m = assurerMemoire(p), s = p.souvenirs, g = p.garderobe?.retro, r = m.records.victoire;
  for (const t of m.trophees.slice(-3)) l.push({ id: `coupe:${t.annee}:${t.titre}`, nom: t.titre, note: `${t.annee}. Elle a dormi une nuit chez le gardien`, forme: 'coupe', attire: 'curieux', force: 4 });
  for (const x of legendes(p, 3).filter((x) => x.legende)) l.push({ id: `pieds:${x.id}`, nom: `Les chaussures de ${x.nom}`, note: `${x.matchs} matchs${x.buts ? `, ${x.buts} but${x.buts > 1 ? 's' : ''}` : ''}, une seule paire de lacets`, forme: 'chaussures', attire: 'enfants', force: 4 });
  if (r && r.valeur >= 3) l.push({ id: 'large', nom: 'Le ballon du plus large', note: r.texte.replace(/\.$/, ''), forme: 'ballon', attire: 'enfants', force: 3 });
  if (g?.porte) l.push({ id: `retro:${g.epoque}`, nom: `Le maillot façon ${g.epoque}`, note: 'Porté un dimanche, taché pour toujours', forme: 'maillot', attire: 'anciens', force: 3 });
  for (const j of s?.jubiles ?? []) l.push({ id: `jubile:${j.age}`, nom: `La photo des ${j.age} ans`, note: 'Tout le village est dessus, sauf celui qui la prenait', forme: 'photo', attire: 'anciens', force: 4 });
  if (s?.jubiles?.some((j) => j.forme === 'livre')) l.push({ id: 'livre', nom: 'Le livre du club', note: 'Deux cents pages, onze fautes, une par joueur', forme: 'livre', attire: 'curieux', force: 3 });
  for (const x of (p.honneurs?.chars ?? []).slice(-1)) l.push({ id: `char:${x.annee}`, nom: 'Le drap du char', note: `${x.titre}. Il y a encore un bonbon collé dedans`, forme: 'photo', attire: 'enfants', force: 4 });
  if (p.honneurs?.affiche) l.push({ id: `but:${p.honneurs.affiche.annee}`, nom: `Le but de ${p.honneurs.affiche.nom}`, note: 'L’affiche du but de l’année, signée par le poteau', forme: 'photo', attire: 'curieux', force: 3 });
  if (p.entraide?.repos?.boite) l.push({ id: 'boite', nom: 'La boîte de Gaston', note: 'Des billets, des photos, une dent. Personne ne veut savoir pour la dent', forme: 'photo', attire: 'anciens', force: 3 });
  return l;
}
export const soclesMusee = (p: Partie): (ObjetMusee | null)[] => { const l = objetsMusee(p), s = p.souvenirs?.musee?.socles ?? []; return Array.from({ length: SOCLES }, (_, i) => l.find((x) => x.id === s[i]) ?? null); };
/** Qui vient : trois objets pour le même public forment un vrai coin, et ça se dit. */
export function visiteursMusee(p: Partie): Record<PublicMusee, number> & { coin: PublicMusee | null } {
  const l = soclesMusee(p).filter((x) => x !== null), out = { anciens: 0, enfants: 0, curieux: 0, coin: null as PublicMusee | null };
  for (const k of Object.keys(PUBLICS_MUSEE) as PublicMusee[]) { const x = l.filter((o) => o.attire === k), n = x.reduce((a, o) => a + o.force, 0); if (x.length >= 3) out.coin = k; out[k] = Math.round(n * (x.length >= 3 ? 1.6 : 1) * 3); } return out;
}
export function exposer(p: Partie, i: number, id: string | null): Resultat {
  if (!museeOuvert(p) || i < 0 || i >= SOCLES) return NON; const m = (etat(p).musee ??= { socles: Array(SOCLES).fill(null) as null[], venus: 0 }), o = id === null ? null : objetsMusee(p).find((x) => x.id === id); if (o === undefined) return NON;
  if (id !== null) m.socles = m.socles.map((x) => (x === id ? null : x)); m.socles[i] = id; return { ok: true, texte: o ? `${o.note}.` : 'Le socle est vide. On voit la poussière en rond.' };
}

/* ---------- L'anniversaire ---------- */
/** Années et jours de fondation connus. Ailleurs, le président tranche. */
const FONDATIONS: Record<string, [number, string?]> = {
  'club-brugge': [1891, '11-13'], 'union-sg': [1897, '11-01'], gent: [1900], anderlecht: [1908, '05-27'], genk: [1988], 'sint-truiden': [1924, '02-23'], standard: [1898], charleroi: [1904], westerlo: [1933, '09-05'], 'oh-leuven': [2002], antwerp: [1880],
  'cercle-brugge': [1899, '04-09'], mechelen: [1904], 'zulte-waregem': [2001, '07-01'], kortrijk: [1901], beerschot: [1899], dender: [1935], eupen: [1945, '07-09'], 'patro-eisden': [1942], 'francs-borains': [1949], hasselt: [2001], virton: [1922, '04-14'], seraing: [1922], 'rfc-liege': [1892],
};
export const fondationConnue = (p: Partie): number | null => FONDATIONS[p.clubId]?.[0] ?? p.souvenirs?.ne ?? null;
export const fondationProposee = (p: Partie): number => 1919 + Rng.fromSeed(`ne:${p.clubId}`).int(0, 45);
export const jourFondation = (p: Partie): string => FONDATIONS[p.clubId]?.[1] ?? ['09-12', '09-26', '10-10', '04-11', '04-25', '05-09'][Rng.fromSeed(`jour:${p.clubId}`).int(0, 5)]!;
/** Pendant une semaine, chaque année ; l'âge manque tant que personne n'a tranché l'année. */
export function anniversaireOuvert(p: Partie): { annee: number; age: number | null } | null {
  const an = Number(p.date.slice(0, 4)), d = `${an}-${jourFondation(p)}`, n = fondationConnue(p); if (p.date < d || p.date > addDays(d, 6) || p.souvenirs?.fete?.annee === an || (n !== null && n >= an)) return null; return { annee: an, age: n === null ? null : an - n };
}
export const estJubile = (age: number): boolean => age % 25 === 0;
export function fixerFondation(p: Partie, annee: number): Resultat {
  if (fondationConnue(p) !== null || annee < 1880 || annee >= Number(p.date.slice(0, 4))) return NON; etat(p).ne = annee; return { ok: true, texte: `Ce sera ${annee}. Le vieux registre a pris l’eau, il ne dira pas le contraire.` };
}
export const PARTS: Record<PartGateau, { nom: string; dit: string; attend: string }> = {
  doyenne: { nom: 'La doyenne', dit: 'Elle a mangé le premier gâteau du club, petite fille. « Il était meilleur. »', attend: 'La doyenne a mis sa broche. Elle a déjà sa fourchette en main' },
  petit: { nom: 'Le plus jeune', dit: 'Il en a jusqu’aux oreilles. Sa mère prend trente photos.', attend: 'Le plus jeune n’a pas quitté le gâteau des yeux depuis une heure' },
  cuisine: { nom: 'La cuisinière', dit: 'Personne ne lui coupe jamais une part. Elle doit s’asseoir.', attend: 'La cuisinière s’est levée à cinq heures. Elle essuie déjà la table' },
  patron: { nom: 'Le sponsor', dit: 'Il a droit à la part avec le logo. Il la regarde, il n’ose plus la manger.', attend: 'Le sponsor a payé les bougies. Il l’a dit deux fois' },
};
/** Chaque année, quelqu'un espère la première part plus que les autres. */
export const quiAttend = (p: Partie): PartGateau => (['doyenne', 'petit', 'cuisine', 'patron'] as const)[Rng.fromSeed(`part:${p.seed}:${p.date.slice(0, 4)}`).int(0, 3)]!;
export const JUBILES: Record<FormeJubile, { nom: string; effet: string }> = {
  anciens: { nom: 'Le match des anciens', effet: 'Le public adore. Les genoux beaucoup moins.' },
  bal: { nom: 'Le bal sous chapiteau', effet: 'La grosse recette, et des bénévoles sur les rotules.' },
  livre: { nom: 'Le livre du club', effet: 'Il se vend petit à petit, toute l’année.' },
};
export const coutJubile = (p: Partie, f: FormeJubile): number => petit(p, f === 'anciens' ? 260 : f === 'bal' ? 900 : 620);
export const coutGateau = (p: Partie): number => petit(p, 50);
export function feterAnniversaire(p: Partie, part: PartGateau, forme?: FormeJubile): Resultat {
  const a = anniversaireOuvert(p); if (!a || a.age === null) return NON; const jub = estJubile(a.age); if (jub && !forme) return NON; const c = coutGateau(p) + (jub ? coutJubile(p, forme!) : 0); if (!peutPayer(p, c)) return manque(c); mouvement(p, 'événements', -c);
  const s = etat(p), attendu = quiAttend(p), plus = part === attendu ? 1.5 : 1, v = assurerVie(p); if (part === 'doyenne') bouger(p, 'supporters', 3 * plus); if (part === 'petit') bouger(p, 'enfants', part === attendu ? 2 : 1); if (part === 'cuisine') bouger(p, 'benevoles', 3 * plus); if (part === 'patron') { const x = v.sponsors.filter((o) => !o.nature && !o.part).sort((m, n) => (m.visibilite ?? 0) - (n.visibilite ?? 0))[0]; if (x) { x.visibilite = (x.visibilite ?? 0) + (part === attendu ? 3 : 2); x.fidele = true; } }
  if (part !== attendu) { if (attendu === 'doyenne') bouger(p, 'supporters', -1); if (attendu === 'cuisine') bouger(p, 'benevoles', -1); }
  let suite = ''; if (jub) {
    (s.jubiles ??= []).push({ annee: a.annee, age: a.age, forme: forme! }); const n = Math.max(40, Math.min(400, assurerSupporters(p).noyau * 2));
    if (forme === 'anciens') { const x = petit(p, 420); mouvement(p, 'entrées', x); bouger(p, 'supporters', 5); bouger(p, 'reputation', 1); suite = ` Les anciens ont tenu vingt minutes. ${euros(x)} aux entrées, et deux chevilles.`; }
    if (forme === 'bal') { const x = petit(p, 1500 + n * 2); mouvement(p, 'événements', x); bouger(p, 'benevoles', -4); bouger(p, 'commune', 2); suite = ` Le bal a fini au petit matin. ${euros(x)} de recette, et personne pour ranger les chaises.`; }
    if (forme === 'livre') { s.livre = { reste: 12 }; bouger(p, 'commune', 1); suite = ' Le livre part chez l’imprimeur. Chacun demande déjà s’il est dedans.'; }
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club a ${a.age} ans. ${JUBILES[forme!].nom}, et une photo de tout le monde pour le musée.` });
  } else p.nouvelles.push({ date: p.date, type: 'club', texte: `${a.age} bougies au clubhouse. Il a fallu s’y mettre à plusieurs.` });
  s.fete = { annee: a.annee, age: a.age, part, date: p.date, ...(forme && jub ? { forme } : {}) }; return { ok: true, texte: `${PARTS[part].dit}${suite}` };
}
/** Des fanions autour du terrain, la semaine de l'anniversaire. */
export const fanionsDehors = (p: Partie): boolean => !!anniversaireOuvert(p) || (!!p.souvenirs?.fete && daysBetween(p.souvenirs.fete.date, p.date) <= (p.souvenirs.fete.forme ? 30 : 7));

/* ---------- Le grand nettoyage de printemps ---------- */
export const CORVEES: Record<Corvee, { nom: string; fait: string; effet: string; ou?: Installation }> = {
  cloture: { nom: 'La main courante', fait: 'Repeinte aux couleurs du club. Le voisin a la main rouge depuis ce matin.', effet: 'Les supporters s’y appuieront tout l’été.' },
  fleurs: { nom: 'Les parterres', fait: 'Des fleurs, enfin. Un ballon tombera dedans avant ce soir.', effet: 'La commune passe devant tous les jours.' },
  tribune: { nom: 'La tribune', fait: 'Sous la mousse, il y avait des sièges.', effet: 'La tribune s’use moins vite.', ou: 'tribune' },
  buvette: { nom: 'La buvette', fait: 'On a retrouvé la couleur du carrelage. Personne n’avait la même en tête.', effet: 'La buvette reprend un coup de jeune.', ou: 'buvette' },
  vestiaires: { nom: 'Les vestiaires', fait: 'Trois chaussettes, un sandwich de décembre, et de nouveau de l’air.', effet: 'Les vestiaires reprennent un coup de jeune.', ou: 'vestiaires' },
  terrain: { nom: 'Les taupinières', fait: 'Quatorze taupinières rebouchées. La taupe regardait.', effet: 'La pelouse en a besoin avant l’été.', ou: 'terrain' },
};
/** Du 15 mars au 30 avril, une fois par an. */
export function obstacleMenage(p: Partie): string | null { const m = p.date.slice(5); return m < '03-15' || m > '04-30' ? 'Il se fait au printemps, de la mi-mars à la fin avril.' : p.souvenirs?.menage?.annee === Number(p.date.slice(0, 4)) ? 'C’est fait pour cette année. Tout le monde a encore mal au dos.' : null; }
/** Le nombre de corvées possibles en une matinée dépend de qui vient. */
export const brasMenage = (p: Partie): number => { const v = assurerVie(p); return Math.max(2, 1 + (v.benevoles.length >= 6 || enPro(p) ? 1 : 0) + (assurerSupporters(p).humeur >= 55 ? 1 : 0) + (assurerSupporters(p).clubSupporters ? 1 : 0)); };
export const coutTournee = (p: Partie): number => petit(p, 60);
export function finirMenage(p: Partie, faites: Corvee[], tournee: boolean): Resultat {
  const l = [...new Set(faites)]; if (obstacleMenage(p) || !l.length || l.length > brasMenage(p)) return NON; const c = tournee ? coutTournee(p) : 0; if (!peutPayer(p, c)) return manque(c); if (c) mouvement(p, 'supporters', -c); const s = assurerStade(p);
  for (const x of l) { const o = CORVEES[x].ou; if (o) s.installations[o].etat = clamp(s.installations[o].etat + (enPro(p) ? 4 : 8)); else if (x === 'cloture') bouger(p, 'supporters', 4); else bouger(p, 'commune', 4); }
  bouger(p, 'benevoles', tournee ? 3 : -2); etat(p).menage = { annee: Number(p.date.slice(0, 4)), date: p.date, fait: l, tournee }; p.nouvelles.push({ date: p.date, type: 'club', texte: `Grand nettoyage de printemps : ${l.map((x) => CORVEES[x].nom.toLowerCase()).join(', ')}. ${tournee ? 'Et une tournée pour tout le monde.' : 'Et chacun a payé sa bière.'}` });
  return { ok: true, texte: tournee ? 'Des mains sales autour des verres. C’était presque mieux que le travail.' : 'Chacun rentre chez soi, un peu vite. Il fallait peut-être offrir à boire.' };
}
/** Ce qui se voit encore dehors : le nettoyage tient jusqu'aux premiers froids. */
export const propreDehors = (p: Partie): Corvee[] => { const m = p.souvenirs?.menage; return m && daysBetween(m.date, p.date) < 240 ? m.fait : []; };

/* ---------- Au fil des mois ---------- */
export function souvenirsJour(p: Partie): void {
  const s = p.souvenirs; if (!s || !debutDeMois(p.date)) return;
  if (s.livre) { mouvement(p, 'boutique', petit(p, 105)); if (--s.livre.reste <= 0) delete s.livre; }
  if (s.musee && museeOuvert(p)) { const v = visiteursMusee(p), n = v.anciens + v.enfants + v.curieux; if (!n) return; if (v.anciens) bouger(p, 'supporters', Math.min(1.8, v.anciens / 18)); if (v.enfants) bouger(p, 'jeunes', Math.min(.7, v.enfants / 45)); if (v.curieux) bouger(p, 'commune', Math.min(1.5, v.curieux / 20)); const r = petit(p, n * 2); if (r) mouvement(p, 'événements', r); s.musee.venus += n; s.musee.mois = { venus: n, recette: r }; }
}
/** Le jour même, le club s'arrête un instant. */
export const rendezVousSouvenirs = (p: Partie): string | null => (p.date.slice(5) === jourFondation(p) && anniversaireOuvert(p) ? 'C’est l’anniversaire du club. Le gâteau est arrivé avant les invités.' : null);
