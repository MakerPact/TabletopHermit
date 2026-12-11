import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import tableDefaultImg from '../assets/table_default.png';
import { panViewport, screenToWorld, zoomAtPoint } from '../engine/camera';
import {
  computeResizedBounds,
  expandSelectionWithGroups,
  getDrawingBounds,
  getDrawingsInMarquee,
  getSelectionBounds,
  hitTestDrawing,
  hitTestResizeHandle,
  resizeDrawingToBounds,
  translateDrawing,
  type DrawingBounds,
  type ResizeHandle,
} from '../engine/drawing';
import { measureGridDistance, snapToGrid } from '../engine/grid';
import { useBlobUrl } from '../storage/blobUrlCache';
import { useCampaignStore } from '../store/useCampaignStore';
import type {
  DrawingObject,
  GridSettings,
  Layer,
  ViewportState,
} from '../types/campaign';
import { StickyNoteItem } from './StickyNoteItem';
import {
  renderDrawingCanvas,
  renderGridCanvas,
  type RulerSegment,
} from './canvasRenderer';
import '../styles/canvas.css';

export interface CanvasViewportProps {
  children?: ReactNode;
}

interface TextPromptState {
  worldX: number;
  worldY: number;
  screenX: number;
  screenY: number;
  value: string;
}

type PointerSession =
  | {
      kind: 'pan';
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startViewport: ViewportState;
      moved: boolean;
      cleanup: () => void;
    }
  | {
      kind: 'draw';
      pointerId: number;
      startWorld: { x: number; y: number };
      draft: DrawingObject;
      cleanup: () => void;
    }
  | {
      kind: 'ruler';
      pointerId: number;
      startWorld: { x: number; y: number };
      segment: RulerSegment;
      cleanup: () => void;
    }
  | {
      kind: 'drag-drawings';
      pointerId: number;
      startWorld: { x: number; y: number };
      anchor: { x: number; y: number };
      originals: Map<string, DrawingObject>;
      delta: { dx: number; dy: number };
      cleanup: () => void;
    }
  | {
      kind: 'resize-drawings';
      pointerId: number;
      startWorld: { x: number; y: number };
      handle: ResizeHandle;
      origBounds: DrawingBounds;
      originals: Map<string, DrawingObject>;
      latestUpdates: DrawingObject[];
      cleanup: () => void;
    }
  | {
      kind: 'marquee-select';
      pointerId: number;
      startWorld: { x: number; y: number };
      bounds: DrawingBounds;
      additive: boolean;
      initialIds: string[];
      cleanup: () => void;
    };

const PAN_KEY_STEP_PX = 50;
const ZOOM_STEP_FACTOR = 1.2;
const SHIFTED_DIGITS: Record<string, string> = {
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
};
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock']);

function getViewportDimensions(el: HTMLElement | null): { width: number; height: number } {
  if (el) {
    const rect = el.getBoundingClientRect();
    const width = el.clientWidth || rect.width;
    const height = el.clientHeight || rect.height;
    if (width > 0 && height > 0) {
      return { width, height };
    }
  }
  const fallbackWidth = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1024;
  const fallbackHeight = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 768;
  return { width: fallbackWidth, height: fallbackHeight };
}

function toLocalScreen(
  el: HTMLElement | null,
  clientX: number,
  clientY: number,
): { sx: number; sy: number } {
  if (!el) return { sx: clientX, sy: clientY };
  const rect = el.getBoundingClientRect();
  return { sx: clientX - rect.left, sy: clientY - rect.top };
}

function maybeSnap(
  wx: number,
  wy: number,
  grid: GridSettings,
): { x: number; y: number } {
  return grid.snap ? snapToGrid(wx, wy, grid, 'corner') : { x: wx, y: wy };
}

function createDrawingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `draw-${crypto.randomUUID()}`;
  }
  return `draw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('[contenteditable="true"]'));
}

function extractBookmarkDigit(e: KeyboardEvent): string | null {
  if (e.code && /^Digit[1-9]$/.test(e.code)) {
    return e.code.slice(5);
  }
  if (e.code && /^Numpad[1-9]$/.test(e.code)) {
    return e.code.slice(6);
  }
  if (/^[1-9]$/.test(e.key)) {
    return e.key;
  }
  if (e.key in SHIFTED_DIGITS) {
    return SHIFTED_DIGITS[e.key]!;
  }
  return null;
}

function hasDrawableExtent(obj: DrawingObject): boolean {
  switch (obj.type) {
    case 'pen':
      return obj.points.length >= 1;
    case 'line':
    case 'arrow':
      return Math.hypot(obj.x2 - obj.x1, obj.y2 - obj.y1) >= 1;
    case 'rect':
    case 'diamond':
      return Math.abs(obj.width) >= 1 && Math.abs(obj.height) >= 1;
    case 'circle':
      return obj.radius >= 1;
    case 'text':
      return obj.text.trim().length > 0;
  }
}

function isDrawingMovable(obj: DrawingObject, layersById: Map<string, Layer>): boolean {
  if (obj.locked) return false;
  const layer = layersById.get(obj.layerId);
  return Boolean(layer && !layer.locked);
}

/**
 * Infinite tabletop canvas rendering the room/table surface, DPR-scaled square/hex grid,
 * vector drawings with selection & ruler overlay, sticky notes, and Plan 2 world-space children.
 */
export function CanvasViewport({ children }: CanvasViewportProps) {
  const campaign = useCampaignStore((s) => s.campaign);
  const activeTool = useCampaignStore((s) => s.activeTool);
  const selectedDrawingIds = useCampaignStore((s) => s.selectedDrawingIds);
  const selectedEntityId = useCampaignStore((s) => s.selectedEntityId);
  const drawingColor = useCampaignStore((s) => s.drawingColor);
  const lineWidth = useCampaignStore((s) => s.lineWidth);
  const textFont = useCampaignStore((s) => s.textFont);

  const setViewport = useCampaignStore((s) => s.setViewport);
  const setActiveTool = useCampaignStore((s) => s.setActiveTool);
  const setSelectedDrawingIds = useCampaignStore((s) => s.setSelectedDrawingIds);
  const setSelectedEntityId = useCampaignStore((s) => s.setSelectedEntityId);
  const addDrawing = useCampaignStore((s) => s.addDrawing);
  const replaceDrawings = useCampaignStore((s) => s.replaceDrawings);
  const deleteSelectedDrawings = useCampaignStore((s) => s.deleteSelectedDrawings);
  const saveSceneBookmark = useCampaignStore((s) => s.saveSceneBookmark);
  const loadSceneBookmark = useCampaignStore((s) => s.loadSceneBookmark);
  const mutateCampaign = useCampaignStore((s) => s.mutateCampaign);
  const undo = useCampaignStore((s) => s.undo);
  const redo = useCampaignStore((s) => s.redo);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const gridCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<PointerSession | null>(null);
  const spacePressedRef = useRef(false);
  const suppressContextMenuRef = useRef(false);
  const textCommitLockRef = useRef(false);

  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>(() =>
    getViewportDimensions(null),
  );
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [previewDrawing, setPreviewDrawing] = useState<DrawingObject | null>(null);
  const [dragOverrides, setDragOverrides] = useState<ReadonlyMap<string, DrawingObject> | null>(null);
  const [marqueeBounds, setMarqueeBounds] = useState<DrawingBounds | null>(null);
  const [rulerSegment, setRulerSegment] = useState<RulerSegment | null>(null);
  const [textPrompt, setTextPrompt] = useState<TextPromptState | null>(null);

  const customBgUrl = useBlobUrl(campaign.background.blobHash);

  const layersById = useMemo(
    () => new Map(campaign.layers.map((layer) => [layer.id, layer])),
    [campaign.layers],
  );

  // Measure container size via ResizeObserver + window resize so canvases stay sharp.
  useEffect(() => {
    const el = viewportRef.current;
    const updateSize = () => {
      const next = getViewportDimensions(el);
      setContainerSize((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next,
      );
    };

    updateSize();

    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateSize);
      observer.observe(el);
    }
    window.addEventListener('resize', updateSize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Clear active ruler measurement when switching away from the ruler tool.
  useEffect(() => {
    if (activeTool !== 'ruler') {
      setRulerSegment(null);
    }
  }, [activeTool]);

  // Render Grid Canvas
  useLayoutEffect(() => {
    const canvas = gridCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    renderGridCanvas(
      canvas,
      containerSize.width,
      containerSize.height,
      dpr,
      campaign.viewport,
      campaign.grid,
    );
  }, [containerSize, campaign.viewport, campaign.grid]);

  // Render Drawing Canvas (drawings, live preview, selection box, ruler overlay)
  useLayoutEffect(() => {
    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    renderDrawingCanvas({
      canvas,
      cssWidth: containerSize.width,
      cssHeight: containerSize.height,
      dpr,
      viewport: campaign.viewport,
      grid: campaign.grid,
      layers: campaign.layers,
      drawings: campaign.drawings,
      selectedDrawingIds,
      previewDrawing,
      dragOverrides,
      rulerSegment,
      marqueeBounds,
    });
  }, [
    containerSize,
    campaign.viewport,
    campaign.grid,
    campaign.layers,
    campaign.drawings,
    selectedDrawingIds,
    previewDrawing,
    dragOverrides,
    rulerSegment,
    marqueeBounds,
  ]);

  const finishPointerSession = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    sessionRef.current = null;
    session.cleanup();

    if (session.kind === 'pan') {
      setIsPanning(false);
      if (session.moved) {
        suppressContextMenuRef.current = true;
      }
      return;
    }

    if (session.kind === 'draw') {
      setPreviewDrawing(null);
      if (hasDrawableExtent(session.draft)) {
        addDrawing(session.draft);
      }
      return;
    }

    if (session.kind === 'ruler') {
      const dist = Math.hypot(
        session.segment.b.x - session.segment.a.x,
        session.segment.b.y - session.segment.a.y,
      );
      setRulerSegment(dist >= 2 ? session.segment : null);
      return;
    }

    if (session.kind === 'drag-drawings') {
      setDragOverrides(null);
      const { dx, dy } = session.delta;
      if (dx !== 0 || dy !== 0) {
        mutateCampaign((draft) => {
          for (let i = 0; i < draft.drawings.length; i++) {
            const current = draft.drawings[i]!;
            const original = session.originals.get(current.id);
            if (original) {
              draft.drawings[i] = translateDrawing(original, dx, dy);
            }
          }
        });
      }
      return;
    }

    if (session.kind === 'resize-drawings') {
      setDragOverrides(null);
      if (session.latestUpdates.length > 0) {
        replaceDrawings(session.latestUpdates);
      }
      return;
    }

    if (session.kind === 'marquee-select') {
      setMarqueeBounds(null);
      const { bounds, additive, initialIds } = session;
      const w = bounds.maxX - bounds.minX;
      const h = bounds.maxY - bounds.minY;
      if (w >= 2 || h >= 2) {
        const cur = useCampaignStore.getState().campaign;
        const hits = getDrawingsInMarquee(cur.drawings, cur.layers, bounds);
        const expanded = expandSelectionWithGroups(hits, cur.drawings);
        const nextIds = additive
          ? Array.from(new Set([...initialIds, ...expanded]))
          : expanded;
        setSelectedDrawingIds(nextIds);
      }
    }
  }, [addDrawing, mutateCampaign, replaceDrawings, setSelectedDrawingIds]);

  useEffect(() => {
    return () => {
      finishPointerSession();
    };
  }, [finishPointerSession]);

  // Cursor-centered wheel zoom (non-passive listener so preventDefault works reliably).
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLTextAreaElement &&
        target.scrollHeight > target.clientHeight
      ) {
        return;
      }
      if (e.deltaY === 0) return;

      e.preventDefault();
      const { sx, sy } = toLocalScreen(el, e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? ZOOM_STEP_FACTOR : 1 / ZOOM_STEP_FACTOR;
      const currentVp = useCampaignStore.getState().campaign.viewport;
      setViewport(zoomAtPoint(currentVp, sx, sy, factor));
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [setViewport]);

  // Input-safe global keyboard shortcuts + Space temporary pan.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (MODIFIER_KEYS.has(e.key)) return;
      if (isEditableTarget(e.target)) return;

      const hasPrimaryMod = e.ctrlKey || e.metaKey;
      const lower = e.key.toLowerCase();

      if (hasPrimaryMod && !e.altKey) {
        if (lower === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
          return;
        }
        if ((lower === 'z' && e.shiftKey) || (lower === 'y' && !e.shiftKey)) {
          e.preventDefault();
          redo();
          return;
        }
        return;
      }

      if (e.altKey) return;

      if (e.code === 'Space' || e.key === ' ') {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        if (!spacePressedRef.current) {
          spacePressedRef.current = true;
          setSpacePressed(true);
        }
        return;
      }

      const store = useCampaignStore.getState();
      const vp = store.campaign.viewport;

      if (lower === 'w') {
        e.preventDefault();
        store.setViewport(panViewport(vp, 0, PAN_KEY_STEP_PX));
        return;
      }
      if (lower === 'a') {
        e.preventDefault();
        store.setViewport(panViewport(vp, PAN_KEY_STEP_PX, 0));
        return;
      }
      if (lower === 's') {
        e.preventDefault();
        store.setViewport(panViewport(vp, 0, -PAN_KEY_STEP_PX));
        return;
      }
      if (lower === 'd') {
        e.preventDefault();
        store.setViewport(panViewport(vp, -PAN_KEY_STEP_PX, 0));
        return;
      }

      if (e.key === '+' || e.key === '=' || e.code === 'Equal' || e.code === 'NumpadAdd') {
        e.preventDefault();
        const { width, height } = getViewportDimensions(viewportRef.current);
        store.setViewport(zoomAtPoint(vp, width / 2, height / 2, ZOOM_STEP_FACTOR));
        return;
      }

      if (e.key === '-' || e.key === '_' || e.code === 'Minus' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        const { width, height } = getViewportDimensions(viewportRef.current);
        store.setViewport(zoomAtPoint(vp, width / 2, height / 2, 1 / ZOOM_STEP_FACTOR));
        return;
      }

      const digit = extractBookmarkDigit(e);
      if (digit) {
        e.preventDefault();
        if (e.shiftKey) {
          saveSceneBookmark(digit);
        } else {
          loadSceneBookmark(digit);
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (store.selectedDrawingIds.length > 0) {
          e.preventDefault();
          deleteSelectedDrawings();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedDrawingIds([]);
        setSelectedEntityId(null);
        setActiveTool('select');
        setRulerSegment(null);
        setTextPrompt(null);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        spacePressedRef.current = false;
        setSpacePressed(false);
      }
    };

    const handleWindowBlur = () => {
      spacePressedRef.current = false;
      setSpacePressed(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    deleteSelectedDrawings,
    loadSceneBookmark,
    redo,
    saveSceneBookmark,
    setActiveTool,
    setSelectedDrawingIds,
    setSelectedEntityId,
    undo,
  ]);

  const attachWindowPointerSession = useCallback(
    (
      pointerId: number,
      onMove: (ev: PointerEvent) => void,
    ): (() => void) => {
      const target = viewportRef.current;
      if (target && typeof target.setPointerCapture === 'function') {
        try {
          target.setPointerCapture(pointerId);
        } catch {
          // Ignore synthetic or already-released pointers.
        }
      }

      const handleMove = (ev: PointerEvent) => {
        const active = sessionRef.current;
        const evPid = typeof ev.pointerId === 'number' ? ev.pointerId : 0;
        if (!active || evPid !== active.pointerId) return;
        onMove(ev);
      };

      const handleEnd = (ev: PointerEvent) => {
        const active = sessionRef.current;
        const evPid = typeof ev.pointerId === 'number' ? ev.pointerId : 0;
        if (!active || evPid !== active.pointerId) return;
        finishPointerSession();
      };

      const handleBlur = () => {
        finishPointerSession();
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleEnd);
      window.addEventListener('pointercancel', handleEnd);
      window.addEventListener('blur', handleBlur);

      return () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleEnd);
        window.removeEventListener('pointercancel', handleEnd);
        window.removeEventListener('blur', handleBlur);
        if (target && typeof target.releasePointerCapture === 'function') {
          try {
            target.releasePointerCapture(pointerId);
          } catch {
            // Ignore already-released capture.
          }
        }
      };
    },
    [finishPointerSession],
  );

  const startPanSession = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (sessionRef.current) return;
      e.preventDefault();
      const pointerId = typeof e.pointerId === 'number' ? e.pointerId : 0;
      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startViewport = { ...useCampaignStore.getState().campaign.viewport };

      const cleanup = attachWindowPointerSession(pointerId, (ev) => {
        const active = sessionRef.current;
        if (!active || active.kind !== 'pan') return;
        const dx = ev.clientX - active.startClientX;
        const dy = ev.clientY - active.startClientY;
        if (Math.hypot(dx, dy) > 2) {
          active.moved = true;
        }
        setViewport(panViewport(active.startViewport, dx, dy));
      });

      sessionRef.current = {
        kind: 'pan',
        pointerId,
        startClientX,
        startClientY,
        startViewport,
        moved: false,
        cleanup,
      };
      setIsPanning(true);
    },
    [attachWindowPointerSession, setViewport],
  );

  const isWorldItemTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof Node)) return false;
    const world = worldRef.current;
    return Boolean(world && world.contains(target) && target !== world);
  };

  const handlePointerDownCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isEditableTarget(e.target)) return;
    if (e.button === 1 || e.button === 2 || (e.button === 0 && spacePressedRef.current)) {
      e.stopPropagation();
      startPanSession(e);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (sessionRef.current) return;
    if (e.button !== 0) return;
    if (isWorldItemTarget(e.target)) return;
    if (isEditableTarget(e.target)) return;

    const el = viewportRef.current;
    const store = useCampaignStore.getState();
    const { viewport, grid, layers, activeLayerId, drawings } = store.campaign;
    const tool = store.activeTool;

    if (tool === 'pan' || spacePressedRef.current) {
      startPanSession(e);
      return;
    }

    const { sx, sy } = toLocalScreen(el, e.clientX, e.clientY);
    const rawWorld = screenToWorld(sx, sy, viewport);

    if (tool === 'ruler') {
      e.preventDefault();
      const startWorld = maybeSnap(rawWorld.x, rawWorld.y, grid);
      const initialSegment: RulerSegment = { a: startWorld, b: startWorld };
      const pointerId = typeof e.pointerId === 'number' ? e.pointerId : 0;

      const cleanup = attachWindowPointerSession(pointerId, (ev) => {
        const active = sessionRef.current;
        if (!active || active.kind !== 'ruler') return;
        const curState = useCampaignStore.getState().campaign;
        const loc = toLocalScreen(el, ev.clientX, ev.clientY);
        const w = screenToWorld(loc.sx, loc.sy, curState.viewport);
        const end = maybeSnap(w.x, w.y, curState.grid);
        const nextSegment: RulerSegment = { a: active.startWorld, b: end };
        active.segment = nextSegment;
        setRulerSegment(nextSegment);
      });

      sessionRef.current = {
        kind: 'ruler',
        pointerId,
        startWorld,
        segment: initialSegment,
        cleanup,
      };
      setRulerSegment(initialSegment);
      return;
    }

    if (tool === 'select') {
      // 1. Check 8 Excalidraw-style resize handles on current selection first
      if (store.selectedDrawingIds.length > 0 && !e.shiftKey) {
        const selectedSet = new Set(store.selectedDrawingIds);
        const selectedObjs = drawings.filter((d) => selectedSet.has(d.id));
        const allUnlocked =
          selectedObjs.length > 0 &&
          selectedObjs.every((d) => isDrawingMovable(d, layersById));
        const selBounds = allUnlocked ? getSelectionBounds(selectedObjs) : null;
        const hitHandle = selBounds
          ? hitTestResizeHandle(selBounds, rawWorld.x, rawWorld.y, viewport.scale)
          : null;

        if (hitHandle && selBounds) {
          e.preventDefault();
          const pointerId = typeof e.pointerId === 'number' ? e.pointerId : 0;
          const originals = new Map<string, DrawingObject>(
            selectedObjs.map((obj) => [obj.id, obj]),
          );

          const cleanup = attachWindowPointerSession(pointerId, (ev) => {
            const active = sessionRef.current;
            if (!active || active.kind !== 'resize-drawings') return;
            const curState = useCampaignStore.getState().campaign;
            const loc = toLocalScreen(el, ev.clientX, ev.clientY);
            const curWorld = screenToWorld(loc.sx, loc.sy, curState.viewport);
            const dx = curWorld.x - active.startWorld.x;
            const dy = curWorld.y - active.startWorld.y;
            const nextBounds = computeResizedBounds(active.origBounds, active.handle, dx, dy);

            const overrides = new Map<string, DrawingObject>();
            const updates: DrawingObject[] = [];
            for (const [id, orig] of active.originals.entries()) {
              const resized = resizeDrawingToBounds(orig, active.origBounds, nextBounds);
              overrides.set(id, resized);
              updates.push(resized);
            }
            active.latestUpdates = updates;
            setDragOverrides(overrides);
          });

          sessionRef.current = {
            kind: 'resize-drawings',
            pointerId,
            startWorld: rawWorld,
            handle: hitHandle,
            origBounds: selBounds,
            originals,
            latestUpdates: [],
            cleanup,
          };
          return;
        }
      }

      // 2. Hit-test individual drawings
      const hit = hitTestDrawing(drawings, layers, rawWorld.x, rawWorld.y, viewport.scale);
      if (!hit) {
        // 3. Empty canvas click/drag -> clear selection (unless Shift) and start marquee box select
        if (!e.shiftKey) {
          setSelectedDrawingIds([]);
        }
        setSelectedEntityId(null);

        e.preventDefault();
        const pointerId = typeof e.pointerId === 'number' ? e.pointerId : 0;
        const initialBounds: DrawingBounds = {
          minX: rawWorld.x,
          minY: rawWorld.y,
          maxX: rawWorld.x,
          maxY: rawWorld.y,
        };
        const initialIds = e.shiftKey ? [...store.selectedDrawingIds] : [];

        const cleanup = attachWindowPointerSession(pointerId, (ev) => {
          const active = sessionRef.current;
          if (!active || active.kind !== 'marquee-select') return;
          const curState = useCampaignStore.getState().campaign;
          const loc = toLocalScreen(el, ev.clientX, ev.clientY);
          const curWorld = screenToWorld(loc.sx, loc.sy, curState.viewport);
          const nextBounds: DrawingBounds = {
            minX: Math.min(active.startWorld.x, curWorld.x),
            minY: Math.min(active.startWorld.y, curWorld.y),
            maxX: Math.max(active.startWorld.x, curWorld.x),
            maxY: Math.max(active.startWorld.y, curWorld.y),
          };
          active.bounds = nextBounds;
          setMarqueeBounds(nextBounds);
        });

        sessionRef.current = {
          kind: 'marquee-select',
          pointerId,
          startWorld: rawWorld,
          bounds: initialBounds,
          additive: e.shiftKey,
          initialIds,
          cleanup,
        };
        setMarqueeBounds(initialBounds);
        return;
      }

      const hitGroup = expandSelectionWithGroups([hit.id], drawings);
      if (e.shiftKey) {
        const prevSet = new Set(store.selectedDrawingIds);
        const allIncluded = hitGroup.every((id) => prevSet.has(id));
        const nextIds = allIncluded
          ? store.selectedDrawingIds.filter((id) => !hitGroup.includes(id))
          : Array.from(new Set([...store.selectedDrawingIds, ...hitGroup]));
        setSelectedDrawingIds(nextIds);
        setSelectedEntityId(null);
        return;
      }

      const activeIds = store.selectedDrawingIds.includes(hit.id)
        ? store.selectedDrawingIds
        : hitGroup;
      if (activeIds !== store.selectedDrawingIds) {
        setSelectedDrawingIds(activeIds);
      }
      setSelectedEntityId(null);

      const selectedSet = new Set(activeIds);
      const originals = new Map<string, DrawingObject>();
      for (const obj of drawings) {
        if (selectedSet.has(obj.id) && isDrawingMovable(obj, layersById)) {
          originals.set(obj.id, obj);
        }
      }
      if (originals.size === 0) return;

      e.preventDefault();
      const pointerId = typeof e.pointerId === 'number' ? e.pointerId : 0;
      const hitBounds = getDrawingBounds(hit);
      const anchor = { x: hitBounds.minX, y: hitBounds.minY };

      const cleanup = attachWindowPointerSession(pointerId, (ev) => {
        const active = sessionRef.current;
        if (!active || active.kind !== 'drag-drawings') return;
        const curState = useCampaignStore.getState().campaign;
        const loc = toLocalScreen(el, ev.clientX, ev.clientY);
        const curWorld = screenToWorld(loc.sx, loc.sy, curState.viewport);
        let dx = curWorld.x - active.startWorld.x;
        let dy = curWorld.y - active.startWorld.y;

        if (curState.grid.snap) {
          const snapped = snapToGrid(
            active.anchor.x + dx,
            active.anchor.y + dy,
            curState.grid,
            'corner',
          );
          dx = snapped.x - active.anchor.x;
          dy = snapped.y - active.anchor.y;
        }

        active.delta = { dx, dy };
        const overrides = new Map<string, DrawingObject>();
        for (const [id, orig] of active.originals.entries()) {
          overrides.set(id, translateDrawing(orig, dx, dy));
        }
        setDragOverrides(overrides);
      });

      sessionRef.current = {
        kind: 'drag-drawings',
        pointerId,
        startWorld: rawWorld,
        anchor,
        originals,
        delta: { dx: 0, dy: 0 },
        cleanup,
      };
      return;
    }

    // Drawing tools: check active layer lock before creating drawings.
    const activeLayer = layersById.get(activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      return;
    }

    const startWorld = maybeSnap(rawWorld.x, rawWorld.y, grid);

    if (tool === 'text') {
      e.preventDefault();
      textCommitLockRef.current = false;
      setTextPrompt({
        worldX: startWorld.x,
        worldY: startWorld.y,
        screenX: sx,
        screenY: sy,
        value: '',
      });
      return;
    }

    e.preventDefault();
    setSelectedDrawingIds([]);
    setSelectedEntityId(null);

    const base = {
      id: createDrawingId(),
      layerId: activeLayerId,
      color: store.drawingColor,
      lineWidth: store.lineWidth,
      locked: false,
    };

    const fillProp = store.fillColor ? { fillColor: store.fillColor } : {};

    let initialDraft: DrawingObject;
    if (tool === 'pen') {
      initialDraft = { ...base, type: 'pen', points: [startWorld] };
    } else if (tool === 'line') {
      initialDraft = {
        ...base,
        type: 'line',
        x1: startWorld.x,
        y1: startWorld.y,
        x2: startWorld.x,
        y2: startWorld.y,
      };
    } else if (tool === 'arrow') {
      initialDraft = {
        ...base,
        type: 'arrow',
        x1: startWorld.x,
        y1: startWorld.y,
        x2: startWorld.x,
        y2: startWorld.y,
      };
    } else if (tool === 'rect') {
      initialDraft = {
        ...base,
        ...fillProp,
        type: 'rect',
        x: startWorld.x,
        y: startWorld.y,
        width: 0,
        height: 0,
      };
    } else if (tool === 'diamond') {
      initialDraft = {
        ...base,
        ...fillProp,
        type: 'diamond',
        x: startWorld.x,
        y: startWorld.y,
        width: 0,
        height: 0,
      };
    } else {
      initialDraft = {
        ...base,
        ...fillProp,
        type: 'circle',
        x: startWorld.x,
        y: startWorld.y,
        radius: 0,
      };
    }

    const pointerId = typeof e.pointerId === 'number' ? e.pointerId : 0;
    const cleanup = attachWindowPointerSession(pointerId, (ev) => {
      const active = sessionRef.current;
      if (!active || active.kind !== 'draw') return;
      const curState = useCampaignStore.getState().campaign;
      const loc = toLocalScreen(el, ev.clientX, ev.clientY);
      const w = screenToWorld(loc.sx, loc.sy, curState.viewport);
      const pt = maybeSnap(w.x, w.y, curState.grid);

      let nextDraft: DrawingObject = active.draft;
      switch (active.draft.type) {
        case 'pen': {
          const prevPts = active.draft.points;
          const last = prevPts[prevPts.length - 1];
          if (last && last.x === pt.x && last.y === pt.y) return;
          nextDraft = { ...active.draft, points: [...prevPts, pt] };
          break;
        }
        case 'line':
        case 'arrow':
          nextDraft = { ...active.draft, x2: pt.x, y2: pt.y };
          break;
        case 'rect':
        case 'diamond':
          nextDraft = {
            ...active.draft,
            x: Math.min(active.startWorld.x, pt.x),
            y: Math.min(active.startWorld.y, pt.y),
            width: Math.abs(pt.x - active.startWorld.x),
            height: Math.abs(pt.y - active.startWorld.y),
          };
          break;
        case 'circle':
          nextDraft = {
            ...active.draft,
            radius: Math.hypot(pt.x - active.startWorld.x, pt.y - active.startWorld.y),
          };
          break;
        case 'text':
          return;
      }

      active.draft = nextDraft;
      setPreviewDrawing(nextDraft);
    });

    sessionRef.current = {
      kind: 'draw',
      pointerId,
      startWorld,
      draft: initialDraft,
      cleanup,
    };
    setPreviewDrawing(initialDraft);
  };

  const commitTextPrompt = () => {
    if (textCommitLockRef.current || !textPrompt) return;
    textCommitLockRef.current = true;
    const trimmed = textPrompt.value.trim();
    const { worldX, worldY } = textPrompt;
    setTextPrompt(null);

    if (!trimmed) return;
    const { activeLayerId, layers } = useCampaignStore.getState().campaign;
    const activeLayer = layers.find((l) => l.id === activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    addDrawing({
      id: createDrawingId(),
      type: 'text',
      layerId: activeLayerId,
      color: drawingColor,
      lineWidth,
      locked: false,
      x: worldX,
      y: worldY,
      text: trimmed,
      fontSize: Math.max(14, lineWidth * 4 + 8),
      fontFamily: textFont,
    });
  };

  const handleTextPromptKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      commitTextPrompt();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      textCommitLockRef.current = true;
      setTextPrompt(null);
    }
  };

  const handleContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressContextMenuRef.current) {
      suppressContextMenuRef.current = false;
      e.preventDefault();
      return;
    }
    if (!isWorldItemTarget(e.target)) {
      e.preventDefault();
    }
  };

  const surfaceStyle: CSSProperties = useMemo(() => {
    const { background } = campaign;
    if (customBgUrl) {
      return {
        backgroundImage: `url("${customBgUrl}")`,
        backgroundRepeat: background.tiling ? 'repeat' : 'no-repeat',
        backgroundSize: background.tiling ? 'auto' : 'cover',
        backgroundPosition: 'center',
      };
    }
    if (background.surface === 'dark-room') {
      return {
        backgroundImage: `linear-gradient(rgba(16, 18, 24, 0.72), rgba(12, 13, 18, 0.82)), url("${tableDefaultImg}")`,
      };
    }
    return {};
  }, [campaign.background, customBgUrl]);

  const cursor = isPanning
    ? 'grabbing'
    : spacePressed || activeTool === 'pan'
      ? 'grab'
      : activeTool === 'text'
        ? 'text'
        : activeTool === 'select'
          ? 'default'
          : 'crosshair';

  const rulerLabel = rulerSegment
    ? measureGridDistance(rulerSegment.a, rulerSegment.b, campaign.grid).label
    : undefined;

  return (
    <div
      ref={viewportRef}
      className="th-canvas-viewport"
      data-testid="canvas-viewport"
      data-ruler-label={rulerLabel}
      style={{ cursor }}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerDown={handlePointerDown}
      onContextMenu={handleContextMenu}
    >
      <div
        className="th-canvas-surface"
        data-surface={campaign.background.surface}
        style={surfaceStyle}
        aria-hidden="true"
      />

      <canvas
        ref={gridCanvasRef}
        className="th-canvas-grid"
        data-testid="grid-canvas"
      />

      <canvas
        ref={drawingCanvasRef}
        className="th-canvas-drawing"
        data-testid="drawing-canvas"
      />

      <div
        ref={worldRef}
        className="th-canvas-world"
        data-testid="canvas-world"
        style={{
          transform: `translate(${campaign.viewport.x}px, ${campaign.viewport.y}px) scale(${campaign.viewport.scale})`,
          transformOrigin: '0 0',
        }}
      >
        {campaign.stickyNotes.map((note) => {
          const layer = layersById.get(note.layerId);
          if (layer && !layer.visible) return null;
          return (
            <StickyNoteItem
              key={note.id}
              note={note}
              scale={campaign.viewport.scale}
              isSelected={selectedEntityId === note.id}
              layerLocked={Boolean(layer?.locked)}
            />
          );
        })}
        {children}
      </div>

      {textPrompt && (
        <input
          type="text"
          className="th-canvas-text-prompt"
          aria-label="Canvas text input"
          placeholder="Type text..."
          autoFocus
          style={{
            left: textPrompt.screenX,
            top: textPrompt.screenY,
            fontFamily: textFont,
          }}
          value={textPrompt.value}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) =>
            setTextPrompt((prev) => (prev ? { ...prev, value: e.target.value } : null))
          }
          onKeyDown={handleTextPromptKeyDown}
          onBlur={commitTextPrompt}
        />
      )}
    </div>
  );
}
