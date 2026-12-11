import { produce } from 'immer';
import { create, type StoreApi } from 'zustand';
import type {
  BackgroundSettings, CampaignDocument, DrawingObject, GridSettings,
  Layer, LayerId, SceneBookmark, StickyNote, ViewportState,
} from '../types/campaign';
import { createDefaultCampaign } from '../types/defaults';
import { saveCampaign } from '../storage/blobStore';
import { createAssetsActions, type AssetsActions } from './slices/assetsActions';
import { createSoloActions, type SoloActions } from './slices/soloActions';

export const CANVAS_FONT_OPTIONS: readonly { label: string; value: string }[] = [
  { label: 'Clean Sans', value: 'Inter, "Segoe UI", system-ui, sans-serif' },
  { label: 'Fantasy Serif', value: 'Georgia, "Palatino Linotype", "Book Antiqua", serif' },
  { label: 'Classic Book', value: '"Times New Roman", "Liberation Serif", Times, serif' },
  { label: 'Sci-Fi Mono', value: '"JetBrains Mono", "Cascadia Code", Consolas, monospace' },
  { label: 'Handwritten', value: '"Segoe Print", "Comic Sans MS", "Bradley Hand", cursive' },
  { label: 'Bold Map Label', value: 'Impact, "Arial Black", "Liberation Sans", sans-serif' },
];

export type DrawingTool =
  | 'select'
  | 'pan'
  | 'pen'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'diamond'
  | 'circle'
  | 'text'
  | 'ruler';
export type SaveStatus = 'saved' | 'saving' | 'error';
export interface MutateOptions { recordHistory?: boolean }

export interface StoreHelpers<TState = CampaignStore> {
  set: StoreApi<TState>['setState'];
  get: StoreApi<TState>['getState'];
  mutateCampaign: (recipe: (draft: CampaignDocument) => void, opts?: MutateOptions) => void;
}

export interface StickyNoteOptions {
  text?: string;
  title?: string;
  color?: string;
  width?: number;
  height?: number;
  layerId?: LayerId;
}

export interface CampaignStoreState {
  campaign: CampaignDocument;
  activeTool: DrawingTool;
  selectedDrawingIds: string[];
  selectedEntityId: string | null;
  drawingColor: string;
  fillColor: string | null;
  lineWidth: number;
  textFont: string;
  canUndo: boolean;
  canRedo: boolean;
  saveStatus: SaveStatus;
}

export interface CampaignStoreActions {
  setCampaign: (doc: CampaignDocument) => void;
  mutateCampaign: (recipe: (draft: CampaignDocument) => void, opts?: MutateOptions) => void;
  undo: () => void;
  redo: () => void;
  setActiveTool: (tool: DrawingTool) => void;
  setSelectedDrawingIds: (ids: string[]) => void;
  setSelectedEntityId: (id: string | null) => void;
  setDrawingColor: (color: string) => void;
  setFillColor: (color: string | null) => void;
  setLineWidth: (width: number) => void;
  setTextFont: (font: string) => void;
  setViewport: (vp: ViewportState, opts?: MutateOptions) => void;
  setActiveLayer: (id: LayerId) => void;
  addLayer: (name?: string) => void;
  deleteLayer: (id: LayerId) => void;
  toggleLayerVisibility: (id: LayerId) => void;
  toggleLayerLock: (id: LayerId) => void;
  renameLayer: (id: LayerId, name: string) => void;
  moveLayerOrder: (id: LayerId, direction: 'up' | 'down') => void;
  ensureZLevels: (count?: number) => void;
  addDrawing: (obj: DrawingObject) => void;
  replaceDrawings: (updates: DrawingObject[]) => void;
  deleteSelectedDrawings: () => void;
  groupSelectedDrawings: () => void;
  ungroupSelectedDrawings: () => void;
  addStickyNote: (x: number, y: number, opts?: StickyNoteOptions) => string;
  updateStickyNote: (id: string, patch: Partial<Omit<StickyNote, 'id'>>) => void;
  deleteStickyNote: (id: string) => void;
  saveSceneBookmark: (key: string, label?: string) => void;
  loadSceneBookmark: (key: string) => boolean;
  updateGrid: (patch: Partial<GridSettings>) => void;
  setBackground: (patch: Partial<BackgroundSettings>) => void;
  renameCampaign: (name: string) => void;
  nextZIndex: () => number;
}

// Extend CampaignStore with slice types (e.g. & AssetsActions & SoloActions) when wiring slices.
export type CampaignStore = CampaignStoreState & CampaignStoreActions & AssetsActions & SoloActions;

const MAX_HISTORY = 50;
const AUTOSAVE_DEBOUNCE_MS = 500;
const DEFAULT_STICKY_WIDTH = 220;
const DEFAULT_STICKY_HEIGHT = 180;
const DEFAULT_STICKY_COLOR = '#fef08a';

let past: CampaignDocument[] = [];
let future: CampaignDocument[] = [];
let idSeq = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saveGeneration = 0;
let hasPendingSave = false;
let activeSavePromise: Promise<void> | null = null;

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${++idSeq}`;
}

function allocateZIndex(draft: CampaignDocument): number {
  const next = (Number.isFinite(draft.zCounter) ? draft.zCounter : 0) + 1;
  draft.zCounter = next;
  return next;
}

function findLayer(layers: Layer[], id: LayerId): Layer | undefined {
  return layers.find((layer) => layer.id === id);
}

function isDrawingEditable(drawing: DrawingObject, layers: Layer[]): boolean {
  if (drawing.locked) return false;
  const layer = findLayer(layers, drawing.layerId);
  return Boolean(layer && !layer.locked);
}

function hasEntityId(doc: CampaignDocument, entityId: string): boolean {
  return (
    doc.stickyNotes.some((n) => n.id === entityId) ||
    doc.assets.some((a) => a.id === entityId) ||
    doc.characterSheets.some((s) => s.id === entityId) ||
    doc.decks.some((d) => d.id === entityId) ||
    doc.drawnCards.some((c) => c.id === entityId) ||
    doc.trackers.some((t) => t.id === entityId)
  );
}

function pruneSelectionForDoc(
  state: CampaignStoreState,
  prevDoc: CampaignDocument,
  nextDoc: CampaignDocument,
): Pick<CampaignStoreState, 'selectedDrawingIds' | 'selectedEntityId'> {
  const validDrawings = new Set(nextDoc.drawings.map((d) => d.id));
  const selectedDrawingIds = state.selectedDrawingIds.filter((id) => validDrawings.has(id));
  const entityRemoved =
    state.selectedEntityId !== null &&
    hasEntityId(prevDoc, state.selectedEntityId) &&
    !hasEntityId(nextDoc, state.selectedEntityId);
  return {
    selectedDrawingIds,
    selectedEntityId: entityRemoved ? null : state.selectedEntityId,
  };
}

function clearPendingSaveTimer(): void {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
}

async function performSave(): Promise<void> {
  if (activeSavePromise) await activeSavePromise;
  if (!hasPendingSave) return;

  const run = (async () => {
    const gen = saveGeneration;
    const snapshot = structuredClone(useCampaignStore.getState().campaign);
    hasPendingSave = false;
    try {
      await saveCampaign(snapshot);
      if (gen === saveGeneration && !hasPendingSave) useCampaignStore.setState({ saveStatus: 'saved' });
    } catch {
      if (gen === saveGeneration && !hasPendingSave) useCampaignStore.setState({ saveStatus: 'error' });
    }
  })();

  activeSavePromise = run;
  try {
    await run;
  } finally {
    if (activeSavePromise === run) activeSavePromise = null;
  }
}

function scheduleAutoSave(): void {
  clearPendingSaveTimer();
  saveGeneration += 1;
  hasPendingSave = true;
  useCampaignStore.setState({ saveStatus: 'saving' });
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void performSave();
  }, AUTOSAVE_DEBOUNCE_MS);
}

/** Flush any queued or in-flight debounced campaign save immediately (primarily for tests). */
export async function flushAutoSave(): Promise<void> {
  while (hasPendingSave || saveTimer !== null || activeSavePromise !== null) {
    if (saveTimer !== null || hasPendingSave) {
      clearPendingSaveTimer();
      await performSave();
    } else if (activeSavePromise !== null) {
      await activeSavePromise;
    }
  }
}

function restoreFromStack(
  sourceStack: CampaignDocument[],
  targetStack: CampaignDocument[],
  set: StoreApi<CampaignStore>['setState'],
  get: StoreApi<CampaignStore>['getState'],
): void {
  const popped = sourceStack.pop();
  if (!popped) return;
  const state = get();
  targetStack.push(structuredClone(state.campaign));
  if (targetStack.length > MAX_HISTORY) targetStack.shift();

  const nextCampaign = structuredClone(popped);
  // Keep viewport outside undo/redo so panning/zooming does not jump on undo.
  nextCampaign.viewport = { ...state.campaign.viewport };

  set({
    campaign: nextCampaign,
    ...pruneSelectionForDoc(state, state.campaign, nextCampaign),
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  });
  scheduleAutoSave();
}

/** Root Zustand store holding serializable CampaignDocument, tool state, undo/redo, and autosave. */
export const useCampaignStore = create<CampaignStore>()((set, get) => {
  const mutateCampaign: StoreHelpers['mutateCampaign'] = (recipe, opts) => {
    const current = get().campaign;
    const produced = produce(current, recipe);
    if (produced === current) return;

    if (opts?.recordHistory ?? true) {
      past.push(structuredClone(current));
      if (past.length > MAX_HISTORY) past.shift();
      future = [];
    }

    const nextCampaign = produce(produced, (draft) => {
      draft.updatedAt = Date.now();
    });
    set({ campaign: nextCampaign, canUndo: past.length > 0, canRedo: future.length > 0 });
    scheduleAutoSave();
  };

  const toggleLayerFlag = (id: LayerId, flag: 'visible' | 'locked'): void => {
    if (!findLayer(get().campaign.layers, id)) return;
    mutateCampaign((draft) => {
      const layer = findLayer(draft.layers, id);
      if (layer) layer[flag] = !layer[flag];
    });
  };

  // Shared helpers passed to slice creators (e.g. ...createAssetsActions(helpers), ...createSoloActions(helpers)).
  const helpers: StoreHelpers = { set, get, mutateCampaign };
  void helpers;

  return {
    campaign: createDefaultCampaign(),
    activeTool: 'select',
    selectedDrawingIds: [],
    selectedEntityId: null,
    drawingColor: '#ffffff',
    fillColor: null,
    lineWidth: 2,
    textFont: CANVAS_FONT_OPTIONS[0]!.value,
    canUndo: false,
    canRedo: false,
    saveStatus: 'saved',

    setCampaign: (doc) => {
      clearPendingSaveTimer();
      saveGeneration += 1;
      hasPendingSave = false;
      past = [];
      future = [];
      set({
        campaign: structuredClone(doc),
        selectedDrawingIds: [],
        selectedEntityId: null,
        canUndo: false,
        canRedo: false,
        saveStatus: 'saved',
      });
    },

    mutateCampaign,
    undo: () => restoreFromStack(past, future, set, get),
    redo: () => restoreFromStack(future, past, set, get),

    setActiveTool: (tool) => set({ activeTool: tool }),
    setSelectedDrawingIds: (ids) => set({ selectedDrawingIds: [...ids] }),
    setSelectedEntityId: (id) => set({ selectedEntityId: id }),
    setDrawingColor: (color) => set({ drawingColor: color }),
    setFillColor: (color) => set({ fillColor: color }),
    setLineWidth: (width) => {
      if (Number.isFinite(width) && width > 0) set({ lineWidth: width });
    },
    setTextFont: (font) => {
      if (font.trim()) set({ textFont: font });
    },

    setViewport: (vp, opts) => {
      if (!Number.isFinite(vp.x) || !Number.isFinite(vp.y) || !Number.isFinite(vp.scale) || vp.scale <= 0) return;
      const cur = get().campaign.viewport;
      if (cur.x === vp.x && cur.y === vp.y && cur.scale === vp.scale) return;
      mutateCampaign(
        (draft) => { draft.viewport = { x: vp.x, y: vp.y, scale: vp.scale }; },
        { recordHistory: opts?.recordHistory ?? false },
      );
    },

    setActiveLayer: (id) => {
      const { layers, activeLayerId } = get().campaign;
      if (activeLayerId === id || !findLayer(layers, id)) return;
      mutateCampaign((draft) => { draft.activeLayerId = id; }, { recordHistory: false });
    },

    addLayer: (name) => {
      mutateCampaign((draft) => {
        const trimmed = name?.trim();
        const maxOrder = draft.layers.reduce((max, l) => (l.order > max ? l.order : max), -1);
        draft.layers.push({
          id: createId('layer'),
          name: trimmed || `Layer ${draft.layers.length + 1}`,
          kind: 'custom',
          visible: true,
          locked: false,
          order: maxOrder + 1,
        });
      });
    },

    deleteLayer: (id) => {
      const state = get();
      const { layers } = state.campaign;
      if (layers.length <= 1) return;
      const layerIndex = layers.findIndex((l) => l.id === id);
      if (layerIndex === -1) return;

      const prevDoc = state.campaign;
      mutateCampaign((draft) => {
        draft.layers.splice(layerIndex, 1);
        draft.drawings = draft.drawings.filter((d) => d.layerId !== id);
        draft.stickyNotes = draft.stickyNotes.filter((n) => n.layerId !== id);
        draft.assets = draft.assets.filter((a) => a.layerId !== id);
        draft.characterSheets = draft.characterSheets.filter((s) => s.layerId !== id);
        draft.decks = draft.decks.filter((d) => d.layerId !== id);
        draft.drawnCards = draft.drawnCards.filter((c) => c.layerId !== id);
        if (draft.activeCharacterSheetId && !draft.characterSheets.some((s) => s.id === draft.activeCharacterSheetId)) {
          draft.activeCharacterSheetId = null;
        }
        if (draft.activeLayerId === id) {
          draft.activeLayerId = draft.layers[Math.max(0, layerIndex - 1)]!.id;
        }
      });
      set(pruneSelectionForDoc(get(), prevDoc, get().campaign));
    },

    toggleLayerVisibility: (id) => toggleLayerFlag(id, 'visible'),
    toggleLayerLock: (id) => toggleLayerFlag(id, 'locked'),

    renameLayer: (id, name) => {
      const trimmed = name.trim();
      const layer = findLayer(get().campaign.layers, id);
      if (!trimmed || !layer || layer.name === trimmed) return;
      mutateCampaign((draft) => {
        const target = findLayer(draft.layers, id);
        if (target) target.name = trimmed;
      });
    },

    moveLayerOrder: (id, direction) => {
      const sorted = [...get().campaign.layers].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((l) => l.id === id);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return;
      const currentId = sorted[idx]!.id;
      const neighborId = sorted[swapIdx]!.id;
      mutateCampaign((draft) => {
        const a = findLayer(draft.layers, currentId);
        const b = findLayer(draft.layers, neighborId);
        if (!a || !b) return;
        const tmp = a.order;
        a.order = b.order;
        b.order = tmp;
      });
    },

    ensureZLevels: (count = 10) => {
      const targetCount = Math.max(1, Math.min(24, Math.floor(count)));
      if (get().campaign.layers.length >= targetCount) return;
      const presetNames = [
        'Z0 Background',
        'Z1 Map',
        'Z2 Terrain',
        'Z3 Props',
        'Z4 Drawings',
        'Z5 Tokens',
        'Z6 Effects',
        'Z7 Lighting',
        'Z8 Notes',
        'Z9 Fog / GM',
      ];
      mutateCampaign((draft) => {
        // Normalize existing layer orders cleanly first
        const ordered = [...draft.layers].sort((a, b) => a.order - b.order);
        ordered.forEach((l, i) => {
          l.order = i;
        });
        while (draft.layers.length < targetCount) {
          const nextOrder = draft.layers.length;
          draft.layers.push({
            id: createId('layer'),
            name: presetNames[nextOrder] ?? `Z${nextOrder} Layer`,
            kind: 'custom',
            visible: true,
            locked: false,
            order: nextOrder,
          });
        }
      });
    },

    addDrawing: (obj) => {
      const layer = findLayer(get().campaign.layers, obj.layerId);
      if (!layer || layer.locked) return;
      mutateCampaign((draft) => { draft.drawings.push(structuredClone(obj)); });
    },

    replaceDrawings: (updates) => {
      if (updates.length === 0) return;
      const byId = new Map(updates.map((u) => [u.id, structuredClone(u)]));
      mutateCampaign((draft) => {
        draft.drawings = draft.drawings.map((d) => {
          const replacement = byId.get(d.id);
          if (!replacement || !isDrawingEditable(d, draft.layers)) return d;
          return replacement;
        });
      });
    },

    deleteSelectedDrawings: () => {
      const { selectedDrawingIds, campaign } = get();
      if (selectedDrawingIds.length === 0) return;
      const selectedSet = new Set(selectedDrawingIds);
      const deletableIds = new Set(
        campaign.drawings
          .filter((d) => selectedSet.has(d.id) && isDrawingEditable(d, campaign.layers))
          .map((d) => d.id),
      );
      if (deletableIds.size === 0) return;

      mutateCampaign((draft) => {
        draft.drawings = draft.drawings.filter((d) => !deletableIds.has(d.id));
      });
      set({ selectedDrawingIds: selectedDrawingIds.filter((id) => !deletableIds.has(id)) });
    },

    groupSelectedDrawings: () => {
      const { selectedDrawingIds, campaign } = get();
      if (selectedDrawingIds.length < 2) return;
      const selectedSet = new Set(selectedDrawingIds);
      const selected = campaign.drawings.filter((d) => selectedSet.has(d.id));
      if (selected.length < 2 || selected.some((d) => !isDrawingEditable(d, campaign.layers))) return;

      const groupId = createId('grp');
      mutateCampaign((draft) => {
        for (const d of draft.drawings) {
          if (selectedSet.has(d.id)) d.groupId = groupId;
        }
      });
    },

    ungroupSelectedDrawings: () => {
      const { selectedDrawingIds, campaign } = get();
      if (selectedDrawingIds.length === 0) return;
      const selectedSet = new Set(selectedDrawingIds);
      const groupIds = new Set(
        campaign.drawings.filter((d) => selectedSet.has(d.id) && d.groupId).map((d) => d.groupId!),
      );
      if (groupIds.size === 0) return;

      const targets = campaign.drawings.filter((d) => d.groupId && groupIds.has(d.groupId));
      if (targets.some((d) => !isDrawingEditable(d, campaign.layers))) return;

      mutateCampaign((draft) => {
        for (const d of draft.drawings) {
          if (d.groupId && groupIds.has(d.groupId)) delete d.groupId;
        }
      });
    },

    addStickyNote: (x, y, opts) => {
      const id = createId('note');
      mutateCampaign((draft) => {
        const nextZ = allocateZIndex(draft);
        const targetLayerId =
          (opts?.layerId && findLayer(draft.layers, opts.layerId)?.id) ??
          findLayer(draft.layers, draft.activeLayerId)?.id ??
          draft.layers[0]?.id ??
          draft.activeLayerId;
        const note: StickyNote = {
          id,
          layerId: targetLayerId,
          x: Number.isFinite(x) ? x : 0,
          y: Number.isFinite(y) ? y : 0,
          width: opts?.width ?? DEFAULT_STICKY_WIDTH,
          height: opts?.height ?? DEFAULT_STICKY_HEIGHT,
          text: opts?.text ?? '',
          color: opts?.color ?? DEFAULT_STICKY_COLOR,
          zIndex: nextZ,
          locked: false,
        };
        if (opts?.title !== undefined) note.title = opts.title;
        draft.stickyNotes.push(note);
      });
      return id;
    },

    updateStickyNote: (id, patch) => {
      if (!get().campaign.stickyNotes.some((n) => n.id === id)) return;
      mutateCampaign((draft) => {
        const note = draft.stickyNotes.find((n) => n.id === id);
        if (!note) return;
        const record = note as unknown as Record<string, unknown>;
        for (const [key, value] of Object.entries(patch)) {
          if (key === 'id') continue;
          if (value === undefined) delete record[key];
          else record[key] = value;
        }
      });
    },

    deleteStickyNote: (id) => {
      if (!get().campaign.stickyNotes.some((n) => n.id === id)) return;
      mutateCampaign((draft) => {
        draft.stickyNotes = draft.stickyNotes.filter((n) => n.id !== id);
      });
      if (get().selectedEntityId === id) set({ selectedEntityId: null });
    },

    saveSceneBookmark: (key, label) => {
      if (!key) return;
      mutateCampaign((draft) => {
        const bookmark: SceneBookmark = { ...draft.viewport };
        if (label !== undefined) bookmark.label = label;
        draft.bookmarks[key] = bookmark;
      });
    },

    loadSceneBookmark: (key) => {
      const bookmark = get().campaign.bookmarks[key];
      if (!bookmark) return false;
      get().setViewport({ x: bookmark.x, y: bookmark.y, scale: bookmark.scale }, { recordHistory: false });
      return true;
    },

    updateGrid: (patch) => {
      mutateCampaign((draft) => { Object.assign(draft.grid, patch); });
    },

    setBackground: (patch) => {
      mutateCampaign((draft) => { Object.assign(draft.background, patch); });
    },

    renameCampaign: (name) => {
      const trimmed = name.trim();
      if (!trimmed || trimmed === get().campaign.name) return;
      mutateCampaign((draft) => { draft.name = trimmed; });
    },

    nextZIndex: () => {
      let next = 1;
      mutateCampaign((draft) => { next = allocateZIndex(draft); }, { recordHistory: false });
      return next;
    },

    ...createAssetsActions(helpers),
    ...createSoloActions(helpers),
  };
});
