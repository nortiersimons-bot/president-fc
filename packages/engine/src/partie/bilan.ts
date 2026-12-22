/**
 * Bilan de fin de saison : le moment où la saison se conclut. Sportif (classement, objectif, coupes, buteur, joueur de
 * l'année, progression), finances (caisse, recettes, dépenses), humain (comité, supporters, bénévoles), installations,
 * réputation du président, récompenses, et ce qui attend le club la saison suivante.
 *
 * Une photo du club est prise au début de chaque saison pour mesurer ce qui a changé.
 */
import { playerAbility } from '../world/positions.ts';
import type { Partie } from './types.ts';
import { assurerVie, nomObjectif, type Categorie, resultatSaison, totalBilan } from './vie.ts';
import { COMP_NAME, STAGE_NAME } from '../competition/europe.ts';
import { FICHES } from './stade.ts';
import { OBJETS } from './materiel.ts';
import { postesDuMatch } from './benevoles.ts';

export interface PhotoSaison {
  annee: number;
  caisse: number;
  confiance: number;
  humeur: number;
  benevoles: number;
  reputation: number;
  sponsors: number;
  niveaux: Record<string, number>;
}

export interface BilanSaison {
  annee: number;
  sportif: {
    serie: string; niveau: number; position: number; taille: number; points: number;
    issue: 'montée' | 'descente' | 'maintien';
    objectif: string; objectifAtteint: boolean;
    victoires: number; nuls: number; defaites: number; pour: number; contre: number;
    coupes: { nom: string; parcours: string }[];
    buteur?: { nom: string; buts: number };
    joueurAnnee?: { nom: string; note: number; matchs: number };
    progression?: { nom: string; gain: number };
  };
  finances: {
    caisseDebut: number; caisseFin: number; resultat: number;
    /** Prêts reçus moins argent rendu (hors résultat). */
    prets?: number;
    recettes: [string, number][]; depenses: [string, number][];
  };
  humain: { confiance: [number, number]; humeur: [number, number]; benevoles: [number, number]; responsables: number; sponsors?: [number, number] };
  installations: { aRefaire: string[]; materielUse: string[] };
  reputation: [number, number];
  recompenses: string[];
  suite: { serie: string; objectif: string; departs: string[]; contratsFinis: string[]; priorites: string[] };
}

const nomJ = (p: Partie, id: string) => { const j = p.players[id]; return j ? `${j.firstName} ${j.lastName}` : 'un ancien joueur'; };

/** Photo du club en début de saison (ou à la reprise d'une vieille partie). */
export function photoSaison(p: Partie): PhotoSaison {
  const v = assurerVie(p);
  const niveaux: Record<string, number> = {};
  for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) niveaux[id] = Math.round(playerAbility(j, j.position)); }
  return {
    // Caisse avant les mouvements déjà comptés dans la saison (cotisations de rentrée…).
    annee: p.pyramid.year, caisse: Math.round(v.caisse - (p.bacASable ? 0 : totalBilan(v))), confiance: Math.round(v.comite.confiance), humeur: Math.round(p.supporters?.humeur ?? 50),
    benevoles: v.benevoles.length, reputation: Math.round(p.carriere?.reputation ?? 0), sponsors: v.sponsors.length, niveaux,
  };
}

export function assurerPhoto(p: Partie): PhotoSaison {
  p.photoSaison ??= photoSaison(p);
  return p.photoSaison;
}

/**
 * Première partie du bilan, à la dernière journée (avant montées et descentes) : ce qui s'est passé sur le terrain et
 * dans les comptes. L'issue et l'objectif sont fixés ensuite, une fois les mouvements connus (`bilanObjectif`).
 */
export function bilanSportif(p: Partie, pos: number): BilanSaison {
  const v = assurerVie(p);
  const photo = assurerPhoto(p);
  const s = p.pyramid.series[p.seriesId]!;
  const table = p.pyramid.rounds[p.seriesId] ?? [];
  let vi = 0, nu = 0, de = 0, bp = 0, bc = 0, pts = 0, taille = s.clubIds.length;
  for (const r of table) for (const [h, a, hg, ag] of r.matches) {
    if (hg < 0 || (h !== p.clubId && a !== p.clubId)) continue;
    const [pour, contre] = h === p.clubId ? [hg, ag] : [ag, hg];
    bp += pour; bc += contre;
    if (pour > contre) { vi++; pts += 3; } else if (pour === contre) { nu++; pts++; } else de++;
  }
  // Buteurs et notes sur tous les matchs officiels du club.
  const buts = new Map<string, number>();
  const notes = new Map<string, { total: number; n: number }>();
  for (const m of p.matchs) {
    const side = m.homeId === p.clubId ? 'home' : 'away';
    for (const l of m.result.players) {
      if (l.side !== side || l.minutes < 30) continue;
      if (l.goals) buts.set(l.playerId, (buts.get(l.playerId) ?? 0) + l.goals);
      const x = notes.get(l.playerId) ?? { total: 0, n: 0 };
      x.total += l.rating; x.n++;
      notes.set(l.playerId, x);
    }
  }
  const buteur = [...buts.entries()].sort((a, b) => b[1] - a[1])[0];
  const minMatchs = Math.max(3, Math.round(p.matchs.length * 0.4));
  const joueur = [...notes.entries()].filter(([, x]) => x.n >= minMatchs).map(([id, x]) => ({ id, note: x.total / x.n, n: x.n })).sort((a, b) => b.note - a.note)[0];
  let progression: { nom: string; gain: number } | undefined;
  for (const id of p.squads[p.clubId] ?? []) {
    const j = p.players[id];
    const avant = photo.niveaux[id];
    if (!j || avant === undefined) continue;
    const gain = Math.round(playerAbility(j, j.position)) - avant;
    if (gain > 0 && (!progression || gain > progression.gain)) progression = { nom: nomJ(p, id), gain };
  }
  const coupes = (p.coupes?.liste ?? []).filter((c) => c.inscrit).map((c) => ({
    nom: c.nom,
    parcours: c.vainqueur === p.clubId ? 'vainqueur' : c.parcours.length ? `${c.elimine ? 'éliminé en' : 'encore en lice,'} ${c.parcours.at(-1)!.tour}` : 'pas encore entré en lice',
  }));
  if (p.europe?.annee === p.pyramid.year) coupes.push({ nom: COMP_NAME[p.europe.comp], parcours: !p.europe.fini ? `encore en lice, ${STAGE_NAME[p.europe.etape].toLowerCase()}` : p.europe.fini.startsWith('Vainqueur') ? 'vainqueur' : p.europe.fini.replace(/ de la (Ligue|Conf)[^(]*?\.?$/, '').replace(/^./, (x) => x.toLowerCase()) });
  // Finances : la saison en cours (avant la remise à zéro du début de saison suivante).
  const lignes = Object.entries(v.bilan) as [Categorie, number][];
  const recettes = lignes.filter(([c, x]) => c !== 'emprunts' && x > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, x]) => [c, Math.round(x)] as [string, number]);
  const depenses = lignes.filter(([c, x]) => c !== 'emprunts' && x < 0).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([c, x]) => [c, Math.round(-x)] as [string, number]);
  const resultat = Math.round(resultatSaison(v));
  const prets = Math.round(v.bilan.emprunts ?? 0);
  const recompenses: string[] = [];
  if (pos === 1) recompenses.push(`Champion de ${s.name}`);
  for (const c of coupes) if (c.parcours === 'vainqueur') recompenses.push(`Vainqueur de la ${c.nom}`);
  if (resultat > 0) recompenses.push('Comptes en positif');
  if (de === 0 && vi + nu > 0) recompenses.push('Invaincu en championnat');
  return {
    annee: p.pyramid.year,
    sportif: {
      serie: s.name, niveau: s.level, position: pos, taille, points: pts, issue: 'maintien', objectif: nomObjectif(p, v.comite.objectif), objectifAtteint: false,
      victoires: vi, nuls: nu, defaites: de, pour: bp, contre: bc, coupes,
      ...(buteur ? { buteur: { nom: nomJ(p, buteur[0]), buts: buteur[1] } } : {}),
      ...(joueur ? { joueurAnnee: { nom: nomJ(p, joueur.id), note: Math.round(joueur.note * 10) / 10, matchs: joueur.n } } : {}),
      ...(progression ? { progression } : {}),
    },
    finances: { caisseDebut: photo.caisse, caisseFin: Math.round(v.caisse), resultat, recettes, depenses, ...(prets ? { prets } : {}) },
    humain: {
      confiance: [photo.confiance, Math.round(v.comite.confiance)], humeur: [photo.humeur, Math.round(p.supporters?.humeur ?? 50)],
      benevoles: [photo.benevoles, v.benevoles.length], responsables: p.responsables?.membres.length ?? 0,
    },
    installations: {
      aRefaire: p.stade ? (Object.entries(p.stade.installations) as [keyof typeof FICHES, { etat: number; niveau: number }][]).filter(([, e]) => e.etat < 40).map(([i]) => FICHES[i].nom) : [],
      materielUse: p.materiel ? (Object.entries(p.materiel.etat) as [keyof typeof OBJETS, number][]).filter(([, e]) => e < 30).map(([o]) => OBJETS[o].nom) : [],
    },
    reputation: [photo.reputation, Math.round(p.carriere?.reputation ?? 0)],
    recompenses,
    suite: { serie: s.name, objectif: '', departs: [], contratsFinis: [], priorites: [] },
  };
}

const OBJECTIF_ATTEINT = 'Objectif du comité atteint';

/** Verdict du comité, une fois les montées et descentes connues. */
export function bilanObjectif(p: Partie, b: BilanSaison, atteint: boolean): void {
  b.sportif.objectifAtteint = atteint;
  b.humain.confiance[1] = Math.round(assurerVie(p).comite.confiance);
  if (atteint) b.recompenses.push(OBJECTIF_ATTEINT);
}

/**
 * Avant la 0.163.1, une montée obtenue sans finir premier pouvait être notée « objectif manqué ». À l'ouverture d'une
 * partie, le bilan est corrigé. De même, avant la 0.165, finir 15e sur 16 sans descendre comptait comme un maintien
 * manqué. Dans les deux cas, pour la saison qui vient de finir, la confiance et la réputation perdues sont rendues.
 */
export function reparerObjectifMontee(p: Partie): void {
  for (const b of p.bilansSaison ?? []) {
    const resteEnPlace = b.sportif.issue === 'maintien' && b.sportif.objectif === 'maintien' && b.sportif.niveau < 9;
    if ((b.sportif.issue !== 'montée' && !resteEnPlace) || b.sportif.objectifAtteint) continue;
    b.sportif.objectifAtteint = true;
    b.recompenses.push(OBJECTIF_ATTEINT);
    const manque = p.nouvelles.find((n) => n.date.startsWith(`${b.annee + 1}-`) && n.texte.startsWith('Objectif du comité manqué'));
    if (manque) manque.texte = manque.texte.replace('manqué', 'atteint');
    if (b.annee !== p.pyramid.year - 1 || p.historique.at(-1)?.clubId !== p.clubId) continue;
    // Écart entre objectif manqué (−20) et atteint (+20), dont la nouvelle saison ne garde que 70 %.
    const juste = Math.min(100, b.humain.confiance[1] + 40);
    const rendu = (juste - b.humain.confiance[1]) * 0.7;
    b.humain.confiance[1] = juste;
    if (p.vie) p.vie.comite.confiance = Math.min(100, p.vie.comite.confiance + rendu);
    if (p.photoSaison) p.photoSaison.confiance = Math.min(100, Math.round(p.photoSaison.confiance + rendu));
    if (p.carriere) { p.carriere.reputation = Math.min(100, p.carriere.reputation + 8); p.carriere.points++; }
  }
}

/** Seconde partie, une fois la nouvelle saison préparée : série, objectif du comité, départs, priorités. */
export function bilanSuite(p: Partie, b: BilanSaison): void {
  const v = assurerVie(p);
  const s = p.pyramid.series[p.seriesId]!;
  const priorites: string[] = [];
  if (b.installations.aRefaire.length) priorites.push(`Remettre en état : ${b.installations.aRefaire.join(', ').toLowerCase()}.`);
  if (b.installations.materielUse.length) priorites.push(`Renouveler le matériel : ${b.installations.materielUse.join(', ').toLowerCase()}.`);
  if (v.caisse < 0) priorites.push('Ramener la caisse dans le vert avant que le comité ne s’impatiente.');
  if (b.humain.benevoles[1] < b.humain.benevoles[0]) priorites.push('Recruter des bénévoles : il y en a moins qu’il y a un an.');
  if (b.humain.humeur[1] < 40) priorites.push('Renouer avec les supporters.');
  if ((p.squads[p.clubId]?.length ?? 0) < 20) priorites.push('Compléter l’effectif.');
  if (b.sportif.issue === 'montée') priorites.push(`Préparer le club à la ${s.name} : effectif, licence et budget.`);
  b.humain.sponsors = [assurerPhoto(p).sponsors, v.sponsors.length];
  b.suite = {
    serie: s.name,
    objectif: p.comite?.negociation ? `${nomObjectif(p, p.comite.negociation.propose)} (à négocier avec le comité)` : nomObjectif(p, v.comite.objectif),
    departs: (p.mercato?.departs ?? []).map((d) => nomJ(p, d.playerId)).slice(0, 8),
    contratsFinis: p.pro ? Object.entries(p.pro.contrats).filter(([, c]) => c.fin.slice(0, 4) === String(p.pyramid.year + 1)).map(([id]) => nomJ(p, id)).slice(0, 8) : [],
    priorites,
  };
}

export function bilanEnAttente(p: Partie): BilanSaison | null {
  return p.bilanAVoir ? p.bilansSaison?.at(-1) ?? null : null;
}

export function bilanVu(p: Partie): void {
  delete p.bilanAVoir;
}

export interface PointPreparation { texte: string; fait: boolean; menu: 'effectif' | 'club' | 'accueil'; onglet?: string }

/**
 * Intersaison : ce qu'un président prépare avant la première journée. Affiché tant que le championnat n'a pas repris.
 */
export function preparationSaison(p: Partie): PointPreparation[] | null {
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  const premiere = rounds[0]?.date;
  if (!premiere || p.date >= premiere) return null;
  const v = assurerVie(p);
  const effectif = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  const gardiens = effectif.filter((j) => j.position === 'GK').length;
  const entraineur = p.encadrement?.membres.some((m) => m.poste === 'entraineur') ?? true;
  const sponsorsAvant = p.bilansSaison?.at(-1)?.humain.sponsors?.[0] ?? 0;
  const manque = postesManquants(p);
  return [
    { texte: p.comite?.negociation ? 'Fixer l’objectif de la saison avec le comité' : `Objectif de la saison fixé : ${nomObjectif(p, v.comite.objectif)}`, fait: !p.comite?.negociation, menu: 'accueil' },
    { texte: effectif.length >= 20 ? `Effectif complet (${effectif.length} joueurs)` : `Compléter l’effectif (${effectif.length} joueurs, 20 conseillés)`, fait: effectif.length >= 20, menu: 'effectif', onglet: 'recrutement' },
    { texte: gardiens >= 2 ? 'Deux gardiens au moins' : `Trouver un gardien (${gardiens} seulement)`, fait: gardiens >= 2, menu: 'effectif', onglet: 'recrutement' },
    { texte: entraineur ? 'Entraîneur en place' : 'Engager un entraîneur', fait: entraineur, menu: 'club', onglet: 'staff' },
    { texte: manque ? `Trouver des bénévoles pour le jour de match (${manque} postes incomplets)` : 'Bénévoles du jour de match au complet', fait: !manque, menu: 'club', onglet: 'benevoles' },
    { texte: v.sponsors.length >= sponsorsAvant ? `Sponsors : ${v.sponsors.length} sous contrat` : `Remplacer les sponsors partis (${v.sponsors.length} contre ${sponsorsAvant})`, fait: v.sponsors.length >= sponsorsAvant, menu: 'club', onglet: 'partenaires' },
  ];
}

function postesManquants(p: Partie): number {
  return postesDuMatch(p).filter((x) => x.presents < x.besoin).length;
}
