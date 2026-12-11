# Tabletop Hermit v2 — Plan 1: Core Canvas, Layers, Grid, Drawing & Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the foundational TypeScript + React + Zustand offline-first PWA tabletop featuring an infinite pan/zoom canvas, square/hex grid with snapping and distance ruler, layer management, vector drawing + sticky notes with undo/redo, themeable collapsible shell, and IndexedDB auto-save + `.hermit` portable ZIP archive persistence.

**Architecture:** Clean-room Vite + React 19 + TypeScript strict app structured around a single serializable `CampaignDocument` in Zustand (with Immer). Pure math/storage engines live in `src/engine/` and `src/storage/` with 100% deterministic Vitest coverage; UI components in `src/components/` render declaratively from store state and use a single pointer-capture drag hook (`useCanvasDrag`) so coordinates stay scale-invariant and mouse listeners can never leak.

**Tech Stack:** Vite 6, React 19, TypeScript 5.8, Zustand 5, Immer 10, `idb` 8, `fflate` 0.8, `vite-plugin-pwa`, Vitest 3, `@testing-library/react`, `jsdom`, `fake-indexeddb`.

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

1. **Extreme zoom clamping & zero-division:** Rapidly scrolling zoom out/in must clamp `viewport.scale` strictly within `[0.1, 5.0]` and keep the world point under the cursor stationary (pinned in Task 3).
2. **Corrupted or wrong-version `.hermit` archive import:** Importing a non-ZIP file, missing `campaign.json`, or malformed JSON must throw a typed `ArchiveError` without wiping the currently loaded campaign in IndexedDB (pinned in Task 2).
3. **Drawing/deleting on locked or hidden layers:** Attempting to draw, drag, recolor, or delete objects on a locked layer—or delete the last remaining layer—must be rejected cleanly without mutating state (pinned in Task 5).
4. **Keyboard shortcuts while typing in inputs:** Pressing `W/A/S/D`, `1-9`, `Delete`, or `Space` while focused inside an `<input>`, `<textarea>`, or `contentEditable` note must NOT pan the camera, jump scenes, or delete tabletop objects (pinned in Task 7).
5. **Pointer capture release on window blur / cancel:** A `pointercancel` event mid-drag or mid-resize must cleanly end the gesture and never leave an element stuck to the cursor (pinned in Task 4).

---

## File Structure

- `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`: Project scaffold, strict TypeScript config, Vitest (`jsdom` + `fake-indexeddb`), and `vite-plugin-pwa` manifest/service-worker config.
- `src/types/campaign.ts`: Complete serializable TypeScript schema (`CampaignDocument`, `ViewportState`, `GridSettings`, `Layer`, `DrawingObject`, `StickyNote`, plus forward-declared Plan 2 & Plan 3 slice types so the root store never needs breaking schema rewrites).
- `src/storage/blobStore.ts`: Content-addressed IndexedDB store (`campaigns` + `blobs` object stores) with SHA-256 hashing, deduplicated blob put/get/delete, and campaign CRUD.
- `src/storage/archive.ts`: `.hermit` ZIP pack/unpack using `fflate` (`exportCampaignArchive`, `importCampaignArchive`) with schema validation and `ArchiveError`.
- `src/engine/camera.ts`: Pure world↔screen transforms, cursor-centered zoom clamping (`[0.1, 5.0]`), and pan helpers.
- `src/engine/grid.ts`: Square & pointy-top Hex grid geometry, corner/center snapping, and world distance calculation in grid cells and custom units.
- `src/engine/drawing.ts`: Pure drawing hit-testing (pen, line, rect, circle, text), bounding boxes, group selection expansion, and translate/scale transforms.
- `src/store/useCampaignStore.ts`: Root Zustand + Immer store holding active `CampaignDocument`, UI tool state, 50-step Undo/Redo snapshot stack, and debounced IndexedDB auto-save hook.
- `src/hooks/useCanvasDrag.ts`: Reusable Pointer Events (`setPointerCapture` / `pointercancel`) hook converting screen deltas to world deltas via `viewport.scale`.
- `src/styles/themes.css`, `src/styles/layout.css`: CSS custom properties for `discord`, `light`, `rose` themes and collapsible dockable panel layout.
- `src/components/CanvasViewport.tsx`: Infinite canvas container, room surface, `<canvas>` grid & vector drawing layers, ruler overlay, marquee selection, and `Shift+1..9` / `1..9` scene hotkeys.
- `src/components/StickyNoteItem.tsx`: Movable, resizable colored sticky note sitting on the infinite canvas.
- `src/components/panels/ToolbarPanel.tsx`: Drawing tools, select/group/ungroup/lock/delete, undo/redo, color/width, campaign switcher, `.hermit` export/import, settings toggle.
- `src/components/panels/LayersPanel.tsx`: Layer list, add/delete/rename, visibility & lock toggles.
- `src/components/panels/GridPanel.tsx`: Grid type/size/color/opacity/snap, units per cell, surface style & background image upload.
- `src/components/panels/SettingsPanel.tsx`: Theme selector (`discord` | `light` | `rose`), campaign manager, keyboard shortcut cheat sheet.
- `src/components/Shell.tsx`, `src/App.tsx`, `src/main.tsx`: App shell with persisted panel collapse states, auto-load of last campaign, and global input-safe hotkey routing.

---

### Task 1: Project Scaffold, PWA Config & Core Campaign Schema

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `public/manifest.webmanifest`
- Create: `src/types/campaign.ts`
- Create: `src/types/defaults.ts`
- Test: `tests/types/defaults.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `src/types/campaign.ts`: `CampaignDocument`, `CampaignId`, `BlobHash`, `EntityId`, `LayerId`, `ViewportState`, `SceneBookmark`, `GridSettings`, `Layer`, `DrawingObject`, `StickyNote`, `TableAsset`, `CharacterSheet`, `SheetField`, `CardDeck`, `CardDefinition`, `DrawnCard`, `ClockTracker`, `DiceTermResult`, `DiceRollEntry`, `DicePreset`, `RollableTable`, `CombinerTemplate`, `ChaosMode`, `FateCheckResult`, `WeightedListItem`, `ThreadItem`, `KeyedScene`, `OracleHistoryEntry`, `OracleState`, `AudioClip`, `JournalEntry`
  - `src/types/defaults.ts`: `createDefaultCampaign(name?: string, id?: string): CampaignDocument`, `DEFAULT_LAYERS`

- [ ] **Step 1: Initialize Vite + React + TypeScript + Vitest + PWA workspace**
  Archive legacy root files (`js/`, `style.css`, `start.py`) into `legacy/` (keeping `images/dice/`, `table_default.png`, `map.jpg`, `token.jpg`, `Trav2022CharSheet.pdf` accessible for fixtures/assets). Create `package.json` with dependencies `react`, `react-dom`, `zustand`, `immer`, `idb`, `fflate`, `lucide-react` and devDependencies `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `typescript`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `fake-indexeddb`. Configure `tsconfig.json` with `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noEmit": true`. Configure `vite-plugin-pwa` with `registerType: 'autoUpdate'` and precaching of `**/*.{js,css,html,svg,png,woff2,mjs}`. Run `npm install`.

- [ ] **Step 2: Write the failing test**
```ts
// tests/types/defaults.test.ts
import { describe, it, expect } from 'vitest';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('createDefaultCampaign', () => {
  it('creates schemaVersion 2 with four semantic layers and JSON-serializable state', () => {
    const doc = createDefaultCampaign('Mythic Solo');
    expect(doc.schemaVersion).toBe(2);
    expect(doc.name).toBe('Mythic Solo');
    expect(doc.layers.map((l) => l.kind)).toEqual(['map', 'drawing', 'token', 'overlay']);
    expect(doc.activeLayerId).toBe(doc.layers[1]!.id);
    expect(doc.viewport).toEqual({ x: 0, y: 0, scale: 1 });
    expect(doc.grid).toMatchObject({ type: 'square', size: 50, visible: true, snap: false, unitsPerCell: 5, unitLabel: 'ft' });
    expect(doc.oracle.chaosFactor).toBe(5);
    expect(() => JSON.parse(JSON.stringify(doc))).not.toThrow();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run tests/types/defaults.test.ts`
  Expected: FAIL with module not found for `src/types/defaults`.

- [ ] **Step 4: Implement `src/types/campaign.ts` and `createDefaultCampaign` in `src/types/defaults.ts`**
  Define all interfaces listed in `Produces` with strictly serializable primitives/arrays/records (zero DOM or `Blob` references). Default semantic layers: `Map` (`kind: 'map'`, `order: 0`), `Drawings` (`kind: 'drawing'`, `order: 1`, initial `activeLayerId`), `Tokens & Cards` (`kind: 'token'`, `order: 2`), `Overlay` (`kind: 'overlay'`, `order: 3`). Set `oracle.chaosFactor = 5`, `oracle.sceneCount = 1`.

- [ ] **Step 5: Run tests and typecheck**
  Run: `npx vitest run tests/types/defaults.test.ts && npx tsc --noEmit`
  Expected: PASS and 0 TypeScript errors.

- [ ] **Step 6: Commit**
```bash
git add package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts index.html public/ src/types/ tests/types/ legacy/
git commit -m "feat: scaffold Vite+React+TS PWA and define CampaignDocument v2 schema"
```

---

### Task 2: Content-Addressed IndexedDB Blob Store & `.hermit` Archive Engine

**Files:**
- Create: `src/storage/blobStore.ts`
- Create: `src/storage/archive.ts`
- Test: `tests/storage/storage.test.ts`

**Interfaces:**
- Consumes: `CampaignDocument`, `CampaignId`, `BlobHash` (`src/types/campaign.ts`)
- Produces:
  - `src/storage/blobStore.ts`:
    - `hashBytes(bytes: Uint8Array): Promise<BlobHash>`
    - `putBlob(bytes: Uint8Array, mimeType: string, fileName?: string): Promise<BlobHash>`
    - `getBlob(hash: BlobHash): Promise<{ bytes: Uint8Array; mimeType: string; fileName?: string } | null>`
    - `saveCampaign(doc: CampaignDocument): Promise<void>`
    - `loadCampaign(id: CampaignId): Promise<CampaignDocument | null>`
    - `listCampaigns(): Promise<Array<{ id: CampaignId; name: string; updatedAt: number }>>`
    - `deleteCampaign(id: CampaignId): Promise<void>`
    - `collectReferencedBlobHashes(doc: CampaignDocument): Set<BlobHash>`
  - `src/storage/archive.ts`:
    - `class ArchiveError extends Error`
    - `exportCampaignArchive(doc: CampaignDocument): Promise<Uint8Array>`
    - `importCampaignArchive(zipBytes: Uint8Array): Promise<CampaignDocument>`

- [ ] **Step 1: Write the failing tests (including Review Focus #2)**
```ts
// tests/storage/storage.test.ts
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { putBlob, getBlob, saveCampaign, loadCampaign, listCampaigns } from '../../src/storage/blobStore';
import { exportCampaignArchive, importCampaignArchive, ArchiveError } from '../../src/storage/archive';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('blobStore & .hermit archive', () => {
  it('deduplicates identical binary payloads by SHA-256 hash', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const h1 = await putBlob(bytes, 'application/pdf', 'mythic.pdf');
    const h2 = await putBlob(bytes, 'application/pdf', 'mythic-copy.pdf');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    const loaded = await getBlob(h1);
    expect(loaded?.bytes).toEqual(bytes);
    expect(loaded?.mimeType).toBe('application/pdf');
  });

  it('round-trips a campaign and its referenced blobs through a .hermit ZIP archive', async () => {
    const imgBytes = new Uint8Array([137, 80, 78, 71]);
    const hash = await putBlob(imgBytes, 'image/png', 'map.png');
    const doc = createDefaultCampaign('Starforged');
    doc.background.blobHash = hash;
    await saveCampaign(doc);

    const archive = await exportCampaignArchive(doc);
    const restored = await importCampaignArchive(archive);
    expect(restored.name).toBe('Starforged');
    expect(restored.background.blobHash).toBe(hash);
    expect((await getBlob(hash))?.bytes).toEqual(imgBytes);
    expect((await listCampaigns()).some((c) => c.id === doc.id)).toBe(true);
  });

  it('rejects corrupted or non-ZIP files with ArchiveError without clobbering existing campaigns', async () => {
    const existing = createDefaultCampaign('Keep Me');
    await saveCampaign(existing);
    await expect(importCampaignArchive(new Uint8Array([9, 9, 9, 9]))).rejects.toThrow(ArchiveError);
    expect((await loadCampaign(existing.id))?.name).toBe('Keep Me');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/storage/storage.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/storage/blobStore.ts` and `src/storage/archive.ts`**
  Use `idb.openDB('tabletop-hermit-v2', 1)` creating `'campaigns'` (`keyPath: 'id'`) and `'blobs'` (`keyPath: 'hash'`). Compute SHA-256 via `crypto.subtle.digest('SHA-256', bytes)` formatted as 64-char lowercase hex. Have `collectReferencedBlobHashes(doc)` walk `doc.background.blobHash`, `doc.assets[*].blobHash`, `doc.characterSheets[*].blobHash`, `doc.decks[*].backBlobHash`, `doc.decks[*].cards[*].faceBlobHash`, and `doc.audioClips[*].blobHash`. In `archive.ts`, use `fflate.zipSync` / `fflate.unzipSync` to package `campaign.json`, `blobs/manifest.json` (mime/filename map), and `blobs/<hash>.bin` for every referenced hash. Validate `schemaVersion === 2` before persisting imported blobs/campaign; throw `ArchiveError` on invalid ZIP, missing `campaign.json`, or invalid schema.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/storage/storage.test.ts`
  Expected: PASS (3/3).

- [ ] **Step 5: Commit**
```bash
git add src/storage/ tests/storage/
git commit -m "feat: add IndexedDB content-addressed blob store and .hermit archive I/O"
```

---

### Task 3: Pure Camera, Grid & Distance Ruler Engines

**Files:**
- Create: `src/engine/camera.ts`
- Create: `src/engine/grid.ts`
- Test: `tests/engine/cameraAndGrid.test.ts`

**Interfaces:**
- Consumes: `ViewportState`, `GridSettings` (`src/types/campaign.ts`)
- Produces:
  - `src/engine/camera.ts`:
    - `MIN_SCALE = 0.1`, `MAX_SCALE = 5.0`
    - `screenToWorld(sx: number, sy: number, vp: ViewportState): { x: number; y: number }`
    - `worldToScreen(wx: number, wy: number, vp: ViewportState): { x: number; y: number }`
    - `zoomAtPoint(vp: ViewportState, screenX: number, screenY: number, factor: number): ViewportState`
    - `panViewport(vp: ViewportState, dx: number, dy: number): ViewportState`
  - `src/engine/grid.ts`:
    - `snapToGrid(x: number, y: number, grid: GridSettings, mode: 'corner' | 'center'): { x: number; y: number }`
    - `measureGridDistance(a: { x: number; y: number }, b: { x: number; y: number }, grid: GridSettings): { pixels: number; cells: number; units: number; label: string }`

- [ ] **Step 1: Write the failing tests (including Review Focus #1)**
```ts
// tests/engine/cameraAndGrid.test.ts
import { describe, it, expect } from 'vitest';
import { screenToWorld, zoomAtPoint, MIN_SCALE, MAX_SCALE } from '../../src/engine/camera';
import { snapToGrid, measureGridDistance } from '../../src/engine/grid';

describe('camera math', () => {
  it('keeps the world point under the cursor stationary when zooming and clamps scale to [0.1, 5.0]', () => {
    const vp = { x: 120, y: -40, scale: 1 };
    const before = screenToWorld(300, 200, vp);
    const zoomed = zoomAtPoint(vp, 300, 200, 1.5);
    const after = screenToWorld(300, 200, zoomed);
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.y).toBeCloseTo(before.y, 5);

    expect(zoomAtPoint(vp, 0, 0, 100).scale).toBe(MAX_SCALE);
    expect(zoomAtPoint(vp, 0, 0, 0.0001).scale).toBe(MIN_SCALE);
  });
});

describe('grid math', () => {
  const sq = { type: 'square' as const, visible: true, color: '#000', size: 50, opacity: 0.5, snap: true, unitsPerCell: 5, unitLabel: 'ft' };

  it('snaps corners and token centers on square grids and axial centers on pointy-top hex grids', () => {
    expect(snapToGrid(73, 128, sq, 'corner')).toEqual({ x: 50, y: 150 });
    expect(snapToGrid(73, 128, sq, 'center')).toEqual({ x: 75, y: 125 });

    const hex = { ...sq, type: 'hex' as const };
    const snappedHex = snapToGrid(10, 5, hex, 'center');
    expect(snappedHex.x).toBeCloseTo(0, 4);
    expect(snappedHex.y).toBeCloseTo(0, 4);
  });

  it('measures world distance in grid cells and configured units', () => {
    const dist = measureGridDistance({ x: 0, y: 0 }, { x: 150, y: 200 }, sq);
    expect(dist.cells).toBeCloseTo(5, 4);
    expect(dist.units).toBeCloseTo(25, 4);
    expect(dist.label).toBe('25 ft (5 cells)');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/cameraAndGrid.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/engine/camera.ts` and `src/engine/grid.ts`**
  Implement the pure coordinate transforms, clamped cursor-anchored zoom, square corner/center snapping, pointy-top axial hex rounding (`hexRound`), and Euclidean distance conversion (`pixels / grid.size` rounded to 1 decimal when fractional, formatted as `${units} ${grid.unitLabel} (${cells} cells)`).

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/cameraAndGrid.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/engine/camera.ts src/engine/grid.ts tests/engine/cameraAndGrid.test.ts
git commit -m "feat: implement pure camera transforms, square/hex grid snap, and distance ruler math"
```

---

### Task 4: Pure Drawing Engine & Scale-Invariant `useCanvasDrag` Hook

**Files:**
- Create: `src/engine/drawing.ts`
- Create: `src/hooks/useCanvasDrag.ts`
- Test: `tests/engine/drawingAndDrag.test.tsx`

**Interfaces:**
- Consumes: `DrawingObject`, `Layer` (`src/types/campaign.ts`)
- Produces:
  - `src/engine/drawing.ts`:
    - `getDrawingBounds(obj: DrawingObject): { minX: number; minY: number; maxX: number; maxY: number }`
    - `hitTestDrawing(drawings: DrawingObject[], layers: Layer[], wx: number, wy: number, scale: number): DrawingObject | null`
    - `expandSelectionWithGroups(selectedIds: string[], drawings: DrawingObject[]): string[]`
    - `translateDrawing(obj: DrawingObject, dx: number, dy: number): DrawingObject`
  - `src/hooks/useCanvasDrag.ts`:
    - `useCanvasDrag(opts: { scale: number; disabled?: boolean; onStart?: () => void; onMove: (worldDx: number, worldDy: number) => void; onEnd?: (worldDx: number, worldDy: number) => void }): { onPointerDown: (e: React.PointerEvent) => void }`

- [ ] **Step 1: Write the failing tests (including Review Focus #5)**
```tsx
// tests/engine/drawingAndDrag.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { hitTestDrawing, expandSelectionWithGroups, translateDrawing } from '../../src/engine/drawing';
import { useCanvasDrag } from '../../src/hooks/useCanvasDrag';

describe('drawing engine', () => {
  it('ignores hidden layers during hit-testing and expands grouped selections', () => {
    const layers = [
      { id: 'l1', name: 'A', kind: 'drawing' as const, visible: false, locked: false, order: 0 },
      { id: 'l2', name: 'B', kind: 'drawing' as const, visible: true, locked: false, order: 1 },
    ];
    const drawings = [
      { id: 'd1', type: 'rect' as const, layerId: 'l1', x: 0, y: 0, width: 100, height: 100, color: '#000', lineWidth: 2, locked: false },
      { id: 'd2', type: 'rect' as const, layerId: 'l2', x: 0, y: 0, width: 100, height: 100, color: '#000', lineWidth: 2, locked: false, groupId: 'g1' },
      { id: 'd3', type: 'circle' as const, layerId: 'l2', x: 200, y: 200, radius: 20, color: '#000', lineWidth: 2, locked: false, groupId: 'g1' },
    ];
    expect(hitTestDrawing(drawings, layers, 50, 50, 1)?.id).toBe('d2');
    expect(expandSelectionWithGroups(['d2'], drawings)).toEqual(['d2', 'd3']);
    const moved = translateDrawing(drawings[1]!, 10, -5);
    expect(moved.type === 'rect' && { x: moved.x, y: moved.y }).toEqual({ x: 10, y: -5 });
  });
});

describe('useCanvasDrag', () => {
  it('divides pointer deltas by scale and cleanly terminates on pointercancel', () => {
    const onMove = vi.fn();
    const onEnd = vi.fn();
    function Harness() {
      const { onPointerDown } = useCanvasDrag({ scale: 2, onMove, onEnd });
      return <div data-testid="handle" onPointerDown={onPointerDown} />;
    }
    const { getByTestId } = render(<Harness />);
    const el = getByTestId('handle');
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();

    fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 140, clientY: 120 });
    expect(onMove).toHaveBeenCalledWith(20, 10);

    fireEvent.pointerCancel(window, { pointerId: 1 });
    expect(onEnd).toHaveBeenCalledTimes(1);
    onMove.mockClear();
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 200, clientY: 200 });
    expect(onMove).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/drawingAndDrag.test.tsx`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/engine/drawing.ts` and `src/hooks/useCanvasDrag.ts`**
  Implement pure geometric hit-tests (point-to-segment distance for `pen`/`line`, rect bounds, circle distance, text approx bounds) skipping invisible layers, and implement `useCanvasDrag` using `setPointerCapture`, `window` `pointermove`/`pointerup`/`pointercancel`, and cleanup on unmount.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/drawingAndDrag.test.tsx`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/engine/drawing.ts src/hooks/useCanvasDrag.ts tests/engine/drawingAndDrag.test.tsx
git commit -m "feat: add pure drawing hit-test engine and leak-proof useCanvasDrag hook"
```

---

### Task 5: Root Zustand Campaign Store with Undo/Redo, Layer Guards & Auto-Save

**Files:**
- Create: `src/store/useCampaignStore.ts`
- Test: `tests/store/useCampaignStore.test.ts`

**Interfaces:**
- Consumes: `CampaignDocument`, `DrawingObject`, `StickyNote`, `Layer`, `SceneBookmark` (`src/types/campaign.ts`), `createDefaultCampaign` (`src/types/defaults.ts`), `saveCampaign`, `loadCampaign` (`src/storage/blobStore.ts`)
- Produces:
  - `useCampaignStore`: Zustand store exposing:
    - `campaign: CampaignDocument`, `activeTool: 'select' | 'pan' | 'pen' | 'line' | 'rect' | 'circle' | 'text' | 'ruler'`, `selectedDrawingIds: string[]`, `selectedEntityId: string | null`, `drawingColor: string`, `lineWidth: number`, `canUndo: boolean`, `canRedo: boolean`, `saveStatus: 'saved' | 'saving' | 'error'`
    - Actions: `setCampaign(doc)`, `mutateCampaign(recipe, opts?: { recordHistory?: boolean })`, `undo()`, `redo()`, `addLayer(name?)`, `deleteLayer(id)`, `toggleLayerVisibility(id)`, `toggleLayerLock(id)`, `renameLayer(id, name)`, `addDrawing(obj)`, `deleteSelectedDrawings()`, `groupSelectedDrawings()`, `ungroupSelectedDrawings()`, `addStickyNote(x, y)`, `updateStickyNote(id, patch)`, `deleteStickyNote(id)`, `saveSceneBookmark(key)`, `loadSceneBookmark(key)`, `nextZIndex()`

- [ ] **Step 1: Write the failing tests (including Review Focus #3)**
```ts
// tests/store/useCampaignStore.test.ts
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('useCampaignStore', () => {
  beforeEach(() => {
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Test'));
  });

  it('blocks drawing/deleting on locked layers and refuses to delete the last layer', () => {
    const store = useCampaignStore.getState();
    const drawLayerId = store.campaign.activeLayerId;
    store.toggleLayerLock(drawLayerId);

    store.addDrawing({ id: 'd1', type: 'rect', layerId: drawLayerId, x: 0, y: 0, width: 20, height: 20, color: '#fff', lineWidth: 2, locked: false });
    expect(useCampaignStore.getState().campaign.drawings).toHaveLength(0);

    // Delete down to 1 layer, ensure last layer cannot be deleted
    for (const l of [...useCampaignStore.getState().campaign.layers]) {
      useCampaignStore.getState().deleteLayer(l.id);
    }
    expect(useCampaignStore.getState().campaign.layers).toHaveLength(1);
  });

  it('supports undo/redo across drawings and groups/ungroups selections', () => {
    const layerId = useCampaignStore.getState().campaign.activeLayerId;
    useCampaignStore.getState().addDrawing({ id: 'a', type: 'rect', layerId, x: 0, y: 0, width: 10, height: 10, color: '#000', lineWidth: 2, locked: false });
    useCampaignStore.getState().addDrawing({ id: 'b', type: 'rect', layerId, x: 20, y: 0, width: 10, height: 10, color: '#000', lineWidth: 2, locked: false });
    useCampaignStore.setState({ selectedDrawingIds: ['a', 'b'] });
    useCampaignStore.getState().groupSelectedDrawings();
    const gid = useCampaignStore.getState().campaign.drawings[0]!.groupId;
    expect(gid).toBeTruthy();
    expect(useCampaignStore.getState().campaign.drawings[1]!.groupId).toBe(gid);

    useCampaignStore.getState().undo();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBeUndefined();
    useCampaignStore.getState().redo();
    expect(useCampaignStore.getState().campaign.drawings[0]!.groupId).toBe(gid);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/store/useCampaignStore.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/store/useCampaignStore.ts`**
  Use Zustand + Immer with a 50-entry `past`/`future` `CampaignDocument` snapshot stack (`structuredClone`) for undo/redo. Debounce `saveCampaign` by 500 ms whenever `campaign` changes (flushable in tests). Enforce layer lock guards in `addDrawing`, `deleteSelectedDrawings`, and never allow `layers.length <= 1` on `deleteLayer`. Wire `nextZIndex()` monotonically across notes/assets/sheets/decks/cards.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/store/useCampaignStore.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/store/useCampaignStore.ts tests/store/useCampaignStore.test.ts
git commit -m "feat: implement Zustand campaign store with undo/redo, layer locks, and debounced auto-save"
```

---

### Task 6: Theme System (`discord`, `light`, `rose`) & Collapsible App Shell

**Files:**
- Create: `src/styles/themes.css`, `src/styles/layout.css`
- Create: `src/components/panels/SettingsPanel.tsx`
- Create: `src/components/panels/LayersPanel.tsx`
- Create: `src/components/panels/GridPanel.tsx`
- Create: `src/components/panels/ToolbarPanel.tsx`
- Create: `src/components/Shell.tsx`
- Test: `tests/components/shellAndThemes.test.tsx`

**Interfaces:**
- Consumes: `useCampaignStore` (`src/store/useCampaignStore.ts`), `exportCampaignArchive`, `importCampaignArchive` (`src/storage/archive.ts`), `listCampaigns`, `loadCampaign`, `deleteCampaign` (`src/storage/blobStore.ts`)
- Produces:
  - `Shell({ canvasOverlaySlot?, rightPanelTabs? })`: Dockable top toolbar, collapsible left drawer (Layers / Grid / Settings / Campaigns), collapsible right drawer (tabbed slot for Plan 2 & Plan 3 panels), and theme switcher persisted in `localStorage['th-theme']`.

- [ ] **Step 1: Write the failing test**
```tsx
// tests/components/shellAndThemes.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { Shell } from '../../src/components/Shell';

describe('Shell & themes', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to discord theme, switches to warm light and rose, and toggles panel collapse cleanly', () => {
    render(<Shell />);
    expect(document.documentElement.dataset.theme).toBe('discord');

    fireEvent.click(screen.getByRole('button', { name: /settings/i }));
    fireEvent.click(screen.getByLabelText(/warm light/i));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('th-theme')).toBe('light');

    const collapseBtn = screen.getByRole('button', { name: /collapse left drawer/i });
    fireEvent.click(collapseBtn);
    expect(localStorage.getItem('th-panel-left-collapsed')).toBe('true');
    fireEvent.click(collapseBtn);
    expect(localStorage.getItem('th-panel-left-collapsed')).toBe('false');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/shellAndThemes.test.tsx`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `themes.css`, `layout.css`, panels, and `Shell.tsx`**
  Define `[data-theme="discord"]` (primary `#313338`, secondary `#2b2d31`, accent `#5865f2`), `[data-theme="light"]` (warm parchment/stone `#ebe8e2` / `#f5f3ef`, text `#2b2a27`, accent `#4752c4` — explicitly not pure white), and `[data-theme="rose"]` (deep rose `#3b222c` / `#4e2c39`, text `#fce8ef`, accent `#e04c7f`). Wire `ToolbarPanel` (tool selection, color, line width, group/ungroup, lock, delete, undo/redo, +Sticky Note, Export/Import `.hermit`, Reset View), `LayersPanel`, `GridPanel`, and `SettingsPanel` (Theme + Campaign switcher + Create/Delete campaign).

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/components/shellAndThemes.test.tsx`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/styles/ src/components/ tests/components/shellAndThemes.test.tsx
git commit -m "feat: add Discord/Warm-Light/Rose themes, collapsible drawers, and core control panels"
```

---

### Task 7: Infinite Canvas Viewport, Ruler, Sticky Notes & Input-Safe Hotkeys

**Files:**
- Create: `src/components/CanvasViewport.tsx`
- Create: `src/components/StickyNoteItem.tsx`
- Create: `src/App.tsx`, `src/main.tsx`
- Test: `tests/components/hotkeysAndNotes.test.tsx`

**Interfaces:**
- Consumes: `useCampaignStore`, `camera.ts`, `grid.ts`, `drawing.ts`, `useCanvasDrag`, `Shell`
- Produces:
  - `CanvasViewport({ children })`: Renders room surface, transformed grid `<canvas>`, drawing `<canvas>`, ruler measurement overlay, sticky notes, and a transformed world-space slot (`children`) where Plan 2 renders PDFs, Maps, Tokens, Character Sheets, Decks, and Drawn Cards.
  - `App`: Loads last active campaign from IndexedDB on boot (or creates default), mounts `Shell` + `CanvasViewport`.

- [ ] **Step 1: Write the failing test (including Review Focus #4)**
```tsx
// tests/components/hotkeysAndNotes.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { App } from '../../src/App';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Canvas hotkeys & sticky notes', () => {
  beforeEach(() => {
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Hotkey Test'));
  });

  it('pans with WASD and bookmarks scenes with Shift+1 / 1, but ignores keys inside text inputs', () => {
    render(<App />);
    useCampaignStore.getState().addStickyNote(100, 100);
    const noteBody = screen.getByPlaceholderText(/write note/i);

    const startX = useCampaignStore.getState().campaign.viewport.x;
    fireEvent.keyDown(noteBody, { key: 'a' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(startX);

    fireEvent.keyDown(window, { key: 'a' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(startX + 50);

    fireEvent.keyDown(window, { key: '1', shiftKey: true });
    fireEvent.keyDown(window, { key: 'd' });
    fireEvent.keyDown(window, { key: '1' });
    expect(useCampaignStore.getState().campaign.viewport.x).toBe(startX + 50);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/hotkeysAndNotes.test.tsx`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `CanvasViewport.tsx`, `StickyNoteItem.tsx`, `App.tsx`, and `main.tsx`**
  In `CanvasViewport`, render:
  1. Room/table surface background (supporting `dark-room`, `wood`, `felt`, `plain`, or user blob background).
  2. Full-viewport `<canvas>` for Square/Hex grid (redraws on viewport/grid change).
  3. Full-viewport `<canvas>` for vector drawings + live preview + selection bounding box + distance ruler line/pill (`measureGridDistance`).
  4. World-space `<div style={{ transform: translate(x,y) scale(scale) }}>` hosting `StickyNoteItem`s and `children`.
  5. Global `keydown` listener that returns early when `e.target` is `INPUT`, `TEXTAREA`, `SELECT`, or `isContentEditable`; handles `WASD`, `+/-`, `Shift+1..9` / `1..9`, `Delete`/`Backspace`, `Ctrl+Z` / `Ctrl+Shift+Z`, `Space` temporary pan, and `Escape`.

- [ ] **Step 4: Run full Plan 1 test suite & production PWA build**
  Run: `npx vitest run && npx tsc --noEmit && npm run build`
  Expected: All unit & component tests PASS, 0 TS errors, `dist/` builds cleanly including PWA manifest & service worker.

- [ ] **Step 5: Commit**
```bash
git add src/components/CanvasViewport.tsx src/components/StickyNoteItem.tsx src/App.tsx src/main.tsx tests/components/hotkeysAndNotes.test.tsx
git commit -m "feat: complete Plan 1 infinite canvas, ruler, sticky notes, and PWA build"
```
