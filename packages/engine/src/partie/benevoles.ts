/**
 * Bénévoles, plus loin : profil (pilier, retraité, parent, étudiant, râleur), savoir-faire, disponibilité,
 * postes du jour de match, défraiement de volontaire, formations, mise à l'honneur, départs.
 *
 * Réglages du jeu calés sur le réel : un volontaire peut être défrayé forfaitairement (42,31 € par jour au plus en
 * 2025) sans statut de travailleur ; un match amateur demande au moins un délégué du club, quelqu'un à l'entrée, au
 * bar et pour le terrain ; beaucoup de bénévoles de clubs sont des parents de jeunes joueurs ou des retraités.
 */
import { Rng } from '../rng.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Benevole, type Resultat, type Role } from './vie.ts';

export type Profil = 'pilier' | 'retraité' | 'parent' | 'étudiant' | 'râleur';
export const PROFILS: Record<Profil, { nom: string; texte: string; usure: number; dispo: [number, number] }> = {
  pilier: { nom: 'Pilier du club', texte: 'Là depuis toujours, ne lâche rien.', usure: 0.6, dispo: [8, 14] },
  retraité: { nom: 'Retraité', texte: 'Du temps à revendre, aime qu’on le consulte.', usure: 0.9, dispo: [8, 16] },
  parent: { nom: 'Parent de jeune', texte: 'Motivé tant que son enfant joue au club.', usure: 1, dispo: [3, 6] },
  étudiant: { nom: 'Étudiant', texte: 'Plein d’énergie, moins dispo en période d’examens.', usure: 1.2, dispo: [2, 6] },
  râleur: { nom: 'Râleur au grand cœur', texte: 'Fait le boulot, mais le fait savoir.', usure: 1.3, dispo: [4, 10] },
};

/** Défraiement forfaitaire d'un volontaire par jour de présence (plafond légal 2025). */
export const DEFRAIEMENT_JOUR = 42.31;

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

/** Profil, savoir-faire et disponibilité, créés au besoin (stables pour un même bénévole). */
export function detail(p: Partie, b: Benevole): Required<Pick<Benevole, 'profil' | 'savoir' | 'heures'>> {
  if (!b.profil || !b.savoir || !b.heures) {
    const rng = Rng.fromSeed(`benevole:${p.seed}:${b.id}:${b.nom}`);
    b.profil ??= rng.pick<Profil>(['pilier', 'retraité', 'retraité', 'parent', 'parent', 'étudiant', 'râleur']);
    b.savoir ??= rng.int(1, 4);
    b.heures ??= rng.int(...PROFILS[b.profil].dispo);
  }
  return { profil: b.profil, savoir: b.savoir, heures: b.heures };
}

/**
 * Qui fait tourner le club un jour de match, selon le niveau (comme dans le réel) :
 * - provinciales : des bénévoles ; le président peut engager des jobistes en renfort ;
 * - D3 et D2 amateurs : bénévoles et jobistes ;
 * - D1 amateurs et Challenger : des employés du club et des jobistes engagés pour le match comblent ce qui manque ;
 * - Pro League : le bar est confié à un traiteur, l'accueil à des stewards payés ; les bénévoles ne font plus que
 *   l'appoint (supporters, jeunes, événements).
 */
export type ModeJourMatch = 'bénévoles' | 'mixte' | 'salariés' | 'prestataires';
export function modeJourMatch(p: Partie): ModeJourMatch {
  const l = niveau(p);
  return l >= 6 ? 'bénévoles' : l >= 4 ? 'mixte' : l >= 2 ? 'salariés' : 'prestataires';
}
/** Coût d'un jobiste ou steward pour un jour de match (environ 5 à 6 heures, charges comprises). */
export function tarifJobiste(p: Partie): number {
  const l = niveau(p);
  return l >= 6 ? 60 : l >= 4 ? 70 : 85;
}

export interface PosteMatch { role: Role; nom: string; besoin: number; benevoles: number; renforts: number; presents: number; renfortsAuto: boolean }

/** Postes à tenir un jour de match à domicile, et ceux qui les tiennent (bénévoles + renforts payés). */
export function postesDuMatch(p: Partie): PosteMatch[] {
  const v = assurerVie(p);
  const mode = modeJourMatch(p);
  const aff = v.derniereAffluence || ECHELLE[niveau(p)]!.spect;
  const benev = (r: Role) => v.benevoles.filter((b) => b.role === r && b.motivation >= 25).length;
  const base: { role: Role; nom: string; besoin: number }[] = [
    { role: 'buvette', nom: mode === 'prestataires' ? 'Bar (traiteur)' : 'Bar', besoin: 2 + Math.floor(aff / 150) },
    { role: 'secrétariat', nom: mode === 'prestataires' ? 'Entrée et stewards' : 'Entrée et caisse', besoin: 1 + Math.floor(aff / 400) },
    { role: 'terrain', nom: 'Terrain (traçage, filets, vestiaires)', besoin: 1 },
    { role: 'délégué', nom: mode === 'salariés' || mode === 'prestataires' ? 'Délégué (team manager)' : 'Délégué du club', besoin: 1 },
  ];
  return base.map((x) => {
    const b = benev(x.role);
    const auto = mode === 'salariés' || mode === 'prestataires';
    // Terrain et délégué : des employés du club à partir de la D1 amateurs.
    const renforts = auto ? Math.max(0, x.besoin - b) : Math.min(x.besoin, v.jobistes?.[x.role] ?? 0);
    return { ...x, benevoles: b, renforts, presents: b + renforts, renfortsAuto: auto };
  });
}

/** Part du bar tenue (0,35 à 1) : sans assez de monde, la file s'allonge et les gens renoncent. */
export function presenceBar(p: Partie): number {
  const x = postesDuMatch(p).find((y) => y.role === 'buvette')!;
  return Math.min(1, 0.35 + 0.65 * (x.presents / Math.max(1, x.besoin)));
}

/** Coût des renforts payés d'un jour de match (jobistes, stewards ; le traiteur se paie sur ses ventes). */
export function coutRenforts(p: Partie): number {
  const mode = modeJourMatch(p);
  return postesDuMatch(p).reduce((a, x) => {
    if (mode === 'prestataires' && x.role === 'buvette') return a;
    if ((mode === 'salariés' || mode === 'prestataires') && (x.role === 'terrain' || x.role === 'délégué')) return a; // employés
    return a + x.renforts * tarifJobiste(p);
  }, 0);
}

/** Engager des jobistes pour chaque match à domicile (provinciales et D3-D2 amateurs). */
export function reglerJobistes(p: Partie, role: Role, n: number): Resultat {
  const v = assurerVie(p);
  if (modeJourMatch(p) === 'salariés' || modeJourMatch(p) === 'prestataires') return { ok: false, texte: 'À ce niveau, le club engage lui-même le personnel des jours de match.' };
  v.jobistes ??= {};
  v.jobistes[role] = Math.max(0, Math.min(6, Math.round(n)));
  return { ok: true, texte: n > 0 ? `${n} jobiste${n > 1 ? 's' : ''} engagé${n > 1 ? 's' : ''} pour chaque match à domicile (${n * tarifJobiste(p)} € par match).` : 'Plus de jobistes à ce poste.' };
}

/** Part des entrées encaissées selon le monde à la caisse (sans personne, beaucoup entrent sans payer). */
export function facteurCaisse(p: Partie): number {
  const poste = postesDuMatch(p).find((x) => x.role === 'secrétariat')!;
  return poste.presents >= poste.besoin ? 1 : poste.presents > 0 ? 0.85 : 0.6;
}

/** Bonus de savoir-faire au bar (−0,1 à +0,1). */
export function savoirBuvette(p: Partie): number {
  const v = assurerVie(p);
  const l = v.benevoles.filter((b) => b.role === 'buvette' && b.motivation >= 25);
  if (!l.length) return 0;
  return (l.reduce((a, b) => a + detail(p, b).savoir, 0) / l.length - 2.5) * 0.06;
}

/** Chaque lundi : usure selon le profil, défraiements, départs de ceux qui n'en peuvent plus. */
export function benevolesJour(p: Partie): void {
  if (weekday(p.date) !== 1) return;
  const v = assurerVie(p);
  const rng = Rng.fromSeed(`benevoles:${p.seed}:${p.date}`);
  const enfants = (p.jeunes?.equipes ?? []).reduce((a, e) => a + e.enfants, 0);
  const partis: string[] = [];
  let defraiement = 0;
  for (const b of v.benevoles) {
    const d = detail(p, b);
    const f = PROFILS[d.profil];
    // Les gros horaires usent ; être défrayé aide.
    const repos = ['06', '07'].includes(p.date.slice(5, 7)) ? 3 : 0; // la trêve d'été recharge les batteries
    // La fidélité : chaque saison au club amortit l'usure (jusqu'à moitié).
    const fidelite = 1 - Math.min(0.5, anciennete(p, b) * 0.1);
    b.motivation = clamp(b.motivation - (d.heures / 20) * f.usure * fidelite + (b.defraye ? 1.2 : 0) + repos);
    if (d.profil === 'parent' && enfants === 0) b.motivation = clamp(b.motivation - 2);
    if (d.profil === 'étudiant' && (p.date.slice(5, 7) === '01' || p.date.slice(5, 7) === '06')) b.motivation = clamp(b.motivation - 1);
    if (b.defraye) defraiement += DEFRAIEMENT_JOUR * Math.min(2, Math.ceil(d.heures / 6));
    if (b.motivation < 10 && d.profil !== 'pilier' && anciennete(p, b) < 8 && rng.chance(0.2)) partis.push(b.id);
  }
  if (defraiement) mouvement(p, 'bénévoles', -defraiement);
  for (const id of partis) {
    const b = v.benevoles.find((x) => x.id === id)!;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${b.nom} arrête le bénévolat au club : « Je n’en peux plus. »` });
  }
  v.benevoles = v.benevoles.filter((b) => !partis.includes(b.id));
  renouvellement(p, rng, enfants);
}

/** Saisons passées au club (les bénévoles du départ sont là depuis longtemps). */
export function anciennete(p: Partie, b: Benevole): number {
  if (!b.depuis) {
    const r = Rng.fromSeed(`anciennete:${p.seed}:${b.id}`);
    b.depuis = `${p.pyramid.year - r.int(0, 12)}-08-01`;
  }
  return Math.max(0, (Date.parse(p.date) - Date.parse(b.depuis)) / (365.25 * 864e5));
}

const PRENOMS_B = ['Sébastien', 'Aurélie', 'Gaëtan', 'Mélanie', 'Jordan', 'Céline', 'Kevin', 'Sarah', 'Geoffrey', 'Audrey', 'Maxime', 'Julie', 'René', 'Ginette', 'Fernand', 'Monique'];
const NOMS_B = ['Lefebvre', 'Wauthier', 'Deprez', 'Hanquet', 'Moreau', 'Leclercq', 'Delcourt', 'Mahy', 'Piret', 'Lorent', 'Joris', 'Baudoux'];

/** Nom du profil, accordé au prénom. */
export function nomProfil(profil: Profil, nom: string): string {
  if (!estPrenomFeminin(nom)) return PROFILS[profil].nom;
  return ({ retraité: 'Retraitée', étudiant: 'Étudiante', râleur: 'Râleuse' } as Partial<Record<Profil, string>>)[profil] ?? PROFILS[profil].nom;
}

export function arrive(p: Partie, rng: Rng, origine: string, profil: Profil, role: Role): Benevole {
  const v = assurerVie(p);
  const b: Benevole = { id: `b${v.nextId++}`, nom: `${rng.pick(PRENOMS_B)} ${rng.pick(NOMS_B)}`, role, motivation: rng.int(65, 90), depuis: p.date, origine, profil };
  v.benevoles.push(b);
  return b;
}

/**
 * Renouvellement naturel : à la rentrée, des parents des jeunes donnent un coup de main ; d'anciens joueurs restent
 * au club ; en cours de saison, un supporter ou un voisin propose parfois ses services, surtout quand le club va bien.
 */
function renouvellement(p: Partie, rng: Rng, enfants: number): void {
  const v = assurerVie(p);
  const besoin = ECHELLE[niveau(p)]!.benevoles;
  const md = p.date.slice(5);
  const nouveaux: string[] = [];
  // Rentrée de septembre : les parents (1er lundi de septembre).
  if (md >= '09-01' && md <= '09-07') {
    const n = v.benevoles.length >= besoin * 1.5 ? 0 : Math.min(4, Math.floor(enfants / 45) + (rng.chance(0.5) ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const role: Role = enfants > 30 && !v.benevoles.some((x) => x.role === 'formateur' && x.motivation >= 25) ? 'formateur' : rng.pick(['buvette', 'buvette', 'terrain', 'secrétariat']);
      nouveaux.push(arrive(p, rng, 'parent d’un jeune', 'parent', role).nom);
    }
    if (nouveaux.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Rentrée de l’école des jeunes : ${nouveaux.join(', ')} ${nouveaux.length > 1 ? 'rejoignent' : 'rejoint'} les bénévoles.` });
  }
  // Anciens joueurs (début juillet) : ceux qui raccrochent restent parfois au club.
  if (md >= '07-01' && md <= '07-07') {
    const anciens = Object.values(p.players).filter((j) => j.clubId === null && !j.left && Date.parse(p.date) - Date.parse(j.birthDate) > 33 * 365.25 * 864e5).length;
    if (anciens && rng.chance(0.5)) {
      const b = arrive(p, rng, 'ancien joueur', rng.chance(0.3) ? 'pilier' : 'râleur', rng.pick(['terrain', 'délégué', 'buvette']));
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${b.nom}, ancien joueur du club, reste comme bénévole (${b.role}).` });
    }
  }
  // En cours de saison : un supporter ou un voisin, plus souvent quand il manque du monde et que l'ambiance est bonne.
  const humeur = p.supporters?.humeur ?? 50;
  const manque = v.benevoles.length < besoin;
  if (manque && rng.chance(0.04 * (0.5 + humeur / 100) * (v.bonusAppel && addDays(v.bonusAppel, 7) >= p.date ? 2 : 1))) {
    const origine = rng.chance(0.5) ? 'supporter' : 'voisin du terrain';
    const b = arrive(p, rng, origine, rng.pick(['retraité', 'étudiant', 'parent', 'retraité']), rng.pick(['buvette', 'terrain', 'secrétariat']));
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${b.nom} (${origine}) propose spontanément ses services (${b.role}).` });
  }
}

/** Défrayer (ou non) un bénévole : plus motivé, mais ça coûte chaque semaine. */
export function defrayer(p: Partie, id: string, oui: boolean): Resultat {
  const b = assurerVie(p).benevoles.find((x) => x.id === id);
  if (!b) return { ok: false, texte: 'Ce bénévole n’est plus au club.' };
  b.defraye = oui;
  if (!oui) b.motivation = clamp(b.motivation - 8);
  return { ok: true, texte: oui ? `${b.nom} sera défrayé (${DEFRAIEMENT_JOUR.toFixed(2).replace('.', ',')} € par jour de présence).` : `${b.nom} n’est plus défrayé. Il le prend mal.` };
}

/** Former un bénévole (premiers secours, hygiène, délégué, animateur) : savoir-faire +1. */
export function former(p: Partie, id: string): Resultat {
  const v = assurerVie(p);
  const b = v.benevoles.find((x) => x.id === id);
  if (!b) return { ok: false, texte: 'Ce bénévole n’est plus au club.' };
  const d = detail(p, b);
  if (d.savoir >= 5) return { ok: false, texte: `${b.nom} en sait déjà autant que le formateur.` };
  if (b.formation && addDays(b.formation, 60) > p.date) return { ok: false, texte: `${b.nom} sort à peine d’une formation.` };
  const cout = 60;
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} €.` };
  mouvement(p, 'bénévoles', -cout);
  b.savoir = d.savoir + 1;
  b.formation = p.date;
  b.motivation = clamp(b.motivation + 6);
  const sujet = b.role === 'buvette' ? 'hygiène et service' : b.role === 'délégué' ? 'délégué de club' : b.role === 'formateur' ? 'animateur de jeunes' : b.role === 'terrain' ? 'entretien des pelouses' : 'secrétariat et premiers secours';
  return { ok: true, texte: `${b.nom} suit une formation (${sujet}) : savoir-faire ${b.savoir}/5.` };
}

/** Mettre un bénévole à l'honneur (une fois par saison). */
export function honorer(p: Partie, id: string): Resultat {
  const v = assurerVie(p);
  const b = v.benevoles.find((x) => x.id === id);
  if (!b) return { ok: false, texte: 'Ce bénévole n’est plus au club.' };
  if (v.honneur === p.pyramid.year) return { ok: false, texte: 'Vous avez déjà mis quelqu’un à l’honneur cette saison.' };
  v.honneur = p.pyramid.year;
  b.motivation = clamp(b.motivation + 30);
  for (const x of v.benevoles) if (x !== b) x.motivation = clamp(x.motivation + 3);
  mouvement(p, 'bénévoles', -40);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${b.nom} est mis à l’honneur au micro avant le match, sous les applaudissements.` });
  return { ok: true, texte: `${b.nom} reçoit un bouquet et une ovation. Les autres apprécient aussi.` };
}
