// js/charSheet.js

// This module handles all functionality related to the character sheet.
import { state, getDom } from './state.js';
import { makeDraggableAndResizable } from './assets.js';

// Predefined sizes for character sheets.
const SHEET_SIZES = {
    small: { width: 600, height: 800 },
    medium: { width: 800, height: 1000 },
    large: { width: 1000, height: 1200 },
};

/**
 * Initializes the character sheet system.
 */
export function initCharacterSheet() {
    const dom = getDom();
    // Listen for file uploads from the hidden input.
    dom.charSheetUploadInput.addEventListener('change', handleSheetUpload);
    // Listen for the stateLoaded event to re-render all sheets from a saved session.
    window.addEventListener('stateLoaded', renderAllCharacterSheetsFromState);
    console.log('Character Sheet system initialized.');
}

/**
 * Renders all character sheets from the global state.
 * This is typically called when loading a session.
 */
export function renderAllCharacterSheetsFromState() {
    const dom = getDom();
    // Clear any existing sheets from the DOM.
    dom.characterSheetLayer.innerHTML = '';
    document.querySelectorAll('.character-sheet.pinned').forEach(el => el.remove());

    // Re-create each sheet from the state data.
    for (const sheetData of state.characterSheets) {
        // Ensure each sheet has a selectedElements array for backwards compatibility.
        sheetData.selectedElements = sheetData.selectedElements || [];
        createAndDisplaySheet(sheetData);
    }
}

/**
 * Handles the character sheet file upload process.
 * @param {Event} e - The file input change event.
 */
async function handleSheetUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    let dataUrl;
    try {
        // Process the file, converting images or the first page of a PDF to a data URL.
        if (file.type.startsWith('image/')) {
            dataUrl = await readFileAsDataURL(file);
        } else if (file.type === 'application/pdf') {
            const arrayBuffer = await readFileAsArrayBuffer(file);
            const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
            const page = await pdf.getPage(1);
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement('canvas');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            const renderContext = { canvasContext: canvas.getContext('2d'), viewport };
            await page.render(renderContext).promise;
            dataUrl = canvas.toDataURL();
        } else {
            alert('Unsupported file type. Please use PDF or image files.');
            return;
        }
    } catch (error) {
        console.error('Error processing file:', error);
        alert('Failed to process file.');
        return;
    }

    // Define the initial state for the new character sheet.
    const newSheetData = {
        id: `cs-${Date.now()}`,
        name: file.name,
        src: dataUrl,
        size: 'medium',
        width: SHEET_SIZES.medium.width,
        height: SHEET_SIZES.medium.height,
        x: 100, // Initial position
        y: 100,
        isPinned: false,
        isCollapsed: false,
        mode: 'play',
        elements: [],
        selectedElements: [],
        isOpen: true, // Sheets are visible by default
    };

    // Add the new sheet to the state and create its DOM representation.
    state.characterSheets.push(newSheetData);
    createAndDisplaySheet(newSheetData);

    // Reset the file input to allow uploading the same file again.
    e.target.value = '';
}

/**
 * Creates the full DOM structure for a character sheet and adds it to the table.
 * @param {object} sheetData - The data object for the sheet.
 */
function createAndDisplaySheet(sheetData) {
    const sheetContainer = createSheetContainer(sheetData);
    const content = sheetContainer.querySelector('.content');

    // Add the background image/PDF render.
    const img = document.createElement('img');
    img.src = sheetData.src;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';
    content.appendChild(img);

    // Add any interactive elements (text, checkboxes) on top.
    for (const elementData of sheetData.elements) {
        const element = createSheetElement(elementData, sheetData);
        content.appendChild(element);
    }

    // Set the initial pinned/unpinned state.
    updateSheetPinning(sheetContainer, sheetData);

    // Set the initial visibility state.
    sheetContainer.style.display = sheetData.isOpen ? 'flex' : 'none';
}

/**
 * Creates the main window container for a character sheet, including its header and controls.
 * @param {object} sheetData - The data for the sheet.
 * @returns {HTMLElement} The fully constructed sheet container element.
 */
function createSheetContainer(sheetData) {
    const sheetContainer = document.createElement('div');
    sheetContainer.className = 'asset-window character-sheet';
    sheetContainer.dataset.id = sheetData.id;
    sheetContainer.style.width = `${sheetData.width}px`;
    sheetContainer.style.height = `${sheetData.height}px`;
    sheetContainer.style.left = `${sheetData.x}px`;
    sheetContainer.style.top = `${sheetData.y}px`;
    sheetContainer.style.zIndex = state.maxZIndex++;

    // --- Header Creation ---
    const header = document.createElement('div');
    header.className = 'header';

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = sheetData.name;
    header.appendChild(title);

    // --- Controls Creation ---
    const controls = document.createElement('div');
    controls.className = 'controls';
    header.appendChild(controls);

    // --- Edit Controls (initially hidden) ---
    const editControlsGroup = document.createElement('div');
    editControlsGroup.className = 'edit-controls-group';
    editControlsGroup.style.display = sheetData.mode === 'edit' ? 'flex' : 'none';
    controls.appendChild(editControlsGroup);

    const addTextBtn = document.createElement('button');
    addTextBtn.textContent = 'Add Text';
    addTextBtn.addEventListener('click', () => addElement(sheetData, sheetContainer, 'text'));
    editControlsGroup.appendChild(addTextBtn);

    const addCheckboxBtn = document.createElement('button');
    addCheckboxBtn.textContent = 'Add Checkbox';
    addCheckboxBtn.addEventListener('click', () => addElement(sheetData, sheetContainer, 'checkbox'));
    editControlsGroup.appendChild(addCheckboxBtn);

    const fontSizeLabel = document.createElement('label');
    fontSizeLabel.textContent = 'Font:';
    const fontSizeInput = document.createElement('input');
    fontSizeInput.type = 'number';
    fontSizeInput.min = 8;
    fontSizeInput.max = 100;
    fontSizeInput.value = 16;
    fontSizeInput.style.width = '50px';
    fontSizeInput.addEventListener('input', (e) => handleFontSizeChange(e, sheetData));
    fontSizeLabel.appendChild(fontSizeInput);
    fontSizeLabel.style.display = 'none'; // Hide the entire control by default.
    editControlsGroup.appendChild(fontSizeLabel);

    // --- Standard Controls ---
    const modeSelect = document.createElement('select');
    modeSelect.innerHTML = `
        <option value="play">Play Mode</option>
        <option value="edit">Edit Mode</option>
    `;
    modeSelect.value = sheetData.mode;
    modeSelect.addEventListener('change', () => {
        sheetData.mode = modeSelect.value;
        const isEdit = sheetData.mode === 'edit';
        editControlsGroup.style.display = isEdit ? 'flex' : 'none';
        sheetContainer.classList.toggle('play-mode', !isEdit);
        if (!isEdit) {
            deselectAllElements(sheetData);
        }
    });
    controls.appendChild(modeSelect);

    // Collapse Button (for pinned state)
    const collapseBtn = document.createElement('button');
    collapseBtn.textContent = sheetData.isCollapsed ? 'Expand' : 'Collapse';
    collapseBtn.className = 'collapse-btn';
    collapseBtn.style.display = 'none'; // Initially hidden
    collapseBtn.addEventListener('click', () => {
        sheetData.isCollapsed = !sheetData.isCollapsed;
        collapseBtn.textContent = sheetData.isCollapsed ? 'Expand' : 'Collapse';
        sheetContainer.classList.toggle('collapsed', sheetData.isCollapsed);
    });
    controls.appendChild(collapseBtn);

    // Pin Checkbox
    const pinLabel = document.createElement('label');
    pinLabel.textContent = 'Pin';
    const pinToggle = document.createElement('input');
    pinToggle.type = 'checkbox';
    pinToggle.checked = sheetData.isPinned;
    pinToggle.addEventListener('change', () => {
        sheetData.isPinned = pinToggle.checked;
        updateSheetPinning(sheetContainer, sheetData);
    });
    pinLabel.appendChild(pinToggle);
    controls.appendChild(pinLabel);

    // Size Selector
    const sizeSelect = document.createElement('select');
    for (const size in SHEET_SIZES) {
        const option = document.createElement('option');
        option.value = size;
        option.textContent = size.charAt(0).toUpperCase() + size.slice(1);
        sizeSelect.appendChild(option);
    }
    sizeSelect.value = sheetData.size;
    sizeSelect.addEventListener('change', () => handleSheetResize(sheetData, sheetContainer, sizeSelect.value));
    controls.appendChild(sizeSelect);

    // Delete Button
    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => handleDeleteSheet(sheetData.id));
    controls.appendChild(deleteBtn);

    // Close Button
    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => {
        sheetData.isOpen = false;
        sheetContainer.style.display = 'none';
    });
    controls.appendChild(closeBtn);

    // --- Content and Resizer ---
    const content = document.createElement('div');
    content.className = 'content';
    content.style.overflow = 'auto';

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    sheetContainer.appendChild(header);
    sheetContainer.appendChild(content);
    sheetContainer.appendChild(resizer);

    // Make the window draggable and resizable.
    makeSheetDraggableAndResizable(sheetContainer, sheetData);

    return sheetContainer;
}

/**
 * Handles deleting a character sheet.
 * @param {string} sheetId - The ID of the sheet to delete.
 */
function handleDeleteSheet(sheetId) {
    const sheetIndex = state.characterSheets.findIndex(s => s.id === sheetId);
    if (sheetIndex > -1) {
        state.characterSheets.splice(sheetIndex, 1);
        const sheetContainer = document.querySelector(`.character-sheet[data-id="${sheetId}"]`);
        if (sheetContainer) {
            sheetContainer.remove();
        }
    }
}

/**
 * Handles resizing the active character sheet.
 * @param {object} sheetData - The sheet's data object.
 * @param {HTMLElement} sheetContainer - The sheet's container element.
 * @param {string} newSizeValue - The new size value ('small', 'medium', 'large').
 */
function handleSheetResize(sheetData, sheetContainer, newSizeValue) {
    if (!sheetData || !sheetContainer) return;

    const { width, height } = SHEET_SIZES[newSizeValue];
    sheetData.size = newSizeValue;
    sheetData.width = width;
    sheetData.height = height;

    sheetContainer.style.width = `${width}px`;
    sheetContainer.style.height = `${height}px`;
}

/**
 * Moves the sheet between a pinned (fixed, in document.body) and unpinned (absolute, in a transformed layer) state.
 * @param {HTMLElement} sheetContainer - The sheet's container element.
 * @param {object} sheetData - The sheet's data object.
 */
function updateSheetPinning(sheetContainer, sheetData) {
    const dom = getDom();
    const collapseBtn = sheetContainer.querySelector('.collapse-btn');

    if (sheetData.isPinned) {
        // When pinning, save its last tabletop position.
        sheetData.x = sheetContainer.offsetLeft;
        sheetData.y = sheetContainer.offsetTop;

        sheetContainer.classList.add('pinned');
        sheetContainer.classList.toggle('collapsed', sheetData.isCollapsed);
        if (collapseBtn) collapseBtn.style.display = 'inline-block'; // Show collapse button

        // Move to body for fixed positioning, outside the transformed layer.
        document.body.appendChild(sheetContainer);
    } else {
        // When unpinning, move it back to the transformed layer and restore position.
        sheetData.isCollapsed = false; // Reset collapsed state
        sheetContainer.classList.remove('pinned', 'collapsed');
        if (collapseBtn) collapseBtn.style.display = 'none'; // Hide collapse button

        dom.characterSheetLayer.appendChild(sheetContainer);
        sheetContainer.style.left = `${sheetData.x}px`;
        sheetContainer.style.top = `${sheetData.y}px`;
    }
}

// --- Element Creation (Text, Checkbox) ---

/**
 * Adds a new interactive element (text or checkbox) to the character sheet.
 * @param {object} sheetData - The data for the parent sheet.
 * @param {HTMLElement} sheetContainer - The DOM container for the parent sheet.
 * @param {string} type - The type of element to add ('text' or 'checkbox').
 */
function addElement(sheetData, sheetContainer, type) {
    const content = sheetContainer.querySelector('.content');
    if (!content) return;

    const elementData = {
        id: `cs-el-${Date.now()}`,
        type,
        x: 20,
        y: 20,
        width: type === 'text' ? 150 : 20,
        height: 20,
        value: type === 'text' ? 'New Text' : false,
        fontSize: 16,
    };

    sheetData.elements.push(elementData);
    const element = createSheetElement(elementData, sheetData);
    content.appendChild(element);
}

/**
 * Creates the DOM element for a character sheet item (e.g., a text input or checkbox).
 * @param {object} elementData - The data for the element to create.
 * @param {object} sheetData - The data for the parent sheet.
 * @returns {HTMLElement} The created DOM element.
 */
function createSheetElement(elementData, sheetData) {
    const element = document.createElement('div');
    element.id = elementData.id;
    element.className = 'cs-element';
    element.style.position = 'absolute';
    element.style.left = `${elementData.x}px`;
    element.style.top = `${elementData.y}px`;
    element.style.width = `${elementData.width}px`;
    element.style.height = `${elementData.height}px`;

    if (elementData.type === 'text') {
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.value = elementData.value;
        textInput.style.fontSize = `${elementData.fontSize}px`;
        textInput.addEventListener('input', (e) => elementData.value = e.target.value);
        element.appendChild(textInput);
    } else if (elementData.type === 'checkbox') {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = elementData.value;
        checkbox.addEventListener('change', (e) => elementData.value = e.target.checked);
        element.appendChild(checkbox);
    }

    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'resize-handle';
    element.appendChild(resizeHandle);

    const dragHandle = document.createElement('div');
    dragHandle.className = 'drag-handle';
    element.appendChild(dragHandle);

    makeElementDraggableAndResizable(element, elementData, sheetData);
    element.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        selectElement(element, elementData, sheetData);
    });

    return element;
}

/**
 * Makes a character sheet element draggable and resizable.
 * @param {HTMLElement} element - The DOM element.
 * @param {object} elementData - The data object for the element.
 * @param {object} sheetData - The data for the parent sheet.
 */
function makeElementDraggableAndResizable(element, elementData, sheetData) {
    const resizer = element.querySelector('.resize-handle');
    let startPos = {};
    let actionType = null;

    function onMouseDown(e) {
        if (sheetData.mode === 'play') return;
        e.stopPropagation();

        if (e.target === resizer) {
            actionType = 'resize';
            e.preventDefault();
            startPos = { x: e.clientX, y: e.clientY, width: element.offsetWidth, height: element.offsetHeight };
        } else if (e.target.classList.contains('drag-handle')) {
            actionType = 'drag';
            startPos = { x: e.clientX, y: e.clientY, left: element.offsetLeft, top: element.offsetTop };
        }

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }

    function onMouseMove(e) {
        if (!actionType) return;
        const dx = e.clientX - startPos.x;
        const dy = e.clientY - startPos.y;

        if (actionType === 'drag') {
            element.style.left = `${startPos.left + dx}px`;
            element.style.top = `${startPos.top + dy}px`;
        } else if (actionType === 'resize') {
            element.style.width = `${startPos.width + dx}px`;
            element.style.height = `${startPos.height + dy}px`;
        }
    }

    function onMouseUp() {
        if (!actionType) return;
        elementData.x = element.offsetLeft;
        elementData.y = element.offsetTop;
        elementData.width = element.offsetWidth;
        elementData.height = element.offsetHeight;
        actionType = null;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }

    element.addEventListener('mousedown', onMouseDown);
}

/**
 * Selects an element on the sheet, deselecting others first.
 * @param {HTMLElement} element - The DOM element to select.
 * @param {object} elementData - The data for the element to select.
 * @param {object} sheetData - The data for the parent sheet.
 */
function selectElement(element, elementData, sheetData) {
    if (sheetData.selectedElements.includes(elementData)) return;

    deselectAllElements(sheetData);
    sheetData.selectedElements.push(elementData);
    element.classList.add('selected');

    // Show/hide font size control
    const fsInput = element.closest('.character-sheet').querySelector('.edit-controls-group input[type="number"]');
    if (fsInput) {
        if (elementData.type === 'text') {
            fsInput.parentElement.style.display = 'flex';
            fsInput.value = elementData.fontSize;
        }
    }
}

/**
 * Deselects all currently selected elements on a given sheet.
 * @param {object} sheetData - The data for the sheet.
 */
function deselectAllElements(sheetData) {
    const sheetContainer = document.querySelector(`.character-sheet[data-id="${sheetData.id}"]`);
    if (!sheetContainer) return;

    for (const elData of sheetData.selectedElements) {
        const el = sheetContainer.querySelector(`#${elData.id}`);
        if (el) el.classList.remove('selected');
    }
    sheetData.selectedElements = [];

    // Hide font size control
    const fsInput = sheetContainer.querySelector('.edit-controls-group input[type="number"]');
    if (fsInput) {
        fsInput.parentElement.style.display = 'none';
    }
}

/**
 * Handles changes to the font size input for a selected text element.
 * @param {Event} e - The input event.
 * @param {object} sheetData - The data for the parent sheet.
 */
function handleFontSizeChange(e, sheetData) {
    const newSize = parseInt(e.target.value, 10);
    if (isNaN(newSize) || sheetData.selectedElements.length !== 1) return;

    const elData = sheetData.selectedElements[0];
    if (elData.type === 'text') {
        elData.fontSize = newSize;
        const textInput = document.getElementById(elData.id)?.querySelector('input');
        if (textInput) textInput.style.fontSize = `${newSize}px`;
    }
}


// --- File Reading Utilities ---
function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
}

function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/**
 * Adds drag and resize functionality to a character sheet window.
 * @param {HTMLElement} element - The character sheet window element.
 * @param {object} sheetData - The corresponding sheet data from the state.
 */
function makeSheetDraggableAndResizable(element, sheetData) {
    const header = element.querySelector('.header');
    const resizer = element.querySelector('.resize-handle');

    let startPos = { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 };
    let actionType = null;

    function onHeaderMouseDown(e) {
        if (sheetData.isPinned || e.target.closest('.controls')) {
            return;
        }
        e.stopPropagation();
        actionType = 'drag';
        element.style.zIndex = state.maxZIndex++;
        startPos = {
            x: e.clientX,
            y: e.clientY,
            left: element.offsetLeft,
            top: element.offsetTop,
        };
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }

    function onResizerMouseDown(e) {
        if (sheetData.isPinned || sheetData.mode === 'play') {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        actionType = 'resize';
        startPos = {
            x: e.clientX,
            y: e.clientY,
            width: element.offsetWidth,
            height: element.offsetHeight,
        };
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }

    function onMouseMove(e) {
        if (!actionType) return;
        const dx = (e.clientX - startPos.x) / state.scale;
        const dy = (e.clientY - startPos.y) / state.scale;

        if (actionType === 'drag') {
            element.style.left = `${startPos.left + dx}px`;
            element.style.top = `${startPos.top + dy}px`;
        } else if (actionType === 'resize') {
            element.style.width = `${startPos.width + dx}px`;
            element.style.height = `${startPos.height + dy}px`;
        }
    }

    function onMouseUp() {
        if (!actionType) return;
        sheetData.x = element.offsetLeft;
        sheetData.y = element.offsetTop;
        sheetData.width = element.offsetWidth;
        sheetData.height = element.offsetHeight;
        actionType = null;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }

    header.addEventListener('mousedown', onHeaderMouseDown);
    resizer.addEventListener('mousedown', onResizerMouseDown);
}