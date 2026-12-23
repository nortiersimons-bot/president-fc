/** Le premier jour : l'ancien président fait visiter le club, et à chaque arrêt il y a déjà quelque chose à décider. */
import { assurerVie, niveau, peutPayer, ECHELLE, mouvement } from './vie.ts';
import { rencontrer } from './entourage.ts';
import { enPro } from './grandclub.ts';
import { accorder } from './promenade.ts';
import { assurerStade } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { habitant, souvenir } from './village.ts';
import { estPrenomFeminin } from '../portrait.ts';

export type ArretVisite = 'pelouse' | 'vestiaire' | 'buvette' | 'bureau';
export const ARRETS: ArretVisite[] = ['pelouse', 'vestiaire', 'buvette', 'bureau'];
export interface Visite { etape: number; fini?: boolean }
export interface EtapeVisite { lieu: ArretVisite; dit: string; reponses: string[] }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${n.toLocaleString('fr-BE', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })} €`;
/** La visite attend tant que la partie vient de commencer. */
export function visiteAFaire(p: Partie): boolean { return !!p.visite && !p.visite.fini && p.date <= `${p.pyramid.year}-08-15` && !p.historique.length; }

function arrets(p: Partie): Record<ArretVisite, { dit: string; reponses: { texte: string; effet: () => string }[] }> {
  const pro = enPro(p), v = assurerVie(p), t = assurerStade(p).installations.terrain, sup = assurerSupporters(p), ve = assurerVestiaire(p), e = ECHELLE[niveau(p)]!;
  const sable = Math.round(e.fixes * .018 / 10) * 10, tournee = Math.round(e.spect * e.biere * .6 / 10) * 10, moral = (n: number) => { for (const id of p.squads[p.clubId] ?? []) { const x = p.players[id]; if (x) x.morale = clamp(x.morale + n); } }, gens = (n: number) => { for (const b of v.benevoles) b.motivation = clamp(b.motivation + n); };
  const payer = (n: number, oui: () => string, non: string) => { if (!p.bacASable && !peutPayer(p, n)) return non; mouvement(p, 'travaux', -n); return oui(); }, hausse = pro ? .5 : .2;
  return {
    pelouse: { dit: pro ? 'Voilà. Des années que je la regarde, cette pelouse. Le jardinier voudrait la refaire avant la reprise. Moi, je disais toujours : l’an prochain.' : 'Voilà la bête. Un trou devant chaque but, et une taupe qui a plus de matchs que le capitaine. Je disais toujours : l’an prochain.', reponses: [
      { texte: `Cette année, on la refait (${euros(sable)})`, effet: () => payer(sable, () => { t.etat = clamp(t.etat + 22); return '{Il} siffle entre ses dents. « Eh bien. Ça commence fort. »'; }, '{Il} rit. « Avec quel argent ? Je connais la caisse, vous savez. »') },
      { texte: 'Qui s’en occupe ? Je veux le rencontrer', effet: () => { gens(5); return pro ? 'Le chef jardinier vous serre la main. Personne ne lui avait posé la question depuis longtemps.' : 'Un homme en bottes sort de derrière la haie. Il vous explique la tondeuse pendant un quart d’heure. Le voilà conquis.'; } },
      { texte: 'L’an prochain, alors', effet: () => { souvenir(p, 'ancien', 'Une blague partagée au bord du terrain', 4); return '{Il} éclate de rire. « Vous allez vous plaire, ici. »'; } },
    ] },
    vestiaire: { dit: 'Ici, j’ai vu des hommes pleurer et des gamins devenir capitaines. Ils sont derrière la porte, ils vous attendent. Vous leur dites quoi ?', reponses: [
      { texte: '« Cette saison, on vise le haut »', effet: () => { moral(3); sup.humeur = clamp(sup.humeur + 3); v.comite.confiance = clamp(v.comite.confiance - 2); return 'Ils tapent sur les bancs. Dans le couloir, un membre du comité a avalé son café de travers.'; } },
      { texte: '« Dites-moi d’abord ce qui ne va pas »', effet: () => { ve.ambiance = clamp(ve.ambiance + 6); return 'Un silence, puis dix mains levées. Vous ressortez avec une liste, et leur respect.'; } },
      { texte: 'Serrer chaque main, sans discours', effet: () => { ve.ambiance = clamp(ve.ambiance + 3); moral(2); return 'Vingt poignées de main, vingt prénoms. Vous en avez déjà oublié trois.'; } },
    ] },
    buvette: { dit: pro ? `Les bars du stade. ${euros(v.prixBiere)} la bière. On m’a souvent demandé d’augmenter. J’ai toujours eu peur de la tribune.` : `Le cœur du club, c’est ce comptoir. ${euros(v.prixBiere)} la bière, et trois piliers de bar qui savent tout. J’ai toujours eu peur d’y toucher.`, reponses: [
      { texte: `Ajouter ${euros(hausse)} : il faut vivre`, effet: () => { v.prixBiere = Math.round((v.prixBiere + hausse) * 100) / 100; sup.humeur = clamp(sup.humeur - 2); return `${euros(v.prixBiere)}. Le plus vieux pose son verre, vous regarde, et en recommande un.`; } },
      { texte: 'On n’y touche pas', effet: () => { sup.humeur = clamp(sup.humeur + 4); return 'Trois verres se lèvent en même temps. Vous avez vos premiers électeurs.'; } },
      { texte: `Tournée générale (${euros(tournee)})`, effet: () => payer(tournee, () => { sup.humeur = clamp(sup.humeur + 7); gens(2); return 'On vous a tapé dans le dos onze fois. Demain, tout le monde saura votre prénom.'; }, '« Gardez vos sous, président. La caisse n’a pas fait le plein depuis des mois. »') },
    ] },
    bureau: { dit: 'Et voilà votre bureau. J’ai laissé mon carnet dans le tiroir : tous les numéros qui comptent. Je peux encore passer de temps en temps, ou vous préférez que je reste à la barrière ?', reponses: [
      { texte: 'Passez quand vous voulez', effet: () => { souvenir(p, 'ancien', 'Le président lui a laissé la porte ouverte', 9); return '{Il} pose les clés sur la table et garde la main dessus une seconde de trop. « Prenez-en soin. »'; } },
      { texte: 'Un café par mois, pour vos conseils', effet: () => { souvenir(p, 'ancien', 'Un café par mois, promis', 5); v.comite.confiance = clamp(v.comite.confiance + 2); return '« Noir, sans sucre. » {Il} sort par la porte de derrière, comme d’habitude.'; } },
      { texte: 'J’ai besoin de faire à ma façon', effet: () => { souvenir(p, 'ancien', 'Poliment mis à la porte', -7); v.comite.confiance = clamp(v.comite.confiance + 5); return '{Il} hoche la tête. Dans le couloir, le comité a tout entendu, et approuve.'; } },
    ] },
  };
}
const accords = (p: Partie, t: string) => accorder(p, t, estPrenomFeminin(habitant(p, 'ancien').nom));
export function arretVisite(p: Partie): EtapeVisite | null {
  if (!visiteAFaire(p)) return null;
  const lieu = ARRETS[p.visite!.etape]; if (!lieu) return null;
  const a = arrets(p)[lieu]; return { lieu, dit: accords(p, a.dit), reponses: a.reponses.map((r) => accords(p, r.texte)) };
}
/** Répondre à l'arrêt en cours, et passer au suivant. */
export function repondreVisite(p: Partie, i: number): string {
  if (!visiteAFaire(p)) return '';
  const lieu = ARRETS[p.visite!.etape], r = lieu && arrets(p)[lieu].reponses[i]; if (!r) return '';
  const texte = accords(p, r.effet()); p.visite!.etape++;
  if (p.visite!.etape >= ARRETS.length) finirVisite(p);
  return texte;
}
/** La visite est faite, ou le président connaît déjà les lieux. Le carnet est dans le tiroir de toute façon. */
export function finirVisite(p: Partie): void {
  if (!p.visite) return; p.visite.fini = true;
  for (const r of ['ancien', 'doyen', 'cafetier', 'echevin'] as const) rencontrer(p, `village-${r}`);
}
