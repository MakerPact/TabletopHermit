import { useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { Lock, X } from 'lucide-react';
import { useCanvasDrag } from '../hooks/useCanvasDrag';
import { useCampaignStore } from '../store/useCampaignStore';
import type { StickyNote } from '../types/campaign';

const STICKY_COLORS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#fef08a', label: 'Yellow' },
  { hex: '#bbf7d0', label: 'Mint' },
  { hex: '#bae6fd', label: 'Sky' },
  { hex: '#fbcfe8', label: 'Rose' },
  { hex: '#e9d5ff', label: 'Lavender' },
  { hex: '#fed7aa', label: 'Peach' },
];

const MIN_NOTE_WIDTH = 140;
const MIN_NOTE_HEIGHT = 110;

export interface StickyNoteItemProps {
  note: StickyNote;
  scale: number;
  isSelected: boolean;
  layerLocked: boolean;
}

/**
 * Movable, resizable, color-selectable world-space sticky note with
 * coalesced text editing so typing does not spam the undo history stack.
 */
export function StickyNoteItem({
  note,
  scale,
  isSelected,
  layerLocked,
}: StickyNoteItemProps) {
  const updateStickyNote = useCampaignStore((s) => s.updateStickyNote);
  const deleteStickyNote = useCampaignStore((s) => s.deleteStickyNote);
  const mutateCampaign = useCampaignStore((s) => s.mutateCampaign);
  const setSelectedEntityId = useCampaignStore((s) => s.setSelectedEntityId);
  const setSelectedDrawingIds = useCampaignStore((s) => s.setSelectedDrawingIds);
  const nextZIndex = useCampaignStore((s) => s.nextZIndex);

  const isLocked = note.locked || layerLocked;

  const startPosRef = useRef({ x: note.x, y: note.y });
  const startSizeRef = useRef({ width: note.width, height: note.height });
  const preEditTextRef = useRef<string | null>(null);

  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragSize, setDragSize] = useState<{ width: number; height: number } | null>(null);

  const selectAndRaise = () => {
    setSelectedDrawingIds([]);
    setSelectedEntityId(note.id);
    if (isLocked) return;

    const { campaign } = useCampaignStore.getState();
    const maxZ = Math.max(
      0,
      ...campaign.stickyNotes.map((n) => n.zIndex),
      ...campaign.assets.map((a) => a.zIndex),
      ...campaign.characterSheets.map((s) => s.zIndex),
      ...campaign.decks.map((d) => d.zIndex),
      ...campaign.drawnCards.map((c) => c.zIndex),
      ...campaign.trackers.map((t) => t.zIndex),
    );
    if (note.zIndex < maxZ) {
      const z = nextZIndex();
      mutateCampaign(
        (draft) => {
          const target = draft.stickyNotes.find((n) => n.id === note.id);
          if (target) target.zIndex = z;
        },
        { recordHistory: false },
      );
    }
  };

  const moveDrag = useCanvasDrag({
    scale,
    disabled: isLocked,
    onStart: () => {
      startPosRef.current = { x: note.x, y: note.y };
      selectAndRaise();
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
      if (nextX !== note.x || nextY !== note.y) {
        updateStickyNote(note.id, { x: nextX, y: nextY });
      }
    },
  });

  const resizeDrag = useCanvasDrag({
    scale,
    disabled: isLocked,
    onStart: () => {
      startSizeRef.current = { width: note.width, height: note.height };
      selectAndRaise();
    },
    onMove: (dx, dy) => {
      setDragSize({
        width: Math.max(MIN_NOTE_WIDTH, Math.round(startSizeRef.current.width + dx)),
        height: Math.max(MIN_NOTE_HEIGHT, Math.round(startSizeRef.current.height + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragSize(null);
      const nextWidth = Math.max(MIN_NOTE_WIDTH, Math.round(startSizeRef.current.width + dx));
      const nextHeight = Math.max(MIN_NOTE_HEIGHT, Math.round(startSizeRef.current.height + dy));
      if (nextWidth !== note.width || nextHeight !== note.height) {
        updateStickyNote(note.id, { width: nextWidth, height: nextHeight });
      }
    },
  });

  const handleContainerPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 0) {
      e.stopPropagation();
      selectAndRaise();
    }
  };

  const handleHeaderPointerDown = (e: PointerEvent<HTMLDivElement>) => {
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

  const handleTextareaFocus = () => {
    if (preEditTextRef.current === null) {
      preEditTextRef.current = note.text;
    }
  };

  const handleTextareaChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    if (isLocked) return;
    const nextText = e.target.value;
    if (preEditTextRef.current === null) {
      preEditTextRef.current = note.text;
    }
    mutateCampaign(
      (draft) => {
        const target = draft.stickyNotes.find((n) => n.id === note.id);
        if (target) target.text = nextText;
      },
      { recordHistory: false },
    );
  };

  const handleTextareaBlur = () => {
    const initialText = preEditTextRef.current;
    preEditTextRef.current = null;
    if (initialText === null) return;

    const currentNote = useCampaignStore
      .getState()
      .campaign.stickyNotes.find((n) => n.id === note.id);
    if (!currentNote || currentNote.text === initialText) return;

    const finalText = currentNote.text;
    // Temporarily restore pre-edit text without history so updateStickyNote pushes one undo entry.
    mutateCampaign(
      (draft) => {
        const target = draft.stickyNotes.find((n) => n.id === note.id);
        if (target) target.text = initialText;
      },
      { recordHistory: false },
    );
    updateStickyNote(note.id, { text: finalText });
  };

  const left = dragPos?.x ?? note.x;
  const top = dragPos?.y ?? note.y;
  const width = dragSize?.width ?? note.width;
  const height = dragSize?.height ?? note.height;

  return (
    <div
      className={`th-sticky-note${isSelected ? ' is-selected' : ''}${isLocked ? ' is-locked' : ''}`}
      data-testid={`sticky-note-${note.id}`}
      style={{
        left,
        top,
        width,
        height,
        zIndex: note.zIndex,
        backgroundColor: note.color,
      }}
      onPointerDown={handleContainerPointerDown}
    >
      <div
        className="th-sticky-header"
        aria-label="Drag sticky note"
        onPointerDown={handleHeaderPointerDown}
      >
        <div className="th-sticky-colors" role="group" aria-label="Note color">
          {STICKY_COLORS.map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              className={`th-sticky-swatch${note.color === swatch.hex ? ' is-active' : ''}`}
              style={{ backgroundColor: swatch.hex }}
              aria-label={`${swatch.label} note color`}
              aria-pressed={note.color === swatch.hex}
              disabled={isLocked}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => updateStickyNote(note.id, { color: swatch.hex })}
            />
          ))}
        </div>

        <div className="th-sticky-actions">
          {isLocked && (
            <span className="th-sticky-lock-badge" title="Locked" aria-label="Locked sticky note">
              <Lock size={12} aria-hidden="true" />
            </span>
          )}
          <button
            type="button"
            className="th-sticky-delete"
            aria-label="Delete sticky note"
            title="Delete sticky note"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => deleteStickyNote(note.id)}
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <textarea
        className="th-sticky-textarea"
        placeholder="Write note..."
        aria-label="Sticky note content"
        value={note.text}
        readOnly={isLocked}
        onPointerDown={(e) => {
          e.stopPropagation();
          selectAndRaise();
        }}
        onFocus={handleTextareaFocus}
        onChange={handleTextareaChange}
        onBlur={handleTextareaBlur}
      />

      {!isLocked && (
        <div
          className="th-sticky-resize"
          role="presentation"
          aria-label="Resize sticky note"
          onPointerDown={handleResizePointerDown}
        />
      )}
    </div>
  );
}
