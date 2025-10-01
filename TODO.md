Virtual Tabletop (Local, Browser- Based) - Development Outline

Core Concept

A local-only, browser-based infinite tabletop simulator for solo TTRPG play.
Objects (PDFs, maps, character sheets, assets, tokens, cards) appear as movable/resizable windows on the virtual table. Player interacts via pan/zoom controls, grid snapping, and scene bookmarks.

TODO:
Phase 1 - Core Table

[x] Infinite 2D canvas.
[x] Navigation: Mouse pan + scroll zoom, WASD movement.
[x] Background "table skin" texture (default: green felt).
[ ] Zoom in and out on the table with mouse or keyboard input.


Phase 2 - Asset Handling

[ ] Drag-and-drop local files (images, PDFs) onto the table. 
-  Needs testing.
[ ] Objects appear in movable, resizable windows.
-  Needs testing.
[ ] Supported assets:
-  Maps: JPG, PNG, PDF
-  render maps, tokens, and assets on table.
  -  Needs testing.
[ ] Tokens/Tiles: PNG, JPG
-  Needs testing.

[ ] Cards: numbered image sequences with back image
-  Button or some way of adding a folder full of images that will be used as cards
-  Button to refresh deck of cards
-  Button to shuffle cards [randomizing them]
-  render deck of cards on table.
-  Render indivisual cards on table.
-  button to recall all cards to deck.

[ ] Books: multi-page PDFs
-  button or some way of uploading PDF books to the table
-  Render PDF books on table
-  Add flip ability to the PDF books.[like a button to page right, an another to page left]


Phase 3 - Documents

[ ] PDF rendering (PDF.js).
-  Needs testing. with all functions
[ ] Books/character sheets as draggable windows.
-  Needs testing.
[ ] Page navigation + zoom.
-  Needs testing.
[ ] Overlay layer for notes/marks.
-  Needs testing.

Phase 4 - Drawing / Annotation Tools

[ ] Tools: pen, shapes, text labels.
[ ] change the width of the lines
[ ] Editable objects: select, move, delete, lock/unlock, recolor.
[ ] select multiple objects
[ ] select pen objects
[ ] change text size, and text clear, rotation, manapulation.
[ ] Multi-select, group/ungroup.
[ ] Annotations tied to objects (map/sheet/table).
[ ] save location and posision of assets, and assets state.
[ ] Save annotations with session data.

Phase 5 - Character Sheets

[ ] Import PDF/image background for charater sheet.
[ ] make a overlay linked to the charatersheet to add text and checkboxes, ect.
[ ] make the overlay move with the charatersheet object.
[ ] add export ability to save the state of the charater sheet.
[ ] Overlay editable text/number/checkbox fields on charatersheets
[ ] Edit Mode (arrange fields) vs. Play Mode (enter data).
[ ] Values persist between sessions.
[ ] Multiple floating windows allowed, minimize/collapse supported.

Phase 6 - Tokens, Tiles, and Cards

[ ] Tokens: draggable, resizable images.
[ ] Tiles: align to snap grid.
[ ] Cards: decks that shuffle, draw, discard.

Phase 7 - Organization Tools

Layers Panel (checkbox UI)

[ ] Table Background
[ ] able to change background, select strech or tile.
[ ] Maps & PDFs
[ ] Tokens & Cards
[ ] Annotations

Features: toggle show/hide, lock/unlock.

Resizing & Snapping

[ ] All objects resizable.
[ ] Grid snap (global grid across table).
[ ] Adjustable grid: size, color, style, visibility toggle.

Saved Scenes

[ ] Hotkeys 1-9 save/load camera position + zoom.
[ ] Persist in session save.

Phase 8 - Table Skins

[ ] Customizable table backgrounds.
[ ] Supports large single image OR infinitely tiling pattern.
[ ] Default skins: felt, wood, stone, parchment.
[ ] Custom uploads allowed.

Phase 9 - Session Management

[ ] Export/import session JSON file (saves entire state).
[ ] Option to export snapshots: PNG table capture, filled sheet PDFs.

Future Expansion

[ ] In-app character sheet builder (layouts without JSON).
[ ] Dice roller widget.
[ ] Extended annotation features (brushes, layers).
[ ] Multiplayer sync/network play.
