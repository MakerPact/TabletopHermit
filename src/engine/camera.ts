import type { ViewportState } from '../types/campaign';

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 5.0;

/** Convert screen-space pixel coordinates into world-space coordinates. */
export function screenToWorld(
  sx: number,
  sy: number,
  vp: ViewportState,
): { x: number; y: number } {
  return {
    x: (sx - vp.x) / vp.scale,
    y: (sy - vp.y) / vp.scale,
  };
}

/** Convert world-space coordinates into screen-space pixel coordinates. */
export function worldToScreen(
  wx: number,
  wy: number,
  vp: ViewportState,
): { x: number; y: number } {
  return {
    x: wx * vp.scale + vp.x,
    y: wy * vp.scale + vp.y,
  };
}

/**
 * Zoom the viewport by `factor` while keeping the world point beneath
 * `(screenX, screenY)` fixed on screen, clamping scale to [MIN_SCALE, MAX_SCALE].
 */
export function zoomAtPoint(
  vp: ViewportState,
  screenX: number,
  screenY: number,
  factor: number,
): ViewportState {
  const world = screenToWorld(screenX, screenY, vp);
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, vp.scale * factor));
  return {
    x: screenX - world.x * scale,
    y: screenY - world.y * scale,
    scale,
  };
}

/** Translate the viewport by a screen-space delta `(dx, dy)`. */
export function panViewport(
  vp: ViewportState,
  dx: number,
  dy: number,
): ViewportState {
  return {
    x: vp.x + dx,
    y: vp.y + dy,
    scale: vp.scale,
  };
}
