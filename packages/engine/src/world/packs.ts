/**
 * Packs de ligue (phase 3C, ADR 0008) : un vrai championnat jouable par confédération.
 *
 * Données réelles relevées le 30/11/2026 (sources par pack ci-dessous) : clubs, villes, stades,
 * capacités, nombre de clubs, de journées et de relégués, dates de saison.
 * Force des clubs : un indicateur réel par ligue (points, valeur des effectifs), ramené entre le plus
 * faible et le plus fort club de la ligue. Les bornes de niveau, de réputation et l'échelle économique
 * de chaque ligue sont des ESTIMATIONS du jeu (ordre des championnats), signalées comme telles.
 * Un indicateur manquant pour un club est une estimation, marquée dans `estimated`.
 */
import type { RealClub } from './belgium.ts';
import type { DivisionSpec, WorldSpec } from './generate.ts';
import type { IsoDate, World } from './types.ts';
import { modelledRevenueEuros } from '../finance/calibrate.ts';
import { playerWageEuros } from '../finance/economy.ts';
import { playerAbility } from './positions.ts';
import { addDays, ageAt } from './dates.ts';

export type PackCountry = 'FRA' | 'ARG' | 'MEX' | 'MAR' | 'JPN' | 'NZL';

interface Row {
  id: string;
  name: string;
  short?: string;
  city: string;
  stadium: string;
  capacity: number;
  colors: [string, string];
  /** Indicateur réel de force (voir le pack). */
  ind: number;
  /** Indicateur ou capacité estimés faute de source. */
  est?: ('skill' | 'capacity')[];
}

export interface LeaguePack {
  country: PackCountry;
  league: string;
  /** Division inférieure (réservoir non simulé). */
  lower?: string;
  /** Décalage du calendrier interne (jours) : saison sur l'année civile → 182 (26 semaines). */
  calendarShift: number;
  /**
   * Première journée, en date réelle, pour la saison `year` du jeu (année de début). La date de la
   * saison 2026-27 (ou 2027 sur l'année civile) est réelle quand elle est publiée ; sinon, et pour les
   * saisons suivantes, elle est projetée sur le même jour de l'année (estimation).
   */
  firstMatch: (year: number) => IsoDate;
  /** Aller simple (une seule rencontre entre deux clubs). */
  singleRoundRobin?: boolean;
  relegated: number;
  /** Bornes de niveau (échelle 1-20) et de réputation du plus faible au plus fort : estimations. */
  level: [number, number];
  reputation: [number, number];
  /** Produits moyens par club, en euros, pour l'échelle économique du pack. */
  revenuePerClub: { euros: number; estimate: boolean; source: string };
  /** Prix des places par rapport à la Belgique (estimation). */
  ticketScale: number;
  /** Sens de l'indicateur, pour l'expliquer. */
  indicator: string;
  sources: string[];
  /** Simplifications de format assumées en 3C (reportées en 3D). */
  simplified: string[];
  clubs: Row[];
  reservoir: Row[];
}

const r = (id: string, name: string, city: string, stadium: string, capacity: number, colors: [string, string], ind: number, est?: Row['est'], short?: string): Row =>
  ({ id, name, city, stadium, capacity, colors, ind, ...(est ? { est } : {}), ...(short ? { short } : {}) });

export const PACKS: Record<PackCountry, LeaguePack> = {
  FRA: {
    country: 'FRA', league: 'Ligue 1', lower: 'Ligue 2', calendarShift: 0, firstMatch: (y) => `${y}-08-21`, relegated: 2,
    level: [12, 17.5], reputation: [62, 99],
    revenuePerClub: { euros: 167_000_000, estimate: false, source: 'Produits de la Ligue 1 2024-25 : 3 008 M€ pour 18 clubs (DNCG, via Calcio e Finanza, 09/04/2026)' },
    ticketScale: 1.15, indicator: 'points après 10 journées de 2026-27',
    sources: ['https://en.wikipedia.org/wiki/2026%E2%80%9327_Ligue_1 (clubs, stades, capacités, classement au 08/11/2026)', 'https://www.calcioefinanza.it/2026/04/09/ligue-1-bilancio-2025-fatturato-costi/'],
    simplified: ['La Ligue 2 n’est pas simulée : son classement suit la réputation des clubs', 'Pas de Coupe de France ni de coupes d’Europe'],
    clubs: [
      r('psg', 'Paris Saint-Germain', 'Paris', 'Parc des Princes', 47_926, ['#004170', '#DA291C'], 23, undefined, 'PSG'),
      r('lille', 'LOSC Lille', 'Villeneuve-d’Ascq', 'Stade Pierre-Mauroy', 50_186, ['#E01E13', '#1F2C5C'], 21, undefined, 'Lille'),
      r('paris-fc', 'Paris FC', 'Paris', 'Stade Jean-Bouin', 20_000, ['#1F2C5C', '#FFFFFF'], 20),
      r('marseille', 'Olympique de Marseille', 'Marseille', 'Stade Vélodrome', 67_394, ['#2FAEE0', '#FFFFFF'], 18, undefined, 'Marseille'),
      r('lyon', 'Olympique lyonnais', 'Décines-Charpieu', 'Groupama Stadium', 59_186, ['#FFFFFF', '#1D3F8C'], 17, undefined, 'Lyon'),
      r('nice', 'OGC Nice', 'Nice', 'Allianz Riviera', 36_178, ['#C8102E', '#111111'], 17, undefined, 'Nice'),
      r('monaco', 'AS Monaco', 'Monaco', 'Stade Louis-II', 16_360, ['#E2001A', '#FFFFFF'], 16, undefined, 'Monaco'),
      r('rennes', 'Stade rennais', 'Rennes', 'Roazhon Park', 29_778, ['#E30613', '#111111'], 16, undefined, 'Rennes'),
      r('brest', 'Stade brestois', 'Brest', 'Stade Francis-Le Blé', 15_220, ['#E30613', '#FFFFFF'], 15, undefined, 'Brest'),
      r('lorient', 'FC Lorient', 'Lorient', 'Stade du Moustoir', 18_110, ['#F58220', '#111111'], 15, undefined, 'Lorient'),
      r('lens', 'RC Lens', 'Lens', 'Stade Bollaert-Delelis', 38_223, ['#FFD100', '#E30613'], 13, undefined, 'Lens'),
      r('toulouse', 'Toulouse FC', 'Toulouse', 'Stadium de Toulouse', 33_150, ['#5B2C83', '#FFFFFF'], 13, undefined, 'Toulouse'),
      r('strasbourg', 'RC Strasbourg', 'Strasbourg', 'Stade de la Meinau', 32_000, ['#0055A4', '#FFFFFF'], 10, undefined, 'Strasbourg'),
      r('auxerre', 'AJ Auxerre', 'Auxerre', 'Stade de l’Abbé-Deschamps', 17_897, ['#FFFFFF', '#0055A4'], 10, undefined, 'Auxerre'),
      r('le-mans', 'Le Mans FC', 'Le Mans', 'Stade Marie-Marvingt', 25_064, ['#E30613', '#FFD100'], 8, undefined, 'Le Mans'),
      r('angers', 'Angers SCO', 'Angers', 'Stade Raymond-Kopa', 19_800, ['#111111', '#FFFFFF'], 8, undefined, 'Angers'),
      r('troyes', 'ES Troyes AC', 'Troyes', 'Stade de l’Aube', 21_877, ['#0055A4', '#FFFFFF'], 8, undefined, 'Troyes'),
      r('le-havre', 'Le Havre AC', 'Le Havre', 'Stade Océane', 25_181, ['#7FB2E5', '#1D3F8C'], 2, undefined, 'Le Havre'),
    ],
    // Relégués de Ligue 1 en 2025 (Montpellier, Saint-Étienne, Reims) et 2026 (Metz, Nantes).
    reservoir: [
      r('nantes', 'FC Nantes', 'Nantes', 'Stade de la Beaujoire', 35_322, ['#FFD100', '#00843D'], 0, ['capacity'], 'Nantes'),
      r('metz', 'FC Metz', 'Metz', 'Stade Saint-Symphorien', 28_786, ['#7A1F2B', '#FFFFFF'], 0, ['capacity'], 'Metz'),
      r('saint-etienne', 'AS Saint-Étienne', 'Saint-Étienne', 'Stade Geoffroy-Guichard', 41_965, ['#00843D', '#FFFFFF'], 0, ['capacity'], 'Saint-Étienne'),
      r('montpellier', 'Montpellier HSC', 'Montpellier', 'Stade de la Mosson', 32_900, ['#1D3F8C', '#F58220'], 0, ['capacity'], 'Montpellier'),
      r('reims', 'Stade de Reims', 'Reims', 'Stade Auguste-Delaune', 21_684, ['#E30613', '#FFFFFF'], 0, ['capacity'], 'Reims'),
    ],
  },

  ARG: {
    country: 'ARG', league: 'Liga Profesional', lower: 'Primera Nacional', calendarShift: 182, firstMatch: (y) => `${y + 1}-01-22`, singleRoundRobin: true, relegated: 2,
    level: [10.5, 14.6], reputation: [48, 93],
    revenuePerClub: { euros: 20_000_000, estimate: true, source: 'Estimation du jeu (pas de comptes consolidés publiés) d’après la valeur des effectifs' },
    ticketScale: 0.45, indicator: 'valeur des effectifs (Transfermarkt, janvier 2026, M USD)',
    sources: ['https://en.wikipedia.org/wiki/2026_AFA_Liga_Profesional_de_F%C3%BAtbol', 'https://www.cronista.com/negocios/el-precio-del-poder-asi-quedaron-valuados-los-planteles-argentinos-en-este-mercado-de-pases', 'https://en.wikipedia.org/wiki/2026_Primera_Nacional'],
    simplified: ['La Primera Nacional n’est pas simulée : ses promus suivent la réputation des clubs', 'Les moyennes sur trois saisons commencent avec la première saison jouée', 'Pas de Copa Argentina ni de Copa Libertadores'],
    clubs: [
      r('river', 'River Plate', 'Buenos Aires', 'Estadio Monumental', 83_196, ['#FFFFFF', '#E30613'], 111.9),
      r('racing', 'Racing Club', 'Avellaneda', 'El Cilindro', 55_880, ['#7FB2E5', '#FFFFFF'], 110.8),
      r('boca', 'Boca Juniors', 'Buenos Aires', 'La Bombonera', 54_000, ['#003DA5', '#FFD100'], 108.9),
      r('rosario-central', 'Rosario Central', 'Rosario', 'Gigante de Arroyito', 41_654, ['#003DA5', '#FFD100'], 56.2),
      r('estudiantes-lp', 'Estudiantes de La Plata', 'La Plata', 'Estadio Jorge Luis Hirschi', 30_000, ['#E30613', '#FFFFFF'], 55.3, undefined, 'Estudiantes'),
      r('velez', 'Vélez Sarsfield', 'Buenos Aires', 'Estadio José Amalfitani', 49_540, ['#FFFFFF', '#003DA5'], 53.8, undefined, 'Vélez'),
      r('independiente', 'Independiente', 'Avellaneda', 'Libertadores de América', 52_853, ['#E30613', '#FFFFFF'], 53.5),
      r('lanus', 'Lanús', 'Lanús', 'Estadio Ciudad de Lanús', 47_090, ['#7A1F2B', '#FFFFFF'], 53),
      r('argentinos', 'Argentinos Juniors', 'Buenos Aires', 'Estadio Diego Armando Maradona', 25_000, ['#E30613', '#FFFFFF'], 53, undefined, 'Argentinos'),
      r('talleres', 'Talleres de Córdoba', 'Córdoba', 'Estadio Mario Alberto Kempes', 57_000, ['#1D3F8C', '#FFFFFF'], 48.3, undefined, 'Talleres'),
      r('san-lorenzo', 'San Lorenzo', 'Buenos Aires', 'Estadio Pedro Bidegain', 39_494, ['#1D3F8C', '#E30613'], 45.5),
      r('belgrano', 'Belgrano', 'Córdoba', 'Estadio Julio César Villagra', 30_000, ['#7FB2E5', '#FFFFFF'], 40.2),
      r('platense', 'Platense', 'Florida Este', 'Estadio Ciudad de Vicente López', 22_530, ['#6B3E26', '#FFFFFF'], 27.9),
      r('huracan', 'Huracán', 'Buenos Aires', 'Estadio Tomás Adolfo Ducó', 48_314, ['#FFFFFF', '#E30613'], 27.6),
      r('newells', 'Newell’s Old Boys', 'Rosario', 'Estadio Marcelo Bielsa', 38_095, ['#E30613', '#111111'], 24.7, undefined, 'Newell’s'),
      r('defensa', 'Defensa y Justicia', 'Florencio Varela', 'Estadio Norberto Tomaghello', 12_000, ['#FFD100', '#00843D'], 20, ['skill']),
      r('tigre', 'Tigre', 'Victoria', 'Estadio José Dellagiovanna', 26_282, ['#1D3F8C', '#E30613'], 20, ['skill']),
      r('union', 'Unión', 'Santa Fe', 'Estadio 15 de Abril', 22_852, ['#E30613', '#FFFFFF'], 20, ['skill']),
      r('gimnasia-lp', 'Gimnasia y Esgrima La Plata', 'La Plata', 'Estadio Juan Carmelo Zerillo', 26_544, ['#FFFFFF', '#1D3F8C'], 20, ['skill'], 'Gimnasia LP'),
      r('banfield', 'Banfield', 'Banfield', 'Estadio Florencio Sola', 21_820, ['#00843D', '#FFFFFF'], 18, ['skill']),
      r('instituto', 'Instituto', 'Córdoba', 'Estadio Juan Domingo Perón', 26_535, ['#E30613', '#FFFFFF'], 18, ['skill']),
      r('atletico-tucuman', 'Atlético Tucumán', 'Tucumán', 'Estadio Monumental José Fierro', 32_700, ['#7FB2E5', '#FFFFFF'], 18, ['skill']),
      r('independiente-rivadavia', 'Independiente Rivadavia', 'Mendoza', 'Estadio Bautista Gargantini', 24_000, ['#1D3F8C', '#FFFFFF'], 18, ['skill'], 'Ind. Rivadavia'),
      r('barracas', 'Barracas Central', 'Buenos Aires', 'Estadio Claudio Tapia', 4_400, ['#E30613', '#FFFFFF'], 16, ['skill']),
      r('central-cordoba', 'Central Córdoba', 'Santiago del Estero', 'Estadio Único Madre de Ciudades', 34_000, ['#111111', '#FFFFFF'], 16, ['skill']),
      r('sarmiento', 'Sarmiento', 'Junín', 'Estadio Eva Perón', 19_000, ['#00843D', '#FFFFFF'], 15, ['skill']),
      r('aldosivi', 'Aldosivi', 'Mar del Plata', 'Estadio José María Minella', 35_180, ['#FFD100', '#00843D'], 15, ['skill']),
      r('riestra', 'Deportivo Riestra', 'Buenos Aires', 'Estadio Guillermo Laza', 3_000, ['#111111', '#FFFFFF'], 14, ['skill']),
      r('gimnasia-m', 'Gimnasia y Esgrima de Mendoza', 'Mendoza', 'Estadio Víctor Legrotaglie', 11_000, ['#111111', '#FFFFFF'], 14, ['skill'], 'Gimnasia M'),
      r('estudiantes-rc', 'Estudiantes de Río Cuarto', 'Río Cuarto', 'Estadio Antonio Candini', 12_000, ['#7FB2E5', '#FFFFFF'], 14, ['skill'], 'Estudiantes RC'),
    ],
    // Primera Nacional 2026 : premiers des deux zones au 25/10/2026.
    reservoir: [
      r('ferro', 'Ferro Carril Oeste', 'Buenos Aires', 'Estadio Ricardo Etcheverri', 24_442, ['#00843D', '#FFFFFF'], 0),
      r('godoy-cruz', 'Godoy Cruz', 'Godoy Cruz', 'Estadio Feliciano Gambarte', 21_000, ['#1D3F8C', '#FFFFFF'], 0),
      r('tristan-suarez', 'Tristán Suárez', 'Tristán Suárez', 'Estadio 20 de Octubre', 15_000, ['#7FB2E5', '#FFFFFF'], 0),
      r('atlanta', 'Atlanta', 'Buenos Aires', 'Estadio Don León Kolbowski', 14_000, ['#FFD100', '#1D3F8C'], 0),
      r('temperley', 'Temperley', 'Temperley', 'Estadio Alfredo Beranger', 13_000, ['#7FB2E5', '#FFFFFF'], 0),
      r('colon', 'Colón', 'Santa Fe', 'Estadio Brigadier López', 40_000, ['#111111', '#E30613'], 0),
      r('moron', 'Deportivo Morón', 'Morón', 'Estadio Nuevo Francisco Urbano', 32_000, ['#E30613', '#FFFFFF'], 0),
      r('gimnasia-j', 'Gimnasia y Esgrima de Jujuy', 'San Salvador de Jujuy', 'Estadio 23 de Agosto', 23_200, ['#1D3F8C', '#FFFFFF'], 0, undefined, 'Gimnasia J'),
      r('san-martin-t', 'San Martín de Tucumán', 'Tucumán', 'La Ciudadela', 30_250, ['#E30613', '#FFFFFF'], 0, undefined, 'San Martín T'),
      r('quilmes', 'Quilmes', 'Quilmes', 'Estadio Centenario', 35_200, ['#FFFFFF', '#1D3F8C'], 0),
    ],
  },

  MEX: {
    country: 'MEX', league: 'Liga MX', calendarShift: 0, firstMatch: (y) => `${y}-07-16`, relegated: 0,
    level: [10.6, 14.4], reputation: [52, 92],
    revenuePerClub: { euros: 40_000_000, estimate: true, source: 'Estimation du jeu (comptes non publiés) d’après la valeur des effectifs' },
    ticketScale: 0.6, indicator: 'valeur des effectifs (Transfermarkt, janvier 2026, M USD)',
    sources: ['https://www.si.com/soccer/liga-mx-teams-map-stadiums-locations-every-club-mexico', 'https://www.excelsior.com.mx/deportes/liga-mx-incrementa-valor-2026-ranking-equipos-mas-caros', 'https://vanguardia.com.mx/deportes/el-equipo-del-pueblo-esta-de-vuelta-atlante-oficializa-su-regreso-a-la-liga-mx-por-mazatlan-KC20223867', 'https://www.excelsior.com.mx/deportes/guia-completa-transformacion-estadio-azteca'],
    simplified: ['Pas de relégation (suspendue depuis 2020)', 'Pas de Leagues Cup ni de compétitions de la Concacaf'],
    clubs: [
      r('america', 'Club América', 'Mexico', 'Estadio Banorte', 87_000, ['#FFD100', '#1D3F8C'], 116.6, undefined, 'América'),
      r('toluca', 'Deportivo Toluca', 'Toluca', 'Estadio Nemesio Díez', 31_000, ['#E30613', '#FFFFFF'], 94.6, undefined, 'Toluca'),
      r('cruz-azul', 'Cruz Azul', 'Mexico', 'Estadio Banorte', 87_000, ['#003DA5', '#FFFFFF'], 86.2),
      r('guadalajara', 'Guadalajara', 'Zapopan', 'Estadio Akron', 49_580, ['#E30613', '#FFFFFF'], 80.2, undefined, 'Chivas'),
      r('tigres', 'Tigres UANL', 'San Nicolás de los Garza', 'Estadio Universitario', 41_886, ['#FFD100', '#1D3F8C'], 73.9, undefined, 'Tigres'),
      r('monterrey', 'CF Monterrey', 'Guadalupe', 'Estadio BBVA', 53_500, ['#1D3F8C', '#FFFFFF'], 69.4, undefined, 'Monterrey'),
      r('pachuca', 'CF Pachuca', 'Pachuca', 'Estadio Hidalgo', 30_000, ['#1D3F8C', '#FFFFFF'], 58.8, undefined, 'Pachuca'),
      r('pumas', 'Pumas UNAM', 'Mexico', 'Estadio Olímpico Universitario', 62_700, ['#1D3F8C', '#C9A227'], 48.4, undefined, 'Pumas'),
      r('tijuana', 'Club Tijuana', 'Tijuana', 'Estadio Caliente', 29_333, ['#E30613', '#111111'], 46.8, undefined, 'Tijuana'),
      r('necaxa', 'Club Necaxa', 'Aguascalientes', 'Estadio Victoria', 23_851, ['#E30613', '#FFFFFF'], 44.4, undefined, 'Necaxa'),
      r('san-luis', 'Atlético San Luis', 'San Luis Potosí', 'Estadio Alfonso Lastras', 25_709, ['#E30613', '#1D3F8C'], 43.9, undefined, 'San Luis'),
      r('leon', 'Club León', 'León', 'Estadio León', 33_943, ['#00843D', '#FFFFFF'], 42.8, undefined, 'León'),
      r('juarez', 'FC Juárez', 'Ciudad Juárez', 'Estadio Olímpico Benito Juárez', 22_300, ['#00843D', '#E30613'], 38.2, undefined, 'Juárez'),
      r('santos', 'Santos Laguna', 'Torreón', 'Estadio Corona', 29_237, ['#00843D', '#FFFFFF'], 36.1, undefined, 'Santos'),
      r('queretaro', 'Querétaro FC', 'Querétaro', 'Estadio Corregidora', 34_107, ['#1D3F8C', '#111111'], 27, undefined, 'Querétaro'),
      r('atlas', 'Atlas FC', 'Guadalajara', 'Estadio Jalisco', 56_713, ['#E30613', '#111111'], 26.5, undefined, 'Atlas'),
      r('puebla', 'Club Puebla', 'Puebla', 'Estadio Cuauhtémoc', 48_000, ['#FFFFFF', '#1D3F8C'], 23.9, undefined, 'Puebla'),
      // Atlante a repris la place de Mazatlán (valeur d'effectif de Mazatlán en janvier 2026, faute de mieux).
      r('atlante', 'Atlante FC', 'Mexico', 'Estadio Banorte', 87_000, ['#1D3F8C', '#E30613'], 20.7, ['skill'], 'Atlante'),
    ],
    reservoir: [],
  },

  MAR: {
    country: 'MAR', league: 'Botola Pro', lower: 'Botola Pro 2', calendarShift: 0, firstMatch: (y) => `${y}-09-24`, relegated: 2,
    level: [9, 12.6], reputation: [34, 78],
    revenuePerClub: { euros: 5_540_000, estimate: false, source: 'Budget global des clubs de Botola Pro : 965 MDH pour 16 clubs (LNFP, via Hespress, 18/07/2026), converti à 10,892 MAD pour 1 €' },
    ticketScale: 0.25, indicator: 'points en 2025-26',
    sources: ['https://en.wikipedia.org/wiki/2026%E2%80%9327_Botola_Pro', 'https://footclubsmaroc.com/stades-et-villes/', 'https://en.wikipedia.org/wiki/2025%E2%80%9326_Botola_Pro', 'https://fr.hespress.com/481876-botola-le-budget-global-des-clubs-a-atteint-965-mdh.html'],
    simplified: ['La Botola 2 n’est pas simulée : son classement suit la réputation des clubs', 'Pas de Coupe du Trône ni de compétitions de la CAF'],
    clubs: [
      r('mas-fes', 'Maghreb de Fès', 'Fès', 'Complexe sportif de Fès', 45_000, ['#FFD100', '#111111'], 59, undefined, 'MAS Fès'),
      r('berkane', 'RS Berkane', 'Berkane', 'Stade municipal de Berkane', 15_000, ['#F58220', '#111111'], 57, undefined, 'Berkane'),
      r('raja', 'Raja Club Athletic', 'Casablanca', 'Stade Mohammed-V', 45_891, ['#00843D', '#FFFFFF'], 56, undefined, 'Raja'),
      r('as-far', 'AS FAR', 'Rabat', 'Stade Prince-Moulay-Abdellah', 69_000, ['#E30613', '#00843D'], 55),
      r('wydad', 'Wydad AC', 'Casablanca', 'Stade Mohammed-V', 45_891, ['#E30613', '#FFFFFF'], 43, undefined, 'Wydad'),
      r('dh-jadida', 'Difaâ Hassani d’El Jadida', 'El Jadida', 'Stade El Abdi', 10_000, ['#00843D', '#E30613'], 40, undefined, 'DH Jadida'),
      r('ir-tanger', 'Ittihad Riadi de Tanger', 'Tanger', 'Stade Ibn-Battouta', 75_000, ['#1D3F8C', '#FFFFFF'], 39, undefined, 'IR Tanger'),
      r('fus', 'FUS de Rabat', 'Rabat', 'Stade Moulay-Hassan', 22_000, ['#E30613', '#FFFFFF'], 37, undefined, 'FUS'),
      r('kac', 'Kawkab de Marrakech', 'Marrakech', 'Grand stade de Marrakech', 45_240, ['#E30613', '#FFFFFF'], 36, undefined, 'KAC'),
      r('codm', 'CODM de Meknès', 'Meknès', 'Stade d’honneur de Meknès', 20_000, ['#E30613', '#00843D'], 36, undefined, 'CODM'),
      r('zemamra', 'Renaissance de Zemamra', 'Zemamra', 'Stade Ahmed-Choukri', 2_500, ['#00843D', '#FFFFFF'], 33, undefined, 'Zemamra'),
      r('hus', 'Hassania d’Agadir', 'Agadir', 'Stade Adrar', 45_480, ['#E30613', '#FFD100'], 33, undefined, 'HUS Agadir'),
      r('uts', 'Union de Touarga', 'Rabat', 'Stade Al Medina', 18_000, ['#1D3F8C', '#FFFFFF'], 31, undefined, 'UTS'),
      r('mat', 'Moghreb de Tétouan', 'Tétouan', 'Stade Saniat Rmel', 7_000, ['#E30613', '#FFFFFF'], 30, ['skill'], 'MA Tétouan'),
      r('ws-temara', 'Wydad de Témara', 'Témara', 'Stade Yacoub-El-Mansour', 5_000, ['#E30613', '#FFFFFF'], 29, ['skill'], 'WS Témara'),
      r('tiznit', 'US Amal de Tiznit', 'Tiznit', 'Stade El Massira', 4_000, ['#00843D', '#FFFFFF'], 28, ['skill'], 'Tiznit'),
    ],
    // Relégués de 2025-26.
    reservoir: [
      r('dcheira', 'Olympique de Dcheira', 'Dcheira El Jihadia', 'Stade de Dcheira', 5_000, ['#E30613', '#FFFFFF'], 0, ['capacity'], 'Dcheira'),
      r('usym', 'US Yacoub El Mansour', 'Rabat', 'Stade Yacoub-El-Mansour', 5_000, ['#1D3F8C', '#FFFFFF'], 0, undefined, 'USYM'),
      r('ocs', 'Olympic de Safi', 'Safi', 'Stade El Massira de Safi', 15_000, ['#E30613', '#1D3F8C'], 0, ['capacity'], 'OC Safi'),
      // Clubs de Botola Pro 2 2026-27 (classement livefoot.fr, 30/11/2026), pour les barrages.
      r('rbm', 'Raja Beni Mellal', 'Béni Mellal', 'Stade d’honneur de Béni Mellal', 15_000, ['#00843D', '#FFFFFF'], 0, ['capacity'], 'RBM'),
      r('cak', 'Chabab Atlas Khénifra', 'Khénifra', 'Stade municipal de Khénifra', 5_000, ['#00843D', '#E30613'], 0, ['capacity'], 'CA Khénifra'),
    ],
  },

  JPN: {
    country: 'JPN', league: 'J1 League', lower: 'J2 League', calendarShift: 0, firstMatch: (y) => `${y}-08-07`, relegated: 3,
    level: [11.2, 14.2], reputation: [45, 82],
    revenuePerClub: { euros: 30_000_000, estimate: true, source: 'Estimation du jeu (rapport de gestion de la J.League non consulté) ; affluence moyenne réelle 2025 : 21 246' },
    ticketScale: 1, indicator: 'points en 2025 (promus : estimation)',
    sources: ['https://wiki.krisyotam.com/content/wikipedia_en_all_nopic_2026-03/2026-27_J1_League', 'https://www.jleague.jp/en/outline/j1/', 'https://en.wikipedia.org/wiki/2025_J1_League'],
    simplified: ['La J2 n’est pas simulée : ses trois promus suivent la réputation des clubs', 'Pas de coupes nationales ni de Ligue des champions de l’AFC'],
    clubs: [
      r('kashima', 'Kashima Antlers', 'Kashima', 'Kashima Soccer Stadium', 39_095, ['#B0003A', '#111111'], 76, undefined, 'Kashima'),
      r('kashiwa', 'Kashiwa Reysol', 'Kashiwa', 'Sankyo Frontier Kashiwa Stadium', 15_109, ['#FFD100', '#111111'], 75, undefined, 'Kashiwa'),
      r('kyoto', 'Kyoto Sanga', 'Kyoto', 'Sanga Stadium by Kyocera', 21_269, ['#5B2C83', '#FFFFFF'], 68, undefined, 'Kyoto'),
      r('hiroshima', 'Sanfrecce Hiroshima', 'Hiroshima', 'Edion Peace Wing Hiroshima', 28_407, ['#5B2C83', '#FFFFFF'], 68, undefined, 'Hiroshima'),
      r('kobe', 'Vissel Kobe', 'Kobe', 'Noevir Stadium Kobe', 27_974, ['#7A1F2B', '#111111'], 64, undefined, 'Kobe'),
      r('machida', 'Machida Zelvia', 'Machida', 'GION Stadium', 15_320, ['#1D3F8C', '#C9A227'], 60, undefined, 'Machida'),
      r('urawa', 'Urawa Red Diamonds', 'Saitama', 'Saitama Stadium 2002', 62_040, ['#E30613', '#111111'], 59, undefined, 'Urawa'),
      r('kawasaki', 'Kawasaki Frontale', 'Kawasaki', 'Uvance Todoroki Stadium', 26_827, ['#2FAEE0', '#111111'], 57, undefined, 'Kawasaki'),
      r('gamba', 'Gamba Osaka', 'Suita', 'Panasonic Stadium Suita', 39_694, ['#1D3F8C', '#111111'], 57, undefined, 'Gamba'),
      r('cerezo', 'Cerezo Osaka', 'Osaka', 'Yodoko Sakura Stadium', 24_481, ['#E4007F', '#1D3F8C'], 52, undefined, 'Cerezo'),
      r('fc-tokyo', 'FC Tokyo', 'Tokyo', 'Ajinomoto Stadium', 47_851, ['#1D3F8C', '#E30613'], 50),
      r('fukuoka', 'Avispa Fukuoka', 'Fukuoka', 'Best Denki Stadium', 21_546, ['#1D3F8C', '#C9A227'], 48, undefined, 'Fukuoka'),
      r('okayama', 'Fagiano Okayama', 'Okayama', 'JFE Harenokuni Stadium', 15_479, ['#7A1F2B', '#FFFFFF'], 45, undefined, 'Okayama'),
      r('shimizu', 'Shimizu S-Pulse', 'Shizuoka', 'IAI Stadium Nihondaira', 19_594, ['#F58220', '#FFFFFF'], 44, undefined, 'Shimizu'),
      r('yokohama-fm', 'Yokohama F. Marinos', 'Yokohama', 'Nissan Stadium', 71_624, ['#1D3F8C', '#E30613'], 43, undefined, 'Yokohama FM'),
      r('nagoya', 'Nagoya Grampus', 'Nagoya', 'Toyota Stadium', 42_753, ['#E30613', '#F58220'], 43, undefined, 'Nagoya'),
      r('tokyo-verdy', 'Tokyo Verdy', 'Tokyo', 'Ajinomoto Stadium', 47_851, ['#00843D', '#FFFFFF'], 43, undefined, 'Verdy'),
      r('chiba', 'JEF United Chiba', 'Chiba', 'Fukuda Denshi Arena', 19_470, ['#FFD100', '#00843D'], 38, ['skill'], 'Chiba'),
      r('nagasaki', 'V-Varen Nagasaki', 'Nagasaki', 'Peace Stadium Connected by SoftBank', 20_268, ['#1D3F8C', '#F58220'], 38, ['skill'], 'Nagasaki'),
      r('mito', 'Mito HollyHock', 'Mito', 'K’s denki Stadium Mito', 10_152, ['#1D3F8C', '#FFFFFF'], 36, ['skill'], 'Mito'),
    ],
    // Relégués de J1 en 2025.
    reservoir: [
      r('yokohama-fc', 'Yokohama FC', 'Yokohama', 'NHK Spring Mitsuzawa Stadium', 15_454, ['#2FAEE0', '#FFFFFF'], 0, ['capacity']),
      r('shonan', 'Shonan Bellmare', 'Hiratsuka', 'Lemon Gas Stadium Hiratsuka', 15_380, ['#00843D', '#2FAEE0'], 0, ['capacity'], 'Shonan'),
      r('niigata', 'Albirex Niigata', 'Niigata', 'Denka Big Swan Stadium', 42_300, ['#F58220', '#1D3F8C'], 0, ['capacity'], 'Niigata'),
    ],
  },

  NZL: {
    country: 'NZL', league: 'Northern League', lower: 'NRFL Championship', calendarShift: 182, firstMatch: (y) => `${y + 1}-03-20`, relegated: 2,
    level: [5.2, 8.6], reputation: [14, 46],
    revenuePerClub: { euros: 250_000, estimate: true, source: 'Estimation du jeu : clubs amateurs, joueurs défrayés (au plus 150 NZD par semaine, Front Office Sports, 23/06/2025)' },
    ticketScale: 0.35, indicator: 'rang final de la Northern League 2026',
    sources: ['https://en.wikipedia.org/wiki/2026_New_Zealand_National_League', 'https://wikwiand-revamp.pages.dev/en/2026_NRFL_Leagues', 'https://frontofficesports.com/article/day-jobs-weekly-stipends-behind-the-club-world-cups-only-amateur-team/'],
    simplified: ['Seule la Northern League est jouable : ligues Central et Southern, phase nationale et Grand Final reportées', 'Capacités des terrains non publiées : estimations', 'Réserve d’Auckland FC traitée comme un club ordinaire'],
    clubs: [
      r('birkenhead', 'Birkenhead United', 'Auckland', 'Shepherds Park', 3_000, ['#E30613', '#FFFFFF'], 12, ['capacity'], 'Birkenhead'),
      r('eastern-suburbs', 'Eastern Suburbs', 'Auckland', 'Madills Farm', 3_000, ['#1D3F8C', '#FFFFFF'], 11, ['capacity'], 'Eastern Suburbs'),
      r('auckland-city', 'Auckland City FC', 'Auckland', 'Kiwitea Street', 3_500, ['#2FAEE0', '#FFFFFF'], 10, ['capacity'], 'Auckland City'),
      r('auckland-united', 'Auckland United', 'Auckland', 'Keith Hay Park', 2_500, ['#E30613', '#111111'], 9, ['capacity']),
      r('fencibles', 'Fencibles United', 'Auckland', 'Riverhills Park', 2_000, ['#E30613', '#FFFFFF'], 8, ['capacity'], 'Fencibles'),
      r('east-coast-bays', 'East Coast Bays', 'Auckland', 'Bay City Park', 2_000, ['#1D3F8C', '#FFD100'], 7, ['capacity'], 'East Coast Bays'),
      r('auckland-fc-res', 'Auckland FC (réserve)', 'Auckland', 'Fred Taylor Park', 2_500, ['#2FAEE0', '#111111'], 6, ['capacity'], 'Auckland FC II'),
      r('western-springs', 'Western Springs', 'Auckland', 'Seddon Fields', 2_000, ['#00843D', '#FFFFFF'], 5, ['capacity']),
      r('melville', 'Melville United', 'Hamilton', 'Gower Park', 2_000, ['#E30613', '#FFFFFF'], 4, ['capacity'], 'Melville'),
      r('bay-olympic', 'Bay Olympic', 'Auckland', 'Olympic Park', 2_000, ['#FFD100', '#1D3F8C'], 3, ['capacity']),
      r('tauranga', 'Tauranga City', 'Tauranga', 'Links Avenue', 2_000, ['#1D3F8C', '#FFFFFF'], 2, ['capacity'], 'Tauranga'),
      r('manukau', 'Manukau United', 'Auckland', 'Centre Park', 2_000, ['#E30613', '#FFD100'], 1, ['capacity'], 'Manukau'),
    ],
    // NRFL Championship 2026 (division inférieure).
    reservoir: [
      r('northern-rovers', 'Northern Rovers', 'Auckland', 'McFetridge Park', 1_500, ['#1D3F8C', '#FFFFFF'], 0, ['capacity']),
      r('takapuna', 'Takapuna AFC', 'Auckland', 'Taharoto Park', 1_500, ['#E30613', '#FFFFFF'], 0, ['capacity'], 'Takapuna'),
      r('hamilton-wanderers', 'Hamilton Wanderers', 'Hamilton', 'Porritt Stadium', 2_000, ['#1D3F8C', '#FFD100'], 0, ['capacity'], 'Hamilton W.'),
      r('taupo', 'Taupo AFC', 'Taupo', 'Crown Park', 1_000, ['#00843D', '#FFFFFF'], 0, ['capacity'], 'Taupo'),
      r('west-coast-rangers', 'West Coast Rangers', 'Auckland', 'Fred Taylor Park', 1_500, ['#E30613', '#111111'], 0, ['capacity'], 'West Coast'),
      r('north-shore', 'North Shore United', 'Auckland', 'Allen Hill Stadium', 2_000, ['#111111', '#FFFFFF'], 0, ['capacity'], 'North Shore'),
      r('manurewa', 'Manurewa AFC', 'Auckland', 'War Memorial Park', 1_500, ['#E30613', '#111111'], 0, ['capacity'], 'Manurewa'),
    ],
  },
};

export function isPackCountry(code: string | undefined): code is PackCountry {
  return !!code && code in PACKS;
}

/** Clubs réels d'un pack avec leur niveau (1-20) et leur réputation, dérivés de l'indicateur réel. */
export function packDivisions(p: LeaguePack): DivisionSpec[] {
  const inds = p.clubs.map((c) => c.ind);
  const lo = Math.min(...inds);
  const hi = Math.max(...inds);
  const norm = (v: number) => (hi === lo ? 0.5 : (v - lo) / (hi - lo));
  const [l0, l1] = p.level;
  const [r0, r1] = p.reputation;
  // La taille du stade (public potentiel) pèse sur la réputation, pas sur le niveau.
  const caps = p.clubs.map((c) => Math.log(c.capacity));
  const cLo = Math.min(...caps);
  const cHi = Math.max(...caps);
  const capN = (c: number) => (cHi === cLo ? 0.5 : (Math.log(c) - cLo) / (cHi - cLo));
  const toReal = (c: Row, level: number, rep: number): RealClub & { level: number } => ({
    id: `${p.country.toLowerCase()}-${c.id}`, name: c.name, shortName: c.short ?? c.name, city: c.city, region: p.country,
    colors: c.colors, stadium: c.stadium, capacity: c.capacity, skill: 0, level, reputation: Math.round(rep),
    ...(c.est ? { estimated: [...c.est] } : {}),
  });
  const top = p.clubs.map((c) => {
    const x = norm(c.ind);
    return toReal(c, l0 + (l1 - l0) * Math.pow(x, 0.8), r0 + (r1 - r0) * (0.7 * x + 0.3 * capN(c.capacity)));
  });
  const divs: DivisionSpec[] = [{ id: 'D1', name: p.league, level: 1, clubCount: top.length, reputation: [r0, r1], simulated: true, clubs: top }];
  if (p.reservoir.length) {
    // Réservoir : juste sous le plus faible club de la ligue (estimation).
    const res = p.reservoir.map((c, i) => toReal(c, l0 - 0.6 - i * 0.1, r0 - 4 - i));
    divs.push({ id: 'N1', name: p.lower ?? 'Division inférieure', level: 2, clubCount: res.length, reputation: [r0 - 10, r0 - 4], simulated: false, clubs: res });
  }
  return divs;
}

/**
 * Part des salaires des joueurs dans les produits d'un club : estimation du jeu, alignée sur le modèle
 * belge du jeu (les salaires des joueurs y pèsent 70 à 80 % des produits hors transferts), pour que les
 * clubs dépendent, comme en Belgique, des ventes de joueurs et des apports des actionnaires.
 */
export const PACK_PLAYER_WAGE_SHARE = 0.7;

/**
 * Échelle économique d'un pack : les produits moyens des clubs de la ligue (droits TV, sponsoring,
 * billetterie, buvette) visent `revenuePerClub`, les salaires des joueurs une part de ces produits.
 * Calculée sur le monde généré, avant les contrats, avec les barèmes belges (contexte non lié).
 */
export function packEconomy(p: LeaguePack): (world: World) => NonNullable<World['economy']> {
  return (world) => {
    const d1 = world.divisions.find((d) => d.level === 1)!;
    const clubs = d1.clubIds.map((id) => world.clubs[id]!);
    const ticket = p.ticketScale;
    let fixed = 0;
    let matchday = 0;
    let wages = 0;
    for (const c of clubs) {
      const m = modelledRevenueEuros(1, c.reputation, c.stadiumCapacity);
      fixed += m.tv + m.sponsor;
      matchday += (m.tickets + m.extras) * ticket;
      for (const id of c.playerIds) {
        const pl = world.players[id]!;
        wages += playerWageEuros(playerAbility(pl), ageAt(pl.birthDate, world.currentDate), c.reputation, 1) * 12;
      }
    }
    const n = clubs.length;
    const target = p.revenuePerClub.euros;
    // Les recettes de match suivent le prix des places ; le reste des produits s'ajuste.
    const revenue = Math.max(0.01, (target - matchday / n) / (fixed / n));
    const wage = (target * PACK_PLAYER_WAGE_SHARE) / (wages / n);
    const r3 = (x: number) => Math.round(x * 1000) / 1000;
    return { revenue: r3(revenue), ticket, wage: r3(wage) };
  };
}

/** Spécification du monde d'un pack : la ligue réelle et son réservoir. */
export function packWorldSpec(country: PackCountry, seed: string, seasonYear: number): WorldSpec {
  const p = PACKS[country];
  return { seed, seasonYear, divisions: packDivisions(p), country, calendarShift: p.calendarShift, economy: packEconomy(p) };
}

/** Date interne de la première journée (date réelle moins le décalage du calendrier). */
export function packFirstMatch(country: PackCountry, seasonYear: number): IsoDate {
  const p = PACKS[country];
  return addDays(p.firstMatch(seasonYear), -p.calendarShift);
}
