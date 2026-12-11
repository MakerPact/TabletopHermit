import { useRef, useState, type PointerEvent } from 'react';
import { Layers, RotateCcw, Shuffle } from 'lucide-react';
import { DEFAULT_CARD_BACK_SVG_DATA_URL } from '../../engine/decks';
import { useCanvasDrag } from '../../hooks/useCanvasDrag';
import { useBlobUrl } from '../../storage/blobUrlCache';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { CardDeck } from '../../types/campaign';

const MIN_DECK_WIDTH = 80;
const MIN_DECK_HEIGHT = 110;

export interface DeckPileItemProps {
  deck: CardDeck;
  scale: number;
  layerLocked: boolean;
}

/**
 * Movable, resizable card deck pile sitting on the infinite canvas.
 */
export function DeckPileItem({ deck, scale, layerLocked }: DeckPileItemProps) {
  const selectedEntityId = useCampaignStore((s) => s.selectedEntityId);
  const setSelectedEntityId = useCampaignStore((s) => s.setSelectedEntityId);
  const setSelectedDrawingIds = useCampaignStore((s) => s.setSelectedDrawingIds);
  const updateDeck = useCampaignStore((s) => s.updateDeck);
  const drawCardsFromDeck = useCampaignStore((s) => s.drawCardsFromDeck);
  const shuffleDeck = useCampaignStore((s) => s.shuffleDeck);
  const recallDeck = useCampaignStore((s) => s.recallDeck);
  const nextZIndex = useCampaignStore((s) => s.nextZIndex);

  const customBackUrl = useBlobUrl(deck.backBlobHash);
  const backUrl = customBackUrl ?? DEFAULT_CARD_BACK_SVG_DATA_URL;
  const isSelected = selectedEntityId === deck.id;

  const startPosRef = useRef({ x: deck.x, y: deck.y });
  const startSizeRef = useRef({ width: deck.width, height: deck.height });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragSize, setDragSize] = useState<{ width: number; height: number } | null>(null);

  const selectDeck = () => {
    setSelectedDrawingIds([]);
    setSelectedEntityId(deck.id);
    if (!layerLocked) {
      updateDeck(deck.id, { zIndex: nextZIndex() });
    }
  };

  const moveDrag = useCanvasDrag({
    scale,
    disabled: layerLocked,
    onStart: () => {
      startPosRef.current = { x: deck.x, y: deck.y };
      selectDeck();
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
      if (nextX !== deck.x || nextY !== deck.y) {
        updateDeck(deck.id, { x: nextX, y: nextY });
      }
    },
  });

  const resizeDrag = useCanvasDrag({
    scale,
    disabled: layerLocked,
    onStart: () => {
      startSizeRef.current = { width: deck.width, height: deck.height };
      selectDeck();
    },
    onMove: (dx, dy) => {
      setDragSize({
        width: Math.max(MIN_DECK_WIDTH, Math.round(startSizeRef.current.width + dx)),
        height: Math.max(MIN_DECK_HEIGHT, Math.round(startSizeRef.current.height + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragSize(null);
      const nextWidth = Math.max(MIN_DECK_WIDTH, Math.round(startSizeRef.current.width + dx));
      const nextHeight = Math.max(MIN_DECK_HEIGHT, Math.round(startSizeRef.current.height + dy));
      if (nextWidth !== deck.width || nextHeight !== deck.height) {
        updateDeck(deck.id, { width: nextWidth, height: nextHeight });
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

  const left = dragPos?.x ?? deck.x;
  const top = dragPos?.y ?? deck.y;
  const width = dragSize?.width ?? deck.width;
  const height = dragSize?.height ?? deck.height;

  return (
    <div
      className={`th-canvas-asset th-deck-pile${isSelected ? ' is-selected' : ''}`}
      data-testid={`deck-pile-${deck.id}`}
      style={{ left, top, width, height, zIndex: deck.zIndex }}
      onPointerDown={(e) => {
        if (e.button === 0) {
          e.stopPropagation();
          selectDeck();
        }
      }}
    >
      <div className="window-header th-deck-header" onPointerDown={handleHeaderPointerDown}>
        <span className="th-window-title" title={deck.name}>
          {deck.name}
        </span>
      </div>

      <button
        type="button"
        className="th-deck-face-btn"
        title={`Draw 1 card from ${deck.name}`}
        aria-label={`Draw card from ${deck.name}`}
        disabled={deck.drawPile.length === 0}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => drawCardsFromDeck(deck.id, 1)}
      >
        {deck.drawPile.length > 0 ? (
          <img src={backUrl} alt={deck.name} draggable={false} className="th-card-img" />
        ) : (
          <span className="th-deck-empty">Empty</span>
        )}
        <span className="th-deck-count-badge" title="Cards remaining">
          {deck.drawPile.length}
        </span>
      </button>

      {isSelected && (
        <div className="th-asset-floating-bar" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="th-mini-btn"
            title="Draw 3 spread"
            aria-label="Draw 3 spread"
            disabled={deck.drawPile.length === 0}
            onClick={() => drawCardsFromDeck(deck.id, 3)}
          >
            <Layers size={12} aria-hidden="true" /> 3
          </button>
          <button
            type="button"
            className="th-mini-btn"
            title="Shuffle deck"
            aria-label="Shuffle deck"
            onClick={() => shuffleDeck(deck.id)}
          >
            <Shuffle size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="th-mini-btn"
            title="Recall all cards"
            aria-label="Recall all cards"
            onClick={() => recallDeck(deck.id)}
          >
            <RotateCcw size={12} aria-hidden="true" />
          </button>
        </div>
      )}

      {!layerLocked && (
        <div
          className="th-asset-resize-handle"
          role="presentation"
          aria-label="Resize deck"
          onPointerDown={handleResizePointerDown}
        />
      )}
    </div>
  );
}
