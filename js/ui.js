// js/ui.js

// This module handles UI interactions, such as tool selection,
// panel collapsing, and other interface-related functionalities.

import { state, getDom } from './state.js';
import { deselectAll } from './tools.js';

/**
 * Sets the currently active tool and updates the UI to reflect the change.
 * @param {string} tool - The name of the tool to activate.
 */
export function setActiveTool(tool) {
    const dom = getDom();
    // When switching away from 'select', deselect any active items.
    if (state.currentTool === 'select' && tool !== 'select') {
        deselectAll();
    }

    state.currentTool = tool;

    // Update button styles
    document.querySelectorAll('#toolbar button').forEach(btn => {
        if (btn.id === `${tool}-tool`) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // The drawing canvas should always be interactive to allow for selecting
    // or drawing. The event handlers will determine the correct behavior based on the tool.
    dom.drawingCanvas.style.pointerEvents = 'auto';

    // Set cursor for the table container for panning with non-select tools
    dom.tableContainer.style.cursor = (tool === 'select') ? 'default' : 'grab';
}

/**
 * Initializes the settings panel functionality.
 */
function initSettingsPanel() {
    const dom = getDom();
    const settingsToolBtn = dom.toolbar.querySelector('#settings-tool');
    const settingsPanel = document.getElementById('settings-panel');

    if (settingsToolBtn && settingsPanel) {
        settingsToolBtn.addEventListener('click', () => {
            settingsPanel.classList.toggle('hidden');
            // Optionally, save the state of the settings panel
            // localStorage.setItem('settings-panel-hidden', settingsPanel.classList.contains('hidden'));
        });

        // Load initial state
        // if (localStorage.getItem('settings-panel-hidden') === 'true') {
        //     settingsPanel.classList.add('hidden');
        // }
    }
}

/**
 * Initializes the collapsible panels, loading their state from localStorage.
 */
export function initializePanels() {
    initSettingsPanel(); // Initialize settings panel
    document.querySelectorAll('.panel-dragger').forEach(dragger => {
        const panel = dragger.closest('.panel');
        if (!panel) return;
        const panelId = panel.id;

        // Load saved state
        if (localStorage.getItem(`${panelId}-collapsed`) === 'true') {
            panel.classList.add('collapsed');
        }

        dragger.addEventListener('click', () => {
            panel.classList.toggle('collapsed');
            console.log(`${panelId} collapsed state:`, panel.classList.contains('collapsed'));
            // Save state
            localStorage.setItem(`${panelId}-collapsed`, panel.classList.contains('collapsed'));
        });
    });
}
