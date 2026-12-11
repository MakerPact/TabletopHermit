import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

export interface UseCanvasDragOptions {
  scale: number;
  disabled?: boolean;
  onStart?: () => void;
  onMove: (worldDx: number, worldDy: number) => void;
  onEnd?: (worldDx: number, worldDy: number) => void;
}

interface ActiveDrag {
  pointerId: number;
  startX: number;
  startY: number;
  lastDx: number;
  lastDy: number;
  cleanup: () => void;
}

/**
 * Scale-invariant pointer-capture drag hook.
 * Reports cumulative `(worldDx, worldDy)` displacement from pointer down,
 * tracks a single active `pointerId` on primary button (`button === 0`),
 * and cleans up all window listeners on `pointerup`, `pointercancel`,
 * `window` `blur`, and component unmount.
 */
export function useCanvasDrag(opts: UseCanvasDragOptions): {
  onPointerDown: (e: ReactPointerEvent) => void;
} {
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const activeDragRef = useRef<ActiveDrag | null>(null);

  const finishDrag = useCallback(() => {
    const drag = activeDragRef.current;
    if (!drag) {
      return;
    }
    activeDragRef.current = null;
    drag.cleanup();
    optsRef.current.onEnd?.(drag.lastDx, drag.lastDy);
  }, []);

  useEffect(() => {
    return () => {
      finishDrag();
    };
  }, [finishDrag]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (optsRef.current.disabled) {
        return;
      }
      if (e.button !== 0) {
        return;
      }
      if (activeDragRef.current !== null) {
        return;
      }

      e.preventDefault();

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const target = e.currentTarget;

      if (target && typeof target.setPointerCapture === 'function') {
        try {
          target.setPointerCapture(pointerId);
        } catch {
          // Ignore capture errors for synthetic or already-released pointers.
        }
      }

      const handlePointerMove = (ev: PointerEvent) => {
        const drag = activeDragRef.current;
        if (!drag || ev.pointerId !== drag.pointerId) {
          return;
        }
        const rawScale = optsRef.current.scale;
        const safeScale =
          Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 1;
        const worldDx = (ev.clientX - drag.startX) / safeScale || 0;
        const worldDy = (ev.clientY - drag.startY) / safeScale || 0;
        drag.lastDx = worldDx;
        drag.lastDy = worldDy;
        optsRef.current.onMove(worldDx, worldDy);
      };

      const handlePointerEnd = (ev: PointerEvent) => {
        const drag = activeDragRef.current;
        if (!drag || ev.pointerId !== drag.pointerId) {
          return;
        }
        finishDrag();
      };

      const handleWindowBlur = () => {
        finishDrag();
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerEnd);
        window.removeEventListener('pointercancel', handlePointerEnd);
        window.removeEventListener('blur', handleWindowBlur);

        if (target && typeof target.releasePointerCapture === 'function') {
          try {
            target.releasePointerCapture(pointerId);
          } catch {
            // Ignore if pointer capture was already released natively.
          }
        }
      };

      activeDragRef.current = {
        pointerId,
        startX,
        startY,
        lastDx: 0,
        lastDy: 0,
        cleanup,
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerEnd);
      window.addEventListener('pointercancel', handlePointerEnd);
      window.addEventListener('blur', handleWindowBlur);

      optsRef.current.onStart?.();
    },
    [finishDrag],
  );

  return { onPointerDown };
}
