import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  selectSupportedAudioMimeType,
  formatDurationMs,
  MicRecorderController,
} from '../../src/audio/micRecorder';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('MicRecorderController & AudioClip store actions', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Voice')));

  it('selects the first supported audio MIME type and formats durations cleanly', () => {
    expect(selectSupportedAudioMimeType((m) => m === 'audio/ogg;codecs=opus')).toBe(
      'audio/ogg;codecs=opus',
    );
    expect(selectSupportedAudioMimeType(() => false)).toBe('');
    expect(formatDurationMs(65400)).toBe('1:05');
  });

  it('releases all MediaStream tracks on dispose and surfaces permission errors cleanly', async () => {
    const stopTrack = vi.fn();
    const fakeStream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;
    const ctrl = new MicRecorderController({
      getUserMedia: vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error('Denied'), { name: 'NotAllowedError' }))
        .mockResolvedValueOnce(fakeStream),
    });

    await expect(ctrl.start()).rejects.toThrow(/microphone permission denied/i);

    // Verify dispose stops tracks cleanly even if MediaRecorder isn't active
    ctrl.attachStreamForTest(fakeStream);
    ctrl.dispose();
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it('attaches audio clips to journal entries and removes dangling references when deleted', () => {
    const store = useCampaignStore.getState();
    const jid = store.addJournalEntry({ title: 'Scene 1', body: 'Voice note' });
    const cid = store.addAudioClip({
      title: 'Take 1',
      blobHash: 'f'.repeat(64),
      mimeType: 'audio/webm',
      durationMs: 8000,
      attachToJournalEntryId: jid,
    });
    expect(useCampaignStore.getState().campaign.journal[0]!.audioClipIds).toEqual([cid]);

    store.renameAudioClip(cid, 'Take 1 — Tavern Intro');
    expect(useCampaignStore.getState().campaign.audioClips[0]!.title).toBe('Take 1 — Tavern Intro');

    store.deleteAudioClip(cid);
    expect(useCampaignStore.getState().campaign.audioClips).toHaveLength(0);
    expect(useCampaignStore.getState().campaign.journal[0]!.audioClipIds).toEqual([]);
  });
});
