// js/session.js

// This module handles saving and loading the application state to and from a JSON file.

import { state } from './state.js';
import { redrawCanvas, setTransform } from './canvas.js';
import { drawGrid } from './grid.js';
import { renderLayers } from './layers.js';
import { recreateAllAssetWindows } from './assets.js';
import { renderAllCharacterSheetsFromState } from './charSheet.js';

/**
 * Exports the current application state to a JSON file.
 */
export function saveState() {
    const dataToSave = {
        drawingActions: state.drawingActions,
        layers: state.layers,
        view: state.view,
        scale: state.scale,
        grid: state.grid,
        assets: state.assets,
        characterSheets: state.characterSheets,
        activeCharacterSheetId: state.activeCharacterSheetId,
        decks: state.decks,
    };
    const data = JSON.stringify(dataToSave, null, 2); // Pretty print JSON
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vtt-session.json';
    a.click();
    URL.revokeObjectURL(url);
}

/**
 * Imports application state from a user-selected JSON file.
 * @param {File} file - The JSON file to load.
 */
export function loadState(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const loadedData = JSON.parse(e.target.result);

            // Clear existing state before loading new data
            state.assets = [];
            state.drawingActions = [];
            state.characterSheets = [];

            // Load drawing actions
            state.drawingActions = loadedData.drawingActions || [];

            // Load layers and set active layer
            state.layers = loadedData.layers || [{
                id: Date.now(),
                name: 'Layer 1',
                visible: true,
                locked: false
            }];
            const firstNonOverlayLayer = state.layers.find(layer => !layer.isOverlay);
            state.activeLayerId = firstNonOverlayLayer ? firstNonOverlayLayer.id : state.layers[0].id;

            // Load view and scale
            state.view = loadedData.view || { x: 0, y: 0 };
            state.scale = loadedData.scale || 1;

            // Load grid settings
            state.grid = loadedData.grid || {
                type: 'square',
                visible: true,
                color: '#000000',
                size: 50,
                opacity: 0.5,
                snap: false
            };

            // Load assets
            state.assets = loadedData.assets || [];

            // Load character sheets
            state.characterSheets = loadedData.characterSheets || [];
            state.activeCharacterSheetId = loadedData.activeCharacterSheetId || null;

            // Load decks
            state.decks = loadedData.decks || [];

            // Re-render all components from the new state
            recreateAllAssetWindows();
            renderAllCharacterSheetsFromState();
            redrawCanvas();
            setTransform();
            drawGrid();
            renderLayers();

            // Dispatch event to notify other modules that state has been loaded
            window.dispatchEvent(new CustomEvent('stateLoaded'));

        } catch (error) {
            console.error("Error parsing JSON file:", error);
            alert("Failed to load session file. The file may be corrupted.");
        }
    };
    reader.readAsText(file);
}