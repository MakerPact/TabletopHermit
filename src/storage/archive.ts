import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { BlobHash, CampaignDocument } from '../types/campaign';
import {
  collectReferencedBlobHashes,
  getBlob,
  hashBytes,
  putBlob,
  saveCampaign,
} from './blobStore';

interface BlobManifestEntry {
  mimeType: string;
  fileName?: string;
}

type BlobManifest = Record<BlobHash, BlobManifestEntry>;

interface ValidatedBlobImport {
  bytes: Uint8Array;
  mimeType: string;
  fileName?: string;
}

/**
 * Typed error thrown when exporting or importing a .hermit campaign archive fails validation or I/O.
 */
export class ArchiveError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ArchiveError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isNullableNonEmptyString(value: unknown): boolean {
  return value === null || isNonEmptyString(value);
}

function assertPlainObject(value: unknown, message: string): asserts value is Record<string, unknown> {
  if (!isPlainObject(value)) {
    throw new ArchiveError(message);
  }
}

function assertArray(value: unknown, message: string): asserts value is unknown[] {
  if (!Array.isArray(value)) {
    throw new ArchiveError(message);
  }
}

function validateBlobRefItems(
  items: unknown,
  label: string,
  checkItem: (item: Record<string, unknown>) => boolean,
): void {
  assertArray(items, `Invalid campaign schema: "${label}" must be an array`);
  for (const item of items) {
    if (!isPlainObject(item) || !checkItem(item)) {
      throw new ArchiveError(`Invalid campaign schema: malformed entry in "${label}"`);
    }
  }
}

function validateCampaignDocument(raw: unknown): CampaignDocument {
  assertPlainObject(raw, 'Invalid campaign schema: campaign.json must be a JSON object');

  if (raw.schemaVersion !== 2) {
    throw new ArchiveError(
      `Unsupported campaign schemaVersion: expected 2, got ${String(raw.schemaVersion)}`,
    );
  }
  if (!isNonEmptyString(raw.id) || typeof raw.name !== 'string') {
    throw new ArchiveError('Invalid campaign schema: missing campaign id or name');
  }
  if (!isFiniteNumber(raw.createdAt) || !isFiniteNumber(raw.updatedAt)) {
    throw new ArchiveError('Invalid campaign schema: invalid timestamps');
  }

  assertPlainObject(raw.viewport, 'Invalid campaign schema: invalid viewport');
  if (
    !isFiniteNumber(raw.viewport.x) ||
    !isFiniteNumber(raw.viewport.y) ||
    !isFiniteNumber(raw.viewport.scale)
  ) {
    throw new ArchiveError('Invalid campaign schema: invalid viewport coordinates');
  }

  assertPlainObject(raw.bookmarks, 'Invalid campaign schema: invalid bookmarks');
  assertPlainObject(raw.grid, 'Invalid campaign schema: invalid grid settings');
  assertPlainObject(raw.background, 'Invalid campaign schema: invalid background settings');
  if (!isNullableNonEmptyString(raw.background.blobHash)) {
    throw new ArchiveError('Invalid campaign schema: invalid background blobHash');
  }

  assertArray(raw.layers, 'Invalid campaign schema: layers must be an array');
  if (typeof raw.activeLayerId !== 'string') {
    throw new ArchiveError('Invalid campaign schema: invalid activeLayerId');
  }

  assertArray(raw.drawings, 'Invalid campaign schema: drawings must be an array');
  assertArray(raw.stickyNotes, 'Invalid campaign schema: stickyNotes must be an array');
  assertArray(raw.trackers, 'Invalid campaign schema: trackers must be an array');
  assertArray(raw.journal, 'Invalid campaign schema: journal must be an array');
  if (typeof raw.journalAutoLog !== 'boolean') {
    throw new ArchiveError('Invalid campaign schema: journalAutoLog must be a boolean');
  }
  if (!isNullableNonEmptyString(raw.activeCharacterSheetId)) {
    throw new ArchiveError('Invalid campaign schema: invalid activeCharacterSheetId');
  }
  if (raw.sheetMode !== 'edit' && raw.sheetMode !== 'play') {
    throw new ArchiveError('Invalid campaign schema: sheetMode must be "edit" or "play"');
  }

  validateBlobRefItems(raw.assets, 'assets', (a) => isNonEmptyString(a.blobHash));
  validateBlobRefItems(raw.characterSheets, 'characterSheets', (s) => isNonEmptyString(s.blobHash));
  if (raw.modularSheets !== undefined) {
    assertArray(raw.modularSheets, 'Invalid campaign schema: modularSheets must be an array');
  }
  validateBlobRefItems(
    raw.decks,
    'decks',
    (d) =>
      isNullableNonEmptyString(d.backBlobHash) &&
      Array.isArray(d.cards) &&
      d.cards.every((c) => isPlainObject(c) && isNonEmptyString(c.faceBlobHash)),
  );
  validateBlobRefItems(
    raw.drawnCards,
    'drawnCards',
    (c) => isNonEmptyString(c.faceBlobHash) && isNullableNonEmptyString(c.backBlobHash),
  );
  validateBlobRefItems(raw.audioClips, 'audioClips', (a) => isNonEmptyString(a.blobHash));

  assertPlainObject(raw.dice, 'Invalid campaign schema: invalid dice state');
  assertArray(raw.dice.history, 'Invalid campaign schema: invalid dice.history');
  assertArray(raw.dice.presets, 'Invalid campaign schema: invalid dice.presets');

  assertPlainObject(raw.tables, 'Invalid campaign schema: invalid tables state');
  assertArray(raw.tables.custom, 'Invalid campaign schema: invalid tables.custom');
  assertArray(raw.tables.favorites, 'Invalid campaign schema: invalid tables.favorites');
  assertArray(raw.tables.combiners, 'Invalid campaign schema: invalid tables.combiners');

  assertPlainObject(raw.oracle, 'Invalid campaign schema: invalid oracle state');
  assertArray(raw.oracle.threads, 'Invalid campaign schema: invalid oracle.threads');
  assertArray(raw.oracle.characters, 'Invalid campaign schema: invalid oracle.characters');
  assertArray(raw.oracle.keyedScenes, 'Invalid campaign schema: invalid oracle.keyedScenes');
  assertArray(raw.oracle.history, 'Invalid campaign schema: invalid oracle.history');

  if (!isFiniteNumber(raw.zCounter)) {
    throw new ArchiveError('Invalid campaign schema: invalid zCounter');
  }

  return raw as unknown as CampaignDocument;
}

function parseManifest(rawBytes: Uint8Array | undefined): BlobManifest {
  const manifest: BlobManifest = Object.create(null) as BlobManifest;
  if (!rawBytes) {
    return manifest;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(new Uint8Array(rawBytes)));
  } catch (err) {
    throw new ArchiveError('Invalid blobs/manifest.json: malformed JSON', { cause: err });
  }

  assertPlainObject(parsed, 'Invalid blobs/manifest.json: expected an object');

  for (const [hash, entry] of Object.entries(parsed)) {
    if (!isPlainObject(entry) || typeof entry.mimeType !== 'string') {
      throw new ArchiveError(`Invalid blobs/manifest.json entry for "${hash}"`);
    }
    if (entry.fileName !== undefined && typeof entry.fileName !== 'string') {
      throw new ArchiveError(`Invalid blobs/manifest.json fileName for "${hash}"`);
    }
    manifest[hash] =
      entry.fileName !== undefined
        ? { mimeType: entry.mimeType, fileName: entry.fileName }
        : { mimeType: entry.mimeType };
  }

  return manifest;
}

/**
 * Packages a CampaignDocument and all of its referenced binary blobs into a .hermit ZIP archive.
 */
export async function exportCampaignArchive(doc: CampaignDocument): Promise<Uint8Array> {
  const referencedHashes = collectReferencedBlobHashes(doc);
  const manifest: BlobManifest = {};
  const files: Record<string, Uint8Array> = {
    'campaign.json': new Uint8Array(strToU8(JSON.stringify(doc))),
  };

  for (const hash of referencedHashes) {
    const blob = await getBlob(hash);
    if (!blob) {
      throw new ArchiveError(`Cannot export campaign: missing referenced blob "${hash}"`);
    }
    manifest[hash] =
      blob.fileName !== undefined
        ? { mimeType: blob.mimeType, fileName: blob.fileName }
        : { mimeType: blob.mimeType };
    files[`blobs/${hash}.bin`] = new Uint8Array(blob.bytes);
  }

  files['blobs/manifest.json'] = new Uint8Array(strToU8(JSON.stringify(manifest)));

  try {
    return new Uint8Array(zipSync(files));
  } catch (err) {
    throw new ArchiveError('Failed to package .hermit ZIP archive', { cause: err });
  }
}

/**
 * Validates and imports a .hermit ZIP archive into IndexedDB.
 *
 * Validation runs completely before any IndexedDB writes so failed imports never mutate stored data.
 * On a campaign-id collision, importing intentionally overwrites the existing campaign record.
 */
export async function importCampaignArchive(zipBytes: Uint8Array): Promise<CampaignDocument> {
  const normalizedZip = new Uint8Array(zipBytes);
  if (normalizedZip.byteLength === 0) {
    throw new ArchiveError('Invalid .hermit archive: empty payload');
  }

  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(normalizedZip);
  } catch (err) {
    throw new ArchiveError('Invalid .hermit ZIP archive', { cause: err });
  }

  const campaignBytes = entries['campaign.json'];
  if (!campaignBytes) {
    throw new ArchiveError('Invalid .hermit archive: missing campaign.json');
  }

  let parsedCampaign: unknown;
  try {
    parsedCampaign = JSON.parse(strFromU8(new Uint8Array(campaignBytes)));
  } catch (err) {
    throw new ArchiveError('Invalid campaign.json: malformed JSON', { cause: err });
  }

  const doc = validateCampaignDocument(parsedCampaign);
  const manifest = parseManifest(entries['blobs/manifest.json']);
  const referencedHashes = collectReferencedBlobHashes(doc);

  const blobsToPersist: ValidatedBlobImport[] = [];
  for (const hash of referencedHashes) {
    const rawBlobBytes = entries[`blobs/${hash}.bin`];
    if (!rawBlobBytes) {
      throw new ArchiveError(`Invalid .hermit archive: missing blob "blobs/${hash}.bin"`);
    }

    const blobBytes = new Uint8Array(rawBlobBytes);
    const actualHash = await hashBytes(blobBytes);
    if (actualHash !== hash) {
      throw new ArchiveError(
        `Corrupted blob "${hash}": SHA-256 mismatch (got "${actualHash}")`,
      );
    }

    const meta = manifest[hash];
    const mimeType = meta?.mimeType ?? 'application/octet-stream';
    blobsToPersist.push(
      meta?.fileName !== undefined
        ? { bytes: blobBytes, mimeType, fileName: meta.fileName }
        : { bytes: blobBytes, mimeType },
    );
  }

  // Persist only after full validation succeeds so failed imports never modify IndexedDB.
  for (const blob of blobsToPersist) {
    await putBlob(blob.bytes, blob.mimeType, blob.fileName);
  }

  // Intentional policy: importing an archive with an existing campaign id overwrites that campaign.
  await saveCampaign(doc);

  return doc;
}
