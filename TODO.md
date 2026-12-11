# Tabletop Hermit v2 — Build Progress & Roadmap

> Live checklist for Tabletop Hermit v2 on branch `v2-remake` (v1 is preserved at tag `v1-legacy` / branch `main`).
> Specs & plans: `docs/superpowers/specs/` and `docs/superpowers/plans/` (including cross-plan rulings in `docs/superpowers/plans/00-cross-plan-rulings.md`).
> Last updated: 2026-12-11 00:38 (Resizable Side Drawers + Character Sheet Fix + Hold-Z Fullscreen Card Hotkey on `main`)

## Status: v2.0+ Complete on `main`
- **Branch:** `main` (v1 preserved at tag `v1-legacy` and in `legacy/`)
- **Automated Tests:** 25/25 test files, **104/104 tests passing** (`npx vitest run`)
- **TypeScript:** 0 errors (`npx tsc --noEmit`)
- **Offline PWA Build:** `npm run build` clean (`dist/sw.js`, `dist/manifest.webmanifest`, zero external CDN URLs)

## How to Launch & Try It
- **Bazzite Linux / Linux / macOS:** `./launch.sh` (auto-installs, builds if needed, and opens in browser)
- **Windows 10 / 11:** Double-click `launch.bat`
- **Dev Mode:** `./launch.sh --dev` or `npm run dev`
- **Tests:** `npm test` (`npx vitest run`)

---

## Completed Milestones (v2.0)

### Plan 1 — Core Canvas, Layers, Grid, Drawing, Storage & PWA
- [x] Task 1: Scaffold (Vite/React/TS/PWA/Vitest) + CampaignDocument schema (`0a78225`, reviewed)
- [x] Task 2: IndexedDB blob store + `.hermit` archive (`0005f92`, reviewed)
- [x] Task 3: Camera / grid / ruler engines (`1ba980d` + `3bec5ad`, reviewed)
- [x] Task 4: Drawing engine + `useCanvasDrag` (`94342e1`, reviewed)
- [x] Task 5: Zustand campaign store (undo/redo, locks, autosave) (`294c88e`, reviewed)
- [x] Task 6: Themes + collapsible shell + panels (`a5854cb`, reviewed)
- [x] Task 7: Canvas viewport, sticky notes, hotkeys, PWA build (`97cc4af`, reviewed)

### Plan 2 — Assets: PDFs, Maps/Tokens, Character Sheets, Card Decks
- [x] Task 1: Blob URL cache, offline pdf.js runtime, image/token assets (`47ba8ed`)
- [x] Task 2: Multi-PDF windows (bookmarks, pop-out, lock-as-map) (`ad92c15`)
- [x] Task 3: Interactive character sheets (`87d811d`)
- [x] Task 4: Card deck engine (+ 54-card preset) (`bb2486b`)
- [x] Task 5: Deck UI, lightbox, tabletop assets layer (`5573871`)

### Plan 3 — Dice, Mythic Oracle, 49 Meaning Tables
- [x] Task 1: Dice engine + roller panel (`a8cf762`)
- [x] Task 2: Oracle core (chaos modes, fate, physical dice, event focus, scene) (`720ba3d`)
- [x] Task 3: Weighted threads/characters, progress tracks, keyed scenes, Oracle panel (`42119d3`)
- [x] Task 4: 49 offline meaning tables + engine (`77ee4d7`)
- [x] Task 5: Meaning tables UI, favorites, custom import (`1afd386`)

### Plan 4 — Generators, Clocks, Story Journal, Mic Recorder
- [x] Task 1: 2×d100 name combiners + procedural generators (`e0d0284`)
- [x] Task 2: Progress clocks & trackers (`276cd94`)
- [x] Task 3: Story workspace + auto-log journal (`143637a`)
- [x] Task 4: Mic recorder controller + audio clips (`973b98a`)
- [x] Task 5: Voice recorder UI, full shell assembly, README (`fa74bac`)

### Final Review, Launchers, Canvas Upgrade, 3D Dice Tray & Modular Sheets
- [x] Whole-branch review + fixes (`929ca9e` — fixed undefined CSS theme tokens across Plan 2/4 UI, hardened archive schema validation & manifest parsing, added WAI-ARIA tab focus & CampaignManager busy guard, added full-campaign `.hermit` round-trip test)
- [x] 1-click cross-platform launchers (`launch.sh`, `launch.bat`, `npm start`) + easy-start `README.md` (`1f5d034`)
- [x] Excalidraw-style canvas upgrade (`e21aa2d` — 8-handle shape/group resizing, marquee box multi-select, Arrow & Diamond shapes, Fill toggle, quadratic-smoothed freehand pen, 10 Z-levels preset + Up/Down Z-order controls)
- [x] Playtest UI polish (`3668cc6` — Oracle live `[Yes/No]` odds brackets & button overflow fix, Dice `+/-` layout fix & Clear button, Canvas Text font selector, Journal Chaos Factor selector + Scene Check & Beat bar)
- [x] Offline 3D-Style Felt Dice Tray (`DiceTray.tsx` — tumbling polyhedral dice with crit max/min glow, inline & pop-out floating box modes, Web Audio wooden dice clatter sound + mute toggle)
- [x] Configurable Modular Character Sheet Builder (`modularSheets.ts`, `ModularSheetBuilder.tsx` — inspired by Character Sheet Online, Fari, and Quest Portal: 4 starter templates [OSR/5e, Traveller, Ironsworn, Blank], 6 reorderable block types [Stats, Resource Bars, Pips, Skills/Roll Macros with `#STAT` variable linking, Inventory with auto weight, Notes], Edit/Play modes, Split-View, JSON template export/import, and full `.hermit` archive save/restore)
- [x] Modular Character Sheet editing fix (`assetsActions.ts`, `ModularSheetBuilder.tsx` — fixed Immer draft Proxy `DataCloneError` in `updateModularBlock`, added tolerant `NumericInput` for free typing/negative numbers/up-down arrows, and fixed single-attribute add/remove in Edit mode)
- [x] Hold-to-Fullscreen Card Hotkey (`App.tsx`, `CardLightbox.tsx`, `DrawnCardItem.tsx` — hold `Z` while hovering or selecting any drawn card to view it fullscreen; release `Z` to close immediately; `Ctrl+Z` undo preserved)
- [x] Resizable Side Drawers (`Shell.tsx`, `RightDrawer.tsx`, `layout.css` — click-and-drag edge resizers on both Left and Right drawers, clamped at current minimum widths `292px` / `320px` so they can only grow wider, double-click to reset, `localStorage` persistence, and collapse/unfold always restores the last dragged width)
- [x] Final verification (104/104 tests, `tsc --noEmit`, `vite build`, offline PWA check)
- [x] Merged `v2-remake` → `main`

---

## What's Next (Post-v2.0 Backlog & Polish)

### Ready Now (Release & Playtest)
- [ ] **Push `main` (and `v1-legacy` tag) to GitHub** and optionally tag `v2.0.0`.
- [ ] **Live Browser Playtest (Bazzite & Windows):** Run `./launch.sh` / `launch.bat`, test all 3 themes (`discord`, `light`, `rose`), multi-PDFs, card decks, microphone recording, `.hermit` export/import, and PWA desktop install.

### High-Value Polish (v2.0.x)
- [ ] **PWA PNG Icons (`192×192`, `512×512`, maskable):** Add raster PNG icons alongside `public/icon.svg` in `public/manifest.webmanifest` for sharper taskbar/launcher icons on Windows 10/11 and KDE/GNOME.
- [ ] **Expand Auto-Log Coverage:** Wire `journalAutoLog` into Meaning Table rolls, Procedural Generators / Name Combiners, and Card Deck draws (currently auto-logs Dice & Oracle, with manual "Log to Journal" buttons on Generators).
- [ ] **Code-Splitting (`manualChunks`):** Split `pdfjs-dist` and static `meaningTables` data into separate Vite chunks to eliminate the >500 kB bundle warning and speed up cold startup.
- [ ] **In-App Keyboard Shortcuts Modal (`?`):** Add a quick reference modal showing pan/zoom, bookmarks (`1–9` / `Shift+1–9`), undo/redo, and clock controls.

### Architecture & Refactoring (Deferred from Plan 1)
- [ ] **Split `CanvasViewport.tsx`:** Break the ~1,084-line viewport component into smaller focused hooks/sub-components (pointer handling, hotkeys, overlay rendering).
- [ ] **Drawing Engine Hardening:** Remove non-null assertions in `src/engine/drawing.ts` and add stroke-width padding to rect/circle hit-test bounds.
- [ ] **Undo Snapshot Hygiene:** Exclude `updatedAt` and `zCounter` from undo/redo snapshot diffs so undoing doesn't revert timestamps or z-order counters.

### Future Feature Ideas (v2.1+)
- [ ] **Native Desktop Binaries (Tauri v2):** Wrap static `dist/` in Tauri v2 to distribute `.AppImage` (Bazzite) and `.exe` (Windows 10/11) with zero source changes.
- [ ] **Fog of War Layer:** Paintable/revealable fog mask on top of maps and locked PDF dungeons.
- [ ] **Offline Ambient Soundboard:** Loopable local audio tracks (tavern, rain, dungeon ambience) stored as SHA-256 blobs alongside Voice Journal clips.
- [ ] **PDF Text Search & Zoom Controls:** In-window search and independent zoom slider inside PDF windows.

---

## Rulings & Reference Notes
- Cross-plan rulings R1–R7 are recorded in `docs/superpowers/plans/00-cross-plan-rulings.md`.
- Plan 1 review history is logged in `.superpowers/sdd/2026-12-05-plan-1-core-canvas-and-storage/progress.md`.
