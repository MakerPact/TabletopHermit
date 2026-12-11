import { worldToScreen } from '../engine/camera';
import {
  getResizeHandles,
  getSelectionBounds,
  type DrawingBounds,
} from '../engine/drawing';
import { measureGridDistance } from '../engine/grid';
import type {
  DrawingObject,
  GridSettings,
  Layer,
  ViewportState,
} from '../types/campaign';

export interface RulerSegment {
  a: { x: number; y: number };
  b: { x: number; y: number };
}

const MAX_GRID_LINES = 2000;
const MAX_HEX_CELLS = 20000;
const SQRT3 = Math.sqrt(3);

export function syncCanvasResolution(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): void {
  const targetWidth = Math.max(1, Math.round(cssWidth * dpr));
  const targetHeight = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== targetWidth) {
    canvas.width = targetWidth;
  }
  if (canvas.height !== targetHeight) {
    canvas.height = targetHeight;
  }
}

export function renderGridCanvas(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  viewport: ViewportState,
  grid: GridSettings,
): void {
  syncCanvasResolution(canvas, cssWidth, cssHeight, dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!grid.visible || !Number.isFinite(grid.size) || grid.size <= 0 || viewport.scale <= 0) {
    ctx.restore();
    return;
  }

  const worldMinX = -viewport.x / viewport.scale;
  const worldMinY = -viewport.y / viewport.scale;
  const worldMaxX = (cssWidth - viewport.x) / viewport.scale;
  const worldMaxY = (cssHeight - viewport.y) / viewport.scale;

  ctx.setTransform(
    viewport.scale * dpr,
    0,
    0,
    viewport.scale * dpr,
    viewport.x * dpr,
    viewport.y * dpr,
  );
  ctx.strokeStyle = grid.color;
  ctx.globalAlpha = Math.max(0, Math.min(1, grid.opacity));
  ctx.lineWidth = 1 / viewport.scale;

  if (grid.type === 'square') {
    drawSquareGrid(ctx, grid.size, worldMinX, worldMinY, worldMaxX, worldMaxY);
  } else {
    drawPointyHexGrid(ctx, grid.size, worldMinX, worldMinY, worldMaxX, worldMaxY);
  }

  ctx.restore();
}

function drawSquareGrid(
  ctx: CanvasRenderingContext2D,
  size: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): void {
  let step = size;
  while ((maxX - minX) / step > MAX_GRID_LINES || (maxY - minY) / step > MAX_GRID_LINES) {
    step *= 2;
  }

  const startX = Math.floor(minX / step) * step;
  const endX = Math.ceil(maxX / step) * step;
  const startY = Math.floor(minY / step) * step;
  const endY = Math.ceil(maxY / step) * step;

  ctx.beginPath();
  for (let x = startX; x <= endX; x += step) {
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
  }
  for (let y = startY; y <= endY; y += step) {
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
  }
  ctx.stroke();
}

/**
 * Draws pointy-top hexagons matching src/engine/grid.ts axial coordinates:
 * center(q, r) = (size * (sqrt3 * q + (sqrt3 / 2) * r), size * 1.5 * r).
 * Drawing only the upper-left, upper-right, and right-vertical edges per cell
 * (with 1-cell padding) renders every shared edge exactly once without alpha overlap.
 */
function drawPointyHexGrid(
  ctx: CanvasRenderingContext2D,
  size: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): void {
  const rowStep = 1.5 * size;
  const colStep = SQRT3 * size;

  const rMin = Math.floor((minY - size) / rowStep) - 1;
  const rMax = Math.ceil((maxY + size) / rowStep) + 1;
  const qSpanEstimate = Math.ceil((maxX - minX) / colStep) + 4;
  if ((rMax - rMin + 1) * qSpanEstimate > MAX_HEX_CELLS) {
    return;
  }

  const halfW = (SQRT3 / 2) * size;
  const halfH = 0.5 * size;

  ctx.beginPath();
  for (let r = rMin; r <= rMax; r++) {
    const cy = rowStep * r;
    const qOffset = r / 2;
    const qMin = Math.floor((minX - size) / colStep - qOffset) - 1;
    const qMax = Math.ceil((maxX + size) / colStep - qOffset) + 1;

    for (let q = qMin; q <= qMax; q++) {
      const cx = size * (SQRT3 * q + (SQRT3 / 2) * r);
      ctx.moveTo(cx - halfW, cy - halfH);
      ctx.lineTo(cx, cy - size);
      ctx.lineTo(cx + halfW, cy - halfH);
      ctx.lineTo(cx + halfW, cy + halfH);
    }
  }
  ctx.stroke();
}

function drawSingleObject(ctx: CanvasRenderingContext2D, obj: DrawingObject): void {
  ctx.save();
  ctx.globalAlpha = obj.opacity ?? 1;
  ctx.strokeStyle = obj.color;
  ctx.fillStyle = obj.color;
  ctx.lineWidth = Math.max(0.5, obj.lineWidth);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (obj.type) {
    case 'pen': {
      if (obj.points.length === 0) break;
      if (obj.points.length === 1) {
        const pt = obj.points[0]!;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.5, obj.lineWidth / 2), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      ctx.beginPath();
      const first = obj.points[0]!;
      ctx.moveTo(first.x, first.y);
      if (obj.points.length === 2) {
        const second = obj.points[1]!;
        ctx.lineTo(second.x, second.y);
      } else {
        for (let i = 1; i < obj.points.length - 1; i++) {
          const curr = obj.points[i]!;
          const next = obj.points[i + 1]!;
          const midX = (curr.x + next.x) / 2;
          const midY = (curr.y + next.y) / 2;
          ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
        }
        const last = obj.points[obj.points.length - 1]!;
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
      break;
    }
    case 'line': {
      ctx.beginPath();
      ctx.moveTo(obj.x1, obj.y1);
      ctx.lineTo(obj.x2, obj.y2);
      ctx.stroke();
      break;
    }
    case 'arrow': {
      const headLen = Math.max(10, obj.lineWidth * 4.5);
      const angle = Math.atan2(obj.y2 - obj.y1, obj.x2 - obj.x1);
      ctx.beginPath();
      ctx.moveTo(obj.x1, obj.y1);
      ctx.lineTo(obj.x2, obj.y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(obj.x2, obj.y2);
      ctx.lineTo(
        obj.x2 - headLen * Math.cos(angle - Math.PI / 6),
        obj.y2 - headLen * Math.sin(angle - Math.PI / 6),
      );
      ctx.moveTo(obj.x2, obj.y2);
      ctx.lineTo(
        obj.x2 - headLen * Math.cos(angle + Math.PI / 6),
        obj.y2 - headLen * Math.sin(angle + Math.PI / 6),
      );
      ctx.stroke();
      break;
    }
    case 'rect': {
      if (obj.fillColor) {
        ctx.fillStyle = obj.fillColor;
        ctx.fillRect(obj.x, obj.y, obj.width, obj.height);
      }
      ctx.strokeRect(obj.x, obj.y, obj.width, obj.height);
      break;
    }
    case 'diamond': {
      const cx = obj.x + obj.width / 2;
      const cy = obj.y + obj.height / 2;
      ctx.beginPath();
      ctx.moveTo(cx, obj.y);
      ctx.lineTo(obj.x + obj.width, cy);
      ctx.lineTo(cx, obj.y + obj.height);
      ctx.lineTo(obj.x, cy);
      ctx.closePath();
      if (obj.fillColor) {
        ctx.fillStyle = obj.fillColor;
        ctx.fill();
      }
      ctx.stroke();
      break;
    }
    case 'circle': {
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, Math.max(0, obj.radius), 0, Math.PI * 2);
      if (obj.fillColor) {
        ctx.fillStyle = obj.fillColor;
        ctx.fill();
      }
      ctx.stroke();
      break;
    }
    case 'text': {
      ctx.font = `${Math.max(8, obj.fontSize)}px ${obj.fontFamily || 'sans-serif'}`;
      ctx.fillText(obj.text, obj.x, obj.y);
      break;
    }
  }

  ctx.restore();
}

function drawSelectionHighlight(
  ctx: CanvasRenderingContext2D,
  selectedObjects: DrawingObject[],
  layersById: Map<string, Layer>,
  scale: number,
): void {
  if (selectedObjects.length === 0) return;

  const bounds = getSelectionBounds(selectedObjects);
  if (!bounds) return;

  let anyLocked = false;
  for (const obj of selectedObjects) {
    const layer = layersById.get(obj.layerId);
    if (obj.locked || layer?.locked) {
      anyLocked = true;
      break;
    }
  }

  const pad = 5 / scale;
  ctx.save();
  ctx.strokeStyle = anyLocked ? 'rgba(240, 178, 50, 0.9)' : 'rgba(88, 101, 242, 0.92)';
  ctx.lineWidth = 1.75 / scale;
  ctx.setLineDash(anyLocked ? [6 / scale, 4 / scale] : []);
  ctx.strokeRect(
    bounds.minX - pad,
    bounds.minY - pad,
    bounds.maxX - bounds.minX + pad * 2,
    bounds.maxY - bounds.minY + pad * 2,
  );

  if (!anyLocked) {
    // Excalidraw-style 8 square resize handles
    const handleSize = 8 / scale;
    const half = handleSize / 2;
    const handles = getResizeHandles(bounds, pad);
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(88, 101, 242, 0.95)';
    ctx.lineWidth = 1.5 / scale;
    for (const pt of handles) {
      ctx.fillRect(pt.x - half, pt.y - half, handleSize, handleSize);
      ctx.strokeRect(pt.x - half, pt.y - half, handleSize, handleSize);
    }
  }

  ctx.restore();
}

function drawMarqueeBox(
  ctx: CanvasRenderingContext2D,
  marquee: DrawingBounds,
  scale: number,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(88, 101, 242, 0.14)';
  ctx.strokeStyle = 'rgba(88, 101, 242, 0.9)';
  ctx.lineWidth = 1.5 / scale;
  ctx.setLineDash([4 / scale, 3 / scale]);
  const w = marquee.maxX - marquee.minX;
  const h = marquee.maxY - marquee.minY;
  ctx.fillRect(marquee.minX, marquee.minY, w, h);
  ctx.strokeRect(marquee.minX, marquee.minY, w, h);
  ctx.restore();
}

function drawRuler(
  ctx: CanvasRenderingContext2D,
  segment: RulerSegment,
  viewport: ViewportState,
  grid: GridSettings,
  dpr: number,
): void {
  const { a, b } = segment;
  ctx.save();
  ctx.strokeStyle = '#f0b232';
  ctx.fillStyle = '#f0b232';
  ctx.lineWidth = 2.5 / viewport.scale;
  ctx.setLineDash([8 / viewport.scale, 5 / viewport.scale]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  ctx.setLineDash([]);
  const dotRadius = 4 / viewport.scale;
  for (const pt of [a, b]) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw the distance pill in screen space so text remains crisp at any zoom level.
  const midScreen = worldToScreen((a.x + b.x) / 2, (a.y + b.y) / 2, viewport);
  const { label } = measureGridDistance(a, b, grid);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = '600 12px Inter, Segoe UI, system-ui, sans-serif';
  const metrics = ctx.measureText(label);
  const padX = 10;
  const pillW = Math.max(48, metrics.width + padX * 2);
  const pillH = 24;
  const pillX = midScreen.x - pillW / 2;
  const pillY = midScreen.y - pillH - 10;

  ctx.fillStyle = 'rgba(24, 25, 28, 0.92)';
  ctx.strokeStyle = '#f0b232';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(pillX, pillY, pillW, pillH, 12);
  } else {
    ctx.rect(pillX, pillY, pillW, pillH);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2f3f5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, midScreen.x, pillY + pillH / 2);
  ctx.restore();
}

export interface DrawingRenderParams {
  canvas: HTMLCanvasElement;
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  viewport: ViewportState;
  grid: GridSettings;
  layers: Layer[];
  drawings: DrawingObject[];
  selectedDrawingIds: string[];
  previewDrawing: DrawingObject | null;
  dragOverrides: ReadonlyMap<string, DrawingObject> | null;
  rulerSegment: RulerSegment | null;
  marqueeBounds?: DrawingBounds | null;
}

export function renderDrawingCanvas(params: DrawingRenderParams): void {
  const {
    canvas,
    cssWidth,
    cssHeight,
    dpr,
    viewport,
    grid,
    layers,
    drawings,
    selectedDrawingIds,
    previewDrawing,
    dragOverrides,
    rulerSegment,
    marqueeBounds,
  } = params;

  syncCanvasResolution(canvas, cssWidth, cssHeight, dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (viewport.scale <= 0) {
    ctx.restore();
    return;
  }

  ctx.setTransform(
    viewport.scale * dpr,
    0,
    0,
    viewport.scale * dpr,
    viewport.x * dpr,
    viewport.y * dpr,
  );

  const layersById = new Map<string, Layer>(layers.map((l) => [l.id, l]));
  const visibleDrawings = drawings
    .map((obj, index) => ({
      obj: dragOverrides?.get(obj.id) ?? obj,
      layer: layersById.get(obj.layerId),
      index,
    }))
    .filter((entry) => Boolean(entry.layer?.visible))
    .sort((a, b) => {
      const orderDiff = (a.layer?.order ?? 0) - (b.layer?.order ?? 0);
      return orderDiff !== 0 ? orderDiff : a.index - b.index;
    });

  for (const { obj } of visibleDrawings) {
    drawSingleObject(ctx, obj);
  }

  if (previewDrawing) {
    drawSingleObject(ctx, previewDrawing);
  }

  const selectedSet = new Set(selectedDrawingIds);
  if (selectedSet.size > 0) {
    const selectedObjects = visibleDrawings
      .map((entry) => entry.obj)
      .filter((obj) => selectedSet.has(obj.id));
    drawSelectionHighlight(ctx, selectedObjects, layersById, viewport.scale);
  }

  if (marqueeBounds) {
    drawMarqueeBox(ctx, marqueeBounds, viewport.scale);
  }

  if (rulerSegment) {
    drawRuler(ctx, rulerSegment, viewport, grid, dpr);
  }

  ctx.restore();
}
