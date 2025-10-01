// js/ui.js

// This module handles UI interactions, such as tool selection,
// panel collapsing, and other interface-related functionalities.

import { dom, state } from './state.js';
import { deselectAll } from './tools.js';

/**
 * Sets the currently active tool and updates the UI to reflect the change.
 * @param {string} tool - The name of the tool to activate.
 */
export function setActiveTool(tool) {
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

    // Only allow drawing canvas to capture events if a drawing tool is selected
    dom.drawingCanvas.style.pointerEvents = (tool !== 'select') ? 'auto' : 'none';

    // Set cursor for the table container
    dom.tableContainer.style.cursor = (tool === 'select') ? 'default' : 'grab';
}

/**
 * Initializes the collapsible panels, loading their state from localStorage.
 */
export function initializePanels() {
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
            // Save state
            localStorage.setItem(`${panelId}-collapsed`, panel.classList.contains('collapsed'));
        });
    });
}