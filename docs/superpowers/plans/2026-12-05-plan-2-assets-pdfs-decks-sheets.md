# Tabletop Hermit v2 — Plan 2: Offline Multi-PDFs, Maps/Tokens, Character Sheets & Card Decks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add full tabletop asset support on top of Plan 1: offline multi-PDF rulebooks/maps sitting on the infinite canvas (with page bookmarks, pop-out duplicate pages, and lock-as-map mode), maps & snappable tokens/minis, fixed interactive character sheets with easy-grab edit handles, and a complete folder-import Card Deck system with group spreads, discard/recall, and a zoom/pan Lightbox card inspector.

**Architecture:** All binary payloads (PDFs, maps, tokens, card faces/backs, character sheet pages) are stored once by SHA-256 `BlobHash` in Plan 1's IndexedDB `blobStore` and cached in memory via a ref-counted `blobUrlCache` so object URLs never leak and popped-out PDF pages share a single `PDFDocumentProxy`. Card deck mechanics live in a pure deterministic `src/engine/decks.ts` module tested with injected `rng`; all tabletop objects render inside Plan 1's `CanvasViewport` world-space slot using `useCanvasDrag`.

**Tech Stack:** Plan 1 stack + `pdfjs-dist` 4.x (bundled offline Vite worker — zero CDN).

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

1. **Drawing more cards than remain in a deck:** Requesting "Draw 5" when only 2 cards remain in `drawPile` must draw those 2 cleanly without throwing, duplicating IDs, or creating `undefined` card entries (pinned in Task 4).
2. **Folder import containing non-image files:** Selecting a folder containing `.txt`, `.DS_Store`, `Thumbs.db`, or subdirectories alongside `.png`/`.jpg`/`.webp` card faces must silently filter to valid image MIME/extensions and ignore non-images (pinned in Task 4).
3. **PDF page bounds & concurrent page flips:** Typing page `0`, `-5`, or `9999` into a PDF's page input must clamp to `[1, pageCount]`, and rapid page clicks must cancel/ignore stale `page.render()` tasks so canvas races never blank the PDF (pinned in Task 2).
4. **Character sheet background drag vs. field drag:** Dragging a field on a character sheet in Edit mode—or scrolling a Number field with the mouse wheel in Play mode—must never pan the canvas, zoom the canvas, or drag the sheet background (pinned in Task 3).
5. **Card Lightbox zoom/pan bounds & Escape dismiss:** Zooming a blown-up card in the inspector must stay clamped to `[1, 4]` and pressing `Escape` must close only the lightbox without deselecting or deleting underlying canvas objects (pinned in Task 5).

---

## File Structure

- `src/storage/blobUrlCache.ts`: Ref-counted `BlobHash -> ObjectURL` cache + `useBlobUrl(hash)` React hook (automatically revokes unused URLs).
- `src/engine/pdfRuntime.ts`: Offline `pdfjs-dist` worker configuration + cached `BlobHash -> PDFDocumentProxy` loader + page render helper with cancellation.
- `src/engine/decks.ts`: Pure deterministic deck engine (`createDeck`, `shuffleDeck`, `drawCards`, `returnCardToDeck`, `discardCard`, `recallAllCards`, `filterImageFiles`) + built-in default SVG card back data URI.
- `src/store/slices/assetsActions.ts`: Store helpers wired into `useCampaignStore` for PDFs, Image Maps/Tokens, Character Sheets, Card Decks, and Drawn Cards.
- `src/components/canvas/ImageAssetItem.tsx`: Movable/resizable/rotatable Map or Token on canvas (grid-center snap for tokens, circular portrait frame, colored ring, badge/label, lock).
- `src/components/canvas/PdfAssetItem.tsx`: Movable/resizable PDF sitting on the canvas with Prev/Next, jump-to-page, page bookmarks, "Pop Out Page" duplicate (shared `blobHash`), and "Lock as Map" mode.
- `src/components/canvas/CharacterSheetItem.tsx`: Canvas-anchored Character Sheet with non-draggable background, Edit/Play mode, 18px drag grip handle + 14px resize handle on fields, text/number-wheel/checkbox controls.
- `src/components/canvas/DeckPileItem.tsx`: Movable deck pile on canvas with remaining count badge, click/drag Draw 1, and quick Draw N / Shuffle / Recall popover.
- `src/components/canvas/DrawnCardItem.tsx`: Movable/resizable drawn card on canvas with Flip, Rotate (`0/90/180/270`), Discard, Return to Deck, and Double-click / `Space` Lightbox trigger.
- `src/components/CardLightbox.tsx`: Full-viewport card zoom (`1x–4x`) & pan inspector modal with `Esc`/backdrop dismiss.
- `src/components/panels/CharacterSheetPanel.tsx`: Multi-sheet selector, upload image/PDF page, Edit/Play toggle, Add Text/Number/Checkbox, selected field font size.
- `src/components/panels/CardDecksPanel.tsx`: Folder or multi-file deck creator (optional card back), deck list with rename, Draw N, Shuffle, Shuffle Discard In, Recall All, Delete.
- `src/components/TabletopAssetsLayer.tsx`: Renders all Plan 2 canvas items sorted by layer order & `zIndex` + drag-and-drop file ingestion onto `CanvasViewport`.

---

### Task 1: Blob URL Cache, Offline `pdfjs-dist` Runtime & Image/Token Assets

**Files:**
- Modify: `package.json` (add `pdfjs-dist`)
- Create: `src/storage/blobUrlCache.ts`
- Create: `src/engine/pdfRuntime.ts`
- Create: `src/store/slices/assetsActions.ts`
- Modify: `src/store/useCampaignStore.ts`
- Create: `src/components/canvas/ImageAssetItem.tsx`
- Test: `tests/engine/assetsAndTokens.test.tsx`

**Interfaces:**
- Consumes: `TableAsset`, `BlobHash` (`src/types/campaign.ts`), `putBlob`, `getBlob` (`src/storage/blobStore.ts`), `snapToGrid` (`src/engine/grid.ts`), `useCanvasDrag` (`src/hooks/useCanvasDrag.ts`), `useCampaignStore` (`src/store/useCampaignStore.ts`)
- Produces:
  - `src/storage/blobUrlCache.ts`: `useBlobUrl(hash: BlobHash | null): string | null`, `acquireBlobUrl(hash: BlobHash): Promise<string | null>`, `releaseBlobUrl(hash: BlobHash): void`
  - `src/engine/pdfRuntime.ts`: `loadPdfDocument(hash: BlobHash): Promise<PDFDocumentProxy>`, `clampPage(page: number, pageCount: number): number`, `renderPdfPageToCanvas(hash: BlobHash, page: number, scale: number, canvas: HTMLCanvasElement, signal?: AbortSignal): Promise<void>`
  - Store actions: `addImageAsset(opts: { title: string; blobHash: BlobHash; role: 'map' | 'token'; x: number; y: number; width: number; height: number }): string`, `updateAsset(id: string, patch: Partial<TableAsset>): void`, `deleteAsset(id: string): void`

- [ ] **Step 1: Install `pdfjs-dist`**
  Run: `npm install pdfjs-dist`

- [ ] **Step 2: Write the failing test**
```tsx
// tests/engine/assetsAndTokens.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';
import { clampPage } from '../../src/engine/pdfRuntime';

describe('Image/Token assets & PDF page clamping', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Assets')));

  it('places map assets on the Map layer and token assets on the Token layer with defaults', () => {
    const store = useCampaignStore.getState();
    const mapId = store.addImageAsset({ title: 'Dungeon', blobHash: 'a'.repeat(64), role: 'map', x: 0, y: 0, width: 800, height: 600 });
    const tokId = store.addImageAsset({ title: 'Hero', blobHash: 'b'.repeat(64), role: 'token', x: 50, y: 50, width: 50, height: 50 });

    const { assets, layers } = useCampaignStore.getState().campaign;
    const mapLayer = layers.find((l) => l.kind === 'map')!.id;
    const tokLayer = layers.find((l) => l.kind === 'token')!.id;
    expect(assets.find((a) => a.id === mapId)?.layerId).toBe(mapLayer);
    expect(assets.find((a) => a.id === tokId)).toMatchObject({ layerId: tokLayer, role: 'token', tokenFrame: 'circle' });
  });

  it('clamps PDF page requests safely to [1, pageCount]', () => {
    expect(clampPage(0, 12)).toBe(1);
    expect(clampPage(-5, 12)).toBe(1);
    expect(clampPage(999, 12)).toBe(12);
    expect(clampPage(4, 12)).toBe(4);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run tests/engine/assetsAndTokens.test.tsx`
  Expected: FAIL with module not found.

- [ ] **Step 4: Implement `blobUrlCache.ts`, `pdfRuntime.ts`, `assetsActions.ts`, and `ImageAssetItem.tsx`**
  Configure `GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()` so the worker is bundled locally with zero CDN calls. In `renderPdfPageToCanvas`, track active `RenderTask` per canvas and call `task.cancel()` before starting a new render or when `signal.aborted`. In `ImageAssetItem`, support token center-snapping on drag end when `grid.snap && asset.role === 'token'`, circular frame CSS (`border-radius: 50%`), border ring color, HP/status badge input, 90° rotate button, and lock toggle.

- [ ] **Step 5: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/assetsAndTokens.test.tsx && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 6: Commit**
```bash
git add package.json package-lock.json src/storage/blobUrlCache.ts src/engine/pdfRuntime.ts src/store/ src/components/canvas/ImageAssetItem.tsx tests/engine/assetsAndTokens.test.tsx
git commit -m "feat: add blob URL cache, offline pdfjs-dist runtime, and map/token canvas assets"
```

---

### Task 2: Multi-PDF Tabletop Windows (Bookmarks, Pop-Out Page & Lock-as-Map)

**Files:**
- Create: `src/components/canvas/PdfAssetItem.tsx`
- Modify: `src/store/slices/assetsActions.ts`
- Test: `tests/components/pdfAsset.test.tsx`

**Interfaces:**
- Consumes: `loadPdfDocument`, `renderPdfPageToCanvas`, `clampPage` (`src/engine/pdfRuntime.ts`), `useCampaignStore`, `useCanvasDrag`
- Produces:
  - Store actions:
    - `addPdfAsset(opts: { title: string; blobHash: BlobHash; pageCount: number; x: number; y: number; currentPage?: number }): string`
    - `setPdfPage(assetId: string, page: number): void`
    - `addPdfBookmark(assetId: string, page: number, label: string): void`
    - `removePdfBookmark(assetId: string, page: number): void`
    - `popOutPdfPage(assetId: string, page?: number): string | null` (creates a second `TableAsset` of kind `'pdf'` sharing the identical `blobHash`, offset `+40, +40` in world space)
    - `togglePdfLockAsMap(assetId: string): void` (moves to `map` layer and sets `lockAsMap: true`, `locked: true`, or restores)
  - Component: `PdfAssetItem({ asset }: { asset: Extract<TableAsset, { kind: 'pdf' }> })`

- [ ] **Step 1: Write the failing tests (including Review Focus #3)**
```tsx
// tests/components/pdfAsset.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('Multi-PDF tabletop actions', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('PDFs')));

  it('clamps page navigation, manages bookmarks, pops out a page sharing the same blobHash, and locks as map', () => {
    const store = useCampaignStore.getState();
    const hash = 'c'.repeat(64);
    const id = store.addPdfAsset({ title: 'Mythic 2e.pdf', blobHash: hash, pageCount: 250, x: 10, y: 20 });

    store.setPdfPage(id, 999);
    expect(useCampaignStore.getState().campaign.assets[0]).toMatchObject({ currentPage: 250 });
    store.setPdfPage(id, 212);
    store.addPdfBookmark(id, 212, 'Fate Chart');

    const poppedId = store.popOutPdfPage(id, 220)!;
    const popped = useCampaignStore.getState().campaign.assets.find((a) => a.id === poppedId);
    expect(popped).toMatchObject({ kind: 'pdf', blobHash: hash, currentPage: 220, x: 50, y: 60 });

    store.togglePdfLockAsMap(id);
    const mapLayerId = useCampaignStore.getState().campaign.layers.find((l) => l.kind === 'map')!.id;
    expect(useCampaignStore.getState().campaign.assets.find((a) => a.id === id)).toMatchObject({
      lockAsMap: true,
      locked: true,
      layerId: mapLayerId,
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/pdfAsset.test.tsx`
  Expected: FAIL (`addPdfAsset` not defined).

- [ ] **Step 3: Implement PDF store actions in `assetsActions.ts` and `PdfAssetItem.tsx`**
  Render PDF header (title, Pop-Out button, Lock-as-Map toggle, Delete), toolbar (Prev, numeric page input clamped via `clampPage`, `/ pageCount`, Next, internal PDF resolution `-`/`+`, Bookmark star + bookmark pill strip), and `<canvas>` invoking `renderPdfPageToCanvas` with an `AbortController` cleanup on page/scale change. When `lockAsMap` is true, collapse chrome to a subtle hover unlock chip and disable drag/resize so tokens and drawings interact freely on top.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/components/pdfAsset.test.tsx && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/store/slices/assetsActions.ts src/components/canvas/PdfAssetItem.tsx tests/components/pdfAsset.test.tsx
git commit -m "feat: add multi-PDF tabletop windows with bookmarks, pop-out pages, and lock-as-map mode"
```

---

### Task 3: Interactive Character Sheets on the Infinite Canvas (Fixed Handles & Play/Edit Modes)

**Files:**
- Create: `src/components/canvas/CharacterSheetItem.tsx`
- Create: `src/components/panels/CharacterSheetPanel.tsx`
- Modify: `src/store/slices/assetsActions.ts`
- Test: `tests/components/characterSheet.test.tsx`

**Interfaces:**
- Consumes: `CharacterSheet`, `SheetField` (`src/types/campaign.ts`), `useBlobUrl`, `renderPdfPageToCanvas`, `useCanvasDrag`, `useCampaignStore`
- Produces:
  - Store actions:
    - `addCharacterSheet(opts: { name: string; blobHash: BlobHash; sourceType: 'image' | 'pdf'; pdfPage?: number; width?: number; height?: number }): string`
    - `deleteCharacterSheet(id: string): void`
    - `setCharacterSheetMode(mode: 'edit' | 'play'): void`
    - `addSheetField(sheetId: string, type: SheetField['type']): string`
    - `updateSheetField(sheetId: string, fieldId: string, patch: Partial<SheetField>): void`
    - `deleteSheetField(sheetId: string, fieldId: string): void`
  - Components: `CharacterSheetItem`, `CharacterSheetPanel`

- [ ] **Step 1: Write the failing tests (including Review Focus #4)**
```tsx
// tests/components/characterSheet.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';
import { CharacterSheetItem } from '../../src/components/canvas/CharacterSheetItem';

describe('CharacterSheetItem', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Sheets')));

  it('renders non-draggable background, 18px edit drag handle, and wheel-increments number fields in Play mode without bubbling to canvas zoom', () => {
    const store = useCampaignStore.getState();
    const sheetId = store.addCharacterSheet({ name: 'Traveller.png', blobHash: 'd'.repeat(64), sourceType: 'image' });
    const fieldId = store.addSheetField(sheetId, 'number');
    store.setCharacterSheetMode('edit');

    const parentWheel = vi.fn();
    const { rerender } = render(
      <div onWheel={parentWheel}>
        <CharacterSheetItem sheet={useCampaignStore.getState().campaign.characterSheets[0]!} />
      </div>
    );

    expect(screen.getByTestId(`sheet-field-drag-${fieldId}`)).toBeInTheDocument();

    useCampaignStore.getState().setCharacterSheetMode('play');
    rerender(
      <div onWheel={parentWheel}>
        <CharacterSheetItem sheet={useCampaignStore.getState().campaign.characterSheets[0]!} />
      </div>
    );

    const numInput = screen.getByRole('spinbutton');
    fireEvent.wheel(numInput, { deltaY: -100 });
    expect(useCampaignStore.getState().campaign.characterSheets[0]!.fields[0]!.value).toBe(1);
    expect(parentWheel).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/characterSheet.test.tsx`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement sheet store actions, `CharacterSheetItem.tsx`, and `CharacterSheetPanel.tsx`**
  Render background image/PDF with `pointer-events: none; user-select: none` and `draggable={false}` so sheet dragging happens strictly from the sheet's `.window-header`. In `edit` mode, render an `18×18px` grab handle (`data-testid="sheet-field-drag-${field.id}"`) and a `14×14px` bottom-right resize handle on every field, plus a delete `×` button. In `play` mode, hide edit chrome, enable direct input editing, and stop wheel event propagation on `number` fields while incrementing/decrementing value by `±1`.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/components/characterSheet.test.tsx && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/store/slices/assetsActions.ts src/components/canvas/CharacterSheetItem.tsx src/components/panels/CharacterSheetPanel.tsx tests/components/characterSheet.test.tsx
git commit -m "feat: add canvas-anchored interactive character sheets with edit handles and play mode"
```

---

### Task 4: Pure Card Deck Engine (Folder Filter, Shuffle, Draw 1 / Draw N Spread, Discard, Recall)

**Files:**
- Create: `src/engine/decks.ts`
- Modify: `src/store/slices/assetsActions.ts`
- Test: `tests/engine/decks.test.ts`

**Interfaces:**
- Consumes: `CardDeck`, `CardDefinition`, `DrawnCard`, `BlobHash`, `LayerId` (`src/types/campaign.ts`)
- Produces:
  - `src/engine/decks.ts`:
    - `DEFAULT_CARD_BACK_SVG_DATA_URL: string`
    - `generateStandardPlayingCardDeckBlobs(): Promise<{ backBlobHash: BlobHash; cards: CardDefinition[] }>` (generates crisp offline SVG 52 standard playing cards + 2 Jokers = 54 cards stored in `blobStore` for 1-click OPSE/solo spawning)
    - `filterImageFiles(files: File[]): File[]`
    - `createDeckState(opts: { id: string; name: string; backBlobHash: BlobHash | null; cards: CardDefinition[]; layerId: LayerId; x: number; y: number; zIndex: number }): CardDeck`
    - `shufflePile<T>(items: readonly T[], rng?: () => number): T[]`
    - `drawFromDeck(deck: CardDeck, count: number, startZ: number, opts?: { faceUp?: boolean; spreadGap?: number }): { deck: CardDeck; drawn: DrawnCard[] }`
    - `discardDrawnCard(deck: CardDeck, card: DrawnCard): CardDeck`
    - `returnCardToDeck(deck: CardDeck, card: DrawnCard, position: 'top' | 'bottom' | 'shuffle', rng?: () => number): CardDeck`
    - `recallAllToDeck(deck: CardDeck, allDrawnCards: DrawnCard[]): { deck: CardDeck; remainingDrawnCards: DrawnCard[] }`

- [ ] **Step 1: Write the failing tests (including Review Focus #1 & #2)**
```ts
// tests/engine/decks.test.ts
import { describe, it, expect } from 'vitest';
import { createDeckState, shufflePile, drawFromDeck, discardDrawnCard, returnCardToDeck, recallAllToDeck, filterImageFiles } from '../../src/engine/decks';

describe('deck engine', () => {
  const cards = ['c1', 'c2', 'c3'].map((id) => ({ id, name: `${id}.png`, faceBlobHash: id.padEnd(64, '0') }));

  it('draws N cards in a non-overlapping horizontal spread and caps cleanly when fewer remain', () => {
    const deck = createDeckState({ id: 'dk1', name: 'Tarot', backBlobHash: null, cards, layerId: 'tok', x: 100, y: 100, zIndex: 10 });
    const { deck: after2, drawn: d2 } = drawFromDeck(deck, 2, 20);
    expect(d2).toHaveLength(2);
    expect(after2.drawPile).toHaveLength(1);
    expect(d2[1]!.x).toBeGreaterThan(d2[0]!.x);

    const { deck: after5, drawn: d5 } = drawFromDeck(after2, 5, 30);
    expect(d5).toHaveLength(1);
    expect(after5.drawPile).toHaveLength(0);
  });

  it('supports deterministic shuffle, discard, return-to-bottom, and recall all', () => {
    const deck = createDeckState({ id: 'dk1', name: 'Oracle', backBlobHash: null, cards, layerId: 'tok', x: 0, y: 0, zIndex: 1 });
    expect(shufflePile(['a', 'b', 'c'], () => 0)).toEqual(['b', 'c', 'a']);

    const { deck: d1, drawn } = drawFromDeck(deck, 2, 10);
    const afterDiscard = discardDrawnCard(d1, drawn[0]!);
    expect(afterDiscard.discardPile).toEqual([drawn[0]!.cardId]);

    const afterReturn = returnCardToDeck(afterDiscard, drawn[1]!, 'bottom');
    expect(afterReturn.drawPile[0]).toBe(drawn[1]!.cardId);

    const { deck: recalled, remainingDrawnCards } = recallAllToDeck(afterReturn, []);
    expect(recalled.drawPile).toHaveLength(3);
    expect(recalled.discardPile).toHaveLength(0);
    expect(remainingDrawnCards).toHaveLength(0);
  });

  it('filters folder selections down to valid image files only', () => {
    const files = [
      new File(['x'], 'card1.png', { type: 'image/png' }),
      new File(['x'], 'card2.webp', { type: 'image/webp' }),
      new File(['x'], 'readme.txt', { type: 'text/plain' }),
      new File(['x'], '.DS_Store', { type: '' }),
    ];
    expect(filterImageFiles(files).map((f) => f.name)).toEqual(['card1.png', 'card2.webp']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/engine/decks.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/engine/decks.ts` and wire deck actions into `assetsActions.ts`**
  Implement Fisher-Yates `shufflePile` with optional `rng = Math.random`, horizontal spread layout `(deck.x + deck.width + 24 + i * (deck.width + spreadGap))` for `drawFromDeck` (popping from top = end of `drawPile`), `discardDrawnCard`, `returnCardToDeck`, `recallAllToDeck`, and `filterImageFiles` (accepting `image/*` or `.png/.jpg/.jpeg/.webp/.gif/.avif/.svg`). Wire `createDeck`, `shuffleDeck`, `drawFromDeck`, `flipDrawnCard`, `rotateDrawnCard`, `discardDrawnCard`, `returnDrawnCard`, `recallDeck`, `deleteDeck` into `useCampaignStore`.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `npx vitest run tests/engine/decks.test.ts && npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/engine/decks.ts src/store/slices/assetsActions.ts tests/engine/decks.test.ts
git commit -m "feat: add pure deterministic card deck engine with group spreads, discard, and recall"
```

---

### Task 5: Card Deck UI, Drawn Cards, Zoom/Pan Card Lightbox & Canvas Integration

**Files:**
- Create: `src/components/canvas/DeckPileItem.tsx`
- Create: `src/components/canvas/DrawnCardItem.tsx`
- Create: `src/components/CardLightbox.tsx`
- Create: `src/components/panels/CardDecksPanel.tsx`
- Create: `src/components/TabletopAssetsLayer.tsx`
- Modify: `src/App.tsx`, `src/components/Shell.tsx`
- Test: `tests/components/cardDeckAndLightbox.test.tsx`

**Interfaces:**
- Consumes: `useCampaignStore`, `useBlobUrl`, `useCanvasDrag`, `DEFAULT_CARD_BACK_SVG_DATA_URL`, `filterImageFiles` (`src/engine/decks.ts`), `PdfAssetItem`, `ImageAssetItem`, `CharacterSheetItem`
- Produces:
  - `CardLightbox({ imageUrl: string; title: string; onClose: () => void })`: Full-viewport modal with zoom (`1x–4x`, wheel + `+/-` buttons + Reset), pointer-drag pan, and `Escape`/backdrop close.
  - `TabletopAssetsLayer`: Renders all `assets`, `characterSheets`, `decks`, and `drawnCards` inside `CanvasViewport`, plus drag-and-drop file upload handler (images -> Map/Token prompt or drop default; PDFs -> `addPdfAsset`).

- [ ] **Step 1: Write the failing tests (including Review Focus #5)**
```tsx
// tests/components/cardDeckAndLightbox.test.tsx
import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { CardLightbox } from '../../src/components/CardLightbox';

describe('CardLightbox', () => {
  it('clamps zoom within [1, 4] and closes on Escape without propagating', () => {
    const onClose = vi.fn();
    const windowKeyDown = vi.fn();
    window.addEventListener('keydown', windowKeyDown);

    render(<CardLightbox imageUrl="data:image/png;base64,AA==" title="The Hermit" onClose={onClose} />);
    const zoomIn = screen.getByRole('button', { name: /zoom in/i });
    const zoomOut = screen.getByRole('button', { name: /zoom out/i });

    for (let i = 0; i < 10; i++) fireEvent.click(zoomIn);
    expect(screen.getByTestId('lightbox-zoom-label')).toHaveTextContent('400%');

    for (let i = 0; i < 10; i++) fireEvent.click(zoomOut);
    expect(screen.getByTestId('lightbox-zoom-label')).toHaveTextContent('100%');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    window.removeEventListener('keydown', windowKeyDown);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/components/cardDeckAndLightbox.test.tsx`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `CardLightbox.tsx`, `DeckPileItem.tsx`, `DrawnCardItem.tsx`, `CardDecksPanel.tsx`, `TabletopAssetsLayer.tsx`, and mount into `App.tsx` / `Shell.tsx`**
  In `CardDecksPanel`, provide **"Import Folder"** (`<input type="file" webkitdirectory multiple />`), **"Select Card Images"**, and a 1-click **"Spawn Standard 54-Card Deck"** preset button (`generateStandardPlayingCardDeckBlobs`, great for OPSE & card-driven solo games), plus optional **"Card Back Image"** (defaults to `DEFAULT_CARD_BACK_SVG_DATA_URL`). For each deck, show editable name, remaining & discard counts, **Draw 1**, **Draw N** (number input + button), **Shuffle**, **Recall All**, and **Delete**. In `DrawnCardItem`, render hover action strip (Inspect Zoom, Flip, Rotate 90°, Discard, Return to Deck) and trigger `CardLightbox` on double-click or `Space` while focused/hovered. Wire `CardDecksPanel` and `CharacterSheetPanel` as tabs in `Shell`'s right drawer and mount `TabletopAssetsLayer` inside `CanvasViewport`.

- [ ] **Step 4: Run full Plan 1 + Plan 2 test suite & build**
  Run: `npx vitest run && npx tsc --noEmit && npm run build`
  Expected: All tests PASS, 0 TS errors, production bundle builds with offline `pdf.worker.min.mjs` in `dist/`.

- [ ] **Step 5: Commit**
```bash
git add src/components/ src/App.tsx tests/components/cardDeckAndLightbox.test.tsx
git commit -m "feat: complete Plan 2 card decks, lightbox inspector, and tabletop asset layer"
```
