/**
 * Coupes d'Europe du club du joueur (Ligue des champions, Ligue Europa, Ligue Conférence).
 *
 * Accès réel (liste d'accès UEFA 2024-2027, Belgique 8e association) : champion en phase de ligue de C1, 2e au
 * 3e tour de C1, vainqueur de la coupe en barrage de C3, 3e au 2e tour de C3, 4e au 2e tour de C4. Un club battu
 * en C1 est repêché en C3, battu en C3 il est repêché en C4 (règle réelle, tours simplifiés).
 * Format 2024-2027 : préliminaires en aller-retour, phase de ligue (8 matchs en C1 et C3, 6 en C4), barrages pour
 * les 9e à 24e, élimination directe en aller-retour, finale sur terrain neutre. Primes UEFA réelles 2024-2027.
 *
 * Les adversaires étrangers sont tirés du plateau réel 2026-27 ; leur niveau vient de leur note publiée (même
 * échelle que la pyramide). Leur effectif est créé pour le match puis retiré, comme en coupe de Belgique.
 * Le rang en phase de ligue est déduit des points (seuils observés en 2024-25 et 2025-26).
 */
import { PART_EUROPE } from './partage.ts';
import { Rng } from '../rng.ts';
import { belgianEntries, frenchEntries, calendrierEuropeen, COMP_NAME, niveauClubEuropeen, STAGE_NAME, type EuroStage } from '../competition/europe.ts';
import { BELGIAN_ENTRIES_2026, EURO_CLUBS_2026, QUALIFYING_OPPONENTS, QUALIFYING_PRIZES, UEFA_PRIZES, type EuroClub, type EuroComp } from '../world/europeData.ts';
import { enFrance } from '../pyramid/france.ts';
import type { Partie } from './types.ts';
import { mouvement } from './vie.ts';

export interface MatchEurope {
  date: string;
  etape: EuroStage;
  /** 1 ou 2 pour un aller-retour ; journée pour la phase de ligue. */
  manche: number;
  adversaire: string;
  domicile: boolean;
  neutre?: boolean;
  pour?: number;
  contre?: number;
  tab?: [number, number];
}

export interface Europe {
  annee: number;
  comp: EuroComp;
  etape: EuroStage;
  matchs: MatchEurope[];
  points: number;
  /** Fin du parcours (élimination ou victoire finale). */
  fini?: string;
  gains: number;
  /** Part des primes promise aux joueurs (de 0 à 1). */
  partJoueurs?: number;
  /** Historique lisible du parcours. */
  journal: string[];
}

const SUITE: Partial<Record<EuroStage, EuroStage>> = { Q2: 'Q3', Q3: 'PO', PO: 'league', KPO: 'R16', R16: 'QF', QF: 'SF', SF: 'F' };
/** Repêchage après une élimination en préliminaires. */
const REPECHAGE: Partial<Record<`${EuroComp}:${EuroStage}`, [EuroComp, EuroStage]>> = {
  'UCL:Q2': ['UEL', 'Q3'], 'UCL:Q3': ['UEL', 'PO'], 'UCL:PO': ['UEL', 'league'],
  'UEL:Q2': ['UECL', 'Q3'], 'UEL:Q3': ['UECL', 'PO'], 'UEL:PO': ['UECL', 'league'],
};

const euId = (c: EuroClub) => 'eu-' + c.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}
const COULEURS: [string, string][] = [['#c8102e', '#ffffff'], ['#003da5', '#ffffff'], ['#000000', '#ffffff'], ['#fdb913', '#000000'], ['#00843d', '#ffffff'], ['#6cace4', '#ffffff'], ['#7a263a', '#f2c75c'], ['#ef7d00', '#1d1d1b']];

/** Inscrit un club étranger dans la pyramide (pour l'affichage et le match), sans série. */
function inscrireAdversaire(p: Partie, c: EuroClub): string {
  const id = euId(c);
  if (!p.pyramid.clubs[id]) {
    p.pyramid.clubs[id] = {
      id, name: c.name, short: c.name.length > 16 ? c.name.split(' ')[0]! : c.name, strength: Math.round(niveauClubEuropeen(c) * 100) / 100,
      colors: COULEURS[hash(c.name) % COULEURS.length]!, wing: 'FFA',
    };
  }
  return id;
}

export const estEtranger = (id: string) => id.startsWith('eu-');

/** Fin de saison en première division : la place donne-t-elle l'Europe ? */
export function qualificationEurope(p: Partie, classement: string[], vainqueurCoupe: string | null): string | null {
  const e = (enFrance(p) ? frenchEntries : belgianEntries)(classement, vainqueurCoupe).find((x) => x.clubId === p.clubId);
  if (!e) { delete p.europeQualif; return null; }
  p.europeQualif = { comp: e.comp, etape: e.stage };
  return `Qualifié pour la ${COMP_NAME[e.comp]} (${STAGE_NAME[e.stage].toLowerCase()}) la saison prochaine.`;
}

/** Début de saison : le parcours commence (qualification de la saison passée, ou plateau réel 2026-27). */
export function europeNouvelleSaison(p: Partie): void {
  delete p.europe;
  let q = p.europeQualif;
  if (!q && p.pyramid.year === 2026) {
    const f = enFrance(p) ? EURO_CLUBS_2026.find((c) => c.country === 'France' && ENGAGES_FRANCAIS[c.name] === p.clubId) : undefined;
    if (f) q = { comp: f.comp, etape: 'league' };
    const r = BELGIAN_ENTRIES_2026.find((x) => x.clubId === p.clubId);
    if (r) q = { comp: r.comp, etape: r.round };
  }
  delete p.europeQualif;
  if (!q) return;
  p.europe = { annee: p.pyramid.year, comp: q.comp, etape: q.etape, matchs: [], points: 0, gains: 0, journal: [`Engagé en ${COMP_NAME[q.comp]} : ${STAGE_NAME[q.etape].toLowerCase()}.`] };
  planifier(p);
}

/** Les clubs français engagés en 2026-27, et leur identifiant dans la pyramide. */
const ENGAGES_FRANCAIS: Record<string, string> = {
  'Paris Saint-Germain': 'fr-paris-sg', Lille: 'fr-lille', 'RC Lens': 'fr-lens', 'Olympique lyonnais': 'fr-lyon', 'Olympique de Marseille': 'fr-marseille', 'Stade rennais': 'fr-rennes', 'AS Monaco': 'fr-monaco',
};
/** Un club de notre propre championnat n'est jamais un adversaire étranger. */
const etranger = (p: Partie, c: EuroClub): boolean => (enFrance(p) ? c.country !== 'France' : !c.belgianId);

function adversairesPossibles(p: Partie, comp: EuroComp, etape: EuroStage): EuroClub[] {
  const plateau = EURO_CLUBS_2026.filter((c) => c.comp === comp && etranger(p, c));
  if (etape === 'Q2' || etape === 'Q3' || etape === 'PO') {
    const pots = plateau.filter((c) => c.pot >= (comp === 'UECL' ? 4 : 3));
    return [...pots, ...QUALIFYING_OPPONENTS.filter((c) => etranger(p, c))];
  }
  if (etape === 'KPO') return plateau.filter((c) => c.pot >= 2 && c.pot <= 4);
  return plateau.filter((c) => c.pot <= (etape === 'R16' ? 3 : 2));
}

function rngOf(p: Partie, tag: string): Rng {
  return Rng.fromSeed(`europe:${p.seed}:${p.europe?.annee}:${tag}`);
}

/** Tire et date les matchs de l'étape en cours. */
function planifier(p: Partie): void {
  const e = p.europe!;
  const cal = calendrierEuropeen(e.comp, e.annee);
  const rng = rngOf(p, `${e.comp}:${e.etape}`);
  const deja = new Set(e.matchs.map((m) => m.adversaire));
  if (e.etape === 'league') {
    const plateau = EURO_CLUBS_2026.filter((c) => c.comp === e.comp && etranger(p, c));
    const nbPots = e.comp === 'UECL' ? 6 : 4;
    const parPot = e.comp === 'UECL' ? 1 : 2;
    const tires: EuroClub[] = [];
    for (let pot = 1; pot <= nbPots; pot++) tires.push(...rng.shuffle(plateau.filter((c) => c.pot === pot)).slice(0, parPot));
    const ordre = rng.shuffle(tires);
    ordre.forEach((c, i) => {
      const date = cal.league[i];
      if (date) e.matchs.push({ date, etape: 'league', manche: i + 1, adversaire: inscrireAdversaire(p, c), domicile: i % 2 === 0 });
    });
    e.journal.push(`Tirage de la phase de ligue : ${ordre.map((c) => c.name).join(', ')}.`);
    gagner(p, UEFA_PRIZES[e.comp].start, 'Prime de participation à la phase de ligue');
    return;
  }
  const pool = adversairesPossibles(p, e.comp, e.etape).filter((c) => !deja.has(euId(c)));
  const adv = rng.pick(pool.length ? pool : adversairesPossibles(p, e.comp, e.etape));
  const id = inscrireAdversaire(p, adv);
  if (e.etape === 'F') {
    e.matchs.push({ date: cal.F, etape: 'F', manche: 1, adversaire: id, domicile: false, neutre: true });
    e.journal.push(`Finale contre ${adv.name} (${cal.finalVenue}).`);
    return;
  }
  const dates = e.etape === 'Q2' || e.etape === 'Q3' || e.etape === 'PO' ? cal.qualifying[e.etape] : cal[e.etape as 'KPO' | 'R16' | 'QF' | 'SF'];
  const recoitDabord = rng.chance(0.5);
  e.matchs.push({ date: dates[0], etape: e.etape, manche: 1, adversaire: id, domicile: recoitDabord });
  e.matchs.push({ date: dates[1], etape: e.etape, manche: 2, adversaire: id, domicile: !recoitDabord });
  e.journal.push(`${STAGE_NAME[e.etape]} : ${adv.name} (${adv.country}).`);
}

export function prochainMatchEurope(p: Partie): MatchEurope | null {
  const e = p.europe;
  if (!e || e.fini) return null;
  return e.matchs.find((m) => m.pour === undefined) ?? null;
}

export function libelleEurope(p: Partie, m: MatchEurope): string {
  const e = p.europe!;
  const etape = m.etape === 'league' ? `phase de ligue, journée ${m.manche}` : `${STAGE_NAME[m.etape].toLowerCase()}${m.etape === 'F' ? '' : m.manche === 1 ? ', aller' : ', retour'}`;
  return `${COMP_NAME[e.comp]} · ${etape}`;
}

function gagner(p: Partie, montant: number, texte: string): void {
  const e = p.europe!;
  if (montant <= 0) return;
  mouvement(p, 'europe', montant);
  mouvement(p, 'salaires', -montant * (e.partJoueurs ?? PART_EUROPE));
  e.gains += montant;
  e.journal.push(`${texte} : ${Math.round(montant).toLocaleString('fr-BE')} €.`);
}

/** Après un match européen du club : points, primes, suite du parcours. Renvoie les nouvelles. */
export function apresMatchEurope(p: Partie, m: MatchEurope, pour: number, contre: number, tab?: [number, number]): string[] {
  const e = p.europe!;
  const prix = UEFA_PRIZES[e.comp];
  m.pour = pour;
  m.contre = contre;
  if (tab) m.tab = tab;
  const notes: string[] = [];
  const adv = p.pyramid.clubs[m.adversaire]?.name ?? 'l’adversaire';
  if (m.etape === 'league') {
    const pts = pour > contre ? 3 : pour === contre ? 1 : 0;
    e.points += pts;
    gagner(p, pts === 3 ? prix.win : pts === 1 ? prix.draw : 0, pts === 3 ? `Prime de victoire contre ${adv}` : `Prime du nul contre ${adv}`);
    const reste = e.matchs.filter((x) => x.etape === 'league' && x.pour === undefined);
    if (!reste.length) notes.push(...finPhaseDeLigue(p));
    return notes;
  }
  if (m.etape === 'F') {
    const gagne = pour > contre || (!!tab && tab[0] > tab[1]);
    if (gagne) {
      gagner(p, prix.winner, 'Prime du vainqueur');
      e.fini = `Vainqueur de la ${COMP_NAME[e.comp]} !`;
    } else e.fini = `Finaliste de la ${COMP_NAME[e.comp]}.`;
    e.journal.push(e.fini);
    notes.push(e.fini);
    return notes;
  }
  if (m.manche === 1) {
    if (e.etape === 'Q2' || e.etape === 'Q3' || e.etape === 'PO') gagner(p, QUALIFYING_PRIZES.perRoundPlayed, `Prime de participation (${STAGE_NAME[e.etape].toLowerCase()})`);
    return notes;
  }
  const aller = e.matchs.find((x) => x.etape === m.etape && x.manche === 1)!;
  const total = (aller.pour ?? 0) + pour, totalContre = (aller.contre ?? 0) + contre;
  const qualifie = total > totalContre || (total === totalContre && !!tab && tab[0] > tab[1]);
  const detail = `${total}-${totalContre} sur les deux matchs${total === totalContre && tab ? `, ${tab[0]}-${tab[1]} aux tirs au but` : ''}`;
  if (qualifie) {
    notes.push(`Qualifié contre ${adv} (${detail}) !`);
    e.journal.push(`${STAGE_NAME[e.etape]} passé contre ${adv} (${detail}).`);
    const bonus = { KPO: 0, R16: prix.qf, QF: prix.sf, SF: prix.final } as Record<string, number>;
    if (e.etape === 'KPO') gagner(p, prix.r16, 'Prime des huitièmes de finale');
    else if (bonus[e.etape]) gagner(p, bonus[e.etape]!, `Prime ${e.etape === 'R16' ? 'des quarts' : e.etape === 'QF' ? 'des demi-finales' : 'de la finale'}`);
    e.etape = SUITE[e.etape]!;
    planifier(p);
    return notes;
  }
  notes.push(`Éliminé par ${adv} (${detail}).`);
  const rep = REPECHAGE[`${e.comp}:${e.etape}`];
  if (rep) {
    if (e.comp === 'UCL' && e.etape === 'PO') gagner(p, QUALIFYING_PRIZES.uclPlayoffLoser, 'Prime du perdant des barrages de la Ligue des champions');
    e.journal.push(`Éliminé par ${adv} (${detail}) : repêché en ${COMP_NAME[rep[0]]}.`);
    notes.push(`Le club est repêché en ${COMP_NAME[rep[0]]} (${STAGE_NAME[rep[1]].toLowerCase()}).`);
    e.comp = rep[0];
    e.etape = rep[1];
    planifier(p);
    return notes;
  }
  if (e.comp === 'UECL' && (e.etape === 'Q2' || e.etape === 'Q3' || e.etape === 'PO')) gagner(p, QUALIFYING_PRIZES.ueclEliminated[e.etape], 'Prime de consolation de la Ligue Conférence');
  e.fini = `Éliminé en ${STAGE_NAME[e.etape].toLowerCase()} de la ${COMP_NAME[e.comp]}.`;
  e.journal.push(e.fini);
  return notes;
}

/** Rang estimé d'après les points (seuils observés) et suite du parcours. */
function finPhaseDeLigue(p: Partie): string[] {
  const e = p.europe!;
  const prix = UEFA_PRIZES[e.comp];
  const six = e.comp === 'UECL';
  const top8 = six ? 13 : 16, top24 = six ? 8 : 10;
  const rang = Math.max(1, Math.min(36, Math.round(e.points >= top8 ? 1 + (Math.max(0, (six ? 18 : 24) - e.points)) * 0.9 : e.points >= top24 ? 9 + (top8 - 1 - e.points) * 2.4 : 25 + (top24 - 1 - e.points) * 1.6)));
  gagner(p, prix.rankShare * (37 - rang), `Part au classement (${rang}e)`);
  if (rang <= 8) {
    gagner(p, prix.bonus1to8 + prix.r16, 'Prime du top 8 et des huitièmes de finale');
    e.etape = 'R16';
    e.journal.push(`Phase de ligue terminée ${rang}e avec ${e.points} points : directement en huitièmes.`);
    planifier(p);
    return [`Phase de ligue terminée à la ${rang === 1 ? '1re' : `${rang}e`} place (${e.points} points) : qualifié directement pour les huitièmes de finale !`];
  }
  if (rang <= 24) {
    if (rang <= 16) gagner(p, prix.bonus9to16, 'Prime des 9e à 16e');
    gagner(p, prix.koPlayoff, 'Prime des barrages');
    e.etape = 'KPO';
    e.journal.push(`Phase de ligue terminée ${rang}e avec ${e.points} points : barrages.`);
    planifier(p);
    return [`Phase de ligue terminée à la ${rang === 1 ? '1re' : `${rang}e`} place (${e.points} points) : barrages en février.`];
  }
  e.fini = `Éliminé en phase de ligue (${rang}e, ${e.points} points).`;
  e.journal.push(e.fini);
  return [e.fini];
}
