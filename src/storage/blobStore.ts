import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { BlobHash, CampaignDocument, CampaignId } from '../types/campaign';

const DB_NAME = 'tabletop-hermit-v2';
const DB_VERSION = 1;

export interface StoredBlobRecord {
  hash: BlobHash;
  bytes: Uint8Array;
  mimeType: string;
  fileName?: string;
}

export interface BlobPayload {
  bytes: Uint8Array;
  mimeType: string;
  fileName?: string;
}

export interface CampaignSummary {
  id: CampaignId;
  name: string;
  updatedAt: number;
}

interface TabletopHermitDB extends DBSchema {
  campaigns: {
    key: CampaignId;
    value: CampaignDocument;
  };
  blobs: {
    key: BlobHash;
    value: StoredBlobRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<TabletopHermitDB>> | null = null;

function getDb(): Promise<IDBPDatabase<TabletopHermitDB>> {
  if (!dbPromise) {
    dbPromise = openDB<TabletopHermitDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('campaigns')) {
          db.createObjectStore('campaigns', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('blobs')) {
          db.createObjectStore('blobs', { keyPath: 'hash' });
        }
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

/**
 * Computes the SHA-256 content hash of a byte payload as a 64-character lowercase hex string.
 */
export async function hashBytes(bytes: Uint8Array): Promise<BlobHash> {
  // Copy into a current-realm Uint8Array so Node webcrypto/jsdom never rejects cross-realm ArrayBufferViews.
  const normalized = new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', normalized);
  const view = new Uint8Array(digest);
  let hex = '';
  for (const byte of view) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Stores a binary payload in IndexedDB keyed by its SHA-256 hash, deduplicating identical content.
 */
export async function putBlob(
  bytes: Uint8Array,
  mimeType: string,
  fileName?: string,
): Promise<BlobHash> {
  const normalized = new Uint8Array(bytes);
  const hash = await hashBytes(normalized);
  const db = await getDb();

  const tx = db.transaction('blobs', 'readwrite');
  const existing = await tx.store.get(hash);
  if (!existing) {
    const record: StoredBlobRecord =
      fileName !== undefined
        ? { hash, bytes: normalized, mimeType, fileName }
        : { hash, bytes: normalized, mimeType };
    await tx.store.put(record);
  }
  await tx.done;

  return hash;
}

/**
 * Retrieves a binary payload and its metadata by SHA-256 hash, or null if not found.
 */
export async function getBlob(hash: BlobHash): Promise<BlobPayload | null> {
  const db = await getDb();
  const record = await db.get('blobs', hash);
  if (!record) {
    return null;
  }

  // Re-wrap in the current realm's Uint8Array for cross-realm equality safety in tests and consumers.
  const bytes = new Uint8Array(record.bytes);
  return record.fileName !== undefined
    ? { bytes, mimeType: record.mimeType, fileName: record.fileName }
    : { bytes, mimeType: record.mimeType };
}

/**
 * Saves or overwrites a CampaignDocument in IndexedDB keyed by doc.id.
 */
export async function saveCampaign(doc: CampaignDocument): Promise<void> {
  const db = await getDb();
  await db.put('campaigns', doc);
}

/**
 * Loads a CampaignDocument from IndexedDB by ID, or null if it does not exist.
 */
export async function loadCampaign(id: CampaignId): Promise<CampaignDocument | null> {
  const db = await getDb();
  return (await db.get('campaigns', id)) ?? null;
}

/**
 * Lists all saved campaigns ordered by most recently updated first.
 */
export async function listCampaigns(): Promise<CampaignSummary[]> {
  const db = await getDb();
  const docs = await db.getAll('campaigns');
  return docs
    .map((doc) => ({ id: doc.id, name: doc.name, updatedAt: doc.updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Deletes a campaign record from IndexedDB. Shared content-addressed blobs are left intact.
 */
export async function deleteCampaign(id: CampaignId): Promise<void> {
  const db = await getDb();
  await db.delete('campaigns', id);
}

function addHashIfPresent(target: Set<BlobHash>, hash: BlobHash | null | undefined): void {
  if (typeof hash === 'string' && hash.length > 0) {
    target.add(hash);
  }
}

/**
 * Collects every content-addressed BlobHash referenced anywhere inside a CampaignDocument.
 */
export function collectReferencedBlobHashes(doc: CampaignDocument): Set<BlobHash> {
  const hashes = new Set<BlobHash>();

  addHashIfPresent(hashes, doc.background?.blobHash);

  for (const asset of doc.assets) {
    addHashIfPresent(hashes, asset.blobHash);
  }

  for (const sheet of doc.characterSheets) {
    addHashIfPresent(hashes, sheet.blobHash);
  }

  for (const deck of doc.decks) {
    addHashIfPresent(hashes, deck.backBlobHash);
    for (const card of deck.cards) {
      addHashIfPresent(hashes, card.faceBlobHash);
    }
  }

  for (const drawn of doc.drawnCards) {
    addHashIfPresent(hashes, drawn.faceBlobHash);
    addHashIfPresent(hashes, drawn.backBlobHash);
  }

  for (const clip of doc.audioClips) {
    addHashIfPresent(hashes, clip.blobHash);
  }

  return hashes;
}
