// js/assets.js

// This module handles the creation, movement, and interaction of assets like images and PDFs.

import { state, getDom } from './state.js';
import { getSnapPosition } from './grid.js';
import { deselectAll } from './tools.js';

/**
 * Creates a new draggable and resizable window for an image asset.
 * @param {File} file - The image file to display.
 * @param {number} x - The initial world x-coordinate.
 * @param {number} y - The initial world y-coordinate.
 */
export async function createImageWindow(file, x, y) {
    const dom = getDom();
    const url = await readFileAsDataURL(file);
    const assetWindow = createAssetWindow(file.name, x, y);
    assetWindow.classList.add('token-asset'); // Add class for tokens
    assetWindow.style.width = `${state.grid.size}px`; // Default width for tokens
    assetWindow.style.height = `${state.grid.size}px`; // Default height for tokens

    const img = document.createElement('img');
    img.src = url;
    img.style.width = '100%'; // Make image fill the asset window
    img.style.height = '100%';
    img.style.objectFit = 'contain'; // Ensure image fits without cropping

    const content = assetWindow.querySelector('.content');
    content.appendChild(img);

    dom.assetLayer.appendChild(assetWindow);
}

/**
 * Creates a new draggable and resizable window for a PDF asset.
 * @param {File} file - The PDF file to display.
 * @param {number} x - The initial world x-coordinate.
 * @param {number} y - The initial world y-coordinate.
 */
export async function createPdfWindow(file, x, y) {
    const dom = getDom();
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
    const assetWindow = createAssetWindow(file.name, x, y);
    assetWindow.style.width = '300px'; // Default width for PDFs
    assetWindow.style.height = '400px'; // Default height for PDFs


    const content = assetWindow.querySelector('.content');
    content.style.overflow = 'auto'; // Let content scroll if needed

    const canvas = document.createElement('canvas');
    content.appendChild(canvas);

    let currentPage = 1;
    let pdfScale = 1.5;

    const renderPage = (pageNumber) => {
        pdf.getPage(pageNumber).then(page => {
            const viewport = page.getViewport({ scale: pdfScale });
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            const renderContext = {
                canvasContext: canvas.getContext('2d'),
                viewport: viewport
            };
            page.render(renderContext);
            pageIndicator.textContent = `Page: ${pageNumber} / ${pdf.numPages}`;
        });
    };

    const controls = createPdfControls(
        () => { if (currentPage > 1) renderPage(--currentPage); },
        () => { if (currentPage < pdf.numPages) renderPage(++currentPage); },
        () => { pdfScale += 0.2; renderPage(currentPage); },
        () => { if (pdfScale > 0.4) { pdfScale -= 0.2; renderPage(currentPage); } }
    );
    const pageIndicator = controls.querySelector('span');

    assetWindow.insertBefore(controls, content);
    dom.assetLayer.appendChild(assetWindow);
    renderPage(currentPage);
}

/**
 * Creates the basic structure for an asset window (header, content, resizer).
 * @param {string} title - The title to display in the header.
 * @param {number} x - The initial world x-coordinate.
 * @param {number} y - The initial world y-coordinate.
 * @returns {HTMLElement} The created asset window element.
 */
function createAssetWindow(title, x, y) {
    const assetId = Date.now();
    const assetWindow = document.createElement('div');
    assetWindow.className = 'asset-window';
    assetWindow.style.left = `${x}px`;
    assetWindow.style.top = `${y}px`;
    assetWindow.style.zIndex = state.maxZIndex++;
    assetWindow.dataset.assetId = assetId;
    assetWindow.dataset.layerId = state.activeLayerId;

    const assetData = {
        id: assetId,
        element: assetWindow,
        title: title,
        x: x,
        y: y
    };
    state.assets.push(assetData);

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = title;

    const content = document.createElement('div');
    content.className = 'content';

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    assetWindow.appendChild(header);
    assetWindow.appendChild(content);
    assetWindow.appendChild(resizer);

    makeDraggableAndResizable(assetWindow);

    return assetWindow;
}

/**
 * Creates the control bar for PDF windows.
 * @param {Function} onPrev - Callback for the 'Prev' button.
 * @param {Function} onNext - Callback for the 'Next' button.
 * @param {Function} onZoomIn - Callback for the 'Zoom In' button.
 * @param {Function} onZoomOut - Callback for the 'Zoom Out' button.
 * @returns {HTMLElement} The PDF controls element.
 */
function createPdfControls(onPrev, onNext, onZoomIn, onZoomOut) {
    const controls = document.createElement('div');
    controls.className = 'pdf-controls';

    const prevButton = document.createElement('button');
    prevButton.textContent = 'Prev';
    prevButton.onclick = onPrev;

    const nextButton = document.createElement('button');
    nextButton.textContent = 'Next';
    nextButton.onclick = onNext;

    const zoomInButton = document.createElement('button');
    zoomInButton.textContent = '+';
    zoomInButton.onclick = onZoomIn;

    const zoomOutButton = document.createElement('button');
    zoomOutButton.textContent = '-';
    zoomOutButton.onclick = onZoomOut;

    const pageIndicator = document.createElement('span');

    controls.appendChild(prevButton);
    controls.appendChild(pageIndicator);
    controls.appendChild(nextButton);
    controls.appendChild(zoomOutButton);
    controls.appendChild(zoomInButton);

    return controls;
}

/**
 * Adds drag and resize functionality to an asset window using a more robust
 * event handling pattern that attaches/detaches listeners on the fly.
 * @param {HTMLElement} element - The asset window element.
 */
export function makeDraggableAndResizable(element, enableSnap = true, assetData = null) {
    const header = element.querySelector('.header');
    const resizer = element.querySelector('.resize-handle');

    let startPos = { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 };
    let actionType = null; // 'drag' or 'resize'
    let isListening = false; // Track if listeners are attached

    function onMouseDown(e) {
        // If the element is pinned (like a character sheet), don't allow dragging/resizing.
        if (element.classList.contains('pinned')) {
            return;
        }
        e.stopPropagation();

        const layerId = element.dataset.layerId;
        const layer = state.layers.find(l => l.id === Number(layerId));

        if (layer && layer.locked) {
            console.log("Cannot drag or resize asset on a locked layer.");
            return; // Prevent drag/resize if layer is locked
        }

        // Clean up any existing listeners before adding new ones
        if (isListening) {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            isListening = false;
            actionType = null;
        }

        // Convert mouse client coordinates to tabletop coordinates
        const clientX = e.clientX;
        const clientY = e.clientY;

        // Get current position and size in tabletop coordinates
        const currentLeft = parseFloat(element.style.left);
        const currentTop = parseFloat(element.style.top);
        const currentWidth = element.offsetWidth / state.scale;
        const currentHeight = element.offsetHeight / state.scale;

        if (e.target === header) {
            actionType = 'drag';
            deselectAll();
            state.selectedAsset = element;
            element.classList.add('selected');
            element.style.zIndex = state.maxZIndex++;
            startPos = {
                x: clientX,
                y: clientY,
                left: currentLeft,
                top: currentTop,
            };
        } else if (e.target === resizer) {
            e.preventDefault();
            actionType = 'resize';
            startPos = {
                x: clientX,
                y: clientY,
                width: currentWidth,
                height: currentHeight,
            };
        }

        if (actionType) {
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            isListening = true;
        }
    }

    function onMouseMove(e) {
        if (!actionType) return;

        // Calculate change in screen coordinates
        const dxScreen = e.clientX - startPos.x;
        const dyScreen = e.clientY - startPos.y;

        // Convert change to tabletop coordinates
        const dxTabletop = dxScreen / state.scale;
        const dyTabletop = dyScreen / state.scale;

        if (actionType === 'drag') {
            let newLeft = startPos.left + dxTabletop;
            let newTop = startPos.top + dyTabletop;

            element.style.left = `${newLeft}px`;
            element.style.top = `${newTop}px`;

            if (assetData) {
                assetData.x = newLeft;
                assetData.y = newTop;
            }
        } else if (actionType === 'resize') {
            let newWidth = startPos.width + dxTabletop;
            let newHeight = startPos.height + dyTabletop;

            element.style.width = `${newWidth}px`;
            element.style.height = `${newHeight}px`;

            if (assetData) {
                assetData.width = newWidth;
                assetData.height = newHeight;
            }
        }
    }

    function onMouseUp() {
        if (actionType === 'drag' && state.grid.snap && enableSnap) {
            const currentX = parseFloat(element.style.left);
            const currentY = parseFloat(element.style.top);
            const isToken = element.classList.contains('token-asset');
            const { x: snappedX, y: snappedY } = getSnapPosition(currentX, currentY, isToken);
            element.style.left = `${snappedX}px`;
            element.style.top = `${snappedY}px`;

            if (assetData) {
                assetData.x = snappedX;
                assetData.y = snappedY;
            }
        }

        // Update assetData dimensions after resize
        if (actionType === 'resize' && assetData) {
            assetData.width = parseFloat(element.style.width);
            assetData.height = parseFloat(element.style.height);
        }

        // Always clean up listeners
        actionType = null;
        isListening = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }

    header.addEventListener('mousedown', onMouseDown);
    resizer.addEventListener('mousedown', onMouseDown);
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
 * Handles file uploads from the hidden file input.
 * @param {Event} e - The change event from the file input.
 */
async function handleFileUpload(e) {
    const files = e.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const worldX = 100 + (i * 50);
        const worldY = 100 + (i * 50);

        if (file.type.startsWith('image/')) {
            await createImageWindow(file, worldX, worldY);
        } else if (file.type === 'application/pdf') {
            await createPdfWindow(file, worldX, worldY);
        }
    }
    e.target.value = ''; // Clear the input
}

/**
 * Handles files dropped onto the tabletop.
 * @param {DragEvent} e - The drop event.
 */
async function handleFileDrop(e) {
    const dom = getDom();
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (!files) return;

    const tabletopRect = dom.tableContainer.getBoundingClientRect();

    for (const file of files) {
        const worldX = (e.clientX - tabletopRect.left - state.view.x) / state.scale;
        const worldY = (e.clientY - tabletopRect.top - state.view.y) / state.scale;

        if (file.type.startsWith('image/')) {
            await createImageWindow(file, worldX, worldY);
        } else if (file.type === 'application/pdf') {
            await createPdfWindow(file, worldX, worldY);
        }
    }
}

/**
 * Initializes all asset-related event listeners.
 */
export function initAssetListeners() {
    const dom = getDom();
    dom.fileInput.addEventListener('change', handleFileUpload);
    dom.tableContainer.addEventListener('dragover', e => e.preventDefault());
    dom.tableContainer.addEventListener('drop', handleFileDrop);
}