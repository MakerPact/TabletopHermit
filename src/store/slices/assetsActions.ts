import type {
  BlobHash,
  CampaignDocument,
  ImageTableAsset,
  LayerId,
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

export interface AssetsActions {
  addImageAsset: (opts: AddImageAssetOptions) => string;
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
  };
}
