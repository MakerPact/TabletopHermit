// js/characterSheet.js

// This module will handle all logic related to creating, managing,
// and interacting with annotatable character sheets.

import { state, getDom } from './state.js';
import { makeDraggableAndResizable } from './assets.js';

const SHEET_SIZES = {
    small: { width: 600, height: 750 },
    medium: { width: 800, height: 1000 },
    large: { width: 1200, height: 1500 },
};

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
 * Creates the main container window for a character sheet.
 * @param {string} id - The unique ID for the character sheet.
 * @param {string} name - The name of the character sheet.
 * @param {string} backgroundUrl - The URL of the background image.
 * @param {string} size - The selected size ('small', 'medium', 'large').
 */
function createSheetWindow(id, name, backgroundUrl, size) {
    const dom = getDom();
    const dimensions = SHEET_SIZES[size];

    const sheetWindow = document.createElement('div');
    sheetWindow.className = 'asset-window character-sheet';
    sheetWindow.dataset.sheetId = id;
    sheetWindow.style.width = `${dimensions.width}px`;
    sheetWindow.style.height = `${dimensions.height}px`;
    sheetWindow.style.left = '150px';
    sheetWindow.style.top = '150px';
    sheetWindow.style.zIndex = state.maxZIndex++;

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = name;

    const content = document.createElement('div');
    content.className = 'content';

    const background = document.createElement('div');
    background.className = 'sheet-background';
    background.style.backgroundImage = `url(${backgroundUrl})`;

    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay';

    content.appendChild(background);
    content.appendChild(overlay);
    sheetWindow.appendChild(header);
    sheetWindow.appendChild(content);

    // Character sheets are not resizable to maintain annotation positions
    makeDraggableAndResizable(sheetWindow, false);

    dom.assetLayer.appendChild(sheetWindow);
}

/**
 * Handles the creation of a character sheet from the modal form.
 */
async function handleCreateSheetFromModal() {
    const dom = getDom();
    const name = dom.sheetNameInput.value || 'Character Sheet';
    const backgroundFile = dom.sheetBackgroundInput.files[0];
    const size = dom.sheetSize.value;

    if (!backgroundFile) {
        alert('Please select a background image or PDF for the character sheet.');
        return;
    }

    const backgroundUrl = await readFileAsDataURL(backgroundFile);

    const sheetData = {
        id: `sheet-${Date.now()}`,
        name,
        backgroundFilename: backgroundFile.name,
        backgroundUrl, // Note: This won't be saved in the session, but is needed for creation
        size,
        annotations: []
    };

    state.characterSheets.push(sheetData);
    createSheetWindow(sheetData.id, sheetData.name, sheetData.backgroundUrl, sheetData.size);

    // Close and reset the modal
    dom.sheetCreationModal.style.display = 'none';
    dom.sheetNameInput.value = '';
    dom.sheetBackgroundInput.value = '';
}

/**
 * Initializes all event listeners for character sheet functionality.
 */
export function initCharacterSheetListeners() {
    console.log("... attaching character sheet listeners.");
    const dom = getDom();

    dom.createSheetTool.addEventListener('click', () => {
        dom.sheetCreationModal.style.display = 'flex';
    });

    dom.closeSheetModalBtn.addEventListener('click', () => {
        dom.sheetCreationModal.style.display = 'none';
    });

    dom.cancelSheetBtn.addEventListener('click', () => {
        dom.sheetCreationModal.style.display = 'none';
    });

    dom.createSheetBtn.addEventListener('click', handleCreateSheetFromModal);

    // Handle clicks on the asset layer for sheet-related actions
    dom.assetLayer.addEventListener('mousedown', (e) => {
        if (state.currentTool !== 'edit-sheet') return;

        const sheetWindow = e.target.closest('.character-sheet.edit-mode');
        const annotationField = e.target.closest('.annotation-field');

        if (annotationField && sheetWindow) {
            e.stopPropagation();
            const sheetId = sheetWindow.dataset.sheetId;
            const annotationId = annotationField.dataset.annotationId;
            selectAnnotation(sheetId, annotationId);

            // --- Annotation Dragging Logic ---
            const sheet = state.characterSheets.find(s => s.id === sheetId);
            const annotation = sheet.annotations.find(a => a.id === annotationId);

            const startX = e.clientX;
            const startY = e.clientY;
            const initialLeft = annotationField.offsetLeft;
            const initialTop = annotationField.offsetTop;

            function onMouseMove(moveEvent) {
                const dx = moveEvent.clientX - startX;
                const dy = moveEvent.clientY - startY;
                annotationField.style.left = `${initialLeft + dx}px`;
                annotationField.style.top = `${initialTop + dy}px`;
            }

            function onMouseUp() {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
                // Update the state with the final position
                annotation.x = annotationField.offsetLeft;
                annotation.y = annotationField.offsetTop;
            }

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            return;
        }

        if (sheetWindow && e.target.classList.contains('sheet-overlay')) {
            e.stopPropagation();
            const sheetId = sheetWindow.dataset.sheetId;
            addAnnotationField(sheetId, e.offsetX, e.offsetY);
            return;
        }

        deselectAnnotation();
    });

    // Properties Panel Listeners
    dom.annotationFontSize.addEventListener('input', (e) => {
        const sheet = state.characterSheets.find(s => s.id === state.selectedSheetId);
        const annotation = sheet?.annotations.find(a => a.id === state.selectedAnnotationId);
        if (annotation) {
            annotation.fontSize = parseInt(e.target.value, 10);
            const fieldEl = document.querySelector(`[data-annotation-id="${annotation.id}"]`);
            if (fieldEl) fieldEl.querySelector('input').style.fontSize = `${annotation.fontSize}px`;
        }
    });

    dom.annotationFontFamily.addEventListener('change', (e) => {
        const sheet = state.characterSheets.find(s => s.id === state.selectedSheetId);
        const annotation = sheet?.annotations.find(a => a.id === state.selectedAnnotationId);
        if (annotation) {
            annotation.fontFamily = e.target.value;
            const fieldEl = document.querySelector(`[data-annotation-id="${annotation.id}"]`);
            if (fieldEl) fieldEl.querySelector('input').style.fontFamily = annotation.fontFamily;
        }
    });
}

/**
 * Enters edit mode for the currently selected character sheet.
 */
export function enterSheetEditMode() {
    const sheet = state.selectedAsset;
    if (sheet && sheet.classList.contains('character-sheet')) {
        // Deselect any other sheets that might be in edit mode
        exitSheetEditMode();

        sheet.classList.add('edit-mode');
        state.selectedSheetId = sheet.dataset.sheetId;

        // Disable all input fields on this sheet for Edit Mode
        sheet.querySelectorAll('.annotation-field input').forEach(input => {
            input.disabled = true;
        });
    }
}

/**
 * Exits edit mode for any character sheet that is currently being edited.
 */
export function exitSheetEditMode() {
    document.querySelectorAll('.character-sheet.edit-mode').forEach(sheetEl => {
        sheetEl.classList.remove('edit-mode');
        // Re-enable all input fields on this sheet for Play Mode
        sheetEl.querySelectorAll('.annotation-field input').forEach(input => {
            input.disabled = false;
        });
    });

    if (state.selectedSheetId) {
        state.selectedSheetId = null;
        deselectAnnotation();
    }
}

/**
 * Adds a new annotation field to the specified character sheet.
 * @param {string} sheetId - The ID of the sheet to add the field to.
 * @param {number} x - The x-coordinate for the new field, relative to the sheet.
 * @param {number} y - The y-coordinate for the new field, relative to the sheet.
 */
function addAnnotationField(sheetId, x, y) {
    const sheet = state.characterSheets.find(s => s.id === sheetId);
    if (!sheet) return;

    const newAnnotation = {
        id: `anno-${Date.now()}`,
        type: 'text', // Default to text field
        value: 'New Field',
        x,
        y,
        width: 150,
        height: 20,
        fontSize: 16,
        fontFamily: 'sans-serif'
    };

    sheet.annotations.push(newAnnotation);
    renderAnnotationField(sheetId, newAnnotation);
}

/**
 * Renders a single annotation field onto its character sheet's overlay.
 * @param {string} sheetId - The ID of the parent sheet.
 * @param {object} annotation - The annotation data object to render.
 */
function renderAnnotationField(sheetId, annotation) {
    const sheetWindow = document.querySelector(`.character-sheet[data-sheet-id="${sheetId}"]`);
    if (!sheetWindow) return;

    const overlay = sheetWindow.querySelector('.sheet-overlay');

    const field = document.createElement('div');
    field.className = 'annotation-field';
    field.dataset.annotationId = annotation.id;
    field.style.left = `${annotation.x}px`;
    field.style.top = `${annotation.y}px`;
    field.style.width = `${annotation.width}px`;
    field.style.height = `${annotation.height}px`;

    // For now, we only create text inputs
    const input = document.createElement('input');
    input.type = 'text';
    input.value = annotation.value;
    input.style.fontSize = `${annotation.fontSize}px`;
    input.style.fontFamily = annotation.fontFamily;

    // Add event listener to save the value on blur (when user clicks away in Play Mode)
    input.addEventListener('blur', () => {
        const sheet = state.characterSheets.find(s => s.id === sheetId);
        const anno = sheet?.annotations.find(a => a.id === annotation.id);
        if (anno) {
            anno.value = input.value;
        }
    });

    field.appendChild(input);
    overlay.appendChild(field);
}

/**
 * Shows the properties panel and populates it with the annotation's data.
 * @param {object} annotation - The annotation object to show properties for.
 */
function showAnnotationProperties(annotation) {
    const dom = getDom();
    dom.annotationPropsPanel.style.display = 'flex';
    dom.annotationFontSize.value = annotation.fontSize;
    dom.annotationFontFamily.value = annotation.fontFamily;
}

/**
 * Hides the annotation properties panel.
 */
function hideAnnotationProperties() {
    const dom = getDom();
    dom.annotationPropsPanel.style.display = 'none';
}

/**
 * Handles the selection of an annotation field.
 * @param {string} sheetId - The ID of the parent sheet.
 * @param {string} annotationId - The ID of the annotation to select.
 */
function selectAnnotation(sheetId, annotationId) {
    const sheet = state.characterSheets.find(s => s.id === sheetId);
    const annotation = sheet.annotations.find(a => a.id === annotationId);
    if (!annotation) return;

    deselectAnnotation(); // Deselect any previously selected field first

    state.selectedAnnotationId = annotationId;
    state.selectedSheetId = sheetId; // Keep track of the parent sheet

    const fieldEl = document.querySelector(`[data-annotation-id="${annotationId}"]`);
    if (fieldEl) {
        fieldEl.classList.add('selected');
    }

    showAnnotationProperties(annotation);
}

/**
 * Deselects any currently selected annotation field.
 */
function deselectAnnotation() {
    if (state.selectedAnnotationId) {
        const fieldEl = document.querySelector(`[data-annotation-id="${state.selectedAnnotationId}"]`);
        if (fieldEl) {
            fieldEl.classList.remove('selected');
        }
        state.selectedAnnotationId = null;
        hideAnnotationProperties();
    }
}