// js/grid.js

// This module handles all logic related to the grid system, including
// rendering the grid on its canvas and calculating snap positions.

import { state, getDom, getCtx } from './state.js';

/**
 * Draws the grid on the grid canvas based on current settings.
 */
export function drawGrid() {
    const dom = getDom();
    const ctx = getCtx();
    const context = ctx.grid;
    if (!state.grid.visible) {
        context.clearRect(0, 0, dom.gridCanvas.width, dom.gridCanvas.height);
        return;
    }

    // Use a saved transform to clear the canvas without affecting the main transform
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, dom.gridCanvas.width, dom.gridCanvas.height);
    context.restore();

    context.strokeStyle = state.grid.color;
    context.globalAlpha = state.grid.opacity;
    context.lineWidth = 1 / state.scale;

    if (state.grid.type === 'square') {
        drawSquareGrid(context);
    } else if (state.grid.type === 'hex') {
        drawHexGrid(context);
    }
    context.globalAlpha = 1.0; // Reset alpha
}

/**
 * Draws a square grid.
 * @param {CanvasRenderingContext2D} context - The context to draw on.
 */
function drawSquareGrid(context) {
    const dom = getDom();
    const size = state.grid.size;
    const startX = Math.floor(-state.view.x / state.scale / size) * size;
    const startY = Math.floor(-state.view.y / state.scale / size) * size;
    const endX = startX + (dom.gridCanvas.width / state.scale) + size;
    const endY = startY + (dom.gridCanvas.height / state.scale) + size;

    context.beginPath();
    for (let x = startX; x < endX; x += size) {
        context.moveTo(x, startY);
        context.lineTo(x, endY);
    }
    for (let y = startY; y < endY; y += size) {
        context.moveTo(startX, y);
        context.lineTo(endX, y);
    }
    context.stroke();
}

/**
 * Draws a hexagonal grid.
 * @param {CanvasRenderingContext2D} context - The context to draw on.
 */
function drawHexGrid(context) {
    const dom = getDom();
    const size = state.grid.size;
    const hexHeight = Math.sqrt(3) * size;
    const hexWidth = 2 * size;
    const vertDist = hexHeight;
    const horizDist = hexWidth * 3 / 4;

    const startCol = Math.floor(-state.view.x / state.scale / horizDist);
    const startRow = Math.floor(-state.view.y / state.scale / vertDist);
    const endCol = startCol + (dom.gridCanvas.width / state.scale / horizDist) + 2;
    const endRow = startRow + (dom.gridCanvas.height / state.scale / vertDist) + 2;

    context.beginPath();
    for (let row = startRow; row < endRow; row++) {
        for (let col = startCol; col < endCol; col++) {
            // Offset odd columns
            const x = col * horizDist;
            const y = row * vertDist + (col % 2 !== 0 ? vertDist / 2 : 0);
            drawHexagon(context, x, y, size);
        }
    }
    context.stroke();
}

/**
 * Helper function to draw a single hexagon.
 * @param {CanvasRenderingContext2D} context - The context to draw on.
 * @param {number} x - The center x-coordinate.
 * @param {number} y - The center y-coordinate.
 * @param {number} size - The radius of the hexagon.
 */
function drawHexagon(context, x, y, size) {
    context.moveTo(x + size, y);
    for (let i = 1; i <= 6; i++) {
        const angle = (Math.PI / 3) * i;
        context.lineTo(x + size * Math.cos(angle), y + size * Math.sin(angle));
    }
}

/**
 * Calculates the snapped position for a given coordinate based on the grid.
 * @param {number} x - The world x-coordinate.
 * @param {number} y - The world y-coordinate.
 * @returns {{x: number, y: number}} The snapped coordinates.
 */
export function getSnapPosition(x, y, snapToCenter = false) {
    if (!state.grid.snap) {
        return { x, y };
    }
    if (state.grid.type === 'square') {
        return getSquareSnapPosition(x, y, snapToCenter);
    } else if (state.grid.type === 'hex') {
        // Hex snapping is more complex and requires a different approach
        // For now, we return the original position for hex grid
        return getHexSnapPosition(x, y);
    }
    return { x, y };
}

/**
 * Snaps coordinates to the square grid.
 * @param {number} x - The world x-coordinate.
 * @param {number} y - The world y-coordinate.
 * @returns {{x: number, y: number}} The snapped coordinates.
 */
function getSquareSnapPosition(x, y, snapToCenter = false) {
    const size = state.grid.size;
    let snappedX, snappedY;

    if (snapToCenter) {
        // Assumes the token is the same size as the grid cell
        const tokenWidth = size;
        const tokenHeight = size;

        const centerX = x + tokenWidth / 2;
        const centerY = y + tokenHeight / 2;

        // Find the center of the nearest grid cell
        const snappedCenterX = (Math.round(centerX / size - 0.5) + 0.5) * size;
        const snappedCenterY = (Math.round(centerY / size - 0.5) + 0.5) * size;

        // Calculate the top-left position to place the token
        snappedX = snappedCenterX - tokenWidth / 2;
        snappedY = snappedCenterY - tokenHeight / 2;
    } else {
        // Snap to the top-left of the grid cell for drawing and other elements
        snappedX = Math.round(x / size) * size;
        snappedY = Math.round(y / size) * size;
    }
    return { x: snappedX, y: snappedY };
}

/**
 * Snaps coordinates to the center of the nearest hex cell.
 * This implementation is for "pointy top" hexagons.
 * @param {number} x - The world x-coordinate.
 * @param {number} y - The world y-coordinate.
 * @returns {{x: number, y: number}} The snapped coordinates.
 */
function getHexSnapPosition(x, y) {
    const size = state.grid.size;
    const hexWidth = Math.sqrt(3) * size;
    const hexHeight = 2 * size;

    // Convert pixel coordinates to axial coordinates
    const q = (Math.sqrt(3)/3 * x - 1/3 * y) / size;
    const r = (2/3 * y) / size;

    // Round axial coordinates to the nearest hex
    const axial = hexRound(q, r);

    // Convert rounded axial coordinates back to pixel coordinates
    const snappedX = size * (Math.sqrt(3) * axial.q + Math.sqrt(3)/2 * axial.r);
    const snappedY = size * (3/2 * axial.r);

    return { x: snappedX, y: snappedY };
}

/**
 * Rounds fractional axial coordinates to the nearest integer axial coordinates.
 * @param {number} q - The fractional q coordinate.
 * @param {number} r - The fractional r coordinate.
 * @returns {{q: number, r: number}} The rounded axial coordinates.
 */
function hexRound(q, r) {
    const s = -q - r;
    let rq = Math.round(q);
    let rr = Math.round(r);
    let rs = Math.round(s);

    const q_diff = Math.abs(rq - q);
    const r_diff = Math.abs(rr - r);
    const s_diff = Math.abs(rs - s);

    if (q_diff > r_diff && q_diff > s_diff) {
        rq = -rr - rs;
    } else if (r_diff > s_diff) {
        rr = -rq - rs;
    }

    return { q: rq, r: rr };
}
