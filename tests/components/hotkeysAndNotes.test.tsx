import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, fireEvent, screen, waitFor } from '@testing-library/react';
import { App } from '../../src/App';
import { CanvasViewport } from '../../src/components/CanvasViewport';
import { MAX_SCALE, MIN_SCALE } from '../../src/engine/camera';
import {
  deleteCampaign,
  listCampaigns,
  putBlob,
  saveCampaign,
} from '../../src/storage/blobStore';
import { flushAutoSave, useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

async function clearStoredCampaigns(): Promise<void> {
  const existing = await listCampaigns();
  for (const item of existing) {
    await deleteCampaign(item.id);
  }
}

describe('Canvas hotkeys & sticky notes', () => {
  beforeEach(async () => {
    localStorage.clear();
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Hotkey Test'));
    useCampaignStore.getState().setActiveTool('select');
    await clearStoredCampaigns();
  });

  afterEach(async () => {
    await flushAutoSave();
    vi.restoreAllMocks();
  });

  it('pans with WASD and bookmarks scenes with Shift+1 / 1, but ignores keys inside text inputs', async () => {
    render(<App />);
    act(() => {
      useCampaignStore.getState().addStickyNote(100, 100);
    });
    const noteBody = screen.getByPlaceholderText(/write note/i);

    const startX = useCampaignStore.getState().campaign.viewport.x;
    fireEvent.keyDown(noteBody, { key: 'a' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(startX);

    fireEvent.keyDown(window, { key: 'a' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(startX + 50);

    fireEvent.keyDown(window, { key: '1', shiftKey: true });
    fireEvent.keyDown(window, { key: 'd' });
    fireEvent.keyDown(window, { key: '1' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(startX + 50);

    // Let App boot settle cleanly before teardown.
    await act(async () => {});
  });

  it('supports real-keyboard Shift+1 (Digit1/!), +/- zoom, Space pan, Escape reset, and Ctrl+Z/Y undo/redo', () => {
    render(
      <CanvasViewport>
        <div data-testid="world-child">Asset Slot</div>
      </CanvasViewport>,
    );

    const viewport = screen.getByTestId('canvas-viewport');
    expect(screen.getByTestId('world-child')).toBeInTheDocument();

    // W/S pan
    fireEvent.keyDown(window, { key: 'w' });
    expect(useCampaignStore.getState().campaign.viewport.y).toBe(50);
    fireEvent.keyDown(window, { key: 's' });
    expect(useCampaignStore.getState().campaign.viewport.y).toBe(0);

    // Real-keyboard Shift+1 emits key '!' with code 'Digit1'
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: '!', code: 'Digit1', shiftKey: true });
    fireEvent.keyDown(window, { key: 'd' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(0);
    fireEvent.keyDown(window, { key: '1', code: 'Digit1' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(50);

    // +/= and - zoom at center
    fireEvent.keyDown(window, { key: '=', code: 'Equal' });
    expect(useCampaignStore.getState().campaign.viewport.scale).toBeCloseTo(1.2, 5);
    fireEvent.keyDown(window, { key: '-', code: 'Minus' });
    expect(useCampaignStore.getState().campaign.viewport.scale).toBeCloseTo(1, 5);

    // Space temporary pan
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    fireEvent.pointerDown(viewport, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 140, clientY: 125 });
    fireEvent.pointerUp(window, { pointerId: 1 });
    fireEvent.keyUp(window, { key: ' ', code: 'Space' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBeCloseTo(90, 5);
    expect(useCampaignStore.getState().campaign.viewport.y).toBeCloseTo(25, 5);

    // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y undo & redo
    act(() => {
      useCampaignStore.getState().addStickyNote(20, 20);
    });
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(0);

    fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(0);

    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(1);

    // Escape deselects drawings and resets active tool to select
    act(() => {
      useCampaignStore.getState().setActiveTool('pen');
      useCampaignStore.getState().setSelectedDrawingIds(['missing-or-selected']);
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useCampaignStore.getState().activeTool).toBe('select');
    expect(useCampaignStore.getState().selectedDrawingIds).toEqual([]);
  });

  it('clamps wheel zoom within [MIN_SCALE, MAX_SCALE] on the viewport', () => {
    render(<CanvasViewport />);
    const viewport = screen.getByTestId('canvas-viewport');

    for (let i = 0; i < 30; i++) {
      fireEvent.wheel(viewport, { deltaY: -120, clientX: 200, clientY: 150 });
    }
    expect(useCampaignStore.getState().campaign.viewport.scale).toBe(MAX_SCALE);

    for (let i = 0; i < 50; i++) {
      fireEvent.wheel(viewport, { deltaY: 120, clientX: 200, clientY: 150 });
    }
    expect(useCampaignStore.getState().campaign.viewport.scale).toBe(MIN_SCALE);
  });

  it('ignores Delete and Backspace inside textareas and inputs, but deletes selected drawings from canvas', () => {
    render(<CanvasViewport />);

    const layerId = useCampaignStore.getState().campaign.activeLayerId;
    act(() => {
      useCampaignStore.getState().addDrawing({
        id: 'draw-del-1',
        type: 'rect',
        layerId,
        x: 10,
        y: 10,
        width: 40,
        height: 40,
        color: '#ffffff',
        lineWidth: 2,
        locked: false,
      });
      useCampaignStore.getState().setSelectedDrawingIds(['draw-del-1']);
      useCampaignStore.getState().addStickyNote(200, 200);
    });

    const noteBody = screen.getByPlaceholderText(/write note/i);
    fireEvent.keyDown(noteBody, { key: 'Delete' });
    fireEvent.keyDown(noteBody, { key: 'Backspace' });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'Delete' });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(0);
    expect(useCampaignStore.getState().selectedDrawingIds).toEqual([]);
  });

  it('creates drawings with drawing tools, measures distance with ruler, and drags grouped drawings in one undo step', () => {
    render(<CanvasViewport />);
    const viewport = screen.getByTestId('canvas-viewport');

    // Rect tool with snap disabled
    act(() => {
      useCampaignStore.getState().setActiveTool('rect');
    });
    fireEvent.pointerDown(viewport, { pointerId: 2, button: 0, clientX: 25, clientY: 35 });
    fireEvent.pointerMove(window, { pointerId: 2, clientX: 85, clientY: 115 });
    fireEvent.pointerUp(window, { pointerId: 2 });

    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(1);
    expect(useCampaignStore.getState().campaign.drawings[0]).toMatchObject({
      type: 'rect',
      x: 25,
      y: 35,
      width: 60,
      height: 80,
    });

    // Pen, Line, Circle, and inline Text prompt
    act(() => {
      useCampaignStore.getState().setActiveTool('line');
    });
    fireEvent.pointerDown(viewport, { pointerId: 3, button: 0, clientX: 150, clientY: 20 });
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 200, clientY: 70 });
    fireEvent.pointerUp(window, { pointerId: 3 });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(2);

    act(() => {
      useCampaignStore.getState().setActiveTool('text');
    });
    fireEvent.pointerDown(viewport, { pointerId: 4, button: 0, clientX: 300, clientY: 100 });
    const textInput = screen.getByLabelText(/canvas text input/i);
    fireEvent.change(textInput, { target: { value: 'Watchtower' } });
    fireEvent.keyDown(textInput, { key: 'Enter' });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(3);
    expect(useCampaignStore.getState().campaign.drawings[2]).toMatchObject({
      type: 'text',
      text: 'Watchtower',
    });

    // Ruler tool computes measureGridDistance pill label
    act(() => {
      useCampaignStore.getState().setActiveTool('ruler');
    });
    fireEvent.pointerDown(viewport, { pointerId: 5, button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(window, { pointerId: 5, clientX: 150, clientY: 0 });
    fireEvent.pointerUp(window, { pointerId: 5 });
    expect(viewport).toHaveAttribute('data-ruler-label', '15 ft (3 cells)');

    // Select & drag rect in 1 history entry
    act(() => {
      useCampaignStore.getState().setActiveTool('select');
    });
    const drawingsBeforeDrag = useCampaignStore.getState().campaign.drawings.length;
    expect(drawingsBeforeDrag).toBe(3);

    fireEvent.pointerDown(viewport, { pointerId: 6, button: 0, clientX: 50, clientY: 70 });
    fireEvent.pointerMove(window, { pointerId: 6, clientX: 60, clientY: 80 });
    fireEvent.pointerMove(window, { pointerId: 6, clientX: 70, clientY: 90 });
    fireEvent.pointerUp(window, { pointerId: 6 });

    expect(useCampaignStore.getState().campaign.drawings[0]).toMatchObject({
      type: 'rect',
      x: 45,
      y: 55,
    });
    act(() => {
      useCampaignStore.getState().undo();
    });
    expect(useCampaignStore.getState().campaign.drawings[0]).toMatchObject({
      type: 'rect',
      x: 25,
      y: 35,
    });
  });

  it('moves, resizes, recolors, deletes, and coalesces text edits on StickyNoteItem', () => {
    act(() => {
      useCampaignStore.getState().setViewport({ x: 0, y: 0, scale: 2 });
    });
    render(<CanvasViewport />);

    let noteId = '';
    act(() => {
      noteId = useCampaignStore.getState().addStickyNote(100, 100);
    });

    // Drag header by 40px screen = 20px world at scale 2
    const header = screen.getByLabelText(/drag sticky note/i);
    fireEvent.pointerDown(header, { pointerId: 10, button: 0, clientX: 200, clientY: 200 });
    fireEvent.pointerMove(window, { pointerId: 10, clientX: 240, clientY: 220 });
    fireEvent.pointerUp(window, { pointerId: 10 });

    expect(useCampaignStore.getState().campaign.stickyNotes[0]).toMatchObject({
      x: 120,
      y: 110,
    });

    // Resize handle by 60px screen = 30px world at scale 2
    const resizeHandle = screen.getByLabelText(/resize sticky note/i);
    fireEvent.pointerDown(resizeHandle, { pointerId: 11, button: 0, clientX: 300, clientY: 300 });
    fireEvent.pointerMove(window, { pointerId: 11, clientX: 360, clientY: 340 });
    fireEvent.pointerUp(window, { pointerId: 11 });

    expect(useCampaignStore.getState().campaign.stickyNotes[0]).toMatchObject({
      width: 250,
      height: 200,
    });

    // Change color
    fireEvent.click(screen.getByRole('button', { name: /mint note color/i }));
    expect(useCampaignStore.getState().campaign.stickyNotes[0]?.color).toBe('#bbf7d0');

    // Coalesce multiple keystrokes into a single undo entry on blur
    const textarea = screen.getByPlaceholderText(/write note/i);
    fireEvent.focus(textarea);
    fireEvent.change(textarea, { target: { value: 'H' } });
    fireEvent.change(textarea, { target: { value: 'He' } });
    fireEvent.change(textarea, { target: { value: 'Hello' } });
    expect(useCampaignStore.getState().campaign.stickyNotes[0]?.text).toBe('Hello');

    fireEvent.blur(textarea);
    act(() => {
      useCampaignStore.getState().undo();
    });
    expect(useCampaignStore.getState().campaign.stickyNotes[0]?.text).toBe('');

    // Delete sticky note
    fireEvent.click(screen.getByRole('button', { name: /delete sticky note/i }));
    expect(useCampaignStore.getState().campaign.stickyNotes.find((n) => n.id === noteId)).toBeUndefined();
  });

  it('restores last active campaign from IndexedDB on App boot and renders blob/CSS backgrounds', async () => {
    const saved = createDefaultCampaign('Restored Campaign', 'restored-camp-id');
    saved.background.surface = 'felt';
    const bgBytes = new Uint8Array([137, 80, 78, 71]);
    const bgHash = await putBlob(bgBytes, 'image/png', 'felt.png');
    saved.background.blobHash = bgHash;
    await saveCampaign(saved);
    localStorage.setItem('th-last-campaign', saved.id);

    render(<App />);

    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.id).toBe('restored-camp-id');
    });
    expect(localStorage.getItem('th-last-campaign')).toBe('restored-camp-id');

    await waitFor(() => {
      const surface = document.querySelector('.th-canvas-surface');
      expect(surface).toHaveAttribute('data-surface', 'felt');
      expect((surface as HTMLElement).style.backgroundImage).toContain('blob:');
    });
  });

  it('falls back to most recently updated campaign on App boot, updates th-last-campaign on switch, and guards locked layers / hex grid / pen & circle tools', async () => {
    const older = createDefaultCampaign('Older Run', 'older-id');
    older.updatedAt = 1000;
    const newer = createDefaultCampaign('Newer Run', 'newer-id');
    newer.updatedAt = 5000;
    await saveCampaign(older);
    await saveCampaign(newer);

    render(<App />);

    await waitFor(() => {
      expect(useCampaignStore.getState().campaign.id).toBe('newer-id');
    });
    expect(localStorage.getItem('th-last-campaign')).toBe('newer-id');

    // Switching campaigns persists th-last-campaign
    act(() => {
      useCampaignStore.getState().setCampaign(older);
    });
    await waitFor(() => {
      expect(localStorage.getItem('th-last-campaign')).toBe('older-id');
    });

    // Hex grid, pen, circle, pan tool, and locked-layer protection
    const viewport = screen.getByTestId('canvas-viewport');
    act(() => {
      useCampaignStore.getState().updateGrid({ type: 'hex', snap: true });
      useCampaignStore.getState().setActiveTool('pen');
    });
    fireEvent.pointerDown(viewport, { pointerId: 21, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { pointerId: 21, clientX: 40, clientY: 50 });
    fireEvent.pointerUp(window, { pointerId: 21 });

    act(() => {
      useCampaignStore.getState().setActiveTool('circle');
    });
    fireEvent.pointerDown(viewport, { pointerId: 22, button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(window, { pointerId: 22, clientX: 100, clientY: 50 });
    fireEvent.pointerUp(window, { pointerId: 22 });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(2);

    // Locked active layer prevents new drawings
    act(() => {
      const layerId = useCampaignStore.getState().campaign.activeLayerId;
      useCampaignStore.getState().toggleLayerLock(layerId);
      useCampaignStore.getState().setActiveTool('rect');
    });
    fireEvent.pointerDown(viewport, { pointerId: 23, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { pointerId: 23, clientX: 80, clientY: 80 });
    fireEvent.pointerUp(window, { pointerId: 23 });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(2);

    // Pan tool drag
    act(() => {
      useCampaignStore.getState().setActiveTool('pan');
    });
    const prevX = useCampaignStore.getState().campaign.viewport.x;
    fireEvent.pointerDown(viewport, { pointerId: 24, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 24, clientX: 130, clientY: 120 });
    fireEvent.pointerUp(window, { pointerId: 24 });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(prevX + 30);

    // Input in Shell drawer ignores hotkeys
    const layerInput = screen.getByLabelText(/new layer name/i);
    fireEvent.keyDown(layerInput, { key: 'a' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(prevX + 30);
  });
});
