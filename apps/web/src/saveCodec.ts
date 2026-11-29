/**
 * Encodage des sauvegardes : JSON compressé (gzip) + somme de contrôle.
 * Module sans dépendance au navigateur au-delà des API standard (CompressionStream),
 * pour pouvoir être testé sous Node.
 */

/** Somme de contrôle FNV-1a 32 bits sur le texte JSON, en hexadécimal. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function gzip(text: string): Promise<Uint8Array> {
  return pipe(new TextEncoder().encode(text), new CompressionStream('gzip'));
}

export async function gunzip(bytes: Uint8Array): Promise<string> {
  return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip')));
}

export function isGzip(bytes: Uint8Array): boolean {
  return bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export interface EncodedSave {
  bytes: Uint8Array;
  checksum: string;
  /** Taille du JSON avant compression, en octets (approximation par caractères). */
  rawSize: number;
}

export async function encodeSave(data: unknown): Promise<EncodedSave> {
  const text = JSON.stringify(data);
  return { bytes: await gzip(text), checksum: checksum(text), rawSize: text.length };
}

export class CorruptSaveError extends Error {
  constructor(message = 'Sauvegarde endommagée') {
    super(message);
    this.name = 'CorruptSaveError';
  }
}

/** Décode une sauvegarde et vérifie sa somme de contrôle. */
export async function decodeSave(bytes: Uint8Array, expected: string): Promise<unknown> {
  let text: string;
  try {
    text = await gunzip(bytes);
  } catch {
    throw new CorruptSaveError('Sauvegarde illisible (décompression impossible)');
  }
  if (checksum(text) !== expected) throw new CorruptSaveError('Sauvegarde endommagée (somme de contrôle incorrecte)');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new CorruptSaveError('Sauvegarde endommagée (contenu illisible)');
  }
}

/** Lit un fichier exporté : JSON compressé (.json.gz) ou JSON brut (anciens exports). */
export async function parseExportFile(bytes: Uint8Array): Promise<unknown> {
  let text: string;
  if (isGzip(bytes)) {
    try {
      text = await gunzip(bytes);
    } catch {
      throw new Error('Fichier compressé illisible');
    }
  } else {
    text = new TextDecoder().decode(bytes);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('Ce fichier n’est pas une sauvegarde Président FC');
  }
}
