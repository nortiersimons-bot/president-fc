import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { CorruptSaveError, checksum, decodeSave, encodeSave, isGzip, parseExportFile } from './saveCodec.ts';

const sample = { schemaVersion: 3, name: 'Standard de Liège', list: Array.from({ length: 500 }, (_, i) => ({ i, v: `é${i}` })) };

test('aller-retour compressé avec somme de contrôle', async () => {
  const enc = await encodeSave(sample);
  assert.ok(isGzip(enc.bytes));
  assert.ok(enc.bytes.byteLength < enc.rawSize / 3);
  assert.deepEqual(await decodeSave(enc.bytes, enc.checksum), sample);
});

test('refuse une sauvegarde modifiée ou tronquée', async () => {
  const enc = await encodeSave(sample);
  await assert.rejects(decodeSave(enc.bytes, '00000000'), CorruptSaveError);
  await assert.rejects(decodeSave(enc.bytes.slice(0, enc.bytes.length - 20), enc.checksum), CorruptSaveError);
});

test('la somme de contrôle change avec le contenu', () => {
  assert.notEqual(checksum('{"a":1}'), checksum('{"a":2}'));
  assert.equal(checksum('abc'), checksum('abc'));
});

test('lit les exports compressés et les anciens exports JSON', async () => {
  const text = JSON.stringify(sample);
  assert.deepEqual(await parseExportFile(new TextEncoder().encode(text)), sample);
  assert.deepEqual(await parseExportFile(new Uint8Array(gzipSync(text))), sample);
  await assert.rejects(parseExportFile(new TextEncoder().encode('pas une sauvegarde')), /pas une sauvegarde/);
});
