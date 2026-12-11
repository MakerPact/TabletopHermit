import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowDownToLine, Eye, FlipHorizontal, RotateCw, Trash2 } from 'lucide-react';
import { DEFAULT_CARD_BACK_SVG_DATA_URL } from '../../engine/decks';
import { useCanvasDrag } from '../../hooks/useCanvasDrag';
import { useBlobUrl } from '../../storage/blobUrlCache';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { DrawnCard } from '../../types/campaign';

const MIN_CARD_WIDTH = 72;
const MIN_CARD_HEIGHT = 100;

export interface CardPeekTarget {
  cardId: string;
  imageUrl: string;
  title: string;
}

export interface DrawnCardItemProps {
  card: DrawnCard;
  scale: number;
  layerLocked: boolean;
  onInspect: (imageUrl: string, title: string) => void;
  onHoverCard?: (target: CardPeekTarget | null) => void;
  onSelectedCardPreview?: (target: CardPeekTarget | null) => void;
}

/**
 * Movable, resizable drawn card on the infinite canvas with Flip, Rotate 90°,
 * Discard, Return to Deck, Double-click / Spacebar Lightbox inspection,
 * and Hold-Z fullscreen preview.
 */
export function DrawnCardItem({
  card,
  scale,
  layerLocked,
  onInspect,
  onHoverCard,
  onSelectedCardPreview,
}: DrawnCardItemProps) {
  const selectedEntityId = useCampaignStore((s) => s.selectedEntityId);
  const setSelectedEntityId = useCampaignStore((s) => s.setSelectedEntityId);
  const setSelectedDrawingIds = useCampaignStore((s) => s.setSelectedDrawingIds);
  const updateDrawnCard = useCampaignStore((s) => s.updateDrawnCard);
  const flipDrawnCard = useCampaignStore((s) => s.flipDrawnCard);
  const rotateDrawnCard = useCampaignStore((s) => s.rotateDrawnCard);
  const discardDrawnCard = useCampaignStore((s) => s.discardDrawnCard);
  const returnDrawnCard = useCampaignStore((s) => s.returnDrawnCard);
  const nextZIndex = useCampaignStore((s) => s.nextZIndex);

  const faceUrl = useBlobUrl(card.faceBlobHash);
  const customBackUrl = useBlobUrl(card.backBlobHash);
  const displayUrl = card.faceUp ? faceUrl : customBackUrl ?? DEFAULT_CARD_BACK_SVG_DATA_URL;
  const isLocked = card.locked || layerLocked;
  const isSelected = selectedEntityId === card.id;

  const startPosRef = useRef({ x: card.x, y: card.y });
  const startSizeRef = useRef({ width: card.width, height: card.height });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragSize, setDragSize] = useState<{ width: number; height: number } | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const displayTitle = card.faceUp ? card.name : `${card.name} (Face Down)`;

  useEffect(() => {
    if (!onHoverCard) return;
    if (isHovered && displayUrl) {
      onHoverCard({ cardId: card.id, imageUrl: displayUrl, title: displayTitle });
    }
    return () => {
      if (isHovered) {
        onHoverCard(null);
      }
    };
  }, [isHovered, displayUrl, displayTitle, card.id, onHoverCard]);

  useEffect(() => {
    if (!onSelectedCardPreview) return;
    if (isSelected && displayUrl) {
      onSelectedCardPreview({ cardId: card.id, imageUrl: displayUrl, title: displayTitle });
    }
    return () => {
      if (isSelected) {
        onSelectedCardPreview(null);
      }
    };
  }, [isSelected, displayUrl, displayTitle, card.id, onSelectedCardPreview]);

  const selectCard = () => {
    setSelectedDrawingIds([]);
    setSelectedEntityId(card.id);
    if (!isLocked) {
      updateDrawnCard(card.id, { zIndex: nextZIndex() });
    }
  };

  const moveDrag = useCanvasDrag({
    scale,
    disabled: isLocked,
    onStart: () => {
      startPosRef.current = { x: card.x, y: card.y };
      selectCard();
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
      if (nextX !== card.x || nextY !== card.y) {
        updateDrawnCard(card.id, { x: nextX, y: nextY });
      }
    },
  });

  const resizeDrag = useCanvasDrag({
    scale,
    disabled: isLocked,
    onStart: () => {
      startSizeRef.current = { width: card.width, height: card.height };
      selectCard();
    },
    onMove: (dx, dy) => {
      setDragSize({
        width: Math.max(MIN_CARD_WIDTH, Math.round(startSizeRef.current.width + dx)),
        height: Math.max(MIN_CARD_HEIGHT, Math.round(startSizeRef.current.height + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragSize(null);
      const nextWidth = Math.max(MIN_CARD_WIDTH, Math.round(startSizeRef.current.width + dx));
      const nextHeight = Math.max(MIN_CARD_HEIGHT, Math.round(startSizeRef.current.height + dy));
      if (nextWidth !== card.width || nextHeight !== card.height) {
        updateDrawnCard(card.id, { width: nextWidth, height: nextHeight });
      }
    },
  });

  const triggerInspect = () => {
    if (displayUrl) {
      onInspect(displayUrl, card.faceUp ? card.name : `${card.name} (Face Down)`);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      triggerInspect();
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 0) e.stopPropagation();
    moveDrag.onPointerDown(e);
  };

  const handleResizePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 0) e.stopPropagation();
    resizeDrag.onPointerDown(e);
  };

  const left = dragPos?.x ?? card.x;
  const top = dragPos?.y ?? card.y;
  const width = dragSize?.width ?? card.width;
  const height = dragSize?.height ?? card.height;

  return (
    <div
      className={`th-canvas-asset th-drawn-card${isSelected ? ' is-selected' : ''}`}
      data-testid={`drawn-card-${card.id}`}
      tabIndex={0}
      title="Double-click to inspect • Hold Z for fullscreen"
      style={{ left, top, width, height, zIndex: card.zIndex }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        onHoverCard?.(null);
      }}
      onPointerDown={handlePointerDown}
      onDoubleClick={(e) => {
        e.stopPropagation();
        triggerInspect();
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        className="th-drawn-card-visual"
        style={{
          transform: card.rotation ? `rotate(${card.rotation}deg)` : undefined,
        }}
      >
        {displayUrl ? (
          <img src={displayUrl} alt={card.name} draggable={false} className="th-card-img" />
        ) : (
          <div className="th-asset-placeholder">{card.name}</div>
        )}
      </div>

      <div className="th-asset-floating-bar th-card-hover-bar" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="th-mini-btn"
          title="Inspect zoom (Double-click / Space) • Hold Z for fullscreen"
          aria-label="Inspect card"
          onClick={triggerInspect}
        >
          <Eye size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="th-mini-btn"
          title="Flip card"
          aria-label="Flip card"
          onClick={() => flipDrawnCard(card.id)}
        >
          <FlipHorizontal size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="th-mini-btn"
          title="Rotate 90°"
          aria-label="Rotate card 90 degrees"
          onClick={() => rotateDrawnCard(card.id, 90)}
        >
          <RotateCw size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="th-mini-btn"
          title="Return to deck"
          aria-label="Return card to deck"
          onClick={() => returnDrawnCard(card.id, 'top')}
        >
          <ArrowDownToLine size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="th-mini-btn th-mini-btn-danger"
          title="Discard card"
          aria-label="Discard card"
          onClick={() => discardDrawnCard(card.id)}
        >
          <Trash2 size={12} aria-hidden="true" />
        </button>
      </div>

      {!isLocked && (
        <div
          className="th-asset-resize-handle"
          role="presentation"
          aria-label="Resize card"
          onPointerDown={handleResizePointerDown}
        />
      )}
    </div>
  );
}
