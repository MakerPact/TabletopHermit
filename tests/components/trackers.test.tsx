import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Progress Clocks & Trackers', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Trackers')));

  it('clamps clock fill to [0, segments] and pins/unpins clocks to the canvas', () => {
    const store = useCampaignStore.getState();
    const id = store.addTracker({ name: 'Alert Level', kind: 'clock', segments: 6 });
    store.stepTracker(id, 10);
    expect(useCampaignStore.getState().campaign.trackers[0]!.filled).toBe(6);
    store.stepTracker(id, -10);
    expect(useCampaignStore.getState().campaign.trackers[0]!.filled).toBe(0);

    store.toggleTrackerPinToCanvas(id);
    expect(useCampaignStore.getState().campaign.trackers[0]!.pinnedToCanvas).toBe(true);

    store.deleteTracker(id);
    expect(useCampaignStore.getState().campaign.trackers).toHaveLength(0);
  });

  it('supports numeric counters with optional max clamping', () => {
    const store = useCampaignStore.getState();
    const id = store.addTracker({ name: 'Torches', kind: 'counter', max: 5 });
    store.stepTracker(id, 3);
    expect(useCampaignStore.getState().campaign.trackers[0]!.filled).toBe(3);
    store.stepTracker(id, 10);
    expect(useCampaignStore.getState().campaign.trackers[0]!.filled).toBe(5);
    store.stepTracker(id, -20);
    expect(useCampaignStore.getState().campaign.trackers[0]!.filled).toBe(0);
  });
});
