// tests/components/shellAndThemes.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, fireEvent, screen, waitFor } from '@testing-library/react';
import { Shell } from '../../src/components/Shell';
import {
  deleteCampaign,
  getBlob,
  listCampaigns,
  saveCampaign,
} from '../../src/storage/blobStore';
import * as archive from '../../src/storage/archive';
import { flushAutoSave, useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

async function clearStoredCampaigns(): Promise<void> {
  const existing = await listCampaigns();
  for (const item of existing) {
    await deleteCampaign(item.id);
  }
}

describe('Shell & themes', () => {
  beforeEach(async () => {
    localStorage.clear();
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Shell Test'));
    useCampaignStore.getState().setActiveTool('select');
    await clearStoredCampaigns();
  });

  afterEach(async () => {
    await flushAutoSave();
    vi.restoreAllMocks();
  });

  it('defaults to discord theme, switches to warm light and rose, and toggles panel collapse cleanly', () => {
    render(<Shell />);
    expect(document.documentElement.dataset.theme).toBe('discord');

    fireEvent.click(screen.getByRole('button', { name: /settings/i }));
    fireEvent.click(screen.getByLabelText(/warm light/i));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('th-theme')).toBe('light');

    const collapseBtn = screen.getByRole('button', { name: /collapse left drawer/i });
    fireEvent.click(collapseBtn);
    expect(localStorage.getItem('th-panel-left-collapsed')).toBe('true');
    fireEvent.click(collapseBtn);
    expect(localStorage.getItem('th-panel-left-collapsed')).toBe('false');
  });

  it('switches to rose theme, persists theme and drawer collapse across reload, and falls back on invalid theme', () => {
    const first = render(<Shell />);
    fireEvent.click(screen.getByRole('button', { name: /settings/i }));
    fireEvent.click(screen.getByLabelText(/rose/i));
    expect(document.documentElement.dataset.theme).toBe('rose');
    expect(localStorage.getItem('th-theme')).toBe('rose');

    const leftToggle = screen.getByRole('button', { name: /collapse left drawer/i });
    fireEvent.click(leftToggle);
    expect(leftToggle).toHaveAccessibleName('Expand left drawer');

    const rightToggle = screen.getByRole('button', { name: /collapse right drawer/i });
    fireEvent.click(rightToggle);
    expect(localStorage.getItem('th-panel-right-collapsed')).toBe('true');
    expect(rightToggle).toHaveAccessibleName('Expand right drawer');

    first.unmount();

    const reloaded = render(<Shell />);
    expect(document.documentElement.dataset.theme).toBe('rose');
    expect(screen.getByRole('button', { name: /expand left drawer/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: /expand right drawer/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    reloaded.unmount();

    localStorage.setItem('th-theme', 'nonexistent-theme');
    render(<Shell />);
    expect(document.documentElement.dataset.theme).toBe('discord');
  });

  it('renders canvasOverlaySlot and rightPanelTabs following R4 ARIA tablist semantics', () => {
    const tabs = [
      { id: 'dice', label: 'Dice', render: () => <div>Dice Roller View</div> },
      { id: 'oracle', label: 'Oracle', render: () => <div>Mythic Oracle View</div> },
    ];

    render(
      <Shell
        canvasOverlaySlot={<div data-testid="canvas-slot">Canvas Surface</div>}
        rightPanelTabs={tabs}
      />,
    );

    expect(screen.getByTestId('canvas-slot')).toHaveTextContent('Canvas Surface');
    expect(screen.getByRole('tablist')).toBeInTheDocument();

    const diceTab = screen.getByRole('tab', { name: 'Dice' });
    const oracleTab = screen.getByRole('tab', { name: 'Oracle' });
    expect(diceTab).toHaveAttribute('aria-selected', 'true');
    expect(oracleTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Dice Roller View');

    fireEvent.click(oracleTab);
    expect(diceTab).toHaveAttribute('aria-selected', 'false');
    expect(oracleTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Mythic Oracle View');
  });

  it('wires toolbar tools, undo/redo, sticky note, group/lock/delete, reset view, and .hermit archive error banner', async () => {
    render(<Shell />);

    for (const [label, tool] of [
      ['Select', 'select'],
      ['Pan', 'pan'],
      ['Pen', 'pen'],
      ['Line', 'line'],
      ['Rect', 'rect'],
      ['Circle', 'circle'],
      ['Text', 'text'],
      ['Ruler', 'ruler'],
    ] as const) {
      const btn = screen.getByRole('button', { name: label });
      fireEvent.click(btn);
      expect(btn).toHaveAttribute('aria-pressed', 'true');
      expect(useCampaignStore.getState().activeTool).toBe(tool);
    }

    fireEvent.change(screen.getByLabelText(/drawing color/i), { target: { value: '#ff5500' } });
    expect(useCampaignStore.getState().drawingColor).toBe('#ff5500');

    fireEvent.change(screen.getByLabelText(/line width/i), { target: { value: '8' } });
    expect(useCampaignStore.getState().lineWidth).toBe(8);

    const undoBtn = screen.getByRole('button', { name: /^undo$/i });
    const redoBtn = screen.getByRole('button', { name: /^redo$/i });
    expect(undoBtn).toBeDisabled();
    expect(redoBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /\+ sticky note/i }));
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(1);
    expect(undoBtn).toBeEnabled();

    fireEvent.click(undoBtn);
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(0);
    expect(redoBtn).toBeEnabled();

    fireEvent.click(redoBtn);
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(1);

    // Group, lock, and delete selected drawings
    const layerId = useCampaignStore.getState().campaign.activeLayerId;
    act(() => {
      useCampaignStore.getState().addDrawing({
        id: 'd-1',
        type: 'rect',
        layerId,
        x: 0,
        y: 0,
        width: 20,
        height: 20,
        color: '#fff',
        lineWidth: 2,
        locked: false,
      });
      useCampaignStore.getState().addDrawing({
        id: 'd-2',
        type: 'rect',
        layerId,
        x: 30,
        y: 0,
        width: 20,
        height: 20,
        color: '#fff',
        lineWidth: 2,
        locked: false,
      });
      useCampaignStore.getState().setSelectedDrawingIds(['d-1', 'd-2']);
    });

    fireEvent.click(screen.getByRole('button', { name: /^group$/i }));
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^ungroup$/i }));
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: /lock selection/i }));
    expect(useCampaignStore.getState().campaign.drawings.every((d) => d.locked)).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /unlock selection/i }));
    expect(useCampaignStore.getState().campaign.drawings.every((d) => !d.locked)).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(0);

    // Reset view
    act(() => {
      useCampaignStore.getState().setViewport({ x: 240, y: -120, scale: 2.5 });
    });
    fireEvent.click(screen.getByRole('button', { name: /reset view/i }));
    expect(useCampaignStore.getState().campaign.viewport).toEqual({ x: 0, y: 0, scale: 1 });

    // Corrupted .hermit import surfaces dismissible error banner without throwing
    const fileInput = screen.getByLabelText(/import \.hermit archive/i);
    const badFile = new File([new Uint8Array([1, 2, 3, 4])], 'broken.hermit', {
      type: 'application/octet-stream',
    });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/invalid \.hermit/i);
    fireEvent.click(screen.getByRole('button', { name: /dismiss error/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Valid .hermit archive export & import round-trip
    const exportedDoc = createDefaultCampaign('Imported Realm', 'imported-realm-id');
    const archiveBytes = await archive.exportCampaignArchive(exportedDoc);

    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: /export \.hermit/i }));
    await waitFor(() => {
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    anchorClickSpy.mockRestore();

    // Export failure surfaces dismissible ArchiveError banner
    const exportSpy = vi
      .spyOn(archive, 'exportCampaignArchive')
      .mockRejectedValueOnce(new archive.ArchiveError('Missing referenced blob'));
    fireEvent.click(screen.getByRole('button', { name: /export \.hermit/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/missing referenced blob/i);
    fireEvent.click(screen.getByRole('button', { name: /dismiss error/i }));
    exportSpy.mockRestore();

    const goodFile = new File([new Uint8Array(archiveBytes)], 'imported.hermit', {
      type: 'application/octet-stream',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.id).toBe('imported-realm-id');
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('manages layers in LayersPanel and grid/surface/background blob upload in GridPanel', async () => {
    render(<Shell />);

    // Add, toggle visibility/lock, rename layer
    fireEvent.change(screen.getByLabelText(/new layer name/i), { target: { value: 'Fog' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));
    expect(useCampaignStore.getState().campaign.layers.some((l) => l.name === 'Fog')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Hide Fog' }));
    expect(useCampaignStore.getState().campaign.layers.find((l) => l.name === 'Fog')?.visible).toBe(
      false,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lock Fog' }));
    expect(useCampaignStore.getState().campaign.layers.find((l) => l.name === 'Fog')?.locked).toBe(
      true,
    );

    // Inline rename layer and verify last-layer delete stays disabled
    fireEvent.click(screen.getByRole('button', { name: 'Rename Fog' }));
    const renameInput = screen.getByLabelText('Rename layer Fog');
    fireEvent.change(renameInput, { target: { value: 'Mist' } });
    fireEvent.keyDown(renameInput, { key: 'Enter' });
    expect(useCampaignStore.getState().campaign.layers.some((l) => l.name === 'Mist')).toBe(true);

    for (const layerName of ['Mist', 'Overlay', 'Tokens & Cards', 'Drawings']) {
      fireEvent.click(screen.getByRole('button', { name: `Delete ${layerName}` }));
    }
    expect(useCampaignStore.getState().campaign.layers).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Delete Map' })).toBeDisabled();

    // Switch to Grid panel (button named "Grid", never "Grid Settings")
    fireEvent.click(screen.getByRole('button', { name: /^grid$/i }));
    fireEvent.change(screen.getByLabelText(/grid type/i), { target: { value: 'hex' } });
    fireEvent.click(screen.getByLabelText(/snap to grid/i));
    fireEvent.change(screen.getByLabelText(/^surface$/i), { target: { value: 'felt' } });

    expect(useCampaignStore.getState().campaign.grid).toMatchObject({
      type: 'hex',
      snap: true,
    });
    expect(useCampaignStore.getState().campaign.background.surface).toBe('felt');

    const imgBytes = new Uint8Array([137, 80, 78, 71, 13, 10]);
    const bgFile = new File([imgBytes], 'table.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/upload background image/i), {
      target: { files: [bgFile] },
    });

    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.background.blobHash).toHaveLength(64);
    });
    const hash = useCampaignStore.getState().campaign.background.blobHash!;
    expect((await getBlob(hash))?.bytes).toEqual(imgBytes);
  });

  it('lists, creates, renames, switches, and deletes campaigns in SettingsPanel', async () => {
    const first = createDefaultCampaign('Alpha Run', 'camp-alpha');
    first.updatedAt = 1000;
    const second = createDefaultCampaign('Beta Run', 'camp-beta');
    second.updatedAt = 2000;
    await saveCampaign(first);
    await saveCampaign(second);
    useCampaignStore.getState().setCampaign(second);

    render(<Shell />);
    fireEvent.click(screen.getByRole('button', { name: /settings/i }));

    expect(await screen.findByText('Alpha Run')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/saved/i);

    // Switch to Alpha Run
    fireEvent.click(screen.getByRole('button', { name: /open campaign alpha run/i }));
    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.id).toBe('camp-alpha');
    });

    // Rename active campaign
    fireEvent.change(screen.getByLabelText(/^campaign name$/i), {
      target: { value: 'Alpha Renamed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^rename$/i }));
    expect(useCampaignStore.getState().campaign.name).toBe('Alpha Renamed');

    // Create a new campaign
    fireEvent.change(screen.getByLabelText(/new campaign name/i), {
      target: { value: 'Gamma Run' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^new$/i }));
    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.name).toBe('Gamma Run');
    });

    // Delete the active campaign ("Gamma Run") with confirm -> falls back to remaining saved campaign
    fireEvent.click(screen.getByRole('button', { name: /delete campaign gamma run/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm delete gamma run/i }));

    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.name).not.toBe('Gamma Run');
    });
  });
});
