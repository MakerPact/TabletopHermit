import { test, expect, chromium } from 'playwright/test';

const URL = 'http://localhost:8000';

test.describe('Virtual Tabletop End-to-End Tests', () => {
    let browser;
    let page;

    test.beforeAll(async () => {
        browser = await chromium.launch();
    });

    test.beforeEach(async () => {
        page = await browser.newPage();
        // Listen for console events and log them to the test output
        page.on('console', msg => console.log('PAGE LOG:', msg.text()));
        await page.goto(URL);
        // Wait for the app to initialize, indicated by window.state being available
        await page.waitForFunction(() => window.state);
    });

    test.afterEach(async () => {
        await page.close();
    });

    test.afterAll(async () => {
        await browser.close();
    });

    // Test 1: Drawing with the Pen Tool
    test('should draw with the pen tool', async () => {
        await page.click('#pen-tool');
        await page.mouse.move(300, 300);
        await page.mouse.down();
        await page.mouse.move(400, 400);
        await page.mouse.up();
        const drawingActions = await page.evaluate(() => window.state.drawingActions);
        expect(drawingActions).toHaveLength(1);
        expect(drawingActions[0].type).toBe('pen');
        expect(drawingActions[0].points.length).toBeGreaterThan(1);
    });

    // Test 2: Drawing a Rectangle
    test('should draw a rectangle', async () => {
        await page.click('#rect-tool');
        await page.mouse.move(300, 300);
        await page.mouse.down();
        await page.mouse.move(400, 400);
        await page.mouse.up();
        const drawingActions = await page.evaluate(() => window.state.drawingActions);
        expect(drawingActions).toHaveLength(1);
        expect(drawingActions[0].type).toBe('rect');
    });

    // Test 3: Drawing a Circle
    test('should draw a circle', async () => {
        await page.click('#circle-tool');
        await page.mouse.move(300, 300);
        await page.mouse.down();
        await page.mouse.move(400, 400);
        await page.mouse.up();
        const drawingActions = await page.evaluate(() => window.state.drawingActions);
        expect(drawingActions).toHaveLength(1);
        expect(drawingActions[0].type).toBe('circle');
    });

    // Test 4: Creating a Text Object
    test('should create a text object', async () => {
        await page.click('#text-tool');
        await page.mouse.click(300, 300);

        // Wait for the text input to appear and gain focus
        await page.waitForSelector('input[type="text"]:focus');

        await page.keyboard.type('Hello, world!');
        await page.keyboard.press('Enter'); // Finalize the text input

        const drawingActions = await page.evaluate(() => window.state.drawingActions);
        expect(drawingActions).toHaveLength(1);
        expect(drawingActions[0].type).toBe('text');
        expect(drawingActions[0].text).toBe('Hello, world!');
    });

    // Test 5: Selecting and Moving a Drawing
    test('should select and move a drawing', async () => {
        // Draw something first
        await page.click('#rect-tool');
        await page.mouse.move(300, 300);
        await page.mouse.down();
        await page.mouse.move(350, 350);
        await page.mouse.up();

        // Select it
        await page.click('#select-tool');
        await page.mouse.click(325, 325);
        let selectedActions = await page.evaluate(() => window.state.selectedActions);
        expect(selectedActions).toHaveLength(1);

        // Move it
        const originalX = await page.evaluate(() => window.state.drawingActions[0].x);
        await page.mouse.move(325, 325);
        await page.mouse.down();
        await page.mouse.move(425, 425);
        await page.mouse.up();
        const newX = await page.evaluate(() => window.state.drawingActions[0].x);
        expect(newX).not.toBe(originalX);
    });

    // Test 6: Deleting a Drawing
    test('should delete a drawing', async () => {
        // Draw a rectangle with a non-zero size
        await page.click('#rect-tool');
        await page.mouse.move(300, 300);
        await page.mouse.down();
        await page.mouse.move(350, 350); // Move to create a size
        await page.mouse.up();

        // Select it in its center
        await page.click('#select-tool');
        await page.mouse.click(325, 325);
        await page.click('#delete-tool');

        const drawingActions = await page.evaluate(() => window.state.drawingActions);
        expect(drawingActions).toHaveLength(0);
    });

    // Test 7: Locking a Drawing
    test('should lock a drawing, preventing movement', async () => {
        await page.click('#rect-tool');
        await page.mouse.move(300, 300);
        await page.mouse.down();
        await page.mouse.move(350, 350);
        await page.mouse.up();

        await page.click('#select-tool');
        await page.mouse.click(325, 325);
        await page.click('#lock-tool'); // Lock it

        const isLocked = await page.evaluate(() => window.state.drawingActions[0].locked);
        expect(isLocked).toBe(true);

        const originalX = await page.evaluate(() => window.state.drawingActions[0].x);
        await page.mouse.move(325, 325);
        await page.mouse.down();
        await page.mouse.move(425, 425);
        await page.mouse.up();
        const newX = await page.evaluate(() => window.state.drawingActions[0].x);
        expect(newX).toBe(originalX); // Position should not change
    });

    // Test 8: Change Line Width
    test('should change the line width of a new drawing', async () => {
        await page.locator('#line-width').fill('25');
        await page.click('#rect-tool');
        await page.mouse.move(300, 300);
        await page.mouse.down();
        await page.mouse.move(400, 400);
        await page.mouse.up();

        const drawingActions = await page.evaluate(() => window.state.drawingActions);
        expect(drawingActions[0].lineWidth).toBe(25);
    });

    // Test 9: Layer Management - Add, Select, and Toggle Visibility
    test('should manage layers', async () => {
        await page.click('#add-layer-btn');
        let layers = await page.evaluate(() => window.state.layers);
        expect(layers.length).toBe(2); // Default layer + new layer

        // Click the new layer to make it active
        const newLayerId = await page.evaluate(() => window.state.layers[1].id);
        await page.click(`.layer-item[data-id="${newLayerId}"]`);

        // Draw on the new layer
        await page.click('#rect-tool');
        await page.mouse.click(300, 300);

        // Hide the layer
        await page.click(`.layer-item[data-id="${newLayerId}"] .layer-visibility`);
        let isVisible = await page.evaluate(id => window.state.layers.find(l => l.id === id).visible, newLayerId);
        expect(isVisible).toBe(false);
    });

    // Test 10: Grid Controls
    test('should update grid settings', async () => {
        await page.selectOption('#grid-type', 'hex');
        await page.locator('#grid-color').fill('#ff0000');
        await page.locator('#grid-size').fill('100');
        await page.click('#grid-visible');

        const gridState = await page.evaluate(() => window.state.grid);
        expect(gridState.type).toBe('hex');
        expect(gridState.color).toBe('#ff0000');
        expect(gridState.size).toBe(100);
        expect(gridState.visible).toBe(false);
    });

    // Test 11: Uploading an Image Asset
    test('should upload and display an image asset', async () => {
        const fileChooserPromise = page.waitForEvent('filechooser');
        await page.click('#upload-tool');
        const fileChooser = await fileChooserPromise;
        await fileChooser.setFiles('token.jpg');

        await page.waitForSelector('.asset-window');
        const assetWindows = await page.locator('.asset-window').count();
        expect(assetWindows).toBe(1);
    });

    // Test 12: Resizing an Asset
    test('should resize an asset window', async () => {
        // First, upload an asset
        const fileChooserPromise = page.waitForEvent('filechooser');
        await page.click('#upload-tool');
        const fileChooser = await fileChooserPromise;
        await fileChooser.setFiles('token.jpg');
        await page.waitForSelector('.asset-window');

        const assetWindow = page.locator('.asset-window');
        const initialSize = await assetWindow.boundingBox();

        // Drag the resize handle
        await page.hover('.asset-window .resize-handle');
        await page.mouse.down();
        await page.mouse.move(initialSize.x + initialSize.width + 50, initialSize.y + initialSize.height + 50);
        await page.mouse.up();

        const finalSize = await assetWindow.boundingBox();
        expect(finalSize.width).toBeGreaterThan(initialSize.width);
        expect(finalSize.height).toBeGreaterThan(initialSize.height);
    });
});