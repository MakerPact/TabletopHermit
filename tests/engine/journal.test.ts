import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  exportJournalMarkdown,
  exportJournalPlainText,
  formatCombinerForJournal,
  formatRollForJournal,
} from '../../src/engine/journal';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Story Journal & Auto-Log', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Solo Chronicle')));

  it('auto-creates Scene 1 when appendToActiveJournal is called on an empty journal', () => {
    expect(useCampaignStore.getState().campaign.journal).toHaveLength(0);
    useCampaignStore.getState().appendToActiveJournal('> **Fate:** Yes (33)');
    const entries = useCampaignStore.getState().campaign.journal;
    expect(entries).toHaveLength(1);
    expect(entries[0]!.sceneNumber).toBe(1);
    expect(entries[0]!.body).toContain('> **Fate:** Yes (33)');
  });

  it('auto-logs dice rolls and oracle history into Scene 1 when journalAutoLog is enabled', () => {
    const store = useCampaignStore.getState();
    store.setAutoLogEnabled(true);
    store.recordDiceRoll({
      id: 'roll-1',
      timestamp: 1700000000000,
      notation: '2d6+1',
      total: 9,
      breakdown: [],
    });
    store.recordOracleHistory({
      kind: 'fate',
      summary: 'Is the gate locked? -> Yes',
      roll: 24,
    });
    const entries = useCampaignStore.getState().campaign.journal;
    expect(entries).toHaveLength(1);
    expect(entries[0]!.sceneNumber).toBe(1);
    expect(entries[0]!.body).toContain('2d6+1');
    expect(entries[0]!.body).toContain('Is the gate locked? -> Yes');
  });

  it('exports valid UTF-8 Markdown and plain text even when empty or containing quotes, newlines, and audio metadata', () => {
    expect(
      formatCombinerForJournal('Fantasy Name', 'Ri-hon', [
        { roll: 42, value: 'Ri' },
        { roll: 87, value: 'hon' },
      ]),
    ).toBe('**Fantasy Name:** Ri-hon (`[42: Ri]` + `[87: hon]`)');

    expect(
      formatRollForJournal({
        id: 'r1',
        timestamp: 1700000000000,
        notation: '1d20+5',
        total: 19,
        breakdown: [],
      }),
    ).toContain('1d20+5');

    expect(exportJournalMarkdown('Empty', [])).toContain('# Empty');
    expect(exportJournalPlainText('Empty', [])).toContain('Empty');

    const md = exportJournalMarkdown(
      'Mythic "Tower"',
      [
        {
          id: 'j1',
          timestamp: 1700000000000,
          sceneNumber: 1,
          title: 'Opening',
          body: 'Line 1\nLine 2',
          tags: ['intro'],
          audioClipIds: ['a1'],
        },
      ],
      [
        {
          id: 'a1',
          title: 'Scene 1 Narration',
          blobHash: 'e'.repeat(64),
          mimeType: 'audio/webm',
          durationMs: 12500,
          createdAt: 1700000000000,
        },
      ],
    );
    expect(md).toContain('## Scene 1 — Opening');
    expect(md).toContain('Scene 1 Narration (0:12)');
  });
});
