import { displayIso, seasonName, type Position } from '@president-fc/engine';

const LONG = new Intl.DateTimeFormat('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('fr-BE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat('fr-BE', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// Date réelle affichée : un championnat sur l'année civile a un calendrier interne décalé (ADR 0008).
const toDate = (iso: string) => new Date(`${displayIso(iso)}T12:00:00Z`);

export const longDate = (iso: string) => LONG.format(toDate(iso));
export const shortDate = (iso: string) => SHORT.format(toDate(iso));
export const monthLabel = (iso: string) => {
  const s = MONTH.format(toDate(iso));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const POSITION_LABEL: Record<Position, string> = {
  GK: 'Gardien',
  CB: 'Défenseur central',
  FB: 'Latéral',
  DM: 'Milieu défensif',
  CM: 'Milieu central',
  AM: 'Milieu offensif',
  W: 'Ailier',
  ST: 'Attaquant',
};

export const POSITION_SHORT: Record<Position, string> = {
  GK: 'G', CB: 'DC', FB: 'DL', DM: 'MD', CM: 'MC', AM: 'MO', W: 'AI', ST: 'BU',
};

export const ordinal = (n: number) => `${n}${n === 1 ? 'er' : 'e'}`;

export const seasonLabel = (year: number) => seasonName(year);

export const thousands = (n: number) => n.toLocaleString('fr-BE');
