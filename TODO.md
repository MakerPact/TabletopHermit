# Virtual Tabletop - Project Guide

This document serves as a central reference for the project, outlining its current state, future features, and a map of the codebase for both human and AI developers.

---

## High-Level Vision
To create a local-only, browser-based infinite tabletop simulator for solo TTRPG play. The user can interact with various assets (PDFs, maps, tokens, cards) as movable and resizable windows on a virtual table with pan/zoom controls, a grid system, and scene bookmarks.

---

## Project File Map
This map provides an overview of the project's structure and the purpose of each file.

-   `index.html`: The main entry point of the application. It defines the HTML structure for all UI panels (Toolbar, Layers, Grid, Dice Roller) and the main table container where canvases and assets are rendered.
-   `style.css`: Contains all the CSS rules for the application. It styles the layout, panels, assets, and all other visual components.
-   `js/`: Directory containing all the application's JavaScript logic, organized into modules.
    -   `app.js`: The main JavaScript entry point. It initializes all other modules, sets up the application state, and orchestrates the startup sequence.
    -   `state.js`: Manages the application's central state, including references to DOM elements (`dom`), canvas contexts (`ctx`), and all mutable data (tool states, viewport, drawing actions, layers, etc.).
    -   `events.js`: The central hub for all user input event listeners. It connects user actions (mouse clicks, keyboard input, etc.) to the appropriate functions in other modules.
    -   `session.js`: Handles saving the entire application state to a JSON file and loading it back.
    -   `ui.js`: Handles general UI interactions, such as tool selection and the collapsing/expanding of panels.
    -   `canvas.js`: Manages all drawing operations on the main canvases, including rendering shapes, text, and selection highlights. It also handles viewport transformations (pan and zoom).
    -   `layers.js`: Contains all logic for the layers panel, including creating, deleting, renaming, and managing layer properties (visibility, lock state).
    -   `assets.js`: Handles the creation, movement, and interaction of assets like images and PDFs that are loaded onto the tabletop.
    -   `tools.js`: Contains functions related to the specific drawing and selection tools, such as creating text, deleting objects, and handling mouse events for drawing and selecting.
    -   `grid.js`: Manages the grid system, including rendering the grid on its canvas and calculating snap-to-grid positions.
    -   `dice.js`: Contains the logic for the dice roller widget, including parsing dice notation and dynamically generating the UI.
    -   `settings.js`: Manages application settings, including theme selection and persistence.
-   `images/`: Directory for image assets.
    -   `dice/`: Contains the SVG images used for the dice roller UI.

---

## Feature Roadmap

### Core & UI
-   [x] Infinite 2D canvas with pan and zoom.
-   [x] Collapsible UI panels that save their state.
-   [x] Customizable table background.
-   [x] **Saved Scenes:** Hotkeys 1-9 to save/load camera position + zoom.

### Drawing & Annotation
-   [x] Basic tools: pen, rectangle, circle, text.
-   [x] Select, move, and delete objects.
-   [x] Lock/unlock objects.
-   [x] Recolor objects and change line width.
-   [x] Save annotations with session data.

### Asset & Layer Management
-   [x] Drag-and-drop images and PDFs onto the table.
-   [x] Assets appear in movable, resizable windows.
-   [x] Layers panel for managing visibility and locking.
-   [x] Tokens/Tiles should snap to grid centers.
-   [x] **Card Decks:**
    -   [x] UI for creating a deck from a folder of images.
    -   [x] Actions: Shuffle, Draw, Discard, Recall all.

### Documents & Character Sheets
-   [x] PDF rendering in a draggable window with page navigation.
-   [x] **Interactive Character Sheets:**
    -   [x] Import an image/PDF as a character sheet background.
    -   [x] Overlay editable text/number/checkbox fields on the sheet.
    -   [x] Edit Mode vs. Play Mode.
    -   [x] Persist field values between sessions.
    -   [ ] Export a "flattened" version with overlay values.

### Dice Roller
-   [x] Graphical UI with dice images (d4, d6, d8, d10, d12, d20).
-   [x] Buttons to increment/decrement dice count and add modifiers.
-   [x] Support for comma-separated dice rolls (e.g., "2d6, d20").
-   [x] Results display with grand total and individual roll breakdown.

### Session Management
-   [x] Export/import session JSON file (saves drawings, layers, view, grid).
-   [x] Session management also saves/loads asset states (position, size, PDF page, etc.).
-   [ ] Option to export snapshots (PNG of current view).

---

## Known Bugs / Areas for Improvement
-   [x] The character sheet is stuck in the window; it should stay with the table and respond to pan/zoom.
-   [x] The character sheet's background image should not be draggable.
-   [x] The "table top" area is surrounded by white; it should have a more immersive background.
-   [x] The default table image should be changed to `table_default.png`.
-   [x] The card decks panel/tab is not functional.
-   [ ] In Edit Mode, the resize handles on character sheet elements are too small and difficult to grab.
-   [ ] The dice count numbers in the dice roller overlap the dice graphics and need to be shifted.
-   [ ] The increment/decrement buttons in the dice roller are too small and hard to click.

## UI Improvements
-   [x] Implement a theme system with "discord-like" (default), "light", and "rose" color palettes.
-   [x] Update the general UI to feel more modern (e.g., rounded corners, better buttons, consistent font sizes).
-   [x] All theme and UI settings should be managed from the "Settings" panel.