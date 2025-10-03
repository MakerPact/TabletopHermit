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

    // Create the main sheet container
    const sheetContainer = createSheetContainer('Character Sheet', sheetData.width, sheetData.height);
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

    dom.characterSheetLayer.appendChild(sheetContainer);
}

/**
 * Handles the character sheet file upload.
 * @param {Event} e - The file input change event.
 */
async function handleSheetUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const dom = getDom();
    dom.characterSheetLayer.innerHTML = '';
    state.characterSheet = { src: null, width: 0, height: 0, elements: [], x: 100, y: 100 }; // Reset state

    let dataUrl;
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
        const renderContext = {
            canvasContext: canvas.getContext('2d'),
            viewport: viewport,
        };
        await page.render(renderContext).promise;
        dataUrl = canvas.toDataURL();
    } else {
        alert('Unsupported file type for character sheet.');
        return;
    }

    // Create the sheet container
    const sizeValue = dom.charSheetSize.value;
    const { width, height } = SHEET_SIZES[sizeValue];
    const sheetContainer = createSheetContainer(file.name, width, height);

    const img = document.createElement('img');
    img.src = dataUrl;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';
    sheetContainer.querySelector('.content').appendChild(img);

    dom.characterSheetLayer.appendChild(sheetContainer);

    // Store sheet info in state
    state.characterSheet.src = dataUrl;
    state.characterSheet.width = width;
    state.characterSheet.height = height;
}


/**
 * Creates the container for the character sheet.
 * @param {string} title - The title for the sheet window.
 * @param {number} width - The initial width.
 * @param {number} height - The initial height.
 * @returns {HTMLElement} The sheet container element.
 */
function createSheetContainer(title, width, height) {
    const sheetContainer = document.createElement('div');
    sheetContainer.className = 'asset-window character-sheet'; // Use asset-window for styling
    sheetContainer.style.width = `${width}px`;
    sheetContainer.style.height = `${height}px`;
    sheetContainer.style.left = '100px'; // Initial position
    sheetContainer.style.top = '100px';
    sheetContainer.style.zIndex = state.maxZIndex++;

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = title;

    const content = document.createElement('div');
    content.className = 'content';
    content.style.overflow = 'auto'; // Allow scrolling for large PDFs

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    sheetContainer.appendChild(header);
    sheetContainer.appendChild(content);
    sheetContainer.appendChild(resizer);

    // Make it draggable and resizable, but WITHOUT grid snapping
    makeDraggableAndResizable(sheetContainer, false);

    // Add listener to update state on drag
    const observer = new MutationObserver(() => {
        state.characterSheet.x = sheetContainer.offsetLeft;
        state.characterSheet.y = sheetContainer.offsetTop;
    });
    observer.observe(sheetContainer, { attributes: true, attributeFilter: ['style'] });


    return sheetContainer;
}

/**
 * Handles the switch between 'Edit' and 'Play' modes.
 * @param {Event} e - The change event from the mode selector.
 */
function handleModeChange(e) {
    const dom = getDom();
    const mode = e.target.value;
    const isEditMode = mode === 'edit';

    // Toggle visibility of edit controls
    dom.editControls.addTextBtn.style.display = isEditMode ? 'inline-block' : 'none';
    dom.editControls.addCheckboxBtn.style.display = isEditMode ? 'inline-block' : 'none';

    // Toggle the visual cues for elements
    const sheetContainer = dom.characterSheetLayer.querySelector('.character-sheet');
    if (sheetContainer) {
        sheetContainer.classList.toggle('play-mode', !isEditMode);
    }
}

/**
 * Adds a new interactive element to the character sheet.
 * @param {string} type - The type of element to add ('text' or 'checkbox').
 */
function addElement(type) {
    const dom = getDom();
    const sheetContainer = dom.characterSheetLayer.querySelector('.character-sheet');
    if (!sheetContainer) {
        alert('Please upload a character sheet first.');
        return;
    }

    const elementId = `cs-el-${Date.now()}`;
    const elementData = {
        id: elementId,
        type: type,
        x: 20, // Default position
        y: 20,
        width: type === 'text' ? 150 : 20,
        height: 20,
        value: type === 'text' ? 'New Text' : false,
    };

    state.characterSheet.elements.push(elementData);
    const element = createSheetElement(elementData);
    sheetContainer.querySelector('.content').appendChild(element);
}

/**
 * Creates the DOM element for a character sheet component.
 * @param {object} elementData - The data for the element.
 * @returns {HTMLElement} The created DOM element.
 */
function createSheetElement(elementData) {
    const element = document.createElement('div');
    element.id = elementData.id;
    element.className = 'cs-element';
    element.style.position = 'absolute';
    element.style.left = `${elementData.x}px`;
    element.style.top = `${elementData.y}px`;
    element.style.width = `${elementData.width}px`;
    element.style.height = `${elementData.height}px`;
    element.style.border = '1px dashed #999'; // Visual cue for edit mode

    if (elementData.type === 'text') {
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.value = elementData.value;
        textInput.style.width = '100%';
        textInput.style.height = '100%';
        textInput.addEventListener('input', (e) => {
            elementData.value = e.target.value;
        });
        element.appendChild(textInput);
    } else if (elementData.type === 'checkbox') {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = elementData.value;
        checkbox.addEventListener('change', (e) => {
            elementData.value = e.target.checked;
        });
        element.appendChild(checkbox);
    }

    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'resize-handle';
    element.appendChild(resizeHandle);

    makeElementDraggableAndResizable(element, elementData);
    return element;
}

/**
 * Makes a character sheet element draggable and resizable.
 * @param {HTMLElement} element - The element to make interactive.
 * @param {object} elementData - The corresponding state object for the element.
 */
function makeElementDraggableAndResizable(element, elementData) {
    const resizer = element.querySelector('.resize-handle');
    let startPos = { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 };
    let actionType = null; // 'drag' or 'resize'

    function onMouseDown(e) {
        e.stopPropagation(); // Prevent sheet container from being dragged

        // In 'play' mode, do not allow dragging or resizing.
        const dom = getDom();
        if (dom.charSheetMode.value === 'play') {
            return;
        }

        if (e.target === resizer) {
            actionType = 'resize';
            e.preventDefault(); // Prevent text selection
            startPos = {
                x: e.clientX,
                y: e.clientY,
                width: element.offsetWidth,
                height: element.offsetHeight,
            };
        } else {
            actionType = 'drag';
            startPos = {
                x: e.clientX,
                y: e.clientY,
                left: element.offsetLeft,
                top: element.offsetTop,
            };
        }

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }

    function onMouseMove(e) {
        if (!actionType) return;

        if (actionType === 'drag') {
            const dx = e.clientX - startPos.x;
            const dy = e.clientY - startPos.y;
            element.style.left = `${startPos.left + dx}px`;
            element.style.top = `${startPos.top + dy}px`;
        } else if (actionType === 'resize') {
            const dx = e.clientX - startPos.x;
            const dy = e.clientY - startPos.y;
            element.style.width = `${startPos.width + dx}px`;
            element.style.height = `${startPos.height + dy}px`;
        }
    }

    function onMouseUp() {
        if (!actionType) return;

        // Update the state object with the new position and size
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
 * Reads a file and returns its content as an ArrayBuffer.
 * @param {File} file - The file to read.
 * @returns {Promise<ArrayBuffer>} A promise that resolves with the ArrayBuffer.
 */
function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
}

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