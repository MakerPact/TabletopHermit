import { beforeEach, describe, expect, it } from 'vitest';
import {
  computeResizedBounds,
  getDrawingBounds,
  getDrawingsInMarquee,
  getResizeHandles,
  hitTestDrawing,
  hitTestResizeHandle,
  resizeDrawingToBounds,
  translateDrawing,
} from '../../src/engine/drawing';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import type { ArrowDrawing, DiamondDrawing, RectDrawing } from '../../src/types/campaign';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Excalidraw-style Drawing Shapes, Resizing, Marquee & 10 Z-Levels', () => {
  beforeEach(() => {
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Drawing Test'));
  });

  it('hit-tests, translates, and resizes rect, diamond, and arrow shapes', () => {
    const layers = useCampaignStore.getState().campaign.layers;
    const layerId = layers[1]!.id;

    const diamond: DiamondDrawing = {
      id: 'dia-1',
      type: 'diamond',
      layerId,
      x: 100,
      y: 100,
      width: 100,
      height: 80,
      color: '#ffffff',
      fillColor: '#5865f244',
      lineWidth: 2,
      locked: false,
    };

    const arrow: ArrowDrawing = {
      id: 'arr-1',
      type: 'arrow',
      layerId,
      x1: 0,
      y1: 0,
      x2: 100,
      y2: 0,
      color: '#ffffff',
      lineWidth: 2,
      locked: false,
    };

    // Diamond center hits; far corner outside diamond does not
    expect(hitTestDrawing([diamond], layers, 150, 140, 1)?.id).toBe('dia-1');
    expect(hitTestDrawing([diamond], layers, 102, 102, 1)).toBeNull();

    // Arrow midpoint hits
    expect(hitTestDrawing([arrow], layers, 50, 0, 1)?.id).toBe('arr-1');

    // Translate
    const movedArrow = translateDrawing(arrow, 20, 30) as ArrowDrawing;
    expect(movedArrow.x1).toBe(20);
    expect(movedArrow.y2).toBe(30);

    // 8-handle resize on rect
    const rect: RectDrawing = {
      id: 'rect-1',
      type: 'rect',
      layerId,
      x: 10,
      y: 20,
      width: 100,
      height: 50,
      color: '#ffffff',
      lineWidth: 2,
      locked: false,
    };
    const origBounds = getDrawingBounds(rect);
    const handles = getResizeHandles(origBounds, 5);
    expect(handles).toHaveLength(8);

    const se = handles.find((h) => h.handle === 'se')!;
    expect(hitTestResizeHandle(origBounds, se.x, se.y, 1)).toBe('se');

    const nextBounds = computeResizedBounds(origBounds, 'se', 50, 30);
    const resized = resizeDrawingToBounds(rect, origBounds, nextBounds) as RectDrawing;
    expect(resized.x).toBe(10);
    expect(resized.y).toBe(20);
    expect(resized.width).toBe(150);
    expect(resized.height).toBe(80);
  });

  it('selects visible drawings intersecting a marquee box', () => {
    const layers = useCampaignStore.getState().campaign.layers;
    const layerId = layers[1]!.id;
    const r1: RectDrawing = {
      id: 'r1',
      type: 'rect',
      layerId,
      x: 10,
      y: 10,
      width: 40,
      height: 40,
      color: '#fff',
      lineWidth: 2,
      locked: false,
    };
    const r2: RectDrawing = {
      id: 'r2',
      type: 'rect',
      layerId,
      x: 200,
      y: 200,
      width: 40,
      height: 40,
      color: '#fff',
      lineWidth: 2,
      locked: false,
    };

    const hits = getDrawingsInMarquee([r1, r2], layers, {
      minX: 0,
      minY: 0,
      maxX: 60,
      maxY: 60,
    });
    expect(hits).toEqual(['r1']);
  });

  it('expands to 10 Z-levels, reorders layers up/down, and commits replaceDrawings undoably', () => {
    const store = useCampaignStore.getState();
    expect(store.campaign.layers).toHaveLength(4);

    store.ensureZLevels(10);
    const expanded = useCampaignStore.getState().campaign.layers;
    expect(expanded).toHaveLength(10);
    expect(expanded.map((l) => l.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

    const bottomId = expanded[0]!.id;
    useCampaignStore.getState().moveLayerOrder(bottomId, 'up');
    const afterMove = useCampaignStore.getState().campaign.layers;
    expect(afterMove.find((l) => l.id === bottomId)?.order).toBe(1);

    // replaceDrawings commits as a single undoable step
    const activeLayerId = useCampaignStore.getState().campaign.activeLayerId;
    const rect: RectDrawing = {
      id: 'r-undo',
      type: 'rect',
      layerId: activeLayerId,
      x: 0,
      y: 0,
      width: 50,
      height: 50,
      color: '#fff',
      lineWidth: 2,
      locked: false,
    };
    useCampaignStore.getState().addDrawing(rect);
    useCampaignStore.getState().replaceDrawings([{ ...rect, width: 120, height: 90 }]);
    expect((useCampaignStore.getState().campaign.drawings[0] as RectDrawing).width).toBe(120);

    useCampaignStore.getState().undo();
    expect((useCampaignStore.getState().campaign.drawings[0] as RectDrawing).width).toBe(50);
  });
});
