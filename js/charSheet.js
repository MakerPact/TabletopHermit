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

    // Collapse Button (for pinned state)
    const collapseBtn = document.createElement('button');
    collapseBtn.textContent = 'Collapse';
    collapseBtn.className = 'collapse-btn';
    collapseBtn.style.display = 'none'; // Initially hidden
    collapseBtn.addEventListener('click', () => {
        sheetData.isCollapsed = !sheetData.isCollapsed;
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
    makeDraggableAndResizable(sheetContainer, false, sheetData);

    // Add an observer to update state when the window is moved or resized.
    const observer = new MutationObserver(() => {
        if (!sheetData.isPinned) {
            sheetData.x = sheetContainer.offsetLeft;
            sheetData.y = sheetContainer.offsetTop;
            sheetData.width = sheetContainer.offsetWidth;
            sheetData.height = sheetContainer.offsetHeight;
        }
    });
    observer.observe(sheetContainer, { attributes: true, attributeFilter: ['style'] });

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
// Note: These functions are simplified for brevity and could be expanded.
function createSheetElement(elementData, sheetData) {
    const element = document.createElement('div');
    // ... (element creation logic would go here)
    return element;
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