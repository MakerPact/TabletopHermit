// js/layers.js

// This module handles the logic for the layers panel,
// including creating, deleting, and managing layer properties.

import { state, getDom } from './state.js';
import { redrawCanvas } from './canvas.js';

/**
 * Renders the entire layer list in the panel based on the current state.
 */
export function renderLayers() {
    const dom = getDom();
    dom.layerList.innerHTML = ''; // Clear the existing list

    state.layers.forEach(layer => {
        const layerItem = document.createElement('div');
        layerItem.className = 'layer-item';
        layerItem.dataset.layerId = layer.id;

        if (layer.id === state.activeLayerId) {
            layerItem.classList.add('active');
        }
        if (layer.locked) {
            layerItem.classList.add('locked');
        }
        if (!layer.visible) {
            layerItem.classList.add('hidden');
        }

        const visibilityToggle = document.createElement('span');
        visibilityToggle.className = 'layer-visibility';
        visibilityToggle.textContent = '👁️'; // Eye emoji
        visibilityToggle.title = 'Toggle Visibility';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'layer-name';
        nameSpan.textContent = layer.name;
        nameSpan.title = layer.name;
        nameSpan.contentEditable = true; // Make the span editable

        nameSpan.addEventListener('blur', (e) => {
            const newName = e.target.textContent.trim();
            if (newName && newName !== layer.name) {
                layer.name = newName;
                // No need to re-render all layers, just update the state
            } else {
                e.target.textContent = layer.name; // Revert if empty or unchanged
            }
        });

        nameSpan.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault(); // Prevent new line
                e.target.blur(); // Trigger blur event to save changes
            }
        });

        const lockToggle = document.createElement('span');
        lockToggle.className = 'layer-lock';
        lockToggle.textContent = '🔓'; // Open lock
        if (layer.locked) {
            lockToggle.textContent = '🔒'; // Closed lock
        }
        lockToggle.title = 'Toggle Lock';

        layerItem.appendChild(visibilityToggle);
        layerItem.appendChild(nameSpan);
        layerItem.appendChild(lockToggle);

        dom.layerList.appendChild(layerItem);
    });
}

/**
 * Adds a new, empty layer to the state and re-renders the list.
 */
function addLayer() {
    const newLayerName = `Layer ${state.layers.length + 1}`;
    const newLayer = {
        id: Date.now(),
        name: newLayerName,
        visible: true,
        locked: false,
    };
    state.layers.push(newLayer);
    setActiveLayer(newLayer.id); // Set the new layer as active
}

/**
 * Deletes the currently active layer, if it's not the last one.
 */
function deleteActiveLayer() {
    if (state.layers.length <= 1) {
        alert("You cannot delete the last layer.");
        return;
    }

    const layerIndex = state.layers.findIndex(layer => layer.id === state.activeLayerId);
    if (layerIndex > -1) {
        // Remove the layer
        state.layers.splice(layerIndex, 1);

        // Remove all drawings on that layer
        state.drawingActions = state.drawingActions.filter(action => action.layerId !== state.activeLayerId);

        // Set the new active layer to the one before, or the first one
        const newActiveIndex = Math.max(0, layerIndex - 1);
        state.activeLayerId = state.layers[newActiveIndex].id;

        renderLayers();
        redrawCanvas();
    }
}

/**
 * Sets the active layer.
 * @param {number} layerId - The ID of the layer to make active.
 */
function setActiveLayer(layerId) {
    state.activeLayerId = layerId;
    renderLayers();
}

/**
 * Toggles the visibility of a layer.
 * @param {number} layerId - The ID of the layer to toggle.
 */
function toggleLayerVisibility(layerId) {
    const layer = state.layers.find(l => l.id === layerId);
    if (layer) {
        layer.visible = !layer.visible;
        renderLayers();
        redrawCanvas();
        const dom = getDom();
        const assets = dom.assetLayer.querySelectorAll(`.asset-window[data-layer-id="${layerId}"]`);
        assets.forEach(asset => {
            asset.style.display = layer.visible ? '' : 'none';
        });
    }
}

/**
 * Toggles the locked state of a layer.
 * @param {number} layerId - The ID of the layer to toggle.
 */
function toggleLayerLock(layerId) {
    const layer = state.layers.find(l => l.id === layerId);
    if (layer) {
        layer.locked = !layer.locked;
        renderLayers();
    }
}

/**
 * Initializes all event listeners for the layers panel.
 */
export function initLayers() {
    const dom = getDom();
    // Initial render
    renderLayers();

    // Listener for the whole panel to handle clicks on items/icons
    dom.layersPanel.addEventListener('click', (e) => {
        const layerItem = e.target.closest('.layer-item');
        if (!layerItem) return;

        const layerId = Number(layerItem.dataset.layerId);

        if (e.target.classList.contains('layer-visibility')) {
            toggleLayerVisibility(layerId);
        } else if (e.target.classList.contains('layer-lock')) {
            toggleLayerLock(layerId);
        } else {
            // Clicked on the layer item itself, so set it as active
            setActiveLayer(layerId);
        }
    });

    // Listeners for the add/delete buttons
    const addBtn = document.getElementById('add-layer-btn');
    const deleteBtn = document.getElementById('delete-layer-btn');

    addBtn.addEventListener('click', addLayer);
    deleteBtn.addEventListener('click', deleteActiveLayer);
}