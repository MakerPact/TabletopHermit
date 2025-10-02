// js/tools.js

// This module contains functions related to the specific tools,
// such as selection, deletion, and text creation.

import { state, getCtx } from './state.js';
import { redrawCanvas, setTransform } from './canvas.js';
import { getSnapPosition, drawGrid } from './grid.js';
import { renderLayers } from './layers.js';
import { createImageWindow, createPdfWindow } from './assets.js';
import { createDeck, createCardElement } from './cards.js';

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
 * Reads a file and returns its content as a data URL.
 * @param {File} file - The file to read.
 * @returns {Promise<string>} A promise that resolves with the data URL.
 */
function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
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
    const actionsToDelete = new Set();
    const actionsToKeepSelected = [];

    // First, identify which selected items can be deleted
    for (const action of state.selectedActions) {
        const layer = state.layers.find(l => l.id === action.layerId);
        // An action can be deleted if its layer does not exist, or if the layer is not locked.
        if (!layer || !layer.locked) {
            actionsToDelete.add(action);
        } else {
            // This action is on a locked layer, so we keep it selected.
            actionsToKeepSelected.push(action);
        }
    }

    // If nothing is to be deleted, exit early.
    if (actionsToDelete.size === 0) {
        redrawCanvas(); // Redraw to remove selection box from items on locked layers if needed
        return;
    }

    // Filter the main drawing list to remove the deletable actions.
    state.drawingActions = state.drawingActions.filter(action => !actionsToDelete.has(action));

    // Update the selection list to only contain items that were on locked layers.
    state.selectedActions = actionsToKeepSelected;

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

    const actionUnderMouse = getActionAtPosition(worldX, worldY);

    if (actionUnderMouse) {
        const layer = state.layers.find(l => l.id === actionUnderMouse.layerId);
        if (layer && layer.locked) {
            console.log("Cannot select for modification: Layer is locked.");
            if (!shiftKey) {
                deselectAll();
            }
            // Still allow selection for viewing, but not for modification
            if (!state.selectedActions.includes(actionUnderMouse)) {
                state.selectedActions = [actionUnderMouse];
            }
            redrawCanvas();
            return;
        }
    }

    if (actionUnderMouse && actionUnderMouse.locked) {
        if (!shiftKey) {
            deselectAll();
        }
        if (!state.selectedActions.includes(actionUnderMouse)) {
            state.selectedActions.push(actionUnderMouse);
        }
        redrawCanvas();
        return;
    }

    if (state.selectedActions.length === 1 && isPointOnResizeHandle(worldX, worldY)) {
        const layer = state.layers.find(l => l.id === state.selectedActions[0].layerId);
        if (state.selectedActions[0].locked || (layer && layer.locked)) {
            console.log("Cannot resize a locked object or object on a locked layer.");
            return;
        }
        state.isResizingText = true;
        state.isDraggingSelection = false;
        const tempCtx = document.createElement('canvas').getContext('2d');
        tempCtx.font = `${state.selectedActions[0].fontSize}px ${state.selectedActions[0].fontFamily}`;
        state.resizeStart = {
            x: worldX,
            fontSize: state.selectedActions[0].fontSize,
            width: tempCtx.measureText(state.selectedActions[0].text).width
        };
        return;
    }

    if (actionUnderMouse) {
        const layer = state.layers.find(l => l.id === actionUnderMouse.layerId);
        if (layer && layer.locked) {
            console.log("This object or its layer is locked.");
            if (!shiftKey) {
                deselectAll();
            }
            return;
        }

        if (actionUnderMouse.groupId) {
            // If the clicked action belongs to a group, select all actions in that group
            const groupActions = state.drawingActions.filter(a => a.groupId === actionUnderMouse.groupId);
            if (shiftKey) {
                // If shift is held, toggle selection of the entire group
                const allSelected = groupActions.every(a => state.selectedActions.includes(a));
                if (allSelected) {
                    state.selectedActions = state.selectedActions.filter(a => !groupActions.includes(a));
                } else {
                    state.selectedActions.push(...groupActions.filter(a => !state.selectedActions.includes(a)));
                }
            } else {
                // If no shift, select only this group
                state.selectedActions = groupActions;
            }
        } else if (shiftKey) {
            if (state.selectedActions.includes(actionUnderMouse)) {
                state.selectedActions = state.selectedActions.filter(a => a !== actionUnderMouse);
            } else {
                state.selectedActions.push(actionUnderMouse);
            }
        } else {
            if (!state.selectedActions.includes(actionUnderMouse)) {
                state.selectedActions = [actionUnderMouse];
            }
        }
    } else {
        if (!shiftKey) {
            deselectAll();
        }
    }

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
        view: state.view,
        scale: state.scale,
        grid: state.grid,
        // activeLayerId: state.activeLayerId, // This will be set on load based on layers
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

function findCardState(cardId) {
    for (const deck of state.decks) {
        const card = deck.cards.find(c => c.id === cardId);
        if (card) return card;
    }
    return null;
}

export function loadState(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const loadedData = JSON.parse(e.target.result);

            // Check for new session format
            if (loadedData.version && loadedData.version === "1.0") {
                initiateSessionImport(loadedData);
                return;
            }

            // Handle old format for backward compatibility
            state.drawingActions = loadedData.drawingActions || [];
            state.layers = loadedData.layers || [{ id: Date.now(), name: 'Layer 1', visible: true, locked: false }];
            const firstNonOverlayLayer = state.layers.find(layer => !layer.isOverlay);
            state.activeLayerId = firstNonOverlayLayer ? firstNonOverlayLayer.id : (state.layers[0] ? state.layers[0].id : null);
            state.view = loadedData.view || { x: 0, y: 0 };
            state.scale = loadedData.scale || 1;
            state.grid = loadedData.grid || { type: 'square', visible: true, color: '#000000', size: 50, opacity: 0.5, snap: false };

            redrawCanvas();
            setTransform();
            drawGrid();
            renderLayers();

        } catch (error) {
            console.error("Error parsing JSON file:", error);
            alert("Failed to load session file. The file may be corrupted.");
        }
    };
    reader.readAsText(file);
}

/**
 * Initiates the session import process by showing the asset matching modal.
 * @param {object} sessionData - The parsed data from the session JSON file.
 */
function initiateSessionImport(sessionData) {
    const dom = getDom();

    const requiredFilenames = new Set();
    sessionData.assets.forEach(asset => requiredFilenames.add(asset.filename));
    sessionData.decks.forEach(deck => {
        if(deck.cardBackFilename) requiredFilenames.add(deck.cardBackFilename);
        if(deck.cardFaceFilenames) deck.cardFaceFilenames.forEach(name => requiredFilenames.add(name));
    });

    if (requiredFilenames.size === 0) {
        rebuildScene(sessionData, []);
        return;
    }

    dom.requiredFilesList.innerHTML = [...requiredFilenames].map(name => `<li>${name}</li>`).join('');
    dom.assetMatchingModal.style.display = 'flex';

    let proceedHandler, cancelHandler;

    const closeModal = () => {
        dom.assetMatchingModal.style.display = 'none';
        dom.proceedImportBtn.removeEventListener('click', proceedHandler);
        dom.cancelImportBtn.removeEventListener('click', cancelHandler);
        dom.requiredFilesInput.value = '';
    };

    proceedHandler = () => {
        const providedFiles = dom.requiredFilesInput.files;
        rebuildScene(sessionData, providedFiles);
        closeModal();
    };

    cancelHandler = () => {
        closeModal();
    };

    dom.proceedImportBtn.addEventListener('click', proceedHandler);
    dom.cancelImportBtn.addEventListener('click', cancelHandler);
}

/**
 * Clears the current scene and rebuilds it from the session data and provided files.
 * @param {object} sessionData - The session data object.
 * @param {FileList} providedFiles - The files provided by the user.
 */
async function rebuildScene(sessionData, providedFiles) {
    const dom = getDom();
    const fileMap = new Map(Array.from(providedFiles).map(file => [file.name, file]));

    // Clear existing scene
    state.drawingActions = [];
    dom.assetLayer.innerHTML = '';

    // Restore state from session data
    state.layers = sessionData.layers;
    state.activeLayerId = sessionData.activeLayerId;
    state.view = sessionData.view;
    state.scale = sessionData.scale;
    state.grid = sessionData.grid;
    state.background = sessionData.background || { image: null, tiling: false };
    state.diceRoller = sessionData.diceRoller || state.diceRoller;
    state.drawingActions = sessionData.drawingActions;
    state.decks = [];

    // Recreate assets
    for (const asset of sessionData.assets) {
        const file = fileMap.get(asset.filename);
        if (file) {
            let assetEl;
            if (file.type.startsWith('image/')) {
                assetEl = await createImageWindow(file, 0, 0);
            } else if (file.type === 'application/pdf') {
                assetEl = await createPdfWindow(file, 0, 0);
            }
            if (assetEl) {
                assetEl.style.left = asset.x;
                assetEl.style.top = asset.y;
                assetEl.style.width = asset.width;
                assetEl.style.height = asset.height;
                assetEl.style.zIndex = asset.zIndex;
            }
        }
    }

    // Recreate decks
    for (const deckData of sessionData.decks) {
        const faceFiles = deckData.cardFaceFilenames.map(name => fileMap.get(name)).filter(Boolean);
        const backFile = fileMap.get(deckData.cardBackFilename);

        if (faceFiles.length === deckData.cardFaceFilenames.length && backFile) {
            const faceUrls = await Promise.all(faceFiles.map(readFileAsDataURL));
            const backUrl = await readFileAsDataURL(backFile);
            const newDeck = createDeck(deckData.name, faceUrls, backUrl, deckData.cardFaceFilenames, deckData.cardBackFilename);

            // Restore deck state
            newDeck.pile = deckData.pile;
            newDeck.discardPile = deckData.discardPile;

            // Restore deck element position
            const deckEl = dom.assetLayer.querySelector(`[data-deck-id="${newDeck.id}"]`);
            if (deckEl) {
                deckEl.style.left = deckData.x;
                deckEl.style.top = deckData.y;
                deckEl.style.width = deckData.width;
                deckEl.style.height = deckData.height;
                deckEl.style.zIndex = deckData.zIndex;
            }
        }
    }

    // Recreate drawn cards
    for (const cardData of sessionData.drawnCards) {
        const cardState = findCardState(cardData.cardId);
        if (cardState) {
            cardState.isFaceUp = cardData.isFaceUp;
            const cardEl = createCardElement(cardState, 0, 0);
            cardEl.style.left = cardData.x;
            cardEl.style.top = cardData.y;
            cardEl.style.width = cardData.width;
            cardEl.style.height = cardData.height;
            cardEl.style.zIndex = cardData.zIndex;
        }
    }

    // Final UI updates
    redrawCanvas();
    setTransform();
    drawGrid();
    renderLayers();
}

/**
 * Gathers all session data, including asset metadata, and triggers a download.
 */
export function exportSession() {
    const dom = getDom();

    // 1. Gather metadata for all assets on the table
    const assets = [];
    dom.assetLayer.querySelectorAll('.asset-window').forEach(el => {
        // Skip decks and cards, as they are handled separately
        if (el.classList.contains('deck') || el.classList.contains('card')) {
            return;
        }
        assets.push({
            filename: el.dataset.filename,
            x: el.style.left,
            y: el.style.top,
            width: el.style.width,
            height: el.style.height,
            zIndex: el.style.zIndex
        });
    });

    // 2. Gather metadata for all decks and drawn cards
    const decks = state.decks.map(deck => {
        const deckData = { ...deck };
        delete deckData.cards; // Don't save the full card data URLs
        return deckData;
    });

    const drawnCards = [];
    dom.assetLayer.querySelectorAll('.card').forEach(el => {
        const cardId = el.dataset.cardId;
        const cardState = findCardState(cardId);
        if (cardState) {
            drawnCards.push({
                cardId: cardId,
                isFaceUp: cardState.isFaceUp,
                x: el.style.left,
                y: el.style.top,
                width: el.style.width,
                height: el.style.height,
                zIndex: el.style.zIndex
            });
        }
    });

    // 3. Combine all data into a single session object
    const sessionData = {
        version: "1.0", // Add a version for future compatibility
        assets,
        decks,
        drawnCards,
        drawingActions: state.drawingActions,
        layers: state.layers,
        activeLayerId: state.activeLayerId,
        view: state.view,
        scale: state.scale,
        grid: state.grid,
        background: state.background,
        diceRoller: state.diceRoller
    };

    // 4. Trigger download
    const data = JSON.stringify(sessionData, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vtt-session-snapshot.json';
    a.click();
    URL.revokeObjectURL(url);
}
