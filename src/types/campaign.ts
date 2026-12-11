/**
 * Canonical serializable CampaignDocument schema and forward-declared subsystem types
 * for Tabletop Hermit v2. No DOM nodes, File handles, Blob URLs, MediaStreams,
 * or PDFDocumentProxy instances may ever be stored here.
 */

export type CampaignId = string;
export type BlobHash = string;
export type EntityId = string;
export type LayerId = string;

export interface ViewportState {
  x: number;
  y: number;
  scale: number;
}

export interface SceneBookmark {
  x: number;
  y: number;
  scale: number;
  label?: string;
}

export interface GridSettings {
  type: 'square' | 'hex';
  visible: boolean;
  color: string;
  size: number;
  opacity: number;
  snap: boolean;
  unitsPerCell: number;
  unitLabel: string;
}

export type TableSurface = 'dark-room' | 'wood' | 'felt' | 'plain';

export interface BackgroundSettings {
  surface: TableSurface;
  blobHash: BlobHash | null;
  tiling: boolean;
}

export type LayerKind = 'map' | 'drawing' | 'token' | 'overlay' | 'custom';

export interface Layer {
  id: LayerId;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  order: number;
}

export interface DrawingBase {
  id: EntityId;
  layerId: LayerId;
  color: string;
  lineWidth: number;
  locked: boolean;
  groupId?: string;
  opacity?: number;
}

export interface PenDrawing extends DrawingBase {
  type: 'pen';
  points: Array<{ x: number; y: number }>;
}

export interface LineDrawing extends DrawingBase {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ArrowDrawing extends DrawingBase {
  type: 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RectDrawing extends DrawingBase {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor?: string;
}

export interface DiamondDrawing extends DrawingBase {
  type: 'diamond';
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor?: string;
}

export interface CircleDrawing extends DrawingBase {
  type: 'circle';
  x: number;
  y: number;
  radius: number;
  fillColor?: string;
}

export interface TextDrawing extends DrawingBase {
  type: 'text';
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontFamily?: string;
}

export type DrawingObject =
  | PenDrawing
  | LineDrawing
  | ArrowDrawing
  | RectDrawing
  | DiamondDrawing
  | CircleDrawing
  | TextDrawing;

export interface StickyNote {
  id: EntityId;
  layerId: LayerId;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: string;
  zIndex: number;
  locked: boolean;
  title?: string;
}

export interface PdfBookmark {
  page: number;
  label: string;
}

export interface TableAssetBase {
  id: EntityId;
  title: string;
  blobHash: BlobHash;
  layerId: LayerId;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  locked: boolean;
  rotation?: number;
}

export interface ImageTableAsset extends TableAssetBase {
  kind: 'image';
  role: 'map' | 'token';
  tokenFrame?: 'none' | 'circle' | 'square';
  ringColor?: string;
  badgeText?: string;
}

export interface PdfTableAsset extends TableAssetBase {
  kind: 'pdf';
  pageCount: number;
  currentPage: number;
  bookmarks: PdfBookmark[];
  renderScale?: number;
  lockAsMap: boolean;
  previousLayerId?: LayerId;
}

export type TableAsset = ImageTableAsset | PdfTableAsset;

export type SheetFieldType = 'text' | 'number' | 'checkbox';

export interface SheetField {
  id: EntityId;
  type: SheetFieldType;
  label?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  value: string | number | boolean;
  fontSize: number;
}

export interface CharacterSheet {
  id: EntityId;
  name: string;
  blobHash: BlobHash;
  sourceType: 'image' | 'pdf';
  pdfPage: number;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  layerId: LayerId;
  fields: SheetField[];
}

export interface SheetStatItem {
  id: string;
  key: string;
  label: string;
  value: number;
  modifier?: number;
  rollFormula?: string;
}

export interface SheetTrackerItem {
  id: string;
  label: string;
  current: number;
  max: number;
  color?: string;
}

export interface SheetPipItem {
  id: string;
  label: string;
  checked: number;
  max: number;
}

export interface SheetSkillItem {
  id: string;
  label: string;
  bonus: string;
  formula: string;
}

export interface SheetInventoryItem {
  id: string;
  name: string;
  qty: number;
  weight: number;
  notes?: string;
}

export type SheetBlock =
  | { id: string; type: 'stats'; title: string; items: SheetStatItem[] }
  | { id: string; type: 'trackers'; title: string; items: SheetTrackerItem[] }
  | { id: string; type: 'pips'; title: string; items: SheetPipItem[] }
  | { id: string; type: 'skills'; title: string; items: SheetSkillItem[] }
  | { id: string; type: 'inventory'; title: string; items: SheetInventoryItem[] }
  | { id: string; type: 'notes'; title: string; content: string };

export interface ModularCharacterSheet {
  id: EntityId;
  name: string;
  system: string;
  subtitle?: string;
  blocks: SheetBlock[];
  updatedAt: number;
}

export interface CardDefinition {
  id: EntityId;
  name: string;
  faceBlobHash: BlobHash;
}

export interface CardDeck {
  id: EntityId;
  name: string;
  backBlobHash: BlobHash | null;
  cards: CardDefinition[];
  drawPile: EntityId[];
  discardPile: EntityId[];
  layerId: LayerId;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface DrawnCard {
  id: EntityId;
  deckId: EntityId;
  cardId: EntityId;
  name: string;
  faceBlobHash: BlobHash;
  backBlobHash: BlobHash | null;
  layerId: LayerId;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  faceUp: boolean;
  rotation: number;
  locked: boolean;
}

export interface ClockTracker {
  id: EntityId;
  name: string;
  kind: 'clock' | 'counter';
  segments: number;
  filled: number;
  max?: number;
  color: string;
  pinnedToCanvas: boolean;
  x: number;
  y: number;
  zIndex: number;
}

export interface DiceTermResult {
  expression: string;
  count: number;
  sides: number | 'F';
  rolls: number[];
  keptRolls: number[];
  droppedRolls: number[];
  modifier: number;
  total: number;
}

export interface DiceRollEntry {
  id: EntityId;
  timestamp: number;
  notation: string;
  label?: string;
  total: number;
  breakdown: DiceTermResult[];
}

export interface DicePreset {
  id: EntityId;
  name: string;
  notation: string;
}

export interface RollableTableEntry {
  min: number;
  max: number;
  value: string;
}

export interface RollableTable {
  id: string;
  name: string;
  category: string;
  entries: RollableTableEntry[];
  isCustom?: boolean;
}

export interface CombinerTemplate {
  id: string;
  name: string;
  category: string;
  tableIds: string[];
  separator: string;
  isCustom?: boolean;
}

export type ChaosMode = 'standard' | 'mid' | 'low' | 'none';

export type FateOdds =
  | 'impossible'
  | 'nearly-impossible'
  | 'very-unlikely'
  | 'unlikely'
  | '50-50'
  | 'likely'
  | 'very-likely'
  | 'nearly-certain'
  | 'certain';

export type FateOutcome = 'exceptional-yes' | 'yes' | 'no' | 'exceptional-no';

export interface FateCheckResult {
  question: string;
  odds: FateOdds;
  chaosFactor: number;
  roll: number;
  outcome: FateOutcome;
  randomEvent: boolean;
  thresholds: {
    exceptionalYes: number;
    yes: number;
    exceptionalNo: number;
  };
}

export interface WeightedListItem {
  id: EntityId;
  text: string;
  active: boolean;
  weight: number;
  notes?: string;
}

export interface ThreadItem extends WeightedListItem {
  progress: number;
  trackMax?: number;
  flashpoints?: number[];
}

export interface KeyedScene {
  id: EntityId;
  trigger: string;
  event: string;
  triggered: boolean;
}

export type OracleHistoryKind =
  | 'fate'
  | 'event-focus'
  | 'scene-check'
  | 'scene-adjustment'
  | 'thread-discovery'
  | 'weighted-roll'
  | 'meaning';

export interface OracleHistoryEntry {
  id: EntityId;
  timestamp: number;
  kind: OracleHistoryKind;
  summary: string;
  details?: string;
  roll?: number;
  randomEvent?: boolean;
}

export interface OracleState {
  chaosMode: ChaosMode;
  chaosFactor: number;
  physicalDiceMode: boolean;
  sceneCount: number;
  threads: ThreadItem[];
  characters: WeightedListItem[];
  keyedScenes: KeyedScene[];
  history: OracleHistoryEntry[];
}

export interface AudioClip {
  id: EntityId;
  title: string;
  blobHash: BlobHash;
  mimeType: string;
  durationMs: number;
  createdAt: number;
}

export interface JournalEntry {
  id: EntityId;
  timestamp: number;
  sceneNumber: number;
  title: string;
  body: string;
  tags: string[];
  audioClipIds: EntityId[];
}

export interface CampaignDocument {
  id: CampaignId;
  name: string;
  schemaVersion: 2;
  createdAt: number;
  updatedAt: number;
  viewport: ViewportState;
  bookmarks: Record<string, SceneBookmark>;
  grid: GridSettings;
  background: BackgroundSettings;
  layers: Layer[];
  activeLayerId: LayerId;
  drawings: DrawingObject[];
  stickyNotes: StickyNote[];
  assets: TableAsset[];
  characterSheets: CharacterSheet[];
  modularSheets?: ModularCharacterSheet[];
  activeCharacterSheetId: string | null;
  sheetMode: 'edit' | 'play';
  decks: CardDeck[];
  drawnCards: DrawnCard[];
  trackers: ClockTracker[];
  dice: {
    history: DiceRollEntry[];
    presets: DicePreset[];
  };
  tables: {
    custom: RollableTable[];
    favorites: string[];
    combiners: CombinerTemplate[];
  };
  oracle: OracleState;
  journal: JournalEntry[];
  journalAutoLog: boolean;
  audioClips: AudioClip[];
  zCounter: number;
}
