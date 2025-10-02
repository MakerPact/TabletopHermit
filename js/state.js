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
        deckCreationModal: document.getElementById('deck-creation-modal'),
        createDeckTool: document.getElementById('create-deck-tool'),
        deckNameInput: document.getElementById('deck-name'),
        cardFacesInput: document.getElementById('card-faces-input'),
        cardBackInput: document.getElementById('card-back-input'),
        createDeckBtn: document.getElementById('create-deck-btn'),
        cancelDeckBtn: document.getElementById('cancel-deck-btn'),
        closeDeckModalBtn: document.getElementById('close-deck-modal-btn'),
        deckControls: document.getElementById('deck-controls'),
        shuffleDeckBtn: document.getElementById('shuffle-deck-btn'),
        drawCardBtn: document.getElementById('draw-card-btn'),
        discardCardBtn: document.getElementById('discard-card-btn'),
        recallAllBtn: document.getElementById('recall-all-btn'),
        changeBackBtn: document.getElementById('change-back-btn'),
        notificationArea: document.getElementById('notification-area'),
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
    view: { x: 0, y: 0 },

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

    // Decks state
    decks: [],
    selectedDeckId: null,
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