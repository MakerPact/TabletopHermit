import { describe, it, expect } from 'vitest';
import { NAME_PART_TABLES, BUILTIN_COMBINERS } from '../../src/data/nameTables';
import { rollCombiner } from '../../src/engine/combiners';
import {
  generateQuickNpc,
  generateDungeonRoom,
  generateHexRegion,
  generatePlotHook,
} from '../../src/engine/proceduralGenerators';

describe('2xd100 Name Combiners & Procedural Solo Generators', () => {
  it('rolls 2xd100 prefix+suffix names with exact roll breakdown and optional separator override', () => {
    expect(BUILTIN_COMBINERS.length).toBeGreaterThanOrEqual(8);
    expect(NAME_PART_TABLES.length).toBeGreaterThanOrEqual(16);
    for (const t of NAME_PART_TABLES) expect(t.entries).toHaveLength(100);

    const fantasy = BUILTIN_COMBINERS.find((c) => c.id === 'combiner-fantasy-name')!;
    const withHyphen = rollCombiner(fantasy, NAME_PART_TABLES, {
      physicalRolls: [42, 87],
      separatorOverride: '-',
    });
    const joined = rollCombiner(fantasy, NAME_PART_TABLES, {
      physicalRolls: [42, 87],
      separatorOverride: '',
    });
    expect(withHyphen.parts.map((p) => p.roll)).toEqual([42, 87]);
    expect(withHyphen.combined).toBe(`${withHyphen.parts[0]!.value}-${withHyphen.parts[1]!.value}`);
    expect(joined.combined).toBe(`${joined.parts[0]!.value}${joined.parts[1]!.value}`);
  });

  it('deterministically generates Quick NPC, Dungeon Room, Hex Region, and Plot Hook prompts', () => {
    const fixed = () => 0.25;
    expect(generateQuickNpc(fixed)).toMatchObject({
      name: expect.any(String),
      appearance: expect.any(String),
      personality: expect.any(String),
      motivation: expect.any(String),
      conversation: expect.any(String),
      summary: expect.any(String),
    });
    expect(generateDungeonRoom(fixed)).toMatchObject({
      roomType: expect.any(String),
      exits: expect.any(String),
      feature: expect.any(String),
      hazard: expect.any(String),
      summary: expect.any(String),
    });
    expect(generateHexRegion(fixed)).toMatchObject({
      terrain: expect.any(String),
      weather: expect.any(String),
      landmark: expect.any(String),
      encounter: expect.any(String),
      summary: expect.any(String),
    });
    expect(generatePlotHook(fixed)).toMatchObject({
      patron: expect.any(String),
      objective: expect.any(String),
      complication: expect.any(String),
      summary: expect.any(String),
    });
  });
});
