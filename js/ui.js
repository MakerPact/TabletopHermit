// js/ui.js

// This module handles UI interactions, such as tool selection,
// panel collapsing, and other interface-related functionalities.

import { state, getDom } from './state.js';
import { deselectAll } from './tools.js';
import { enterSheetEditMode, exitSheetEditMode } from './characterSheet.js';

/**
 * Sets the currently active tool and updates the UI to reflect the change.
 * @param {string} tool - The name of the tool to activate.
 */
export function setActiveTool(tool) {
    const dom = getDom();

    // Exit edit mode if we are switching away from it
    if (state.currentTool === 'edit-sheet' && tool !== 'edit-sheet') {
        exitSheetEditMode();
    }

    // When switching away from 'select', deselect any active items.
    if (state.currentTool === 'select' && tool !== 'select') {
        deselectAll();
    }

    state.currentTool = tool;

    // Enter edit mode if the new tool is 'edit-sheet'
    if (tool === 'edit-sheet') {
        enterSheetEditMode();
    }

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

/**
 * Displays a temporary notification message to the user.
 * @param {string} message - The message to display.
 * @param {number} duration - How long to display the message in milliseconds.
 */
export function showNotification(message, duration = 2000) {
    const dom = getDom();
    const notificationArea = dom.notificationArea;
    if (!notificationArea) return;

    notificationArea.textContent = message;
    notificationArea.classList.add('show');

    setTimeout(() => {
        notificationArea.classList.remove('show');
    }, duration);
}
