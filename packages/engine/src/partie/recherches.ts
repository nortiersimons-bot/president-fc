/** Listes de recherche (joueurs, staff, responsables) : écarter un nom, et oublier ceux restés sans suite. */
import { addDays } from '../world/dates.ts';
import { assurerEncadrement, NOMS_POSTES, type CandidatStaff } from './encadrement.ts';
import { assurerMercato, type Candidat } from './mercato.ts';
import { negociation } from './negociation.ts';
import { assurerResponsables, responsableDe, type CandidatResponsable } from './responsables.ts';
import type { Partie } from './types.ts';
import type { Resultat } from './vie.ts';

/** Un nom sans aucune démarche de votre part quitte la liste après trois semaines. */
export const JOURS_SANS_SUITE = 21;
/** Un joueur vu jouer, invité à l'essai, en discussion ou proposé par le directeur sportif attend plus longtemps. */
export const JOURS_SUIVI = 42;

/** Dernier jour sur la liste d'un joueur repéré. */
export function finPiste(p: Partie, c: Candidat): string {
  const m = assurerMercato(p);
  if (m.conseil?.playerId === c.playerId) return m.conseil.jusqua;
  // Les candidats du dernier jour du mercato ont leur propre échéance.
  if (p.marche?.deadline?.urgents.includes(c.playerId)) return p.marche.deadline.date;
  const demarche = !!c.suivi || c.essai != null || !!negociation(p, `joueur:${c.playerId}`)
    || !!p.responsables?.demandes.some((d) => d.action === 'signerJoueur' && d.arg === c.playerId);
  return demarche ? addDays(c.suivi ?? c.repere, JOURS_SUIVI) : addDays(c.repere, JOURS_SANS_SUITE);
}

/** Dernier jour sur la liste d'un candidat au staff. */
export function finCandidatStaff(c: CandidatStaff): string {
  return addDays(c.depuis, JOURS_SANS_SUITE);
}

/** Dernier jour sur la liste d'un candidat responsable ; null s'il attend la succession de quelqu'un qui part. */
export function finCandidatResponsable(p: Partie, c: CandidatResponsable): string | null {
  return responsableDe(p, c.pole)?.depart ? null : addDays(c.depuis, JOURS_SANS_SUITE);
}

/** Retire un joueur de la liste, avec tout ce qui s'y rapporte. */
function retirerPiste(p: Partie, playerId: string): void {
  const m = assurerMercato(p);
  m.candidats = m.candidats.filter((c) => c.playerId !== playerId);
  if (m.conseil?.playerId === playerId) delete m.conseil;
  if (p.negociations) delete p.negociations[`joueur:${playerId}`];
  if (p.responsables) p.responsables.demandes = p.responsables.demandes.filter((d) => !(d.action === 'signerJoueur' && d.arg === playerId));
  delete p.players[playerId];
}

export function ecarterJoueur(p: Partie, playerId: string): Resultat {
  if (!assurerMercato(p).candidats.some((c) => c.playerId === playerId)) return { ok: false, texte: 'Ce joueur n’est plus sur la liste.' };
  const j = p.players[playerId];
  retirerPiste(p, playerId);
  return { ok: true, texte: `${j ? `${j.firstName} ${j.lastName}` : 'Ce joueur'} est retiré de la liste.` };
}

export function ecarterStaff(p: Partie, id: string): Resultat {
  const e = assurerEncadrement(p);
  const c = e.candidats.find((x) => x.id === id);
  if (!c) return { ok: false, texte: 'Ce candidat n’est plus disponible.' };
  e.candidats = e.candidats.filter((x) => x.id !== id);
  return { ok: true, texte: `${c.nom} est retiré de la liste (${NOMS_POSTES[c.poste].toLowerCase()}).` };
}

export function ecarterResponsable(p: Partie, id: string): Resultat {
  const r = assurerResponsables(p);
  const c = r.candidats.find((x) => x.id === id);
  if (!c) return { ok: false, texte: 'Ce candidat n’est plus disponible.' };
  r.candidats = r.candidats.filter((x) => x.id !== id);
  return { ok: true, texte: `${c.nom} est retiré de la liste.` };
}

/** Chaque jour : les noms restés sans suite quittent les listes. */
export function recherchesJour(p: Partie): void {
  for (const c of [...assurerMercato(p).candidats]) {
    // Conseil de l'entraîneur et dernier jour du mercato : effacés par leurs propres règles.
    if (c.playerId === p.mercato!.conseil?.playerId || p.marche?.deadline?.urgents.includes(c.playerId)) continue;
    if (finPiste(p, c) < p.date) retirerPiste(p, c.playerId);
  }
  const e = assurerEncadrement(p);
  e.candidats = e.candidats.filter((c) => finCandidatStaff(c) >= p.date);
  const r = assurerResponsables(p);
  r.candidats = r.candidats.filter((c) => { const fin = finCandidatResponsable(p, c); return !fin || fin >= p.date; });
}
