# Virtual Tabletop

## v2 (In Development)

Tabletop Hermit v2 is an offline-first PWA built with React, TypeScript, Vite, Zustand, and IndexedDB.

```bash
npm install
npm run dev    # Start Vite dev server
npm run build  # Build production bundle + PWA service worker into dist/
npm test       # Run Vitest test suite
```

---

A local-only, browser-based virtual tabletop simulator designed for solo TTRPG play. This application allows you to create an "endless" digital tabletop where you can manage maps, tokens, PDF rulebooks, character sheets, and more, all within your web browser.

## Features

- **Infinite Canvas:** Pan and zoom across an endless tabletop.
- **Asset Management:** Drag-and-drop images (JPG, PNG) and PDFs directly onto the table. Assets appear in movable and resizable windows.
- **Drawing Tools:** Annotate your maps and take notes with tools for drawing pens, shapes (rectangles, circles), and text.
- **Layer Management:** Organize your assets and drawings into layers. Toggle layer visibility and lock them to prevent accidental changes.
- **Grid System:** Use a customizable square or hexagonal grid with snapping functionality.
- **Session Management:** Save and load your entire session, including all assets, drawings, and layers.

## How to Run on Windows 11

This application runs entirely in your web browser, but due to web security policies (CORS), you cannot simply open the `index.html` file directly. You need to serve the files using a local web server. The simplest way to do this is with Python.

### Step 1: Install Python

If you don't already have Python installed, you'll need to install it.

1.  **Download Python:**
    *   Open your web browser and go to the official Python website: [https://www.python.org/downloads/](https://www.python.org/downloads/)
    *   Click the "Download Python" button to get the latest version.
2.  **Run the Installer:**
    *   Open the downloaded installer.
    *   **Important:** On the first screen of the installer, check the box at the bottom that says **"Add Python to PATH"**. This will make it much easier to run Python from the command line.
    *   Click "Install Now" and follow the prompts to complete the installation.

### Step 2: Start the Local Web Server

1.  **Open Command Prompt:**
    *   Press the `Windows Key + R` to open the Run dialog.
    *   Type `cmd` and press `Enter`. This will open the Command Prompt.
2.  **Navigate to the Project Folder:**
    *   In the Command Prompt, use the `cd` (change directory) command to navigate to the folder where you unzipped the application files.
    *   For example, if you unzipped the folder to your Downloads, you would type:
        ```cmd
        cd C:\Users\YourUsername\Downloads\virtual-tabletop-main
        ```
        (Replace `YourUsername` with your actual Windows username and adjust the path if you saved it elsewhere).
3.  **Run the Server Command:**
    *   Once you are in the correct folder, type the following command and press `Enter`:
        ```cmd
        python -m http.server 8000
        ```
    *   This command tells Python to start a basic web server. You will see a message like `Serving HTTP on 0.0.0.0 port 8000 (http://0.0.0.0:8000/) ...`.
    *   **Note:** The Command Prompt window must remain open while you are using the application. Closing it will shut down the server.

### Step 3: Open the Application

1.  **Open Your Web Browser:**
    *   Open Google Chrome, Firefox, or Microsoft Edge.
2.  **Navigate to the Localhost Address:**
    *   In the address bar, type `http://localhost:8000` and press `Enter`.

The Virtual Tabletop application should now load in your browser, and you can begin using it.

## How to Use the Application

- **Toolbar (Left):** Select drawing tools, change colors, and manage your objects.
- **Grid Settings (Right):** Customize the grid type, visibility, color, and snapping behavior.
- **Layers Panel (Left):** Add, delete, and manage layers for your drawings and assets.
- **Uploading Files:** Drag and drop files from your computer directly onto the tabletop, or use the "Upload Files" button in the toolbar.
- **Navigation:**
    - **Pan:** Click and drag on an empty part of the table.
    - **Zoom:** Use your mouse wheel or the `+` and `-` keys.