import { useState } from 'react';
import {
  ArrowRight,
  Circle as CircleIcon,
  Diamond,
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
import {
  CANVAS_FONT_OPTIONS,
  useCampaignStore,
  type DrawingTool,
} from '../../store/useCampaignStore';
import { ArchiveControls } from './ArchiveControls';
import { SelectionControls } from './SelectionControls';

interface ToolDescriptor {
  id: DrawingTool;
  label: string;
  title: string;
  Icon: LucideIcon;
}

const DRAWING_TOOLS: readonly ToolDescriptor[] = [
  { id: 'select', label: 'Select', title: 'Select, move, marquee-select & resize shapes', Icon: MousePointer2 },
  { id: 'pan', label: 'Pan', title: 'Pan canvas (Space + drag)', Icon: Hand },
  { id: 'pen', label: 'Pen', title: 'Smooth freehand pen', Icon: Pencil },
  { id: 'line', label: 'Line', title: 'Straight line', Icon: Minus },
  { id: 'arrow', label: 'Arrow', title: 'Vector arrow', Icon: ArrowRight },
  { id: 'rect', label: 'Rect', title: 'Rectangle / box', Icon: Square },
  { id: 'diamond', label: 'Diamond', title: 'Diamond / rhombus', Icon: Diamond },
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
  const fillColor = useCampaignStore((s) => s.fillColor);
  const lineWidth = useCampaignStore((s) => s.lineWidth);
  const textFont = useCampaignStore((s) => s.textFont);
  const canUndo = useCampaignStore((s) => s.canUndo);
  const canRedo = useCampaignStore((s) => s.canRedo);

  const setActiveTool = useCampaignStore((s) => s.setActiveTool);
  const setDrawingColor = useCampaignStore((s) => s.setDrawingColor);
  const setFillColor = useCampaignStore((s) => s.setFillColor);
  const setLineWidth = useCampaignStore((s) => s.setLineWidth);
  const setTextFont = useCampaignStore((s) => s.setTextFont);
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
            title="Stroke color"
            value={drawingColor}
            onChange={(e) => setDrawingColor(e.target.value)}
          />
          <button
            type="button"
            className="th-btn"
            aria-pressed={fillColor !== null}
            title={fillColor ? 'Disable shape fill' : 'Enable shape fill'}
            onClick={() => setFillColor(fillColor ? null : '#5865f233')}
          >
            <span>{fillColor ? 'Fill' : 'No Fill'}</span>
          </button>
          {fillColor !== null && (
            <input
              type="color"
              className="th-color-input"
              aria-label="Shape fill color"
              title="Shape fill color"
              value={fillColor.slice(0, 7)}
              onChange={(e) => setFillColor(`${e.target.value}44`)}
            />
          )}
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
          <select
            className="th-select"
            aria-label="Text font"
            title="Font for canvas text tool"
            value={textFont}
            onChange={(e) => setTextFont(e.target.value)}
            style={{ maxWidth: 130, fontFamily: textFont }}
          >
            {CANVAS_FONT_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value} style={{ fontFamily: opt.value }}>
                {opt.label}
              </option>
            ))}
          </select>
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
