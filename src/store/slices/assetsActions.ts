import { clampPage } from '../../engine/pdfRuntime';
import type {
  BlobHash,
  CampaignDocument,
  ImageTableAsset,
  LayerId,
  PdfTableAsset,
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
  };
}
