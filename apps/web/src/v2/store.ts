/**
 * Sauvegardes de la nouvelle partie (IndexedDB) : 5 emplacements nommés, JSON compressé avec somme de contrôle.
 * Une partie n'en remplace jamais une autre sans confirmation, et la partie remplacée est gardée en copie de secours.
 * Base séparée de l'ancienne version, qui reste jouable à part.
 */
import { rattraperAcquis, validerPartie, type Partie } from '@president-fc/engine';
import { decodeSave, encodeSave, parseExportFile } from '../saveCodec.ts';

const DB = 'president-fc-v2';
const STORE = 'parties';
export const SLOTS = ['1', '2', '3', '4', '5'] as const;
const SECOURS = 'secours';
export type SlotId = (typeof SLOTS)[number];

export interface SlotInfo {
  slot: SlotId;
  club: string;
  serie: string;
  date: string;
  couleurs: [string, string];
  motif?: import('@president-fc/engine').MotifEcusson;
  savedAt: string;
  /** Nom donné par le joueur (le nom du club par défaut). */
  nom?: string;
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
  return { slot, club: c.name, serie: p.pyramid.series[p.seriesId]!.name, date: p.date, couleurs: c.colors, ...(p.identite ? { motif: p.identite.motif } : {}), savedAt: new Date().toISOString() };
}

export async function savePartie(slot: SlotId, p: Partie): Promise<void> {
  const enc = await encodeSave(p);
  const avant = (await tx('readonly', (s) => s.get(slot))) as Rec | undefined;
  const info = infoOf(slot, p);
  if (avant?.info.nom && avant.info.club === info.club) info.nom = avant.info.nom;
  const rec: Rec = { info, bytes: enc.bytes, checksum: enc.checksum };
  await tx('readwrite', (s) => s.put(rec, slot));
  try { localStorage.setItem('pfc2-slot', slot); } catch { /* sans gravité */ }
}

/** Une partie relue : vérifiée, et ce que le président avait décidé avant que ces choses existent apparaît dès l'ouverture. */
function ouvrir(brut: unknown): Partie {
  const p = validerPartie(brut);
  rattraperAcquis(p);
  return p;
}

export async function loadPartie(slot: SlotId): Promise<Partie | null> {
  const rec = (await tx('readonly', (s) => s.get(slot))) as Rec | undefined;
  if (!rec) return null;
  return ouvrir(await decodeSave(rec.bytes, rec.checksum));
}

export async function listSlots(): Promise<SlotInfo[]> {
  const out: SlotInfo[] = [];
  for (const slot of SLOTS) {
    const rec = (await tx('readonly', (s) => s.get(slot))) as Rec | undefined;
    if (rec) out.push(rec.info);
  }
  return out;
}

/** Avant de remplacer ou de supprimer un emplacement, sa partie est gardée en copie de secours (une seule). */
async function garderSecours(slot: SlotId): Promise<void> {
  const rec = (await tx('readonly', (s) => s.get(slot))) as Rec | undefined;
  if (rec) await tx('readwrite', (s) => s.put(rec, SECOURS));
}

export async function deleteSlot(slot: SlotId): Promise<void> {
  await garderSecours(slot);
  await tx('readwrite', (s) => s.delete(slot));
}

/** Remplace (après confirmation) la partie d'un emplacement ; l'ancienne devient la copie de secours. */
export async function remplacerSlot(slot: SlotId, p: Partie): Promise<void> {
  await garderSecours(slot);
  await tx('readwrite', (s) => s.delete(slot));
  await savePartie(slot, p);
}

export async function renommerSlot(slot: SlotId, nom: string): Promise<void> {
  const rec = (await tx('readonly', (s) => s.get(slot))) as Rec | undefined;
  if (!rec) return;
  const n = nom.trim().slice(0, 40);
  if (n) rec.info.nom = n; else delete rec.info.nom;
  await tx('readwrite', (s) => s.put(rec, slot));
}

export async function infoSecours(): Promise<SlotInfo | null> {
  const rec = (await tx('readonly', (s) => s.get(SECOURS))) as Rec | undefined;
  return rec?.info ?? null;
}

export async function loadSecours(): Promise<Partie | null> {
  const rec = (await tx('readonly', (s) => s.get(SECOURS))) as Rec | undefined;
  if (!rec) return null;
  return ouvrir(await decodeSave(rec.bytes, rec.checksum));
}

export function emplacementLibre(slots: SlotInfo[]): SlotId | null {
  return SLOTS.find((s) => !slots.some((x) => x.slot === s)) ?? null;
}

export const nomSlot = (s: SlotInfo) => s.nom || s.club;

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
  return ouvrir(await parseExportFile(new Uint8Array(await file.arrayBuffer())));
}
