import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { GripVertical, X } from 'lucide-react';
import { renderPdfPageToCanvas } from '../../engine/pdfRuntime';
import { useCanvasDrag } from '../../hooks/useCanvasDrag';
import { useBlobUrl } from '../../storage/blobUrlCache';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { CharacterSheet, SheetField } from '../../types/campaign';

const MIN_SHEET_WIDTH = 280;
const MIN_SHEET_HEIGHT = 340;
const MIN_FIELD_WIDTH = 24;
const MIN_FIELD_HEIGHT = 24;

export interface CharacterSheetItemProps {
  sheet: CharacterSheet;
  scale?: number;
  layerLocked?: boolean;
  selectedFieldId?: string | null;
  onSelectField?: (fieldId: string | null) => void;
}

interface SheetFieldOverlayProps {
  sheetId: string;
  field: SheetField;
  mode: 'edit' | 'play';
  scale: number;
  layerLocked: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

function SheetFieldOverlay({
  sheetId,
  field,
  mode,
  scale,
  layerLocked,
  isSelected,
  onSelect,
}: SheetFieldOverlayProps) {
  const updateSheetField = useCampaignStore((s) => s.updateSheetField);
  const deleteSheetField = useCampaignStore((s) => s.deleteSheetField);

  const startPosRef = useRef({ x: field.x, y: field.y });
  const startSizeRef = useRef({ width: field.width, height: field.height });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragSize, setDragSize] = useState<{ width: number; height: number } | null>(null);

  const isEdit = mode === 'edit';

  const moveDrag = useCanvasDrag({
    scale,
    disabled: !isEdit || layerLocked,
    onStart: () => {
      startPosRef.current = { x: field.x, y: field.y };
      onSelect();
    },
    onMove: (dx, dy) => {
      setDragPos({
        x: Math.max(0, Math.round(startPosRef.current.x + dx)),
        y: Math.max(0, Math.round(startPosRef.current.y + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragPos(null);
      const nextX = Math.max(0, Math.round(startPosRef.current.x + dx));
      const nextY = Math.max(0, Math.round(startPosRef.current.y + dy));
      if (nextX !== field.x || nextY !== field.y) {
        updateSheetField(sheetId, field.id, { x: nextX, y: nextY });
      }
    },
  });

  const resizeDrag = useCanvasDrag({
    scale,
    disabled: !isEdit || layerLocked,
    onStart: () => {
      startSizeRef.current = { width: field.width, height: field.height };
      onSelect();
    },
    onMove: (dx, dy) => {
      setDragSize({
        width: Math.max(MIN_FIELD_WIDTH, Math.round(startSizeRef.current.width + dx)),
        height: Math.max(MIN_FIELD_HEIGHT, Math.round(startSizeRef.current.height + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragSize(null);
      const nextWidth = Math.max(MIN_FIELD_WIDTH, Math.round(startSizeRef.current.width + dx));
      const nextHeight = Math.max(MIN_FIELD_HEIGHT, Math.round(startSizeRef.current.height + dy));
      if (nextWidth !== field.width || nextHeight !== field.height) {
        updateSheetField(sheetId, field.id, { width: nextWidth, height: nextHeight });
      }
    },
  });

  const handleNumberWheel = (e: WheelEvent<HTMLInputElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isEdit) return;
    const latestSheet = useCampaignStore
      .getState()
      .campaign.characterSheets.find((s) => s.id === sheetId);
    const latestField = latestSheet?.fields.find((f) => f.id === field.id) ?? field;
    const currentVal =
      typeof latestField.value === 'number'
        ? latestField.value
        : Number(latestField.value) || 0;
    const delta = e.deltaY < 0 ? 1 : -1;
    updateSheetField(sheetId, field.id, { value: currentVal + delta });
  };

  const left = dragPos?.x ?? field.x;
  const top = dragPos?.y ?? field.y;
  const width = dragSize?.width ?? field.width;
  const height = dragSize?.height ?? field.height;

  return (
    <div
      className={`th-sheet-field th-sheet-field-${field.type}${isEdit ? ' is-edit' : ' is-play'}${isSelected ? ' is-selected' : ''}`}
      style={{ left, top, width, height }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {isEdit && !layerLocked && (
        <div
          className="th-sheet-field-drag"
          data-testid={`sheet-field-drag-${field.id}`}
          title="Drag field"
          aria-label="Drag field"
          style={{ width: 18, height: 18 }}
          onPointerDown={(e) => {
            e.stopPropagation();
            moveDrag.onPointerDown(e);
          }}
        >
          <GripVertical size={12} aria-hidden="true" />
        </div>
      )}

      {field.type === 'text' && (
        <input
          type="text"
          className="th-sheet-input"
          aria-label={field.label ?? 'Text field'}
          placeholder="Text"
          value={typeof field.value === 'string' ? field.value : String(field.value ?? '')}
          style={{ fontSize: field.fontSize }}
          onChange={(e) => updateSheetField(sheetId, field.id, { value: e.target.value })}
        />
      )}

      {field.type === 'number' && (
        <input
          type="number"
          className="th-sheet-input th-sheet-number"
          aria-label={field.label ?? 'Number field'}
          value={typeof field.value === 'number' ? field.value : Number(field.value) || 0}
          style={{ fontSize: field.fontSize }}
          onWheel={handleNumberWheel}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            updateSheetField(sheetId, field.id, { value: Number.isFinite(parsed) ? parsed : 0 });
          }}
        />
      )}

      {field.type === 'checkbox' && (
        <input
          type="checkbox"
          className="th-sheet-checkbox"
          aria-label={field.label ?? 'Checkbox field'}
          checked={Boolean(field.value)}
          onChange={(e) => updateSheetField(sheetId, field.id, { value: e.target.checked })}
        />
      )}

      {isEdit && !layerLocked && (
        <>
          <button
            type="button"
            className="th-sheet-field-delete"
            aria-label="Delete field"
            title="Delete field"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => deleteSheetField(sheetId, field.id)}
          >
            <X size={11} aria-hidden="true" />
          </button>
          <div
            className="th-sheet-field-resize"
            role="presentation"
            aria-label="Resize field"
            style={{ width: 14, height: 14 }}
            onPointerDown={(e) => {
              e.stopPropagation();
              resizeDrag.onPointerDown(e);
            }}
          />
        </>
      )}
    </div>
  );
}

/**
 * Canvas-anchored interactive character sheet with a strictly non-draggable background
 * (image or PDF page), 18px drag handles in Edit mode, and interactive inputs in Play mode.
 */
export function CharacterSheetItem({
  sheet,
  scale,
  layerLocked = false,
  selectedFieldId = null,
  onSelectField,
}: CharacterSheetItemProps) {
  const viewportScale = useCampaignStore((s) => s.campaign.viewport.scale);
  const mode = useCampaignStore((s) => s.campaign.sheetMode);
  const activeSheetId = useCampaignStore((s) => s.campaign.activeCharacterSheetId);
  const setActiveCharacterSheet = useCampaignStore((s) => s.setActiveCharacterSheet);
  const updateCharacterSheet = useCampaignStore((s) => s.updateCharacterSheet);
  const deleteCharacterSheet = useCampaignStore((s) => s.deleteCharacterSheet);
  const nextZIndex = useCampaignStore((s) => s.nextZIndex);

  const effectiveScale = scale ?? viewportScale;
  const imageUrl = useBlobUrl(sheet.sourceType === 'image' ? sheet.blobHash : null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const startPosRef = useRef({ x: sheet.x, y: sheet.y });
  const startSizeRef = useRef({ width: sheet.width, height: sheet.height });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragSize, setDragSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (sheet.sourceType !== 'pdf') return;
    const canvas = pdfCanvasRef.current;
    if (!canvas) return;
    const controller = new AbortController();
    void renderPdfPageToCanvas(sheet.blobHash, sheet.pdfPage, 1.5, canvas, controller.signal).catch(
      () => {
        // Rendered defensively; missing blob in unit tests is non-fatal.
      },
    );
    return () => controller.abort();
  }, [sheet.sourceType, sheet.blobHash, sheet.pdfPage]);

  const selectSheet = () => {
    setActiveCharacterSheet(sheet.id);
    if (!layerLocked) {
      updateCharacterSheet(sheet.id, { zIndex: nextZIndex() });
    }
  };

  const moveDrag = useCanvasDrag({
    scale: effectiveScale,
    disabled: layerLocked,
    onStart: () => {
      startPosRef.current = { x: sheet.x, y: sheet.y };
      selectSheet();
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
      if (nextX !== sheet.x || nextY !== sheet.y) {
        updateCharacterSheet(sheet.id, { x: nextX, y: nextY });
      }
    },
  });

  const resizeDrag = useCanvasDrag({
    scale: effectiveScale,
    disabled: layerLocked,
    onStart: () => {
      startSizeRef.current = { width: sheet.width, height: sheet.height };
      selectSheet();
    },
    onMove: (dx, dy) => {
      setDragSize({
        width: Math.max(MIN_SHEET_WIDTH, Math.round(startSizeRef.current.width + dx)),
        height: Math.max(MIN_SHEET_HEIGHT, Math.round(startSizeRef.current.height + dy)),
      });
    },
    onEnd: (dx, dy) => {
      setDragSize(null);
      const nextWidth = Math.max(MIN_SHEET_WIDTH, Math.round(startSizeRef.current.width + dx));
      const nextHeight = Math.max(MIN_SHEET_HEIGHT, Math.round(startSizeRef.current.height + dy));
      if (nextWidth !== sheet.width || nextHeight !== sheet.height) {
        updateCharacterSheet(sheet.id, { width: nextWidth, height: nextHeight });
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

  const left = dragPos?.x ?? sheet.x;
  const top = dragPos?.y ?? sheet.y;
  const width = dragSize?.width ?? sheet.width;
  const height = dragSize?.height ?? sheet.height;

  return (
    <div
      className={`th-canvas-asset th-char-sheet${activeSheetId === sheet.id ? ' is-selected' : ''} mode-${mode}`}
      data-testid={`char-sheet-${sheet.id}`}
      style={{ left, top, width, height, zIndex: sheet.zIndex }}
      onPointerDown={(e) => {
        if (e.button === 0) {
          e.stopPropagation();
          onSelectField?.(null);
          setActiveCharacterSheet(sheet.id);
        }
      }}
    >
      <div className="window-header th-sheet-header" onPointerDown={handleHeaderPointerDown}>
        <span className="th-window-title" title={sheet.name}>
          {sheet.name} ({mode === 'edit' ? 'Edit' : 'Play'})
        </span>
        <button
          type="button"
          className="th-mini-btn th-mini-btn-danger"
          aria-label="Delete character sheet"
          disabled={layerLocked}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => deleteCharacterSheet(sheet.id)}
        >
          <X size={12} aria-hidden="true" />
        </button>
      </div>

      <div className="th-sheet-body">
        {sheet.sourceType === 'image' ? (
          imageUrl ? (
            <img
              src={imageUrl}
              alt={sheet.name}
              draggable={false}
              className="th-sheet-bg-media"
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            />
          ) : (
            <div
              className="th-sheet-bg-media th-asset-placeholder"
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {sheet.name}
            </div>
          )
        ) : (
          <canvas
            ref={pdfCanvasRef}
            className="th-sheet-bg-media"
            style={{ pointerEvents: 'none', userSelect: 'none' }}
          />
        )}

        <div className="th-sheet-fields-layer">
          {sheet.fields.map((field) => (
            <SheetFieldOverlay
              key={field.id}
              sheetId={sheet.id}
              field={field}
              mode={mode}
              scale={effectiveScale}
              layerLocked={layerLocked}
              isSelected={selectedFieldId === field.id}
              onSelect={() => onSelectField?.(field.id)}
            />
          ))}
        </div>
      </div>

      {!layerLocked && (
        <div
          className="th-asset-resize-handle"
          role="presentation"
          aria-label="Resize character sheet"
          onPointerDown={handleResizePointerDown}
        />
      )}
    </div>
  );
}
