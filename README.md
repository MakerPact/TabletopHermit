# Tabletop Hermit v2

**100% Offline, Local-First Solo TTRPG Virtual Tabletop & GM Emulator.**

Built with React 19, TypeScript, Vite, Zustand, IndexedDB, and PWA Service Worker support. Runs completely offline on **Bazzite Linux**, **Windows 10**, and **Windows 11** with zero cloud accounts, zero telemetry, and zero runtime CDN requests.

---

## Quick Start (Development & Local Preview)

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Build production offline PWA bundle into dist/
npm run preview  # Serve dist/ locally to test or install the PWA
npm test         # Run the full Vitest test suite
```

---

## 1-Click Offline PWA Install

Once Tabletop Hermit v2 is open in Chromium, Edge, Brave, or Chrome (either hosted or via `npm run preview`):

- **Bazzite Linux (Chromium / Brave / Chrome):** Click the **Install Tabletop Hermit** icon in the right side of the address bar → **Install**. It registers as a standalone desktop app in your KDE/GNOME application menu and launches completely offline.
- **Windows 10 & Windows 11 (Edge / Chrome):** Click the **App available / Install** icon in the address bar (or Menu → **Apps** → **Install this site as an app**). Pin it to your Taskbar or Start Menu for instant offline solo sessions.

---

## Portable `.hermit` Campaign Archives

All campaign data—canvas drawings, sticky notes, maps, tokens, multi-PDF rulebooks, interactive character sheets, card decks, Oracle lists, Progress Clocks, Story Journal scenes, and recorded Voice Notes—is stored locally in browser IndexedDB using SHA-256 content-addressed blobs.

- **Export `.hermit`:** Click **Export .hermit** in the top toolbar to download a single portable `.hermit` ZIP archive containing `campaign.json` and all binary blobs.
- **Import `.hermit`:** Click **Import .hermit** on any machine (Linux ↔ Windows) to restore the entire campaign with all images, PDFs, and voice recordings intact.

---

## Features Overview

- **Infinite Canvas & Layers:** Smooth pan/zoom, scene bookmarks (`1`–`9`), square & hex grids with snapping, distance ruler, vector drawing tools (pen, line, rect, circle, text), sticky notes, undo/redo, and lockable layers.
- **Themes:** Built-in **Discord Dark**, **Warm Light**, and **Rose** themes.
- **Tabletop Assets:** Drag-and-drop maps, framed tokens, multi-PDF rulebooks (with bookmarks, pop-out, and lock-as-map), interactive character sheets (edit/play modes), and custom card decks (including a 54-card preset and card lightbox).
- **Dice Roller:** Full TTRPG notation (`4d6kh3+2`, exploding dice `1d6!`, Fate/Fudge `4dF`, presets, and graphical dice tray).
- **Mythic-Style Solo Oracle:** Chaos Factor modes (`standard`, `mid`, `low`, `none`), Fate Chart with Physical Dice mode, Event Focus, Scene Checks & Adjustments, weighted Threads (with progress tracks & flashpoints), weighted Characters, and Keyed Scenes.
- **49 Offline Meaning & Element Tables:** 4,900+ curated prompts across Core, Character, World, and Supernatural categories, plus favorites and custom text/JSON table import.
- **Procedural Solo Generators:** 8 built-in `2×d100` Name Combiners (Fantasy, Sci-Fi, Modern/Noir, Tavern, Town, Starship, Faction, Relic) + Custom Combiner Builder, plus Quick NPC, Dungeon Room, Hex Region, and Plot Hook generators with 1-click integration to Characters, Threads, Sticky Notes, and Journal.
- **Progress Clocks & Counters:** Interactive `4/6/8/10/12`-segment SVG clocks and numeric counters that live in the sidebar or pin directly onto the tabletop canvas.
- **Expandable Story Workspace & Voice Journal:** Compact sidebar ↔ Split-View story editor, Scene manager, **Auto-Log** toggle (automatically logs dice & Oracle results into Scene 1+), Markdown (`.md`) & plain-text (`.txt`) export, and an offline **Microphone Voice Recorder** that attaches audio clips directly to scenes.
