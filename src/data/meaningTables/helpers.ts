import type { RollableTable } from '../../types/campaign';

/**
 * Builds a validated 1..100 offline RollableTable from an array of 100 unique,
 * non-empty strings. Throws immediately on count mismatch, blanks, or duplicates.
 */
export function makeD100Table(
  id: string,
  name: string,
  category: string,
  words: readonly string[],
): RollableTable {
  if (words.length !== 100) {
    throw new Error(`Table "${id}" must have exactly 100 entries, got ${words.length}`);
  }
  const seen = new Set<string>();
  const entries = words.map((raw, idx) => {
    const value = raw.trim();
    if (!value) {
      throw new Error(`Table "${id}" has an empty entry at index ${idx + 1}`);
    }
    const key = value.toLowerCase();
    if (seen.has(key)) {
      throw new Error(`Table "${id}" has duplicate entry "${value}" at index ${idx + 1}`);
    }
    seen.add(key);
    return { min: idx + 1, max: idx + 1, value };
  });

  return {
    id,
    name,
    category,
    entries,
  };
}
