import { current } from 'immer';
import {
  createDeckState,
  discardDrawnCard as discardCardPure,
  drawFromDeck as drawFromDeckPure,
  recallAllToDeck as recallAllPure,
  returnCardToDeck as returnCardPure,
  shufflePile,
} from '../../engine/decks';
import { clampPage } from '../../engine/pdfRuntime';
import type {
  BlobHash,
  CampaignDocument,
  CardDeck,
  CardDefinition,
  CharacterSheet,
  DrawnCard,
  ImageTableAsset,
  LayerId,
  ModularCharacterSheet,
  PdfTableAsset,
  SheetBlock,
  SheetField,
  TableAsset,
} from '../../types/campaign';
import type { StoreHelpers } from '../useCampaignStore';

export interface AddImageAssetOptions {
  title: string;
  blobHash: BlobHash;
  role: 'map' | 'token';
  x: number;
  y: number;
  width: number;
  height: number;
  layerId?: LayerId;
  tokenFrame?: 'none' | 'circle' | 'square';
  ringColor?: string;
  badgeText?: string;
}

export interface AddPdfAssetOptions {
  title: string;
  blobHash: BlobHash;
  pageCount: number;
  x: number;
  y: number;
  currentPage?: number;
  width?: number;
  height?: number;
  layerId?: LayerId;
}

export interface AddCharacterSheetOptions {
  name: string;
  blobHash: BlobHash;
  sourceType: 'image' | 'pdf';
  pdfPage?: number;
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  layerId?: LayerId;
}

export interface CreateDeckOptions {
  name: string;
  backBlobHash: BlobHash | null;
  cards: CardDefinition[];
  x?: number;
  y?: number;
  layerId?: LayerId;
}

export interface AssetsActions {
  addImageAsset: (opts: AddImageAssetOptions) => string;
  addPdfAsset: (opts: AddPdfAssetOptions) => string;
  setPdfPage: (assetId: string, page: number) => void;
  addPdfBookmark: (assetId: string, page: number, label: string) => void;
  removePdfBookmark: (assetId: string, page: number) => void;
  popOutPdfPage: (assetId: string, page?: number) => string | null;
  togglePdfLockAsMap: (assetId: string) => void;
  updateAsset: (id: string, patch: Partial<TableAsset>) => void;
  deleteAsset: (id: string) => void;
  addCharacterSheet: (opts: AddCharacterSheetOptions) => string;
  updateCharacterSheet: (id: string, patch: Partial<Omit<CharacterSheet, 'id' | 'fields'>>) => void;
  deleteCharacterSheet: (id: string) => void;
  setActiveCharacterSheet: (id: string | null) => void;
  setCharacterSheetMode: (mode: 'edit' | 'play') => void;
  addSheetField: (sheetId: string, type: SheetField['type']) => string;
  updateSheetField: (sheetId: string, fieldId: string, patch: Partial<Omit<SheetField, 'id'>>) => void;
  deleteSheetField: (sheetId: string, fieldId: string) => void;
  createDeck: (opts: CreateDeckOptions) => string;
  renameDeck: (deckId: string, name: string) => void;
  updateDeck: (deckId: string, patch: Partial<Pick<CardDeck, 'x' | 'y' | 'width' | 'height' | 'zIndex'>>) => void;
  shuffleDeck: (deckId: string, opts?: { includeDiscard?: boolean; rng?: () => number }) => void;
  drawCardsFromDeck: (deckId: string, count?: number, opts?: { faceUp?: boolean }) => DrawnCard[];
  flipDrawnCard: (drawnCardId: string) => void;
  rotateDrawnCard: (drawnCardId: string, deltaDegrees?: number) => void;
  updateDrawnCard: (drawnCardId: string, patch: Partial<Omit<DrawnCard, 'id' | 'deckId' | 'cardId'>>) => void;
  discardDrawnCard: (drawnCardId: string) => void;
  returnDrawnCard: (drawnCardId: string, position?: 'top' | 'bottom' | 'shuffle') => void;
  recallDeck: (deckId: string) => void;
  deleteDeck: (deckId: string) => void;
  addModularSheet: (sheet: ModularCharacterSheet) => string;
  updateModularSheet: (id: string, patch: Partial<Omit<ModularCharacterSheet, 'id'>>) => void;
  deleteModularSheet: (id: string) => void;
  addModularBlock: (sheetId: string, block: SheetBlock) => void;
  updateModularBlock: (sheetId: string, blockId: string, updater: (block: SheetBlock) => SheetBlock) => void;
  moveModularBlock: (sheetId: string, blockId: string, direction: 'up' | 'down') => void;
  deleteModularBlock: (sheetId: string, blockId: string) => void;
}

let assetIdSeq = 0;

function createAssetId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${++assetIdSeq}`;
}

function nextZ(draft: CampaignDocument): number {
  const next = (Number.isFinite(draft.zCounter) ? draft.zCounter : 0) + 1;
  draft.zCounter = next;
  return next;
}

function resolveLayerIdByKind(
  draft: CampaignDocument,
  kind: 'map' | 'token' | 'drawing' | 'overlay',
  fallbackId?: LayerId,
): LayerId {
  if (fallbackId && draft.layers.some((l) => l.id === fallbackId)) {
    return fallbackId;
  }
  const byKind = draft.layers.find((l) => l.kind === kind);
  if (byKind) return byKind.id;
  return draft.activeLayerId || draft.layers[0]!.id;
}

export function createAssetsActions<TState>(helpers: StoreHelpers<TState>): AssetsActions {
  const { mutateCampaign } = helpers;

  return {
    addImageAsset: (opts) => {
      const id = createAssetId(opts.role === 'token' ? 'tok' : 'map');
      mutateCampaign((draft) => {
        const layerId = resolveLayerIdByKind(
          draft,
          opts.role === 'map' ? 'map' : 'token',
          opts.layerId,
        );
        const asset: ImageTableAsset = {
          id,
          kind: 'image',
          role: opts.role,
          title: opts.title,
          blobHash: opts.blobHash,
          layerId,
          x: opts.x,
          y: opts.y,
          width: Math.max(16, opts.width),
          height: Math.max(16, opts.height),
          zIndex: nextZ(draft),
          locked: false,
          rotation: 0,
          tokenFrame: opts.tokenFrame ?? (opts.role === 'token' ? 'circle' : 'none'),
          ...(opts.ringColor !== undefined ? { ringColor: opts.ringColor } : {}),
          ...(opts.badgeText !== undefined ? { badgeText: opts.badgeText } : {}),
        };
        draft.assets.push(asset);
      });
      return id;
    },

    updateAsset: (id, patch) => {
      mutateCampaign((draft) => {
        const target = draft.assets.find((a) => a.id === id);
        if (!target) return;
        const { id: _ignoreId, kind: _ignoreKind, ...rest } = patch as Partial<TableAsset> & {
          id?: string;
          kind?: string;
        };
        void _ignoreId;
        void _ignoreKind;
        Object.assign(target, rest);
      });
    },

    deleteAsset: (id) => {
      mutateCampaign((draft) => {
        draft.assets = draft.assets.filter((a) => a.id !== id);
      });
    },

    addPdfAsset: (opts) => {
      const id = createAssetId('pdf');
      const safePageCount = Math.max(1, Math.floor(Number.isFinite(opts.pageCount) ? opts.pageCount : 1));
      mutateCampaign((draft) => {
        const layerId = resolveLayerIdByKind(draft, 'overlay', opts.layerId);
        const asset: PdfTableAsset = {
          id,
          kind: 'pdf',
          title: opts.title,
          blobHash: opts.blobHash,
          layerId,
          x: opts.x,
          y: opts.y,
          width: Math.max(200, opts.width ?? 420),
          height: Math.max(240, opts.height ?? 560),
          zIndex: nextZ(draft),
          locked: false,
          pageCount: safePageCount,
          currentPage: clampPage(opts.currentPage ?? 1, safePageCount),
          bookmarks: [],
          renderScale: 1.5,
          lockAsMap: false,
        };
        draft.assets.push(asset);
      });
      return id;
    },

    setPdfPage: (assetId, page) => {
      mutateCampaign((draft) => {
        const target = draft.assets.find((a) => a.id === assetId);
        if (!target || target.kind !== 'pdf') return;
        target.currentPage = clampPage(page, target.pageCount);
      });
    },

    addPdfBookmark: (assetId, page, label) => {
      const trimmed = label.trim();
      mutateCampaign((draft) => {
        const target = draft.assets.find((a) => a.id === assetId);
        if (!target || target.kind !== 'pdf') return;
        const safePage = clampPage(page, target.pageCount);
        const existing = target.bookmarks.find((b) => b.page === safePage);
        const finalLabel = trimmed || `Page ${safePage}`;
        if (existing) {
          existing.label = finalLabel;
        } else {
          target.bookmarks.push({ page: safePage, label: finalLabel });
          target.bookmarks.sort((a, b) => a.page - b.page);
        }
      });
    },

    removePdfBookmark: (assetId, page) => {
      mutateCampaign((draft) => {
        const target = draft.assets.find((a) => a.id === assetId);
        if (!target || target.kind !== 'pdf') return;
        target.bookmarks = target.bookmarks.filter((b) => b.page !== page);
      });
    },

    popOutPdfPage: (assetId, page) => {
      let createdId: string | null = null;
      mutateCampaign((draft) => {
        const source = draft.assets.find((a) => a.id === assetId);
        if (!source || source.kind !== 'pdf') return;
        const id = createAssetId('pdf');
        const targetPage = clampPage(page ?? source.currentPage, source.pageCount);
        const copy: PdfTableAsset = {
          id,
          kind: 'pdf',
          title: `${source.title} (p.${targetPage})`,
          blobHash: source.blobHash,
          layerId: source.lockAsMap
            ? resolveLayerIdByKind(draft, 'overlay', source.previousLayerId)
            : source.layerId,
          x: source.x + 40,
          y: source.y + 40,
          width: source.width,
          height: source.height,
          zIndex: nextZ(draft),
          locked: false,
          pageCount: source.pageCount,
          currentPage: targetPage,
          bookmarks: source.bookmarks.map((b) => ({ ...b })),
          renderScale: source.renderScale ?? 1.5,
          lockAsMap: false,
        };
        draft.assets.push(copy);
        createdId = id;
      });
      return createdId;
    },

    togglePdfLockAsMap: (assetId) => {
      mutateCampaign((draft) => {
        const target = draft.assets.find((a) => a.id === assetId);
        if (!target || target.kind !== 'pdf') return;
        if (!target.lockAsMap) {
          target.previousLayerId = target.layerId;
          target.layerId = resolveLayerIdByKind(draft, 'map');
          target.lockAsMap = true;
          target.locked = true;
        } else {
          const prevExists =
            target.previousLayerId &&
            draft.layers.some((l) => l.id === target.previousLayerId);
          target.layerId = prevExists
            ? target.previousLayerId!
            : resolveLayerIdByKind(draft, 'overlay');
          delete target.previousLayerId;
          target.lockAsMap = false;
          target.locked = false;
        }
      });
    },

    addCharacterSheet: (opts) => {
      const id = createAssetId('sheet');
      mutateCampaign((draft) => {
        const layerId = resolveLayerIdByKind(draft, 'overlay', opts.layerId);
        const sheet: CharacterSheet = {
          id,
          name: opts.name,
          blobHash: opts.blobHash,
          sourceType: opts.sourceType,
          pdfPage: Math.max(1, Math.floor(opts.pdfPage ?? 1)),
          x: opts.x ?? 120,
          y: opts.y ?? 80,
          width: Math.max(240, opts.width ?? 680),
          height: Math.max(300, opts.height ?? 900),
          zIndex: nextZ(draft),
          layerId,
          fields: [],
        };
        draft.characterSheets.push(sheet);
        draft.activeCharacterSheetId = id;
      });
      return id;
    },

    updateCharacterSheet: (id, patch) => {
      mutateCampaign((draft) => {
        const target = draft.characterSheets.find((s) => s.id === id);
        if (!target) return;
        Object.assign(target, patch);
      });
    },

    deleteCharacterSheet: (id) => {
      mutateCampaign((draft) => {
        const idx = draft.characterSheets.findIndex((s) => s.id === id);
        if (idx === -1) return;
        draft.characterSheets.splice(idx, 1);
        if (draft.activeCharacterSheetId === id) {
          draft.activeCharacterSheetId = draft.characterSheets[0]?.id ?? null;
        }
      });
    },

    setActiveCharacterSheet: (id) => {
      mutateCampaign(
        (draft) => {
          if (id === null || draft.characterSheets.some((s) => s.id === id)) {
            draft.activeCharacterSheetId = id;
          }
        },
        { recordHistory: false },
      );
    },

    setCharacterSheetMode: (mode) => {
      mutateCampaign(
        (draft) => {
          draft.sheetMode = mode;
        },
        { recordHistory: false },
      );
    },

    addSheetField: (sheetId, type) => {
      const id = createAssetId('field');
      mutateCampaign((draft) => {
        const sheet = draft.characterSheets.find((s) => s.id === sheetId);
        if (!sheet) return;
        const offset = (sheet.fields.length % 10) * 18;
        const field: SheetField = {
          id,
          type,
          x: 32 + offset,
          y: 32 + offset,
          width: type === 'text' ? 160 : type === 'number' ? 76 : 28,
          height: type === 'checkbox' ? 28 : 30,
          value: type === 'text' ? '' : type === 'number' ? 0 : false,
          fontSize: 15,
        };
        sheet.fields.push(field);
      });
      return id;
    },

    updateSheetField: (sheetId, fieldId, patch) => {
      mutateCampaign((draft) => {
        const sheet = draft.characterSheets.find((s) => s.id === sheetId);
        const field = sheet?.fields.find((f) => f.id === fieldId);
        if (!field) return;
        Object.assign(field, patch);
      });
    },

    deleteSheetField: (sheetId, fieldId) => {
      mutateCampaign((draft) => {
        const sheet = draft.characterSheets.find((s) => s.id === sheetId);
        if (!sheet) return;
        sheet.fields = sheet.fields.filter((f) => f.id !== fieldId);
      });
    },

    createDeck: (opts) => {
      const id = createAssetId('deck');
      mutateCampaign((draft) => {
        const layerId = resolveLayerIdByKind(draft, 'token', opts.layerId);
        const offset = (draft.decks.length % 6) * 28;
        const deck = createDeckState({
          id,
          name: opts.name.trim() || `Deck ${draft.decks.length + 1}`,
          backBlobHash: opts.backBlobHash,
          cards: opts.cards,
          layerId,
          x: opts.x ?? 120 + offset,
          y: opts.y ?? 120 + offset,
          zIndex: nextZ(draft),
        });
        draft.decks.push(deck);
      });
      return id;
    },

    renameDeck: (deckId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      mutateCampaign((draft) => {
        const deck = draft.decks.find((d) => d.id === deckId);
        if (deck) deck.name = trimmed;
      });
    },

    updateDeck: (deckId, patch) => {
      mutateCampaign((draft) => {
        const deck = draft.decks.find((d) => d.id === deckId);
        if (deck) Object.assign(deck, patch);
      });
    },

    shuffleDeck: (deckId, opts) => {
      mutateCampaign((draft) => {
        const deck = draft.decks.find((d) => d.id === deckId);
        if (!deck) return;
        const combined = opts?.includeDiscard
          ? [...deck.drawPile, ...deck.discardPile]
          : deck.drawPile;
        deck.drawPile = shufflePile(combined, opts?.rng);
        if (opts?.includeDiscard) {
          deck.discardPile = [];
        }
      });
    },

    drawCardsFromDeck: (deckId, count = 1, opts) => {
      let drawn: DrawnCard[] = [];
      mutateCampaign((draft) => {
        const idx = draft.decks.findIndex((d) => d.id === deckId);
        if (idx === -1) return;
        const deck = draft.decks[idx]!;
        const startZ = nextZ(draft);
        const result = drawFromDeckPure(deck, count, startZ, opts);
        if (result.drawn.length === 0) return;
        draft.zCounter = Math.max(draft.zCounter, startZ + result.drawn.length);
        draft.decks[idx] = result.deck;
        draft.drawnCards.push(...result.drawn);
        drawn = result.drawn;
      });
      return drawn;
    },

    flipDrawnCard: (drawnCardId) => {
      mutateCampaign((draft) => {
        const card = draft.drawnCards.find((c) => c.id === drawnCardId);
        if (card) card.faceUp = !card.faceUp;
      });
    },

    rotateDrawnCard: (drawnCardId, deltaDegrees = 90) => {
      mutateCampaign((draft) => {
        const card = draft.drawnCards.find((c) => c.id === drawnCardId);
        if (card) card.rotation = ((card.rotation + deltaDegrees) % 360 + 360) % 360;
      });
    },

    updateDrawnCard: (drawnCardId, patch) => {
      mutateCampaign((draft) => {
        const card = draft.drawnCards.find((c) => c.id === drawnCardId);
        if (card) Object.assign(card, patch);
      });
    },

    discardDrawnCard: (drawnCardId) => {
      mutateCampaign((draft) => {
        const card = draft.drawnCards.find((c) => c.id === drawnCardId);
        if (!card) return;
        const deckIdx = draft.decks.findIndex((d) => d.id === card.deckId);
        if (deckIdx !== -1) {
          draft.decks[deckIdx] = discardCardPure(draft.decks[deckIdx]!, card);
        }
        draft.drawnCards = draft.drawnCards.filter((c) => c.id !== drawnCardId);
      });
    },

    returnDrawnCard: (drawnCardId, position = 'top') => {
      mutateCampaign((draft) => {
        const card = draft.drawnCards.find((c) => c.id === drawnCardId);
        if (!card) return;
        const deckIdx = draft.decks.findIndex((d) => d.id === card.deckId);
        if (deckIdx !== -1) {
          draft.decks[deckIdx] = returnCardPure(draft.decks[deckIdx]!, card, position);
        }
        draft.drawnCards = draft.drawnCards.filter((c) => c.id !== drawnCardId);
      });
    },

    recallDeck: (deckId) => {
      mutateCampaign((draft) => {
        const deckIdx = draft.decks.findIndex((d) => d.id === deckId);
        if (deckIdx === -1) return;
        const result = recallAllPure(draft.decks[deckIdx]!, draft.drawnCards);
        draft.decks[deckIdx] = result.deck;
        draft.drawnCards = result.remainingDrawnCards;
      });
    },

    deleteDeck: (deckId) => {
      mutateCampaign((draft) => {
        draft.decks = draft.decks.filter((d) => d.id !== deckId);
        draft.drawnCards = draft.drawnCards.filter((c) => c.deckId !== deckId);
      });
    },

    addModularSheet: (sheet) => {
      const cloned = structuredClone(sheet);
      mutateCampaign((draft) => {
        if (!draft.modularSheets) draft.modularSheets = [];
        draft.modularSheets.push(cloned);
      });
      return cloned.id;
    },

    updateModularSheet: (id, patch) => {
      mutateCampaign((draft) => {
        const list = draft.modularSheets;
        if (!list) return;
        const target = list.find((s) => s.id === id);
        if (!target) return;
        Object.assign(target, patch, { updatedAt: Date.now() });
      });
    },

    deleteModularSheet: (id) => {
      mutateCampaign((draft) => {
        if (!draft.modularSheets) return;
        draft.modularSheets = draft.modularSheets.filter((s) => s.id !== id);
      });
    },

    addModularBlock: (sheetId, block) => {
      mutateCampaign((draft) => {
        const target = draft.modularSheets?.find((s) => s.id === sheetId);
        if (!target) return;
        target.blocks.push(structuredClone(block));
        target.updatedAt = Date.now();
      });
    },

    updateModularBlock: (sheetId, blockId, updater) => {
      mutateCampaign((draft) => {
        const target = draft.modularSheets?.find((s) => s.id === sheetId);
        if (!target) return;
        const idx = target.blocks.findIndex((b) => b.id === blockId);
        if (idx === -1) return;
        const plainBlock = structuredClone(current(target.blocks[idx]!));
        target.blocks[idx] = updater(plainBlock);
        target.updatedAt = Date.now();
      });
    },

    moveModularBlock: (sheetId, blockId, direction) => {
      mutateCampaign((draft) => {
        const target = draft.modularSheets?.find((s) => s.id === sheetId);
        if (!target) return;
        const idx = target.blocks.findIndex((b) => b.id === blockId);
        if (idx === -1) return;
        const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (nextIdx < 0 || nextIdx >= target.blocks.length) return;
        const [moved] = target.blocks.splice(idx, 1);
        target.blocks.splice(nextIdx, 0, moved!);
        target.updatedAt = Date.now();
      });
    },

    deleteModularBlock: (sheetId, blockId) => {
      mutateCampaign((draft) => {
        const target = draft.modularSheets?.find((s) => s.id === sheetId);
        if (!target) return;
        target.blocks = target.blocks.filter((b) => b.id !== blockId);
        target.updatedAt = Date.now();
      });
    },
  };
}
