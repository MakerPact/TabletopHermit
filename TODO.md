# Tabletop Hermit v2 — Build Progress

> Live checklist for the overnight autonomous build on branch `v2-remake` (v1 is preserved at tag `v1-legacy` / branch `main`).
> Specs & plans: `docs/superpowers/specs/` and `docs/superpowers/plans/`. Method: subagent-driven development (implementer → spec/quality review per task → final whole-branch review).
> Last updated: 2026-12-05 01:45 (build starting)

## How to resume / try it
- `npm install && npm run dev` → open the printed localhost URL (once built). `npm run build && npm run preview` for the offline PWA build.
- `npx vitest run` runs all tests.

## Plan 1 — Core Canvas, Layers, Grid, Drawing, Storage & PWA
- [x] Task 1: Scaffold (Vite/React/TS/PWA/Vitest) + CampaignDocument schema
- [x] Task 2: IndexedDB blob store + `.hermit` archive
- [x] Task 3: Camera / grid / ruler engines
- [ ] Task 4: Drawing engine + `useCanvasDrag`
- [ ] Task 5: Zustand campaign store (undo/redo, locks, autosave)
- [ ] Task 6: Themes + collapsible shell + panels
- [ ] Task 7: Canvas viewport, sticky notes, hotkeys, PWA build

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
_(appended as the build proceeds)_
