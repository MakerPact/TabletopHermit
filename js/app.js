// js/app.js

// Main application entry point.
// This module imports all other modules and initializes the application.

import { state, init } from './state.js';
import { resizeCanvas } from './canvas.js';
import { setActiveTool } from './ui.js';
import { initEventListeners } from './events.js';
import { initLayers } from './layers.js';
import { initCardListeners } from './cards.js';
import { initDiceRoller } from './dice.js';
import { initCharacterSheetListeners } from './characterSheet.js';

/**
 * Initializes the entire application.
 */
function main() {
    // Initialize DOM references, contexts, and event listeners.
    init();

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

    // Initialize the layers panel UI
    initLayers();

    // Initialize card-related event listeners
    initCardListeners();

    // Initialize the dice roller
    initDiceRoller();

    // Initialize character sheet listeners
    initCharacterSheetListeners();

    // Set the initial size of the canvas to fit the window.
    resizeCanvas();

    // Set the default tool to 'select' on startup.
    setActiveTool('select');

    // Expose state for debugging and testing purposes
    window.state = state;

    console.log("Welcome to the Virtual Tabletop! Refactored edition.");
}

// Wait for the DOM to be fully loaded before running the application.
document.addEventListener('DOMContentLoaded', main);
