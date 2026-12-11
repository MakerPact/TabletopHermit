import type {
  ChaosMode,
  FateCheckResult,
  FateOdds,
  FateOutcome,
  WeightedListItem,
} from '../types/campaign';

export type { ChaosMode, FateCheckResult, FateOdds, FateOutcome, WeightedListItem };

export const MAX_WEIGHTED_SLOTS = 25;
export const MAX_ITEM_WEIGHT = 3;

export interface RollOptions {
  rng?: () => number;
  physicalRoll?: number;
}

export interface EventFocusResult {
  roll: number;
  focus: string;
  needsThread: boolean;
  needsCharacter: boolean;
}

export interface SceneCheckResult {
  roll: number;
  outcome: 'expected' | 'altered' | 'interrupt';
}

export interface SceneAdjustmentResult {
  roll: number;
  adjustment: string;
}

export interface ThreadDiscoveryResult {
  roll: number;
  total: number;
  result: string;
}

export const FATE_ODDS_LIST: readonly { id: FateOdds; label: string }[] = [
  { id: 'impossible', label: 'Impossible' },
  { id: 'nearly-impossible', label: 'Nearly Impossible' },
  { id: 'very-unlikely', label: 'Very Unlikely' },
  { id: 'unlikely', label: 'Unlikely' },
  { id: '50-50', label: '50/50' },
  { id: 'likely', label: 'Likely' },
  { id: 'very-likely', label: 'Very Likely' },
  { id: 'nearly-certain', label: 'Nearly Certain' },
  { id: 'certain', label: 'Certain' },
];

export const CHAOS_MODE_BOUNDS: Record<ChaosMode, { min: number; max: number; label: string }> = {
  standard: { min: 1, max: 9, label: 'Standard (1–9)' },
  mid: { min: 3, max: 6, label: 'Mid (3–6)' },
  low: { min: 4, max: 5, label: 'Low (4–5)' },
  none: { min: 5, max: 5, label: 'Fixed (5)' },
};

// 9×9 Fate Chart Yes thresholds indexed by Chaos Factor 1..9 (array index 0..8)
const FATE_YES_TABLE: Record<FateOdds, readonly [number, number, number, number, number, number, number, number, number]> = {
  impossible: [0, 0, 0, 5, 10, 15, 25, 35, 50],
  'nearly-impossible': [0, 0, 5, 10, 15, 25, 35, 50, 65],
  'very-unlikely': [0, 5, 10, 15, 25, 35, 50, 65, 75],
  unlikely: [5, 10, 15, 25, 35, 50, 65, 75, 85],
  '50-50': [10, 15, 25, 35, 50, 65, 75, 85, 90],
  likely: [15, 25, 35, 50, 65, 75, 85, 90, 95],
  'very-likely': [25, 35, 50, 65, 75, 85, 90, 95, 95],
  'nearly-certain': [35, 50, 65, 75, 85, 90, 95, 95, 99],
  certain: [50, 65, 75, 85, 90, 95, 95, 99, 99],
};

interface EventFocusRow {
  min: number;
  max: number;
  focus: string;
  needsThread: boolean;
  needsCharacter: boolean;
}

const EVENT_FOCUS_TABLE: readonly EventFocusRow[] = [
  { min: 1, max: 5, focus: 'Remote Event', needsThread: false, needsCharacter: false },
  { min: 6, max: 10, focus: 'Ambiguous Event', needsThread: false, needsCharacter: false },
  { min: 11, max: 20, focus: 'New NPC', needsThread: false, needsCharacter: false },
  { min: 21, max: 40, focus: 'NPC Action', needsThread: false, needsCharacter: true },
  { min: 41, max: 45, focus: 'NPC Negative', needsThread: false, needsCharacter: true },
  { min: 46, max: 50, focus: 'NPC Positive', needsThread: false, needsCharacter: true },
  { min: 51, max: 55, focus: 'Move Toward a Thread', needsThread: true, needsCharacter: false },
  { min: 56, max: 65, focus: 'Move Away from a Thread', needsThread: true, needsCharacter: false },
  { min: 66, max: 70, focus: 'Close a Thread', needsThread: true, needsCharacter: false },
  { min: 71, max: 80, focus: 'PC Negative', needsThread: false, needsCharacter: false },
  { min: 81, max: 85, focus: 'PC Positive', needsThread: false, needsCharacter: false },
  { min: 86, max: 100, focus: 'Current Context', needsThread: false, needsCharacter: false },
];

const SCENE_ADJUSTMENT_TABLE: readonly string[] = [
  'Remove a Character',
  'Add a Character',
  'Reduce/Remove an Activity',
  'Increase an Activity',
  'Remove an Object',
  'Add an Object',
  'Make 2 Adjustments',
  'Make 2 Adjustments',
  'Make 2 Adjustments',
  'Make 2 Adjustments',
];

function resolveDieRoll(max: number, opts?: RollOptions): number {
  if (opts?.physicalRoll !== undefined && Number.isFinite(opts.physicalRoll)) {
    const rounded = Math.round(opts.physicalRoll);
    return Math.max(1, Math.min(max, rounded));
  }
  const rng = opts?.rng ?? Math.random;
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999999) : 0;
  return Math.floor(clamped * max) + 1;
}

/**
 * Clamps a Chaos Factor into the valid integer range for the active ChaosMode.
 */
export function clampChaosFactor(cf: number, mode: ChaosMode): number {
  const bounds = CHAOS_MODE_BOUNDS[mode];
  const numeric = Number.isFinite(cf) ? Math.round(cf) : 5;
  return Math.max(bounds.min, Math.min(bounds.max, numeric));
}

/**
 * Computes the Mythic-style Fate Chart thresholds (exceptionalYes, yes, exceptionalNo)
 * for a given Odds row and Chaos Factor (1..9).
 */
export function getFateThresholds(
  odds: FateOdds,
  chaosFactor: number,
): { exceptionalYes: number; yes: number; exceptionalNo: number } {
  const cf = clampChaosFactor(chaosFactor, 'standard');
  const yes = FATE_YES_TABLE[odds][cf - 1]!;
  const exceptionalYes = Math.floor(yes / 5);
  const exceptionalNo = 101 - Math.floor((100 - yes) / 5);
  return { exceptionalYes, yes, exceptionalNo };
}

/**
 * Returns true if a d100 Fate roll triggers a Doubles Random Event:
 * strictly 11, 22, 33, 44, 55, 66, 77, 88, 99 where the repeating digit <= chaosFactor.
 * Rolling 100 never triggers a Random Event.
 */
export function isDoublesRandomEvent(roll: number, chaosFactor: number): boolean {
  if (!Number.isInteger(roll) || roll < 11 || roll > 99) return false;
  if (roll % 11 !== 0) return false;
  const digit = roll / 11;
  const cf = clampChaosFactor(chaosFactor, 'standard');
  return digit <= cf;
}

/**
 * Evaluates a Fate Question against the 9×9 Fate Chart, supporting deterministic rng
 * and Physical Dice Mode overrides.
 */
export function rollFateCheck(
  question: string,
  odds: FateOdds,
  chaosFactor: number,
  opts?: RollOptions,
): FateCheckResult {
  const cf = clampChaosFactor(chaosFactor, 'standard');
  const roll = resolveDieRoll(100, opts);
  const thresholds = getFateThresholds(odds, cf);

  let outcome: FateOutcome;
  if (thresholds.exceptionalYes > 0 && roll <= thresholds.exceptionalYes) {
    outcome = 'exceptional-yes';
  } else if (roll <= thresholds.yes) {
    outcome = 'yes';
  } else if (roll >= thresholds.exceptionalNo) {
    outcome = 'exceptional-no';
  } else {
    outcome = 'no';
  }

  return {
    question,
    odds,
    chaosFactor: cf,
    roll,
    outcome,
    randomEvent: isDoublesRandomEvent(roll, cf),
    thresholds,
  };
}

/**
 * Rolls on the 1d100 Event Focus table, flagging whether a Random Thread or Character
 * roll is recommended.
 */
export function rollEventFocus(opts?: RollOptions): EventFocusResult {
  const roll = resolveDieRoll(100, opts);
  const row =
    EVENT_FOCUS_TABLE.find((entry) => roll >= entry.min && roll <= entry.max) ??
    EVENT_FOCUS_TABLE[EVENT_FOCUS_TABLE.length - 1]!;
  return {
    roll,
    focus: row.focus,
    needsThread: row.needsThread,
    needsCharacter: row.needsCharacter,
  };
}

/**
 * Performs a 1d10 Scene Check against the active Chaos Factor:
 * > CF => expected, odd <= CF => altered, even <= CF => interrupt.
 */
export function rollSceneCheck(chaosFactor: number, opts?: RollOptions): SceneCheckResult {
  const cf = clampChaosFactor(chaosFactor, 'standard');
  const roll = resolveDieRoll(10, opts);
  if (roll > cf) {
    return { roll, outcome: 'expected' };
  }
  return {
    roll,
    outcome: roll % 2 === 1 ? 'altered' : 'interrupt',
  };
}

/**
 * Rolls on the 1d10 Scene Adjustment table for Altered Scenes.
 */
export function rollSceneAdjustment(opts?: RollOptions): SceneAdjustmentResult {
  const roll = resolveDieRoll(10, opts);
  const adjustment = SCENE_ADJUSTMENT_TABLE[roll - 1] ?? 'Make 2 Adjustments';
  return { roll, adjustment };
}

/**
 * Performs a Thread Discovery Check (1d10 + current progress points).
 */
export function rollThreadDiscoveryCheck(
  progressPoints: number,
  opts?: RollOptions,
): ThreadDiscoveryResult {
  const roll = resolveDieRoll(10, opts);
  const bonus = Number.isFinite(progressPoints) ? Math.max(0, Math.floor(progressPoints)) : 0;
  const total = roll + bonus;

  let result: string;
  if (total <= 9) {
    result = 'Progress (+2)';
  } else if (total === 10) {
    result = 'Flashpoint (+2)';
  } else if (total <= 14) {
    result = 'Track (+1)';
  } else if (total <= 17) {
    result = 'Progress (+3)';
  } else if (total === 18) {
    result = 'Flashpoint (+3)';
  } else if (total <= 20) {
    result = 'Track (+2)';
  } else if (total <= 24) {
    result = 'Strengthen (+1)';
  } else {
    result = 'Breakthrough (+3 & Flashpoint)';
  }

  return { roll, total, result };
}

/**
 * Expands active weighted list items (Threads or Characters) into up to 25 slots,
 * repeating each active entry by its clamped weight (1..3).
 */
export function expandWeightedSlots<T extends WeightedListItem>(items: readonly T[]): T[] {
  const slots: T[] = [];
  for (const item of items) {
    if (!item.active) continue;
    const weight = Math.max(
      1,
      Math.min(MAX_ITEM_WEIGHT, Number.isFinite(item.weight) ? Math.round(item.weight) : 1),
    );
    for (let i = 0; i < weight; i += 1) {
      if (slots.length >= MAX_WEIGHTED_SLOTS) return slots;
      slots.push(item);
    }
  }
  return slots;
}

/**
 * Rolls randomly on a weighted Threads or Characters list.
 * Returns null cleanly when no active entries exist.
 */
export function rollWeightedList<T extends WeightedListItem>(
  items: readonly T[],
  opts?: RollOptions,
): { roll: number; poolSize: number; item: T } | null {
  const slots = expandWeightedSlots(items);
  if (slots.length === 0) return null;
  const roll = resolveDieRoll(slots.length, opts);
  const item = slots[roll - 1]!;
  return { roll, poolSize: slots.length, item };
}
