/**
 * Sauvegarde locale sur l'appareil (IndexedDB) et export / import de fichier.
 *
 * - Plusieurs parties en parallèle (« emplacements »), chacune avec sa fiche (club, date de jeu, date réelle).
 * - Chaque sauvegarde est un JSON compressé (gzip) accompagné d'une somme de contrôle.
 * - Écriture sûre : la fiche et les données sont écrites dans UNE transaction IndexedDB,
 *   qui est atomique ; une coupure en pleine écriture laisse l'ancienne sauvegarde intacte.
 * - Points de restauration : copies datées de la sauvegarde, les 5 plus récents sont conservés.
 */
import { validateCareer, type Career } from '@president-fc/engine';
import { CorruptSaveError, decodeSave, encodeSave, parseExportFile } from './saveCodec.ts';

const DB_NAME = 'president-fc';
const DB_VERSION = 2;
const LEGACY = 'saves'; // version 1 : une seule partie, clé 'current'
const META = 'slots';
const DATA = 'data';
const SETTINGS = 'settings';
export const MAX_POINTS = 5;

export interface SlotMeta {
  slotId: string;
  clubId: string;
  clubName: string;
  color: string;
  presidentName: string;
  divisionName: string;
  gameDate: string;
  seasonYear: number;
  savedAt: string;
  /** Taille compressée de la dernière sauvegarde, en octets. */
  bytes: number;
}

interface DataRecord {
  bytes: Uint8Array;
  checksum: string;
  savedAt: string;
  gameDate: string;
  label: string;
}

export interface RestorePoint {
  key: string;
  savedAt: string;
  gameDate: string;
  label: string;
}

const currentKey = (slot: string) => `${slot}|current`;
const pointPrefix = (slot: string) => `${slot}|pt|`;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LEGACY)) db.createObjectStore(LEGACY);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      if (!db.objectStoreNames.contains(DATA)) db.createObjectStore(DATA);
      if (!db.objectStoreNames.contains(SETTINGS)) db.createObjectStore(SETTINGS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Stockage indisponible'));
    req.onblocked = () => reject(new Error('Fermez les autres onglets du jeu puis réessayez'));
  });
}

/** Exécute une transaction ; la promesse n'est tenue qu'une fois la transaction validée sur le disque. */
async function transact<T>(stores: string[], mode: IDBTransactionMode, run: (t: IDBTransaction) => Promise<T> | T): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(stores, mode, { durability: 'strict' } as IDBTransactionOptions);
      let value: T;
      t.oncomplete = () => resolve(value);
      t.onerror = () => reject(t.error ?? new Error('Erreur de sauvegarde'));
      t.onabort = () => reject(t.error ?? new Error('Sauvegarde annulée (espace insuffisant ?)'));
      Promise.resolve(run(t)).then(
        (v) => {
          value = v;
        },
        (e: unknown) => {
          try {
            t.abort();
          } catch {
            /* déjà terminée */
          }
          reject(e instanceof Error ? e : new Error(String(e)));
        },
      );
    });
  } finally {
    db.close();
  }
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('Erreur de lecture'));
  });
}

function metaOf(slotId: string, career: Career, savedAt: string, bytes: number): SlotMeta {
  const club = career.world.clubs[career.clubId]!;
  const div = career.world.divisions.find((d) => d.id === club.divisionId);
  return {
    slotId,
    clubId: club.id,
    clubName: club.name,
    color: club.colors[0],
    presidentName: career.presidentName,
    divisionName: div?.name ?? '',
    gameDate: career.world.currentDate,
    seasonYear: career.world.seasonYear,
    savedAt,
    bytes,
  };
}

export function newSlotId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Enregistre la partie dans son emplacement et en fait l'emplacement actif. */
export async function saveCareer(slotId: string, career: Career): Promise<SlotMeta> {
  // L'encodage (sérialisation + compression) se fait AVANT d'ouvrir la transaction,
  // qui ne doit pas attendre de tâche asynchrone extérieure à IndexedDB.
  const enc = await encodeSave(career);
  const savedAt = new Date().toISOString();
  const meta = metaOf(slotId, career, savedAt, enc.bytes.byteLength);
  const rec: DataRecord = { bytes: enc.bytes, checksum: enc.checksum, savedAt, gameDate: career.world.currentDate, label: 'Sauvegarde' };
  await transact([META, DATA, SETTINGS], 'readwrite', (t) => {
    t.objectStore(DATA).put(rec, currentKey(slotId));
    t.objectStore(META).put(meta, slotId);
    t.objectStore(SETTINGS).put(slotId, 'activeSlot');
  });
  return meta;
}

/** Copie la sauvegarde courante en point de restauration et ne garde que les plus récents. */
export async function createRestorePoint(slotId: string, label: string): Promise<void> {
  await transact([DATA], 'readwrite', async (t) => {
    const store = t.objectStore(DATA);
    const cur = (await req(store.get(currentKey(slotId)))) as DataRecord | undefined;
    if (!cur) return;
    const stamp = new Date().toISOString();
    store.put({ ...cur, label, savedAt: stamp } satisfies DataRecord, `${pointPrefix(slotId)}${stamp}`);
    const keys = (await req(store.getAllKeys(IDBKeyRange.bound(pointPrefix(slotId), `${pointPrefix(slotId)}￿`)))) as string[];
    keys.sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - MAX_POINTS))) store.delete(k);
  });
}

export async function listRestorePoints(slotId: string): Promise<RestorePoint[]> {
  return transact([DATA], 'readonly', async (t) => {
    const store = t.objectStore(DATA);
    const range = IDBKeyRange.bound(pointPrefix(slotId), `${pointPrefix(slotId)}￿`);
    const [keys, values] = await Promise.all([req(store.getAllKeys(range)), req(store.getAll(range))]);
    return (values as DataRecord[])
      .map((v, i) => ({ key: keys[i] as string, savedAt: v.savedAt, gameDate: v.gameDate, label: v.label }))
      .sort((a, b) => b.key.localeCompare(a.key));
  });
}

async function readRecord(key: string): Promise<DataRecord | undefined> {
  return transact([DATA], 'readonly', (t) => req(t.objectStore(DATA).get(key)) as Promise<DataRecord | undefined>);
}

async function decodeCareer(rec: DataRecord): Promise<Career> {
  return validateCareer(await decodeSave(rec.bytes, rec.checksum));
}

export interface LoadedCareer {
  slotId: string;
  savedAt: string;
  career: Career;
  /** Renseigné si la sauvegarde courante était endommagée et qu'un point de restauration a été repris. */
  recoveredFrom?: RestorePoint;
}

/** Charge une partie ; si la sauvegarde courante est endommagée, reprend le point de restauration valide le plus récent. */
export async function loadSlot(slotId: string): Promise<LoadedCareer> {
  const cur = await readRecord(currentKey(slotId));
  let firstError: unknown = cur ? null : new Error('Partie introuvable');
  if (cur) {
    try {
      return { slotId, savedAt: cur.savedAt, career: await decodeCareer(cur) };
    } catch (e) {
      firstError = e;
    }
  }
  for (const p of await listRestorePoints(slotId)) {
    const rec = await readRecord(p.key);
    if (!rec) continue;
    try {
      const career = await decodeCareer(rec);
      await saveCareer(slotId, career);
      return { slotId, savedAt: rec.savedAt, career, recoveredFrom: p };
    } catch {
      /* point suivant */
    }
  }
  throw firstError instanceof Error ? firstError : new CorruptSaveError();
}

export async function restorePoint(slotId: string, key: string): Promise<Career> {
  const rec = await readRecord(key);
  if (!rec) throw new Error('Point de restauration introuvable');
  const career = await decodeCareer(rec);
  await saveCareer(slotId, career);
  return career;
}

export async function listSlots(): Promise<SlotMeta[]> {
  const metas = await transact([META], 'readonly', (t) => req(t.objectStore(META).getAll()) as Promise<SlotMeta[]>);
  return metas.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function activeSlotId(): Promise<string | null> {
  const v = await transact([SETTINGS], 'readonly', (t) => req(t.objectStore(SETTINGS).get('activeSlot')) as Promise<string | undefined>);
  return v ?? null;
}

export async function deleteSlot(slotId: string): Promise<void> {
  await transact([META, DATA, SETTINGS], 'readwrite', async (t) => {
    t.objectStore(META).delete(slotId);
    t.objectStore(DATA).delete(IDBKeyRange.bound(`${slotId}|`, `${slotId}|￿`));
    const settings = t.objectStore(SETTINGS);
    if ((await req(settings.get('activeSlot'))) === slotId) settings.delete('activeSlot');
  });
}

/**
 * Reprend la sauvegarde de la version 1 (une seule partie, non compressée) dans un emplacement.
 * Renvoie l'identifiant du nouvel emplacement, ou null s'il n'y avait rien à reprendre.
 */
export async function migrateLegacySave(): Promise<string | null> {
  const old = await transact([LEGACY], 'readonly', (t) => req(t.objectStore(LEGACY).get('current')) as Promise<{ career: unknown } | undefined>);
  if (!old) return null;
  const career = validateCareer(old.career);
  const slotId = newSlotId();
  await saveCareer(slotId, career);
  await transact([LEGACY], 'readwrite', (t) => {
    t.objectStore(LEGACY).delete('current');
  });
  return slotId;
}

export interface StorageStatus {
  persisted: boolean;
  usage?: number;
  quota?: number;
}

/** Demande au navigateur de ne pas effacer les parties quand l'espace manque. */
export async function requestPersistence(): Promise<StorageStatus> {
  let persisted = false;
  try {
    persisted = (await navigator.storage?.persisted?.()) ?? false;
    if (!persisted) persisted = (await navigator.storage?.persist?.()) ?? false;
  } catch {
    persisted = false;
  }
  try {
    const est = await navigator.storage?.estimate?.();
    return { persisted, ...(est?.usage !== undefined ? { usage: est.usage } : {}), ...(est?.quota !== undefined ? { quota: est.quota } : {}) };
  } catch {
    return { persisted };
  }
}

export function exportFileName(career: Career): string {
  const club = career.world.clubs[career.clubId]!;
  return `president-fc-${club.shortName.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}-${career.world.currentDate}.json.gz`;
}

function shareable(file: File): boolean {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  return typeof nav.share === 'function' && (nav.canShare?.({ files: [file] }) ?? false);
}

/** Le partage de fichiers (Drive, e-mail, messagerie) est-il proposé par ce navigateur ? */
export function canShareFiles(): boolean {
  try {
    return shareable(new File(['x'], 'test.json.gz', { type: 'application/gzip' }));
  } catch {
    return false;
  }
}

/** Exporte la partie : téléchargement du fichier, ou envoi via le partage d'Android. */
export async function exportCareer(career: Career, mode: 'download' | 'share' = 'download'): Promise<void> {
  const { bytes } = await encodeSave(career);
  const name = exportFileName(career);
  const file = new File([bytes as BlobPart], name, { type: 'application/gzip' });
  if (mode === 'share' && shareable(file)) {
    try {
      await navigator.share({ files: [file], title: 'Sauvegarde Président FC' });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      // Partage refusé : on retombe sur le téléchargement.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function importCareerFile(file: File): Promise<Career> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return validateCareer(await parseExportFile(bytes));
}
