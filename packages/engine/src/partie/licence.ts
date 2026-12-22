/**
 * Installations exigées pour monter (licence des divisions nationales amateurs) et petits équipements du stade.
 *
 * Réglages du jeu inspirés du réel : à partir des divisions nationales, la fédération vérifie chaque printemps
 * l'éclairage de match, des vestiaires séparés pour les arbitres, des abris de banc, une enceinte fermée, puis une
 * tribune et un éclairage plus puissant plus haut ; un club qui a des dettes (fédération, ONSS, fournisseurs) n'obtient
 * pas sa licence. Un champion sans licence ne monte pas : le suivant prend sa place.
 */
import { assurerPlaces, LICENCE_D1 } from './places.ts';
import type { Partie } from './types.ts';
import { assurerStade, FICHES, type Installation } from './stade.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { dossierDepose } from './pro.ts';

export type Equipement = 'abris' | 'sono' | 'tableau' | 'parking' | 'filets' | 'camera';
export const EQUIPEMENTS: Record<Equipement, { nom: string; cout: number; effet: string }> = {
  abris: { nom: 'Abris de banc', cout: 2_500, effet: 'Exigés en nationale. Les remplaçants restent au sec.' },
  sono: { nom: 'Sono et micro', cout: 1_500, effet: 'Annonces, musique à la mi-temps : un peu plus de public, des supporters contents.' },
  tableau: { nom: 'Tableau d’affichage', cout: 6_000, effet: 'Le score pour tout le monde, et un emplacement de plus à vendre aux sponsors.' },
  parking: { nom: 'Parking empierré', cout: 12_000, effet: 'Fini la boue : plus de spectateurs les jours de pluie.' },
  filets: { nom: 'Filets pare-ballons', cout: 3_000, effet: 'Moins de ballons chez les voisins : la commune apprécie.' },
  camera: { nom: 'Caméra de match', cout: 1_800, effet: 'Les matchs filmés : analyse vidéo pour l’entraîneur, images pour les sponsors.' },
};

export interface Exigence { quoi: string; ok: boolean }

/** Ce qu'il faut pour jouer à un niveau donné (vide en provinciale). */
export function exigences(p: Partie, level: number): Exigence[] {
  if (level >= 6) return [];
  const s = assurerStade(p);
  const eq = s.equipements ?? {};
  const inst = (i: Installation, n: number): Exigence => ({ quoi: `${FICHES[i].nom} : ${FICHES[i].niveaux[n]!.toLowerCase()} au moins`, ok: s.installations[i].niveau >= n });
  const out: Exigence[] = [
    // Une seule ligne par installation : le niveau le plus haut demandé pour cette division.
    inst('eclairage', level <= 3 ? 2 : 1),
    inst('vestiaires', level <= 2 ? 2 : 1),
    { quoi: 'Abris de banc', ok: !!eq.abris },
  ];
  if (level <= 4) out.push(inst('tribune', level <= 3 ? 2 : 1), inst('terrain', 1));
  if (level <= 2) out.push({ quoi: 'Dossier de licence professionnelle déposé (avant le 16 février)', ok: dossierDepose(p) });
  if (level <= 1) {
    const pl = assurerPlaces(p);
    out.push({ quoi: `Stade de ${LICENCE_D1.total.toLocaleString('fr-BE')} places dont ${LICENCE_D1.assises.toLocaleString('fr-BE')} assises (actuellement ${(pl.assises + pl.debout).toLocaleString('fr-BE')}, dont ${pl.assises.toLocaleString('fr-BE')} assises)`, ok: pl.assises + pl.debout >= LICENCE_D1.total && pl.assises >= LICENCE_D1.assises });
  }
  out.push({ quoi: 'Aucune dette au contrôle du 24 avril (dernier recours le 22 mai)', ok: comptesEnOrdre(p) });
  return out;
}

/** Les comptes passent-ils ? Une fois contrôlés au printemps, le verdict ne bouge plus, sauf recours en mai. */
export function comptesEnOrdre(p: Partie): boolean {
  const c = p.controleComptes;
  return !!p.bacASable || (c?.annee === p.pyramid.year ? c.ok : assurerVie(p).caisse >= 0);
}

/** Le club peut-il jouer au niveau au-dessus ? */
export function licenceOk(p: Partie): boolean {
  return exigences(p, niveau(p) - 1).every((e) => e.ok);
}

export function acheterEquipement(p: Partie, e: Equipement): Resultat {
  const s = assurerStade(p);
  s.equipements ??= {};
  if (s.equipements[e]) return { ok: false, texte: `${EQUIPEMENTS[e].nom} : déjà installé.` };
  const cout = EQUIPEMENTS[e].cout;
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout.toLocaleString('fr-BE')} €.` };
  mouvement(p, 'travaux', -cout);
  s.equipements[e] = p.date;
  if (e === 'filets') assurerVie(p).commune.relation = Math.min(100, assurerVie(p).commune.relation + 6);
  if (e === 'sono') { const su = assurerSupporters(p); su.humeur = Math.min(100, su.humeur + 4); }
  return { ok: true, texte: `${EQUIPEMENTS[e].nom} installé (${cout.toLocaleString('fr-BE')} €).` };
}

/** Bonus d'affluence des équipements (le parking, lui, compte les jours de mauvais temps : voir abriPluie). */
export function bonusEquipements(p: Partie): number {
  const eq = p.stade?.equipements ?? {};
  return 1 + (eq.sono ? 0.02 : 0) + (eq.tableau ? 0.01 : 0);
}

/** Rappel au printemps : le dossier de licence se prépare (une fois par saison). */
export function licenceJour(p: Partie): void {
  const l = niveau(p);
  if (l > 6 || l < 2) return;
  const md = p.date.slice(5);
  // Contrôle des comptes, puis recours. En pro, la commission des licences l'annonce elle-même (voir pro.ts).
  if (md === '04-24') {
    p.controleComptes = { annee: p.pyramid.year, ok: assurerVie(p).caisse >= 0 || p.bacASable };
    if (!p.controleComptes.ok && l >= 3) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Contrôle des comptes : la caisse est dans le rouge, le club ne peut pas monter. Il reste un recours si elle est remise à flot pour le 22 mai.' });
  }
  if (md === '05-22' && p.controleComptes?.annee === p.pyramid.year && !p.controleComptes.ok) {
    const ok = p.controleComptes.ok = assurerVie(p).caisse >= 0;
    if (l >= 3) p.nouvelles.push({ date: p.date, type: 'club', texte: ok ? 'Recours accepté : les comptes sont en ordre, le club pourra monter s’il en gagne le droit.' : 'Recours rejeté : la caisse est toujours dans le rouge, le club ne pourra pas monter cette saison.' });
  }
  if (md !== '03-01') return;
  const manque = exigences(p, l - 1).filter((e) => !e.ok);
  if (manque.length) {
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Dossier de licence : en cas de montée, il manque ${manque.map((m) => m.quoi.toLowerCase()).join(', ')}.` });
  }
}
