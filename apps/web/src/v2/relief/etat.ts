/** Ce que le monde en relief doit savoir de la partie : des données simples, sans rien de la bibliothèque de dessin. */
import { banderoleTribune, soirDeConcert } from '@president-fc/engine';
import {
  assurerPlaces, assurerStade, assurerVie, INSTALLATIONS, feteDuJour, lignesDuPresident, maisonDe, padelOuvert, aDeja, banderoleDuMatch, fanionsDehors, propreDehors, bancOrphelin, eauAuVillage, planDuSite, meteoDu, niveau, prochainRendezVous, projetsEnCours, SOIRS, standTenu, TRIBUNES_DEPART, weekday,
  type Decor, type ElementSite, type IdFete, type PlanSite, type Installation, type Meteo, type Partie, enPro } from '@president-fc/engine';
import { joursEntre } from '../ui.tsx';

export interface EtatClub {
  graine: number;
  couleurs: [string, string];
  village: boolean;
  /** Places dessinées : assises et debout (réduites pour les très grands stades). */
  assises: number;
  debout: number;
  inst: Record<Installation, { niveau: number; etat: number }>;
  /** Dossiers et travaux : ce qui est visé et l'avancement (0 à 1). */
  chantiers: { ou: Installation | 'places'; etape: 'dossier' | 'travaux'; part: number }[];
  equipements: string[];
  friteuse: boolean;
  /** Vrais partenaires du club, sur les panneaux. */
  panneaux: string[];
  nomTribune: string | null;
  nomBuvette: string | null;
  meteo: Meteo;
  hiver: boolean;
  /** Entraînement ce soir. */
  entrainement: boolean;
  /** Match à domicile aujourd'hui. */
  match: boolean;
  /** Affluence du dernier match, ramenée aux places dessinées (0 à 1). */
  remplissage: number;
  affluence: number;
  heure: number;
  nomClub: string;
  /** La maison du président, près de l'église : de la maison de rangée à la propriété. */ maison: number;
  /** Aménagements choisis par le président. */
  decor: { jeux: boolean; terrasse: Decor['terrasse'] | null; fresque: import('@president-fc/engine').ThemeFresque | null; tribunes: import('@president-fc/engine').Tribunes };
  /** Où le président a posé la buvette, le parking et le second terrain ; un déménagement en cours. */
  /** Ce que le président a fait poser. */ poses: { padel: 'maisons' | 'champ' | null; mur: boolean; ouvert: boolean; citerne: boolean; solaire: boolean; cameras: boolean; fils?: boolean; /** La scène du concert. */ concert?: boolean; chien?: 'fauve' | 'noir' | 'blanc' | null; local: boolean };
  /** Le nouveau stade, une fois habité. */ arene?: 'anneau' | 'chaudron' | 'clairiere' | null; /** Ce que le nettoyage de printemps a laissé dehors, et les fanions de l'anniversaire. */ propre: import('@president-fc/engine').Corvee[]; fanions: boolean; /** L'eau dans le bas du village. */ crue: boolean; /** Les bornes du cap tenu, devant le stade. */ bornes: number; /** Le banc d'un club recueilli. */ banc: [string, string] | null;
  /** Le drap du kop, les jours de match ici. */ drap: { texte: string; contre: boolean } | null;
  plan: PlanSite; demenage: { quoi: ElementSite; vers: string } | null;
  /** Ses lignes à la chaux, tordues ou non. */
  lignes: number[] | null;
  /** Le village en fête à côté du stade, et le stand du club. */
  fete: { id: IdFete; stand: boolean } | null;
}

export function graineDe(s: string): number {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 2147483646;
  return h + 1;
}

/** Un stade de 30 000 places reste dessinable sur un téléphone : on garde l'allure, pas chaque siège. */
export function placesDessinees(n: number): number {
  return Math.round(n <= 2500 ? n : Math.min(8500, 2500 + (n - 2500) * 0.35));
}

export const drapDuJour = (p: Partie, date = p.date) => { const b = banderoleDuMatch(p, date); return b ? { texte: b.texte, contre: b.ton === 'contre' } : null; };
export function etatClub(p: Partie): EtatClub {
  const s = assurerStade(p), v = assurerVie(p), pl = assurerPlaces(p), l = niveau(p);
  const c = p.pyramid.clubs[p.clubId]!;
  const inst = {} as EtatClub['inst'];
  for (const i of INSTALLATIONS) inst[i] = { niveau: s.installations[i].niveau, etat: Math.round(s.installations[i].etat / 5) * 5 };
  const chantiers: EtatClub['chantiers'] = projetsEnCours(p).map((x) => ({
    ou: x.installation, etape: x.etape,
    // La durée exacte n'est pas gardée dans la sauvegarde : on compte sur quatre mois de travaux.
    part: x.etape === 'dossier' ? 0 : Math.min(0.95, Math.max(0.08, 1 - joursEntre(p.date, x.fin) / 120)),
  }));
  for (const x of pl.chantiers) chantiers.push({ ou: 'places', etape: x.etape ?? 'travaux', part: x.etape === 'dossier' ? 0 : Math.min(0.95, Math.max(0.08, 1 - joursEntre(p.date, x.fin) / 200)) });
  const rdv = prochainRendezVous(p);
  const match = !!rdv && rdv.date === p.date && rdv.homeId === p.clubId;
  const mois = Number(p.date.slice(5, 7)), jour = weekday(p.date);
  const entrainement = !match && (mois >= 8 || mois <= 5) && SOIRS.some((x) => x.jour === jour);
  const nom = (e: string) => v.sponsors.find((x) => (x.emplacement ?? 'panneau') === e)?.nom ?? null;
  const fete = feteDuJour(p), d = p.decor;
  const total = Math.max(1, pl.assises + pl.debout);
  return {
    graine: graineDe(p.clubId),
    couleurs: [...c.colors] as [string, string],
    village: l > 2,
    assises: placesDessinees(pl.assises), debout: placesDessinees(pl.debout),
    inst, chantiers,
    equipements: Object.entries(s.equipements ?? {}).filter(([, x]) => x).map(([k]) => k),
    friteuse: !!p.buvette?.friteuse,
    panneaux: v.sponsors.filter((x) => (x.emplacement ?? 'panneau') === 'panneau').map((x) => x.nom).slice(0, 14),
    nomTribune: nom('tribune') ?? (p.kop?.tribune ? `Tribune ${p.kop.tribune.nom}` : null), nomBuvette: nom('buvette'),
    meteo: meteoDu(p, p.date).type, hiver: mois === 12 || mois <= 2,
    entrainement, match,
    remplissage: Math.min(1, (v.derniereAffluence || 0) / total), affluence: v.derniereAffluence || 0,
    heure: entrainement ? 18.6 : match ? 14.2 : [9.5, 10.5, 16.2, 15, 11.5, 16.8, 13][jour % 7]!,
    nomClub: c.short || c.name, maison: maisonDe(p).rang,
    arene: p.arene?.etape === 'fini' ? p.arene.plan : null,
    decor: { jeux: !!d?.jeux, terrasse: d?.terrasse ? { ...d.terrasse } : null, fresque: d?.fresque?.theme ?? null, tribunes: d?.tribunes ?? TRIBUNES_DEPART },
    plan: planDuSite(p), demenage: p.site?.travaux ? { quoi: p.site.travaux.quoi, vers: p.site.travaux.vers } : null, lignes: lignesDuPresident(p),
    propre: propreDehors(p), fanions: fanionsDehors(p), crue: eauAuVillage(p), bornes: p.cap?.bornes ?? 0, banc: bancOrphelin(p),
    poses: { padel: p.installes?.padel?.place ?? null, mur: !!p.installes?.padel?.mur, ouvert: !!padelOuvert(p), citerne: aDeja(p, 'citerne'), solaire: !enPro(p) && !!p.commune?.energie.solaire, cameras: !!p.protege?.cameras, ...(p.dehors?.cloture ? { fils: true } : {}), ...(soirDeConcert(p) ? { concert: true } : {}), chien: p.mains?.chien?.robe ?? null, local: !enPro(p) && !!p.kop?.local },
    drap: (match ? drapDuJour(p) : null) ?? (banderoleTribune(p) ? { texte: 'TOUS LE MÊME MAILLOT', contre: false } : null),
    fete: fete ? { id: fete.id, stand: !!standTenu(p, fete) } : null,
  };
}

/** Ce qui oblige à reconstruire le décor (le reste change sans rien reconstruire). */
export function empreinte(e: EtatClub): string {
  // L'usure se voit par paliers : cinq points de moins ne valent pas de tout redessiner.
  const inst = Object.values(e.inst).map((x) => [x.niveau, Math.round(x.etat / 20)]);
  return JSON.stringify([e.graine, e.couleurs, e.village, e.assises, e.debout, inst, e.chantiers.map((x) => [x.ou, x.etape, Math.round(x.part * 8)]), e.equipements, e.friteuse, e.panneaux, e.nomTribune, e.nomBuvette, e.decor, e.fete, e.maison, e.plan, e.demenage, e.poses, e.drap]);
}
