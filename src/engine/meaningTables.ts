import type { RollableTable, RollableTableEntry } from '../types/campaign';

export interface TableLookupResult {
  roll: number;
  value: string;
}

export interface TableRollResult {
  tableId: string;
  tableName: string;
  roll: number;
  value: string;
}

export interface MeaningPairResult {
  combined: string;
  first: { tableName: string; roll: number; value: string };
  second: { tableName: string; roll: number; value: string };
}

function getTableBounds(table: RollableTable): { min: number; max: number } {
  if (table.entries.length === 0) return { min: 1, max: 1 };
  let min = table.entries[0]!.min;
  let max = table.entries[0]!.max;
  for (const entry of table.entries) {
    if (entry.min < min) min = entry.min;
    if (entry.max > max) max = entry.max;
  }
  return { min, max };
}

/**
 * Looks up a numeric roll on a RollableTable, clamping out-of-range or NaN inputs safely.
 */
export function lookupTableEntry(table: RollableTable, roll: number): TableLookupResult {
  if (table.entries.length === 0) {
    return { roll: 1, value: '(empty table)' };
  }
  const { min, max } = getTableBounds(table);
  const numeric = Number.isFinite(roll) ? Math.round(roll) : min;
  const clamped = Math.max(min, Math.min(max, numeric));

  const exact = table.entries.find((e) => clamped >= e.min && clamped <= e.max);
  if (exact) {
    return { roll: clamped, value: exact.value };
  }

  // Fallback for sparse custom tables: pick nearest preceding or first entry
  let fallback = table.entries[0]!;
  for (const entry of table.entries) {
    if (entry.min <= clamped) fallback = entry;
  }
  return { roll: clamped, value: fallback.value };
}

/**
 * Rolls on a single RollableTable using either a Physical Dice override or deterministic rng.
 */
export function rollOnTable(
  table: RollableTable,
  opts?: { rng?: () => number; physicalRoll?: number },
): TableRollResult {
  const { min, max } = getTableBounds(table);
  let roll: number;
  if (opts?.physicalRoll !== undefined && Number.isFinite(opts.physicalRoll)) {
    roll = Math.max(min, Math.min(max, Math.round(opts.physicalRoll)));
  } else {
    const rng = opts?.rng ?? Math.random;
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999999) : 0;
    const span = Math.max(1, max - min + 1);
    roll = min + Math.floor(clamped * span);
  }
  const lookedUp = lookupTableEntry(table, roll);
  return {
    tableId: table.id,
    tableName: table.name,
    roll: lookedUp.roll,
    value: lookedUp.value,
  };
}

/**
 * Rolls a 2-word Meaning Pair across two tables (or the same table twice),
 * supporting Physical Dice Mode via `physicalRolls: [r1, r2]`.
 */
export function rollMeaningPair(
  tableA: RollableTable,
  tableB: RollableTable,
  opts?: { rng?: () => number; physicalRolls?: [number, number] },
): MeaningPairResult {
  const first = rollOnTable(tableA, {
    rng: opts?.rng,
    physicalRoll: opts?.physicalRolls?.[0],
  });
  const second = rollOnTable(tableB, {
    rng: opts?.rng,
    physicalRoll: opts?.physicalRolls?.[1],
  });
  return {
    combined: `${first.value} + ${second.value}`,
    first: { tableName: first.tableName, roll: first.roll, value: first.value },
    second: { tableName: second.tableName, roll: second.roll, value: second.value },
  };
}

const WEIGHTED_LINE_REGEX = /^(\d+)\s*(?:[-–—]\s*(\d+))?\s*[:.)\-–—]?\s+(.+)$/;

/**
 * Parses pasted plain-text or weighted-range table entries (e.g. `01-25: Rain`)
 * while tolerating blank lines and messy PDF whitespace.
 */
export function parseTableText(
  rawText: string,
  opts: { id: string; name: string; category: string },
): RollableTable {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const entries: RollableTableEntry[] = [];
  let cursor = 1;

  for (const line of lines) {
    const match = WEIGHTED_LINE_REGEX.exec(line);
    if (match) {
      const start = Number.parseInt(match[1]!, 10);
      const end = match[2] ? Number.parseInt(match[2], 10) : start;
      const value = match[3]!.trim();
      if (Number.isInteger(start) && Number.isInteger(end) && value.length > 0) {
        const min = Math.min(start, end);
        const max = Math.max(start, end);
        entries.push({ min, max, value });
        cursor = max + 1;
        continue;
      }
    }
    entries.push({ min: cursor, max: cursor, value: line });
    cursor += 1;
  }

  return {
    id: opts.id,
    name: opts.name.trim() || 'Custom Table',
    category: opts.category.trim() || 'Custom',
    entries,
    isCustom: true,
  };
}

/**
 * Filters tables by case-insensitive substring query (matching name, category, or id)
 * and optional category filter.
 */
export function filterMeaningTables(
  tables: readonly RollableTable[],
  query: string,
  category?: string,
): RollableTable[] {
  const q = query.trim().toLowerCase();
  const cat = category?.trim().toLowerCase();

  return tables.filter((table) => {
    if (cat && cat !== 'all' && table.category.toLowerCase() !== cat) {
      return false;
    }
    if (!q) return true;
    return (
      table.name.toLowerCase().includes(q) ||
      table.category.toLowerCase().includes(q) ||
      table.id.toLowerCase().includes(q)
    );
  });
}
