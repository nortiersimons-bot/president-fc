/**
 * Courrier du club (lettres et courriels avec des réponses qui comptent), gazette locale du lundi et réseaux sociaux.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, type Resultat } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerCarriere } from './carriere.ts';
import { adversairesAmicaux, programmerAmical } from './coupes.ts';

export interface Lettre { id: number; modele: string; date: string; de: string; objet: string; texte: string; choix: string[]; reponse?: number; resultat?: string }

export interface Reseau { abonnes: number; derniere?: string; parType?: Partial<Record<Publication, string>>; billetterie?: string; publications: { date: string; type: Publication; texte: string }[] }

export interface Courrier { lettres: Lettre[]; nextId: number; vus: Record<string, string>; reseau: Reseau }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NOMS = ['Mme Lejeune', 'M. Hubert', 'Mme Collard', 'M. Pirson', 'Mme Bastin', 'M. Delvaux'];

function echelle(p: Partie): number {
  return Math.max(1, ECHELLE[niveau(p)]!.spect / 45);
}

export function assurerCourrier(p: Partie): Courrier {
  if (p.courrier) return p.courrier;
  p.courrier = { lettres: [], nextId: 1, vus: {}, reseau: { abonnes: Math.round(ECHELLE[niveau(p)]!.spect * 2.2), publications: [] } };
  return p.courrier;
}

interface Modele {
  possible: (p: Partie) => boolean;
  ecrire: (p: Partie, rng: Rng) => { de: string; objet: string; texte: string; choix: string[] };
  repondre: (p: Partie, choix: number, rng: Rng, l: Lettre) => string;
}

const MODELES: Record<string, Modele> = {
  voisin: {
    possible: (p) => !p.stade?.equipements?.filets,
    ecrire: (p, rng) => ({ de: `${rng.pick(NOMS)}, voisine du terrain`, objet: 'Encore des ballons dans mon jardin', texte: 'Trois ballons cette semaine, et mes tulipes n’ont rien demandé. J’en ai parlé à l’échevin.', choix: ['S’excuser et lui offrir deux entrées', 'Promettre des filets pare-ballons', 'Ne pas répondre'] }),
    repondre: (p, c) => {
      const v = assurerVie(p);
      if (c === 0) { v.commune.relation = clamp(v.commune.relation + 2); return 'Elle viendra peut-être au prochain match.'; }
      if (c === 1) { v.commune.relation = clamp(v.commune.relation + 4); return 'L’échevin a eu écho de votre promesse : à vous de la tenir (Stade › Équipements).'; }
      v.commune.relation = clamp(v.commune.relation - 5); return 'Elle est allée se plaindre à la commune.';
    },
  },
  parent: {
    possible: (p) => (p.jeunes?.equipes.length ?? 0) > 0,
    ecrire: (p, rng) => {
      const e = rng.pick(p.jeunes!.equipes);
      return { de: `Un parent des ${e.cat}`, objet: 'Mon fils ne joue jamais', texte: `Mon fils reste sur le banc chez les ${e.cat}. Je paie la cotisation comme tout le monde. Je veux une explication.`, choix: ['Recevoir le parent avec le formateur', 'Soutenir le formateur sans discuter', 'Rappeler que tous les enfants jouent'] };
    },
    repondre: (p, c) => {
      const v = assurerVie(p);
      const f = v.benevoles.filter((b) => b.role === 'formateur');
      if (c === 0) { for (const b of f) b.motivation = clamp(b.motivation - 2); return 'Discussion franche. Le parent repart rassuré et se propose même d’aider le samedi.'; }
      if (c === 1) { for (const b of f) b.motivation = clamp(b.motivation + 5); return 'Les formateurs apprécient votre soutien. Le parent, beaucoup moins.'; }
      return 'Le parent se calme. Les formateurs devront faire tourner davantage.';
    },
  },
  journal: {
    possible: () => true,
    ecrire: () => ({ de: 'Le correspondant du journal local', objet: 'Demande d’interview', texte: 'Je prépare un portrait du club pour l’édition régionale. Vous auriez une demi-heure cette semaine ?', choix: ['Accepter avec plaisir', 'Décliner poliment'] }),
    repondre: (p, c) => {
      if (c === 1) return 'Pas d’article cette fois.';
      const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 3);
      const k = assurerCarriere(p); k.reputation = clamp(k.reputation + 1);
      assurerCourrier(p).reseau.abonnes += Math.round(15 * echelle(p));
      return 'Un beau portrait en page régionale : on en parle au bar.';
    },
  },
  amical: {
    possible: (p) => p.date.slice(5, 7) === '07' && (p.coupes?.amicaux.length ?? 0) < 4,
    ecrire: (p, rng) => {
      const adv = rng.pick(adversairesAmicaux(p).slice(0, 60));
      return { de: `Le président de ${p.pyramid.clubs[adv]!.short}`, objet: `Un amical chez nous ? [${adv}]`, texte: `Nous cherchons un adversaire pour un match de préparation. Vous seriez les bienvenus chez nous un samedi.`, choix: ['Accepter', 'Décliner'] };
    },
    repondre: (p, c, _rng, l) => {
      if (c === 1) return 'Une autre fois, peut-être.';
      const adv = /\[(.+)\]$/.exec(l.objet)?.[1];
      return adv && p.pyramid.clubs[adv] ? programmerAmical(p, adv, false).texte : 'L’amical n’a pas pu être calé.';
    },
  },
  amende: {
    possible: () => true,
    ecrire: () => ({ de: 'Le secrétariat de la fédération', objet: 'Amende administrative', texte: 'La feuille de match de votre dernière rencontre était incomplète (numéro d’affiliation manquant). Amende : 25 €.', choix: ['Payer', 'Contester'] }),
    repondre: (p, c, rng) => {
      if (c === 0) { mouvement(p, 'arbitrage', -25); return 'Amende payée.'; }
      if (rng.chance(0.5)) return 'Contestation acceptée : votre secrétaire avait gardé une copie. Amende annulée.';
      mouvement(p, 'arbitrage', -40); return 'Contestation rejetée : l’amende passe à 40 € avec les frais.';
    },
  },
  fete: {
    possible: (p) => ['05', '06', '08', '09'].includes(p.date.slice(5, 7)),
    ecrire: () => ({ de: 'L’échevin des fêtes', objet: 'Fête du village', texte: 'La commune organise la fête du village dans trois semaines. Le club tiendrait-il un stand de boissons ?', choix: ['Tenir un stand', 'Décliner'] }),
    repondre: (p, c) => {
      const v = assurerVie(p);
      if (c === 1) { v.commune.relation = clamp(v.commune.relation - 2); return 'La commune note votre absence.'; }
      const dispo = v.benevoles.filter((b) => b.motivation >= 35);
      if (dispo.length < 3) { v.commune.relation = clamp(v.commune.relation - 3); return 'Faute de bénévoles, le stand a fermé à 20 h. Pas glorieux.'; }
      for (const b of dispo.slice(0, 4)) b.motivation = clamp(b.motivation - 4);
      const gain = Math.round(300 * Math.sqrt(echelle(p)));
      mouvement(p, 'événements', gain);
      v.commune.relation = clamp(v.commune.relation + 5);
      return `Stand plein toute la soirée : ${gain} € pour le club et une commune ravie.`;
    },
  },
  anciens: {
    possible: () => true,
    ecrire: (_p, rng) => ({ de: `${rng.pick(['Jojo', 'Fredo', 'Bébert', 'Mimile'])}, ancien capitaine`, objet: 'Match des anciens', texte: 'Les anciens de la grande époque voudraient rejouer un match au club, avec un barbecue après. On s’occupe de tout.', choix: ['Avec plaisir', 'Pas cette saison'] }),
    repondre: (p, c) => {
      if (c === 1) return 'Ils ont promis de redemander.';
      const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 4); s.noyau += 2;
      mouvement(p, 'buvette', Math.round(180 * Math.sqrt(echelle(p))));
      return 'Belle journée : des larmes, des souvenirs, et une buvette qui a bien tourné.';
    },
  },
  sponsor: {
    possible: (p) => (p.vie?.sponsors.length ?? 0) > 0,
    ecrire: (p, rng) => {
      const s = rng.pick(p.vie!.sponsors);
      return { de: s.nom, objet: `Inauguration [${s.id}]`, texte: 'Nous inaugurons notre nouveau magasin samedi. Votre présence nous ferait plaisir.', choix: ['Y aller', 'S’excuser'] };
    },
    repondre: (p, c, _rng, l) => {
      const id = /\[(.+)\]$/.exec(l.objet)?.[1];
      const s = p.vie?.sponsors.find((x) => x.id === id);
      if (c === 1) return 'Le sponsor comprend, mais il retient.';
      if (s) s.fidele = true;
      return 'Une poignée de main, une photo, un verre : ce sponsor renouvellera sans discuter.';
    },
  },
  ecole: {
    possible: (p) => (p.jeunes?.equipes.length ?? 0) > 0,
    ecrire: () => ({ de: 'La directrice de l’école communale', objet: 'Initiation au football', texte: 'Nos élèves de 3e primaire aimeraient une matinée d’initiation au football. Un de vos formateurs pourrait-il venir ?', choix: ['Envoyer un formateur', 'Pas le temps'] }),
    repondre: (p, c) => {
      if (c === 1) return 'L’école ira voir le club de la commune voisine.';
      const e = p.jeunes!.equipes[0]!;
      e.enfants += 3;
      return `Matinée réussie : trois enfants s’inscrivent chez les ${e.cat}.`;
    },
  },
  banc: {
    possible: (p) => {
      const m = p.matchs.at(-1);
      if (!m || addDays(m.date, 5) < p.date) return false;
      const dom = m.homeId === p.clubId;
      return (dom ? m.result.homeGoals < m.result.awayGoals : m.result.awayGoals < m.result.homeGoals);
    },
    ecrire: () => ({ de: 'Le comité provincial', objet: 'Comportement de votre banc', texte: 'L’arbitre signale des propos déplacés de votre banc lors du dernier match. Vos explications sont attendues.', choix: ['Rappeler le staff à l’ordre', 'Défendre son staff'] }),
    repondre: (p, c) => {
      if (c === 0) { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance - 2); return 'Le dossier est classé. Le staff fait la tête.'; }
      mouvement(p, 'arbitrage', -50); const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + 3); return 'Amende de 50 €, mais le vestiaire a vu que vous les défendiez.';
    },
  },
};

/** Mardi et vendredi : il peut arriver du courrier. Les lettres sans réponse expirent après trois semaines. */
export function courrierJour(p: Partie): void {
  const c = assurerCourrier(p);
  for (const l of c.lettres) if (l.reponse === undefined && !l.resultat && addDays(l.date, 21) < p.date) l.resultat = 'Sans réponse.';
  if (c.lettres.length > 40) c.lettres = c.lettres.slice(-40);
  const j = weekday(p.date);
  if (j !== 2 && j !== 5) return;
  const rng = Rng.fromSeed(`courrier:${p.seed}:${p.date}`);
  if (!rng.chance(0.4) || nonLues(p).length >= 5) return;
  const ids = Object.keys(MODELES).filter((k) => MODELES[k]!.possible(p) && (!c.vus[k] || addDays(c.vus[k]!, 75) <= p.date));
  if (!ids.length) return;
  const k = rng.pick(ids);
  const e = MODELES[k]!.ecrire(p, rng);
  c.lettres.push({ id: c.nextId++, modele: k, date: p.date, ...e });
  c.vus[k] = p.date;
}

export function nonLues(p: Partie): Lettre[] {
  return (p.courrier?.lettres ?? []).filter((l) => l.reponse === undefined && !l.resultat);
}

export function repondre(p: Partie, id: number, choix: number): Resultat {
  const c = assurerCourrier(p);
  const l = c.lettres.find((x) => x.id === id);
  if (!l || l.reponse !== undefined || l.resultat) return { ok: false, texte: 'Ce courrier est déjà traité.' };
  l.reponse = choix;
  const r = MODELES[l.modele]!.repondre(p, choix, Rng.fromSeed(`reponse:${p.seed}:${l.id}`), l);
  l.resultat = r;
  return { ok: true, texte: r };
}

/* ---------- Réseaux sociaux du club ---------- */

export type Publication = 'resultat' | 'coulisses' | 'sponsors' | 'benevoles' | 'billetterie';
export const PUBLICATIONS: Record<Publication, { nom: string; effet: string }> = {
  resultat: { nom: 'Le résultat du week-end', effet: 'Plus d’abonnés après une victoire.' },
  coulisses: { nom: 'Les coulisses du club', effet: 'Les supporters se sentent proches du club.' },
  sponsors: { nom: 'Merci à nos sponsors', effet: 'Les sponsors apprécient d’être cités.' },
  benevoles: { nom: 'Appel aux bénévoles', effet: 'Le prochain appel aux bénévoles a plus de chances.' },
  billetterie: { nom: 'Venez nombreux dimanche', effet: 'Un peu plus de public au prochain match à domicile.' },
};

export function publier(p: Partie, type: Publication): Resultat {
  const c = assurerCourrier(p);
  const r = c.reseau;
  // Plusieurs publications possibles ; le même sujet deux fois en deux jours lasse.
  const parType = (r.parType ??= {});
  if (parType[type] && addDays(parType[type]!, 2) > p.date) return { ok: false, texte: 'Ce sujet vient d’être publié : variez.' };
  parType[type] = p.date;
  const lasse = !!r.derniere && addDays(r.derniere, 1) > p.date; // trop de messages le même jour : moins d'effet
  r.derniere = p.date;
  const rng = Rng.fromSeed(`reseau:${p.seed}:${p.date}:${type}`);
  const m = p.matchs.at(-1);
  const victoire = !!m && (m.homeId === p.clubId ? m.result.homeGoals > m.result.awayGoals : m.result.awayGoals > m.result.homeGoals);
  let gain = Math.round(r.abonnes * (0.004 + rng.next() * 0.006)) + 2;
  if (lasse) gain = Math.round(gain / 2);
  let texte = '';
  if (type === 'resultat') { if (victoire) gain *= 3; texte = victoire ? 'Victoire partagée, likes en pagaille.' : 'Le résultat est publié, sans enthousiasme.'; }
  if (type === 'coulisses') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 2); texte = 'Photos du vestiaire et du bar : les supporters adorent.'; }
  if (type === 'sponsors') { for (const s of p.vie?.sponsors ?? []) s.visibilite = (s.visibilite ?? 0) + 1; texte = 'Les sponsors ont partagé la publication.'; }
  if (type === 'benevoles') { const v = assurerVie(p); v.bonusAppel = p.date; texte = 'Publication partagée par les parents : lancez votre appel cette semaine.'; }
  if (type === 'billetterie') { r.billetterie = p.date; texte = 'L’événement est créé : on attend du monde dimanche.'; }
  r.abonnes += gain;
  r.publications.push({ date: p.date, type, texte });
  if (r.publications.length > 20) r.publications = r.publications.slice(-20);
  return { ok: true, texte: `${texte} (+${gain} abonnés)` };
}

/** Bonus d'affluence d'une publication « billetterie » récente. */
export function bonusReseau(p: Partie): number {
  const b = p.courrier?.reseau.billetterie;
  return b && addDays(b, 7) >= p.date ? 1.05 : 1;
}

/* ---------- Gazette locale ---------- */

export interface Gazette { date: string; une: { titre: string; texte: string }; breves: string[]; ailleurs: string[] }

/** Place du club au classement avec les seuls matchs joués avant une date (0 si aucun match joué). */
function positionAu(p: Partie, avant: string): number {
  const pts = new Map<string, [number, number, number]>(p.pyramid.series[p.seriesId]!.clubIds.map((id) => [id, [0, 0, 0]]));
  let joues = 0;
  for (const r of p.pyramid.rounds[p.seriesId] ?? []) {
    if (r.date >= avant) continue;
    for (const [h, a, hg, ag] of r.matches) {
      if (hg < 0) continue;
      const H = pts.get(h), A = pts.get(a);
      if (!H || !A) continue;
      if (h === p.clubId || a === p.clubId) joues++;
      H[1] += hg - ag; A[1] += ag - hg; H[2] += hg; A[2] += ag;
      if (hg > ag) H[0] += 3; else if (hg < ag) A[0] += 3; else { H[0]++; A[0]++; }
    }
  }
  if (!joues) return 0;
  const tri = [...pts.entries()].sort((x, y) => y[1][0] - x[1][0] || y[1][1] - x[1][1] || y[1][2] - x[1][2]);
  return tri.findIndex(([id]) => id === p.clubId) + 1;
}

/** La gazette du lundi, tirée de ce qui s'est passé au club et dans la série. */
export function gazette(p: Partie): Gazette | null {
  let lundi = p.date;
  while (weekday(lundi) !== 1) lundi = addDays(lundi, -1);
  const debut = addDays(lundi, -7);
  const club = p.pyramid.clubs[p.clubId]!;
  const m = [...p.matchs].reverse().find((x) => x.date >= addDays(lundi, -10) && x.date < lundi);
  const breves = p.nouvelles.filter((n) => n.date >= debut && n.date < lundi && !/^Absents|^Comité ·|^Indisponibles/.test(n.texte)).slice(-5).map((n) => n.texte);
  let une: Gazette['une'];
  if (m) {
    const dom = m.homeId === p.clubId;
    const pour = dom ? m.result.homeGoals : m.result.awayGoals, contre = dom ? m.result.awayGoals : m.result.homeGoals;
    const adv = p.pyramid.clubs[dom ? m.awayId : m.homeId]!.short;
    // Classement tel qu'il était le lundi de parution (pas celui d'aujourd'hui).
    const pos = positionAu(p, lundi);
    const ecart = pour - contre;
    const coupe = m.seriesId.startsWith('coupe:');
    const tab = m.result.penalties ? (dom ? [m.result.penalties.home, m.result.penalties.away] : [m.result.penalties.away, m.result.penalties.home]) : null;
    const qualifie = ecart > 0 || (ecart === 0 && !!tab && tab[0]! > tab[1]!);
    const titre = coupe
      ? (qualifie ? `${club.short} passe en coupe face à ${adv}` : `${club.short} sorti de la coupe par ${adv}`)
      : ecart >= 3 ? `${club.short} écrase ${adv}` : ecart > 0 ? `${club.short} s’impose face à ${adv}` : ecart === 0 ? `Partage des points entre ${club.short} et ${adv}` : ecart <= -3 ? `Lourde défaite de ${club.short}` : `${club.short} chute contre ${adv}`;
    const buteurs: string[] = [];
    for (const e of m.result.events) if (e.type === 'goal' && e.side === (dom ? 'home' : 'away')) { const j = p.players[e.playerId]; if (j) buteurs.push(j.lastName); }
    const score = `${pour}-${contre}${m.result.extraTime ? ' après prolongation' : ''}${tab ? ` (${tab[0]}-${tab[1]} aux tirs au but)` : ''}`;
    une = { titre, texte: `${score}${buteurs.length ? `, buts de ${[...new Set(buteurs)].join(', ')}` : ''}.${pos ? ` Le club pointe à la ${pos}e place${pos === 1 ? ', en tête' : ''}.` : ''}` };
  } else if (!breves.length) return null;
  else une = { titre: `Semaine calme du côté de ${club.short}`, texte: 'Pas de match, mais le club ne chôme pas.' };
  // Ailleurs dans la série : les scores de la dernière journée.
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  const r = [...rounds].reverse().find((x) => x.date >= debut && x.date < lundi);
  const ailleurs = (r?.matches ?? []).filter((x) => x[2] >= 0 && x[0] !== p.clubId && x[1] !== p.clubId).slice(0, 5)
    .map((x) => `${p.pyramid.clubs[x[0]]!.short} ${x[2]}-${x[3]} ${p.pyramid.clubs[x[1]]!.short}`);
  return { date: lundi, une, breves, ailleurs };
}
