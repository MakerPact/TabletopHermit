// tests/store/useCampaignStore.test.ts
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  useCampaignStore,
  flushAutoSave,
} from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';
import * as blobStore from '../../src/storage/blobStore';
import type { DrawingObject } from '../../src/types/campaign';

function makeRect(
  id: string,
  layerId: string,
  overrides: Partial<Extract<DrawingObject, { type: 'rect' }>> = {},
): Extract<DrawingObject, { type: 'rect' }> {
  return {
    id,
    type: 'rect',
    layerId,
    x: 0,
    y: 0,
    width: 20,
    height: 20,
    color: '#fff',
    lineWidth: 2,
    locked: false,
    ...overrides,
  };
}

describe('useCampaignStore', () => {
  beforeEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Test'));
    const existing = await blobStore.listCampaigns();
    for (const item of existing) {
      await blobStore.deleteCampaign(item.id);
    }
  });

  afterEach(async () => {
    await flushAutoSave();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('blocks drawing/deleting on locked layers and refuses to delete the last layer', () => {
    const store = useCampaignStore.getState();
    const drawLayerId = store.campaign.activeLayerId;
    store.toggleLayerLock(drawLayerId);

    store.addDrawing({
      id: 'd1',
      type: 'rect',
      layerId: drawLayerId,
      x: 0,
      y: 0,
      width: 20,
      height: 20,
      color: '#fff',
      lineWidth: 2,
      locked: false,
    });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(0);

    // Delete down to 1 layer, ensure last layer cannot be deleted
    for (const l of [...useCampaignStore.getState().campaign.layers]) {
      useCampaignStore.getState().deleteLayer(l.id);
    }
    expect(useCampaignStore.getState().campaign.layers).toHaveLength(1);
  });

  it('supports undo/redo across drawings and groups/ungroups selections', () => {
    const layerId = useCampaignStore.getState().campaign.activeLayerId;
    useCampaignStore.getState().addDrawing({
      id: 'a',
      type: 'rect',
      layerId,
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      color: '#000',
      lineWidth: 2,
      locked: false,
    });
    useCampaignStore.getState().addDrawing({
      id: 'b',
      type: 'rect',
      layerId,
      x: 20,
      y: 0,
      width: 10,
      height: 10,
      color: '#000',
      lineWidth: 2,
      locked: false,
    });
    useCampaignStore.setState({ selectedDrawingIds: ['a', 'b'] });
    useCampaignStore.getState().groupSelectedDrawings();
    const gid = useCampaignStore.getState().campaign.drawings[0]!.groupId;
    expect(gid).toBeTruthy();
    expect(useCampaignStore.getState().campaign.drawings[1]!.groupId).toBe(gid);

    useCampaignStore.getState().undo();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBeUndefined();
    useCampaignStore.getState().redo();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBe(gid);

    useCampaignStore.setState({ selectedDrawingIds: ['a', 'b'] });
    useCampaignStore.getState().ungroupSelectedDrawings();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBeUndefined();
    expect(useCampaignStore.getState().campaign.drawings[1]!.groupId).toBeUndefined();

    useCampaignStore.getState().undo();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBe(gid);
    expect(useCampaignStore.getState().campaign.drawings[1]!.groupId).toBe(gid);
  });

  it('refuses locked-layer and locked-drawing mutations without adding undo history', () => {
    const layerId = useCampaignStore.getState().campaign.activeLayerId;
    const otherLayerId = useCampaignStore.getState().campaign.layers[0]!.id;

    useCampaignStore.getState().addDrawing(makeRect('unlocked', layerId));
    useCampaignStore.getState().addDrawing(makeRect('locked-obj', layerId, { locked: true }));
    useCampaignStore.getState().addDrawing(makeRect('other-layer', otherLayerId));
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(3);

    // Refuses adding onto a locked layer without recording history
    useCampaignStore.getState().toggleLayerLock(otherLayerId);
    useCampaignStore.getState().setCampaign(useCampaignStore.getState().campaign);
    expect(useCampaignStore.getState().canUndo).toBe(false);

    useCampaignStore.getState().addDrawing(makeRect('blocked-add', otherLayerId));
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(3);
    expect(useCampaignStore.getState().canUndo).toBe(false);

    // Refuses deleting a drawing on a locked layer or a locked drawing
    useCampaignStore.getState().setSelectedDrawingIds(['locked-obj', 'other-layer']);
    useCampaignStore.getState().deleteSelectedDrawings();
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(3);
    expect(useCampaignStore.getState().canUndo).toBe(false);

    // Refuses grouping when any selected drawing is locked or on a locked layer
    useCampaignStore.getState().setSelectedDrawingIds(['unlocked', 'locked-obj']);
    useCampaignStore.getState().groupSelectedDrawings();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBeUndefined();
    expect(useCampaignStore.getState().canUndo).toBe(false);

    useCampaignStore.getState().setSelectedDrawingIds(['unlocked', 'other-layer']);
    useCampaignStore.getState().groupSelectedDrawings();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBeUndefined();
    expect(useCampaignStore.getState().canUndo).toBe(false);

    // Unlock layer, group unlocked drawings, then lock one and verify ungroup refuses
    useCampaignStore.getState().toggleLayerLock(otherLayerId);
    useCampaignStore.getState().setSelectedDrawingIds(['unlocked', 'other-layer']);
    useCampaignStore.getState().groupSelectedDrawings();
    const gid = useCampaignStore.getState().campaign.drawings[0]!.groupId;
    expect(gid).toBeTruthy();

    useCampaignStore.getState().toggleLayerLock(otherLayerId);
    const prevUndoState = useCampaignStore.getState().campaign;
    useCampaignStore.getState().ungroupSelectedDrawings();
    expect(useCampaignStore.getState().campaign).toEqual(prevUndoState);

    // Deleting mixed selection deletes only unlocked items on unlocked layers
    useCampaignStore.getState().setSelectedDrawingIds(['unlocked', 'locked-obj', 'other-layer']);
    useCampaignStore.getState().deleteSelectedDrawings();
    expect(useCampaignStore.getState().campaign.drawings.map((d) => d.id)).toEqual([
      'locked-obj',
      'other-layer',
    ]);
    expect(useCampaignStore.getState().selectedDrawingIds).toEqual([
      'locked-obj',
      'other-layer',
    ]);
  });

  it('manages layers, removes layer entities on deleteLayer, and reassigns activeLayerId', () => {
    const store = useCampaignStore.getState();
    store.addLayer('GM Notes');
    const customLayer = useCampaignStore
      .getState()
      .campaign.layers.find((l) => l.name === 'GM Notes');
    expect(customLayer).toBeDefined();
    expect(customLayer!.kind).toBe('custom');
    expect(customLayer!.visible).toBe(true);
    expect(customLayer!.locked).toBe(false);

    store.renameLayer(customLayer!.id, '  Renamed Layer  ');
    expect(
      useCampaignStore.getState().campaign.layers.find((l) => l.id === customLayer!.id)?.name,
    ).toBe('Renamed Layer');

    store.renameLayer(customLayer!.id, '   ');
    expect(
      useCampaignStore.getState().campaign.layers.find((l) => l.id === customLayer!.id)?.name,
    ).toBe('Renamed Layer');

    store.toggleLayerVisibility(customLayer!.id);
    expect(
      useCampaignStore.getState().campaign.layers.find((l) => l.id === customLayer!.id)?.visible,
    ).toBe(false);

    // Place drawing, sticky note, and asset on customLayer and make it active
    store.setActiveLayer(customLayer!.id);
    store.addDrawing(makeRect('layer-draw', customLayer!.id));
    const noteId = store.addStickyNote(50, 60);
    store.mutateCampaign((draft) => {
      draft.assets.push({
        id: 'asset-1',
        kind: 'image',
        role: 'map',
        title: 'Map',
        blobHash: 'a'.repeat(64),
        layerId: customLayer!.id,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        zIndex: 1,
        locked: false,
      });
    });
    store.setSelectedDrawingIds(['layer-draw']);
    store.setSelectedEntityId(noteId);

    // Delete active custom layer -> cascades entities and reassigns activeLayerId
    store.deleteLayer(customLayer!.id);
    const afterDelete = useCampaignStore.getState();
    expect(afterDelete.campaign.layers.some((l) => l.id === customLayer!.id)).toBe(false);
    expect(afterDelete.campaign.drawings).toHaveLength(0);
    expect(afterDelete.campaign.stickyNotes).toHaveLength(0);
    expect(afterDelete.campaign.assets).toHaveLength(0);
    expect(afterDelete.campaign.activeLayerId).not.toBe(customLayer!.id);
    expect(
      afterDelete.campaign.layers.some((l) => l.id === afterDelete.campaign.activeLayerId),
    ).toBe(true);
    expect(afterDelete.selectedDrawingIds).toEqual([]);
    expect(afterDelete.selectedEntityId).toBeNull();

    // Overlay layer can be deleted while more than 1 layer exists
    const overlayLayer = afterDelete.campaign.layers.find((l) => l.kind === 'overlay');
    expect(overlayLayer).toBeDefined();
    store.deleteLayer(overlayLayer!.id);
    expect(
      useCampaignStore.getState().campaign.layers.some((l) => l.id === overlayLayer!.id),
    ).toBe(false);
  });

  it('caps undo history at 50 entries and clears future on new recorded mutation', () => {
    const layerId = useCampaignStore.getState().campaign.activeLayerId;
    for (let i = 1; i <= 60; i++) {
      useCampaignStore.getState().addDrawing(makeRect(`d-${i}`, layerId, { x: i }));
    }
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(60);
    expect(useCampaignStore.getState().canUndo).toBe(true);
    expect(useCampaignStore.getState().canRedo).toBe(false);

    let undoCount = 0;
    while (useCampaignStore.getState().canUndo) {
      useCampaignStore.getState().undo();
      undoCount += 1;
    }
    expect(undoCount).toBe(50);
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(10);
    expect(useCampaignStore.getState().canRedo).toBe(true);

    useCampaignStore.getState().redo();
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(11);

    // New mutation after undo drops redo history
    useCampaignStore.getState().addDrawing(makeRect('branch', layerId));
    expect(useCampaignStore.getState().canRedo).toBe(false);
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(12);
  });

  it('resets history, selection, and cancels pending autosave on setCampaign', async () => {
    vi.useFakeTimers();
    const doc1 = createDefaultCampaign('Campaign One');
    useCampaignStore.getState().setCampaign(doc1);

    useCampaignStore.getState().addStickyNote(10, 20);
    useCampaignStore.getState().setSelectedDrawingIds(['ghost']);
    useCampaignStore.getState().setSelectedEntityId('note-ghost');
    expect(useCampaignStore.getState().canUndo).toBe(true);
    expect(useCampaignStore.getState().saveStatus).toBe('saving');

    const doc2 = createDefaultCampaign('Campaign Two');
    useCampaignStore.getState().setCampaign(doc2);

    const state = useCampaignStore.getState();
    expect(state.campaign.id).toBe(doc2.id);
    expect(state.canUndo).toBe(false);
    expect(state.canRedo).toBe(false);
    expect(state.selectedDrawingIds).toEqual([]);
    expect(state.selectedEntityId).toBeNull();
    expect(state.saveStatus).toBe('saved');

    await vi.advanceTimersByTimeAsync(1000);
    vi.useRealTimers();
    expect(await blobStore.loadCampaign(doc1.id)).toBeNull();
  });

  it('does not record viewport changes or UI tool/selection setters in undo history', () => {
    const store = useCampaignStore.getState();
    const layerId = store.campaign.activeLayerId;

    store.setActiveTool('pen');
    store.setDrawingColor('#ff5500');
    store.setLineWidth(6);
    store.setSelectedDrawingIds(['x']);
    store.setSelectedEntityId('y');
    store.setViewport({ x: 120, y: -40, scale: 1.5 });

    let state = useCampaignStore.getState();
    expect(state.activeTool).toBe('pen');
    expect(state.drawingColor).toBe('#ff5500');
    expect(state.lineWidth).toBe(6);
    expect(state.campaign.viewport).toEqual({ x: 120, y: -40, scale: 1.5 });
    expect(state.canUndo).toBe(false);

    // Undo of a drawing edit preserves the current viewport when panning happened afterward
    store.addDrawing(makeRect('keep-vp', layerId));
    expect(useCampaignStore.getState().canUndo).toBe(true);
    store.setViewport({ x: 300, y: 200, scale: 2 });
    store.undo();

    state = useCampaignStore.getState();
    expect(state.campaign.drawings).toHaveLength(0);
    expect(state.canUndo).toBe(false);
    expect(state.campaign.viewport).toEqual({ x: 300, y: 200, scale: 2 });
  });

  it('creates/updates/deletes sticky notes, increments nextZIndex monotonically, and handles bookmarks', () => {
    const store = useCampaignStore.getState();
    const z1 = store.nextZIndex();
    const z2 = store.nextZIndex();
    expect(z2).toBeGreaterThan(z1);
    expect(useCampaignStore.getState().campaign.zCounter).toBe(z2);
    expect(useCampaignStore.getState().canUndo).toBe(false);

    const noteId = store.addStickyNote(120, 240);
    const createdNote = useCampaignStore
      .getState()
      .campaign.stickyNotes.find((n) => n.id === noteId);
    expect(createdNote).toBeDefined();
    expect(createdNote!.x).toBe(120);
    expect(createdNote!.y).toBe(240);
    expect(createdNote!.zIndex).toBeGreaterThan(z2);

    store.updateStickyNote(noteId, { text: 'Secret door behind bookcase', color: '#bae6fd' });
    expect(useCampaignStore.getState().campaign.stickyNotes[0]).toMatchObject({
      text: 'Secret door behind bookcase',
      color: '#bae6fd',
    });

    store.deleteStickyNote(noteId);
    expect(useCampaignStore.getState().campaign.stickyNotes).toHaveLength(0);

    // Scene bookmarks save and restore viewport without adding undo entries for loadSceneBookmark
    store.setViewport({ x: -150, y: 80, scale: 1.75 });
    store.saveSceneBookmark('1');
    store.setViewport({ x: 0, y: 0, scale: 1 });
    const undoBeforeLoad = useCampaignStore.getState().canUndo;
    store.loadSceneBookmark('1');
    expect(useCampaignStore.getState().campaign.viewport).toEqual({
      x: -150,
      y: 80,
      scale: 1.75,
    });
    expect(useCampaignStore.getState().canUndo).toBe(undoBeforeLoad);

    // Missing bookmark key is a no-op
    store.loadSceneBookmark('9');
    expect(useCampaignStore.getState().campaign.viewport).toEqual({
      x: -150,
      y: 80,
      scale: 1.75,
    });
  });

  it('updates grid, background, and campaign name with undo/redo support', () => {
    const store = useCampaignStore.getState();
    store.updateGrid({ type: 'hex', snap: true, size: 64 });
    store.setBackground({ surface: 'wood', tiling: true });
    store.renameCampaign('  Mythic Solo Run  ');

    let state = useCampaignStore.getState();
    expect(state.campaign.grid).toMatchObject({ type: 'hex', snap: true, size: 64 });
    expect(state.campaign.background).toMatchObject({ surface: 'wood', tiling: true });
    expect(state.campaign.name).toBe('Mythic Solo Run');

    store.renameCampaign('   ');
    expect(useCampaignStore.getState().campaign.name).toBe('Mythic Solo Run');

    store.undo();
    expect(useCampaignStore.getState().campaign.name).toBe('Test');
  });

  it('debounces autosave by 500ms, flushes via flushAutoSave, and reports save errors', async () => {
    // 1. Real IndexedDB round-trip with flushAutoSave
    const doc = createDefaultCampaign('Autosave Campaign');
    useCampaignStore.getState().setCampaign(doc);
    useCampaignStore.getState().renameCampaign('Persisted Title');
    expect(useCampaignStore.getState().saveStatus).toBe('saving');

    await flushAutoSave();
    expect(useCampaignStore.getState().saveStatus).toBe('saved');

    const loaded = await blobStore.loadCampaign(doc.id);
    expect(loaded).toEqual(useCampaignStore.getState().campaign);

    // 2. 500ms debounce timer verification (multiple rapid mutations coalesce)
    vi.useFakeTimers();
    const saveSpy = vi.spyOn(blobStore, 'saveCampaign').mockResolvedValue(undefined);

    useCampaignStore.getState().updateGrid({ visible: false });
    expect(useCampaignStore.getState().saveStatus).toBe('saving');
    await vi.advanceTimersByTimeAsync(300);
    useCampaignStore.getState().updateGrid({ size: 80 });
    await vi.advanceTimersByTimeAsync(499);
    expect(saveSpy).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(useCampaignStore.getState().saveStatus).toBe('saved');

    // 3. Error status when saveCampaign fails
    saveSpy.mockRejectedValueOnce(new Error('QuotaExceededError'));
    useCampaignStore.getState().renameCampaign('Will Fail');
    await vi.advanceTimersByTimeAsync(500);
    expect(useCampaignStore.getState().saveStatus).toBe('error');

    // 4. All store state remains strictly JSON-serializable
    const stateJson = JSON.parse(JSON.stringify(useCampaignStore.getState().campaign));
    expect(stateJson).toEqual(useCampaignStore.getState().campaign);
  });
});
