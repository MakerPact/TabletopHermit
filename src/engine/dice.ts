import type { DiceTermResult } from '../types/campaign';

export const MAX_DICE_COUNT = 1000;
export const MAX_EXPLOSIONS_PER_DIE = 50;

export interface DiceEvaluationResult {
  total: number;
  breakdown: DiceTermResult[];
  error: string | null;
}

const TERM_REGEX = /^(\d*)d(\d+|f)(!)?(kh\d+|kl\d+|dh\d+|dl\d+)?([+-]\d+)?$/i;

function rollSingleDie(sides: number | 'F', rng: () => number): number {
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999999) : 0;
  if (sides === 'F') {
    return Math.floor(clamped * 3) - 1;
  }
  return Math.floor(clamped * sides) + 1;
}

function applyKeepDrop(
  rolls: number[],
  keepDrop?: string,
): { keptRolls: number[]; droppedRolls: number[]; error?: string } {
  if (!keepDrop) {
    return { keptRolls: [...rolls], droppedRolls: [] };
  }
  const mode = keepDrop.slice(0, 2).toLowerCase();
  const amount = Number.parseInt(keepDrop.slice(2), 10);
  if (!Number.isInteger(amount) || amount < 0) {
    return { keptRolls: [], droppedRolls: [], error: `Invalid keep/drop modifier "${keepDrop}".` };
  }

  const indexed = rolls.map((value, index) => ({ value, index }));
  // Sort ascending by value (stable on index)
  const asc = [...indexed].sort((a, b) => a.value - b.value || a.index - b.index);
  const keptSet = new Set<number>();

  if (mode === 'kh') {
    const k = Math.min(amount, asc.length);
    for (let i = asc.length - k; i < asc.length; i += 1) {
      keptSet.add(asc[i]!.index);
    }
  } else if (mode === 'kl') {
    const k = Math.min(amount, asc.length);
    for (let i = 0; i < k; i += 1) {
      keptSet.add(asc[i]!.index);
    }
  } else if (mode === 'dh') {
    const d = Math.min(amount, asc.length);
    for (let i = 0; i < asc.length - d; i += 1) {
      keptSet.add(asc[i]!.index);
    }
  } else if (mode === 'dl') {
    const d = Math.min(amount, asc.length);
    for (let i = d; i < asc.length; i += 1) {
      keptSet.add(asc[i]!.index);
    }
  }

  const keptRolls: number[] = [];
  const droppedRolls: number[] = [];
  for (let i = 0; i < rolls.length; i += 1) {
    const value = rolls[i]!;
    if (keptSet.has(i)) keptRolls.push(value);
    else droppedRolls.push(value);
  }
  return { keptRolls, droppedRolls };
}

/**
 * Parses and deterministically evaluates comma-separated TTRPG dice expressions
 * supporting d4–d100, Fate/Fudge (dF), exploding (!), keep/drop (kh/kl/dh/dl), and +/- modifiers.
 */
export function evaluateDiceNotation(
  notation: string,
  rng: () => number = Math.random,
): DiceEvaluationResult {
  const trimmed = notation.trim();
  if (!trimmed) {
    return { total: 0, breakdown: [], error: 'Dice expression cannot be empty.' };
  }

  const rawParts = trimmed.split(',').map((p) => p.trim());
  if (rawParts.some((p) => p.length === 0)) {
    return { total: 0, breakdown: [], error: 'Invalid dice expression: empty term.' };
  }

  const breakdown: DiceTermResult[] = [];
  let grandTotal = 0;

  for (const part of rawParts) {
    const compact = part.replace(/\s+/g, '');
    const match = TERM_REGEX.exec(compact);
    if (!match) {
      return { total: 0, breakdown: [], error: `Invalid dice term "${part}".` };
    }

    const [, rawCount, rawSides, rawExplode, rawKeepDrop, rawMod] = match;
    const count = rawCount ? Number.parseInt(rawCount, 10) : 1;
    if (!Number.isInteger(count) || count <= 0) {
      return { total: 0, breakdown: [], error: `Invalid dice count in "${part}".` };
    }
    if (count > MAX_DICE_COUNT) {
      return {
        total: 0,
        breakdown: [],
        error: `Dice count ${count} exceeds maximum of ${MAX_DICE_COUNT}.`,
      };
    }

    const isFate = rawSides!.toLowerCase() === 'f';
    const sides: number | 'F' = isFate ? 'F' : Number.parseInt(rawSides!, 10);
    if (typeof sides === 'number' && (!Number.isInteger(sides) || sides <= 0)) {
      return { total: 0, breakdown: [], error: `Invalid die sides "${rawSides}" in "${part}".` };
    }

    const explode = Boolean(rawExplode);
    if (explode && typeof sides === 'number' && sides <= 1) {
      return {
        total: 0,
        breakdown: [],
        error: `Cannot explode a ${sides}-sided die in "${part}".`,
      };
    }

    const modifier = rawMod ? Number.parseInt(rawMod, 10) : 0;
    const rolls: number[] = [];

    for (let i = 0; i < count; i += 1) {
      let value = rollSingleDie(sides, rng);
      rolls.push(value);
      if (explode) {
        const explodeTarget = sides === 'F' ? 1 : sides;
        let explosions = 0;
        while (value === explodeTarget && explosions < MAX_EXPLOSIONS_PER_DIE) {
          value = rollSingleDie(sides, rng);
          rolls.push(value);
          explosions += 1;
        }
      }
    }

    const { keptRolls, droppedRolls, error } = applyKeepDrop(rolls, rawKeepDrop);
    if (error) {
      return { total: 0, breakdown: [], error };
    }

    const keptSum = keptRolls.reduce((sum, n) => sum + n, 0);
    const termTotal = keptSum + modifier;

    breakdown.push({
      expression: compact,
      count,
      sides,
      rolls,
      keptRolls,
      droppedRolls,
      modifier,
      total: termTotal,
    });
    grandTotal += termTotal;
  }

  return {
    total: grandTotal,
    breakdown,
    error: null,
  };
}

/**
 * Formats a graphical dice pool map (e.g. `{ d20: { count: 1, mod: 5 }, d6: { count: 2, mod: 0 } }`)
 * into a comma-separated dice notation string.
 */
export function formatDicePool(
  pool: Record<string, { count: number; mod: number }>,
): string {
  const parts: string[] = [];
  for (const [dieKey, entry] of Object.entries(pool)) {
    if (!entry || entry.count <= 0) continue;
    const normalizedDie = dieKey.toLowerCase() === 'df' ? 'dF' : dieKey.toLowerCase();
    const modStr = entry.mod > 0 ? `+${entry.mod}` : entry.mod < 0 ? `${entry.mod}` : '';
    parts.push(`${entry.count}${normalizedDie}${modStr}`);
  }
  return parts.join(', ');
}
