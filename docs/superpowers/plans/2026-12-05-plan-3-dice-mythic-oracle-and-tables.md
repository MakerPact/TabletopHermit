# Tabletop Hermit v2 — Plan 3: Dice Roller, Full Mythic-Style Solo Oracle & 45+ Meaning Tables Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the core solo GM-emulation engine on top of Plans 1–2: a complete dice roller (`d4–d100`, `dF`, keep/drop, exploding, presets, history), a full Mythic GME 2e-style Adventure Sheet & Oracle (Chaos Factor modes, Fate Chart, Physical Dice Mode, Event Focus, Scene Check & Adjustments, Weighted 25-slot Threads & Characters lists, Thread Progress Tracks with Flashpoints, and Keyed Scenes), and a comprehensive 49-table offline Meaning & Element Tables Library with custom table import/export.

**Architecture:** Three pure deterministic engines (`src/engine/dice.ts`, `src/engine/oracle.ts`, `src/engine/meaningTables.ts`) backed by modular offline data modules (`src/data/meaningTables/*.ts`, 100 original curated entries per table = 4,900+ prompts). Every oracle, dice, and meaning roll accepts an optional `rng` (or manual `physicalRoll` override in Physical Dice Mode) and emits structured results that Plan 4's Journal can log automatically or on click.

**Tech Stack:** Plan 1 + Plan 2 stack (TypeScript 5.8, React 19, Zustand 5 + Immer, Vitest 3). Zero new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-tabletop-hermit-v2-design.md`

## Global Constraints

1. **Runtime & Toolchain:** Node >= 20, TypeScript 5.8 (`strict: true`, `noUncheckedIndexedAccess: true`), React 19, Vite 6, Zustand 5 + Immer 10, Vitest 3.
2. **100% Offline & Local-First:** Zero runtime CDN requests (PDF.js worker, fonts, dice SVGs, and all 49+ starter/meaning tables must be bundled locally). All user data and audio recordings stay in browser IndexedDB or user-exported `.hermit` files.
3. **Cross-Platform Parity:** Must run identically in modern Chromium/Firefox on Bazzite Linux, Windows 10, and Windows 11 with zero OS-specific native dependencies or terminal servers required for end users.
4. **Pure Serializable State:** No DOM nodes, `File` handles, `Blob` URLs, `MediaStream` objects, or `PDFDocumentProxy` instances may ever be stored inside Zustand `CampaignDocument` state; binary files (images, PDFs, audio clips) are referenced strictly by SHA-256 `BlobHash`.
5. **Single Pointer Math Path:** All canvas dragging and resizing must divide pointer deltas by `viewport.scale` using Pointer Events with `setPointerCapture` so mouse listeners can never leak or stick.
6. **Theme Fidelity:** Support exactly three built-in themes (`discord` default, `light` warm non-white `#ebe8e2`/`#f5f3ef`, `rose`) controlled via CSS custom properties on `document.documentElement[data-theme]`.
7. **Deterministic Pure Engines:** Every random engine (dice, deck shuffle, meaning tables, combiners, procedural generators, Mythic oracle) must accept an optional `rng: () => number = Math.random` parameter so Vitest tests are 100% deterministic.

## Review Focus

1. **Infinite exploding dice (`1d1!`) & extreme counts:** Exploding a 1-sided die or rolling `> 1000` dice must return a clear validation error instead of hanging the browser (pinned in Task 1).
2. **Chaos mode clamping & Physical Dice out-of-range input:** Switching Chaos Mode (`standard` 1–9, `mid` 3–6, `low` 4–5, `none` fixed 5) must clamp the current Chaos Factor into the mode's bounds, and typing `0`, `105`, or `NaN` in Physical Dice Mode must reject/clamp cleanly without producing `undefined` Fate or Meaning results (pinned in Task 2 & Task 4).
3. **Doubles Random Event edge case (`100`):** Rolling `100` on a Fate Check must NEVER trigger a Random Event (only `11, 22, 33, 44, 55, 66, 77, 88, 99` where `digit <= chaosFactor`) (pinned in Task 2).
4. **Weighted Threads / Characters list limits & empty rolls:** Adding an entry up to 3× weight (capped at 25 total weighted slots per Mythic 2e rules) must reflect its exact weight in roll odds, and rolling on an empty list or list with zero active entries must return `null` cleanly instead of rolling `1d0` (pinned in Task 3).
5. **Custom table paste with messy PDF formatting:** Pasting blank lines, leading/trailing spaces, or `01-15: Result` weighted ranges must parse into valid contiguous entries without crashing or dropping entries (pinned in Task 4).

---

## File Structure

- `src/engine/dice.ts`: Dice expression parser & evaluator (`d4–d100`, `dF`, `kh/kl/dh/dl`, exploding `!`, modifiers, comma-separated pools).
- `src/assets/dice/`: Local SVG icons (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`, `dF`).
- `src/engine/oracle.ts`: Pure Mythic-style Oracle engine (Chaos Factor modes, 9×9 Fate Chart, Physical Dice override, Doubles Random Event detection, 1d100 Event Focus table, 1d10 Scene Check & Scene Adjustment table, Weighted 25-slot Threads/Characters roller, Thread Progress Track & Discovery Check).
- `src/data/meaningTables/coreMeaningTables.ts`: 4 core 100-entry tables (`Actions 1`, `Actions 2`, `Descriptions 1`, `Descriptions 2`).
- `src/data/meaningTables/characterTables.ts`: 14 character/social 100-entry element tables (Characters, Character Actions Combat, Character Actions General, Character Appearance, Character Background, Character Conversations, Character Descriptors, Character Identity, Character Motivations, Character Personality, Character Skills, Character Traits & Flaws, Noble House, Names).
- `src/data/meaningTables/worldTables.ts`: 15 world/exploration 100-entry element tables (Adventure Tone, Army Descriptors, Cavern Descriptors, City Descriptors, Civilization Descriptors, Domicile Descriptors, Dungeon Descriptors, Dungeon Traps, Forest Descriptors, Locations, Scavenging Results, Smells, Sounds, Terrain Descriptors, Starship Descriptors).
- `src/data/meaningTables/supernaturalTables.ts`: 16 creature/magic/mystery 100-entry element tables (Alien Species, Animal Actions, Creature Abilities, Creature Descriptors, Cryptic Message, Curses, Gods, Legends, Magic Item Descriptors, Mutation Descriptors, Objects, Plot Twists, Powers, Spell Effects, Undead Descriptors, Visions & Dreams).
- `src/data/meaningTables/index.ts`: Aggregated `ALL_MEANING_TABLES` (49 tables, 4,900+ offline entries) with category tags.
- `src/engine/meaningTables.ts`: Pure Meaning Table lookup, 2-word pair roller (`rollMeaningPair`), Physical Dice lookup (`lookupMeaningEntry`), search/filter helper, and custom table text/JSON parser (`parseTableText`).
- `src/store/slices/soloActions.ts`: Zustand actions for Dice, Oracle, Weighted Lists, Thread Progress, Keyed Scenes, and Custom Tables/Favorites.
- `src/components/panels/DiceRollerPanel.tsx`: Graphical SVG dice UI (`28×28px` buttons, non-overlapping counts), presets, history.
- `src/components/panels/OraclePanel.tsx`: Full Mythic Adventure Sheet UI (Chaos mode & stepper, Physical Dice toggle, Fate Check + Event Focus, Scene Check + Scene Adjustment, Weighted Threads & Characters with Progress Tracks, Keyed Scenes).
- `src/components/panels/MeaningTablesPanel.tsx`: Searchable, categorized 49-table browser with Favorites pin bar, 1-click 2-word Pair Roll, Physical Dice lookup inputs, and Custom Table importer/exporter.

---

### Task 1: Full Dice Engine & Graphical Dice Roller Panel

**Files:**
- Create: `src/engine/dice.ts`, `src/assets/dice/*.svg`
- Create: `src/store/slices/soloActions.ts`
- Modify: `src/store/useCampaignStore.ts`
- Create: `src/components/panels/DiceRollerPanel.tsx`
- Test: `tests/engine/dice.test.ts`

**Interfaces:**
- Consumes: `DiceRollEntry`, `DiceTermResult`, `DicePreset` (`src/types/campaign.ts`), `useCampaignStore`
- Produces:
  - `src/engine/dice.ts`:
    - `evaluateDiceNotation(notation: string, rng?: () => number): { total: number; breakdown: DiceTermResult[]; error: string | null }`
    - `formatDicePool(pool: Record<string, { count: number; mod: number }>): string`
  - Store actions: `recordDiceRoll(entry: DiceRollEntry): void`, `clearDiceHistory(): void`, `addDicePreset(name: string, notation: string): void`, `deleteDicePreset(id: string): void`

- [ ] **Step 1: Write the failing tests (including Review Focus #1)**
```ts
// tests/engine/dice.test.ts
import { describe, it, expect } from 'vitest';
import { evaluateDiceNotation } from '../../src/engine/dice';

describe('evaluateDiceNotation', () => {
  const seq = (vals: number[]) => {
    let i = 0;
    return () => vals[i++ % vals.length]!;
  };

  it('evaluates d4-d100, dF, keep/drop, exploding, modifiers, and comma-separated pools', () => {
    expect(evaluateDiceNotation('2d20kh1', seq([4 / 20, 17 / 20])).total).toBe(18);
    expect(evaluateDiceNotation('4d6dl1', seq([1 / 6, 5 / 6, 3 / 6, 4 / 6])).total).toBe(15);
    expect(evaluateDiceNotation('4dF', seq([0.1, 0.5, 0.9, 0.9])).total).toBe(1);
    expect(evaluateDiceNotation('1d6!', seq([5 / 6, 2 / 6])).total).toBe(9);
    const multi = evaluateDiceNotation('1d100, 2d6+3', seq([0.41, 0.0, 0.5]));
    expect(multi.breakdown.map((b) => b.total)).toEqual([42, 8]);
  });

  it('rejects infinite 1d1! explosions, 0-sided dice, and counts over 1000', () => {
    expect(evaluateDiceNotation('1d1!').error).toMatch(/cannot explode/i);
    expect(evaluateDiceNotation('2d0').error).toMatch(/invalid/i);
    expect(evaluateDiceNotation('1001d6').error).toMatch(/maximum/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/dice.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/engine/dice.ts`, dice SVG assets, store actions, and `DiceRollerPanel.tsx`**
  Copy existing `images/dice/d4..d20.svg` into `src/assets/dice/` and add matching `d100.svg` and `dF.svg`. Implement `evaluateDiceNotation` supporting `(\d*)d(\d+|f)(!)?(kh\d+|kl\d+|dh\d+|dl\d+)?([+-]\d+)?`, capping `count <= 1000`, rejecting exploding `sides <= 1`, and capping explosions at 50 per die. Render `DiceRollerPanel` with cleanly offset count badges, `28×28px` `+/-` controls, quick presets, and roll history.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/dice.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/engine/dice.ts src/assets/dice/ src/store/ src/components/panels/DiceRollerPanel.tsx tests/engine/dice.test.ts
git commit -m "feat: add full TTRPG dice engine and graphical dice roller panel"
```

---

### Task 2: Mythic-Style Oracle Core (Chaos Modes, Fate Chart, Physical Dice Mode, Event Focus & Scene Adjustments)

**Files:**
- Create: `src/engine/oracle.ts`
- Test: `tests/engine/oracleCore.test.ts`

**Interfaces:**
- Consumes: `ChaosMode`, `FateCheckResult`, `WeightedListItem`, `ThreadItem` (`src/types/campaign.ts`)
- Produces:
  - `src/engine/oracle.ts`:
    - `type FateOdds = 'impossible' | 'nearly-impossible' | 'very-unlikely' | 'unlikely' | '50-50' | 'likely' | 'very-likely' | 'nearly-certain' | 'certain'`
    - `clampChaosFactor(cf: number, mode: ChaosMode): number` (`standard`: 1–9, `mid`: 3–6, `low`: 4–5, `none`: 5)
    - `getFateThresholds(odds: FateOdds, chaosFactor: number): { exceptionalYes: number; yes: number; exceptionalNo: number }`
    - `isDoublesRandomEvent(roll: number, chaosFactor: number): boolean`
    - `rollFateCheck(question: string, odds: FateOdds, chaosFactor: number, opts?: { rng?: () => number; physicalRoll?: number }): FateCheckResult`
    - `rollEventFocus(opts?: { rng?: () => number; physicalRoll?: number }): { roll: number; focus: string; needsThread: boolean; needsCharacter: boolean }`
    - `rollSceneCheck(chaosFactor: number, opts?: { rng?: () => number; physicalRoll?: number }): { roll: number; outcome: 'expected' | 'altered' | 'interrupt' }`
    - `rollSceneAdjustment(opts?: { rng?: () => number; physicalRoll?: number }): { roll: number; adjustment: string }`
    - `rollThreadDiscoveryCheck(progressPoints: number, opts?: { rng?: () => number; physicalRoll?: number }): { roll: number; total: number; result: string }`

- [ ] **Step 1: Write the failing tests (including Review Focus #2 & #3)**
```ts
// tests/engine/oracleCore.test.ts
import { describe, it, expect } from 'vitest';
import { clampChaosFactor, getFateThresholds, isDoublesRandomEvent, rollFateCheck, rollEventFocus, rollSceneCheck, rollSceneAdjustment } from '../../src/engine/oracle';

describe('Mythic-style Oracle Core', () => {
  it('clamps Chaos Factor per ChaosMode and enforces valid doubles (never 100)', () => {
    expect(clampChaosFactor(9, 'mid')).toBe(6);
    expect(clampChaosFactor(1, 'low')).toBe(4);
    expect(clampChaosFactor(8, 'none')).toBe(5);

    expect(isDoublesRandomEvent(44, 5)).toBe(true);
    expect(isDoublesRandomEvent(66, 5)).toBe(false);
    expect(isDoublesRandomEvent(100, 9)).toBe(false);
  });

  it('supports Physical Dice Mode lookup with clamping and classifies Fate, Event Focus, and Scene Checks', () => {
    const t = getFateThresholds('50-50', 5);
    expect(t).toEqual({ exceptionalYes: 10, yes: 50, exceptionalNo: 91 });

    const fate = rollFateCheck('Guards nearby?', '50-50', 5, { physicalRoll: 33 });
    expect(fate).toMatchObject({ roll: 33, outcome: 'yes', randomEvent: true });

    const clamped = rollFateCheck('Edge?', '50-50', 5, { physicalRoll: 999 });
    expect(clamped.roll).toBe(100);
    expect(clamped.outcome).toBe('exceptional-no');
    expect(clamped.randomEvent).toBe(false);

    expect(rollEventFocus({ physicalRoll: 15 }).focus).toBeTruthy();
    expect(rollSceneCheck(5, { physicalRoll: 3 })).toEqual({ roll: 3, outcome: 'altered' });
    expect(rollSceneCheck(5, { physicalRoll: 4 })).toEqual({ roll: 4, outcome: 'interrupt' });
    expect(rollSceneAdjustment({ physicalRoll: 1 }).adjustment).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/oracleCore.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/engine/oracle.ts`**
  Include the 9×9 Fate Chart threshold matrix, Event Focus 1d100 table (Remote Event, Ambiguous Event, New NPC, NPC Action, NPC Negative, NPC Positive, Move Toward a Thread, Move Away from a Thread, Close a Thread, PC Negative, PC Positive, Current Context — flagging `needsThread` / `needsCharacter` where relevant), Scene Adjustment 1d10 table (Remove a Character, Add a Character, Reduce/Remove an Activity, Increase an Activity, Remove an Object, Add an Object, Make 2 Adjustments), and Thread Discovery Check (`1d10 + progressPoints` table). Clamp `physicalRoll` safely to `[1, 100]` (or `[1, 10]` for d10 rolls).

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/oracleCore.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/engine/oracle.ts tests/engine/oracleCore.test.ts
git commit -m "feat: implement Mythic-style Oracle core with Chaos modes, Physical Dice, Event Focus, and Scene Adjustments"
```

---

### Task 3: Weighted Threads & Characters Lists, Thread Progress Tracks, Keyed Scenes & Oracle Panel UI

**Files:**
- Modify: `src/engine/oracle.ts` (add weighted 25-slot list engine)
- Modify: `src/store/slices/soloActions.ts`
- Create: `src/components/panels/OraclePanel.tsx`
- Test: `tests/components/oraclePanel.test.tsx`

**Interfaces:**
- Consumes: `OracleState`, `ThreadItem`, `WeightedListItem`, `KeyedScene` (`src/types/campaign.ts`), `oracle.ts`
- Produces:
  - `src/engine/oracle.ts`:
    - `MAX_WEIGHTED_SLOTS = 25`, `MAX_ITEM_WEIGHT = 3`
    - `expandWeightedSlots<T extends WeightedListItem>(items: T[]): T[]` (filters `active === true`, repeats each item `clamp(weight, 1, 3)` times up to 25 slots)
    - `rollWeightedList<T extends WeightedListItem>(items: T[], opts?: { rng?: () => number; physicalRoll?: number }): { roll: number; poolSize: number; item: T } | null`
  - Store actions: `setChaosMode(mode)`, `setChaosFactor(cf)`, `setPhysicalDiceMode(enabled)`, `addThread(text, trackMax?)`, `setThreadWeight(id, weight)`, `stepThreadProgress(id, delta)`, `toggleThreadActive(id)`, `removeThread(id)`, `addCharacter(text, notes?)`, `setCharacterWeight(id, weight)`, `toggleCharacterActive(id)`, `removeCharacter(id)`, `addKeyedScene(trigger, event)`, `toggleKeyedSceneTriggered(id)`, `removeKeyedScene(id)`
  - Component: `OraclePanel`

- [ ] **Step 1: Write the failing tests (including Review Focus #4)**
```tsx
// tests/components/oraclePanel.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { expandWeightedSlots, rollWeightedList } from '../../src/engine/oracle';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Weighted Mythic Lists, Progress Tracks & Keyed Scenes', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Mythic')));

  it('expands active weighted items up to 25 slots, respects weight in rolls, and returns null when empty', () => {
    expect(rollWeightedList([])).toBeNull();
    const items = [
      { id: '1', text: 'Find the Crown', active: true, weight: 3 },
      { id: '2', text: 'Pay Debt', active: true, weight: 1 },
      { id: '3', text: 'Closed Quest', active: false, weight: 3 },
    ];
    expect(expandWeightedSlots(items).map((i) => i.id)).toEqual(['1', '1', '1', '2']);
    expect(rollWeightedList(items, { physicalRoll: 4 })?.item.id).toBe('2');
  });

  it('tracks thread progress with flashpoints and keyed scene triggers in store', () => {
    const store = useCampaignStore.getState();
    const tid = store.addThread('Escape the Citadel', 15);
    store.stepThreadProgress(tid, 5);
    expect(useCampaignStore.getState().campaign.oracle.threads[0]).toMatchObject({ progress: 5, trackMax: 15 });

    const kid = store.addKeyedScene('Enter market', 'Assassin strikes');
    store.toggleKeyedSceneTriggered(kid);
    expect(useCampaignStore.getState().campaign.oracle.keyedScenes[0]?.triggered).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/oraclePanel.test.tsx`
  Expected: FAIL (`expandWeightedSlots` not defined).

- [ ] **Step 3: Implement weighted list helpers, store actions, and `OraclePanel.tsx`**
  Build `OraclePanel` with sub-tabs: **Fate & Scene** (Chaos Mode selector, CF stepper, Physical Dice toggle + manual d100/d10 inputs, Fate Question + 9 odds buttons, Event Focus button, Scene Check + Scene Adjustment button), **Threads** (active/resolved list, `1×/2×/3×` weight pills, optional `10/15/20` Progress Track bar with `+1/+2` & Flashpoint markers, "Roll Random Thread", "Discovery Check"), **Characters** (active/archived list, `1×/2×/3×` weight pills, quick notes, "Roll Random Character"), and **Keyed Scenes** (`Trigger -> Event` checklist).

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/components/oraclePanel.test.tsx && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/engine/oracle.ts src/store/slices/soloActions.ts src/components/panels/OraclePanel.tsx tests/components/oraclePanel.test.tsx
git commit -m "feat: add weighted Mythic Threads/Characters lists, progress tracks, keyed scenes, and OraclePanel"
```

---

### Task 4: Comprehensive 49-Table Offline Meaning & Element Tables Library

**Files:**
- Create: `src/data/meaningTables/coreMeaningTables.ts`
- Create: `src/data/meaningTables/characterTables.ts`
- Create: `src/data/meaningTables/worldTables.ts`
- Create: `src/data/meaningTables/supernaturalTables.ts`
- Create: `src/data/meaningTables/index.ts`
- Create: `src/engine/meaningTables.ts`
- Test: `tests/engine/meaningTables.test.ts`

**Interfaces:**
- Consumes: `RollableTable` (`src/types/campaign.ts`)
- Produces:
  - `src/data/meaningTables/index.ts`: `ALL_MEANING_TABLES: RollableTable[]` (49 tables × 100 original curated entries each: 4 core tables + 45 thematic Element Meaning Tables covering every category listed in Spec §4.3)
  - `src/engine/meaningTables.ts`:
    - `lookupTableEntry(table: RollableTable, roll: number): { roll: number; value: string }`
    - `rollOnTable(table: RollableTable, opts?: { rng?: () => number; physicalRoll?: number }): { tableId: string; tableName: string; roll: number; value: string }`
    - `rollMeaningPair(tableA: RollableTable, tableB: RollableTable, opts?: { rng?: () => number; physicalRolls?: [number, number] }): { combined: string; first: { tableName: string; roll: number; value: string }; second: { tableName: string; roll: number; value: string } }`
    - `parseTableText(rawText: string, opts: { id: string; name: string; category: string }): RollableTable`
    - `filterMeaningTables(tables: RollableTable[], query: string, category?: string): RollableTable[]`

- [ ] **Step 1: Write the failing tests (including Review Focus #2 & #5)**
```ts
// tests/engine/meaningTables.test.ts
import { describe, it, expect } from 'vitest';
import { ALL_MEANING_TABLES } from '../../src/data/meaningTables';
import { rollMeaningPair, parseTableText, filterMeaningTables } from '../../src/engine/meaningTables';

describe('49-Table Offline Meaning Library & Custom Parser', () => {
  it('bundles all 49 core + element meaning tables with exactly 100 non-empty entries each', () => {
    expect(ALL_MEANING_TABLES.length).toBeGreaterThanOrEqual(49);
    const ids = new Set<string>();
    for (const table of ALL_MEANING_TABLES) {
      expect(ids.has(table.id)).toBe(false);
      ids.add(table.id);
      expect(table.entries).toHaveLength(100);
      expect(table.entries[0]!.min).toBe(1);
      expect(table.entries[99]!.max).toBe(100);
      expect(table.entries.every((e) => e.value.trim().length > 0)).toBe(true);
    }
  });

  it('rolls 2-word meaning pairs with Physical Dice support and searches tables by name/category', () => {
    const act1 = ALL_MEANING_TABLES.find((t) => t.id === 'meaning-actions-1')!;
    const act2 = ALL_MEANING_TABLES.find((t) => t.id === 'meaning-actions-2')!;
    const res = rollMeaningPair(act1, act2, { physicalRolls: [12, 88] });
    expect(res.first.roll).toBe(12);
    expect(res.second.roll).toBe(88);
    expect(res.combined).toBe(`${res.first.value} + ${res.second.value}`);

    expect(filterMeaningTables(ALL_MEANING_TABLES, 'starship').length).toBeGreaterThanOrEqual(1);
  });

  it('parses messy pasted text and weighted min-max ranges cleanly', () => {
    const plain = parseTableText('\n  Fog \n\n  Spire \n', { id: 'c1', name: 'Custom', category: 'Custom' });
    expect(plain.entries).toEqual([
      { min: 1, max: 1, value: 'Fog' },
      { min: 2, max: 2, value: 'Spire' },
    ]);

    const weighted = parseTableText('01-25: Rain\n26-75: Clear\n76-100: Storm', { id: 'c2', name: 'Weather', category: 'Custom' });
    expect(weighted.entries).toEqual([
      { min: 1, max: 25, value: 'Rain' },
      { min: 26, max: 75, value: 'Clear' },
      { min: 76, max: 100, value: 'Storm' },
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/meaningTables.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement the 4 categorized offline table files (`core`, `character`, `world`, `supernatural`) and `src/engine/meaningTables.ts`**
  Author 49 complete, original, evocative 100-entry tables (using a concise helper `makeD100Table(id, name, category, words: readonly string[])` so each file stays readable and clean while guaranteeing `1..100` coverage). Implement `lookupTableEntry` (clamping out-of-range rolls safely), `rollOnTable`, `rollMeaningPair`, `parseTableText`, and `filterMeaningTables`.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/meaningTables.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/data/meaningTables/ src/engine/meaningTables.ts tests/engine/meaningTables.test.ts
git commit -m "feat: bundle 49 offline Meaning & Element tables (4,900+ entries) and custom table parser"
```

---

### Task 5: Meaning Tables Browser UI, Favorites, Custom Table Importer & Shell Mounting

**Files:**
- Create: `src/components/panels/MeaningTablesPanel.tsx`
- Modify: `src/store/slices/soloActions.ts`
- Modify: `src/components/Shell.tsx`
- Test: `tests/components/meaningTablesPanel.test.tsx`

**Interfaces:**
- Consumes: `ALL_MEANING_TABLES`, `rollMeaningPair`, `parseTableText`, `filterMeaningTables`, `useCampaignStore`
- Produces:
  - Store actions: `addCustomTable(table: RollableTable): void`, `deleteCustomTable(id: string): void`, `toggleFavoriteTable(tableId: string): void`, `importTablePackJson(jsonText: string): number`
  - Component: `MeaningTablesPanel` (search box, category filter chips, pinned Favorites bar, 1-click "Roll Actions Pair" & "Roll Descriptions Pair" hero buttons, click any Element table to roll a 2-word pair from that table, Physical Dice manual d100+d100 inputs when Physical Dice Mode is active, and "+ Custom Table / Import JSON Pack" drawer).

- [ ] **Step 1: Write the failing test**
```tsx
// tests/components/meaningTablesPanel.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { MeaningTablesPanel } from '../../src/components/panels/MeaningTablesPanel';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('MeaningTablesPanel', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Tables UI')));

  it('filters the 49+ tables by search text and rolls a 2-word meaning pair on click', () => {
    render(<MeaningTablesPanel />);
    const search = screen.getByPlaceholderText(/search 49\+ tables/i);
    fireEvent.change(search, { target: { value: 'Dungeon Traps' } });
    const btn = screen.getByRole('button', { name: /dungeon traps/i });
    fireEvent.click(btn);
    expect(screen.getByTestId('meaning-roll-result')).toHaveTextContent(/\+/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/meaningTablesPanel.test.tsx`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `MeaningTablesPanel.tsx`, custom table store actions, and mount `Dice`, `Oracle`, and `Meaning Tables` tabs in `Shell.tsx`**
  Wire `DiceRollerPanel`, `OraclePanel`, and `MeaningTablesPanel` into `Shell`'s right drawer tabs. Include a cross-panel shortcut in `OraclePanel`'s Random Event banner to immediately roll an `Actions 1 + 2` Meaning Pair.

- [ ] **Step 4: Run full Plans 1–3 test suite & build**
  Run: `npx vitest run && npx tsc --noEmit && npm run build`
  Expected: All tests PASS, 0 TS errors, production PWA bundle builds offline cleanly.

- [ ] **Step 5: Commit**
```bash
git add src/components/panels/MeaningTablesPanel.tsx src/store/slices/soloActions.ts src/components/Shell.tsx tests/components/meaningTablesPanel.test.tsx
git commit -m "feat: complete Plan 3 Meaning Tables browser, favorites, custom importer, and Oracle UI"
```
