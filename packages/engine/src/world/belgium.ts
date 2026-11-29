/**
 * Clubs belges réels de la saison 2026-27 (relevé du 29/11/2026).
 *
 * Sources :
 * - Divisions, stades et capacités de D1 : Wikipedia, « 2026–27 Belgian Pro League ».
 * - D2 : Wikipedia, « 2026–27 Challenger Pro League » (15 clubs, dont 4 équipes U23), capacités
 *   tirées des articles Wikipedia des clubs et des stades.
 * - D1 amateur (réservoir non simulé) : classements ACFF et VV de walfoot.be (28/11/2026).
 * - Force des équipes : note « Skill » de footballtransfers.com (fin novembre 2026), sur une échelle
 *   commune à tous les championnats (Premier League de 65 à 82, Eredivisie de 52 à 66, Jupiler Pro
 *   League de 54,6 à 64,9), ce qui prépare l'arrivée des championnats européens.
 *
 * Les champs marqués `estimated` n'ont pas de source publique trouvée : ce sont des estimations du jeu.
 * La réputation (notoriété, public, poids économique) est une estimation du jeu, distincte de la force
 * sportive du moment. Les couleurs sont celles des clubs, en teintes approchées.
 * Les joueurs restent générés : aucun nom de joueur réel n'est utilisé.
 */
import type { Club } from './types.ts';

export interface RealDebt {
  euros: number;
  /** Date des comptes dont provient le chiffre. */
  asOf: string;
  source: string;
}

export interface RealClub {
  id: string;
  name: string;
  shortName: string;
  city: string;
  region: Club['region'];
  colors: [string, string];
  stadium: string;
  capacity: number;
  /** Note « Skill » footballtransfers (fin novembre 2026). */
  skill: number;
  reputation: number;
  /** Équipe U23 : identifiant du club parent (non promouvable en D1). */
  reserveOf?: string;
  /** Données sans source publique trouvée (estimations du jeu). */
  estimated?: ('capacity' | 'skill' | 'stadium')[];
  /** Passé glorieux d'un club aujourd'hui loin de son rang (palmarès vérifié). */
  heritage?: string;
  /** Dette financière publiée par le club (comptes les plus récents disponibles). */
  debt?: RealDebt;
}

export const BELGIAN_D1: RealClub[] = [
  { id: 'club-brugge', name: 'Club Brugge', shortName: 'Club Brugge', city: 'Bruges', region: 'flandre', colors: ['#0067B1', '#111111'], stadium: 'Jan Breydelstadion', capacity: 29_042, skill: 64.9, reputation: 92 },
  { id: 'union-sg', name: 'Union Saint-Gilloise', shortName: 'Union SG', city: 'Forest (Bruxelles)', region: 'bruxelles', colors: ['#FFD200', '#1D3F8C'], stadium: 'Stade Joseph Marien', capacity: 9_400, skill: 61.6, reputation: 80 },
  { id: 'gent', name: 'KAA Gent', shortName: 'Gent', city: 'Gand', region: 'flandre', colors: ['#0055A4', '#FFFFFF'], stadium: 'Planet Group Arena', capacity: 20_000, skill: 60.1, reputation: 80 },
  { id: 'anderlecht', name: 'RSC Anderlecht', shortName: 'Anderlecht', city: 'Anderlecht (Bruxelles)', region: 'bruxelles', colors: ['#4B2A85', '#FFFFFF'], stadium: 'Lotto Park (stade Constant Vanden Stock)', capacity: 21_500, skill: 59.6, reputation: 88 },
  { id: 'genk', name: 'KRC Genk', shortName: 'Genk', city: 'Genk', region: 'flandre', colors: ['#0047AB', '#FFFFFF'], stadium: 'Cegeka Arena', capacity: 24_956, skill: 58.6, reputation: 82 },
  { id: 'sint-truiden', name: 'Sint-Truidense VV', shortName: 'STVV', city: 'Saint-Trond', region: 'flandre', colors: ['#FFE600', '#003DA5'], stadium: 'Stayen', capacity: 14_600, skill: 58.2, reputation: 60 },
  { id: 'standard', name: 'Standard de Liège', shortName: 'Standard', city: 'Liège', region: 'wallonie', colors: ['#D50000', '#FFFFFF'], stadium: 'Stade Maurice Dufrasne (Sclessin)', capacity: 30_023, skill: 57.9, reputation: 84,
    debt: { euros: 28_700_000, asOf: '2025-06-30', source: 'Communiqué du conseil d’administration de la SA Standard de Liège, 1er décembre 2025 (endettement ramené de 69 à 28,7 M€)' } },
  { id: 'charleroi', name: 'Sporting Charleroi', shortName: 'Charleroi', city: 'Charleroi', region: 'wallonie', colors: ['#111111', '#FFFFFF'], stadium: 'Stade du Pays de Charleroi', capacity: 14_000, skill: 56.5, reputation: 66 },
  { id: 'westerlo', name: 'KVC Westerlo', shortName: 'Westerlo', city: 'Westerlo', region: 'flandre', colors: ['#FFDD00', '#0050A0'], stadium: 'Het Kuipje', capacity: 8_035, skill: 56.4, reputation: 58 },
  { id: 'oh-leuven', name: 'Oud-Heverlee Louvain', shortName: 'OH Louvain', city: 'Louvain', region: 'flandre', colors: ['#FFFFFF', '#00843D'], stadium: 'Den Dreef', capacity: 10_000, skill: 56.0, reputation: 60 },
  { id: 'antwerp', name: 'Royal Antwerp FC', shortName: 'Antwerp', city: 'Anvers', region: 'flandre', colors: ['#D7141A', '#FFFFFF'], stadium: 'Bosuilstadion', capacity: 21_000, skill: 55.7, reputation: 80 },
  { id: 'cercle-brugge', name: 'Cercle Brugge', shortName: 'Cercle', city: 'Bruges', region: 'flandre', colors: ['#00843D', '#111111'], stadium: 'Jan Breydelstadion', capacity: 29_042, skill: 55.4, reputation: 60 },
  { id: 'mechelen', name: 'KV Mechelen', shortName: 'Malines', city: 'Malines', region: 'flandre', colors: ['#FFD100', '#E30613'], stadium: 'AFAS-stadion Achter de Kazerne', capacity: 16_700, skill: 55.3, reputation: 66 },
  { id: 'zulte-waregem', name: 'SV Zulte Waregem', shortName: 'Zulte Waregem', city: 'Waregem', region: 'flandre', colors: ['#D2232A', '#009A44'], stadium: 'Regenboogstadion', capacity: 12_500, skill: 54.9, reputation: 60 },
  { id: 'lommel', name: 'Lommel SK', shortName: 'Lommel', city: 'Lommel', region: 'flandre', colors: ['#009B48', '#FFFFFF'], stadium: 'Soevereinstadion', capacity: 8_000, skill: 54.7, reputation: 52 },
  { id: 'la-louviere', name: 'RAAL La Louvière', shortName: 'La Louvière', city: 'La Louvière', region: 'wallonie', colors: ['#007A33', '#FFFFFF'], stadium: 'Easi Arena', capacity: 8_050, skill: 54.7, reputation: 50 },
  { id: 'kortrijk', name: 'KV Kortrijk', shortName: 'Courtrai', city: 'Courtrai', region: 'flandre', colors: ['#E2001A', '#FFFFFF'], stadium: 'Guldensporenstadion', capacity: 9_399, skill: 54.6, reputation: 56 },
  { id: 'beveren', name: 'SK Beveren', shortName: 'Beveren', city: 'Beveren', region: 'flandre', colors: ['#FFD200', '#0047AB'], stadium: 'Freethiel Stadion', capacity: 8_190, skill: 53.3, reputation: 54 },
];

export const BELGIAN_D2: RealClub[] = [
  { id: 'beerschot', name: 'K Beerschot VA', shortName: 'Beerschot', city: 'Anvers', region: 'flandre', colors: ['#5B2C83', '#FFFFFF'], stadium: 'Olympisch Stadion', capacity: 12_771, skill: 52.0, reputation: 56, heritage: '7 titres de champion de Belgique (1922-1939) sous le nom de Beerschot AC' },
  { id: 'dender', name: 'FCV Dender EH', shortName: 'Dender', city: 'Denderleeuw', region: 'flandre', colors: ['#D0021B', '#FFFFFF'], stadium: 'Dender Football Complex', capacity: 6_429, skill: 52.6, reputation: 44 },
  { id: 'eupen', name: 'KAS Eupen', shortName: 'Eupen', city: 'Eupen', region: 'germanophone', colors: ['#FFFFFF', '#111111'], stadium: 'Kehrwegstadion', capacity: 8_363, skill: 50.8, reputation: 48 },
  { id: 'patro-eisden', name: 'Patro Eisden Maasmechelen', shortName: 'Patro Eisden', city: 'Maasmechelen', region: 'flandre', colors: ['#111111', '#FFFFFF'], stadium: 'Gemeentelijk Sportstadion', capacity: 5_000, skill: 49.6, reputation: 38, estimated: ['capacity'] },
  { id: 'francs-borains', name: 'Royal Francs Borains', shortName: 'Francs Borains', city: 'Boussu', region: 'wallonie', colors: ['#D0021B', '#FFFFFF'], stadium: 'Stade Robert Urbain', capacity: 6_000, skill: 49.0, reputation: 38, estimated: ['skill'] },
  { id: 'hasselt', name: 'Sporting Hasselt', shortName: 'Hasselt', city: 'Hasselt', region: 'flandre', colors: ['#0047AB', '#FFFFFF'], stadium: 'Stedelijk Sportstadion', capacity: 8_800, skill: 48.5, reputation: 40, estimated: ['skill'] },
  { id: 'virton', name: 'Royal Excelsior Virton', shortName: 'Virton', city: 'Virton', region: 'wallonie', colors: ['#00843D', '#FFFFFF'], stadium: 'Stade Yvan Georges', capacity: 4_015, skill: 48.5, reputation: 40, estimated: ['skill'] },
  { id: 'lokeren', name: 'KSC Lokeren', shortName: 'Lokeren', city: 'Lokeren', region: 'flandre', colors: ['#FFFFFF', '#111111'], stadium: 'Daknamstadion', capacity: 12_136, skill: 49.0, reputation: 48, estimated: ['skill'], heritage: 'Coupe de Belgique 2012 et 2014, vice-champion 1981' },
  { id: 'lierse', name: 'Lierse SK', shortName: 'Lierse', city: 'Lierre', region: 'flandre', colors: ['#FFD700', '#111111'], stadium: 'Herman Vanderpoortenstadion', capacity: 13_539, skill: 46.6, reputation: 48, heritage: '4 titres de champion de Belgique, le dernier en 1997' },
  { id: 'seraing', name: 'RFC Seraing', shortName: 'Seraing', city: 'Seraing', region: 'wallonie', colors: ['#D10000', '#111111'], stadium: 'Stade du Pairay', capacity: 8_207, skill: 47.8, reputation: 44 },
  { id: 'rfc-liege', name: 'RFC Liège', shortName: 'RFC Liège', city: 'Liège', region: 'wallonie', colors: ['#D10000', '#0033A0'], stadium: 'Stade de Rocourt', capacity: 3_500, skill: 47.9, reputation: 46, heritage: '5 titres de champion de Belgique (1896-1953), Coupe de Belgique 1990' },
  { id: 'jong-gent', name: 'Jong KAA Gent', shortName: 'Jong Gent', city: 'Gand', region: 'flandre', colors: ['#0055A4', '#FFFFFF'], stadium: 'Complexe d’entraînement de Gand', capacity: 2_000, skill: 46.0, reputation: 24, reserveOf: 'gent', estimated: ['capacity', 'skill', 'stadium'] },
  { id: 'club-nxt', name: 'Club NXT', shortName: 'Club NXT', city: 'Bruges', region: 'flandre', colors: ['#0067B1', '#111111'], stadium: 'Complexe d’entraînement du Club Brugge', capacity: 2_000, skill: 45.1, reputation: 26, reserveOf: 'club-brugge', estimated: ['capacity', 'stadium'] },
  { id: 'jong-genk', name: 'Jong Genk', shortName: 'Jong Genk', city: 'Genk', region: 'flandre', colors: ['#0047AB', '#FFFFFF'], stadium: 'Complexe d’entraînement de Genk', capacity: 2_000, skill: 46.0, reputation: 24, reserveOf: 'genk', estimated: ['capacity', 'skill', 'stadium'] },
  { id: 'rsca-futures', name: 'RSCA Futures', shortName: 'RSCA Futures', city: 'Anderlecht (Bruxelles)', region: 'bruxelles', colors: ['#4B2A85', '#FFFFFF'], stadium: 'Complexe de Neerpede', capacity: 2_000, skill: 47.7, reputation: 26, reserveOf: 'anderlecht', estimated: ['capacity', 'stadium'] },
];

/**
 * Réservoir non simulé : les meilleurs clubs de D1 amateur (ACFF et VV), d'où montent deux clubs
 * par saison. Force, stade et capacité sont des estimations du jeu.
 */
const amateur = (id: string, name: string, city: string, region: Club['region'], colors: [string, string], reputation: number): RealClub => ({
  id, name, shortName: name, city, region, colors, stadium: `Stade de ${city}`, capacity: 3_000, skill: 43 + (reputation - 20) * 0.2, reputation,
  estimated: ['capacity', 'skill', 'stadium'],
});

export const BELGIAN_AMATEUR: RealClub[] = [
  amateur('mons', 'RAEC Mons', 'Mons', 'wallonie', ['#D10000', '#FFFFFF'], 30),
  amateur('rwdm', 'RWDM Brussels', 'Molenbeek (Bruxelles)', 'bruxelles', ['#D10000', '#FFFFFF'], 34),
  amateur('olympic-charleroi', 'Olympic Charleroi', 'Charleroi', 'wallonie', ['#111111', '#FFFFFF'], 26),
  amateur('meux', 'RUS Meux', 'Meux', 'wallonie', ['#0047AB', '#FFFFFF'], 20),
  amateur('tubize-braine', 'Tubize-Braine', 'Tubize', 'wallonie', ['#D10000', '#FFFFFF'], 24),
  amateur('rochefort', 'Rochefort', 'Rochefort', 'wallonie', ['#00843D', '#FFFFFF'], 20),
  amateur('roeselare', 'SK Roeselare', 'Roulers', 'flandre', ['#FFD700', '#111111'], 28),
  amateur('mandel-united', 'Mandel United', 'Ingelmunster', 'flandre', ['#D10000', '#FFFFFF'], 20),
  amateur('houtvenne', 'Houtvenne', 'Houtvenne', 'flandre', ['#FFD700', '#111111'], 20),
  amateur('tessenderlo', 'Thes Sport Tessenderlo', 'Tessenderlo', 'flandre', ['#D10000', '#FFFFFF'], 20),
  amateur('hoogstraten', 'Hoogstraten VV', 'Hoogstraten', 'flandre', ['#D10000', '#0047AB'], 20),
  amateur('dessel', 'Dessel Sport', 'Dessel', 'flandre', ['#D10000', '#FFFFFF'], 22),
];

/** Niveau moyen visé (échelle 1 à 20) d'après la note « Skill » : 65 → 14,5 ; 82 → 19,6. */
export function levelFromSkill(skill: number): number {
  return 14.5 + (skill - 65) * 0.3;
}
