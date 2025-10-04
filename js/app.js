// js/app.js

// Main application entry point.
// This module imports all other modules and initializes the application.

import { state, init } from './state.js';
import { resizeCanvas } from './canvas.js';
import { setActiveTool, initializePanels } from './ui.js';
import { initEventListeners } from './events.js';
import { initLayers } from './layers.js';
import { recreateAllAssetWindows } from './assets.js'; // Import the function
import { initCharacterSheet } from './charSheet.js';
import { initDecks } from './cards.js';
import { initializeTheme } from './settings.js';

/**
 * Initializes the entire application.
 */
function main() {
    // Initialize DOM references, contexts, and event listeners.
    init();

    // Initialize theming system
    initializeTheme();

    // Calculate initial view to center the 1000x1000 tabletop
    const tabletopWidth = 1000; // As defined in style.css
    const tabletopHeight = 1000; // As defined in style.css
    state.view.x = (window.innerWidth / 2) - (tabletopWidth / 2);
    state.view.y = (window.innerHeight / 2) - (tabletopHeight / 2);

    // Set the source for the PDF.js worker. This is required for it to work correctly.
    if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.6.347/pdf.worker.min.js';
    } else {
        console.error("PDF.js library not found. PDFs will not function.");
    }

    // Initialize the active layer
    if (state.layers.length > 0 && !state.activeLayerId) {
        state.activeLayerId = state.layers[0].id;
    }

    // Initialize all event listeners for user interactions.
    initEventListeners();

    // Initialize UI panels
    initializePanels();

    // Initialize the layers panel UI
    initLayers();

    // Initialize the character sheet system
    initCharacterSheet();

    // Initialize the card deck system
    initDecks();

    // Initialize UI panels
    initializePanels();

    // Set the initial size of the canvas to fit the window.
    resizeCanvas();

    // Set the default tool to 'select' on startup.
    setActiveTool('select');

    // Expose state and functions for debugging and testing purposes
    window.state = state;
    window.recreateAllAssetWindows = recreateAllAssetWindows;

    console.log("Welcome to the Virtual Tabletop! Refactored edition.");
}

// Wait for the DOM to be fully loaded before running the application.
document.addEventListener('DOMContentLoaded', main);
