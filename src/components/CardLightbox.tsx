import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

export interface CardLightboxProps {
  imageUrl: string;
  title: string;
  mode?: 'inspect' | 'fullscreen-peek';
  onClose: () => void;
}

/**
 * Full-viewport zoom (1x–4x) and pan card inspector modal, plus a hold-to-peek
 * fullscreen mode (Hold Z) that fills the viewport and closes on key release.
 * Captures Escape in the capture phase so dismissing the lightbox never
 * propagates to underlying canvas shortcuts.
 */
export function CardLightbox({
  imageUrl,
  title,
  mode = 'inspect',
  onClose,
}: CardLightboxProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const panStartRef = useRef<{ pointerId: number; x: number; y: number; ox: number; oy: number } | null>(null);

  const clampZoom = (next: number) =>
    Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [onClose]);

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
    setZoom((prev) => clampZoom(prev + delta));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    panStartRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events in tests.
      }
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const pan = panStartRef.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    setOffset({
      x: pan.ox + (e.clientX - pan.x),
      y: pan.oy + (e.clientY - pan.y),
    });
  };

  const endPan = (e: PointerEvent<HTMLDivElement>) => {
    if (panStartRef.current && panStartRef.current.pointerId === e.pointerId) {
      panStartRef.current = null;
    }
  };

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  if (mode === 'fullscreen-peek') {
    return (
      <div
        className="th-lightbox-backdrop th-lightbox-fullscreen-peek"
        role="dialog"
        aria-modal="false"
        aria-label={`Fullscreen card preview: ${title}`}
        data-testid="card-fullscreen-peek"
      >
        <img
          src={imageUrl}
          alt={title}
          draggable={false}
          className="th-lightbox-fullscreen-img"
        />
        <div className="th-lightbox-fullscreen-caption">
          <span>{title}</span>
          <span className="th-lightbox-fullscreen-hint">Release Z to close</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="th-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect card: ${title}`}
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="th-lightbox-shell"
        onClick={(e) => e.stopPropagation()}
        onWheel={handleWheel}
      >
        <div className="th-lightbox-toolbar">
          <span className="th-lightbox-title">{title}</span>
          <div className="th-lightbox-controls">
            <button
              type="button"
              className="th-btn"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
            >
              <ZoomOut size={15} aria-hidden="true" />
            </button>
            <span className="th-lightbox-zoom" data-testid="lightbox-zoom-label">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              className="th-btn"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
            >
              <ZoomIn size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="th-btn"
              aria-label="Reset zoom"
              onClick={handleReset}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="th-btn th-btn-danger"
              aria-label="Close inspector"
              onClick={onClose}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className="th-lightbox-stage"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPan}
          onPointerCancel={endPan}
        >
          <img
            src={imageUrl}
            alt={title}
            draggable={false}
            className="th-lightbox-img"
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
