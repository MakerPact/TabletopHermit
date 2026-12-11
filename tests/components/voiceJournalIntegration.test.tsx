import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from '../../src/App';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Full Tabletop Hermit v2 Shell Integration', () => {
  beforeEach(() =>
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Full Integration')),
  );

  it('mounts all solo TTRPG right-drawer tabs including Oracle, Tables, Generators, Decks, Sheets, Trackers, and Journal with Voice Recorder', () => {
    render(<App />);
    for (const label of [
      /dice/i,
      /oracle/i,
      /tables/i,
      /generators/i,
      /decks/i,
      /sheets/i,
      /trackers/i,
      /journal/i,
    ]) {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument();
    }
  });
});
