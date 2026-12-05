# Tabletop Hermit v2 — Plan 4: Procedural Solo Generators, Progress Clocks, Expandable Story Workspace & Mic Audio Recorder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete Tabletop Hermit v2 with a full procedural Solo Generator suite (2×d100 Prefix+Suffix Name Combiners across 8 genres, Quick NPC, Dungeon Room, Hex/Wilderness Crawler, and Plot Hook generators), visual Progress Clocks/Counters (sidebar + canvas-pinned), an expandable Split-View Story Writing Workspace with `solo-oracle`-style Auto-Log toggle, and a local Microphone Audio Recorder (Voice Journal) saved in IndexedDB and `.hermit` archives.

**Architecture:** Pure deterministic generator modules (`src/engine/combiners.ts`, `src/engine/proceduralGenerators.ts`) build directly on Plan 3's 49-table library plus dedicated 100×100 name syllable/word tables (`src/data/nameTables.ts`). An isolated `src/audio/micRecorder.ts` controller wraps `navigator.mediaDevices.getUserMedia` + `MediaRecorder` + Web Audio `AnalyserNode` with guaranteed stream track teardown and saves compressed audio bytes through Plan 1's SHA-256 `blobStore` so voice recordings survive reloads and export cleanly inside `.hermit` ZIP files.

**Tech Stack:** Plan 1–3 stack + Browser native `MediaRecorder` / `Web Audio API` (zero extra npm dependencies, 100% offline on Bazzite, Windows 10, Windows 11).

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

1. **Microphone permission denied / missing mic hardware / unsupported MIME type:** Clicking Record when mic permission is denied, no mic exists, or `audio/webm;codecs=opus` is unsupported (e.g., Firefox vs Chromium on Bazzite/Windows) must fall back through supported MIME types, display an actionable non-crashing error banner, and stop all `MediaStreamTrack`s (pinned in Task 4).
2. **Component unmount or campaign switch while recording:** Closing the drawer or switching campaigns mid-recording must stop the `MediaRecorder`, release the OS microphone indicator immediately (`track.stop()`), and never leak active mic streams (pinned in Task 4).
3. **Deleting an audio clip or journal scene:** Deleting an `AudioClip` must remove its reference from `campaign.audioClips` and any `JournalEntry.audioClipIds` cleanly without leaving broken audio players (pinned in Task 5).
4. **Auto-Log toggle creating an entry when the journal is empty:** Enabling Auto-Log and rolling a Fate Check or Dice Roll before the user has manually created Scene 1 must automatically create Scene 1 instead of silently dropping the log line (pinned in Task 3).
5. **Journal Markdown/Text export with special characters & audio clip links:** Exporting a journal containing quotes, multiline prose, audio clip metadata, or zero entries must always produce valid UTF-8 Markdown / plain text without throwing (pinned in Task 3).

---

## File Structure

- `src/data/nameTables.ts`: 16 curated 100-entry prefix/suffix tables + 8 built-in `2×d100` `CombinerTemplate`s (Fantasy Names, Sci-Fi Names, Modern/Noir Names, Tavern/Inn Names, Town/Settlement Names, Starship Names, Faction/Guild Names, Magic Relic Names).
- `src/engine/combiners.ts`: Pure 2+ column Combiner roller (`rollCombiner`) returning joined result (`Ri-hon` or `Rihon`) + exact per-table d100 roll breakdown.
- `src/engine/proceduralGenerators.ts`: Pure `rollalone`-inspired solo generators (`generateQuickNpc`, `generateDungeonRoom`, `generateHexRegion`, `generatePlotHook`) leveraging Plan 3's 49 Meaning Tables + `nameTables`.
- `src/components/panels/GeneratorsPanel.tsx`: One-click 2×d100 Name/Story Combiner grid (with hyphen/join toggle, Physical Dice support, Custom Combiner builder) + Quick NPC / Dungeon Room / Hex Region / Plot Hook cards with 1-click **"Add to Characters"**, **"Add to Threads"**, **"Drop Sticky Note on Map"**, and **"Log to Journal"**.
- `src/components/canvas/CanvasClockItem.tsx` & `src/components/panels/TrackersPanel.tsx`: Visual `4/6/8/10/12`-segment SVG Progress Clocks & numeric Counters (sidebar + canvas-pinned).
- `src/engine/journal.ts`: Pure callout formatters (`formatRollForJournal`, `formatFateForJournal`, `formatMeaningForJournal`, `formatCombinerForJournal`, `formatGeneratorForJournal`, `exportJournalMarkdown`, `exportJournalPlainText`).
- `src/audio/micRecorder.ts`: Browser `MediaRecorder` + `AnalyserNode` wrapper (`selectSupportedAudioMimeType`, `MicRecorderController`) with Pause/Resume/Stop, live RMS level callback, and guaranteed `MediaStreamTrack` cleanup.
- `src/components/VoiceRecorderBar.tsx`: Compact Record / Pause / Stop bar with live timer, audio level meter, mic selector, error banner, and inline `AudioClip` player list (play/scrub/rename/download/delete).
- `src/components/panels/JournalPanel.tsx`: Expandable Story Writing Workspace (Compact Sidebar ↔ Split-View Story Editor), Scene manager, **Auto-Log toggle**, inline attached Voice Clips per scene, search/tag filter, and `.md`/`.txt` export.

---

### Task 1: `2×d100` Name Combiners & Procedural Solo Generators (`NPC`, `Dungeon`, `Hex`, `Plot Hook`)

**Files:**
- Create: `src/data/nameTables.ts`
- Create: `src/engine/combiners.ts`
- Create: `src/engine/proceduralGenerators.ts`
- Create: `src/components/panels/GeneratorsPanel.tsx`
- Modify: `src/store/slices/soloActions.ts`
- Test: `tests/engine/generators.test.ts`

**Interfaces:**
- Consumes: `RollableTable`, `CombinerTemplate` (`src/types/campaign.ts`), `ALL_MEANING_TABLES` (`src/data/meaningTables`), `rollOnTable` (`src/engine/meaningTables.ts`), `useCampaignStore`
- Produces:
  - `src/data/nameTables.ts`: `NAME_PART_TABLES: RollableTable[]` (16 × 100 entries), `BUILTIN_COMBINERS: CombinerTemplate[]` (8 built-in 2×d100 combiners)
  - `src/engine/combiners.ts`: `rollCombiner(template: CombinerTemplate, allTables: RollableTable[], opts?: { rng?: () => number; physicalRolls?: number[]; separatorOverride?: string }): { combined: string; parts: Array<{ tableName: string; roll: number; value: string }> }`
  - `src/engine/proceduralGenerators.ts`:
    - `generateQuickNpc(rng?: () => number): { name: string; appearance: string; personality: string; motivation: string; conversation: string; summary: string }`
    - `generateDungeonRoom(rng?: () => number): { roomType: string; exits: string; feature: string; hazard: string; summary: string }`
    - `generateHexRegion(rng?: () => number): { terrain: string; weather: string; landmark: string; encounter: string; summary: string }`
    - `generatePlotHook(rng?: () => number): { patron: string; objective: string; complication: string; summary: string }`
  - Store actions: `addCustomCombiner(tpl: CombinerTemplate): void`, `deleteCustomCombiner(id: string): void`

- [ ] **Step 1: Write the failing tests**
```ts
// tests/engine/generators.test.ts
import { describe, it, expect } from 'vitest';
import { NAME_PART_TABLES, BUILTIN_COMBINERS } from '../../src/data/nameTables';
import { rollCombiner } from '../../src/engine/combiners';
import { generateQuickNpc, generateDungeonRoom, generateHexRegion, generatePlotHook } from '../../src/engine/proceduralGenerators';

describe('2xd100 Name Combiners & Procedural Solo Generators', () => {
  it('rolls 2xd100 prefix+suffix names with exact roll breakdown and optional separator override', () => {
    expect(BUILTIN_COMBINERS.length).toBeGreaterThanOrEqual(8);
    for (const t of NAME_PART_TABLES) expect(t.entries).toHaveLength(100);

    const fantasy = BUILTIN_COMBINERS.find((c) => c.id === 'combiner-fantasy-name')!;
    const withHyphen = rollCombiner(fantasy, NAME_PART_TABLES, { physicalRolls: [42, 87], separatorOverride: '-' });
    const joined = rollCombiner(fantasy, NAME_PART_TABLES, { physicalRolls: [42, 87], separatorOverride: '' });
    expect(withHyphen.parts.map((p) => p.roll)).toEqual([42, 87]);
    expect(withHyphen.combined).toBe(`${withHyphen.parts[0]!.value}-${withHyphen.parts[1]!.value}`);
    expect(joined.combined).toBe(`${joined.parts[0]!.value}${joined.parts[1]!.value}`);
  });

  it('deterministically generates Quick NPC, Dungeon Room, Hex Region, and Plot Hook prompts', () => {
    const fixed = () => 0.25;
    expect(generateQuickNpc(fixed)).toMatchObject({ name: expect.any(String), motivation: expect.any(String) });
    expect(generateDungeonRoom(fixed)).toMatchObject({ roomType: expect.any(String), hazard: expect.any(String) });
    expect(generateHexRegion(fixed)).toMatchObject({ terrain: expect.any(String), landmark: expect.any(String) });
    expect(generatePlotHook(fixed)).toMatchObject({ patron: expect.any(String), complication: expect.any(String) });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/generators.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `nameTables.ts`, `combiners.ts`, `proceduralGenerators.ts`, and `GeneratorsPanel.tsx`**
  Include crisp 100-entry syllable/word lists (including `Ri` and `hon` style syllables for Fantasy/Sci-Fi names) across all 8 built-in combiners. In `GeneratorsPanel`, render 1-click generator cards with hyphen/no-hyphen toggle (`Ri-hon` ↔ `Rihon`), exact `[42: Ri] + [87: hon]` roll chips, Custom Combiner Builder, and one-click integration buttons: **"Add NPC to Characters"** (calls Plan 3's `addCharacter`), **"Add Quest to Threads"** (calls Plan 3's `addThread`), **"Drop Sticky Note on Map"** (calls Plan 1's `addStickyNote` at viewport center), and **"Log to Journal"**.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/generators.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/data/nameTables.ts src/engine/combiners.ts src/engine/proceduralGenerators.ts src/components/panels/GeneratorsPanel.tsx src/store/slices/soloActions.ts tests/engine/generators.test.ts
git commit -m "feat: add 2xd100 Name Combiners and procedural NPC/Dungeon/Hex/Plot solo generators"
```

---

### Task 2: Progress Clocks & Numeric Trackers (Sidebar + Canvas-Pinned)

**Files:**
- Create: `src/components/canvas/CanvasClockItem.tsx`
- Create: `src/components/panels/TrackersPanel.tsx`
- Modify: `src/store/slices/soloActions.ts`
- Modify: `src/components/TabletopAssetsLayer.tsx`
- Test: `tests/components/trackers.test.tsx`

**Interfaces:**
- Consumes: `ClockTracker` (`src/types/campaign.ts`), `useCampaignStore`, `useCanvasDrag`
- Produces:
  - Store actions:
    - `addTracker(opts: { name: string; kind: 'clock' | 'counter'; segments?: number; max?: number; color?: string; pinnedToCanvas?: boolean }): string`
    - `stepTracker(id: string, delta: number): void`
    - `toggleTrackerPinToCanvas(id: string): void`
    - `deleteTracker(id: string): void`
  - Components: `TrackersPanel`, `CanvasClockItem` (SVG segmented clock `4/6/8/10/12` + counter badge draggable on the infinite canvas)

- [ ] **Step 1: Write the failing test**
```tsx
// tests/components/trackers.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Progress Clocks & Trackers', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Trackers')));

  it('clamps clock fill to [0, segments] and pins/unpins clocks to the canvas', () => {
    const store = useCampaignStore.getState();
    const id = store.addTracker({ name: 'Alert Level', kind: 'clock', segments: 6 });
    store.stepTracker(id, 10);
    expect(useCampaignStore.getState().campaign.trackers[0]!.filled).toBe(6);
    store.stepTracker(id, -10);
    expect(useCampaignStore.getState().campaign.trackers[0]!.filled).toBe(0);

    store.toggleTrackerPinToCanvas(id);
    expect(useCampaignStore.getState().campaign.trackers[0]!.pinnedToCanvas).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/trackers.test.tsx`
  Expected: FAIL (`addTracker` not defined).

- [ ] **Step 3: Implement tracker store actions, `CanvasClockItem.tsx`, `TrackersPanel.tsx`, and mount pinned items in `TabletopAssetsLayer.tsx`**
  Render SVG wedge clocks (`4/6/8/10/12`) where left-click fills `+1`, right-click removes `-1`, plus explicit `-`/`+` buttons and a "Pin to Table" toggle.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/components/trackers.test.tsx && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/store/slices/soloActions.ts src/components/canvas/CanvasClockItem.tsx src/components/panels/TrackersPanel.tsx src/components/TabletopAssetsLayer.tsx tests/components/trackers.test.tsx
git commit -m "feat: add visual Progress Clocks and Counters (sidebar and canvas-pinned)"
```

---

### Task 3: Expandable Story Writing Workspace & Auto-Log Journal Engine

**Files:**
- Create: `src/engine/journal.ts`
- Create: `src/components/panels/JournalPanel.tsx`
- Modify: `src/store/slices/soloActions.ts`
- Test: `tests/engine/journal.test.ts`

**Interfaces:**
- Consumes: `JournalEntry`, `AudioClip`, `DiceRollEntry`, `FateCheckResult` (`src/types/campaign.ts`), `useCampaignStore`
- Produces:
  - `src/engine/journal.ts`:
    - `formatRollForJournal(entry: DiceRollEntry): string`
    - `formatFateForJournal(question: string, result: FateCheckResult): string`
    - `formatMeaningForJournal(tableA: string, tableB: string, combined: string, rolls: [number, number]): string`
    - `formatCombinerForJournal(templateName: string, combined: string, parts: Array<{ roll: number; value: string }>): string`
    - `exportJournalMarkdown(campaignName: string, entries: JournalEntry[], audioClips?: AudioClip[]): string`
    - `exportJournalPlainText(campaignName: string, entries: JournalEntry[]): string`
  - Store actions:
    - `setAutoLogEnabled(enabled: boolean): void`
    - `addJournalEntry(opts: { title?: string; body?: string; sceneNumber?: number; tags?: string[] }): string`
    - `appendToActiveJournal(line: string): void` (auto-creates `Scene 1` if `campaign.journal` is empty!)
    - `updateJournalEntry(id: string, patch: Partial<JournalEntry>): void`
    - `deleteJournalEntry(id: string): void`

- [ ] **Step 1: Write the failing tests (including Review Focus #4 & #5)**
```ts
// tests/engine/journal.test.ts
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { exportJournalMarkdown, formatCombinerForJournal } from '../../src/engine/journal';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Story Journal & Auto-Log', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Solo Chronicle')));

  it('auto-creates Scene 1 when appendToActiveJournal is called on an empty journal', () => {
    expect(useCampaignStore.getState().campaign.journal).toHaveLength(0);
    useCampaignStore.getState().appendToActiveJournal('> **Fate:** Yes (33)');
    const entries = useCampaignStore.getState().campaign.journal;
    expect(entries).toHaveLength(1);
    expect(entries[0]!.sceneNumber).toBe(1);
    expect(entries[0]!.body).toContain('> **Fate:** Yes (33)');
  });

  it('exports valid UTF-8 Markdown even when empty or containing quotes, newlines, and audio metadata', () => {
    expect(formatCombinerForJournal('Fantasy Name', 'Ri-hon', [{ roll: 42, value: 'Ri' }, { roll: 87, value: 'hon' }]))
      .toBe('**Fantasy Name:** Ri-hon (`[42: Ri]` + `[87: hon]`)');
    expect(exportJournalMarkdown('Empty', [])).toContain('# Empty');

    const md = exportJournalMarkdown('Mythic "Tower"', [
      { id: 'j1', timestamp: 1700000000000, sceneNumber: 1, title: 'Opening', body: 'Line 1\nLine 2', tags: ['intro'], audioClipIds: ['a1'] },
    ], [
      { id: 'a1', title: 'Scene 1 Narration', blobHash: 'e'.repeat(64), mimeType: 'audio/webm', durationMs: 12500, createdAt: 1700000000000 },
    ]);
    expect(md).toContain('## Scene 1 — Opening');
    expect(md).toContain('Scene 1 Narration (0:12)');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/journal.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/engine/journal.ts`, journal store actions, and `JournalPanel.tsx`**
  Add an **Expand / Split-View** toggle button in `JournalPanel` that widens the story editor to ~45% of the viewport for comfortable long-form solo fiction writing alongside the tabletop. Include the **Auto-Log Rolls & Oracle** toggle (`campaign.journalAutoLog`), Scene selector + "+ New Scene" button (increments `oracle.sceneCount`), tag/search filter, and 1-click **Export `.md`** & **Export `.txt`** downloads. Wire `recordDiceRoll` and `recordOracleHistory` to automatically call `appendToActiveJournal` when `campaign.journalAutoLog` is `true`.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/journal.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/engine/journal.ts src/store/slices/soloActions.ts src/components/panels/JournalPanel.tsx tests/engine/journal.test.ts
git commit -m "feat: add expandable Story Writing Workspace, Auto-Log toggle, and Markdown/text export"
```

---

### Task 4: Microphone Audio Recorder Controller (`MediaRecorder` + SHA-256 Blob Storage)

**Files:**
- Create: `src/audio/micRecorder.ts`
- Modify: `src/store/slices/soloActions.ts`
- Test: `tests/audio/micRecorder.test.ts`

**Interfaces:**
- Consumes: `AudioClip`, `BlobHash` (`src/types/campaign.ts`), `putBlob` (`src/storage/blobStore.ts`)
- Produces:
  - `src/audio/micRecorder.ts`:
    - `PREFERRED_AUDIO_MIMES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']`
    - `selectSupportedAudioMimeType(isTypeSupported?: (mime: string) => boolean): string`
    - `formatDurationMs(ms: number): string`
    - `class MicRecorderController`:
      - `start(opts?: { deviceId?: string; onLevel?: (level01: number) => void }): Promise<void>`
      - `pause(): void`
      - `resume(): void`
      - `stop(): Promise<{ bytes: Uint8Array; mimeType: string; durationMs: number }>`
      - `dispose(): void` (guarantees `stream.getTracks().forEach(t => t.stop())` and closes `AudioContext`)
  - Store actions:
    - `addAudioClip(opts: { title: string; blobHash: BlobHash; mimeType: string; durationMs: number; attachToJournalEntryId?: string }): string`
    - `renameAudioClip(id: string, title: string): void`
    - `deleteAudioClip(id: string): void` (removes from `campaign.audioClips` AND strips `id` from every `JournalEntry.audioClipIds`)

- [ ] **Step 1: Write the failing tests (including Review Focus #1, #2 & #3)**
```ts
// tests/audio/micRecorder.test.ts
import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { selectSupportedAudioMimeType, formatDurationMs, MicRecorderController } from '../../src/audio/micRecorder';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('MicRecorderController & AudioClip store actions', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Voice')));

  it('selects the first supported audio MIME type and formats durations cleanly', () => {
    expect(selectSupportedAudioMimeType((m) => m === 'audio/ogg;codecs=opus')).toBe('audio/ogg;codecs=opus');
    expect(selectSupportedAudioMimeType(() => false)).toBe('');
    expect(formatDurationMs(65400)).toBe('1:05');
  });

  it('releases all MediaStream tracks on dispose and surfaces permission errors cleanly', async () => {
    const stopTrack = vi.fn();
    const fakeStream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;
    const ctrl = new MicRecorderController({
      getUserMedia: vi.fn().mockRejectedValueOnce(Object.assign(new Error('Denied'), { name: 'NotAllowedError' }))
        .mockResolvedValueOnce(fakeStream),
    });

    await expect(ctrl.start()).rejects.toThrow(/microphone permission denied/i);

    // Verify dispose stops tracks cleanly even if MediaRecorder isn't active
    ctrl.attachStreamForTest(fakeStream);
    ctrl.dispose();
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it('attaches audio clips to journal entries and removes dangling references when deleted', () => {
    const store = useCampaignStore.getState();
    const jid = store.addJournalEntry({ title: 'Scene 1', body: 'Voice note' });
    const cid = store.addAudioClip({ title: 'Take 1', blobHash: 'f'.repeat(64), mimeType: 'audio/webm', durationMs: 8000, attachToJournalEntryId: jid });
    expect(useCampaignStore.getState().campaign.journal[0]!.audioClipIds).toEqual([cid]);

    store.deleteAudioClip(cid);
    expect(useCampaignStore.getState().campaign.audioClips).toHaveLength(0);
    expect(useCampaignStore.getState().campaign.journal[0]!.audioClipIds).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/audio/micRecorder.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/audio/micRecorder.ts` and AudioClip store actions**
  Translate `NotAllowedError` / `NotFoundError` / missing `navigator.mediaDevices` into clear user-facing errors ("Microphone permission denied...", "No microphone detected..."). Accumulate `ondataavailable` chunks into a `Uint8Array` on `stop()`, track elapsed duration excluding paused time, compute live normalized audio level `[0..1]` via `AnalyserNode`, and guarantee `dispose()` stops every track and disconnects the `AudioContext`.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/audio/micRecorder.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/audio/micRecorder.ts src/store/slices/soloActions.ts tests/audio/micRecorder.test.ts
git commit -m "feat: add offline MediaRecorder microphone controller and AudioClip persistence"
```

---

### Task 5: Voice Recorder UI, Final Full-App Assembly & Documentation

**Files:**
- Create: `src/components/VoiceRecorderBar.tsx`
- Modify: `src/components/panels/JournalPanel.tsx` (embed `VoiceRecorderBar` + inline `<audio>` players for each scene's `audioClipIds` via `useBlobUrl`)
- Modify: `src/components/Shell.tsx`, `src/App.tsx` (mount all right-drawer tabs: `Dice`, `Oracle`, `Tables`, `Generators`, `Decks`, `Sheets`, `Trackers`, `Journal` + quick Mic Record indicator in top toolbar)
- Modify: `README.md` (1-click PWA install guide for Bazzite, Windows 10, Windows 11; `.hermit` portable save/backup guide; feature overview)
- Test: `tests/components/voiceJournalIntegration.test.tsx`

**Interfaces:**
- Consumes: `MicRecorderController`, `formatDurationMs` (`src/audio/micRecorder.ts`), `putBlob` (`src/storage/blobStore.ts`), `useBlobUrl` (`src/storage/blobUrlCache.ts`), `useCampaignStore`, `GeneratorsPanel`, `TrackersPanel`, `JournalPanel`
- Produces: Complete integrated Tabletop Hermit v2 application across all 4 plans.

- [ ] **Step 1: Write the failing test**
```tsx
// tests/components/voiceJournalIntegration.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from '../../src/App';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Full Tabletop Hermit v2 Shell Integration', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Full Integration')));

  it('mounts all solo TTRPG right-drawer tabs including Oracle, Tables, Generators, Decks, Sheets, Trackers, and Journal with Voice Recorder', () => {
    render(<App />);
    for (const label of [/dice/i, /oracle/i, /tables/i, /generators/i, /decks/i, /sheets/i, /trackers/i, /journal/i]) {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/voiceJournalIntegration.test.tsx`
  Expected: FAIL (missing `Generators`, `Trackers`, `Journal` tabs).

- [ ] **Step 3: Implement `VoiceRecorderBar.tsx`, wire into `JournalPanel.tsx`, assemble all tabs in `Shell.tsx`, and update `README.md`**
  In `VoiceRecorderBar`, provide **Record** / **Pause** / **Resume** / **Stop** controls, live `mm:ss` timer, animated volume bar, mic selector dropdown, clean error banner, and automatic `dispose()` in `useEffect` cleanup (and when active `campaign.id` changes). When stopped, hash & store the audio bytes via `putBlob` and call `addAudioClip` attached to the active Journal scene (auto-creating Scene 1 if empty). Render each clip with an inline `<audio controls src={blobUrl} />`, editable title, duration badge, download button (`.webm`/`.ogg`), and delete button.

- [ ] **Step 4: Run complete Plans 1–4 verification suite & offline PWA build check**
  Run: `npx vitest run && npx tsc --noEmit && npm run build`
  Expected: Every unit & component test across Plans 1, 2, 3, and 4 PASSES, 0 TypeScript errors, `dist/` builds cleanly with zero external CDN URLs (`grep -rn "cdnjs" dist/ || true` returns empty).

- [ ] **Step 5: Commit**
```bash
git add src/components/VoiceRecorderBar.tsx src/components/panels/JournalPanel.tsx src/components/Shell.tsx src/App.tsx README.md tests/components/voiceJournalIntegration.test.tsx
git commit -m "feat: complete Plan 4 Voice Journal recorder, full Solo TTRPG Shell assembly, and docs"
```
