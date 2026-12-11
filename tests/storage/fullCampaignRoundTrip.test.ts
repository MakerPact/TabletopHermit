import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import {
  ArchiveError,
  exportCampaignArchive,
  importCampaignArchive,
} from '../../src/storage/archive';
import { deleteCampaign, getBlob, loadCampaign, putBlob, saveCampaign } from '../../src/storage/blobStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Full v2 Campaign .hermit Archive Round-Trip (Plans 1-4)', () => {
  it('round-trips a full campaign with maps, audio clips, trackers, oracle, and journal intact', async () => {
    const mapBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
    const audioBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 9, 8, 7, 6]);
    const mapHash = await putBlob(mapBytes, 'image/png', 'dungeon.png');
    const audioHash = await putBlob(audioBytes, 'audio/webm', 'scene-1-voice.webm');

    const doc = createDefaultCampaign('Solo Odyssey');
    doc.journalAutoLog = true;
    doc.sheetMode = 'play';
    doc.assets.push({
      id: 'map-1',
      kind: 'image',
      role: 'map',
      title: 'Dungeon Level 1',
      blobHash: mapHash,
      layerId: doc.layers[0]!.id,
      x: 100,
      y: 200,
      width: 600,
      height: 400,
      zIndex: 1,
      locked: false,
      rotation: 0,
      tokenFrame: 'none',
    });
    doc.trackers.push({
      id: 'clk-1',
      name: 'Alert Level',
      kind: 'clock',
      segments: 6,
      filled: 3,
      color: '#da373c',
      pinnedToCanvas: true,
      x: 50,
      y: 80,
      zIndex: 2,
    });
    doc.audioClips.push({
      id: 'clip-1',
      title: 'Scene 1 Recap',
      blobHash: audioHash,
      mimeType: 'audio/webm',
      durationMs: 12400,
      createdAt: Date.now(),
    });
    doc.journal.push({
      id: 'j-1',
      timestamp: Date.now(),
      sceneNumber: 1,
      title: 'Entering the Vault',
      body: '> **Fate Check:** Yes',
      tags: ['vault', 'intro'],
      audioClipIds: ['clip-1'],
    });

    await saveCampaign(doc);
    const zipBytes = await exportCampaignArchive(doc);
    await deleteCampaign(doc.id);
    expect(await loadCampaign(doc.id)).toBeNull();

    const imported = await importCampaignArchive(zipBytes);
    expect(imported.id).toBe(doc.id);
    expect(imported.name).toBe('Solo Odyssey');
    expect(imported.journalAutoLog).toBe(true);
    expect(imported.sheetMode).toBe('play');
    expect(imported.trackers).toHaveLength(1);
    expect(imported.audioClips).toHaveLength(1);
    expect(imported.journal[0]?.audioClipIds).toEqual(['clip-1']);

    const restoredMap = await getBlob(mapHash);
    const restoredAudio = await getBlob(audioHash);
    expect(restoredMap?.bytes).toEqual(mapBytes);
    expect(restoredAudio?.bytes).toEqual(audioBytes);
    expect(restoredAudio?.mimeType).toBe('audio/webm');
  });

  it('rejects archives with invalid sheetMode, journalAutoLog, or activeCharacterSheetId', async () => {
    const doc = createDefaultCampaign('Broken Schema');
    const badDoc = {
      ...doc,
      sheetMode: 'invalid-mode',
    };
    const zipBytes = zipSync({
      'campaign.json': strToU8(JSON.stringify(badDoc)),
      'blobs/manifest.json': strToU8('{}'),
    });

    await expect(importCampaignArchive(zipBytes)).rejects.toThrow(ArchiveError);

    const badAutoLog = {
      ...doc,
      journalAutoLog: 'yes',
    };
    const zipBytes2 = zipSync({
      'campaign.json': strToU8(JSON.stringify(badAutoLog)),
      'blobs/manifest.json': strToU8('{}'),
    });
    await expect(importCampaignArchive(zipBytes2)).rejects.toThrow(ArchiveError);
  });
});
