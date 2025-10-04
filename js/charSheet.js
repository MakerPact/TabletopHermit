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
 * Gets the currently active character sheet from the state.
 * @returns {object|null} The active character sheet object or null if not found.
 */
function getActiveCharacterSheet() {
    if (!state.activeCharacterSheetId) return null;
    return state.characterSheets.find(s => s.id === state.activeCharacterSheetId);
}


/**
 * Initializes the character sheet system.
 */
export function initCharacterSheet() {
    const dom = getDom();
    dom.charSheetUpload.addEventListener('change', handleSheetUpload);
    dom.charSheetSelector.addEventListener('change', handleSheetSelectionChange);
    dom.deleteCharSheetBtn.addEventListener('click', handleDeleteSheet);
    dom.charSheetSize.addEventListener('change', handleSheetResize);
    dom.editControls.addTextBtn.addEventListener('click', () => addElement('text'));
    dom.editControls.addCheckboxBtn.addEventListener('click', () => addElement('checkbox'));
    dom.editControls.addNumberBtn.addEventListener('click', () => addElement('number'));
    dom.charSheetMode.addEventListener('change', handleModeChange);
    // dom.pinToggle.addEventListener('change', handlePinToggle);

    // Listen for font size changes
    dom.editControls.fontSizeInput.addEventListener('input', handleFontSizeChange);

    // Hide font size control initially and set initial control states
    updateControlsForActiveSheet();

    // Listen for the stateLoaded event to re-render the sheet
    window.addEventListener('stateLoaded', renderAllCharacterSheetsFromState);

    console.log('Character Sheet system initialized.');
}

/**
 * Populates the character sheet selector dropdown.
 */
function updateSheetSelector() {
    const dom = getDom();
    dom.charSheetSelector.innerHTML = ''; // Clear existing options

    if (state.characterSheets.length === 0) {
        const option = document.createElement('option');
        option.textContent = 'No sheets loaded';
        dom.charSheetSelector.appendChild(option);
        dom.charSheetSelector.disabled = true;
        dom.deleteCharSheetBtn.disabled = true;
        return;
    }

    dom.charSheetSelector.disabled = false;
    dom.deleteCharSheetBtn.disabled = false;

    state.characterSheets.forEach(sheet => {
        const option = document.createElement('option');
        option.value = sheet.id;
        option.textContent = sheet.name;
        dom.charSheetSelector.appendChild(option);
    });

    dom.charSheetSelector.value = state.activeCharacterSheetId;
}

/**
 * Handles switching the active character sheet via the selector.
 */
function handleSheetSelectionChange(e) {
    const newId = e.target.value;
    // Check if the newId exists in the sheets array to prevent errors
    if (newId && state.characterSheets.some(s => s.id === newId)) {
        state.activeCharacterSheetId = newId;
        updateControlsForActiveSheet();
    }
}

/**
 * Handles deleting the currently active character sheet.
 */
function handleDeleteSheet() {
    const activeSheetId = state.activeCharacterSheetId;
    if (!activeSheetId) return;

    const sheetIndex = state.characterSheets.findIndex(s => s.id === activeSheetId);
    if (sheetIndex > -1) {
        state.characterSheets.splice(sheetIndex, 1);
    }

    const sheetContainer = document.querySelector(`.character-sheet[data-id="${activeSheetId}"]`);
    if (sheetContainer) {
        sheetContainer.remove();
    }

    if (state.characterSheets.length > 0) {
        const newIndex = Math.max(0, sheetIndex - 1);
        state.activeCharacterSheetId = state.characterSheets[newIndex].id;
    } else {
        state.activeCharacterSheetId = null;
    }

    updateControlsForActiveSheet();
}

/**
 * Handles resizing the active character sheet.
 */
function handleSheetResize(e) {
    const activeSheet = getActiveCharacterSheet();
    if (!activeSheet) return;

    const sheetContainer = document.querySelector(`.character-sheet[data-id="${activeSheet.id}"]`);
    if (!sheetContainer) return;

    const newSizeValue = e.target.value;
    const { width, height } = SHEET_SIZES[newSizeValue];

    // Update state
    activeSheet.size = newSizeValue;
    activeSheet.width = width;
    activeSheet.height = height;

    // Update DOM
    sheetContainer.style.width = `${width}px`;
    sheetContainer.style.height = `${height}px`;
}


/**
 * Renders all character sheets and their elements from the global state.
 * Called when loading a session.
 */
export function renderAllCharacterSheetsFromState() {
    const dom = getDom();
    dom.characterSheetLayer.innerHTML = '';
    document.querySelectorAll('.character-sheet.pinned').forEach(el => el.remove());

    for (const sheetData of state.characterSheets) {
        // Ensure each sheet has a selectedElements array
        sheetData.selectedElements = sheetData.selectedElements || [];

        const sheetContainer = createSheetContainer(sheetData);
        const img = document.createElement('img');
        img.src = sheetData.src;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'contain';
        img.draggable = false; // Prevent dragging the image
        img.ondragstart = () => false; // Prevent dragging the image
        sheetContainer.querySelector('.content').appendChild(img);

        for (const elementData of sheetData.elements) {
            const element = createSheetElement(elementData);
            sheetContainer.querySelector('.content').appendChild(element);
        }

        // updateSheetPinning(sheetContainer, sheetData, false);
    }

    // After rendering all, update the UI for the active one
    updateControlsForActiveSheet();
}


/**
 * Handles the character sheet file upload.
 */
async function handleSheetUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const dom = getDom();
    let dataUrl;

    try {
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
            const renderContext = { canvasContext: canvas.getContext('2d'), viewport: viewport };
            await page.render(renderContext).promise;
            dataUrl = canvas.toDataURL();
        } else {
            alert('Unsupported file type.');
            return;
        }
    } catch (error) {
        console.error('Error processing file:', error);
        alert('Failed to process file.');
        return;
    }


    const sizeValue = dom.charSheetSize.value;
    const { width, height } = SHEET_SIZES[sizeValue];

    const newSheetData = {
        id: `cs-${Date.now()}`,
        name: file.name,
        src: dataUrl,
        width,
        height,
        size: sizeValue,
        x: (-state.view.x + (window.innerWidth / 2) - (width / 2)) / state.scale, // Center in current view
        y: (-state.view.y + (window.innerHeight / 2) - (height / 2)) / state.scale, // Center in current view
        elements: [],
        selectedElements: [],
        // isPinned: dom.pinToggle.checked,
    };

    state.characterSheets.push(newSheetData);
    state.activeCharacterSheetId = newSheetData.id;

    const sheetContainer = createSheetContainer(newSheetData);
    const img = document.createElement('img');
    img.src = newSheetData.src;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';
    img.draggable = false; // Prevent dragging the image
    img.ondragstart = () => false; // Prevent dragging the image
    sheetContainer.querySelector('.content').appendChild(img);

    getDom().characterSheetLayer.appendChild(sheetContainer);

    // updateSheetPinning(sheetContainer, newSheetData, false);
    updateControlsForActiveSheet();

    e.target.value = '';
}

/**
 * Creates the base container for a character sheet.
 * @param {object} sheetData The data for the sheet to create.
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

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = sheetData.name;
    header.addEventListener('mousedown', (e) => {
        // Prevent dragging the sheet itself when clicking the header to select it
        e.stopPropagation();
        state.activeCharacterSheetId = sheetData.id;
        updateControlsForActiveSheet();
    });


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

    makeDraggableAndResizable(sheetContainer, false, sheetData); // Pass sheetData for updates

    // The observer is no longer needed here as makeDraggableAndResizable will handle updates
    // const observer = new MutationObserver(() => {
    //     const activeSheet = getActiveCharacterSheet();
    //     if (activeSheet && !activeSheet.isPinned) {
    //         activeSheet.x = sheetContainer.offsetLeft;
    //         activeSheet.y = sheetContainer.offsetTop;
    //         activeSheet.width = sheetContainer.offsetWidth;
    //         activeSheet.height = sheetContainer.offsetHeight;
    //     }
    // });
    // observer.observe(sheetContainer, { attributes: true, attributeFilter: ['style'] });

    return sheetContainer;
}

// /**
//  * Event handler for the "Pin to Sidebar" toggle.
//  */
// function handlePinToggle() {
//     const activeSheet = getActiveCharacterSheet();
//     if (!activeSheet) return;
//     const sheetContainer = document.querySelector(`.character-sheet[data-id="${activeSheet.id}"]`);
//     if (!sheetContainer) return;
//
//
//     activeSheet.isPinned = getDom().pinToggle.checked;
//     updateSheetPinning(sheetContainer, activeSheet, true);
// }
//
// /**
//  * Moves the sheet between a pinned (fixed) and unpinned (absolute) state.
//  */
// function updateSheetPinning(sheetContainer, sheetData, fromToggle) {
//     const dom = getDom();
//     const isPinned = sheetData.isPinned;
//
//     if (isPinned) {
//         if (fromToggle) {
//             sheetData.x = sheetContainer.offsetLeft;
//             sheetData.y = sheetContainer.offsetTop;
//         }
//
//         sheetContainer.classList.add('pinned');
//
//         if (!sheetContainer.querySelector('.panel-dragger')) {
//             const dragger = document.createElement('div');
//             dragger.className = 'panel-dragger';
//             dragger.innerHTML = '▶';
//             dragger.addEventListener('click', (e) => {
//                 e.stopPropagation();
//                 sheetContainer.classList.toggle('collapsed');
//             });
//             sheetContainer.appendChild(dragger);
//         }
//         document.body.appendChild(sheetContainer);
//
//     } else { // Unpinned
//         sheetContainer.classList.remove('pinned', 'collapsed');
//         sheetContainer.querySelector('.panel-dragger')?.remove();
//         dom.characterSheetLayer.appendChild(sheetContainer);
//         sheetContainer.style.left = `${sheetData.x}px`;
//         sheetContainer.style.top = `${sheetData.y}px`;
//     }
// }

/**
 * Updates the main UI controls (pin, mode, selector) to reflect the active sheet's state.
 */
function updateControlsForActiveSheet() {
    const dom = getDom();
    const activeSheet = getActiveCharacterSheet();

    updateSheetSelector();

    const controlsDisabled = !activeSheet;
    // dom.pinToggle.disabled = controlsDisabled;
    dom.charSheetMode.disabled = controlsDisabled;
    dom.charSheetSize.disabled = controlsDisabled;
    dom.editControls.addTextBtn.disabled = controlsDisabled;
    dom.editControls.addCheckboxBtn.disabled = controlsDisabled;


    if (activeSheet) {
        // dom.pinToggle.checked = activeSheet.isPinned;
        dom.charSheetSize.value = activeSheet.size || 'medium';
    } else {
        // dom.pinToggle.checked = false;
        dom.charSheetSize.value = 'medium';
    }
    updateFontSizeControlVisibility();
}


// --- Element Creation and Interaction ---

function handleModeChange(e) {
    const dom = getDom();
    const mode = e.target.value;
    const isEditMode = mode === 'edit';

    dom.editControls.addTextBtn.style.display = isEditMode ? 'inline-block' : 'none';
    dom.editControls.addCheckboxBtn.style.display = isEditMode ? 'inline-block' : 'none';

    // Apply play-mode class to all sheets
    document.querySelectorAll('.character-sheet').forEach(container => {
        container.classList.toggle('play-mode', !isEditMode);
    });

    deselectAllElements();
}

function addElement(type) {
    const activeSheet = getActiveCharacterSheet();
    if (!activeSheet) {
        alert('Please select a character sheet first.');
        return;
    }
    const sheetContainer = document.querySelector(`.character-sheet[data-id="${activeSheet.id}"] .content`);
    if (!sheetContainer) {
        alert('Could not find the active character sheet container.');
        return;
    }


    const elementData = {
        id: `cs-el-${Date.now()}`, type, x: 20, y: 20,
        width: type === 'text' ? 150 : (type === 'number' ? 60 : 20),
        height: 20,
        value: type === 'text' ? 'New Text' : (type === 'number' ? 0 : false),
        fontSize: 16,
    };

    activeSheet.elements.push(elementData);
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
    } else if (elementData.type === 'number') {
        const numberInput = document.createElement('input');
        numberInput.type = 'number';
        numberInput.value = elementData.value;
        numberInput.style.width = '100%';
        numberInput.style.height = '100%';
        numberInput.style.fontSize = `${elementData.fontSize}px`;
        numberInput.style.textAlign = 'center';
        numberInput.addEventListener('input', (e) => elementData.value = Number(e.target.value));
        numberInput.addEventListener('wheel', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.deltaY < 0) {
                numberInput.value++;
            } else {
                numberInput.value--;
            }
            elementData.value = Number(numberInput.value);
        });
        element.appendChild(numberInput);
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
    let isListening = false; // Track if listeners are attached

    function onMouseDown(e) {
        e.stopPropagation();
        if (getDom().charSheetMode.value === 'play') return;

        selectElement(element, elementData);

        // Clean up any existing listeners before adding new ones
        if (isListening) {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            isListening = false;
            actionType = null;
        }

        // Get current sheet's scale and position relative to the viewport
        const sheetContainer = element.closest('.character-sheet');
        const sheetRect = sheetContainer.getBoundingClientRect();
        const sheetScale = state.scale; // Assuming sheet scales with tabletop

        if (e.target === resizer) {
            actionType = 'resize';
            e.preventDefault();
            startPos = {
                x: e.clientX,
                y: e.clientY,
                width: element.offsetWidth,
                height: element.offsetHeight,
                sheetX: sheetRect.left,
                sheetY: sheetRect.top,
            };
        } else {
            actionType = 'drag';
            startPos = {
                x: e.clientX,
                y: e.clientY,
                left: element.offsetLeft,
                top: element.offsetTop,
                sheetX: sheetRect.left,
                sheetY: sheetRect.top,
            };
        }

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        isListening = true;
    }

    function onMouseMove(e) {
        if (!actionType) return;

        const sheetContainer = element.closest('.character-sheet');
        const sheetRect = sheetContainer.getBoundingClientRect();
        const sheetScale = state.scale;

        const dx = (e.clientX - startPos.x) / sheetScale;
        const dy = (e.clientY - startPos.y) / sheetScale;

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

        // Always clean up listeners
        actionType = null;
        isListening = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }

    element.addEventListener('mousedown', onMouseDown);
}

function selectElement(element, elementData) {
    const activeSheet = getActiveCharacterSheet();
    if (!activeSheet || activeSheet.selectedElements.includes(elementData)) return;

    deselectAllElements();
    activeSheet.selectedElements.push(elementData);
    element.classList.add('selected');
    updateFontSizeControlVisibility();
}

function deselectAllElements() {
    const activeSheet = getActiveCharacterSheet();
    if (!activeSheet) return;

    for (const elData of activeSheet.selectedElements) {
        document.getElementById(elData.id)?.classList.remove('selected');
    }
    activeSheet.selectedElements = [];
    updateFontSizeControlVisibility();
}

function updateFontSizeControlVisibility() {
    const controlGroup = document.getElementById('font-size-control-group');
    const activeSheet = getActiveCharacterSheet();
    const selected = activeSheet ? activeSheet.selectedElements : [];

    if (selected.length === 1 && (selected[0].type === 'text' || selected[0].type === 'number')) {
        controlGroup.style.display = 'block';
        getDom().editControls.fontSizeInput.value = selected[0].fontSize;
    } else {
        controlGroup.style.display = 'none';
    }
}

function handleFontSizeChange(e) {
    const activeSheet = getActiveCharacterSheet();
    if (!activeSheet) return;

    const newSize = parseInt(e.target.value, 10);
    if (isNaN(newSize) || activeSheet.selectedElements.length !== 1) return;

    const elData = activeSheet.selectedElements[0];
    if (elData.type === 'text' || elData.type === 'number') {
        elData.fontSize = newSize;
        const input = document.getElementById(elData.id)?.querySelector('input');
        if (input) input.style.fontSize = `${newSize}px`;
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