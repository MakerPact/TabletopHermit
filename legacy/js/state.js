// js/state.js

// A central place for all mutable state in the application.

const dom = {};
const ctx = {};

/**
 * Initializes DOM and Canvas context references.
 * This function should be called after the DOM is fully loaded.
 */
function initStateInternal() {
    // DOM Element references
    Object.assign(dom, {
        tableContainer: document.getElementById('table-container'),
        tabletop: document.getElementById('tabletop'),
        assetLayer: document.getElementById('asset-layer'),
        characterSheetLayer: document.getElementById('character-sheet-layer'),
        toolbar: document.getElementById('toolbar'),
        drawingColor: document.getElementById('drawing-color'),
        lineWidth: document.getElementById('line-width'),
        layersPanel: document.getElementById('layers-panel'),
        layerList: document.querySelector('#layers-panel .layer-list'),
        gridCanvas: document.getElementById('grid-canvas'),
        drawingCanvas: document.getElementById('drawing-canvas'),
        fileInput: document.getElementById('file-input'),
        gridControls: {
            type: document.getElementById('grid-type'),
            visible: document.getElementById('grid-visible'),
            color: document.getElementById('grid-color'),
            size: document.getElementById('grid-size'),
            opacity: document.getElementById('grid-opacity'),
            snap: document.getElementById('grid-snap'),
        },
        background: {
            imageInput: document.getElementById('background-image-input'),
            tilingToggle: document.getElementById('background-tiling-toggle'),
            clearButton: document.getElementById('clear-background-btn'),
        },
        diceRollerPanel: document.getElementById('dice-roller-panel'),
        diceContainer: document.getElementById('dice-container'),
        diceInput: document.getElementById('dice-input'),
        rollDiceBtn: document.getElementById('roll-dice-btn'),
        diceResult: document.getElementById('dice-result'),
        charSheetTool: document.getElementById('char-sheet-tool'),
        characterSheetPanel: document.getElementById('character-sheet-panel'),
        charSheetSelector: document.getElementById('char-sheet-selector'),
        deleteCharSheetBtn: document.getElementById('delete-char-sheet-btn'),
        charSheetUpload: document.getElementById('char-sheet-upload'),
        charSheetSize: document.getElementById('char-sheet-size'),
        charSheetMode: document.getElementById('char-sheet-mode'),
        pinToggle: document.getElementById('char-sheet-pin-toggle'),
        editControls: {
            addTextBtn: document.getElementById('add-text-btn'),
            addCheckboxBtn: document.getElementById('add-checkbox-btn'),
            addNumberBtn: document.getElementById('add-number-btn'),
            fontSizeInput: document.getElementById('char-sheet-font-size'),
        },
        cardDecksPanel: document.getElementById('card-decks-panel'),
        deckListContainer: document.getElementById('deck-list-container'),
        deckCreatorContainer: document.getElementById('deck-creator-container'),
        showDeckCreatorBtn: document.getElementById('show-deck-creator-btn'),
    });

    // Canvas contexts, derived from DOM elements
    Object.assign(ctx, {
        grid: dom.gridCanvas.getContext('2d'),
        drawing: dom.drawingCanvas.getContext('2d'),
    });
}

// Application State
export const state = {
    // Tool and selection state
    currentTool: 'select',
    selectedActions: [],
    selectedAsset: null,

    // Viewport state
    scale: 1,
    view: { x: 0, y: 0 }, // Will be calculated to center the table

    // User interaction state
    panning: false,
    isDrawing: false,
    isDraggingSelection: false,
    isResizingText: false,

    // Drawing state
    drawingActions: [],
    drawingColor: '#000000',
    lineWidth: 2,

    // Temporary state for interactions
    startPos: { x: 0, y: 0 }, // For panning and drawing
    dragLastPos: { x: 0, y: 0 }, // For dragging pen strokes
    selectionOffset: { x: 0, y: 0 }, // For dragging shapes
    resizeStart: {}, // For resizing text
    textResizeHandle: null, // For text resize handle rendering

    // Asset state
    assets: [], // Array to hold asset data objects
    maxZIndex: 1000,
    savedScenes: {},
    background: {
        image: null, // URL of the background image
        tiling: false // Whether the background image should tile
    },

    // Grid state
    grid: {
        type: 'square',
        visible: true,
        color: '#000000',
        size: 50,
        opacity: 0.5,
        snap: false,
    },

    // Layers state
    layers: [],

    // Character Sheet state
    characterSheets: [], // Array to hold all character sheet data objects
    activeCharacterSheetId: null, // ID of the currently active sheet

    // Card Deck state
    decks: [], // Array to hold all deck data objects
};

export function getDom() {
    return dom;
}

export function getCtx() {
    return ctx;
}

export function init() {
    initStateInternal();
}