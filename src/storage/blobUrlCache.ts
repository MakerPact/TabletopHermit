import { useEffect, useState } from 'react';
import type { BlobHash } from '../types/campaign';
import { getBlob } from './blobStore';

interface CacheEntry {
  url: string;
  refCount: number;
}

const urlCache = new Map<BlobHash, CacheEntry>();
const pendingLoads = new Map<BlobHash, Promise<string | null>>();

/**
 * Acquires a ref-counted ObjectURL for a SHA-256 BlobHash from IndexedDB.
 * Callers must pair every resolved non-null acquire with `releaseBlobUrl(hash)`.
 */
export async function acquireBlobUrl(hash: BlobHash): Promise<string | null> {
  const existing = urlCache.get(hash);
  if (existing) {
    existing.refCount += 1;
    return existing.url;
  }

  let pending = pendingLoads.get(hash);
  if (!pending) {
    pending = getBlob(hash)
      .then((payload) => {
        if (!payload) return null;
        const blob = new Blob([new Uint8Array(payload.bytes)], {
          type: payload.mimeType || 'application/octet-stream',
        });
        const url = URL.createObjectURL(blob);
        urlCache.set(hash, { url, refCount: 0 });
        return url;
      })
      .finally(() => {
        pendingLoads.delete(hash);
      });
    pendingLoads.set(hash, pending);
  }

  const url = await pending;
  if (!url) return null;

  const entry = urlCache.get(hash);
  if (entry) {
    entry.refCount += 1;
    return entry.url;
  }
  // Entry was evicted while awaiting; recreate safely.
  urlCache.set(hash, { url, refCount: 1 });
  return url;
}

/**
 * Decrements the ref-count for a BlobHash and revokes its ObjectURL once unused.
 */
export function releaseBlobUrl(hash: BlobHash): void {
  const entry = urlCache.get(hash);
  if (!entry) return;
  entry.refCount -= 1;
  if (entry.refCount <= 0) {
    urlCache.delete(hash);
    URL.revokeObjectURL(entry.url);
  }
}

/**
 * React hook returning a live ObjectURL for a BlobHash, automatically managing
 * acquire/release lifecycle across hash changes and unmounts.
 */
export function useBlobUrl(hash: BlobHash | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (hash ? urlCache.get(hash)?.url ?? null : null));

  useEffect(() => {
    if (!hash) {
      setUrl(null);
      return;
    }

    let cancelled = false;
    let acquired = false;

    void acquireBlobUrl(hash).then((resolved) => {
      if (cancelled) {
        if (resolved) releaseBlobUrl(hash);
        return;
      }
      if (resolved) {
        acquired = true;
      }
      setUrl(resolved);
    });

    return () => {
      cancelled = true;
      if (acquired) {
        releaseBlobUrl(hash);
      }
    };
  }, [hash]);

  return url;
}
