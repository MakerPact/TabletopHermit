import type { GridSettings } from '../types/campaign';

/** Round fractional axial coordinates (q, r) to the nearest hex cell. */
function hexRound(q: number, r: number): { q: number; r: number } {
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);

  const qDiff = Math.abs(rq - q);
  const rDiff = Math.abs(rr - r);
  const sDiff = Math.abs(rs - s);

  if (qDiff > rDiff && qDiff > sDiff) {
    rq = -rr - rs;
  } else if (rDiff > sDiff) {
    rr = -rq - rs;
  }

  return { q: rq || 0, r: rr || 0 };
}

/** Format a measurement rounded to 1 decimal place without trailing zeros. */
function formatMeasure(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  const rounded = Math.round(value * 10) / 10;
  return String(rounded || 0);
}

/**
 * Snap a world coordinate `(x, y)` to either square corners/cell centers or
 * pointy-top axial hex centers.
 */
export function snapToGrid(
  x: number,
  y: number,
  grid: GridSettings,
  mode: 'corner' | 'center',
): { x: number; y: number } {
  const size = grid.size;
  if (!Number.isFinite(size) || size <= 0) {
    return { x, y };
  }

  if (grid.type === 'square') {
    if (mode === 'center') {
      const half = size / 2;
      return {
        x: Math.floor(x / size) * size + half,
        y: Math.floor(y / size) * size + half,
      };
    }
    return {
      x: Math.round(x / size) * size || 0,
      y: Math.round(y / size) * size || 0,
    };
  }

  // Pointy-top hex grid: world -> fractional axial -> rounded axial -> world center.
  const sqrt3 = Math.sqrt(3);
  const q = ((sqrt3 / 3) * x - (1 / 3) * y) / size;
  const r = ((2 / 3) * y) / size;
  const axial = hexRound(q, r);

  const snappedX = size * (sqrt3 * axial.q + (sqrt3 / 2) * axial.r);
  const snappedY = size * ((3 / 2) * axial.r);
  return {
    x: snappedX || 0,
    y: snappedY || 0,
  };
}

/**
 * Measure Euclidean world-space distance between `a` and `b` in pixels,
 * grid cells, and configured grid units, with a formatted summary label.
 */
export function measureGridDistance(
  a: { x: number; y: number },
  b: { x: number; y: number },
  grid: GridSettings,
): { pixels: number; cells: number; units: number; label: string } {
  const pixels = Math.hypot(b.x - a.x, b.y - a.y);
  const validSize = Number.isFinite(grid.size) && grid.size > 0;
  const cells = validSize ? pixels / grid.size : 0;
  const units = Number.isFinite(grid.unitsPerCell) ? cells * grid.unitsPerCell : 0;
  const label = `${formatMeasure(units)} ${grid.unitLabel} (${formatMeasure(cells)} cells)`;
  return { pixels, cells, units, label };
}
