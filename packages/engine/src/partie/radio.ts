/** La webradio du club : quelqu'un commente les matchs en ligne. L'audience grandit de match en match, et un commerçant finit par vouloir payer. */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { aDeja } from './acquis.ts';
import { matchHuisClos } from './huisclos.ts';
import { enPro, selonClub } from './grandclub.ts';
import { estDerby } from './rivalites.ts';
import { lierContact } from './entourage.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type StyleRadio = 'enflamme' | 'pose' | 'taquin';
export interface VoixRadio { id: string; nom: string; style: StyleRadio; benevole: boolean }
export interface Radio { voix: VoixRadio; depuis: string; auditeurs: number; dernier: number; matchs: number; sponsor?: { nom: string; montant: number; annee: number }; offre?: { nom: string; montant: number; expire: string }; refus?: string }
export const STYLES_RADIO: Record<StyleRadio, { nom: string; texte: string }> = {
  enflamme: { nom: 'S’enflamme', texte: 'On l’écoute pour l’ambiance : l’audience grandit vite.' },
  pose: { nom: 'Explique le jeu', texte: 'Sérieux et précis : les commerçants paient mieux.' },
  taquin: { nom: 'Taquine tout le monde', texte: 'Fait rire le village et vexe parfois l’adversaire.' },
};
const ESSAIS: Record<StyleRadio, string> = {
  enflamme: 'Il frappe… et c’est au fond ! Au fond, mesdames et messieurs ! Je n’ai plus de voix !',
  pose: 'Notez le décalage du milieu gauche : c’est lui qui ouvre la passe, et donc le but.',
  taquin: 'Leur gardien a plongé du bon côté. Dommage, c’était hier.',
};
export const essaiRadio = (v: VoixRadio): string => ESSAIS[v.style];
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Trois personnes prêtes à prendre le micro. */
export function candidatsRadio(p: Partie): VoixRadio[] {
  const r = Rng.fromSeed(`radio:${p.seed}:${p.clubId}:${p.pyramid.year}`), styles: StyleRadio[] = ['enflamme', 'pose', 'taquin'];
  const libres = enPro(p) ? [] : assurerVie(p).benevoles.filter((b) => b.motivation >= 30 && b.role !== 'délégué' && b.role !== 'terrain').slice(0, 3), noms = ['Benoît Lacroix', 'Nathalie Servais', 'Yannick Dubois', 'Aurélie Mertens', 'Philippe Noël', 'Karim Bensaïd'], depart = r.int(0, 5);
  return styles.map((style, i) => { const b = libres[i]; return b ? { id: b.id, nom: b.nom, style, benevole: true } : { id: `radio-${style}`, nom: noms[(depart + i) % 6]!, style, benevole: false }; });
}
export const coutRadio = (p: Partie): number => (p.radio ? 0 : Math.round((80 * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45))) / 10) * 10);
/** Celui ou celle qui tient le micro ; null si le bénévole a quitté le club. */
export function voixRadio(p: Partie): VoixRadio | null {
  const v = p.radio?.voix; if (!v) return null;
  return v.benevole && !assurerVie(p).benevoles.some((b) => b.id === v.id) ? null : v;
}
export function lancerRadio(p: Partie, id: string): Resultat {
  const v = candidatsRadio(p).find((x) => x.id === id), cout = coutRadio(p);
  if (!v) return { ok: false, texte: 'Cette personne n’est plus libre.' };
  if (cout && !peutPayer(p, cout)) return { ok: false, texte: 'La caisse ne permet pas d’acheter le micro.' };
  if (cout) mouvement(p, 'événements', -cout);
  if (p.radio) p.radio.voix = v; else p.radio = { voix: v, depuis: p.date, auditeurs: Math.max(6, Math.round(ECHELLE[niveau(p)]!.spect * (aDeja(p, 'antenne') ? 0.2 : 0.12))), dernier: 0, matchs: 0 };
  const texte = `${v.nom} commentera les matchs à la webradio du club.`;
  p.nouvelles.push({ date: p.date, type: 'club', texte });
  return { ok: true, texte };
}
export function arreterRadio(p: Partie): void { delete p.radio; p.radioProposee = p.date; }
/** Combien écoutent ce match : ceux qui n'ont pas pu venir. */
export function auditeursDuMatch(p: Partie, m: MatchJoue): number {
  const r = p.radio; if (!r || !voixRadio(p)) return 0;
  const adv = m.homeId === p.clubId ? m.awayId : m.homeId;
  return Math.round(r.auditeurs * (m.homeId === p.clubId ? (matchHuisClos(p, m) ? 3.5 : 1) : 1.7) * (estDerby(p, adv) ? 1.4 : 1));
}
export function radioApresMatch(p: Partie, m: MatchJoue): string | null {
  const r = p.radio, v = voixRadio(p); if (!r || !v) return null;
  const chez = m.homeId === p.clubId, adv = chez ? m.awayId : m.homeId, d = (chez ? 1 : -1) * (m.result.homeGoals - m.result.awayGoals), buts = m.result.homeGoals + m.result.awayGoals, rng = Rng.fromSeed(`radio:${p.seed}:${m.date}`);
  const n = auditeursDuMatch(p, m); r.dernier = n; r.matchs++;
  const pas = (v.style === 'enflamme' ? 0.06 : v.style === 'taquin' ? 0.045 : 0.03) + (d > 0 ? 0.02 : d < 0 ? -0.02 : 0) + (buts >= 4 ? 0.02 : 0) + (aDeja(p, 'antenne') ? 0.02 : 0), plafond = ECHELLE[niveau(p)]!.spect * 0.7 + 20;
  r.auditeurs = clamp(r.auditeurs * (1 + pas * (1 - r.auditeurs / plafond)), 4, plafond);
  if (r.sponsor && r.sponsor.annee !== p.pyramid.year) delete r.sponsor;
  if (r.sponsor) mouvement(p, 'sponsors', r.sponsor.montant);
  if (r.offre && r.offre.expire < p.date) delete r.offre;
  if (v.style === 'taquin' && d > 0 && rng.chance(0.25)) { lierContact(p, `club:${adv}`, 'Une blague de trop à la webradio', -3); return `Webradio : ${v.nom.split(' ')[0]} s’est moqué${estPrenomFeminin(v.nom) ? 'e' : ''} de l’adversaire en direct. Tout le monde a ri, sauf ${p.pyramid.clubs[adv]?.short ?? 'eux'}.`; }
  if (!r.sponsor && !r.offre && r.matchs >= 3 && n >= 10 && (!r.refus || r.refus < p.date.slice(0, 4)) && rng.chance(0.3)) {
    r.offre = { nom: rng.pick(selonClub(p, ['La boulangerie du coin', 'Le garage de la chaussée', 'La pharmacie', 'Le magasin de vélos', 'La friterie de la gare'], ['Un opérateur téléphonique', 'Une chaîne de magasins', 'Une compagnie d’assurances'])), montant: Math.max(5, Math.round((n * 0.3 * (v.style === 'pose' ? 1.35 : 1)) / 5) * 5), expire: addDays(p.date, 45) };
    return `Webradio : ${n} auditeurs. ${r.offre.nom} voudrait parrainer les commentaires.`;
  }
  return null;
}
export function repondreSponsorRadio(p: Partie, oui: boolean): Resultat {
  const r = p.radio, o = r?.offre; if (!r || !o) return { ok: false, texte: 'Plus d’offre en cours.' };
  delete r.offre;
  if (!oui) { r.refus = p.date.slice(0, 4); return { ok: true, texte: `${o.nom} n’insiste pas : la radio reste sans publicité.` }; }
  r.sponsor = { nom: o.nom, montant: o.montant, annee: p.pyramid.year };
  return { ok: true, texte: `${o.nom} paie ${o.montant} € par match jusqu’à la fin de la saison.` };
}
/** Quelqu'un vient proposer la webradio, une seule fois. */
export const radioAProposer = (p: Partie): boolean => !p.radio && !p.radioProposee && p.matchs.length >= 2;
export const radioAEcouter = (p: Partie): boolean => !!p.radio && (!!p.radio.offre || !voixRadio(p));
export function ecarterRadio(p: Partie): void { p.radioProposee = p.date; }

const DITS: Record<StyleRadio, Record<'pour' | 'contre' | 'rouge' | 'fin', readonly string[]>> = {
  enflamme: { pour: ['BUUUT ! {j} ! Mais quel but, je suis debout sur la table !', 'Il est au fond ! {j} ! Réveillez les voisins !'], contre: ['Non… Non, non, non. But de {j}. Je n’y crois pas.', 'Aïe. Aïe, aïe, aïe. {j} marque pour eux.'], rouge: ['Rouge ! L’arbitre sort le rouge pour {j} !'], fin: ['C’est fini ! {s}. Quel match, mes amis !'] },
  pose: { pour: ['But de {j}. L’action était bien construite depuis la récupération.', '{j} conclut. Récompense logique.'], contre: ['But de {j}. La défense était trop haute.', '{j} marque. Le marquage a manqué au second poteau.'], rouge: ['Carton rouge pour {j}. Il faudra revoir le bloc.'], fin: ['Coup de sifflet final, {s}. Merci de votre fidélité.'] },
  taquin: { pour: ['But de {j} ! Sa maman vient de renverser son café.', '{j} ! Il ne savait pas qu’il savait faire ça.'], contre: ['But de {j}. On va dire que le soleil gênait tout le monde.', '{j} marque. Bon. Quelqu’un a l’heure ?'], rouge: ['Rouge pour {j}. Il sera premier à la buvette.'], fin: ['C’est fini, {s}. Rendez-vous au bar, je paie rien.'] },
};
/** Ce que la voix du club dit à l'antenne. */
export function phraseRadio(style: StyleRadio, quoi: 'pour' | 'contre' | 'rouge' | 'fin', n: number, x: { j?: string; s?: string }): string {
  const l = DITS[style][quoi]; return l[Math.abs(n) % l.length]!.replace('{j}', x.j ?? '').replace('{s}', x.s ?? '');
}
