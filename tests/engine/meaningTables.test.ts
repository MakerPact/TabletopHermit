import { describe, it, expect } from 'vitest';
import { ALL_MEANING_TABLES } from '../../src/data/meaningTables';
import {
  lookupTableEntry,
  rollOnTable,
  rollMeaningPair,
  parseTableText,
  filterMeaningTables,
} from '../../src/engine/meaningTables';

describe('49-Table Offline Meaning Library & Custom Parser', () => {
  it('bundles all 49 core + element meaning tables with exactly 100 unique non-empty entries each', () => {
    expect(ALL_MEANING_TABLES).toHaveLength(49);
    const ids = new Set<string>();
    for (const table of ALL_MEANING_TABLES) {
      expect(ids.has(table.id)).toBe(false);
      ids.add(table.id);
      expect(table.entries).toHaveLength(100);
      expect(table.entries[0]!.min).toBe(1);
      expect(table.entries[99]!.max).toBe(100);
      const uniqueValues = new Set(table.entries.map((e) => e.value.trim().toLowerCase()));
      expect(uniqueValues.size).toBe(100);
      expect(table.entries.every((e) => e.value.trim().length > 0)).toBe(true);
    }
  });

  it('rolls 2-word meaning pairs with Physical Dice support, clamps out-of-range inputs, and searches tables', () => {
    const act1 = ALL_MEANING_TABLES.find((t) => t.id === 'meaning-actions-1')!;
    const act2 = ALL_MEANING_TABLES.find((t) => t.id === 'meaning-actions-2')!;
    const res = rollMeaningPair(act1, act2, { physicalRolls: [12, 88] });
    expect(res.first.roll).toBe(12);
    expect(res.second.roll).toBe(88);
    expect(res.combined).toBe(`${res.first.value} + ${res.second.value}`);

    // Out-of-range & NaN physical dice clamping
    expect(lookupTableEntry(act1, 0).roll).toBe(1);
    expect(lookupTableEntry(act1, 150).roll).toBe(100);
    expect(lookupTableEntry(act1, Number.NaN).roll).toBe(1);
    expect(rollOnTable(act1, { physicalRoll: 105 }).roll).toBe(100);

    expect(filterMeaningTables(ALL_MEANING_TABLES, 'starship').length).toBeGreaterThanOrEqual(1);
    expect(filterMeaningTables(ALL_MEANING_TABLES, '', 'Core')).toHaveLength(4);
  });

  it('parses messy pasted text and weighted min-max ranges cleanly', () => {
    const plain = parseTableText('\n  Fog \n\n  Spire \n', {
      id: 'c1',
      name: 'Custom',
      category: 'Custom',
    });
    expect(plain.entries).toEqual([
      { min: 1, max: 1, value: 'Fog' },
      { min: 2, max: 2, value: 'Spire' },
    ]);

    const weighted = parseTableText('01-25: Rain\n26-75: Clear\n76-100: Storm', {
      id: 'c2',
      name: 'Weather',
      category: 'Custom',
    });
    expect(weighted.entries).toEqual([
      { min: 1, max: 25, value: 'Rain' },
      { min: 26, max: 75, value: 'Clear' },
      { min: 76, max: 100, value: 'Storm' },
    ]);
  });
});
