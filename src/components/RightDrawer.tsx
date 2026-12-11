import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface RightPanelTab {
  id: string;
  label: string;
  render: () => ReactNode;
}

export interface RightDrawerProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  tabs: RightPanelTab[];
  width?: number;
  minWidth?: number;
  isResizing?: boolean;
  onResizePointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
  onResizeKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
  onResizeReset?: () => void;
}

/**
 * Collapsible, resizable right-hand tabbed drawer hosting Plan 2/3/4 solo tool panels
 * with WAI-ARIA tablist/tab/tabpanel semantics.
 */
export function RightDrawer({
  collapsed,
  onToggleCollapse,
  tabs,
  width,
  minWidth = 320,
  isResizing = false,
  onResizePointerDown,
  onResizeKeyDown,
  onResizeReset,
}: RightDrawerProps) {
  const [activeTabId, setActiveTabId] = useState<string | null>(() => tabs[0]?.id ?? null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const resolvedTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0] ?? null;

  const handleTabListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (tabs.length < 2 || !resolvedTab) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const idx = tabs.findIndex((t) => t.id === resolvedTab.id);
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextTab = tabs[(idx + delta + tabs.length) % tabs.length];
    if (nextTab) {
      setActiveTabId(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  };

  return (
    <aside
      className={`th-drawer th-drawer-right ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="Right drawer"
      style={!collapsed && width !== undefined ? { width } : undefined}
    >
      {!collapsed && onResizePointerDown && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize right drawer"
          aria-valuemin={minWidth}
          aria-valuenow={width ?? minWidth}
          tabIndex={0}
          title="Drag to resize right drawer (double-click to reset)"
          className={`th-drawer-resizer ${isResizing ? 'is-resizing' : ''}`}
          onPointerDown={onResizePointerDown}
          onKeyDown={onResizeKeyDown}
          onDoubleClick={onResizeReset}
        />
      )}

      <button
        type="button"
        className="th-drawer-toggle"
        aria-label={collapsed ? 'Expand right drawer' : 'Collapse right drawer'}
        aria-expanded={!collapsed}
        onClick={onToggleCollapse}
      >
        {collapsed ? (
          <ChevronLeft size={16} aria-hidden="true" />
        ) : (
          <ChevronRight size={16} aria-hidden="true" />
        )}
      </button>

      <div className="th-drawer-body" hidden={collapsed}>
        {tabs.length > 0 && resolvedTab ? (
          <>
            <div
              className="th-tablist"
              role="tablist"
              aria-label="Solo tools"
              onKeyDown={handleTabListKeyDown}
            >
              {tabs.map((tab) => {
                const selected = tab.id === resolvedTab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`right-tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`right-tabpanel-${tab.id}`}
                    className="th-tab"
                    onClick={() => setActiveTabId(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div
              role="tabpanel"
              id={`right-tabpanel-${resolvedTab.id}`}
              aria-labelledby={`right-tab-${resolvedTab.id}`}
              className="th-tabpanel"
            >
              {resolvedTab.render()}
            </div>
          </>
        ) : (
          <div className="th-empty-drawer">
            Solo tools, dice, oracle, decks, and journal tabs appear here.
          </div>
        )}
      </div>
    </aside>
  );
}
