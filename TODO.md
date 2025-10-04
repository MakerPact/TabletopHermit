# Virtual Tabletop - Project Guide

This document serves as a central reference for the project, outlining its current state, future features, and a map of the codebase for both human and AI developers.

---

## High-Level Vision
To create a local-only, browser-based infinite tabletop simulator for solo TTRPG play. The user can interact with various assets (PDFs, maps, tokens, cards) as movable and resizable windows on a virtual table with pan/zoom controls, a grid system, and scene bookmarks.

---

## Project File Map
This map provides an overview of the project's structure and the purpose of each file.

-   `index.html`: The main entry point of the application. It defines the HTML structure for all UI panels and the main table container.
-   `style.css`: Contains all the CSS rules for the application.
-   `Copilot_20251004_004530.png`: The main background image for the application, including the table and room scene.
-   `js/`: Directory containing all the application's JavaScript logic, organized into modules.
    -   `app.js`: The main JavaScript entry point.
    -   `state.js`: Manages the application's central state.
    -   `events.js`: The central hub for all user input event listeners.
    -   `ui.js`: Handles general UI interactions.
    -   `canvas.js`: Manages all drawing operations and viewport transformations.
    -   `layers.js`: Contains all logic for the layers panel.
    -   `assets.js`: Handles the creation and interaction of assets.
    -   `tools.js`: Contains functions related to the specific tools.
    -   `grid.js`: Manages the grid system and snapping logic.
    -   `dice.js`: Contains the logic for the dice roller widget.
    -   `charSheet.js`: Handles all functionality related to the character sheet.
-   `images/`: Directory for image assets, primarily for the dice roller.

---

## Remaining Major Features

### Drawing & Annotation
-   [ ] **Multi-select and Grouping:**
    -   [ ] Allow users to select multiple drawing objects at once (e.g., using Shift-click or a marquee selection).
    -   [ ] Implement the ability to group and ungroup selected objects so they can be moved and manipulated as a single unit.

### Asset & Layer Management
-   [ ] **Card Decks:**
    -   [ ] Create a UI for building a card deck from a folder of images.
    -   [ ] Implement actions for the deck, such as shuffle, draw, discard, and recall all cards to the deck.

### Documents & Character Sheets
-   [ ] **Export Character Sheet:**
    -   [ ] Add a feature to export a "flattened" PNG or PDF of a character sheet, including the current values of its interactive fields.

---