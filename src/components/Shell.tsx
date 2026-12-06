import { useLayoutEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import '../styles/themes.css';
import '../styles/layout.css';
import { RightDrawer, type RightPanelTab } from './RightDrawer';
import { GridPanel } from './panels/GridPanel';
import { LayersPanel } from './panels/LayersPanel';
import { SettingsPanel, type ThemeId } from './panels/SettingsPanel';
import { ToolbarPanel } from './panels/ToolbarPanel';

export type { RightPanelTab };

export interface ShellProps {
  canvasOverlaySlot?: ReactNode;
  rightPanelTabs?: RightPanelTab[];
  children?: ReactNode;
}

type LeftPanelView = 'layers' | 'grid' | 'settings';

const THEME_STORAGE_KEY = 'th-theme';
const LEFT_COLLAPSED_KEY = 'th-panel-left-collapsed';
const RIGHT_COLLAPSED_KEY = 'th-panel-right-collapsed';
const VALID_THEMES: readonly ThemeId[] = ['discord', 'light', 'rose'];

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or restricted-context errors.
  }
}

function readInitialTheme(): ThemeId {
  const stored = readStorage(THEME_STORAGE_KEY);
  return VALID_THEMES.includes(stored as ThemeId) ? (stored as ThemeId) : 'discord';
}

function readInitialCollapsed(key: string): boolean {
  return readStorage(key) === 'true';
}

/**
 * Collapsible application shell with top toolbar, left control drawer
 * (Layers / Grid / Settings & Campaigns), right tabbed drawer for solo tools,
 * canvas stage slot, and persistent theme management.
 */
export function Shell({ canvasOverlaySlot, rightPanelTabs = [], children }: ShellProps) {
  const [theme, setTheme] = useState<ThemeId>(readInitialTheme);
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(() =>
    readInitialCollapsed(LEFT_COLLAPSED_KEY),
  );
  const [rightCollapsed, setRightCollapsed] = useState<boolean>(() =>
    readInitialCollapsed(RIGHT_COLLAPSED_KEY),
  );
  const [leftView, setLeftView] = useState<LeftPanelView>('layers');

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handleThemeChange = (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    writeStorage(THEME_STORAGE_KEY, nextTheme);
  };

  const toggleLeftDrawer = () => {
    setLeftCollapsed((prev) => {
      const next = !prev;
      writeStorage(LEFT_COLLAPSED_KEY, String(next));
      return next;
    });
  };

  const toggleRightDrawer = () => {
    setRightCollapsed((prev) => {
      const next = !prev;
      writeStorage(RIGHT_COLLAPSED_KEY, String(next));
      return next;
    });
  };

  const handleToggleSettings = () => {
    if (leftCollapsed || leftView !== 'settings') {
      if (leftCollapsed) {
        setLeftCollapsed(false);
        writeStorage(LEFT_COLLAPSED_KEY, 'false');
      }
      setLeftView('settings');
      return;
    }
    setLeftView('layers');
  };

  return (
    <div className="th-shell">
      <header className="th-topbar">
        <ToolbarPanel
          settingsOpen={!leftCollapsed && leftView === 'settings'}
          onToggleSettings={handleToggleSettings}
        />
      </header>

      <div className="th-workspace">
        <aside
          className={`th-drawer th-drawer-left ${leftCollapsed ? 'is-collapsed' : ''}`}
          aria-label="Left drawer"
        >
          <div className="th-drawer-body" hidden={leftCollapsed}>
            <nav className="th-drawer-nav" aria-label="Left panel views">
              <button
                type="button"
                className="th-btn"
                aria-pressed={leftView === 'layers'}
                onClick={() => setLeftView('layers')}
              >
                Layers
              </button>
              <button
                type="button"
                className="th-btn"
                aria-pressed={leftView === 'grid'}
                onClick={() => setLeftView('grid')}
              >
                Grid
              </button>
              <button
                type="button"
                className="th-btn"
                aria-pressed={leftView === 'settings'}
                onClick={() => setLeftView('settings')}
              >
                Campaigns
              </button>
            </nav>

            {leftView === 'layers' && <LayersPanel />}
            {leftView === 'grid' && <GridPanel />}
            {leftView === 'settings' && (
              <SettingsPanel theme={theme} onThemeChange={handleThemeChange} />
            )}
          </div>

          <button
            type="button"
            className="th-drawer-toggle"
            aria-label={leftCollapsed ? 'Expand left drawer' : 'Collapse left drawer'}
            aria-expanded={!leftCollapsed}
            onClick={toggleLeftDrawer}
          >
            {leftCollapsed ? (
              <ChevronRight size={16} aria-hidden="true" />
            ) : (
              <ChevronLeft size={16} aria-hidden="true" />
            )}
          </button>
        </aside>

        <main className="th-canvas-stage">
          {children}
          {canvasOverlaySlot}
        </main>

        <RightDrawer
          collapsed={rightCollapsed}
          onToggleCollapse={toggleRightDrawer}
          tabs={rightPanelTabs}
        />
      </div>
    </div>
  );
}
