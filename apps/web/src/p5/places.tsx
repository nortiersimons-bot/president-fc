/**
 * Phase 5 : la navigation se fait par lieux du club (docs/phase5-game-design.md § 4).
 * Chaque écran existant est rangé dans un lieu ; aucun n'est supprimé.
 */
import { useState } from 'react';
import { Icon } from '../ui.tsx';

export type PlaceId = 'bureau' | 'sport' | 'mercato' | 'finances' | 'vie' | 'propriete' | 'monde';
/** Sections : identifiants des écrans existants (onglets et sous-onglets du Club). */
export type SectionId =
  | 'home' | 'inbox' | 'agenda'
  | 'squad' | 'staff' | 'mandates'
  | 'mercato'
  | 'finances'
  | 'stadium' | 'campus' | 'image' | 'press' | 'gazette' | 'territory'
  | 'owner' | 'wealth' | 'audit'
  | 'standings' | 'calendar' | 'rivals' | 'alumni' | 'history';

export interface Place { id: PlaceId; label: string; short: string; icon: string; sections: { id: SectionId; label: string }[] }

export const PLACES: Place[] = [
  { id: 'bureau', label: 'Bureau du président', short: 'Bureau', icon: 'desk', sections: [{ id: 'home', label: 'Centre de commandement' }, { id: 'inbox', label: 'Messages' }, { id: 'agenda', label: 'Agenda' }] },
  { id: 'sport', label: 'Pôle sportif', short: 'Sport', icon: 'users', sections: [{ id: 'squad', label: 'Effectif' }, { id: 'staff', label: 'Staff' }, { id: 'mandates', label: 'Mandats' }] },
  { id: 'mercato', label: 'Cellule de recrutement', short: 'Mercato', icon: 'transfer', sections: [{ id: 'mercato', label: 'Mercato' }] },
  { id: 'monde', label: 'Monde du football', short: 'Monde', icon: 'globe', sections: [{ id: 'standings', label: 'Classements' }, { id: 'rivals', label: 'Rivaux' }, { id: 'calendar', label: 'Calendrier' }, { id: 'alumni', label: 'Anciens joueurs' }, { id: 'history', label: 'Histoire' }] },
  { id: 'finances', label: 'Direction financière', short: 'Finances', icon: 'euro', sections: [{ id: 'finances', label: 'Finances' }] },
  { id: 'vie', label: 'Stade et vie du club', short: 'Stade', icon: 'stadium', sections: [{ id: 'stadium', label: 'Stade' }, { id: 'campus', label: 'Campus et maillots' }, { id: 'image', label: 'Supporters' }, { id: 'press', label: 'Presse et relations' }, { id: 'gazette', label: 'Gazette' }, { id: 'territory', label: 'Territoire' }] },
  { id: 'propriete', label: 'Propriété et gouvernance', short: 'Propriété', icon: 'crown', sections: [{ id: 'owner', label: 'Gouvernance' }, { id: 'wealth', label: 'Patrimoine' }, { id: 'audit', label: 'Historique' }] },
];

export const placeById = (id: PlaceId) => PLACES.find((p) => p.id === id)!;
export const placeOfSection = (s: SectionId): Place => PLACES.find((p) => p.sections.some((x) => x.id === s)) ?? PLACES[0]!;

/** Sur téléphone : 4 lieux fréquents, puis « Club » qui ouvre les 3 autres. */
const MOBILE_MAIN: PlaceId[] = ['bureau', 'sport', 'mercato', 'monde'];

export function PlaceNav({ current, onGo, badges }: { current: PlaceId; onGo: (p: PlaceId) => void; badges: Partial<Record<PlaceId, number>> }) {
  const [more, setMore] = useState(false);
  const others = PLACES.filter((p) => !MOBILE_MAIN.includes(p.id));
  const inOthers = others.some((p) => p.id === current);
  const badge = (id: PlaceId) => (badges[id] ? <i className="nav-count" aria-label={`${badges[id]} en attente`}>{badges[id]! > 99 ? '99+' : badges[id]}</i> : null);
  return (
    <>
      <nav className="tabbar p5-nav" aria-label="Lieux du club">
        <span className="rail-brand">Président FC</span>
        {PLACES.map((p) => (
          <button
            key={p.id}
            data-place={p.id}
            className={`${current === p.id ? 'on' : ''} ${MOBILE_MAIN.includes(p.id) ? '' : 'rail-only'}`}
            aria-current={current === p.id ? 'page' : undefined}
            onClick={() => { setMore(false); onGo(p.id); }}
          >
            <span><Icon name={p.icon} size={22} />{badge(p.id)}</span>
            <em>{p.short}</em>
          </button>
        ))}
        <button className={`mobile-only ${inOthers ? 'on' : ''}`} aria-expanded={more} onClick={() => setMore((v) => !v)} data-place="club">
          <span><Icon name="grid" size={22} /></span>
          <em>Club</em>
        </button>
      </nav>
      {more && (
        <div className="sheet-backdrop" onClick={() => setMore(false)}>
          <div className="sheet p5-more" role="dialog" aria-label="Autres lieux du club" onClick={(e) => e.stopPropagation()}>
            <button className="sheet-close" onClick={() => setMore(false)} aria-label="Fermer">✕</button>
            <h2>Le club</h2>
            <div className="p5-more-grid">
              {others.map((p) => (
                <button key={p.id} className={current === p.id ? 'on' : ''} onClick={() => { setMore(false); onGo(p.id); }}>
                  <Icon name={p.icon} size={26} />
                  <strong>{p.short}</strong>
                  <span>{p.sections.map((s) => s.label).join(' · ')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function PlaceHeader({ place, section, onSection, hide }: { place: Place; section: SectionId; onSection: (s: SectionId) => void; hide?: SectionId[] }) {
  const sections = place.sections.filter((s) => !hide?.includes(s.id));
  return (
    <header className="p5-place-head" data-place={place.id}>
      <h1><Icon name={place.icon} size={20} />{place.label}</h1>
      {sections.length > 1 && (
        <div className="p5-sections" role="tablist" aria-label={`Espaces : ${place.label}`}>
          {sections.map((s) => (
            <button key={s.id} role="tab" data-section={s.id} aria-selected={s.id === section} className={s.id === section ? 'on' : ''} onClick={() => onSection(s.id)}>{s.label}</button>
          ))}
        </div>
      )}
    </header>
  );
}
