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
    case 'arrow':
      return (
        pointToSegmentDistance(wx, wy, obj.x1, obj.y1, obj.x2, obj.y2) <=
        strokeTolerance
      );
    case 'rect':
      return pointInBounds(wx, wy, getDrawingBounds(obj));
    case 'diamond': {
      const cx = obj.x + obj.width / 2;
      const cy = obj.y + obj.height / 2;
      const rx = Math.abs(obj.width) / 2;
      const ry = Math.abs(obj.height) / 2;
      if (rx <= 0 || ry <= 0) {
        return Math.hypot(wx - cx, wy - cy) <= strokeTolerance;
      }
      const norm = Math.abs(wx - cx) / rx + Math.abs(wy - cy) / ry;
      return norm <= 1 + strokeTolerance / Math.min(rx, ry);
    }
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
    case 'line':
    case 'arrow': {
      const halfStroke = safeNonNegative(obj.lineWidth) / 2;
      return {
        minX: Math.min(obj.x1, obj.x2) - halfStroke,
        minY: Math.min(obj.y1, obj.y2) - halfStroke,
        maxX: Math.max(obj.x1, obj.x2) + halfStroke,
        maxY: Math.max(obj.y1, obj.y2) + halfStroke,
      };
    }
    case 'rect':
    case 'diamond':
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
    case 'arrow':
      return {
        ...obj,
        x1: obj.x1 + sdx,
        y1: obj.y1 + sdy,
        x2: obj.x2 + sdx,
        y2: obj.y2 + sdy,
      };
    case 'rect':
    case 'diamond':
    case 'circle':
    case 'text':
      return {
        ...obj,
        x: obj.x + sdx,
        y: obj.y + sdy,
      };
  }
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface ResizeHandlePoint {
  handle: ResizeHandle;
  x: number;
  y: number;
}

const RESIZE_HANDLE_HIT_PX = 8;

/** Compute combined world-space bounding box across a list of drawings. */
export function getSelectionBounds(objects: DrawingObject[]): DrawingBounds | null {
  if (objects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const obj of objects) {
    const b = getDrawingBounds(obj);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

/** Return the 8 Excalidraw-style resize handle coordinates around `bounds` (with optional world padding). */
export function getResizeHandles(bounds: DrawingBounds, pad = 0): ResizeHandlePoint[] {
  const minX = bounds.minX - pad;
  const minY = bounds.minY - pad;
  const maxX = bounds.maxX + pad;
  const maxY = bounds.maxY + pad;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return [
    { handle: 'nw', x: minX, y: minY },
    { handle: 'n', x: midX, y: minY },
    { handle: 'ne', x: maxX, y: minY },
    { handle: 'e', x: maxX, y: midY },
    { handle: 'se', x: maxX, y: maxY },
    { handle: 's', x: midX, y: maxY },
    { handle: 'sw', x: minX, y: maxY },
    { handle: 'w', x: minX, y: midY },
  ];
}

/** Hit-test the 8 resize handles around `bounds` at world point `(wx, wy)`. */
export function hitTestResizeHandle(
  bounds: DrawingBounds,
  wx: number,
  wy: number,
  scale: number,
): ResizeHandle | null {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const pad = 5 / safeScale;
  const tol = RESIZE_HANDLE_HIT_PX / safeScale;
  const handles = getResizeHandles(bounds, pad);
  for (const pt of handles) {
    if (Math.abs(wx - pt.x) <= tol && Math.abs(wy - pt.y) <= tol) {
      return pt.handle;
    }
  }
  return null;
}

/** Compute updated bounding box when dragging a resize handle by `(dx, dy)` in world units. */
export function computeResizedBounds(
  orig: DrawingBounds,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  minSize = 8,
): DrawingBounds {
  const sdx = safeDelta(dx);
  const sdy = safeDelta(dy);
  let { minX, minY, maxX, maxY } = orig;

  if (handle.includes('w')) minX += sdx;
  if (handle.includes('e')) maxX += sdx;
  if (handle.includes('n')) minY += sdy;
  if (handle.includes('s')) maxY += sdy;

  if (maxX - minX < minSize) {
    if (handle.includes('w')) {
      minX = maxX - minSize;
    } else {
      maxX = minX + minSize;
    }
  }
  if (maxY - minY < minSize) {
    if (handle.includes('n')) {
      minY = maxY - minSize;
    } else {
      maxY = minY + minSize;
    }
  }

  return { minX, minY, maxX, maxY };
}

/** Scale and reposition `obj` proportionally from `origBounds` into `nextBounds`. */
export function resizeDrawingToBounds(
  obj: DrawingObject,
  origBounds: DrawingBounds,
  nextBounds: DrawingBounds,
): DrawingObject {
  const origW = origBounds.maxX - origBounds.minX;
  const origH = origBounds.maxY - origBounds.minY;
  const nextW = nextBounds.maxX - nextBounds.minX;
  const nextH = nextBounds.maxY - nextBounds.minY;

  const scaleX = origW > 1e-6 ? nextW / origW : 1;
  const scaleY = origH > 1e-6 ? nextH / origH : 1;

  const mapX = (x: number) => nextBounds.minX + (x - origBounds.minX) * scaleX;
  const mapY = (y: number) => nextBounds.minY + (y - origBounds.minY) * scaleY;

  switch (obj.type) {
    case 'rect':
    case 'diamond': {
      const x1 = mapX(obj.x);
      const y1 = mapY(obj.y);
      const x2 = mapX(obj.x + obj.width);
      const y2 = mapY(obj.y + obj.height);
      return {
        ...obj,
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        width: Math.max(4, Math.abs(x2 - x1)),
        height: Math.max(4, Math.abs(y2 - y1)),
      };
    }
    case 'circle': {
      const cx = mapX(obj.x);
      const cy = mapY(obj.y);
      const avgScale = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
      return {
        ...obj,
        x: cx,
        y: cy,
        radius: Math.max(4, obj.radius * avgScale),
      };
    }
    case 'line':
    case 'arrow':
      return {
        ...obj,
        x1: mapX(obj.x1),
        y1: mapY(obj.y1),
        x2: mapX(obj.x2),
        y2: mapY(obj.y2),
      };
    case 'pen':
      return {
        ...obj,
        points: obj.points.map((p) => ({ x: mapX(p.x), y: mapY(p.y) })),
      };
    case 'text': {
      const nextFontSize = Math.max(8, Math.round(obj.fontSize * Math.abs(scaleY)));
      return {
        ...obj,
        x: mapX(obj.x),
        y: mapY(obj.y),
        fontSize: nextFontSize,
      };
    }
  }
}

/** Return IDs of all visible drawings whose bounds intersect `marquee`. */
export function getDrawingsInMarquee(
  drawings: DrawingObject[],
  layers: Layer[],
  marquee: DrawingBounds,
): string[] {
  const layerById = new Map<string, Layer>(layers.map((l) => [l.id, l]));
  const ids: string[] = [];
  for (const obj of drawings) {
    const layer = layerById.get(obj.layerId);
    if (!layer || !layer.visible) continue;
    const b = getDrawingBounds(obj);
    const intersects =
      b.minX <= marquee.maxX &&
      b.maxX >= marquee.minX &&
      b.minY <= marquee.maxY &&
      b.maxY >= marquee.minY;
    if (intersects) {
      ids.push(obj.id);
    }
  }
  return ids;
}
