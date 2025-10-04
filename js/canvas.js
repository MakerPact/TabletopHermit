// js/canvas.js

// This module handles all drawing operations on the main canvas,
// including rendering shapes, text, and selection highlights.

import { state, getDom, getCtx } from './state.js';
import { drawGrid } from './grid.js';

/**
 * Applies the current view transformation (pan and zoom) to all canvases.
 */
export function setTransform() {
    const dom = getDom();
    const ctx = getCtx();
    const transform = `translate(${state.view.x}px, ${state.view.y}px) scale(${state.scale})`;
    dom.tabletop.style.transform = transform;
    dom.assetLayer.style.transform = transform;
    dom.characterSheetLayer.style.transform = transform;

    // Apply the transformation to both drawing and grid contexts
    ctx.drawing.setTransform(state.scale, 0, 0, state.scale, state.view.x, state.view.y);
    ctx.grid.setTransform(state.scale, 0, 0, state.scale, state.view.x, state.view.y);

    redrawCanvas();
    drawGrid();
}

/**
 * Resizes all canvases to fit the window and applies the current transform.
 */
export function resizeCanvas() {
    const dom = getDom();
    dom.drawingCanvas.width = window.innerWidth;
    dom.drawingCanvas.height = window.innerHeight;
    dom.gridCanvas.width = window.innerWidth;
    dom.gridCanvas.height = window.innerHeight;
    setTransform();
}

/**
 * Redraws all actions and selections on the drawing canvas.
 */
export function redrawCanvas() {
    const dom = getDom();
    const ctx = getCtx();

    // Update background image from state
    if (state.background.image) {
        dom.tabletop.style.backgroundImage = `url(${state.background.image})`;
        dom.tabletop.style.backgroundRepeat = state.background.tiling ? 'repeat' : 'no-repeat';
        dom.tabletop.style.backgroundSize = state.background.tiling ? 'auto' : 'cover';
        dom.tabletop.style.backgroundPosition = 'center';
    } else {
        dom.tabletop.style.backgroundImage = ''; // Revert to CSS default
    }

    // Clear the entire canvas
    ctx.drawing.save();
    ctx.drawing.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawing.clearRect(0, 0, dom.drawingCanvas.width, dom.drawingCanvas.height);
    ctx.drawing.restore();

    // Apply shadow for all drawing actions
    ctx.drawing.save();
    ctx.drawing.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.drawing.shadowBlur = 5;
    ctx.drawing.shadowOffsetX = 2;
    ctx.drawing.shadowOffsetY = 2;

    const visibleLayerIds = new Set(
        state.layers.filter(layer => layer.visible && !layer.isOverlay).map(layer => layer.id)
    );
    const overlayLayerId = state.layers.find(layer => layer.isOverlay)?.id;

    state.drawingActions.forEach(action => {
        // Only draw the action if its layer is visible and not the overlay layer.
        if (visibleLayerIds.has(action.layerId)) {
            drawAction(action, ctx.drawing);
        }
    });

    // Draw overlay layer actions last
    if (overlayLayerId && state.layers.find(layer => layer.id === overlayLayerId && layer.visible)) {
        state.drawingActions.filter(action => action.layerId === overlayLayerId).forEach(action => {
            drawAction(action, ctx.drawing);
        });
    }

    ctx.drawing.restore(); // Restore context to remove shadow for selection highlight

    drawSelection();
}

/**
 * A helper function to draw a single action object.
 * @param {object} action - The drawing action to render.
 * @param {CanvasRenderingContext2D} context - The context to draw on.
 */
function drawAction(action, context) {
    if (!action) return;

    context.strokeStyle = action.color;
    context.lineWidth = action.lineWidth;
    context.fillStyle = action.color;
    context.beginPath();

    switch (action.type) {
        case 'pen':
            action.points.forEach((p, i) => {
                if (i === 0) context.moveTo(p.x, p.y);
                else context.lineTo(p.x, p.y);
            });
            context.stroke();
            break;
        case 'rect':
            context.rect(action.x, action.y, action.width, action.height);
            context.stroke();
            break;
        case 'circle':
            context.arc(action.x, action.y, action.radius, 0, Math.PI * 2);
            context.stroke();
            break;
        case 'text':
            context.font = `${action.fontSize}px ${action.fontFamily}`;
            context.fillText(action.text, action.x, action.y);
            break;
    }
}

/**
 * Draws the selection highlight around the currently selected drawing object.
 */
function drawSelection() {
    const ctx = getCtx();
    state.textResizeHandle = null; // Reset resize handle

    if (state.selectedActions.length === 0) return;

    // Calculate combined bounding box for all selected actions
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let hasTextSelected = false;
    let singleTextAction = null;

    state.selectedActions.forEach(action => {
        let bounds;
        if (action.type === 'rect') {
            bounds = { minX: action.x, minY: action.y, maxX: action.x + action.width, maxY: action.y + action.height };
        } else if (action.type === 'circle') {
            bounds = { minX: action.x - action.radius, minY: action.y - action.radius, maxX: action.x + action.radius, maxY: action.y + action.radius };
        } else if (action.type === 'pen') {
            bounds = getPenBoundingBox(action);
        } else if (action.type === 'text') {
            hasTextSelected = true;
            if (state.selectedActions.length === 1) {
                singleTextAction = action;
            }
            // For text, we need to measure it to get accurate bounds
            ctx.drawing.font = `${action.fontSize}px ${action.fontFamily}`;
            const metrics = ctx.drawing.measureText(action.text);
            bounds = {
                minX: action.x,
                minY: action.y - metrics.actualBoundingBoxAscent,
                maxX: action.x + metrics.width,
                maxY: action.y + metrics.actualBoundingBoxDescent
            };
        }

        if (bounds) {
            minX = Math.min(minX, bounds.minX);
            minY = Math.min(minY, bounds.minY);
            maxX = Math.max(maxX, bounds.maxX);
            maxY = Math.max(maxY, bounds.maxY);
        }
    });

    const padding = 5 / state.scale; // Apply padding in world space, scaled
    const selectionBoxX = minX - padding;
    const selectionBoxY = minY - padding;
    const selectionBoxWidth = (maxX - minX) + (padding * 2);
    const selectionBoxHeight = (maxY - minY) + (padding * 2);

    ctx.drawing.strokeStyle = 'rgba(0, 100, 255, 0.7)';
    ctx.drawing.lineWidth = 2 / state.scale; // Keep highlight width consistent on screen
    ctx.drawing.strokeRect(selectionBoxX, selectionBoxY, selectionBoxWidth, selectionBoxHeight);

    // Draw individual lock icons for each locked item within the selection
    state.selectedActions.forEach(action => {
        if (action.locked) {
            ctx.drawing.font = `${20 / state.scale}px sans-serif`;
            ctx.drawing.fillStyle = 'rgba(255, 0, 0, 0.7)';
            // Position the lock icon near the top-left of each individual locked action
            let lockX, lockY;
            if (action.type === 'rect') {
                lockX = action.x;
                lockY = action.y - (10 / state.scale);
            } else if (action.type === 'circle') {
                lockX = action.x - action.radius;
                lockY = action.y - action.radius - (10 / state.scale);
            } else if (action.type === 'pen') {
                const bounds = getPenBoundingBox(action);
                lockX = bounds.minX;
                lockY = bounds.minY - (10 / state.scale);
            } else if (action.type === 'text') {
                lockX = action.x;
                ctx.drawing.font = `${action.fontSize}px ${action.fontFamily}`;
                const metrics = ctx.drawing.measureText(action.text);
                lockY = action.y - metrics.actualBoundingBoxAscent - (10 / state.scale);
            }
            ctx.drawing.fillText('🔒', lockX, lockY);
        }
    });

    // Only draw text resize handle if a single text action is selected
    if (singleTextAction) {
        drawTextSelection(singleTextAction);
    }

}

/**
 * Draws the selection box and resize handle for a text object.
 * @param {object} action - The text action object.
 */
function drawTextSelection(action) {
    const ctx = getCtx();
    ctx.drawing.font = `${action.fontSize}px ${action.fontFamily}`;
    const metrics = ctx.drawing.measureText(action.text);
    const padding = 5; // world-space padding
    const handleScreenSize = 8; // screen-space handle size
    const handleWorldSize = handleScreenSize / state.scale;

    const boxX = action.x - padding;
    const boxY = action.y - metrics.actualBoundingBoxAscent - padding;
    const boxWidth = metrics.width + (padding * 2);
    const boxHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent + (padding * 2);

    ctx.drawing.strokeRect(boxX, boxY, boxWidth, boxHeight);

    if (state.selectedActions.length === 1) {
        // Draw resize handle at the bottom-right
        const handleX = boxX + boxWidth;
        const handleY = boxY + boxHeight;
        ctx.drawing.fillStyle = 'rgba(0, 100, 255, 0.7)';
        ctx.drawing.fillRect(handleX - handleWorldSize, handleY - handleWorldSize, handleWorldSize, handleWorldSize);

        // Store the handle's position and size for hit detection
        state.textResizeHandle = { x: handleX, y: handleY, size: handleWorldSize };
    }
}

/**
 * Calculates the bounding box of a pen stroke.
 * @param {object} action - The pen action object.
 * @returns {{minX: number, minY: number, maxX: number, maxY: number}}
 */
function getPenBoundingBox(action) {
    if (action.points.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };

    let minX = action.points[0].x;
    let minY = action.points[0].y;
    let maxX = action.points[0].x;
    let maxY = action.points[0].y;

    for (const point of action.points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
    }

    const padding = action.lineWidth / 2;
    return {
        minX: minX - padding,
        minY: minY - padding,
        maxX: maxX + padding,
        maxY: maxY + padding
    };
}