import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Multi-PDF tabletop actions', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('PDFs')));

  it('clamps page navigation, manages bookmarks, pops out a page sharing the same blobHash, and locks as map', () => {
    const store = useCampaignStore.getState();
    const hash = 'c'.repeat(64);
    const id = store.addPdfAsset({ title: 'Mythic 2e.pdf', blobHash: hash, pageCount: 250, x: 10, y: 20 });

    store.setPdfPage(id, 999);
    expect(useCampaignStore.getState().campaign.assets[0]).toMatchObject({ currentPage: 250 });
    store.setPdfPage(id, -10);
    expect(useCampaignStore.getState().campaign.assets[0]).toMatchObject({ currentPage: 1 });
    store.setPdfPage(id, 212);
    store.addPdfBookmark(id, 212, 'Fate Chart');
    expect(useCampaignStore.getState().campaign.assets[0]).toMatchObject({
      bookmarks: [{ page: 212, label: 'Fate Chart' }],
    });

    const poppedId = store.popOutPdfPage(id, 220)!;
    const popped = useCampaignStore.getState().campaign.assets.find((a) => a.id === poppedId);
    expect(popped).toMatchObject({ kind: 'pdf', blobHash: hash, currentPage: 220, x: 50, y: 60 });

    store.togglePdfLockAsMap(id);
    const mapLayerId = useCampaignStore.getState().campaign.layers.find((l) => l.kind === 'map')!.id;
    expect(useCampaignStore.getState().campaign.assets.find((a) => a.id === id)).toMatchObject({
      lockAsMap: true,
      locked: true,
      layerId: mapLayerId,
    });

    // Unlocking restores previous layer or falls back cleanly if previous layer was deleted
    const prevLayerId = useCampaignStore.getState().campaign.assets.find((a) => a.id === id);
    expect(prevLayerId?.kind === 'pdf' && prevLayerId.previousLayerId).toBeTruthy();
    if (prevLayerId?.kind === 'pdf' && prevLayerId.previousLayerId) {
      useCampaignStore.getState().deleteLayer(prevLayerId.previousLayerId);
    }
    useCampaignStore.getState().togglePdfLockAsMap(id);
    const unlocked = useCampaignStore.getState().campaign.assets.find((a) => a.id === id);
    expect(unlocked).toMatchObject({ lockAsMap: false, locked: false });
    expect(
      useCampaignStore.getState().campaign.layers.some((l) => l.id === unlocked?.layerId),
    ).toBe(true);

    store.removePdfBookmark(id, 212);
    expect(useCampaignStore.getState().campaign.assets.find((a) => a.id === id)).toMatchObject({
      bookmarks: [],
    });
  });
});
