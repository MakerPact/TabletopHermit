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

        // Dice Roller elements
        diceRollerPanel: document.getElementById('dice-roller-panel'),
        diceSelectionArea: document.getElementById('dice-selection-area'),
        diceExplodeToggle: document.getElementById('dice-explode-toggle'),
        diceKeepDropRule: document.getElementById('dice-keep-drop-rule'),
        diceSuccessTargetContainer: document.getElementById('dice-success-target-container'),
        diceSuccessTarget: document.getElementById('dice-success-target'),
        diceModifierDown: document.getElementById('dice-modifier-down'),
        diceModifierValue: document.getElementById('dice-modifier-value'),
        diceModifierUp: document.getElementById('dice-modifier-up'),
        diceRollBtn: document.getElementById('dice-roll-btn'),
        diceClearBtn: document.getElementById('dice-clear-btn'),
        diceRollTotal: document.getElementById('dice-roll-total'),
        diceRollTotalValue: document.getElementById('dice-roll-total-value'),
        diceRollBreakdown: document.getElementById('dice-roll-breakdown'),
        diceHistoryList: document.getElementById('dice-history-list'),
        diceMemorySlots: document.getElementById('dice-memory-slots'),

        // Asset Matching Modal elements
        assetMatchingModal: document.getElementById('asset-matching-modal'),
        requiredFilesList: document.getElementById('required-files-list'),
        requiredFilesInput: document.getElementById('required-files-input'),
        proceedImportBtn: document.getElementById('proceed-import-btn'),
        cancelImportBtn: document.getElementById('cancel-import-btn'),

        // Character Sheet elements
        createSheetTool: document.getElementById('create-sheet-tool'),
        sheetCreationModal: document.getElementById('sheet-creation-modal'),
        sheetNameInput: document.getElementById('sheet-name'),
        sheetBackgroundInput: document.getElementById('sheet-background-input'),
        sheetSize: document.getElementById('sheet-size'),
        createSheetBtn: document.getElementById('create-sheet-btn'),
        cancelSheetBtn: document.getElementById('cancel-sheet-btn'),
        closeSheetModalBtn: document.getElementById('close-sheet-modal-btn'),

        // Annotation Properties Panel
        editSheetTool: document.getElementById('edit-sheet-tool'),
        annotationPropsPanel: document.getElementById('annotation-props-panel'),
        annotationFontSize: document.getElementById('annotation-font-size'),
        annotationFontFamily: document.getElementById('annotation-font-family'),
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

    // Dice Roller state
    diceRoller: {
        dice: {
            d4: 0,
            d6: 0,
            d8: 0,
            d10: 0,
            d12: 0,
            d20: 0,
            d100: 0,
        },
        modifier: 0,
        rollMode: 'sum', // 'sum' or 'success'
        isExploding: false,
        keepDropRule: 'none', // e.g., 'kh1', 'dl1'
        targetNumber: 4,
        history: [],
        memory: {
            '1': null,
            '2': null,
            '3': null,
            '4': null,
        }
    },

    // Character Sheet state
    characterSheets: [],
    selectedSheetId: null,
    selectedAnnotationId: null,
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