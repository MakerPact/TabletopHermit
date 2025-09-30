const tabletop = document.getElementById('tabletop');

let scale = 1;
let panning = false;
let pointX = 0;
let pointY = 0;
let start = { x: 0, y: 0 };
let view = { x: 0, y: 0 };

function setTransform() {
  tabletop.style.transform = `translate(${view.x}px, ${view.y}px) scale(${scale})`;
}

// Mouse Pan
tabletop.addEventListener('mousedown', function (e) {
  e.preventDefault();
  panning = true;
  start = { x: e.clientX - view.x, y: e.clientY - view.y };
  tabletop.style.cursor = 'grabbing';
});

tabletop.addEventListener('mouseup', function (e) {
  panning = false;
  tabletop.style.cursor = 'grab';
});

tabletop.addEventListener('mousemove', function (e) {
  if (!panning) {
    return;
  }
  view.x = e.clientX - start.x;
  view.y = e.clientY - start.y;
  setTransform();
});

// Mouse Zoom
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

// WASD Movement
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

// Set initial cursor
tabletop.style.cursor = 'grab';

// Set PDF.js worker source
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.6.347/pdf.worker.min.js';

// Drag and Drop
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

        // Position the window where it was dropped, adjusted for the current pan and zoom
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
        // Stop propagation to prevent panning the tabletop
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

console.log("Welcome to the Virtual Tabletop! Pan and zoom functionality enabled. Drag and drop images to add them to the table.");