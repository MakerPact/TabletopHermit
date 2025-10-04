// js/events.js

// This module is the central hub for all user input event listeners.
// It connects user actions to the appropriate functions in other modules.

import { state, getDom } from './state.js';
import { rollDice, createDiceUI, updateDiceInputString } from './dice.js';
import { resizeCanvas, setTransform, redrawCanvas } from './canvas.js';
import { drawGrid } from './grid.js';
import { setActiveTool, initializePanels } from './ui.js';
import { initAssetListeners } from './assets.js';
import { handleDrawingMouseDown, handleDrawingMouseMove, handleDrawingMouseUp, handleSelectMouseDown, handleSelectMouseMove, handleSelectMouseUp, deleteSelected, deselectAll, toggleLockSelected } from './tools.js';
import { saveState, loadState } from './session.js';

/**
 * Initializes all event listeners for the application.
 */
export function initEventListeners() {
    const dom = getDom();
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
    initBackgroundControls(); // Initialize background controls
    initDiceRoller();
    initializePanels();

    // Asset-related events (like file drops)
    initAssetListeners();

    // Load functionality
    const loadInput = document.getElementById('load-input');
    loadInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            loadState(e.target.files[0]);
        }
    });
}

function initDrawingControlEvents() {
    const dom = getDom();
    dom.drawingColor.addEventListener('input', (e) => {
        state.drawingColor = e.target.value;
        state.selectedActions.forEach(action => {
            const layer = state.layers.find(l => l.id === action.layerId);
            if (!action.locked && layer && !layer.locked) {
                action.color = state.drawingColor;
            }
        });
        redrawCanvas();
    });

    dom.lineWidth.addEventListener('input', (e) => {
        state.lineWidth = parseInt(e.target.value, 10);
        state.selectedActions.forEach(action => {
            const layer = state.layers.find(l => l.id === action.layerId);
            if (action.hasOwnProperty('lineWidth') && !action.locked && layer && !layer.locked) {
                action.lineWidth = state.lineWidth;
            }
        });
        redrawCanvas();
    });
}

// --- Event Handler Functions ---

function onDrawingCanvasMouseDown(e) {
    const dom = getDom();

    // Temporarily disable pointer events on the canvas to check what's underneath.
    dom.drawingCanvas.style.pointerEvents = 'none';

    // Get the element at the click coordinates.
    const elementUnderneath = document.elementFromPoint(e.clientX, e.clientY);

    // Re-enable pointer events on the canvas immediately.
    dom.drawingCanvas.style.pointerEvents = 'auto';

    // If the click was over a panel or an asset, ignore the event and let it propagate.
    if (elementUnderneath && (elementUnderneath.closest('.panel') || elementUnderneath.closest('.asset-window'))) {
        return;
    }

    const [x, y] = [e.offsetX, e.offsetY];
    let worldX = (x - state.view.x) / state.scale;
    let worldY = (y - state.view.y) / state.scale;

    if (state.currentTool === 'select') {
        handleSelectMouseDown(worldX, worldY, e.shiftKey);
    } else { // Drawing tools
        e.stopPropagation();
        handleDrawingMouseDown(worldX, worldY);
    }
    redrawCanvas();
}

function onDrawingCanvasMouseMove(e) {
    const [x, y] = [e.offsetX, e.offsetY];
    let worldX = (x - state.view.x) / state.scale;
    let worldY = (y - state.view.y) / state.scale;

    if (state.currentTool === 'select') {
        handleSelectMouseMove(worldX, worldY);
    } else { // Drawing tools
        handleDrawingMouseMove(worldX, worldY);
    }
    redrawCanvas();
}

function onDrawingCanvasMouseUp() {
    if (state.currentTool === 'select') {
        handleSelectMouseUp();
    } else { // Drawing tools
        handleDrawingMouseUp();
    }
    redrawCanvas();
}

function onDrawingCanvasMouseLeave() {
    if (state.isDrawing) {
        handleDrawingMouseUp();
    }
    state.isDraggingSelection = false;
}

function onTableContainerMouseDown(e) {
    const dom = getDom();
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
    const dom = getDom();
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
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
        case '7':
        case '8':
        case '9':
            const sceneKey = e.key;
            if (e.shiftKey) {
                // Save scene
                state.savedScenes[sceneKey] = {
                    x: state.view.x,
                    y: state.view.y,
                    scale: state.scale
                };
                console.log(`Scene ${sceneKey} saved.`);
            } else if (state.savedScenes[sceneKey]) {
                // Load scene
                state.view.x = state.savedScenes[sceneKey].x;
                state.view.y = state.savedScenes[sceneKey].y;
                state.scale = state.savedScenes[sceneKey].scale;
                console.log(`Scene ${sceneKey} loaded.`);
            }
            break;
    }
    setTransform();
}

function onToolbarClick(e) {
    const dom = getDom();
    if (e.target.tagName === 'BUTTON') {
        const tool = e.target.id.replace('-tool', '');
        switch (tool) {
            case 'delete':
                deleteSelected();
                break;
            case 'lock':
                toggleLockSelected();
                break;
            case 'save':
                saveState();
                break;
            case 'load':
                document.getElementById('load-input').click();
                break;
            case 'upload':
                dom.fileInput.click();
                break;
            case 'char-sheet':
                dom.characterSheetPanel.classList.toggle('hidden');
                // If we are showing the panel, also activate the tool button
                if (!dom.characterSheetPanel.classList.contains('hidden')) {
                    setActiveTool(tool);
                } else {
                    // If hiding, maybe revert to select tool or just deactivate
                    setActiveTool('select');
                }
                break;
            default:
                setActiveTool(tool);
                break;
        }
    }
}

function initGridControlEvents() {
    const dom = getDom();
    dom.gridControls.snap.addEventListener('change', (e) => {
        state.grid.snap = e.target.checked;
    });
    dom.gridControls.type.addEventListener('change', (e) => {
        state.grid.type = e.target.value;
        drawGrid();
    });
    dom.gridControls.visible.addEventListener('change', (e) => {
        state.grid.visible = e.target.checked;
        console.log('Grid visible state changed to:', state.grid.visible);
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

function initBackgroundControls() {
    const dom = getDom();

    dom.background.imageInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                state.background.image = event.target.result;
                redrawCanvas();
            };
            reader.readAsDataURL(file);
        }
    });

    dom.background.tilingToggle.addEventListener('change', (e) => {
        state.background.tiling = e.target.checked;
        redrawCanvas();
    });

    dom.background.clearButton.addEventListener('click', () => {
        state.background.image = null;
        state.background.tiling = false;
        dom.background.imageInput.value = ''; // Clear the file input
        dom.background.tilingToggle.checked = false; // Uncheck tiling
        redrawCanvas();
    });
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

function initDiceRoller() {
    const dom = getDom();
    createDiceUI(dom.diceContainer);

    dom.diceContainer.addEventListener('click', (e) => {
        const target = e.target;
        const dieEl = target.closest('.die');
        if (!dieEl) return;

        let needsUpdate = false;

        if (target.matches('.count-up')) {
            const countSpan = dieEl.querySelector('.die-count');
            countSpan.textContent = Math.min(parseInt(countSpan.textContent, 10) + 1, 99);
            needsUpdate = true;
        } else if (target.matches('.count-down')) {
            const countSpan = dieEl.querySelector('.die-count');
            countSpan.textContent = Math.max(parseInt(countSpan.textContent, 10) - 1, 0);
            needsUpdate = true;
        } else if (target.matches('.die-image')) {
            dieEl.querySelector('.die-count').textContent = '0';
            needsUpdate = true;
        }

        if (target.matches('.mod-up')) {
            const modSpan = dieEl.querySelector('.mod-value');
            modSpan.textContent = Math.min(parseInt(modSpan.textContent, 10) + 1, 99);
            needsUpdate = true;
        } else if (target.matches('.mod-down')) {
            const modSpan = dieEl.querySelector('.mod-value');
            modSpan.textContent = Math.max(parseInt(modSpan.textContent, 10) - 1, -99);
            needsUpdate = true;
        }

        if (needsUpdate) {
            dom.diceInput.value = updateDiceInputString(dom.diceContainer);
        }
    });

    dom.rollDiceBtn.addEventListener('click', () => {
        const notation = dom.diceInput.value;
        const result = rollDice(notation);

        if (result.error) {
            dom.diceResult.textContent = result.error;
        } else {
            let html = `<strong>Grand Total: ${result.total}</strong>`;
            if (result.results.length > 1) {
                const resultDetails = result.results.map(res => {
                    const rollsStr = res.rolls.join(', ');
                    const modStr = res.modifier !== 0 ? (res.modifier > 0 ? `+${res.modifier}` : res.modifier) : '';
                    return `<small>${res.notation}: [${rollsStr}]${modStr} = ${res.total}</small>`;
                }).join('<br>');
                html += `<br>${resultDetails}`;
            }
            dom.diceResult.innerHTML = html;
        }
    });

    dom.diceInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            dom.rollDiceBtn.click();
        }
    });
}
