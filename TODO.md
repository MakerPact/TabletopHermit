# Tabletop Hermit v2 — Build Progress

> Live checklist for the autonomous build on branch `v2-remake` (v1 is preserved at tag `v1-legacy` / branch `main`).
> Specs & plans: `docs/superpowers/specs/` and `docs/superpowers/plans/` (including cross-plan rulings in `docs/superpowers/plans/00-cross-plan-rulings.md`).
> Method: subagent-driven development (implementer → spec/quality review per task → final whole-branch review).
> Last updated: 2026-12-05 19:01 (paused by user; resuming 2026-12-12)

## Next Pickup Point (Resume Here)
1. **Review Plan 1 Task 7 (`ef2f677..97cc4af`)** — implementation is already committed (`97cc4af`), all 7 test files / 55 tests pass, `tsc --noEmit` reports 0 errors, and the PWA builds cleanly (`dist/sw.js`). Its review diff package is already generated at `.superpowers/sdd/2026-12-05-plan-1-core-canvas-and-storage/review-ef2f677..97cc4af.diff` (note: `src/components/CanvasViewport.tsx` is 1,084 lines).
2. **Mark Plan 1 Task 7 complete** in `TODO.md` and `.superpowers/sdd/2026-12-05-plan-1-core-canvas-and-storage/progress.md`.
3. **Start Plan 2 Task 1** (`docs/superpowers/plans/2026-12-05-plan-2-assets-pdfs-decks-sheets.md` — Blob URL cache, offline `pdfjs-dist` runtime, image/token assets) and continue through Plans 2 → 3 → 4 → Final whole-branch review.

## How to resume / try it
- `npm install && npm run dev` → open the printed localhost URL. `npm run build && npm run preview` for the offline PWA build.
- `npx vitest run` runs all tests (currently 7 files, 55/55 passing).

## Plan 1 — Core Canvas, Layers, Grid, Drawing, Storage & PWA
- [x] Task 1: Scaffold (Vite/React/TS/PWA/Vitest) + CampaignDocument schema (`0a78225`, reviewed)
- [x] Task 2: IndexedDB blob store + `.hermit` archive (`0005f92`, reviewed)
- [x] Task 3: Camera / grid / ruler engines (`1ba980d` + `3bec5ad`, reviewed)
- [x] Task 4: Drawing engine + `useCanvasDrag` (`94342e1`, reviewed)
- [x] Task 5: Zustand campaign store (undo/redo, locks, autosave) (`294c88e`, reviewed)
- [x] Task 6: Themes + collapsible shell + panels (`a5854cb`, reviewed)
- [ ] Task 7: Canvas viewport, sticky notes, hotkeys, PWA build — **implemented & passing (`97cc4af`), awaiting task review only**

## Plan 2 — Assets: PDFs, Maps/Tokens, Character Sheets, Card Decks
- [ ] Task 1: Blob URL cache, offline pdf.js runtime, image/token assets
- [ ] Task 2: Multi-PDF windows (bookmarks, pop-out, lock-as-map)
- [ ] Task 3: Interactive character sheets
- [ ] Task 4: Card deck engine (+ 54-card preset)
- [ ] Task 5: Deck UI, lightbox, tabletop assets layer

## Plan 3 — Dice, Mythic Oracle, 49 Meaning Tables
- [ ] Task 1: Dice engine + roller panel
- [ ] Task 2: Oracle core (chaos modes, fate, physical dice, event focus, scene)
- [ ] Task 3: Weighted threads/characters, progress tracks, keyed scenes, Oracle panel
- [ ] Task 4: 49 offline meaning tables + engine
- [ ] Task 5: Meaning tables UI, favorites, custom import

## Plan 4 — Generators, Clocks, Story Journal, Mic Recorder
- [ ] Task 1: 2×d100 name combiners + procedural generators
- [ ] Task 2: Progress clocks & trackers
- [ ] Task 3: Story workspace + auto-log journal
- [ ] Task 4: Mic recorder controller + audio clips
- [ ] Task 5: Voice recorder UI, full shell assembly, README

## Final
- [ ] Whole-branch review + fixes
- [ ] Final verification (tests, tsc, build)

## Rulings & notes (decisions made while unattended)
- Cross-plan rulings R1–R7 are recorded in `docs/superpowers/plans/00-cross-plan-rulings.md`.
- Deferred minor review items for Plan 1 are logged in `.superpowers/sdd/2026-12-05-plan-1-core-canvas-and-storage/progress.md`.
