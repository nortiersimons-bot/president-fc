/**
 * Répertoire mondial (phase 3B, ADR 0005) : confédérations et associations nationales membres de la FIFA.
 *
 * Source : liste des 211 associations membres de la FIFA et de leur confédération (FIFA, 2026),
 * codes trigrammes FIFA ; devises : norme ISO 4217 (monnaie ayant cours dans le pays).
 * Le répertoire ne rend pas un pays jouable : il faut un pack de données réel (clubs, ligue, calendrier),
 * ou plus tard une génération signalée comme telle (choix de Simon, 30/11 : « réel d'abord »).
 */

export type ConfederationId = 'UEFA' | 'CONMEBOL' | 'CONCACAF' | 'CAF' | 'AFC' | 'OFC';

export interface Confederation { id: ConfederationId; name: string; region: string }

export const CONFEDERATIONS: Record<ConfederationId, Confederation> = {
  UEFA: { id: 'UEFA', name: 'UEFA', region: 'Europe' },
  CONMEBOL: { id: 'CONMEBOL', name: 'CONMEBOL', region: 'Amérique du Sud' },
  CONCACAF: { id: 'CONCACAF', name: 'CONCACAF', region: 'Amérique du Nord, centrale et Caraïbes' },
  CAF: { id: 'CAF', name: 'CAF', region: 'Afrique' },
  AFC: { id: 'AFC', name: 'AFC', region: 'Asie' },
  OFC: { id: 'OFC', name: 'OFC', region: 'Océanie' },
};

/** Saison sportive : `aug-may` (été à printemps), `feb-dec` (année civile)… Indicatif hors packs jouables. */
export type SeasonCalendar = 'aug-may' | 'jul-may' | 'feb-dec' | 'mar-dec' | 'sep-jun' | 'apr-nov';

/** Statut d'un pays dans le jeu : jouable (pack réel), prévu (pack réel en préparation), répertoire seul. */
export type CountryStatus = 'jouable' | 'prevu' | 'repertoire';

export interface Country {
  /** Code trigramme FIFA. */
  code: string;
  name: string;
  confederation: ConfederationId;
  currency: string;
  calendar?: SeasonCalendar;
  status: CountryStatus;
}

// code|nom|devise, par confédération.
const RAW: Record<ConfederationId, string> = {
  UEFA: `ALB|Albanie|ALL AND|Andorre|EUR ARM|Arménie|AMD AUT|Autriche|EUR AZE|Azerbaïdjan|AZN BLR|Biélorussie|BYN BEL|Belgique|EUR
BIH|Bosnie-Herzégovine|BAM BUL|Bulgarie|EUR CRO|Croatie|EUR CYP|Chypre|EUR CZE|Tchéquie|CZK DEN|Danemark|DKK ENG|Angleterre|GBP
EST|Estonie|EUR FRO|Îles Féroé|DKK FIN|Finlande|EUR FRA|France|EUR GEO|Géorgie|GEL GER|Allemagne|EUR GIB|Gibraltar|GIP GRE|Grèce|EUR
HUN|Hongrie|HUF ISL|Islande|ISK ISR|Israël|ILS ITA|Italie|EUR KAZ|Kazakhstan|KZT KVX|Kosovo|EUR LVA|Lettonie|EUR LIE|Liechtenstein|CHF
LTU|Lituanie|EUR LUX|Luxembourg|EUR MLT|Malte|EUR MDA|Moldavie|MDL MNE|Monténégro|EUR NED|Pays-Bas|EUR MKD|Macédoine du Nord|MKD
NIR|Irlande du Nord|GBP NOR|Norvège|NOK POL|Pologne|PLN POR|Portugal|EUR IRL|Irlande|EUR ROU|Roumanie|RON RUS|Russie|RUB
SMR|Saint-Marin|EUR SCO|Écosse|GBP SRB|Serbie|RSD SVK|Slovaquie|EUR SVN|Slovénie|EUR ESP|Espagne|EUR SWE|Suède|SEK SUI|Suisse|CHF
TUR|Turquie|TRY UKR|Ukraine|UAH WAL|Pays de Galles|GBP`,
  CONMEBOL: `ARG|Argentine|ARS BOL|Bolivie|BOB BRA|Brésil|BRL CHI|Chili|CLP COL|Colombie|COP ECU|Équateur|USD PAR|Paraguay|PYG PER|Pérou|PEN
URU|Uruguay|UYU VEN|Venezuela|VES`,
  CONCACAF: `AIA|Anguilla|XCD ATG|Antigua-et-Barbuda|XCD ARU|Aruba|AWG BAH|Bahamas|BSD BRB|Barbade|BBD BLZ|Belize|BZD BER|Bermudes|BMD
VGB|Îles Vierges britanniques|USD CAN|Canada|CAD CAY|Îles Caïmans|KYD CRC|Costa Rica|CRC CUB|Cuba|CUP CUW|Curaçao|XCG DMA|Dominique|XCD
DOM|République dominicaine|DOP SLV|Salvador|USD GRN|Grenade|XCD GUA|Guatemala|GTQ GUY|Guyana|GYD HAI|Haïti|HTG HON|Honduras|HNL
JAM|Jamaïque|JMD MEX|Mexique|MXN MSR|Montserrat|XCD NCA|Nicaragua|NIO PAN|Panama|PAB PUR|Porto Rico|USD SKN|Saint-Kitts-et-Nevis|XCD
LCA|Sainte-Lucie|XCD VIN|Saint-Vincent-et-les-Grenadines|XCD SUR|Suriname|SRD TRI|Trinité-et-Tobago|TTD TCA|Îles Turques-et-Caïques|USD
VIR|Îles Vierges des États-Unis|USD USA|États-Unis|USD`,
  CAF: `ALG|Algérie|DZD ANG|Angola|AOA BEN|Bénin|XOF BOT|Botswana|BWP BFA|Burkina Faso|XOF BDI|Burundi|BIF CMR|Cameroun|XAF CPV|Cap-Vert|CVE
CTA|Centrafrique|XAF CHA|Tchad|XAF COM|Comores|KMF CGO|Congo|XAF COD|RD Congo|CDF DJI|Djibouti|DJF EGY|Égypte|EGP EQG|Guinée équatoriale|XAF
ERI|Érythrée|ERN SWZ|Eswatini|SZL ETH|Éthiopie|ETB GAB|Gabon|XAF GAM|Gambie|GMD GHA|Ghana|GHS GUI|Guinée|GNF GNB|Guinée-Bissau|XOF
CIV|Côte d’Ivoire|XOF KEN|Kenya|KES LES|Lesotho|LSL LBR|Liberia|LRD LBY|Libye|LYD MAD|Madagascar|MGA MWI|Malawi|MWK MLI|Mali|XOF
MTN|Mauritanie|MRU MRI|Maurice|MUR MAR|Maroc|MAD MOZ|Mozambique|MZN NAM|Namibie|NAD NIG|Niger|XOF NGA|Nigeria|NGN RWA|Rwanda|RWF
STP|Sao Tomé-et-Principe|STN SEN|Sénégal|XOF SEY|Seychelles|SCR SLE|Sierra Leone|SLE SOM|Somalie|SOS RSA|Afrique du Sud|ZAR
SSD|Soudan du Sud|SSP SDN|Soudan|SDG TAN|Tanzanie|TZS TOG|Togo|XOF TUN|Tunisie|TND UGA|Ouganda|UGX ZAM|Zambie|ZMW ZIM|Zimbabwe|ZWG`,
  AFC: `AFG|Afghanistan|AFN AUS|Australie|AUD BHR|Bahreïn|BHD BAN|Bangladesh|BDT BHU|Bhoutan|BTN BRU|Brunei|BND CAM|Cambodge|KHR CHN|Chine|CNY
TPE|Taipei chinois|TWD GUM|Guam|USD HKG|Hong Kong|HKD IND|Inde|INR IDN|Indonésie|IDR IRN|Iran|IRR IRQ|Irak|IQD JPN|Japon|JPY JOR|Jordanie|JOD
KUW|Koweït|KWD KGZ|Kirghizistan|KGS LAO|Laos|LAK LBN|Liban|LBP MAC|Macao|MOP MAS|Malaisie|MYR MDV|Maldives|MVR MNG|Mongolie|MNT
MYA|Birmanie|MMK NEP|Népal|NPR PRK|Corée du Nord|KPW OMA|Oman|OMR PAK|Pakistan|PKR PLE|Palestine|ILS PHI|Philippines|PHP QAT|Qatar|QAR KSA|Arabie saoudite|SAR
SGP|Singapour|SGD KOR|Corée du Sud|KRW SRI|Sri Lanka|LKR SYR|Syrie|SYP TJK|Tadjikistan|TJS THA|Thaïlande|THB TLS|Timor oriental|USD
TKM|Turkménistan|TMT UAE|Émirats arabes unis|AED UZB|Ouzbékistan|UZS VIE|Viêt Nam|VND YEM|Yémen|YER`,
  OFC: `ASA|Samoa américaines|USD COK|Îles Cook|NZD FIJ|Fidji|FJD NCL|Nouvelle-Calédonie|XPF NZL|Nouvelle-Zélande|NZD PNG|Papouasie-Nouvelle-Guinée|PGK
SAM|Samoa|WST SOL|Îles Salomon|SBD TAH|Tahiti|XPF TGA|Tonga|TOP VAN|Vanuatu|VUV`,
};

/**
 * Pays jouables ou prévus (choix de Simon, 30/11 : les championnats les plus connus de chaque confédération),
 * avec leur calendrier réel de saison.
 * - Belgique : saison d'août à mai (jouable depuis la V1).
 * - France : Ligue 1 d'août à mai.
 * - Argentine : Liga Profesional sur l'année civile (Apertura et Clausura).
 * - Mexique : Liga MX de juillet à mai (Apertura puis Clausura).
 * - Maroc : Botola Pro de septembre à juin.
 * - Japon : J1 League passée à une saison d'août à mai à partir de 2026-27.
 * - Nouvelle-Zélande : National League d'avril à novembre.
 */
const PRIORITY: Record<string, { calendar: SeasonCalendar; status: CountryStatus }> = {
  BEL: { calendar: 'aug-may', status: 'jouable' },
  FRA: { calendar: 'aug-may', status: 'jouable' },
  ARG: { calendar: 'feb-dec', status: 'jouable' },
  MEX: { calendar: 'jul-may', status: 'jouable' },
  MAR: { calendar: 'sep-jun', status: 'jouable' },
  JPN: { calendar: 'aug-may', status: 'jouable' },
  NZL: { calendar: 'apr-nov', status: 'jouable' },
};

export const COUNTRIES: Record<string, Country> = (() => {
  const out: Record<string, Country> = {};
  for (const [conf, raw] of Object.entries(RAW) as [ConfederationId, string][]) {
    for (const entry of raw.split(/\s+(?=[A-Z]{3}\|)/)) {
      const [code, name, currency] = entry.trim().split('|') as [string, string, string];
      if (out[code]) throw new Error(`Pays en double : ${code}`);
      const prio = PRIORITY[code];
      out[code] = { code, name, confederation: conf, currency, status: prio?.status ?? 'repertoire', ...(prio ? { calendar: prio.calendar } : {}) };
    }
  }
  return out;
})();

export function countriesOf(conf: ConfederationId): Country[] {
  return Object.values(COUNTRIES).filter((c) => c.confederation === conf).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export function country(code: string): Country {
  const c = COUNTRIES[code];
  if (!c) throw new Error(`Pays inconnu : ${code}`);
  return c;
}
