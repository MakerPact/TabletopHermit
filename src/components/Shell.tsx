import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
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
type DrawerSide = 'left' | 'right';

const THEME_STORAGE_KEY = 'th-theme';
const LEFT_COLLAPSED_KEY = 'th-panel-left-collapsed';
const RIGHT_COLLAPSED_KEY = 'th-panel-right-collapsed';
const LEFT_WIDTH_KEY = 'th-panel-left-width';
const RIGHT_WIDTH_KEY = 'th-panel-right-width';
export const LEFT_DRAWER_MIN_WIDTH = 292;
export const RIGHT_DRAWER_MIN_WIDTH = 320;
const DRAWER_MAX_WIDTH_CAP = 960;
const MIN_CANVAS_REMAINING_PX = 220;
const KEYBOARD_RESIZE_STEP_PX = 24;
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

function clampDrawerWidth(minWidth: number, rawWidth: number): number {
  const viewportWidth =
    typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0
      ? window.innerWidth
      : 1440;
  const maxWidth = Math.max(minWidth, Math.min(DRAWER_MAX_WIDTH_CAP, viewportWidth - MIN_CANVAS_REMAINING_PX));
  return Math.round(Math.min(maxWidth, Math.max(minWidth, rawWidth)));
}

function readInitialWidth(key: string, minWidth: number): number {
  const stored = readStorage(key);
  if (!stored) return minWidth;
  const parsed = Number.parseFloat(stored);
  if (!Number.isFinite(parsed)) return minWidth;
  return clampDrawerWidth(minWidth, parsed);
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
  const [leftWidth, setLeftWidth] = useState<number>(() =>
    readInitialWidth(LEFT_WIDTH_KEY, LEFT_DRAWER_MIN_WIDTH),
  );
  const [rightWidth, setRightWidth] = useState<number>(() =>
    readInitialWidth(RIGHT_WIDTH_KEY, RIGHT_DRAWER_MIN_WIDTH),
  );
  const [resizingSide, setResizingSide] = useState<DrawerSide | null>(null);
  const [leftView, setLeftView] = useState<LeftPanelView>('layers');
  const dragSessionRef = useRef<{
    side: DrawerSide;
    startX: number;
    startWidth: number;
  } | null>(null);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const commitDrawerWidth = useCallback((side: DrawerSide, rawWidth: number) => {
    if (side === 'left') {
      const clamped = clampDrawerWidth(LEFT_DRAWER_MIN_WIDTH, rawWidth);
      setLeftWidth(clamped);
      writeStorage(LEFT_WIDTH_KEY, String(clamped));
    } else {
      const clamped = clampDrawerWidth(RIGHT_DRAWER_MIN_WIDTH, rawWidth);
      setRightWidth(clamped);
      writeStorage(RIGHT_WIDTH_KEY, String(clamped));
    }
  }, []);

  useEffect(() => {
    if (!resizingSide) return;

    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const handlePointerMove = (e: globalThis.PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;
      const dx = e.clientX - session.startX;
      const nextRaw = session.side === 'left' ? session.startWidth + dx : session.startWidth - dx;
      commitDrawerWidth(session.side, nextRaw);
    };

    const stopResize = () => {
      dragSessionRef.current = null;
      setResizingSide(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);

    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);
    };
  }, [resizingSide, commitDrawerWidth]);

  const startResize = useCallback(
    (side: DrawerSide) => (e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      dragSessionRef.current = {
        side,
        startX: e.clientX,
        startWidth: side === 'left' ? leftWidth : rightWidth,
      };
      setResizingSide(side);
    },
    [leftWidth, rightWidth],
  );

  const handleResizeKeyDown = useCallback(
    (side: DrawerSide) => (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const delta =
        side === 'left'
          ? e.key === 'ArrowRight'
            ? KEYBOARD_RESIZE_STEP_PX
            : -KEYBOARD_RESIZE_STEP_PX
          : e.key === 'ArrowLeft'
            ? KEYBOARD_RESIZE_STEP_PX
            : -KEYBOARD_RESIZE_STEP_PX;
      const currentWidth = side === 'left' ? leftWidth : rightWidth;
      commitDrawerWidth(side, currentWidth + delta);
    },
    [leftWidth, rightWidth, commitDrawerWidth],
  );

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
          style={!leftCollapsed ? { width: leftWidth } : undefined}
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

          {!leftCollapsed && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize left drawer"
              aria-valuemin={LEFT_DRAWER_MIN_WIDTH}
              aria-valuenow={leftWidth}
              tabIndex={0}
              title="Drag to resize left drawer (double-click to reset)"
              className={`th-drawer-resizer ${resizingSide === 'left' ? 'is-resizing' : ''}`}
              onPointerDown={startResize('left')}
              onKeyDown={handleResizeKeyDown('left')}
              onDoubleClick={() => commitDrawerWidth('left', LEFT_DRAWER_MIN_WIDTH)}
            />
          )}
        </aside>

        <main className="th-canvas-stage">
          {children}
          {canvasOverlaySlot}
        </main>

        <RightDrawer
          collapsed={rightCollapsed}
          onToggleCollapse={toggleRightDrawer}
          tabs={rightPanelTabs}
          width={rightWidth}
          minWidth={RIGHT_DRAWER_MIN_WIDTH}
          isResizing={resizingSide === 'right'}
          onResizePointerDown={startResize('right')}
          onResizeKeyDown={handleResizeKeyDown('right')}
          onResizeReset={() => commitDrawerWidth('right', RIGHT_DRAWER_MIN_WIDTH)}
        />
      </div>
    </div>
  );
}
