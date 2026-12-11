import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { CardLightbox } from '../../src/components/CardLightbox';
import { CardDecksPanel } from '../../src/components/panels/CardDecksPanel';
import { App } from '../../src/App';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('CardLightbox', () => {
  it('clamps zoom within [1, 4] and closes on Escape without propagating', () => {
    const onClose = vi.fn();
    const windowKeyDown = vi.fn();
    window.addEventListener('keydown', windowKeyDown);

    render(
      <CardLightbox
        imageUrl="data:image/png;base64,AA=="
        title="The Hermit"
        onClose={onClose}
      />,
    );
    const zoomIn = screen.getByRole('button', { name: /zoom in/i });
    const zoomOut = screen.getByRole('button', { name: /zoom out/i });

    for (let i = 0; i < 10; i++) fireEvent.click(zoomIn);
    expect(screen.getByTestId('lightbox-zoom-label')).toHaveTextContent('400%');

    for (let i = 0; i < 10; i++) fireEvent.click(zoomOut);
    expect(screen.getByTestId('lightbox-zoom-label')).toHaveTextContent('100%');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(windowKeyDown).not.toHaveBeenCalled();
    window.removeEventListener('keydown', windowKeyDown);
  });
});

describe('CardDecksPanel & App right-drawer integration', () => {
  beforeEach(() => {
    localStorage.clear();
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Deck UI'));
  });

  it('spawns the 54-card standard deck in one click and draws/recalls cards', async () => {
    render(<CardDecksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /spawn standard 54-card deck/i }));

    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.decks).toHaveLength(1);
    });
    expect(useCampaignStore.getState().campaign.decks[0]!.cards).toHaveLength(54);

    fireEvent.click(screen.getByRole('button', { name: /^draw 1$/i }));
    expect(useCampaignStore.getState().campaign.drawnCards).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /recall all/i }));
    expect(useCampaignStore.getState().campaign.drawnCards).toHaveLength(0);
    expect(useCampaignStore.getState().campaign.decks[0]!.drawPile).toHaveLength(54);
  });

  it('mounts Decks and Sheets tabs in the App right drawer', () => {
    render(<App />);
    expect(screen.getByRole('tab', { name: /^decks$/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^sheets$/i })).toBeInTheDocument();
  });
});
