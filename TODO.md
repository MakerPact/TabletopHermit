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
    -   `ui.js`: Handles general UI interactions, such as tool selection and the collapsing/expanding of panels.
    -   `canvas.js`: Manages all drawing operations on the main canvases, including rendering shapes, text, and selection highlights. It also handles viewport transformations (pan and zoom).
    -   `layers.js`: Contains all logic for the layers panel, including creating, deleting, renaming, and managing layer properties (visibility, lock state).
    -   `assets.js`: Handles the creation, movement, and interaction of assets like images and PDFs that are loaded onto the tabletop.
    -   `tools.js`: Contains functions related to the specific drawing and selection tools, such as creating text, deleting objects, and handling mouse events for drawing and selecting.
    -   `grid.js`: Manages the grid system, including rendering the grid on its canvas and calculating snap-to-grid positions.
    -   `dice.js`: Contains the logic for the dice roller widget, including parsing dice notation and dynamically generating the UI.
-   `images/`: Directory for image assets.
    -   `dice/`: Contains the SVG images used for the dice roller UI.

---

## Feature Roadmap

### Core & UI
-   [x] Infinite 2D canvas with pan and zoom.
-   [x] Collapsible UI panels that save their state.
-   [x] Customizable table background.
-   [ ] **Saved Scenes:** Hotkeys 1-9 to save/load camera position + zoom.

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
-   [ ] PDF rendering in a draggable window with page navigation.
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
-   [x] Session management should also save/load asset states (position, size, PDF page, etc.).
-   [ ] Option to export snapshots (PNG of current view).

---

## Known Bugs / Areas for Improvement
-  The charater sheet is stuck in the window, it should stay with the table if you zoom in, out or pan it should respond like its sitting ont he table.
-  The charater sheets image/pdf/png, should not be grabbable. Currently you can "grab" or drag the background when moving a text box around.
-  When in edit mode the edit box's are very hard to get the mouse on to click and drag. maybe make something like a handle to click, or the edges larger or something.
-  The dice roller dice count numbers all need to be shifted to the left a bit, so that its not overlapping the dice number.
-  The dice buttons for incrementing and decrementing the dice should be a little larger they are hard to click on.
-  Around the"table top" is all white. Please make a image maybe of a game toom and place that as a background"under" the table. the image should be prospective layed out so it is like the user is in a room facing the table.
-  Table image, Please change the table image, right now it just looks like green felt floting with no depth. It should look like a table, with edges, and the felt in inlayed slightly in the table. a wooden border around the felt that the felt is inset into, and on the sides of the table there should be "gameing wings" so that it looks like they are there to hold books and charater sheets and things on the wings. The wings should be on  all edges. Over all the table should look elegent and expensive, maybe some inlayd gold border or soemthing. nothing gotty but very expensive, and masculin, so that it feels like its a nice place to game.

## UI improvments
-  color pallets, the default pallet should be a discord app feel, but also make 2 more, 1 "light" theamed, it should NOT be white, but rather just a light theam. And ROSE, a rose theam.
-  The color pallets will efect all the UI. the ui looks like its from the 80s.
-  We want rounded corners, buttons that look like clickable discord style buttons, fonts that are sized so that they belong that font size.
-  All of this should be managed by the "settings" pannel you can click to select color pallets. There will be more setting there but for now just pallets.
-  
