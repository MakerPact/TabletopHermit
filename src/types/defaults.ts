import type { CampaignDocument, Layer } from './campaign';

/**
 * Default semantic layers ordered from bottom (Map) to top (Overlay).
 */
export const DEFAULT_LAYERS: readonly Layer[] = [
  { id: 'layer-map', name: 'Map', kind: 'map', visible: true, locked: false, order: 0 },
  { id: 'layer-drawing', name: 'Drawings', kind: 'drawing', visible: true, locked: false, order: 1 },
  { id: 'layer-token', name: 'Tokens & Cards', kind: 'token', visible: true, locked: false, order: 2 },
  { id: 'layer-overlay', name: 'Overlay', kind: 'overlay', visible: true, locked: false, order: 3 },
];

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `camp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Creates a fresh, strictly JSON-serializable v2 CampaignDocument with semantic defaults.
 */
export function createDefaultCampaign(name = 'Untitled Campaign', id?: string): CampaignDocument {
  const now = Date.now();
  const layers = DEFAULT_LAYERS.map((layer) => ({ ...layer }));

  return {
    id: id ?? generateId(),
    name,
    schemaVersion: 2,
    createdAt: now,
    updatedAt: now,
    viewport: { x: 0, y: 0, scale: 1 },
    bookmarks: {},
    grid: {
      type: 'square',
      visible: true,
      color: '#ffffff',
      size: 50,
      opacity: 0.2,
      snap: false,
      unitsPerCell: 5,
      unitLabel: 'ft',
    },
    background: {
      surface: 'dark-room',
      blobHash: null,
      tiling: false,
    },
    layers,
    activeLayerId: layers[1]!.id,
    drawings: [],
    stickyNotes: [],
    assets: [],
    characterSheets: [],
    activeCharacterSheetId: null,
    sheetMode: 'play',
    decks: [],
    drawnCards: [],
    trackers: [],
    dice: {
      history: [],
      presets: [],
    },
    tables: {
      custom: [],
      favorites: [],
      combiners: [],
    },
    oracle: {
      chaosMode: 'standard',
      chaosFactor: 5,
      physicalDiceMode: false,
      sceneCount: 1,
      threads: [],
      characters: [],
      keyedScenes: [],
      history: [],
    },
    journal: [],
    journalAutoLog: false,
    audioClips: [],
    zCounter: 1,
  };
}
