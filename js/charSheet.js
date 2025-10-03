// js/charSheet.js

// This module handles all functionality related to the character sheet.
import { state, getDom } from './state.js';
import { makeDraggableAndResizable } from './assets.js';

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
    dom.charSheetUpload.addEventListener('change', handleSheetUpload);
    dom.editControls.addTextBtn.addEventListener('click', () => addElement('text'));
    dom.editControls.addCheckboxBtn.addEventListener('click', () => addElement('checkbox'));
    dom.charSheetMode.addEventListener('change', handleModeChange);
    dom.pinToggle.addEventListener('change', handlePinToggle);

    // Listen for font size changes
    dom.editControls.fontSizeInput.addEventListener('input', handleFontSizeChange);

    // Hide font size control initially
    updateFontSizeControlVisibility();

    // Listen for the stateLoaded event to re-render the sheet
    window.addEventListener('stateLoaded', renderCharacterSheetFromState);

    console.log('Character Sheet system initialized.');
}

/**
 * Renders the character sheet and its elements from the global state.
 * Called when loading a session.
 */
export function renderCharacterSheetFromState() {
    const dom = getDom();
    const sheetData = state.characterSheet;

    if (!sheetData || !sheetData.src) return;

    // Clear any existing sheet
    dom.characterSheetLayer.innerHTML = '';
    document.querySelector('.character-sheet.pinned')?.remove(); // Remove old pinned sheet if any
    state.characterSheet.selectedElements = []; // Clear selection

    // Create the main sheet container
    const sheetContainer = createSheetContainer('Character Sheet', sheetData.width, sheetData.height);

    // Set position for unpinned sheet
    sheetContainer.style.left = sheetData.x + 'px';
    sheetContainer.style.top = sheetData.y + 'px';

    const img = document.createElement('img');
    img.src = sheetData.src;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';
    sheetContainer.querySelector('.content').appendChild(img);

    // Re-create all the interactive elements
    for (const elementData of sheetData.elements) {
        const element = createSheetElement(elementData);
        sheetContainer.querySelector('.content').appendChild(element);
    }

    // This will handle placing it in the correct parent (body or layer)
    updateSheetPinning(sheetContainer, false);

    // Update UI controls to match loaded state
    dom.pinToggle.checked = sheetData.isPinned;
    updateFontSizeControlVisibility();
}

/**
 * Handles the character sheet file upload.
 */
async function handleSheetUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const dom = getDom();
    dom.characterSheetLayer.innerHTML = '';
    document.querySelector('.character-sheet.pinned')?.remove();
    // Reset state but keep isPinned from the checkbox
    state.characterSheet = {
        src: null, width: 0, height: 0, elements: [], selectedElements: [],
        x: 100, y: 100, isPinned: dom.pinToggle.checked
    };

    let dataUrl;
    if (file.type.startsWith('image/')) {
        dataUrl = await readFileAsDataURL(file);
    } else if (file.type === 'application/pdf') {
        // PDF rendering logic...
        const arrayBuffer = await readFileAsArrayBuffer(file);
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        const renderContext = { canvasContext: canvas.getContext('2d'), viewport: viewport };
        await page.render(renderContext).promise;
        dataUrl = canvas.toDataURL();
    } else {
        alert('Unsupported file type.');
        return;
    }

    const sizeValue = dom.charSheetSize.value;
    const { width, height } = SHEET_SIZES[sizeValue];
    const sheetContainer = createSheetContainer(file.name, width, height);

    const img = document.createElement('img');
    img.src = dataUrl;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';
    sheetContainer.querySelector('.content').appendChild(img);

    state.characterSheet.src = dataUrl;
    state.characterSheet.width = width;
    state.characterSheet.height = height;

    updateSheetPinning(sheetContainer, false);
}

/**
 * Creates the base container for the character sheet.
 */
function createSheetContainer(title, width, height) {
    const sheetContainer = document.createElement('div');
    sheetContainer.className = 'asset-window character-sheet';
    sheetContainer.style.width = `${width}px`;
    sheetContainer.style.height = `${height}px`;
    sheetContainer.style.zIndex = state.maxZIndex++;

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = title;

    const content = document.createElement('div');
    content.className = 'content';
    content.style.overflow = 'auto';
    content.addEventListener('mousedown', (e) => {
        if (e.target === content) deselectAllElements();
    });

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    sheetContainer.appendChild(header);
    sheetContainer.appendChild(content);
    sheetContainer.appendChild(resizer);

    makeDraggableAndResizable(sheetContainer, false);

    const observer = new MutationObserver(() => {
        if (state.characterSheet && !state.characterSheet.isPinned) {
            state.characterSheet.x = sheetContainer.offsetLeft;
            state.characterSheet.y = sheetContainer.offsetTop;
            state.characterSheet.width = sheetContainer.offsetWidth;
            state.characterSheet.height = sheetContainer.offsetHeight;
        }
    });
    observer.observe(sheetContainer, { attributes: true, attributeFilter: ['style'] });

    return sheetContainer;
}

/**
 * Event handler for the "Pin to Sidebar" toggle.
 */
function handlePinToggle() {
    const sheetContainer = document.querySelector('.character-sheet');
    if (!sheetContainer) return;

    state.characterSheet.isPinned = getDom().pinToggle.checked;
    updateSheetPinning(sheetContainer, true);
}

/**
 * Moves the sheet between a pinned (fixed) and unpinned (absolute) state.
 */
function updateSheetPinning(sheetContainer, fromToggle) {
    const dom = getDom();
    const isPinned = state.characterSheet.isPinned;

    if (isPinned) {
        // Save position before pinning if it's being toggled now
        if (fromToggle) {
            state.characterSheet.x = sheetContainer.offsetLeft;
            state.characterSheet.y = sheetContainer.offsetTop;
        }

        sheetContainer.classList.add('pinned');

        // Add dragger if it doesn't exist
        if (!sheetContainer.querySelector('.panel-dragger')) {
            const dragger = document.createElement('div');
            dragger.className = 'panel-dragger';
            dragger.innerHTML = '▶';
            dragger.addEventListener('click', (e) => {
                e.stopPropagation();
                sheetContainer.classList.toggle('collapsed');
            });
            sheetContainer.appendChild(dragger);
        }

        // Move to body for fixed positioning
        document.body.appendChild(sheetContainer);

    } else { // Unpinned
        sheetContainer.classList.remove('pinned', 'collapsed');

        // Remove dragger
        sheetContainer.querySelector('.panel-dragger')?.remove();

        // Move back to the asset layer for absolute positioning on the tabletop
        dom.characterSheetLayer.appendChild(sheetContainer);

        // Restore position
        sheetContainer.style.left = `${state.characterSheet.x}px`;
        sheetContainer.style.top = `${state.characterSheet.y}px`;
    }
}


// --- Element Creation and Interaction ---
// (The following functions are largely unchanged but included for completeness)

function handleModeChange(e) {
    const dom = getDom();
    const mode = e.target.value;
    const isEditMode = mode === 'edit';

    dom.editControls.addTextBtn.style.display = isEditMode ? 'inline-block' : 'none';
    dom.editControls.addCheckboxBtn.style.display = isEditMode ? 'inline-block' : 'none';

    const sheetContainer = document.querySelector('.character-sheet');
    if (sheetContainer) {
        sheetContainer.classList.toggle('play-mode', !isEditMode);
    }

    deselectAllElements();
}

function addElement(type) {
    const sheetContainer = document.querySelector('.character-sheet .content');
    if (!sheetContainer) {
        alert('Please upload a character sheet first.');
        return;
    }

    const elementData = {
        id: `cs-el-${Date.now()}`, type, x: 20, y: 20,
        width: type === 'text' ? 150 : 20,
        height: 20,
        value: type === 'text' ? 'New Text' : false,
        fontSize: 16,
    };

    state.characterSheet.elements.push(elementData);
    const element = createSheetElement(elementData);
    sheetContainer.appendChild(element);
}

function createSheetElement(elementData) {
    const element = document.createElement('div');
    element.id = elementData.id;
    element.className = 'cs-element';
    element.style.position = 'absolute';
    element.style.left = `${elementData.x}px`;
    element.style.top = `${elementData.y}px`;
    element.style.width = `${elementData.width}px`;
    element.style.height = `${elementData.height}px`;
    element.style.border = '1px dashed #999';

    if (elementData.type === 'text') {
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.value = elementData.value;
        textInput.style.width = '100%';
        textInput.style.height = '100%';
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

    makeElementDraggableAndResizable(element, elementData);
    return element;
}

function makeElementDraggableAndResizable(element, elementData) {
    const resizer = element.querySelector('.resize-handle');
    let startPos = {};
    let actionType = null;

    function onMouseDown(e) {
        e.stopPropagation();
        if (getDom().charSheetMode.value === 'play') return;

        selectElement(element, elementData);

        if (e.target === resizer) {
            actionType = 'resize';
            e.preventDefault();
            startPos = { x: e.clientX, y: e.clientY, width: element.offsetWidth, height: element.offsetHeight };
        } else {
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

function selectElement(element, elementData) {
    if (state.characterSheet.selectedElements.includes(elementData)) return;
    deselectAllElements();
    state.characterSheet.selectedElements.push(elementData);
    element.classList.add('selected');
    updateFontSizeControlVisibility();
}

function deselectAllElements() {
    for (const elData of state.characterSheet.selectedElements) {
        document.getElementById(elData.id)?.classList.remove('selected');
    }
    state.characterSheet.selectedElements = [];
    updateFontSizeControlVisibility();
}

function updateFontSizeControlVisibility() {
    const controlGroup = document.getElementById('font-size-control-group');
    const selected = state.characterSheet.selectedElements;
    if (selected.length === 1 && selected[0].type === 'text') {
        controlGroup.style.display = 'block';
        getDom().editControls.fontSizeInput.value = selected[0].fontSize;
    } else {
        controlGroup.style.display = 'none';
    }
}

function handleFontSizeChange(e) {
    const newSize = parseInt(e.target.value, 10);
    if (isNaN(newSize) || state.characterSheet.selectedElements.length !== 1) return;

    const elData = state.characterSheet.selectedElements[0];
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