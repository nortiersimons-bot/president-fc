/**
 * Partenaires réels des clubs de D1 en 2026-27 : sponsor maillot, équipementier, nom du stade,
 * propriétaire du stade. Relevé du 29/11/2026 ; chaque donnée porte sa source.
 * Sans source trouvée, le champ est absent : le jeu affiche alors « partenaire non identifié »
 * et un montant estimé, jamais un nom inventé.
 */

export interface RealDeal {
  partner: string;
  /** Secteur d'activité du partenaire (affichage, offres de remplacement). */
  sector: string;
  source: string;
  /** Montant annuel publié par la presse (euros), s'il existe. */
  amountEuros?: number;
  amountSource?: string;
  /** Dernière saison couverte (année de début de la saison, ex. 2027 pour 2027-28), si connue. */
  untilSeason?: number;
  /** Partenaire lié à un opérateur de jeux de hasard (marque « news » d'un groupe de paris). */
  gamblingLinked?: boolean;
}

export interface RealStadium {
  /** Propriétaire du stade, si une source le dit. */
  owner?: string;
  ownerSource?: string;
  /** Stade historique : vendre son nom fait réagir les supporters. */
  historic: boolean;
}

export interface RealPartners {
  shirt?: RealDeal;
  kit?: RealDeal;
  naming?: RealDeal & { stadiumName: string };
  stadium: RealStadium;
}

const FH = 'footyheadlines.com, kits 2026-27';

/** Clés : identifiants des clubs du jeu. */
export const REAL_PARTNERS_2026: Record<string, RealPartners> = {
  'club-brugge': {
    shirt: {
      partner: 'Betsson.sport', sector: 'Jeux en ligne (marque info)', gamblingLinked: true, untilSeason: 2027,
      source: 'clubbrugge.be, contrat de 3 ans signé en juillet 2025',
      amountEuros: 4_000_000, amountSource: 'HLN cité par Sporza, 27/06/2025 (environ 4 M€ par saison)',
    },
    kit: { partner: 'Castore', sector: 'Équipementier', source: FH },
    stadium: { owner: 'Ville de Bruges', ownerSource: 'Wikipedia, Jan Breydelstadion ; VRT 23/10/2026 (terrain du nouveau stade en emphytéose)', historic: true },
  },
  'union-sg': {
    shirt: { partner: 'Orange', sector: 'Télécoms', untilSeason: 2028, source: 'corporate.orange.be, prolongé de 3 saisons le 26/05/2026' },
    kit: { partner: 'O’Neills', sector: 'Équipementier', untilSeason: 2028, source: `${FH} (contrat de 3 ans signé en avril 2026)` },
    stadium: { owner: 'Donation royale (emphytéose à la commune de Saint-Gilles, qui loue au club)', ownerSource: 'archi.ulb.be, dossier stade Joseph Marien', historic: true },
  },
  gent: {
    shirt: { partner: 'Baloise', sector: 'Assurances', source: 'Wikipedia, KAA Gent (sponsor depuis 2023, non reconfirmé pour 2026-27)' },
    kit: { partner: 'Craft', sector: 'Équipementier', source: FH },
    naming: {
      partner: 'Planet Group', sector: 'Ressources humaines', stadiumName: 'Planet Group Arena',
      source: 'Sporza, 02/04/2024 (société de l’actionnaire Sam Baro)', amountEuros: 1_000_000, amountSource: 'Sporza, 02/04/2024 (1 M€ par an)',
    },
    stadium: { owner: 'Ville de Gand (prévu, via la coopérative Arteveldestadion)', ownerSource: 'VRT, 13/01/2018', historic: false },
  },
  anderlecht: {
    shirt: { partner: 'Sunweb', sector: 'Voyages', untilSeason: 2026, source: 'rsca.be, 02/10/2024 (trois saisons)' },
    kit: { partner: 'adidas', sector: 'Équipementier', untilSeason: 2030, source: 'rsca.be et Sporza, 04/06/2026 (au moins 5 ans)' },
    naming: {
      partner: 'Loterie Nationale', sector: 'Loterie publique', stadiumName: 'Lotto Park',
      source: 'rsca.be, prolongé le 19/07/2023 (statut 2026-27 non confirmé)', amountEuros: 1_350_000, amountSource: 'DH, 13/07/2019 (1,35 M€ par an)',
    },
    stadium: { owner: 'Commune d’Anderlecht (terrain) ; bâtiments au club par emphytéose jusqu’en 2050', ownerSource: 'anderlecht.be, dossier stade', historic: true },
  },
  genk: {
    shirt: { partner: 'Beobank', sector: 'Banque', source: FH },
    kit: { partner: 'Nike', sector: 'Équipementier', source: FH },
    naming: { partner: 'Cegeka', sector: 'Informatique', stadiumName: 'Cegeka Arena', untilSeason: 2030, source: 'Sporza, 26/08/2021 (contrat de 10 ans)' },
    stadium: { historic: false },
  },
  'sint-truiden': {
    kit: { partner: 'Olympic', sector: 'Équipementier', source: FH },
    stadium: { owner: 'Roland Duchâtelet (propriétaire privé)', ownerSource: 'VRT, 03/08/2026', historic: true },
  },
  standard: {
    shirt: { partner: 'Circus Daily', sector: 'Jeux en ligne (marque info)', gamblingLinked: true, untilSeason: 2026, source: 'VRT, 12/08/2026 ; contrat Circus prolongé de 3 saisons le 16/07/2024' },
    kit: { partner: 'Macron', sector: 'Équipementier', source: 'about.macron.com, maillot 2026-27' },
    stadium: { historic: true },
  },
  charleroi: {
    shirt: { partner: 'Napoleon Score', sector: 'Jeux en ligne (marque info)', gamblingLinked: true, source: FH },
    kit: { partner: 'Eldera', sector: 'Équipementier', untilSeason: 2030, source: `${FH} (contrat de 5 ans annoncé en avril 2026)` },
    stadium: { historic: true },
  },
  westerlo: {
    kit: { partner: 'Robey Sportswear', sector: 'Équipementier', source: FH },
    stadium: { historic: true },
  },
  'oh-leuven': {
    kit: { partner: 'Jako', sector: 'Équipementier', source: FH },
    stadium: { historic: false },
  },
  antwerp: {
    shirt: { partner: 'Circus Daily', sector: 'Jeux en ligne (marque info)', gamblingLinked: true, source: `${FH} ; VRT, 12/08/2026` },
    kit: { partner: 'Stanno', sector: 'Équipementier', source: FH },
    stadium: { owner: 'Famille Mintjens (terrain) ; droit de superficie du club jusqu’en 2052', ownerSource: 'Sporza, 07/06/2023', historic: true },
  },
  'cercle-brugge': {
    kit: { partner: 'Puma', sector: 'Équipementier', source: FH },
    stadium: { owner: 'Ville de Bruges', ownerSource: 'Wikipedia, Jan Breydelstadion', historic: true },
  },
  mechelen: {
    kit: { partner: 'Erreà', sector: 'Équipementier', source: FH },
    naming: { partner: 'AFAS Software', sector: 'Informatique', stadiumName: 'AFAS-stadion Achter de Kazerne', source: 'Wikipedia, saison 2026-27 de la Pro League (montant non publié)' },
    stadium: { historic: true },
  },
  'zulte-waregem': {
    kit: { partner: 'Patrick', sector: 'Équipementier', source: FH },
    stadium: { historic: false },
  },
  lommel: {
    shirt: { partner: 'Etihad Airways', sector: 'Transport aérien', source: FH },
    kit: { partner: 'Puma', sector: 'Équipementier', source: FH },
    stadium: { historic: false },
  },
  'la-louviere': {
    naming: {
      partner: 'Easi', sector: 'Informatique', stadiumName: 'Easi Arena', untilSeason: 2029,
      source: 'easi.net, juin 2025 (au moins 5 ans)', amountEuros: 475_000, amountSource: 'Sporza, 18/06/2025 (475 000 € par saison)',
    },
    stadium: { owner: 'Financé par le président Salvatore Curaba (16,5 M€)', ownerSource: 'Sporza, 18/06/2025', historic: false },
  },
  kortrijk: {
    shirt: { partner: 'PepperMill Friends', sector: 'Restauration', source: 'Voetbalkrant, 15/06/2026 (contrat de plusieurs saisons)' },
    kit: { partner: 'Erreà', sector: 'Équipementier', source: FH },
    stadium: { historic: true },
  },
  beveren: {
    shirt: { partner: 'Peppermill & Friends', sector: 'Restauration', untilSeason: 2027, source: 'Voetbalkrant, 13/07/2026 (2 saisons)' },
    stadium: { historic: true },
  },
};

/**
 * Interdiction belge de la publicité pour les jeux de hasard (AR du 27/02/2023, art. 61 de la loi du 07/05/1999) :
 * depuis le 01/01/2025, plus de logo de paris sur le devant du maillot ni dans les stades ; jusqu'au 31/12/2027,
 * un petit logo reste permis ailleurs sur la tenue ; dès le 01/01/2028, l'interdiction vise aussi les clubs
 * professionnels. Sources : police.be, SBC News 10/03/2023, VRT 15/01/2025 et 12/08/2026.
 * Les marques « info » des groupes de paris (Circus Daily…) contournent la règle ; le jeu considère, faute
 * de jurisprudence définitive, que ces contrats s'arrêtent avec la fin de la période de transition.
 */
export const GAMBLING_BAN_PRO_CLUBS = '2028-01-01';
export const GAMBLING_BAN_SOURCE = 'AR du 27/02/2023 sur la publicité pour les jeux de hasard (police.be ; VRT, 12/08/2026)';
