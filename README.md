# Tabletop Hermit v2

**100% Offline, Local-First Solo TTRPG Virtual Tabletop & GM Emulator.**

Built with React 19, TypeScript, Vite, Zustand, IndexedDB, and PWA Service Worker support. Runs completely offline on **Bazzite Linux**, **Windows 10**, **Windows 11**, and **macOS** with zero cloud accounts, zero telemetry, and zero runtime CDN requests.

---

## Easiest Way to Launch (1-Click)

> **Requirement:** [Node.js 20+](https://nodejs.org/) installed once on your computer.

### Bazzite Linux / Linux / macOS
Open a terminal in this folder and run:
```bash
./launch.sh
```
*(Or right-click `launch.sh` in your file manager → **Run in Konsole / Terminal**.)*

### Windows 10 & Windows 11
Double-click **`launch.bat`** directly in File Explorer.

**What the launcher does automatically:**
1. Installs dependencies on the first run only (`node_modules/`).
2. Builds the offline PWA bundle (`dist/`) if it hasn't been built yet.
3. Starts the local server and **automatically opens Tabletop Hermit v2 in your browser**.

Optional flags:
- `./launch.sh --rebuild` (or `launch.bat --rebuild`) — force a fresh production build after pulling updates.
- `./launch.sh --dev` (or `launch.bat --dev`) — start the live-reloading developer server.

---

## Install as a Standalone Offline Desktop App (PWA)

Once Tabletop Hermit v2 opens in Chromium, Edge, Brave, or Chrome:

- **Bazzite Linux (Chromium / Brave / Chrome):** Click the **Install Tabletop Hermit** icon on the right side of the address bar → **Install**. It appears in your KDE/GNOME application menu and launches in its own window offline.
- **Windows 10 & Windows 11 (Edge / Chrome):** Click the **App available / Install** icon in the address bar (or Menu → **Apps** → **Install this site as an app**). Pin it to your Taskbar or Start Menu.

---

## Portable `.hermit` Campaign Archives

Everything in your campaign—canvas drawings, sticky notes, maps, tokens, multi-PDF rulebooks, interactive character sheets, card decks, Oracle lists, Progress Clocks, Story Journal scenes, and recorded Voice Notes—is auto-saved locally in browser IndexedDB using SHA-256 content-addressed blobs.

- **Export `.hermit`:** Click **Export .hermit** in the top toolbar to save a single portable `.hermit` ZIP file containing `campaign.json` and all binary assets/audio.
- **Import `.hermit`:** Click **Import .hermit** on any machine (e.g., Bazzite ↔ Windows 11) to restore the entire campaign losslessly.

---

## Quick Controls & Shortcuts

- **Pan Canvas:** Middle-click drag, Right-click drag, `Space` + drag, or `W A S D`.
- **Zoom:** Mouse wheel (zooms toward cursor).
- **Scene Bookmarks:** Press `Shift + 1..9` to save the current camera view; press `1..9` to jump back.
- **Undo / Redo:** `Ctrl/Cmd + Z` and `Ctrl/Cmd + Shift + Z` (or toolbar buttons).
- **Progress Clocks:** Left-click a clock to advance (`+1`); right-click to decrement (`-1`).
- **Card Inspector Lightbox:** Double-click a drawn card on the tabletop to open the `1x–4x` zoomable reader.

---

## Features Overview

- **Infinite Canvas & Layers:** Smooth pan/zoom, scene bookmarks (`1`–`9`), square & hex grids with snapping, distance ruler, vector drawing tools (pen, line, rect, circle, text), sticky notes, undo/redo, and lockable semantic layers.
- **Themes:** Built-in **Discord Dark**, **Warm Light**, and **Rose** themes (switchable in **Settings**).
- **Tabletop Assets:** Drag-and-drop maps, framed tokens with rings & HP badges, offline multi-PDF rulebooks (with page bookmarks, pop-out duplicate pages, and Lock-as-Map mode), interactive character sheets (Edit/Play modes), and custom card decks (including a 1-click **54-Card Playing Card Deck** preset and zoom Lightbox).
- **Dice Roller:** Full TTRPG notation (`4d6kh3+2`, exploding `1d6!`, Fate/Fudge `4dF`, presets, and graphical SVG dice tray).
- **Mythic-Style Solo Oracle:** Chaos Factor modes (`Standard 1–9`, `Mid 3–6`, `Low 4–5`, `None`), 9-tier Fate Chart with **Physical Dice Mode**, Event Focus, Scene Checks & Adjustments, weighted Threads (with Progress Tracks & Flashpoints), weighted Characters, and Keyed Scenes.
- **49 Offline Meaning & Element Tables:** 4,900+ original curated prompts across Core, Character, World, and Supernatural categories, 1-click `2×d100` Pair Rolls, Favorites bar, and Custom Table Import/Export.
- **Procedural Solo Generators:** 8 built-in `2×d100` Name Combiners (Fantasy, Sci-Fi, Modern/Noir, Tavern, Town, Starship, Faction, Magic Relic) + Custom Combiner Builder, plus Quick NPC, Dungeon Room, Hex Region, and Plot Hook generators with 1-click integration to Characters, Threads, Sticky Notes, and Journal.
- **Progress Clocks & Counters:** Interactive `4/6/8/10/12`-segment SVG clocks and numeric counters in the sidebar or pinned directly onto the canvas.
- **Expandable Story Workspace & Voice Journal:** Compact sidebar ↔ `45vw` Split-View story editor, Scene manager, **Auto-Log** toggle (automatically logs Dice & Oracle rolls into your active scene), Markdown (`.md`) & plain-text (`.txt`) export, and an offline **Microphone Voice Recorder** that attaches audio clips directly to scenes.

---

## Developer Commands

```bash
npm install        # Install dependencies
npm start          # Serve built dist/ and open in browser
npm run dev        # Start live-reloading Vite dev server
npm run build      # Build production offline PWA bundle into dist/
npm test           # Run the full Vitest test suite
npm run typecheck  # Run strict TypeScript check (tsc --noEmit)
```
