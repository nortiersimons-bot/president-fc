/**
 * Pendant le match, le président ne touche ni à l'équipe ni au score : il s'occupe de la maison. Trois ordres possibles à
 * domicile (un second comptoir, les chants, une tombola), donnés pendant le direct et réglés au coup de sifflet final.
 */
import { matchHuisClos } from './huisclos.ts';
import type { MatchJoue, Partie } from './types.ts';
import { addDays } from '../world/dates.ts';
import { modeJourMatch, presenceBar, tarifJobiste } from './benevoles.ts';
import { depenseParVisiteur } from './buvette.ts';
import { selonClub } from './grandclub.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVie, mouvement } from './vie.ts';

export type OrdreMatch = 'comptoir' | 'chants' | 'tombola';
export const ORDRES_MATCH: OrdreMatch[] = ['comptoir', 'chants', 'tombola'];
export interface OrdreVu { id: OrdreMatch; nom: string; detail: string; possible: boolean }
export interface OrdresFaits { date: string; tombola?: string }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const aDomicile = (p: Partie, m: MatchJoue) => m.homeId === p.clubId;
/** Des bénévoles tiennent le second comptoir pour le prix de leurs verres ; ailleurs, il faut payer des jobistes. */
const coutComptoir = (p: Partie, public_: number) => modeJourMatch(p) === 'bénévoles' ? 10 + Math.round(public_ / 40) : Math.round((tarifJobiste(p) * (2 + Math.floor(public_ / 600))) / 5) * 5;

/** Ordres à proposer pendant ce match (aucun en déplacement). */
export function ordresPossibles(p: Partie, m: MatchJoue): OrdreVu[] {
  if (!aDomicile(p, m) || matchHuisClos(p, m)) return [];
  const v = assurerVie(p), s = assurerSupporters(p), traiteur = modeJourMatch(p) === 'prestataires', bar = presenceBar(p);
  const aides = v.benevoles.filter((b) => b.motivation >= 25).length;
  return [
    { id: 'comptoir', nom: 'Second comptoir', possible: !traiteur, detail: traiteur ? 'Le traiteur gère' : `${bar < .7 ? 'Longue file' : bar < .95 ? 'Un peu de file' : 'Peu de file'} · −${euros(coutComptoir(p, v.derniereAffluence))}` },
    { id: 'chants', nom: 'Lancer les chants', possible: s.humeur >= 40, detail: s.humeur < 40 ? 'La tribune boude' : s.humeur >= 65 ? 'La tribune est prête' : 'Quitte ou double' },
    { id: 'tombola', nom: selonClub(p, 'Tombola', 'Maillots aux enchères'), possible: selonClub(p, aides >= 2, true), detail: selonClub(p, aides < 2 ? 'Personne pour vendre' : recente(p, m) ? 'Déjà faite ce mois-ci' : 'Deux bénévoles vendent', recente(p, m) ? 'Déjà fait ce mois-ci' : 'À la mi-temps') },
  ];
}

const recente = (p: Partie, m: MatchJoue) => !!p.ordres?.tombola && addDays(p.ordres.tombola, 21) > m.date;

/** Au coup de sifflet final : ce que les ordres ont donné. Sans effet si ce match a déjà été réglé. */
export function reglerOrdres(p: Partie, m: MatchJoue, ordres: readonly OrdreMatch[]): string[] {
  if (!ordres.length || !aDomicile(p, m) || p.ordres?.date === m.date) return [];
  const permis = new Set(ordresPossibles(p, m).filter((o) => o.possible).map((o) => o.id));
  const v = assurerVie(p), s = assurerSupporters(p), aff = v.derniereAffluence, out: string[] = [];
  const dejaTombola = recente(p, m), etat: OrdresFaits = { date: m.date, ...(p.ordres?.tombola ? { tombola: p.ordres.tombola } : {}) };
  if (ordres.includes('comptoir') && permis.has('comptoir')) {
    // Ceux qui renonçaient devant la file consomment ; sans file, le comptoir coûte plus qu'il ne rapporte.
    const manque = 1 - presenceBar(p), rupture = p.buvette?.derniere?.ruptures.length ? .5 : 1;
    const ventes = aff * depenseParVisiteur(p) * (manque * .45 + .04) * rupture, cout = coutComptoir(p, aff);
    mouvement(p, 'buvette', Math.round(ventes)); mouvement(p, 'personnel', -cout);
    out.push(`Second comptoir : ${euros(ventes)} de ventes en plus, ${euros(cout)} de renfort.`);
  }
  if (ordres.includes('chants') && permis.has('chants')) {
    const d = m.result.homeGoals - m.result.awayGoals, e = d > 0 ? 3 : d === 0 ? 1 : d <= -2 ? -3 : -1;
    s.humeur = clamp(s.humeur + e);
    out.push(e > 0 ? 'Les chants ont porté la tribune jusqu’au bout.' : 'Les chants se sont éteints avec le score : la tribune rentre déçue.');
  }
  if (ordres.includes('tombola') && permis.has('tombola')) {
    const gain = Math.round(aff * selonClub(p, .9, .35) * (dejaTombola ? .4 : 1) * (.7 + s.humeur / 200));
    mouvement(p, 'événements', gain);
    if (selonClub(p, true, false)) for (const b of v.benevoles.filter((x) => x.motivation >= 25).slice(0, 2)) b.motivation = clamp(b.motivation - 2);
    etat.tombola = m.date;
    out.push(`${selonClub(p, 'Tombola', 'Enchères')} : ${euros(gain)}${dejaTombola ? ', moins que la dernière fois : les gens ont déjà donné' : ''}.`);
  }
  p.ordres = etat;
  return out;
}
