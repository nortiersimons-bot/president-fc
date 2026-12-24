/**
 * Le huis clos : après des incidents graves ou répétés, la commission ferme les portes d'un ou de deux matchs à domicile.
 * Pas d'entrées, pas de buvette, un stade vide. On accepte, on fait appel, ou on garde le lien en diffusant le match.
 */
import { Rng } from '../rng.ts';
import { selonClub } from './grandclub.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { ECHELLE, mouvement, niveau, peutPayer } from './vie.ts';

export type ChoixHuisClos = 'accepter' | 'appel' | 'diffuser';
export interface HuisClos { annee: number; date: string; motif: string; matchs: { k: number; adversaire: string }[]; choix?: ChoixHuisClos; diffuse?: boolean; leve?: boolean }
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const taille = (p: Partie, n: number) => Math.max(10, Math.round((n * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45))) / 10) * 10);

function prochainsDomicile(p: Partie, n: number): HuisClos['matchs'] {
  return (p.pyramid.rounds[p.seriesId] ?? []).flatMap((r, k) => (r.date > p.date ? r.matches.filter((m) => m[0] === p.clubId && m[2] < 0).map((m) => ({ k, adversaire: m[1] })) : [])).slice(0, n);
}
/** Après un incident au stade : la commission frappe quand c'est grave, ou quand cela recommence. */
export function sanctionHuisClos(p: Partie, quoi: string, deja: number): string | null {
  const grave = /projectiles|bagarre|envahissement/.test(quoi), rng = Rng.fromSeed(`huis-clos:${p.seed}:${p.date}`);
  if (p.huisClos && huisClosEnCours(p)) return null;
  if (!rng.chance(grave ? (deja ? 0.55 : 0.12) : deja >= 2 ? 0.35 : 0)) return null;
  const matchs = prochainsDomicile(p, grave && deja >= 2 ? 2 : 1);
  if (!matchs.length) return null;
  p.huisClos = { annee: p.pyramid.year, date: p.date, motif: quoi, matchs };
  const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 3);
  return `La commission de discipline ordonne ${matchs.length > 1 ? 'deux matchs' : 'un match'} à huis clos : contre ${matchs.map((x) => p.pyramid.clubs[x.adversaire]!.short).join(' et ')}, les portes resteront fermées.`;
}
/** Notre match à domicile contre ce club se joue-t-il devant des tribunes vides ? */
export function aHuisClos(p: Partie, adversaire: string): boolean {
  const h = p.huisClos, a = p.pendant?.arret; if (a && a.adv === adversaire && a.date === p.date) return true;
  return !!h && !h.leve && h.annee === p.pyramid.year && h.matchs.some((x) => x.adversaire === adversaire);
}
export const matchHuisClos = (p: Partie, m: Pick<MatchJoue, 'homeId' | 'awayId' | 'seriesId'> & { date?: string }): boolean => m.homeId === p.clubId && m.seriesId === p.seriesId && (aHuisClos(p, m.awayId) || (!!m.date && p.pendant?.reprise?.date === m.date));
/** La sanction qui reste à purger, ou null. */
export function huisClosEnCours(p: Partie): HuisClos | null {
  const h = p.huisClos;
  return h && !h.leve && h.annee === p.pyramid.year && h.matchs.some((x) => (p.pyramid.rounds[p.seriesId]?.[x.k]?.matches ?? []).some((m) => m[0] === p.clubId && m[1] === x.adversaire && m[2] < 0)) ? h : null;
}
/** La commission attend une réponse du président. */
export const huisClosATrancher = (p: Partie): HuisClos | null => { const h = huisClosEnCours(p); return h && !h.choix ? h : null; };

export function chancesAppel(p: Partie): number {
  const n = p.quotidien?.incidents.filter((x) => x.date >= `${p.pyramid.year}-07-01`).length ?? 0;
  return clamp(0.42 + (p.quotidien?.dispositif === 'renforce' ? 0.2 : p.quotidien?.dispositif === 'minimum' ? -0.2 : 0) - Math.max(0, n - 1) * 0.12, 0.08, 0.8);
}
export const coutHuisClos = (p: Partie, c: ChoixHuisClos): number => (c === 'appel' ? taille(p, 180) : c === 'diffuser' ? taille(p, 90) : 0);
export const choixHuisClos = (p: Partie): Record<ChoixHuisClos, { nom: string; detail: string }> => ({
  accepter: { nom: 'On assume', detail: 'Les portes restent fermées, sans discuter.' },
  appel: { nom: 'Faire appel', detail: `${chancesAppel(p) >= 0.5 ? 'Le dossier se défend.' : chancesAppel(p) >= 0.3 ? 'C’est serré.' : 'Le dossier est mauvais.'} Un appel perdu peut coûter un match de plus.` },
  diffuser: { nom: 'Montrer le match aux supporters', detail: `${selonClub(p, 'Un écran sur la place du village', 'Des écrans géants devant le stade')} : ils seront moins fâchés.` },
});
export function trancherHuisClos(p: Partie, c: ChoixHuisClos): { ok: boolean; texte: string; leve?: boolean } {
  const h = huisClosATrancher(p), cout = coutHuisClos(p, c);
  if (!h) return { ok: false, texte: 'La commission a déjà votre réponse.' };
  if (cout && !peutPayer(p, cout)) return { ok: false, texte: 'La caisse ne permet pas cette dépense.' };
  h.choix = c;
  if (cout) mouvement(p, c === 'appel' ? 'frais fixes' : 'événements', -cout);
  if (c === 'accepter') return { ok: true, texte: 'Vous répondez que le club assume. La commission en prend note : on s’en souviendra en bien.' };
  if (c === 'diffuser') { h.diffuse = true; return { ok: true, texte: selonClub(p, 'La commune prête la place, un bénévole apporte la toile. Ils verront le match, tous ensemble.', 'Deux écrans seront montés sur l’esplanade. Ils verront le match, tous ensemble.') }; }
  const rng = Rng.fromSeed(`appel:${p.seed}:${h.date}`);
  if (rng.chance(chancesAppel(p))) {
    h.leve = true; const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 4);
    const texte = 'Appel gagné : le huis clos est levé. Le match se jouera devant votre public.';
    p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte, leve: true };
  }
  const suite = h.matchs.length < 2 && rng.chance(0.4) ? prochainsDomicile(p, 3).find((x) => !h.matchs.some((y) => y.k === x.k)) : undefined;
  if (suite) h.matchs.push(suite);
  const texte = suite ? `Appel rejeté, et la peine s’alourdit : le match contre ${p.pyramid.clubs[suite.adversaire]!.short} se jouera aussi portes fermées.` : 'Appel rejeté. La sanction tient, les portes resteront fermées.';
  p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte };
}
/** Le match s'est joué sans public : les supporters l'ont mal pris, sauf s'ils ont pu le suivre. */
export function apresHuisClos(p: Partie, adversaire: string): string | null {
  if (!aHuisClos(p, adversaire)) return null;
  const h = p.huisClos!, s = assurerSupporters(p), radio = !!p.radio && !h.diffuse;
  s.humeur = clamp(s.humeur - (h.diffuse ? 1 : radio ? 2 : 4));
  return h.diffuse ? 'Huis clos : aucune recette, mais les supporters ont suivi le match ensemble devant l’écran.' : radio ? 'Huis clos : aucune recette. Les supporters ont suivi le match à la webradio.' : 'Huis clos : aucune recette, et les supporters restés derrière la grille sont fâchés.';
}
