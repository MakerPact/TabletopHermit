# Virtual Tabletop - Development Outline

## Core Concept
A local-only, browser-based infinite tabletop simulator for solo TTRPG play. Objects (PDFs, maps, character sheets, assets, tokens, cards) appear as movable/resizable windows on the virtual table. Player interacts via pan/zoom controls, grid snapping, and scene bookmarks.

---

## Bugs
- [x] Layer management is unstable and causes application crashes when adding new layers.
- [x] **[FIXED]** PDFs are not associated with any layer and are not affected by layer visibility. (This was a documentation bug; the functionality was already working).
- [x] **[FIXED]** The lock icon on layers does not prevent objects on that layer from being modified.
- [x] **[FIXED]** Deleting a layer did not delete the assets on it, leaving them orphaned.

---

## Feature Roadmap

### Drawing & Annotation
- [x] Tools: pen, shapes (rect, circle), text labels.
- [x] **Editable objects:**
    - [x] Select, move (for all shapes, including pen drawings).
    - [x] Delete.
- [x] Text manipulation (size, font).
- [x] Change the width of the lines.
- [x] Lock/unlock objects.
- [x] Recolor objects.
- [ ] Multi-select, group/ungroup.
- [ ] Save annotations with session data.
- [ ] Overlay layer for notes/marks on top of PDFs.

### Asset & Layer Management
- [x] Drag-and-drop local files (images, PDFs) onto the table.
- [x] Objects appear in movable, resizable windows.
- [x] Supported assets: Maps (JPG, PNG), Books (PDF).
- [x] Z-index: New windows always appear on top, and clicking an asset brings it to the front.
- [x] **Layers Panel:**
    - [x] UI to toggle visibility and lock layers (e.g., Background, Maps, Tokens, Annotations).
    - [x] UI to rename layers.
- [ ] Tokens/Tiles: PNG, JPG (Should snap to grid centers).
- [ ] **Cards:**
    - [ ] UI for creating a deck from a folder of images.
    - [ ] Shuffle, Draw, Discard, Recall all cards to deck.
    - [ ] Render deck and individual cards on the table.

### Grid & Snapping
- [x] Adjustable grid: size, color, style (square/hex), visibility toggle.
- [x] Snap to grid for drawing and moving objects.

### Core & UI
- [x] Infinite 2D canvas.
- [x] Navigation: Mouse pan + scroll zoom, WASD movement.
- [x] Background "table skin" texture (default: green felt).
- [x] Zoom in and out on the table with mouse or keyboard input.
- [x] Collapsible UI: The toolbar and grid settings panels are collapsible and save their state.
- [x] Multi-file Upload: A button allows uploading multiple files at once.
- [ ] **Saved Scenes:**
    - [ ] Hotkeys 1-9 to save/load camera position + zoom.
- [ ] Customizable table backgrounds (large image or tiling pattern).
- [ ] UI for selecting/uploading skins.

### Documents & Character Sheets
- [x] PDF rendering (PDF.js).
- [x] Books/character sheets as draggable windows.
- [x] Page navigation + zoom within the PDF viewer.
- [ ] Import PDF/image background for character sheet.
- [ ] Overlay of editable text/number/checkbox fields linked to the sheet.
- [ ] Edit Mode (arrange fields) vs. Play Mode (enter data).
- [ ] Values persist between sessions.
- [ ] Export a "flattened" version of the sheet with overlay values.

### Session Management
- [x] Export/import session JSON file (saves core state: drawings, layers, view, scale, grid).
- [ ] Export/import session JSON file (saves assets).
- [ ] Option to export snapshots (PNG of current view).

---

## Future Expansion
- [ ] In-app character sheet builder.
- [x] Dice roller widget.
  - [ ] Graphical UI with dice images (d4, d6, d8, d10, d12, d20).
  - [ ] Buttons to increment/decrement dice count.
  - [ ] Buttons to add/remove flat modifiers.
  - [ ] Support for multiple, comma-separated dice rolls (e.g., "2d6, d20").
  - [ ] Dynamically update input field based on UI interactions.
- [ ] Multiplayer sync/network play.

---

## Project Vision (from User)
If you look at what this normally looks like in the real world. [I would have a LARGE table, a bunch of books, maybe two stacks, dice of all kinds. I would have playing cards, and or even custom cards like the "game masters apprentice" deck. I would have a map, a notebook, and minis, or tokens etc to represent things.] This is the same thing I hope to implement in this "app/game/vtt". I want to make an "endless" tabletop, that I can have many PDFs [books] open at the same time to their pages, I can zoom in and out as needed, place maps, tokens etc on the "table". And even have dice to roll. I don't need it to be 3D "graphics" so I can make do with a dice roller option in the game, even if it does not show real dice just the random number generator. And I need a way of handling and dealing with assets like decks of cards on the table, tokens, maps, and most importantly the character sheet will be the hardest. More or less if you were to see a person playing a solo tabletop RPG like Fallout, or Star Trek Captain's Log, Mythic Game Master Emulator, d100 Dungeon, 2d6 Dungeon. All of them if you look at how they are played that's what I am wanting to simulate as simple as possible in a web browser.