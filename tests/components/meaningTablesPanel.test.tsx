import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { MeaningTablesPanel } from '../../src/components/panels/MeaningTablesPanel';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('MeaningTablesPanel', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Tables UI')));

  it('filters the 49+ tables by search text and rolls a 2-word meaning pair on click', () => {
    render(<MeaningTablesPanel />);
    const search = screen.getByPlaceholderText(/search 49\+ tables/i);
    fireEvent.change(search, { target: { value: 'Dungeon Traps' } });
    const btn = screen.getByRole('button', { name: /dungeon traps/i });
    fireEvent.click(btn);
    expect(screen.getByTestId('meaning-roll-result')).toHaveTextContent(/\+/);
  });

  it('supports pinning favorites, adding custom tables, and importing JSON packs', () => {
    const store = useCampaignStore.getState();
    store.toggleFavoriteTable('element-dungeon-traps');
    expect(useCampaignStore.getState().campaign.tables.favorites).toContain('element-dungeon-traps');

    store.toggleFavoriteTable('element-dungeon-traps');
    expect(useCampaignStore.getState().campaign.tables.favorites).not.toContain('element-dungeon-traps');

    const importedCount = store.importTablePackJson(
      JSON.stringify([
        {
          id: 'pack-weather',
          name: 'Pack Weather',
          category: 'Custom',
          entries: [
            { min: 1, max: 50, value: 'Mist' },
            { min: 51, max: 100, value: 'Gale' },
          ],
        },
      ]),
    );
    expect(importedCount).toBe(1);
    expect(useCampaignStore.getState().campaign.tables.custom).toHaveLength(1);

    store.deleteCustomTable('pack-weather');
    expect(useCampaignStore.getState().campaign.tables.custom).toHaveLength(0);
  });
});
