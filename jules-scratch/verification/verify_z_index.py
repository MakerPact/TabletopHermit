from playwright.sync_api import sync_playwright
import os

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Get the absolute path to index.html
        current_dir = os.getcwd()
        file_path = f"file://{os.path.join(current_dir, 'index.html')}"

        page.goto(file_path)

        # Give the page a moment to load the script.js
        page.wait_for_timeout(1000)

        # Inject two asset windows for testing
        page.evaluate("""() => {
            const tabletop = document.getElementById('tabletop');

            // Window 1 (should be on top initially)
            const assetWindow1 = document.createElement('div');
            assetWindow1.id = 'window1';
            assetWindow1.className = 'asset-window';
            assetWindow1.style.left = '100px';
            assetWindow1.style.top = '100px';
            assetWindow1.style.width = '200px';
            assetWindow1.style.height = '150px';
            assetWindow1.style.zIndex = '11'; // Higher z-index
            assetWindow1.innerHTML = `<div class="header" style="cursor: move;">Window 1 (Top)</div><div class="content"></div>`;
            tabletop.appendChild(assetWindow1);


            // Window 2 (should be underneath initially)
            const assetWindow2 = document.createElement('div');
            assetWindow2.id = 'window2';
            assetWindow2.className = 'asset-window';
            assetWindow2.style.left = '150px';
            assetWindow2.style.top = '150px';
            assetWindow2.style.width = '200px';
            assetWindow2.style.height = '150px';
            assetWindow2.style.zIndex = '10'; // Lower z-index
            assetWindow2.innerHTML = `<div class="header" style="cursor: move;">Window 2 (Bottom)</div><div class="content"></div>`;
            tabletop.appendChild(assetWindow2);

            // Make them draggable so the mousedown listener is attached
            makeDraggable(assetWindow1);
            makeDraggable(assetWindow2);
        }""")

        # Take a screenshot before the click to see initial state
        page.screenshot(path="jules-scratch/verification/01_initial_state.png")

        # Update the global z-index counter in the page to ensure the next click gets a higher value
        page.evaluate("() => { window.maxZIndex = 12; }")

        # Simulate a click on the header of the bottom window (#window2)
        # We use force=True because the drawing canvas is overlayed on top
        # and would otherwise intercept the click.
        page.click('#window2 .header', force=True)

        # Wait for potential z-index change
        page.wait_for_timeout(500)

        # Take a screenshot after the click to verify it came to the front
        page.screenshot(path="jules-scratch/verification/verification.png")

        browser.close()

if __name__ == '__main__':
    run()