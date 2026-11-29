/**
 * Données réelles des coupes d'Europe 2026-27.
 *
 * Sources :
 * - Montants : circulaire UEFA n° 48/2026 (provisoire, identique à 2025-26).
 * - Participants, chapeaux et coefficients clubs : Wikipedia, pages « 2026–27 UEFA Champions League /
 *   Europa League / Conference League league phase », lues le 29/11/2026 (classements arrêtés au
 *   04/11/2026 pour la C1, au 22/10/2026 pour la C3 et la C4).
 * - Notes de force (skill) : footballtransfers.com, pages équipes et tableaux de compétition, lues le
 *   29/11/2026. Sans note publiée, le niveau est estimé à partir du coefficient UEFA (méthode du jeu,
 *   régression sur les clubs dont on connaît les deux ; voir europe.ts).
 * - Calendrier : mêmes pages Wikipedia (sections « Schedule »).
 * - Accès belge : liste d'accès UEFA 2024-2027, Belgique 7e du classement des associations.
 */

export type EuroComp = 'UCL' | 'UEL' | 'UECL';

export interface EuroClub {
  name: string;
  country: string;
  comp: EuroComp;
  pot: number;
  coefficient: number;
  /** Note footballtransfers, quand elle est publiée. */
  skill?: number;
  /** Identifiant du club belge dans le jeu, quand il s'agit d'un club belge. */
  belgianId?: string;
}

const c = (comp: EuroComp, pot: number, name: string, country: string, coefficient: number, skill?: number, belgianId?: string): EuroClub => ({ name, country, comp, pot, coefficient, ...(skill !== undefined ? { skill } : {}), ...(belgianId ? { belgianId } : {}) });

export const EURO_CLUBS_2026: EuroClub[] = [
  // Ligue des champions
  c('UCL', 1, 'Paris Saint-Germain', 'France', 132),
  c('UCL', 1, 'Bayern Munich', 'Allemagne', 147.5),
  c('UCL', 1, 'Real Madrid', 'Espagne', 144.5),
  c('UCL', 1, 'Liverpool', 'Angleterre', 130, 74.8),
  c('UCL', 1, 'Inter', 'Italie', 127, 75.4),
  c('UCL', 1, 'Manchester City', 'Angleterre', 125.5),
  c('UCL', 1, 'Arsenal', 'Angleterre', 119),
  c('UCL', 1, 'Barcelone', 'Espagne', 113.25),
  c('UCL', 1, 'Atlético Madrid', 'Espagne', 104.75),
  c('UCL', 2, 'Borussia Dortmund', 'Allemagne', 100.75),
  c('UCL', 2, 'AS Roma', 'Italie', 97.75),
  c('UCL', 2, 'Sporting CP', 'Portugal', 84),
  c('UCL', 2, 'Aston Villa', 'Angleterre', 83, 73.4),
  c('UCL', 2, 'FC Porto', 'Portugal', 80.75),
  c('UCL', 2, 'Manchester United', 'Angleterre', 76.5),
  c('UCL', 2, 'Club Brugge', 'Belgique', 75.25, 65.8, 'club-brugge'),
  c('UCL', 2, 'Real Betis', 'Espagne', 74.5),
  c('UCL', 2, 'PSV Eindhoven', 'Pays-Bas', 71.25, 66.4),
  c('UCL', 3, 'Feyenoord', 'Pays-Bas', 71),
  c('UCL', 3, 'Lille', 'France', 68.75),
  c('UCL', 3, 'Bodø/Glimt', 'Norvège', 64, 58.9),
  c('UCL', 3, 'Naples', 'Italie', 63, 72.2),
  c('UCL', 3, 'RB Leipzig', 'Allemagne', 61),
  c('UCL', 3, 'Villarreal', 'Espagne', 59),
  c('UCL', 3, 'Fenerbahçe', 'Turquie', 57.75),
  c('UCL', 3, 'Shakhtar Donetsk', 'Ukraine', 56.25),
  c('UCL', 3, 'Galatasaray', 'Turquie', 53.5),
  c('UCL', 4, 'Slavia Prague', 'Tchéquie', 44),
  c('UCL', 4, 'Slovan Bratislava', 'Slovaquie', 36),
  c('UCL', 4, 'VfB Stuttgart', 'Allemagne', 27.5, 70.0),
  c('UCL', 4, 'AEK Athènes', 'Grèce', 24),
  c('UCL', 4, 'LASK', 'Autriche', 21),
  c('UCL', 4, 'Côme', 'Italie', 19.989),
  c('UCL', 4, 'RC Lens', 'France', 16.699, 64.6),
  c('UCL', 4, 'Viking', 'Norvège', 8.247),
  c('UCL', 4, 'Sabah', 'Azerbaïdjan', 6),
  // Ligue Europa
  c('UEL', 1, 'Bayer Leverkusen', 'Allemagne', 105),
  c('UEL', 1, 'Benfica', 'Portugal', 90),
  c('UEL', 1, 'Juventus', 'Italie', 72.25),
  c('UEL', 1, 'AC Milan', 'Italie', 66),
  c('UEL', 1, 'Olympique lyonnais', 'France', 65.75, 66.0),
  c('UEL', 1, 'AZ Alkmaar', 'Pays-Bas', 62.875),
  c('UEL', 1, 'Olympiakos', 'Grèce', 62.25),
  c('UEL', 1, 'Real Sociedad', 'Espagne', 57, 69.4),
  c('UEL', 1, 'Olympique de Marseille', 'France', 54, 64.8),
  c('UEL', 2, 'Ferencváros', 'Hongrie', 51.25),
  c('UEL', 2, 'Viktoria Plzeň', 'Tchéquie', 50.5, 57.0),
  c('UEL', 2, 'Union Saint-Gilloise', 'Belgique', 48, 61.6, 'union-sg'),
  c('UEL', 2, 'Dinamo Zagreb', 'Croatie', 46.5, 58.1),
  c('UEL', 2, 'RB Salzbourg', 'Autriche', 45, 57.6),
  c('UEL', 2, 'Celtic', 'Écosse', 44, 58.2),
  c('UEL', 2, 'Sparta Prague', 'Tchéquie', 38.25),
  c('UEL', 2, 'Stade rennais', 'France', 35),
  c('UEL', 2, 'RSC Anderlecht', 'Belgique', 30.75, 59.6, 'anderlecht'),
  c('UEL', 3, 'Sturm Graz', 'Autriche', 28),
  c('UEL', 3, 'Lech Poznań', 'Pologne', 27.25, 57.6),
  c('UEL', 3, 'Crystal Palace', 'Angleterre', 23.903),
  c('UEL', 3, 'Bournemouth', 'Angleterre', 23.903),
  c('UEL', 3, 'Sunderland', 'Angleterre', 23.903, 69.2),
  c('UEL', 3, 'Celje', 'Slovénie', 23),
  c('UEL', 3, 'Jagiellonia Białystok', 'Pologne', 22, 54.8),
  c('UEL', 3, 'Omonia Nicosie', 'Chypre', 21.25, 55.4),
  c('UEL', 3, 'Celta Vigo', 'Espagne', 19.409, 67.8),
  c('UEL', 4, 'TSG Hoffenheim', 'Allemagne', 18.58, 67.1),
  c('UEL', 4, 'Beşiktaş', 'Turquie', 15.5, 65.8),
  c('UEL', 4, 'Torreense', 'Portugal', 14.633),
  c('UEL', 4, 'Hapoel Beer-Sheva', 'Israël', 14, 56.3),
  c('UEL', 4, 'NEC Nimègue', 'Pays-Bas', 13.585),
  c('UEL', 4, 'OFI Crète', 'Grèce', 9.682, 53.9),
  c('UEL', 4, 'Lillestrøm', 'Norvège', 8.247),
  c('UEL', 4, 'Levski Sofia', 'Bulgarie', 7),
  c('UEL', 4, 'Ararat-Armenia', 'Arménie', 7),
  // Ligue Conférence
  c('UECL', 1, 'Atalanta', 'Italie', 84),
  c('UECL', 1, 'SC Braga', 'Portugal', 63.75, 61.4),
  c('UECL', 1, 'Ajax', 'Pays-Bas', 58.25, 65.7),
  c('UECL', 1, 'SC Fribourg', 'Allemagne', 56.5),
  c('UECL', 1, 'AS Monaco', 'France', 56),
  c('UECL', 1, 'FC Copenhague', 'Danemark', 54.375),
  c('UECL', 2, 'FC Midtjylland', 'Danemark', 48.25, 56.6),
  c('UECL', 2, 'Étoile rouge de Belgrade', 'Serbie', 46.5, 60.0),
  c('UECL', 2, 'KAA Gent', 'Belgique', 39, 60.1, 'gent'),
  c('UECL', 2, 'Panathinaïkos', 'Grèce', 29.25),
  c('UECL', 2, 'Pafos', 'Chypre', 24.125),
  c('UECL', 2, 'Brighton & Hove Albion', 'Angleterre', 23.903),
  c('UECL', 3, 'FC Lugano', 'Suisse', 21.25, 59.4),
  c('UECL', 3, 'Getafe', 'Espagne', 19.409),
  c('UECL', 3, 'KuPS Kuopio', 'Finlande', 14, 50.4),
  c('UECL', 3, 'FC Twente', 'Pays-Bas', 13.585),
  c('UECL', 3, 'Lincoln Red Imps', 'Gibraltar', 13.5),
  c('UECL', 3, 'Borac Banja Luka', 'Bosnie-Herzégovine', 13.125),
  c('UECL', 4, 'Sint-Truidense VV', 'Belgique', 12.45, 58.2, 'sint-truiden'),
  c('UECL', 4, 'SK Brann', 'Norvège', 12.25, 54.5),
  c('UECL', 4, 'Heart of Midlothian', 'Écosse', 11.5),
  c('UECL', 4, 'Kairat Almaty', 'Kazakhstan', 11, 49.3),
  c('UECL', 4, 'Trabzonspor', 'Turquie', 11),
  c('UECL', 4, 'Universitatea Craiova', 'Roumanie', 10.5),
  c('UECL', 5, 'Riga FC', 'Lettonie', 10.5),
  c('UECL', 5, 'Hajduk Split', 'Croatie', 10, 55.3),
  c('UECL', 5, 'FK Jablonec', 'Tchéquie', 9.705),
  c('UECL', 5, 'FC Nordsjælland', 'Danemark', 8.421),
  c('UECL', 5, 'AGF Aarhus', 'Danemark', 8.421, 55.5),
  c('UECL', 5, 'Inter Club d’Escaldes', 'Andorre', 7.5),
  c('UECL', 6, 'FC Thoune', 'Suisse', 6.94, 54.5),
  c('UECL', 6, 'CSKA Sofia', 'Bulgarie', 6.5),
  c('UECL', 6, 'Kauno Žalgiris', 'Lituanie', 6),
  c('UECL', 6, 'Mjällby AIF', 'Suède', 5.925),
  c('UECL', 6, 'Iberia 1999', 'Géorgie', 5),
  c('UECL', 6, 'Egnatia', 'Albanie', 4.5),
];

/** Montants UEFA 2026-27 en euros (circulaire 48/2026). */
export const UEFA_PRIZES: Record<EuroComp, {
  start: number; win: number; draw: number; rankShare: number; bonus1to8: number; bonus9to16: number;
  koPlayoff: number; r16: number; qf: number; sf: number; final: number; winner: number;
}> = {
  UCL: { start: 18_620_000, win: 2_100_000, draw: 700_000, rankShare: 275_000, bonus1to8: 2_000_000, bonus9to16: 1_000_000, koPlayoff: 1_000_000, r16: 11_000_000, qf: 12_500_000, sf: 15_000_000, final: 18_500_000, winner: 6_500_000 },
  UEL: { start: 4_310_000, win: 450_000, draw: 150_000, rankShare: 75_000, bonus1to8: 600_000, bonus9to16: 300_000, koPlayoff: 300_000, r16: 1_750_000, qf: 2_500_000, sf: 4_200_000, final: 7_000_000, winner: 6_000_000 },
  UECL: { start: 3_170_000, win: 400_000, draw: 133_000, rankShare: 28_000, bonus1to8: 400_000, bonus9to16: 200_000, koPlayoff: 200_000, r16: 800_000, qf: 1_300_000, sf: 2_500_000, final: 4_000_000, winner: 3_000_000 },
};

/** Montants des tours préliminaires (circulaire 48/2026). */
export const QUALIFYING_PRIZES = {
  perRoundPlayed: 175_000,
  uclPlayoffLoser: 4_290_000,
  ueclEliminated: { Q1: 150_000, Q2: 350_000, Q3: 550_000, PO: 750_000 },
  championNotInLeaguePhase: 260_000,
};

/** Dates des journées (premier jour de chaque fenêtre), saison 2026-27. */
export const EURO_CALENDAR_2026: Record<EuroComp, { qualifying: Record<'Q1' | 'Q2' | 'Q3' | 'PO', [string, string]>; league: string[]; koPlayoff: [string, string]; r16: [string, string]; qf: [string, string]; sf: [string, string]; final: string; finalVenue: string }> = {
  UCL: {
    qualifying: { Q1: ['2026-07-08', '2026-07-15'], Q2: ['2026-07-22', '2026-07-29'], Q3: ['2026-08-05', '2026-08-11'], PO: ['2026-08-19', '2026-08-26'] },
    league: ['2026-09-09', '2026-10-14', '2026-10-21', '2026-11-04', '2026-11-25', '2026-12-09', '2027-01-20', '2027-01-27'],
    koPlayoff: ['2027-02-17', '2027-02-24'], r16: ['2027-03-10', '2027-03-17'], qf: ['2027-04-07', '2027-04-14'], sf: ['2027-04-28', '2027-05-05'],
    final: '2027-06-05', finalVenue: 'Metropolitano, Madrid',
  },
  UEL: {
    qualifying: { Q1: ['2026-07-09', '2026-07-16'], Q2: ['2026-07-23', '2026-07-30'], Q3: ['2026-08-06', '2026-08-13'], PO: ['2026-08-20', '2026-08-27'] },
    league: ['2026-09-17', '2026-10-15', '2026-10-22', '2026-11-05', '2026-11-26', '2026-12-10', '2027-01-21', '2027-01-28'],
    koPlayoff: ['2027-02-18', '2027-02-25'], r16: ['2027-03-11', '2027-03-18'], qf: ['2027-04-08', '2027-04-15'], sf: ['2027-04-29', '2027-05-06'],
    final: '2027-05-26', finalVenue: 'Waldstadion, Francfort',
  },
  UECL: {
    qualifying: { Q1: ['2026-07-09', '2026-07-16'], Q2: ['2026-07-23', '2026-07-30'], Q3: ['2026-08-06', '2026-08-13'], PO: ['2026-08-20', '2026-08-27'] },
    league: ['2026-10-15', '2026-10-22', '2026-11-05', '2026-11-26', '2026-12-10', '2026-12-17'],
    koPlayoff: ['2027-02-18', '2027-02-25'], r16: ['2027-03-11', '2027-03-18'], qf: ['2027-04-08', '2027-04-15'], sf: ['2027-04-29', '2027-05-06'],
    final: '2027-06-02', finalVenue: 'Stade de Beşiktaş, Istanbul',
  },
};

/**
 * Recettes UEFA réelles des clubs belges (hors billetterie), pour retirer la part européenne du chiffre
 * d'affaires publié lors du calage des comptes.
 * 2024-25 : officiel, UEFA Financial Report 2024/25 (13/01/2026), tableaux par club.
 * 2025-26 : estimations de presse (Sporza 29/01/2026 pour Brugge, Voetbalkrant 13/08/2026 pour Union,
 * Voetbalkrant 27/02/2026 pour Genk) ; Anderlecht et Charleroi éliminés en préliminaires, montant non publié.
 */
export const BELGIAN_UEFA_EARNINGS: Record<string, { season: string; euros: number; official: boolean }[]> = {
  'club-brugge': [{ season: '2024-25', euros: 60_868_000, official: true }, { season: '2025-26', euros: 50_411_176, official: false }],
  anderlecht: [{ season: '2024-25', euros: 11_260_000, official: true }],
  'union-sg': [{ season: '2024-25', euros: 9_503_000, official: true }, { season: '2025-26', euros: 32_700_000, official: false }],
  gent: [{ season: '2024-25', euros: 7_672_000, official: true }],
  'cercle-brugge': [{ season: '2024-25', euros: 8_365_000, official: true }],
  genk: [{ season: '2025-26', euros: 12_500_000, official: false }],
};

/** Adversaires réels hors phase de ligue (footballtransfers, pages équipes lues le 29/11/2026). */
export const QUALIFYING_OPPONENTS: EuroClub[] = [
  { name: 'PAOK Salonique', country: 'Grèce', comp: 'UEL', pot: 0, coefficient: 0, skill: 61.0 },
  { name: 'Hibernian', country: 'Écosse', comp: 'UECL', pot: 0, coefficient: 0, skill: 54.5 },
  { name: 'IFK Göteborg', country: 'Suède', comp: 'UECL', pot: 0, coefficient: 0, skill: 53.6 },
  // Pas de note publiée : niveau estimé par le jeu (voir europe.ts).
  { name: 'Hammarby IF', country: 'Suède', comp: 'UEL', pot: 0, coefficient: 0 },
  { name: 'LNZ Tcherkassy', country: 'Ukraine', comp: 'UECL', pot: 0, coefficient: 0 },
];

/**
 * Parcours d'entrée réels des clubs belges en 2026-27, avec les adversaires effectivement tirés à
 * chaque tour (Wikipedia et presse belge, 29/11/2026). Union a perdu au 3e tour de la C1 contre
 * Bodø/Glimt ; Saint-Trond a perdu le barrage de la C3 contre l'Omonia.
 */
export const BELGIAN_ENTRIES_2026: { clubId: string; comp: EuroComp; round: 'Q2' | 'Q3' | 'PO' | 'league'; opponents: Partial<Record<'Q2' | 'Q3' | 'PO', string>> }[] = [
  { clubId: 'club-brugge', comp: 'UCL', round: 'league', opponents: {} },
  { clubId: 'union-sg', comp: 'UCL', round: 'Q3', opponents: { Q3: 'Bodø/Glimt' } },
  { clubId: 'anderlecht', comp: 'UEL', round: 'Q2', opponents: { Q2: 'Hammarby IF', Q3: 'PAOK Salonique', PO: 'Kairat Almaty' } },
  { clubId: 'sint-truiden', comp: 'UEL', round: 'PO', opponents: { PO: 'Omonia Nicosie' } },
  { clubId: 'gent', comp: 'UECL', round: 'Q2', opponents: { Q2: 'LNZ Tcherkassy', Q3: 'IFK Göteborg', PO: 'Hibernian' } },
];

/**
 * Part « valeur » (marché TV et coefficient sur dix ans) : non calculable sans les données UEFA complètes.
 * Le jeu retient les montants observés pour des clubs belges : Brugge en C1 18,7 M€ (UEFA 2024-25,
 * officiel) ; Union en C1 environ 5 M€ (Sporza 12/08/2026, estimation) ; C3 1,2 à 2,0 M€ (Anderlecht,
 * Union 2024-25 officiels, Genk 2025-26 estimé) ; C4 1,6 à 2,5 M€ (Cercle et Gent 2024-25, officiels).
 */
export const VALUE_PILLAR_EUROS: Record<EuroComp, { default: number; byClub: Record<string, number> }> = {
  UCL: { default: 5_000_000, byClub: { 'club-brugge': 18_700_000 } },
  UEL: { default: 1_700_000, byClub: {} },
  UECL: { default: 2_000_000, byClub: {} },
};
