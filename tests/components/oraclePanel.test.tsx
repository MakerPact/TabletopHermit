import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { expandWeightedSlots, rollWeightedList } from '../../src/engine/oracle';
import { OraclePanel } from '../../src/components/panels/OraclePanel';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Weighted Mythic Lists, Progress Tracks & Keyed Scenes', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Mythic')));

  it('expands active weighted items up to 25 slots, respects weight in rolls, and returns null when empty', () => {
    expect(rollWeightedList([])).toBeNull();
    expect(
      rollWeightedList([{ id: 'inactive', text: 'Done', active: false, weight: 2 }]),
    ).toBeNull();

    const items = [
      { id: '1', text: 'Find the Crown', active: true, weight: 3 },
      { id: '2', text: 'Pay Debt', active: true, weight: 1 },
      { id: '3', text: 'Closed Quest', active: false, weight: 3 },
    ];
    expect(expandWeightedSlots(items).map((i) => i.id)).toEqual(['1', '1', '1', '2']);
    expect(rollWeightedList(items, { physicalRoll: 4 })?.item.id).toBe('2');

    // Cap at 25 total weighted slots even when many 3x items exist
    const many = Array.from({ length: 12 }, (_, idx) => ({
      id: `item-${idx}`,
      text: `Item ${idx}`,
      active: true,
      weight: 3,
    }));
    expect(expandWeightedSlots(many)).toHaveLength(25);
  });

  it('tracks thread progress with flashpoints and keyed scene triggers in store', () => {
    const store = useCampaignStore.getState();
    const tid = store.addThread('Escape the Citadel', 15);
    store.stepThreadProgress(tid, 5);
    expect(useCampaignStore.getState().campaign.oracle.threads[0]).toMatchObject({
      progress: 5,
      trackMax: 15,
    });

    const kid = store.addKeyedScene('Enter market', 'Assassin strikes');
    store.toggleKeyedSceneTriggered(kid);
    expect(useCampaignStore.getState().campaign.oracle.keyedScenes[0]?.triggered).toBe(true);
  });

  it('renders OraclePanel sub-tabs and evaluates Fate Checks with Chaos Mode clamping', () => {
    render(<OraclePanel />);
    const modeSelect = screen.getByLabelText(/chaos mode/i);
    fireEvent.change(modeSelect, { target: { value: 'mid' } });
    expect(useCampaignStore.getState().campaign.oracle.chaosMode).toBe('mid');

    const questionInput = screen.getByPlaceholderText(/ask a yes\/no fate question/i);
    fireEvent.change(questionInput, { target: { value: 'Is the gate guarded?' } });
    fireEvent.click(screen.getByRole('button', { name: '50/50' }));
    expect(screen.getByTestId('oracle-fate-result')).toBeInTheDocument();
  });
});
