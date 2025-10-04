// js/tools.js

// This module contains functions related to the specific tools,
// such as selection, deletion, and text creation.

import { state, getCtx, getDom } from './state.js';
import { redrawCanvas, setTransform } from './canvas.js';
import { getSnapPosition, drawGrid } from './grid.js';
import { renderLayers } from './layers.js';
import { recreateAssetWindow } from './assets.js';

/**
 * Finds the topmost drawing action at a given world coordinate.
 * @param {number} worldX - The x-coordinate in the world space.
 * @param {number} worldY - The y-coordinate in the world space.
 * @returns {object|null} The action object found, or null.
 */
export function getActionAtPosition(worldX, worldY) {
    const hitCtx = document.createElement('canvas').getContext('2d');
    // Iterate backwards to select the top-most item
    for (let i = state.drawingActions.length - 1; i >= 0; i--) {
        const action = state.drawingActions[i];
        hitCtx.beginPath();
        let found = false;

        switch(action.type) {
            case 'pen':
                hitCtx.lineWidth = Math.max(action.lineWidth, 5) + (10 / state.scale); // Generous buffer
                action.points.forEach((p, j) => {
                    if (j === 0) hitCtx.moveTo(p.x, p.y);
                    else hitCtx.lineTo(p.x, p.y);
                });
                if (hitCtx.isPointInStroke(worldX, worldY)) found = true;
                break;
            case 'rect':
                hitCtx.rect(action.x, action.y, action.width, action.height);
                if (hitCtx.isPointInPath(worldX, worldY)) found = true;
                break;
            case 'circle':
                hitCtx.arc(action.x, action.y, action.radius, 0, Math.PI * 2);
                if (hitCtx.isPointInPath(worldX, worldY)) found = true;
                break;
            case 'text':
                hitCtx.font = `${action.fontSize}px ${action.fontFamily}`;
                const metrics = hitCtx.measureText(action.text);
                hitCtx.rect(
                    action.x,
                    action.y - metrics.actualBoundingBoxAscent,
                    metrics.width,
                    metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent
                );
                if (hitCtx.isPointInPath(worldX, worldY)) found = true;
                break;
        }

        if (found) return action;
    }
    return null;
}

/**
 * Checks if a point is on the resize handle of a selected text object.
 * @param {number} x - The world x-coordinate.
 * @param {number} y - The world y-coordinate.
 * @returns {boolean} True if the point is on the handle.
 */
export function isPointOnResizeHandle(x, y) {
    if (state.selectedActions.length !== 1 || state.selectedActions[0].type !== 'text' || !state.textResizeHandle) {
        return false;
    }

    const handle = state.textResizeHandle;
    // Check if the point (x, y) is within the handle's bounds
    return (
        x >= handle.x - handle.size &&
        x <= handle.x &&
        y >= handle.y - handle.size &&
        y <= handle.y
    );
}

/**
 * Creates a temporary input field on the canvas to allow the user to enter text.
 * @param {number} x - The world x-coordinate for the text.
 * @param {number} y - The world y-coordinate for the text.
 */
export function createText(x, y) {
    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.style.position = 'absolute';
    textInput.style.left = `${x * state.scale + state.view.x}px`;
    textInput.style.top = `${y * state.scale + state.view.y}px`;
    textInput.style.zIndex = '1001';
    textInput.style.transform = `scale(${state.scale})`;
    textInput.style.transformOrigin = 'top left';
    document.body.appendChild(textInput);

    setTimeout(() => textInput.focus(), 0);

    let finalized = false;
    const finalizeText = () => {
        if (finalized) return;
        finalized = true;

        if (textInput.value.trim() !== '') {
            state.drawingActions.push({
                type: 'text',
                x, y,
                text: textInput.value,
                color: state.drawingColor,
                fontSize: 16, // Default font size
                fontFamily: 'sans-serif',
                layerId: state.activeLayerId,
                locked: false
            });
            redrawCanvas();
        }
        if (textInput.parentNode) {
            document.body.removeChild(textInput);
        }
    };

    textInput.addEventListener('blur', finalizeText);
    textInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            finalizeText();
        } else if (e.key === 'Escape') {
            if (textInput.parentNode) {
                document.body.removeChild(textInput);
            }
        }
    });
}

/**
 * Deletes the currently selected drawing object or asset.
 */
export function deleteSelected() {
    // --- Handle selected drawing actions ---
    const actionsToDelete = new Set();
    const actionsToKeepSelected = [];

    for (const action of state.selectedActions) {
        const layer = state.layers.find(l => l.id === action.layerId);
        if (!layer || !layer.locked) {
            actionsToDelete.add(action);
        } else {
            actionsToKeepSelected.push(action);
        }
    }

    if (actionsToDelete.size > 0) {
        state.drawingActions = state.drawingActions.filter(action => !actionsToDelete.has(action));
    }
    state.selectedActions = actionsToKeepSelected;

    // --- Handle selected asset ---
    if (state.selectedAsset) {
        const layerId = state.selectedAsset.dataset.layerId;
        const layer = state.layers.find(l => l.id === Number(layerId));
        if (!layer || !layer.locked) {
            const assetId = Number(state.selectedAsset.dataset.assetId);
            // Remove from state array
            state.assets = state.assets.filter(asset => asset.id !== assetId);
            // Remove from DOM
            state.selectedAsset.remove();
            state.selectedAsset = null;
        }
    }

    redrawCanvas();
}

/**
 * Toggles the locked state of the currently selected drawing object.
 */
export function toggleLockSelected() {
    state.selectedActions.forEach(action => {
        const layer = state.layers.find(l => l.id === action.layerId);
        // If the layer is locked, individual actions on it cannot be unlocked.
        // They can still be locked if the layer is unlocked.
        if (layer && layer.locked && !action.locked) {
            console.log("Cannot unlock object on a locked layer.");
            return;
        }
        action.locked = !action.locked;
    });
    redrawCanvas();
}

/**
 * Deselects any currently selected drawing object or asset.
 */
export function deselectAll() {
    let needsRedraw = false;
    if (state.selectedActions.length > 0) {
        state.selectedActions = [];
        needsRedraw = true;
    }
    if (state.selectedAsset) {
        state.selectedAsset.classList.remove('selected');
        state.selectedAsset = null;
    }
    if (needsRedraw) {
        redrawCanvas();
    }
}

export function handleDrawingMouseDown(worldX, worldY) {
    const activeLayer = state.layers.find(l => l.id === state.activeLayerId);
    if (activeLayer && activeLayer.locked) {
        console.log("Cannot draw on a locked layer.");
        return;
    }

    deselectAll();
    const snapped = getSnapPosition(worldX, worldY);
    const startX = snapped.x;
    const startY = snapped.y;

    state.isDrawing = true;
    state.startPos = { x: startX, y: startY };

    let newAction = {
        type: state.currentTool,
        color: state.drawingColor,
        lineWidth: state.lineWidth,
        layerId: state.activeLayerId,
    };

    switch (state.currentTool) {
        case 'pen':
            newAction.points = [{ x: startX, y: startY }];
            break;
        case 'rect':
            newAction.x = startX;
            newAction.y = startY;
            newAction.width = 0;
            newAction.height = 0;
            break;
        case 'circle':
            newAction.x = startX;
            newAction.y = startY;
            newAction.radius = 0;
            break;
        case 'text':
            createText(startX, startY);
            state.isDrawing = false; // Text tool doesn't "drag-draw"
            return; // Don't add a drawing action yet
    }

    state.drawingActions.push(newAction);
    redrawCanvas();
}

export function handleDrawingMouseMove(worldX, worldY) {
    if (!state.isDrawing) return;

    const snapped = getSnapPosition(worldX, worldY);
    const currentX = snapped.x;
    const currentY = snapped.y;
    const startX = state.startPos.x;
    const startY = state.startPos.y;

    const currentAction = state.drawingActions[state.drawingActions.length - 1];
    if (!currentAction || currentAction.type !== state.currentTool) return;

    const layer = state.layers.find(l => l.id === currentAction.layerId);
    if (layer && layer.locked) {
        console.log("Cannot modify drawing on a locked layer.");
        return;
    }

    switch (state.currentTool) {
        case 'pen':
            const lastPoint = currentAction.points[currentAction.points.length - 1];
            if (lastPoint.x !== currentX || lastPoint.y !== currentY) {
                currentAction.points.push({ x: currentX, y: currentY });
            }
            break;
        case 'rect':
            currentAction.width = currentX - startX;
            currentAction.height = currentY - startY;
            break;
        case 'circle':
            currentAction.radius = Math.sqrt(Math.pow(currentX - startX, 2) + Math.pow(currentY - startY, 2));
            break;
    }
    redrawCanvas();
}

export function handleDrawingMouseUp() {
    state.isDrawing = false;
    redrawCanvas();
}

export function handleSelectMouseDown(worldX, worldY, shiftKey) {
    if (state.selectedAsset) {
        state.selectedAsset.classList.remove('selected');
        state.selectedAsset = null;
    }

    // --- Text Resize Handle Interaction ---
    // First, check if the user is trying to resize an already selected text object.
    const isResizing = state.selectedActions.length === 1 && isPointOnResizeHandle(worldX, worldY);
    if (isResizing) {
        const actionToResize = state.selectedActions[0];
        const layer = state.layers.find(l => l.id === actionToResize.layerId);

        // Check if the object or its layer has become locked since it was selected.
        if (actionToResize.locked || (layer && layer.locked)) {
            console.log("Cannot resize: The object or its layer is locked.");
            deselectAll(); // Provide clear feedback by deselecting.
            redrawCanvas();
            return;
        }

        // If not locked, proceed with resize.
        state.isResizingText = true;
        state.isDraggingSelection = false;
        const tempCtx = document.createElement('canvas').getContext('2d');
        tempCtx.font = `${actionToResize.fontSize}px ${actionToResize.fontFamily}`;
        state.resizeStart = {
            x: worldX,
            fontSize: actionToResize.fontSize,
            width: tempCtx.measureText(actionToResize.text).width,
        };
        return; // End here, as resizing is a specific action.
    }

    // --- General Selection / Drag Initiation ---
    const actionUnderMouse = getActionAtPosition(worldX, worldY);

    if (actionUnderMouse) {
        const layer = state.layers.find(l => l.id === actionUnderMouse.layerId);
        // Unified lock check: prevent selection or interaction if locked.
        if (actionUnderMouse.locked || (layer && layer.locked)) {
            console.log("Cannot select: The object or its layer is locked.");
            deselectAll();
            redrawCanvas();
            return;
        }

        // If the item is not locked, proceed with selection logic.
        if (actionUnderMouse.groupId) {
            // Group selection logic
            const groupActions = state.drawingActions.filter(a => a.groupId === actionUnderMouse.groupId);
            if (shiftKey) {
                const allSelected = groupActions.every(a => state.selectedActions.includes(a));
                if (allSelected) {
                    state.selectedActions = state.selectedActions.filter(a => !groupActions.includes(a));
                } else {
                    state.selectedActions.push(...groupActions.filter(a => !state.selectedActions.includes(a)));
                }
            } else {
                state.selectedActions = groupActions;
            }
        } else if (shiftKey) {
            // Individual item shift-click logic
            if (state.selectedActions.includes(actionUnderMouse)) {
                state.selectedActions = state.selectedActions.filter(a => a !== actionUnderMouse);
            } else {
                state.selectedActions.push(actionUnderMouse);
            }
        } else {
            // Normal click logic: select only the clicked item, unless it's already selected.
            if (!state.selectedActions.includes(actionUnderMouse)) {
                state.selectedActions = [actionUnderMouse];
            }
        }
    } else {
        // Clicked on empty space.
        if (!shiftKey) {
            deselectAll();
        }
    }

    // --- Setup for Dragging ---
    // If any items are selected (and not locked), prepare to drag them.
    if (state.selectedActions.length > 0) {
        state.isDraggingSelection = true;
        state.dragLastPos = { x: worldX, y: worldY };
    }

    redrawCanvas();
}

export function handleSelectMouseMove(worldX, worldY) {
    if (state.selectedActions.some(a => a.locked)) return;
    if (state.isDraggingSelection) {
        handleDragSelection(worldX, worldY);
    } else if (state.isResizingText) {
        handleResizeText(worldX);
    }
    redrawCanvas();
}

export function handleSelectMouseUp() {
    state.isDraggingSelection = false;
    state.isResizingText = false;
    redrawCanvas();
}

function handleDragSelection(worldX, worldY) {
    const dx = worldX - state.dragLastPos.x;
    const dy = worldY - state.dragLastPos.y;
    state.selectedActions.forEach(action => {
        const layer = state.layers.find(l => l.id === action.layerId);
        if (action.locked || (layer && layer.locked)) return;
        if (action.type === 'pen') {
            action.points.forEach(p => { p.x += dx; p.y += dy; });
        } else {
            action.x += dx;
            action.y += dy;
        }
    });
    state.dragLastPos = { x: worldX, y: worldY };
}

function handleResizeText(worldX) {
    if (state.selectedActions.length !== 1) return;
    const action = state.selectedActions[0];
    const layer = state.layers.find(l => l.id === action.layerId);
    if (action.locked || (layer && layer.locked)) return;
    const dx = worldX - state.resizeStart.x;
    const newWidth = state.resizeStart.width + dx;
    if (state.resizeStart.width > 0) {
        const scaleFactor = newWidth / state.resizeStart.width;
        action.fontSize = Math.max(8, state.resizeStart.fontSize * scaleFactor);
    }
}

export function saveState() {
    const dataToSave = {
        drawingActions: state.drawingActions,
        layers: state.layers,
        assets: state.assets,
        view: state.view,
        scale: state.scale,
        grid: state.grid,
        characterSheets: state.characterSheets,
        activeCharacterSheetId: state.activeCharacterSheetId,
        decks: state.decks,
        // activeLayerId is set on load based on layers
    };
    const data = JSON.stringify(dataToSave);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vtt-session.json';
    a.click();
    URL.revokeObjectURL(url);
}

export function loadState(file) {
    const reader = new FileReader();
    reader.onload = async (e) => { // Make the handler async
        try {
            const loadedData = JSON.parse(e.target.result);
            const dom = getDom();

            // Clear existing state before loading
            dom.assetLayer.innerHTML = ''; // Clear asset DOM elements

            // Load drawing actions
            state.drawingActions = loadedData.drawingActions || [];

            // Load layers and set active layer
            state.layers = loadedData.layers || [{
                id: Date.now(),
                name: 'Layer 1',
                visible: true,
                locked: false
            }, {
                id: Date.now() + 1, // Ensure unique ID
                name: 'Overlay',
                visible: true,
                locked: false,
                isOverlay: true
            }];
            const firstNonOverlayLayer = state.layers.find(layer => !layer.isOverlay);
            state.activeLayerId = firstNonOverlayLayer ? firstNonOverlayLayer.id : state.layers[0].id;

            // Load assets
            state.assets = loadedData.assets || [];
            for (const assetData of state.assets) {
                await recreateAssetWindow(assetData);
            }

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

            // Load character sheet
            state.characterSheets = loadedData.characterSheets || [];
            state.activeCharacterSheetId = loadedData.activeCharacterSheetId || null;

            // Load decks
            state.decks = loadedData.decks || [];

            // Re-render all affected components
            redrawCanvas();
            setTransform();
            drawGrid();
            renderLayers();

            window.dispatchEvent(new CustomEvent('stateLoaded'));

        } catch (error) {
            console.error("Error parsing JSON file:", error);
            alert("Failed to load session file. The file may be corrupted.");
        }
    };
    reader.readAsText(file);
}

export function exportSnapshot() {
    const dom = getDom();
    const tableContainer = dom.tableContainer;

    // Use html2canvas to capture the state of the table container
    html2canvas(tableContainer, {
        allowTaint: true,
        useCORS: true,
        backgroundColor: null, // Use transparent background
        // Ensure that the transform is not applied by html2canvas, as it's already in the DOM
        x: 0,
        y: 0,
        scrollX: -window.scrollX,
        scrollY: -window.scrollY,
        windowWidth: document.documentElement.offsetWidth,
        windowHeight: document.documentElement.offsetHeight
    }).then(canvas => {
        const dataUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `vtt-snapshot-${new Date().toISOString()}.png`;
        a.click();
    }).catch(err => {
        console.error("Error creating snapshot:", err);
        alert("Could not create snapshot. See console for details.");
    });
}
