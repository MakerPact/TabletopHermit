import { useRef, useState, type PointerEvent } from 'react';
import { Lock, RotateCw, Unlock, X } from 'lucide-react';
import { snapToGrid } from '../../engine/grid';
import { useCanvasDrag } from '../../hooks/useCanvasDrag';
import { useBlobUrl } from '../../storage/blobUrlCache';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { ImageTableAsset } from '../../types/campaign';

const MIN_ASSET_SIZE = 24;

export interface ImageAssetItemProps {
  asset: ImageTableAsset;
  scale: number;
  layerLocked: boolean;
}

/**
 * Movable, resizable, rotatable Map or Token sitting on the infinite canvas.
 * Tokens support center-snapping to the active grid, circular frames, colored rings, and badges.
 */
export function ImageAssetItem({ asset, scale, layerLocked }: ImageAssetItemProps) {
  const grid = useCampaignStore((s) => s.campaign.grid);
  const selectedEntityId = useCampaignStore((s) => s.selectedEntityId);
  const setSelectedEntityId = useCampaignStore((s) => s.setSelectedEntityId);
  const setSelectedDrawingIds = useCampaignStore((s) => s.setSelectedDrawingIds);
  const updateAsset = useCampaignStore((s) => s.updateAsset);
  const deleteAsset = useCampaignStore((s) => s.deleteAsset);
  const nextZIndex = useCampaignStore((s) => s.nextZIndex);

  const imageUrl = useBlobUrl(asset.blobHash);
  const isLocked = asset.locked || layerLocked;
  const isSelected = selectedEntityId === asset.id;

  const startPosRef = useRef({ x: asset.x, y: asset.y });
  const startSizeRef = useRef({ width: asset.width, height: asset.height });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragSize, setDragSize] = useState<{ width: number; height: number } | null>(null);

  const selectAsset = () => {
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
      selectAsset();
    },
    onMove: (dx, dy) => {
      setDragPos({
        x: Math.round(startPosRef.current.x + dx),
        y: Math.round(startPosRef.current.y + dy),
      });
    },
    onEnd: (dx, dy) => {
      setDragPos(null);
      let nextX = Math.round(startPosRef.current.x + dx);
      let nextY = Math.round(startPosRef.current.y + dy);
      if (grid.snap) {
        if (asset.role === 'token') {
          const centerX = nextX + asset.width / 2;
          const centerY = nextY + asset.height / 2;
          const snapped = snapToGrid(centerX, centerY, grid, 'center');
          nextX = Math.round(snapped.x - asset.width / 2);
          nextY = Math.round(snapped.y - asset.height / 2);
        } else {
          const snapped = snapToGrid(nextX, nextY, grid, 'corner');
          nextX = Math.round(snapped.x);
          nextY = Math.round(snapped.y);
        }
      }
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
      selectAsset();
    },
    onMove: (dx, dy) => {
      setDragSize({
        width: Math.max(MIN_ASSET_SIZE, Math.round(startSizeRef.current.width + dx)),
        height: Math.max(MIN_ASSET_SIZE, Math.round(startSizeRef.current.height + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragSize(null);
      const nextWidth = Math.max(MIN_ASSET_SIZE, Math.round(startSizeRef.current.width + dx));
      const nextHeight = Math.max(MIN_ASSET_SIZE, Math.round(startSizeRef.current.height + dy));
      if (nextWidth !== asset.width || nextHeight !== asset.height) {
        updateAsset(asset.id, { width: nextWidth, height: nextHeight });
      }
    },
  });

  const handleDragPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 0) {
      e.stopPropagation();
    }
    moveDrag.onPointerDown(e);
  };

  const handleResizePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 0) {
      e.stopPropagation();
    }
    resizeDrag.onPointerDown(e);
  };

  const left = dragPos?.x ?? asset.x;
  const top = dragPos?.y ?? asset.y;
  const width = dragSize?.width ?? asset.width;
  const height = dragSize?.height ?? asset.height;
  const rotation = asset.rotation ?? 0;
  const isCircle = asset.role === 'token' && asset.tokenFrame === 'circle';

  return (
    <div
      className={`th-canvas-asset th-image-asset th-role-${asset.role}${isSelected ? ' is-selected' : ''}${isLocked ? ' is-locked' : ''}`}
      data-testid={`image-asset-${asset.id}`}
      style={{
        left,
        top,
        width,
        height,
        zIndex: asset.zIndex,
      }}
      onPointerDown={handleDragPointerDown}
    >
      <div
        className="th-image-asset-frame"
        style={{
          borderRadius: isCircle ? '50%' : '4px',
          borderColor: asset.ringColor ?? (asset.role === 'token' ? 'var(--accent)' : 'transparent'),
          borderWidth: asset.role === 'token' ? '3px' : '1px',
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
        }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={asset.title}
            draggable={false}
            className="th-image-asset-img"
          />
        ) : (
          <div className="th-asset-placeholder">{asset.title}</div>
        )}
      </div>

      {asset.badgeText && (
        <span className="th-token-badge" title={asset.badgeText}>
          {asset.badgeText}
        </span>
      )}

      {isSelected && (
        <div
          className="th-asset-floating-bar"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {asset.role === 'token' && (
            <>
              <button
                type="button"
                className="th-mini-btn"
                title="Toggle circular frame"
                aria-label="Toggle circular frame"
                disabled={isLocked}
                onClick={() =>
                  updateAsset(asset.id, {
                    tokenFrame: asset.tokenFrame === 'circle' ? 'square' : 'circle',
                  })
                }
              >
                {isCircle ? '◯' : '□'}
              </button>
              <input
                type="color"
                className="th-mini-color"
                aria-label="Token ring color"
                value={asset.ringColor ?? '#5865f2'}
                disabled={isLocked}
                onChange={(e) => updateAsset(asset.id, { ringColor: e.target.value })}
              />
              <input
                type="text"
                className="th-mini-badge-input"
                aria-label="Token badge"
                placeholder="HP/Tag"
                value={asset.badgeText ?? ''}
                disabled={isLocked}
                onChange={(e) => updateAsset(asset.id, { badgeText: e.target.value })}
              />
            </>
          )}
          <button
            type="button"
            className="th-mini-btn"
            title="Rotate 90°"
            aria-label="Rotate 90 degrees"
            disabled={isLocked}
            onClick={() => updateAsset(asset.id, { rotation: (rotation + 90) % 360 })}
          >
            <RotateCw size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="th-mini-btn"
            title={asset.locked ? 'Unlock asset' : 'Lock asset'}
            aria-label={asset.locked ? 'Unlock asset' : 'Lock asset'}
            disabled={layerLocked}
            onClick={() => updateAsset(asset.id, { locked: !asset.locked })}
          >
            {asset.locked ? <Lock size={12} aria-hidden="true" /> : <Unlock size={12} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="th-mini-btn th-mini-btn-danger"
            title="Delete asset"
            aria-label="Delete asset"
            disabled={isLocked}
            onClick={() => deleteAsset(asset.id)}
          >
            <X size={12} aria-hidden="true" />
          </button>
        </div>
      )}

      {!isLocked && (
        <div
          className="th-asset-resize-handle"
          role="presentation"
          aria-label="Resize asset"
          onPointerDown={handleResizePointerDown}
        />
      )}
    </div>
  );
}
