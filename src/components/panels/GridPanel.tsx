import { useRef, useState, type ChangeEvent } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { putBlob } from '../../storage/blobStore';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { GridSettings, TableSurface } from '../../types/campaign';
import { formatErrorMessage, readFileAsBytes } from './panelUtils';

/**
 * Grid and tabletop surface configuration panel supporting square/hex grids,
 * snapping, cell units, surface presets, and content-addressed background uploads.
 */
export function GridPanel() {
  const grid = useCampaignStore((s) => s.campaign.grid);
  const background = useCampaignStore((s) => s.campaign.background);
  const updateGrid = useCampaignStore((s) => s.updateGrid);
  const setBackground = useCampaignStore((s) => s.setBackground);

  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleBackgroundUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const bytes = await readFileAsBytes(file);
      const blobHash = await putBlob(bytes, file.type || 'image/png', file.name);
      setBackground({ blobHash });
    } catch (err) {
      setUploadError(formatErrorMessage(err, 'Failed to store background image.'));
    } finally {
      input.value = '';
    }
  };

  return (
    <section className="th-panel" aria-label="Grid and surface">
      <h3 className="th-panel-title">Grid &amp; Surface</h3>

      <div className="th-section">
        <h4 className="th-section-title">Grid</h4>

        <label className="th-field">
          <span>Grid Type</span>
          <select
            className="th-select"
            value={grid.type}
            onChange={(e) => updateGrid({ type: e.target.value as GridSettings['type'] })}
          >
            <option value="square">Square</option>
            <option value="hex">Hexagonal</option>
          </select>
        </label>

        <label className="th-field-row">
          <span>Visible</span>
          <input
            type="checkbox"
            checked={grid.visible}
            onChange={(e) => updateGrid({ visible: e.target.checked })}
          />
        </label>

        <label className="th-field-row">
          <span>Snap to Grid</span>
          <input
            type="checkbox"
            checked={grid.snap}
            onChange={(e) => updateGrid({ snap: e.target.checked })}
          />
        </label>

        <label className="th-field">
          <span>Cell Size ({grid.size}px)</span>
          <input
            type="range"
            min={10}
            max={200}
            value={grid.size}
            onChange={(e) => updateGrid({ size: Number(e.target.value) })}
          />
        </label>

        <label className="th-field">
          <span>Opacity ({Math.round(grid.opacity * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={grid.opacity}
            onChange={(e) => updateGrid({ opacity: Number(e.target.value) })}
          />
        </label>

        <label className="th-field-row">
          <span>Grid Color</span>
          <input
            type="color"
            className="th-color-input"
            value={grid.color}
            onChange={(e) => updateGrid({ color: e.target.value })}
          />
        </label>

        <div className="th-row-actions">
          <label className="th-field" style={{ flex: 1 }}>
            <span>Units / Cell</span>
            <input
              type="number"
              className="th-input"
              min={0.1}
              step={1}
              value={grid.unitsPerCell}
              onChange={(e) => {
                const value = Number(e.target.value);
                if (Number.isFinite(value) && value > 0) updateGrid({ unitsPerCell: value });
              }}
            />
          </label>
          <label className="th-field" style={{ flex: 1 }}>
            <span>Unit Label</span>
            <input
              type="text"
              className="th-input"
              value={grid.unitLabel}
              onChange={(e) => updateGrid({ unitLabel: e.target.value })}
            />
          </label>
        </div>
      </div>

      <div className="th-section">
        <h4 className="th-section-title">Table Surface</h4>

        <label className="th-field">
          <span>Surface</span>
          <select
            className="th-select"
            value={background.surface}
            onChange={(e) => setBackground({ surface: e.target.value as TableSurface })}
          >
            <option value="dark-room">Dark Room</option>
            <option value="wood">Wood</option>
            <option value="felt">Felt</option>
            <option value="plain">Plain</option>
          </select>
        </label>

        <label className="th-field-row">
          <span>Tile Background</span>
          <input
            type="checkbox"
            checked={background.tiling}
            onChange={(e) => setBackground({ tiling: e.target.checked })}
          />
        </label>

        <div className="th-row-actions">
          <button
            type="button"
            className="th-btn"
            style={{ flex: 1 }}
            onClick={() => bgInputRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" />
            <span>Background Image</span>
          </button>
          <input
            ref={bgInputRef}
            type="file"
            accept="image/*"
            className="th-sr-only"
            aria-label="Upload background image"
            onChange={handleBackgroundUpload}
          />
          {background.blobHash && (
            <button
              type="button"
              className="th-btn th-btn-danger th-btn-icon"
              aria-label="Clear background image"
              onClick={() => setBackground({ blobHash: null })}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        {uploadError && (
          <div className="th-error-banner" role="alert">
            <span className="th-error-message">{uploadError}</span>
          </div>
        )}
      </div>
    </section>
  );
}
