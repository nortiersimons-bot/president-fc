/**
 * Sauvegarde locale sur l'appareil (IndexedDB) et export / import de fichier.
 * Une seule partie en cours, enregistrée automatiquement après chaque avancée du temps.
 */
import { validateCareer, type Career } from '@president-fc/engine';

const DB_NAME = 'president-fc';
const STORE = 'saves';
const SLOT = 'current';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Stockage indisponible'));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = run(t.objectStore(STORE));
        t.oncomplete = () => {
          db.close();
          resolve(req.result);
        };
        t.onerror = () => {
          db.close();
          reject(t.error ?? new Error('Erreur de sauvegarde'));
        };
        t.onabort = () => {
          db.close();
          reject(t.error ?? new Error('Sauvegarde annulée (espace insuffisant ?)'));
        };
      }),
  );
}

export interface SaveRecord {
  savedAt: string;
  career: Career;
}

export async function saveCareer(career: Career): Promise<void> {
  // IndexedDB copie l'objet au moment de l'appel : la partie peut continuer à évoluer ensuite.
  await tx('readwrite', (s) => s.put({ savedAt: new Date().toISOString(), career } satisfies SaveRecord, SLOT));
}

export async function loadCareer(): Promise<SaveRecord | null> {
  const rec = (await tx('readonly', (s) => s.get(SLOT))) as SaveRecord | undefined;
  if (!rec) return null;
  return { savedAt: rec.savedAt, career: validateCareer(rec.career) };
}

export async function deleteCareer(): Promise<void> {
  await tx('readwrite', (s) => s.delete(SLOT));
}

/** Demande au navigateur de ne pas effacer la sauvegarde quand l'espace manque. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export function exportCareer(career: Career): void {
  const club = career.world.clubs[career.clubId]!;
  const blob = new Blob([JSON.stringify(career)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `president-fc-${club.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${career.world.currentDate}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function importCareerFile(file: File): Promise<Career> {
  const text = await file.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Ce fichier n’est pas une sauvegarde Président FC');
  }
  return validateCareer(data);
}
