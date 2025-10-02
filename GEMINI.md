# Project Overview: TabletopHermit

## 1. Project Goal/Purpose
To create a browser-based Virtual Tabletop (VTT) for solo tabletop role-playing games (TTRPGs), simulating a physical tabletop experience with an "endless" canvas for managing PDFs, maps, tokens, character sheets, and other assets, including a dice roller, with a focus on simplicity and replicating the solo TTRPG playstyle.

## 2. Current State & TODOs
Based on `TODO.md` and recent Git activity:

### Core Concept
A local-only, browser-based infinite tabletop simulator for solo TTRPG play. Objects (PDFs, maps, character sheets, assets, tokens, cards) appear as movable/resizable windows on the virtual table. Player interacts via pan/zoom controls, grid snapping, and scene bookmarks.

### Bugs (from TODO.md)
- PDFs are not associated with any layer and are not affected by layer visibility.
- The lock icon on layers does not prevent objects on that layer from being modified.

### Feature Roadmap (from TODO.md - Incomplete items)
- **Drawing & Annotation:** Recolor objects, Multi-select/group/ungroup, Overlay layer for notes/marks on top of PDFs.
- **Asset & Layer Management:** Tokens/Tiles (snap to grid centers), Cards (UI for deck, shuffle, draw, discard, recall, render).
- **Core & UI:** Saved Scenes (hotkeys for camera position + zoom), Customizable table backgrounds (UI for selecting/uploading skins).
- **Documents & Character Sheets:** Import PDF/image background for character sheet, Overlay of editable text/number/checkbox fields linked to the sheet, Edit Mode vs. Play Mode, Values persist between sessions, Export a "flattened" version of the sheet.
- **Session Management:** Export/import session JSON file (saves assets).

### Future Expansion (from TODO.md)
- In-app character sheet builder.
- Dice roller widget.
- Multiplayer sync/network play.

## 3. Git Status
- **Branch:** `main`
- **Local vs. Remote:** Local branch is 2 commits ahead of `origin/main`.
- **Unstaged Changes:** `TODO.md`, `index.html`, `js/assets.js`, `js/canvas.js`, `js/events.js`, `js/grid.js`, `js/layers.js`, `js/state.js`, `js/tools.js`
- **Untracked Files:** `GEMINI.md`

### Recent Commits
1.  `0a2bbdb9b193d54f746367f166fa3ce94ea8be72`: fix: Layer renaming and comprehensive state save/load resolved, TODO updated.
2.  `28b15f459454fe6bfbf80b6bd3ab405e8d2be0fa`: feat: Implement full layer control and renaming, and fix initial freezing issue.
3.  `3fed1f12c8f3abe1023553d074c09cdc395c2379`: fix: App freeze on startup and missing event listeners

## 4. File Tree
```
C:\Users\User\OneDrive\Documents\MainFolder\01_OnlineProjects\Vtt\TabletopHermit\
├───.gitignore
├───index.html
├───LICENSE
├───map.jpg
├───style.css
├───table.jpg
├───TODO.md
├───token.jpg
├───Trav2022CharSheet.pdf
├───.git\...
├───GEMINI.md (Untracked)
└───js\
    ├───app.js
    ├───assets.js
    ├───canvas.js
    ├───events.js
    ├───grid.js
    ├───layers.js
    ├───state.js
    ├───tools.js
    └───ui.js
```

## 5. Additional Information Needed from User
- What is the concise, high-level main goal or purpose of the "TabletopHermit" project?
