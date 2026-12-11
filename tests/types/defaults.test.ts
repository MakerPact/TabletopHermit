import { describe, it, expect } from 'vitest';
import type { CampaignDocument } from '../../src/types/campaign';
import { createDefaultCampaign, DEFAULT_LAYERS } from '../../src/types/defaults';

describe('createDefaultCampaign', () => {
  it('creates schemaVersion 2 with four semantic layers and JSON-serializable state', () => {
    const doc = createDefaultCampaign('Mythic Solo');
    expect(doc.schemaVersion).toBe(2);
    expect(doc.name).toBe('Mythic Solo');
    expect(doc.layers.map((l) => l.kind)).toEqual(['map', 'drawing', 'token', 'overlay']);
    expect(doc.activeLayerId).toBe(doc.layers[1]!.id);
    expect(doc.viewport).toEqual({ x: 0, y: 0, scale: 1 });
    expect(doc.grid).toMatchObject({ type: 'square', size: 50, visible: true, snap: false, unitsPerCell: 5, unitLabel: 'ft' });
    expect(doc.oracle.chaosFactor).toBe(5);
    expect(() => JSON.parse(JSON.stringify(doc))).not.toThrow();
  });

  it('initializes all R1 campaign document fields, default layers, and independent instances', () => {
    const first = createDefaultCampaign('First', 'camp-1');
    const second = createDefaultCampaign();

    expect(DEFAULT_LAYERS.map((l) => l.name)).toEqual(['Map', 'Drawings', 'Tokens & Cards', 'Overlay']);
    expect(first.id).toBe('camp-1');
    expect(second.id).toBeTruthy();
    expect(second.id).not.toBe(first.id);
    expect(first.background).toEqual({ surface: 'dark-room', blobHash: null, tiling: false });
    expect(first.bookmarks).toEqual({});
    expect(first.oracle).toMatchObject({
      chaosMode: 'standard',
      chaosFactor: 5,
      physicalDiceMode: false,
      sceneCount: 1,
      threads: [],
      characters: [],
      keyedScenes: [],
      history: [],
    });
    expect(first.dice).toEqual({ history: [], presets: [] });
    expect(first.tables).toEqual({ custom: [], favorites: [], combiners: [] });
    expect(first.journal).toEqual([]);
    expect(first.journalAutoLog).toBe(false);
    expect(first.audioClips).toEqual([]);
    expect(first.zCounter).toBe(1);

    // Ensure mutating one campaign's layers does not mutate DEFAULT_LAYERS or another campaign
    first.layers[0]!.visible = false;
    expect(DEFAULT_LAYERS[0]!.visible).toBe(true);
    expect(second.layers[0]!.visible).toBe(true);
  });

  it('supports JSON round-tripping across all forward subsystem types', () => {
    const doc: CampaignDocument = createDefaultCampaign('Full Schema');
    doc.drawings.push({
      id: 'd1',
      type: 'rect',
      layerId: doc.activeLayerId,
      x: 0,
      y: 0,
      width: 50,
      height: 50,
      color: '#ffffff',
      lineWidth: 2,
      locked: false,
    });
    doc.assets.push({
      id: 'a1',
      kind: 'pdf',
      title: 'Rulebook',
      blobHash: 'a'.repeat(64),
      layerId: doc.layers[0]!.id,
      x: 10,
      y: 20,
      width: 400,
      height: 600,
      zIndex: 2,
      locked: false,
      pageCount: 100,
      currentPage: 1,
      bookmarks: [{ page: 12, label: 'Fate Chart' }],
      lockAsMap: false,
    });
    doc.characterSheets.push({
      id: 'cs1',
      name: 'Hero',
      blobHash: 'b'.repeat(64),
      sourceType: 'image',
      pdfPage: 1,
      x: 0,
      y: 0,
      width: 500,
      height: 700,
      zIndex: 3,
      layerId: doc.layers[2]!.id,
      fields: [{ id: 'f1', type: 'number', x: 10, y: 10, width: 60, height: 24, value: 3, fontSize: 14 }],
    });
    doc.decks.push({
      id: 'dk1',
      name: 'Standard',
      backBlobHash: null,
      cards: [{ id: 'c1', name: 'Ace', faceBlobHash: 'c'.repeat(64) }],
      drawPile: ['c1'],
      discardPile: [],
      layerId: doc.layers[2]!.id,
      x: 50,
      y: 50,
      width: 140,
      height: 200,
      zIndex: 4,
    });
    doc.trackers.push({
      id: 't1',
      name: 'Doom',
      kind: 'clock',
      segments: 6,
      filled: 2,
      color: '#e04c7f',
      pinnedToCanvas: true,
      x: 120,
      y: 80,
      zIndex: 5,
    });
    doc.oracle.threads.push({ id: 'th1', text: 'Escape', active: true, weight: 2, progress: 3, trackMax: 15 });
    doc.oracle.keyedScenes.push({ id: 'ks1', trigger: 'Dawn', event: 'Ambush', triggered: false });
    doc.audioClips.push({
      id: 'au1',
      title: 'Scene 1',
      blobHash: 'd'.repeat(64),
      mimeType: 'audio/webm',
      durationMs: 4200,
      createdAt: 1700000000000,
    });
    doc.journal.push({
      id: 'j1',
      timestamp: 1700000000000,
      sceneNumber: 1,
      title: 'Opening',
      body: 'Entered the ruins.',
      tags: ['intro'],
      audioClipIds: ['au1'],
    });

    const roundTripped = JSON.parse(JSON.stringify(doc)) as CampaignDocument;
    expect(roundTripped).toEqual(doc);
  });

  it('provides R3 jsdom environment stubs (crypto.subtle, canvas 2d, URL, matchMedia, ResizeObserver, indexedDB)', async () => {
    const digest = await crypto.subtle.digest('SHA-256', new Uint8Array([1, 2, 3]));
    expect(digest.byteLength).toBe(32);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    expect(ctx).not.toBeNull();
    expect(ctx!.measureText('hello')).toEqual({
      width: 0,
      actualBoundingBoxAscent: 0,
      actualBoundingBoxDescent: 0,
    });

    const url = URL.createObjectURL(new Blob(['hi']));
    expect(typeof url).toBe('string');
    URL.revokeObjectURL(url);

    expect(window.matchMedia('(prefers-color-scheme: dark)').matches).toBe(false);
    expect(typeof ResizeObserver).toBe('function');
    expect(typeof indexedDB).toBe('object');
  });
});
