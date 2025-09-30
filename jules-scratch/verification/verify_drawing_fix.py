import os
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()

    # Get the absolute path to the index.html file
    file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'index.html'))

    page.goto(f'file://{file_path}')

    # 1. Select the rectangle tool
    page.locator("#rect-tool").click()

    # 2. Draw a rectangle on the canvas
    drawing_canvas = page.locator("#drawing-canvas")

    # Move mouse to the starting position and press down
    page.mouse.move(200, 200)
    page.mouse.down()

    # Move to the ending position and release
    page.mouse.move(300, 250)
    page.mouse.up()

    # 3. Zoom out (scroll wheel)
    page.mouse.wheel(0, 200) # Use a positive deltaY for zooming out
    page.wait_for_timeout(500) # Give it a moment to re-render

    # 4. Select the 'select' tool
    page.locator("#select-tool").click()

    # 5. Click on the rectangle to select it
    # The click must be at the new screen coordinates of the shape after the zoom.
    # Since the zoom is centered on the cursor's last position (300, 250),
    # the shape will have moved. We'll click in the middle of where the shape
    # should now be. A click around the original center should still work
    # as the hit detection logic translates screen to world coordinates.
    drawing_canvas.click(position={'x': 250, 'y': 225})
    page.wait_for_timeout(500) # Give it a moment to re-render the selection

    # 6. Take a screenshot to verify the selection
    page.screenshot(path="jules-scratch/verification/drawing_fix_verification.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)