import type { CombinerTemplate, RollableTable } from '../types/campaign';
import { rollOnTable } from './meaningTables';

export interface CombinerRollPart {
  tableName: string;
  roll: number;
  value: string;
}

export interface CombinerRollResult {
  combined: string;
  parts: CombinerRollPart[];
}

export interface RollCombinerOptions {
  rng?: () => number;
  physicalRolls?: number[];
  separatorOverride?: string;
}

/**
 * Rolls across 2+ RollableTables defined by a CombinerTemplate, returning the
 * joined result and exact per-table roll breakdown. Supports deterministic rng,
 * physical d100 overrides, and separator toggles (e.g. "Ri-hon" vs "Rihon").
 */
export function rollCombiner(
  template: CombinerTemplate,
  allTables: readonly RollableTable[],
  opts: RollCombinerOptions = {},
): CombinerRollResult {
  const rng = opts.rng ?? Math.random;
  const separator = opts.separatorOverride !== undefined ? opts.separatorOverride : template.separator;
  const tableMap = new Map(allTables.map((t) => [t.id, t]));

  const parts: CombinerRollPart[] = template.tableIds.map((tableId, idx) => {
    const table = tableMap.get(tableId);
    if (!table) {
      return {
        tableName: tableId,
        roll: opts.physicalRolls?.[idx] ?? 1,
        value: '?',
      };
    }
    const physicalRoll = opts.physicalRolls?.[idx];
    const result = rollOnTable(table, { rng, physicalRoll });
    return {
      tableName: table.name,
      roll: result.roll,
      value: result.value,
    };
  });

  return {
    combined: parts.map((p) => p.value).join(separator),
    parts,
  };
}
