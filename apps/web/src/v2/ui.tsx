/** Petits éléments visuels de la nouvelle interface (dessinés en code, propres à Président FC). */
import type { ReactNode } from 'react';

/** Écusson du club : bouclier à deux couleurs avec les initiales. */
export function Crest({ colors, name, size = 40 }: { colors: [string, string]; name: string; size?: number }) {
  const initials = name
    .replace(/\b(FC|RFC|RCS|RES|RRC|RSC|RUS|US|SC|CS|JS|FCO|RJS|ES|AS|KVC|KV|KSV|KFC|SK|VV|RC|Royal|Royale|Union|Sporting|Football|Club|de|du|la|le|des)\b\.?/gi, '')
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || name.slice(0, 2).toUpperCase();
  const id = `cr-${colors[0].slice(1)}-${colors[1].slice(1)}`;
  return (
    <svg className="v2-crest" width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d="M20 1 L38 6 V22 C38 34 29 41 20 45 C11 41 2 34 2 22 V6 Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="40" height="46" fill={colors[0]} />
        <path d="M20 0 V46 H40 V0 Z" fill={colors[1]} opacity="0.9" />
        <rect y="15" width="40" height="13" fill={colors[0]} />
      </g>
      <path d="M20 1 L38 6 V22 C38 34 29 41 20 45 C11 41 2 34 2 22 V6 Z" fill="none" stroke="rgb(0 0 0 / .35)" strokeWidth="1.5" />
      <text x="20" y="25.5" textAnchor="middle" fontSize="11" fontWeight="800" fill={contrast(colors[0])} fontFamily="Barlow Condensed, system-ui, sans-serif">
        {initials}
      </text>
    </svg>
  );
}

export function contrast(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111' : '#fff';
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

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export function dateLongue(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function dateCourte(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${JOURS[d.getUTCDay()]!.slice(0, 3)}. ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]!.slice(0, 4)}.`;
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
