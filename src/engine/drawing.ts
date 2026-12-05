import type { DrawingObject, Layer } from '../types/campaign';

export interface DrawingBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const DEFAULT_SCREEN_TOLERANCE_PX = 5;
const TEXT_WIDTH_RATIO = 0.6;
const TEXT_ASCENT_RATIO = 0.8;
const TEXT_DESCENT_RATIO = 0.2;

function safeNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function safeDelta(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function pointInBounds(wx: number, wy: number, bounds: DrawingBounds): boolean {
  return (
    wx >= bounds.minX &&
    wx <= bounds.maxX &&
    wy >= bounds.minY &&
    wy <= bounds.maxY
  );
}

function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (!Number.isFinite(lenSq) || lenSq === 0) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

function hitTestSingle(
  obj: DrawingObject,
  wx: number,
  wy: number,
  safeScale: number,
): boolean {
  const strokeTolerance =
    safeNonNegative(obj.lineWidth) / 2 + DEFAULT_SCREEN_TOLERANCE_PX / safeScale;

  switch (obj.type) {
    case 'pen': {
      if (obj.points.length === 0) {
        return false;
      }
      if (obj.points.length === 1) {
        const pt = obj.points[0]!;
        return Math.hypot(wx - pt.x, wy - pt.y) <= strokeTolerance;
      }
      for (let i = 0; i < obj.points.length - 1; i++) {
        const a = obj.points[i]!;
        const b = obj.points[i + 1]!;
        if (pointToSegmentDistance(wx, wy, a.x, a.y, b.x, b.y) <= strokeTolerance) {
          return true;
        }
      }
      return false;
    }
    case 'line':
      return (
        pointToSegmentDistance(wx, wy, obj.x1, obj.y1, obj.x2, obj.y2) <=
        strokeTolerance
      );
    case 'rect':
      return pointInBounds(wx, wy, getDrawingBounds(obj));
    case 'circle': {
      if (!Number.isFinite(obj.radius) || obj.radius < 0) {
        return false;
      }
      return Math.hypot(wx - obj.x, wy - obj.y) <= obj.radius;
    }
    case 'text':
      return pointInBounds(wx, wy, getDrawingBounds(obj));
  }
}

/** Compute the world-space axis-aligned bounding box for any drawing object. */
export function getDrawingBounds(obj: DrawingObject): DrawingBounds {
  switch (obj.type) {
    case 'pen': {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of obj.points) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      if (!Number.isFinite(minX)) {
        return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
      }
      const halfStroke = safeNonNegative(obj.lineWidth) / 2;
      return {
        minX: minX - halfStroke,
        minY: minY - halfStroke,
        maxX: maxX + halfStroke,
        maxY: maxY + halfStroke,
      };
    }
    case 'line': {
      const halfStroke = safeNonNegative(obj.lineWidth) / 2;
      return {
        minX: Math.min(obj.x1, obj.x2) - halfStroke,
        minY: Math.min(obj.y1, obj.y2) - halfStroke,
        maxX: Math.max(obj.x1, obj.x2) + halfStroke,
        maxY: Math.max(obj.y1, obj.y2) + halfStroke,
      };
    }
    case 'rect':
      return {
        minX: Math.min(obj.x, obj.x + obj.width),
        minY: Math.min(obj.y, obj.y + obj.height),
        maxX: Math.max(obj.x, obj.x + obj.width),
        maxY: Math.max(obj.y, obj.y + obj.height),
      };
    case 'circle': {
      const radius = safeNonNegative(obj.radius);
      return {
        minX: obj.x - radius,
        minY: obj.y - radius,
        maxX: obj.x + radius,
        maxY: obj.y + radius,
      };
    }
    case 'text': {
      const fontSize = safeNonNegative(obj.fontSize);
      const width = obj.text.length * fontSize * TEXT_WIDTH_RATIO;
      return {
        minX: obj.x,
        minY: obj.y - fontSize * TEXT_ASCENT_RATIO,
        maxX: obj.x + width,
        maxY: obj.y + fontSize * TEXT_DESCENT_RATIO,
      };
    }
  }
}

/**
 * Find the topmost visible drawing at world coordinate `(wx, wy)`.
 * Skips invisible/missing layers and prioritizes higher `layer.order`,
 * breaking ties by reverse array order (last drawn on top).
 */
export function hitTestDrawing(
  drawings: DrawingObject[],
  layers: Layer[],
  wx: number,
  wy: number,
  scale: number,
): DrawingObject | null {
  if (!Number.isFinite(wx) || !Number.isFinite(wy) || drawings.length === 0) {
    return null;
  }

  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const layerById = new Map<string, Layer>(layers.map((l) => [l.id, l]));

  let best: DrawingObject | null = null;
  let bestOrder = -Infinity;

  for (let i = drawings.length - 1; i >= 0; i--) {
    const obj = drawings[i]!;
    const layer = layerById.get(obj.layerId);
    if (!layer || !layer.visible) {
      continue;
    }

    const order = Number.isFinite(layer.order) ? layer.order : 0;
    if (order <= bestOrder) {
      continue;
    }

    if (hitTestSingle(obj, wx, wy, safeScale)) {
      best = obj;
      bestOrder = order;
    }
  }

  return best;
}

/**
 * Expand `selectedIds` to include all members sharing a non-empty `groupId`
 * with any selected drawing, deduplicated in drawing array order.
 */
export function expandSelectionWithGroups(
  selectedIds: string[],
  drawings: DrawingObject[],
): string[] {
  if (selectedIds.length === 0 || drawings.length === 0) {
    return [];
  }

  const selectedSet = new Set(selectedIds);
  const groupIds = new Set<string>();

  for (const obj of drawings) {
    if (selectedSet.has(obj.id) && obj.groupId) {
      groupIds.add(obj.groupId);
    }
  }

  const expanded: string[] = [];
  const seen = new Set<string>();

  for (const obj of drawings) {
    const inGroup = Boolean(obj.groupId && groupIds.has(obj.groupId));
    if ((selectedSet.has(obj.id) || inGroup) && !seen.has(obj.id)) {
      seen.add(obj.id);
      expanded.push(obj.id);
    }
  }

  return expanded;
}

/** Return a new translated copy of `obj` shifted by `(dx, dy)` in world units. */
export function translateDrawing(
  obj: DrawingObject,
  dx: number,
  dy: number,
): DrawingObject {
  const sdx = safeDelta(dx);
  const sdy = safeDelta(dy);

  switch (obj.type) {
    case 'pen':
      return {
        ...obj,
        points: obj.points.map((p) => ({ x: p.x + sdx, y: p.y + sdy })),
      };
    case 'line':
      return {
        ...obj,
        x1: obj.x1 + sdx,
        y1: obj.y1 + sdy,
        x2: obj.x2 + sdx,
        y2: obj.y2 + sdy,
      };
    case 'rect':
    case 'circle':
    case 'text':
      return {
        ...obj,
        x: obj.x + sdx,
        y: obj.y + sdy,
      };
  }
}
