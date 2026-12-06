import { useState } from 'react';
import {
  Circle as CircleIcon,
  Hand,
  Minus,
  MousePointer2,
  Pencil,
  Redo2,
  RotateCcw,
  Ruler,
  Settings,
  Square,
  StickyNote as StickyNoteIcon,
  Type,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useCampaignStore, type DrawingTool } from '../../store/useCampaignStore';
import { ArchiveControls } from './ArchiveControls';
import { SelectionControls } from './SelectionControls';

interface ToolDescriptor {
  id: DrawingTool;
  label: string;
  title: string;
  Icon: LucideIcon;
}

const DRAWING_TOOLS: readonly ToolDescriptor[] = [
  { id: 'select', label: 'Select', title: 'Select & move objects', Icon: MousePointer2 },
  { id: 'pan', label: 'Pan', title: 'Pan canvas (Space + drag)', Icon: Hand },
  { id: 'pen', label: 'Pen', title: 'Freehand pen', Icon: Pencil },
  { id: 'line', label: 'Line', title: 'Straight line', Icon: Minus },
  { id: 'rect', label: 'Rect', title: 'Rectangle', Icon: Square },
  { id: 'circle', label: 'Circle', title: 'Circle', Icon: CircleIcon },
  { id: 'text', label: 'Text', title: 'Text label', Icon: Type },
  { id: 'ruler', label: 'Ruler', title: 'Measure distance', Icon: Ruler },
];

export interface ToolbarPanelProps {
  settingsOpen: boolean;
  onToggleSettings: () => void;
}

/**
 * Top dockable toolbar exposing drawing tools, selection actions, undo/redo,
 * sticky note creation, .hermit archive export/import, view reset, and settings toggle.
 */
export function ToolbarPanel({ settingsOpen, onToggleSettings }: ToolbarPanelProps) {
  const viewport = useCampaignStore((s) => s.campaign.viewport);
  const stickyCount = useCampaignStore((s) => s.campaign.stickyNotes.length);
  const activeTool = useCampaignStore((s) => s.activeTool);
  const drawingColor = useCampaignStore((s) => s.drawingColor);
  const lineWidth = useCampaignStore((s) => s.lineWidth);
  const canUndo = useCampaignStore((s) => s.canUndo);
  const canRedo = useCampaignStore((s) => s.canRedo);

  const setActiveTool = useCampaignStore((s) => s.setActiveTool);
  const setDrawingColor = useCampaignStore((s) => s.setDrawingColor);
  const setLineWidth = useCampaignStore((s) => s.setLineWidth);
  const undo = useCampaignStore((s) => s.undo);
  const redo = useCampaignStore((s) => s.redo);
  const addStickyNote = useCampaignStore((s) => s.addStickyNote);
  const setSelectedEntityId = useCampaignStore((s) => s.setSelectedEntityId);
  const setViewport = useCampaignStore((s) => s.setViewport);

  const [archiveError, setArchiveError] = useState<string | null>(null);

  const handleAddStickyNote = () => {
    const cascade = (stickyCount % 6) * 24;
    const x = Math.round((240 - viewport.x) / viewport.scale) + cascade;
    const y = Math.round((180 - viewport.y) / viewport.scale) + cascade;
    setSelectedEntityId(addStickyNote(x, y));
  };

  return (
    <div className="th-toolbar-wrap">
      <div className="th-toolbar" role="toolbar" aria-label="Tabletop toolbar">
        <div className="th-toolbar-group" role="group" aria-label="Drawing tools">
          {DRAWING_TOOLS.map(({ id, label, title, Icon }) => (
            <button
              key={id}
              type="button"
              className="th-btn"
              title={title}
              aria-pressed={activeTool === id}
              onClick={() => setActiveTool(id)}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="th-toolbar-divider" aria-hidden="true" />

        <div className="th-toolbar-group" role="group" aria-label="Stroke style">
          <input
            type="color"
            className="th-color-input"
            aria-label="Drawing color"
            title="Drawing color"
            value={drawingColor}
            onChange={(e) => setDrawingColor(e.target.value)}
          />
          <label className="th-range-wrap">
            <span>Width</span>
            <input
              type="range"
              className="th-range"
              aria-label="Line width"
              min={1}
              max={32}
              value={lineWidth}
              onChange={(e) => setLineWidth(Number(e.target.value))}
            />
            <span>{lineWidth}px</span>
          </label>
        </div>

        <div className="th-toolbar-divider" aria-hidden="true" />

        <SelectionControls />

        <div className="th-toolbar-divider" aria-hidden="true" />

        <div className="th-toolbar-group" role="group" aria-label="History">
          <button type="button" className="th-btn" disabled={!canUndo} onClick={undo}>
            <Undo2 size={14} aria-hidden="true" />
            <span>Undo</span>
          </button>
          <button type="button" className="th-btn" disabled={!canRedo} onClick={redo}>
            <Redo2 size={14} aria-hidden="true" />
            <span>Redo</span>
          </button>
        </div>

        <div className="th-toolbar-divider" aria-hidden="true" />

        <div className="th-toolbar-group" role="group" aria-label="Tabletop actions">
          <button type="button" className="th-btn" onClick={handleAddStickyNote}>
            <StickyNoteIcon size={14} aria-hidden="true" />
            <span>+ Sticky Note</span>
          </button>
          <button
            type="button"
            className="th-btn"
            onClick={() => setViewport({ x: 0, y: 0, scale: 1 })}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset View</span>
          </button>
        </div>

        <div className="th-toolbar-divider" aria-hidden="true" />

        <ArchiveControls onError={setArchiveError} />

        <div className="th-toolbar-spacer" />

        <button
          type="button"
          className="th-btn"
          aria-pressed={settingsOpen}
          onClick={onToggleSettings}
        >
          <Settings size={14} aria-hidden="true" />
          <span>Settings</span>
        </button>
      </div>

      {archiveError && (
        <div className="th-error-banner" role="alert">
          <span className="th-error-message">{archiveError}</span>
          <button
            type="button"
            className="th-btn th-btn-ghost th-btn-icon"
            aria-label="Dismiss error"
            onClick={() => setArchiveError(null)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
