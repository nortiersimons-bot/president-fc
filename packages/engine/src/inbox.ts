/** Boîte de réception présidentielle. */
import type { IsoDate, World } from './world/types.ts';

export type InboxKind =
  | 'welcome' | 'result' | 'cup-draw' | 'cup-out' | 'injury' | 'suspension' | 'season-end' | 'info'
  | 'staff' | 'decision' | 'report' | 'news' | 'transfer' | 'finance';

export interface InboxMessage {
  id: string;
  date: IsoDate;
  kind: InboxKind;
  title: string;
  body: string;
  read: boolean;
  fixtureId?: string;
  /** Dossier de décision lié. */
  proposalId?: string;
  /** Dilemme lié (bloquant quand il touche un match à venir). */
  dilemmaId?: string;
  /** Un message bloquant doit être traité avant de pouvoir avancer le temps. */
  blocking?: boolean;
}

export interface HasInbox {
  world: World;
  inbox: InboxMessage[];
  nextMessageId: number;
}

/** Nombre maximal de messages conservés (les plus anciens lus disparaissent). */
const INBOX_LIMIT = 250;

export function postMessage(c: HasInbox, msg: Omit<InboxMessage, 'id' | 'date' | 'read'> & { date?: IsoDate }): InboxMessage {
  const full: InboxMessage = { id: `m${c.nextMessageId++}`, date: msg.date ?? c.world.currentDate, read: false, ...msg };
  c.inbox.unshift(full);
  if (c.inbox.length > INBOX_LIMIT) {
    // On ne supprime jamais un message bloquant ou non lu.
    for (let i = c.inbox.length - 1; i >= 0 && c.inbox.length > INBOX_LIMIT; i--) {
      const m = c.inbox[i]!;
      if (m.read && !m.blocking) c.inbox.splice(i, 1);
    }
  }
  return full;
}
