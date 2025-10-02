# Virtual Tabletop - Development Outline

## Core Concept
A local-only, browser-based infinite tabletop simulator for solo TTRPG play. Objects (PDFs, maps, character sheets, assets, tokens, cards) appear as movable/resizable windows on the virtual table. Player interacts via pan/zoom controls, grid snapping, and scene bookmarks.

---

## Bugs
- [x] Layer management is unstable and causes application crashes when adding new layers.
- [x] PDFs are not associated with any layer and are not affected by layer visibility.
- [x] The lock icon on layers does not prevent objects on that layer from being modified.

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
- [x] Multi-select, group/ungroup.
- [x] Save annotations with session data.
- [ ] Overlay layer for notes/marks on top of PDFs.

### Asset & Layer Management
- [x] Drag-and-drop local files (images, PDFs) onto the table.
- [x] Objects appear in movable, resizable windows.
- [x] Supported assets: Maps (JPG, PNG), Books (PDF).
- [x] Z-index: New windows always appear on top, and clicking an asset brings it to the front.
- [x] **Layers Panel:**
    - [x] UI to toggle visibility and lock layers (e.g., Background, Maps, Tokens, Annotations).
    - [x] UI to rename layers.
- [x] Tokens/Tiles: PNG, JPG (Should snap to grid centers).
- [x] **Cards:**
    - [x] UI for creating a deck from a folder of images (up to 200 at once).
    - [x] Assign a "back" image for the entire deck.
    - [x] UI to change the card back.
    - [x] Controls: Shuffle, Draw, Discard, Recall all cards to deck.
    - [x] Drag from the deck to draw a card and place it on the table.
    - [x] Flip cards between face up and face down (e.g., with a keyboard shortcut).
    - [x] Render deck and individual cards on the table.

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
- [x] **Saved Scenes:**
    - [x] Hotkeys 1-9 to save/load camera position + zoom.
- [x] Customizable table backgrounds (large image or tiling pattern).
- [ ] UI for selecting/uploading skins.

### Documents & Character Sheets
- [x] PDF rendering (PDF.js).
- [x] Books as draggable windows.
- [x] Page navigation + zoom within the PDF viewer.
- [ ] **Annotatable Character Sheets:**
    - [ ] Create a "Character Sheet" container that holds a background image and an interactive overlay.
    - [ ] Add a new "Edit Sheet" tool to the toolbar.
    - [ ] In Edit Mode, allow adding and positioning of text, number, and checkbox fields.
    - [ ] In Edit Mode, allow styling of individual fields (font size, etc.).
    - [ ] In Play Mode, allow users to easily input data into the fields.
    - [ ] Save all character sheet data (background, fields, values) in the session file.
    - [ ] Support fixed sheet sizes (e.g., Small, Medium, Large) for reliable annotation placement.

### Session Management
- [x] **Export/Import Session:**
    - [x] Export a session "blueprint" JSON file containing all asset metadata.
    - [x] On import, prompt the user to provide the required asset files.
    - [x] Intelligently match and restore all assets, drawings, and state.
- [ ] Option to export snapshots (PNG of current view).

---

## Future Expansion
- [ ] In-app character sheet builder.
- [x] **Dice Roller Widget:**
    - [x] Collapsible side panel UI.
    - [x] Standard dice (d4, d6, d8, d10, d12, d20, d100).
    - [x] Add/remove dice from the roll.
    - [x] Add/subtract a modifier to the total.
    - [x] Roll button and expandable results display.
    - [x] Roll history with detailed context.
    - [x] Memory slots to save/load common rolls.
    - [x] **Advanced Rules:**
        - [x] Exploding dice.
        - [x] Dice pools with success counting.
        - [x] Roll and keep/drop dice.
- [ ] Multiplayer sync/network play.

---

## Project Vision (from User)
If you look at what this normally looks like in the real world. [I would have a LARGE table, a bunch of books, maybe two stacks, dice of all kinds. I would have playing cards, and or even custom cards like the "game masters apprentice" deck. I would have a map, a notebook, and minis, or tokens etc to represent things.] This is the same thing I hope to implement in this "app/game/vtt". I want to make an "endless" tabletop, that I can have many PDFs [books] open at the same time to their pages, I can zoom in and out as needed, place maps, tokens etc on the "table". And even have dice to roll. I don't need it to be 3D "graphics" so I can make do with a dice roller option in the game, even if it does not show real dice just the random number generator. And I need a way of handling and dealing with assets like decks of cards on the table, tokens, maps, and most importantly the character sheet will be the hardest. More or less if you were to see a person playing a solo tabletop RPG like Fallout, or Star Trek Captain's Log, Mythic Game Master Emulator, d100 Dungeon, 2d6 Dungeon. All of them if you look at how they are played that's what I am wanting to simulate as simple as possible in a web browser.
