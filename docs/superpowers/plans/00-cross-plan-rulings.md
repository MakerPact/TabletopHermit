# Cross-Plan Rulings (binding for all implementers)

These resolve gaps the plans leave open. The spec + plans remain authoritative; where a plan is silent, these rulings apply.

## R1. Canonical `CampaignDocument` shape (src/types/campaign.ts)
All plans' tests/field references must match these names exactly:
```
CampaignDocument {
  id: CampaignId; name: string; schemaVersion: 2; createdAt: number; updatedAt: number;
  viewport: ViewportState {x,y,scale};
  bookmarks: Record<string, SceneBookmark>;          // keys "1".."9"
  grid: GridSettings {type:'square'|'hex'; visible; color; size; opacity; snap; unitsPerCell; unitLabel};
  background: { surface: 'dark-room'|'wood'|'felt'|'plain'; blobHash: BlobHash|null; tiling: boolean };
  layers: Layer[]; activeLayerId: LayerId;           // Layer {id,name,kind:'map'|'drawing'|'token'|'overlay'|'custom',visible,locked,order}
  drawings: DrawingObject[];                         // each has id, layerId, color, lineWidth, locked, groupId?
  stickyNotes: StickyNote[];
  assets: TableAsset[];                              // discriminated on kind: 'image' | 'pdf'
  characterSheets: CharacterSheet[]; activeCharacterSheetId: string|null; sheetMode: 'edit'|'play';
  decks: CardDeck[]; drawnCards: DrawnCard[];
  trackers: ClockTracker[];
  dice: { history: DiceRollEntry[]; presets: DicePreset[] };
  tables: { custom: RollableTable[]; favorites: string[]; combiners: CombinerTemplate[] };
  oracle: OracleState { chaosMode: ChaosMode; chaosFactor: number; physicalDiceMode: boolean; sceneCount: number;
          threads: ThreadItem[]; characters: WeightedListItem[]; keyedScenes: KeyedScene[]; history: OracleHistoryEntry[] };
  journal: JournalEntry[]; journalAutoLog: boolean;
  audioClips: AudioClip[];
  zCounter: number;                                  // backing value for nextZIndex()
}
```
Other plan-specified fields on those types (e.g. `TableAsset.currentPage`, `lockAsMap`, `tokenFrame`, `ThreadItem.progress/trackMax`) are defined by the task that first needs them; **Plan 1 Task 1 must declare the full forward types for every type named in the plans' Interfaces blocks** so later tasks only add store actions/UI, never break the schema. `schemaVersion` stays `2`.

## R2. Store composition
`src/store/useCampaignStore.ts` (Plan 1 Task 5) owns state + core actions and exposes `mutateCampaign(recipe, opts?)`. Later plans' "slice" files (`src/store/slices/assetsActions.ts`, `soloActions.ts`) export `createAssetsActions(helpers)` / `createSoloActions(helpers)` returning plain action objects, where `helpers = { set, get, mutateCampaign }`; the task that creates a slice spreads it into the store in `useCampaignStore.ts`. Keep all state serializable (Global Constraint 4).

## R3. Test environment (Plan 1 Task 1 creates it; every later task relies on it)
- `vitest.config.ts`: `environment: 'jsdom'`, `globals: true`, `setupFiles: ['tests/setup.ts']`, include `tests/**/*.test.{ts,tsx}`.
- `tests/setup.ts` must: import `fake-indexeddb/auto`; import `@testing-library/jest-dom/vitest`; ensure `crypto.subtle` exists (fall back to `node:crypto` `webcrypto`); stub `HTMLCanvasElement.prototype.getContext` with a no-op 2D context proxy (all methods no-op; `measureText` returns `{width: 0, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0}`); stub `URL.createObjectURL`/`revokeObjectURL`; stub `window.matchMedia` and `ResizeObserver`; call RTL `cleanup()` afterEach.
- Plan test files that import `'fake-indexeddb/auto'` themselves are fine (idempotent).
- If a plan test, as written, cannot pass in jsdom for an environment reason (not a logic reason), adjust the test minimally and note it in the report — never weaken its assertions.

## R4. Right-drawer tab labels (exact, used by tests)
`Dice`, `Oracle`, `Tables`, `Generators`, `Decks`, `Sheets`, `Trackers`, `Journal` — rendered as elements with `role="tab"`. Shell exposes `rightPanelTabs?: Array<{ id: string; label: string; render: () => ReactNode }>` (Plan 1 Task 6) and each plan appends its tabs. Only tabs whose panels exist at that point need to be present.

## R5. Content authoring (Plan 3 Task 4, Plan 4 Task 1)
Meaning/name tables must be ORIGINAL, evocative word lists (do not copy Mythic's published text). Every table: exactly 100 non-empty, unique-within-table entries, ids kebab-case (`meaning-actions-1`, `meaning-actions-2`, `meaning-descriptions-1`, `meaning-descriptions-2`, then `element-<slug>`). Use a compact `makeD100Table(id, name, category, words)` helper that throws if `words.length !== 100`.

## R6. Process
- Work on branch `v2-remake` only. Commit after each task with the plan's commit message. Never push. Never touch `main`/tag `v1-legacy`.
- Commands needing network or writing outside the sandbox (npm install, git): run with the shell tool's bypass-sandbox option enabled; the user has approved all commands for this build.
- Keep `legacy/` (archived v1 source) untouched after Plan 1 Task 1. Don't delete `images/dice`, `Trav2022CharSheet.pdf`, `map.jpg`, `token.jpg`, `table_default.png` from the repo root.

## R7. Interface notes from completed tasks
- useCanvasDrag(opts): onMove/onEnd receive CUMULATIVE world dx,dy since pointerdown (screen delta / scale), not incremental. Consumers apply them to the item position captured at drag start (use onStart to capture).
- snapToGrid(x,y,grid,mode) always snaps; callers check grid.snap themselves.
- Reviewers cannot run shell commands without BypassSandbox=true.
