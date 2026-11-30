/**
 * Transformation immersive · commandes (docs/transformation/carte-systemes.md).
 *
 * Point d'entrée unique des gestes faits depuis une scène : une commande typée, validée et appliquée par les
 * fonctions existantes du moteur, qui renvoie un résultat explicite et les événements produits (les entrées du
 * journal créées par la commande, datées et reliées à leur cause). Une commande refusée ne change rien.
 */
import type { Career } from './career.ts';
import { react } from './agents.ts';
import { takeSlot } from './agenda.ts';
import { BUILDING_LABEL, fundBuilding, studyBuilding, visitWorks } from './campus.ts';
import { staffOf } from './staff/president.ts';
import { ROLE_LABEL } from './staff/staff.ts';
import { decideDossier } from './sim/engine.ts';
import { journalRecord, simAddDays, simOf, type JournalEntry } from './sim/core.ts';
import type { SceneCommand } from './scene.ts';

export interface CommandResult { ok: boolean; message: string; events: JournalEntry[] }

/** Écouter un responsable : un rendez-vous, +3 de relation, une fois par mois et par personne. */
function meet(c: Career, role: Extract<SceneCommand, { kind: 'meet' }>['role']): string {
  const s = staffOf(c, role);
  if (!s) throw new Error('Poste vacant.');
  const st = simOf(c);
  const last = (st.lastMet ??= {})[s.id];
  if (last && c.world.currentDate < simAddDays(last, 28)) throw new Error(`Vous avez déjà reçu ${s.firstName} ${s.lastName} ce mois-ci.`);
  const err = takeSlot(c, `Entretien : ${s.firstName} ${s.lastName}`);
  if (err) throw new Error(err);
  st.lastMet[s.id] = c.world.currentDate;
  const name = `${s.firstName} ${s.lastName}`;
  if (role === 'DS' || role === 'COACH' || role === 'DAF') react(c, role, 3, 'Le président a pris le temps de l’écouter');
  else s.relation = Math.min(100, s.relation + 3);
  journalRecord(c, { kind: 'entretien', title: `Vous recevez ${name} (${ROLE_LABEL[role].toLowerCase()})`, actors: [name], causes: [], systems: ['staff'], effects: [{ system: 'staff', label: `${name} : relation`, delta: 3 }], certainty: 'fait', by: 'president' });
  return `${name} apprécie que vous ayez pris le temps.`;
}

export function runCommand(c: Career, cmd: SceneCommand): CommandResult {
  if (c.phase === 'ended') return { ok: false, message: 'La partie est terminée.', events: [] };
  const before = simOf(c).nextJournalId;
  let message: string;
  try {
    switch (cmd.kind) {
      case 'meet': message = meet(c, cmd.role); break;
      case 'study': message = studyBuilding(c, cmd.building, cmd.works); break;
      case 'fund': message = fundBuilding(c, cmd.building, cmd.works); break;
      case 'visit': message = visitWorks(c, cmd.building); break;
      case 'decide': {
        const err = decideDossier(c, cmd.dossierId, cmd.optionId);
        if (err) throw new Error(err);
        message = 'Décision prise.';
        break;
      }
    }
  } catch (e) {
    return { ok: false, message: (e as Error).message, events: [] };
  }
  const events = simOf(c).journal.filter((e) => e.id >= before);
  return { ok: true, message, events };
}

export const commandLabel = (cmd: SceneCommand): string =>
  cmd.kind === 'meet' ? `Recevoir : ${ROLE_LABEL[cmd.role]}` : cmd.kind === 'decide' ? 'Décision' : `${cmd.kind === 'study' ? 'Étude' : cmd.kind === 'fund' ? 'Financement' : 'Visite'} : ${BUILDING_LABEL[cmd.building]}`;
