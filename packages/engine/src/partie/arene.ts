/**
 * Un nouveau stade : un terrain, trois maquettes, un tour de table, des voisins à écouter, un long chantier et un
 * déménagement. Chaque choix reste dans les murs : places, bruit, partenaires, voisins, traites.
 */
import { addDays, daysBetween } from '../world/dates.ts';
import { bouger, type Levier, type Mensuel } from './acquis.ts';
import { assurerPlaces, capacite } from './places.ts';
import { assurerStade, INSTALLATIONS } from './stade.ts';
import type { Partie } from './types.ts';
import { assurerVie, debutDeMois, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type LieuArene = 'ville' | 'sortie' | 'fleuve';
export type PlanArene = 'anneau' | 'chaudron' | 'clairiere';
export type Financeur = 'commune' | 'nom' | 'banque' | 'ancien';
export type Riverain = 'jardin' | 'fermier' | 'ecole';
export type ObjetAncien = 'but' | 'banc' | 'cloche' | 'herbe';
export type EtapeArene = 'maquette' | 'argent' | 'voisins' | 'permis' | 'travaux' | 'demenage' | 'fini';
export interface EtatArene { etape: EtapeArene; lieu: LieuArene; plan: PlanArene; places: number; cout: number; financeurs: Financeur[]; voix: Partial<Record<Riverain, boolean>>; debut?: string; fin?: string; visite?: string; visites: number; objet?: ObjetAncien; nom?: string; sponsor?: string; traite?: { montant: number; reste: number }; ouvert?: string }
type EffetsArene = { leviers?: Partial<Record<Levier, number>>; mois?: Partial<Record<Mensuel, number>> };
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' }, nb = (n: number) => n.toLocaleString('fr-BE');
export const NIVEAU_ARENE = 4;
export const LIEUX_ARENE: Record<LieuArene, EffetsArene & { nom: string; effet: string; prix: number; jours: number }> = {
  ville: { nom: 'En ville', effet: 'On y vient à pied, donc on y vient. C’est le terrain le plus cher.', prix: 1.15, jours: 0, leviers: { public: .04 } },
  sortie: { nom: 'Sortie d’autoroute', effet: 'Les partenaires se garent en vingt secondes. Les supporters boudent un peu.', prix: .92, jours: 0, leviers: { sponsors: .06 }, mois: { supporters: -.3 } },
  fleuve: { nom: 'Au bord de l’eau', effet: 'La plus belle vue du pays. Il faut deux mois de plus pour les pieux.', prix: 1, jours: 60, mois: { commune: .5, reputation: .2 } },
};
export const PLANS_ARENE: Record<PlanArene, EffetsArene & { nom: string; effet: string; taille: number; assis: number; prix: number }> = {
  anneau: { nom: 'L’Anneau', effet: 'Le plus grand, un toit partout. On n’a plus d’excuse les jours de pluie.', taille: 1.2, assis: .9, prix: 1.05, leviers: { public: .05 } },
  chaudron: { nom: 'Le Chaudron', effet: 'Des tribunes raides, collées à la pelouse. Les visiteurs entendent tout.', taille: 1, assis: .6, prix: 1, leviers: { preparation: .2 }, mois: { supporters: .6 } },
  clairiere: { nom: 'La Clairière', effet: 'Du bois, des toits plantés. Plus petit, et tout le monde veut y mettre son nom.', taille: .85, assis: .8, prix: .95, leviers: { sponsors: .08 }, mois: { commune: .4 } },
};
export const FINANCEURS: Record<Financeur, { nom: string; part: number; effet: string }> = {
  commune: { nom: 'La commune', part: .25, effet: 'Paie un quart. Les écoles y courent chaque jeudi, la pelouse s’use.' }, nom: { nom: 'Un nom à vendre', part: .2, effet: 'Un partenaire écrit son nom sur le toit. Les supporters l’avalent mal.' },
  banque: { nom: 'La banque', part: .35, effet: 'Une traite chaque mois, pendant dix ans.' }, ancien: { nom: 'Le vieux terrain', part: .15, effet: 'Vendu à un promoteur. Il paraît qu’il y aura des balcons.' },
};
export const RIVERAINS_ARENE: Record<Riverain, { nom: string; dit: string; oui: string; non: string; prix: number }> = {
  jardin: { nom: 'Madame Colette', dit: '« Mes tomates n’aiment pas le bruit. Moi non plus. »', oui: 'Un mur vert entre elles et vous', non: 'Lui offrir un abonnement', prix: .02 },
  fermier: { nom: 'Monsieur Gaston', dit: '« Mes vaches passent là. À seize heures. Comme vos matchs. »', oui: 'Un chemin sous la route', non: 'Lui parler de l’avenir', prix: .025 },
  ecole: { nom: 'La directrice', dit: '« Et la cour de récré, elle sera à l’ombre du toit ? »', oui: 'Leur prêter un terrain le mercredi', non: 'Vanter la fraîcheur de l’ombre', prix: .015 },
};
export const LISTE_RIVERAINS = Object.keys(RIVERAINS_ARENE) as Riverain[];
export const OBJETS_ANCIEN: Record<ObjetAncien, EffetsArene & { nom: string; effet: string; apres: string }> = {
  but: { nom: 'Le vieux but', effet: 'Les anciens viendront le toucher : les supporters suivent', apres: 'Le but penche toujours à gauche. Personne n’a osé le redresser.', mois: { supporters: .5 } },
  banc: { nom: 'Le banc du vestiaire', effet: 'Les joueurs s’y sentiront chez eux', apres: 'Le banc grince au même endroit. Le capitaine a souri.', mois: { vestiaire: .5 } },
  cloche: { nom: 'La cloche de la buvette', effet: 'Le quartier l’entendra encore : la commune apprécie', apres: 'Elle a sonné dans le camion pendant tout le trajet.', mois: { commune: .5 } },
  herbe: { nom: 'Un carré de pelouse', effet: 'Replanté au centre : le jardinier jure que ça porte chance', apres: 'Le jardinier lui parle déjà. Il lui a donné un prénom.', mois: { terrain: .8 } },
};
export const arenePossible = (p: Partie): boolean => !p.bacASable && niveau(p) <= NIVEAU_ARENE && !p.arene;
/** Combien de places, selon la maquette. */
export function placesArene(p: Partie, plan: PlanArene): number { const l = niveau(p), base = Math.max(capacite(p) * 1.2, ECHELLE[l]!.spect * 1.5, l <= 2 ? 8_400 : 1_500), x = base * PLANS_ARENE[plan].taille; return Math.round(x / (x > 6_000 ? 500 : 50)) * (x > 6_000 ? 500 : 50); }
export function coutArene(p: Partie, lieu: LieuArene, plan: PlanArene): number { const l = niveau(p), x = placesArene(p, plan) * (l <= 2 ? 1_900 : 300) * LIEUX_ARENE[lieu].prix * PLANS_ARENE[plan].prix, pas = x > 5_000_000 ? 100_000 : 10_000; return Math.round(x / pas) * pas; }
export function choisirArene(p: Partie, lieu: LieuArene, plan: PlanArene): Resultat { if (!(arenePossible(p) || p.arene?.etape === 'maquette' || p.arene?.etape === 'argent')) return NON; p.arene = { etape: 'argent', lieu, plan, places: placesArene(p, plan), cout: coutArene(p, lieu, plan), financeurs: [], voix: {}, visites: 0 }; return { ok: true, texte: `${PLANS_ARENE[plan].nom}, ${nb(p.arene.places)} places. L’architecte a déjà changé de lunettes.` }; }
/** Pourquoi un financeur dit non (null s'il suit). */
export function refusFinanceur(p: Partie, f: Financeur): string | null { if (f === 'commune' && assurerVie(p).commune.relation < 50) return 'La commune ne vous aime pas assez.'; if (f === 'nom' && !assurerVie(p).sponsors.length) return 'Aucun partenaire pour l’instant.'; if (f === 'banque' && assurerVie(p).caisse < 0) return 'Pas à un club dans le rouge.'; return null; }
export const partClub = (p: Partie, l: Financeur[]): number => Math.round((p.arene?.cout ?? 0) * (1 - l.reduce((s, f) => s + FINANCEURS[f].part, 0)) / 1_000) * 1_000;
const TRAITES = 120;
export const traiteArene = (p: Partie): number => Math.round((p.arene?.cout ?? 0) * FINANCEURS.banque.part * 1.22 / TRAITES / 10) * 10;
export function signerArene(p: Partie, l: Financeur[]): Resultat {
  const a = p.arene; if (a?.etape !== 'argent' || new Set(l).size !== l.length || l.some((f) => refusFinanceur(p, f))) return NON; const x = partClub(p, l); if (!peutPayer(p, x)) return { ok: false, texte: 'Il manque de l’argent autour de la table.' };
  mouvement(p, 'travaux', -x); a.financeurs = [...l]; a.etape = 'voisins'; if (l.includes('banque')) a.traite = { montant: traiteArene(p), reste: TRAITES }; if (l.includes('nom')) { a.sponsor = assurerVie(p).sponsors[0]!.nom; bouger(p, 'supporters', -6); } p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club construit un stade : ${PLANS_ARENE[a.plan].nom}, ${nb(a.places)} places.` }); return { ok: true, texte: 'Tout le monde a signé. Le stylo a disparu avec le banquier.' };
}
const DELAI_PERMIS = 60, REFUS = 45;
/** Une réponse par voisin : l'écouter coûte, le balader retarde le permis. */
export function repondreRiverain(p: Partie, r: Riverain, oui: boolean): Resultat {
  const a = p.arene; if (a?.etape !== 'voisins' || a.voix[r] !== undefined) return NON; const x = Math.round(a.cout * RIVERAINS_ARENE[r].prix / 1_000) * 1_000; if (oui && !peutPayer(p, x)) return { ok: false, texte: 'La caisse ne peut pas être aussi gentille que vous.' }; a.voix[r] = oui; if (oui) { mouvement(p, 'travaux', -x); bouger(p, 'commune', 3); } else bouger(p, 'commune', -3);
  if (LISTE_RIVERAINS.every((k) => a.voix[k] !== undefined)) { a.etape = 'permis'; a.debut = p.date; a.fin = addDays(p.date, DELAI_PERMIS + REFUS * Object.values(a.voix).filter((v) => !v).length); }
  return { ok: true, texte: oui ? ({ jardin: 'Elle vous promet trois kilos de tomates. En août.', fermier: 'Il a serré votre main, puis votre bras, puis l’épaule.', ecole: 'Trente enfants applaudissent. Un seul savait pourquoi.' } as const)[r] : ({ jardin: 'Elle prend l’abonnement. Et un avocat.', fermier: 'Il a hoché la tête. La vache aussi. Le permis attendra.', ecole: 'La directrice a noté votre phrase au tableau. Avec les fautes.' } as const)[r] };
}
export const coutRiverain = (p: Partie, r: Riverain): number => Math.round((p.arene?.cout ?? 0) * RIVERAINS_ARENE[r].prix / 1_000) * 1_000;
const dureeArene = (p: Partie): number => (niveau(p) <= 2 ? 480 : 320) + LIEUX_ARENE[p.arene!.lieu].jours;
/** Où en est le chantier (0 à 1). */
export const avanceeArene = (p: Partie): number => { const a = p.arene; if (!a) return 0; if (a.etape === 'demenage' || a.etape === 'fini') return 1; if (a.etape !== 'travaux' || !a.debut || !a.fin) return 0; return Math.max(0, Math.min(1, daysBetween(a.debut, p.date) / Math.max(1, daysBetween(a.debut, a.fin)))); };
export const VISITE_ARENE = 45;
export const visiteArenePossible = (p: Partie): boolean => p.arene?.etape === 'travaux' && !(p.arene.visite && addDays(p.arene.visite, VISITE_ARENE) > p.date);
export type GesteChantier = 'chef' | 'casques' | 'ouvriers';
export const GESTES_CHANTIER: Record<GesteChantier, { nom: string; effet: string; apres: string }> = {
  chef: { nom: 'Écouter le chef', effet: 'Dix jours de gagnés', apres: 'Il dessine sur votre manche. Vous aurez dix jours d’avance, et une veste à laver.' }, casques: { nom: 'Vingt casques pour les supporters', effet: 'La tribune se voit déjà dedans', apres: 'Ils ont trouvé leur place. Vraiment : ils se sont assis dans le béton frais.' }, ouvriers: { nom: 'Des gaufres pour tous', effet: 'La région parle bien de vous', apres: 'Quarante gaufres, huit minutes. Le grutier a demandé la sienne en haut.' },
};
export function visiterArene(p: Partie, g: GesteChantier): Resultat { const a = p.arene; if (!a || !visiteArenePossible(p)) return NON; a.visite = p.date; a.visites++; if (g === 'chef') { a.fin = addDays(a.fin!, -10); if (a.fin <= p.date) a.fin = addDays(p.date, 1); } else if (g === 'casques') bouger(p, 'supporters', 3); else { bouger(p, 'reputation', 1); bouger(p, 'commune', 2); } return { ok: true, texte: GESTES_CHANTIER[g].apres }; }
/** Le dernier soir au vieux stade : un seul objet monte dans le camion, puis tout change d'adresse. */
export function demenagerStade(p: Partie, o: ObjetAncien): Resultat {
  const a = p.arene; if (a?.etape !== 'demenage') return NON; const s = assurerStade(p), pl = assurerPlaces(p), pa = PLANS_ARENE[a.plan]; a.objet = o; a.etape = 'fini'; a.ouvert = p.date; a.nom = a.sponsor ? `Stade ${a.sponsor}` : pa.nom;
  // Ce qui était en travaux à l'ancienne adresse n'a plus lieu d'être : le nouveau stade part de tout neuf.
  s.projet = null; s.projets = []; for (const i of INSTALLATIONS) s.installations[i] = { ...s.installations[i], niveau: 2, etat: 100 }; pl.chantiers = []; pl.assises = Math.round(a.places * pa.assis / 50) * 50; pl.debout = a.places - pl.assises; pl.tribuneVue = 2; pl.complets = 0; pl.nom = a.nom; bouger(p, 'supporters', 6); bouger(p, 'reputation', 3);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club déménage. Bienvenue à « ${a.nom} », ${nb(a.places)} places. ${OBJETS_ANCIEN[o].nom} a fait le voyage.` }); return { ok: true, texte: `${OBJETS_ANCIEN[o].apres} Bienvenue à « ${a.nom} ».` };
}
const effetsArene = (p: Partie): EffetsArene[] => { const a = p.arene; return a?.etape === 'fini' ? [LIEUX_ARENE[a.lieu], PLANS_ARENE[a.plan], ...(a.objet ? [OBJETS_ANCIEN[a.objet]] : []), ...(a.financeurs.includes('commune') ? [{ mois: { terrain: -2, commune: .5 } }] : [])] : []; };
export const levierArene = (p: Partie, l: Levier): number => effetsArene(p).reduce((s, e) => s + (e.leviers?.[l] ?? 0), 0);
export function areneJour(p: Partie): void {
  const a = p.arene; if (!a) return; if (a.etape === 'permis' && a.fin! <= p.date) { a.etape = 'travaux'; a.debut = p.date; a.fin = addDays(p.date, dureeArene(p)); p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le permis est là. Les grues arrivent lundi, très tôt, avec beaucoup de bruit.' }); }
  else if (a.etape === 'travaux' && a.fin! <= p.date) { a.etape = 'demenage'; p.nouvelles.push({ date: p.date, type: 'club', texte: `${PLANS_ARENE[a.plan].nom} est prêt. Il reste une nuit à passer dans le vieux stade.` }); }
  if (!debutDeMois(p.date)) return; if (a.traite && a.traite.reste > 0) { mouvement(p, 'frais fixes', -a.traite.montant); a.traite.reste--; } const n: Partial<Record<Mensuel, number>> = {}; for (const e of effetsArene(p)) for (const [k, v] of Object.entries(e.mois ?? {}) as [Mensuel, number][]) n[k] = (n[k] ?? 0) + v; for (const [k, v] of Object.entries(n) as [Mensuel, number][]) bouger(p, k, v);
}
