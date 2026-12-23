/**
 * Le président en personne : son visage, sa tenue et ce qu'il faisait avant. Le passé aide dans un domaine et gêne dans
 * un autre, dès le premier jour ; il ne se choisit qu'une fois.
 */
import { portraitOf, SKINS, SHADES, HAIR_COLORS, GREY, WHITE, type Portrait } from '../portrait.ts';
import type { Partie } from './types.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVie, type Resultat } from './vie.ts';

export type TenuePresident = 'costume' | 'veste' | 'pull' | 'training';
export const TENUES: Record<TenuePresident, string> = { costume: 'Costume', veste: 'Veste', pull: 'Pull', training: 'Training du club' };
export const COIFFURES: Record<Portrait['hair'], string> = { court: 'Courts', plat: 'Lisses', boucle: 'Bouclés', long: 'Longs', chignon: 'Chignon', degarni: 'Dégarnis', rase: 'Rasés' };
export const BARBES: Record<Portrait['beard'], string> = { aucune: 'Sans', courte: 'Courte', pleine: 'Pleine', moustache: 'Moustache' };
export const CHEVEUX: readonly string[] = [...HAIR_COLORS, GREY, WHITE];
export interface Look { peau: number; coiffure: Portrait['hair']; cheveux: number; barbe: Portrait['beard']; lunettes: boolean; tenue: TenuePresident; echarpe: boolean }

export type PassePresident = 'joueur' | 'patron' | 'enseignant' | 'enfant';
type Domaine = 'negociation' | 'reseau' | 'gestion' | 'communication';
export const PASSES: Record<PassePresident, { nom: string; atout: string; faiblesse: string; plus: Domaine; moins: Domaine }> = {
  joueur: { nom: 'Ancien joueur', atout: 'Votre nom ouvre des portes : plus de pistes de joueurs, et la commune vous écoute.', faiblesse: 'Les factures vous échappent : les frais fixes pèsent un peu plus.', plus: 'reseau', moins: 'gestion' },
  patron: { nom: 'Patron d’entreprise', atout: 'Vous savez négocier, avec un joueur comme avec un sponsor.', faiblesse: 'On vous trouve distant : bénévoles et comité vous suivent moins vite.', plus: 'negociation', moins: 'communication' },
  enseignant: { nom: 'Enseignant', atout: 'Vous savez parler aux gens : bénévoles et comité vous suivent plus longtemps.', faiblesse: 'Demander de l’argent vous gêne : joueurs et sponsors en profitent.', plus: 'communication', moins: 'negociation' },
  enfant: { nom: 'Enfant du club', atout: 'Supporters et bénévoles vous adoptent d’emblée, et chaque sou est compté.', faiblesse: 'Hors du village, personne ne vous connaît : moins de pistes de joueurs.', plus: 'gestion', moins: 'reseau' },
};

export function lookDepart(graine: string, femme: boolean): Look {
  const t = portraitOf(graine, { kind: 'staff', ...(femme ? { femme } : {}) });
  return { peau: SKINS.indexOf(t.skin as (typeof SKINS)[number]), coiffure: t.hair, cheveux: Math.max(0, CHEVEUX.indexOf(t.hairColor)), barbe: t.beard, lunettes: t.glasses, tenue: 'costume', echarpe: false };
}
export function lookPresident(p: Partie): Look {
  return p.president.look ?? lookDepart(`${p.seed}:president`, p.president.titre === 'Présidente');
}
export function portraitDuLook(l: Look): Portrait {
  const k = Math.max(0, Math.min(SKINS.length - 1, l.peau));
  return { skin: SKINS[k]!, shade: SHADES[k]!, hair: l.coiffure, hairColor: CHEVEUX[l.cheveux] ?? CHEVEUX[0]!, beard: l.barbe, glasses: l.lunettes };
}
export function changerLook(p: Partie, l: Look): void { p.president.look = { ...l }; }

/** Le passé ajoute ou retire un niveau dans son domaine. */
export function apportPasse(p: Partie, c: Domaine): number {
  const x = p.president.passe ? PASSES[p.president.passe] : null;
  return x ? (x.plus === c ? 1 : x.moins === c ? -1 : 0) : 0;
}
export function choisirPasse(p: Partie, passe: PassePresident): Resultat {
  if (p.president.passe) return { ok: false, texte: 'On ne change pas son passé.' };
  p.president.passe = passe;
  if (passe === 'enfant') {
    const s = assurerSupporters(p), v = assurerVie(p);
    s.humeur = Math.min(100, s.humeur + 4);
    for (const b of v.benevoles) b.motivation = Math.min(100, b.motivation + 4);
  }
  return { ok: true, texte: `${PASSES[passe].nom} : le village l’avait deviné avant vous.` };
}
