import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import {
  hashBytes,
  putBlob,
  getBlob,
  saveCampaign,
  loadCampaign,
  listCampaigns,
  deleteCampaign,
  collectReferencedBlobHashes,
} from '../../src/storage/blobStore';
import {
  exportCampaignArchive,
  importCampaignArchive,
  ArchiveError,
} from '../../src/storage/archive';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('blobStore & .hermit archive', () => {
  beforeEach(async () => {
    const existing = await listCampaigns();
    for (const item of existing) {
      await deleteCampaign(item.id);
    }
  });

  it('deduplicates identical binary payloads by SHA-256 hash', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const h1 = await putBlob(bytes, 'application/pdf', 'mythic.pdf');
    const h2 = await putBlob(bytes, 'application/pdf', 'mythic-copy.pdf');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    const loaded = await getBlob(h1);
    expect(loaded?.bytes).toEqual(bytes);
    expect(loaded?.mimeType).toBe('application/pdf');
  });

  it('round-trips a campaign and its referenced blobs through a .hermit ZIP archive', async () => {
    const imgBytes = new Uint8Array([137, 80, 78, 71]);
    const hash = await putBlob(imgBytes, 'image/png', 'map.png');
    const doc = createDefaultCampaign('Starforged');
    doc.background.blobHash = hash;
    await saveCampaign(doc);

    const archive = await exportCampaignArchive(doc);
    const restored = await importCampaignArchive(archive);
    expect(restored.name).toBe('Starforged');
    expect(restored.background.blobHash).toBe(hash);
    expect((await getBlob(hash))?.bytes).toEqual(imgBytes);
    expect((await listCampaigns()).some((c) => c.id === doc.id)).toBe(true);
  });

  it('rejects corrupted or non-ZIP files with ArchiveError without clobbering existing campaigns', async () => {
    const existing = createDefaultCampaign('Keep Me');
    await saveCampaign(existing);
    await expect(importCampaignArchive(new Uint8Array([9, 9, 9, 9]))).rejects.toThrow(ArchiveError);
    expect((await loadCampaign(existing.id))?.name).toBe('Keep Me');
  });

  it('computes deterministic lowercase 64-char SHA-256 hex hashes and returns null for missing blobs', async () => {
    const a = new Uint8Array([10, 20, 30]);
    const b = new Uint8Array([10, 20, 31]);
    const ha = await hashBytes(a);
    const hb = await hashBytes(b);
    expect(ha).toMatch(/^[0-9a-f]{64}$/);
    expect(hb).toMatch(/^[0-9a-f]{64}$/);
    expect(ha).not.toBe(hb);
    expect(await getBlob('0'.repeat(64))).toBeNull();
  });

  it('supports campaign CRUD: save, load, list, and delete', async () => {
    const c1 = createDefaultCampaign('Alpha', 'camp-alpha');
    c1.updatedAt = 1000;
    const c2 = createDefaultCampaign('Beta', 'camp-beta');
    c2.updatedAt = 2000;

    await saveCampaign(c1);
    await saveCampaign(c2);

    const list = await listCampaigns();
    expect(list).toHaveLength(2);
    expect(list[0]).toEqual({ id: 'camp-beta', name: 'Beta', updatedAt: 2000 });
    expect(list[1]).toEqual({ id: 'camp-alpha', name: 'Alpha', updatedAt: 1000 });

    expect((await loadCampaign('camp-alpha'))?.name).toBe('Alpha');
    expect(await loadCampaign('non-existent')).toBeNull();

    await deleteCampaign('camp-alpha');
    expect(await loadCampaign('camp-alpha')).toBeNull();
    expect((await listCampaigns()).map((c) => c.id)).toEqual(['camp-beta']);
  });

  it('collectReferencedBlobHashes walks background, assets, sheets, decks, drawnCards, and audioClips safely', () => {
    const doc = createDefaultCampaign('All Blobs');
    doc.background.blobHash = null;
    expect(collectReferencedBlobHashes(doc).size).toBe(0);

    doc.background.blobHash = '1'.repeat(64);
    doc.assets.push(
      {
        id: 'img-1',
        kind: 'image',
        role: 'map',
        title: 'Battlemap',
        blobHash: '2'.repeat(64),
        layerId: doc.layers[0]!.id,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        zIndex: 1,
        locked: false,
      },
      {
        id: 'pdf-1',
        kind: 'pdf',
        title: 'Rules',
        blobHash: '3'.repeat(64),
        layerId: doc.layers[0]!.id,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        zIndex: 2,
        locked: false,
        pageCount: 10,
        currentPage: 1,
        bookmarks: [],
        lockAsMap: false,
      },
    );
    doc.characterSheets.push({
      id: 'sheet-1',
      name: 'PC',
      blobHash: '4'.repeat(64),
      sourceType: 'pdf',
      pdfPage: 1,
      x: 0,
      y: 0,
      width: 200,
      height: 300,
      zIndex: 3,
      layerId: doc.layers[2]!.id,
      fields: [],
    });
    doc.decks.push(
      {
        id: 'deck-1',
        name: 'Tarot',
        backBlobHash: '5'.repeat(64),
        cards: [
          { id: 'c1', name: 'Fool', faceBlobHash: '6'.repeat(64) },
          { id: 'c2', name: 'Magician', faceBlobHash: '7'.repeat(64) },
        ],
        drawPile: ['c1', 'c2'],
        discardPile: [],
        layerId: doc.layers[2]!.id,
        x: 0,
        y: 0,
        width: 60,
        height: 90,
        zIndex: 4,
      },
      {
        id: 'deck-2',
        name: 'No Back',
        backBlobHash: null,
        cards: [{ id: 'c3', name: 'Ace', faceBlobHash: '6'.repeat(64) }],
        drawPile: ['c3'],
        discardPile: [],
        layerId: doc.layers[2]!.id,
        x: 0,
        y: 0,
        width: 60,
        height: 90,
        zIndex: 5,
      },
    );
    doc.drawnCards.push({
      id: 'drawn-1',
      deckId: 'deck-deleted',
      cardId: 'c9',
      name: 'Orphaned Card',
      faceBlobHash: '8'.repeat(64),
      backBlobHash: '9'.repeat(64),
      layerId: doc.layers[2]!.id,
      x: 10,
      y: 10,
      width: 60,
      height: 90,
      zIndex: 6,
      faceUp: true,
      rotation: 0,
      locked: false,
    });
    doc.audioClips.push({
      id: 'aud-1',
      title: 'Session Log',
      blobHash: 'a'.repeat(64),
      mimeType: 'audio/webm',
      durationMs: 1200,
      createdAt: 1700000000000,
    });

    const hashes = collectReferencedBlobHashes(doc);
    expect(hashes).toEqual(
      new Set([
        '1'.repeat(64),
        '2'.repeat(64),
        '3'.repeat(64),
        '4'.repeat(64),
        '5'.repeat(64),
        '6'.repeat(64),
        '7'.repeat(64),
        '8'.repeat(64),
        '9'.repeat(64),
        'a'.repeat(64),
      ]),
    );
  });

  it('round-trips every referenced asset category and preserves fileName and mimeType in manifest', async () => {
    const bgBytes = new Uint8Array([1, 1, 1]);
    const pdfBytes = new Uint8Array([37, 80, 68, 70]);
    const audioBytes = new Uint8Array([82, 73, 70, 70]);

    const bgHash = await putBlob(bgBytes, 'image/webp', 'table.webp');
    const pdfHash = await putBlob(pdfBytes, 'application/pdf', 'sheet.pdf');
    const audioHash = await putBlob(audioBytes, 'audio/ogg', 'rec.ogg');

    const doc = createDefaultCampaign('Rich Campaign', 'rich-camp');
    doc.background.blobHash = bgHash;
    doc.characterSheets.push({
      id: 'cs-1',
      name: 'Hero',
      blobHash: pdfHash,
      sourceType: 'pdf',
      pdfPage: 1,
      x: 0,
      y: 0,
      width: 400,
      height: 600,
      zIndex: 2,
      layerId: doc.layers[2]!.id,
      fields: [],
    });
    doc.audioClips.push({
      id: 'au-1',
      title: 'Note',
      blobHash: audioHash,
      mimeType: 'audio/ogg',
      durationMs: 500,
      createdAt: 1700000000000,
    });

    const archive = await exportCampaignArchive(doc);
    const imported = await importCampaignArchive(archive);

    expect(imported).toEqual(doc);
    expect(await getBlob(bgHash)).toEqual({ bytes: bgBytes, mimeType: 'image/webp', fileName: 'table.webp' });
    expect(await getBlob(pdfHash)).toEqual({ bytes: pdfBytes, mimeType: 'application/pdf', fileName: 'sheet.pdf' });
    expect(await getBlob(audioHash)).toEqual({ bytes: audioBytes, mimeType: 'audio/ogg', fileName: 'rec.ogg' });
  });

  it('rejects archives missing campaign.json, invalid JSON, or wrong schemaVersion without modifying IndexedDB', async () => {
    const existing = createDefaultCampaign('Original', 'orig-id');
    await saveCampaign(existing);

    const noCampaignZip = zipSync({ 'readme.txt': strToU8('hello') });
    await expect(importCampaignArchive(noCampaignZip)).rejects.toThrow(ArchiveError);

    const badJsonZip = zipSync({ 'campaign.json': strToU8('{not valid json') });
    await expect(importCampaignArchive(badJsonZip)).rejects.toThrow(ArchiveError);

    const wrongVersionDoc = { ...createDefaultCampaign('Old', 'orig-id'), schemaVersion: 1 };
    const wrongVersionZip = zipSync({ 'campaign.json': strToU8(JSON.stringify(wrongVersionDoc)) });
    await expect(importCampaignArchive(wrongVersionZip)).rejects.toThrow(ArchiveError);

    const badShapeZip = zipSync({ 'campaign.json': strToU8(JSON.stringify({ schemaVersion: 2, id: 'orig-id' })) });
    await expect(importCampaignArchive(badShapeZip)).rejects.toThrow(ArchiveError);

    expect((await loadCampaign('orig-id'))?.name).toBe('Original');
  });

  it('validates all referenced blobs before persisting any blobs or campaign on failed import', async () => {
    const existing = createDefaultCampaign('Intact', 'intact-id');
    await saveCampaign(existing);

    const validBlob = new Uint8Array([42, 43, 44, 45]);
    const validHash = await hashBytes(validBlob);
    const missingHash = await hashBytes(new Uint8Array([99, 98, 97]));

    const incoming = createDefaultCampaign('Partial Bad', 'intact-id');
    incoming.background.blobHash = validHash;
    incoming.audioClips.push({
      id: 'a1',
      title: 'Missing Audio',
      blobHash: missingHash,
      mimeType: 'audio/webm',
      durationMs: 100,
      createdAt: 1700000000000,
    });

    const missingBlobZip = zipSync({
      'campaign.json': strToU8(JSON.stringify(incoming)),
      'blobs/manifest.json': strToU8(
        JSON.stringify({
          [validHash]: { mimeType: 'image/png', fileName: 'ok.png' },
          [missingHash]: { mimeType: 'audio/webm', fileName: 'missing.webm' },
        }),
      ),
      [`blobs/${validHash}.bin`]: validBlob,
    });

    await expect(importCampaignArchive(missingBlobZip)).rejects.toThrow(ArchiveError);
    // Neither the campaign nor the valid blob should have been persisted
    expect((await loadCampaign('intact-id'))?.name).toBe('Intact');
    expect(await getBlob(validHash)).toBeNull();

    // Also reject hash mismatch (corrupted blob payload) without persisting
    const tamperedZip = zipSync({
      'campaign.json': strToU8(JSON.stringify({ ...incoming, audioClips: [] })),
      'blobs/manifest.json': strToU8(
        JSON.stringify({
          [validHash]: { mimeType: 'image/png', fileName: 'ok.png' },
        }),
      ),
      [`blobs/${validHash}.bin`]: new Uint8Array([1, 2, 3, 4]),
    });

    await expect(importCampaignArchive(tamperedZip)).rejects.toThrow(ArchiveError);
    expect((await loadCampaign('intact-id'))?.name).toBe('Intact');
    expect(await getBlob(validHash)).toBeNull();
  });

  it('overwrites an existing campaign when importing an archive with a colliding campaign id', async () => {
    const initial = createDefaultCampaign('Before Overwrite', 'shared-id');
    await saveCampaign(initial);

    const updated = createDefaultCampaign('After Overwrite', 'shared-id');
    const archive = await exportCampaignArchive(updated);

    const restored = await importCampaignArchive(archive);
    expect(restored.name).toBe('After Overwrite');
    expect((await loadCampaign('shared-id'))?.name).toBe('After Overwrite');
    expect(await listCampaigns()).toHaveLength(1);
  });

  it('handles subarray slices cleanly and throws ArchiveError on missing export blobs or invalid manifest', async () => {
    const backing = new Uint8Array([99, 7, 8, 9, 99]);
    const slice = backing.subarray(1, 4);
    const sliceHash = await putBlob(slice, 'application/octet-stream');
    expect(sliceHash).toBe(await hashBytes(new Uint8Array([7, 8, 9])));
    expect((await getBlob(sliceHash))?.bytes).toEqual(new Uint8Array([7, 8, 9]));

    const brokenDoc = createDefaultCampaign('Missing Blob Doc', 'missing-blob-doc');
    brokenDoc.background.blobHash = 'f'.repeat(64);
    await expect(exportCampaignArchive(brokenDoc)).rejects.toThrow(ArchiveError);

    const intact = createDefaultCampaign('Keep Intact', 'keep-intact');
    await saveCampaign(intact);

    const badManifestZip = zipSync({
      'campaign.json': strToU8(JSON.stringify(createDefaultCampaign('Bad Manifest', 'keep-intact'))),
      'blobs/manifest.json': strToU8('not-json'),
    });
    await expect(importCampaignArchive(badManifestZip)).rejects.toThrow(ArchiveError);
    await expect(importCampaignArchive(new Uint8Array(0))).rejects.toThrow(ArchiveError);
    expect((await loadCampaign('keep-intact'))?.name).toBe('Keep Intact');
  });
});
