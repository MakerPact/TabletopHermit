import { describe, it, expect } from 'vitest';
import {
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
  panViewport,
  MIN_SCALE,
  MAX_SCALE,
} from '../../src/engine/camera';
import { snapToGrid, measureGridDistance } from '../../src/engine/grid';

describe('camera math', () => {
  it('keeps the world point under the cursor stationary when zooming and clamps scale to [0.1, 5.0]', () => {
    const vp = { x: 120, y: -40, scale: 1 };
    const before = screenToWorld(300, 200, vp);
    const zoomed = zoomAtPoint(vp, 300, 200, 1.5);
    const after = screenToWorld(300, 200, zoomed);
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.y).toBeCloseTo(before.y, 5);

    expect(zoomAtPoint(vp, 0, 0, 100).scale).toBe(MAX_SCALE);
    expect(zoomAtPoint(vp, 0, 0, 0.0001).scale).toBe(MIN_SCALE);
  });

  it('converts between world and screen coordinates as inverses', () => {
    const vp = { x: -80, y: 45, scale: 2.5 };
    const screen = worldToScreen(40, -12, vp);
    expect(screen).toEqual({ x: 20, y: 15 });
    const world = screenToWorld(screen.x, screen.y, vp);
    expect(world.x).toBeCloseTo(40, 5);
    expect(world.y).toBeCloseTo(-12, 5);
  });

  it('pans viewport without mutating the input state', () => {
    const vp = { x: 10, y: 20, scale: 1.5 };
    const panned = panViewport(vp, -30, 15);
    expect(panned).toEqual({ x: -20, y: 35, scale: 1.5 });
    expect(vp).toEqual({ x: 10, y: 20, scale: 1.5 });
  });
});

describe('grid math', () => {
  const sq = {
    type: 'square' as const,
    visible: true,
    color: '#000',
    size: 50,
    opacity: 0.5,
    snap: true,
    unitsPerCell: 5,
    unitLabel: 'ft',
  };

  it('snaps corners and token centers on square grids and axial centers on pointy-top hex grids', () => {
    expect(snapToGrid(73, 128, sq, 'corner')).toEqual({ x: 50, y: 150 });
    expect(snapToGrid(73, 128, sq, 'center')).toEqual({ x: 75, y: 125 });

    const hex = { ...sq, type: 'hex' as const };
    const snappedHex = snapToGrid(10, 5, hex, 'center');
    expect(snappedHex.x).toBeCloseTo(0, 4);
    expect(snappedHex.y).toBeCloseTo(0, 4);

    // Non-origin pointy-top hex center: (q=1, r=0) -> x = 50 * sqrt(3), y = 0
    const snappedNeighbor = snapToGrid(50 * Math.sqrt(3) + 4, -3, hex, 'center');
    expect(snappedNeighbor.x).toBeCloseTo(50 * Math.sqrt(3), 4);
    expect(snappedNeighbor.y).toBeCloseTo(0, 4);
  });

  it('measures world distance in grid cells and configured units', () => {
    const dist = measureGridDistance({ x: 0, y: 0 }, { x: 150, y: 200 }, sq);
    expect(dist.cells).toBeCloseTo(5, 4);
    expect(dist.units).toBeCloseTo(25, 4);
    expect(dist.label).toBe('25 ft (5 cells)');
  });

  it('formats fractional measurements to 1 decimal without trailing zeros', () => {
    const dist = measureGridDistance({ x: 0, y: 0 }, { x: 25, y: 0 }, sq);
    expect(dist.cells).toBeCloseTo(0.5, 4);
    expect(dist.units).toBeCloseTo(2.5, 4);
    expect(dist.label).toBe('2.5 ft (0.5 cells)');

    const zero = measureGridDistance({ x: 10, y: 10 }, { x: 10, y: 10 }, sq);
    expect(zero.pixels).toBe(0);
    expect(zero.label).toBe('0 ft (0 cells)');
  });
});
