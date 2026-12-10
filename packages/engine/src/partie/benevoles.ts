/**
 * Bénévoles, plus loin : profil (pilier, retraité, parent, étudiant, râleur), savoir-faire, disponibilité,
 * postes du jour de match, défraiement de volontaire, formations, mise à l'honneur, départs.
 *
 * Réglages du jeu calés sur le réel : un volontaire peut être défrayé forfaitairement (42,31 € par jour au plus en
 * 2025) sans statut de travailleur ; un match amateur demande au moins un délégué du club, quelqu'un à l'entrée, au
 * bar et pour le terrain ; beaucoup de bénévoles de clubs sont des parents de jeunes joueurs ou des retraités.
 */
import { Rng } from '../rng.ts';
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

/** Postes à tenir un jour de match à domicile, et ceux qui les tiennent. */
export function postesDuMatch(p: Partie): { role: Role; nom: string; besoin: number; presents: number }[] {
  const v = assurerVie(p);
  const aff = v.derniereAffluence || ECHELLE[niveau(p)]!.spect;
  const presents = (r: Role) => v.benevoles.filter((b) => b.role === r && b.motivation >= 25).length;
  return [
    { role: 'buvette', nom: 'Bar', besoin: 2 + Math.floor(aff / 150), presents: presents('buvette') },
    { role: 'secrétariat', nom: 'Entrée et caisse', besoin: 1 + Math.floor(aff / 400), presents: presents('secrétariat') },
    { role: 'terrain', nom: 'Terrain (traçage, filets, vestiaires)', besoin: 1, presents: presents('terrain') },
    { role: 'délégué', nom: 'Délégué du club', besoin: 1, presents: presents('délégué') },
  ];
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
    b.motivation = clamp(b.motivation - (d.heures / 20) * f.usure + (b.defraye ? 1.2 : 0) + repos);
    if (d.profil === 'parent' && enfants === 0) b.motivation = clamp(b.motivation - 2);
    if (d.profil === 'étudiant' && (p.date.slice(5, 7) === '01' || p.date.slice(5, 7) === '06')) b.motivation = clamp(b.motivation - 1);
    if (b.defraye) defraiement += DEFRAIEMENT_JOUR * Math.min(2, Math.ceil(d.heures / 6));
    if (b.motivation < 10 && d.profil !== 'pilier' && rng.chance(0.2)) partis.push(b.id);
  }
  if (defraiement) mouvement(p, 'bénévoles', -defraiement);
  for (const id of partis) {
    const b = v.benevoles.find((x) => x.id === id)!;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${b.nom} arrête le bénévolat au club : « Je n’en peux plus. »` });
  }
  v.benevoles = v.benevoles.filter((b) => !partis.includes(b.id));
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
