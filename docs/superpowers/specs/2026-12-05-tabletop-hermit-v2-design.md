# Tabletop Hermit v2 — Clean-Room Remake Design Specification

**Date:** 2026-12-05 (Revised)
**Status:** Proposed for Review
**Target Audience:** Solo TTRPG players (Mythic GME 2e, One Page Solo Engine, Ironsworn/Starforged, OSR/Traveller/4AD) on Bazzite Linux, Windows 10, and Windows 11.

---

## 1. Repository & Branch Audit + External Solo TTRPG Benchmarks

### Existing Repo (`main` + 4 remote branches)
- `main`, `origin/cleanup`, `origin/feature/card-deck-system`, `origin/feature/fix-known-bugs-and-ui`, `origin/refactor-asset-and-session-management` proved out the core idea (infinite canvas, grids, layers, PDFs, decks, character sheets, dice, themes), but suffered from DOM-as-state bugs, triple-registered panel listeners, base64 JSON save blowup, online CDN `pdf.js`, terminal Python server friction, and zero automated tests.

### Community Solo TTRPG Benchmarks Studied
- **`idispatch75/mythic-gme-adventures`:** Complete Mythic GME 2e Adventure Sheet workflows — Chaos Factor variations (Standard/Mid/Low/None), Fate Chart, **Physical Dice Mode** (type in your real desk dice rolls!), 45+ Meaning & Element Tables, weighted Threads & Characters lists, Thread Progress Tracks (`10/15/20` + Flashpoints), Event Focus, Scene Adjustments, and Keyed Scenes.
- **`gvorbeck/rollalone` (OPSE digital toolkit):** Procedural solo generators (Quick NPC, Dungeon Room, Hex/Wilderness Exploration, Plot Hooks), built-in standard 54-card playing card deck, and fast GM-less pacing tools.
- **`WickedCreativeSystems/solo-oracle` (Obsidian plugin):** **Auto-logging** every oracle question, roll, and prompt straight into a living story document alongside active thread/NPC trackers.

---

## 2. "One-Click" Cross-Platform Delivery Strategy (Bazzite, Windows 10, Windows 11)

1. **Offline-First Progressive Web App (Primary 1-Click Experience):**
   - Built with Vite 6 + React 19 + TypeScript 5.8 + `vite-plugin-pwa`.
   - Open once in Chrome/Edge/Brave on Bazzite, Windows 10, or Windows 11 → click **"Install App"** → native desktop / Start Menu icon that launches in its own window and works **100% offline forever**.
   - Zero Python, zero terminal server, zero external CDN dependencies at runtime.
2. **Local Memory & Portable `.hermit` Save Files:**
   - **Auto-Save Memory:** Continuous debounced auto-save to browser IndexedDB (`campaigns` + SHA-256 deduplicated `blobs` for PDFs, maps, tokens, card images, and **recorded microphone audio clips**).
   - **Multi-Campaign Switcher:** Maintain separate solo campaigns independently.
   - **One-Click Portable Export/Import (`.hermit` ZIP):** Packs `campaign.json` + all referenced binary blobs (including PDFs, card decks, and voice journal audio!) into one portable file to transfer between Bazzite and Windows 10/11.
3. **Zero-Code-Change Native Binary Path:** Static `dist/` can be wrapped in Tauri v2 later to emit `.AppImage` (Bazzite) and `.exe` (Windows 10/11) without changing application source code.

---

## 3. Architecture Designed for AI Clean-Room Implementation

- **Strict TypeScript + Zustand 5 + Immer 10:** Single serializable `CampaignDocument`; zero DOM nodes, `Blob` URLs, or `PDFDocumentProxy` references in state.
- **Single Pointer-Capture Hook (`useCanvasDrag`):** Scale-invariant (`dx / scale`, `dy / scale`) Pointer Events with `setPointerCapture` + `pointercancel` cleanup.
- **Content-Addressed Binary Storage (`idb` + `fflate`):** SHA-256 deduplicated blobs for PDFs, maps, tokens, card decks, sheet backgrounds, and voice recordings.
- **Pure Deterministic Engines + Vitest:** Every engine (`camera`, `grid`, `drawing`, `decks`, `dice`, `oracle`, `meaningTables`, `generators`, `journal`) accepts an injectable `rng: () => number = Math.random` and is unit-tested in isolation before UI wiring.

---

## 4. Complete Feature Specification

### 4.1 Core Tabletop, Storage & Packaging (Plan 1)
- **Infinite Canvas:** Pan (middle/right drag, `Space`+drag, WASD), cursor-centered zoom (`0.1–5.0`), scene bookmarks (`Shift+1..9` save, `1..9` jump), customizable room/table surface.
- **Grid & Distance Ruler:** Square & pointy-top Hex grids with corner/center snapping and a click-drag measurement ruler in cells + custom units.
- **Layers & Drawing:** Semantic layers (`Map`, `Drawings`, `Tokens & Cards`, `Overlay`) + custom layers, visibility/lock toggles, pen/line/rect/circle/text, select/multi-select, group/ungroup, lock, undo/redo (50 steps), and **Canvas Sticky Notes**.
- **Themes & Shell:** Discord-Dark (`discord` default), Warm Light (`light`, `#ebe8e2`/`#f5f3ef`), and Rose (`rose`) themes; collapsible left & right drawers persisted cleanly.
- **IndexedDB Memory + `.hermit` ZIP Archive:** Multi-campaign management, auto-save, content-addressed binary blobs (images, PDFs, audio clips), and validated ZIP export/import.

### 4.2 Tabletop Assets: Offline Multi-PDFs, Maps/Tokens, Character Sheets & Card Decks (Plan 2)
- **Multi-PDF Support ("Sitting on the Table"):** Offline `pdfjs-dist`, multiple simultaneous PDFs on the canvas, page nav + jump-to-page, **Page Bookmarks**, **Pop-Out Duplicate Page** (shares the same single `BlobHash`), and **Lock PDF as Map** mode (draw & move tokens directly over PDF maps).
- **Maps & Tokens/Minis:** Upload/drop maps or tokens; circular portrait frame, colored ring, HP/status badge, rotation, grid-center snapping.
- **Interactive Character Sheets (Fixed):** Canvas-anchored image or PDF page with strictly non-draggable background, Edit vs. Play mode, generous **18px drag grip + 14px resize handles** on fields, text/checkbox/mousewheel-number fields.
- **Card Decks + Built-in 54-Card Preset + Zoom Lightbox:**
  - Import entire folder of images (`webkitdirectory`) or multi-select + optional card back (with crisp built-in default SVG back).
  - **One-Click "Spawn Standard 54-Card Playing Card Deck"** preset (52 cards + 2 Jokers, offline SVG faces, for OPSE & card-driven solo engines).
  - Shuffle, Draw 1, **Draw N (Group Spread)**, flip, rotate (`0/90/180/270°`), Discard Pile, Return to Deck (top/bottom/shuffle), Recall All.
  - **Blown-Up Card Inspector Lightbox (`Double-click` / `Space`):** Full-viewport `1x–4x` zoom & pan modal to read small card text.

### 4.3 Dice Roller, Full Mythic-Style Solo Oracle & 45+ Meaning Tables Library (Plan 3)
- **Full Dice Roller:** Graphical SVG buttons (`d4, d6, d8, d10, d12, d20, d100, dF`) with non-overlapping count badges and `28×28px` `+/-` controls, full parser (`kh/kl/dh/dl`, exploding `!`, comma-separated pools), presets, roll history.
- **Full Mythic GME 2e-Style Adventure Sheet & Oracle:**
  - **Chaos Factor Tracker** with 4 play styles: **Standard (1–9)**, **Mid (3–6)**, **Low (4–5)**, and **None (fixed 5)**.
  - **Physical Dice Mode Toggle:** Switch between auto-rolling and typing your own physical desk dice (`d100` / `d10`) to look up Fate Checks, Event Focus, Scene Adjustments, and Meaning Tables.
  - **9-Tier Fate Chart:** Impossible → Certain with Exceptional Yes / Yes / No / Exceptional No and automatic **Doubles Random Event** detection (`11..99` where digit `<= CF`, never `100`).
  - **Event Focus Table (`1d100`) & Scene Check (`1d10` vs CF) + Scene Adjustment Table (`1d10`):** Complete end-to-end scene framing workflow.
  - **Weighted Mythic Threads & Characters Lists:** Organize up to 25 weighted slots (repeat an entry 1–3× to increase odds), roll weighted random Thread / Character, mark active/resolved, attach **Thread Progress Tracks (`10/15/20` with Flashpoint triggers)** and **Thread Discovery Check** rolls.
  - **Keyed Scenes Tracker:** Track `Trigger -> Event` conditional scenes and mark them triggered when they occur in play.
- **Comprehensive 45+ Offline Meaning & Element Tables Library:**
  - **2 Core Meaning Pairs:** `Actions (Table 1 + Table 2)` and `Descriptions (Table 1 + Table 2)`.
  - **43 Thematic Element Meaning Tables** (100 curated original entries each = **4,500+ offline prompts**, searchable & categorized):
    1. Adventure Tone, 2. Alien Species, 3. Animal Actions, 4. Army Descriptors, 5. Cavern Descriptors, 6. Characters, 7. Character Actions (Combat), 8. Character Actions (General), 9. Character Appearance, 10. Character Background, 11. Character Conversations, 12. Character Descriptors, 13. Character Identity, 14. Character Motivations, 15. Character Personality, 16. Character Skills, 17. Character Traits & Flaws, 18. City Descriptors, 19. Civilization Descriptors, 20. Creature Abilities, 21. Creature Descriptors, 22. Cryptic Message, 23. Curses, 24. Domicile Descriptors, 25. Dungeon Descriptors, 26. Dungeon Traps, 27. Forest Descriptors, 28. Gods, 29. Legends, 30. Locations, 31. Magic Item Descriptors, 32. Mutation Descriptors, 33. Names, 34. Noble House, 35. Objects, 36. Plot Twists, 37. Powers, 38. Scavenging Results, 39. Smells, 40. Sounds, 41. Spell Effects, 42. Starship Descriptors, 43. Terrain Descriptors, 44. Undead Descriptors, 45. Visions & Dreams (plus Core Actions 1 & 2, Descriptions 1 & 2 = **49 tables total**!).
  - **1-Click Pair Roll (`2×d100`)** on any table (rolls two words/ideas together, e.g., `[14: Betray] + [79: Oath]`), **Favorites pin bar**, and **Custom Table Pack Import/Export** (paste lines, weighted `01-15: Value` ranges, CSV, or JSON pack).

### 4.4 Procedural Solo Generators, Progress Clocks, Expandable Story Journal & Mic Audio Recorder (Plan 4)
- **2×d100 Name & Combiner Generators:**
  - Press 1 button to roll `2×d100` Prefix + Suffix (e.g., `[42: Ri] + [87: hon] -> Ri-hon` or `Rihon` with separator toggle).
  - Built-in combiners: **Fantasy Names**, **Sci-Fi / Traveller Names**, **Modern / Noir Names**, **Tavern / Inn Names**, **Town / Settlement Names**, **Starship / Vessel Names**, **Faction / Guild Names**, and **Magic Item / Relic Names** — plus a Custom Combiner Builder linking any 2+ tables.
- **Procedural Solo Generators (`rollalone`-inspired):**
  - **Quick NPC Generator:** Name + Appearance + Personality + Motivation + Conversation Hook + 1-click **"Add to Characters List"**.
  - **Quick Dungeon Room Generator:** Room Type + Size & Exits + Contents/Feature + Hazard/Trap/Encounter + 1-click **"Drop as Sticky Note on Map"**.
  - **Hex / Wilderness Crawler Generator:** Terrain + Weather + Landmark + Complication/Encounter + 1-click **"Drop as Sticky Note on Map"**.
  - **Plot Hook / Quest Generator:** Patron + Objective + Twist/Complication + 1-click **"Add to Threads List"**.
- **Progress Clocks & Numeric Trackers:** Visual `4/6/8/10/12`-segment SVG clocks and counters in the sidebar or pinned directly onto the infinite canvas.
- **Expandable Story Writing Workspace (Journal):**
  - Toggle between **Compact Side Drawer** and **Expanded Split-View Story Editor** for comfortable solo creative writing next to your map/PDFs.
  - **Auto-Log Toggle (`solo-oracle`-inspired):** Optionally append every Dice Roll, Fate Check, Meaning Roll, Generated NPC/Name, and Drawn Card automatically as formatted callouts into your active scene — or click **"Log to Journal"** manually on any result.
  - Scene numbering, tag/search filtering, and export as `.md` (Markdown) or `.txt`.
- **Microphone Audio Recorder (Voice Journal):**
  - One-click **Record / Pause / Resume / Stop** microphone recorder using the browser `MediaRecorder` API with live elapsed timer, live audio level bar (`AnalyserNode`), and microphone input selector.
  - Saved locally as SHA-256 blobs in IndexedDB and automatically included inside `.hermit` campaign archives.
  - Attach voice clips directly to Journal Scene entries (with inline play/pause/scrub player, editable title, duration badge, delete, and 1-click download as `.webm`/`.ogg`).

---

## 5. Global Project Constraints

Copy these constraints verbatim into every implementation plan:

1. **Runtime & Toolchain:** Node >= 20, TypeScript 5.8 (`strict: true`, `noUncheckedIndexedAccess: true`), React 19, Vite 6, Zustand 5 + Immer 10, Vitest 3.
2. **100% Offline & Local-First:** Zero runtime CDN requests (PDF.js worker, fonts, dice SVGs, and all 49+ starter/meaning tables must be bundled locally). All user data and audio recordings stay in browser IndexedDB or user-exported `.hermit` files.
3. **Cross-Platform Parity:** Must run identically in modern Chromium/Firefox on Bazzite Linux, Windows 10, and Windows 11 with zero OS-specific native dependencies or terminal servers required for end users.
4. **Pure Serializable State:** No DOM nodes, `File` handles, `Blob` URLs, `MediaStream` objects, or `PDFDocumentProxy` instances may ever be stored inside Zustand `CampaignDocument` state; binary files (images, PDFs, audio clips) are referenced strictly by SHA-256 `BlobHash`.
5. **Single Pointer Math Path:** All canvas dragging and resizing must divide pointer deltas by `viewport.scale` using Pointer Events with `setPointerCapture` so mouse listeners can never leak or stick.
6. **Theme Fidelity:** Support exactly three built-in themes (`discord` default, `light` warm non-white `#ebe8e2`/`#f5f3ef`, `rose`) controlled via CSS custom properties on `document.documentElement[data-theme]`.
7. **Deterministic Pure Engines:** Every random engine (dice, deck shuffle, meaning tables, combiners, procedural generators, Mythic oracle) must accept an optional `rng: () => number = Math.random` parameter so Vitest tests are 100% deterministic.

---

## 6. Subsystem Plan Decomposition (4 Independent Milestones)

1. **Plan 1 — Core Canvas, Layers, Grid, Drawing, Storage & PWA Packaging:** `docs/superpowers/plans/2026-12-05-plan-1-core-canvas-and-storage.md`
2. **Plan 2 — Tabletop Assets: Offline Multi-PDFs, Maps/Tokens, Interactive Character Sheets & Card Decks (+ 54-Card Preset & Lightbox):** `docs/superpowers/plans/2026-12-05-plan-2-assets-pdfs-decks-sheets.md`
3. **Plan 3 — Dice Roller, Full Mythic-Style Solo Oracle & 45+ Meaning Tables Library:** `docs/superpowers/plans/2026-12-05-plan-3-dice-mythic-oracle-and-tables.md`
4. **Plan 4 — Procedural Solo Generators, Progress Clocks, Expandable Story Journal & Mic Audio Recorder:** `docs/superpowers/plans/2026-12-05-plan-4-generators-story-journal-and-audio.md`
