import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, Copy, MapPin, Unlock, X, ZoomIn, ZoomOut } from 'lucide-react';
import { clampPage, renderPdfPageToCanvas } from '../../engine/pdfRuntime';
import { useCanvasDrag } from '../../hooks/useCanvasDrag';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { PdfTableAsset } from '../../types/campaign';

const MIN_PDF_WIDTH = 220;
const MIN_PDF_HEIGHT = 260;

export interface PdfAssetItemProps {
  asset: PdfTableAsset;
  scale: number;
  layerLocked: boolean;
}

/**
 * Movable, resizable PDF window sitting on the infinite canvas with page navigation,
 * bookmarks, pop-out duplicate pages (sharing the same BlobHash), and Lock-as-Map mode.
 */
export function PdfAssetItem({ asset, scale, layerLocked }: PdfAssetItemProps) {
  const selectedEntityId = useCampaignStore((s) => s.selectedEntityId);
  const setSelectedEntityId = useCampaignStore((s) => s.setSelectedEntityId);
  const setSelectedDrawingIds = useCampaignStore((s) => s.setSelectedDrawingIds);
  const setPdfPage = useCampaignStore((s) => s.setPdfPage);
  const addPdfBookmark = useCampaignStore((s) => s.addPdfBookmark);
  const removePdfBookmark = useCampaignStore((s) => s.removePdfBookmark);
  const popOutPdfPage = useCampaignStore((s) => s.popOutPdfPage);
  const togglePdfLockAsMap = useCampaignStore((s) => s.togglePdfLockAsMap);
  const updateAsset = useCampaignStore((s) => s.updateAsset);
  const deleteAsset = useCampaignStore((s) => s.deleteAsset);
  const nextZIndex = useCampaignStore((s) => s.nextZIndex);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startPosRef = useRef({ x: asset.x, y: asset.y });
  const startSizeRef = useRef({ width: asset.width, height: asset.height });

  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragSize, setDragSize] = useState<{ width: number; height: number } | null>(null);
  const [pageInput, setPageInput] = useState(String(asset.currentPage));
  const [renderError, setRenderError] = useState<string | null>(null);

  const isLocked = asset.locked || asset.lockAsMap || layerLocked;
  const isSelected = selectedEntityId === asset.id;
  const renderScale = asset.renderScale ?? 1.5;

  useEffect(() => {
    setPageInput(String(asset.currentPage));
  }, [asset.currentPage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = new AbortController();
    setRenderError(null);

    void renderPdfPageToCanvas(
      asset.blobHash,
      asset.currentPage,
      renderScale,
      canvas,
      controller.signal,
    ).catch((err) => {
      if (!controller.signal.aborted) {
        setRenderError(err instanceof Error ? err.message : 'Failed to render PDF page');
      }
    });

    return () => {
      controller.abort();
    };
  }, [asset.blobHash, asset.currentPage, renderScale]);

  const selectPdf = () => {
    setSelectedDrawingIds([]);
    setSelectedEntityId(asset.id);
    if (!isLocked) {
      updateAsset(asset.id, { zIndex: nextZIndex() });
    }
  };

  const moveDrag = useCanvasDrag({
    scale,
    disabled: isLocked,
    onStart: () => {
      startPosRef.current = { x: asset.x, y: asset.y };
      selectPdf();
    },
    onMove: (dx, dy) => {
      setDragPos({
        x: Math.round(startPosRef.current.x + dx),
        y: Math.round(startPosRef.current.y + dy),
      });
    },
    onEnd: (dx, dy) => {
      setDragPos(null);
      const nextX = Math.round(startPosRef.current.x + dx);
      const nextY = Math.round(startPosRef.current.y + dy);
      if (nextX !== asset.x || nextY !== asset.y) {
        updateAsset(asset.id, { x: nextX, y: nextY });
      }
    },
  });

  const resizeDrag = useCanvasDrag({
    scale,
    disabled: isLocked,
    onStart: () => {
      startSizeRef.current = { width: asset.width, height: asset.height };
      selectPdf();
    },
    onMove: (dx, dy) => {
      setDragSize({
        width: Math.max(MIN_PDF_WIDTH, Math.round(startSizeRef.current.width + dx)),
        height: Math.max(MIN_PDF_HEIGHT, Math.round(startSizeRef.current.height + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragSize(null);
      const nextWidth = Math.max(MIN_PDF_WIDTH, Math.round(startSizeRef.current.width + dx));
      const nextHeight = Math.max(MIN_PDF_HEIGHT, Math.round(startSizeRef.current.height + dy));
      if (nextWidth !== asset.width || nextHeight !== asset.height) {
        updateAsset(asset.id, { width: nextWidth, height: nextHeight });
      }
    },
  });

  const handleHeaderPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 0) e.stopPropagation();
    moveDrag.onPointerDown(e);
  };

  const handleResizePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 0) e.stopPropagation();
    resizeDrag.onPointerDown(e);
  };

  const commitPageInput = (e?: FormEvent) => {
    e?.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    const clamped = clampPage(parsed, asset.pageCount);
    setPageInput(String(clamped));
    setPdfPage(asset.id, clamped);
  };

  const isCurrentBookmarked = asset.bookmarks.some((b) => b.page === asset.currentPage);
  const left = dragPos?.x ?? asset.x;
  const top = dragPos?.y ?? asset.y;
  const width = dragSize?.width ?? asset.width;
  const height = dragSize?.height ?? asset.height;

  return (
    <div
      className={`th-canvas-asset th-pdf-window${isSelected ? ' is-selected' : ''}${asset.lockAsMap ? ' is-map-locked' : ''}`}
      data-testid={`pdf-asset-${asset.id}`}
      style={{
        left,
        top,
        width,
        height,
        zIndex: asset.zIndex,
        pointerEvents: asset.lockAsMap ? 'none' : 'auto',
      }}
      onPointerDown={(e) => {
        if (!asset.lockAsMap && e.button === 0) {
          e.stopPropagation();
          selectPdf();
        }
      }}
    >
      {asset.lockAsMap ? (
        <button
          type="button"
          className="th-pdf-map-unlock-chip"
          style={{ pointerEvents: 'auto' }}
          title="Unlock PDF map"
          aria-label="Unlock PDF map"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => togglePdfLockAsMap(asset.id)}
        >
          <Unlock size={12} aria-hidden="true" /> Unlock Map ({asset.title})
        </button>
      ) : (
        <>
          <div className="window-header th-pdf-header" onPointerDown={handleHeaderPointerDown}>
            <span className="th-window-title" title={asset.title}>
              {asset.title}
            </span>
            <div className="th-window-actions" onPointerDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="th-mini-btn"
                title="Pop out current page"
                aria-label="Pop out current page"
                onClick={() => popOutPdfPage(asset.id, asset.currentPage)}
              >
                <Copy size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="th-mini-btn"
                title="Lock PDF as map"
                aria-label="Lock PDF as map"
                onClick={() => togglePdfLockAsMap(asset.id)}
              >
                <MapPin size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="th-mini-btn th-mini-btn-danger"
                title="Close PDF"
                aria-label="Close PDF"
                disabled={layerLocked}
                onClick={() => deleteAsset(asset.id)}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="th-pdf-toolbar" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="th-mini-btn"
              aria-label="Previous page"
              disabled={asset.currentPage <= 1}
              onClick={() => setPdfPage(asset.id, asset.currentPage - 1)}
            >
              <ChevronLeft size={13} aria-hidden="true" />
            </button>
            <form className="th-pdf-page-form" onSubmit={commitPageInput}>
              <input
                type="number"
                className="th-pdf-page-input"
                aria-label="PDF page number"
                min={1}
                max={asset.pageCount}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => commitPageInput()}
              />
              <span className="th-pdf-page-total">/ {asset.pageCount}</span>
            </form>
            <button
              type="button"
              className="th-mini-btn"
              aria-label="Next page"
              disabled={asset.currentPage >= asset.pageCount}
              onClick={() => setPdfPage(asset.id, asset.currentPage + 1)}
            >
              <ChevronRight size={13} aria-hidden="true" />
            </button>

            <span className="th-pdf-spacer" />

            <button
              type="button"
              className="th-mini-btn"
              aria-label="Decrease PDF resolution"
              onClick={() =>
                updateAsset(asset.id, {
                  renderScale: Math.max(0.5, Math.round((renderScale - 0.25) * 100) / 100),
                })
              }
            >
              <ZoomOut size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="th-mini-btn"
              aria-label="Increase PDF resolution"
              onClick={() =>
                updateAsset(asset.id, {
                  renderScale: Math.min(3, Math.round((renderScale + 0.25) * 100) / 100),
                })
              }
            >
              <ZoomIn size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`th-mini-btn${isCurrentBookmarked ? ' is-active' : ''}`}
              aria-label={isCurrentBookmarked ? 'Remove page bookmark' : 'Bookmark page'}
              onClick={() => {
                if (isCurrentBookmarked) {
                  removePdfBookmark(asset.id, asset.currentPage);
                } else {
                  addPdfBookmark(asset.id, asset.currentPage, `p.${asset.currentPage}`);
                }
              }}
            >
              <Bookmark size={12} aria-hidden="true" />
            </button>
          </div>

          {asset.bookmarks.length > 0 && (
            <div className="th-pdf-bookmarks" onPointerDown={(e) => e.stopPropagation()}>
              {asset.bookmarks.map((bm) => (
                <span key={bm.page} className="th-pdf-bookmark-pill">
                  <button
                    type="button"
                    className="th-pdf-bookmark-jump"
                    onClick={() => setPdfPage(asset.id, bm.page)}
                  >
                    {bm.label}
                  </button>
                  <button
                    type="button"
                    className="th-pdf-bookmark-remove"
                    aria-label={`Remove bookmark ${bm.label}`}
                    onClick={() => removePdfBookmark(asset.id, bm.page)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </>
      )}

      <div
        className="th-pdf-body"
        onWheel={(e) => {
          if (!asset.lockAsMap) {
            e.stopPropagation();
          }
        }}
      >
        {renderError ? (
          <div className="th-asset-placeholder">{renderError}</div>
        ) : (
          <canvas ref={canvasRef} className="th-pdf-canvas" />
        )}
      </div>

      {!isLocked && (
        <div
          className="th-asset-resize-handle"
          role="presentation"
          aria-label="Resize PDF"
          onPointerDown={handleResizePointerDown}
        />
      )}
    </div>
  );
}
