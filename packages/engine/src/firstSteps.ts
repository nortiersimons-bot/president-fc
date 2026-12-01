/**
 * Transformation v2 · lot H : premiers pas d'une nouvelle partie.
 *
 * Cinq gestes qui font comprendre la boucle du jeu, cochés d'après ce que le moteur a réellement enregistré (aucune
 * case cochée parce qu'un écran a été ouvert) : faire avancer la journée, parler à un responsable, prendre un
 * rendez-vous dans l'agenda, trancher une décision, vivre un match. Seules les parties créées à partir de 0.84.0
 * ont des premiers pas ; une partie existante n'en voit pas.
 */
import type { Career } from './career.ts';
import { simOf } from './sim/core.ts';
import type { IsoDate } from './world/types.ts';

export type FirstStepId = 'journee' | 'entretien' | 'agenda' | 'decision' | 'match';

export interface FirstStep {
  id: FirstStepId;
  label: string;
  /** Où le faire, en une phrase. */
  how: string;
  /** Lieu et espace où aller (identifiants de l'interface par lieux). */
  go: { place: string; section: string };
  done: boolean;
}

export interface FirstStepsView { start: IsoDate; steps: FirstStep[]; done: number; total: number; finished: boolean }

export function firstSteps(c: Career): FirstStepsView | null {
  const fs = c.firstSteps;
  if (!fs || fs.dismissed || c.phase === 'ended') return null;
  const start = fs.start;
  const s = simOf(c);
  const moved = c.world.currentDate > start || (c.daypart ?? 'am') !== 'am';
  const met = Object.values(s.lastMet ?? {}).some((d) => d >= start);
  const booked = (c.agenda?.log ?? []).some((e) => e.date >= start);
  const decided = s.journal.some((e) => e.by === 'president' && e.date >= start) || c.proposals.some((p) => (p.status === 'accepted' || p.status === 'refused' || p.status === 'modification-requested') && (p.decidedOn ?? '') >= start);
  const played = c.season.fixtures.some((f) => !!f.result && f.date >= start && (f.homeId === c.clubId || f.awayId === c.clubId));
  const steps: FirstStep[] = [
    { id: 'journee', label: 'Faire avancer la journée', how: 'Le bandeau du jour, en haut du bureau : matin, après-midi, soir.', go: { place: 'bureau', section: 'home' }, done: moved },
    { id: 'entretien', label: 'Parler à un responsable', how: 'Touchez une personne présente au bureau ou sur le campus.', go: { place: 'bureau', section: 'home' }, done: met },
    { id: 'agenda', label: 'Prendre un rendez-vous', how: 'Agenda du bureau : un créneau pour une réunion, une visite, des partenaires.', go: { place: 'bureau', section: 'agenda' }, done: booked },
    { id: 'decision', label: 'Trancher une décision', how: 'Un dossier « Sur votre bureau », un arbitrage ou une proposition du staff.', go: { place: 'bureau', section: 'home' }, done: decided },
    { id: 'match', label: 'Vivre un jour de match', how: 'Avancez jusqu’au prochain match : le stade, l’affluence, le résultat.', go: { place: 'vie', section: 'stadium' }, done: played },
  ];
  const done = steps.filter((x) => x.done).length;
  return { start, steps, done, total: steps.length, finished: done === steps.length };
}

export function dismissFirstSteps(c: Career): string {
  if (c.firstSteps) c.firstSteps.dismissed = true;
  return 'Premiers pas masqués.';
}
