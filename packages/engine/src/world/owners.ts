/**
 * Actionnaires réels des clubs, relevés le 29/11/2026. Chaque fiche cite ses sources, datées :
 * - comptes annuels déposés à la Centrale des bilans de la BNB (société mère et administrateurs) ;
 * - presse : Sporza, VRT, L'Avenir, DH, La Libre, Voetbalkrant, Sportcal.
 * Un club dont l'actionnariat n'est pas publié n'a pas de fiche : le jeu n'invente pas d'actionnaire.
 */

export type OwnerKind = 'personne' | 'société' | 'fonds' | 'groupe multiclubs' | 'association' | 'consortium';

export interface Owner {
  /** Actionnaire de référence, tel que le nomment les sources. */
  name: string;
  kind: OwnerKind;
  country: string;
  /** Depuis quand (date ou année, selon la source). */
  since?: string;
  /** Part détenue, si elle est publiée (en %). */
  share?: number;
  /** Autres actionnaires ou précisions publiées. */
  details?: string;
  /** Apports en capital publiés : montant en euros, date, source. */
  injections?: { euros: number; date: string; source: string }[];
  sources: string[];
}

const BNB = (club: string, n: string, date: string) => `Comptes annuels de ${club} (n° ${n}) déposés à la BNB, ${date}`;
const SPORZA_2023 = 'Sporza, « In deze handen is ons voetbal », 07/07/2023';
const LALIBRE_2024 = 'La Libre, « Liège, 19e club de Pro League sous pavillon étranger », 11/01/2024';

export const OWNERS: Record<string, Owner> = {
  'club-brugge': {
    name: 'Bart Verhaeghe (via Grizzly Sports)', kind: 'personne', country: 'Belgique', since: '2011',
    details: 'Société mère : Grizzly Sports (n° 0639.868.121). Un actionnaire minoritaire américain est entré au capital.',
    sources: [BNB('Club Brugge', '0460.444.251', 'exercice clos le 30/06/2026'), SPORZA_2023, LALIBRE_2024],
  },
  'union-sg': {
    name: 'Alex Muzio et Tony Bloom', kind: 'personne', country: 'Royaume-Uni', since: '2018',
    details: 'Alex Muzio, président, est l’actionnaire majoritaire ; il a racheté le club avec Tony Bloom. Muzio Consulting Limited siège au conseil d’administration.',
    sources: [LALIBRE_2024, SPORZA_2023, BNB('Union Saint-Gilloise', '0417.144.936', 'exercice clos le 30/06/2026')],
  },
  anderlecht: {
    name: 'Marc Coucke', kind: 'personne', country: 'Belgique', since: '20/12/2017', share: 74,
    details: 'Rachat de 74 % des actions à Roger Vanden Stock pour 59,2 M€. Wouter Vandenhaute a vendu toutes ses actions à Geert Duyck en novembre 2025.',
    sources: ['VRT NWS, procès sur la vente d’Anderlecht, 12/02/2026', 'L’Avenir (Belga), 09/11/2025'],
  },
  gent: {
    name: 'Sam Baro (via Krospoint)', kind: 'personne', country: 'Belgique', since: '2023',
    details: 'En novembre 2026, vdk bank cède gratuitement ses dernières actions à Krospoint, contre 400 000 € investis dans la KAA Gent Foundation.',
    sources: ['Sporza, 27/11/2026', SPORZA_2023],
  },
  genk: {
    name: 'Association sans but lucratif', kind: 'association', country: 'Belgique',
    details: 'Le club est une ASBL : pas d’actionnaire, un conseil d’administration élu.',
    sources: [SPORZA_2023, BNB('KRC Genk', '0434.825.462', 'exercice clos le 30/06/2025')],
  },
  'sint-truiden': {
    name: 'DMM.com (Keishi Kameyama)', kind: 'société', country: 'Japon', since: '2017',
    details: 'Société mère : DG Holdings Co. Ltd. (Tokyo).',
    sources: [BNB('Sint-Truiden', '0845.049.251', 'exercice clos le 30/06/2025'), SPORZA_2023],
  },
  charleroi: {
    name: 'Fabien Debecq', kind: 'personne', country: 'Belgique', since: '2012',
    details: 'Un actionnaire minoritaire américain est entré au capital.',
    sources: [SPORZA_2023, LALIBRE_2024],
  },
  standard: {
    name: 'SDL Holding (Giacomo Angelini)', kind: 'société', country: 'Belgique', since: '06/06/2025',
    details: 'A-CAP, premier créancier de 777 Partners, a cédé ses actions à SDL Holding, la société de Giacomo Angelini, pour un prix non publié. La première échéance du rachat tombe le 01/07/2026.',
    injections: [{ euros: 28_700_000, date: '06/06/2025', source: 'L’Avenir, 06/06/2025 ; Sportcal, 09/06/2025' }],
    sources: ['L’Avenir, 06/06/2025', 'Sportcal, 09/06/2025', BNB('Standard de Liège', '0433.255.448', 'exercice clos le 30/06/2026')],
  },
  westerlo: {
    name: 'Oktay Ercan', kind: 'personne', country: 'Turquie',
    details: 'Président du conseil d’administration depuis le 14/01/2022.',
    sources: [BNB('KVC Westerlo', '0436.473.670', 'exercice clos le 30/06/2025'), SPORZA_2023],
  },
  'oh-leuven': {
    name: 'Aiyawatt Srivaddhanaprabha (King Power)', kind: 'personne', country: 'Thaïlande', since: '2017',
    sources: [SPORZA_2023],
  },
  antwerp: {
    name: 'Consortium de Wouter Vandenhaute et Toby Alderweireld', kind: 'consortium', country: 'Belgique', since: '17/07/2026',
    details: 'Rachat de toutes les actions de Paul Gheysens. Le consortium réunit des entrepreneurs anversois ; Jacques Vandermeiren préside le conseil.',
    sources: ['Sporza, 17/07/2026', 'Sporza, 24/07/2026'],
  },
  'cercle-brugge': {
    name: 'AS Monaco FC (Dmitri Rybolovlev)', kind: 'groupe multiclubs', country: 'Monaco', since: '2017',
    details: 'Société mère consolidante : SAM AS Monaco FC.',
    sources: [BNB('Cercle Brugge', '0554.798.824', 'exercice clos le 30/06/2026'), SPORZA_2023],
  },
  mechelen: {
    name: 'Philippe van Esch et Eddy De Reys', kind: 'personne', country: 'Pays-Bas', since: 'janvier 2023',
    details: 'Van Esch devient l’actionnaire principal (peut-être plus de 49 %), De Reys dépasse 25 %.',
    injections: [{ euros: 4_000_000, date: 'janvier 2023', source: 'Sporza, 12/01/2023' }],
    sources: ['Sporza, 12/01/2023'],
  },
  lommel: {
    name: 'City Football Group', kind: 'groupe multiclubs', country: 'Royaume-Uni',
    details: 'Société mère consolidante : City Football Group Limited (Manchester). Importante augmentation de capital en 2025, montant non publié.',
    sources: [BNB('Lommel SK', '0677.706.633', 'exercice clos le 30/06/2025'), 'Voetbalkrant, 13/02/2026', 'VRT NWS, 22/07/2022'],
  },
  'la-louviere': {
    name: 'Salvatore Curaba', kind: 'personne', country: 'Belgique', share: 70,
    details: 'Environ 300 petits actionnaires détiennent le reste. Curaba souhaite descendre sous 50 %.',
    injections: [{ euros: 4_500_000, date: 'avant août 2025', source: 'L’Avenir, 09/08/2025 (augmentation de capital pour le stade : 1,5 M€ des actionnaires, 4,5 M€ de Curaba)' }],
    sources: ['L’Avenir, 09/08/2025'],
  },
  kortrijk: {
    name: 'Vincent Tan (Berjaya)', kind: 'personne', country: 'Malaisie', since: '2015',
    details: 'Sociétés mères : Berjaya Retail SDN BHD et HQZ Credit SDN BHD (Kuala Lumpur).',
    sources: [BNB('KV Kortrijk', '0475.349.587', 'exercice clos le 30/06/2025'), SPORZA_2023],
  },
  beveren: {
    name: 'Global Football Holdings', kind: 'fonds', country: 'États-Unis', since: '2022',
    details: 'Actionnaire principal, également présent à Crystal Palace et Augsbourg. Les discussions de vente ont été arrêtées le 14/07/2026.',
    sources: [BNB('SK Beveren', '0534.979.348', 'exercice clos le 30/06/2026'), 'Sporza, 14/07/2026'],
  },
  beerschot: {
    name: 'Kinpoudou Holdings', kind: 'société', country: 'Japon', since: '24/09/2025', share: 100,
    sources: ['Sporza, 24/09/2025'],
  },
  eupen: {
    name: 'Qatar Sports Investments', kind: 'fonds', country: 'Qatar', since: '09/12/2025',
    details: 'Propriétaire du PSG ; succède à l’Aspire Zone Foundation.',
    sources: ['Sporza, 09/12/2025'],
  },
  lokeren: {
    name: 'Association sans but lucratif', kind: 'association', country: 'Belgique',
    details: 'Le club est géré par une ASBL et cherchait un investisseur privé en janvier 2024. Le stade appartient à la ville.',
    sources: ['VRT NWS, 27/01/2024'],
  },
  virton: {
    name: 'N’Golo Kanté', kind: 'personne', country: 'France', since: '01/07/2023',
    sources: ['DH, 29/06/2023', 'L’Avenir, 15/04/2025'],
  },
  'rfc-liege': {
    name: 'DPVC Sport (David Kirsch, Pasco Alfaro, Victor Alvarez)', kind: 'société', country: 'États-Unis', since: '11/01/2024', share: 85,
    details: 'Les 15 % restants appartiennent à cinq actionnaires liégeois. Le capital passe de 1,5 à 4,5 M€ au rachat.',
    injections: [{ euros: 3_000_000, date: '11/01/2024', source: 'DH, 11/01/2024 (capital porté de 1,5 à 4,5 M€)' }],
    sources: ['DH, 11/01/2024'],
  },
};

/** Actionnaire d'un club ; une équipe U23 dépend de celui du club parent. */
export function ownerOf(clubId: string, reserveOf?: string): Owner | null {
  return OWNERS[clubId] ?? (reserveOf ? OWNERS[reserveOf] ?? null : null);
}
