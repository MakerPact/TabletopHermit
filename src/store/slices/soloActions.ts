import { formatRollForJournal } from '../../engine/journal';
import {
  clampChaosFactor,
  MAX_ITEM_WEIGHT,
} from '../../engine/oracle';
import type {
  AudioClip,
  BlobHash,
  ChaosMode,
  ClockTracker,
  CombinerTemplate,
  DiceRollEntry,
  JournalEntry,
  OracleHistoryEntry,
  RollableTable,
  ThreadItem,
} from '../../types/campaign';
import type { StoreHelpers } from '../useCampaignStore';

const MAX_DICE_HISTORY = 100;
const MAX_ORACLE_HISTORY = 100;

let soloIdSeq = 0;

export function createSoloId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${++soloIdSeq}`;
}

function buildFlashpoints(trackMax?: number): number[] | undefined {
  if (!trackMax || trackMax < 5) return undefined;
  const points: number[] = [];
  for (let p = 5; p <= trackMax; p += 5) {
    points.push(p);
  }
  return points;
}

export interface SoloActions {
  // Dice actions
  recordDiceRoll: (entry: DiceRollEntry) => void;
  clearDiceHistory: () => void;
  addDicePreset: (name: string, notation: string) => void;
  deleteDicePreset: (id: string) => void;

  // Mythic-style Oracle actions
  setChaosMode: (mode: ChaosMode) => void;
  setChaosFactor: (cf: number) => void;
  setPhysicalDiceMode: (enabled: boolean) => void;
  incrementSceneCount: () => void;
  recordOracleHistory: (entry: Omit<OracleHistoryEntry, 'id' | 'timestamp'>) => void;
  clearOracleHistory: () => void;

  // Weighted Threads
  addThread: (text: string, trackMax?: number) => string;
  setThreadWeight: (id: string, weight: number) => void;
  stepThreadProgress: (id: string, delta: number) => void;
  toggleThreadActive: (id: string) => void;
  removeThread: (id: string) => void;

  // Weighted Characters
  addCharacter: (text: string, notes?: string) => string;
  setCharacterWeight: (id: string, weight: number) => void;
  toggleCharacterActive: (id: string) => void;
  removeCharacter: (id: string) => void;

  // Keyed Scenes
  addKeyedScene: (trigger: string, event: string) => string;
  toggleKeyedSceneTriggered: (id: string) => void;
  removeKeyedScene: (id: string) => void;

  // Meaning & Custom Tables
  addCustomTable: (table: RollableTable) => void;
  deleteCustomTable: (id: string) => void;
  toggleFavoriteTable: (tableId: string) => void;
  importTablePackJson: (jsonText: string) => number;

  // Name & Story Combiners
  addCustomCombiner: (tpl: CombinerTemplate) => void;
  deleteCustomCombiner: (id: string) => void;

  // Progress Clocks & Counters
  addTracker: (opts: {
    name: string;
    kind: 'clock' | 'counter';
    segments?: number;
    max?: number;
    color?: string;
    pinnedToCanvas?: boolean;
  }) => string;
  stepTracker: (id: string, delta: number) => void;
  toggleTrackerPinToCanvas: (id: string) => void;
  moveTracker: (id: string, x: number, y: number) => void;
  deleteTracker: (id: string) => void;

  // Story Journal & Auto-Log
  setAutoLogEnabled: (enabled: boolean) => void;
  addJournalEntry: (opts: {
    title?: string;
    body?: string;
    sceneNumber?: number;
    tags?: string[];
  }) => string;
  appendToActiveJournal: (line: string) => void;
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;

  // Voice Journal Audio Clips
  addAudioClip: (opts: {
    title: string;
    blobHash: BlobHash;
    mimeType: string;
    durationMs: number;
    attachToJournalEntryId?: string;
  }) => string;
  renameAudioClip: (id: string, title: string) => void;
  deleteAudioClip: (id: string) => void;
}

function appendLineToDraftJournal(draft: { journal: JournalEntry[]; oracle: { sceneCount: number } }, line: string): void {
  const cleanLine = line.trim();
  if (!cleanLine) return;
  if (draft.journal.length === 0) {
    draft.journal.push({
      id: createSoloId('journal'),
      timestamp: Date.now(),
      sceneNumber: Math.max(1, draft.oracle.sceneCount || 1),
      title: 'Scene 1',
      body: cleanLine,
      tags: [],
      audioClipIds: [],
    });
    return;
  }
  const active = draft.journal[draft.journal.length - 1]!;
  active.body = active.body.trim() ? `${active.body}\n${cleanLine}` : cleanLine;
}

/**
 * Zustand action slice for solo GM-emulation tools (Dice, Mythic Oracle, Meaning Tables, Generators, Trackers, Journal).
 */
export function createSoloActions(helpers: StoreHelpers): SoloActions {
  const { mutateCampaign } = helpers;

  return {
    recordDiceRoll: (entry) => {
      mutateCampaign(
        (draft) => {
          draft.dice.history.unshift(structuredClone(entry));
          if (draft.dice.history.length > MAX_DICE_HISTORY) {
            draft.dice.history.length = MAX_DICE_HISTORY;
          }
          if (draft.journalAutoLog) {
            appendLineToDraftJournal(draft, formatRollForJournal(entry));
          }
        },
        { recordHistory: false },
      );
    },

    clearDiceHistory: () => {
      mutateCampaign(
        (draft) => {
          draft.dice.history = [];
        },
        { recordHistory: false },
      );
    },

    addDicePreset: (name, notation) => {
      const cleanName = name.trim();
      const cleanNotation = notation.trim();
      if (!cleanName || !cleanNotation) return;
      mutateCampaign((draft) => {
        draft.dice.presets.push({
          id: createSoloId('preset'),
          name: cleanName,
          notation: cleanNotation,
        });
      });
    },

    deleteDicePreset: (id) => {
      mutateCampaign((draft) => {
        draft.dice.presets = draft.dice.presets.filter((p) => p.id !== id);
      });
    },

    setChaosMode: (mode) => {
      mutateCampaign((draft) => {
        draft.oracle.chaosMode = mode;
        draft.oracle.chaosFactor = clampChaosFactor(draft.oracle.chaosFactor, mode);
      });
    },

    setChaosFactor: (cf) => {
      mutateCampaign((draft) => {
        draft.oracle.chaosFactor = clampChaosFactor(cf, draft.oracle.chaosMode);
      });
    },

    setPhysicalDiceMode: (enabled) => {
      mutateCampaign(
        (draft) => {
          draft.oracle.physicalDiceMode = enabled;
        },
        { recordHistory: false },
      );
    },

    incrementSceneCount: () => {
      mutateCampaign((draft) => {
        draft.oracle.sceneCount = Math.max(1, draft.oracle.sceneCount + 1);
      });
    },

    recordOracleHistory: (entry) => {
      mutateCampaign(
        (draft) => {
          draft.oracle.history.unshift({
            ...entry,
            id: createSoloId('oracle'),
            timestamp: Date.now(),
          });
          if (draft.oracle.history.length > MAX_ORACLE_HISTORY) {
            draft.oracle.history.length = MAX_ORACLE_HISTORY;
          }
          if (draft.journalAutoLog) {
            const rollSuffix = entry.roll !== undefined ? ` (${entry.roll})` : '';
            const detailsSuffix = entry.details ? ` — ${entry.details}` : '';
            appendLineToDraftJournal(
              draft,
              `> **Oracle (${entry.kind}):** ${entry.summary}${rollSuffix}${detailsSuffix}`,
            );
          }
        },
        { recordHistory: false },
      );
    },

    clearOracleHistory: () => {
      mutateCampaign(
        (draft) => {
          draft.oracle.history = [];
        },
        { recordHistory: false },
      );
    },

    addThread: (text, trackMax) => {
      const id = createSoloId('thread');
      const trimmed = text.trim();
      if (!trimmed) return id;
      mutateCampaign((draft) => {
        const thread: ThreadItem = {
          id,
          text: trimmed,
          active: true,
          weight: 1,
          progress: 0,
        };
        if (trackMax !== undefined && Number.isFinite(trackMax) && trackMax > 0) {
          const roundedMax = Math.round(trackMax);
          thread.trackMax = roundedMax;
          const flashpoints = buildFlashpoints(roundedMax);
          if (flashpoints) thread.flashpoints = flashpoints;
        }
        draft.oracle.threads.push(thread);
      });
      return id;
    },

    setThreadWeight: (id, weight) => {
      const clamped = Math.max(1, Math.min(MAX_ITEM_WEIGHT, Math.round(weight)));
      mutateCampaign((draft) => {
        const target = draft.oracle.threads.find((t) => t.id === id);
        if (target) target.weight = clamped;
      });
    },

    stepThreadProgress: (id, delta) => {
      mutateCampaign((draft) => {
        const target = draft.oracle.threads.find((t) => t.id === id);
        if (!target) return;
        const max = target.trackMax ?? 20;
        const next = Math.max(0, Math.min(max, (target.progress ?? 0) + delta));
        target.progress = next;
      });
    },

    toggleThreadActive: (id) => {
      mutateCampaign((draft) => {
        const target = draft.oracle.threads.find((t) => t.id === id);
        if (target) target.active = !target.active;
      });
    },

    removeThread: (id) => {
      mutateCampaign((draft) => {
        draft.oracle.threads = draft.oracle.threads.filter((t) => t.id !== id);
      });
    },

    addCharacter: (text, notes) => {
      const id = createSoloId('char');
      const trimmed = text.trim();
      if (!trimmed) return id;
      mutateCampaign((draft) => {
        draft.oracle.characters.push({
          id,
          text: trimmed,
          active: true,
          weight: 1,
          notes: notes?.trim() || undefined,
        });
      });
      return id;
    },

    setCharacterWeight: (id, weight) => {
      const clamped = Math.max(1, Math.min(MAX_ITEM_WEIGHT, Math.round(weight)));
      mutateCampaign((draft) => {
        const target = draft.oracle.characters.find((c) => c.id === id);
        if (target) target.weight = clamped;
      });
    },

    toggleCharacterActive: (id) => {
      mutateCampaign((draft) => {
        const target = draft.oracle.characters.find((c) => c.id === id);
        if (target) target.active = !target.active;
      });
    },

    removeCharacter: (id) => {
      mutateCampaign((draft) => {
        draft.oracle.characters = draft.oracle.characters.filter((c) => c.id !== id);
      });
    },

    addKeyedScene: (trigger, event) => {
      const id = createSoloId('keyed');
      const cleanTrigger = trigger.trim();
      const cleanEvent = event.trim();
      if (!cleanTrigger || !cleanEvent) return id;
      mutateCampaign((draft) => {
        draft.oracle.keyedScenes.push({
          id,
          trigger: cleanTrigger,
          event: cleanEvent,
          triggered: false,
        });
      });
      return id;
    },

    toggleKeyedSceneTriggered: (id) => {
      mutateCampaign((draft) => {
        const target = draft.oracle.keyedScenes.find((k) => k.id === id);
        if (target) target.triggered = !target.triggered;
      });
    },

    removeKeyedScene: (id) => {
      mutateCampaign((draft) => {
        draft.oracle.keyedScenes = draft.oracle.keyedScenes.filter((k) => k.id !== id);
      });
    },

    addCustomTable: (table) => {
      if (!table.name.trim() || table.entries.length === 0) return;
      mutateCampaign((draft) => {
        const clean: RollableTable = {
          ...structuredClone(table),
          id: table.id.trim() || createSoloId('table'),
          name: table.name.trim(),
          category: table.category.trim() || 'Custom',
          isCustom: true,
        };
        const existingIdx = draft.tables.custom.findIndex((t) => t.id === clean.id);
        if (existingIdx >= 0) {
          draft.tables.custom[existingIdx] = clean;
        } else {
          draft.tables.custom.push(clean);
        }
      });
    },

    deleteCustomTable: (id) => {
      mutateCampaign((draft) => {
        draft.tables.custom = draft.tables.custom.filter((t) => t.id !== id);
        draft.tables.favorites = draft.tables.favorites.filter((fid) => fid !== id);
      });
    },

    toggleFavoriteTable: (tableId) => {
      mutateCampaign(
        (draft) => {
          const idx = draft.tables.favorites.indexOf(tableId);
          if (idx >= 0) {
            draft.tables.favorites.splice(idx, 1);
          } else {
            draft.tables.favorites.push(tableId);
          }
        },
        { recordHistory: false },
      );
    },

    importTablePackJson: (jsonText) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        return 0;
      }

      const rawList: unknown[] = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { tables?: unknown }).tables)
          ? (parsed as { tables: unknown[] }).tables
          : parsed && typeof parsed === 'object'
            ? [parsed]
            : [];

      const validTables: RollableTable[] = [];
      for (const item of rawList) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        if (typeof rec.name !== 'string' || !Array.isArray(rec.entries)) continue;
        const entries = rec.entries
          .filter(
            (e): e is { min: number; max: number; value: string } =>
              Boolean(e) &&
              typeof e === 'object' &&
              typeof (e as Record<string, unknown>).min === 'number' &&
              typeof (e as Record<string, unknown>).max === 'number' &&
              typeof (e as Record<string, unknown>).value === 'string' &&
              ((e as Record<string, unknown>).value as string).trim().length > 0,
          )
          .map((e) => ({
            min: Math.round(e.min),
            max: Math.round(e.max),
            value: e.value.trim(),
          }));

        if (entries.length === 0) continue;
        validTables.push({
          id:
            typeof rec.id === 'string' && rec.id.trim().length > 0
              ? rec.id.trim()
              : createSoloId('table'),
          name: rec.name.trim() || 'Imported Table',
          category:
            typeof rec.category === 'string' && rec.category.trim().length > 0
              ? rec.category.trim()
              : 'Custom',
          entries,
          isCustom: true,
        });
      }

      if (validTables.length === 0) return 0;

      mutateCampaign((draft) => {
        for (const table of validTables) {
          const existingIdx = draft.tables.custom.findIndex((t) => t.id === table.id);
          if (existingIdx >= 0) {
            draft.tables.custom[existingIdx] = table;
          } else {
            draft.tables.custom.push(table);
          }
        }
      });

      return validTables.length;
    },

    addCustomCombiner: (tpl) => {
      if (!tpl.name.trim() || tpl.tableIds.length < 2) return;
      mutateCampaign((draft) => {
        const clean: CombinerTemplate = {
          ...structuredClone(tpl),
          id: tpl.id.trim() || createSoloId('combiner'),
          name: tpl.name.trim(),
          category: tpl.category.trim() || 'Custom',
          isCustom: true,
        };
        const existingIdx = draft.tables.combiners.findIndex((c) => c.id === clean.id);
        if (existingIdx >= 0) {
          draft.tables.combiners[existingIdx] = clean;
        } else {
          draft.tables.combiners.push(clean);
        }
      });
    },

    deleteCustomCombiner: (id) => {
      mutateCampaign((draft) => {
        draft.tables.combiners = draft.tables.combiners.filter((c) => c.id !== id);
      });
    },

    addTracker: (opts) => {
      const id = createSoloId('tracker');
      const cleanName = opts.name.trim() || (opts.kind === 'clock' ? 'Progress Clock' : 'Counter');
      const validSegments = opts.segments && opts.segments > 0 ? Math.round(opts.segments) : 6;
      mutateCampaign((draft) => {
        const nextZ = (Number.isFinite(draft.zCounter) ? draft.zCounter : 0) + 1;
        draft.zCounter = nextZ;
        const count = draft.trackers.length;
        const tracker: ClockTracker = {
          id,
          name: cleanName,
          kind: opts.kind,
          segments: validSegments,
          filled: 0,
          max: opts.max !== undefined && Number.isFinite(opts.max) ? Math.max(1, Math.round(opts.max)) : undefined,
          color: opts.color?.trim() || '#5865f2',
          pinnedToCanvas: Boolean(opts.pinnedToCanvas),
          x: 160 + (count % 4) * 180,
          y: 120 + Math.floor(count / 4) * 180,
          zIndex: nextZ,
        };
        draft.trackers.push(tracker);
      });
      return id;
    },

    stepTracker: (id, delta) => {
      mutateCampaign((draft) => {
        const target = draft.trackers.find((t) => t.id === id);
        if (!target) return;
        const raw = target.filled + Math.round(delta);
        if (target.kind === 'clock') {
          target.filled = Math.max(0, Math.min(target.segments, raw));
        } else {
          const upper = target.max !== undefined ? target.max : Number.POSITIVE_INFINITY;
          target.filled = Math.max(0, Math.min(upper, raw));
        }
      });
    },

    toggleTrackerPinToCanvas: (id) => {
      mutateCampaign((draft) => {
        const target = draft.trackers.find((t) => t.id === id);
        if (!target) return;
        target.pinnedToCanvas = !target.pinnedToCanvas;
        if (target.pinnedToCanvas) {
          const nextZ = (Number.isFinite(draft.zCounter) ? draft.zCounter : 0) + 1;
          draft.zCounter = nextZ;
          target.zIndex = nextZ;
        }
      });
    },

    moveTracker: (id, x, y) => {
      mutateCampaign(
        (draft) => {
          const target = draft.trackers.find((t) => t.id === id);
          if (!target) return;
          target.x = Math.round(x);
          target.y = Math.round(y);
        },
        { recordHistory: false },
      );
    },

    deleteTracker: (id) => {
      mutateCampaign((draft) => {
        draft.trackers = draft.trackers.filter((t) => t.id !== id);
      });
    },

    setAutoLogEnabled: (enabled) => {
      mutateCampaign(
        (draft) => {
          draft.journalAutoLog = enabled;
        },
        { recordHistory: false },
      );
    },

    addJournalEntry: (opts) => {
      const id = createSoloId('journal');
      mutateCampaign((draft) => {
        const nextScene =
          opts.sceneNumber !== undefined && Number.isFinite(opts.sceneNumber)
            ? Math.max(1, Math.round(opts.sceneNumber))
            : Math.max(
                1,
                draft.journal.length === 0
                  ? draft.oracle.sceneCount || 1
                  : Math.max(...draft.journal.map((j) => j.sceneNumber)) + 1,
              );
        draft.journal.push({
          id,
          timestamp: Date.now(),
          sceneNumber: nextScene,
          title: opts.title?.trim() || `Scene ${nextScene}`,
          body: opts.body ?? '',
          tags: (opts.tags ?? []).map((t) => t.trim()).filter(Boolean),
          audioClipIds: [],
        });
      });
      return id;
    },

    appendToActiveJournal: (line) => {
      mutateCampaign((draft) => {
        appendLineToDraftJournal(draft, line);
      });
    },

    updateJournalEntry: (id, patch) => {
      mutateCampaign(
        (draft) => {
          const target = draft.journal.find((j) => j.id === id);
          if (!target) return;
          if (patch.title !== undefined) target.title = patch.title;
          if (patch.body !== undefined) target.body = patch.body;
          if (patch.sceneNumber !== undefined) target.sceneNumber = patch.sceneNumber;
          if (patch.tags !== undefined) target.tags = patch.tags;
          if (patch.audioClipIds !== undefined) target.audioClipIds = patch.audioClipIds;
        },
        { recordHistory: false },
      );
    },

    deleteJournalEntry: (id) => {
      mutateCampaign((draft) => {
        draft.journal = draft.journal.filter((j) => j.id !== id);
      });
    },

    addAudioClip: (opts) => {
      const id = createSoloId('audio');
      mutateCampaign((draft) => {
        const clip: AudioClip = {
          id,
          title: opts.title.trim() || `Voice Note ${draft.audioClips.length + 1}`,
          blobHash: opts.blobHash,
          mimeType: opts.mimeType || 'audio/webm',
          durationMs: Math.max(0, Math.round(opts.durationMs)),
          createdAt: Date.now(),
        };
        draft.audioClips.push(clip);

        if (opts.attachToJournalEntryId) {
          const entry = draft.journal.find((j) => j.id === opts.attachToJournalEntryId);
          if (entry && !entry.audioClipIds.includes(id)) {
            entry.audioClipIds.push(id);
          }
        }
      });
      return id;
    },

    renameAudioClip: (id, title) => {
      const clean = title.trim();
      if (!clean) return;
      mutateCampaign((draft) => {
        const clip = draft.audioClips.find((c) => c.id === id);
        if (clip) clip.title = clean;
      });
    },

    deleteAudioClip: (id) => {
      mutateCampaign((draft) => {
        draft.audioClips = draft.audioClips.filter((c) => c.id !== id);
        for (const entry of draft.journal) {
          if (entry.audioClipIds.includes(id)) {
            entry.audioClipIds = entry.audioClipIds.filter((cid) => cid !== id);
          }
        }
      });
    },
  };
}
