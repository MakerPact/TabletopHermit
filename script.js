const tableContainer = document.getElementById('table-container');
const tabletop = document.getElementById('tabletop');
const assetLayer = document.getElementById('asset-layer');
const toolbar = document.getElementById('toolbar');
const gridCanvas = document.getElementById('grid-canvas');
const gridCtx = gridCanvas.getContext('2d');
const drawingCanvas = document.getElementById('drawing-canvas');
const ctx = drawingCanvas.getContext('2d');

// --- State Variables ---
let currentTool = 'select';
let scale = 1;
let view = { x: 0, y: 0 };
let panning = false;
let start = { x: 0, y: 0 };

let drawingActions = [];
let isDrawing = false;
let startX, startY, lastX, lastY;
let previewAction = null;

let selectedAction = null;
let selectedAsset = null;
let isDraggingSelection = false;
let selectionOffsetX, selectionOffsetY;
let dragLastX = 0, dragLastY = 0;
let maxZIndex = 10;
let isResizingText = false;
let textResizeHandle = null;
let resizeStart = {};

// Grid State
let gridSettings = {
    type: 'square',
    visible: true,
    color: '#000000',
    size: 50,
    opacity: 0.5,
    snap: false
};


// --- Core Rendering and Transformation ---

function setTransform() {
    const transform = `translate(${view.x}px, ${view.y}px) scale(${scale})`;
    tabletop.style.transform = transform;
    assetLayer.style.transform = transform;

    // Apply the transformation to both drawing and grid contexts
    ctx.setTransform(scale, 0, 0, scale, view.x, view.y);
    gridCtx.setTransform(scale, 0, 0, scale, view.x, view.y);

    redrawCanvas();
    drawGrid();
}

function resizeCanvas() {
    drawingCanvas.width = window.innerWidth;
    drawingCanvas.height = window.innerHeight;
    gridCanvas.width = window.innerWidth;
    gridCanvas.height = window.innerHeight;
    setTransform();
}

function drawGrid() {
    if (!gridSettings.visible) {
        gridCtx.clearRect(0, 0, gridCanvas.width, gridCanvas.height);
        return;
    }

    // Use a saved transform to clear the canvas without affecting the main transform
    gridCtx.save();
    gridCtx.setTransform(1, 0, 0, 1, 0, 0);
    gridCtx.clearRect(0, 0, gridCanvas.width, gridCanvas.height);
    gridCtx.restore();

    gridCtx.strokeStyle = gridSettings.color;
    gridCtx.globalAlpha = gridSettings.opacity;

    if (gridSettings.type === 'square') {
        drawSquareGrid();
    } else if (gridSettings.type === 'hex') {
        drawHexGrid();
    }
    gridCtx.globalAlpha = 1.0; // Reset alpha
}

function drawSquareGrid() {
    const size = gridSettings.size;
    const startX = Math.floor(-view.x / scale / size) * size;
    const startY = Math.floor(-view.y / scale / size) * size;
    const endX = startX + (gridCanvas.width / scale) + size;
    const endY = startY + (gridCanvas.height / scale) + size;

    gridCtx.beginPath();
    for (let x = startX; x < endX; x += size) {
        gridCtx.moveTo(x, startY);
        gridCtx.lineTo(x, endY);
    }
    for (let y = startY; y < endY; y += size) {
        gridCtx.moveTo(startX, y);
        gridCtx.lineTo(endX, y);
    }
    gridCtx.lineWidth = 1 / scale;
    gridCtx.stroke();
}

function drawHexGrid() {
    const size = gridSettings.size;
    const hexHeight = Math.sqrt(3) * size;
    const hexWidth = 2 * size;
    const vertDist = hexHeight;
    const horizDist = hexWidth * 3 / 4;

    const startCol = Math.floor(-view.x / scale / horizDist);
    const startRow = Math.floor(-view.y / scale / vertDist);
    const endCol = startCol + (gridCanvas.width / scale / horizDist) + 2;
    const endRow = startRow + (gridCanvas.height / scale / vertDist) + 2;

    gridCtx.beginPath();
    for (let row = startRow; row < endRow; row++) {
        for (let col = startCol; col < endCol; col++) {
            const x = col * horizDist;
            const y = row * vertDist + (col % 2 === 1 ? vertDist / 2 : 0);

            drawHexagon(x, y, size);
        }
    }
    gridCtx.lineWidth = 1 / scale;
    gridCtx.stroke();
}

function drawHexagon(x, y, size) {
    gridCtx.moveTo(x + size * Math.cos(0), y + size * Math.sin(0));
    for (let i = 1; i <= 6; i++) {
        const angle = (Math.PI / 3) * i;
        gridCtx.lineTo(x + size * Math.cos(angle), y + size * Math.sin(angle));
    }
}

function redrawCanvas() {
    // Clear the entire canvas
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    ctx.restore();

    const drawAction = (action) => {
        if (!action) return;

        ctx.strokeStyle = action.color;
        ctx.lineWidth = action.lineWidth;
        ctx.fillStyle = action.color;
        ctx.beginPath();

        if (action.type === 'pen') {
            action.points.forEach((p, i) => {
                if (i === 0) ctx.moveTo(p.x, p.y);
                else ctx.lineTo(p.x, p.y);
            });
            ctx.stroke();
        } else if (action.type === 'rect') {
            ctx.rect(action.x, action.y, action.width, action.height);
            ctx.stroke();
        } else if (action.type === 'circle') {
            ctx.arc(action.x, action.y, action.radius, 0, Math.PI * 2);
            ctx.stroke();
        } else if (action.type === 'text') {
            ctx.font = `${action.fontSize}px ${action.fontFamily}`;
            ctx.fillText(action.text, action.x, action.y);
        }
    };

    // Apply shadow for all drawing actions
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    drawingActions.forEach(drawAction);

    if (previewAction) {
        drawAction(previewAction);
    }

    ctx.restore(); // Restore context to remove shadow for selection highlight

    textResizeHandle = null; // Reset resize handle

    if (selectedAction) {
        ctx.strokeStyle = 'rgba(0, 100, 255, 0.7)';
        ctx.lineWidth = 2 / scale; // Keep highlight width consistent on screen
        ctx.beginPath();

        if (selectedAction.type === 'rect') {
            ctx.strokeRect(selectedAction.x - 5, selectedAction.y - 5, selectedAction.width + 10, selectedAction.height + 10);
        } else if (selectedAction.type === 'circle') {
            ctx.arc(selectedAction.x, selectedAction.y, selectedAction.radius + 5, 0, Math.PI * 2);
            ctx.stroke();
        } else if (selectedAction.type === 'text') {
            ctx.font = `${selectedAction.fontSize}px ${selectedAction.fontFamily}`;
            const metrics = ctx.measureText(selectedAction.text);
            const padding = 5; // world-space padding
            const handleSize = 8; // screen-space handle size
            const handleSizeInWorld = handleSize / scale;

            const boxX = selectedAction.x - padding;
            const boxY = selectedAction.y - metrics.actualBoundingBoxAscent - padding;
            const boxWidth = metrics.width + (padding * 2);
            const boxHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent + (padding * 2);

            ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

            // Draw resize handle at the bottom-right
            const handleX = boxX + boxWidth;
            const handleY = boxY + boxHeight;
            ctx.fillStyle = 'rgba(0, 100, 255, 0.7)';
            ctx.fillRect(handleX - handleSizeInWorld, handleY - handleSizeInWorld, handleSizeInWorld, handleSizeInWorld);

            textResizeHandle = { x: handleX, y: handleY, size: handleSizeInWorld };

        } else if (selectedAction.type === 'pen') {
            if (selectedAction.points.length < 2) return; // Not enough points for a box

            // Find the bounding box of the pen stroke
            let minX = selectedAction.points[0].x;
            let minY = selectedAction.points[0].y;
            let maxX = selectedAction.points[0].x;
            let maxY = selectedAction.points[0].y;

            for (const point of selectedAction.points) {
                minX = Math.min(minX, point.x);
                minY = Math.min(minY, point.y);
                maxX = Math.max(maxX, point.x);
                maxY = Math.max(maxY, point.y);
            }

            const padding = 5; // 5px padding around the drawing
            const lineWidth = selectedAction.lineWidth || 2;
            ctx.strokeRect(
                minX - padding - lineWidth / 2,
                minY - padding - lineWidth / 2,
                (maxX - minX) + (padding * 2) + lineWidth,
                (maxY - minY) + (padding * 2) + lineWidth
            );
        }
    }
}

function getActionAtPosition(worldX, worldY) {
    const hitCtx = document.createElement('canvas').getContext('2d');
    // Iterate backwards to select the top-most item
    for (let i = drawingActions.length - 1; i >= 0; i--) {
        const action = drawingActions[i];
        hitCtx.beginPath();

        if (action.type === 'pen') {
            action.points.forEach((p, j) => {
                if (j === 0) hitCtx.moveTo(p.x, p.y);
                else hitCtx.lineTo(p.x, p.y);
            });
            // Give a generous 10px buffer for clicking on lines
            hitCtx.lineWidth = Math.max(action.lineWidth, 5) + (10 / scale);
            if (hitCtx.isPointInStroke(worldX, worldY)) return action;
        } else if (action.type === 'rect') {
            hitCtx.rect(action.x, action.y, action.width, action.height);
            if (hitCtx.isPointInPath(worldX, worldY)) return action;
        } else if (action.type === 'circle') {
            hitCtx.arc(action.x, action.y, action.radius, 0, Math.PI * 2);
            if (hitCtx.isPointInPath(worldX, worldY)) return action;
        } else if (action.type === 'text') {
            hitCtx.font = `${action.fontSize}px ${action.fontFamily}`;
            const metrics = hitCtx.measureText(action.text);
            // Create a bounding box for the text for hit detection
            hitCtx.rect(action.x, action.y - metrics.actualBoundingBoxAscent, metrics.width, metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent);
            if (hitCtx.isPointInPath(worldX, worldY)) return action;
        }
    }
    return null;
}

function isPointOnResizeHandle(x, y, textAction) {
    if (!textAction || textAction.type !== 'text') {
        return false;
    }
    // Re-calculate the bounding box and handle position
    const tempCtx = document.createElement('canvas').getContext('2d');
    tempCtx.font = `${textAction.fontSize}px ${textAction.fontFamily}`;
    const metrics = tempCtx.measureText(textAction.text);
    const padding = 5;
    const handleSize = 8 / scale;

    const boxX = textAction.x - padding;
    const boxY = textAction.y - metrics.actualBoundingBoxAscent - padding;
    const boxWidth = metrics.width + (padding * 2);
    const boxHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent + (padding * 2);

    const handleX = boxX + boxWidth;
    const handleY = boxY + boxHeight;

    // Check if the point (x, y) is within the handle's bounds
    return (
        x >= handleX - handleSize &&
        x <= handleX &&
        y >= handleY - handleSize &&
        y <= handleY
    );
}

// --- Event Listeners ---

drawingCanvas.addEventListener('mousedown', (e) => {
    const [x, y] = [e.offsetX, e.offsetY];
    let worldX = (x - view.x) / scale;
    let worldY = (y - view.y) / scale;

    if (currentTool === 'select') {
        // First, deselect any previously selected asset window
        if (selectedAsset) {
            selectedAsset.classList.remove('selected');
            selectedAsset = null;
        }

        // Check if clicking on resize handle of an already selected text
        if (selectedAction && selectedAction.type === 'text' && isPointOnResizeHandle(worldX, worldY, selectedAction)) {
            isResizingText = true;
            isDraggingSelection = false; // Prevent dragging while resizing

            // Store initial state for resizing
            const tempCtx = document.createElement('canvas').getContext('2d');
            tempCtx.font = `${selectedAction.fontSize}px ${selectedAction.fontFamily}`;
            resizeStart = {
                x: worldX,
                fontSize: selectedAction.fontSize,
                width: tempCtx.measureText(selectedAction.text).width
            };

            redrawCanvas();
            return;
        }

        const actionUnderMouse = getActionAtPosition(worldX, worldY);
        selectedAction = actionUnderMouse; // This will be the new selection, or null if nothing is under the mouse

        if (selectedAction) {
            isDraggingSelection = true;
            // For pen strokes, we'll use a different dragging mechanism
            if (selectedAction.type === 'pen') {
                dragLastX = worldX;
                dragLastY = worldY;
            } else {
                selectionOffsetX = worldX - selectedAction.x;
                selectionOffsetY = worldY - selectedAction.y;
            }
        }
    } else { // Drawing tools
        // When starting a new drawing, deselect anything that was previously selected.
        deselectAll();

        if (gridSettings.snap) {
            const snapped = getSnapPosition(worldX, worldY);
            worldX = snapped.x;
            worldY = snapped.y;
        }

        if (currentTool === 'text') {
            createText(worldX, worldY);
        } else { // Pen, Rect, Circle
            isDrawing = true;
            startX = worldX;
            startY = worldY;
            if (currentTool === 'pen') {
                drawingActions.push({ type: 'pen', points: [{x: worldX, y: worldY}], color: '#000', lineWidth: 2 });
            }
        }
    }
    redrawCanvas();
});

drawingCanvas.addEventListener('mousemove', (e) => {
    if (!isDrawing && !isDraggingSelection && !isResizingText) return;

    const [x, y] = [e.offsetX, e.offsetY];
    let worldX = (x - view.x) / scale;
    let worldY = (y - view.y) / scale;

    if (isDraggingSelection && selectedAction) {
        if (selectedAction.type === 'pen') {
            const dx = worldX - dragLastX;
            const dy = worldY - dragLastY;

            for (const point of selectedAction.points) {
                point.x += dx;
                point.y += dy;
            }

            // Update the last drag position
            dragLastX = worldX;
            dragLastY = worldY;
        } else { // Handle other shapes (rect, circle, text)
            let newX = worldX - selectionOffsetX;
            let newY = worldY - selectionOffsetY;

            if (gridSettings.snap) {
                const snapped = getSnapPosition(newX, newY);
                newX = snapped.x;
                newY = snapped.y;
            }
            selectedAction.x = newX;
            selectedAction.y = newY;
        }
    } else if (isResizingText && selectedAction) {
        const dx = worldX - resizeStart.x;
        const newWidth = resizeStart.width + dx;

        if (resizeStart.width > 0) {
            const scaleFactor = newWidth / resizeStart.width;
            const newSize = resizeStart.fontSize * scaleFactor;
            selectedAction.fontSize = Math.max(8, newSize); // Enforce minimum size of 8px
        }
    } else if (isDrawing) {
        if (gridSettings.snap) {
            const snapped = getSnapPosition(worldX, worldY);
            worldX = snapped.x;
            worldY = snapped.y;
        }

        if (currentTool === 'pen') {
            const lastPoint = drawingActions[drawingActions.length - 1].points.slice(-1)[0];
            if (lastPoint.x !== worldX || lastPoint.y !== worldY) {
                drawingActions[drawingActions.length - 1].points.push({x: worldX, y: worldY});
            }
        } else if (currentTool === 'rect') {
            previewAction = { type: 'rect', x: startX, y: startY, width: worldX - startX, height: worldY - startY, color: '#000', lineWidth: 2 };
        } else if (currentTool === 'circle') {
            const radius = Math.sqrt(Math.pow(worldX - startX, 2) + Math.pow(worldY - startY, 2));
            previewAction = { type: 'circle', x: startX, y: startY, radius, color: '#000', lineWidth: 2 };
        }
    }
    redrawCanvas();
});

drawingCanvas.addEventListener('mouseup', () => {
    if (isDrawing) {
        if (previewAction) {
            drawingActions.push(previewAction);
            previewAction = null;
        }
        isDrawing = false;
    }
    if (isResizingText) {
        isResizingText = false;
    }
    isDraggingSelection = false;
});

drawingCanvas.addEventListener('mouseleave', () => {
    if (isDrawing) {
        previewAction = null;
        isDrawing = false;
        redrawCanvas();
    }
    isDraggingSelection = false;
});


// --- Snap to Grid ---

function getSnapPosition(x, y) {
    if (!gridSettings.snap) {
        return { x, y };
    }
    if (gridSettings.type === 'square') {
        return getSquareSnapPosition(x, y);
    } else if (gridSettings.type === 'hex') {
        return getHexSnapPosition(x, y);
    }
    return { x, y };
}

function getSquareSnapPosition(x, y) {
    const size = gridSettings.size;
    const snappedX = Math.round(x / size) * size;
    const snappedY = Math.round(y / size) * size;
    return { x: snappedX, y: snappedY };
}

function getHexSnapPosition(x, y) {
    const size = gridSettings.size;

    // Convert pixel to fractional axial coordinates (pointy top)
    const q = (Math.sqrt(3) / 3 * x - 1 / 3 * y) / size;
    const r = (2 / 3 * y) / size;

    // Convert fractional axial to fractional cube
    const s = -q - r;

    // Round fractional cube coordinates
    let rq = Math.round(q);
    let rr = Math.round(r);
    let rs = Math.round(s);

    const q_diff = Math.abs(rq - q);
    const r_diff = Math.abs(rr - r);
    const s_diff = Math.abs(rs - s);

    if (q_diff > r_diff && q_diff > s_diff) {
        rq = -rr - rs;
    } else if (r_diff > s_diff) {
        rr = -rq - rs;
    } else {
        rs = -rq - rr;
    }

    // Convert rounded cube back to pixel coordinates
    const snappedX = size * (Math.sqrt(3) * rq + Math.sqrt(3) / 2 * rr);
    const snappedY = size * (3 / 2 * rr);

    return { x: snappedX, y: snappedY };
}


// --- Tool-Specific Functions ---

function createText(x, y) {
    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.style.position = 'absolute';
    textInput.style.left = `${x * scale + view.x}px`;
    textInput.style.top = `${y * scale + view.y}px`;
    textInput.style.zIndex = '1001';
    document.body.appendChild(textInput);

    setTimeout(() => textInput.focus(), 0);

    const finalizeText = () => {
        if (textInput.value.trim() !== '') {
            drawingActions.push({
                type: 'text',
                x, y,
                text: textInput.value,
                color: '#000',
                fontSize: 16,
                fontFamily: 'sans-serif'
            });
            redrawCanvas();
        }
        document.body.removeChild(textInput);
        textInput.removeEventListener('keydown', onKeyDown);
    };

    const onKeyDown = (e) => {
        if (e.key === 'Enter') {
            finalizeText();
        }
    };

    textInput.addEventListener('blur', finalizeText, { once: true });
    textInput.addEventListener('keydown', onKeyDown);
}

// --- Pan and Zoom Handlers ---

tableContainer.addEventListener('mousedown', function (e) {
  if (currentTool !== 'select' && e.target.closest('.asset-window') === null) {
    e.preventDefault();
    panning = true;
    start = { x: e.clientX - view.x, y: e.clientY - view.y };
    tableContainer.style.cursor = 'grabbing';
  }
});

tableContainer.addEventListener('mouseup', function () {
  panning = false;
  tableContainer.style.cursor = 'grab';
});

tableContainer.addEventListener('mousemove', function (e) {
  if (!panning) return;
  view.x = e.clientX - start.x;
  view.y = e.clientY - start.y;
  setTransform();
});

function zoomAt(x, y, delta) {
    const xs = (x - view.x) / scale;
    const ys = (y - view.y) / scale;
    const newScale = delta > 0 ? scale * 1.2 : scale / 1.2;
    view.x = x - xs * newScale;
    view.y = y - ys * newScale;
    scale = newScale;
    setTransform();
}

tableContainer.addEventListener('wheel', function (e) {
  e.preventDefault();
  const delta = -e.deltaY;
  zoomAt(e.clientX, e.clientY, delta);
});

// --- Other Setup ---

window.addEventListener('resize', resizeCanvas);

pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.6.347/pdf.worker.min.js';

toolbar.addEventListener('click', (e) => {
    if (e.target.tagName === 'BUTTON') {
        const tool = e.target.id.replace('-tool', '');
        if (tool === 'delete') {
            deleteSelected();
        } else if (tool === 'upload') {
            document.getElementById('file-input').click();
        } else {
            setActiveTool(tool);
        }
    }
});

const fileInput = document.getElementById('file-input');
fileInput.addEventListener('change', async (e) => {
    const files = e.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];

        // Place assets at a fixed, staggered position in the world
        const worldX = 100 + (i * 50);
        const worldY = 100 + (i * 50);

        if (file.type.startsWith('image/')) {
            await createImageWindow(file, worldX, worldY);
        } else if (file.type === 'application/pdf') {
            await createPdfWindow(file, worldX, worldY);
        }
    }
    // Clear the input so the same file can be selected again
    e.target.value = '';
});

function setActiveTool(tool) {
    currentTool = tool;
    document.querySelectorAll('#toolbar button').forEach(btn => btn.classList.remove('active'));
    const toolButton = document.getElementById(`${tool}-tool`);
    if (toolButton) {
        toolButton.classList.add('active');
    }

    // Only allow drawing canvas to capture events if a drawing tool is selected
    drawingCanvas.style.pointerEvents = (tool !== 'select') ? 'auto' : 'none';

    // Set cursor for the table container
    tableContainer.style.cursor = (tool === 'select') ? 'default' : 'grab';
}

// --- Grid Control Event Listeners ---
const gridTypeSelect = document.getElementById('grid-type');
const gridVisibleCheckbox = document.getElementById('grid-visible');
const gridColorPicker = document.getElementById('grid-color');
const gridSizeSlider = document.getElementById('grid-size');
const gridOpacitySlider = document.getElementById('grid-opacity');
const gridSnapCheckbox = document.getElementById('grid-snap');

gridSnapCheckbox.addEventListener('change', (e) => {
    gridSettings.snap = e.target.checked;
});

gridTypeSelect.addEventListener('change', (e) => {
    gridSettings.type = e.target.value;
    drawGrid();
});

gridVisibleCheckbox.addEventListener('change', (e) => {
    gridSettings.visible = e.target.checked;
    drawGrid();
});

gridColorPicker.addEventListener('input', (e) => {
    gridSettings.color = e.target.value;
    drawGrid();
});

gridSizeSlider.addEventListener('input', (e) => {
    gridSettings.size = parseInt(e.target.value, 10);
    drawGrid();
});

gridOpacitySlider.addEventListener('input', (e) => {
    gridSettings.opacity = parseFloat(e.target.value);
    drawGrid();
});

function createImageWindow(file, x, y) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const assetWindow = document.createElement('div');
            assetWindow.className = 'asset-window';
        assetWindow.style.zIndex = maxZIndex++;

        const header = document.createElement('div');
        header.className = 'header';
        header.textContent = file.name;

        const content = document.createElement('div');
        content.className = 'content';

        const img = document.createElement('img');
        img.src = e.target.result;

        content.appendChild(img);
        assetWindow.appendChild(header);
        assetWindow.appendChild(content);

        assetWindow.style.left = `${x}px`;
        assetWindow.style.top = `${y}px`;

        assetLayer.appendChild(assetWindow);
        makeDraggable(assetWindow);
        resolve();
    };
    reader.readAsDataURL(file);
    });
}

function createPdfWindow(file, x, y) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const arrayBuffer = e.target.result;
            pdfjsLib.getDocument(arrayBuffer).promise.then(pdf => {
                const assetWindow = document.createElement('div');
                assetWindow.className = 'asset-window';
            assetWindow.style.zIndex = maxZIndex++;
            assetWindow.style.resize = 'both';
            assetWindow.style.overflow = 'hidden';


            const header = document.createElement('div');
            header.className = 'header';
            header.textContent = file.name;

            const content = document.createElement('div');
            content.className = 'content';
            content.style.overflow = 'auto';

            const canvas = document.createElement('canvas');
            content.appendChild(canvas);

            let currentPage = 1;
            const numPages = pdf.numPages;
            let pdfScale = 1.5;

            function renderPage(pageNumber) {
                pdf.getPage(pageNumber).then(page => {
                    const viewport = page.getViewport({ scale: pdfScale });
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;
                    const renderContext = {
                        canvasContext: canvas.getContext('2d'),
                        viewport: viewport
                    };
                    page.render(renderContext);
                });
                pageIndicator.textContent = `Page: ${pageNumber} / ${numPages}`;
            }

            const controls = document.createElement('div');
            controls.className = 'pdf-controls';

            const prevButton = document.createElement('button');
            prevButton.textContent = 'Prev';
            prevButton.onclick = () => {
                if (currentPage <= 1) return;
                currentPage--;
                renderPage(currentPage);
            };

            const nextButton = document.createElement('button');
            nextButton.textContent = 'Next';
            nextButton.onclick = () => {
                if (currentPage >= numPages) return;
                currentPage++;
                renderPage(currentPage);
            };

            const zoomInButton = document.createElement('button');
            zoomInButton.textContent = 'Zoom In';
            zoomInButton.onclick = () => {
                pdfScale += 0.2;
                renderPage(currentPage);
            };

            const zoomOutButton = document.createElement('button');
            zoomOutButton.textContent = 'Zoom Out';
            zoomOutButton.onclick = () => {
                if (pdfScale <= 0.2) return;
                pdfScale -= 0.2;
                renderPage(currentPage);
            };

            const pageIndicator = document.createElement('span');

            controls.appendChild(prevButton);
            controls.appendChild(pageIndicator);
            controls.appendChild(nextButton);
            controls.appendChild(zoomOutButton);
            controls.appendChild(zoomInButton);

            assetWindow.appendChild(header);
            assetWindow.appendChild(controls);
            assetWindow.appendChild(content);

            assetWindow.style.left = `${x}px`;
            assetWindow.style.top = `${y}px`;

        assetLayer.appendChild(assetWindow);
            makeDraggable(assetWindow);
            renderPage(currentPage);
            resolve();
        });
    };
    reader.readAsArrayBuffer(file);
    });
}

function makeDraggable(element) {
    const header = element.querySelector('.header');
    let isDragging = false;
    let dragStart = { x: 0, y: 0, initialLeft: 0, initialTop: 0 };

    function onMouseDown(e) {
        // Deselect others
        deselectAll();

        // Select current asset
        selectedAsset = element;
        element.classList.add('selected');
        element.style.zIndex = maxZIndex++;

        isDragging = true;
        dragStart = {
            x: e.clientX,
            y: e.clientY,
            initialLeft: element.offsetLeft,
            initialTop: element.offsetTop,
        };
        e.stopPropagation(); // Prevent tabletop panning
    }

    header.addEventListener('mousedown', onMouseDown);

    window.addEventListener('mousemove', function(e) {
        if (!isDragging) return;
        const dx = (e.clientX - dragStart.x) / scale;
        const dy = (e.clientY - dragStart.y) / scale;

        let newX = dragStart.initialLeft + dx;
        let newY = dragStart.initialTop + dy;

        if (gridSettings.snap) {
            const { x: snappedX, y: snappedY } = getSnapPosition(newX, newY);
            newX = snappedX;
            newY = snappedY;
        }

        element.style.left = `${newX}px`;
        element.style.top = `${newY}px`;
    });

    window.addEventListener('mouseup', function() {
        // A final snap on mouseup ensures perfect alignment
        if (isDragging) {
            const currentX = parseFloat(element.style.left);
            const currentY = parseFloat(element.style.top);
            if (gridSettings.snap) {
                const { x: snappedX, y: snappedY } = getSnapPosition(currentX, currentY);
                element.style.left = `${snappedX}px`;
                element.style.top = `${snappedY}px`;
            }
        }
        isDragging = false;
    });
}
tabletop.addEventListener('dragover', function(e) {
    e.preventDefault();
});

tabletop.addEventListener('drop', function(e) {
    e.preventDefault();
    const files = e.dataTransfer.files;
    const tabletopRect = tabletop.getBoundingClientRect();

    for (const file of files) {
        // Convert screen coordinates to world coordinates
        const worldX = (e.clientX - tabletopRect.left - view.x) / scale;
        const worldY = (e.clientY - tabletopRect.top - view.y) / scale;

        if (file.type.startsWith('image/')) {
            createImageWindow(file, worldX, worldY);
        } else if (file.type === 'application/pdf') {
            createPdfWindow(file, worldX, worldY);
        }
    }
});
function deselectAll() {
    if (selectedAction) {
        selectedAction = null;
    }
    if (selectedAsset) {
        selectedAsset.classList.remove('selected');
        selectedAsset = null;
    }
    redrawCanvas();
}

function deleteSelected() {
    if (selectedAction) {
        const index = drawingActions.indexOf(selectedAction);
        if (index > -1) {
            drawingActions.splice(index, 1);
        }
        selectedAction = null;
        redrawCanvas();
    } else if (selectedAsset) {
        selectedAsset.remove();
        selectedAsset = null;
    }
}

window.addEventListener('keydown', function (e) {
    const moveSpeed = 50;
    switch(e.key.toLowerCase()) {
        case 'w':
            view.y += moveSpeed;
            break;
        case 'a':
            view.x += moveSpeed;
            break;
        case 's':
            view.y -= moveSpeed;
            break;
        case 'd':
            view.x -= moveSpeed;
            break;
        case 'delete':
        case 'backspace':
            deleteSelected();
            break;
        case 'escape':
            deselectAll();
            break;
        case '=': // Plus key
        case '+':
            zoomAt(window.innerWidth / 2, window.innerHeight / 2, 1);
            break;
        case '-': // Minus key
            zoomAt(window.innerWidth / 2, window.innerHeight / 2, -1);
            break;
    }
    setTransform();
});

function initializePanels() {
    document.querySelectorAll('.panel-dragger').forEach(dragger => {
        const panel = dragger.closest('.panel');
        if (!panel) return;
        const panelId = panel.id;

        // Load saved state
        if (localStorage.getItem(`${panelId}-collapsed`) === 'true') {
            panel.classList.add('collapsed');
        }

        dragger.addEventListener('click', () => {
            panel.classList.toggle('collapsed');
            // Save state
            localStorage.setItem(`${panelId}-collapsed`, panel.classList.contains('collapsed'));
        });
    });
}
// Initial setup
resizeCanvas();
setActiveTool('select');
initializePanels();
console.log("Welcome to the Virtual Tabletop!");