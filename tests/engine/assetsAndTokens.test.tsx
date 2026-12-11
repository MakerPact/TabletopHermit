import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';
import { clampPage } from '../../src/engine/pdfRuntime';
import { putBlob } from '../../src/storage/blobStore';
import { acquireBlobUrl, releaseBlobUrl } from '../../src/storage/blobUrlCache';

describe('Image/Token assets & PDF page clamping', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Assets')));

  it('places map assets on the Map layer and token assets on the Token layer with defaults', () => {
    const store = useCampaignStore.getState();
    const mapId = store.addImageAsset({
      title: 'Dungeon',
      blobHash: 'a'.repeat(64),
      role: 'map',
      x: 0,
      y: 0,
      width: 800,
      height: 600,
    });
    const tokId = store.addImageAsset({
      title: 'Hero',
      blobHash: 'b'.repeat(64),
      role: 'token',
      x: 50,
      y: 50,
      width: 50,
      height: 50,
    });

    const { assets, layers } = useCampaignStore.getState().campaign;
    const mapLayer = layers.find((l) => l.kind === 'map')!.id;
    const tokLayer = layers.find((l) => l.kind === 'token')!.id;
    expect(assets.find((a) => a.id === mapId)?.layerId).toBe(mapLayer);
    expect(assets.find((a) => a.id === tokId)).toMatchObject({
      layerId: tokLayer,
      role: 'token',
      tokenFrame: 'circle',
    });
  });

  it('clamps PDF page requests safely to [1, pageCount]', () => {
    expect(clampPage(0, 12)).toBe(1);
    expect(clampPage(-5, 12)).toBe(1);
    expect(clampPage(999, 12)).toBe(12);
    expect(clampPage(4, 12)).toBe(4);
  });

  it('ref-counts blob object URLs in blobUrlCache and returns the same URL for shared hashes', async () => {
    const hash = await putBlob(new Uint8Array([1, 2, 3, 4]), 'image/png', 'shared.png');
    const url1 = await acquireBlobUrl(hash);
    const url2 = await acquireBlobUrl(hash);
    expect(url1).toBeTruthy();
    expect(url2).toBe(url1);
    releaseBlobUrl(hash);
    releaseBlobUrl(hash);
  });
});
