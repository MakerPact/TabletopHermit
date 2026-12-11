import type { RollableTable } from '../../types/campaign';
import { CORE_MEANING_TABLES } from './coreMeaningTables';
import { CHARACTER_MEANING_TABLES } from './characterTables';
import { WORLD_MEANING_TABLES } from './worldTables';
import { SUPERNATURAL_MEANING_TABLES } from './supernaturalTables';

export {
  CORE_MEANING_TABLES,
  CHARACTER_MEANING_TABLES,
  WORLD_MEANING_TABLES,
  SUPERNATURAL_MEANING_TABLES,
};

export const MEANING_TABLE_CATEGORIES: readonly string[] = [
  'All',
  'Core',
  'Character',
  'World',
  'Supernatural',
  'Custom',
];

/**
 * Aggregated offline library of all 49 bundled Meaning & Element Tables
 * (4 core tables + 45 thematic Element Meaning Tables = 4,900 curated prompts).
 */
export const ALL_MEANING_TABLES: readonly RollableTable[] = [
  ...CORE_MEANING_TABLES,
  ...CHARACTER_MEANING_TABLES,
  ...WORLD_MEANING_TABLES,
  ...SUPERNATURAL_MEANING_TABLES,
];
