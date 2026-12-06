import { useCampaignStore } from '../../store/useCampaignStore';
import { CampaignManager } from './CampaignManager';

export type ThemeId = 'discord' | 'light' | 'rose';

const THEME_OPTIONS: ReadonlyArray<{ id: ThemeId; label: string }> = [
  { id: 'discord', label: 'Discord Dark' },
  { id: 'light', label: 'Warm Light' },
  { id: 'rose', label: 'Rose' },
];

const SAVE_STATUS_LABELS = {
  saved: 'Saved',
  saving: 'Saving...',
  error: 'Save error',
} as const;

export interface SettingsPanelProps {
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}

/**
 * Theme switcher, save status indicator, IndexedDB campaign manager,
 * and keyboard shortcuts cheat sheet.
 */
export function SettingsPanel({ theme, onThemeChange }: SettingsPanelProps) {
  const saveStatus = useCampaignStore((s) => s.saveStatus);

  return (
    <section className="th-panel" aria-label="Preferences and campaigns">
      <div className="th-section-header">
        <h3 className="th-panel-title">Appearance &amp; Campaigns</h3>
        <span className={`th-status-pill is-${saveStatus}`} role="status" aria-live="polite">
          {SAVE_STATUS_LABELS[saveStatus]}
        </span>
      </div>

      <fieldset className="th-section" style={{ margin: 0 }}>
        <legend className="th-section-title">Theme</legend>
        <div className="th-radio-list">
          {THEME_OPTIONS.map((opt) => (
            <label key={opt.id} className="th-radio-option">
              <input
                type="radio"
                name="th-theme"
                value={opt.id}
                checked={theme === opt.id}
                onChange={() => onThemeChange(opt.id)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <CampaignManager />

      <details className="th-section">
        <summary className="th-section-title" style={{ cursor: 'pointer' }}>
          Keyboard Shortcuts
        </summary>
        <div className="th-field" style={{ marginTop: 6 }}>
          <span>WASD: Pan viewport</span>
          <span>+ / -: Zoom in / out</span>
          <span>Space + Drag: Temporary pan</span>
          <span>Shift+1..9 / 1..9: Save / jump bookmark</span>
          <span>Ctrl+Z / Ctrl+Shift+Z: Undo / Redo</span>
        </div>
      </details>
    </section>
  );
}
