/**
 * Les mots du pays où l'on joue. Le jeu est écrit avec les mots du football belge ; dans une partie en France, chaque
 * texte affiché passe par ce petit dictionnaire (voir jsx/jsx-runtime.ts) : l'échevin devient l'adjoint, la P4 le District 1.
 */
let france = false;
export const reglerPays = (pays: 'FR' | undefined): void => { france = pays === 'FR'; };

const DIVISIONS = ['', 'Ligue 3', 'National 1', 'National 2'], ETAGES = ['', 'Régional 1', 'Régional 2', 'Régional 3', 'District 1'];
/** « la D2 » : « le National 1 » ; « de la P4 » : « du District 1 » ; « à la P1 » : « au Régional 1 ». */
const article = (avant: string, nom: string): string => {
  const a = avant.toLowerCase().replace(/\s/g, ' ');
  if (nom.startsWith('Ligue')) return avant + nom;
  return (a === 'de la ' ? 'du ' : a === 'à la ' ? 'au ' : a === 'la ' ? 'le ' : avant) + nom;
};
type Regle = [string, string | ((m: string) => string)];
const S = '[ \\u00a0]', A = `(?:[Dd]e${S}la${S}|[ÀàAa]${S}la${S}|[Ll]a${S})?`;
const chiffre = (m: string) => Number(/\d/.exec(m)![0]);
const devant = (m: string, r: RegExp) => m.slice(0, m.search(r));
/** Du plus précis au plus général : la première règle qui convient l'emporte, et un mot n'est traduit qu'une fois. */
const REGLES: Regle[] = [
  [`club${S}français${S}de${S}Ligue${S}1`, 'club de Ligue 1'],
  [`club${S}du${S}top${S}belge`, 'club belge de première division'],
  [`holding${S}familiale${S}flamande`, 'holding familiale lilloise'],
  [`Challenger${S}Pro${S}League`, 'Ligue 2'],
  [`(?:Jupiler${S})?Pro${S}League`, 'Ligue 1'],
  ['\\bD1A\\b', 'Ligue 1'],
  [`[Ll]icence${S}de${S}D1\\b`, (m) => `${m[0]}icence de Ligue 1`],
  [`Division${S}3${S}dames`, 'Division 3 féminine'],
  [`Futsal${S}provinciale${S}\\d`, (m) => `Futsal régional ${chiffre(m)}`],
  [`${A}Division${S}[123](?:${S}(?:amateurs?|nationale))?(?![\\d])`, (m) => article(devant(m, /Division/), DIVISIONS[chiffre(m)]!)],
  [`${A}Provinciale${S}[1-4]`, (m) => article(devant(m, /Provinciale/), ETAGES[chiffre(m)]!)],
  [`${A}\\bD[123]\\b(?:${S}(?:amateurs?|nationale))?`, (m) => article(devant(m, /D\d/), DIVISIONS[chiffre(m)]!)],
  [`${A}\\bP[1-4]\\b`, (m) => article(devant(m, /P\d/), ETAGES[chiffre(m)]!)],
  [`en${S}provinciales?`, 'en régional'],
  ['[Pp]rovinciales', 'régionales'], ['[Pp]rovinciale', 'régionale'], ['[Pp]rovinciaux', 'régionaux'], ['[Pp]rovincial', 'régional'],
  ['[Pp]rovinces', 'ligues'], ['[Pp]rovince', 'ligue'],
  [`[Éé]chevinat${S}des${S}sports`, 'service des sports'],
  [`[Éé]chevine${S}(?:sortante)`, 'adjointe sortante'],
  [`[Éé]chevine${S}des`, 'adjointe aux'], [`[Éé]chevins?${S}des`, (m) => (/s.des$/.test(m) ? 'adjoints aux' : 'adjoint aux')],
  ['[Éé]chevine', 'adjointe'], ['[Éé]chevins', 'adjoints'], ['[Éé]chevin', 'adjoint'],
  ['[Bb]ourgmestres', 'maires'], ['[Bb]ourgmestre', 'maire'],
  [`la${S}maison${S}communale`, 'la mairie'], [`[Mm]aison${S}communale`, 'mairie'],
  [`(?<![Éé]cole${S})(?<![Éé]coles${S})[Cc]ommunales`, 'municipales'], [`(?<![Éé]cole${S})[Cc]ommunale`, 'municipale'], ['[Cc]ommunaux', 'municipaux'], ['[Cc]ommunal\\b', 'municipal'],
  [`[Cc]oupe${S}de${S}Belgique`, 'coupe de France'], [`([Cc])hampions?${S}de${S}Belgique`, (m) => `${/ns/.test(m) ? 'champions' : 'champion'} de France`],
  [`en${S}Belgique${S}et`, 'en France et'], [`[Tt]oute${S}la${S}Belgique`, 'toute la France'], [`clubs${S}de${S}Belgique`, 'clubs de France'],
  [`pyramide${S}belge`, 'pyramide française'], [`(football|club|championnat)${S}belge`, (m) => m.replace('belge', 'français')], [`clubs${S}belges`, 'clubs français'],
  [`Play-offs${S}de${S}montée${S}entre${S}les${S}2e${S}et${S}5e`, 'Barrages de montée entre les 3e et 5e'], ['[Pp]lay-offs', 'barrages'],
  ['\\b(?:ASBL|asbl)\\b', 'association'], ['\\bONSS\\b', 'URSSAF'],
  [`Diables${S}Rouges`, 'équipe de France'],
  // « subside » se dit « subvention », et change de genre.
  [`[Dd]u${S}dernier${S}subside`, 'de la dernière subvention'], [`[Ll]e${S}dernier${S}subside`, 'la dernière subvention'],
  [`[Uu]n${S}subside`, 'une subvention'], [`[Ll]e${S}subside`, 'la subvention'], [`[Dd]u${S}subside`, 'de la subvention'], [`[Dd]ernier${S}subside`, 'dernière subvention'],
  [`[Ss]ubside${S}accordé`, 'subvention accordée'], [`[Ss]ubside${S}déjà${S}discuté`, 'subvention déjà discutée'], ['[Ss]ubsides', 'subventions'], ['[Ss]ubside', 'subvention'],
  ['L[’\']athénée', 'Le lycée'], [`une${S}école${S}secondaire`, 'un lycée'], [`3e${S}primaire`, 'CE2'],
];
const TOUT = new RegExp(REGLES.map(([r]) => `(${r.replace(/\((?!\?)/g, '(?:')})`).join('|'), 'g');
/** Un mot en tête de phrase garde sa majuscule. */
const casse = (m: string, r: string) => (/^[A-ZÀ-Ý]/.test(m) && /^[a-zà-ÿ]/.test(r) ? r[0]!.toUpperCase() + r.slice(1) : r);

export function traduire(s: string): string {
  if (!france || s.length < 2) return s;
  return s.replace(TOUT, (m: string, ...g: unknown[]) => { const k = g.findIndex((x) => x !== undefined), r = REGLES[k]![1]; return casse(m, typeof r === 'string' ? r : r(m)); });
}
