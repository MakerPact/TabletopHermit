# Tabletop Hermit v2 — Build Progress

> Live checklist for the autonomous build on branch `v2-remake` (v1 is preserved at tag `v1-legacy` / branch `main`).
> Specs & plans: `docs/superpowers/specs/` and `docs/superpowers/plans/` (including cross-plan rulings in `docs/superpowers/plans/00-cross-plan-rulings.md`).
> Method: subagent-driven development (implementer → spec/quality review per task → final whole-branch review).
> Last updated: 2026-12-10 21:34 (Plan 1, Plan 2 & Plan 3 complete in Native mode)

## Next Pickup Point (Resume Here)
- **Start Plan 4 Task 1** (`docs/superpowers/plans/2026-12-05-plan-4-generators-story-journal-and-audio.md`) — 2×d100 name combiners + procedural generators, Progress Clocks & Trackers, Story Workspace + Auto-Log Journal, Mic Recorder + Audio Clips, Voice Recorder UI, full shell assembly, README — then Final whole-branch review.

## How to resume / try it
- `npm install && npm run dev` → open the printed localhost URL. `npm run build && npm run preview` for the offline PWA build.
- `npx vitest run` runs all tests (currently 17 files, 82/82 passing).

## Plan 1 — Core Canvas, Layers, Grid, Drawing, Storage & PWA
- [x] Task 1: Scaffold (Vite/React/TS/PWA/Vitest) + CampaignDocument schema (`0a78225`, reviewed)
- [x] Task 2: IndexedDB blob store + `.hermit` archive (`0005f92`, reviewed)
- [x] Task 3: Camera / grid / ruler engines (`1ba980d` + `3bec5ad`, reviewed)
- [x] Task 4: Drawing engine + `useCanvasDrag` (`94342e1`, reviewed)
- [x] Task 5: Zustand campaign store (undo/redo, locks, autosave) (`294c88e`, reviewed)
- [x] Task 6: Themes + collapsible shell + panels (`a5854cb`, reviewed)
- [x] Task 7: Canvas viewport, sticky notes, hotkeys, PWA build (`97cc4af`, reviewed)

## Plan 2 — Assets: PDFs, Maps/Tokens, Character Sheets, Card Decks
- [x] Task 1: Blob URL cache, offline pdf.js runtime, image/token assets
- [x] Task 2: Multi-PDF windows (bookmarks, pop-out, lock-as-map)
- [x] Task 3: Interactive character sheets
- [x] Task 4: Card deck engine (+ 54-card preset)
- [x] Task 5: Deck UI, lightbox, tabletop assets layer

## Plan 3 — Dice, Mythic Oracle, 49 Meaning Tables
- [x] Task 1: Dice engine + roller panel (`a8cf762`)
- [x] Task 2: Oracle core (chaos modes, fate, physical dice, event focus, scene) (`720ba3d`)
- [x] Task 3: Weighted threads/characters, progress tracks, keyed scenes, Oracle panel (`42119d3`)
- [x] Task 4: 49 offline meaning tables + engine (`77ee4d7`)
- [x] Task 5: Meaning tables UI, favorites, custom import (`1afd386`)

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
