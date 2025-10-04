// js/assets.js

// This module handles the creation, movement, and interaction of assets like images and PDFs.

import { state, getDom } from './state.js';
import { getSnapPosition } from './grid.js';
import { deselectAll } from './tools.js';

/**
 * Recreates all asset windows from the `state.assets` array.
 * This is used when loading a session.
 */
export function recreateAllAssetWindows() {
    const dom = getDom();
    // Clear existing assets from the DOM
    dom.assetLayer.innerHTML = '';
    // Recreate each asset
    state.assets.forEach(assetData => {
        recreateAssetWindow(assetData);
    });
}

/**
 * Creates a DOM element for a single asset based on its data object.
 * @param {object} assetData - The asset's data from `state.assets`.
 */
export function recreateAssetWindow(assetData) {
    const dom = getDom();
    const { id, type, src, title, x, y, width, height, layerId, isToken, currentPage, pdfScale } = assetData;

    const assetWindow = document.createElement('div');
    assetWindow.className = 'asset-window';
    if (isToken) {
        assetWindow.classList.add('token-asset');
    }
    assetWindow.style.left = `${x}px`;
    assetWindow.style.top = `${y}px`;
    assetWindow.style.width = `${width}px`;
    assetWindow.style.height = `${height}px`;
    assetWindow.style.zIndex = state.maxZIndex++;
    assetWindow.dataset.assetId = id;
    assetWindow.dataset.layerId = layerId;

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

    if (type === 'image') {
        const img = document.createElement('img');
        img.src = src;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'contain';
        content.appendChild(img);
    } else if (type === 'pdf') {
        content.style.overflow = 'auto';
        const canvas = document.createElement('canvas');
        content.appendChild(canvas);

        // Decode the base64 data URL to an ArrayBuffer
        const byteString = atob(src.split(',')[1]);
        const mimeString = src.split(',')[0].split(':')[1].split(';')[0];
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
            ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: mimeString });
        const objectUrl = URL.createObjectURL(blob);


        pdfjsLib.getDocument(objectUrl).promise.then(pdf => {
            let currentPdfPage = currentPage || 1;
            let currentPdfScale = pdfScale || 1.5;

            const renderPage = (pageNumber) => {
                assetData.currentPage = pageNumber; // Persist page number
                pdf.getPage(pageNumber).then(page => {
                    const viewport = page.getViewport({ scale: currentPdfScale });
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
                () => { if (currentPdfPage > 1) renderPage(--currentPdfPage); },
                () => { if (currentPdfPage < pdf.numPages) renderPage(++currentPdfPage); },
                () => { currentPdfScale += 0.2; assetData.pdfScale = currentPdfScale; renderPage(currentPdfPage); },
                () => { if (currentPdfScale > 0.4) { currentPdfScale -= 0.2; assetData.pdfScale = currentPdfScale; renderPage(currentPdfPage); } }
            );
            const pageIndicator = controls.querySelector('span');

            assetWindow.insertBefore(controls, content);
            renderPage(currentPdfPage);
        });
    }

    dom.assetLayer.appendChild(assetWindow);
    makeDraggableAndResizable(assetWindow, assetData);
}


/**
 * Creates a data object for an image asset and adds it to the state.
 * @param {File} file - The image file.
 * @param {number} x - The initial world x-coordinate.
 * @param {number} y - The initial world y-coordinate.
 */
export async function createImageAsset(file, x, y) {
    const src = await readFileAsDataURL(file);
    const assetData = {
        id: Date.now(),
        type: 'image',
        src: src,
        title: file.name,
        x: x,
        y: y,
        width: state.grid.size,
        height: state.grid.size,
        layerId: state.activeLayerId,
        isToken: true,
    };
    state.assets.push(assetData);
    recreateAssetWindow(assetData);
}

/**
 * Creates a data object for a PDF asset and adds it to the state.
 * @param {File} file - The PDF file.
 * @param {number} x - The initial world x-coordinate.
 * @param {number} y - The initial world y-coordinate.
 */
export async function createPdfAsset(file, x, y) {
    const src = await readFileAsDataURL(file); // Store as data URL
    const assetData = {
        id: Date.now(),
        type: 'pdf',
        src: src,
        title: file.name,
        x: x,
        y: y,
        width: 300,
        height: 400,
        layerId: state.activeLayerId,
        isToken: false,
        currentPage: 1,
        pdfScale: 1.5
    };
    state.assets.push(assetData);
    recreateAssetWindow(assetData);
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
 * Adds drag and resize functionality to an asset window.
 * It directly modifies the asset's data object in the state.
 * @param {HTMLElement} element - The asset window element.
 * @param {object} assetData - The corresponding data object from `state.assets`.
 */
export function makeDraggableAndResizable(element, assetData) {
    const header = element.querySelector('.header');
    const resizer = element.querySelector('.resize-handle');
    const isToken = element.classList.contains('token-asset');

    let startPos = { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 };
    let actionType = null; // 'drag' or 'resize'

    function onMouseDown(e) {
        if (element.classList.contains('pinned')) return;
        e.stopPropagation();

        const layer = state.layers.find(l => l.id === assetData.layerId);
        if (layer && layer.locked) {
            console.log("Cannot drag or resize asset on a locked layer.");
            return;
        }

        const clientX = e.clientX;
        const clientY = e.clientY;
        const currentLeft = parseFloat(element.style.left);
        const currentTop = parseFloat(element.style.top);
        const currentWidth = parseFloat(element.style.width);
        const currentHeight = parseFloat(element.style.height);

        if (e.target === header) {
            actionType = 'drag';
            deselectAll();
            state.selectedAsset = element;
            element.classList.add('selected');
            element.style.zIndex = state.maxZIndex++;
            startPos = { x: clientX, y: clientY, left: currentLeft, top: currentTop };
        } else if (e.target === resizer) {
            e.preventDefault();
            actionType = 'resize';
            startPos = { x: clientX, y: clientY, width: currentWidth, height: currentHeight };
        }

        if (actionType) {
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        }
    }

    function onMouseMove(e) {
        if (!actionType) return;

        const dxScreen = e.clientX - startPos.x;
        const dyScreen = e.clientY - startPos.y;
        const dxTabletop = dxScreen / state.scale;
        const dyTabletop = dyScreen / state.scale;

        if (actionType === 'drag') {
            const newLeft = startPos.left + dxTabletop;
            const newTop = startPos.top + dyTabletop;
            element.style.left = `${newLeft}px`;
            element.style.top = `${newTop}px`;
        } else if (actionType === 'resize') {
            const newWidth = Math.max(50, startPos.width + dxTabletop); // Min width 50px
            const newHeight = Math.max(50, startPos.height + dyTabletop); // Min height 50px
            element.style.width = `${newWidth}px`;
            element.style.height = `${newHeight}px`;
        }
    }

    function onMouseUp() {
        if (!actionType) return;

        if (actionType === 'drag') {
            const currentX = parseFloat(element.style.left);
            const currentY = parseFloat(element.style.top);
            if (state.grid.snap) {
                const { x: snappedX, y: snappedY } = getSnapPosition(currentX, currentY, isToken);
                element.style.left = `${snappedX}px`;
                element.style.top = `${snappedY}px`;
                assetData.x = snappedX;
                assetData.y = snappedY;
            } else {
                assetData.x = currentX;
                assetData.y = currentY;
            }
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
            await createImageAsset(file, worldX, worldY);
        } else if (file.type === 'application/pdf') {
            await createPdfAsset(file, worldX, worldY);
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
            await createImageAsset(file, worldX, worldY);
        } else if (file.type === 'application/pdf') {
            await createPdfAsset(file, worldX, worldY);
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