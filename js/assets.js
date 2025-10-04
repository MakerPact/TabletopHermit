// js/assets.js

// This module handles the creation, movement, and interaction of assets like images and PDFs.

import { state, getDom } from './state.js';
import { getSnapPosition } from './grid.js';
import { deselectAll } from './tools.js';

/**
 * Recreates an asset window from saved state data.
 * This is called when loading a session.
 * @param {object} assetData - The serialized asset data.
 */
export async function recreateAssetWindow(assetData) {
    const dom = getDom();
    let assetWindow;

    switch (assetData.type) {
        case 'image':
            assetWindow = createAssetDom(assetData);
            assetWindow.classList.add('token-asset');
            const img = document.createElement('img');
            img.src = assetData.src;
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'contain';
            assetWindow.querySelector('.content').appendChild(img);
            break;

        case 'pdf':
            assetWindow = createAssetDom(assetData);
            const content = assetWindow.querySelector('.content');
            content.style.overflow = 'auto';

            const canvas = document.createElement('canvas');
            content.appendChild(canvas);

            let currentPage = assetData.currentPage || 1;
            let pdfScale = assetData.pdfScale || 1.5;

            const pdf = await pdfjsLib.getDocument(assetData.fileContent).promise;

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
                    // Update state on re-render
                    assetData.currentPage = pageNumber;
                    assetData.pdfScale = pdfScale;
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
            renderPage(currentPage);
            break;

        default:
            console.error(`Unknown asset type: ${assetData.type}`);
            return;
    }

    dom.assetLayer.appendChild(assetWindow);
}


/**
 * Creates a new draggable and resizable window for an image asset.
 * @param {File} file - The image file to display.
 * @param {number} x - The initial world x-coordinate.
 * @param {number} y - The initial world y-coordinate.
 */
export async function createImageWindow(file, x, y) {
    const dom = getDom();
    const url = await readFileAsDataURL(file);
    const assetId = Date.now();
    const width = state.grid.size;
    const height = state.grid.size;

    const assetData = {
        id: assetId,
        type: 'image',
        title: file.name,
        src: url,
        x, y, width, height,
        layerId: state.activeLayerId,
    };
    state.assets.push(assetData);

    const assetWindow = createAssetDom(assetData);
    assetWindow.classList.add('token-asset');

    const img = document.createElement('img');
    img.src = url;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';

    assetWindow.querySelector('.content').appendChild(img);
    dom.assetLayer.appendChild(assetWindow);
}

/**
 * Creates a new draggable and resizable window for a PDF asset.
 * @param {File} file - The PDF file to display.
 * @param {number} x - The initial world x-coordinate.
 * @param {number} y - The initial world y-coordinate.
 */
export async function createPdfWindow(file, x, y) {
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const assetId = Date.now();
    const width = 300;
    const height = 400;

    const assetData = {
        id: assetId,
        type: 'pdf',
        title: file.name,
        fileContent: arrayBuffer,
        x, y, width, height,
        currentPage: 1,
        pdfScale: 1.5,
        layerId: state.activeLayerId,
    };
    state.assets.push(assetData);

    await recreateAssetWindow(assetData); // Use recreate to build the DOM
}

/**
 * Creates the basic DOM structure for an asset window from asset data.
 * @param {object} assetData - The asset's data object.
 * @returns {HTMLElement} The created asset window element.
 */
function createAssetDom(assetData) {
    const assetWindow = document.createElement('div');
    assetWindow.className = 'asset-window';
    assetWindow.style.left = `${assetData.x}px`;
    assetWindow.style.top = `${assetData.y}px`;
    assetWindow.style.width = `${assetData.width}px`;
    assetWindow.style.height = `${assetData.height}px`;
    assetWindow.style.zIndex = state.maxZIndex++;
    assetWindow.dataset.assetId = assetData.id;
    assetWindow.dataset.layerId = assetData.layerId;

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = assetData.title;

    const content = document.createElement('div');
    content.className = 'content';

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    assetWindow.appendChild(header);
    assetWindow.appendChild(content);
    assetWindow.appendChild(resizer);

    makeAssetDraggableAndResizable(assetWindow);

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
 * Adds drag and resize functionality to an asset window and updates its state.
 * @param {HTMLElement} element - The asset window element.
 */
function makeAssetDraggableAndResizable(element) {
    const header = element.querySelector('.header');
    const resizer = element.querySelector('.resize-handle');
    const assetId = Number(element.dataset.assetId);

    let startPos = { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 };
    let actionType = null;

    function onMouseDown(e) {
        if (element.classList.contains('pinned')) return;
        e.stopPropagation();

        const layerId = element.dataset.layerId;
        const layer = state.layers.find(l => l.id === Number(layerId));
        if (layer && layer.locked) {
            console.log("Cannot drag or resize asset on a locked layer.");
            return;
        }

        if (e.target === header) {
            actionType = 'drag';
            deselectAll();
            state.selectedAsset = element;
            element.classList.add('selected');
            element.style.zIndex = state.maxZIndex++;
            startPos = { x: e.clientX, y: e.clientY, left: element.offsetLeft, top: element.offsetTop };
        } else if (e.target === resizer) {
            e.preventDefault();
            actionType = 'resize';
            startPos = { x: e.clientX, y: e.clientY, width: element.offsetWidth, height: element.offsetHeight };
        }

        if (actionType) {
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        }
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
        const assetData = state.assets.find(a => a.id === assetId);
        if (!assetData) {
            console.error("Could not find asset data for id:", assetId);
            actionType = null;
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            return;
        }

        if (actionType === 'drag') {
            const currentX = parseFloat(element.style.left);
            const currentY = parseFloat(element.style.top);
            const isToken = element.classList.contains('token-asset');
            const { x: snappedX, y: snappedY } = getSnapPosition(currentX, currentY, isToken);
            element.style.left = `${snappedX}px`;
            element.style.top = `${snappedY}px`;
            assetData.x = snappedX;
            assetData.y = snappedY;
        } else if (actionType === 'resize') {
            assetData.width = parseFloat(element.style.width);
            assetData.height = parseFloat(element.style.height);
        }

        actionType = null;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }

    header.addEventListener('mousedown', onMouseDown);
    resizer.addEventListener('mousedown', onMouseDown);
}

/**
 * Adds generic drag and resize functionality to an element (e.g., character sheet).
 * This version does not interact with asset-specific state.
 * @param {HTMLElement} element - The element to make draggable.
 * @param {boolean} enableSnap - Whether to snap to grid on drag end.
 */
export function makeDraggableAndResizable(element, enableSnap = true) {
    const header = element.querySelector('.header');
    const resizer = element.querySelector('.resize-handle');

    let startPos = { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 };
    let actionType = null;

    function onMouseDown(e) {
        if (element.classList.contains('pinned')) return;
        e.stopPropagation();

        if (e.target === header) {
            actionType = 'drag';
            element.style.zIndex = state.maxZIndex++;
            startPos = { x: e.clientX, y: e.clientY, left: element.offsetLeft, top: element.offsetTop };
        } else if (e.target === resizer) {
            e.preventDefault();
            actionType = 'resize';
            startPos = { x: e.clientX, y: e.clientY, width: element.offsetWidth, height: element.offsetHeight };
        }

        if (actionType) {
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        }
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
        if (actionType === 'drag' && state.grid.snap && enableSnap) {
            const currentX = parseFloat(element.style.left);
            const currentY = parseFloat(element.style.top);
            const { x: snappedX, y: snappedY } = getSnapPosition(currentX, currentY);
            element.style.left = `${snappedX}px`;
            element.style.top = `${snappedY}px`;
        }
        actionType = null;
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