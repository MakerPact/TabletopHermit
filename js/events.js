// js/events.js

// This module is the central hub for all user input event listeners.
// It connects user actions to the appropriate functions in other modules.

import { dom, state, ctx } from './state.js';
import { resizeCanvas, setTransform, redrawCanvas } from './canvas.js';
import { getSnapPosition, drawGrid } from './grid.js';
import { setActiveTool, initializePanels } from './ui.js';
import { initAssetListeners } from './assets.js';
import { getActionAtPosition, isPointOnResizeHandle, createText, deleteSelected, deselectAll, toggleLockSelected } from './tools.js';

/**
 * Initializes all event listeners for the application.
 */
export function initEventListeners() {
    // Canvas drawing events
    dom.drawingCanvas.addEventListener('mousedown', onDrawingCanvasMouseDown);
    dom.drawingCanvas.addEventListener('mousemove', onDrawingCanvasMouseMove);
    dom.drawingCanvas.addEventListener('mouseup', onDrawingCanvasMouseUp);
    dom.drawingCanvas.addEventListener('mouseleave', onDrawingCanvasMouseLeave);

    // Pan and zoom events
    dom.tableContainer.addEventListener('mousedown', onTableContainerMouseDown);
    dom.tableContainer.addEventListener('mousemove', onTableContainerMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp); // Listen on window to catch mouseup outside container
    dom.tableContainer.addEventListener('wheel', onWheel, { passive: false });

    // Window and keyboard events
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('keydown', onKeyDown);

    // UI Panel events
    dom.toolbar.addEventListener('click', onToolbarClick);
    initDrawingControlEvents();
    initGridControlEvents();
    initializePanels();

    // Asset-related events (like file drops)
    initAssetListeners();
}

function initDrawingControlEvents() {
    dom.drawingColor.addEventListener('input', (e) => {
        const newColor = e.target.value;
        state.drawingColor = newColor;

        // If an object is selected, recolor it, respecting locks
        if (state.selectedAction) {
            const layer = state.layers.find(l => l.id === state.selectedAction.layerId);
            if (layer && !layer.locked && !state.selectedAction.locked) {
                state.selectedAction.color = newColor;
                redrawCanvas();
            }
        }
    });

    dom.lineWidth.addEventListener('input', (e) => {
        const newWidth = parseInt(e.target.value, 10);
        state.lineWidth = newWidth;

        // If a shape is selected, change its line width, respecting locks
        if (state.selectedAction && state.selectedAction.hasOwnProperty('lineWidth')) {
            const layer = state.layers.find(l => l.id === state.selectedAction.layerId);
            if (layer && !layer.locked && !state.selectedAction.locked) {
                state.selectedAction.lineWidth = newWidth;
                redrawCanvas();
            }
        }
    });
}

// --- Event Handler Functions ---

function onDrawingCanvasMouseDown(e) {
    const [x, y] = [e.offsetX, e.offsetY];
    let worldX = (x - state.view.x) / state.scale;
    let worldY = (y - state.view.y) / state.scale;

    if (state.currentTool === 'select') {
        handleSelectMouseDown(worldX, worldY);
    } else { // Drawing tools
        // Stop propagation to prevent this event from triggering the pan listener on the table container
        e.stopPropagation();
        handleDrawingMouseDown(worldX, worldY);
    }
    redrawCanvas();
}

function onDrawingCanvasMouseMove(e) {
    if (!state.isDrawing && !state.isDraggingSelection && !state.isResizingText) return;

    const [x, y] = [e.offsetX, e.offsetY];
    let worldX = (x - state.view.x) / state.scale;
    let worldY = (y - state.view.y) / state.scale;

    if (state.isDraggingSelection) {
        handleDragSelection(worldX, worldY);
    } else if (state.isResizingText) {
        handleResizeText(worldX);
    } else if (state.isDrawing) {
        handleDrawing(worldX, worldY);
    }
    redrawCanvas();
}

function onDrawingCanvasMouseUp() {
    if (state.isDrawing) {
        // The shape is already in the drawingActions array, so we just need to stop drawing.
        state.isDrawing = false;
    }
    state.isResizingText = false;
    state.isDraggingSelection = false;
    redrawCanvas();
}

function onDrawingCanvasMouseLeave() {
    if (state.isDrawing) {
        state.isDrawing = false;
        redrawCanvas();
    }
    state.isDraggingSelection = false;
}

function onTableContainerMouseDown(e) {
    // Pan only when a non-select tool is active or when clicking not on an asset/UI element
    if (state.currentTool !== 'select' && !e.target.closest('.asset-window, .panel')) {
        e.preventDefault();
        state.panning = true;
        state.startPos = { x: e.clientX - state.view.x, y: e.clientY - state.view.y };
        dom.tableContainer.style.cursor = 'grabbing';
    }
}

function onTableContainerMouseMove(e) {
    if (!state.panning) return;
    state.view.x = e.clientX - state.startPos.x;
    state.view.y = e.clientY - state.startPos.y;
    setTransform();
}

function onWindowMouseUp() {
    if (state.panning) {
        state.panning = false;
        dom.tableContainer.style.cursor = 'grab';
    }
}

function onWheel(e) {
    e.preventDefault();
    const delta = -e.deltaY;
    const xs = (e.clientX - state.view.x) / state.scale;
    const ys = (e.clientY - state.view.y) / state.scale;
    const newScale = delta > 0 ? state.scale * 1.2 : state.scale / 1.2;
    state.view.x = e.clientX - xs * newScale;
    state.view.y = e.clientY - ys * newScale;
    state.scale = newScale;
    setTransform();
}

function onKeyDown(e) {
    // Ignore key events if an input field is focused
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
    }
    const moveSpeed = 50;
    switch (e.key.toLowerCase()) {
        case 'w': state.view.y += moveSpeed; break;
        case 'a': state.view.x += moveSpeed; break;
        case 's': state.view.y -= moveSpeed; break;
        case 'd': state.view.x -= moveSpeed; break;
        case 'delete':
        case 'backspace':
            deleteSelected();
            break;
        case 'escape':
            deselectAll();
            break;
        case '=':
        case '+':
            zoomAtCenter(1);
            break;
        case '-':
            zoomAtCenter(-1);
            break;
    }
    setTransform();
}

function onToolbarClick(e) {
    if (e.target.tagName === 'BUTTON') {
        const tool = e.target.id.replace('-tool', '');
        if (tool === 'delete') {
            deleteSelected();
        } else if (tool === 'lock') {
            toggleLockSelected();
        } else if (tool === 'upload') {
            dom.fileInput.click();
        } else {
            setActiveTool(tool);
        }
    }
}

function initGridControlEvents() {
    dom.gridControls.snap.addEventListener('change', (e) => {
        state.grid.snap = e.target.checked;
    });
    dom.gridControls.type.addEventListener('change', (e) => {
        state.grid.type = e.target.value;
        drawGrid();
    });
    dom.gridControls.visible.addEventListener('change', (e) => {
        state.grid.visible = e.target.checked;
        drawGrid();
    });
    dom.gridControls.color.addEventListener('input', (e) => {
        state.grid.color = e.target.value;
        drawGrid();
    });
    dom.gridControls.size.addEventListener('input', (e) => {
        state.grid.size = parseInt(e.target.value, 10);
        drawGrid();
    });
    dom.gridControls.opacity.addEventListener('input', (e) => {
        state.grid.opacity = parseFloat(e.target.value);
        drawGrid();
    });
}

// --- Helper Functions for Event Handlers ---

function handleSelectMouseDown(worldX, worldY) {
    if (state.selectedAsset) {
        state.selectedAsset.classList.remove('selected');
        state.selectedAsset = null;
    }

    // Check for resize handle click first, but respect locks.
    if (state.selectedAction && isPointOnResizeHandle(worldX, worldY)) {
        const layer = state.layers.find(l => l.id === state.selectedAction.layerId);
        if (state.selectedAction.locked || (layer && layer.locked)) {
            console.log("Cannot resize a locked object.");
            return;
        }
        state.isResizingText = true;
        state.isDraggingSelection = false;
        const tempCtx = document.createElement('canvas').getContext('2d');
        tempCtx.font = `${state.selectedAction.fontSize}px ${state.selectedAction.fontFamily}`;
        state.resizeStart = {
            x: worldX,
            fontSize: state.selectedAction.fontSize,
            width: tempCtx.measureText(state.selectedAction.text).width
        };
        return;
    }

    const actionUnderMouse = getActionAtPosition(worldX, worldY);

    // If an object is under the mouse, check if it's locked before selecting
    if (actionUnderMouse) {
        const layer = state.layers.find(l => l.id === actionUnderMouse.layerId);
        if (actionUnderMouse.locked || (layer && layer.locked)) {
            console.log("This object or its layer is locked.");
            deselectAll(); // Deselect any previously selected item
            return; // Do not select the locked item
        }
    }

    state.selectedAction = actionUnderMouse;

    if (state.selectedAction) {
        state.isDraggingSelection = true;
        if (state.selectedAction.type === 'pen') {
            state.dragLastPos = { x: worldX, y: worldY };
        } else {
            state.selectionOffset = { x: worldX - state.selectedAction.x, y: worldY - state.selectedAction.y };
        }
    }
}

function handleDrawingMouseDown(worldX, worldY) {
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
}

function handleDragSelection(worldX, worldY) {
    if (state.selectedAction && state.selectedAction.locked) {
        return; // Do not drag locked objects
    }

    const action = state.selectedAction;
    if (action.type === 'pen') {
        const dx = worldX - state.dragLastPos.x;
        const dy = worldY - state.dragLastPos.y;
        action.points.forEach(p => { p.x += dx; p.y += dy; });
        state.dragLastPos = { x: worldX, y: worldY };
    } else {
        let newX = worldX - state.selectionOffset.x;
        let newY = worldY - state.selectionOffset.y;
        const snapped = getSnapPosition(newX, newY);
        action.x = snapped.x;
        action.y = snapped.y;
    }
}

function handleResizeText(worldX) {
    const dx = worldX - state.resizeStart.x;
    const newWidth = state.resizeStart.width + dx;
    if (state.resizeStart.width > 0) {
        const scaleFactor = newWidth / state.resizeStart.width;
        state.selectedAction.fontSize = Math.max(8, state.resizeStart.fontSize * scaleFactor);
    }
}

function handleDrawing(worldX, worldY) {
    const snapped = getSnapPosition(worldX, worldY);
    const currentX = snapped.x;
    const currentY = snapped.y;
    const startX = state.startPos.x;
    const startY = state.startPos.y;

    const currentAction = state.drawingActions[state.drawingActions.length - 1];
    if (!currentAction || currentAction.type !== state.currentTool) return;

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
}

function zoomAtCenter(delta) {
    const x = window.innerWidth / 2;
    const y = window.innerHeight / 2;
    const xs = (x - state.view.x) / state.scale;
    const ys = (y - state.view.y) / state.scale;
    const newScale = delta > 0 ? state.scale * 1.2 : state.scale / 1.2;
    state.view.x = x - xs * newScale;
    state.view.y = y - ys * newScale;
    state.scale = newScale;
}