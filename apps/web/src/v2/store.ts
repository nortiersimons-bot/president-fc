/**
 * Sauvegardes de la nouvelle partie (IndexedDB) : 3 emplacements, JSON compressé avec somme de contrôle.
 * Base séparée de l'ancienne version, qui reste jouable à part.
 */
import { validerPartie, type Partie } from '@president-fc/engine';
import { decodeSave, encodeSave, parseExportFile } from '../saveCodec.ts';

const DB = 'president-fc-v2';
const STORE = 'parties';
export const SLOTS = ['1', '2', '3'] as const;
export type SlotId = (typeof SLOTS)[number];

export interface SlotInfo {
  slot: SlotId;
  club: string;
  serie: string;
  date: string;
  couleurs: [string, string];
  savedAt: string;
}

interface Rec { info: SlotInfo; bytes: Uint8Array; checksum: string }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export function infoOf(slot: SlotId, p: Partie): SlotInfo {
  const c = p.pyramid.clubs[p.clubId]!;
  return { slot, club: c.name, serie: p.pyramid.series[p.seriesId]!.name, date: p.date, couleurs: c.colors, savedAt: new Date().toISOString() };
}

export async function savePartie(slot: SlotId, p: Partie): Promise<void> {
  const enc = await encodeSave(p);
  const rec: Rec = { info: infoOf(slot, p), bytes: enc.bytes, checksum: enc.checksum };
  await tx('readwrite', (s) => s.put(rec, slot));
  try { localStorage.setItem('pfc2-slot', slot); } catch { /* sans gravité */ }
}

export async function loadPartie(slot: SlotId): Promise<Partie | null> {
  const rec = (await tx('readonly', (s) => s.get(slot))) as Rec | undefined;
  if (!rec) return null;
  return validerPartie(await decodeSave(rec.bytes, rec.checksum));
}

export async function listSlots(): Promise<SlotInfo[]> {
  const out: SlotInfo[] = [];
  for (const slot of SLOTS) {
    const rec = (await tx('readonly', (s) => s.get(slot))) as Rec | undefined;
    if (rec) out.push(rec.info);
  }
  return out;
}

export async function deleteSlot(slot: SlotId): Promise<void> {
  await tx('readwrite', (s) => s.delete(slot));
}

export function lastSlot(): SlotId | null {
  try {
    const v = localStorage.getItem('pfc2-slot');
    return (SLOTS as readonly string[]).includes(v ?? '') ? (v as SlotId) : null;
  } catch {
    return null;
  }
}

export async function exportPartie(p: Partie): Promise<Blob> {
  const enc = await encodeSave(p);
  return new Blob([enc.bytes as BlobPart], { type: 'application/gzip' });
}

export async function importPartie(file: File): Promise<Partie> {
  return validerPartie(await parseExportFile(new Uint8Array(await file.arrayBuffer())));
}
