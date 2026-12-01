/**
 * Transformation immersive · commandes (docs/transformation/carte-systemes.md).
 *
 * Point d'entrée unique des gestes faits depuis une scène : une commande typée, validée et appliquée par les
 * fonctions existantes du moteur, qui renvoie un résultat explicite et les événements produits (les entrées du
 * journal créées par la commande, datées et reliées à leur cause). Une commande refusée ne change rien.
 */
import type { Career } from './career.ts';
import { bookMeeting, meetNow, promiseDecision } from './daily.ts';
import { BUILDING_LABEL, fundBuilding, studyBuilding, visitWorks } from './campus.ts';
import { ROLE_LABEL } from './staff/staff.ts';
import { decideDossier } from './sim/engine.ts';
import { simOf, type JournalEntry } from './sim/core.ts';
import type { SceneCommand } from './scene.ts';

export interface CommandResult { ok: boolean; message: string; events: JournalEntry[] }

export function runCommand(c: Career, cmd: SceneCommand): CommandResult {
  if (c.phase === 'ended') return { ok: false, message: 'La partie est terminée.', events: [] };
  const before = simOf(c).nextJournalId;
  let message: string;
  try {
    switch (cmd.kind) {
      case 'meet': message = meetNow(c, cmd.role); break;
      case 'book': message = bookMeeting(c, cmd.role); break;
      case 'promise': message = promiseDecision(c, cmd.role, cmd.dossierId); break;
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
  cmd.kind === 'meet' ? `Recevoir : ${ROLE_LABEL[cmd.role]}` : cmd.kind === 'book' ? `Rendez-vous : ${ROLE_LABEL[cmd.role]}` : cmd.kind === 'promise' ? `Promesse : ${ROLE_LABEL[cmd.role]}` : cmd.kind === 'decide' ? 'Décision' : `${cmd.kind === 'study' ? 'Étude' : cmd.kind === 'fund' ? 'Financement' : 'Visite'} : ${BUILDING_LABEL[cmd.building]}`;
