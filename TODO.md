# Virtual Tabletop (Local, Browser-Based) - Development Outline

## Core Concept
A local-only, browser-based infinite tabletop simulator for solo TTRPG play.
Objects (PDFs, maps, character sheets, assets, tokens, cards) appear as movable/resizable windows on the virtual table. Player interacts via pan/zoom controls, grid snapping, and scene bookmarks.

---

## Bugs / Immediate Improvements
- [ ] **Deletion:** No way to delete drawn items or asset windows.
- [ ] **Object Styling:** Drawn items (pen, shapes) look flat. They should have a shadow or outline to match the asset windows and look like they are sitting on the table.
- [ ] **Selection:** Pen drawings are not selectable/movable.
- [ ] **Deselection:** No way to deselect an item other than clicking on another item or drawing a new one. An 'Escape' key press or clicking the canvas background should work.
- [ ] **Z-index:** New windows always appear on top, but there's no way to control the stacking order (bring to front/send to back).
- [ ] **Resize:** Asset windows are not resizable.

---

## TODO

### Phase 1 - Core Table
- [x] Infinite 2D canvas.
- [x] Navigation: Mouse pan + scroll zoom, WASD movement.
- [x] Background "table skin" texture (default: green felt).
- [ ] Zoom in and out on the table with mouse or keyboard input.

### Phase 2 - Asset Handling
- [x] Drag-and-drop local files (images, PDFs) onto the table.
- [x] Objects appear in movable windows.
- [ ] Objects appear in resizable windows.
- [x] Supported assets: Maps (JPG, PNG), Books (PDF).
- [ ] Tokens/Tiles: PNG, JPG (Should snap to grid centers).
- [ ] **Cards:**
    - [ ] UI for creating a deck from a folder of images.
    - [ ] Shuffle, Draw, Discard, Recall all cards to deck.
    - [ ] Render deck and individual cards on the table.

### Phase 3 - Documents (PDFs)
- [x] PDF rendering (PDF.js).
- [x] Books/character sheets as draggable windows.
- [x] Page navigation + zoom within the PDF viewer.
- [ ] Overlay layer for notes/marks on top of PDFs.

### Phase 4 - Drawing / Annotation Tools
- [x] Tools: pen, shapes (rect, circle), text labels.
- [ ] Change the width of the lines.
- [ ] **Editable objects:**
    - [x] Select, move (for shapes and text).
    - [ ] Delete.
    - [ ] Lock/unlock.
    - [ ] Recolor.
    - [ ] Select pen drawings.
- [ ] Text manipulation (size, font, rotation).
- [ ] Multi-select, group/ungroup.
- [ ] Save annotations with session data.

### Phase 5 - Character Sheets
- [ ] Import PDF/image background for character sheet.
- [ ] Overlay of editable text/number/checkbox fields linked to the sheet.
- [ ] Edit Mode (arrange fields) vs. Play Mode (enter data).
- [ ] Values persist between sessions.
- [ ] Export a "flattened" version of the sheet with overlay values.

### Phase 6 - Grid System
- [x] Adjustable grid: size, color, style (square/hex), visibility toggle.
- [x] Snap to grid for drawing and moving objects.

### Phase 7 - Organization Tools
- [ ] **Layers Panel:**
    - [ ] UI to toggle visibility and lock layers (e.g., Background, Maps, Tokens, Annotations).
- [ ] **Saved Scenes:**
    - [ ] Hotkeys 1-9 to save/load camera position + zoom.

### Phase 8 - Table Skins
- [ ] Customizable table backgrounds (large image or tiling pattern).
- [ ] UI for selecting/uploading skins.

### Phase 9 - Session Management
- [ ] Export/import session JSON file (saves entire state of objects, drawings, camera).
- [ ] Option to export snapshots (PNG of current view).

---

## Future Expansion
- [ ] In-app character sheet builder.
- [ ] Dice roller widget.
- [ ] Multiplayer sync/network play.