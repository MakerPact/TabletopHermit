const tabletop = document.getElementById('tabletop');
const toolbar = document.getElementById('toolbar');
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
let isDraggingSelection = false;
let selectionOffsetX, selectionOffsetY;


// --- Core Rendering and Transformation ---

function setTransform() {
    const transform = `translate(${view.x}px, ${view.y}px) scale(${scale})`;
    tabletop.style.transform = transform;

    // Apply the transformation to the drawing context
    ctx.setTransform(scale, 0, 0, scale, view.x, view.y);

    redrawCanvas();
}

function resizeCanvas() {
    drawingCanvas.width = window.innerWidth;
    drawingCanvas.height = window.innerHeight;
    setTransform();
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
            ctx.font = action.font;
            ctx.fillText(action.text, action.x, action.y);
        }
    };

    drawingActions.forEach(drawAction);

    if (previewAction) {
        drawAction(previewAction);
    }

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
            ctx.font = selectedAction.font;
            const metrics = ctx.measureText(selectedAction.text);
            ctx.strokeRect(selectedAction.x - 5, selectedAction.y - metrics.actualBoundingBoxAscent - 5, metrics.width + 10, metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent + 10);
        }
    }
}

function getActionAtPosition(worldX, worldY) {
    const hitCtx = document.createElement('canvas').getContext('2d');
    for (let i = drawingActions.length - 1; i >= 0; i--) {
        const action = drawingActions[i];
        hitCtx.beginPath();

        if (action.type === 'rect') {
            hitCtx.rect(action.x, action.y, action.width, action.height);
            if (hitCtx.isPointInPath(worldX, worldY)) return action;
        } else if (action.type === 'circle') {
            hitCtx.arc(action.x, action.y, action.radius, 0, Math.PI * 2);
            if (hitCtx.isPointInPath(worldX, worldY)) return action;
        } else if (action.type === 'text') {
            hitCtx.font = action.font;
            const metrics = hitCtx.measureText(action.text);
            if (worldX >= action.x && worldX <= action.x + metrics.width &&
                worldY <= action.y && worldY >= action.y - metrics.actualBoundingBoxAscent) {
                return action;
            }
        }
    }
    return null;
}

// --- Event Listeners ---

drawingCanvas.addEventListener('mousedown', (e) => {
    const [x, y] = [e.offsetX, e.offsetY];
    const worldX = (x - view.x) / scale;
    const worldY = (y - view.y) / scale;

    selectedAction = null; // Deselect on any new action start

    if (currentTool === 'select') {
        selectedAction = getActionAtPosition(worldX, worldY);
        if (selectedAction) {
            isDraggingSelection = true;
            selectionOffsetX = worldX - selectedAction.x;
            selectionOffsetY = worldY - selectedAction.y;
        }
    } else if (currentTool === 'text') {
        createText(worldX, worldY);
    } else { // Pen, Rect, Circle
        isDrawing = true;
        startX = worldX;
        startY = worldY;
        if (currentTool === 'pen') {
            drawingActions.push({ type: 'pen', points: [{x: worldX, y: worldY}], color: '#000', lineWidth: 2 });
        }
    }
    redrawCanvas();
});

drawingCanvas.addEventListener('mousemove', (e) => {
    if (!isDrawing && !isDraggingSelection) return;

    const [x, y] = [e.offsetX, e.offsetY];
    const worldX = (x - view.x) / scale;
    const worldY = (y - view.y) / scale;

    if (isDraggingSelection && selectedAction) {
        selectedAction.x = worldX - selectionOffsetX;
        selectedAction.y = worldY - selectionOffsetY;
    } else if (isDrawing) {
        if (currentTool === 'pen') {
            drawingActions[drawingActions.length - 1].points.push({x: worldX, y: worldY});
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


// --- Tool-Specific Functions ---

function createText(x, y) {
    console.log(`[DEBUG] createText called at world coords: (${x}, ${y})`);
    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.style.position = 'absolute';
    textInput.style.left = `${x * scale + view.x}px`;
    textInput.style.top = `${y * scale + view.y}px`;
    textInput.style.zIndex = '1001';
    document.body.appendChild(textInput);
    textInput.focus();

    const finalizeText = () => {
        console.log(`[DEBUG] finalizeText called. Input value: "${textInput.value}"`);
        drawingActions.push({ type: 'text', x, y, text: textInput.value, color: '#000', font: '16px sans-serif' });
        console.log('[DEBUG] drawingActions after push:', JSON.stringify(drawingActions.slice(-1)[0]));
        redrawCanvas();
        document.body.removeChild(textInput);
        textInput.removeEventListener('keydown', onKeyDown);
    };

    const onKeyDown = (e) => {
        if (e.key === 'Enter') {
            console.log('[DEBUG] Enter key pressed.');
            finalizeText();
        }
    };

    textInput.addEventListener('blur', finalizeText, { once: true });
    textInput.addEventListener('keydown', onKeyDown);
}

// --- Pan and Zoom Handlers ---

tabletop.addEventListener('mousedown', function (e) {
  if (currentTool !== 'select') {
    e.preventDefault();
    panning = true;
    start = { x: e.clientX - view.x, y: e.clientY - view.y };
    tabletop.style.cursor = 'grabbing';
  }
});

tabletop.addEventListener('mouseup', function () {
  panning = false;
  tabletop.style.cursor = 'grab';
});

tabletop.addEventListener('mousemove', function (e) {
  if (!panning) return;
  view.x = e.clientX - start.x;
  view.y = e.clientY - start.y;
  setTransform();
});

tabletop.addEventListener('wheel', function (e) {
  e.preventDefault();
  const xs = (e.clientX - view.x) / scale;
  const ys = (e.clientY - view.y) / scale;
  const delta = -e.deltaY;

  (delta > 0) ? (scale *= 1.2) : (scale /= 1.2);

  view.x = e.clientX - xs * scale;
  view.y = e.clientY - ys * scale;

  setTransform();
});

// --- Other Setup ---

window.addEventListener('resize', resizeCanvas);

pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.6.347/pdf.worker.min.js';

toolbar.addEventListener('click', (e) => {
    if (e.target.tagName === 'BUTTON') {
        const tool = e.target.id.replace('-tool', '');
        setActiveTool(tool);
    }
});

function setActiveTool(tool) {
    currentTool = tool;
    document.querySelectorAll('#toolbar button').forEach(btn => btn.classList.remove('active'));
    const toolButton = document.getElementById(`${tool}-tool`);
    if (toolButton) {
        toolButton.classList.add('active');
    }
    drawingCanvas.style.pointerEvents = (tool === 'select' || tool === 'pen' || tool === 'rect' || tool === 'circle' || tool === 'text') ? 'auto' : 'none';
    tabletop.style.cursor = (tool === 'select') ? 'default' : 'grab';
}

// Initial setup
resizeCanvas();
setActiveTool('select');
console.log("Welcome to the Virtual Tabletop!");

// Functions for asset windows (images/PDFs) would go here...
// Drag and drop, createImageWindow, createPdfWindow, makeDraggable etc.
// These are omitted for brevity as they are not part of the drawing fix.

function createImageWindow(file, x, y) {
    const reader = new FileReader();
    reader.onload = function(e) {
        const assetWindow = document.createElement('div');
        assetWindow.className = 'asset-window';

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

        const tabletopRect = tabletop.getBoundingClientRect();
        assetWindow.style.left = `${(x - tabletopRect.left) / scale}px`;
        assetWindow.style.top = `${(y - tabletopRect.top) / scale}px`;

        tabletop.appendChild(assetWindow);
        makeDraggable(assetWindow);
    };
    reader.readAsDataURL(file);
}

function createPdfWindow(file, x, y) {
    const reader = new FileReader();
    reader.onload = function(e) {
        const arrayBuffer = e.target.result;
        pdfjsLib.getDocument(arrayBuffer).promise.then(pdf => {
            const assetWindow = document.createElement('div');
            assetWindow.className = 'asset-window';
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

            const tabletopRect = tabletop.getBoundingClientRect();
            assetWindow.style.left = `${(x - tabletopRect.left) / scale}px`;
            assetWindow.style.top = `${(y - tabletopRect.top) / scale}px`;

            tabletop.appendChild(assetWindow);
            makeDraggable(assetWindow);
            renderPage(currentPage);
        });
    };
    reader.readAsArrayBuffer(file);
}

function makeDraggable(element) {
    const header = element.querySelector('.header');
    let isDragging = false;
    let dragStart = { x: 0, y: 0 };

    header.addEventListener('mousedown', function(e) {
        isDragging = true;
        dragStart = {
            x: e.clientX / scale - element.offsetLeft,
            y: e.clientY / scale - element.offsetTop
        };
        e.stopPropagation();
    });

    window.addEventListener('mousemove', function(e) {
        if (!isDragging) return;
        const newX = e.clientX / scale - dragStart.x;
        const newY = e.clientY / scale - dragStart.y;
        element.style.left = `${newX}px`;
        element.style.top = `${newY}px`;
    });

    window.addEventListener('mouseup', function() {
        isDragging = false;
    });
}
tabletop.addEventListener('dragover', function(e) {
    e.preventDefault();
});

tabletop.addEventListener('drop', function(e) {
    e.preventDefault();
    const files = e.dataTransfer.files;
    for (const file of files) {
        if (file.type.startsWith('image/')) {
            createImageWindow(file, e.clientX, e.clientY);
        } else if (file.type === 'application/pdf') {
            createPdfWindow(file, e.clientX, e.clientY);
        }
    }
});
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
    }
    setTransform();
});