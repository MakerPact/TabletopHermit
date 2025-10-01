// js/tools.js

// This module contains functions related to the specific tools,
// such as selection, deletion, and text creation.

import { state, ctx } from './state.js';
import { redrawCanvas } from './canvas.js';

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
    if (!state.selectedAction || state.selectedAction.type !== 'text' || !state.textResizeHandle) {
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

    const finalizeText = () => {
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
        document.body.removeChild(textInput);
    };

    textInput.addEventListener('blur', finalizeText, { once: true });
    textInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            finalizeText();
        }
        if (e.key === 'Escape') {
            document.body.removeChild(textInput);
        }
    });
}

/**
 * Deletes the currently selected drawing object or asset.
 */
export function deleteSelected() {
    if (state.selectedAction) {
        const index = state.drawingActions.indexOf(state.selectedAction);
        if (index > -1) {
            state.drawingActions.splice(index, 1);
        }
        state.selectedAction = null;
        redrawCanvas();
    } else if (state.selectedAsset) {
        state.selectedAsset.remove();
        state.selectedAsset = null;
    }
}

/**
 * Toggles the locked state of the currently selected drawing object.
 */
export function toggleLockSelected() {
    if (state.selectedAction) {
        state.selectedAction.locked = !state.selectedAction.locked;
        // Optional: Add a visual indicator for locked status later
        redrawCanvas();
        console.log(`Object ${state.selectedAction.locked ? 'locked' : 'unlocked'}.`);
    } else {
        console.log("No object selected to lock/unlock.");
    }
}

/**
 * Deselects any currently selected drawing object or asset.
 */
export function deselectAll() {
    let needsRedraw = false;
    if (state.selectedAction) {
        state.selectedAction = null;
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