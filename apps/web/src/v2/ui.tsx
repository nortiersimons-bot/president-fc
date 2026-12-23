/** Petits éléments visuels de la nouvelle interface (dessinés en code, propres à Président FC). */
import type { ReactNode } from 'react';
import type { MotifEcusson, MotifMaillot, Partie } from '@president-fc/engine';

export const MOTIFS_ECUSSON: Record<MotifEcusson, string> = { parti: 'Parti', bande: 'Bande', plein: 'Plein', chevron: 'Chevron', croix: 'Croix', etoile: 'Étoile' };
export const MOTIFS_MAILLOT: Record<MotifMaillot, string> = { uni: 'Uni', rayures: 'Rayures', cerceaux: 'Cerceaux', moitie: 'Moitié-moitié', echarpe: 'Écharpe', manches: 'Manches' };
const LISTE_ECUSSON = Object.keys(MOTIFS_ECUSSON) as MotifEcusson[];
const LISTE_MAILLOT = Object.keys(MOTIFS_MAILLOT) as MotifMaillot[];

function hache(x: string): number {
  let h = 0;
  for (let i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) >>> 0;
  return h;
}

/** Identité visuelle d'un club : celle choisie pour le club du joueur, sinon tirée de son identifiant. */
export function identiteDe(p: Partie, clubId: string): { motif: MotifEcusson; maillot: MotifMaillot } {
  if (clubId === p.clubId && p.identite) return p.identite;
  const h = hache(clubId);
  const elu = clubId === p.clubId ? p.presidence?.maillotElu : undefined;
  return { motif: LISTE_ECUSSON[h % LISTE_ECUSSON.length]!, maillot: elu ?? LISTE_MAILLOT[(h >> 4) % LISTE_MAILLOT.length]! };
}

function initialesDe(name: string): string {
  return name
    .replace(/\b(FC|RFC|RCS|RES|RRC|RSC|RUS|US|SC|CS|JS|FCO|RJS|ES|AS|KVC|KV|KSV|KFC|SK|VV|RC|Royal|Royale|Union|Sporting|Football|Club|de|du|la|le|des)\b\.?/gi, '')
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || name.slice(0, 2).toUpperCase();
}

/** Écusson du club : bouclier à deux couleurs, un motif et les initiales. */
export function Crest({ colors, name, size = 40, motif = 'parti' }: { colors: [string, string]; name: string; size?: number; motif?: MotifEcusson }) {
  const initials = initialesDe(name);
  const [a, b] = colors;
  const id = `cr-${a.slice(1)}-${b.slice(1)}-${motif}`;
  return (
    <svg className="v2-crest" width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d="M20 1 L38 6 V22 C38 34 29 41 20 45 C11 41 2 34 2 22 V6 Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="40" height="46" fill={a} />
        {motif === 'parti' && <><path d="M20 0 V46 H40 V0 Z" fill={b} opacity="0.9" /><rect y="15" width="40" height="13" fill={a} /></>}
        {motif === 'bande' && <path d="M-4 8 L8 -4 L46 34 L34 46 Z" fill={b} />}
        {motif === 'plein' && <path d="M2 6 H38" stroke={b} strokeWidth="5" />}
        {motif === 'chevron' && <path d="M0 40 L20 22 L40 40 V30 L20 12 L0 30 Z" fill={b} />}
        {motif === 'croix' && <><rect x="16" width="8" height="46" fill={b} /><rect y="9" width="40" height="7" fill={b} /></>}
        {motif === 'etoile' && <path d="M20 4 l3.2 6.6 7.2 1 -5.2 5 1.3 7.2 -6.5 -3.4 -6.5 3.4 1.3 -7.2 -5.2 -5 7.2 -1Z" fill={b} />}
      </g>
      <path d="M20 1 L38 6 V22 C38 34 29 41 20 45 C11 41 2 34 2 22 V6 Z" fill="none" stroke="rgb(0 0 0 / .35)" strokeWidth="1.5" />
      <text x="20" y={motif === 'etoile' ? 36 : motif === 'croix' ? 32 : 25.5} textAnchor="middle" fontSize="11" fontWeight="800" fill={contrast(a)} fontFamily="Barlow Condensed, system-ui, sans-serif"
        stroke={motif === 'croix' || motif === 'bande' ? 'rgb(0 0 0 / .35)' : 'none'} strokeWidth=".4">
        {initials}
      </text>
    </svg>
  );
}

/** Maillot du club, dessiné selon son motif. */
export function Maillot({ colors, motif, size = 56, numero }: { colors: [string, string]; motif: MotifMaillot; size?: number; numero?: number }) {
  const [a, b] = colors;
  const id = `mt-${a.slice(1)}-${b.slice(1)}-${motif}`;
  const corps = 'M14 4 L22 2 Q28 7 34 2 L42 4 L54 14 L47 23 L42 19 V54 H14 V19 L9 23 L2 14 Z';
  return (
    <svg className="v2-maillot" width={size} height={size} viewBox="0 0 56 56" aria-hidden="true">
      <defs><clipPath id={id}><path d={corps} /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect width="56" height="56" fill={a} />
        {motif === 'rayures' && [16, 26, 36].map((x) => <rect key={x} x={x} width="5" height="56" fill={b} />)}
        {motif === 'cerceaux' && [14, 28, 42].map((y) => <rect key={y} y={y} width="56" height="6" fill={b} />)}
        {motif === 'moitie' && <rect x="28" width="28" height="56" fill={b} />}
        {motif === 'echarpe' && <path d="M8 4 L18 0 L50 56 H40 Z" fill={b} />}
        {motif === 'manches' && <><path d="M0 0 H14 V56 H0 Z" fill={b} /><path d="M42 0 H56 V56 H42 Z" fill={b} /></>}
      </g>
      <path d="M22 2 Q28 7 34 2" stroke={b} strokeWidth="1.6" fill="none" />
      <path d={corps} fill="none" stroke="rgb(0 0 0 / .35)" strokeWidth="1" />
      {numero !== undefined && <text x="28" y="38" textAnchor="middle" fontSize="14" fontWeight="800" fill={contrast(motif === 'moitie' ? b : a)} stroke="rgb(0 0 0 / .25)" strokeWidth=".4" fontFamily="Barlow Condensed, system-ui, sans-serif">{numero}</text>}
    </svg>
  );
}

export function contrast(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111' : '#fff';
}

/** Couleur du club utilisée pour repérer sa ligne et ses onglets : la première couleur bien visible en clair comme en sombre. */
export function couleurRepere([a, b]: [string, string]): string {
  const visible = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return l > 0.12 && l < 0.86;
  };
  return visible(a) ? a : visible(b) ? b : '#5f7a99';
}

/** Pastilles de forme (5 derniers). */
export function Form({ form }: { form: ('V' | 'N' | 'D')[] }) {
  return (
    <span className="v2-form" aria-label={`Forme : ${form.join(' ') || 'aucun match'}`}>
      {form.map((f, i) => (
        <i key={i} className={`f-${f}`}>{f}</i>
      ))}
    </span>
  );
}

/** Note de 1 à 5 étoiles (niveau relatif). */
export function Stars({ value }: { value: number }) {
  const v = Math.max(0.5, Math.min(5, Math.round(value * 2) / 2));
  return (
    <span className="v2-stars" aria-label={`${v} sur 5`}>
      {[1, 2, 3, 4, 5].map((k) => (
        <i key={k} className={v >= k ? 'on' : v >= k - 0.5 ? 'half' : ''}>★</i>
      ))}
    </span>
  );
}

export function Card({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="v2-card">
      {(title || action) && (
        <header>
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** Une carte repliée : le titre et un résumé, le détail à la demande. */
export function Pli({ title, resume, ouvert, children }: { title: string; resume?: ReactNode; ouvert?: boolean; children: ReactNode }) {
  return (
    <details className="v2-card v2-pli" open={ouvert}>
      <summary><h2>{title}</h2>{resume && <small>{resume}</small>}</summary>
      <div className="v2-pli-corps">{children}</div>
    </details>
  );
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export function dateLongue(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function dateCourte(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${JOURS[d.getUTCDay()]!.slice(0, 3)}. ${d.getUTCDate()} ${MOIS_COURTS[d.getUTCMonth()]!}`;
}

export function joursEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

export const POSTES: Record<string, string> = {
  GK: 'Gardien', CB: 'Défenseur central', FB: 'Latéral', DM: 'Milieu défensif', CM: 'Milieu', AM: 'Meneur', W: 'Ailier', ST: 'Attaquant',
};
export const POSTES_COURTS: Record<string, string> = { GK: 'G', CB: 'DC', FB: 'DL', DM: 'MD', CM: 'MC', AM: 'MO', W: 'AIL', ST: 'BU' };

export const PALETTE: string[] = [
  '#c8102e', '#ffffff', '#111111', '#0033a0', '#6cace4', '#ffd100', '#00843d', '#7a1fa2', '#f57c00', '#8b0000', '#1e3a5f', '#9e9e9e',
];

/** Petite croix pour retirer quelqu'un d'une liste de recherche. */
export function Ecarter({ nom, onClick }: { nom: string; onClick: () => void }) {
  return <button type="button" className="v2-ecarter" aria-label={`Écarter ${nom}`} title={`Écarter ${nom}`} onClick={onClick}>×</button>;
}

/** Jusqu'à quand un nom reste sur une liste de recherche. */
export function FinDeListe({ date, texte = 'Sans démarche de votre part, quitte la liste après le' }: { date: string; texte?: string | undefined }) {
  return <p className="v2-muted v2-small">{texte} {dateCourte(date)}</p>;
}

/** La ponctuation française ne passe jamais seule à la ligne. */
export const insecable = (t: string | undefined) => t?.replace(/ ([?!:;»€])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
