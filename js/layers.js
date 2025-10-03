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
        if (layer.isOverlay) {
            layerItem.classList.add('is-overlay');
            layerItem.title = 'Dedicated Overlay Layer';
        }

        const visibilityToggle = document.createElement('span');
        visibilityToggle.className = 'layer-visibility';
        visibilityToggle.textContent = '👁️'; // Eye emoji
        visibilityToggle.title = 'Toggle Visibility';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'layer-name';
        nameSpan.textContent = layer.name;
        nameSpan.title = layer.name;
        nameSpan.contentEditable = true;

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
    renderLayers(); // Re-render the list to show the new layer
}

/**
 * Deletes the currently active layer, if it's not the last one.
 */
function deleteActiveLayer() {
    if (state.layers.length <= 1) {
        alert("You cannot delete the last layer.");
        return;
    }

    const layerToDelete = state.layers.find(layer => layer.id === state.activeLayerId);
    if (layerToDelete && layerToDelete.isOverlay) {
        alert("The Overlay layer cannot be deleted.");
        return;
    }

    const layerIndex = state.layers.findIndex(layer => layer.id === state.activeLayerId);
    if (layerIndex > -1) {
        // Remove the layer
        state.layers.splice(layerIndex, 1);

        // Remove all drawings on that layer
        state.drawingActions = state.drawingActions.filter(action => action.layerId !== state.activeLayerId);

        // Remove all assets on that layer
        const dom = getDom();
        const assetsToDelete = dom.assetLayer.querySelectorAll(`.asset-window[data-layer-id="${state.activeLayerId}"]`);
        assetsToDelete.forEach(assetEl => {
            const assetId = Number(assetEl.dataset.assetId);
            state.assets = state.assets.filter(asset => asset.id !== assetId);
            assetEl.remove();
        });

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
    if (state.activeLayerId === layerId) return; // No change needed

    state.activeLayerId = layerId;
    const dom = getDom();
    // Instead of a full re-render, just update the 'active' class
    dom.layerList.querySelectorAll('.layer-item').forEach(item => {
        if (Number(item.dataset.layerId) === layerId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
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

    // If no layers exist, create a default starting layer.
    if (state.layers.length === 0) {
        const defaultLayer = {
            id: Date.now(),
            name: 'Layer 1',
            visible: true,
            locked: false,
        };
        state.layers.push(defaultLayer);
        state.activeLayerId = defaultLayer.id;
    }

    // Initial render
    renderLayers();

    // DELEGATED EVENT LISTENERS for the entire layer panel

    // Main click handler for the panel
    dom.layersPanel.addEventListener('click', (e) => {
        const layerItem = e.target.closest('.layer-item');

        // Handle add/delete button clicks
        if (e.target.id === 'add-layer-btn') {
            addLayer();
            return;
        }
        if (e.target.id === 'delete-layer-btn') {
            deleteActiveLayer();
            return;
        }

        // Handle clicks within a layer item
        if (!layerItem) return;
        const layerId = Number(layerItem.dataset.layerId);

        // Activate the layer on any click within the item.
        setActiveLayer(layerId);

        // Handle clicks on specific controls within the item.
        if (e.target.classList.contains('layer-visibility')) {
            toggleLayerVisibility(layerId);
        } else if (e.target.classList.contains('layer-lock')) {
            toggleLayerLock(layerId);
        } else if (e.target.classList.contains('layer-name')) {
            // Also make the name editable.
            const nameSpan = e.target;
            nameSpan.focus();
            const range = document.createRange();
            range.selectNodeContents(nameSpan);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
        }
    });

    // Delegated blur handler for layer names (using capture)
    dom.layerList.addEventListener('blur', (e) => {
        if (e.target.classList.contains('layer-name')) {
            const span = e.target;
            const newName = span.textContent.trim();
            const layerItem = span.closest('.layer-item');
            if (!layerItem) return;

            const layerId = Number(layerItem.dataset.layerId);
            const targetLayer = state.layers.find(l => l.id === layerId);

            if (targetLayer && newName && newName !== targetLayer.name) {
                targetLayer.name = newName;
            } else if (targetLayer) {
                span.textContent = targetLayer.name; // Revert if empty or unchanged
            }
        }
    }, true);

    // Delegated keydown handler for layer names
    dom.layerList.addEventListener('keydown', (e) => {
        if (e.target.classList.contains('layer-name')) {
            if (e.key === 'Enter') {
                e.preventDefault();
                e.target.blur();
            } else if (e.key === 'Escape') {
                const span = e.target;
                const layerItem = span.closest('.layer-item');
                if (layerItem) {
                    const layerId = Number(layerItem.dataset.layerId);
                    const targetLayer = state.layers.find(l => l.id === layerId);
                    if (targetLayer) {
                        span.textContent = targetLayer.name; // Revert
                    }
                }
                span.blur();
            }
        }
    });
}